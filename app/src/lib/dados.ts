// Rolagem de dados (TS puro, RNG injetável). Expressões como "2d6+1d4+3", "d20-1", "1d20 + 5".

import { ehTipoDano, NOME_TIPO_DANO, type TipoDano } from './regras/defesas';

/** Devolve um número em [0, 1), como Math.random. */
export type Rng = () => number;

export type Termo =
  | { tipo: 'dados'; sinal: 1 | -1; qtd: number; faces: number; resultados: number[]; fudge?: boolean; mod?: ModDado; /** vantagem/desvantagem: o par que não contou */ descartados?: number[]; /** dano extra: não multiplica no crítico */ extra?: true; /** o tipo dos dados extras, quando não é o do ataque */ tipoDano?: TipoExtra }
  | { tipo: 'const'; valor: number; extra?: true }; // valor já traz o sinal

export interface Rolagem {
  /** Expressão normalizada, ex.: "2d6+1d4+3". */
  expressao: string;
  termos: Termo[];
  total: number;
  /** cada dado foi rolado em par, ficando o maior ou o menor */
  modo?: ModoRolagem;
}

export type ModoRolagem = 'vantagem' | 'desvantagem';
export const ROTULO_MODO: Record<ModoRolagem, string> = { vantagem: 'Vantagem', desvantagem: 'Desvantagem' };

/** Modificadores de dado: '!' explode (dado extra), '!!' explode composto (soma no mesmo dado), '!p' penetrante (extra com -1). */
export type ModDado = 'explode' | 'composto' | 'penetrante';
export const SUFIXO_MOD: Record<ModDado, string> = { explode: '!', composto: '!!', penetrante: '!p' };
const MOD_DE_SUFIXO: Record<string, ModDado> = { '!': 'explode', '!!': 'composto', '!p': 'penetrante' };

export type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: string };

export const MAX_DADOS = 100;
export const MAX_FACES = 1000;
/** Máximo de explosões por termo (evita laço infinito em dados que explodem sempre). */
export const MAX_EXPLOSOES = 100;

interface TermoCru {
  sinal: 1 | -1;
  qtd?: number;
  faces?: number;
  valor?: number;
  fudge?: boolean;
  mod?: ModDado;
}

/** Lê a expressão e devolve os termos ainda sem rolar. */
export function lerExpressao(texto: string): Resultado<TermoCru[]> {
  const s = texto.trim().replace(/\s*([+-])\s*/g, '$1').toLowerCase();
  if (!s) return { ok: false, erro: 'Expressão vazia.' };
  const re = /([+-]?)(?:(\d*)d(\d+|f)(!!|!p|!)?|(\d+))/gy;
  const termos: TermoCru[] = [];
  let pos = 0;
  while (pos < s.length) {
    re.lastIndex = pos;
    const m = re.exec(s);
    if (!m) return { ok: false, erro: `Expressão inválida perto de "${s.slice(pos, pos + 6)}".` };
    if (pos > 0 && !m[1]) return { ok: false, erro: `Falta + ou - antes de "${s.slice(pos, pos + 6)}".` };
    const sinal: 1 | -1 = m[1] === '-' ? -1 : 1;
    if (m[3] !== undefined) {
      const qtd = m[2] === '' ? 1 : Number(m[2]);
      const fudge = m[3] === 'f';
      const faces = fudge ? 3 : Number(m[3]);
      const mod = m[4] ? MOD_DE_SUFIXO[m[4]] : undefined;
      if (qtd < 1 || qtd > MAX_DADOS) return { ok: false, erro: `Use de 1 a ${MAX_DADOS} dados por termo.` };
      if (!fudge && (faces < 2 || faces > MAX_FACES)) return { ok: false, erro: `Use dados de 2 a ${MAX_FACES} faces.` };
      if (fudge && mod) return { ok: false, erro: 'Dados Fudge (dF) não explodem.' };
      termos.push({ sinal, qtd, faces, ...(fudge ? { fudge } : {}), ...(mod ? { mod } : {}) });
    } else {
      termos.push({ sinal, valor: Number(m[5]) });
    }
    pos = re.lastIndex;
  }
  return { ok: true, valor: termos };
}

const d = (faces: number, rng: Rng) => Math.min(faces, Math.floor(rng() * faces) + 1);
/** Dado Fudge: -1, 0 ou +1. */
const df = (rng: Rng) => Math.min(2, Math.floor(rng() * 3)) - 1;

