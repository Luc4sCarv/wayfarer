<script lang="ts">
  import { onMount } from 'svelte';
  import { getCurrentWindow } from '@tauri-apps/api/window';
  import { ArrowLeft } from 'lucide-svelte';
  import { voltarMesa } from '../mesa/voltarMesa';

  let { titulo = '' }: { titulo?: string } = $props();

  const noTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
  let maximizada = $state(false);

  onMount(() => {
    if (!noTauri) return;
    const w = getCurrentWindow();
    const atualizar = () => w.isMaximized().then((m) => (maximizada = m));
    atualizar();
    const un = w.onResized(atualizar);
    return () => {
      un.then((f) => f());
    };
  });

  const w = () => getCurrentWindow();
</script>

{#if noTauri || $voltarMesa}
  <div class="barra" data-tauri-drag-region>
    {#if $voltarMesa}
      <button class="voltar" title="Sair da mesa e voltar: {$voltarMesa.rotulo}" aria-label="Voltar (sair da mesa)" onclick={$voltarMesa.acao}><ArrowLeft size={16} /><span class="vtxt">{$voltarMesa.rotulo}</span></button>
    {:else}
      <span class="titulo">{titulo}</span>
    {/if}
    <div class="botoes">{#if noTauri}
      <button class="b" aria-label="Minimizar" onclick={() => w().minimize()}>
        <svg width="10" height="10" viewBox="0 0 10 10"><path d="M0 5.5h10" stroke="currentColor" stroke-width="1" fill="none" /></svg>
      </button>
      <button class="b" aria-label={maximizada ? 'Restaurar' : 'Maximizar'} onclick={() => w().toggleMaximize()}>
        {#if maximizada}
          <svg width="10" height="10" viewBox="0 0 10 10"><path d="M2.5 2.5V.5h7v7h-2M.5 2.5h7v7h-7z" stroke="currentColor" stroke-width="1" fill="none" /></svg>
        {:else}
          <svg width="10" height="10" viewBox="0 0 10 10"><rect x="0.5" y="0.5" width="9" height="9" stroke="currentColor" stroke-width="1" fill="none" /></svg>
        {/if}
      </button>
      <button class="b fechar" aria-label="Fechar" onclick={() => w().close()}>
        <svg width="10" height="10" viewBox="0 0 10 10"><path d="M0 0l10 10M10 0L0 10" stroke="currentColor" stroke-width="1" fill="none" /></svg>
      </button>
    {/if}</div>
  </div>
{/if}

<style>
  .barra { height: 36px; flex: none; display: flex; justify-content: space-between; align-items: center; background: var(--janela); user-select: none; }
  .titulo { padding-left: 14px; font-size: 12px; color: var(--texto-2); pointer-events: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .voltar { display: flex; align-items: center; gap: 6px; height: 28px; max-width: 320px; margin-left: 6px; padding: 0 10px 0 6px; border: 0; border-radius: var(--raio); background: none; color: var(--texto); font-size: 13px; cursor: pointer; }
  .voltar:hover { background: var(--hover); color: var(--texto-forte); }
  .vtxt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .botoes { display: flex; }
  .b { width: 46px; height: 36px; border: 0; background: none; color: var(--texto); display: grid; place-items: center; cursor: default; padding: 0; }
  .b:hover { background: var(--hover); }
  .fechar:hover { background: #c42b1c; color: #fff; }
</style>
