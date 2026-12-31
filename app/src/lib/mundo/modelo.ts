// Mundos: o que vai para os arquivos (mundos/<id>/...) e a leitura deles. TS puro, sem tela.
//   mundo.json            nome, capa, tipos, pastas, etiquetas
//   entradas/<id>.json    uma entrada da Biblioteca (com as relações que saem dela)
//   murais/<id>.json      um mural (o quadro do antigo Diário)
//   mapas/<id>.json       um mapa (formato em mapa.ts)
//   linguas/<id>.json     uma língua inventada (formato em ../lingua/modelo.ts)
//   livros/<id>.json      um livro: título e capítulos (formato em livro.ts)
//   textos/<id>.json      o texto de um capítulo
//   calendario.json       o calendário do mundo (formato em tempo.ts); sem ele vale o calendário pronto
// Todo arquivo leva `versao`; campo que esta versão não conhece é preservado. Arquivo fora do formato não é lido
// nem regravado (a tela lista como "não abriu" e ele fica como está no disco).
import { lerDiarios, novoId, type CoisaNoQuadro, type Diario } from '../diario/modelo';
import type { Calendario, DataMundo, Lua, Marco, Mes, Quando } from './tempo';
import { lerEstilos, type Estilo } from './pagina/estilos';

export { novoId };
export const VERSAO = 1;

// ---------- tipos de entrada ----------

export interface Campo {
  id: string;
  nome: string;
  /** campo de ligação: o valor é uma relação (guardada uma vez), e aparece também na outra ponta */
  ligacao?: { rel: string; lado: 'de' | 'para' };
  /** tipo da entrada criada quando se digita um nome que não existe */
  cria?: string;
}
export interface TipoEntrada {
  id: string;
  nome: string;
  campos: Campo[];
}

const texto = (id: string, nome: string): Campo => ({ id, nome });
const liga = (id: string, nome: string, rel: string, lado: 'de' | 'para', cria: string): Campo => ({ id, nome, ligacao: { rel, lado }, cria });

export const TIPOS_PADRAO: readonly TipoEntrada[] = [
  { id: 'personagem', nome: 'Personagem', campos: [texto('ocupacao', 'Ocupação'), texto('raca', 'Raça'), texto('idade', 'Idade'), liga('mora', 'Onde mora', 'mora', 'de', 'lugar'), liga('faccao', 'Facção', 'membro', 'de', 'organizacao')] },
  { id: 'criatura', nome: 'Criatura', campos: [texto('especie', 'Que criatura é'), texto('perigo', 'Perigo'), liga('vive', 'Onde vive', 'mora', 'de', 'lugar')] },
  { id: 'lugar', nome: 'Lugar', campos: [texto('que', 'Que lugar é'), liga('fica', 'Fica em', 'fica', 'de', 'lugar'), liga('governante', 'Quem governa', 'governa', 'para', 'personagem')] },
  { id: 'item', nome: 'Item', campos: [texto('que', 'Que item é'), liga('dono', 'Com quem está', 'possui', 'para', 'personagem'), liga('criador', 'Quem criou', 'criou', 'para', 'personagem')] },
  { id: 'organizacao', nome: 'Organização', campos: [texto('objetivo', 'Objetivo'), liga('lider', 'Quem lidera', 'lidera', 'para', 'personagem'), liga('sede', 'Sede', 'fica', 'de', 'lugar')] },
  { id: 'evento', nome: 'Evento', campos: [texto('quando', 'Quando'), liga('onde', 'Onde', 'aconteceu', 'de', 'lugar'), liga('quem', 'Quem participou', 'participou', 'para', 'personagem')] },
  { id: 'outro', nome: 'Outro', campos: [] },
];

/** Os tipos do mundo: os do app (com os campos que a pessoa mudou) e os criados por ela. */
export function tiposDoMundo(m: Pick<Mundo, 'tipos'>): TipoEntrada[] {
  const meus = new Map(m.tipos.map((t) => [t.id, t]));
  return [...TIPOS_PADRAO.map((t) => meus.get(t.id) ?? t), ...m.tipos.filter((t) => !TIPOS_PADRAO.some((p) => p.id === t.id))];
}
export const tipoPorId = (m: Pick<Mundo, 'tipos'>, id: string): TipoEntrada => tiposDoMundo(m).find((t) => t.id === id) ?? TIPOS_PADRAO[TIPOS_PADRAO.length - 1];

// ---------- mundo, entrada, mural ----------

