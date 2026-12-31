// Imagem de fundo do mapa: reduz e comprime ao enviar (PC fraco) e gera a miniatura da página.
// A parte de cálculo é TS puro (testada); a de decodificar/codificar usa canvas e só roda no navegador/WebView.
import { novoIdImagem } from './paginas';
import { ehAnimavel, erroDeLadoAnimado, erroDeTamanhoAnimado, mimeDoArquivo } from './midia';
import { abrirMidia } from './midiaNavegador';
import { lerDensidade } from '../densidade';

/** Maior lado da imagem guardada. */
export const LADO_MAX = 4096;
/** o mapa feito no Mundos vem com mais pontos do que o tamanho dele na página (ver densidade.ts) */
export const LADO_MAX_DENSO = 5120;
export const QUALIDADE = 0.9;
export const MINIATURA_L = 160;
export const MINIATURA_A = 100;
/** Maior arquivo aceito na origem (antes de reduzir). */
export const TAMANHO_MAX_ORIGEM = 60 * 1024 * 1024;

/** Reduz mantendo a proporção até o maior lado caber em `max` (não amplia). */
export function dimensoesReduzidas(l: number, a: number, max = LADO_MAX): { largura: number; altura: number; reduziu: boolean } {
  if (!(l > 0 && a > 0)) return { largura: 0, altura: 0, reduziu: false };
  const maior = Math.max(l, a);
  if (maior <= max) return { largura: Math.round(l), altura: Math.round(a), reduziu: false };
  const k = max / maior;
  return { largura: Math.max(1, Math.round(l * k)), altura: Math.max(1, Math.round(a * k)), reduziu: true };
}

/** Recorte "cobrir" da imagem para a miniatura: devolve o retângulo da origem. */
export function recorteCobrir(l: number, a: number, destL = MINIATURA_L, destA = MINIATURA_A) {
  const k = Math.max(destL / l, destA / a);
  const w = destL / k;
  const h = destA / k;
  return { sx: (l - w) / 2, sy: (a - h) / 2, sw: w, sh: h };
}

export const extensaoDoMime = (mime: string) => (mime === 'image/png' ? 'png' : mime === 'image/jpeg' ? 'jpg' : mime === 'image/gif' ? 'gif' : mime === 'video/webm' ? 'webm' : mime === 'video/mp4' ? 'mp4' : 'webp');
/** Nome do arquivo guardado: o id de rede + extensão. */
export const nomeDoFundo = (id: string, mime: string) => `${id}.${extensaoDoMime(mime)}`;

export interface FundoPreparado {
  id: string;
  bytes: Uint8Array;
  mime: string;
  largura: number;
  altura: number;
  /** quanto a imagem encolhe na página (1 = um ponto por ponto) */
  escala?: number;
  miniatura: string | null;
  /** cor mais prevalente (#rrggbb) ou null */
  cor: string | null;
}

type Fonte = ImageBitmap | HTMLImageElement | HTMLCanvasElement;

function criarCanvas(l: number, a: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = l;
  c.height = a;
  return c;
}
const paraBlob = (c: HTMLCanvasElement, mime: string, q: number) => new Promise<Blob | null>((ok) => c.toBlob(ok, mime, q));

/**
 * Cor mais prevalente de uma imagem: agrupa os pixels opacos em baldes de 4 bits por canal e devolve a média do balde mais cheio.
 * `rgba` vem de uma amostra pequena (ex.: 48x48), então é barato.
 */
export function corPrevalente(rgba: ArrayLike<number>): string | null {
  const cont = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue;
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
    const k = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const e = cont.get(k);
    if (e) { e.n++; e.r += r; e.g += g; e.b += b; } else cont.set(k, { n: 1, r, g, b });
  }
  let melhor: { n: number; r: number; g: number; b: number } | null = null;
  for (const e of cont.values()) if (!melhor || e.n > melhor.n) melhor = e;
  if (!melhor) return null;
  const h = (v: number) => Math.round(v / melhor!.n).toString(16).padStart(2, "0");
  return `#${h(melhor.r)}${h(melhor.g)}${h(melhor.b)}`;
}

function corDe(fonte: Fonte): string | null {
  try {
    const c = criarCanvas(48, 48);
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(fonte, 0, 0, 48, 48);
    return corPrevalente(ctx.getImageData(0, 0, 48, 48).data);
  } catch {
    return null;
  }
}

export function miniaturaDe(fonte: Fonte, l: number, a: number): string | null {
  try {
    const c = criarCanvas(MINIATURA_L, MINIATURA_A);
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.imageSmoothingQuality = 'high';
    const r = recorteCobrir(l, a);
    ctx.drawImage(fonte, r.sx, r.sy, r.sw, r.sh, 0, 0, MINIATURA_L, MINIATURA_A);
    return c.toDataURL('image/jpeg', 0.7);
  } catch {
    return null;
  }
}

