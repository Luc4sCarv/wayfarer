import { circulosAbencoados } from './poderesConta';
import { classeBaseId, devotoDeQualquerDeus, escolheEscolas, magiaDaClasse, proibidaDevocao, recebeConcedidosDobro, temCaminhoArcanista } from './classes';
// Assistente de criação de personagem (nível 1): modelo do rascunho, montagem da ficha, validação por passo,
// limpeza de escolhas dependentes e histórico de origem. TypeScript puro, sem UI. Só Livro Básico.
// Linhas citadas = Referencia_Tormenta20.md (seção do Livro Básico).
//   Passos da criação: 14764-14800 (cap. 1) | atributos: 14943-14990 (Tabela 1-1) | origens: 26313-26337
//   devoção: 28113-28160 (p. 96) | equipamento inicial e dinheiro: 34907-34950 (p. 140; Tabela 3-1)
import { calcular, DEUSES_CLASSE, escolhasRaca, NOME_PROF, semOrigem } from './calculos';
import { custoCompraPontos, fichaNova } from './ficha';
import { semAcento } from './formato';
import { escolhasDoPasso, escolhasEmFalta, textoDaFalta } from './escolhasDePoder';
import { beneficiosDaOrigem, beneficiosOrigem, marcadosDaOrigem, naCategoria, periciasRepetidas, poderDeOrigem } from './origem';
import { racasDe } from './efeitos';
import {
  ATRIBUTOS,
  NOME_ATRIBUTO,
  type AtributoId,
  type Catalogo,
  type Derivados,
  type Deus,
  type Efeito,
  type Ficha,
  type Magia,
  type Origem,
  type Raca,
  type RegistroOrigem,
  type OpcaoDeRaca,
} from './tipos';
import type { TemaEscolha } from '../fichaUi';

// ---------- passos ----------

export type PassoId = 'raca' | 'classe' | 'atributos' | 'origem' | 'pericias' | 'divindade' | 'equipamento' | 'magias' | 'detalhes' | 'resumo';
export const PASSOS_TODOS: { id: PassoId; rotulo: string }[] = [
  { id: 'raca', rotulo: 'Raça' },
  { id: 'classe', rotulo: 'Classe' },
  { id: 'atributos', rotulo: 'Atributos' },
  { id: 'origem', rotulo: 'Origem' },
  { id: 'pericias', rotulo: 'Perícias' },
  { id: 'divindade', rotulo: 'Divindade' },
  { id: 'equipamento', rotulo: 'Equipamento' },
  { id: 'magias', rotulo: 'Magias' },
  { id: 'detalhes', rotulo: 'Detalhes' },
  { id: 'resumo', rotulo: 'Resumo' },
];
export const rotuloPasso = (id: PassoId) => PASSOS_TODOS.find((p) => p.id === id)?.rotulo ?? id;

/** Passos do rascunho: "Magias" só existe para classes que conjuram (livro, passo 8 da criação, ~14790). */
export function passosDe(r: Pick<Rascunho, 'classeId'>, cat: Catalogo): { id: PassoId; rotulo: string }[] {
  const conjura = !!cat.classes[r.classeId]?.magias;
  return PASSOS_TODOS.filter((p) => p.id !== 'magias' || conjura);
}

// ---------- rascunho ----------

export type Metodo = 'pontos' | 'rolagem';

export interface Rolagem {
  /** seis resultados; cada um com os quatro d6 rolados (vale a soma dos três maiores) */
  dados: number[][];
  /** quantas vezes o menor valor foi rolado de novo para a soma dos atributos chegar a 6 */
  refeitos: number;
  /** atributo -> índice do resultado em `dados` (null = ainda não distribuído) */
  atribuicao: Record<AtributoId, number | null>;
}

export interface ItemLivre {
  nome: string;
  quantidade: number;
  espacos: number;
}

export interface Rascunho {
  versao: 1;
  /** id reservado para a ficha (a imagem do personagem já é gravada com ele) */
  fichaId: string;
  criadoEm: string;
  passo: PassoId;
  /** índice (em PASSOS_TODOS) do passo mais avançado já aberto: a barra só deixa clicar até aqui */
  alcancado: number;
  aleatorio: boolean;
  // raça
  racaId: string;
  racaAtributos: AtributoId[];
  racaEscolhas: Record<string, number[]>;
  racaPericias: string[];
  racaPoderes: string[];
  versatilTroca: boolean;
  /** escolhas de poder que a raça pede (presentes do duende), como na ficha */
  escolhasPoder?: Ficha['escolhasPoder'];
  // classe
  classeId: string;
  caminhoArcanista: 'bruxo' | 'mago' | 'feiticeiro';
  // atributos
  metodo: Metodo;
  pontos: Record<AtributoId, number>;
  rolagem: Rolagem | null;
  // origem
  origemId: string;
  origemBeneficios: string[];
  origemEscolhas: Record<string, string>;
  /** itens "livres" da origem (texto editável) */
  origemItens: ItemLivre[];
  /** itens da origem que são "uma arma ..." : índice do item na origem -> id da arma escolhida */
  origemArmas: Record<string, string>;
  // perícias
  classePericiaOu: string[];
  classePericias: string[];
  periciasExtras: string[];
  // divindade
  divindadeId: string;
  poderesConcedidos: string[];
  complicacao?: Ficha['complicacao'];
  // equipamento
  armaSimples: string;
  armaMarcial: string;
  armadura: string;
  /** 4d6 (T$): null = ainda não rolado */
  dinheiroInicial: number | null;
  /** origens com "T$ 2d6" (marujo) */
  dinheiroOrigem: number | null;
  compras: { itens: Record<string, number>; armas: Record<string, number>; armaduras: Record<string, number> };
  // magias
  escolasMagia: string[];
  magiasIds: string[];
  // detalhes
  nome: string;
  jogador: string;
  aparencia: string;
  historia: string;
  retrato?: string;
  tema: TemaEscolha;
  /** nível do personagem a criar (1 a 20) */
  nivel: number;
  /** "Seguir o livro à risca" (ausente = ligado). Desligado: os limites do livro viram avisos e nada é cortado. */
  livroARisca?: boolean;
  /** resumo público da história (os outros jogadores leem na mesa) */
  historiaResumo?: string;
  /** ficha já com o 1º nível, subindo os demais (só quando nivel > 1) */
  evolucao?: Ficha;
}

const zeros = () => Object.fromEntries(ATRIBUTOS.map((a) => [a, 0])) as Record<AtributoId, number>;
const nulos = () => Object.fromEntries(ATRIBUTOS.map((a) => [a, null])) as Record<AtributoId, number | null>;

export function rascunhoNovo(fichaId: string, agora: Date = new Date()): Rascunho {
  return {
    versao: 1,
    fichaId,
    criadoEm: agora.toISOString(),
    passo: 'raca',
    alcancado: 0,
    aleatorio: false,
    racaId: '',
    racaAtributos: [],
    racaEscolhas: {},
    racaPericias: [],
    racaPoderes: [],
    versatilTroca: false,
    classeId: '',
    caminhoArcanista: 'mago',
    metodo: 'pontos',
    pontos: zeros(),
    rolagem: null,
    origemId: '',
    origemBeneficios: [],
    origemEscolhas: {},
    origemItens: [],
    origemArmas: {},
    classePericiaOu: [],
    classePericias: [],
    periciasExtras: [],
    divindadeId: '',
    poderesConcedidos: [],
    armaSimples: '',
    armaMarcial: '',
    armadura: '',
    dinheiroInicial: null,
    dinheiroOrigem: null,
    compras: { itens: {}, armas: {}, armaduras: {} },
    escolasMagia: [],
    magiasIds: [],
    nome: '',
    jogador: '',
    aparencia: '',
    historia: '',
    tema: 'auto',
    nivel: 1,
  };
}

// ---------- dinheiro inicial por nível (Tabela 3-1, ~linha 35000; no 1º nível é 4d6) ----------