export interface Pasta {
  id: string;
  nome: string;
  pai: string | null;
}
export interface Etiqueta {
  nome: string;
  /** índice em CORES_ETIQUETA */
  cor: number;
}
export const CORES_ETIQUETA = ['#3d86d6', '#3a9e5c', '#d28a1c', '#c4534f', '#8b63c9', '#1f9a9a', '#c2569b', '#7d8794'] as const;

export interface Mundo {
  versao: number;
  id: string;
  nome: string;
  /** caminho na galeria */
  capa?: string;
  /** o livro na estante: cor do couro e símbolo (estante/capas.ts) */
  livro?: LivroDoMundo;
  criadoEm: string;
  editadoEm: string;
  apagadoEm?: string;
  /** tipos criados (ou com campos mudados) */
  tipos: TipoEntrada[];
  pastas: Pasta[];
  etiquetas: Etiqueta[];
  /** onde se estava por último ("Continuar") */
  ultimo?: { tipo: 'entrada' | 'mural' | 'mapa' | 'lingua' | 'capitulo' | 'tempo' | 'genealogia'; id: string };
  /** "Meus ícones" do mapa: imagens da Galeria */
  icones?: MeuIcone[];
  /** estilos de texto criados (ou prontos que foram mudados) */
  estilos?: Estilo[];
  /** relações criadas pela pessoa e guardadas para usar de novo */
  relacoes?: RelacaoSalva[];
  /** árvores de relações guardadas */
  arvores?: ArvoreSalva[];
}

export interface LivroDoMundo {
  cor: number;
  emblema: string;
}

export const TRACOS_DE_RELACAO = [['cheia', 'Linha cheia'], ['tracejada', 'Tracejada'], ['pontilhada', 'Pontilhada']] as const;
export type TracoDeRelacao = (typeof TRACOS_DE_RELACAO)[number][0];
export interface RelacaoSalva {
  id: string;
  /** "X <de> Y" */
  de: string;
  /** "Y <inverso> X" (igual a `de` = vale para os dois lados) */
  inverso: string;
  /** índice em CORES_ETIQUETA */
  cor: number;
  traco: TracoDeRelacao;
}
/** Como uma árvore de relações se mostra. Quem está nela sai das relações das entradas. */
export interface ArvoreSalva {
  id: string;
  nome: string;
  raiz: string;
  /** até quantos laços do centro */
  passos: number;
  /** tipos de relação que não aparecem */
  fora: string[];
  /** abertos além dos passos, e fechados antes deles */
  abertos: string[];
  fechados: string[];
  /** quanto cada cartão foi arrastado do lugar */
  lugares: Record<string, [number, number]>;
}
export const LIMITES_RELACOES = { salvas: 100, arvores: 60, nome: 60 } as const;

export interface MeuIcone {
  id: string;
  nome: string;
  imagem: string;
}
export const LIMITE_MEUS_ICONES = 100;

/** Relação que sai de uma entrada (gravada só nela). `propria` leva o nome e o inverso escritos pela pessoa. */
export interface Relacao {
  id: string;
  tipo: string;
  para: string;
  rotulo?: string;
  inverso?: string;
  /** preenchida por um campo de ligação criado pela pessoa (id do campo) */
  campo?: string;
  /** só o mestre sabe: não vai no mundo dado a um amigo */
  mestre?: true;
}

export interface Entrada {
  versao: number;
  id: string;
  nome: string;
  apelidos: string[];
  tipo: string;
  pasta: string | null;
  imagem?: string;
  texto: string;
  /** só do mestre */
  mestre: string;
  etiquetas: string[];
  /** valores dos campos de texto, por id do campo */
  campos: Record<string, string>;
  relacoes: Relacao[];
  /** ids de fichas de personagem */
  fichas: string[];
  /** quando aconteceu (eventos) */
  quando?: Quando;
  /** nascimento e morte (personagens) */
  vida?: { nascimento?: DataMundo; morte?: DataMundo };
  /** a entrada inteira é só do mestre: não vai no mundo dado a um amigo */
  soMestre?: true;
  /** mapas, textos, murais... que estão junto dela */
  coisas?: CoisaLigada[];
  criadaEm: string;
  editadaEm: string;
  apagadaEm?: string;
}
export interface CoisaLigada {
  tipo: 'mural' | CoisaNoQuadro['tipo'];
  id: string;
}
const COISAS_LIGADAS: readonly string[] = ['mural', 'mapa', 'fluxo', 'texto', 'documento', 'lingua', 'visao'] satisfies CoisaLigada['tipo'][];

