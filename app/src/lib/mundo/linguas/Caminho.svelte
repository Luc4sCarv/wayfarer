<script lang="ts">
  // As etapas do construtor como pontos num caminho: ao continuar, a linha se desenha até o próximo. Com "Animações"
  // desligadas ou "menos movimento", as regras gerais do app tiram a transição.
  import Desenho from './Desenho.svelte';

  let { etapas, atual, alcancada, inspiracoes, onir }: {
    etapas: readonly string[];
    atual: number;
    /** até onde já se andou (a linha fica desenhada) */
    alcancada: number;
    inspiracoes: string[];
    onir: (i: number) => void;
  } = $props();

  let largura = $state(0);
  const ALTURA = 100;
  const pontos = $derived(etapas.map((_, i) => ({ x: 40 + (i * Math.max(0, largura - 80)) / (etapas.length - 1), y: i % 2 ? 68 : 56 })));
  const trecho = (i: number) => {
    const a = pontos[i], b = pontos[i + 1];
    const m = (a.x + b.x) / 2;
    return `M${a.x} ${a.y}C${m} ${a.y} ${m} ${b.y} ${b.x} ${b.y}`;
  };
</script>

<nav class="caminho" aria-label="Etapas" bind:clientWidth={largura} style:height={`${ALTURA}px`}>
  {#if largura}
    <svg width={largura} height={ALTURA} aria-hidden="true">
      {#each pontos.slice(1) as _, i (i)}
        <path class="vazio" d={trecho(i)} />
        <path class="linha" class:on={i < Math.max(atual, alcancada)} d={trecho(i)} pathLength="1" />
      {/each}
    </svg>
    <span class="desenho" style:left={`${pontos[atual].x}px`} style:top={`${pontos[atual].y - 12}px`}>
      {#each inspiracoes as id (id)}<Desenho {id} tamanho={30} />{/each}
    </span>
    {#each etapas as nome, i (nome)}
      <button type="button" class="ponto" class:atual={i === atual} class:feito={i <= Math.max(atual, alcancada)} aria-current={i === atual ? 'step' : undefined}
        style:left={`${pontos[i].x}px`} style:top={`${pontos[i].y}px`} onclick={() => onir(i)}>
        <span class="bola"></span><span class="nome">{nome}</span>
      </button>
    {/each}
  {/if}
</nav>

<style>
  .caminho { position: relative; width: 100%; flex: none; }
  svg { position: absolute; inset: 0; overflow: visible; }
  path { fill: none; stroke-width: 2; }
  .vazio { stroke: var(--borda); stroke-dasharray: 2 6; stroke-linecap: round; }
  .linha { stroke: var(--sage); stroke-dasharray: 1; stroke-dashoffset: 1; opacity: 0; transition: stroke-dashoffset 0.7s ease-in-out, opacity 0s 0.7s; }
  .linha.on { stroke-dashoffset: 0; opacity: 1; transition: stroke-dashoffset 0.7s ease-in-out; }
  .ponto { position: absolute; transform: translate(-50%, -8px); display: flex; flex-direction: column; align-items: center; gap: 5px; padding: 0 4px; border: 0; background: none; color: var(--muted); font: inherit; font-size: 11.5px; cursor: pointer; white-space: nowrap; }
  .ponto:active:not(:disabled) { transform: translate(-50%, -8px); }
  .bola { width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--borda-forte); background: var(--campo); box-sizing: content-box; transition: background-color 0.3s 0.5s, border-color 0.3s 0.5s; }
  .ponto.feito .bola { border-color: var(--sage); background: var(--sage); }
  .ponto.atual .bola { background: var(--campo); box-shadow: 0 0 0 4px color-mix(in srgb, var(--sage) 25%, transparent); }
  .ponto.atual { color: var(--texto); font-weight: 600; }
  .desenho { position: absolute; transform: translate(-50%, -100%); display: flex; gap: 6px; color: var(--sage); pointer-events: none; transition: left 0.7s ease-in-out, top 0.7s ease-in-out; }
</style>
