// Forma Selvagem do druida (Livro Básico, linhas 22417-22553). TypeScript puro: os números de cada forma e degrau.
import type { AtributoId } from './tipos';

export type FormaId = 'agil' | 'feroz' | 'resistente' | 'sorrateira' | 'veloz';
export const PM_DA_FORMA = [3, 6, 10] as const;
export const NOME_DEGRAU = ['', 'aprimorada', 'superior'] as const;

export interface DegrauDaForma {
  for?: number;
  des?: number;
  defesa?: number;
  rd?: number;
  /** arma natural: dado, margem a mais e se são duas */
  arma: { dano: string; margem?: number; duas?: boolean };
  tamanho?: 'pequeno' | 'minusculo' | 'grande' | 'enorme';
  /** metros a mais no deslocamento */
  desloc?: number;
  /** deslocamentos próprios da forma (um deles, à escolha, quando há mais de um) */
  modos?: { modo: 'terrestre' | 'escalada' | 'natação' | 'voo'; metros: number }[];
}

export const FORMAS: Record<FormaId, { nome: string; degraus: [DegrauDaForma, DegrauDaForma, DegrauDaForma] }> = {
  agil: {
    nome: 'Ágil',
    degraus: [
      { des: 2, arma: { dano: '1d6', margem: 1, duas: true } },
      { des: 4, desloc: 3, arma: { dano: '1d8', margem: 1, duas: true }, tamanho: 'grande' },
      { des: 6, desloc: 6, arma: { dano: '1d10', margem: 1, duas: true }, tamanho: 'grande' },
    ],
  },
  feroz: {
    nome: 'Feroz',
    degraus: [
      { for: 3, defesa: 2, arma: { dano: '1d8' } },
      { for: 5, defesa: 4, arma: { dano: '2d6' }, tamanho: 'grande' },
      { for: 10, defesa: 6, arma: { dano: '4d6' }, tamanho: 'enorme' },
    ],
  },
  resistente: {
    nome: 'Resistente',
    degraus: [
      { defesa: 5, rd: 5, arma: { dano: '1d6' } },
      { for: 3, defesa: 8, rd: 8, arma: { dano: '1d8' }, tamanho: 'grande' },
      { for: 5, defesa: 10, rd: 10, arma: { dano: '2d6' }, tamanho: 'enorme' },
    ],
  },
  sorrateira: {
    nome: 'Sorrateira',
    // as formas melhoradas não repetem a arma no texto: fica a de 1d4
    degraus: [
      { des: 2, arma: { dano: '1d4' }, tamanho: 'pequeno' },
      { des: 4, arma: { dano: '1d4' }, tamanho: 'minusculo' },
      { des: 6, arma: { dano: '1d4' }, tamanho: 'minusculo', modos: [{ modo: 'voo', metros: 18 }] },
    ],
  },
  veloz: {
    nome: 'Veloz',
    degraus: [
      { des: 2, arma: { dano: '1d6' }, modos: [{ modo: 'terrestre', metros: 15 }, { modo: 'escalada', metros: 9 }, { modo: 'natação', metros: 9 }] },
      { des: 4, arma: { dano: '1d6' }, modos: [{ modo: 'terrestre', metros: 18 }, { modo: 'escalada', metros: 12 }, { modo: 'natação', metros: 12 }] },
      { des: 6, arma: { dano: '1d6' }, modos: [{ modo: 'natação', metros: 18 }, { modo: 'voo', metros: 24 }] },
    ],
  },
};

/**
 * Há uma forma ligada agora. Enquanto dura não se empunha nada; o que é vestido continua valendo (22426-22429).
 * Só em ficha que aceitou as classes na conta.
 */
export function naForma(f: { classesNaConta?: boolean; poderesClasse?: unknown; efeitosLigados?: unknown; racaId?: unknown; racaEscolhas?: unknown; escolhasPoder?: unknown }): boolean {
  if (f.classesNaConta !== true || !Array.isArray(f.poderesClasse) || !Array.isArray(f.efeitosLigados)) return false;
  return (
    (f.poderesClasse.some((p) => (p as { id?: unknown } | null)?.id === 'forma-selvagem') || !!formaDaHeranca(f)) &&
    (Object.keys(FORMAS) as FormaId[]).some((id) => (f.efeitosLigados as unknown[]).includes(chaveDaForma(id)))
  );
}