export type Mural = Diario & { versao: number; apagadoEm?: string };

export const agoraIso = (d: Date = new Date()) => d.toISOString();

export function novoMundo(nome: string, id: string = novoId(), agora = agoraIso()): Mundo {
  return { versao: VERSAO, id, nome: nome.trim() || 'Mundo sem nome', criadoEm: agora, editadoEm: agora, tipos: [], pastas: [], etiquetas: [] };
}
export function novaEntrada(nome: string, tipo = 'outro', pasta: string | null = null, agora = agoraIso()): Entrada {
  return { versao: VERSAO, id: novoId(), nome: nome.trim() || 'Sem nome', apelidos: [], tipo, pasta, texto: '', mestre: '', etiquetas: [], campos: {}, relacoes: [], fichas: [], criadaEm: agora, editadaEm: agora };
}
export const muralDe = (d: Diario): Mural => ({ ...d, versao: VERSAO });

// ---------- ids e caminhos ----------

const ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const RESERVADOS = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i;
/** Serve como nome de arquivo e não sai da pasta. */
export const idValido = (v: unknown): v is string => typeof v === 'string' && ID.test(v) && !RESERVADOS.test(v);
/** o que um texto pode citar: uma entrada (o id dela) ou outra coisa do mundo ("mapa:<id>") */
export function alvoValido(v: string): boolean {
  const i = v.indexOf(':');
  return i < 0 ? idValido(v) : COISAS_LIGADAS.includes(v.slice(0, i)) && idValido(v.slice(i + 1));
}
/** uma coisa do mundo que não é entrada, lida de um arquivo */
export const coisaLida = (v: unknown): CoisaLigada | undefined => {
  const c = v as { tipo?: unknown; id?: unknown } | null | undefined;
  return c && COISAS_LIGADAS.includes(c.tipo as string) && idValido(c.id) ? { tipo: c.tipo as CoisaLigada['tipo'], id: c.id } : undefined;
};

// ---------- leitura ----------

export class ErroLeitura extends Error {}

type Obj = Record<string, unknown>;
const falhou = (o: string): never => {
  throw new ErroLeitura(o);
};
export function objeto(v: unknown, o = 'formato'): Obj {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : falhou(o);
}
export function deJson(bruto: string): Obj {
  let v: unknown;
  try {
    v = JSON.parse(bruto);
  } catch {
    return falhou('não é um arquivo válido');
  }
  return objeto(v);
}
/** texto: ausente vale o padrão; de outro tipo, o arquivo não abre (regravar perderia o que está lá) */
const str = (v: unknown, o: string, padrao = ''): string => (v === undefined ? padrao : typeof v === 'string' ? v : falhou(o));
const opc = (v: unknown, o: string): string | undefined => (v === undefined || v === null || v === '' ? undefined : typeof v === 'string' ? v : falhou(o));
const lista = (v: unknown, o: string): unknown[] => (v === undefined ? [] : Array.isArray(v) ? v : falhou(o));
const textos = (v: unknown, o: string): string[] => lista(v, o).map((x) => (typeof x === 'string' ? x : falhou(o)));
const sem = <T extends object>(o: T, ...chaves: string[]): T => {
  for (const k of chaves) if ((o as Obj)[k] === undefined) delete (o as Obj)[k];
  return o;
};

function lerCampo(v: unknown): Campo {
  const c = objeto(v, 'campo');
  const l = c.ligacao === undefined ? undefined : objeto(c.ligacao, 'campo');
  return sem({ ...c, id: str(c.id, 'campo'), nome: str(c.nome, 'campo'), ligacao: l ? { rel: str(l.rel, 'campo'), lado: l.lado === 'para' ? ('para' as const) : ('de' as const) } : undefined, cria: opc(c.cria, 'campo') }, 'ligacao', 'cria');
}

