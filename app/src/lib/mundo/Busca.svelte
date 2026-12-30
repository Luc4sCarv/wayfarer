<script lang="ts">
  // Busca única do mundo (Ctrl+K): entradas, murais, mapas, línguas e capítulos, sem diferenciar acentos.
  import { onMount } from 'svelte';
  import { FileText, Languages, LayoutDashboard, Map as IconeMapa, Search, Workflow } from 'lucide-svelte';
  import IconeTipo from './IconeTipo.svelte';
  import { buscarNoMundo, capitulosDe, type Resultado } from './nomes';
  import type { Oficina } from './oficina.svelte';
  import { tipoPorId } from './modelo';

  let { oficina, onescolher, onfechar }: {
    oficina: Oficina;
    onescolher: (r: Resultado) => void;
    onfechar: () => void;
  } = $props();

  let termo = $state('');
  let vez = $state(0);
  let campo = $state<HTMLInputElement>();
  const achados = $derived(buscarNoMundo(termo, oficina.entradas.values(), oficina.murais, oficina.mapas.values(), 40, oficina.linguas, capitulosDe(oficina.livros, oficina.textos)));
  const fluxo = (r: Resultado) => !!oficina.estado.murais.get(r.id)?.fluxo;
  const rotulo = (r: Resultado) => (r.tipo === 'mural' ? (fluxo(r) ? 'Fluxograma' : 'Mural') : r.tipo === 'mapa' ? 'Mapa' : r.tipo === 'lingua' ? 'Língua' : r.tipo === 'capitulo' ? 'Capítulo' : tipoPorId(oficina.meta, oficina.entradas.get(r.id)?.tipo ?? '').nome);

  onMount(() => {
    const antes = document.activeElement as HTMLElement | null;
    campo?.focus();
    return () => antes?.isConnected && antes.focus({ preventScroll: true });
  });
  function tecla(ev: KeyboardEvent) {
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); onfechar(); }
    else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (achados.length) vez = (vez + (ev.key === 'ArrowDown' ? 1 : achados.length - 1)) % achados.length;
    } else if (ev.key === 'Enter' && achados[vez]) { ev.preventDefault(); onescolher(achados[vez]); }
  }
</script>

<div class="mu-fundo" role="presentation" onpointerdown={(e) => { if (e.target === e.currentTarget) onfechar(); }}>
  <div class="mu-modal" role="dialog" aria-modal="true" aria-label="Buscar no mundo" tabindex="-1" onkeydown={tecla}>
    <label class="campo"><Search size={16} /><input bind:this={campo} type="search" aria-label="Buscar no mundo" placeholder="Nome, apelido, etiqueta ou palavra do texto…" bind:value={termo} oninput={() => (vez = 0)} /></label>
    {#if termo.trim()}
      <ul role="listbox" aria-label="Resultados">
        {#each achados as r, i (r.tipo + r.id)}
          <li role="option" aria-selected={vez === i}>
            <button type="button" class:sel={vez === i} onclick={() => onescolher(r)}>
              {#if r.tipo === 'mural' && fluxo(r)}<Workflow size={15} />{:else if r.tipo === 'mural'}<LayoutDashboard size={15} />{:else if r.tipo === 'mapa'}<IconeMapa size={15} />{:else if r.tipo === 'lingua'}<Languages size={15} />{:else if r.tipo === 'capitulo'}<FileText size={15} />{:else}<IconeTipo tipo={oficina.entradas.get(r.id)?.tipo ?? 'outro'} tamanho={15} />{/if}
              <span class="nome">{r.nome}</span><small>{rotulo(r)}</small>
              {#if r.trecho}<span class="trecho">{r.trecho}</span>{/if}
            </button>
          </li>
        {:else}
          <li class="mu-vazio">Nada encontrado.</li>
        {/each}
      </ul>
    {/if}
  </div>
</div>

<style>
  .campo { display: flex; align-items: center; gap: 8px; color: var(--muted); }
  .campo input { flex: 1; }
  ul { list-style: none; margin: 0; padding: 0; overflow-y: auto; min-height: 0; }
  li button { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; width: 100%; padding: 8px 10px; border: 0; border-radius: var(--raio-p); background: none; color: var(--texto); font: inherit; font-size: 13.5px; text-align: left; cursor: pointer; }
  li button:hover, li button.sel { background: var(--sel); }
  li button :global(svg) { flex: none; }
  .nome { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
  small { color: var(--muted); }
  .trecho { flex-basis: 100%; padding-left: 23px; color: var(--muted); font-size: 12px; font-style: italic; overflow-wrap: anywhere; }
</style>
