// Uma língua do mundo (mundos/<id>/linguas/<id>.json): sons, gramática, dicionário e letras. TS puro.
// Enquanto a pessoa não grava uma palavra ou uma regra, ela é calculada a partir dos sons (sempre igual); o que foi
// gravado não muda mais, mesmo que os sons mudem.
import { ErroLeitura, VERSAO, deJson, idValido, novoId } from '../mundo/modelo';
import { acrescentar, alfabetoPronto, ehVogal, emOrdem, escritaDe, formaDe, iguais, limparEscrita, partirNoAlfabeto, qualDe, semMarca, tipoDe, unidades, type Som } from './alfabeto';
import { pecasDeTracos, tracosDe, type Forma, type Peca, type Traco } from './desenho';
import { comMaiuscula, escolher, fonoDe, gerarPalavra, nomeDeLugar, sorteador, type Fono, type Sons } from './gerar';
import { INSPIRACOES, inspiracao, type Ordem } from './inspiracoes';

export const ORDENS: readonly Ordem[] = ['SVO', 'SOV', 'VSO', 'VOS', 'OVS', 'OSV'];
export const CLASSES = [['substantivo', 'Substantivo'], ['verbo', 'Verbo'], ['adjetivo', 'Adjetivo'], ['pronome', 'Pronome'], ['particula', 'Outra']] as const;
export type Classe = (typeof CLASSES)[number][0];

export interface Palavra {
  id: string;
  palavra: string;
  significado: string;
  classe: Classe;
  /** quantas vezes se pediu "Outra" */
  tentativa?: number;
}

export const REGRAS = [['plural', 'Plural'], ['passado', 'Passado'], ['futuro', 'Futuro'], ['negacao', 'Negação']] as const;
export type Regra = (typeof REGRAS)[number][0];
export const JEITOS = [['sufixo', 'um final na palavra'], ['prefixo', 'um começo na palavra'], ['antes', 'uma palavra antes'], ['depois', 'uma palavra depois'], ['nada', 'não muda']] as const;
export type Jeito = (typeof JEITOS)[number][0];
export interface Marca {
  jeito: Jeito;
  som: string;
}

export type { Traco } from './desenho';

export interface Lingua {
  versao: number;
  id: string;
  nome: string;
  /** o nome ainda é o sorteado (acompanha a inspiração) */
  nomeAuto?: true;
  inspiracoes: string[];
  sons: Sons;
  semente: number;
  /** ainda no construtor: em que passo parou */
  etapa?: number;
  /** língua secreta: fica fora do exportar "sem o que é só do mestre" */
  soMestre?: true;
  ordem?: Ordem;
  /** onde fica o adjetivo: "casa grande" ou "grande casa" */
  adjetivo?: 'antes' | 'depois';
  /** os sons dela; ausente = os que vêm com a inspiração */
  alfabeto?: Som[];
  gramatica: Partial<Record<Regra, Marca>>;
  palavras: Palavra[];
  /** os traços de cada som desenhado (a chave é a forma: "a", "sh", "a" + marca) */
  letras: Record<string, Traco[]>;
  /** as peças de onde os traços saíram, para mexer nos pontos depois */
  moldes?: Record<string, Peca[]>;
  criadaEm: string;
  editadaEm: string;
  apagadaEm?: string;
}

export const LIMITES_LINGUA = { nome: 80, palavra: 60, significado: 120, palavras: 5000, letras: 140, tracos: 40, pontos: 800, leitura: 40 };