/** `id` = nome da pasta do mundo, que é quem manda. */
export function lerMundo(bruto: string, id: string): Mundo {
  const o = deJson(bruto);
  if (typeof o.nome !== 'string') falhou('sem nome');
  const u = o.ultimo === undefined ? undefined : objeto(o.ultimo, 'último');
  return sem({
    ...o,
    versao: typeof o.versao === 'number' ? o.versao : VERSAO,
    id,
    nome: o.nome as string,
    capa: opc(o.capa, 'capa'),
    livro: lerLivroDoMundo(o.livro),
    criadoEm: str(o.criadoEm, 'data'),
    editadoEm: str(o.editadoEm, 'data'),
    apagadoEm: opc(o.apagadoEm, 'data'),
    tipos: lista(o.tipos, 'tipos').map((v) => {
      const t = objeto(v, 'tipo');
      return { ...t, id: str(t.id, 'tipo'), nome: str(t.nome, 'tipo'), campos: lista(t.campos, 'tipo').map(lerCampo) };
    }),
    pastas: lista(o.pastas, 'pastas').map((v) => {
      const p = objeto(v, 'pasta');
      return { ...p, id: str(p.id, 'pasta'), nome: str(p.nome, 'pasta'), pai: typeof p.pai === 'string' ? p.pai : null };
    }),
    etiquetas: lista(o.etiquetas, 'etiquetas').map((v) => {
      const e = objeto(v, 'etiqueta');
      return { ...e, nome: str(e.nome, 'etiqueta'), cor: typeof e.cor === 'number' ? e.cor : 0 };
    }),
    ultimo: u && (u.tipo === 'entrada' || u.tipo === 'mural' || u.tipo === 'mapa' || u.tipo === 'lingua' || u.tipo === 'capitulo' || u.tipo === 'tempo' || u.tipo === 'genealogia') && typeof u.id === 'string' ? { tipo: u.tipo, id: u.id } : undefined,
    icones: o.icones === undefined ? undefined : lerMeusIcones(o.icones),
    estilos: o.estilos === undefined ? undefined : lerEstilos(o.estilos),
    relacoes: o.relacoes === undefined ? undefined : lista(o.relacoes, 'relações').slice(0, LIMITES_RELACOES.salvas).map((v) => {
      const r = objeto(v, 'relações');
      const de = str(r.de, 'relações').slice(0, LIMITES_RELACOES.nome);
      return { ...r, id: str(r.id, 'relações'), de, inverso: str(r.inverso, 'relações', de).slice(0, LIMITES_RELACOES.nome), cor: typeof r.cor === 'number' && r.cor >= 0 ? Math.floor(r.cor) % CORES_ETIQUETA.length : 0, traco: TRACOS_DE_RELACAO.some(([t]) => t === r.traco) ? r.traco : 'cheia' };
    }),
    arvores: o.arvores === undefined ? undefined : lista(o.arvores, 'árvores').slice(0, LIMITES_RELACOES.arvores).map((v) => {
      const a = objeto(v, 'árvores');
      const lugares = Object.entries(a.lugares === undefined ? {} : objeto(a.lugares, 'árvores')).filter(([, p]) => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && Math.abs(n) < 100_000));
      return { ...a, id: str(a.id, 'árvores'), nome: str(a.nome, 'árvores'), raiz: str(a.raiz, 'árvores'), passos: typeof a.passos === 'number' ? Math.max(1, Math.min(4, Math.round(a.passos))) : 2, fora: textos(a.fora, 'árvores'), abertos: textos(a.abertos, 'árvores'), fechados: textos(a.fechados, 'árvores'), lugares: Object.fromEntries(lugares) };
    }),
  }, 'capa', 'livro', 'apagadoEm', 'ultimo', 'icones', 'estilos', 'relacoes', 'arvores') as Mundo;
}

/** só enfeite: o que vier torto volta à capa de costume, sem impedir o mundo de abrir */
function lerLivroDoMundo(v: unknown): LivroDoMundo | undefined {
  const l = v as Partial<LivroDoMundo> | null | undefined;
  return l && typeof l === 'object' && Number.isInteger(l.cor) && l.cor! >= 0 && l.cor! < 10 && typeof l.emblema === 'string' ? { cor: l.cor!, emblema: l.emblema.slice(0, 20) } : undefined;
}

function lerMeusIcones(v: unknown): MeuIcone[] {
  const l = lista(v, 'meus ícones');
  if (l.length > LIMITE_MEUS_ICONES) falhou('meus ícones demais');
  return l.map((x) => {
    const i = objeto(x, 'ícone');
    const imagem = str(i.imagem, 'ícone');
    const nome = str(i.nome, 'ícone');
    if (imagem.length > 500 || nome.length > 80) falhou('ícone grande demais');
    return { id: str(i.id, 'ícone'), nome, imagem };
  });
}