export const DINHEIRO_POR_NIVEL: Record<number, number> = {
  2: 300, 3: 600, 4: 1000, 5: 2000, 6: 3000, 7: 5000, 8: 7000, 9: 10000, 10: 13000,
  11: 19000, 12: 27000, 13: 36000, 14: 49000, 15: 66000, 16: 88000, 17: 110000, 18: 150000, 19: 200000, 20: 260000,
};

// ---------- atributos (cap. 1, Tabela 1-1) ----------

export const PONTOS_TOTAIS = 10;
export const ATRIBUTO_MIN_PONTOS = -1;
export const ATRIBUTO_MAX_PONTOS = 4;

/** Tabela 1-1, coluna "Rolagem": 7 ou menos = -2; 8-9 = -1; 10-11 = 0; 12-13 = 1; 14-15 = 2; 16-17 = 3; 18 = 4. */
export function modPorRolagem(total: number): number {
  if (total <= 7) return -2;
  if (total <= 9) return -1;
  if (total <= 11) return 0;
  if (total <= 13) return 1;
  if (total <= 15) return 2;
  if (total <= 17) return 3;
  return 4;
}

/** Soma dos três maiores de quatro dados ("role 4d6, descarte o menor e some os outros três"). */
export const somaTop3 = (dados: number[]) => dados.reduce((s, x) => s + x, 0) - Math.min(...dados);

export type Rng = () => number;
const d6 = (rng: Rng) => 1 + Math.floor(rng() * 6);
export const rolar4d6 = (rng: Rng): number[] => [d6(rng), d6(rng), d6(rng), d6(rng)];
export const rolarNd6 = (n: number, rng: Rng): number => Array.from({ length: n }, () => d6(rng)).reduce((s, x) => s + x, 0);

/**
 * Seis rolagens de 4d6 (descarta o menor). "Caso seus atributos não somem pelo menos 6, role novamente o menor valor.
 * Repita esse processo até seus atributos somarem 6 ou mais." (~15040)
 */
export function rolarAtributos(rng: Rng): { dados: number[][]; refeitos: number } {
  const dados = Array.from({ length: 6 }, () => rolar4d6(rng));
  let refeitos = 0;
  const soma = () => dados.reduce((s, x) => s + modPorRolagem(somaTop3(x)), 0);
  while (soma() < 6 && refeitos < 1000) {
    let menor = 0;
    dados.forEach((x, i) => {
      if (somaTop3(x) < somaTop3(dados[menor])) menor = i;
    });
    dados[menor] = rolar4d6(rng);
    refeitos++;
  }
  return { dados, refeitos };
}

export function novaRolagem(rng: Rng): Rolagem {
  const { dados, refeitos } = rolarAtributos(rng);
  return { dados, refeitos, atribuicao: nulos() };
}

/** Valores base dos atributos conforme o método escolhido. */
export function atributosDoRascunho(r: Rascunho): Record<AtributoId, number> {
  if (r.metodo === 'pontos') return { ...zeros(), ...r.pontos };
  const saida = zeros();
  const rol = r.rolagem;
  if (!rol) return saida;
  for (const a of ATRIBUTOS) {
    const i = rol.atribuicao[a];
    if (i !== null && rol.dados[i]) saida[a] = modPorRolagem(somaTop3(rol.dados[i]));
  }
  return saida;
}

export const custoPontos = (r: Rascunho) => custoCompraPontos(r.pontos);

// ---------- raça ----------

/** Efeitos "escolha" da raça (Suraggel, Qareen, Golem, Osteon, Sereia/Tritão, Sílfide): chave -> efeito. */
export function escolhasDaRaca(raca: Raca | undefined): { k: string; e: Efeito }[] {
  if (!raca) return [];
  return [...raca.efeitos.map((e) => ({ k: '_raca', e })), ...raca.habilidades.flatMap((h) => (h.efeitos ?? []).map((e) => ({ k: h.id, e })))].filter((x) => x.e.tipo === 'escolha');
}

/**
 * Efeito `atributo_escolha` da raça (Humano, Lefou, Osteon, Sereia/Tritão), se houver. Há raças (Kallyanach,
 * Moreau) em que ele está dentro de uma opção: só aparece depois que `marcadas` diz qual foi escolhida.
 */
export const efeitoAtributoEscolha = (raca: Raca | undefined, marcadas?: Record<string, number[]>): Efeito | undefined => {
  if (!raca) return undefined;
  const fixo = [...raca.efeitos, ...raca.habilidades.flatMap((h) => h.efeitos ?? [])].find((e) => e.tipo === 'atributo_escolha');
  if (fixo || !marcadas) return fixo;
  for (const { k, e } of escolhasDaRaca(raca)) {
    const opcoes = e.opcoes as { efeitos?: Efeito[] }[];
    for (const i of marcadas[k] ?? []) {
      const dentro = opcoes[i]?.efeitos?.find((x) => x.tipo === 'atributo_escolha');
      if (dentro) return dentro;
    }
  }
  return undefined;
};

/** a escolha de atributos desta raça depende de uma opção (ver acima) */
export const atributoNaOpcao = (raca: Raca | undefined): boolean =>
  escolhasDaRaca(raca).some(({ e }) => (e.opcoes as { efeitos?: Efeito[] }[]).some((o) => o.efeitos?.some((x) => x.tipo === 'atributo_escolha')));

/** Reinicia as escolhas que dependem da raça (usado ao trocar de raça no Editar e no assistente). */
export function reiniciarRaca(f: Pick<Ficha, 'racaAtributos' | 'racaEscolhas' | 'racaPericias' | 'racaPoderes' | 'versatilTroca'>) {
  f.racaAtributos = [];
  f.racaEscolhas = {};
  f.racaPericias = [];
  f.racaPoderes = [];
  f.versatilTroca = false;
}
export function reiniciarClasse(f: Pick<Ficha, 'classePericiaOu' | 'classePericias' | 'magiasIds' | 'poderesClasse' | 'escolasMagia'>) {
  f.classePericiaOu = [];
  f.classePericias = [];
  f.magiasIds = [];
  f.poderesClasse = [];
  f.escolasMagia = [];
}
export function reiniciarOrigem(f: Pick<Ficha, 'origemBeneficios' | 'origemEscolhas'>) {
  f.origemBeneficios = [];
  f.origemEscolhas = {};
}
export function reiniciarDivindade(f: Pick<Ficha, 'poderesConcedidos'>) {
  f.poderesConcedidos = [];
}

/** Resumo dos modificadores de atributo da raça, ex.: "Con +2, Sab +1, Des -1" (as escolhas aparecem como texto). */
export function resumoAtributosRaca(raca: Raca | undefined): string {
  if (!raca) return '';
  const SIG: Record<string, string> = { for: 'For', des: 'Des', con: 'Con', int: 'Int', sab: 'Sab', car: 'Car' };
  const partes: string[] = [];
  const sinal = (v: number) => (v > 0 ? `+${v}` : `${v}`);
  for (const e of raca.efeitos) {
    if (e.tipo === 'atributo') partes.push(`${SIG[e.atributo as string]} ${sinal(e.valor as number)}`);
    else if (e.tipo === 'atributo_escolha') partes.push(`${sinal(e.valor as number)} em ${e.quantidade} atributos diferentes${(e.excluir as string[] | undefined)?.length ? ` (exceto ${(e.excluir as string[]).map((x) => SIG[x]).join(', ')})` : ''}`);
    else if (e.tipo === 'escolha') partes.push('à escolha (veja as opções)');
  }
  return partes.join(', ');
}

// ---------- classe / proficiências ----------

/** Proficiências da classe (ids normalizados; o JSON escreve "armas_martiais" por engano). */
export function profsDaClasse(classeId: string, cat: Catalogo): string[] {
  return (cat.classes[classeId]?.proficiencias ?? []).map((x) => (x === 'armas_martiais' ? 'armas_marciais' : x));
}
export const nomeProf = (id: string) => NOME_PROF[id] ?? id;

export function pvPmIniciais(r: Pick<Rascunho, 'classeId'>, cat: Catalogo): { pv: number; porNivel: number; pm: number } | null {
  const c = cat.classes[r.classeId];
  return c ? { pv: c.pv.inicial, porNivel: c.pv.por_nivel, pm: c.pm_por_nivel } : null;
}

