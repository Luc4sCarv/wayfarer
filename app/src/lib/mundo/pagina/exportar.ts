// O PNG e o PDF de um documento: uma cópia do HTML da folha, com imagens e fontes dentro, desenhada num canvas.
// Peça ou trecho só do mestre é tirado da cópia antes de tudo.
import type { Lingua } from '../../lingua/modelo';
import { mount, tick, unmount } from 'svelte';
import type { Estilo } from './estilos';
import { PX, areaDaFolha, type Folha } from './folha';
import FolhaVisual from './FolhaVisual.svelte';
import cssDaFolha from './folha.css?inline';
import { familiaDaLingua, montarFonte } from './fonteDaLingua';

/** pontos do PNG por ponto da tela (~240 por polegada), sem passar do que o PC aguenta */
const QUALIDADE = 2.5;
const LADO_MAX = 8000;

const base64 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};
async function baixar(url: string): Promise<Blob> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`arte não abriu (${r.status})`);
  return r.blob();
}
const guardadas = new Map<string, Promise<string>>();
/** a imagem como texto, diminuída ao que a folha usa */
function embutir(url: string, largura: number): Promise<string> {
  if (!url || url.startsWith('data:')) return Promise.resolve(url);
  const chave = `${Math.ceil(largura / 200)}|${url}`;
  let r = guardadas.get(chave);
  if (!r) {
    r = (async () => {
      const b = await createImageBitmap(await baixar(url));
      const k = Math.min(1, (Math.ceil(largura / 200) * 200) / b.width);
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(b.width * k));
      c.height = Math.max(1, Math.round(b.height * k));
      const g = c.getContext('2d')!;
      g.imageSmoothingQuality = 'high';
      g.drawImage(b, 0, 0, c.width, c.height);
      b.close();
      return c.toDataURL('image/webp', 0.94);
    })();
    r.catch(() => guardadas.delete(chave));
    if (guardadas.size > 60) guardadas.clear();
    guardadas.set(chave, r);
  }
  return r;
}