export function lerEntrada(bruto: string, id: string): Entrada {
  const o = deJson(bruto);
  if (typeof o.nome !== 'string') falhou('sem nome');
  const campos = o.campos === undefined ? {} : objeto(o.campos, 'campos');
  return sem({
    ...o,
    versao: typeof o.versao === 'number' ? o.versao : VERSAO,
    id,
    nome: o.nome as string,
    apelidos: textos(o.apelidos, 'apelidos'),
    tipo: str(o.tipo, 'tipo', 'outro'),
    pasta: typeof o.pasta === 'string' ? o.pasta : null,
    imagem: opc(o.imagem, 'imagem'),
    texto: str(o.texto, 'texto'),
    mestre: str(o.mestre, 'texto do mestre'),
    etiquetas: textos(o.etiquetas, 'etiquetas'),
    campos: Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, str(v, 'campos')])),
    relacoes: lista(o.relacoes, 'relações').map((v) => {
      const r = objeto(v, 'relação');
      return sem({ ...r, id: str(r.id, 'relação'), tipo: str(r.tipo, 'relação'), para: str(r.para, 'relação'), rotulo: opc(r.rotulo, 'relação'), inverso: opc(r.inverso, 'relação'), campo: opc(r.campo, 'relação'), mestre: r.mestre === true ? true : undefined }, 'rotulo', 'inverso', 'campo', 'mestre');
    }),
    fichas: textos(o.fichas, 'fichas'),
    criadaEm: str(o.criadaEm, 'data'),
    editadaEm: str(o.editadaEm, 'data'),
    apagadaEm: opc(o.apagadaEm, 'data'),
    quando: o.quando === undefined ? undefined : lerQuando(o.quando),
    soMestre: o.soMestre === true ? true : undefined,
    vida: o.vida === undefined ? undefined : lerVida(o.vida),
    // um tipo que esta versão não conhece fica de fora sem estragar a entrada
    coisas: o.coisas === undefined ? undefined : lista(o.coisas, 'coisas').slice(0, 60).flatMap((v) => { const c = objeto(v, 'coisas'); return COISAS_LIGADAS.includes(c.tipo as string) ? [{ tipo: c.tipo as CoisaLigada['tipo'], id: str(c.id, 'coisas') }] : []; }),
  }, 'imagem', 'apagadaEm', 'quando', 'soMestre', 'vida', 'coisas') as Entrada;
}

// ---------- tempo ----------

const inteiro = (v: unknown, o: string, min: number, max: number): number => (typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : falhou(o));
const curto = (v: unknown, o: string): string => (typeof v === 'string' && v.length <= 60 ? v : falhou(o));

function lerDataMundo(v: unknown): DataMundo {
  const d = objeto(v, 'data');
  return sem({
    ...d,
    ano: inteiro(d.ano, 'data', -1_000_000, 1_000_000),
    mes: opc(d.mes, 'data'),
    estacao: opc(d.estacao, 'data'),
    dia: d.dia === undefined ? undefined : inteiro(d.dia, 'data', 1, 1000),
    nome: opc(d.nome, 'data'),
  }, 'mes', 'estacao', 'dia', 'nome') as DataMundo;
}
function lerQuando(v: unknown): Quando {
  const q = objeto(v, 'data');
  return sem({ ...q, ini: lerDataMundo(q.ini), fim: q.fim === undefined ? undefined : lerDataMundo(q.fim), faixa: opc(q.faixa, 'data') }, 'fim', 'faixa') as Quando;
}

function lerVida(v: unknown): NonNullable<Entrada['vida']> {
  const o = objeto(v, 'vida');
  return sem({ ...o, nascimento: o.nascimento === undefined ? undefined : lerDataMundo(o.nascimento), morte: o.morte === undefined ? undefined : lerDataMundo(o.morte) }, 'nascimento', 'morte');
}

