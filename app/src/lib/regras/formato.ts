import type { Calculo, Parcela } from './tipos';

/** Monta um Calculo e a string "Nome total = a + b - c rótulo". Parcelas zeradas (exceto a primeira) são omitidas. */
export function montarCalculo(nome: string, parcelas: Parcela[], sinal = false): Calculo {
  const uteis = parcelas.filter((p, i) => i === 0 || p.valor !== 0);
  const total = uteis.reduce((s, p) => s + p.valor, 0);
  const partes = uteis.map((p, i) => {
    const num = Math.abs(p.valor);
    const rot = p.rotulo ? ` ${p.rotulo}` : '';
    if (i === 0) return `${p.valor < 0 ? '-' : ''}${num}${rot}`;
    return `${p.valor < 0 ? '-' : '+'} ${num}${rot}`;
  });
  const totalTxt = sinal ? comSinal(total) : String(total);
  return { total, parcelas: uteis, texto: `${nome} ${totalTxt} = ${partes.join(' ')}` };
}

export function comSinal(n: number): string {
  return n >= 0 ? `+${n}` : `${n}`;
}

export function semAcento(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '');
}
