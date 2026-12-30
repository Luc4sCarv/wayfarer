import { classeBaseId, temCaminhoArcanista } from './classes';
// O `Mod` de um poder, condições que implicam outras e pré-requisitos.
// Os números dos poderes estão nos JSONs (`efeitos`); quem lê é motorEfeitos.ts.
import { semAcento } from './formato';
import type { AtributoId, Catalogo, Parcela, Prereq } from './tipos';

export interface Mod {
  pv?: number;
  pm?: number;
  defesa?: number;
  deslocamento?: number;
  /** bônus por perícia (id) */
  pericias?: Record<string, number>;
  /** rolagens de dano (todas as armas) */
  dano?: number;
  /** dano só com armas de fogo */
  danoFogo?: number;
  /** testes de ataque */
  ataque?: number;
  /** proficiências concedidas (chaves como em classe.proficiencias) */
  profs?: string[];
  /** quanto de cada número vem de um atributo (chave: 'pv', 'pm', 'defesa', 'dano' ou 'pericia:<id>') */
  porAtributo?: Record<string, NonNullable<Parcela['de']>>;
}

// ---------- Condições (condicoes.json) ----------

/** Condições que implicam outras (texto das descrições em condicoes.json). */
export const IMPLICA: Record<string, string[]> = {
  agarrado: ['desprevenido', 'imovel'],
  atordoado: ['desprevenido'],
  cego: ['desprevenido', 'lento'],
  enredado: ['lento', 'vulneravel'],
  exausto: ['debilitado', 'lento', 'vulneravel'],
  fatigado: ['fraco', 'vulneravel'],
  indefeso: ['desprevenido'],
  inconsciente: ['indefeso'],
  petrificado: ['inconsciente'],
  paralisado: ['imovel', 'indefeso'],
  surpreendido: ['desprevenido'],
};

/** O que cada condição muda na conta está em condicoesConta.ts. */

// ---------- Pré-requisitos ----------

export interface CtxPrereq {
  circuloMax?: number;
  outrosPoderesDistincao?: number;
  nivel: number;
  nivelClasse: (classeId: string) => number;
  classeId: string;
  /** todas as classes do personagem (multiclasse); ausente = só classeId */
  classeIds?: string[];
  attr: (a: AtributoId) => number;
  /** a raça e o que ela conta como (`conta_como`), para o pré-requisito `raca` */
  racas?: string[];
  /** a raça dá uma arma natural (pré-requisito `arma_natural_raca`) */
  armaNaturalDeRaca?: boolean;
  /** ids de poderes possuídos (gerais + classe + origem + raça) */
  poderes: Set<string>;
  /** nomes normalizados dos poderes possuídos */
  nomesPoderes: Set<string>;
  periciasTreinadas: Set<string>;
  divindadeId: string;
  /** possui a habilidade Magias */
  temMagias: boolean;
  caminhoArcanista: string;
  poderesTormenta: number;
  /** o que a pessoa escolheu dentro de habilidades (só com as classes na conta) */
  escolhas?: Record<string, string[]>;
}

const ATRIBUTO_POR_NOME: Record<string, AtributoId> = {
  forca: 'for', destreza: 'des', constituicao: 'con', inteligencia: 'int', sabedoria: 'sab', carisma: 'car',
  for: 'for', des: 'des', con: 'con', int: 'int', sab: 'sab', car: 'car',
};

