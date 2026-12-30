// Decodifica e reduz a imagem de um mapa fora da linha principal: uma de 8000 × 8000 travaria a tela por segundos.
import { reduzir, type PedidoImagem } from './reduzirImagem';

self.onmessage = async (ev: MessageEvent<PedidoImagem>) => {
  const w = self as unknown as Worker;
  try {
    const mapas = await reduzir(ev.data);
    w.postMessage({ mapas }, mapas);
  } catch (e) {
    w.postMessage({ erro: e instanceof Error ? e.message : String(e) });
  }
};
