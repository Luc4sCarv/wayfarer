// Tradutor simples, do português para a língua: acha cada palavra no dicionário (tirando plural e conjugação),
// aplica as regras e põe na ordem da língua. O que não acha, avisa. TS puro.
import { marcaDe, marcar, ordemDe, type Classe, type Lingua, type Palavra } from './modelo';

export interface Peca {
  /** na língua (ou o português, se falta) */
  palavra: string;
  portugues: string;
  papel: 'S' | 'V' | 'O' | '';
  /** 'plural', 'passado'… */
  marcas: string[];
  /** significado a criar (infinitivo, singular) e a classe provável */
  falta?: { significado: string; classe: Classe };
}
export interface Traducao {
  frases: Peca[][];
  faltam: { significado: string; classe: Classe }[];
}

export const chave = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

const ARTIGOS = new Set(['o', 'a', 'os', 'as', 'um', 'uma', 'uns', 'umas']);
const NEGACOES = new Set(['nao', 'nunca', 'nem']);
/** formas de um pronome que o dicionário guarda uma vez só */
const PRONOMES: Record<string, [string, boolean]> = { ela: ['ele', false], eles: ['ele', true], elas: ['ele', true], voces: ['você', true], tu: ['você', false] };
/** formas irregulares mais usadas: forma → [infinitivo, tempo] */
type Tempo = '' | 'passado' | 'futuro';
const IRREGULARES: Record<string, [string, Tempo]> = Object.fromEntries(
  Object.entries({
    ser: 'sou es é somos sao era eram|passado foi|passado foram|passado fomos|passado será|futuro serao|futuro serei|futuro seremos|futuro',
    estar: 'estou está estamos estao estava|passado estavam|passado esteve|passado estiveram|passado estará|futuro estarao|futuro',
    ter: 'tenho tem temos têm tinha|passado tinham|passado teve|passado tiveram|passado terá|futuro terei|futuro terao|futuro',
    ir: 'vou vai vamos vao ia|passado iam|passado irá|futuro irao|futuro irei|futuro',
    ver: 'vejo vê vemos veem vi|passado viu|passado viram|passado via|passado verá|futuro verao|futuro verei|futuro',
    vir: 'venho vem vimos vêm veio|passado vieram|passado vinha|passado virá|futuro virao|futuro',
    dar: 'dou dá damos dao dei|passado deu|passado deram|passado dará|futuro darao|futuro',
    fazer: 'faço faz fazemos fazem fiz|passado fez|passado fizeram|passado fará|futuro farao|futuro farei|futuro',
    querer: 'quero quer queremos querem quis|passado quiseram|passado queria|passado quererá|futuro',
    dizer: 'digo diz dizemos dizem disse|passado disseram|passado dirá|futuro',
    poder: 'posso pode podemos podem pôde|passado puderam|passado poderá|futuro',
    saber: 'sei sabe sabemos sabem soube|passado souberam|passado saberá|futuro',
    trazer: 'trago traz trazem trouxe|passado trouxeram|passado trará|futuro',
  }).flatMap(([inf, formas]) => formas.split(' ').map((f) => {
    const [forma, tempo = ''] = f.split('|');
    return [chave(forma), [inf, tempo as Tempo]] as const;
  })),
);
/** terminações regulares (já sem acento), da mais longa para a mais curta */
const CONJUGADAS: [RegExp, string[], '' | 'passado' | 'futuro'][] = [
  [/(arei|aremos|arao|ara)$/, ['ar'], 'futuro'], [/(erei|eremos|erao|era)$/, ['er'], 'futuro'], [/(irei|iremos|irao|ira)$/, ['ir'], 'futuro'],
  [/(avamos|avam|ava|aram|amos|ei|ou)$/, ['ar'], 'passado'], [/(eram|eu)$/, ['er'], 'passado'], [/(iram|iu)$/, ['ir'], 'passado'], [/(iamos|iam|ia)$/, ['er', 'ir'], 'passado'], [/i$/, ['er', 'ir'], 'passado'],
  [/(amos|am|as|a|o)$/, ['ar'], ''], [/(emos|em|es|e)$/, ['er', 'ir'], ''], [/(imos|o)$/, ['ir', 'er'], ''],
];

const singulares = (p: string): string[] => {
  const r: string[] = [];
  if (/(oes|aes|aos)$/.test(p)) r.push(p.slice(0, -3) + 'ao');
  if (p.endsWith('ais')) r.push(p.slice(0, -3) + 'al');
  if (p.endsWith('eis')) r.push(p.slice(0, -3) + 'el');
  if (p.endsWith('ois')) r.push(p.slice(0, -3) + 'ol');
  if (p.endsWith('ns')) r.push(p.slice(0, -2) + 'm');
  if (/(res|zes|ses)$/.test(p)) r.push(p.slice(0, -2));
  if (p.endsWith('s')) r.push(p.slice(0, -1));
  return r;
};
/** o singular mantendo os acentos, para o significado de uma palavra nova */
const singularEscrito = (p: string) => p.replace(/(ões|ães)$/, 'ão').replace(/ais$/, 'al').replace(/éis$/, 'el').replace(/ns$/, 'm').replace(/([rz])es$/, '$1').replace(/s$/, '');
/** bonita → bonito, rainhas → rainha já vem do singular */
const masculino = (p: string) => (p.endsWith('a') ? [p.slice(0, -1) + 'o', p.slice(0, -1)] : []);

