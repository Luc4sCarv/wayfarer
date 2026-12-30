<script lang="ts">
  // Quando a língua tem dois sons escritos igual (dois "a"), estes botões dizem qual deles está em cada lugar da palavra.
  import { nomeDaForma } from '../../lingua/alfabeto';
  import { escolhasDe, trocarSom, type Lingua } from '../../lingua/modelo';
  import { caminhoDoTraco } from './letras';

  let { l, palavra, onmudar }: { l: Lingua; palavra: string; onmudar: (nova: string) => void } = $props();
  const escolhas = $derived(escolhasDe(l, palavra));
</script>

{#if escolhas.length}
  <span class="qual" role="group" aria-label={`Quais sons em ${palavra}`}>
    {#each escolhas as e (e.i)}
      {@const n = e.opcoes.findIndex((o) => o.forma === e.forma)}
      {@const outro = e.opcoes[(n + 1) % e.opcoes.length]}
      {@const t = l.letras[e.forma]}
      <button type="button" title={`${nomeDaForma(e.forma)}, se lê “${e.opcoes[n]?.leitura ?? ''}”. Clique para trocar por ${nomeDaForma(outro.forma)}, “${outro.leitura}”`} aria-label={`${nomeDaForma(e.forma)}: trocar por ${nomeDaForma(outro.forma)}`} onclick={() => onmudar(trocarSom(l, palavra, e.i, outro.forma))}>
        {nomeDaForma(e.forma)}{#if t?.length}<svg viewBox="0 0 100 100" aria-hidden="true">{#each t as x, i (i)}<path d={caminhoDoTraco(x)} />{/each}</svg>{/if}
      </button>
    {/each}
  </span>
{/if}

<style>
  .qual { display: inline-flex; flex-wrap: wrap; gap: 3px; }
  button { display: inline-flex; align-items: center; gap: 3px; height: 22px; padding: 0 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); font-family: var(--serif); font-size: 13px; cursor: pointer; }
  button:hover { border-color: var(--sage); background: var(--hover); }
  svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 9; stroke-linecap: round; stroke-linejoin: round; }
</style>
