<script lang="ts">
  // As opções da imagem escolhida, numa linha embaixo da barra do texto.
  import { Trash2 } from 'lucide-svelte';
  import { faixa, type ImagemTexto, type Modo } from './formato';

  let { img, mestre, onmudar, onmestre, ontrocar, ontirar }: {
    img: ImagemTexto;
    mestre: boolean;
    onmudar: (img: ImagemTexto, junta?: string) => void;
    onmestre: () => void;
    ontrocar: () => void;
    ontirar: () => void;
  } = $props();
  const MODOS: [Modo, string, string][] = [['esq', 'À esquerda', 'O texto passa pela direita'], ['meio', 'Sozinha', 'Numa linha só dela'], ['dir', 'À direita', 'O texto passa pela esquerda'], ['atras', 'Atrás', 'Atrás do texto, em qualquer lugar'], ['frente', 'Na frente', 'Por cima do texto, em qualquer lugar']];
  const num = (k: 'l' | 'g' | 'o' | 's', padrao: number) => (ev: Event & { currentTarget: HTMLInputElement }) => {
    const v = faixa(k, Number(ev.currentTarget.value));
    onmudar({ ...img, [k]: v === padrao && k !== 'l' ? undefined : v }, `img-${k}`);
  };
  const solta = $derived(img.m === 'atras' || img.m === 'frente');
</script>

<div class="barra-img" role="group" aria-label="Opções da imagem">
  <div class="modos">{#each MODOS as [m, n, t] (m)}<button type="button" class="mu-b mini" title={t} aria-pressed={img.m === m} onclick={() => onmudar({ ...img, m, ...(m === 'atras' && img.o === undefined ? { o: 35 } : {}) })}>{n}</button>{/each}</div>
  <label>Tamanho<input type="range" aria-label="Tamanho da imagem" min="5" max="100" value={img.l} oninput={num('l', 40)} /></label>
  <label>Giro<input type="range" aria-label="Giro da imagem" min="-180" max="180" value={img.g ?? 0} oninput={num('g', 0)} /></label>
  <label>Opacidade<input type="range" aria-label="Opacidade da imagem" min="5" max="100" value={img.o ?? 100} oninput={num('o', 100)} /></label>
  {#if !solta}<label>Espaço<input type="range" aria-label="Espaço até o texto" min="0" max="80" value={img.s ?? 14} oninput={num('s', 14)} /></label>{/if}
  {#if img.m === 'esq' || img.m === 'dir'}<label title="Para imagem com fundo transparente: o texto acompanha o desenho"><input type="checkbox" checked={!!img.q} onchange={(ev) => onmudar({ ...img, q: ev.currentTarget.checked || undefined })} /> Seguir o desenho</label>{/if}
  <input type="text" aria-label="Descrição da imagem" placeholder="Descrição" maxlength="300" value={img.d ?? ''} onchange={(ev) => onmudar({ ...img, d: ev.currentTarget.value.trim() || undefined })} />
  <button type="button" class="mu-b mini" aria-pressed={mestre} onclick={onmestre}>Só do mestre</button>
  <button type="button" class="mu-b mini" onclick={ontrocar}>Trocar</button>
  <button type="button" class="mu-b ico mini" aria-label="Tirar a imagem do texto" title="Tirar a imagem do texto" onclick={ontirar}><Trash2 size={13} /></button>
</div>

<style>
  .barra-img { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; padding: 5px 0; border-bottom: 1px solid var(--borda); font-size: 12px; color: var(--muted); }
  .modos { display: flex; flex-wrap: wrap; gap: 2px; }
  [aria-pressed='true'] { border-color: var(--sage) !important; background: var(--sel) !important; color: var(--sage) !important; }
  label { display: inline-flex; align-items: center; gap: 5px; }
  input[type='range'] { width: 58px; padding: 0 !important; height: 20px !important; accent-color: var(--sage); }
  input[type='text'] { width: 96px; height: 26px !important; font-size: 12px !important; }
</style>