/** as palavras que o construtor mostra uma a uma */
export const BASICAS: readonly [string, Classe][] = [['água', 'substantivo'], ['fogo', 'substantivo'], ['pedra', 'substantivo'], ['gente', 'substantivo'], ['lua', 'substantivo'], ['árvore', 'substantivo'], ['montanha', 'substantivo'], ['caminho', 'substantivo'], ['ver', 'verbo']];
const lista = (classe: Classe, s: string): [string, Classe][] => s.split(' ').map((x) => [x, classe]);
/** as do dia a dia, que entram no dicionário quando a língua fica pronta */
export const EXTRAS: readonly [string, Classe][] = [
  ...lista('pronome', 'meu seu nosso este esse aquele quem'),
  ...lista('particula', 'que onde quando como por sem mas ou sim dois três quatro cinco seis sete oito nove dez cem mil'),
  ...lista('substantivo', 'sol noite dia casa rei rainha espada sangue mar céu terra vento amigo inimigo nome morte vida lobo cidade guerra'),
  ...lista('verbo', 'ser estar ter ir vir falar amar comer beber matar dar fazer querer'),
  ...lista('pronome', 'eu você ele nós'),
  ...lista('adjetivo', 'grande pequeno bom mau velho novo'),
  ...lista('particula', 'e de em com para'),
];

/** O alfabeto dela: o gravado, ou o da inspiração mais o que já foi desenhado. */
export function alfabetoDe(l: Pick<Lingua, 'alfabeto' | 'inspiracoes' | 'letras'>): readonly Som[] {
  if (l.alfabeto) return l.alfabeto;
  const pronto = alfabetoPronto(l.inspiracoes);
  const novas = Object.keys(l.letras).filter((f) => !pronto.some((s) => s.forma === f));
  return novas.length ? emOrdem([...pronto, ...novas.map((forma) => ({ forma, leitura: escritaDe(forma) }))]) : pronto;
}

/** Os sons para inventar palavras: o que saiu do alfabeto não aparece mais, o que entrou passa a aparecer. */
export function fonoDaLingua(l: Pick<Lingua, 'inspiracoes' | 'sons' | 'alfabeto'>): Fono {
  const f = fonoDe(l.inspiracoes, l.sons);
  if (!l.alfabeto) return f;
  const pronto = new Set(alfabetoPronto(l.inspiracoes).map((s) => s.forma));
  const tem = new Set(l.alfabeto.map((s) => s.forma));
  const letras = l.alfabeto.filter((s) => tipoDe(s.forma) === 'letra');
  const novas = letras.filter((s) => !pronto.has(s.forma)).map((s) => s.forma);
  if (!novas.length && [...pronto].every((x) => tem.has(x) || tipoDe(x) !== 'letra')) return f;
  type L = Fono['comecos'];
  const cabe = (s: string) => s === '_' || unidades(s).every((u) => tem.has(u));
  // sem nenhum que caiba, valem as letras que sobraram
  const filtrar = (lista: L, reserva: string[]): L => {
    const fica = lista.filter(([s]) => cabe(s));
    return fica.some(([s]) => s !== '_') || !lista.length ? fica : reserva.length ? reserva.map((s) => [s, 1]) : lista;
  };
  const media = (lista: L) => lista.reduce((s, [, p]) => s + p, 0) / Math.max(1, lista.length);
  const com = (lista: L, formas: string[]): L => {
    const m = media(lista);
    // o segundo "a" sai tanto quanto o primeiro
    return [...lista, ...formas.map((x): [string, number] => [x, lista.find(([s]) => s === escritaDe(x))?.[1] ?? m * 1.4])];
  };
  const [vogais, consoantes] = [letras.filter((s) => ehVogal(s.forma)), letras.filter((s) => !ehVogal(s.forma))].map((x) => x.map((s) => s.forma));
  const finais = (lista: L) => lista.filter(([s]) => s.split('|').every(cabe));
  return {
    ...f,
    comecos: com(filtrar(f.comecos, consoantes), novas.filter((x) => !ehVogal(x))),
    vogais: com(filtrar(f.vogais, vogais), novas.filter(ehVogal)),
    fins: filtrar(f.fins, []).filter(([s]) => s !== '_'),
    finais: finais(f.finais),
    nomes: finais(f.nomes),
    lugares: finais(f.lugares),
    dobra: new Set([...f.dobra].filter((x) => tem.has(x))),
    // os ajustes de escrita trariam de volta uma letra tirada
    troca: f.troca.filter(([, b]) => cabe(b.replace(/\$\d/g, ''))),
  };
}
export const adjetivoDe = (l: Pick<Lingua, 'adjetivo' | 'ordem' | 'inspiracoes' | 'etapa'>): 'antes' | 'depois' => l.adjetivo ?? (l.etapa !== undefined && ordemDe(l).indexOf('O') < ordemDe(l).indexOf('V') ? 'antes' : 'depois');
export const nomeDasInspiracoes = (ids: readonly string[]) => ids.map((i) => inspiracao(i)?.nome).filter(Boolean).join(' e ');
export const ordemDe = (l: Pick<Lingua, 'ordem' | 'inspiracoes'>): Ordem => l.ordem ?? inspiracao(l.inspiracoes[0])?.ordem ?? 'SVO';