interface Indice {
  de: Map<string, Palavra>;
}
function indexar(palavras: readonly Palavra[]): Indice {
  const de = new Map<string, Palavra>();
  // o significado inteiro primeiro; depois cada um dos separados por vírgula ou barra
  for (const p of palavras) de.set(chave(p.significado), p);
  for (const p of palavras) for (const s of p.significado.split(/[,;/]/)) if (s.trim() && !de.has(chave(s))) de.set(chave(s), p);
  return { de };
}

interface Achada {
  p?: Palavra;
  marcas: ('plural' | 'passado' | 'futuro')[];
  classe: Classe;
  significado: string;
}

function achar(i: Indice, token: string, futuro: boolean): Achada {
  const c = chave(token);
  const feito = (p: Palavra, marcas: Achada['marcas'] = []): Achada => ({ p, marcas, classe: p.classe, significado: p.significado });
  const pronome = PRONOMES[c];
  if (pronome) {
    const p = i.de.get(chave(pronome[0]));
    return p ? feito(p, pronome[1] ? ['plural'] : []) : { marcas: pronome[1] ? ['plural'] : [], classe: 'pronome', significado: pronome[0] };
  }
  const direto = i.de.get(c);
  if (direto) return feito(direto, futuro && direto.classe === 'verbo' ? ['futuro'] : []);
  const irregular = IRREGULARES[c];
  if (irregular) {
    const p = i.de.get(chave(irregular[0]));
    const marcas = irregular[1] ? [irregular[1]] : [];
    return p ? feito(p, marcas) : { marcas, classe: 'verbo', significado: irregular[0] };
  }
  for (const s of singulares(c)) {
    const p = i.de.get(s);
    if (p) return feito(p, p.classe === 'substantivo' || p.classe === 'pronome' ? ['plural'] : []);
  }
  for (const g of [c, ...singulares(c)].flatMap(masculino)) {
    const p = i.de.get(g);
    if (p?.classe === 'adjetivo') return feito(p);
  }
  for (const [fim, infinitivos, tempo] of CONJUGADAS) {
    if (!fim.test(c)) continue;
    for (const inf of infinitivos) {
      const p = i.de.get(c.replace(fim, '') + inf);
      if (p?.classe === 'verbo') return feito(p, tempo ? [tempo] : []);
    }
  }
  // não achou: chuta o que seria, para o botão "Criar". Estas terminações só aparecem em verbo no passado.
  const passado = /^(.{2,})(ou|aram|iu|iram)$/.exec(token.toLowerCase());
  if (passado) return { marcas: ['passado'], classe: 'verbo', significado: passado[1] + (passado[2].startsWith('i') ? 'ir' : 'ar') };
  const verbo = /(ar|er|ir)$/.test(c) && c.length > 3;
  const plural = !verbo && c.length > 3 && c.endsWith('s');
  return { marcas: plural ? ['plural'] : [], classe: verbo ? 'verbo' : 'substantivo', significado: plural ? singularEscrito(token.toLowerCase()) : token.toLowerCase() };
}

export function traduzir(l: Lingua, texto: string): Traducao {
  const i = indexar(l.palavras);
  const faltam = new Map<string, { significado: string; classe: Classe }>();
  const frases: Peca[][] = [];
  for (const frase of texto.split(/[.!?\n]+/)) {
    const tokens = frase.split(/[^\p{L}\p{N}-]+/u).filter(Boolean);
    let negada = false, futuro = false;
    const achadas: (Achada & { token: string })[] = [];
    for (let k = 0; k < tokens.length; k++) {
      const c = chave(tokens[k]);
      if (ARTIGOS.has(c)) continue;
      if (NEGACOES.has(c)) {
        negada = true;
        continue;
      }
      // "vai ver" é o futuro de "ver"
      if (/^(vou|vai|vamos|vao|vais)$/.test(c) && /(ar|er|ir)$/.test(chave(tokens[k + 1] ?? ''))) {
        futuro = true;
        continue;
      }
      const a = achar(i, tokens[k], futuro);
      if (futuro && a.classe === 'verbo') {
        if (!a.marcas.includes('futuro')) a.marcas.push('futuro');
        futuro = false;
      }
      achadas.push({ ...a, token: tokens[k] });
    }
    if (!achadas.length) continue;
    const verbo = achadas.findIndex((a) => a.classe === 'verbo');
    const pecas: Peca[] = achadas.map((a, k) => {
      let palavra = a.p?.palavra ?? a.token.toLowerCase();
      const marcas: string[] = [];
      if (a.p) {
        for (const m of a.marcas) {
          palavra = marcar(palavra, marcaDe(l, m));
          marcas.push(m);
        }
        if (negada && (k === verbo || (verbo < 0 && k === 0))) {
          palavra = marcar(palavra, marcaDe(l, 'negacao'));
          marcas.push('negação');
        }
      } else faltam.set(chave(a.significado), { significado: a.significado, classe: a.classe });
      return { palavra, portugues: a.token, papel: verbo < 0 ? '' : k < verbo ? 'S' : k === verbo ? 'V' : 'O', marcas, ...(a.p ? {} : { falta: { significado: a.significado, classe: a.classe } }) };
    });
    if (verbo < 0) {
      frases.push(pecas);
      continue;
    }
    frases.push([...ordemDe(l)].flatMap((papel) => pecas.filter((p) => p.papel === papel)));
  }
  return { frases, faltam: [...faltam.values()] };
}

export const textoTraduzido = (t: Traducao) => t.frases.map((f) => {
  const s = f.map((p) => (p.falta ? `[${p.palavra}]` : p.palavra)).join(' ');
  return s.charAt(0).toUpperCase() + s.slice(1) + '.';
}).join(' ');
