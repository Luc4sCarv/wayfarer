// Um ícone do catálogo desenhado num canvas pequeno, para os botões e painéis.
import type { Estilo } from './cores';
import { desenharPeca, pecaPorId } from './pecas';
import { desenharIcone, desenharPartes } from './pintar';

export interface Miniatura {
  id: string;
  lado: number;
  estilo: Estilo;
  variante?: number;
  cor?: string;
  espelho?: boolean;
  giro?: number;
}

/** a cor do papel por trás das prévias, parecida com a do mapa em cada estilo */
export const FUNDO_DA_PREVIA: Record<Estilo, string> = { colorido: '#c6c58e', pergaminho: '#e6d5ac', noite: '#27394f' };
/** na masmorra as peças são vistas sobre o chão de pedra */
export const FUNDO_DA_PREVIA_DE_PECA: Record<Estilo, string> = { colorido: '#c3b59b', pergaminho: '#f1e7cb', noite: '#3d4460' };

export function miniatura(el: HTMLCanvasElement, o: Miniatura) {
  const desenhar = (m: Miniatura) => {
    const d = window.devicePixelRatio || 1;
    el.width = el.height = Math.round(m.lado * d);
    el.style.width = el.style.height = `${m.lado}px`;
    const g = el.getContext('2d')!;
    g.scale(d, d);
    const c = m.lado / 2, l = m.lado * 0.94;
    const peca = pecaPorId(m.id);
    if (peca) {
      // a peça miúda não precisa encher o quadro; a grande cabe nele
      const k = l / Math.max(52, ...peca.area);
      desenharPeca(g, m.id, m.variante ?? 0, c, c, 64 * k, m.giro ?? 0, !!m.espelho, m.estilo);
      return;
    }
    const ap = { variante: m.variante ?? 0, destaque: m.cor, espelho: m.espelho, estilo: m.estilo };
    desenharIcone(g, m.id, c, c, l, ap, m.giro ?? 0, d);
    desenharPartes(g, m.id, c, c, l, ap, m.giro ?? 0, 0);
  };
  desenhar(o);
  return { update: desenhar };
}