/** Rola os dados de um termo, aplicando fudge ou explosões (no máximo MAX_EXPLOSOES por termo). */
function rolarTermo(c: { qtd: number; faces: number; fudge?: boolean; mod?: ModDado }, rng: Rng): number[] {
  const { qtd, faces, mod } = c;
  if (c.fudge) return Array.from({ length: qtd }, () => df(rng));
  if (!mod) return Array.from({ length: qtd }, () => d(faces, rng));
  const out: number[] = [];
  let explosoes = 0;
  for (let i = 0; i < qtd; i++) {
    let v = d(faces, rng);
    if (mod === 'composto') {
      let soma = v;
      while (v === faces && explosoes < MAX_EXPLOSOES) {
        v = d(faces, rng);
        soma += v;
        explosoes++;
      }
      out.push(soma);
    } else {
      out.push(v);
      while (v === faces && explosoes < MAX_EXPLOSOES) {
        v = d(faces, rng);
        out.push(mod === 'penetrante' ? v - 1 : v);
        explosoes++;
      }
    }
  }
  return out;
}

export function formatarExpressao(termos: Termo[]): string {
  return termos
    .map((t, i) => {
      const corpo = t.tipo === 'dados' ? `${t.qtd}d${t.fudge ? 'F' : t.faces}${t.mod ? SUFIXO_MOD[t.mod] : ''}` : String(Math.abs(t.valor));
      const neg = t.tipo === 'dados' ? t.sinal < 0 : t.valor < 0;
      return i === 0 ? (neg ? '-' : '') + corpo : (neg ? '-' : '+') + corpo;
    })
    .join('');
}

const soma = (l: readonly number[]) => l.reduce((a, b) => a + b, 0);

/** Cada dado em par: fica o maior (vantagem) ou o menor. Com explosão, compara-se a cadeia inteira. */
function rolarEmPares(c: { qtd: number; faces: number; fudge?: boolean; mod?: ModDado }, modo: ModoRolagem, sinal: 1 | -1, rng: Rng): { resultados: number[]; descartados: number[] } {
  const resultados: number[] = [];
  const descartados: number[] = [];
  for (let i = 0; i < c.qtd; i++) {
    const a = rolarTermo({ ...c, qtd: 1 }, rng);
    const b = rolarTermo({ ...c, qtd: 1 }, rng);
    // num termo subtraído, a vantagem é tirar menos
    const querMaior = (modo === 'vantagem') === (sinal > 0);
    const [fica, sai] = (querMaior ? soma(a) >= soma(b) : soma(a) <= soma(b)) ? [a, b] : [b, a];
    resultados.push(...fica);
    descartados.push(...sai);
  }
  return { resultados, descartados };
}

/** Rola a expressão. */
export function rolar(texto: string, rng: Rng = Math.random, modo?: ModoRolagem): Resultado<Rolagem> {
  const lida = lerExpressao(texto);
  if (!lida.ok) return lida;
  const termos: Termo[] = lida.valor.map((c) => {
    if (c.faces === undefined) return { tipo: 'const', valor: c.sinal * c.valor! };
    const cru = { qtd: c.qtd!, faces: c.faces, fudge: c.fudge, mod: c.mod };
    const rolados = modo ? rolarEmPares(cru, modo, c.sinal, rng) : { resultados: rolarTermo(cru, rng) };
    return { tipo: 'dados', sinal: c.sinal, qtd: c.qtd!, faces: c.faces, ...rolados, ...(c.fudge ? { fudge: true } : {}), ...(c.mod ? { mod: c.mod } : {}) };
  });
  return { ok: true, valor: { expressao: formatarExpressao(termos), termos, total: totalDe(termos), ...(modo && termos.some((t) => t.tipo === 'dados') ? { modo } : {}) } };
}

/** Tipo próprio dos dados extras: um tipo de dano ou 'nenhum' (físico, sem tipo). */
export type TipoExtra = TipoDano | 'nenhum';
export const ehTipoExtra = (v: unknown): v is TipoExtra => v === 'nenhum' || ehTipoDano(v);
/** " de fogo", " sem tipo" */
const sufixoTipo = (t: TipoExtra | undefined) => (t === 'nenhum' ? ' sem tipo' : ehTipoDano(t) ? ` de ${NOME_TIPO_DANO[t].toLowerCase()}` : '');