// ---------- palavras ----------

/** A palavra que os sons dão para um significado (sem gravar nada). `tentativa` = quantas vezes se pediu outra. */
export function sugerir(l: Lingua, significado: string, classe: Classe, tentativa = 0): string {
  const f = fonoDaLingua(l);
  const usadas = new Set(l.palavras.filter((p) => p.significado !== significado).map((p) => p.palavra));
  for (let t = tentativa; ; t += 1000) {
    const r = sorteador(`${l.semente}:${significado}:${t}`);
    const miuda = classe === 'particula' || classe === 'pronome';
    const p = gerarPalavra(f, r, miuda ? { max: 1, final: 0 } : { max: 3, final: classe === 'substantivo' ? 1 : 0.6 });
    if (!usadas.has(p) || t > 20_000) return p;
  }
}

export const palavraDe = (l: Lingua, significado: string): Palavra | undefined => l.palavras.find((p) => p.significado === significado);
/** a gravada, ou a que os sons sugerem agora */
export const palavraAtual = (l: Lingua, significado: string, classe: Classe): string => palavraDe(l, significado)?.palavra ?? sugerir(l, significado, classe);

/** Grava (ou troca) a palavra de um significado. */
export function darPalavra(l: Lingua, significado: string, classe: Classe, palavra: string, tentativa?: number): Lingua {
  const antiga = palavraDe(l, significado);
  const nova: Palavra = { id: antiga?.id ?? novoId(), palavra, significado, classe: antiga?.classe ?? classe, ...(tentativa ? { tentativa } : {}) };
  return { ...l, palavras: antiga ? l.palavras.map((p) => (p === antiga ? nova : p)) : [...l.palavras, nova] };
}
/** "Outra": só a palavra pedida muda. */
export function outraPalavra(l: Lingua, significado: string, classe: Classe): Lingua {
  const t = (palavraDe(l, significado)?.tentativa ?? 0) + 1;
  return darPalavra(l, significado, classe, sugerir(l, significado, classe, t), t);
}

// ---------- gramática ----------

export function marcaSugerida(l: Lingua, regra: Regra): Marca {
  const f = fonoDaLingua(l);
  const r = sorteador(`${l.semente}:marca:${regra}`);
  const prefixal = l.inspiracoes[0] === 'suaili';
  const jeito: Jeito = regra === 'negacao'
    ? escolher([['antes', 7], ['depois', 1.5], ['prefixo', 1.5]] as [Jeito, number][], r)
    : escolher([[prefixal ? 'prefixo' : 'sufixo', 7], [prefixal ? 'sufixo' : 'prefixo', 1], ['antes', 2]] as [Jeito, number][], r);
  const curto = gerarPalavra(f, r, { max: 1, final: 0 });
  // um final ou um começo colado é só um pedaço: no máximo três letras
  const som = jeito === 'sufixo' || jeito === 'prefixo' ? [...curto].slice(jeito === 'sufixo' ? -3 : 0, jeito === 'sufixo' ? undefined : 2).join('') : curto;
  return { jeito, som };
}
export const marcaDe = (l: Lingua, regra: Regra): Marca => l.gramatica[regra] ?? marcaSugerida(l, regra);

