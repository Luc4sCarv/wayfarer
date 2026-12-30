<script lang="ts">
  // O tamanho de um mapa desenhado: um dos prontos (deitado, quadrado ou em pé) ou um digitado, cada um com o desenho da
  // proporção.
  import { untrack } from 'svelte';
  import { TAMANHOS, ajustarMedidas, medidasDe, type IdTamanho, type Medidas, type Orientacao } from './mapa';

  let { inicial, onmudar }: { inicial: Medidas; onmudar: (m: Medidas) => void } = $props();

  const ORIENTACOES: { id: Orientacao; nome: string; desenho: [number, number] }[] = [
    { id: 'paisagem', nome: 'Paisagem', desenho: [16, 12] },
    { id: 'quadrado', nome: 'Quadrado', desenho: [13, 13] },
    { id: 'retrato', nome: 'Retrato', desenho: [12, 16] },
  ];
  /** o pronto que dá exatamente estas medidas */
  const pronto = (m: Medidas) => {
    for (const o of ORIENTACOES) for (const t of TAMANHOS) {
      const x = medidasDe(t.id, o.id);
      if (x.largura === m.largura && x.altura === m.altura) return { id: t.id, orientacao: o.id };
    }
    return null;
  };
  const achado = untrack(() => pronto(inicial));
  let id = $state<IdTamanho | 'outro'>(achado?.id ?? 'outro');
  let orientacao = $state<Orientacao>(achado?.orientacao ?? untrack(() => (inicial.largura === inicial.altura ? 'quadrado' : inicial.largura > inicial.altura ? 'paisagem' : 'retrato')));
  let largura = $state(untrack(() => inicial.largura));
  let altura = $state(untrack(() => inicial.altura));

  const medidas = $derived(id === 'outro' ? ajustarMedidas(largura, altura) : medidasDe(id, orientacao));
  $effect(() => {
    const m = medidas;
    untrack(() => onmudar(m));
  });

  /** o desenho de cada tamanho (o maior enche o quadrinho; a raiz deixa o pequeno ainda visível) */
  const desenho = (w: number, h: number) => {
    const maior = Math.max(w, h), lado = 46 * Math.sqrt(maior / 6144);
    return { w: (w / maior) * lado, h: (h / maior) * lado };
  };
  function personalizar() {
    ({ largura, altura } = medidas);
    id = 'outro';
  }
</script>

<div class="tam">
  <div class="opcoes" role="group" aria-label="Tamanho do mapa">
    {#each TAMANHOS as t (t.id)}
      {@const m = medidasDe(t.id, orientacao)}
      {@const d = desenho(m.largura, m.altura)}
      <button type="button" class="card" class:ativa={id === t.id} aria-pressed={id === t.id} title={`${m.largura} × ${m.altura}`} onclick={() => (id = t.id)}>
        <span class="quadro"><i style:width={`${d.w}px`} style:height={`${d.h}px`}></i></span>
        {t.nome}
      </button>
    {/each}
    <button type="button" class="card" class:ativa={id === 'outro'} aria-pressed={id === 'outro'} onclick={personalizar}>
      <span class="quadro"><i class="livre"></i></span>
      Personalizado
    </button>
  </div>

  {#if id === 'outro'}
    <div class="medidas">
      <label>Largura <input type="number" min="512" max="8192" step="16" value={largura} onchange={(e) => (largura = ajustarMedidas(Number(e.currentTarget.value), altura).largura)} /></label>
      <span aria-hidden="true">×</span>
      <label>Altura <input type="number" min="512" max="8192" step="16" value={altura} onchange={(e) => (altura = ajustarMedidas(largura, Number(e.currentTarget.value)).altura)} /></label>
    </div>
  {:else}
    <div class="orientacoes" role="group" aria-label="Formato">
      {#each ORIENTACOES as o (o.id)}
        <button type="button" class="mu-b" class:ativa={orientacao === o.id} aria-pressed={orientacao === o.id} onclick={() => (orientacao = o.id)}><i style:width={`${o.desenho[0]}px`} style:height={`${o.desenho[1]}px`}></i> {o.nome}</button>
      {/each}
    </div>
  {/if}
  <small>{medidas.largura} × {medidas.altura}</small>
</div>

<style>
  .tam { display: flex; flex-direction: column; gap: 8px; }
  .opcoes { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; }
  .card { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 6px 2px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); font: inherit; font-size: 11.5px; cursor: pointer; }
  .card:hover { background: var(--hover); }
  .orientacoes button.ativa, .card.ativa { border-color: var(--sage); background: var(--sel); color: var(--sage); }
  .quadro { display: flex; align-items: center; justify-content: center; width: 48px; height: 48px; }
  i { display: block; box-sizing: border-box; border: 1.5px solid currentColor; border-radius: 2px; }
  .livre { width: 34px; height: 26px; border-style: dashed; }
  .orientacoes { display: flex; gap: 6px; flex-wrap: wrap; }
  .orientacoes button { display: inline-flex; align-items: center; gap: 6px; }
  .medidas { display: flex; align-items: flex-end; gap: 8px; }
  .medidas label { display: flex; flex-direction: column; gap: 3px; font-size: 12px; color: var(--muted); }
  .medidas input { width: 100px; }
  .medidas span { padding-bottom: 6px; }
  small { color: var(--muted); }
</style>
