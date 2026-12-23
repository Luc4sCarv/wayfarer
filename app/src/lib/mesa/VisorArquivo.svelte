<script lang="ts">
  // Mostra uma imagem, um vídeo ou um PDF já carregado (URL do app ou de blob). O PDF vai no visualizador nativo do WebView2.
  import { X } from 'lucide-svelte';

  let { url, titulo, tipo, onfechar }: { url: string; titulo: string; tipo: 'imagem' | 'video' | 'pdf'; onfechar: () => void } = $props();
</script>

<svelte:window onkeydowncapture={(e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onfechar(); } }} />

<div class="va-fundo" role="presentation" onmousedown={(e) => e.target === e.currentTarget && onfechar()}>
  <div class="va-janela" class:pdf={tipo === 'pdf'} role="dialog" aria-modal="true" aria-label={titulo}>
    <header>
      <strong title={titulo}>{titulo}</strong>
      <button type="button" aria-label="Fechar" onclick={onfechar}><X size={16} /></button>
    </header>
    {#if tipo === 'pdf'}
      <iframe src={url} title={titulo}></iframe>
    {:else if tipo === 'video'}
      <!-- svelte-ignore a11y_media_has_caption -->
      <video src={url} controls autoplay loop muted></video>
    {:else}
      <img src={url} alt={titulo} />
    {/if}
  </div>
</div>

<style>
  .va-fundo { position: fixed; inset: 0; z-index: 80; display: grid; place-items: center; background: rgba(0, 0, 0, 0.78); }
  .va-janela { display: flex; flex-direction: column; max-width: 94vw; max-height: 92vh; min-width: 280px; background: var(--painel); border: 1px solid var(--borda); border-radius: var(--raio-g); overflow: hidden; box-shadow: var(--elev-3); }
  .va-janela.pdf { width: min(1100px, 94vw); height: 90vh; }
  header { display: flex; align-items: center; gap: 10px; padding: 8px 10px 8px 14px; border-bottom: 1px solid var(--borda); color: var(--texto); }
  header strong { flex: 1; min-width: 0; font-family: var(--serif); font-weight: 400; font-size: 17px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  header button { display: grid; place-items: center; width: 30px; height: 30px; padding: 0; border: 0; border-radius: var(--raio-p); background: none; color: var(--muted); cursor: pointer; }
  header button:hover { background: var(--hover); color: var(--texto); }
  img, video { display: block; max-width: 94vw; max-height: calc(92vh - 50px); min-height: 0; object-fit: contain; margin: auto; }
  iframe { flex: 1; width: 100%; border: 0; background: #fff; }
</style>