const VOGAIS = /[aeiouyäöüøåâêîôûāēīōūãõĩũıáéíóúàèìòùọẹ]/i;
export function marcar(palavra: string, m: Marca): string {
  if (!m.som || m.jeito === 'nada') return palavra;
  if (m.jeito === 'antes') return `${m.som} ${palavra}`;
  if (m.jeito === 'depois') return `${palavra} ${m.som}`;
  const [a, b] = m.jeito === 'sufixo' ? [palavra, m.som] : [m.som, palavra];
  const fim = a[a.length - 1], comeco = b[0];
  // duas vogais iguais se juntam numa só
  return fim === comeco && VOGAIS.test(fim) ? a + b.slice(1) : a + b;
}

// ---------- mexer no alfabeto ----------

const comAlfabeto = (l: Lingua, alfabeto: readonly Som[]): Lingua => ({ ...l, alfabeto: [...alfabeto] });
/** Um som a mais. Já havendo um escrito igual, nasce o segundo ("a²"). */
export function porSom(l: Lingua, escrita: string, leitura = ''): { l: Lingua; forma: string } | null {
  const r = acrescentar(alfabetoDe(l), limparEscrita(escrita), leitura.trim().slice(0, LIMITES_LINGUA.leitura), LIMITES_LINGUA.letras);
  return r && { l: comAlfabeto(l, r.alfabeto), forma: r.forma };
}
/** Tira um som do alfabeto (e o desenho dele). As palavras gravadas ficam como estão. */
export function tirarSom(l: Lingua, forma: string): Lingua {
  const { [forma]: _, ...letras } = l.letras;
  const { [forma]: __, ...moldes } = l.moldes ?? {};
  return { ...comAlfabeto(l, alfabetoDe(l).filter((s) => s.forma !== forma)), letras, ...(l.moldes ? { moldes } : {}) };
}
export const lerSomComo = (l: Lingua, forma: string, leitura: string): Lingua => comAlfabeto(l, alfabetoDe(l).map((s) => (s.forma === forma ? { ...s, leitura: leitura.slice(0, LIMITES_LINGUA.leitura) } : s)));
/** Muda como o som se escreve; as palavras gravadas e o desenho acompanham. null se não cabe. */
export function escreverSomComo(l: Lingua, forma: string, escrita: string): { l: Lingua; forma: string } | null {
  const nova = limparEscrita(escrita);
  const alfabeto = alfabetoDe(l);
  const som = alfabeto.find((s) => s.forma === forma);
  if (!nova || !som || tipoDe(forma) !== 'letra') return null;
  if (nova === escritaDe(forma)) return { l, forma };
  const r = acrescentar(alfabeto.filter((s) => s !== som), nova, som.leitura, LIMITES_LINGUA.letras);
  if (!r) return null;
  const trocar = (p: string) => partirNoAlfabeto(p, alfabeto).map((x) => (x.forma === forma ? r.forma : x.forma && x.texto.toLocaleLowerCase('pt') === escritaDe(x.forma) ? formaDe(x.texto, qualDe(x.forma)) : x.texto)).join('');
  const chave = <T>(o: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(o).map(([k, v]) => [k === forma ? r.forma : k, v]));
  return {
    forma: r.forma,
    l: {
      ...comAlfabeto(l, r.alfabeto), letras: chave(l.letras), ...(l.moldes ? { moldes: chave(l.moldes) } : {}),
      palavras: l.palavras.map((p) => { const palavra = trocar(p.palavra); return palavra === p.palavra ? p : { ...p, palavra }; }),
      gramatica: Object.fromEntries(Object.entries(l.gramatica).map(([k, m]) => [k, { ...m, som: trocar(m.som) }])),
    },
  };
}

