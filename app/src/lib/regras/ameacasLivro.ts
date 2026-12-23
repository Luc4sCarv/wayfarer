// Ameaças do Livro Básico com ficha completa (campo `ficha` de data/livro-basico/ameacas.json, gravado por scripts/extrair-ameacas.mjs).
import dados from '../../../../data/livro-basico/ameacas.json';
import type { DadosAmeaca } from './ameaca';

export interface AmeacaDoLivro {
  id: string;
  nome: string;
  nd: string;
  ficha: DadosAmeaca;
}

/** "1/4" -> 0.25 */
export const valorNd = (nd: string): number => { const [a, b] = nd.split('/').map(Number); return b ? a / b : a; };

/** Só quem tem ficha completa, do ND menor para o maior e por nome. */
export function comFichaCompleta(entradas: readonly unknown[]): AmeacaDoLivro[] {
  return entradas.filter((e): e is AmeacaDoLivro => {
    const x = e as Partial<AmeacaDoLivro> | null;
    return !!x && typeof x.id === 'string' && typeof x.nome === 'string' && typeof x.nd === 'string' && !!x.ficha && typeof x.ficha === 'object';
  }).sort((a, b) => valorNd(a.nd) - valorNd(b.nd) || a.nome.localeCompare(b.nome, 'pt-BR'));
}

export const AMEACAS_DO_LIVRO: AmeacaDoLivro[] = comFichaCompleta(dados.entradas);
