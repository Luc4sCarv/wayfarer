// Como a tela mostra de que livro veio cada coisa. Só com mais de um livro valendo: só com o Básico nada muda.
import { livrosAtivos } from '../conteudo';
import { infoDoLivro, LIVROS } from './instalados';
import { ID_BASICO, type InfoLivro } from './juntar';

type ComFonte = { fonte?: { livro: string }; nome?: string } | null | undefined;

export const variosLivros = (): boolean => livrosAtivos().length > 0;

/** Os livros valendo agora, o Básico primeiro. */
export function livrosValendo(): InfoLivro[] {
  const ligados = new Set([ID_BASICO, ...livrosAtivos()]);
  return LIVROS.filter((l) => ligados.has(l.id));
}

/** '' com um livro só; entrada sem fonte (homebrew) também não tem sigla. */
export function siglaDe(e: ComFonte): string {
  if (!variosLivros() || !e?.fonte?.livro) return '';
  return infoDoLivro(e.fonte.livro)?.sigla ?? '';
}

export const nomeDoLivroDe = (e: ComFonte): string => (e?.fonte?.livro ? (infoDoLivro(e.fonte.livro)?.nome ?? e.fonte.livro) : '');

/** para opção de <select> e texto corrido: " · HdA" */
export function sufixoLivro(e: ComFonte): string {
  const s = siglaDe(e);
  return s ? ` · ${s}` : '';
}

/** filtro '' = todos os livros */
export const passaNoFiltro = (e: ComFonte, filtro: string): boolean => !filtro || (e?.fonte?.livro ?? '') === filtro;
