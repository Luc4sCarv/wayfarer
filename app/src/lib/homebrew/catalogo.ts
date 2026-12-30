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
  const m = e.dados as MagiaHb;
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

/** Mescla no catálogo o que é desta ficha: o homebrew dela e o "faltando" de livro desligado (idempotente; barato quando não há). */
export function aplicarHomebrewFicha(f: { homebrew?: EntradaHb[]; deLivros?: Ficha['deLivros'] }, cat: Catalogo): void {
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

/** Avisos da ficha sobre homebrew que não vale (aguardando o mestre ou recusado) e que ela ainda usa. */
export function avisosHomebrew(f: { homebrew?: EntradaHb[]; armas: { id: string }[]; poderesGerais: string[]; magiasIds: string[]; itens: { id: string }[] }): string[] {
  const usados = new Set([...f.armas.map((a) => a.id), ...f.poderesGerais, ...f.magiasIds, ...f.itens.map((i) => i.id)]);
  const avisos: string[] = [];
  for (const e of f.homebrew ?? []) {
    if (!usados.has(e.id)) continue;
    if (e.status === 'pendente') avisos.push(`Homebrew "${e.nome}": aguardando aprovação do mestre (não vale na mesa até lá).`);
    else if (e.status === 'recusado') avisos.push(`Homebrew "${e.nome}": recusado pelo mestre (não vale na mesa).`);
  }
  return avisos;
}