// ---------- divindade (p. 96, linhas 28113-28160) ----------

/** Plural/singular -> radical comparável ("anões" e "Anão" => "anao"; "golens" e "Golem" => "golem"). */
// palavra a palavra ("meios-elfos", "elfos-do-mar"); "caçadores" e "lutadores" perdem o "es"
function radical(s: string): string {
  return semAcento(s).toLowerCase().split(/[^a-z]+/).filter(Boolean).map((p) => {
    if (p.endsWith('oes')) return p.slice(0, -3) + 'ao';
    if (p.endsWith('ens')) return p.slice(0, -3) + 'em';
    if (p.endsWith('ores')) return p.slice(0, -2);
    return p.endsWith('s') && p.length > 3 ? p.slice(0, -1) : p;
  }).join('');
}

export interface DevotosDoDeus {
  qualquer: boolean;
  racas: Set<string>;
  classes: Set<string>;
  /** Thwor: "Qualquer duyshidakk" (aceito pelo povo goblinoide) */
  duyshidakk: boolean;
}

/** Interpreta a linha "Devotos" do deus (os JSONs só trazem o texto; `devotos.racas/classes` estão vazios). */
export function devotosDoDeus(deus: Deus, cat: Catalogo): DevotosDoDeus {
  const txt = deus.devotos?.texto ?? '';
  const r: DevotosDoDeus = { qualquer: false, racas: new Set(), classes: new Set(), duyshidakk: false };
  if (/^quaisquer|membros de todas as classes/i.test(txt.trim())) return { ...r, qualquer: true };
  if (/duyshidakk/i.test(txt)) return { ...r, duyshidakk: true };
  const nomesRaca = new Map<string, string>();
  for (const x of Object.values(cat.racas)) for (const n of x.nome.split('/')) nomesRaca.set(radical(n), x.id);
  const nomesClasse = new Map<string, string>();
  for (const x of Object.values(cat.classes)) nomesClasse.set(radical(x.nome), x.id);
  for (const bruto of txt.replace(/\.\s.*$/s, '').split(/[,;]|\be\b/)) {
    for (const parte of bruto.split('/')) {
      const k = radical(parte);
      if (!k) continue;
      if (k === 'aggelu' || k === 'sulfure') r.racas.add('suraggel');
      // o Guia de Deuses Menores escreve "eiradann" numa das listas
      else if (k === 'eiradann') r.racas.add('eiradaan');
      else if (nomesRaca.has(k)) r.racas.add(nomesRaca.get(k)!);
      else if (nomesClasse.has(k)) r.classes.add(nomesClasse.get(k)!);
    }
  }
  return r;
}

/** null = pode ser devoto; senão, o motivo. Regra: raça OU classe constam em "Devotos"; humanos e clérigos podem qualquer deus. */
export function motivoDeusProibido(deus: Deus, f: Pick<Ficha, 'racaId' | 'classeId'> & Partial<Pick<Ficha, 'racaEscolhas' | 'escolhasPoder' | 'caminhoArcanista'>>, cat: Catalogo): string | null {
  const classe = cat.classes[f.classeId];
  const base = classeBaseId(f.classeId, cat);
  if (proibidaDevocao(classe, deus.id)) return (classe?.nome ?? 'A classe') + ' não permite esta devoção.';
  if (deus.somente_classes && !deus.somente_classes.includes(base) && !(devotoDeQualquerDeus(base) && deus.somente_classes.includes('clerigo'))) return `${deus.nome}: só para ${deus.somente_classes.map((i) => cat.classes[i]?.nome ?? i).join(', ')}.`;
  const lista = DEUSES_CLASSE[base];
  if (deus.status_divino && lista) {
    const aceita = deus.devotos?.classes?.includes(base);
    return aceita ? null : (classe?.nome ?? 'A classe') + ' não consta em Devotos de ' + deus.nome + '.';
  }
  if (lista) return lista.includes(deus.id) ? null : `${classe?.nome ?? 'A classe'} só pode ser devoto de: ${lista.map((i) => cat.deuses[i]?.nome ?? i).join(', ')}.`;
  // a raça e o que ela conta como (Meio-Elfo também é elfo)
  const racas = racasDe(f.racaId, cat);
  if (devotoDeQualquerDeus(base) || racas.includes('humano')) return null;
  // "suraggel sempre podem ser devotos da divindade da herança planar"; "feiticeiros abençoados, do deus da linhagem"
  for (const { k, e } of escolhasDaRaca(cat.racas[f.racaId])) if ((f.racaEscolhas?.[k] ?? []).some((i) => (e.opcoes as OpcaoDeRaca[])[i]?.deus === deus.id)) return null;
  if (temCaminhoArcanista(classe) && f.caminhoArcanista === 'feiticeiro' && f.escolhasPoder?.['caminho-do-arcanista:linhagem']?.[0] === 'abencoada' && f.escolhasPoder['linhagem-abencoada:deus']?.[0] === deus.id) return null;
  // o que o livro da raça diz e o que outro livro soma ao deus
  const propria = cat.racas[f.racaId]?.devocao;
  if (propria === 'qualquer' || propria?.includes(deus.id)) return null;
  if (deus.devotos_racas?.some((x) => racas.includes(x)) || deus.devotos_classes?.includes(base)) return null;
  const dev = devotosDoDeus(deus, cat);
  if (dev.qualquer) return null;
  if (dev.duyshidakk) return racas.includes('goblin') ? null : `${deus.nome}: só devotos aceitos pelo povo goblinoide (duyshidakk).`;
  if (racas.some((r) => dev.racas.has(r) || (deus.status_divino && deus.devotos?.racas?.includes(r))) || dev.classes.has(base) || (deus.status_divino && deus.devotos?.classes?.includes(base))) return null;
  return `Nem a raça nem a classe constam em "Devotos" de ${deus.nome}.`;
}

export const deusesPermitidos = (f: Pick<Ficha, 'racaId' | 'classeId'>, cat: Catalogo): Deus[] => Object.values(cat.deuses).filter((d) => !d.faltando && !motivoDeusProibido(d, f, cat));
/** Clérigo, druida e paladino são sempre devotos (p. 96). */
export const devotoObrigatorio = (classeId: string, cat: Catalogo) => recebeConcedidosDobro(cat.classes[classeId]);
/** Poderes concedidos recebidos ao se tornar devoto: 1; clérigo, druida e paladino recebem 2. */
export const qtdConcedidos = (classeId: string, deus: Deus | undefined, cat: Catalogo) => (!deus?.poderes_concedidos.length ? 0 : !deus.status_divino && devotoObrigatorio(classeId, cat) ? 2 : 1);

// ---------- origem (p. 85, linhas 26313-26337) ----------

export type ItemOrigem =
  | { tipo: 'dinheiro'; indice: number; texto: string; dados: number; faces: number }
  | { tipo: 'arma'; indice: number; texto: string; prof: string[]; alcance?: string[] }
  | { tipo: 'catalogo'; indice: number; texto: string; colecao: 'itens' | 'armas' | 'armaduras'; id: string; quantidade: number }
  | { tipo: 'livre'; indice: number; texto: string; quantidade: number };

const RE_ARMA = /^uma arma (simples|marcial)(?: ou (marcial|exótica|exotica))?(?: (corpo a corpo))?(?: de ataque à distância)?$/i;
const chaveNome = (s: string) => semAcento(s).toLowerCase().trim();