/** Heranças de Arbória e de Chacina (Deuses de Arton, p. 38): posição na lista de heranças e as formas de cada uma. */
const FORMAS_DA_HERANCA: Record<number, FormaId[]> = { 1: ['agil', 'sorrateira', 'veloz'], 2: ['feroz', 'resistente'] };
export function formaDaHeranca(f: { racaId?: unknown; racaEscolhas?: unknown; escolhasPoder?: unknown }): FormaId | null {
  if (f.racaId !== 'suraggel') return null;
  const i = (f.racaEscolhas as Record<string, unknown[]> | undefined)?.['heranca-planar']?.[0];
  const v = (f.escolhasPoder as Record<string, unknown[]> | undefined)?.['heranca-planar:forma']?.[0];
  return FORMAS_DA_HERANCA[Number(i)]?.find((x) => x === v) ?? null;
}

/** "Em forma selvagem, você pode lançar magias e empunhar catalisadores e esotéricos." (Magia Natural, p. 62) */
export const temMagiaNatural = (f: { poderesClasse?: unknown }): boolean => Array.isArray(f.poderesClasse) && f.poderesClasse.some((p) => (p as { id?: unknown } | null)?.id === 'magia-natural');

export const ehForma = (v: string): v is FormaId => Object.hasOwn(FORMAS, v);
export const chaveDaForma = (id: FormaId) => `poder|forma-selvagem|forma-${id}|g:forma-selvagem`;

/** Os degraus que a ficha pode usar (0 = base, 1 = aprimorada, 2 = superior); com o livro, até o limite de PM. */
export function degrausLiberados(possuidos: ReadonlySet<string>, nivel: number, livro: boolean): number[] {
  const tem = [true, possuidos.has('forma-selvagem-aprimorada'), possuidos.has('forma-selvagem-superior')];
  return [0, 1, 2].filter((t) => tem[t] && (t === 0 || !livro || PM_DA_FORMA[t] <= nivel));
}

export interface FormaAtiva {
  id: FormaId;
  tier: number;
  nome: string;
  atributos: Partial<Record<AtributoId, number>>;
  defesa: number;
  rd: number;
  desloc: number;
  tamanho?: DegrauDaForma['tamanho'];
  armas: { nome: string; dano: string; margem: number }[];
  modos: { modo: 'terrestre' | 'escalada' | 'natação' | 'voo'; metros: number }[];
}

/**
 * A forma ligada agora. Forma Primal: um segundo tipo, escolhido; bônus iguais não se acumulam (vale o maior de cada).
 */
export function formaAtiva(
  ligados: ReadonlySet<string>, graus: Record<string, unknown> | undefined, possuidos: ReadonlySet<string>, nivel: number, livro: boolean,
  segunda: string, modo: string,
): FormaAtiva | null {
  if (!possuidos.has('forma-selvagem')) return null;
  const id = (Object.keys(FORMAS) as FormaId[]).find((x) => ligados.has(chaveDaForma(x)));
  if (!id) return null;
  const liberados = degrausLiberados(possuidos, nivel, livro);
  const k = graus?.[chaveDaForma(id)];
  const tier = liberados[typeof k === 'number' && Number.isInteger(k) && k > 0 ? Math.min(k, liberados.length - 1) : 0];
  const tipos: FormaId[] = possuidos.has('forma-primal') && ehForma(segunda) && segunda !== id ? [id, segunda] : [id];
  const ds = tipos.map((t) => ({ t, d: FORMAS[t].degraus[tier] }));
  const maior = (fn: (d: DegrauDaForma) => number | undefined) => Math.max(0, ...ds.map((x) => fn(x.d) ?? 0));
  const atributos: FormaAtiva['atributos'] = {};
  if (maior((d) => d.for)) atributos.for = maior((d) => d.for);
  if (maior((d) => d.des)) atributos.des = maior((d) => d.des);
  const modos = ds.flatMap((x) => {
    const m = x.d.modos;
    if (!m) return [];
    return [m.find((y) => y.modo === modo) ?? m[0]];
  });
  return {
    id, tier,
    nome: `Forma ${tipos.map((t) => FORMAS[t].nome).join(' e ')}${tier ? ` ${NOME_DEGRAU[tier]}` : ''}`,
    atributos,
    defesa: maior((d) => d.defesa),
    rd: maior((d) => d.rd),
    desloc: maior((d) => d.desloc),
    tamanho: ds.map((x) => x.d.tamanho).find(Boolean),
    armas: ds.map((x) => ({
      nome: x.d.arma.duas ? `Garras da forma ${FORMAS[x.t].nome.toLowerCase()} (duas)` : `Arma da forma ${FORMAS[x.t].nome.toLowerCase()}`,
      dano: x.d.arma.dano,
      margem: x.d.arma.margem ?? 0,
    })),
    modos,
  };
}