/** as fontes que a folha usa, dentro do CSS */
async function fontesDe(el: HTMLElement, linguas: readonly Lingua[]): Promise<string> {
  const usadas = new Set<string>();
  const somar = (lista: string) => {
    for (const x of lista.split(',')) usadas.add(x.trim().replace(/^["']|["']$/g, ''));
  };
  for (const e of [el, ...el.querySelectorAll<HTMLElement>('*')]) {
    const s = getComputedStyle(e);
    somar(s.fontFamily);
    const gigante = s.getPropertyValue('--letra-fonte');
    if (gigante) somar(gigante);
  }
  await document.fonts.ready;
  const chave = (familia: string, peso: string, estilo: string, faixa: string) => `${familia.replace(/["']/g, '')}|${peso}|${estilo}|${faixa.replace(/\s/g, '').toLowerCase()}`;
  const carregadas = new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => chave(f.family, f.weight, f.style, f.unicodeRange || 'U+0-10FFFF')));
  const regras: Promise<string>[] = [];
  for (const folha of document.styleSheets) {
    let lista: CSSRuleList;
    try { lista = folha.cssRules; } catch { continue; }
    for (const r of lista) {
      if (!(r instanceof CSSFontFaceRule)) continue;
      const v = (k: string) => r.style.getPropertyValue(k);
      const familia = v('font-family').replace(/["']/g, '');
      if (!usadas.has(familia) || !carregadas.has(chave(familia, v('font-weight') || 'normal', v('font-style') || 'normal', v('unicode-range') || 'U+0-10FFFF'))) continue;
      const url = /url\(["']?([^"')]+)/.exec(v('src'))?.[1];
      if (!url) continue;
      regras.push(baixar(new URL(url, folha.href ?? document.baseURI).href).then(async (b) => `@font-face{font-family:'${familia}';font-weight:${v('font-weight') || 400};font-style:${v('font-style') || 'normal'};${v('unicode-range') ? `unicode-range:${v('unicode-range')};` : ''}src:url(data:font/woff2;base64,${base64(new Uint8Array(await b.arrayBuffer()))})}`));
    }
  }
  for (const l of linguas) if (usadas.has(familiaDaLingua(l.id))) regras.push(Promise.resolve(`@font-face{font-family:'${familiaDaLingua(l.id)}';src:url(data:font/ttf;base64,${base64(montarFonte(l.letras))})}`));
  return (await Promise.all(regras)).join('\n');
}

/** Uma página que não está na tela: montada fora da vista, desenhada e tirada. O que chega aqui já vem sem o que é do mestre. */
export async function desenharPagina(p: { folha: Folha; texto: string }, estilos: readonly Estilo[], linguas: readonly Lingua[]): Promise<HTMLCanvasElement> {
  const fora = document.createElement('div');
  fora.style.cssText = 'position:fixed;left:-30000px;top:0;pointer-events:none';
  fora.inert = true;
  document.body.append(fora);
  const v = mount(FolhaVisual, { target: fora, props: { folha: p.folha, conteudo: p.texto, estilos } });
  try {
    await tick();
    // imagens carregadas (e o contorno delas, que o texto segue) antes da cópia
    await Promise.all([...fora.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
    if (/;q=1/.test(p.texto)) await new Promise((r) => setTimeout(r, 400));
    await document.fonts.ready;
    return await desenharFolha(fora.querySelector<HTMLElement>('.wf-folha')!, p.folha, linguas);
  } finally {
    void unmount(v);
    fora.remove();
  }
}

export async function desenharFolha(el: HTMLElement, folha: Folha, linguas: readonly Lingua[]): Promise<HTMLCanvasElement> {
  const area = areaDaFolha(folha);
  const w = area.w * PX;
  const h = area.h * PX;
  const k = Math.min(QUALIDADE, LADO_MAX / Math.max(w, h));
  const copia = el.cloneNode(true) as HTMLElement;
  copia.style.transform = 'none';
  // a moldura pode começar antes da folha
  copia.style.marginLeft = `${-area.x * PX}px`;
  copia.style.marginTop = `${-area.y * PX}px`;
  for (const x of copia.querySelectorAll('[data-mestre], [data-so-mestre], .pino, .mu-falta, .wf-falta')) x.remove();
  // a peça do mestre também sai pelo que está guardado, não só pela marca na tela
  for (const p of folha.pecas) if (p.mestre) copia.querySelector(`[data-peca="${p.id}"]`)?.remove();
  for (const x of copia.querySelectorAll('[contenteditable], [data-mencao], [title], [aria-label]')) for (const a of ['contenteditable', 'data-mencao', 'title', 'aria-label']) x.removeAttribute(a);

  const larguraDe = new Map(folha.pecas.map((p) => [p.id, p.w * PX * k]));
  const trabalhos: Promise<void>[] = [];
  for (const im of copia.querySelectorAll('img')) {
    const id = im.closest<HTMLElement>('[data-peca]')?.dataset.peca;
    trabalhos.push(embutir(im.getAttribute('src') ?? '', (id && larguraDe.get(id)) || w * k).then((u) => im.setAttribute('src', u)));
  }
  for (const im of copia.querySelectorAll('image')) trabalhos.push(embutir(im.getAttribute('href') ?? '', w * k).then((u) => im.setAttribute('href', u)));
  for (const e of copia.querySelectorAll<HTMLElement>('.wf-traco, .wf-moldura')) {
    const url = /url\(["']?(.+?)["']?\)$/.exec(e.style.maskImage)?.[1] ?? '';
    const id = e.closest<HTMLElement>('[data-peca]')?.dataset.peca;
    trabalhos.push(embutir(url, (id && larguraDe.get(id)) || w * k).then((u) => void (e.style.maskImage = `url("${u}")`)));
  }
  const [fontes] = await Promise.all([fontesDe(el, linguas), ...trabalhos]);

  const estilo = document.createElement('style');
  estilo.textContent = `${fontes}\n${cssDaFolha}`;
  copia.prepend(estilo);
  const xml = new XMLSerializer().serializeToString(copia);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(w * k)}" height="${Math.round(h * k)}" viewBox="0 0 ${w} ${h}"><foreignObject width="${w}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" style="display:flow-root">${xml}</div></foreignObject></svg>`;
  const im = new Image();
  // num blob: o canvas ficaria travado para leitura
  im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await im.decode();
  const c = document.createElement('canvas');
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const g = c.getContext('2d')!;
  // as fontes e imagens de dentro podem chegar um instante depois do desenho
  for (let i = 0; i < 2; i++) {
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(im, 0, 0, c.width, c.height);
    if (!i) await new Promise((r) => setTimeout(r, 120));
  }
  return c;
}

const emBlob = (c: HTMLCanvasElement, tipo: string, q?: number) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('a imagem não pôde ser montada'))), tipo, q));
export const emPng = (c: HTMLCanvasElement) => emBlob(c, 'image/png');
/** menor que o PNG e com o rasgo transparente: é o que vai pela rede */
export const emWebp = (c: HTMLCanvasElement) => emBlob(c, 'image/webp', 0.92);

export interface PaginaPdf {
  jpeg: Uint8Array;
  px: number;
  py: number;
  /** mm */
  w: number;
  h: number;
}
/** um PDF com cada folha como imagem */
export function montarPdf(paginas: readonly PaginaPdf[]): Uint8Array {
  const pt = (v: number) => ((v * 72) / 25.4).toFixed(2);
  const enc = new TextEncoder();
  const partes: Uint8Array[] = [];
  let n = 0;
  const por = (x: string | Uint8Array) => {
    const b = typeof x === 'string' ? enc.encode(x) : x;
    partes.push(b);
    n += b.length;
  };
  const onde: number[] = [];
  const objeto = (i: number, corpo: string, dados?: Uint8Array) => {
    onde[i] = n;
    por(`${i} 0 obj\n${corpo}\n`);
    if (dados) {
      por('stream\n');
      por(dados);
      por('\nendstream\n');
    }
    por('endobj\n');
  };

  por('%PDF-1.4\n');
  objeto(1, '<< /Type /Catalog /Pages 2 0 R >>');
  // três objetos por página: ela, a imagem e o desenho
  objeto(2, `<< /Type /Pages /Kids [${paginas.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] /Count ${paginas.length} >>`);
  for (const [i, { jpeg, px, py, w, h }] of paginas.entries()) {
    const k = 3 + i * 3;
    const pinta = enc.encode(`q ${pt(w)} 0 0 ${pt(h)} 0 0 cm /F Do Q`);
    objeto(k, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pt(w)} ${pt(h)}] /Resources << /XObject << /F ${k + 1} 0 R >> >> /Contents ${k + 2} 0 R >>`);
    objeto(k + 1, `<< /Type /XObject /Subtype /Image /Width ${px} /Height ${py} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
    objeto(k + 2, `<< /Length ${pinta.length} >>`, pinta);
  }
  const tabela = n;
  const total = 3 + paginas.length * 3;
  por(`xref\n0 ${total}\n0000000000 65535 f \n${onde.slice(1).map((x) => `${String(x).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${tabela}\n%%EOF\n`);
  const r = new Uint8Array(n);
  let i = 0;
  for (const p of partes) {
    r.set(p, i);
    i += p.length;
  }
  return r;
}
async function paginaPdf(c: HTMLCanvasElement, folha: Folha): Promise<PaginaPdf> {
  // o JPEG não tem transparência: fora do rasgo fica branco
  const b = document.createElement('canvas');
  b.width = c.width;
  b.height = c.height;
  const g = b.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, b.width, b.height);
  g.drawImage(c, 0, 0);
  const jpeg = new Uint8Array(await (await emBlob(b, 'image/jpeg', 0.92)).arrayBuffer());
  const { w, h } = areaDaFolha(folha);
  return { jpeg, px: b.width, py: b.height, w, h };
}
export async function emPdf(paginas: readonly { c: HTMLCanvasElement; folha: Folha }[]): Promise<Blob> {
  const l: PaginaPdf[] = [];
  for (const p of paginas) l.push(await paginaPdf(p.c, p.folha));
  return new Blob([montarPdf(l) as BlobPart], { type: 'application/pdf' });
}
