<script lang="ts">
  // Aumentar ou diminuir um mapa pronto: o tamanho novo, de que lado ele cresce e o que ficaria de fora.
  import { untrack } from 'svelte';
  import EscolherTamanho from './EscolherTamanho.svelte';
  import { redimensionar, type ItemMapa, type Mapa, type Medidas, type Redimensao } from './mapa';

  let { mapa, onaplicar, onfechar }: { mapa: Mapa; onaplicar: (r: Redimensao) => void; onfechar: () => void } = $props();

  let medidas = $state.raw<Medidas>(untrack(() => ({ largura: mapa.largura, altura: mapa.altura })));
  /** onde o desenho de hoje fica: 0 = começo, 0.5 = meio, 1 = fim */
  let ancora = $state.raw<[number, number]>([0.5, 0.5]);
  const mudou = $derived(medidas.largura !== mapa.largura || medidas.altura !== mapa.altura);
  const r = $derived(mudou ? redimensionar(mapa, medidas.largura, medidas.altura, ancora) : null);
  /** alguma coisa sai do mapa de vez (até desfazer) */
  const perde = $derived(!!r && (r.fora.length > 0 || r.perdeTerra));

  const NOMES: Record<string, [string, string]> = {
    rio: ['rio', 'rios'], estrada: ['estrada', 'estradas'], trilha: ['trilha', 'trilhas'], muralha: ['muralha', 'muralhas'], fronteira: ['fronteira', 'fronteiras'], rua: ['rua', 'ruas'],
    regiao: ['região', 'regiões'], chao: ['piso', 'pisos'], parede: ['parede', 'paredes'], simbolo: ['ícone', 'ícones'], nome: ['nome', 'nomes'], marcador: ['marcador', 'marcadores'], imagem: ['imagem', 'imagens'],
  };
  function contar(l: ItemMapa[]): string {
    const n = new Map<string, number>();
    for (const i of l) n.set(i.tipo, (n.get(i.tipo) ?? 0) + 1);
    return [...n].map(([t, q]) => `${q} ${(NOMES[t] ?? ['coisa', 'coisas'])[q === 1 ? 0 : 1]}`).join(', ');
  }

  /** o desenho: o mapa de hoje dentro (ou fora) do novo */
  const previa = $derived.by(() => {
    const dx = Math.round((medidas.largura - mapa.largura) * ancora[0]), dy = Math.round((medidas.altura - mapa.altura) * ancora[1]);
    const x0 = Math.min(0, dx), y0 = Math.min(0, dy);
    const w = Math.max(medidas.largura, dx + mapa.largura) - x0, h = Math.max(medidas.altura, dy + mapa.altura) - y0;
    return { caixa: `${x0} ${y0} ${w} ${h}`, traco: Math.max(w, h) / 160, dx, dy };
  });
  const LADOS = [0, 0.5, 1];
  const DIRECAO = ['↖', '↑', '↗', '←', '•', '→', '↙', '↓', '↘'];
  const ONDE = ['no alto à esquerda', 'no alto', 'no alto à direita', 'à esquerda', 'no meio', 'à direita', 'embaixo à esquerda', 'embaixo', 'embaixo à direita'];
  const foca = (el: HTMLElement) => el.focus();
</script>

<div class="mu-fundo" role="presentation" onpointerdown={(e) => { if (e.target === e.currentTarget) onfechar(); }}>
  <div class="mu-modal" role="dialog" aria-modal="true" aria-label="Tamanho do mapa" tabindex="-1" use:foca onkeydown={(e) => { if (e.key === 'Escape') { e.preventDefault(); onfechar(); } }}>
    <h2>Tamanho do mapa</h2>
    <EscolherTamanho inicial={{ largura: mapa.largura, altura: mapa.altura }} onmudar={(m) => (medidas = m)} />
    <div class="lado">
      <div>
        <span class="mu-rotulo">Onde fica o desenho de hoje</span>
        <div class="ancoras" role="group" aria-label="Onde fica o desenho de hoje">
          {#each LADOS as y, j (y)}
            {#each LADOS as x, i (x)}
              <button type="button" class:ativa={ancora[0] === x && ancora[1] === y} aria-pressed={ancora[0] === x && ancora[1] === y} aria-label={`Desenho ${ONDE[j * 3 + i]}`} title={`Desenho ${ONDE[j * 3 + i]}`} onclick={() => (ancora = [x, y])}>{DIRECAO[j * 3 + i]}</button>
            {/each}
          {/each}
        </div>
      </div>
      <svg viewBox={previa.caixa} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <rect class="hoje" x={previa.dx} y={previa.dy} width={mapa.largura} height={mapa.altura} stroke-width={previa.traco} />
        <rect class="novo" x="0" y="0" width={medidas.largura} height={medidas.altura} stroke-width={previa.traco * 1.5} />
      </svg>
    </div>
    {#if r}
      <ul class="avisos" aria-live="polite">
        {#if r.fora.length}<li class="ruim">Fica de fora e sai do mapa: {contar(r.fora)}. Dá para desfazer.</li>{/if}
        {#if r.perdeTerra}<li class="ruim">Parte do terreno pintado fica de fora e se perde. Dá para desfazer.</li>{/if}
        {#if r.cortados}<li>{r.cortados === 1 ? 'Uma linha ou região passa' : `${r.cortados} linhas ou regiões passam`} da borda nova: o que sobra fica guardado, só não aparece.</li>{/if}
        {#if r.cortaImagem}<li>A imagem de fundo passa da borda nova e aparece cortada. O arquivo dela não muda.</li>{/if}
        {#if !r.fora.length && !r.perdeTerra && !r.cortados && !r.cortaImagem}<li>Nada fica de fora.</li>{/if}
      </ul>
    {/if}
    <div class="mu-botoes">
      <button type="button" class="mu-b solto" onclick={onfechar}>Cancelar</button>
      <button type="button" class="mu-b" class:pri={!perde} class:perigo={perde} disabled={!r} onclick={() => r && onaplicar(r)}>{perde ? 'Diminuir mesmo assim' : 'Mudar o tamanho'}</button>
    </div>
  </div>
</div>

<style>
  .lado { display: flex; gap: 16px; align-items: flex-end; }
  .ancoras { display: grid; grid-template-columns: repeat(3, 30px); gap: 3px; margin-top: 4px; }
  .ancoras button { width: 30px; height: 30px; padding: 0; border: 1px solid var(--borda); border-radius: var(--raio-xs); background: var(--superf); color: var(--texto); font: inherit; cursor: pointer; }
  .ancoras button:hover { background: var(--hover); }
  .ancoras button.ativa { border-color: var(--sage); background: var(--sel); color: var(--sage); }
  svg { flex: 1; min-width: 0; height: 110px; }
  .hoje { fill: var(--sel); stroke: var(--sage); }
  .novo { fill: none; stroke: var(--texto); stroke-dasharray: 3% 2%; }
  .avisos { margin: 0; padding: 0 0 0 18px; font-size: 12.5px; line-height: 1.5; }
  .ruim { color: var(--erro); }
</style>
