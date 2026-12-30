// Dano de combate na ficha do jogador (TS puro). O registro fica NA ficha, gravado junto com o PV: reenvio,
// reconexão ou app reaberto nunca aplicam a mesma ação duas vezes.
import { aplicarDano, devolver, nadaRetirado } from './combate';
import { deDadosAntigos, reconciliar, semQuem, visiveis, type Sustento } from './magias/sustento';
import type { Ficha } from './tipos';

export interface RegistroDano {
  /** id da ação */
  id: string;
  /** dano que entrou */
  final: number;
  /** o jogador mudou o valor da conta */
  ajustado: boolean;
  /** quanto saiu de cada lugar */
  pv: number;
  pvTemp: number;
  desfeito: boolean;
  // ---- magia (combate): o resto do que ela mudou na ficha, para desfazer ----
  pm?: number;
  pmTemp?: number;
  curado?: number;
  /** PV temporários a mais que ela deu */
  pvTempDado?: number;
  /** PM recuperados (Essência de Mana, Dedo de Ente) */
  recuperado?: number;
  /** a unidade de item gasta (catalisador, poção...): desfazer devolve */
  gasto?: ItemGasto;
  /** em que condições a magia deu nesta ficha: é a resposta ao mestre; quem sustenta o quê está em `Ficha.sustentos` */
  condicoes?: string[];
  // só em fichas salvas antes de `sustentos` existir (E6a)
  removidas?: string[];
  removidasMagia?: string[];
  pedidas?: string[];
  agravaMagia?: boolean;
}
export const MAX_REGISTROS_DANO = 100;

/** A linha de `f.itens` de onde sai uma unidade (`magia`: o pergaminho de qual magia). */
export interface ItemGasto {
  item: string;
  magico?: boolean;
  magia?: string;
}

/** Lê o item gasto que veio de fora. */
export function itemGastoDeJson(v: unknown): ItemGasto | undefined {
  const x = v as Partial<ItemGasto> | null;
  if (!x || typeof x !== 'object' || typeof x.item !== 'string' || !/^[\w-]{1,64}$/.test(x.item)) return undefined;
  return { item: x.item, ...(x.magico === true ? { magico: true } : {}), ...(typeof x.magia === 'string' && /^[\w-]{1,64}$/.test(x.magia) ? { magia: x.magia } : {}) };
}

const daLinha = (i: { id: string; magico?: boolean; magia?: string }, g: ItemGasto) => i.id === g.item && !!i.magico === !!g.magico && (g.item !== 'pergaminho' || i.magia === g.magia);

/** Tira (-1) ou devolve (+1) uma unidade; devolve null quando não há o que tirar. */
export function moverItem(f: Ficha, g: ItemGasto, quanto: 1 | -1): Ficha['itens'] | null {
  const i = f.itens.findIndex((x) => daLinha(x, g) && (quanto > 0 || x.quantidade > 0));
  if (i < 0) return quanto > 0 ? [...f.itens, { id: g.item, quantidade: 1, ...(g.magico ? { magico: true } : {}), ...(g.magia ? { magia: g.magia } : {}) }] : null;
  return f.itens.map((x, n) => (n === i ? { ...x, quantidade: x.quantidade + quanto } : x));
}

export function registrosDeJson(v: unknown): RegistroDano[] {
  if (!Array.isArray(v)) return [];
  const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? Math.trunc(x) : 0);
  const ids = (x: unknown) => (Array.isArray(x) ? x.filter((c): c is string => typeof c === 'string').slice(0, 40) : []);
  const magia = (x: Record<string, unknown>) => {
    const r: Partial<RegistroDano> = {};
    for (const k of ['pm', 'pmTemp', 'curado', 'pvTempDado', 'recuperado'] as const) if (n(x[k])) r[k] = n(x[k]);
    const gasto = itemGastoDeJson(x.gasto);
    if (gasto) r.gasto = gasto;
    for (const k of ['condicoes', 'removidas', 'removidasMagia', 'pedidas'] as const) if (ids(x[k]).length) r[k] = ids(x[k]);
    if (x.agravaMagia === true) r.agravaMagia = true;
    return r;
  };
  return v
    .flatMap((x) => (x && typeof x === 'object' && typeof x.id === 'string' && x.id ? [{ id: x.id.slice(0, 64), final: n(x.final), ajustado: x.ajustado === true, pv: n(x.pv), pvTemp: n(x.pvTemp), desfeito: x.desfeito === true, ...magia(x) }] : []))
    .slice(-MAX_REGISTROS_DANO);
}

/** Quem sustenta cada condição da ficha. Ficha salva antes da lista existir: monta pelos registros. */
export function sustentosDaFicha(f: Ficha, agrava: (id: string) => string | undefined): Sustento[] {
  if (f.sustentos) return reconciliar(f.sustentos, f.condicoes);
  const antigos = (f.danosCombate ?? []).map((r) => ({ ...r, quem: r.id, pedidas: r.pedidas ?? r.condicoes ?? [], entraram: r.condicoes ?? [] }));
  return deDadosAntigos(f.condicoes, f.condicoesMagia ?? [], antigos, agrava);
}

