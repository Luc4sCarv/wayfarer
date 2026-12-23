<script lang="ts">
  // Janela por cima da ficha ("Ver como jogador", "Anotações e história"). Fica abaixo do aviso de rolagem (z 50).
  import type { Snippet } from 'svelte';
  import { X } from 'lucide-svelte';

  let { titulo, larga = false, onfechar, children }: { titulo: string; larga?: boolean; onfechar: () => void; children: Snippet } = $props();
  function focar(no: HTMLElement) {
    const antes = document.activeElement as HTMLElement | null;
    no.focus();
    return { destroy: () => antes?.focus?.() };
  }
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && onfechar()} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="fundo" onclick={(e) => e.target === e.currentTarget && onfechar()} onpointerover={(e) => e.stopPropagation()}>
  <div class="caixa" class:larga role="dialog" aria-modal="true" aria-label={titulo} tabindex="-1" use:focar>
    <header>
      <h2>{titulo}</h2>
      <button type="button" class="x" aria-label="Fechar" title="Fechar (Esc)" onclick={onfechar}><X size={16} /></button>
    </header>
    <div class="corpo">{@render children()}</div>
  </div>
</div>

<style>
  .fundo { position: fixed; inset: 0; z-index: 45; display: flex; align-items: flex-start; justify-content: center; padding: 16px; background: rgba(0, 0, 0, 0.55); }
  .caixa { width: min(440px, 100%); max-height: calc(100vh - 32px); display: flex; flex-direction: column; background: var(--painel); color: var(--texto); border: 1px solid var(--borda); border-radius: var(--raio); box-shadow: 0 12px 40px rgba(0, 0, 0, 0.35); }
  .caixa.larga { width: min(720px, 100%); }
  .caixa:focus { outline: none; }
  header { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-bottom: 1px solid var(--borda); }
  h2 { flex: 1; min-width: 0; margin: 0; font-family: var(--serif); font-weight: 400; font-size: 18px; }
  .x { display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--texto); cursor: pointer; }
  .x:hover { background: var(--hover); }
  .corpo { overflow: auto; min-height: 0; }
</style>
