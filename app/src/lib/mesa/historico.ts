// Histórico de desfazer/refazer por "fotografias" imutáveis do estado. TS puro.
export const MAX_HISTORICO = 100;

export interface Historico<T> {
  passado: T[];
  atual: T;
  futuro: T[];
}

export const novoHistorico = <T>(atual: T): Historico<T> => ({ passado: [], atual, futuro: [] });

/** Registra um novo estado; apaga o "refazer". Mesmo estado (===) não registra nada. */
export function registrar<T>(h: Historico<T>, novo: T): Historico<T> {
  if (novo === h.atual) return h;
  const passado = [...h.passado, h.atual];
  if (passado.length > MAX_HISTORICO) passado.splice(0, passado.length - MAX_HISTORICO);
  return { passado, atual: novo, futuro: [] };
}

export const podeDesfazer = <T>(h: Historico<T>) => h.passado.length > 0;
export const podeRefazer = <T>(h: Historico<T>) => h.futuro.length > 0;

export function desfazer<T>(h: Historico<T>): Historico<T> {
  if (!podeDesfazer(h)) return h;
  return { passado: h.passado.slice(0, -1), atual: h.passado[h.passado.length - 1], futuro: [h.atual, ...h.futuro] };
}

export function refazer<T>(h: Historico<T>): Historico<T> {
  if (!podeRefazer(h)) return h;
  return { passado: [...h.passado, h.atual], atual: h.futuro[0], futuro: h.futuro.slice(1) };
}

/** Troca o estado atual sem criar entrada (ex.: arrasto em andamento). */
export const substituir = <T>(h: Historico<T>, atual: T): Historico<T> => ({ ...h, atual });
