// Prepara a imagem do personagem: reduz (lado maior <= 1400 px) e recomprime, para ficar leve em PC fraco.
// A parte de disco fica em arquivos.ts (salvarRetrato / removerRetrato).
export const LADO_MAX_RETRATO = 1400;

/** Tamanho final mantendo a proporção; nunca amplia. */
export function dimensoesReduzidas(w: number, h: number, max: number = LADO_MAX_RETRATO): { w: number; h: number } {
  if (!(w > 0) || !(h > 0)) return { w: 1, h: 1 };
  const k = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

export class ErroRetrato extends Error {}

/** Decodifica o arquivo, reduz num canvas e devolve webp (ou jpeg se o navegador não gravar webp). */
export async function prepararRetrato(arq: File): Promise<{ bytes: Uint8Array; ext: string }> {
  if (!/^image\//.test(arq.type) && !/\.(png|jpe?g|webp|gif)$/i.test(arq.name)) throw new ErroRetrato('Escolha uma imagem (png, jpg, webp ou gif).');
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(arq);
  } catch {
    throw new ErroRetrato('Não foi possível ler essa imagem.');
  }
  const { w, h } = dimensoesReduzidas(bmp.width, bmp.height);
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d');
  if (!g) throw new ErroRetrato('Não foi possível processar a imagem.');
  g.imageSmoothingQuality = 'high';
  g.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const gerar = (tipo: string, q: number) => new Promise<Blob | null>((r) => cv.toBlob(r, tipo, q));
  let blob = await gerar('image/webp', 0.9);
  let ext = 'webp';
  if (!blob || blob.type !== 'image/webp') {
    blob = await gerar('image/jpeg', 0.88);
    ext = 'jpg';
  }
  if (!blob) throw new ErroRetrato('Não foi possível comprimir a imagem.');
  return { bytes: new Uint8Array(await blob.arrayBuffer()), ext };
}