/** O que soma ao dano sem multiplicar no crítico. */
export interface DanoExtra {
  fixo?: number;
  /** "2d6", "1d6+1d4" */
  dados?: string;
  /** tipo só dos `dados`; ausente = o mesmo do ataque */
  tipoDados?: TipoExtra;
  /** só no acerto crítico (Dilacerante, Lancinante); `ouBonus`: ou os bônus fixos multiplicados, o que der mais */
  critico?: { valor: number; ouBonus?: boolean };
}
/** Só dados somados ("2d6", "1d6+1d4"), sem espaços; "" se não for. */
export function dadosExtra(v: unknown): string {
  const t = typeof v === 'string' ? v.replace(/\s+/g, '').replace(/^\+/, '').toLowerCase() : '';
  return /^\d*d\d+(\+\d*d\d+)*$/.test(t) && t.length <= 40 && lerExpressao(t).ok ? t : '';
}
/** Monta o extra a partir de um número e de dados; undefined se não houver nada. */
export function danoExtra(fixo: unknown, dados: unknown, tipo?: unknown): DanoExtra | undefined {
  const n = Number(typeof fixo === 'string' ? fixo.trim().replace('−', '-') : fixo);
  const f = Number.isFinite(n) ? Math.max(-999, Math.min(999, Math.trunc(n))) : 0;
  const d = dadosExtra(dados);
  return f || d ? { ...(f ? { fixo: f } : {}), ...(d ? { dados: d } : {}), ...(d && ehTipoExtra(tipo) ? { tipoDados: tipo } : {}) } : undefined;
}
/** "+5+2d6" (vazio sem extra). */
export function textoExtra(x: DanoExtra | undefined): string {
  if (!x) return '';
  return (x.fixo ? (x.fixo > 0 ? `+${x.fixo}` : String(x.fixo)) : '') + (x.dados ? `+${x.dados}` : '');
}
/** Para ler: "+5+2d6 de fogo". A conta (rolar) usa `textoExtra`. */
export const textoExtraComTipo = (x: DanoExtra | undefined): string => textoExtra(x) + (x?.dados ? sufixoTipo(x.tipoDados) : '');
/** Rola o dano e, à parte, o extra (marcado nos termos). null se o dano não for uma conta. */
export function rolarDanoComExtra(dano: string, extra: DanoExtra | undefined, rng: Rng = Math.random, modo?: ModoRolagem): Rolagem | null {
  const base = rolar(dano, rng, modo);
  if (!base.ok) return null;
  // dano nunca é negativo (os termos ficam como saíram, para a conta à vista)
  const piso = (r: Rolagem): Rolagem => (r.total < 0 ? { ...r, total: 0 } : r);
  const mais = extra ? rolar(textoExtra(extra).replace(/^\+/, ''), rng, modo) : null;
  if (!mais?.ok) return piso(base.valor);
  const termos = [...base.valor.termos, ...mais.valor.termos.map((t): Termo => ({ ...t, extra: true, ...(t.tipo === 'dados' && extra?.tipoDados ? { tipoDano: extra.tipoDados } : {}) }) as Termo)];
  return piso({ expressao: formatarExpressao(termos), termos, total: totalDe(termos), ...(base.valor.modo ? { modo: base.valor.modo } : {}) });
}
/** Junta o dano que só existe no crítico; devolve a rolagem nova e quanto entrou. */
export function somarNoCritico(r: Rolagem, extra: DanoExtra | undefined, mult: number): { rolagem: Rolagem; somado: number } {
  const c = extra?.critico;
  if (!c) return { rolagem: r, somado: 0 };
  const fixos = r.termos.reduce((s, t) => (t.tipo === 'const' && !t.extra ? s + t.valor : s), 0);
  const somado = Math.max(c.valor, c.ouBonus ? fixos * (mult - 1) : 0);
  const termos: Termo[] = [...r.termos, { tipo: 'const', valor: somado }];
  return { rolagem: { ...r, expressao: formatarExpressao(termos), termos, total: Math.max(0, totalDe(termos)) }, somado };
}
/** Quanto saiu nos dados extras de tipo próprio. */
export const totalTipado = (r: Rolagem): number => totalDe(r.termos.filter((t) => t.tipo === 'dados' && t.tipoDano));
/** Quanto do total veio do dano extra (0 sem extra). */
export const totalExtra = (r: Rolagem): number => totalDe(r.termos.filter((t) => t.extra));

export function totalDe(termos: Termo[]): number {
  return termos.reduce((s, t) => s + (t.tipo === 'dados' ? t.sinal * t.resultados.reduce((a, b) => a + b, 0) : t.valor), 0);
}

/** Pedaço do detalhe de uma rolagem, para exibir "(5+7)+3" com cada dado separado. */
export type Parte = { t: 'txt'; texto: string } | { t: 'dado'; valor: number; faces: number };

