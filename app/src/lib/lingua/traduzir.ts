// Tradutor simples, do português para a língua: acha cada palavra no dicionário (tirando plural e conjugação),
// aplica as regras e põe na ordem da língua. O que não acha, avisa. TS puro.
import { semMarca } from './alfabeto';
import { adjetivoDe, marcaDe, marcar, ordemDe, type Classe, type Lingua, type Palavra } from './modelo';

export interface Peca {
  /** na língua (ou o português, se falta) */
  palavra: string;
  portugues: string;
  papel: 'S' | 'V' | 'O' | '';
  /** 'plural', 'passado'… */
  marcas: string[];
  classe: Classe;
  /** nome próprio ou número: passa como está */
  solta?: true;
  virgula?: true;
  /** significado a criar (infinitivo, singular) e a classe provável */
  falta?: { significado: string; classe: Classe };
}
export interface Traducao {
  frases: Peca[][];
  /** o sinal que fecha cada frase */
  fins: string[];
  faltam: { significado: string; classe: Classe }[];
}

export const chave = (s: string) => semMarca(s).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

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
  [/ando$/, ['ar'], ''], [/endo$/, ['er'], ''], [/indo$/, ['ir'], ''], [/(amos|am|as|a|o)$/, ['ar'], ''], [/(emos|em|es|e)$/, ['er', 'ir'], ''], [/(imos|o)$/, ['ir', 'er'], ''],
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
  solta?: true;
}

function achar(i: Indice, token: string, futuro: boolean): Achada {
  const c = chave(token);
  const feito = (p: Palavra, marcas: Achada['marcas'] = []): Achada => ({ p, marcas, classe: p.classe, significado: p.significado });
  // a forma exata primeiro: "é" (ser) não é "e", "está" não é "esta"
  const outra = COM_ACENTO[token.toLowerCase()] ?? FORMAS[token.toLowerCase()] ?? FORMAS[c];
  if (outra) {
    const p = i.de.get(chave(outra));
    const classe: Classe = ['ser', 'estar', 'dar', 'pôr'].includes(outra) ? 'verbo' : ['para', 'dois', 'que'].includes(outra) ? 'particula' : outra === 'bom' || outra === 'mau' ? 'adjetivo' : 'pronome';
    return p ? feito(p) : { marcas: [], classe, significado: outra };
  }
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
  const gerundio = /^(.{2,})(ando|endo|indo)$/.exec(token.toLowerCase());
  if (gerundio) return { marcas: [], classe: 'verbo', significado: gerundio[1] + { ando: 'ar', endo: 'er', indo: 'ir' }[gerundio[2] as 'ando'] };
  const verbo = /(ar|er|ir)$/.test(c) && c.length > 3;
  const plural = !verbo && c.length > 3 && c.endsWith('s');
  return { marcas: plural ? ['plural'] : [], classe: verbo ? 'verbo' : 'substantivo', significado: plural ? singularEscrito(token.toLowerCase()) : token.toLowerCase() };
}

const CONTRACOES: Record<string, string[]> = Object.fromEntries(
  Object.entries({
    em: 'no na nos nas num numa nuns numas', de: 'do da dos das dum duma', para: 'ao aos pra pro pras pros', por: 'pelo pela pelos pelas',
    'em ele': 'nele nela', 'em eles': 'neles nelas', 'de ele': 'dele dela', 'de eles': 'deles delas', 'em este': 'neste nesta nisto', 'em esse': 'nesse nessa nisso', 'em aquele': 'naquele naquela naquilo',
    'de este': 'deste desta disto', 'de esse': 'desse dessa disso', 'de aquele': 'daquele daquela daquilo', 'com eu': 'comigo', 'com você': 'contigo consigo', 'com nós': 'conosco',
  }).flatMap(([para, formas]) => formas.split(' ').map((x) => [x, para.split(' ')] as const)),
);
/** outras formas da mesma palavra (sem marcar plural: quem se marca é o substantivo) */
const FORMAS: Record<string, string> = Object.fromEntries(
  Object.entries({
    meu: 'minha meus minhas', seu: 'sua seus suas teu tua teus tuas', nosso: 'nossa nossos nossas', este: 'esta estes estas isto', esse: 'essa esses essas isso', aquele: 'aquela aqueles aquelas aquilo',
    eu: 'me mim', você: 'te ti', ele: 'lhe', dois: 'duas', que: 'qual quais', bom: 'boa boas bons', mau: 'má más maus', ser: 'é',
  }).flatMap(([base, formas]) => formas.split(' ').map((x) => [x, base] as const)),
);
/** com acento é outra palavra: "é" não é "e", "está" não é "esta" */
const COM_ACENTO: Record<string, string> = { é: 'ser', está: 'estar', estás: 'estar', dá: 'dar', dás: 'dar', à: 'para', às: 'para', nós: 'nós', pôr: 'pôr' };
const LIGACOES = new Set(['e', 'mas', 'ou', 'porque', 'enquanto', 'quando', 'se', ',']);
const DE_NOME = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);
const temMaiuscula = (s: string) => /^\p{Lu}/u.test(s);

