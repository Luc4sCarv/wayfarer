// Ponte entre a mesa (janela principal) e a ficha aberta em janela separada.
// A mesa marca no localStorage "esta ficha está ligada ao chat"; a janela da ficha lê a marca e, se ela existir,
// manda as rolagens à mesa por evento do Tauri em vez de mostrar o toast local. TS puro (armazém injetável).
export const CH_MESA_ATIVA = 'wayfarer-mesa-ativa-v1';
export const EVENTO_ROLAGEM = 'mesa-rolagem';
/** a mesa avisa a janela da ficha que o ataque espera a escolha do alvo lá */
export const EVENTO_MIRANDO = 'mesa-mirando';
/** A marca é renovada a cada poucos segundos; sem renovação por este tempo ela é considerada velha (app fechado à força). */
export const VALIDADE_MS = 30_000;
export const RENOVA_MS = 10_000;

type Armazem = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const padrao = (): Armazem | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

export function marcarMesaAtiva(fichaId: string, agora = Date.now(), a: Armazem | null = padrao()): void {
  try {
    a?.setItem(CH_MESA_ATIVA, JSON.stringify({ fichaId, t: agora }));
  } catch {
    /* ignora */
  }
}
export function limparMesaAtiva(a: Armazem | null = padrao()): void {
  try {
    a?.removeItem(CH_MESA_ATIVA);
  } catch {
    /* ignora */
  }
}
/** A ficha `fichaId` está ligada ao chat de uma mesa aberta? */
export function mesaAtivaPara(fichaId: string, agora = Date.now(), a: Armazem | null = padrao()): boolean {
  try {
    const v = JSON.parse(a?.getItem(CH_MESA_ATIVA) ?? 'null');
    return !!v && v.fichaId === fichaId && Number.isFinite(v.t) && agora - v.t <= VALIDADE_MS;
  } catch {
    return false;
  }
}

/** O que a janela da ficha manda à mesa. */
export interface EventoRolagem {
  fichaId: string;
  resultado: unknown;
}
export function eventoRolagemValido(p: unknown): p is EventoRolagem {
  if (typeof p !== 'object' || p === null) return false;
  const o = p as Record<string, unknown>;
  const r = o.resultado as Record<string, unknown> | null;
  return typeof o.fichaId === 'string' && !!r && typeof r.titulo === 'string' && Array.isArray(r.linhas);
}
