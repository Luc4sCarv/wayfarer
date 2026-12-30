// Palavras, nomes e marcas de gramática a partir das inspirações. TS puro e determinístico: a mesma língua e o mesmo
// pedido dão sempre o mesmo resultado.
import { INSPIRACOES, inspiracao, type Inspiracao } from './inspiracoes';

export interface Sons {
  /** -1 suave … 1 dura */
  dureza: number;
  /** -1 palavras curtas … 1 longas */
  tamanho: number;
}

type Lista = [string, number][];

export interface Fono {
  comecos: Lista;
  vogais: Lista;
  fins: Lista;
  fecha: number;
  tamanhos: number[];
  finais: Lista;
  chanceFinal: number;
  nomes: Lista;
  lugares: Lista;
  harmonia?: [string[], string[]];
  dobra: Set<string>;
  hiato: boolean;
  troca: [RegExp, string][];
  /** consoantes seguidas que ainda se pronunciam */
  amontoado: number;
}

export function sorteador(semente: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < semente.length; i++) h = Math.imul(h ^ semente.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function escolher<T>(lista: readonly (readonly [T, number])[], r: () => number): T {
  const total = lista.reduce((s, [, p]) => s + p, 0);
  let x = r() * total;
  for (const [v, p] of lista) if ((x -= p) < 0) return v;
  return lista[lista.length - 1][0];
}

const ler = (s: string): Lista => s.split(' ').filter(Boolean).map((x) => {
  const i = x.lastIndexOf(':');
  return i < 0 ? [x, 1] : [x.slice(0, i), Number(x.slice(i + 1))];
});

const DURO = /[kgtdpbqçxzj]|^c|ch/;

/** Junta as inspirações (cada uma com o mesmo peso) e aplica o "suave ou dura" e o "curtas ou longas". */
export function fonoDe(ids: readonly string[], sons: Sons = { dureza: 0, tamanho: 0 }): Fono {
  const l: Inspiracao[] = ids.map((i) => inspiracao(i)).filter((x): x is Inspiracao => !!x).slice(0, 2);
  if (!l.length) l.push(INSPIRACOES[0]);
  const juntar = (campo: 'comecos' | 'vogais' | 'fins' | 'finais' | 'nomes' | 'lugares'): Lista => {
    const r = new Map<string, number>();
    for (const x of l) {
      const itens = ler(x[campo]);
      const total = itens.reduce((s, [, p]) => s + p, 0) || 1;
      for (const [v, p] of itens) r.set(v, (r.get(v) ?? 0) + (p / total) * (100 / l.length));
    }
    return [...r];
  };
  const media = (f: (x: Inspiracao) => number) => l.reduce((s, x) => s + f(x), 0) / l.length;
  const { dureza, tamanho } = sons;
  const endurecer = (lista: Lista): Lista => lista.map(([v, p]) => [v, p * (DURO.test(v) ? 1 + 0.9 * dureza : 1 - 0.75 * dureza)]);
  const vogais = juntar('vogais');
  // harmonia só faz sentido se todas as inspirações a têm
  const harmonia = l.every((x) => x.harmonia) ? l[0].harmonia : undefined;
  return {
    comecos: endurecer(juntar('comecos')),
    vogais,
    fins: endurecer(juntar('fins')),
    fecha: Math.min(0.85, media((x) => x.fecha) * (1 + 0.5 * dureza)),
    tamanhos: [0, 1, 2, 3].map((n) => media((x) => x.tamanhos[n] / x.tamanhos.reduce((s, v) => s + v, 0)) * Math.exp(tamanho * (n - 1.2) * 1.3)),
    finais: juntar('finais'),
    chanceFinal: media((x) => x.chanceFinal),
    nomes: juntar('nomes'),
    lugares: juntar('lugares'),
    harmonia,
    dobra: new Set(l.flatMap((x) => x.dobra ?? [])),
    hiato: l.some((x) => x.hiato),
    troca: l.flatMap((x) => x.troca ?? []),
    amontoado: l.some((x) => x.id === 'georgiana') ? 4 : 3,
  };
}

// ---------- palavras ----------

/** nada que soe como palavrão em português */
const FEIAS = /^(cu|cus|cuzao|puta|puto|bunda|pau|pica|rola|xota|xana|bosta|foda|fode|fodo|pinto|peido|bicha|anus|anal|penis|sexo|chupa|gozo|goza|mijo|mija|caga|cago|coco|burro|nazi|tesao|teta|tetas|vaca|corno|veado|pum|xixi)$|puta|puto|merd|caralh|bucet|bocet|porra|fod[aeiou]|xoxot|piroc|viad|cuz|punhet|boquet/;
const semMarcas = (s: string) => s.normalize('NFD').replace(/[\p{Diacritic}'ʻ\uFE00-\uFE0F]/gu, '').toLowerCase();
export const feia = (s: string) => FEIAS.test(semMarcas(s));

const VOGAL = /[aeiouyäöüøåâêîôûāēīōūãõĩũıáéíóúàèìòùọẹ]/i;
const consoantesSeguidas = (p: string) => {
  let n = 0, max = 0;
  for (const c of p.normalize('NFC')) {
    if (VOGAL.test(c) || c === ' ') n = 0;
    // o h de kh, gh, sh, th, ph, bh… faz um som só com a letra de antes, e marcas não contam
    else if (c !== 'h' && /\p{L}/u.test(c)) max = Math.max(max, ++n);
  }
  return max;
};

export interface Pedido {
  /** número de sílabas pedido (mín. e máx.) */
  min?: number;
  max?: number;
  /** chance de usar uma terminação (multiplica a da língua) */
  final?: number;
  /** terminação obrigatória, sorteada desta lista */
  com?: Lista;
}

function montar(f: Fono, r: () => number, p: Pedido): string {
  const min = p.min ?? 1, max = p.max ?? 4;
  const pesos = f.tamanhos.map((v, i) => [i + 1, i + 1 >= min && i + 1 <= max ? v + 1e-9 : 0] as const);
  let n = escolher(pesos, r);
  const grupo = f.harmonia && r() < 0.5 ? 1 : 0;
  const vogais = f.harmonia ? f.vogais.filter(([v]) => !f.harmonia![1 - grupo].includes(v)) : f.vogais;
  const comFinal = p.com ?? (f.finais.length && r() < f.chanceFinal * (p.final ?? 1) ? f.finais : null);
  // a terminação costuma já ser uma sílaba
  const fim = comFinal ? escolher(comFinal, r).split('|') : null;
  const final = fim ? fim[Math.min(grupo, fim.length - 1)] : '';
  if (final && VOGAL.test(final[0]) === false && n > 1) n--;
  const silabas: { c: string; v: string; f: string }[] = [];
  for (let i = 0; i < n; i++) {
    const antes = silabas[i - 1];
    let comecos = f.comecos;
    // no meio da palavra: sem vogal junto de vogal, e sem encontro depois de sílaba fechada
    if (i > 0 && !f.hiato) comecos = comecos.filter(([c]) => c !== '_');
    if (antes?.f) comecos = comecos.filter(([c]) => c.replace(/h/g, '').length <= 1);
    let c = escolher(comecos.length ? comecos : f.comecos, r);
    if (c === '_') c = '';
    if (i > 0 && antes && !antes.f && f.dobra.has(c) && r() < 0.14) c += c;
    const v = escolher(vogais, r);
    const fecha = f.fins.length && r() < (i === n - 1 ? f.fecha : f.fecha * 0.6);
    silabas.push({ c, v, f: fecha ? escolher(f.fins, r) : '' });
  }
  let palavra: string;
  if (final) {
    const ultima = silabas[silabas.length - 1];
    if (VOGAL.test(final[0])) {
      // vogal no começo da terminação: ela toma o lugar da última vogal
      const base = silabas.slice(0, -1).map((s) => s.c + s.v + s.f).join('') + ultima.c;
      palavra = (base || escolher(f.comecos.filter(([c]) => c !== '_'), r)) + final;
    } else {
      ultima.f = '';
      palavra = silabas.map((s) => s.c + s.v + s.f).join('') + final;
    }
  } else palavra = silabas.map((s) => s.c + s.v + s.f).join('');
  for (const [a, b] of f.troca) palavra = palavra.replace(a, b);
  return palavra.normalize('NFC');
}

/** Uma palavra que dá para falar. */
export function gerarPalavra(f: Fono, r: () => number, p: Pedido = {}): string {
  let palavra = '';
  for (let tentativa = 0; tentativa < 60; tentativa++) {
    palavra = montar(f, r, p);
    const letras = [...palavra.replace(/[\uFE00-\uFE0F]/g, '')].length;
    // palavra de verdade tem pelo menos três letras (menos as partículas, pedidas com uma sílaba)
    if (letras < ((p.max ?? 4) > 1 ? 3 : 2) || letras > 15 || feia(palavra) || /['ʻ]$/.test(palavra)) continue;
    if (/(.)\1\1/u.test(palavra) || consoantesSeguidas(palavra) > f.amontoado) continue;
    return palavra;
  }
  return palavra;
}

export const comMaiuscula = (s: string) => s.replace(/\p{L}/u, (c) => c.toLocaleUpperCase('pt'));

// ---------- nomes ----------

export type TipoDeNome = 'pessoa' | 'lugar' | 'taverna';

export function nomeDePessoa(f: Fono, r: () => number): string {
  return comMaiuscula(gerarPalavra(f, r, { min: 1, max: 3, com: r() < 0.7 ? f.nomes : undefined, final: 0.3 }));
}

export function nomeDeLugar(f: Fono, r: () => number): string {
  return comMaiuscula(gerarPalavra(f, r, { min: 1, max: 3, com: r() < 0.8 ? f.lugares : undefined, final: 0.3 }));
}

const BICHOS: [string, 'o' | 'a'][] = [['Javali', 'o'], ['Corvo', 'o'], ['Lobo', 'o'], ['Dragão', 'o'], ['Grifo', 'o'], ['Urso', 'o'], ['Cervo', 'o'], ['Galo', 'o'], ['Bode', 'o'], ['Coruja', 'a'], ['Serpente', 'a'], ['Raposa', 'a'], ['Sereia', 'a'], ['Mula', 'a'], ['Quimera', 'a']];
const COISAS: [string, 'o' | 'a'][] = [['Caneca', 'a'], ['Espada', 'a'], ['Lanterna', 'a'], ['Âncora', 'a'], ['Ferradura', 'a'], ['Coroa', 'a'], ['Barril', 'o'], ['Escudo', 'o'], ['Caldeirão', 'o'], ['Machado', 'o']];
const JEITOS: [string, string][] = [['Dourado', 'Dourada'], ['Caolho', 'Caolha'], ['Bêbado', 'Bêbada'], ['Sonolento', 'Sonolenta'], ['Vermelho', 'Vermelha'], ['Manco', 'Manca'], ['Sortudo', 'Sortuda'], ['Perdido', 'Perdida'], ['Alegre', 'Alegre'], ['Feliz', 'Feliz'], ['Torto', 'Torta'], ['Enferrujado', 'Enferrujada'], ['de Prata', 'de Prata'], ['Sem Nome', 'Sem Nome']];

export function nomeDeTaverna(f: Fono, r: () => number): string {
  const um = <T>(l: readonly T[]) => l[Math.floor(r() * l.length)];
  const [nome, g] = um(r() < 0.6 ? BICHOS : COISAS);
  const adj = um(JEITOS)[g === 'o' ? 0 : 1];
  const art = g === 'o' ? 'O' : 'A';
  const x = r();
  if (x < 0.45) return `${art} ${nome} ${adj}`;
  if (x < 0.65) return `${art} ${nome} de ${nomeDeLugar(f, r)}`;
  if (x < 0.82) return `Taverna ${g === 'o' ? 'do' : 'da'} ${nome} ${adj}`;
  return `${um(['Estalagem', 'Casa', 'Taverna'])} ${comMaiuscula(gerarPalavra(f, r, { min: 2, max: 3 }))}`;
}

export function nomes(f: Fono, tipo: TipoDeNome, semente: string, quantos = 8): string[] {
  const r = sorteador(`nomes:${tipo}:${semente}`);
  const um = tipo === 'pessoa' ? nomeDePessoa : tipo === 'lugar' ? nomeDeLugar : nomeDeTaverna;
  const l = new Set<string>();
  for (let i = 0; l.size < quantos && i < quantos * 6; i++) l.add(um(f, r));
  return [...l];
}
