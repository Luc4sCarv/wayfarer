// A forma do nome do capítulo dentro da página: fonte, tamanho, lado, cor, enfeite, ou escondido. TS puro.
import { familia } from '../pagina/estilos';
import { limparFormato, type Formato } from '../pagina/formato';

export const ENFEITES = [
  { id: '', nome: 'Nenhum', v: '' },
  { id: 'fio', nome: 'Fio', v: '' },
  { id: 'flor', nome: 'Folha', v: '❦' },
  { id: 'astros', nome: 'Estrelas', v: '✦ ✦ ✦' },
  { id: 'losango', nome: 'Losango', v: '◆' },
  { id: 'cruz', nome: 'Cruz', v: '✠' },
  { id: 'onda', nome: 'Onda', v: '〰' },
] as const;
export type Enfeite = Exclude<(typeof ENFEITES)[number]['id'], ''>;

export interface FormaTitulo extends Pick<Formato, 'f' | 't' | 'a' | 'k'> {
  b?: true;
  i?: true;
  /** tudo em maiúsculas */
  cx?: true;
  enf?: Enfeite;
  /** não aparece na página (nem na exportação) */
  fora?: true;
}
export const TAMANHO = [50, 300] as const;
export const PADRAO: FormaTitulo = { a: 'c' };
export const FORMAS: readonly { id: string; nome: string; f: FormaTitulo }[] = [
  { id: 'classico', nome: 'Clássico', f: { a: 'c' } },
  { id: 'fio', nome: 'Com fio', f: { a: 'c', f: 'classica', t: 110, enf: 'fio' } },
  { id: 'nobre', nome: 'Nobre', f: { a: 'c', f: 'nobre', t: 95, enf: 'losango' } },
  { id: 'medieval', nome: 'Medieval', f: { a: 'c', f: 'uncial', t: 105, k: '#a5342a', enf: 'flor' } },
  { id: 'gotico', nome: 'Gótico', f: { a: 'c', f: 'gotica', t: 135, enf: 'cruz' } },
  { id: 'pena', nome: 'Pena', f: { a: 'c', f: 'pena', t: 150 } },
  { id: 'placa', nome: 'Placa', f: { a: 'c', f: 'simples', t: 75, b: true, cx: true, enf: 'astros' } },
  { id: 'discreto', nome: 'Discreto', f: { a: 'e', t: 70 } },
];

/** Só o que é conhecido: o livro pode ter vindo de outra pessoa. */
export function lerForma(v: unknown): FormaTitulo | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const o = v as Record<string, unknown>;
  const { f, t, a, k } = limparFormato(o);
  const r: FormaTitulo = {};
  if (f) r.f = f;
  if (t) r.t = Math.min(TAMANHO[1], Math.max(TAMANHO[0], t));
  if (a && a !== 'j') r.a = a;
  if (k) r.k = k;
  for (const c of ['b', 'i', 'cx', 'fora'] as const) if (o[c] === true) r[c] = true;
  if (ENFEITES.some((e) => e.id && e.id === o.enf)) r.enf = o.enf as Enfeite;
  return r;
}

export function cssDoTitulo(x: FormaTitulo): string {
  const lado = { e: 'left', c: 'center', d: 'right', j: 'center' }[x.a ?? 'c'];
  return [
    `font-family:${familia(x.f) ?? "'Lora', serif"}`, `font-size:${(2.1 * (x.t ?? 100)) / 100}em`, `text-align:${lado}`,
    x.k && `color:${x.k}`, x.b && 'font-weight:700', x.i && 'font-style:italic', x.cx && 'text-transform:uppercase;letter-spacing:0.08em',
  ].filter(Boolean).join(';');
}
