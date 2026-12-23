// Iniciativa do mestre salva por campanha: fechar o app no meio do combate não perde a ordem, a rodada nem a vez.
// TS puro. Encerrar o combate apaga o salvo.
import { iniciativaValida } from '../rede/protocolo';
import type { EstadoIniciativa } from '../rede/protocolo';

export const chaveIniciativa = (mesa: string) => `wayfarer-iniciativa-v1-${mesa}`;
type Armazem = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const padrao = (): Armazem | null => (typeof localStorage === 'undefined' ? null : localStorage);

/** vale a pena guardar? (lista vazia e nada pedido = não há combate) */
export const temCombate = (e: EstadoIniciativa): boolean => e.entradas.length > 0 || e.pedindo;

export function salvarIniciativa(mesa: string, e: EstadoIniciativa, a: Armazem | null = padrao()): void {
  try {
    a?.setItem(chaveIniciativa(mesa), JSON.stringify(e));
  } catch {
    /* sem espaço: o combate segue, só não sobrevive ao fechar */
  }
}

export function lerIniciativa(mesa: string, a: Armazem | null = padrao()): EstadoIniciativa | null {
  try {
    const t = a?.getItem(chaveIniciativa(mesa));
    if (!t) return null;
    const e = iniciativaValida(JSON.parse(t));
    return temCombate(e) ? e : null;
  } catch {
    return null;
  }
}

export function apagarIniciativa(mesa: string, a: Armazem | null = padrao()): void {
  try {
    a?.removeItem(chaveIniciativa(mesa));
  } catch {
    /* ignora */
  }
}

/** maior número de id `n<k>` da lista: os ids novos (sem rede) continuam dele */
export const maiorIdLocal = (e: EstadoIniciativa): number => e.entradas.reduce((m, x) => Math.max(m, /^n(\d+)$/.test(x.id) ? Number(x.id.slice(1)) : 0), 0);
