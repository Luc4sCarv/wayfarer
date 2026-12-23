// Efeitos numéricos que os JSONs não codificam (efeitos: []), escritos à mão a partir do texto do livro.
// Tudo que não está aqui permanece como texto na ficha.
import { semAcento } from './formato';
import type { AtributoId, Catalogo, Prereq } from './tipos';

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
}

export interface CtxEfeito {
  nivel: number;
  /** nível na classe da habilidade/poder (= nível do personagem numa ficha de uma classe só) */
  nivelClasse: number;
  attr: (a: AtributoId) => number;
  pesada: boolean;
  /** quantos poderes da Tormenta o personagem possui */
  poderesTormenta: number;
}

const tormenta = (c: CtxEfeito) => 1 + Math.floor(Math.max(0, c.poderesTormenta - 1) / 2);

/** Poderes e habilidades (por id). O texto-fonte está no campo `descricao` do JSON respectivo. */
export const EFEITOS: Record<string, (c: CtxEfeito) => Mod> = {
  // --- poderes gerais (poderes.json) ---
  vitalidade: (c) => ({ pv: c.nivel, pericias: { fortitude: 2 } }), // +1 PV/nível e +2 Fortitude
  esquiva: () => ({ defesa: 2, pericias: { reflexos: 2 } }),
  atletico: () => ({ pericias: { atletismo: 2 }, deslocamento: 3 }),
  'vontade-de-ferro': (c) => ({ pm: Math.floor(c.nivel / 2), pericias: { vontade: 2 } }), // +1 PM por 2 níveis
  investigador: (c) => ({ pericias: { investigacao: 2, intuicao: c.attr('int') } }), // + Int em Intuição
  'sentidos-agucados': () => ({ pericias: { percepcao: 2 } }),
  'saque-rapido': () => ({ pericias: { iniciativa: 2 } }),
  encouracado: (c) => (c.pesada ? { defesa: 2 } : {}),
  inexpugnavel: (c) => (c.pesada ? { pericias: { fortitude: 2, reflexos: 2, vontade: 2 } } : {}),
  // --- poderes da Tormenta (bônus +1 e +1 a cada 2 outros poderes da Tormenta) ---
  antenas: (c) => ({ pericias: { iniciativa: tormenta(c), percepcao: tormenta(c), vontade: tormenta(c) } }),
  'articulacoes-flexiveis': (c) => ({ pericias: { acrobacia: tormenta(c), furtividade: tormenta(c), reflexos: tormenta(c) } }),
  carapaca: (c) => ({ defesa: tormenta(c) }),
  'maos-membranosas': (c) => ({ pericias: { atletismo: tormenta(c), fortitude: tormenta(c) } }),
  'olhos-vermelhos': (c) => ({ pericias: { intimidacao: tormenta(c) } }),
  // --- poderes de classe (classes/*.json) ---
  'poder-magico': (c) => ({ pm: c.nivelClasse }), // arcanista: +1 PM por nível
  'pele-de-ferro': (c) => (c.pesada ? {} : { defesa: 4 }),
  'furia-da-savana': () => ({ deslocamento: 3 }),
  'pernas-do-mar': () => ({ pericias: { acrobacia: 2, atletismo: 2 } }),
  pistoleiro: () => ({ profs: ['armas_de_fogo'], danoFogo: 2 }),
  'voz-poderosa': () => ({ pericias: { diplomacia: 2, intimidacao: 2 } }),
  'forca-dos-penhascos': () => ({ pericias: { fortitude: 2 } }),
  'liberdade-da-pradaria': () => ({ pericias: { reflexos: 2 } }),
  'tranquilidade-dos-lagos': () => ({ pericias: { vontade: 2 } }),
  gatuno: () => ({ pericias: { atletismo: 2 } }),
  sombra: () => ({ pericias: { furtividade: 2 } }),
  // --- habilidades de classe (progressão pelo nível) ---
  rastreador: () => ({ pericias: { sobrevivencia: 2 } }),
  // Instinto selvagem: +1 dano/Percepção/Reflexos no 3º nível e +1 a cada 6 níveis
  'instinto-selvagem': (c) => {
    const v = c.nivelClasse >= 3 ? 1 + Math.floor((c.nivelClasse - 3) / 6) : 0;
    return { dano: v, pericias: { percepcao: v, reflexos: v } };
  },
  // Esquiva sagaz: +1 Defesa e Reflexos no 3º nível, +1 a cada 4 níveis (não com armadura pesada)
  'esquiva-sagaz': (c) => {
    if (c.nivelClasse < 3 || c.pesada) return {};
    const v = 1 + Math.floor((c.nivelClasse - 3) / 4);
    return { defesa: v, pericias: { reflexos: v } };
  },
  // Casca grossa (lutador): Defesa += Con (limitada pelo nível), +1 a cada 4 níveis a partir do 7º; não com armadura pesada
  'casca-grossa': (c) => {
    if (c.nivelClasse < 3 || c.pesada) return {};
    return { defesa: Math.min(Math.max(0, c.attr('con')), c.nivelClasse) + (c.nivelClasse >= 7 ? Math.floor((c.nivelClasse - 3) / 4) : 0) };
  },
};

/** Ids de poderes da Tormenta (categoria "tormenta" do poderes.json) são contados pelo chamador. */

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
  nivel: number;
  nivelClasse: (classeId: string) => number;
  classeId: string;
  /** todas as classes do personagem (multiclasse); ausente = só classeId */
  classeIds?: string[];
  attr: (a: AtributoId) => number;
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
      ok = (c.classeIds ?? [c.classeId]).includes(norm(arg));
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
    return (c.classeIds ?? [c.classeId]).includes('arcanista') && c.caminhoArcanista === alvo ? [] : [`Caminho do Arcanista: ${alvo}`];
  }
  if (/^Conhece a magia/i.test(texto)) return []; // não checado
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
