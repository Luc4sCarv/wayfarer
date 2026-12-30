// Biblioteca de homebrew do usuário (A5): guardada em localStorage (por PC, vale para todas as janelas).
// Armazenamento injetável para testes. Pacote = JSON para compartilhar (copiar/colar ou arquivo).
import { doSistema } from '../sistemaAtivo';
import { duplicar, ehIdHomebrew, novoIdHb, type EntradaHb, type TipoHb } from './modelo';

type Armazem = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const padrao = (): Armazem | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

export const CH_HOMEBREW = doSistema('wayfarer-homebrew-v1');
export const VERSAO_PACOTE = 1;
const TIPOS: TipoHb[] = ['arma', 'poder', 'magia', 'item'];

/** Aceita só entradas bem formadas (descarta lixo sem derrubar a biblioteca). */
export function entradaDeObjeto(o: unknown): EntradaHb | null {
  if (!o || typeof o !== 'object') return null;
  const e = o as Partial<EntradaHb>;
  if (typeof e.id !== 'string' || !ehIdHomebrew(e.id)) return null;
  if (!e.tipo || !TIPOS.includes(e.tipo)) return null;
  if (!e.dados || typeof e.dados !== 'object' || typeof e.nome !== 'string') return null;
  const agora = Date.now();
  return {
    id: e.id,
    tipo: e.tipo,
    nome: e.nome,
    dados: { ...(e.dados as object), id: e.id, nome: e.nome } as EntradaHb['dados'],
    autor: typeof e.autor === 'string' ? e.autor : '',
    criadoEm: typeof e.criadoEm === 'number' ? e.criadoEm : agora,
    atualizadoEm: typeof e.atualizadoEm === 'number' ? e.atualizadoEm : agora,
    compartilhada: !!e.compartilhada,
    ...(e.status === 'pendente' || e.status === 'aprovado' || e.status === 'recusado' ? { status: e.status } : {}),
  };
}

export function listaDeJson(json: string | null | undefined): EntradaHb[] {
  if (!json) return [];
  try {
    const v = JSON.parse(json) as unknown;
    const arr = Array.isArray(v) ? v : (v as { entradas?: unknown })?.entradas;
    if (!Array.isArray(arr)) return [];
    const vistos = new Set<string>();
    const saida: EntradaHb[] = [];
    for (const x of arr) {
      const e = entradaDeObjeto(x);
      if (e && !vistos.has(e.id)) {
        vistos.add(e.id);
        saida.push(e);
      }
    }
    return saida;
  } catch {
    return [];
  }
}

export function listarHomebrew(a: Armazem | null = padrao()): EntradaHb[] {
  try {
    return listaDeJson(a?.getItem(CH_HOMEBREW));
  } catch {
    return [];
  }
}

/** Grava (cria ou substitui pelo id). Devolve false se não coube no armazenamento. */
export function salvarHomebrew(e: EntradaHb, a: Armazem | null = padrao()): boolean {
  const lista = listarHomebrew(a);
  const i = lista.findIndex((x) => x.id === e.id);
  const nova: EntradaHb = { ...e, nome: e.nome.trim(), dados: { ...e.dados, id: e.id, nome: e.nome.trim() }, atualizadoEm: Date.now() };
  if (i >= 0) lista[i] = nova;
  else lista.push(nova);
  return gravar(lista, a);
}

export function excluirHomebrew(id: string, a: Armazem | null = padrao()): boolean {
  return gravar(listarHomebrew(a).filter((x) => x.id !== id), a);
}

export function duplicarHomebrew(id: string, a: Armazem | null = padrao()): EntradaHb | null {
  const lista = listarHomebrew(a);
  const o = lista.find((x) => x.id === id);
  if (!o) return null;
  const c = duplicar(o, lista.map((x) => x.id));
  return gravar([...lista, c], a) ? c : null;
}

export function obterHomebrew(id: string, a: Armazem | null = padrao()): EntradaHb | null {
  return listarHomebrew(a).find((x) => x.id === id) ?? null;
}

/** Entradas que o usuário marcou para a campanha (o canal de rede/aprovação é da mesa/ficha). */
export const listarCompartilhadas = (a: Armazem | null = padrao()) => listarHomebrew(a).filter((e) => e.compartilhada);

function gravar(lista: EntradaHb[], a: Armazem | null): boolean {
  try {
    if (!a) return false;
    a.setItem(CH_HOMEBREW, JSON.stringify(lista));
    return true;
  } catch {
    return false;
  }
}

// ---------- pacote para compartilhar ----------
export function empacotar(entradas: EntradaHb[]): string {
  return JSON.stringify({ wayfarer: 'homebrew', versao: VERSAO_PACOTE, entradas }, null, 2);
}

/** Lê um pacote; entradas inválidas são ignoradas e contadas. */
export function lerPacote(json: string): { entradas: EntradaHb[]; ignoradas: number } {
  try {
    const v = JSON.parse(json) as { entradas?: unknown[] } | unknown[];
    const arr = Array.isArray(v) ? v : v?.entradas;
    if (!Array.isArray(arr)) return { entradas: [], ignoradas: 0 };
    const ok = listaDeJson(JSON.stringify(arr));
    return { entradas: ok, ignoradas: arr.length - ok.length };
  } catch {
    return { entradas: [], ignoradas: 0 };
  }
}

/** Junta entradas de fora à biblioteca. Mesmo id e mesmo conteúdo = ignora; mesmo id diferente = entra com id novo. */
export function importarEntradas(novas: EntradaHb[], a: Armazem | null = padrao()): { adicionadas: number; repetidas: number } {
  const lista = listarHomebrew(a);
  let adicionadas = 0;
  let repetidas = 0;
  for (const n of novas) {
    const ex = lista.find((x) => x.id === n.id);
    if (ex && JSON.stringify(ex.dados) === JSON.stringify(n.dados)) {
      repetidas++;
      continue;
    }
    const id = ex ? novoIdHb(n.nome, lista.map((x) => x.id)) : n.id;
    lista.push({ ...n, id, dados: { ...n.dados, id }, compartilhada: false, status: undefined });
    adicionadas++;
  }
  if (adicionadas) gravar(lista, a);
  return { adicionadas, repetidas };
}