/** Classifica cada item da origem: dinheiro, arma a escolher, item do catálogo (nome igual) ou item livre. */
export function itensDaOrigem(o: Origem | undefined, cat: Catalogo): ItemOrigem[] {
  if (!o) return [];
  const indice: Record<string, { colecao: 'itens' | 'armas' | 'armaduras'; id: string }> = {};
  for (const colecao of ['itens', 'armas', 'armaduras'] as const) for (const x of Object.values(cat[colecao])) indice[chaveNome(x.nome)] = { colecao, id: x.id };
  return (o.itens ?? []).map((it, i): ItemOrigem => {
    const d = /^T\$ (\d+)d(\d+)\b/.exec(it.texto);
    if (d) return { tipo: 'dinheiro', indice: i, texto: it.texto, dados: Number(d[1]), faces: Number(d[2]) };
    const a = RE_ARMA.exec(it.texto);
    if (a) {
      const prof = [a[1], a[2]].filter(Boolean).map((p) => semAcento(p!.toLowerCase()));
      const alcance = /distância/i.test(it.texto) ? ['distancia', 'arremesso'] : a[3] ? ['corpo_a_corpo'] : undefined;
      return { tipo: 'arma', indice: i, texto: it.texto, prof, alcance };
    }
    const exato = indice[chaveNome(it.texto.replace(/\s+x\d+$/i, ''))];
    if (exato) return { tipo: 'catalogo', indice: i, texto: it.texto, ...exato, quantidade: it.quantidade };
    return { tipo: 'livre', indice: i, texto: it.texto, quantidade: it.quantidade };
  });
}

/** Armas que atendem a um item "uma arma ..." da origem. */
export function armasParaItemOrigem(it: Extract<ItemOrigem, { tipo: 'arma' }>, cat: Catalogo) {
  return Object.values(cat.armas).filter((a) => it.prof.includes(a.proficiencia) && (!it.alcance || it.alcance.includes(a.alcance_tipo)));
}

export function itensLivresIniciais(o: Origem | undefined, cat: Catalogo): ItemLivre[] {
  return itensDaOrigem(o, cat)
    .filter((i): i is Extract<ItemOrigem, { tipo: 'livre' }> => i.tipo === 'livre')
    .map((i) => ({ nome: i.texto, quantidade: i.quantidade, espacos: 1 }));
}

/** Aplica ao rascunho a escolha de uma origem (limpa o que dependia da anterior). */
export function definirOrigem(r: Rascunho, id: string, cat: Catalogo) {
  r.origemId = id;
  r.origemBeneficios = [];
  r.origemEscolhas = {};
  r.origemArmas = {};
  r.dinheiroOrigem = null;
  r.origemItens = itensLivresIniciais(cat.origens[id], cat);
}

// ---------- equipamento (p. 140, linhas 34907-34950) ----------

export const ITENS_BASICOS = ['mochila', 'saco-de-dormir', 'traje-de-viajante'];
export const ARMADURAS_INICIAIS = ['armadura-de-couro', 'couro-batido', 'gibao-de-peles'];
export const BRUNEA = 'brunea';
export const ESCUDO_INICIAL = 'escudo-leve';
const CATEGORIAS_FORA_DO_MERCADO = ['servico', 'hospedagem'];

export const armasSimples = (cat: Catalogo) => Object.values(cat.armas).filter((a) => a.proficiencia === 'simples');
export const armasMarciais = (cat: Catalogo) => Object.values(cat.armas).filter((a) => a.proficiencia === 'marcial');
export const proficienteMarcial = (r: Pick<Rascunho, 'classeId'>, cat: Catalogo) => profsDaClasse(r.classeId, cat).includes('armas_marciais');

/** Armaduras iniciais à escolha: couro, couro batido ou gibão de peles; brunea se proficiente em pesadas; arcanista começa sem armadura. */
export function armadurasIniciais(r: Pick<Rascunho, 'classeId'>, cat: Catalogo): string[] {
  if (classeBaseId(r.classeId, cat) === 'arcanista') return [];
  const profs = profsDaClasse(r.classeId, cat);
  return [...ARMADURAS_INICIAIS, ...(profs.includes('armaduras_pesadas') ? [BRUNEA] : [])].filter((id) => cat.armaduras[id]);
}
export const escudoInicial = (r: Pick<Rascunho, 'classeId'>, cat: Catalogo) => (profsDaClasse(r.classeId, cat).includes('escudos') && cat.armaduras[ESCUDO_INICIAL] ? ESCUDO_INICIAL : '');

export type ColecaoMercado = 'itens' | 'armas' | 'armaduras';
export function precoDe(colecao: ColecaoMercado, id: string, cat: Catalogo): number | null {
  const p = cat[colecao][id]?.preco_ts;
  return typeof p === 'number' ? p : null;
}
/** Itens à venda no mercado (ignora serviços, hospedagem e itens sem preço). */
export function itensDoMercado(cat: Catalogo) {
  return Object.values(cat.itens).filter((i) => typeof i.preco_ts === 'number' && !CATEGORIAS_FORA_DO_MERCADO.includes(i.categoria) );
}

const arredonda = (n: number) => Math.round(n * 100) / 100;
export function gastoCompras(r: Rascunho, cat: Catalogo): number {
  let t = 0;
  for (const colecao of ['itens', 'armas', 'armaduras'] as const) {
    for (const [id, q] of Object.entries(r.compras[colecao])) t += (precoDe(colecao, id, cat) ?? 0) * q;
  }
  return arredonda(t);
}
export const dinheiroTotal = (r: Rascunho) => (r.dinheiroInicial ?? 0) + (r.dinheiroOrigem ?? 0);
export const dinheiroRestante = (r: Rascunho, cat: Catalogo) => arredonda(dinheiroTotal(r) - gastoCompras(r, cat));

// ---------- magias (nível 1) ----------

export const capitalizar = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

/** Magias que a classe pode aprender no nível 1 (tradição, círculo e, para bardo/druida, as 3 escolas). */
/** `escolas` null = sem o filtro das 3 escolas (livro à risca desligado). */
export function magiasPermitidas(classeId: string, escolas: string[] | null, cat: Catalogo, circuloMax = 1, f?: Ficha): Magia[] {
  const c = cat.classes[classeId]?.magias;
  if (!c) return [];
  const filtrarEscola = escolas !== null && escolheEscolas(cat.classes[classeId]);
  const divinas = f && circulosAbencoados(f, cat.classes[classeId]);
  return Object.values(cat.magias)
    .filter((m) => !m.faltando && magiaDaClasse(c, m, divinas) && m.circulo <= circuloMax && (!filtrarEscola || escolas!.includes(capitalizar(m.escola))))
    .sort((a, b) => a.circulo - b.circulo || a.nome.localeCompare(b.nome));
}
export const escolasDeMagia = (cat: Catalogo): string[] => [...new Set(Object.values(cat.magias).map((m) => capitalizar(m.escola)))].sort((a, b) => a.localeCompare(b));

// ---------- montagem da ficha ----------