export interface Escolha {
  /** o lugar do som na palavra */
  i: number;
  forma: string;
  /** há outro escrito igual: dá para trocar */
  opcoes: Som[];
}
/** Os sons da palavra que têm um irmão escrito igual. */
export function escolhasDe(l: Lingua, palavra: string): Escolha[] {
  const alfabeto = alfabetoDe(l);
  return partirNoAlfabeto(palavra, alfabeto).flatMap((x, i) => {
    const opcoes = x.forma ? iguais(alfabeto, x.forma) : [];
    return opcoes.length > 1 ? [{ i, forma: x.forma, opcoes }] : [];
  });
}
/** A palavra com outro dos iguais no lugar `i`. */
export const trocarSom = (l: Lingua, palavra: string, i: number, forma: string): string =>
  partirNoAlfabeto(palavra, alfabetoDe(l)).map((x, k) => (k === i ? formaDe(x.texto, qualDe(forma)) : x.forma ? formaDe(x.texto, qualDe(x.forma)) : x.texto)).join('');

// ---------- desenhar ----------

export const pecasDe = (l: Pick<Lingua, 'letras' | 'moldes'>, forma: string): Peca[] => {
  const m = l.moldes?.[forma], t = l.letras[forma];
  return m && t && m.length === t.length ? m : t ? pecasDeTracos(t) : [];
};
/** Grava o desenho de um ou mais sons. */
export function porDesenhos(l: Lingua, novos: Record<string, readonly Peca[]>): Lingua {
  const letras = { ...l.letras }, moldes = { ...l.moldes };
  for (const [forma, pecas] of Object.entries(novos)) {
    if (pecas.length) {
      moldes[forma] = pecas.slice(0, LIMITES_LINGUA.tracos);
      letras[forma] = tracosDe(moldes[forma]);
    } else {
      delete moldes[forma];
      delete letras[forma];
    }
  }
  return { ...l, letras, moldes };
}

// ---------- língua ----------

export function nomeSugerido(inspiracoes: readonly string[], semente: number): string {
  const r = sorteador(`${semente}:nome`);
  const f = fonoDe(inspiracoes);
  return comMaiuscula(nomeDeLugar(f, r));
}

const agoraIso = () => new Date().toISOString();

export function novaLingua(semente = Math.floor(Math.random() * 1e9), agora = agoraIso()): Lingua {
  const r = sorteador(`${semente}:inicio`);
  const inspiracoes = [INSPIRACOES[Math.floor(r() * INSPIRACOES.length)].id];
  return { versao: VERSAO, id: novoId(), nome: nomeSugerido(inspiracoes, semente), nomeAuto: true, inspiracoes, sons: { dureza: 0, tamanho: 0 }, semente, etapa: 0, gramatica: {}, palavras: [], letras: {}, criadaEm: agora, editadaEm: agora };
}

/** Troca a inspiração; o nome sorteado acompanha. */
export function trocarInspiracoes(l: Lingua, inspiracoes: string[]): Lingua {
  // o que a pessoa tirou e pôs no alfabeto continua valendo sobre o da nova inspiração
  if (l.alfabeto) {
    const [antes, depois] = [alfabetoPronto(l.inspiracoes), alfabetoPronto(inspiracoes)];
    const tem = new Set(l.alfabeto.map((s) => s.forma)), eram = new Set(antes.map((s) => s.forma));
    const meus = l.alfabeto.filter((s) => !eram.has(s.forma));
    l = { ...l, alfabeto: emOrdem([...depois.filter((s) => !(eram.has(s.forma) && !tem.has(s.forma)) && !meus.some((m) => m.forma === s.forma)), ...meus]) };
  }
  return { ...l, inspiracoes, ...(l.nomeAuto ? { nome: nomeSugerido(inspiracoes, l.semente) } : {}) };
}

