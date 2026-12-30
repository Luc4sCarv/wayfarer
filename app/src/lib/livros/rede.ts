// A lista de livros que vai pela rede (protocolo v29): o mestre manda os da mesa, o jogador os que o app dele tem.
// Sem o Básico, que vale sempre. A validação do que chega está aqui (app) e em mesa/livros.rs (servidor).
import { LIVROS } from './instalados';
import { ID_BASICO, type InfoLivro } from './juntar';
import { ID_LIVRO } from './preferencias';

export interface LivroRede {
  id: string;
  nome: string;
  sigla: string;
  versao: string;
}

const paraRede = ({ id, nome, sigla, versao }: InfoLivro): LivroRede => ({ id, nome, sigla, versao });

/** Os livros da mesa (os escolhidos que este app tem). */
export const livrosParaRede = (ids: readonly string[]): LivroRede[] => LIVROS.filter((l) => l.id !== ID_BASICO && ids.includes(l.id)).map(paraRede);

/** Tudo o que este app tem além do Básico. */
export const instaladosParaRede = (): LivroRede[] => LIVROS.filter((l) => l.id !== ID_BASICO).map(paraRede);

export function livrosDaRede(v: unknown): LivroRede[] {
  if (!Array.isArray(v)) return [];
  const texto = (x: unknown, max: number) => (typeof x === 'string' ? x.slice(0, max) : '');
  const vistos = new Set<string>();
  return v.slice(0, 32).flatMap((x) => {
    const id = (x as { id?: unknown } | null)?.id;
    if (typeof id !== 'string' || !ID_LIVRO.test(id) || id === ID_BASICO || vistos.has(id)) return [];
    vistos.add(id);
    const o = x as { nome?: unknown; sigla?: unknown; versao?: unknown };
    return [{ id, nome: texto(o.nome, 80) || id, sigla: texto(o.sigla, 8), versao: texto(o.versao, 20) }];
  });
}