/** Constrói a Ficha (nível 1) a partir do rascunho. Rascunho incompleto gera ficha incompleta (os cálculos avisam). */
export function fichaDoRascunho(r: Rascunho, cat: Catalogo): Ficha {
  const f = fichaNova();
  f.nome = r.nome.trim();
  f.jogador = r.jogador.trim();
  f.racaId = r.racaId;
  f.origemId = r.origemId;
  f.classeId = r.classeId;
  f.divindadeId = r.divindadeId;
  f.atributosBase = atributosDoRascunho(r);
  f.racaAtributos = [...r.racaAtributos];
  f.racaEscolhas = Object.fromEntries(Object.entries(r.racaEscolhas).map(([k, v]) => [k, [...v]]));
  f.racaPericias = [...r.racaPericias];
  f.racaPoderes = [...r.racaPoderes];
  f.versatilTroca = r.versatilTroca;
  if (r.escolhasPoder) f.escolhasPoder = Object.fromEntries(Object.entries(r.escolhasPoder).map(([k, v]) => [k, [...v]]));
  f.classePericiaOu = [...r.classePericiaOu];
  f.classePericias = [...r.classePericias];
  f.origemBeneficios = [...r.origemBeneficios];
  f.origemEscolhas = { ...r.origemEscolhas };
  f.periciasExtras = [...r.periciasExtras];
  f.caminhoArcanista = r.caminhoArcanista;
  f.escolasMagia = [...r.escolasMagia];
  f.magiasIds = [...r.magiasIds];
  f.poderesConcedidos = [...r.poderesConcedidos];
  if (r.complicacao) f.complicacao = { ...r.complicacao };
  f.aparencia = r.aparencia;
  f.historia = r.historia;
  if (r.historiaResumo?.trim()) f.historiaResumo = r.historiaResumo;
  if (r.livroARisca === false) f.livroARisca = false;
  if (r.retrato) f.retrato = r.retrato;
  // especialização de Ofício vinda de um benefício de origem (ex.: assistente de laboratório: alquimista)
  const origem = cat.origens[r.origemId];
  if (origem) {
    const marcados = marcadosDaOrigem(r, origem).filter((b) => b.especializacao);
    if (marcados.length) f.oficioEspecializacao = marcados[0].especializacao ?? '';
  }
  f.oficioEspecializacao = cat.classes[r.classeId]?.oficio_inicial ?? f.oficioEspecializacao;

  // ----- equipamento -----
  const itens = new Map<string, number>();
  const somaItem = (id: string, q: number) => itens.set(id, (itens.get(id) ?? 0) + q);
  for (const id of ITENS_BASICOS) if (cat.itens[id]) somaItem(id, 1);
  const armas: string[] = [];
  if (cat.armas[r.armaSimples]) armas.push(r.armaSimples);
  if (r.armaMarcial && cat.armas[r.armaMarcial] && proficienteMarcial(r, cat)) armas.push(r.armaMarcial);
  const livres: ItemLivre[] = r.origemItens.filter((i) => i.nome.trim()).map((i) => ({ ...i, nome: i.nome.trim() }));
  const pecas: string[] = []; // armaduras/escudos extras (origem ou mercado), uma entrada por unidade
  for (const it of itensDaOrigem(origem, cat)) {
    if (it.tipo === 'arma') {
      const id = r.origemArmas[String(it.indice)];
      if (id && cat.armas[id]) armas.push(id);
    } else if (it.tipo === 'catalogo') {
      if (it.colecao === 'itens') somaItem(it.id, it.quantidade);
      else if (it.colecao === 'armas') for (let i = 0; i < it.quantidade; i++) armas.push(it.id);
      else for (let i = 0; i < it.quantidade; i++) pecas.push(it.id);
    }
  }
  for (const [id, q] of Object.entries(r.compras.itens)) if (cat.itens[id]) somaItem(id, q);
  for (const [id, q] of Object.entries(r.compras.armas)) if (cat.armas[id]) for (let i = 0; i < q; i++) armas.push(id);
  for (const [id, q] of Object.entries(r.compras.armaduras)) if (cat.armaduras[id]) for (let i = 0; i < q; i++) pecas.push(id);
  f.armas = armas.map((id) => ({ id, mods: [] }));
  f.itens = [...itens.entries()].map(([id, quantidade]) => ({ id, quantidade }));
  if (r.armadura && cat.armaduras[r.armadura] && armadurasIniciais(r, cat).includes(r.armadura)) f.armadura = { id: r.armadura, mods: [] };
  const escudo = escudoInicial(r, cat);
  if (escudo) f.escudo = { id: escudo, mods: [] };
  for (const id of pecas) {
    const p = cat.armaduras[id];
    if (!p) continue;
    if (p.tipo === 'escudo' && !f.escudo) f.escudo = { id, mods: [] };
    else if (p.tipo !== 'escudo' && !f.armadura) f.armadura = { id, mods: [] };
    else livres.push({ nome: `${p.nome} (reserva)`, quantidade: 1, espacos: p.espacos });
  }
  f.itensLivres = livres;
  f.dinheiro = Math.max(0, dinheiroRestante(r, cat));
  return f;
}

export interface Analise {
  ficha: Ficha;
  d: Derivados;
}
export function analisar(r: Rascunho, cat: Catalogo): Analise {
  const ficha = fichaDoRascunho(r, cat);
  return { ficha, d: calcular(ficha, cat) };
}

// ---------- validação por passo ----------

export interface Validacao {
  ok: boolean;
  /** o que falta (bloqueia o Avançar) */
  motivos: string[];
  /** observações que não bloqueiam */
  avisos: string[];
}

const pend = (an: Analise, passo: Analise['d']['pendencias'][number]['passo']) => an.d.pendencias.filter((p) => p.passo === passo && !p.prereq).map((p) => p.texto);
const pendPrereq = (an: Analise, passo: Analise['d']['pendencias'][number]['passo']) => an.d.pendencias.filter((p) => p.passo === passo && p.prereq).map((p) => p.texto);

