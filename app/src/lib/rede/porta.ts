// Porta da mesa (configurável) e último endereço/nome usados ao entrar. TS puro.
import { PORTA_PADRAO } from './protocolo';

export const CH_PORTA = 'wayfarer-porta-mesa-v1';
export const CH_ULTIMA_ENTRADA = 'wayfarer-entrar-v1';
type Armazem = Pick<Storage, 'getItem' | 'setItem'>;
const padrao = (): Armazem | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

/** Portas abaixo de 1024 são reservadas; acima de 65535 não existem. */
export const portaValida = (n: number) => Number.isInteger(n) && n >= 1024 && n <= 65535;

export function carregarPorta(a: Armazem | null = padrao()): number {
  try {
    const n = Number(a?.getItem(CH_PORTA));
    return portaValida(n) ? n : PORTA_PADRAO;
  } catch {
    return PORTA_PADRAO;
  }
}
export function salvarPorta(n: number, a: Armazem | null = padrao()): void {
  try {
    a?.setItem(CH_PORTA, String(portaValida(n) ? n : PORTA_PADRAO));
  } catch {
    /* ignora */
  }
}

export interface UltimaEntrada {
  endereco: string;
  nome: string;
  /** ficha usada na última entrada (pré-selecionada se ainda existir) */
  fichaId?: string;
}
export function carregarUltimaEntrada(a: Armazem | null = padrao()): UltimaEntrada | null {
  try {
    const v = JSON.parse(a?.getItem(CH_ULTIMA_ENTRADA) ?? 'null');
    return v && typeof v.endereco === 'string' && typeof v.nome === 'string' ? { endereco: v.endereco, nome: v.nome, ...(typeof v.fichaId === 'string' && v.fichaId ? { fichaId: v.fichaId } : {}) } : null;
  } catch {
    return null;
  }
}
export function salvarUltimaEntrada(u: UltimaEntrada, a: Armazem | null = padrao()): void {
  try {
    a?.setItem(CH_ULTIMA_ENTRADA, JSON.stringify(u));
  } catch {
    /* ignora */
  }
}