/** A ficha com esta lista: as condições visíveis saem dela. */
export const comSustentos = (f: Ficha, l: Sustento[]): Ficha => ({ ...f, ...visiveis(l, f.condicoes), sustentos: l });

/**
 * A ficha com estas condições, postas ou tiradas por fora das magias (à mão, pelo mestre, por cair a 0 PV): a lista de
 * quem sustenta acompanha. A marca "veio de magia" não sobrevive à condição que saiu.
 */
export function comCondicoes(f: Ficha, condicoes: string[] = f.condicoes): Ficha {
  const n: Ficha = condicoes === f.condicoes ? { ...f } : { ...f, condicoes };
  if (f.sustentos) {
    n.sustentos = reconciliar(f.sustentos, condicoes);
    n.condicoesMagia = visiveis(n.sustentos, condicoes).condicoesMagia;
  } else if (f.condicoesMagia) n.condicoesMagia = f.condicoesMagia.filter((c) => condicoes.includes(c));
  if (!n.condicoesMagia?.length) delete n.condicoesMagia;
  return n;
}

/** O mesmo, na ficha aberta num formulário (o estado do Svelte é mudado no lugar). */
export function mudarCondicoes(ficha: Ficha, atual: Ficha, condicoes: string[]) {
  const n = comCondicoes(atual, condicoes);
  ficha.condicoes = n.condicoes;
  for (const k of ['condicoesMagia', 'sustentos'] as const) {
    if (n[k]) Object.assign(ficha, { [k]: n[k] });
    else delete ficha[k];
  }
}

export const registroDe = (f: Ficha, id: string) => f.danosCombate?.find((r) => r.id === id);

const comRegistro = (f: Ficha, r: RegistroDano): RegistroDano[] => [...(f.danosCombate ?? []).filter((x) => x.id !== r.id), r].slice(-MAX_REGISTROS_DANO);
const pontos = (f: Ficha, pvMax: number) => ({ atual: f.pvAtual ?? pvMax, temp: f.pvTemp ?? 0 });

export function aplicarDanoNaFicha(f: Ficha, id: string, final: number, ajustado: boolean, pvMax: number): { ficha: Ficha; registro: RegistroDano; repetido: boolean } {
  const ja = registroDe(f, id);
  if (ja) return { ficha: f, registro: ja, repetido: true };
  const dano = Math.max(0, Math.trunc(final));
  const { pontos: p, retirado } = aplicarDano(pontos(f, pvMax), pvMax, dano);
  const registro: RegistroDano = { id, final: dano, ajustado, pv: retirado.pv, pvTemp: retirado.pvTemp, desfeito: false };
  return { ficha: { ...f, pvAtual: p.atual >= pvMax ? null : p.atual, pvTemp: p.temp, danosCombate: comRegistro(f, registro) }, registro, repetido: false };
}

/**
 * Desfaz a ação. Desfazer duas vezes não faz nada. Se o dano ainda não entrou, fica registrado como desfeito
 * para que uma proposta atrasada da mesma ação não entre depois.
 */
export function desfazerDanoNaFicha(f: Ficha, id: string, pvMax: number, pmMax = 0, agrava: (id: string) => string | undefined = () => undefined): { ficha: Ficha; mudou: boolean } {
  const r = registroDe(f, id);
  if (r?.desfeito) return { ficha: f, mudou: false };
  const antesDela = sustentosDaFicha(f, agrava);
  const semEla = semQuem(antesDela, (quem) => quem === id);
  const base = semEla.length === antesDela.length ? f : comSustentos(f, semEla);
  if (!r) return { ficha: { ...base, danosCombate: comRegistro(f, { id, final: 0, ajustado: false, pv: 0, pvTemp: 0, desfeito: true }) }, mudou: true };
  const antes = pontos(f, pvMax);
  // cura e PV temporários que a magia deu saem; o que ela tirou volta
  const semGanho = { atual: antes.atual - (r.curado ?? 0), temp: Math.max(0, antes.temp - (r.pvTempDado ?? 0)) };
  const d = devolver({ pv: semGanho, pm: { atual: f.pmAtual ?? pmMax, temp: f.pmTemp ?? 0 } }, { ...nadaRetirado(), pv: r.pv, pvTemp: r.pvTemp, pm: r.pm ?? 0, pmTemp: r.pmTemp ?? 0 }, pvMax, pmMax);
  const n: Ficha = { ...base, pvAtual: d.pv.atual >= pvMax ? null : d.pv.atual, pvTemp: d.pv.temp, danosCombate: comRegistro(f, { ...r, desfeito: true }) };
  if (r.pm || r.pmTemp) {
    n.pmAtual = d.pm.atual >= pmMax ? null : d.pm.atual;
    n.pmTemp = d.pm.temp;
  }
  if (r.recuperado) {
    const menos = Math.max(0, (n.pmAtual ?? pmMax) - r.recuperado);
    n.pmAtual = menos >= pmMax ? null : menos;
  }
  if (r.gasto) n.itens = moverItem(n, r.gasto, 1)!;
  return { ficha: n, mudou: true };
}
