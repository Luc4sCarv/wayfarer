<script lang="ts">
  // As notas de uma versão (ver novidades.ts), sem HTML cru.
  import type { Notas, Trecho } from '../novidades';
  let { notas, titulo = true }: { notas: Notas; titulo?: boolean } = $props();
</script>

{#snippet linha(t: Trecho[])}{#each t as p, i (i)}{#if p.negrito}<b>{p.texto}</b>{:else}{p.texto}{/if}{/each}{/snippet}

<article class="notas-versao">
  {#if titulo}<h3>{notas.titulo}</h3>{/if}
  {#each notas.blocos as b, i (i)}
    {#if b.tipo === 'secao'}<h4>{@render linha(b.texto)}</h4>
    {:else if b.tipo === 'paragrafo'}<p>{@render linha(b.texto)}</p>
    {:else}<ul>{#each b.itens as it, j (j)}<li>{@render linha(it)}</li>{/each}</ul>{/if}
  {/each}
</article>

<style>
  .notas-versao { font-size: 14px; line-height: 1.55; color: var(--texto-2); }
  h3 { margin: 0 0 8px; font-family: var(--serif); font-weight: 500; font-size: 19px; color: var(--texto); }
  h4 { margin: 14px 0 4px; font-size: 13px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: var(--texto); }
  p { margin: 0 0 8px; }
  ul { margin: 0 0 8px; padding-left: 20px; }
  li { margin: 0 0 6px; }
  b { color: var(--texto); font-weight: 600; }
</style>
