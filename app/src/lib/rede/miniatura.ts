// A foto do personagem para fora da ficha: a do token (512 pontos) e a miniatura das listas (128). Só no app; falhas devolvem undefined.
import { arquivosDisponivel } from '../arquivos';
import { recorteQuadrado, type FocoDoToken } from '../regras/focoDoToken';

export const LADO_FOTO = 512;
export const LADO_MINIATURA = 128;
/** limites do servidor (mesa.rs), em letras da data URL */
const MAX_FOTO = 200_000;
const MAX_MINIATURA = 30_000;

export async function lerRetrato(rel: string): Promise<Blob> {
  const fs = await import('@tauri-apps/plugin-fs');
  return new Blob([(await fs.readFile(rel, { baseDir: fs.BaseDirectory.AppData })) as BlobPart]);
}

async function quadrado(rel: string | undefined, foco: FocoDoToken | undefined, max: number, limite: number): Promise<string | undefined> {
  if (!rel || !arquivosDisponivel() || typeof document === 'undefined') return undefined;
  try {
    const img = await createImageBitmap(await lerRetrato(rel));
    const { sx, sy, lado } = recorteQuadrado(img.width, img.height, foco);
    let url: string | undefined;
    // uma imagem muito cheia de detalhe perde primeiro qualidade, depois tamanho
    for (const [l, q] of [[max, 0.9], [max, 0.75], [Math.round(max * 0.75), 0.75], [max / 2, 0.7]]) {
      const c = document.createElement('canvas');
      c.width = c.height = Math.min(lado, l);
      const ctx = c.getContext('2d');
      if (!ctx) break;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, lado, lado, 0, 0, c.width, c.width);
      url = c.toDataURL('image/webp', q);
      if (url.length <= limite) break;
      url = undefined;
    }
    img.close();
    return url;
  } catch {
    return undefined;
  }
}

/** `rel` é o caminho relativo da ficha (retratos/<id>-<n>.<ext>). */
export const fotoDoToken = (rel: string | undefined, foco?: FocoDoToken) => quadrado(rel, foco, LADO_FOTO, MAX_FOTO);
export const miniaturaDoRetrato = (rel: string | undefined, foco?: FocoDoToken) => quadrado(rel, foco, LADO_MINIATURA, MAX_MINIATURA);
