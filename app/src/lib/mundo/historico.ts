// Mudanças no mundo aberto e o desfazer: cada ação troca arquivos inteiros (o mundo.json, entradas, murais, mapas), e o
// inverso dela é o que eles eram antes. Puro; quem grava é a oficina.
import type { Lingua } from '../lingua/modelo';
import type { Livro } from './livro';
import type { Mapa } from './mapa';
import type { Calendario } from './tempo';
import { agoraIso, type Entrada, type Mundo, type Mural, type Pasta } from './modelo';

export interface Estado {
  meta: Mundo;
  entradas: ReadonlyMap<string, Entrada>;
  murais: ReadonlyMap<string, Mural>;
  mapas: ReadonlyMap<string, Mapa>;
  linguas: ReadonlyMap<string, Lingua>;
  /** só títulos e ordem: o texto dos capítulos fica fora do histórico */
  livros: ReadonlyMap<string, Livro>;
  calendario: Calendario;
}
export interface Mudanca {
  calendario?: Calendario;
  meta?: Mundo;
  entradas?: Entrada[];
  murais?: Mural[];
  mapas?: Mapa[];
  linguas?: Lingua[];
  livros?: Livro[];
}

export const vazia = (m: Mudanca) => !m.meta && !m.calendario && !m.entradas?.length && !m.murais?.length && !m.mapas?.length && !m.linguas?.length && !m.livros?.length;

export function aplicar(e: Estado, m: Mudanca, agora = agoraIso()): { estado: Estado; inversa: Mudanca } {
  const inversa: Mudanca = {};
  let { meta, entradas, murais, mapas, linguas, livros, calendario } = e;
  if (m.calendario) {
    inversa.calendario = calendario;
    calendario = m.calendario;
  }
  if (m.meta) {
    inversa.meta = meta;
    meta = m.meta;
  }
  if (m.entradas?.length) {
    const novo = new Map(entradas);
    // desfazer uma criação não apaga o arquivo: manda para a lixeira
    inversa.entradas = m.entradas.map((x) => entradas.get(x.id) ?? { ...x, apagadaEm: agora });
    for (const x of m.entradas) novo.set(x.id, x);
    entradas = novo;
  }
  if (m.murais?.length) {
    const novo = new Map(murais);
    inversa.murais = m.murais.map((x) => murais.get(x.id) ?? { ...x, apagadoEm: agora });
    for (const x of m.murais) novo.set(x.id, x);
    murais = novo;
  }
  if (m.mapas?.length) {
    const novo = new Map(mapas);
    inversa.mapas = m.mapas.map((x) => mapas.get(x.id) ?? { ...x, apagadoEm: agora });
    for (const x of m.mapas) novo.set(x.id, x);
    mapas = novo;
  }
  if (m.linguas?.length) {
    const novo = new Map(linguas);
    inversa.linguas = m.linguas.map((x) => linguas.get(x.id) ?? { ...x, apagadaEm: agora });
    for (const x of m.linguas) novo.set(x.id, x);
    linguas = novo;
  }
  if (m.livros?.length) {
    const novo = new Map(livros);
    inversa.livros = m.livros.map((x) => livros.get(x.id) ?? { ...x, apagadoEm: agora });
    for (const x of m.livros) novo.set(x.id, x);
    livros = novo;
  }
  return { estado: { meta, entradas, murais, mapas, linguas, livros, calendario }, inversa };
}

export interface Passo {
  antes: Mudanca;
  depois: Mudanca;
  /** digitar no mesmo campo vira um passo só */
  chave?: string;
  quando: number;
}
export const MAX_PASSOS = 100;
const JUNTAR = 3000;

