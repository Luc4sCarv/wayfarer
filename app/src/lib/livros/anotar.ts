// As anotações de livro (docs/dados/livros.md, item 5) postas em dia na hora de gravar a ficha: o que entra depois
// da criação (subir de nível, Editar, inventário) também precisa ser anotado para aparecer como "Faltando" sem o livro.
import { catalogo } from '../conteudo';
import type { Ficha } from '../regras/tipos';
import { infoDoLivro } from './instalados';
import { registrarLivros } from './origem';

/**
 * A ficha com `deLivros` em dia. `antes`: as anotações já gravadas, que valem para o que está com o livro desligado.
 * Sem nada a mudar (o caso de quem só usa o Básico), devolve o próprio objeto.
 */
export function anotarLivros(f: Ficha, antes?: Ficha['deLivros']): Ficha {
  const junto = antes || f.deLivros ? { ...antes, ...f.deLivros } : undefined;
  const novo = registrarLivros(junto ? { ...f, deLivros: junto } : f, catalogo, (id) => infoDoLivro(id)?.nome);
  if (JSON.stringify(novo) === JSON.stringify(f.deLivros)) return f;
  if (novo) return { ...f, deLivros: novo };
  const { deLivros: _, ...resto } = f;
  return resto as Ficha;
}
