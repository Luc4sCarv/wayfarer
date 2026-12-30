// Os estilos de texto (prontos e criados no mundo) e como um parágrafo fica na tela. TS puro.
import type { TipoBloco } from '../texto';
import { familiaDaLingua } from './fonteDaLingua';
import { faixa, limparFormato, type Formato } from './formato';
import { FONTES } from './listaDeFontes';

export interface Estilo extends Omit<Formato, 'e'> {
  id: string;
  nome: string;
  /** negrito e itálico no parágrafo inteiro */
  b?: true;
  i?: true;
  /** recuo da primeira linha e dos dois lados, em "em" */
  recuo?: number;
  lados?: number;
  /** espaço antes e depois, em "em" */
  antes?: number;
  depois?: number;
}

export const PRONTOS: readonly Estilo[] = [
  { id: 'recuado', nome: 'Corpo com recuo', a: 'j', recuo: 1.5, depois: 0 },
  { id: 'justo', nome: 'Corpo sem recuo', a: 'j' },
  { id: 'abertura', nome: 'Abertura de capítulo', a: 'j', c: 4 },
  { id: 'epigrafe', nome: 'Epígrafe', a: 'd', i: true, t: 92, lados: 3, depois: 1.4 },
  { id: 'citacao', nome: 'Citação longa', a: 'j', t: 94, lados: 2.5, antes: 0.6, depois: 1 },
  { id: 'carta', nome: 'Carta', f: 'mao', t: 130, n: 135, lados: 1.5 },
  { id: 'nota', nome: 'Nota', t: 82, n: 145, k: '#8a8377' },
  { id: 'verso', nome: 'Verso', i: true, lados: 3, depois: 0 },
  { id: 'separador', nome: 'Separador de cena', a: 'c', antes: 1, depois: 1.4 },
];

export const LIMITE_ESTILOS = 60;
const FAIXA_EM: Record<'recuo' | 'lados' | 'antes' | 'depois', number> = { recuo: 6, lados: 10, antes: 6, depois: 6 };

/** Os estilos de um arquivo que pode ter vindo de outra pessoa: o que não serve fica de fora. */
export function lerEstilos(v: unknown): Estilo[] {
  if (!Array.isArray(v)) return [];
  const r: Estilo[] = [];
  for (const x of v.slice(0, LIMITE_ESTILOS)) {
    if (!x || typeof x !== 'object') continue;
    const o = x as Record<string, unknown>;
    if (typeof o.id !== 'string' || !/^[\w-]{1,64}$/.test(o.id) || typeof o.nome !== 'string' || !o.nome.trim() || r.some((e) => e.id === o.id)) continue;
    const { e: _, ...f } = limparFormato(o);
    const e: Estilo = { ...f, id: o.id, nome: o.nome.trim().slice(0, 60) };
    if (o.b === true) e.b = true;
    if (o.i === true) e.i = true;
    for (const k of Object.keys(FAIXA_EM) as (keyof typeof FAIXA_EM)[]) if (typeof o[k] === 'number' && Number.isFinite(o[k])) e[k] = Math.min(FAIXA_EM[k], Math.max(0, o[k]));
    r.push(e);
  }
  return r;
}

/** um estilo do mundo com o mesmo id de um pronto vale no lugar dele */
export const todosOsEstilos = (doMundo: readonly Estilo[] = []): Estilo[] => [...PRONTOS.map((p) => doMundo.find((e) => e.id === p.id) ?? p), ...doMundo.filter((e) => !PRONTOS.some((p) => p.id === e.id))];

export function familia(f: string | undefined): string | undefined {
  if (!f) return undefined;
  if (f.startsWith('l-')) return `'${familiaDaLingua(f.slice(2))}', 'Lora', serif`;
  return FONTES.find((x) => x.id === f)?.familia;
}

const LADO = { e: 'left', c: 'center', d: 'right', j: 'justify' } as const;
const BASE: Partial<Record<TipoBloco, number>> = { h1: 1.41, h2: 1.18, h3: 1.06 };

export interface Aparencia {
  css: Record<string, string>;
  /** linhas da letra gigante (0 = sem) */
  letra: number;
}
/** O estilo mais o que foi mudado só neste parágrafo. */
export function aparencia(f: Formato | undefined, tipo: TipoBloco, estilos: readonly Estilo[]): Aparencia {
  const css: Record<string, string> = {};
  if (!f) return { css, letra: 0 };
  const est = estilos.find((e) => e.id === f.e);
  const x: Partial<Estilo> = { ...est, ...f };
  const por = (k: string, v: string | undefined) => {
    if (v) css[k] = v;
  };
  por('font-family', familia(x.f));
  if (x.t) css['font-size'] = `${Math.round(faixa('t', x.t) * (BASE[tipo] ?? 1)) / 100}em`;
  if (x.a) css['text-align'] = LADO[x.a];
  if (x.n) css['line-height'] = String(x.n / 100);
  por('color', x.k);
  if (x.b) css['font-weight'] = '700';
  if (x.i) css['font-style'] = 'italic';
  const lista = tipo === 'ul' || tipo === 'ol';
  if (x.recuo && !lista) css['text-indent'] = `${x.recuo}em`;
  if (x.lados) {
    if (!lista) css['margin-left'] = `${x.lados}em`;
    css['margin-right'] = `${x.lados}em`;
  }
  if (x.antes !== undefined) css['margin-top'] = `${x.antes}em`;
  if (x.depois !== undefined) css['margin-bottom'] = `${x.depois}em`;
  const letra = x.c ?? 0;
  if (letra) {
    // a primeira linha não recua quando começa pela letra gigante
    delete css['text-indent'];
    css['--letra'] = String(letra);
    por('--letra-fonte', familia(x.cf));
    por('--letra-cor', x.ck);
  }
  return { css, letra };
}