/** Põe cada adjetivo do lado certo do substantivo a que está encostado. */
function porAdjetivos(pecas: Peca[], lado: 'antes' | 'depois'): Peca[] {
  const r: Peca[] = [];
  for (let i = 0; i < pecas.length; ) {
    let fim = i;
    while (fim < pecas.length && pecas[fim].classe === 'adjetivo') fim++;
    if (pecas[fim]?.classe !== 'substantivo') {
      r.push(...pecas.slice(i, Math.max(fim, i + 1)));
      i = Math.max(fim, i + 1);
      continue;
    }
    let depois = fim + 1;
    while (pecas[depois]?.classe === 'adjetivo') depois++;
    const adj = [...pecas.slice(i, fim), ...pecas.slice(fim + 1, depois)];
    r.push(...(lado === 'antes' ? [...adj, pecas[fim]] : [pecas[fim], ...adj]));
    i = depois;
  }
  return r;
}

export function traduzir(l: Lingua, texto: string): Traducao {
  const i = indexar(l.palavras);
  const faltam = new Map<string, { significado: string; classe: Classe }>();
  const frases: Peca[][] = [];
  const fins: string[] = [];
  for (const [, frase, sinal] of texto.matchAll(/([^.!?…\n]+)([.!?…]*)/g)) {
    const tokens: string[] = [];
    for (const x of frase.match(/[\p{L}\p{N}]+(?:[-'’ʻ][\p{L}\p{N}]+)*|,/gu) ?? []) {
      const c = CONTRACOES[x.toLowerCase()];
      // "João da Silva" é um nome só
      if (c && !(tokens.length && temMaiuscula(tokens[tokens.length - 1]) && DE_NOME.has(x.toLowerCase()))) tokens.push(...c);
      else tokens.push(x);
    }
    let negada = false, futuro = false;
    const achadas: (Achada & { token: string; negada?: boolean })[] = [];
    for (let k = 0; k < tokens.length; k++) {
      const cru = tokens[k].toLowerCase(), c = chave(tokens[k]);
      if (cru === ',') {
        if (achadas.length) achadas.push({ marcas: [], classe: 'particula', significado: ',', token: ',' });
        continue;
      }
      if (ARTIGOS.has(c) && !COM_ACENTO[cru]) continue;
      if (/^\p{N}+$/u.test(tokens[k])) {
        achadas.push({ marcas: [], classe: 'particula', significado: tokens[k], token: tokens[k], solta: true });
        continue;
      }
      if (NEGACOES.has(c)) {
        negada = true;
        continue;
      }
      // "vai ver" é o futuro de "ver"
      if (/^(vou|vai|vamos|vao|vais)$/.test(c) && /(ar|er|ir|or)$/.test(chave(tokens[k + 1] ?? ''))) {
        futuro = true;
        continue;
      }
      const a = achar(i, tokens[k], futuro);
      // nome próprio: maiúscula no meio da frase, ou no começo sem nada no dicionário que se pareça
      if (!a.p && temMaiuscula(tokens[k]) && (k > 0 || (a.classe === 'substantivo' && !a.marcas.length))) {
        let nome = tokens[k];
        for (;;) {
          if (temMaiuscula(tokens[k + 1] ?? '') && !i.de.has(chave(tokens[k + 1]))) nome += ` ${tokens[++k]}`;
          else if (DE_NOME.has(tokens[k + 1]) && tokens[k + 1] !== 'e' && temMaiuscula(tokens[k + 2] ?? '')) nome += ` ${tokens[++k]} ${tokens[++k]}`;
          else break;
        }
        achadas.push({ marcas: [], classe: 'substantivo', significado: nome, token: nome, solta: true });
        continue;
      }
      if (a.classe === 'verbo') {
        if (futuro && !a.marcas.includes('futuro')) a.marcas.push('futuro');
        futuro = false;
      }
      achadas.push({ ...a, token: tokens[k], ...(negada && a.classe === 'verbo' ? { negada: true } : {}) });
      if (a.classe === 'verbo') negada = false;
    }
    while (achadas.at(-1)?.token === ',') achadas.pop();
    if (!achadas.length) continue;
    // "nunca" sem verbo nega a primeira palavra
    if (negada) achadas[0].negada = true;

    // duas orações ("ele viu o lobo e o rei fugiu"): cada uma na sua ordem, com a ligação no meio
    const oracoes: { ligacao?: (typeof achadas)[number]; partes: typeof achadas }[] = [{ partes: [] }];
    achadas.forEach((a, k) => {
      const aqui = oracoes[oracoes.length - 1];
      const verboAntes = aqui.partes.some((x) => x.classe === 'verbo');
      const resto = achadas.slice(k + 1);
      if (LIGACOES.has(a.token === ',' ? ',' : chave(a.significado)) && a.classe !== 'verbo' && verboAntes && resto.some((x) => x.classe === 'verbo') && resto[0]?.token !== ',') oracoes.push({ ligacao: a, partes: [] });
      else aqui.partes.push(a);
    });

    const peca = (a: (typeof achadas)[number], papel: Peca['papel']): Peca => {
      if (a.solta) return { palavra: a.significado, portugues: a.token, papel, marcas: [], classe: a.classe, solta: true };
      let palavra = a.p?.palavra ?? a.token.toLowerCase();
      const marcas: string[] = [];
      if (a.p) {
        for (const m of a.marcas) {
          palavra = marcar(palavra, marcaDe(l, m));
          marcas.push(m);
        }
        if (a.negada) {
          palavra = marcar(palavra, marcaDe(l, 'negacao'));
          marcas.push('negação');
        }
      } else faltam.set(chave(a.significado), { significado: a.significado, classe: a.classe });
      return { palavra, portugues: a.token, papel, marcas, classe: a.classe, ...(a.p ? {} : { falta: { significado: a.significado, classe: a.classe } }) };
    };
    const saida: Peca[] = [];
    for (const o of oracoes) {
      if (o.ligacao) {
        if (o.ligacao.token === ',') saida[saida.length - 1] = { ...saida[saida.length - 1], virgula: true };
        else saida.push(peca(o.ligacao, ''));
      }
      const verbo = o.partes.findIndex((a) => a.classe === 'verbo');
      const pecas: Peca[] = [];
      o.partes.forEach((a, k) => {
        // vírgula de lista ("pão, vinho") fica na palavra de antes
        if (a.token === ',') return void (pecas.length && (pecas[pecas.length - 1] = { ...pecas[pecas.length - 1], virgula: true }));
        pecas.push(peca(a, verbo < 0 ? '' : k < verbo ? 'S' : k === verbo ? 'V' : 'O'));
      });
      const lado = adjetivoDe(l);
      saida.push(...(verbo < 0 ? porAdjetivos(pecas, lado) : [...ordemDe(l)].flatMap((papel) => porAdjetivos(pecas.filter((p) => p.papel === papel), lado))));
    }
    frases.push(saida);
    fins.push(sinal ? (sinal.includes('?') ? (sinal.includes('!') ? '?!' : '?') : sinal) : '.');
  }
  return { frases, fins, faltam: [...faltam.values()] };
}

export const textoTraduzido = (t: Traducao) => t.frases.map((f, k) => {
  const s = f.map((p, i) => (p.falta ? `[${p.palavra}]` : p.palavra) + (p.virgula && i < f.length - 1 ? ',' : '')).join(' ');
  return s.charAt(0).toLocaleUpperCase('pt') + s.slice(1) + (t.fins[k] ?? '.');
}).join(' ');