/** Detalhe no formato do tooltip: 2d8+3 com resultados 5 e 7 => "(5+7)+3". */
export const partesDetalhe = (r: Rolagem): Parte[] => r.termos.flatMap((_, i) => partesDoTermo(r, i));

function partesDoTermo(r: Rolagem, i: number): Parte[] {
  const t = r.termos[i];
  const out: Parte[] = [];
  // o que não multiplica no crítico aparece separado
  if (t.extra && !r.termos[i - 1]?.extra) out.push({ t: 'txt', texto: ' · extra ' });
  if (t.tipo === 'dados') {
    out.push({ t: 'txt', texto: (t.sinal < 0 ? '-' : i > 0 ? '+' : '') + '(' });
    t.resultados.forEach((v, j) => {
      if (j > 0 && v >= 0) out.push({ t: 'txt', texto: '+' });
      out.push({ t: 'dado', valor: v, faces: t.faces });
    });
    // o tipo só depois do último dado extra: "(3+4)+(2) de fogo"
    const seguinte = r.termos[i + 1];
    const repete = seguinte?.tipo === 'dados' && seguinte.tipoDano === t.tipoDano;
    out.push({ t: 'txt', texto: `)${repete ? '' : sufixoTipo(t.tipoDano)}` });
  } else {
    out.push({ t: 'txt', texto: (t.valor < 0 ? '-' : i > 0 ? '+' : '') + Math.abs(t.valor) });
  }
  return out;
}

/**
 * O detalhe em texto, em no máximo `max` letras, sem cortar um termo no meio: os maiores grupos de dados viram
 * "(80 dados: 840)"; se ainda não couber, saem os últimos termos inteiros e fica um "…".
 */
export function detalheCurto(r: Rolagem, max: number): string {
  const termos = r.termos.map((_, i) => partesDoTermo(r, i).map((p) => (p.t === 'txt' ? p.texto : p.valor)).join(''));
  const tam = () => termos.reduce((s, x) => s + x.length, 0);
  const somados = new Set<number>();
  while (tam() > max) {
    let maior = -1;
    r.termos.forEach((t, i) => {
      if (t.tipo === 'dados' && !somados.has(i) && (maior < 0 || termos[i].length > termos[maior].length)) maior = i;
    });
    const t = r.termos[maior];
    if (!t || t.tipo !== 'dados') break;
    somados.add(maior);
    const curto = termos[maior].replace(/\(.*\)/, `(${t.resultados.length} dados: ${t.resultados.reduce((a, b) => a + b, 0)})`);
    if (curto.length < termos[maior].length) termos[maior] = curto;
  }
  if (tam() <= max) return termos.join('');
  let out = '';
  for (const x of termos) {
    if (out.length + x.length > max - 2) break;
    out += x;
  }
  return `${out} …`;
}

/** Multiplica a quantidade de cada grupo de dados da expressão (crítico: bônus fixos não multiplicam). */
export function multiplicarDados(expressao: string, mult: number): string {
  return expressao.replace(/(\d*)d(\d+|f)/gi, (_m, q: string, f: string) => `${(q === '' ? 1 : Number(q)) * mult}d${f}`);
}

/** Comando de chat "/r expr" ou "/roll expr". Retorna a expressão ou null se não for comando de rolagem. */
export function comandoRolagem(texto: string): string | null {
  const m = /^\/(?:r|roll)(?:\s+(.*))?$/i.exec(texto.trim());
  return m ? (m[1] ?? '') : null;
}


const TERMO = String.raw`(?:\d*d(?:\d+|f)(?:!!|!p|!)?|\d+)`;
const EXPR_COM_TEXTO = new RegExp(String.raw`^\s*([+-]?\s*${TERMO}(?:\s*[+-]\s*${TERMO})*)(?:\s+([\s\S]*))?$`, "i");

/**
 * Separa "1d20+3 teste de ataque" (ou "1d20+3 # teste") em expressão e rótulo.
 * Com "#", tudo depois dele é o rótulo; sem "#", o rótulo é o texto que sobra depois da expressão (separado por espaço).
 * Se não der para separar, devolve o texto inteiro como expressão (o erro normal aparece).
 */
export function separarRotulo(texto: string): { expr: string; rotulo: string } {
  const t = texto.trim();
  const h = t.indexOf("#");
  if (h >= 0) return { expr: t.slice(0, h).trim(), rotulo: t.slice(h + 1).trim() };
  const m = EXPR_COM_TEXTO.exec(t);
  if (!m) return { expr: t, rotulo: "" };
  return { expr: m[1].replace(/\s+/g, ""), rotulo: (m[2] ?? "").trim() };
}
