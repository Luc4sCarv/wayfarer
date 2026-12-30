// Os filtros fora da linha principal: guarda a imagem aberta em três tamanhos (arquivo, prévia e miniatura).
import { filtrar } from './desenho';
import type { Receita } from './receita';

export type Pedido = { n: number } & ({ tipo: 'abrir'; blob: Blob; previa: number; mini: number } | { tipo: 'previa' | 'mini' | 'final'; r: Receita });
export type Resposta = { n: number; erro?: string; w?: number; h?: number; bitmap?: ImageBitmap; blob?: Blob };

/** cabe na memória de um PC fraco */
const PONTOS_MAX = 24e6;
let inteira: ImageBitmap;
let previa: ImageBitmap;
let mini: ImageBitmap;

async function reduzida(b: ImageBitmap, lado: number) {
  const k = Math.min(1, lado / Math.max(b.width, b.height));
  return createImageBitmap(b, { resizeWidth: Math.max(1, Math.round(b.width * k)), resizeHeight: Math.max(1, Math.round(b.height * k)), resizeQuality: 'high' });
}
self.onmessage = async (ev: MessageEvent<Pedido>) => {
  const w = self as unknown as Worker;
  const p = ev.data;
  const responder = (r: Omit<Resposta, 'n'>, t: Transferable[] = []) => w.postMessage({ n: p.n, ...r }, t);
  try {
    if (p.tipo === 'abrir') {
      inteira = await createImageBitmap(p.blob);
      const k = Math.sqrt(PONTOS_MAX / (inteira.width * inteira.height));
      if (k < 1) inteira = await reduzida(inteira, Math.max(inteira.width, inteira.height) * k);
      previa = await reduzida(inteira, p.previa);
      mini = await reduzida(inteira, p.mini);
      responder({ w: inteira.width, h: inteira.height });
    } else if (p.tipo === 'final') {
      const c = filtrar(inteira, p.r);
      responder({ blob: await c.convertToBlob({ type: 'image/webp', quality: 0.93 }) });
    } else {
      const b = filtrar(p.tipo === 'mini' ? mini : previa, p.r).transferToImageBitmap();
      responder({ bitmap: b }, [b]);
    }
  } catch (e) {
    responder({ erro: e instanceof Error ? e.message : String(e) });
  }
};
