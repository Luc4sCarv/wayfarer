// A aparência de um parágrafo e a imagem no meio do texto, guardadas numa marca no começo da linha:
//   {:e=carta;c=3;a=j:} texto          {:img=biblioteca%2FFarol.png;m=esq;l=40:}
// O texto pode vir de um mundo de outra pessoa: valor que não é um dos esperados é ignorado, nunca vira CSS.

export const ALINHAR = ['e', 'c', 'd', 'j'] as const;
export type Alinhar = (typeof ALINHAR)[number];

export interface Formato {
  /** id do estilo */
  e?: string;
  /** letra gigante: quantas linhas ela ocupa (0 = sem, mesmo que o estilo tenha) */
  c?: number;
  /** fonte e cor só da letra gigante */
  cf?: string;
  ck?: string;
  /** esquerda, centro, direita, justificado */
  a?: Alinhar;
  /** fonte (ver fontes.ts); `l-<id>` = as letras de uma língua do mundo */
  f?: string;
  /** tamanho e altura da linha, em % */
  t?: number;
  n?: number;
  /** cor */
  k?: string;
}

export const MODOS = ['esq', 'dir', 'meio', 'atras', 'frente'] as const;
/** ao redor (imagem à esquerda ou à direita), sozinha na linha, atrás do texto, na frente do texto */
export type Modo = (typeof MODOS)[number];
export interface ImagemTexto {
  /** caminho na galeria */
  src: string;
  m: Modo;
  /** largura, em % da coluna */
  l: number;
  /** atrás e na frente: o canto, em % da largura da coluna, a partir de onde o parágrafo estaria */
  x?: number;
  y?: number;
  /** giro (graus) e opacidade (%) */
  g?: number;
  o?: number;
  /** o texto segue o desenho, e não a caixa (imagem com fundo transparente) */
  q?: true;
  /** distância do texto, em px */
  s?: number;
  /** descrição */
  d?: string;
}

const FAIXAS: Record<string, readonly [number, number]> = { c: [0, 12], t: [50, 600], n: [80, 300], l: [5, 100], x: [-60, 120], y: [-400, 400], g: [-180, 180], o: [5, 100], s: [0, 80] };
export const faixa = (chave: string, v: number) => {
  const [a, z] = FAIXAS[chave];
  return Math.round(Math.min(z, Math.max(a, v)) * 10) / 10;
};
export const COR = /^#[0-9a-f]{6}$/i;
const ID = /^[\w-]{1,64}$/;

/** Só o que é conhecido e está na faixa. Serve ao texto e aos estilos do mundo. */
export function limparFormato(o: Record<string, unknown>): Formato {
  const r: Formato = {};
  for (const k of ['e', 'cf', 'f'] as const) if (typeof o[k] === 'string' && ID.test(o[k])) r[k] = o[k];
  for (const k of ['ck', 'k'] as const) if (typeof o[k] === 'string' && COR.test(o[k])) r[k] = o[k].toLowerCase();
  for (const k of ['c', 't', 'n'] as const) {
    const v = o[k] === undefined || o[k] === '' ? NaN : Number(o[k]);
    if (Number.isFinite(v)) r[k] = k === 'c' ? (v < 2 ? 0 : faixa(k, Math.round(v))) : faixa(k, v);
  }
  if (ALINHAR.includes(o.a as Alinhar)) r.a = o.a as Alinhar;
  return r;
}

function limparImagem(o: Record<string, string>): ImagemTexto | null {
  if (!o.img || o.img.length > 1000) return null;
  const n = (k: string) => (o[k] === undefined || o[k] === '' || !Number.isFinite(Number(o[k])) ? undefined : faixa(k, Number(o[k])));
  const r: ImagemTexto = { src: o.img, m: MODOS.includes(o.m as Modo) ? (o.m as Modo) : 'meio', l: n('l') ?? 40 };
  for (const k of ['x', 'y', 'g', 'o', 's'] as const) {
    const v = n(k);
    if (v !== undefined) r[k] = v;
  }
  if (o.q === '1') r.q = true;
  if (o.d) r.d = o.d.slice(0, 300);
  return r;
}

const MARCA = /^\{:([^{}\n]*):\} ?/;
export interface Marca {
  f?: Formato;
  img?: ImagemTexto;
  /** quantas letras da linha a marca ocupa */
  n: number;
}
export function lerMarca(linha: string): Marca | null {
  const m = MARCA.exec(linha);
  if (!m) return null;
  const o: Record<string, string> = {};
  for (const par of m[1].split(';')) {
    const i = par.indexOf('=');
    if (i < 1) continue;
    try {
      o[par.slice(0, i)] = decodeURIComponent(par.slice(i + 1));
    } catch { /* valor estragado: fica sem ele */ }
  }
  if ('img' in o) {
    const img = limparImagem(o);
    return img ? { img, n: m[0].length } : { n: m[0].length };
  }
  const f = limparFormato(o);
  return Object.keys(f).length ? { f, n: m[0].length } : { n: m[0].length };
}

// sempre na mesma ordem: duas linhas iguais têm o mesmo texto (o desfazer compara assim)
const ORDEM = ['img', 'e', 'c', 'cf', 'ck', 'a', 'f', 't', 'n', 'k', 'm', 'l', 'x', 'y', 'g', 'o', 'q', 's', 'd'];
const valor = (v: unknown) => (v === true ? '1' : encodeURIComponent(String(v)).replace(/%23/g, '#'));
const pares = (o: Record<string, unknown>) => ORDEM.filter((k) => o[k] !== undefined && o[k] !== '').map((k) => `${k}=${valor(o[k])}`).join(';');
export function escreverMarca(b: { f?: Formato; img?: ImagemTexto }): string {
  if (b.img) {
    const { src, ...resto } = b.img;
    return `{:${pares({ img: src, ...resto })}:}`;
  }
  const s = b.f ? pares({ ...b.f }) : '';
  return s ? `{:${s}:} ` : '';
}
