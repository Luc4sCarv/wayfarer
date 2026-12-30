<script lang="ts">
  // As coisas do mundo em cartões com um pedacinho de cada uma. A mesma grade na Biblioteca e na janela de buscar.
  import { Check } from 'lucide-svelte';
  import type { Coisa } from './coisas';
  import type { Oficina } from './oficina.svelte';
  import Previa from './Previa.svelte';

  let { oficina, coisas, marcadas, onclicar, onduplo }: {
    oficina: Oficina;
    coisas: Coisa[];
    /** chaves `tipo:id` escolhidas (só na janela de buscar) */
    marcadas?: ReadonlySet<string>;
    onclicar: (c: Coisa) => void;
    onduplo?: (c: Coisa) => void;
  } = $props();
</script>

<ul class="grade-coisas">
  {#each coisas as c (`${c.tipo}:${c.id}`)}
    {@const sim = marcadas?.has(`${c.tipo}:${c.id}`)}
    <li>
      <button type="button" class:sim data-coisa={`${c.tipo}:${c.id}`} aria-pressed={marcadas ? !!sim : undefined} title={c.nome} onclick={() => onclicar(c)} ondblclick={() => onduplo?.(c)}>
        <Previa {oficina} coisa={c} l={150} a={104} />
        {#if sim}<span class="marca"><Check size={13} /></span>{/if}
        <strong>{c.nome}</strong><small>{c.sub}</small>
      </button>
    </li>
  {/each}
</ul>

<style>
  .grade-coisas { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, 152px); gap: 12px; }
  li { content-visibility: auto; contain-intrinsic-size: 152px 158px; }
  button { position: relative; width: 152px; display: flex; flex-direction: column; padding: 0 0 8px; overflow: hidden; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); color: var(--texto); font: inherit; text-align: left; cursor: pointer; box-shadow: var(--elev-1); transition: transform 0.14s ease-out, border-color 0.14s; }
  button:hover { border-color: var(--sage); transform: translateY(-2px); }
  button.sim { border-color: var(--sage); background: var(--sel); }
  strong { padding: 8px 10px 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12.5px; }
  small { padding: 2px 10px 0; color: var(--muted); font-size: 11px; }
  .marca { position: absolute; top: 6px; right: 6px; display: grid; place-items: center; width: 22px; height: 22px; border-radius: var(--raio-circ); background: var(--sage); color: var(--sobre-sage); }
  :global([data-animacoes='off']) button { transition: none; }
</style>