/** A língua fica pronta: tudo o que era sugestão passa a ser dela, e não muda mais sozinho. */
export function terminar(l: Lingua): Lingua {
  let r: Lingua = { ...l, ordem: ordemDe(l), adjetivo: adjetivoDe(l), alfabeto: [...alfabetoDe(l)], gramatica: Object.fromEntries(REGRAS.map(([k]) => [k, marcaDe(l, k)])) };
  delete r.nomeAuto;
  for (const [significado, classe] of [...BASICAS, ...EXTRAS]) if (!palavraDe(r, significado)) r = darPalavra(r, significado, classe, sugerir(r, significado, classe));
  return r;
}

export const pronta = (l: Pick<Lingua, 'etapa'>) => l.etapa === undefined;
export const tirarPalavra = (l: Lingua, significado: string): Lingua => ({ ...l, palavras: l.palavras.filter((p) => p.significado !== significado) });

/** A primeira frase: "gente vê pedra", na ordem da língua. */
export function fraseExemplo(l: Lingua): { papel: 'S' | 'V' | 'O'; palavra: string; portugues: string }[] {
  const partes = {
    S: { palavra: palavraAtual(l, 'gente', 'substantivo'), portugues: 'gente' },
    V: { palavra: palavraAtual(l, 'ver', 'verbo'), portugues: 'vê' },
    O: { palavra: palavraAtual(l, 'pedra', 'substantivo'), portugues: 'pedra' },
  };
  return [...ordemDe(l)].map((p) => ({ papel: p as 'S' | 'V' | 'O', ...partes[p as 'S' | 'V' | 'O'] }));
}

// ---------- leitura ----------

type Obj = Record<string, unknown>;
const falhou = (o: string): never => {
  throw new ErroLeitura(o);
};
const obj = (v: unknown, o: string): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : falhou(o));
const texto = (v: unknown, max: number, o: string): string => (typeof v === 'string' && v.length <= max ? v : falhou(o));
const num = (v: unknown, o: string): number => (typeof v === 'number' && Number.isFinite(v) ? v : falhou(o));

