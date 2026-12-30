// Os livros ligados fora de mesa (Configurações) e o que vai no endereço da janela separada de uma ficha.
import { doSistema } from '../sistemaAtivo';
import { ID_BASICO } from './juntar';

const CH_PADRAO = doSistema('wayfarer-livros-v1');

export const ID_LIVRO = /^[a-z0-9-]{1,40}$/;

/** Ids de livro válidos, sem repetir e sem o Básico (que vale sempre). */
export function idsDeLivros(v: unknown): string[] {
  return Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && ID_LIVRO.test(x) && x !== ID_BASICO))].slice(0, 32) : [];
}

/** Padrão: só o Livro Básico. */
export function carregarLivrosPadrao(): string[] {
  try {
    return idsDeLivros(JSON.parse(localStorage.getItem(CH_PADRAO) ?? '[]'));
  } catch {
    return [];
  }
}

export function salvarLivrosPadrao(ids: readonly string[]): void {
  try {
    const l = idsDeLivros([...ids]);
    if (l.length) localStorage.setItem(CH_PADRAO, JSON.stringify(l));
    else localStorage.removeItem(CH_PADRAO);
  } catch {
    /* ignora */
  }
}

// "Deixar de fora": o mestre já decidiu sobre aquele jogador e aquele livro nesta mesa
const chaveRecusados = (mesaId: string) => doSistema(`wayfarer-livros-fora-v1:${mesaId}`);

export function carregarRecusados(mesaId: string): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(chaveRecusados(mesaId)) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function salvarRecusados(mesaId: string, l: readonly string[]): void {
  try {
    localStorage.setItem(chaveRecusados(mesaId), JSON.stringify(l.slice(-200)));
  } catch {
    /* ignora */
  }
}
