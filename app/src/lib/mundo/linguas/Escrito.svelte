<script lang="ts">
  // Um texto escrito com as letras desenhadas (as que não foram desenhadas saem no alfabeto comum).
  import { semMarca } from '../../lingua/alfabeto';
  import type { Traco } from '../../lingua/modelo';
  import { caminhoDoTraco, partirNasLetras } from './letras';

  let { texto, letras, tamanho = 28 }: { texto: string; letras: Record<string, Traco[]>; tamanho?: number } = $props();
  const palavras = $derived(texto.split(/\s+/).filter(Boolean));
</script>

<span class="escrito" style:font-size={`${tamanho}px`} aria-label={semMarca(texto)}>
  {#each palavras as p, i (i)}
    <span class="palavra">
      {#each partirNasLetras(p, letras) as c, j (j)}
        {@const tracos = letras[c.forma]}
        {#if tracos?.length}
          <svg width="0.72em" height="1em" viewBox="14 0 72 100" aria-hidden="true">
            {#each tracos as t, k (k)}<path d={caminhoDoTraco(t)} />{/each}
          </svg>
        {:else}<span aria-hidden="true">{c.texto}</span>{/if}
      {/each}
    </span>
  {/each}
</span>

<style>
  .escrito { display: inline-flex; flex-wrap: wrap; column-gap: 0.45em; row-gap: 0.2em; font-family: var(--serif); line-height: 1.1; }
  .palavra { display: inline-flex; align-items: flex-end; white-space: nowrap; }
  svg { fill: none; stroke: currentColor; stroke-width: 6; stroke-linecap: round; stroke-linejoin: round; overflow: visible; }
</style>
