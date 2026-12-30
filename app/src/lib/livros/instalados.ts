// Os livros que vêm no app. O Livro Básico é carregado direto em conteudo.ts; o conteúdo dos outros só é lido
// quando o livro é ligado (um pedaço do app por arquivo). Os livros de mentira de app/testes-dados/livros só
// existem no desenvolvimento e nos testes.
import { CATEGORIAS, ID_BASICO, porOrdem, type Categoria, type Entrada, type InfoLivro, type Pacote } from './juntar';
import { SISTEMA_ATIVO_ID } from '../sistemaAtivo';

type Carregar = () => Promise<unknown>;

const infos = import.meta.glob('../../../../data/*/livro.json', { eager: true, import: 'default' }) as Record<string, InfoLivro>;
const arquivos = import.meta.glob(['../../../../data/*/*.json', '../../../../data/*/classes/*.json', '!../../../../data/*/livro.json', '!../../../../data/livro-basico/**'], { import: 'default' }) as Record<string, Carregar>;

/** chave do localStorage com os ids dos livros de mentira que aparecem (só no desenvolvimento) */
export const CH_LIVROS_DE_TESTE = 'wayfarer-livros-de-teste';

function deTeste(): { infos: Record<string, InfoLivro>; arquivos: Record<string, Carregar> } {
  // no app publicado import.meta.env.DEV é falso e nada disto entra
  if (import.meta.env.DEV) {
    const i = import.meta.glob('../../../testes-dados/livros/*/livro.json', { eager: true, import: 'default' }) as Record<string, InfoLivro>;
    const a = import.meta.glob(['../../../testes-dados/livros/*/*.json', '../../../testes-dados/livros/*/classes/*.json', '!../../../testes-dados/livros/*/livro.json'], { import: 'default' }) as Record<string, Carregar>;
    let pedidos: string[] | null = null;
    if (import.meta.env.MODE !== 'test') {
      try {
        const v: unknown = JSON.parse(globalThis.localStorage?.getItem(CH_LIVROS_DE_TESTE) ?? '[]');
        pedidos = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
      } catch {
        pedidos = [];
      }
    }
    return { infos: Object.fromEntries(Object.entries(i).filter(([, x]) => !pedidos || pedidos.includes(x.id))), arquivos: a };
  }
  return { infos: {}, arquivos: {} };
}

const teste = deTeste();
const todosInfos = { ...infos, ...teste.infos };
const todosArquivos = { ...arquivos, ...teste.arquivos };
/** pasta de cada livro (o caminho até ela, com a barra) */
const pastaDe = new Map(Object.entries(todosInfos).map(([caminho, i]) => [i.id, caminho.slice(0, caminho.lastIndexOf('/') + 1)]));

/** Todos os livros do sistema aberto, o Básico primeiro. */
export const LIVROS: InfoLivro[] = Object.values(todosInfos)
  .filter((i) => i.sistema === SISTEMA_ATIVO_ID || i.id === ID_BASICO)
  .sort(porOrdem);

export const infoDoLivro = (id: string): InfoLivro | undefined => LIVROS.find((i) => i.id === id);

/** Os ids pedidos que estão instalados (sem o Básico, que vale sempre), na ordem de juntar. */
export function instaladosNaOrdem(ids: readonly string[]): string[] {
  return LIVROS.filter((i) => i.id !== ID_BASICO && ids.includes(i.id)).map((i) => i.id);
}

const cache = new Map<string, Promise<Pacote>>();

async function lerPacote(info: InfoLivro): Promise<Pacote> {
  const pasta = pastaDe.get(info.id)!;
  const entradas: Partial<Record<Categoria, Entrada[]>> = {};
  const meus = Object.entries(todosArquivos).filter(([caminho]) => caminho.startsWith(pasta)).sort(([a], [b]) => a.localeCompare(b));
  const lidos = await Promise.all(meus.map(async ([caminho, carregar]) => [caminho.slice(pasta.length), (await carregar()) as { entradas?: Entrada[] }] as const));
  for (const [arquivo, json] of lidos) {
    const categoria = arquivo.startsWith('classes/') ? 'classes' : CATEGORIAS[arquivo.replace(/\.json$/, '') as keyof typeof CATEGORIAS];
    if (categoria) (entradas[categoria] ??= []).push(...(json.entradas ?? []));
  }
  return { info, entradas };
}

export function carregarPacote(id: string): Promise<Pacote> {
  const info = infoDoLivro(id);
  if (!info || id === ID_BASICO) return Promise.reject(new Error(`Livro não instalado: ${id}`));
  let p = cache.get(id);
  if (!p) {
    p = lerPacote(info);
    cache.set(id, p);
    // falhou (arquivo não carregou): a próxima vez tenta de novo
    p.catch(() => cache.delete(id));
  }
  return p;
}
