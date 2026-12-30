<script lang="ts">
  // Um documento entregue pelo mestre, no meio da tela do jogador, com as páginas dele. Clicar aumenta; setas trocam de
  // página; Esc ou clicar fora fecha.
  import { ChevronLeft, ChevronRight, X } from 'lucide-svelte';

  let { paginas, titulo, total, mais = 0, onfechar }: { /** as que já chegaram, na ordem */ paginas: { id: string; url: string }[]; titulo: string; /** quantas páginas o documento tem */ total: number; /** quantos ainda esperam */ mais?: number; onfechar: () => void } = $props();
  let grande = $state(false);
  let i = $state(0);
  let lado = $state(1);
  const atual = $derived(paginas[Math.min(i, paginas.length - 1)]);
  let fundo = $state<HTMLDivElement>();
  function ir(d: number) {
    const n = Math.min(paginas.length - 1, Math.max(0, i + d));
    if (n === i) return;
    lado = d;
    i = n;
    fundo?.scrollTo({ top: 0 });
  }
</script>

<svelte:window onkeydowncapture={(e) => {
  if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); onfechar(); }
  else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && total > 1) { e.preventDefault(); e.stopImmediatePropagation(); ir(e.key === 'ArrowRight' ? 1 : -1); }
}} />

<div class="dr" role="dialog" aria-modal="true" aria-label={`Documento: ${titulo}`}>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div bind:this={fundo} class="dr-fundo" class:grande onclick={(e) => e.target === e.currentTarget && onfechar()}>
    {#key atual.id}<button type="button" class="dr-folha" class:vira={i > 0 || lado < 0} style:--lado={lado} aria-label={grande ? 'Ver a folha inteira' : 'Aumentar para ler'} title={grande ? 'Ver a folha inteira' : 'Aumentar para ler'} onclick={() => (grande = !grande)}><img src={atual.url} alt={total > 1 ? `${titulo}, página ${i + 1}` : titulo} draggable="false" /></button>{/key}
  </div>
  <footer>
    <strong title={titulo}>{titulo}</strong>
    {#if total > 1}
      <span class="dr-pags">
        <button type="button" class="dr-fechar" aria-label="Página anterior" disabled={!i} onclick={() => ir(-1)}><ChevronLeft size={15} /></button>
        <span>Página {i + 1} de {total}</span>
        <button type="button" class="dr-fechar" aria-label="Próxima página" disabled={i >= paginas.length - 1} onclick={() => ir(1)}><ChevronRight size={15} /></button>
      </span>
    {/if}
    <small>Fica guardado em Artes.</small>
    <button type="button" class="dr-fechar" onclick={onfechar}><X size={15} /> {mais ? `Próximo (${mais})` : 'Fechar'}</button>
  </footer>
</div>

<style>
  .dr { position: fixed; inset: 0; z-index: 90; display: flex; flex-direction: column; background: rgba(0, 0, 0, 0.82); animation: dr-luz 0.25s ease-out; }
  .dr-fundo { flex: 1; min-height: 0; display: flex; padding: 24px; overflow: hidden; }
  .dr-folha { display: flex; min-width: 0; min-height: 0; max-width: 100%; max-height: 100%; margin: auto; padding: 0; border: 0; background: none; cursor: zoom-in; animation: dr-chega 0.45s cubic-bezier(0.2, 0.9, 0.3, 1); }
  .dr-folha.vira { animation: dr-vira 0.22s ease-out; }
  .dr-folha:focus-visible { outline: 2px solid var(--sage); outline-offset: 4px; }
  img { display: block; max-width: 100%; max-height: calc(100vh - 100px); object-fit: contain; filter: drop-shadow(0 10px 26px rgba(0, 0, 0, 0.55)); }
  .grande { overflow: auto; }
  .grande .dr-folha { max-height: none; margin: 0 auto; cursor: zoom-out; }
  .grande img { width: min(1200px, calc(100vw - 64px)); max-height: none; }
  footer { flex: none; display: flex; align-items: center; justify-content: center; gap: 12px; padding: 9px 16px; background: var(--painel); border-top: 1px solid var(--borda); color: var(--texto); }
  strong { min-width: 0; font-family: var(--serif); font-weight: 400; font-size: 17px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  small { color: var(--muted); white-space: nowrap; }
  .dr-pags { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; white-space: nowrap; }
  .dr-fechar { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); color: var(--texto); cursor: pointer; font: inherit; white-space: nowrap; }
  .dr-pags .dr-fechar { padding: 6px 8px; }
  .dr-fechar:hover:not(:disabled) { background: var(--hover); }
  .dr-fechar:disabled { opacity: 0.4; cursor: default; }
  @keyframes dr-luz { from { opacity: 0; } }
  @keyframes dr-chega { from { opacity: 0; transform: translateY(40px) rotate(-3deg) scale(0.92); } }
  @keyframes dr-vira { from { opacity: 0; transform: translateX(calc(var(--lado) * 40px)); } }
</style>
