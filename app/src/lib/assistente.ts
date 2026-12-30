// Persistência do rascunho do assistente de criação (um rascunho por vez, em localStorage).
// A leitura valida e completa cada campo: JSON antigo, truncado ou adulterado nunca derruba o app.
import { doSistema } from './sistemaAtivo';
import { PASSOS_TODOS, rascunhoNovo, type Metodo, type PassoId, type Rascunho, type Rolagem } from './regras/criacao';
import { ATRIBUTOS, type AtributoId } from './regras/tipos';
import { escolhaComplicacaoDe, fichaDeJson, retratoValido } from './regras/ficha';
import { temaDe } from './fichaUi';

export const CH_ASSISTENTE = doSistema('wayfarer-assistente-v1');

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const str = (v: unknown, pad = ''): string => (typeof v === 'string' ? v : pad);
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const inteiro = (v: unknown, pad: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.trunc(v) : pad);
const atrs = (v: unknown): AtributoId[] => strs(v).filter((a): a is AtributoId => (ATRIBUTOS as string[]).includes(a));

function rolagemDe(v: unknown): Rolagem | null {
  const o = obj(v);
  if (!Array.isArray(o.dados) || o.dados.length !== 6) return null;
  const dados = o.dados.map((d) => (Array.isArray(d) && d.length === 4 && d.every((x) => Number.isInteger(x) && x >= 1 && x <= 6) ? (d as number[]) : null));
  if (dados.some((d) => d === null)) return null;
  const at = obj(o.atribuicao);
  const atribuicao = Object.fromEntries(ATRIBUTOS.map((a) => [a, Number.isInteger(at[a]) && (at[a] as number) >= 0 && (at[a] as number) <= 5 ? (at[a] as number) : null])) as Record<AtributoId, number | null>;
  return { dados: dados as number[][], refeitos: Math.max(0, inteiro(o.refeitos, 0)), atribuicao };
}

function mapaNum(v: unknown, filtroPositivo = false): Record<string, number> {
  const r: Record<string, number> = {};
  for (const [k, x] of Object.entries(obj(v))) if (typeof x === 'number' && Number.isFinite(x) && (!filtroPositivo || x > 0)) r[k] = Math.trunc(x);
  return r;
}

/** Lê um rascunho salvo. Devolve null se o texto não for um rascunho. */
export function rascunhoDeJson(texto: string | null | undefined): Rascunho | null {
  if (!texto) return null;
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto);
  } catch {
    return null;
  }
  const o = obj(bruto);
  if (o.versao !== 1 || typeof o.fichaId !== 'string' || !o.fichaId) return null;
  const base = rascunhoNovo(o.fichaId, new Date(str(o.criadoEm) || Date.now()));
  const passo = PASSOS_TODOS.find((p) => p.id === o.passo)?.id ?? 'raca';
  const pontos = obj(o.pontos);
  const compras = obj(o.compras);
  const r: Rascunho = {
    ...base,
    criadoEm: Number.isNaN(Date.parse(str(o.criadoEm))) ? base.criadoEm : str(o.criadoEm),
    passo: passo as PassoId,
    alcancado: Math.min(PASSOS_TODOS.length - 1, Math.max(0, inteiro(o.alcancado, 0))),
    aleatorio: o.aleatorio === true,
    racaId: str(o.racaId),
    racaAtributos: atrs(o.racaAtributos),
    racaEscolhas: Object.fromEntries(Object.entries(obj(o.racaEscolhas)).map(([k, v]) => [k, (Array.isArray(v) ? v : []).filter((x): x is number => Number.isInteger(x))])),
    racaPericias: strs(o.racaPericias),
    racaPoderes: strs(o.racaPoderes),
    versatilTroca: o.versatilTroca === true,
    ...(Object.keys(obj(o.escolhasPoder)).length ? { escolhasPoder: Object.fromEntries(Object.entries(obj(o.escolhasPoder)).map(([k, v]) => [k, strs(v)])) } : {}),
    classeId: str(o.classeId),
    caminhoArcanista: (['bruxo', 'mago', 'feiticeiro'] as const).find((c) => c === o.caminhoArcanista) ?? 'mago',
    metodo: (o.metodo === 'rolagem' ? 'rolagem' : 'pontos') as Metodo,
    pontos: Object.fromEntries(ATRIBUTOS.map((a) => [a, inteiro(pontos[a], 0)])) as Record<AtributoId, number>,
    rolagem: rolagemDe(o.rolagem),
    origemId: str(o.origemId),
    origemBeneficios: strs(o.origemBeneficios),
    origemEscolhas: Object.fromEntries(Object.entries(obj(o.origemEscolhas)).filter(([, v]) => typeof v === 'string')) as Record<string, string>,
    origemItens: (Array.isArray(o.origemItens) ? o.origemItens : [])
      .map((i) => obj(i))
      .filter((i) => typeof i.nome === 'string')
      .map((i) => ({ nome: i.nome as string, quantidade: Math.max(1, inteiro(i.quantidade, 1)), espacos: typeof i.espacos === 'number' && i.espacos >= 0 ? i.espacos : 1 })),
    origemArmas: Object.fromEntries(Object.entries(obj(o.origemArmas)).filter(([, v]) => typeof v === 'string')) as Record<string, string>,
    classePericiaOu: strs(o.classePericiaOu),
    classePericias: strs(o.classePericias),
    periciasExtras: strs(o.periciasExtras),
    divindadeId: str(o.divindadeId),
    poderesConcedidos: strs(o.poderesConcedidos),
    armaSimples: str(o.armaSimples),
    armaMarcial: str(o.armaMarcial),
    armadura: str(o.armadura),
    dinheiroInicial: typeof o.dinheiroInicial === 'number' && Number.isFinite(o.dinheiroInicial) ? o.dinheiroInicial : null,
    dinheiroOrigem: typeof o.dinheiroOrigem === 'number' && Number.isFinite(o.dinheiroOrigem) ? o.dinheiroOrigem : null,
    compras: { itens: mapaNum(compras.itens, true), armas: mapaNum(compras.armas, true), armaduras: mapaNum(compras.armaduras, true) },
    escolasMagia: strs(o.escolasMagia),
    magiasIds: strs(o.magiasIds),
    nome: str(o.nome),
    jogador: str(o.jogador),
    aparencia: str(o.aparencia),
    historia: str(o.historia),
    tema: temaDe(o.tema),
    nivel: Math.min(20, Math.max(1, inteiro(o.nivel, 1))),
  };
  const complicacao = escolhaComplicacaoDe(o.complicacao);
  if (complicacao) r.complicacao = complicacao;
  if (o.evolucao && typeof o.evolucao === 'object') {
    try {
      r.evolucao = fichaDeJson(JSON.stringify(o.evolucao));
    } catch {
      /* ficha em evolução ilegível: volta ao resumo */
    }
  }
  if (retratoValido(o.retrato)) r.retrato = o.retrato;
  return r;
}

export const rascunhoParaJson = (r: Rascunho) => JSON.stringify(r);

export function carregarRascunho(): Rascunho | null {
  try {
    return rascunhoDeJson(localStorage.getItem(CH_ASSISTENTE));
  } catch {
    return null;
  }
}

/** false se não coube (cota do localStorage). */
export function salvarRascunho(r: Rascunho): boolean {
  try {
    localStorage.setItem(CH_ASSISTENTE, rascunhoParaJson(r));
    return true;
  } catch {
    return false;
  }
}

export function apagarRascunho(): void {
  try {
    localStorage.removeItem(CH_ASSISTENTE);
  } catch {
    /* ignora */
  }
}
