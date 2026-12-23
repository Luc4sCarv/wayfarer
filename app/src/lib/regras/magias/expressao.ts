// Contas com as expressões de dados das magias ('6d6', '2d8+2', '150') (TS puro).
const TERMO = /([+-]?)(\d*d\d+|\d+)/g;

export const expressaoValida = (e: string) => /^(\d*d\d+|\d+)([+-](\d*d\d+|\d+))*$/.test(e);

function termos(e: string): { dados: Map<number, number>; fixo: number } {
  const dados = new Map<number, number>();
  let fixo = 0;
  for (const [, sinal, t] of e.matchAll(TERMO)) {
    const s = sinal === '-' ? -1 : 1;
    if (t.includes('d')) {
      const [q, f] = t.split('d');
      dados.set(+f, (dados.get(+f) ?? 0) + s * (q ? +q : 1));
    } else fixo += s * +t;
  }
  return { dados, fixo };
}

/** Soma `extra` `vezes` vezes: somarDados('6d6', '2d6', 2) = '10d6'. */
export function somarDados(base: string, extra: string, vezes = 1): string {
  const a = termos(base);
  const b = termos(extra);
  for (const [f, q] of b.dados) a.dados.set(f, (a.dados.get(f) ?? 0) + q * vezes);
  a.fixo += b.fixo * vezes;
  const partes = [...a.dados].filter(([, q]) => q !== 0).map(([f, q]) => `${q}d${f}`);
  if (a.fixo || !partes.length) partes.push(String(a.fixo));
  return partes.join('+').replace(/\+-/g, '-');
}
