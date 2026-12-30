// Itens mágicos na ficha (F2e): item específico (arma, armadura ou escudo com nome), encantos e bônus de atributo.
// Só em ficha que aceitou (`magicosNaConta`). Livro Básico, capítulo Oito (linhas 69929-73043). Os encantos de
// esotérico e de acessório, os esotéricos específicos, as maldições e os artefatos vêm de outros livros. TypeScript puro.
import type { AtributoId, Catalogo, Ficha, Item, ItemMagico } from './tipos';

export const magicosNaConta = (f: { magicosNaConta?: boolean }): boolean => f.magicosNaConta === true;

/** Um item não guarda mais que três encantos; os que valem dois contam dois (linhas 70190-70230). */
export const LIMITE_ENCANTOS = 3;

/** O mestre "adiciona a ele quantas maldições achar apropriado (até um máximo de três)" (Heróis de Arton, p. 266). */
export const LIMITE_MALDICOES = 3;

export type TipoEquip = 'arma' | 'armadura' | 'escudo';

/** A maldição e o encanto de acessório dizem em que peças entram (`aplica_a`); sem o campo, em qualquer uma. */
const entra = (i: ItemMagico, alvos: readonly string[]) => !i.aplica_a?.length || i.aplica_a.some((x) => alvos.includes(x));

/** O item mágico que vai na mochila (poção, acessório, esotérico específico, artefato que não é arma nem armadura). */
export const vaiNaMochila = (cat: Catalogo, i: ItemMagico): boolean =>
  i.categoria === 'acessorio' || i.categoria === 'pocao' || i.categoria === 'esoterico_especifico' || (i.categoria === 'artefato' && !(i.base && (cat.armas[i.base] || cat.armaduras[i.base])));

/** O que se empunha ou veste como um acessório. */
export const usaComoAcessorio = (cat: Catalogo, i: ItemMagico): boolean => i.categoria !== 'pocao' && vaiNaMochila(cat, i);

/** Espaços na mochila: poção, meio; esotérico específico e artefato, os dele ou os do item de que é feito. */
export const espacosDoMagico = (cat: Catalogo, i: ItemMagico): number =>
  i.categoria === 'pocao' ? 0.5 : i.categoria === 'esoterico_especifico' || i.categoria === 'artefato' ? (i.espacos ?? cat.itens[i.base ?? '']?.espacos ?? 1) : 1;

/** O item mágico específico que a peça é ("Baluarte anão" sobre a armadura completa), se for um. */
export function especificoDe(cat: Catalogo, base: string, mods: readonly unknown[] | undefined): ItemMagico | undefined {
  for (const m of Array.isArray(mods) ? mods : []) {
    const i = typeof m === 'string' ? cat.itensMagicos[m] : undefined;
    if (i?.base === base && i.categoria !== 'esoterico_especifico') return i;
  }
  return undefined;
}

/** Os itens específicos que são deste tipo de equipamento. */
export function especificos(cat: Catalogo, tipo: TipoEquip): ItemMagico[] {
  return Object.values(cat.itensMagicos).filter((i) => {
    if (!i.base || i.categoria === 'esoterico_especifico') return false;
    if (tipo === 'arma') return !!cat.armas[i.base];
    const a = cat.armaduras[i.base];
    return !!a && (a.tipo === 'escudo') === (tipo === 'escudo');
  });
}

const categoriaDoEncanto = (tipo: TipoEquip) => (tipo === 'arma' ? 'encanto_arma' : 'encanto_armadura');

/** Os encantos que cabem neste tipo de equipamento (escudo aceita os de armadura e os só dele) e, depois, as maldições. */
export function encantosPara(cat: Catalogo, tipo: TipoEquip): ItemMagico[] {
  const todos = Object.values(cat.itensMagicos);
  return [
    ...todos.filter((i) => i.categoria === categoriaDoEncanto(tipo) && (!i.so_escudo || tipo === 'escudo')),
    ...todos.filter((i) => i.categoria === 'maldicao' && entra(i, [tipo])),
  ];
}

