// Desempenho dos canvas da mesa: limite de quadros por segundo e redução da resolução das imagens. As regras puras
// ficam aqui (testáveis); os canvas só chamam.
import { LIMITE_IMAGEM, intervaloDeQuadro, type LimiteFps, type ResolucaoImagem } from '../configMesa';

type Pedir = (cb: (t: number) => void) => number;

/**
 * Agenda `fn` no próximo quadro, respeitando o limite de FPS: se o último desenho foi há menos que o intervalo,
 * espera mais um quadro. `estado.ultimo` guarda o instante do último desenho (por canvas). Devolve o id para cancelar
 * (o id do pedido corrente; ao re-pedir, `estado.id` é atualizado).
 */
export function pedirQuadro(fn: () => void, estado: { ultimo: number; id: number }, fps: LimiteFps, pedir: Pedir = (cb) => requestAnimationFrame(cb)): number {
  const espera = intervaloDeQuadro(fps);
  const passo = (t: number) => {
    // meio milissegundo de folga: o relógio do quadro nunca cai exatamente no intervalo
    if (espera > 0 && estado.ultimo > 0 && t - estado.ultimo < espera - 2) {
      estado.id = pedir(passo);
      return;
    }
    estado.ultimo = t;
    estado.id = 0;
    fn();
  };
  estado.id = pedir(passo);
  return estado.id;
}

/** Tamanho final (mantendo a proporção) para o maior lado não passar do limite; null/limite maior = sem mudar. */
export function tamanhoLimitado(w: number, h: number, limite: number | null): { w: number; h: number } | null {
  if (!limite || w <= 0 || h <= 0) return null;
  const maior = Math.max(w, h);
  if (maior <= limite) return null;
  const f = limite / maior;
  return { w: Math.max(1, Math.round(w * f)), h: Math.max(1, Math.round(h * f)) };
}

export const limiteDaImagem = (r: ResolucaoImagem, uso: 'token' | 'mapa'): number | null => LIMITE_IMAGEM[r][uso];

/** Devolve a própria imagem, ou uma cópia reduzida num canvas (que o drawImage aceita do mesmo jeito). */
export function reduzirImagem(img: HTMLImageElement, limite: number | null): CanvasImageSource {
  const t = tamanhoLimitado(img.naturalWidth, img.naturalHeight, limite);
  if (!t || typeof document === 'undefined') return img;
  const c = document.createElement('canvas');
  c.width = t.w;
  c.height = t.h;
  const ctx = c.getContext('2d');
  if (!ctx) return img;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, t.w, t.h);
  return c;
}