export function lerLingua(bruto: string, id: string): Lingua {
  const o = deJson(bruto);
  const inspiracoes = Array.isArray(o.inspiracoes) && o.inspiracoes.length >= 1 && o.inspiracoes.length <= 2 && o.inspiracoes.every((i) => inspiracao(i as string)) ? (o.inspiracoes as string[]) : falhou('inspiração que esta versão não conhece');
  const sons = obj(o.sons ?? { dureza: 0, tamanho: 0 }, 'sons');
  const entre = (v: unknown) => Math.max(-1, Math.min(1, num(v, 'sons')));
  const palavras = Array.isArray(o.palavras ?? []) && ((o.palavras ?? []) as unknown[]).length <= LIMITES_LINGUA.palavras ? ((o.palavras ?? []) as unknown[]) : falhou('palavras');
  const gramatica: Partial<Record<Regra, Marca>> = {};
  for (const [k] of REGRAS) {
    const m = obj(o.gramatica ?? {}, 'gramática')[k];
    if (m === undefined) continue;
    const x = obj(m, 'gramática');
    gramatica[k] = { ...x, jeito: JEITOS.some(([j]) => j === x.jeito) ? (x.jeito as Jeito) : falhou('gramática'), som: texto(x.som, 20, 'gramática') };
  }
  const formaValida = (f: unknown): f is string => typeof f === 'string' && semMarca(f).length > 0 && [...semMarca(f)].length <= 6 && [...f].length <= 7;
  const letrasCruas = obj(o.letras ?? {}, 'letras');
  if (Object.keys(letrasCruas).length > LIMITES_LINGUA.letras) falhou('letras demais');
  const letras = Object.fromEntries(
    Object.entries(letrasCruas).map(([letra, tracos]) => {
      if (!formaValida(letra) || !Array.isArray(tracos) || tracos.length > LIMITES_LINGUA.tracos) falhou('letra');
      return [letra, (tracos as unknown[]).map((t) => (Array.isArray(t) && t.length <= LIMITES_LINGUA.pontos && t.length % 2 === 0 ? t.map((v) => Math.max(0, Math.min(100, num(v, 'letra')))) : falhou('letra')))];
    }),
  );
  const FORMAS: Forma[] = ['livre', 'reta', 'curva', 'circulo'];
  const moldes = o.moldes === undefined ? undefined : Object.fromEntries(Object.entries(obj(o.moldes, 'letras')).filter(([f]) => letras[f]).map(([f, v]) => [f, (Array.isArray(v) && v.length <= LIMITES_LINGUA.tracos ? v : falhou('letra')).map((x: unknown) => {
    const q = obj(x, 'letra');
    const p = Array.isArray(q.p) && q.p.length >= 2 && q.p.length <= LIMITES_LINGUA.pontos && q.p.length % 2 === 0 ? q.p.map((n) => Math.max(0, Math.min(100, num(n, 'letra')))) : falhou('letra');
    const f2 = FORMAS.includes(q.f as Forma) ? (q.f as Forma) : falhou('letra');
    if ((f2 === 'reta' && p.length !== 4) || (f2 === 'curva' && p.length !== 6) || (f2 === 'circulo' && p.length !== 4)) falhou('letra');
    return { f: f2, p };
  })]));
  const vistos = new Set<string>();
  const alfabeto = o.alfabeto === undefined ? undefined : (Array.isArray(o.alfabeto) && o.alfabeto.length <= LIMITES_LINGUA.letras ? (o.alfabeto as unknown[]) : falhou('alfabeto')).flatMap((v) => {
    const s = obj(v, 'alfabeto');
    if (!formaValida(s.forma)) return falhou('alfabeto');
    if (vistos.has(s.forma)) return [];
    vistos.add(s.forma);
    return [{ forma: s.forma, leitura: texto(s.leitura ?? '', LIMITES_LINGUA.leitura, 'alfabeto') }];
  });
  const r: Lingua = {
    ...(o as unknown as Lingua),
    versao: typeof o.versao === 'number' ? o.versao : VERSAO,
    id,
    nome: texto(o.nome, LIMITES_LINGUA.nome, 'sem nome'),
    inspiracoes,
    sons: { dureza: entre(sons.dureza), tamanho: entre(sons.tamanho) },
    semente: num(o.semente, 'semente'),
    gramatica,
    palavras: palavras.map((v) => {
      const p = obj(v, 'palavra');
      return {
        ...p,
        id: idValido(p.id) ? p.id : falhou('palavra'),
        palavra: texto(p.palavra, LIMITES_LINGUA.palavra, 'palavra'),
        significado: texto(p.significado, LIMITES_LINGUA.significado, 'significado'),
        classe: CLASSES.some(([c]) => c === p.classe) ? (p.classe as Classe) : falhou('classe'),
      } as Palavra;
    }),
    letras,
    ...(moldes ? { moldes } : {}),
    ...(alfabeto ? { alfabeto } : {}),
    criadaEm: texto(o.criadaEm ?? '', 40, 'data'),
    editadaEm: texto(o.editadaEm ?? '', 40, 'data'),
  };
  if (o.soMestre !== true) delete r.soMestre;
  if (o.etapa === undefined) delete r.etapa;
  else r.etapa = Math.max(0, Math.min(6, Math.round(num(o.etapa, 'etapa'))));
  if (o.adjetivo !== 'antes' && o.adjetivo !== 'depois') delete r.adjetivo;
  if (o.ordem === undefined) delete r.ordem;
  else r.ordem = ORDENS.includes(o.ordem as Ordem) ? (o.ordem as Ordem) : falhou('ordem');
  if (o.nomeAuto === true) r.nomeAuto = true;
  else delete r.nomeAuto;
  if (o.apagadaEm === undefined || o.apagadaEm === '') delete r.apagadaEm;
  else r.apagadaEm = texto(o.apagadaEm, 40, 'data');
  return r;
}
