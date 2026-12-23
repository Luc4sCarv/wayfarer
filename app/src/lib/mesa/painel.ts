// Largura do painel direito da mesa (redimensionável). TS puro.
export const PAINEL_MIN = 240;
export const PAINEL_MAX = 560;
export const PAINEL_FRACAO_MAX = 0.45; // do total da janela
export const PAINEL_PADRAO = 340;

/** Maior largura permitida: o menor entre 560 px e 45% da janela, nunca abaixo do mínimo. */
export const painelMax = (janela: number) => Math.max(PAINEL_MIN, Math.min(PAINEL_MAX, Math.floor(janela * PAINEL_FRACAO_MAX)));

export function limitarPainel(largura: number, janela: number): number {
  if (!Number.isFinite(largura)) return Math.min(PAINEL_PADRAO, painelMax(janela));
  return Math.min(painelMax(janela), Math.max(PAINEL_MIN, Math.round(largura)));
}

/** Lê o valor salvo (número em texto); ausente ou inválido = padrão. */
export function painelDeJson(txt: string | null, janela: number): number {
  const n = txt === null || txt.trim() === '' ? NaN : Number(txt);
  return limitarPainel(n, janela);
}