export function lerCalendario(bruto: string): Calendario {
  const o = deJson(bruto);
  const itens = (v: unknown, max: number): Obj[] => {
    const l = lista(v, 'calendário');
    return l.length > max ? falhou('calendário grande demais') : l.map((x) => objeto(x, 'calendário'));
  };
  const unicos = <T extends { id: string }>(l: T[]): T[] => (new Set(l.map((x) => x.id)).size === l.length ? l : falhou('identificador repetido'));
  const meses: Mes[] = unicos(itens(o.meses, 40).map((m) => ({ ...m, id: curto(m.id, 'mês'), nome: curto(m.nome, 'mês'), dias: inteiro(m.dias, 'mês', 1, 200) })));
  const semana = lista(o.semana, 'semana').map((x) => curto(x, 'semana'));
  if (!meses.length || !semana.length || semana.length > 20) falhou('calendário sem meses ou sem semana');
  const marcos = (v: unknown): Marco[] => unicos(itens(v, 60).map((m) => ({ ...m, id: curto(m.id, 'calendário'), nome: curto(m.nome, 'calendário'), mes: curto(m.mes, 'calendário'), dia: inteiro(m.dia, 'calendário', 1, 200) })));
  const b = o.bissexto === undefined ? undefined : objeto(o.bissexto, 'ano bissexto');
  const luas: Lua[] = unicos(itens(o.luas, 6).map((l) => ({
    ...l,
    id: curto(l.id, 'lua'),
    nome: curto(l.nome, 'lua'),
    ciclo: typeof l.ciclo === 'number' && l.ciclo >= 2 && l.ciclo <= 1000 ? l.ciclo : falhou('lua'),
    cheia: inteiro(l.cheia, 'lua', -1e12, 1e12),
  })));
  return sem({
    ...o,
    versao: typeof o.versao === 'number' ? o.versao : VERSAO,
    nome: curto(o.nome ?? '', 'calendário'),
    meses,
    semana,
    bissexto: b ? { cada: inteiro(b.cada, 'ano bissexto', 2, 1000), mes: curto(b.mes, 'ano bissexto') } : undefined,
    luas,
    estacoes: marcos(o.estacoes),
    feriados: marcos(o.feriados),
    antes: curto(o.antes ?? 'antes do marco', 'calendário'),
  }, 'bissexto') as Calendario;
}

/** As mesmas regras do Diário (posições, tamanhos, caminhos de imagem), mas sem jogar fora o que não se conhece. */
export function lerMural(bruto: string, id: string): Mural {
  const o = deJson(bruto);
  if (!Array.isArray(o.nos) || (o.ligacoes !== undefined && !Array.isArray(o.ligacoes))) falhou('sem os cartões');
  const [d] = lerDiarios(JSON.stringify({ diarios: [{ ...o, id }] }));
  if (!d) falhou('formato');
  const casar = <T extends { id: string }>(limpos: T[], crus: unknown[], opcionais: string[]): T[] => {
    // um cartão estragado sumiria ao regravar: então o mural não abre, e o arquivo fica como está
    if (limpos.length !== crus.length) falhou('cartão ou ligação fora do formato');
    return limpos.map((x, i) => {
      const r: Obj = { ...(crus[i] as Obj), ...(x as Obj) };
      for (const k of opcionais) if (!(k in (x as Obj))) delete r[k];
      return r as T;
    });
  };
  return sem({
    ...o,
    ...d,
    versao: typeof o.versao === 'number' ? o.versao : VERSAO,
    nos: casar(d.nos, o.nos as unknown[], ['img', 'cat', 'ref', 'forma', 'entrada', 'coisa']),
    ligacoes: casar(d.ligacoes, (o.ligacoes ?? []) as unknown[], ['la', 'lb', 'nome']),
    apagadoEm: opc(o.apagadoEm, 'data'),
    fluxo: d.fluxo,
  }, 'apagadoEm', 'fluxo') as Mural;
}

/** Onde a pessoa deixou os pontos que arrastou no grafo. Arquivo próprio: arrastar não entra no desfazer. */
export interface LugaresGrafo {
  versao: number;
  lugares: Record<string, [number, number]>;
  /** onde o desenho pôs quem ninguém arrastou (não prende o ponto) */
  soltos?: Record<string, [number, number]>;
}
export function lerGrafo(bruto: string): LugaresGrafo {
  const o = deJson(bruto);
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e6 ? v : falhou('lugar'));
  const ler = (de: unknown) =>
    Object.fromEntries(
      Object.entries(de === undefined ? {} : objeto(de, 'lugares')).map(([k, v]) => {
        if (!idValido(k) || !Array.isArray(v) || v.length !== 2) falhou('lugar');
        const [x, y] = v as unknown[];
        return [k, [n(x), n(y)] as [number, number]];
      }),
    );
  return { ...o, versao: typeof o.versao === 'number' ? o.versao : VERSAO, lugares: ler(o.lugares), ...(o.soltos === undefined ? {} : { soltos: ler(o.soltos) }) };
}

export const paraJson = (o: unknown) => JSON.stringify(o, null, 2);