export function validarPasso(passo: PassoId, r: Rascunho, cat: Catalogo, an: Analise = analisar(r, cat)): Validacao {
  const motivos: string[] = [];
  const avisos: string[] = [];
  const livre = r.livroARisca === false;
  const classe = cat.classes[r.classeId];
  const f = an.ficha;
  switch (passo) {
    case 'raca':
      if (!cat.racas[r.racaId]) motivos.push('Escolha uma raça.');
      else motivos.push(...pend(an, 'raca'));
      avisos.push(...pendPrereq(an, 'raca'));
      break;
    case 'classe':
      if (!classe) motivos.push('Escolha uma classe.');
      else motivos.push(...pend(an, 'classe'));
      break;
    case 'atributos':
      if (r.metodo === 'pontos') {
        const custo = custoPontos(r);
        if (custo === null) motivos.push(`Os valores devem ficar entre ${ATRIBUTO_MIN_PONTOS} e ${ATRIBUTO_MAX_PONTOS} (compra de pontos).`);
        else if (custo > PONTOS_TOTAIS) motivos.push(`Pontos demais: ${custo} gastos, o limite é ${PONTOS_TOTAIS}.`);
        else if (custo < PONTOS_TOTAIS) avisos.push(`Sobram ${PONTOS_TOTAIS - custo} ponto(s) para gastar.`);
      } else if (!r.rolagem) motivos.push('Role os atributos (4d6, descarta o menor, seis vezes).');
      else {
        const usados = ATRIBUTOS.map((a) => r.rolagem!.atribuicao[a]).filter((x): x is number => x !== null);
        if (usados.length < 6) motivos.push(`Distribua os seis valores rolados (faltam ${6 - usados.length} atributo(s)).`);
        if (new Set(usados).size !== usados.length) motivos.push('O mesmo valor rolado foi usado em dois atributos.');
        const soma = ATRIBUTOS.reduce((s, a) => s + f.atributosBase[a], 0);
        if (usados.length === 6 && soma < 6) motivos.push(`Os atributos somam ${soma}; precisam somar 6 ou mais.`);
      }
      break;
    case 'origem': {
      // golem não tem origem
      if (semOrigem(f, cat)) break;
      const o = cat.origens[r.origemId];
      if (!o) {
        motivos.push('Escolha uma origem.');
        break;
      }
      motivos.push(...pend(an, 'origem'));
      for (const it of itensDaOrigem(o, cat)) {
        if (it.tipo !== 'arma') continue;
        const id = r.origemArmas[String(it.indice)];
        if (!id) motivos.push(`Escolha a arma da origem ("${it.texto}").`);
        else if (!armasParaItemOrigem(it, cat).some((a) => a.id === id)) motivos.push(`A arma escolhida não serve para "${it.texto}".`);
      }
      if (r.origemItens.some((i) => !i.nome.trim())) avisos.push('Há um item da origem sem nome (ele será ignorado).');
      avisos.push(...pendPrereq(an, 'origem'));
      break;
    }
    case 'pericias': {
      if (!classe) {
        motivos.push('Escolha a classe antes das perícias.');
        break;
      }
      motivos.push(...pend(an, 'pericias'));
      const int = an.d.atributos.int.total;
      if (int > 0 && r.periciasExtras.length > int) motivos.push(`Inteligência ${int}: marque no máximo ${int} perícia(s) extra(s).`);
      for (const p of an.d.pericias) if (p.fontesTreino.length > 1) avisos.push(`${p.nome} é treinada por mais de uma fonte (${p.fontesTreino.join(', ')}): o treino não soma.`);
      break;
    }
    case 'divindade': {
      const deus = cat.deuses[r.divindadeId];
      if (!r.divindadeId) {
        if (devotoObrigatorio(r.classeId, cat)) motivos.push(`${classe?.nome ?? 'Esta classe'} é sempre devota: escolha uma divindade.`);
        break;
      }
      if (!deus) {
        motivos.push('Divindade inválida.');
        break;
      }
      const proibido = motivoDeusProibido(deus, r, cat);
      if (proibido) motivos.push(proibido);
      motivos.push(...pend(an, 'divindade').filter((t) => !/não pode ser devoto/.test(t)));
      avisos.push(...pendPrereq(an, 'divindade'));
      break;
    }
    case 'detalhes': {
      if (!r.nome.trim()) motivos.push('Dê um nome ao personagem.');
      motivos.push(...escolhasEmFalta(escolhasDoPasso(an.d, 'detalhes'), f, an.d, cat).map(textoDaFalta));
      const escolha = r.complicacao;
      if (!escolha?.ativa) break;
      const c = escolha.id ? cat.complicacoes?.[escolha.id] : undefined;
      if (!escolha.id) motivos.push('Escolha uma complicação.');
      else if (!c || c.faltando) avisos.push('Complicação faltando. Ligue o livro para voltar a usá-la.');
      else {
        if (c.classe && classeBaseId(c.classe, cat) !== classeBaseId(r.classeId, cat)) motivos.push('A complicação precisa ser geral ou da classe inicial.');
        const p = escolha.poder ? cat.poderes[escolha.poder] : undefined;
        if (!escolha.poder || p?.categoria === 'concedido') motivos.push('Escolha o poder geral da complicação.');
        else if (!p || p.faltando) avisos.push('Poder da complicação faltando. Ligue o livro para voltar a usá-lo.');
        else motivos.push(...an.d.faltaPrereq(p.id));
      }
      break;
    }
    case 'equipamento': {
      if (!r.armaSimples || cat.armas[r.armaSimples]?.proficiencia !== 'simples') motivos.push('Escolha uma arma simples.');
      if (proficienteMarcial(r, cat) && (!r.armaMarcial || cat.armas[r.armaMarcial]?.proficiencia !== 'marcial')) motivos.push('Escolha uma arma marcial (a classe tem proficiência).');
      const disp = armadurasIniciais(r, cat);
      if (disp.length && !disp.includes(r.armadura)) motivos.push('Escolha uma armadura inicial.');
      if (r.nivel > 1) {
        if (r.dinheiroInicial !== DINHEIRO_POR_NIVEL[r.nivel]) motivos.push(`Dinheiro inicial do ${r.nivel}º nível: T$ ${DINHEIRO_POR_NIVEL[r.nivel]}.`);
      } else if (r.dinheiroInicial === null || !Number.isFinite(r.dinheiroInicial) || r.dinheiroInicial < 4 || r.dinheiroInicial > 24) motivos.push('Role os T$ iniciais (4d6, de 4 a 24).');
      const restante = dinheiroRestante(r, cat);
      if (restante < 0) motivos.push(`Compras acima do orçamento (faltam T$ ${-restante}).`);
      if (an.d.carga.excedeMaximo) motivos.push('Carga acima do dobro do limite.');
      else if (an.d.carga.sobrecarregado) avisos.push(`Sobrecarregado: ${an.d.carga.usados} espaços para um limite de ${an.d.carga.limite} (penalidade de armadura -5 e deslocamento -3 m).`);
      for (const x of an.d.armaduraEscudo.proficienteArmadura ? [] : ['Sem proficiência com a armadura escolhida.']) avisos.push(x);
      break;
    }
    case 'magias': {
      if (!classe?.magias) break;
      if (Object.keys(cat.magias).length === 0) {
        motivos.push('Carregando as magias...');
        break;
      }
      if (escolheEscolas(classe) && r.escolasMagia.length !== 3) motivos.push(`Escolha 3 escolas de magia (marcadas: ${r.escolasMagia.length}).`);
      const conhecidas = an.d.magiasInfo.conhecidas ?? 0;
      if (r.magiasIds.length !== conhecidas) motivos.push(`Escolha ${conhecidas} magia(s) de 1º círculo (marcadas: ${r.magiasIds.length}).`);
      motivos.push(...pend(an, 'magias').filter((t) => !/^Magias conhecidas/.test(t) && !/: escolha 3 escolas de magia/.test(t)));
      const permitidas = new Set(magiasPermitidas(r.classeId, r.escolasMagia, cat, 1, an.ficha).map((m) => m.id));
      for (const id of r.magiasIds) if (!permitidas.has(id)) motivos.push(`${cat.magias[id]?.nome ?? id}: fora das escolas ou do 1º círculo.`);
      break;
    }
    case 'resumo':
      break;
  }
  // livro à risca desligado: só impede o que deixaria a ficha sem base (raça, classe, origem, atributos, nome); o resto avisa
  if (livre) avisos.push(...motivos.splice(0).filter((m) => (SEMPRE_OBRIGATORIO.test(m) ? (motivos.push(m), false) : true)));
  return { ok: motivos.length === 0, motivos: [...new Set(motivos)], avisos: [...new Set(avisos)] };
}
const SEMPRE_OBRIGATORIO = /^(Escolha uma (raça|classe|origem)\.|Role os atributos|Distribua os seis|O mesmo valor rolado|Dê um nome|Carregando)/;

export interface ValidacaoTotal {
  ok: boolean;
  porPasso: Partial<Record<PassoId, Validacao>>;
  /** tudo o que impede criar a ficha: "Raça: ...", incluindo pré-requisitos de poderes */
  motivos: { passo: PassoId; texto: string }[];
}

/** Valida todos os passos (usado no Resumo). Pré-requisitos de poderes só bloqueiam aqui, pois perícias de passos seguintes podem cumpri-los. */
export function validarTudo(r: Rascunho, cat: Catalogo, an: Analise = analisar(r, cat)): ValidacaoTotal {
  const porPasso: Partial<Record<PassoId, Validacao>> = {};
  const motivos: ValidacaoTotal['motivos'] = [];
  for (const p of passosDe(r, cat)) {
    if (p.id === 'resumo') continue;
    const v = validarPasso(p.id, r, cat, an);
    porPasso[p.id] = v;
    for (const t of v.motivos) motivos.push({ passo: p.id, texto: t });
  }
  for (const [passo, id] of r.livroARisca === false ? [] : ([['raca', 'raca'], ['origem', 'origem'], ['divindade', 'divindade']] as const)) {
    for (const t of pendPrereq(an, id)) motivos.push({ passo, texto: t });
  }
  return { ok: motivos.length === 0, porPasso, motivos };
}

// ---------- mudanças em cascata ----------

type Escolhas = Rascunho['escolhasPoder'];
const soEstas = (e: Escolhas, fica: (chave: string) => boolean): Escolhas => {
  const pares = Object.entries(e ?? {}).filter(([k]) => fica(k));
  return pares.length ? Object.fromEntries(pares) : undefined;
};
/** Raças diferentes têm habilidades de mesmo nome: a resposta da raça anterior não passa para a nova. */
const semAsDaRaca = (e: Escolhas, antiga: Catalogo['racas'][string] | undefined): Escolhas => {
  const dela = new Set(antiga?.habilidades.map((h) => h.id));
  return soEstas(e, (k) => !dela.has(k.split(':')[0]));
};
/** Tira o que ninguém pede mais (mudou o caminho, a classe, a origem...); o que um poder tirado pedia sai na volta seguinte. */
function limparEscolhasSoltas(r: Rascunho, cat: Catalogo): void {
  for (let volta = 0; volta < 4 && r.escolhasPoder; volta++) {
    const pedidas = new Set(analisar(r, cat).d.poderes.escolhas.map((e) => e.chave));
    const n = Object.keys(r.escolhasPoder).length;
    const fica = soEstas(r.escolhasPoder, (k) => pedidas.has(k));
    if (fica) r.escolhasPoder = fica;
    else delete r.escolhasPoder;
    if (Object.keys(fica ?? {}).length === n) return;
  }
}

