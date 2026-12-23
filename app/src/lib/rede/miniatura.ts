// Miniatura do retrato do personagem para a lista de jogadores (64 px, JPEG, ~2 a 4 KB). Só no app; falhas devolvem undefined.
import { arquivosDisponivel } from '../arquivos';

export const LADO_MINIATURA = 64;

/** Recorte "cobrir" quadrado centralizado de uma imagem w x h. */
export function recorteQuadrado(w: number, h: number): { sx: number; sy: number; lado: number } {
  const lado = Math.max(1, Math.min(w, h));
  return { sx: Math.floor((w - lado) / 2), sy: Math.floor((h - lado) / 2), lado };
}

/** `rel` é o caminho relativo da ficha (retratos/<id>-<n>.<ext>). */
export async function miniaturaDoRetrato(rel: string | undefined): Promise<string | undefined> {
  if (!rel || !arquivosDisponivel() || typeof document === 'undefined') return undefined;
  try {
    const fs = await import('@tauri-apps/plugin-fs');
    const bytes = await fs.readFile(rel, { baseDir: fs.BaseDirectory.AppData });
    const img = await createImageBitmap(new Blob([bytes as BlobPart]));
    const { sx, sy, lado } = recorteQuadrado(img.width, img.height);
    const c = document.createElement('canvas');
    c.width = c.height = LADO_MINIATURA;
    const ctx = c.getContext('2d');
    if (!ctx) return undefined;
    ctx.drawImage(img, sx, sy, lado, lado, 0, 0, LADO_MINIATURA, LADO_MINIATURA);
    img.close();
    const url = c.toDataURL('image/jpeg', 0.75);
    return url.length <= 30_000 ? url : undefined;
  } catch {
    return undefined;
  }
}
