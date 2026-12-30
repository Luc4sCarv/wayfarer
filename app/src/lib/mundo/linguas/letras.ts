// As letras desenhadas: que letras a língua usa e como um traço vira desenho.
import type { Lingua, Traco } from '../../lingua/modelo';

/** a letra que um caractere usa: maiúscula e minúscula são a mesma */
export const letraDe = (c: string) => c.toLocaleLowerCase('pt');

/** As letras que aparecem nas palavras da língua, na ordem do alfabeto. */
export function letrasUsadas(l: Pick<Lingua, 'palavras' | 'letras'>, extra = ''): string[] {
  const r = new Set<string>(Object.keys(l.letras));
  for (const t of [...l.palavras.map((p) => p.palavra), extra]) for (const c of letraDe(t.normalize('NFC'))) if (/[\p{L}'ʻ]/u.test(c)) r.add(c);
  return [...r].sort((a, b) => a.localeCompare(b, 'pt'));
}

export function caminhoDoTraco(t: Traco): string {
  if (t.length < 2) return '';
  let d = `M${t[0]} ${t[1]}`;
  // um toque só vira um ponto
  if (t.length === 2) return `${d}l0.1 0`;
  for (let i = 2; i < t.length; i += 2) d += `L${t[i]} ${t[i + 1]}`;
  return d;
}
