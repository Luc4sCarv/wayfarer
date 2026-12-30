// Põe na tela a aparência de um parágrafo e o lugar de uma imagem, a partir da marca guardada (formato.ts).
import { lerArquivoBiblioteca, mimeDeArquivo } from '../../arquivos';
import { urlDaArte } from './acervo';
import { ehDaCasa } from './folha';
import type { TipoBloco } from '../texto';
import { caixaDaImagem, silhueta, type Silhueta } from './contorno';
import { aparencia, type Estilo } from './estilos';
import { escreverMarca, lerMarca, type Formato, type ImagemTexto } from './formato';

export const ehImagem = (p: Element | null | undefined): boolean => (p as HTMLElement | null)?.dataset?.t === 'img';
export const formatoDe = (p: HTMLElement): Formato => lerMarca(p.dataset.marca ?? '')?.f ?? {};
export const imagemDe = (p: HTMLElement): ImagemTexto => lerMarca(p.dataset.marca ?? '')!.img!;
export function porFormato(p: HTMLElement, f: Formato) {
  const s = escreverMarca({ f }).trim();
  if (s) p.dataset.marca = s;
  else p.removeAttribute('data-marca');
}
export const porImagem = (p: HTMLElement, img: ImagemTexto) => void (p.dataset.marca = escreverMarca({ img }));

/** o desenho de cada imagem, medido uma vez */
const silhuetas = new Map<string, Promise<Silhueta | null>>();
function medir(src: string): Promise<Silhueta | null> {
  let r = silhuetas.get(src);
  if (!r) {
    r = (async () => {
      const b = await createImageBitmap(ehDaCasa(src) ? await (await fetch(urlDaArte(src))).blob() : new Blob([(await lerArquivoBiblioteca(src)) as BlobPart], { type: mimeDeArquivo(src) }));
      const k = Math.min(1, 160 / Math.max(b.width, b.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(b.width * k));
      c.height = Math.max(1, Math.round(b.height * k));
      const g = c.getContext('2d', { willReadFrequently: true })!;
      g.drawImage(b, 0, 0, c.width, c.height);
      b.close();
      return silhueta(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
    })().catch(() => null);
    silhuetas.set(src, r);
  }
  return r;
}

export function montarImagem(p: HTMLElement) {
  p.contentEditable = 'false';
  const caixa = document.createElement('span');
  caixa.className = 'mu-caixa';
  const im = document.createElement('img');
  im.draggable = false;
  im.onload = () => vestirImagem(p);
  im.onerror = () => p.classList.add('mu-falta');
  // atrás do texto o clique cai no texto: este marcador, por cima de tudo, é por onde ela é escolhida
  const pino = document.createElement('span');
  pino.className = 'pino';
  pino.title = 'Imagem atrás do texto';
  caixa.append(im);
  p.replaceChildren(caixa, pino);
}

const contornos = new WeakMap<HTMLElement, { src: string; s: Silhueta | null }>();
/** `img`: como ficaria (enquanto se arrasta); sem ele, como está guardada */
export function vestirImagem(p: HTMLElement, img = imagemDe(p)) {
  const caixa = p.firstElementChild as HTMLElement;
  const im = caixa.firstElementChild as HTMLImageElement;
  const url = urlDaArte(img.src);
  if (url && im.getAttribute('src') !== url) im.src = url;
  p.classList.toggle('mu-falta', !url);
  im.alt = img.d ?? '';
  p.dataset.modo = img.m;
  const prop = im.naturalWidth ? im.naturalHeight / im.naturalWidth : 0.75;
  const c0 = contornos.get(p);
  const s = img.q && c0?.src === img.src ? c0.s : null;
  if (img.q && c0?.src !== img.src) void medir(img.src).then((achada) => {
    contornos.set(p, { src: img.src, s: achada });
    if (p.isConnected && p.dataset.marca) vestirImagem(p);
  });
  const c = caixaDaImagem(prop, img.g ?? 0, s);
  const solta = img.m === 'atras' || img.m === 'frente';
  const largura = `${Math.min(solta ? 160 : 100, img.l * c.w)}%`;
  const folga = img.s ?? 14;
  p.style.cssText = '';
  const pino = p.lastElementChild as HTMLElement;
  pino.style.cssText = `margin-left: ${Math.min(96, Math.max(0, img.x ?? 0))}%; margin-top: ${img.y ?? 0}%;`;
  caixa.style.cssText = `aspect-ratio: 1 / ${c.prop};`;
  if (solta) {
    caixa.style.width = largura;
    // em % da largura da coluna, para o conjunto encolher junto
    caixa.style.marginLeft = `${img.x ?? 0}%`;
    caixa.style.marginTop = `${img.y ?? 0}%`;
  } else {
    p.style.width = largura;
    if (img.m === 'meio') p.style.margin = `${folga}px auto`;
    else {
      p.style.margin = img.m === 'esq' ? `4px ${folga}px ${folga}px 0` : `4px 0 ${folga}px ${folga}px`;
      if (c.forma) {
        p.style.shapeOutside = c.forma;
        p.style.setProperty('shape-margin', `${folga}px`);
      }
    }
  }
  im.style.cssText = `width: ${100 / c.w}%; transform: translate(-50%, -50%) rotate(${img.g ?? 0}deg); opacity: ${(img.o ?? 100) / 100};`;
}

const DA_ESCRITA = ['--escrita', '--escrita-w', '--escrita-h'];
export function vestir(p: HTMLElement, estilos: readonly Estilo[]) {
  if (ehImagem(p)) return vestirImagem(p);
  if (!p.dataset.marca && !p.style.length) return;
  const { css, letra } = aparencia(formatoDe(p), (p.dataset.t as TipoBloco | undefined) ?? 'p', estilos);
  for (const k of [...p.style]) if (!DA_ESCRITA.includes(k)) p.style.removeProperty(k);
  for (const [k, v] of Object.entries(css)) p.style.setProperty(k, v);
  p.toggleAttribute('data-letra', letra > 0);
}
