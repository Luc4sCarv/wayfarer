<script lang="ts">
  // Depois de importar um Canvas: a pessoa mostra a pasta do Obsidian e as imagens e notas entram no lugar dos nomes.
  import { FolderOpen, Images } from 'lucide-svelte';
  import { extensaoValida } from '../arquivos';
  import { salvarItem } from '../biblioteca';
  import { LIMITES_CANVAS } from '../diario/canvas';
  import type { NoDiario } from '../diario/modelo';
  import { acharArquivo, comArquivos, contar, pendentesDoCanvas, textoDaNota } from './canvasObsidian';

  let { titulo, nos, ontrocar, onfechar }: { titulo: string; nos: NoDiario[]; ontrocar: (nos: NoDiario[]) => void; onfechar: () => void } = $props();
  const faltam = $derived(pendentesDoCanvas(nos));
  let trazendo = $state('');
  let recado = $state('');
  let pasta = $state<HTMLInputElement>();
  let soltas = $state<HTMLInputElement>();

  /** o app guarda png, jpg, webp e gif: o resto que o navegador abre vira png */
  async function guardar(f: File): Promise<string> {
    if (extensaoValida(f.name)) return (await salvarItem('Obsidian', f.name, new Uint8Array(await f.arrayBuffer()))).caminho;
    const b = await createImageBitmap(f);
    const c = document.createElement('canvas');
    c.width = b.width;
    c.height = b.height;
    c.getContext('2d')!.drawImage(b, 0, 0);
    b.close();
    const png = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/png'));
    if (!png) throw new Error('imagem ilegível');
    return (await salvarItem('Obsidian', f.name.replace(/\.[^.]*$/, '.png'), new Uint8Array(await png.arrayBuffer()))).caminho;
  }

  async function trazer(ev: Event) {
    const campo = ev.currentTarget as HTMLInputElement;
    const arquivos = [...(campo.files ?? [])].map((f) => ({ rel: f.webkitRelativePath || f.name, arquivo: f }));
    campo.value = '';
    if (!arquivos.length || trazendo) return;
    const pedidos = faltam;
    const achados = new Map<string, { img: string } | { texto: string }>();
    // a mesma imagem em dois cartões é um arquivo só
    const guardadas = new Map<File, string>();
    recado = '';
    for (const [i, p] of pedidos.entries()) {
      trazendo = `${i + 1} de ${pedidos.length}`;
      const f = acharArquivo(p.caminho, arquivos);
      if (!f) continue;
      try {
        if (p.tipo === 'nota') achados.set(p.id, { texto: textoDaNota(await f.text()).slice(0, LIMITES_CANVAS.texto) || p.caminho });
        else {
          if (!guardadas.has(f)) guardadas.set(f, await guardar(f));
          achados.set(p.id, { img: guardadas.get(f)! });
        }
      } catch { /* fica na lista do que faltou */ }
    }
    trazendo = '';
    if (achados.size) ontrocar(comArquivos(nos, achados));
    const resto = pedidos.filter((p) => !achados.has(p.id));
    if (!resto.length) return onfechar();
    recado = `Não encontrei ${resto.slice(0, 5).map((p) => p.caminho).join(', ')}${resto.length > 5 ? ` e mais ${resto.length - 5}` : ''}. Tente outra pasta.`;
  }
</script>

<div class="mu"><div class="mu-fundo" role="presentation">
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div class="mu-modal largo" role="dialog" aria-modal="true" aria-label="Trazer do Obsidian" tabindex="-1" onkeydown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onfechar(); } }}>
    <h2>Trazer do Obsidian</h2>
    <p>“{titulo}” usa {contar(faltam)} que {faltam.length === 1 ? 'fica' : 'ficam'} na pasta do Obsidian. Escolha essa pasta e tudo entra no lugar.</p>
    <p class="mu-vazio">O Windows pode perguntar se quer “carregar” os arquivos: nada sai deste computador, e só o que o mural usa é copiado.</p>
    {#if recado}<p class="recado" role="alert">{recado}</p>{/if}
    <div class="mu-botoes">
      <button type="button" class="mu-b" onclick={onfechar}>Agora não</button>
      <button type="button" class="mu-b" disabled={!!trazendo} onclick={() => soltas?.click()}><Images size={14} /> Escolher os arquivos</button>
      <button type="button" class="mu-b pri" disabled={!!trazendo} onclick={() => pasta?.click()}><FolderOpen size={14} /> {trazendo ? `Trazendo ${trazendo}…` : 'Escolher a pasta'}</button>
    </div>
    <input bind:this={pasta} type="file" webkitdirectory multiple hidden aria-label="Pasta do Obsidian" onchange={trazer} />
    <input bind:this={soltas} type="file" multiple accept="image/*,.md" hidden aria-label="Arquivos do Obsidian" onchange={trazer} />
  </div>
</div></div>

<style>
  p { margin: 0 0 10px; font-size: 13.5px; overflow-wrap: anywhere; }
  .recado { color: var(--erro); }
</style>
