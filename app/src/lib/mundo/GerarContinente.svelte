<script lang="ts">
  // "Gerar continente": escolhe-se o jeito, olha-se a prévia, sorteia-se de novo até agradar. O mapa só muda em "Usar",
  // num passo só do desfazer.
  import { untrack } from 'svelte';
  import { paleta } from './arte/terreno';
  import { OPCOES_DE_CLIMA, OPCOES_DE_ILHAS, OPCOES_DE_TERRA, gerarContinente, type Continente, type OpcoesDoGerador } from './gerador';
  import { TAMANHOS, deBase64, medidasDe, redimensionar, type IdTamanho, type Mapa, type Medidas } from './mapa';

  let { mapa, onusar, onfechar }: { mapa: Mapa; onusar: (c: Continente, m: Medidas) => void; onfechar: () => void } = $props();

  const sortear = () => 1 + Math.floor(Math.random() * 2_000_000_000);
  let o = $state<OpcoesDoGerador>({ terra: 'media', clima: 'temperado', ilhas: 'algumas', semente: sortear() });
  let tamanho = $state<IdTamanho | 'atual'>('atual');
  const medidas = $derived<Medidas>(tamanho === 'atual' ? { largura: mapa.largura, altura: mapa.altura } : medidasDe(tamanho, 'paisagem'));
  const continente = $derived(gerarContinente(medidas.largura, medidas.altura, { ...o }));
  const nome = $derived(continente.itens.find((i) => i.tipo === 'nome' && i.estilo === 'reino'));

  // o que há hoje, para avisar antes de trocar
  const temTerra = untrack(() => !!mapa.terreno && deBase64(mapa.terreno.tipos, mapa.terreno.colunas * mapa.terreno.linhas).some((t) => t !== 0));
  const postos = untrack(() => mapa.itens.filter((i) => !(i as { gerado?: boolean }).gerado).length);
  const sorteados = untrack(() => mapa.itens.length - postos);
  const fora = $derived(tamanho === 'atual' ? 0 : redimensionar(mapa, medidas.largura, medidas.altura, [0.5, 0.5]).fora.filter((i) => !(i as { gerado?: boolean }).gerado).length);

  /** a prévia: o chão nas cores do mapa, os rios e as cidades */
  function previa(c: HTMLCanvasElement, dados: { c: Continente; m: Medidas }) {
    const desenhar = ({ c: feito, m }: { c: Continente; m: Medidas }) => {
      const { colunas, linhas, celula } = feito.terreno;
      const p = paleta(mapa.estilo ?? 'colorido');
      const tipos = deBase64(feito.terreno.tipos, colunas * linhas), altura = deBase64(feito.terreno.altura, colunas * linhas);
      const pequena = document.createElement('canvas');
      pequena.width = colunas;
      pequena.height = linhas;
      const g = pequena.getContext('2d')!;
      const img = g.createImageData(colunas, linhas);
      for (let i = 0; i < tipos.length; i++) {
        const cor = tipos[i] ? p.chao[tipos[i]] : p.fundo;
        // um pouco mais claro no alto
        const luz = tipos[i] ? (altura[i] - 90) * 0.25 : 0;
        img.data.set([cor[0] + luz, cor[1] + luz, cor[2] + luz, 255], i * 4);
      }
      g.putImageData(img, 0, 0);
      const k = Math.min(440 / m.largura, 264 / m.altura);
      c.width = Math.round(m.largura * k);
      c.height = Math.round(m.altura * k);
      const x = c.getContext('2d')!;
      x.drawImage(pequena, 0, 0, colunas * celula * k, linhas * celula * k);
      x.lineCap = x.lineJoin = 'round';
      x.strokeStyle = `rgb(${p.fundo.join()})`;
      x.lineWidth = 1.4;
      for (const i of feito.itens) {
        if (i.tipo === 'rio') {
          x.beginPath();
          for (let j = 0; j < i.pontos.length; j += 2) x.lineTo(i.pontos[j] * k, i.pontos[j + 1] * k);
          x.stroke();
        }
      }
      x.fillStyle = '#fff';
      x.strokeStyle = '#000';
      x.lineWidth = 1;
      for (const i of feito.itens) {
        if (i.tipo !== 'simbolo') continue;
        x.beginPath();
        x.arc(i.x * k, i.y * k, i.simbolo === 'castelo' ? 3.5 : 2.5, 0, Math.PI * 2);
        x.fill();
        x.stroke();
      }
    };
    desenhar(dados);
    return { update: desenhar };
  }
  const foca = (el: HTMLElement) => el.focus();
</script>

<div class="mu-fundo" role="presentation" onpointerdown={(e) => { if (e.target === e.currentTarget) onfechar(); }}>
  <div class="mu-modal gerar" role="dialog" aria-modal="true" aria-label="Gerar continente" tabindex="-1" use:foca onkeydown={(e) => { if (e.key === 'Escape') { e.preventDefault(); onfechar(); } }}>
    <h2>Gerar continente</h2>
    <div class="campos">
      <label>Terra<select aria-label="Quantidade de terra" bind:value={o.terra}>{#each OPCOES_DE_TERRA as x (x.id)}<option value={x.id}>{x.nome}</option>{/each}</select></label>
      <label>Clima<select aria-label="Clima do continente" bind:value={o.clima}>{#each OPCOES_DE_CLIMA as x (x.id)}<option value={x.id}>{x.nome}</option>{/each}</select></label>
      <label>Ilhas<select aria-label="Ilhas" bind:value={o.ilhas}>{#each OPCOES_DE_ILHAS as x (x.id)}<option value={x.id}>{x.nome}</option>{/each}</select></label>
      <label>Tamanho do mapa<select aria-label="Tamanho do mapa gerado" bind:value={tamanho}><option value="atual">Manter ({mapa.largura} × {mapa.altura})</option>{#each TAMANHOS as t (t.id)}<option value={t.id}>{t.nome}</option>{/each}</select></label>
    </div>
    <canvas aria-label="Prévia do continente" use:previa={{ c: continente, m: medidas }}></canvas>
    <div class="sorteio">
      <span>{nome?.tipo === 'nome' ? nome.texto : ''}</span>
      <button type="button" class="mu-b" onclick={() => (o.semente = sortear())}>Sortear de novo</button>
    </div>
    {#if temTerra || postos || sorteados}
      <ul class="avisos" aria-live="polite">
        {#if temTerra}<li class="ruim">O terreno de hoje é trocado por este. Dá para desfazer.</li>{/if}
        {#if sorteados}<li>Os rios, cidades e nomes do sorteio anterior saem.</li>{/if}
        {#if postos}<li>O que você pôs no mapa continua (pode ficar sobre o mar).{fora ? ` ${fora === 1 ? 'Uma coisa fica' : `${fora} coisas ficam`} fora do tamanho novo e sai.` : ''}</li>{/if}
      </ul>
    {/if}
    <div class="mu-botoes">
      <button type="button" class="mu-b solto" onclick={onfechar}>Cancelar</button>
      <button type="button" class="mu-b pri" onclick={() => onusar(continente, medidas)}>{temTerra ? 'Trocar o terreno' : 'Usar este continente'}</button>
    </div>
  </div>
</div>

<style>
  .gerar { max-height: calc(100vh - 32px); overflow-y: auto; }
  .campos { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 12px; }
  .campos label { display: flex; flex-direction: column; gap: 3px; font-size: 12px; }
  canvas { display: block; max-width: 100%; margin: 0 auto; border: 1px solid var(--borda); border-radius: var(--raio-xs); }
  .sorteio { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .avisos { margin: 0; padding-left: 18px; font-size: 12px; }
</style>
