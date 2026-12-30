// O alfabeto de uma língua: os sons dela, cada um com como se escreve e como se lê. TS puro.
// A "forma" é o que fica dentro das palavras: as letras ("a", "sh") e, quando há mais de um som escrito igual, uma marca
// invisível depois delas dizendo qual é (o segundo "a" é "a" + marca). Assim a palavra continua sendo um texto comum.
import { INSPIRACOES, inspiracao } from './inspiracoes';

export interface Som {
  forma: string;
  leitura: string;
}

/** a marca de "qual deles": o primeiro não leva nenhuma */
const MARCA = 0xfe00;
export const MAX_IGUAIS = 9;
export const semMarca = (s: string) => s.replace(/[\uFE00-\uFE0F]/g, '');
export const escritaDe = semMarca;
/** 0 = o primeiro som escrito assim; 1 = o segundo… */
export const qualDe = (forma: string) => {
  const c = forma.charCodeAt(forma.length - 1);
  return c >= MARCA && c <= MARCA + 15 ? c - MARCA + 1 : 0;
};
export const formaDe = (escrita: string, qual = 0) => escrita + (qual ? String.fromCharCode(MARCA + qual - 1) : '');
/** "a", "a²" */
export const nomeDaForma = (forma: string) => escritaDe(forma) + (qualDe(forma) ? '²³⁴⁵⁶⁷⁸⁹'[qualDe(forma) - 1] ?? '' : '');
export const limparEscrita = (s: string) => semMarca(s).normalize('NFC').toLocaleLowerCase('pt').replace(/[\s\d.,?!;:"“”()[\]{}…-]/g, '').slice(0, 4);

// ---------- partir uma palavra em sons ----------

export interface Pedaco {
  /** a forma achada; '' = nenhuma */
  forma: string;
  /** como está escrito na palavra, sem a marca */
  texto: string;
}
type Tem = (forma: string) => boolean;
const ehMarca = (s: string | undefined) => !!s && /[\uFE00-\uFE0F]/.test(s);

/** A palavra em sons, pelo maior primeiro ("sh" antes de "s"). Letra com acento que falta usa a letra sem ele. */
export function partir(palavra: string, tem: Tem): Pedaco[] {
  const c = [...palavra.normalize('NFC')];
  const r: Pedaco[] = [];
  for (let i = 0; i < c.length; ) {
    let feito = false;
    for (let n = Math.min(4, c.length - i); n > 0 && !feito; n--) {
      const texto = c.slice(i, i + n).join('');
      if (ehMarca(texto)) continue;
      const base = texto.toLocaleLowerCase('pt');
      const marca = ehMarca(c[i + n]) ? c[i + n] : '';
      const forma = marca && tem(base + marca) ? base + marca : tem(base) ? base : '';
      if (!forma) continue;
      r.push({ forma, texto });
      i += n + (marca ? 1 : 0);
      feito = true;
    }
    if (feito) continue;
    const x = c[i++];
    if (ehMarca(x)) continue;
    const semAcento = x.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt');
    r.push({ forma: semAcento !== x.toLocaleLowerCase('pt') && tem(semAcento) ? semAcento : '', texto: x });
  }
  return r;
}
export const partirNoAlfabeto = (palavra: string, alfabeto: readonly Som[]) => {
  const formas = new Set(alfabeto.map((s) => s.forma));
  return partir(palavra, (f) => formas.has(f));
};

// ---------- o alfabeto que vem pronto ----------

export const NUMEROS = '0123456789'.split('');
export const SINAIS = ['.', ',', '?', '!'];
const LEITURA_SINAL: Record<string, string> = { '.': 'ponto', ',': 'vírgula', '?': 'pergunta', '!': 'espanto' };
export type Tipo = 'letra' | 'numero' | 'sinal';
export const tipoDe = (forma: string): Tipo => (/^\d/.test(forma) ? 'numero' : /^[.,?!;:"-]/.test(forma) ? 'sinal' : 'letra');

/** letras que juntas fazem um som só, da mais longa para a mais curta */
const JUNTAS = ['shch', "ts'", "ng'", "ch'", "k'", "p'", "t'", 'kh', 'gh', 'sh', 'zh', 'ch', 'th', 'ph', 'bh', 'dh', 'ts', 'tz', 'tl', 'tx', 'dz', 'dj', 'll', 'rr', 'rh', 'dd', 'ff', 'ny', 'ng', 'gb', 'kp', 'qu', 'qh', 'hu'];
const LEITURA: Record<string, string> = {
  a: 'a', b: 'b', c: 'k', d: 'd', e: 'ê', f: 'f', g: 'g de gato', h: 'sopro, como em "rato"', i: 'i', j: 'j', k: 'k', l: 'l', m: 'm', n: 'n', o: 'ô', p: 'p', q: 'k', r: 'r de caro', s: 's', t: 't', u: 'u', v: 'v', w: 'u de uau', x: 'ch', y: 'i', z: 'z',
  shch: 'chtch', "ts'": 'ts com estalo', "ch'": 'tch com estalo', "k'": 'k com estalo', "p'": 'p com estalo', "t'": 't com estalo', "ng'": 'n de manga', kh: 'rr raspado', gh: 'r raspado, de Paris', sh: 'ch de chá', zh: 'j de já', ch: 'tch de tchau', th: 't soprado', ph: 'f', bh: 'b soprado', dh: 'd soprado', ts: 'ts', tz: 'ts', tl: 'tl num som só', tx: 'tch', dz: 'dz', dj: 'dj', ll: 'lh', rr: 'rr de carro', rh: 'r soprado', dd: 'd macio', ff: 'f', ny: 'nh', ng: 'n de manga', gb: 'g e b juntos', kp: 'k e p juntos', qu: 'k', qh: 'k fundo e soprado', hu: 'u de uau',
  "'": 'paradinha', ʻ: 'paradinha', ñ: 'nh', ç: 'tch', ş: 'ch', ğ: 'quase mudo', ṣ: 'ch', ı: 'i fundo', ø: 'eu francês', ö: 'eu francês', å: 'ó', ä: 'é aberto', ü: 'u francês', ọ: 'ó', ẹ: 'é',
  â: 'a longo', î: 'i longo', û: 'u longo', ā: 'a longo', ī: 'i longo', ū: 'u longo', ã: 'ã', õ: 'õ', ĩ: 'i pelo nariz', ũ: 'u pelo nariz', á: 'á', é: 'é', í: 'í', ó: 'ó', ú: 'ú', à: 'a grave', ò: 'o grave', ẁ: 'u', ê: 'ê',
};
/** onde a mesma letra se lê de outro jeito */
const LEITURA_DE: Record<string, Record<string, string>> = {
  nordica: { j: 'i', y: 'u francês' }, galesa: { ll: 'l soprado', w: 'u', ch: 'rr raspado', dd: 'th de "this"' }, arabe: { j: 'dj', q: 'k fundo' }, japonesa: { r: 'r de caro, fraco' }, turca: { c: 'dj', j: 'j' },
  suaili: { j: 'dj', th: 'th de "think"' }, eslava: { y: 'i fundo' }, tupi: { y: 'i com a língua para trás' }, quechua: { q: 'k fundo' }, georgiana: { q: 'k fundo' }, grega: { x: 'ks', y: 'u francês' }, latina: { x: 'ks' }, nahuatl: { z: 's' }, basca: { z: 's', h: 'suave' }, havaiana: { w: 'entre u e v' },
};
export const leituraDe = (escrita: string, inspiracoes: readonly string[]) => {
  for (const i of inspiracoes) if (LEITURA_DE[i]?.[escrita]) return LEITURA_DE[i][escrita];
  return LEITURA[escrita] ?? LEITURA_SINAL[escrita] ?? escrita;
};

const ordem = (a: string, b: string) => escritaDe(a).localeCompare(escritaDe(b), 'pt') || qualDe(a) - qualDe(b);
const TIPOS: Tipo[] = ['letra', 'numero', 'sinal'];
export const emOrdem = (l: readonly Som[]): Som[] => [...l].sort((a, b) => TIPOS.indexOf(tipoDe(a.forma)) - TIPOS.indexOf(tipoDe(b.forma)) || ordem(a.forma, b.forma));

const prontos = new Map<string, readonly Som[]>();
/** A a Z, os sons próprios das inspirações, os números e a pontuação. */
export function alfabetoPronto(inspiracoes: readonly string[]): readonly Som[] {
  const chave = inspiracoes.join();
  const antes = prontos.get(chave);
  if (antes) return antes;
  const formas = new Set([...'abcdefghijklmnopqrstuvwxyz', ...NUMEROS, ...SINAIS]);
  for (const i of inspiracoes.map((x) => inspiracao(x) ?? INSPIRACOES[0])) for (const parte of `${i.comecos} ${i.vogais} ${i.fins}`.split(' ')) for (const u of unidades(parte.split(':')[0])) formas.add(u);
  const r = emOrdem([...formas].map((forma) => ({ forma, leitura: leituraDe(forma, inspiracoes) })));
  prontos.set(chave, r);
  return r;
}
/** "shr" → "sh", "r"; "_" não é som nenhum. */
export function unidades(silaba: string): string[] {
  if (silaba === '_') return [];
  const s = silaba.normalize('NFC');
  const r: string[] = [];
  for (let i = 0; i < s.length; ) {
    const j = JUNTAS.find((x) => s.startsWith(x, i));
    // um acento que não se junta à letra (ọ́) fica com ela
    const letra = j ?? /^.\p{Diacritic}*/u.exec(s.slice(i))![0];
    r.push(letra.length > 1 && !j ? letra[0] : letra);
    i += letra.length;
  }
  return r;
}

const VOGAL = /^[aeiouyäöüøåâêîôûāēīōūãõĩũıáéíóúàèìòùọẹ]/i;
export const ehVogal = (forma: string) => VOGAL.test(forma);
/** Quem se escreve igual a este som (ele incluído). */
export const iguais = (alfabeto: readonly Som[], forma: string) => alfabeto.filter((s) => escritaDe(s.forma) === escritaDe(forma));

/** Acrescenta um som; já havendo um escrito igual, é outro (a²). null se não cabe. */
export function acrescentar(alfabeto: readonly Som[], escrita: string, leitura: string, maximo: number): { alfabeto: Som[]; forma: string } | null {
  if (!escrita || alfabeto.length >= maximo) return null;
  const usados = new Set(iguais(alfabeto, escrita).map((s) => qualDe(s.forma)));
  let q = 0;
  while (usados.has(q)) q++;
  if (q >= MAX_IGUAIS) return null;
  const forma = formaDe(escrita, q);
  return { alfabeto: emOrdem([...alfabeto, { forma, leitura: leitura || leituraDe(escrita, []) }]), forma };
}
