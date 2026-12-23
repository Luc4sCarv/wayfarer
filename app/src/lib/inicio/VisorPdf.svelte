<script lang="ts">
  // Visualizador de PDF dentro do app. Lê o arquivo da biblioteca, cria um blob e mostra no visualizador nativo do WebView2
  // (Edge). Usado em "Mapas e recursos" e na galeria da mesa (mestre).
  import { onMount } from 'svelte';
  import { fade, scale } from 'svelte/transition';
  import { ExternalLink, X } from 'lucide-svelte';
  import { dur } from '../anim';
  import { abrirArquivoBiblioteca, arquivosDisponivel, lerArquivoBiblioteca } from '../arquivos';

  let { caminho, titulo, onfechar }: { caminho: string; titulo: string; onfechar: () => void } = $props();

  let url = $state('');
  let erro = $state('');

  onMount(() => {
    let vivo = true;
    let criada = '';
    void lerArquivoBiblioteca(caminho)
      .then((b) => {
        if (!vivo) return;
        criada = URL.createObjectURL(new Blob([b as BlobPart], { type: 'application/pdf' }));
        url = criada;
      })
      .catch((e) => (erro = e instanceof Error ? e.message : 'Não foi possível abrir o PDF.'));
    return () => {
      vivo = false;
      if (criada) URL.revokeObjectURL(criada);
    };
  });

  async function abrirFora() {
    try {
      await abrirArquivoBiblioteca(caminho);
    } catch (e) {
      erro = e instanceof Error ? e.message : String(e);
    }
  }
</script>

<svelte:window onkeydowncapture={(e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onfechar(); } }} />

<div class="fundo" transition:fade|global={{ duration: dur(140) }} role="presentation" onmousedown={(e) => e.target === e.currentTarget && onfechar()}>
  <div class="janela" transition:scale|global={{ duration: dur(160), start: 0.98 }} role="dialog" aria-modal="true" aria-label="PDF: {titulo}">
    <header>
      <strong title={titulo}>{titulo}</strong>
      {#if arquivosDisponivel()}
        <button type="button" class="sec" onclick={abrirFora} title="Abrir no leitor de PDF do Windows"><ExternalLink size={14} /> Abrir no Windows</button>
      {/if}
      <button type="button" class="x" aria-label="Fechar PDF" onclick={onfechar}><X size={16} /></button>
    </header>
    {#if erro}<p class="erro" role="alert">{erro}</p>{/if}
    {#if url}
      <iframe class="pdf" src={url} title={titulo}></iframe>
    {:else if !erro}
      <p class="msg">Abrindo…</p>
    {/if}
  </div>
</div>

<style>
  .fundo { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.75); display: grid; place-items: center; z-index: 80; }
  .janela { width: min(1100px, 94vw); height: 90vh; display: flex; flex-direction: column; background: var(--painel); border: 1px solid var(--borda); border-radius: var(--raio-g); overflow: hidden; box-shadow: var(--elev-3); }
  header { display: flex; align-items: center; gap: 10px; padding: 10px 12px 10px 16px; border-bottom: 1px solid var(--borda); }
  header strong { flex: 1; min-width: 0; font-family: var(--serif); font-weight: 400; font-size: 18px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sec { display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); color: var(--texto); font-size: 12.5px; cursor: pointer; }
  .sec:hover { background: var(--hover); }
  .x { display: grid; place-items: center; width: 30px; height: 30px; border: 0; border-radius: var(--raio-p); background: none; color: var(--muted); cursor: pointer; }
  .x:hover { background: var(--hover); color: var(--texto); }
  .pdf { flex: 1; width: 100%; border: 0; background: #fff; }
  .msg, .erro { margin: 16px; color: var(--muted); font-size: 13px; }
  .erro { color: var(--erro); }
</style>
