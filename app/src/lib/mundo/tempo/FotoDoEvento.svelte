<script lang="ts">
  // A foto de um evento ou de uma pessoa da árvore: da Galeria (ou do computador, pela mesma janela), com recortar, filtros e tirar.
  import { Crop, ImagePlus, Images, WandSparkles, X } from 'lucide-svelte';
  import { urlBiblioteca } from '../../arquivos';
  import { daParaFiltrar, filtrarImagem } from '../../filtro/filtro';
  import { daParaRecortar, recortarImagem } from '../../recorte/recorte';
  import { escolherImagem } from '../../seletorImagem';

  let { imagem, titulo = 'Imagem do evento', onmudar }: { imagem: string | undefined; titulo?: string; onmudar: (c: string | undefined) => void } = $props();
  const url = $derived(imagem ? urlBiblioteca(imagem) : '');
  async function trocar(p: Promise<string | null>) {
    const c = await p;
    if (c) onmudar(c);
  }
  const daGaleria = () => trocar(escolherImagem({ titulo, atual: imagem }));
</script>

{#if imagem}
  <div class="foto" role="group" aria-label={titulo}>
    {#if url}<img src={url} alt="" draggable="false" />{:else}<span class="mu-vazio">Imagem não encontrada.</span>{/if}
    <span class="botoes">
      <button type="button" class="mu-b ico mini" aria-label="Trocar a imagem" title="Trocar por outra da Galeria" onclick={daGaleria}><Images size={13} /></button>
      {#if url && daParaRecortar(imagem)}<button type="button" class="mu-b ico mini" aria-label="Recortar a imagem" title="Recortar" onclick={() => trocar(recortarImagem(imagem))}><Crop size={13} /></button>{/if}
      {#if url && daParaFiltrar(imagem)}<button type="button" class="mu-b ico mini" aria-label="Filtros da imagem" title="Filtros" onclick={() => trocar(filtrarImagem(imagem))}><WandSparkles size={13} /></button>{/if}
      <button type="button" class="mu-b ico mini" aria-label="Tirar a imagem" title="Tirar a imagem" onclick={() => onmudar(undefined)}><X size={13} /></button>
    </span>
  </div>
{:else}
  <button type="button" class="mu-b mini por" onclick={daGaleria}><ImagePlus size={13} /> Pôr uma imagem</button>
{/if}

<style>
  .foto { position: relative; display: grid; place-items: center; aspect-ratio: 16 / 9; overflow: hidden; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .botoes { position: absolute; right: 5px; bottom: 5px; display: flex; gap: 3px; }
  .botoes .mu-b { background: var(--menu); }
  .por { justify-content: center; border-style: dashed; }
</style>
