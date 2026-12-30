<script lang="ts">
  // As páginas de um documento, em miniatura, ao lado da folha: escolher, mudar a ordem, duplicar, tirar, pôr outra.
  import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from 'lucide-svelte';
  import type { Pagina } from '../livro';
  import type { Estilo } from './estilos';
  import Miniatura from './Miniatura.svelte';

  let { paginas, atual, textoDe, estilos, onescolher, onordem, onduplicar, ontirar, onnova }: {
    paginas: Pagina[];
    atual: string;
    textoDe: (id: string) => string;
    estilos: readonly Estilo[];
    onescolher: (id: string) => void;
    onordem: (ids: string[]) => void;
    onduplicar: (id: string) => void;
    ontirar: (id: string) => void;
    onnova: () => void;
  } = $props();

  let lista = $state<HTMLOListElement>();
  let levando = $state<{ id: string; ordem: string[]; y: number; andou: boolean } | null>(null);
  const naTela = $derived(levando ? levando.ordem.flatMap((i) => paginas.find((p) => p.c.id === i) ?? []) : paginas);
  function pegar(ev: PointerEvent, id: string) {
    if (ev.button !== 0) return;
    levando = { id, ordem: paginas.map((p) => p.c.id), y: ev.clientY, andou: false };
  }
  function mover(ev: PointerEvent) {
    if (!levando || !lista) return;
    if (!levando.andou && Math.abs(ev.clientY - levando.y) < 6) return;
    const i = [...lista.children].findIndex((li) => { const r = li.getBoundingClientRect(); return ev.clientY >= r.top && ev.clientY <= r.bottom; });
    const ordem = levando.ordem.filter((x) => x !== levando!.id);
    ordem.splice(i < 0 ? levando.ordem.indexOf(levando.id) : i, 0, levando.id);
    levando = { ...levando, ordem, andou: true };
  }
  function soltar() {
    const l = levando;
    levando = null;
    if (!l) return;
    if (l.andou) onordem(l.ordem);
    else onescolher(l.id);
  }
  function passo(id: string, d: number) {
    const ids = paginas.map((p) => p.c.id);
    const i = ids.indexOf(id);
    if (i + d < 0 || i + d >= ids.length) return;
    ids.splice(i, 1);
    ids.splice(i + d, 0, id);
    onordem(ids);
  }
</script>

<svelte:window onpointermove={mover} onpointerup={soltar} onpointercancel={() => (levando = null)} />

<nav class="paginas" aria-label="Páginas do documento">
  <ol bind:this={lista}>
    {#each naTela as p, i (p.c.id)}
      <li class:atual={p.c.id === atual} class:levando={levando?.andou && levando.id === p.c.id}>
        <button type="button" class="folha" aria-label={`Página ${i + 1}`} aria-current={p.c.id === atual ? 'page' : undefined} title="Arraste para mudar a ordem" onpointerdown={(ev) => pegar(ev, p.c.id)}
          onclick={(ev) => { if (!ev.detail) onescolher(p.c.id); }}><Miniatura folha={p.folha} texto={textoDe(p.c.id)} {estilos} l={84} a={104} /><span>{i + 1}</span></button>
        {#if p.c.id === atual}
          <span class="acoes">
            <button type="button" class="mu-b ico mini solto" aria-label="Página para cima" title="Para cima" disabled={!i} onclick={() => passo(p.c.id, -1)}><ArrowUp size={12} /></button>
            <button type="button" class="mu-b ico mini solto" aria-label="Página para baixo" title="Para baixo" disabled={i === paginas.length - 1} onclick={() => passo(p.c.id, 1)}><ArrowDown size={12} /></button>
            <button type="button" class="mu-b ico mini solto" aria-label="Duplicar a página" title="Duplicar a página" onclick={() => onduplicar(p.c.id)}><Copy size={12} /></button>
            <button type="button" class="mu-b ico mini solto" aria-label="Tirar a página" title="Mandar a página para a lixeira" onclick={() => ontirar(p.c.id)}><Trash2 size={12} /></button>
          </span>
        {/if}
      </li>
    {/each}
  </ol>
  <button type="button" class="mu-b mini" onclick={onnova}><Plus size={12} /> Página</button>
</nav>

<style>
  .paginas { display: flex; flex-direction: column; gap: 8px; min-height: 0; overflow: hidden; padding: 10px 0; border-right: 1px solid var(--borda); background: var(--painel); }
  .paginas > .mu-b { flex: none; align-self: center; }
  ol { flex: 0 1 auto; min-height: 0; overflow: hidden auto; list-style: none; margin: 0; padding: 0 4px; scrollbar-width: thin; display: flex; flex-direction: column; gap: 6px; }
  li { display: flex; flex-direction: column; align-items: center; padding: 6px 2px 2px; border: 1px solid transparent; border-radius: var(--raio-p); }
  li.atual { background: var(--sel); }
  li.levando { border-color: var(--sage); opacity: 0.8; }
  .folha { display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 0; border: 0; background: none; color: var(--muted); font: inherit; font-size: 11.5px; cursor: pointer; touch-action: none; user-select: none; }
  .atual .folha { color: var(--sage); font-weight: 600; }
  .acoes { display: flex; }
</style>
