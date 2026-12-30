// Mestre: fichas de jogadores que usam um livro que a mesa não usa (o mestre vê e decide).
import { livrosDaFicha } from './origem';
import { ID_LIVRO } from './preferencias';
import type { Ficha } from '../regras/tipos';

export interface LivroFora {
  /** jogador + livro (para "deixar de fora") */
  chave: string;
  jogadorId: string;
  jogador: string;
  livro: string;
  nome: string;
  /** o que a ficha usa dele */
  coisas: string[];
}

export function livrosForaDaMesa(
  jogadores: readonly { id: string; nome: string }[],
  fichas: Record<string, unknown>,
  daMesa: readonly string[],
  recusados: readonly string[] = [],
): LivroFora[] {
  return jogadores.flatMap((j) => {
    const f = fichas[j.id];
    if (!f || typeof f !== 'object') return [];
    let usa: ReturnType<typeof livrosDaFicha>;
    try {
      usa = livrosDaFicha(f as Ficha);
    } catch {
      return []; // ficha torta: não é aqui que se reclama
    }
    return usa
      .filter((l) => ID_LIVRO.test(l.livro) && !daMesa.includes(l.livro))
      .map((l) => ({ chave: `${j.id}:${l.livro}`, jogadorId: j.id, jogador: j.nome, livro: l.livro, nome: l.nome.slice(0, 80), coisas: l.coisas.slice(0, 8).map((c) => c.slice(0, 60)) }))
      .filter((x) => !recusados.includes(x.chave));
  });
}
