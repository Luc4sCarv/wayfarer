// PV/PM atuais e temporários (TS puro). Livro Básico: temporários são somados aos atuais (mesmo acima do máximo)
// e são sempre os primeiros a serem gastos (Cap. 1, "Pontos de Vida"); morte em -10 ou -metade dos PV totais, o que for mais baixo (Cap. Combate, "Ferimentos e Morte").

export interface Pontos {
  atual: number;
  temp: number;
}

/** Quantos PV negativos matam: o maior entre 10 e a metade dos PV totais (arredondada para cima). */
export const limiteMorte = (pvMax: number) => Math.max(10, Math.ceil(Math.max(0, pvMax) / 2));

/** Menor valor de PV atual possível (valor em que o personagem morre). */
export const pisoPv = (pvMax: number) => -limiteMorte(pvMax);

export type EstadoPv = 'normal' | 'inconsciente' | 'morto';
export function estadoPv(atual: number, pvMax: number): EstadoPv {
  if (atual <= pisoPv(pvMax)) return 'morto';
  return atual <= 0 ? 'inconsciente' : 'normal';
}

const inteiro = (n: number) => Math.max(0, Math.trunc(Number.isFinite(n) ? n : 0));

/** Valor digitado no campo de PV atual: entre o piso de morte e o máximo. */
export const limitarPv = (v: number, pvMax: number) => Math.min(pvMax, Math.max(pisoPv(pvMax), Math.trunc(Number.isFinite(v) ? v : 0)));
/** Valor digitado no campo de PM atual: entre 0 e o máximo. */
export const limitarPm = (v: number, pmMax: number) => Math.min(pmMax, Math.max(0, Math.trunc(Number.isFinite(v) ? v : 0)));

function gastarTemp(p: Pontos, qtd: number): { temp: number; resto: number } {
  const q = inteiro(qtd);
  const usado = Math.min(p.temp, q);
  return { temp: p.temp - usado, resto: q - usado };
}

/** Dano: consome o temporário primeiro; o resto reduz o PV atual até o piso de morte. */
export function danoPv(p: Pontos, pvMax: number, qtd: number): Pontos {
  const { temp, resto } = gastarTemp(p, qtd);
  return { temp, atual: Math.max(pisoPv(pvMax), p.atual - resto) };
}

/** Cura: sobe o PV atual até o máximo (não mexe no temporário; atual acima do máximo não é reduzido). */
export function curaPv(p: Pontos, pvMax: number, qtd: number): Pontos {
  return { temp: p.temp, atual: Math.max(p.atual, Math.min(pvMax, p.atual + inteiro(qtd))) };
}

/** Gasto de PM: temporário primeiro; o atual não passa de 0. */
export function gastoPm(p: Pontos, qtd: number): Pontos {
  const { temp, resto } = gastarTemp(p, qtd);
  return { temp, atual: Math.max(0, p.atual - resto) };
}

export function recuperaPm(p: Pontos, pmMax: number, qtd: number): Pontos {
  return { temp: p.temp, atual: Math.max(p.atual, Math.min(pmMax, p.atual + inteiro(qtd))) };
}