const dentro = <T>(lista: T[], validos: Iterable<T>) => {
  const s = new Set(validos);
  return lista.filter((x) => s.has(x));
};

/**
 * Depois de uma mudança, limpa só o que dependia dela e devolve os avisos ("o que foi limpo e por quê").
 * `ant` = rascunho antes da mudança (para saber o que mudou); `r` é alterado no lugar.
 */
export function reconciliar(r: Rascunho, ant: Rascunho | null, cat: Catalogo): string[] {
  const av: string[] = [];
  // o dinheiro segue o nível: acima do 1º é o da Tabela 3-1; voltando ao 1º, rola-se 4d6 de novo
  if (r.nivel > 1) r.dinheiroInicial = DINHEIRO_POR_NIVEL[r.nivel];
  else if (ant && ant.nivel > 1) r.dinheiroInicial = null;
  // 1) pais que mudaram
  if (ant && ant.racaId !== r.racaId) {
    reiniciarRaca(r);
    r.escolhasPoder = semAsDaRaca(r.escolhasPoder, cat.racas[ant.racaId]);
    if (!r.escolhasPoder) delete r.escolhasPoder;
  }
  if (ant && ant.classeId !== r.classeId) {
    const tinha = r.classePericiaOu.length + r.classePericias.length + r.escolasMagia.length + r.magiasIds.length > 0;
    r.classePericiaOu = [];
    r.classePericias = [];
    r.escolasMagia = [];
    r.magiasIds = [];
    r.caminhoArcanista = 'mago';
    if (tinha) av.push('Classe mudou: as perícias da classe, as escolas e as magias foram limpas.');
    if (r.armaMarcial && !proficienteMarcial(r, cat)) {
      r.armaMarcial = '';
      av.push('A nova classe não tem proficiência em armas marciais: a arma marcial inicial foi removida.');
    }
  }
  if (ant && ant.origemId !== r.origemId) {
    const tinha = r.origemBeneficios.length > 0;
    definirOrigem(r, r.origemId, cat);
    if (tinha) av.push('Origem mudou: os benefícios, as escolhas e os itens da origem anterior foram limpos.');
  }
  if (ant && ant.divindadeId !== r.divindadeId && r.poderesConcedidos.length) {
    r.poderesConcedidos = [];
    av.push('Divindade mudou: os poderes concedidos foram limpos.');
  }

  limparEscolhasSoltas(r, cat);

  // 2) revalida o que restou
  // sem o livro à risca nada é cortado por passar do limite: a validação só avisa
  const livre = r.livroARisca === false;
  const an = analisar(r, cat);
  const classe = cat.classes[r.classeId];
  const f = an.ficha;
  // trocar a opção que dá os atributos (Kallyanach, Moreau) deixa só os que ainda cabem
  const raca = cat.racas[r.racaId];
  if (!livre && atributoNaOpcao(raca)) {
    const e = efeitoAtributoEscolha(raca, r.racaEscolhas);
    const fora = (e?.excluir as string[] | undefined) ?? [];
    r.racaAtributos = r.racaAtributos.filter((a) => !fora.includes(a)).slice(0, (e?.quantidade as number | undefined) ?? 0);
  }
  const esc = escolhasRaca(f, cat);
  if (!livre && r.racaPericias.length > esc.pericias) {
    r.racaPericias = r.racaPericias.slice(0, esc.pericias);
    av.push('As perícias da raça foram reduzidas ao número permitido.');
  }
  if (!livre && r.racaPoderes.length > esc.poderes) {
    r.racaPoderes = r.racaPoderes.slice(0, esc.poderes);
    av.push('Os poderes da raça foram reduzidos ao número permitido.');
  }
  if (r.versatilTroca && !raca?.habilidades.some((h) => h.id === 'versatil' || h.id === 'deformidade')) r.versatilTroca = false;
  if (r.origemId && semOrigem(f, cat)) {
    definirOrigem(r, '', cat);
    av.push(`${raca?.nome ?? 'Esta raça'} não tem origem: a origem foi removida.`);
  }
  if (classe) {
    const ous = classe.pericias.fixas.filter((x): x is { ou: string[] } => typeof x !== 'string');
    const todasOu = ous.flatMap((o) => o.ou);
    r.classePericiaOu = dentro(r.classePericiaOu, todasOu).filter((id, i, l) => ous.some((o) => o.ou.includes(id) && l.findIndex((x) => o.ou.includes(x)) === i));
    r.classePericias = dentro(r.classePericias, classe.pericias.escolha.opcoes).slice(0, livre ? undefined : classe.pericias.escolha.quantidade);
  }
  const origem = cat.origens[r.origemId];
  if (origem) {
    const ben = beneficiosOrigem(origem);
    r.origemBeneficios = dentro(r.origemBeneficios, ben.map((b) => b.chave)).slice(0, livre ? undefined : beneficiosDaOrigem(origem));
    const escolhidos: Record<string, string> = {};
    for (const b of marcadosDaOrigem(r, origem)) {
      const chave = b.tipo === 'escolhaPericia' || b.tipo === 'escolhaPoder' ? b.chave : '';
      const v = chave ? r.origemEscolhas[chave] : '';
      if (!v) continue;
      const ok = b.tipo === 'escolhaPericia' ? cat.pericias.some((p) => p.id === v) && (!b.opcoes || b.opcoes.includes(v)) : naCategoria(cat.poderes[v], b.categoria);
      if (ok) escolhidos[chave] = v;
    }
    // a perícia de classe no lugar da repetida (origem de benefício fixo)
    for (const t of periciasRepetidas({ ...r, origemEscolhas: { ...r.origemEscolhas, ...escolhidos } }, origem, cat)) {
      const v = r.origemEscolhas[t.chave];
      if (v && t.opcoes.includes(v)) escolhidos[t.chave] = v;
    }
    r.origemEscolhas = escolhidos;
    for (const it of itensDaOrigem(origem, cat)) {
      if (it.tipo !== 'arma') continue;
      const id = r.origemArmas[String(it.indice)];
      if (id && !armasParaItemOrigem(it, cat).some((a) => a.id === id)) delete r.origemArmas[String(it.indice)];
    }
  }
  const int = an.d.atributos.int.total;
  const maxExtras = Math.max(0, int);
  const extras = dentro(r.periciasExtras, cat.pericias.map((p) => p.id));
  if (!livre && extras.length > maxExtras) {
    r.periciasExtras = extras.slice(0, maxExtras);
    av.push(`Inteligência ${int}: ${maxExtras === 0 ? 'não há' : `só há ${maxExtras}`} perícia(s) extra(s); as marcadas a mais foram removidas.`);
  } else r.periciasExtras = extras;

  const deus = cat.deuses[r.divindadeId];
  if (r.divindadeId && !deus?.faltando && (!deus || (!livre && motivoDeusProibido(deus, r, cat)))) {
    av.push(`${deus?.nome ?? 'A divindade'} não é permitida com esta raça e classe: a divindade foi removida.`);
    r.divindadeId = '';
    r.poderesConcedidos = [];
  } else if (deus && !deus.faltando) {
    const n = qtdConcedidos(r.classeId, deus, cat);
    const ok = dentro(r.poderesConcedidos, deus.poderes_concedidos);
    if (!livre && ok.length > n) av.push('Poderes concedidos reduzidos ao número permitido.');
    r.poderesConcedidos = livre ? ok : ok.slice(0, n);
  } else if (!r.divindadeId) r.poderesConcedidos = [];

  if (!classe?.magias) {
    if (r.magiasIds.length || r.escolasMagia.length) av.push('A classe não conjura magias: as magias e escolas foram limpas.');
    r.magiasIds = [];
    r.escolasMagia = [];
  } else {
    if (!escolheEscolas(classe)) r.escolasMagia = [];
    else r.escolasMagia = dentro(r.escolasMagia, escolasDeMagia(cat).length ? escolasDeMagia(cat) : r.escolasMagia).slice(0, livre ? undefined : 3);
    if (Object.keys(cat.magias).length) {
      const permitidas = magiasPermitidas(r.classeId, livre ? null : r.escolasMagia, cat, 1, an.ficha).map((m) => m.id);
      const antes = r.magiasIds.length;
      r.magiasIds = dentro(r.magiasIds, permitidas).slice(0, livre ? undefined : (an.d.magiasInfo.conhecidas ?? 0));
      if (r.magiasIds.length < antes) av.push('Algumas magias saíram da lista (escolas ou limite de magias conhecidas).');
    }
  }

  if (r.armaSimples && cat.armas[r.armaSimples]?.proficiencia !== 'simples') r.armaSimples = '';
  if (r.armaMarcial && (!proficienteMarcial(r, cat) || cat.armas[r.armaMarcial]?.proficiencia !== 'marcial')) r.armaMarcial = '';
  const disp = armadurasIniciais(r, cat);
  if (r.armadura && !disp.includes(r.armadura)) {
    av.push('A armadura inicial não vale para a classe escolhida e foi removida.');
    r.armadura = '';
  }
  for (const colecao of ['itens', 'armas', 'armaduras'] as const) {
    for (const [id, q] of Object.entries(r.compras[colecao])) if (!cat[colecao][id] || !(q > 0)) delete r.compras[colecao][id];
  }
  if (!livre && dinheiroRestante(r, cat) < 0) {
    r.compras = { itens: {}, armas: {}, armaduras: {} };
    av.push('O orçamento diminuiu: as compras do mercado foram limpas.');
  }
  return av;
}

