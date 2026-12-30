// Barra lateral redimensionável/recolhível (lógica pura).
export const LARGURA_MIN = 64; // largura recolhida
export const LARGURA_MAX = 320;
export const LIMIAR = 140; // abaixo disso, recolhe
export const LARGURA_PADRAO = 220;

export interface EstadoLateral {
  /** largura quando expandida (LIMIAR..LARGURA_MAX) */
  largura: number;
  recolhida: boolean;
}

/** começa pequena: só os ícones */
export const lateralPadrao = (): EstadoLateral => ({ largura: LARGURA_PADRAO, recolhida: true });

export const larguraEfetiva = (e: EstadoLateral) => (e.recolhida ? LARGURA_MIN : e.largura);

/** Aplica a largura pedida pelo arraste (px do ponteiro). */
export function aplicarArraste(e: EstadoLateral, pedida: number): EstadoLateral {
  if (pedida < LIMIAR) return { ...e, recolhida: true };
  return { largura: Math.min(LARGURA_MAX, Math.round(pedida)), recolhida: false };
}

export const alternarLateral = (e: EstadoLateral): EstadoLateral => ({ ...e, recolhida: !e.recolhida });

export function lateralDeJson(txt: string | null): EstadoLateral {
  if (!txt) return lateralPadrao();
  try {
    const v = JSON.parse(txt ?? '');
    const largura = Number.isFinite(v?.largura) ? Math.min(LARGURA_MAX, Math.max(LIMIAR, Math.round(v.largura))) : LARGURA_PADRAO;
    return { largura, recolhida: v?.recolhida === true };
  } catch {
    return lateralPadrao();
  }
}
