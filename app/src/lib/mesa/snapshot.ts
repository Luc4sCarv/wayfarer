// Snapshot da mesa no app do jogador: SÓ o que ele estava vendo logo antes da sessão acabar (a página atual como o servidor
// a mostra a ele), para abrir a campanha offline. Nada além disso é guardado: a página do jogador já vem filtrada do
// servidor (sem camada Mestre, sem tokens ocultos, sem outras páginas) e aqui tiramos de novo, por garantia.
import type { Pagina } from './paginas';
import { idsDeImagens } from './tokens';
import { luzDeJson } from './luz';
import { idsDeLivros } from '../livros/preferencias';

export const VERSAO_SNAPSHOT = 1;

export interface SnapshotJogo {
  v: number;
  /** ISO de quando foi gravado */
  salvoEm: string;
  campanhaNome: string;
  /** a página atual como o jogador a via */
  pagina: Pagina;
  /** imagens da página (fundo e tokens): id -> data URL */
  imagens: Record<string, string>;
  /** livros além do Básico que a mesa usava (ausente = nenhum) */
  livros?: string[];
}

/** Cópia segura: camada Mestre vazia e só as imagens usadas pela página. */
export function montarSnapshot(campanhaNome: string, mapa: Pagina | null, imagens: Record<string, string>, agora: Date = new Date(), livros: readonly string[] = []): SnapshotJogo | null {
  if (!mapa) return null;
  const pagina: Pagina = { ...mapa, objetos: { ...mapa.objetos, mestre: [] } };
  const usadas: Record<string, string> = {};
  for (const id of idsDeImagens(pagina)) if (imagens[id]) usadas[id] = imagens[id];
  return { v: VERSAO_SNAPSHOT, salvoEm: agora.toISOString(), campanhaNome, pagina, imagens: usadas, ...(livros.length ? { livros: [...livros] } : {}) };
}

/** Sem as imagens (quando o armazenamento não comporta): o mapa abre sem o fundo/figuras. */
export const semImagens = (s: SnapshotJogo): SnapshotJogo => ({ ...s, imagens: {} });

export function snapshotValido(v: unknown): SnapshotJogo | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  if (o.v !== VERSAO_SNAPSHOT || typeof o.pagina !== 'object' || !o.pagina || typeof (o.pagina as { id?: unknown }).id !== 'string') return null;
  const imagens: Record<string, string> = {};
  if (o.imagens && typeof o.imagens === 'object') for (const [k, x] of Object.entries(o.imagens)) if (typeof x === 'string' && x.startsWith('data:')) imagens[k] = x;
  const livros = idsDeLivros(o.livros);
  return { v: VERSAO_SNAPSHOT, ...(livros.length ? { livros } : {}), salvoEm: typeof o.salvoEm === 'string' ? o.salvoEm : '', campanhaNome: typeof o.campanhaNome === 'string' ? o.campanhaNome : '', pagina: { ...(o.pagina as Pagina), luz: luzDeJson((o.pagina as { luz?: unknown }).luz) }, imagens };
}
