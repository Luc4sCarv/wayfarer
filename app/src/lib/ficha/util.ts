// Funções pequenas compartilhadas pelos blocos da ficha.
import type { Ficha } from '../regras/tipos';

export const sa = (n: number) => (n > 0 ? `+${n}` : `${n}`);
export const num = (e: Event) => Number((e.currentTarget as HTMLInputElement).value) || 0;
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Busca sem diferenciar maiúsculas nem acentos. */
export const casa = (texto: string, busca: string) => !busca || semAcento(texto).includes(semAcento(busca.trim()));

/** Campos de texto livre da ficha (não entram em cálculos). */
export type CampoTxt = 'resistencias' | 'reducaoDano' | 'imunidades' | 'vulnerabilidades' | 'idiomas' | 'aparencia' | 'historia';
export function setTxt(ficha: Ficha, campo: CampoTxt, e: Event) {
  ficha[campo] = (e.currentTarget as HTMLInputElement | HTMLTextAreaElement).value;
}