// ---------- histórico de origem ----------

const listar = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`);

/** De onde veio cada escolha (gravado na ficha; a subida de nível vai acrescentar novas entradas). */
export function historicoDoRascunho(r: Rascunho, cat: Catalogo, ficha: Ficha = fichaDoRascunho(r, cat)): RegistroOrigem[] {
  const h: RegistroOrigem[] = [];
  const add = (fonte: string, escolha: string) => h.push({ nivel: 1, fonte, escolha });
  const nomePericia = (id: string) => cat.pericias.find((p) => p.id === id)?.nome ?? id;
  const nomePoder = (id: string) => cat.poderes[id]?.nome ?? cat.classes[r.classeId]?.poderes.find((p) => p.id === id)?.nome ?? poderDeOrigem(id, cat.origens[r.origemId], cat)?.nome ?? id;
  const raca = cat.racas[r.racaId];
  const classe = cat.classes[r.classeId];
  const origem = cat.origens[r.origemId];
  const deus = cat.deuses[r.divindadeId];
  if (raca) {
    const fonte = `Raça: ${raca.nome}`;
    if (r.racaAtributos.length) add(fonte, `Atributos à escolha: ${listar(r.racaAtributos.map((a) => NOME_ATRIBUTO[a]))}`);
    for (const { k, e } of escolhasDaRaca(raca)) {
      const marcadas = (r.racaEscolhas[k] ?? []).map((i) => (e.opcoes as { rotulo: string }[])[i]?.rotulo).filter(Boolean);
      if (marcadas.length) add(fonte, `${k === '_raca' ? raca.nome : (raca.habilidades.find((x) => x.id === k)?.nome ?? k)} → ${listar(marcadas as string[])}`);
    }
    const versatil = raca.habilidades.find((x) => x.id === 'versatil');
    const habPericia = (raca.habilidades.find((x) => (x.efeitos ?? []).some((e) => e.tipo === 'pericia_escolha'))?.nome ?? 'Perícias da raça');
    if (r.racaPericias.length) add(fonte, `${versatil ? versatil.nome : habPericia} → ${r.racaPericias.length > 1 ? 'perícias' : 'perícia'} ${listar(r.racaPericias.map(nomePericia))}`);
    if (r.racaPoderes.length) add(fonte, `${versatil && r.versatilTroca ? versatil.nome : 'Poder à escolha'} → poder ${listar(r.racaPoderes.map(nomePoder))}`);
  }
  if (classe) {
    const fonte = `Classe: ${classe.nome}`;
    const fixas = classe.pericias.fixas.filter((x): x is string => typeof x === 'string');
    const treinadas = [...fixas, ...r.classePericiaOu, ...r.classePericias].map(nomePericia);
    if (treinadas.length) add(fonte, `Perícias de classe → ${listar(treinadas)}`);
    if (temCaminhoArcanista(classe)) add(fonte, `Caminho do arcanista → ${capitalizar(r.caminhoArcanista)}`);
    if (r.escolasMagia.length) add(fonte, `Escolas de magia → ${listar(r.escolasMagia)}`);
    if (r.magiasIds.length) add(fonte, `Magias de 1º círculo → ${listar(r.magiasIds.map((id) => cat.magias[id]?.nome ?? id))}`);
  }
  add('Atributos', r.metodo === 'pontos' ? `Compra de pontos (${PONTOS_TOTAIS}): ${ATRIBUTOS.map((a) => `${NOME_ATRIBUTO[a].slice(0, 3)} ${r.pontos[a]}`).join(', ')}` : `Rolagem 4d6: ${ATRIBUTOS.map((a) => `${NOME_ATRIBUTO[a].slice(0, 3)} ${ficha.atributosBase[a]}`).join(', ')}`);
  if (origem) {
    const fonte = `Origem: ${origem.nome}`;
    for (const b of marcadosDaOrigem(r, origem)) {
      if (b.tipo === 'pericia') add(fonte, `perícia ${nomePericia(b.id ?? '')}${b.especializacao ? ` (${b.especializacao})` : ''}`);
      else if (b.tipo === 'poder') add(fonte, `poder ${nomePoder(b.id ?? '')}`);
      else if (b.tipo === 'escolhaPericia') add(fonte, `perícia ${nomePericia(r.origemEscolhas[b.chave] ?? '')}`);
      else add(fonte, `poder ${nomePoder(r.origemEscolhas[b.chave] ?? '')} (${b.categoria})`);
    }
    const itens = [...itensDaOrigem(origem, cat).filter((i) => i.tipo === 'catalogo').map((i) => i.texto), ...r.origemItens.map((i) => i.nome).filter(Boolean)];
    if (itens.length) add(fonte, `itens → ${listar(itens)}`);
    for (const it of itensDaOrigem(origem, cat)) if (it.tipo === 'arma' && r.origemArmas[String(it.indice)]) add(fonte, `arma → ${cat.armas[r.origemArmas[String(it.indice)]]?.nome ?? ''}`);
  }
  if (r.periciasExtras.length) add('Inteligência', `perícias extras → ${listar(r.periciasExtras.map(nomePericia))}`);
  if (deus) {
    const fonte = `Divindade: ${deus.nome}`;
    if (r.poderesConcedidos.length) add(fonte, `${r.poderesConcedidos.length > 1 ? 'poderes concedidos' : 'poder concedido'} → ${listar(r.poderesConcedidos.map(nomePoder))}`);
    else add(fonte, 'devoto');
  }
  const equip: string[] = [];
  if (cat.armas[r.armaSimples]) equip.push(cat.armas[r.armaSimples].nome);
  if (r.armaMarcial && cat.armas[r.armaMarcial]) equip.push(cat.armas[r.armaMarcial].nome);
  if (r.armadura && cat.armaduras[r.armadura]) equip.push(cat.armaduras[r.armadura].nome);
  if (equip.length) add('Equipamento inicial', listar(equip));
  const compras = (['itens', 'armas', 'armaduras'] as const).flatMap((c) => Object.entries(r.compras[c]).map(([id, q]) => `${cat[c][id]?.nome ?? id}${q > 1 ? ` x${q}` : ''}`));
  if (compras.length) add('Compras iniciais', listar(compras));
  void ficha;
  return h;
}

/** Ficha final do assistente: a ficha montada + o histórico de origem. */
export function fichaFinal(r: Rascunho, cat: Catalogo): Ficha {
  const f = fichaDoRascunho(r, cat);
  f.historico = historicoDoRascunho(r, cat, f);
  // a ficha criada pelo assistente passa a subir de nível pelo assistente de nível (soma dos níveis por classe)
  if (f.classeId) f.niveisClasse = [{ classe: f.classeId, nivel: 1 }];
  return f;
}
