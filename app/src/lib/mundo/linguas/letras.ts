// As letras desenhadas: como um texto se parte nelas e como um traço vira desenho.
import { partir, type Pedaco } from '../../lingua/alfabeto';
import type { Traco } from '../../lingua/modelo';

/** O texto partido nos sons que têm desenho ("sh" é um só); o que não tem sai como está. */
export const partirNasLetras = (palavra: string, letras: Record<string, Traco[]>): Pedaco[] => partir(palavra, (f) => !!letras[f]?.length);

export function caminhoDoTraco(t: Traco): string {
  if (t.length < 2) return '';
  let d = `M${t[0]} ${t[1]}`;
  // um toque só vira um ponto
  if (t.length === 2) return `${d}l0.1 0`;
  for (let i = 2; i < t.length; i += 2) d += `L${t[i]} ${t[i + 1]}`;
  return d;
}
