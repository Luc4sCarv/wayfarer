// Prepara uma arte da galeria para virar imagem solta no mapa: mantém a proporção e a transparência, reduz o que for grande
// demais (a imagem vai a todos os jogadores) e deixa GIF/WebM/MP4 como estão. Canvas: só roda no navegador/WebView.
import { novoIdImagem } from './paginas';
import { dimensoesReduzidas, TAMANHO_MAX_ORIGEM } from './mapaImagem';
import { ehAnimavel, erroDeLadoAnimado, erroDeTamanhoAnimado, mimeDoArquivo } from './midia';
import { abrirMidia } from './midiaNavegador';

/** maior lado de uma imagem parada no mapa */
export const LADO_MAX_IMAGEM = 2048;
const QUALIDADE = 0.9;

export interface ImagemPreparada {
  id: string;
  bytes: Uint8Array;
  mime: string;
  /** tamanho do arquivo original, em px (para o tamanho de entrada) */
  largura: number;
  altura: number;
}

/** tamanho em px de uma mídia animada */
export async function tamanhoDaMidia(arquivo: Blob, mime: string): Promise<{ largura: number; altura: number }> {
  const url = URL.createObjectURL(new Blob([arquivo], { type: mime }));
  try {
    const m = await abrirMidia(url, mime, 'mapa', true).catch((e) => { throw new Error(e instanceof Error ? e.message : 'Não foi possível ler o arquivo animado.'); });
    try {
      return { largura: m.largura, altura: m.altura };
    } finally {
      m.liberar();
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function prepararImagemArte(arquivo: Blob): Promise<ImagemPreparada> {
  const mimeAnim = mimeDoArquivo(arquivo.type, (arquivo as File).name ?? '');
  if (ehAnimavel(mimeAnim)) {
    const erroT = erroDeTamanhoAnimado(arquivo.size, 'mapa');
    if (erroT) throw new Error(erroT);
    const t = await tamanhoDaMidia(arquivo, mimeAnim);
    const erroL = erroDeLadoAnimado(t.largura, t.altura, 'mapa');
    if (erroL) throw new Error(erroL);
    return { id: novoIdImagem(), bytes: new Uint8Array(await arquivo.arrayBuffer()), mime: mimeAnim, ...t };
  }
  if (arquivo.size > TAMANHO_MAX_ORIGEM) throw new Error('Imagem grande demais (máximo 60 MB).');
  let fonte: ImageBitmap;
  try {
    fonte = await createImageBitmap(arquivo);
  } catch {
    throw new Error('Não foi possível ler a imagem. Use PNG, JPG, WEBP ou GIF.');
  }
  const original = { largura: fonte.width, altura: fonte.height };
  const d = dimensoesReduzidas(fonte.width, fonte.height, LADO_MAX_IMAGEM);
  const c = document.createElement('canvas');
  c.width = d.largura;
  c.height = d.altura;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Não foi possível processar a imagem.');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(fonte, 0, 0, d.largura, d.altura);
  fonte.close();
  const paraBlob = (mime: string) => new Promise<Blob | null>((ok) => c.toBlob(ok, mime, QUALIDADE));
  // WebP mantém a transparência; PNG é a reserva (JPEG a perderia)
  let blob = await paraBlob('image/webp');
  let mime = 'image/webp';
  if (!blob || blob.type !== 'image/webp') {
    blob = await paraBlob('image/png');
    mime = 'image/png';
  }
  const origemOk = ['image/png', 'image/jpeg', 'image/webp'].includes(arquivo.type);
  if (!d.reduziu && origemOk && (!blob || blob.size > arquivo.size)) return { id: novoIdImagem(), bytes: new Uint8Array(await arquivo.arrayBuffer()), mime: arquivo.type, ...original };
  if (!blob) throw new Error('Não foi possível comprimir a imagem.');
  return { id: novoIdImagem(), bytes: new Uint8Array(await blob.arrayBuffer()), mime, ...original };
}
