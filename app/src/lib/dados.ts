// Rolagem de dados (TS puro, RNG injetável). Expressões como "2d6+1d4+3", "d20-1", "1d20 + 5".

/** Devolve um número em [0, 1), como Math.random. */
export type Rng = () => number;

export type Termo =
  | { tipo: 'dados'; sinal: 1 | -1; qtd: number; faces: number; resultados: number[]; fudge?: boolean; mod?: ModDado }
  | { tipo: 'const'; valor: number }; // valor já traz o sinal

export interface Rolagem {
  /** Expressão normalizada, ex.: "2d6+1d4+3". */
  expressao: string;
  termos: Termo[];
  total: number;
}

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

/** Rola a expressão. */
export function rolar(texto: string, rng: Rng = Math.random): Resultado<Rolagem> {
  const lida = lerExpressao(texto);
  if (!lida.ok) return lida;
  const termos: Termo[] = lida.valor.map((c) =>
    c.faces !== undefined
      ? { tipo: 'dados', sinal: c.sinal, qtd: c.qtd!, faces: c.faces, resultados: rolarTermo({ qtd: c.qtd!, faces: c.faces, fudge: c.fudge, mod: c.mod }, rng), ...(c.fudge ? { fudge: true } : {}), ...(c.mod ? { mod: c.mod } : {}) }
      : { tipo: 'const', valor: c.sinal * c.valor! },
  );
  return { ok: true, valor: { expressao: formatarExpressao(termos), termos, total: totalDe(termos) } };
}

export function totalDe(termos: Termo[]): number {
  return termos.reduce((s, t) => s + (t.tipo === 'dados' ? t.sinal * t.resultados.reduce((a, b) => a + b, 0) : t.valor), 0);
}

/** Pedaço do detalhe de uma rolagem, para exibir "(5+7)+3" com cada dado separado. */
export type Parte = { t: 'txt'; texto: string } | { t: 'dado'; valor: number; faces: number };

/** Detalhe no formato do tooltip: 2d8+3 com resultados 5 e 7 => "(5+7)+3". */
export function partesDetalhe(r: Rolagem): Parte[] {
  const out: Parte[] = [];
  r.termos.forEach((t, i) => {
    if (t.tipo === 'dados') {
      out.push({ t: 'txt', texto: (t.sinal < 0 ? '-' : i > 0 ? '+' : '') + '(' });
      t.resultados.forEach((v, j) => {
        if (j > 0 && v >= 0) out.push({ t: 'txt', texto: '+' });
        out.push({ t: 'dado', valor: v, faces: t.faces });
      });
      out.push({ t: 'txt', texto: ')' });
    } else {
      out.push({ t: 'txt', texto: (t.valor < 0 ? '-' : i > 0 ? '+' : '') + Math.abs(t.valor) });
    }
  });
  return out;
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
