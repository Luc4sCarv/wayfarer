<script lang="ts">
  // O que uma entrada tem junto dela: mapas, textos, documentos, murais, línguas... Clicar abre; o X só desliga.
  import { X } from 'lucide-svelte';
  import { acharCoisa, type Coisa } from './coisas';
  import type { Oficina } from './oficina.svelte';
  import Previa from './Previa.svelte';

  let { oficina, id, onabrir }: { oficina: Oficina; id: string; onabrir: (c: Pick<Coisa, 'tipo' | 'id'>) => void } = $props();
  const ligadas = $derived(oficina.entradas.get(id)?.coisas ?? []);
  // o que foi para a lixeira some daqui, mas volta se for restaurado
  const vivas = $derived(ligadas.flatMap((c) => acharCoisa(oficina, c.tipo, c.id) ?? []));
  function tirar(c: Coisa) {
    const coisas = ligadas.filter((x) => x.tipo !== c.tipo || x.id !== c.id);
    oficina.mudarEntrada(id, { coisas: coisas.length ? coisas : undefined });
  }
</script>

{#if vivas.length}
  <ul aria-label="Da biblioteca">
    {#each vivas as c (`${c.tipo}:${c.id}`)}
      <li>
        <button type="button" class="abre" title={`Abrir ${c.nome}`} onclick={() => onabrir(c)}><Previa {oficina} coisa={c} l={128} a={76} /><strong>{c.nome}</strong><small>{c.sub}</small></button>
        <button type="button" class="mu-b ico mini x" aria-label={`Desligar ${c.nome}`} title="Desligar daqui (continua na biblioteca)" onclick={() => tirar(c)}><X size={12} /></button>
      </li>
    {/each}
  </ul>
{/if}

<style>
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 10px; }
  li { position: relative; }
  .abre { display: flex; flex-direction: column; width: 130px; padding: 0 0 6px; overflow: hidden; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); font: inherit; text-align: left; cursor: pointer; }
  .abre:hover { border-color: var(--sage); }
  strong { padding: 6px 8px 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
  small { padding: 0 8px; color: var(--muted); font-size: 11px; }
  .x { position: absolute; top: 4px; right: 4px; background: var(--menu); }
</style>
