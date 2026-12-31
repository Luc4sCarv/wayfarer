// Ponte biblioteca -> ficha (A5/Y12): coloca o homebrew nos catálogos (armas, poderes, magias, itens) para que
// todo o código da ficha o trate como conteúdo do livro. Idempotente. Ids sempre com prefixo "hb-".
import type { Mod } from '../regras/efeitos';
import type { Catalogo } from '../regras/tipos';
import { ehIdHomebrew, type EntradaHb, type MagiaHb } from './modelo';
import { aplicarFantasmas, faltandoNaFicha } from '../livros/origem';
import type { Ficha } from '../regras/tipos';

/** O que vai para o catálogo: igual a `dados`, exceto magia, cujo alvo/área/resistência extras entram na descrição (a ficha só mostra a descrição). */
export function dadosParaCatalogo(e: EntradaHb): EntradaHb['dados'] {
  if (e.tipo !== 'magia') return e.dados;
  const cru = e.dados as MagiaHb;
  // no meio da edição na ficha o campo de número pode estar vazio
  const m: MagiaHb = { ...cru, pm: cru.pm || 0, circulo: cru.circulo || 1, aprimoramentos: (cru.aprimoramentos ?? []).map((x) => ({ ...x, custo_pm: x.custo_pm || 0 })) };
  const extra = [m.area && `Área: ${m.area}`, m.resistencia && `Resistência: ${m.resistencia}`, m.efeito_alvo && `Efeito: ${m.efeito_alvo}`].filter(Boolean).join('. ');
  return extra ? { ...m, descricao: `${extra}. ${m.descricao}` } : m;
}

/** Mescla as entradas no catálogo (mutando-o). Devolve os ids mesclados. */
export function mesclarNoCatalogo(cat: Catalogo, entradas: readonly EntradaHb[]): string[] {
  const ids: string[] = [];
  for (const e of entradas) {
    if (!ehIdHomebrew(e.id) || e.status === 'recusado' || e.status === 'pendente') continue;
    const d = dadosParaCatalogo(e) as never;
    if (e.tipo === 'arma') cat.armas[e.id] = d;
    else if (e.tipo === 'poder') cat.poderes[e.id] = d;
    else if (e.tipo === 'magia') cat.magias[e.id] = d;
    else cat.itens[e.id] = d;
    ids.push(e.id);
  }
  return ids;
}

/** Tira do catálogo o homebrew que não está mais na lista (ex.: ao trocar de ficha). */
export function removerDoCatalogo(cat: Catalogo, ids: readonly string[]): void {
  for (const id of ids) {
    if (!ehIdHomebrew(id)) continue;
    delete cat.armas[id];
    delete cat.poderes[id];
    delete cat.magias[id];
    delete cat.itens[id];
  }
}

/** Bônus fixo de um poder homebrew (`bonus`) como `Mod` da ficha; undefined se não houver. */
export function modDeHomebrew(poder: unknown): Mod | undefined {
  const b = (poder as { bonus?: Record<string, unknown> } | undefined)?.bonus;
  if (!b) return undefined;
  const m: Mod = {};
  for (const k of ['pv', 'pm', 'defesa', 'deslocamento', 'ataque', 'dano'] as const) if (typeof b[k] === 'number' && b[k]) m[k] = b[k] as number;
  const per = Object.fromEntries(Object.entries((b.pericias as Record<string, number>) ?? {}).filter(([, v]) => typeof v === 'number' && v));
  if (Object.keys(per).length) m.pericias = per;
  return Object.keys(m).length ? m : undefined;
}

/** Tira do catálogo todo homebrew, menos os `manter`. */
export function limparHomebrewDoCatalogo(cat: Catalogo, manter: ReadonlySet<string> = new Set()): void {
  for (const r of [cat.armas, cat.poderes, cat.magias, cat.itens]) for (const id of Object.keys(r)) if (ehIdHomebrew(id) && !manter.has(id)) delete r[id];
}

/**
 * Deixa no catálogo só o que é desta ficha: o homebrew dela e o "faltando" de livro desligado (idempotente; barato quando não há).
 * O de outra ficha aberta antes sai: nas listas, daria para escolher algo cuja cópia esta ficha não tem.
 */
export function aplicarHomebrewFicha(f: { homebrew?: EntradaHb[]; deLivros?: Ficha['deLivros'] }, cat: Catalogo): void {
  limparHomebrewDoCatalogo(cat);
  if (f.homebrew?.length) mesclarNoCatalogo(cat, f.homebrew);
  if (f.deLivros) aplicarFantasmas(f as Ficha, cat);
}

/** Catálogo para calcular uma ficha: o próprio (sem cópia) se ela não tem nada de fora; senão uma cópia com as entradas valendo (sem status ou aprovadas). */
export function catalogoComHomebrew(f: { homebrew?: EntradaHb[]; deLivros?: Ficha['deLivros'] }, cat: Catalogo): Catalogo {
  const faltam = !!f.deLivros && faltandoNaFicha(f as Ficha, cat).length > 0;
  if (!f.homebrew?.length && !faltam) return cat;
  const c: Catalogo = { ...cat, armas: { ...cat.armas }, poderes: { ...cat.poderes }, magias: { ...cat.magias }, itens: { ...cat.itens } };
  if (faltam) Object.assign(c, { distincoes: { ...cat.distincoes }, complicacoes: { ...cat.complicacoes }, racas: { ...cat.racas }, origens: { ...cat.origens }, classes: { ...cat.classes }, deuses: { ...cat.deuses }, armaduras: { ...cat.armaduras }, melhorias: { ...cat.melhorias }, itensMagicos: { ...cat.itensMagicos }, condicoes: { ...cat.condicoes } });
  if (f.homebrew?.length) mesclarNoCatalogo(c, f.homebrew);
  if (faltam) aplicarFantasmas(f as Ficha, c);
  return c;
}

/** Ids do homebrew que a ficha usa em qualquer lugar: armas, poderes, magias, itens e as escolhas (de poder, raça, origem, complicação). */
export function idsUsadosNaFicha(f: object): Set<string> {
  const usados = new Set<string>();
  const ver = (v: unknown): void => {
    if (typeof v === 'string') {
      if (ehIdHomebrew(v)) usados.add(v);
    } else if (Array.isArray(v)) v.forEach(ver);
    else if (v && typeof v === 'object') Object.values(v).forEach(ver);
  };
  for (const [k, v] of Object.entries(f)) if (k !== 'homebrew' && k !== 'registroNiveis') ver(v); // o registro dos níveis é só histórico
  return usados;
}

/** Avisos da ficha sobre homebrew que não vale (aguardando o mestre ou recusado) e que ela ainda usa. */
export function avisosHomebrew(f: { homebrew?: EntradaHb[] }): string[] {
  if (!f.homebrew?.length) return [];
  const usados = idsUsadosNaFicha(f);
  const avisos: string[] = [];
  for (const e of f.homebrew ?? []) {
    if (!usados.has(e.id)) continue;
    if (e.status === 'pendente') avisos.push(`Homebrew "${e.nome}": aguardando aprovação do mestre (não vale na mesa até lá).`);
    else if (e.status === 'recusado') avisos.push(`Homebrew "${e.nome}": recusado pelo mestre (não vale na mesa).`);
  }
  return avisos;
}