/** Quanto os encantos marcados ocupam do limite (o substituído não conta duas vezes). */
export function custoDosEncantos(cat: Catalogo, mods: readonly string[]): number {
  const marcados = mods.map((m) => cat.itensMagicos[m]).filter((i): i is ItemMagico => !!i && i.categoria.startsWith('encanto'));
  const trocados = new Set(marcados.map((i) => i.substitui_encanto).filter(Boolean));
  return marcados.filter((i) => !trocados.has(i.id)).reduce((s, i) => s + (i.vale_por ?? 1), 0);
}

const faltaPedido = (cat: Catalogo, mods: readonly string[], e: ItemMagico): string =>
  e.requer_encanto && !mods.includes(e.requer_encanto) ? `Pede o encanto ${cat.itensMagicos[e.requer_encanto]?.nome ?? e.requer_encanto}.` : '';

function recusaMaldicao(cat: Catalogo, mods: readonly string[], e: ItemMagico): string {
  const cheio = !mods.includes(e.id) && mods.filter((m) => cat.itensMagicos[m]?.categoria === 'maldicao').length >= LIMITE_MALDICOES;
  return faltaPedido(cat, mods, e) || (cheio ? `Um item tem no máximo ${LIMITE_MALDICOES} maldições.` : '');
}

/** Por que o encanto não entra neste item ('' = entra). Só com "Seguir o livro à risca". */
export function recusaEncanto(cat: Catalogo, tipo: TipoEquip, base: string, mods: readonly string[], id: string): string {
  const e = cat.itensMagicos[id];
  // a maldição entra até no item específico
  if (e?.categoria === 'maldicao') return entra(e, [tipo]) ? recusaMaldicao(cat, mods, e) : 'Esta maldição não é deste tipo de item.';
  if (!e || e.categoria !== categoriaDoEncanto(tipo)) return 'Este encanto não é deste tipo de item.';
  if (e.so_escudo && tipo !== 'escudo') return 'Só em escudo.';
  if (especificoDe(cat, base, mods)) return 'Um item mágico específico não recebe encantos.';
  const falta = faltaPedido(cat, mods, e);
  if (falta) return falta;
  if (custoDosEncantos(cat, [...mods, id]) > LIMITE_ENCANTOS) return `Um item tem no máximo ${LIMITE_ENCANTOS} encantos.`;
  return '';
}

/** As maldições marcadas que valem nos alvos (com o livro à risca, só as do tipo e até o limite). */
function maldicoes(cat: Catalogo, mods: readonly string[], alvos: readonly string[], livro: boolean): string[] {
  const marcadas = [...new Set(mods)].filter((m) => {
    const e = cat.itensMagicos[m];
    return e?.categoria === 'maldicao' && (!livro || entra(e, alvos));
  });
  return livro ? marcadas.slice(0, LIMITE_MALDICOES) : marcadas;
}

/** Encantos na ordem marcada: com o pré-requisito, sem o substituído e até o limite. */
function noLimite(cat: Catalogo, marcados: string[]): string[] {
  const comPedido = marcados.filter((m) => {
    const pede = cat.itensMagicos[m].requer_encanto;
    return !pede || marcados.includes(pede);
  });
  const trocados = new Set(comPedido.map((m) => cat.itensMagicos[m].substitui_encanto).filter(Boolean));
  const cabem: string[] = [];
  let soma = 0;
  for (const m of comPedido.filter((x) => !trocados.has(x))) {
    const n = cat.itensMagicos[m].vale_por ?? 1;
    if (soma + n > LIMITE_ENCANTOS) continue;
    soma += n;
    cabem.push(m);
  }
  return cabem;
}

/**
 * Os encantos e maldições que valem numa peça: os do item específico, ou os marcados (com o livro à risca, na ordem,
 * até o limite e com o pré-requisito; o substituído sai).
 */
export function encantosDaPeca(cat: Catalogo, tipo: TipoEquip, base: string, mods: readonly string[], livro: boolean): string[] {
  const esp = especificoDe(cat, base, mods);
  const ruins = maldicoes(cat, mods, [tipo], livro);
  const meus = mods.filter((m) => {
    const e = cat.itensMagicos[m];
    return e?.categoria === categoriaDoEncanto(tipo) && (!livro || !e.so_escudo || tipo === 'escudo');
  });
  if (esp) return [...new Set([...(esp.encantos ?? []), ...(livro ? [] : meus), ...ruins])];
  return [...(livro ? noLimite(cat, meus) : meus), ...ruins];
}

