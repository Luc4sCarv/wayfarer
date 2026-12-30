// Lê os `efeitos` dos JSONs (formato: docs/dados/esquema-efeitos.md). TypeScript puro.
import type { Mod } from './efeitos';
import type { AtributoId, Catalogo, Efeito, Parcela } from './tipos';

/** Valor que sobe com o nível: base + floor(x / cada) * vezes + degrau(x) + atributo. */
export interface Formula {
  base?: number;
  por?: 'nivel' | 'nivel_classe' | 'outros_tormenta' | 'tormenta' | 'poderes_distincao' | 'outros_poderes_distincao';
  /** abaixo deste x não vale nada */
  desde?: number;
  cada?: number;
  vezes?: number;
  /** somado a x antes de dividir por `cada` ("a cada nível ímpar") */
  x_mais?: number;
  /** o resultado não passa disto */
  teto?: number;
  /** vale o da maior chave menor ou igual a x */
  degraus?: Record<string, number>;
  atributo?: AtributoId;
  /** limites da parte do atributo */
  min?: number;
  max?: number | 'nivel' | 'nivel_classe';
}

export interface CtxMotor {
  nivel: number;
  nivelClasse: number;
  attr: (a: AtributoId) => number;
  /** o atributo sem os bônus temporários (Especialista, linha 24146) */
  attrFixo?: (a: AtributoId) => number;
  pesada: boolean;
  poderesTormenta: number;
  poderesDistincao?: number;
  outrosPoderesDistincao?: number;
  devoto?: boolean;
  /** ids das classes do personagem */
  classes?: readonly string[];
  raca?: string;
  deus?: string;
  treinado?: (pericia: string) => boolean;
  /** maior círculo de magia arcana (Robe do arquimago) */
  circuloArcano?: number;
}

export function valorDe(v: unknown, c: CtxMotor): number {
  if (typeof v === 'number') return v;
  if (!v || typeof v !== 'object') return 0;
  const f = v as Formula;
  const escala = {
    nivel: c.nivel,
    nivel_classe: c.nivelClasse,
    tormenta: c.poderesTormenta,
    outros_tormenta: Math.max(0, c.poderesTormenta - 1),
    poderes_distincao: c.poderesDistincao ?? 0,
    outros_poderes_distincao: c.outrosPoderesDistincao ?? 0,
  };
  const x = escala[f.por ?? 'nivel_classe'] ?? c.nivelClasse;
  if (f.desde !== undefined && x < f.desde) return 0;
  let n = f.base ?? 0;
  if (f.cada) n += Math.floor((x + (f.x_mais ?? 0)) / f.cada) * (f.vezes ?? 1);
  if (f.degraus) {
    const chaves = Object.keys(f.degraus).map(Number).filter((k) => k <= x);
    if (chaves.length) n += f.degraus[String(Math.max(...chaves))];
  }
  if (f.atributo) {
    let a = c.attr(f.atributo);
    if (f.min !== undefined) a = Math.max(f.min, a);
    if (f.max !== undefined) a = Math.min(a, f.max === 'nivel' ? c.nivel : f.max === 'nivel_classe' ? c.nivelClasse : f.max);
    n += a;
  }
  return f.teto !== undefined ? Math.min(f.teto, n) : n;
}

/** A parte de um valor que vem do atributo da fórmula ("nível + Con": a Con). `acumula`: o livro manda somar. */
export function parteDoAtributo(e: Efeito, c: CtxMotor, valor: number): Parcela['de'] | undefined {
  const f = e.valor as Formula | number | undefined;
  if (!f || typeof f !== 'object' || !f.atributo || e.acumula) return undefined;
  const parte = valor - valorDe({ ...f, atributo: undefined, teto: undefined }, c);
  return parte > 0 ? { atributo: f.atributo as AtributoId, parte } : undefined;
}

export function requerOk(requer: unknown, c: CtxMotor): boolean {
  switch (requer) {
    case undefined:
      return true;
    case 'armadura_pesada':
      return c.pesada;
    case 'sem_armadura_pesada':
      return !c.pesada;
    case 'devoto':
      return !!c.devoto;
    case 'arcanista':
    case 'bardo':
    case 'paladino':
      return !!c.classes?.includes(requer);
    case 'anao':
      return c.raca === requer;
    default:
      if (typeof requer !== 'string') return false;
      if (requer.startsWith('devoto:')) return c.deus === requer.slice(7);
      if (requer.startsWith('treinado:')) return !!c.treinado?.(requer.slice(9));
      return false;
  }
}

/** O `Mod` da ficha a partir dos efeitos de um poder ou habilidade (só os que valem sempre). */
export function modDeEfeitos(efeitos: readonly Efeito[], c: CtxMotor): Mod {
  const m: Mod = {};
  const soma = (k: 'pv' | 'pm' | 'defesa' | 'deslocamento' | 'dano' | 'danoFogo' | 'ataque', v: number) => {
    if (v) m[k] = (m[k] ?? 0) + v;
  };
  const pericia = (id: string, v: number) => {
    if (v) (m.pericias ??= {})[id] = (m.pericias[id] ?? 0) + v;
  };
  const CAMPO: Record<string, 'pv' | 'pm' | 'defesa' | 'deslocamento' | 'dano' | 'danoFogo' | 'ataque'> = {
    pv_bonus: 'pv', pm_bonus: 'pm', defesa: 'defesa', deslocamento_bonus: 'deslocamento', dano: 'dano', dano_fogo: 'danoFogo', ataque: 'ataque',
  };
  for (const e of efeitos) {
    // os da F2b e das classes são contados por poderesConta.ts (só nas fichas que aceitaram)
    if (e.quando || e.regra === 'f2b' || e.regra === 'classes' || !requerOk(e.requer, c)) continue;
    const chave = CAMPO[e.tipo] ?? (e.tipo === 'pericia_bonus' && typeof e.pericia === 'string' ? `pericia:${e.pericia}` : '');
    const de = chave ? parteDoAtributo(e, c, valorDe(e.valor, c)) : undefined;
    if (de) (m.porAtributo ??= {})[chave] ??= de;
    if (CAMPO[e.tipo]) soma(CAMPO[e.tipo], valorDe(e.valor, c));
    else if (e.tipo === 'pericia_bonus' && typeof e.pericia === 'string') pericia(e.pericia, valorDe(e.valor, c));
    else if (e.tipo === 'resistencia') for (const t of e.teste === 'todas' ? ['fortitude', 'reflexos', 'vontade'] : [String(e.teste)]) pericia(t, valorDe(e.valor, c));
    else if (e.tipo === 'proficiencia' && typeof e.grupo === 'string') (m.profs ??= []).push(e.grupo);
  }
  return m;
}

/** Efeitos de um poder pelo id: gerais ou de qualquer classe. */
export function efeitosDoPoder(cat: Catalogo, id: string): readonly Efeito[] {
  const geral = cat.poderes[id]?.efeitos;
  if (geral?.length) return geral;
  for (const c of Object.values(cat.classes)) {
    const p = c.poderes.find((x) => x.id === id);
    if (p?.efeitos?.length) return p.efeitos;
  }
  return [];
}