const norm = (s: string) => semAcento(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Avalia um átomo do texto de pré-requisito; retorna descrição do que falta ('' se cumprido). */
function atomo(a: string, c: CtxPrereq, cat: Catalogo): string {
  let t = a.trim();
  let nega = false;
  if (/^n[ãa]o /i.test(t)) {
    nega = true;
    t = t.replace(/^n[ãa]o /i, '');
  }
  const [kw, ...resto] = t.split(/\s+/);
  const arg = resto.join(' ');
  let ok = true;
  let desc = t;
  switch (kw) {
    case 'ATRIBUTO': {
      const m = /^(\S+)\s+(-?\d+)$/.exec(arg);
      if (m) {
        const at = ATRIBUTO_POR_NOME[norm(m[1])];
        ok = at ? c.attr(at) >= Number(m[2]) : true;
        desc = `${m[1]} ${m[2]}`;
      }
      break;
    }
    case 'CIRCULO':
      ok = (c.circuloMax ?? 0) >= Number(arg);
      desc = 'magias de ' + arg + 'º círculo';
      break;
    case 'PODERES_DISTINCAO':
      ok = (c.outrosPoderesDistincao ?? 0) >= Number(arg);
      desc = arg + ' outro(s) poder(es) da distinção';
      break;
    case 'NIVEL':
      ok = c.nivel >= Number(arg);
      desc = `nível ${arg}`;
      break;
    case 'PODER': {
      const id = norm(arg);
      ok = c.poderes.has(id) || c.nomesPoderes.has(id);
      desc = `poder ${arg}`;
      break;
    }
    case 'PERICIA': {
      if (!arg) break; // "PERICIA" sem nome: o JSON não diz qual (tratado como cumprido)
      const p = cat.pericias.find((x) => norm(x.nome) === norm(arg));
      ok = p ? c.periciasTreinadas.has(p.id) : true;
      desc = `treinado em ${arg}`;
      break;
    }
    case 'DEVOTO':
      ok = c.divindadeId === norm(arg);
      desc = `devoto de ${arg}`;
      break;
    case 'CLASSE':
      ok = (c.classeIds ?? [c.classeId]).some((id) => id === norm(arg) || classeBaseId(id, cat) === norm(arg));
      desc = `classe ${arg}`;
      break;
    case 'HABILIDADE':
      ok = /^magias$/i.test(arg) ? c.temMagias : true;
      desc = `habilidade ${arg}`;
      break;
    default:
      return ''; // PROFICIENCIA, PODER_TORMENTA, TEXT...: não checado
  }
  if (nega) ok = !ok;
  return ok ? '' : (nega ? 'não ter ' : '') + desc;
}

/** Texto "(A + B) OU (C)" -> lista do que falta na melhor alternativa ([] = cumprido). */
export function checarTexto(texto: string, c: CtxPrereq, cat: Catalogo): string[] {
  if (/^Caminho do Arcanista:/i.test(texto)) {
    const alvo = norm(texto.split(':')[1] ?? '');
    return (c.classeIds ?? [c.classeId]).some((id) => temCaminhoArcanista(cat.classes[id] ?? { id })) && c.caminhoArcanista === alvo ? [] : [`Caminho do Arcanista: ${alvo}`];
  }
  if (/^Conhece a magia/i.test(texto)) return []; // não checado
  if (/^Caminho do Cavaleiro:/i.test(texto)) {
    const alvo = norm(texto.split(':')[1] ?? '');
    return !c.escolhas || c.escolhas['caminho-do-cavaleiro']?.[0] === alvo ? [] : [`Caminho do Cavaleiro: ${alvo}`];
  }
  if (/^Devoto de um deus maior$/i.test(texto)) return c.divindadeId && c.divindadeId !== 'panteao' && !cat.deuses[c.divindadeId]?.status_divino ? [] : ['devoto de um deus maior'];
  const alternativas = texto.split(/\)\s*OU\s*\(/).map((x) => x.replace(/^\(|\)$/g, ''));
  let melhor: string[] | null = null;
  for (const alt of alternativas) {
    const falta = alt
      .split(/\s\+\s/)
      .map((a) => atomo(a, c, cat))
      .filter(Boolean);
    if (falta.length === 0) return [];
    if (!melhor || falta.length < melhor.length) melhor = falta;
  }
  return melhor ?? [];
}

function checarEstruturado(p: Prereq, c: CtxPrereq, cat: Catalogo): string[] {
  switch (p.tipo) {
    case 'atributo':
      return c.attr(p.atributo as AtributoId) >= (p.valor ?? 0) ? [] : [`${p.atributo} ${p.valor}`];
    case 'nivel_classe':
      return c.nivelClasse(p.classe ?? '') >= (p.valor ?? 0) ? [] : [`${p.classe} nível ${p.valor}`];
    case 'poder':
      return c.poderes.has(p.poder ?? '') ? [] : [`poder ${p.poder}`];
    case 'pericia_treinada':
      return c.periciasTreinadas.has(p.pericia ?? '') ? [] : [`treinado em ${p.pericia}`];
    case 'raca':
      return !c.racas || (p.racas ?? []).some((r) => c.racas!.includes(r)) ? [] : [`ser ${(p.racas ?? []).map((r) => cat.racas[r]?.nome ?? r).join(' ou ')}`];
    case 'arma_natural_raca':
      return c.armaNaturalDeRaca === false ? ['arma natural de raça'] : [];
    case 'texto':
      return checarTexto(p.texto ?? '', c, cat);
    case 'ou': {
      let melhor: string[] | null = null;
      for (const grupo of p.opcoes ?? []) {
        const falta = grupo.flatMap((x) => checarEstruturado(x, c, cat));
        if (falta.length === 0) return [];
        if (!melhor || falta.length < melhor.length) melhor = falta;
      }
      return melhor ?? [];
    }
    default:
      return [];
  }
}

export function checarPrerequisitos(prereqs: Prereq[], c: CtxPrereq, cat: Catalogo): string[] {
  return prereqs.flatMap((p) => checarEstruturado(p, c, cat));
}

export const normalizar = norm;

/** A raça e o que ela conta como sendo (Meio-Elfo também é elfo). */
export const racasDe = (racaId: string, cat: Catalogo): string[] => (racaId ? [racaId, ...(cat.racas[racaId]?.conta_como ?? [])] : []);