// ---------- item da mochila ----------

/** O esotérico tem os encantos dele; os demais itens, os de acessório; a maldição entra em qualquer um. */
const categoriaNoItem = (item: Item) => (item.categoria === 'esoterico' ? 'encanto_esoterico' : 'encanto_acessorio');
const alvosDoItem = (item: Item) => [item.categoria, item.id, 'item'];

export function encantosParaItem(cat: Catalogo, item: Item): ItemMagico[] {
  const todos = Object.values(cat.itensMagicos);
  return [
    ...todos.filter((i) => i.categoria === categoriaNoItem(item) && entra(i, alvosDoItem(item))),
    ...todos.filter((i) => i.categoria === 'maldicao' && entra(i, alvosDoItem(item))),
  ];
}

export function recusaNoItem(cat: Catalogo, item: Item, mods: readonly string[], id: string): string {
  const e = cat.itensMagicos[id];
  if (!e || (e.categoria !== categoriaNoItem(item) && e.categoria !== 'maldicao') || !entra(e, alvosDoItem(item))) return 'Não é deste tipo de item.';
  if (e.categoria === 'maldicao') return recusaMaldicao(cat, mods, e);
  const falta = faltaPedido(cat, mods, e);
  if (falta) return falta;
  return custoDosEncantos(cat, [...mods, id]) > LIMITE_ENCANTOS ? `Um item tem no máximo ${LIMITE_ENCANTOS} encantos.` : '';
}

/** Os encantos e maldições marcados num item da mochila que valem. */
export function encantosDoItem(cat: Catalogo, item: Item, mods: readonly string[] | undefined, livro: boolean): string[] {
  const marcados = Array.isArray(mods) ? mods : [];
  const meus = marcados.filter((m) => {
    const e = cat.itensMagicos[m];
    return e?.categoria === categoriaNoItem(item) && (!livro || entra(e, alvosDoItem(item)));
  });
  return [...(livro ? noLimite(cat, meus) : meus), ...maldicoes(cat, marcados, alvosDoItem(item), livro)];
}

/**
 * Bônus de atributo dos itens em uso (e dos manuais lidos). Itens não somam: vale o maior de cada atributo.
 * `usando` são os ids dos itens mágicos que contam agora.
 */
export function atributoDosItens(cat: Catalogo, usando: readonly string[], a: AtributoId, ligados: ReadonlySet<string> = new Set()): { rotulo: string; valor: number } | null {
  let melhor: { rotulo: string; valor: number } | null = null;
  for (const id of usando) {
    const i = cat.itensMagicos[id];
    let valor = 0;
    (i?.efeitos ?? []).forEach((e, n) => {
      if (e.tipo !== 'atributo' || e.atributo !== a || typeof e.valor !== 'number') return;
      // o condicional (Couraça do comando usando Comandar) vale no lugar do fixo quando ligado
      if (e.quando && !ligados.has(`atributo|${id}|${n}`)) return;
      valor = Math.max(valor, e.valor);
    });
    if (valor && (!melhor || valor > melhor.valor)) melhor = { rotulo: i.nome, valor };
  }
  return melhor;
}

/** Dá para ler o manual? Um bônus por atributo, uma vez só (linhas 72574-72661). */
export function atributoDoManual(cat: Catalogo, id: string): AtributoId | null {
  return (cat.itensMagicos[id]?.efeitos?.find((e) => e.tipo === 'manual')?.atributo as AtributoId | undefined) ?? null;
}

export function lerManual(f: Ficha, cat: Catalogo, indice: number): string {
  const linha = f.itens[indice];
  const a = linha?.magico ? atributoDoManual(cat, linha.id) : null;
  if (!a || !(linha.quantidade > 0)) return 'Este item não se lê.';
  const lidos = Array.isArray(f.manuais) ? f.manuais : [];
  if (lidos.includes(a) && f.livroARisca !== false) return 'Você já recebeu o bônus permanente deste atributo por um manual.';
  f.manuais = [...lidos, a];
  linha.quantidade--;
  return '';
}
