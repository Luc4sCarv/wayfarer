// Imagem de token: recorte quadrado (centro) e redução para no máximo 256 px (PC fraco: a imagem vai a todos os jogadores).
// O cálculo é TS puro (testado); decodificar e codificar usa canvas e só roda no navegador/WebView.
import { novoIdImagem } from './paginas';
import { extensaoDoMime } from './mapaImagem';
import { ehAnimavel, erroDeLadoAnimado, erroDeTamanhoAnimado, mimeDoArquivo } from './midia';
import { abrirMidia } from './midiaNavegador';

export const LADO_TOKEN = 256;
export const QUALIDADE_TOKEN = 0.85;
/** Maior arquivo aceito na origem (antes de reduzir). */
export const TOKEN_MAX_ORIGEM = 25 * 1024 * 1024;

/** Quadrado central da imagem: origem (sx, sy) e lado. */
export function recorteQuadrado(l: number, a: number): { sx: number; sy: number; lado: number } {
  const lado = Math.min(l, a);
  return { sx: Math.floor((l - lado) / 2), sy: Math.floor((a - lado) / 2), lado };
}
/** Lado final: não amplia imagens pequenas. */
export const ladoFinal = (lado: number, max = LADO_TOKEN) => Math.max(1, Math.min(lado, max));
export const nomeDoToken = (id: string, mime: string) => `tk-${id}.${extensaoDoMime(mime)}`;

export interface TokenPreparado {
  id: string;
  bytes: Uint8Array;
  mime: string;
}

const paraBlob = (c: HTMLCanvasElement, mime: string, q: number) => new Promise<Blob | null>((ok) => c.toBlob(ok, mime, q));

/**
 * GIF/WebM/MP4 como peça (Y7): vai como está (recortar/reduzir mataria a animação); o canvas recorta o quadrado central ao desenhar.
 * Limites menores que os do mapa (tamanho e lado), porque cada jogador recebe o arquivo inteiro.
 */
async function prepararTokenAnimado(arquivo: Blob, mime: string): Promise<TokenPreparado> {
  const erroT = erroDeTamanhoAnimado(arquivo.size, 'token');
  if (erroT) throw new Error(erroT);
  const url = URL.createObjectURL(new Blob([arquivo], { type: mime }));
  try {
    const m = await abrirMidia(url, mime, 'token', true).catch((e) => { throw new Error(e instanceof Error ? e.message : 'Não foi possível ler o arquivo animado.'); });
    try {
      const erroL = erroDeLadoAnimado(m.largura, m.altura, 'token');
      if (erroL) throw new Error(erroL);
    } finally {
      m.liberar();
    }
    return { id: novoIdImagem(), bytes: new Uint8Array(await arquivo.arrayBuffer()), mime };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Recorta o centro em quadrado, reduz a 256 px e comprime em WebP (mantém transparência; JPEG de reserva). */
export async function prepararImagemToken(arquivo: Blob): Promise<TokenPreparado> {
  const mimeAnim = mimeDoArquivo(arquivo.type, (arquivo as File).name ?? '');
  if (ehAnimavel(mimeAnim)) return prepararTokenAnimado(arquivo, mimeAnim);
  if (arquivo.size > TOKEN_MAX_ORIGEM) throw new Error('Imagem grande demais para um token (máximo 25 MB).');
  let fonte: ImageBitmap;
  try {
    fonte = await createImageBitmap(arquivo);
  } catch {
    throw new Error('Não foi possível ler a imagem. Use PNG, JPG, WEBP ou GIF.');
  }
  const r = recorteQuadrado(fonte.width, fonte.height);
  const lado = ladoFinal(r.lado);
  const c = document.createElement('canvas');
  c.width = lado;
  c.height = lado;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Não foi possível processar a imagem.');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(fonte, r.sx, r.sy, r.lado, r.lado, 0, 0, lado, lado);
  fonte.close();
  let blob = await paraBlob(c, 'image/webp', QUALIDADE_TOKEN);
  let mime = 'image/webp';
  if (!blob || blob.type !== 'image/webp') {
    blob = await paraBlob(c, 'image/jpeg', QUALIDADE_TOKEN);
    mime = 'image/jpeg';
  }
  if (!blob) throw new Error('Não foi possível comprimir a imagem.');
  return { id: novoIdImagem(), bytes: new Uint8Array(await blob.arrayBuffer()), mime };
}