/**
 * Lê a imagem enviada, reduz (maior lado <= 4096; mapa denso, 5120) e recomprime em WebP (mantém transparência).
 * Se o resultado ficar maior que o original e nada precisou ser reduzido, guarda o original.
 */
export async function prepararFundo(arquivo: Blob): Promise<FundoPreparado> {
  const mimeAnim = mimeDoArquivo(arquivo.type, (arquivo as File).name ?? '');
  if (ehAnimavel(mimeAnim)) return prepararFundoAnimado(arquivo, mimeAnim);
  if (arquivo.size > TAMANHO_MAX_ORIGEM) throw new Error('Imagem grande demais (máximo 60 MB).');
  let fonte: Fonte;
  try {
    fonte = await createImageBitmap(arquivo);
  } catch {
    throw new Error('Não foi possível ler a imagem. Use PNG, JPG, WEBP ou GIF.');
  }
  const l0 = fonte.width;
  const a0 = fonte.height;
  const densidade = lerDensidade(new Uint8Array(await arquivo.slice(0, 4096).arrayBuffer()));
  const d = dimensoesReduzidas(l0, a0, densidade > 1 ? LADO_MAX_DENSO : LADO_MAX);
  const escala = densidade > 1 ? { escala: l0 / densidade / d.largura } : {};
  const c = criarCanvas(d.largura, d.altura);
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Não foi possível processar a imagem.');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(fonte, 0, 0, d.largura, d.altura);
  let blob = await paraBlob(c, 'image/webp', QUALIDADE);
  let mime = 'image/webp';
  if (!blob || blob.type !== 'image/webp') {
    blob = await paraBlob(c, 'image/jpeg', QUALIDADE);
    mime = 'image/jpeg';
  }
  const origemOk = ['image/png', 'image/jpeg', 'image/webp'].includes(arquivo.type);
  if (blob && !(blob.size > arquivo.size && !d.reduziu && origemOk)) {
    const miniatura = miniaturaDe(c, d.largura, d.altura);
    if ('close' in fonte) fonte.close();
    return { id: novoIdImagem(), bytes: new Uint8Array(await blob.arrayBuffer()), mime, largura: d.largura, altura: d.altura, ...escala, miniatura, cor: corDe(c) };
  }
  const miniatura = miniaturaDe(c, d.largura, d.altura);
  if ('close' in fonte) fonte.close();
  return { id: novoIdImagem(), bytes: new Uint8Array(await arquivo.arrayBuffer()), mime: arquivo.type, largura: l0, altura: a0, ...escala, miniatura, cor: corDe(c) };
}


/**
 * GIF, WebM e MP4 (Y7): o arquivo vai como está (não dá para recomprimir sem perder o movimento), com limite de tamanho (rede) e de lado.
 * O 1º quadro dá a miniatura e a cor prevalente do fundo.
 */
async function prepararFundoAnimado(arquivo: Blob, mime: string): Promise<FundoPreparado> {
  const erroT = erroDeTamanhoAnimado(arquivo.size, 'mapa');
  if (erroT) throw new Error(erroT);
  const url = URL.createObjectURL(new Blob([arquivo], { type: mime }));
  try {
    const m = await abrirMidia(url, mime, 'mapa', true).catch((e) => { throw new Error(e instanceof Error ? e.message : 'Não foi possível ler o arquivo animado.'); });
    try {
      const erroL = erroDeLadoAnimado(m.largura, m.altura, 'mapa');
      if (erroL) throw new Error(erroL);
      return { id: novoIdImagem(), bytes: new Uint8Array(await arquivo.arrayBuffer()), mime, largura: m.largura, altura: m.altura, miniatura: miniaturaDe(m.primeiro, m.largura, m.altura), cor: corDe(m.primeiro) };
    } finally {
      m.liberar();
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Miniatura a partir dos bytes guardados (não depende de a imagem exibida poder ser lida pelo canvas). */
export async function miniaturaDeBytes(bytes: Uint8Array, mime: string): Promise<string | null> {
  if (ehAnimavel(mime)) {
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime }));
    try {
      const m = await abrirMidia(url, mime, 'mapa', true);
      const r = miniaturaDe(m.primeiro, m.largura, m.altura);
      m.liberar();
      return r;
    } catch {
      return null;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  try {
    const bmp = await createImageBitmap(new Blob([bytes as BlobPart], { type: mime }));
    const m = miniaturaDe(bmp, bmp.width, bmp.height);
    bmp.close();
    return m;
  } catch {
    return null;
  }
}
