// Registro dos sistemas de jogo. Para acrescentar um, inclua uma entrada aqui (e veja docs/fabula-o-que-falta.md).
export interface Sistema {
  /** vai no nome das chaves e pastas dos dados e no convite da mesa: não muda depois de publicado */
  id: string;
  /** nome que a ficha e a campanha gravam */
  nome: string;
  /** false = aparece como "Em preparação" e não dá para entrar */
  disponivel: boolean;
  resumo: string;
}

export const SISTEMA_PADRAO_ID = 'tormenta20';

/** Só no desenvolvimento e nos testes: sistemas de mentira, para provar que os dados ficam separados. */
const CH_DE_TESTE = 'wayfarer-sistemas-de-teste';
function deTeste(): Sistema[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(CH_DE_TESTE) ?? '[]');
    if (!Array.isArray(ids)) return [];
    return ids.filter((i): i is string => typeof i === 'string' && /^[a-z0-9-]+$/.test(i)).map((id) => ({ id, nome: `Teste ${id}`, disponivel: true, resumo: 'Sistema de mentira, só nos testes.' }));
  } catch {
    return [];
  }
}

export const SISTEMAS: Sistema[] = [
  { id: SISTEMA_PADRAO_ID, nome: 'Tormenta20', disponivel: true, resumo: 'Fantasia e aventura em Arton.' },
  { id: 'fabula-ultima', nome: 'Fabula Ultima', disponivel: false, resumo: 'Em preparação.' },
  { id: 'dnd-5e', nome: 'D&D 5e', disponivel: false, resumo: 'Em preparação.' },
  { id: 'pathfinder-2e', nome: 'Pathfinder 2e', disponivel: false, resumo: 'Em preparação.' },
  // no app publicado import.meta.env.DEV é falso e nada disto entra
  ...(import.meta.env.DEV ? deTeste() : []),
];

export const sistemaPorId = (id: string | null | undefined): Sistema => SISTEMAS.find((s) => s.id === id) ?? SISTEMAS[0];