export function registrar(passado: readonly Passo[], antes: Mudanca, depois: Mudanca, chave: string | undefined, quando = Date.now()): Passo[] {
  const u = passado.at(-1);
  if (chave && u?.chave === chave && quando - u.quando < JUNTAR) {
    // fica o "antes" mais antigo de cada arquivo
    const unir = <T extends { id: string }>(a: T[] | undefined, b: T[] | undefined) => [...(a ?? []), ...(b ?? []).filter((x) => !a?.some((y) => y.id === x.id))];
    const novo: Passo = {
      chave,
      quando,
      antes: { calendario: u.antes.calendario ?? antes.calendario, meta: u.antes.meta ?? antes.meta, entradas: unir(u.antes.entradas, antes.entradas), murais: unir(u.antes.murais, antes.murais), mapas: unir(u.antes.mapas, antes.mapas), linguas: unir(u.antes.linguas, antes.linguas), livros: unir(u.antes.livros, antes.livros) },
      depois: { calendario: depois.calendario ?? u.depois.calendario, meta: depois.meta ?? u.depois.meta, entradas: unir(depois.entradas, u.depois.entradas), murais: unir(depois.murais, u.depois.murais), mapas: unir(depois.mapas, u.depois.mapas), linguas: unir(depois.linguas, u.depois.linguas), livros: unir(depois.livros, u.depois.livros) },
    };
    return [...passado.slice(0, -1), novo];
  }
  return [...passado.slice(-(MAX_PASSOS - 1)), { antes, depois, chave, quando }];
}

// ---------- pastas ----------

export const filhasDe = (pastas: readonly Pasta[], pai: string | null) => pastas.filter((p) => p.pai === pai).sort((a, b) => a.nome.localeCompare(b.nome, 'pt', { numeric: true }));

/** `candidata` é a própria pasta ou está dentro dela? */
export function dentroDe(pastas: readonly Pasta[], candidata: string | null, pasta: string): boolean {
  const vistas = new Set<string>();
  for (let p = candidata; p && !vistas.has(p); p = pastas.find((x) => x.id === p)?.pai ?? null) {
    if (p === pasta) return true;
    vistas.add(p);
  }
  return false;
}

/** A pasta em que a coisa aparece: a gravada, se existir e chegar à raiz; senão, a raiz (nada some por pasta perdida). */
export function pastaVisivel(pastas: readonly Pasta[], id: string | null): string | null {
  const vistas = new Set<string>();
  for (let p = id; p; ) {
    const x = pastas.find((y) => y.id === p);
    if (!x || vistas.has(p)) return null;
    vistas.add(p);
    p = x.pai;
  }
  return id;
}

export function moverPasta(e: Estado, pasta: string, destino: string | null): Mudanca {
  const p = e.meta.pastas.find((x) => x.id === pasta);
  if (!p || p.pai === destino || dentroDe(e.meta.pastas, destino, pasta)) return {};
  return { meta: { ...e.meta, pastas: e.meta.pastas.map((x) => (x.id === pasta ? { ...x, pai: destino } : x)) } };
}

export function moverEntrada(e: Estado, id: string, destino: string | null, agora = agoraIso()): Mudanca {
  const x = e.entradas.get(id);
  return x && x.pasta !== destino ? { entradas: [{ ...x, pasta: destino, editadaEm: agora }] } : {};
}

/** Tira a pasta; o que estava nela sobe um nível (nada é apagado). */
export function excluirPasta(e: Estado, pasta: string): Mudanca {
  const p = e.meta.pastas.find((x) => x.id === pasta);
  if (!p) return {};
  return {
    meta: { ...e.meta, pastas: e.meta.pastas.filter((x) => x.id !== pasta).map((x) => (x.pai === pasta ? { ...x, pai: p.pai } : x)) },
    entradas: [...e.entradas.values()].filter((x) => x.pasta === pasta).map((x) => ({ ...x, pasta: p.pai })),
  };
}

/**
 * O que o quadro faz no mural não passa por aqui (ele tem o próprio desfazer). Por isso desfazer uma criação ou uma
 * exclusão de mural só mexe na lixeira: os cartões de agora ficam.
 */
export function ajustarMurais(e: Estado, m: Mudanca): Mudanca {
  if (!m.murais?.length) return m;
  return {
    ...m,
    murais: m.murais.map((alvo) => {
      const atual = e.murais.get(alvo.id);
      if (!atual) return alvo;
      const r: Mural = { ...atual, apagadoEm: alvo.apagadoEm };
      if (!alvo.apagadoEm) delete r.apagadoEm;
      return r;
    }),
  };
}
