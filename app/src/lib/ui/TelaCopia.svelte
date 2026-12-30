<script lang="ts">
  // Enquanto a cópia de segurança roda (uma vez, antes de o app abrir). Fechar no meio não estraga nada:
  // a cópia recomeça na próxima abertura.
  import TitleBar from '../inicio/TitleBar.svelte';

  let { andamento }: { andamento: { feitos: number; total: number } } = $props();
</script>

<div class="copia" data-testid="tela-copia">
  <TitleBar />
  <div class="meio" role="status" aria-live="polite">
    <h1>Guardando uma cópia dos seus dados</h1>
    <p>É só desta vez, antes de abrir a versão nova. Fichas, campanhas e imagens não saem do lugar.</p>
    {#if andamento.total}
      <progress max={andamento.total} value={andamento.feitos}></progress>
      <span class="n">{andamento.feitos} de {andamento.total} arquivos</span>
    {/if}
  </div>
</div>

<style>
  .copia { display: flex; flex-direction: column; height: 100vh; background: var(--janela); color: var(--texto); }
  .meio { flex: 1; display: grid; place-content: center; justify-items: center; gap: 10px; padding: 24px; text-align: center; }
  h1 { margin: 0; font-family: var(--serif); font-weight: 400; font-size: 24px; }
  p { margin: 0; max-width: 420px; color: var(--texto-2); font-size: 14px; }
  progress { width: min(320px, 80vw); accent-color: var(--sage); }
  .n { font-size: 12px; color: var(--texto-2); }
</style>
