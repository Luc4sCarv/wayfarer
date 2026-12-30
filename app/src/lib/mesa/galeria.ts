// Galeria de Artes da mesa (Fase 8.0.7): busca na biblioteca e o que fazer ao puxar uma imagem para o mapa. TS puro.
import { writable } from 'svelte/store';
import type { ComoColocar } from './imagens';

export interface ArteLista {
  nome: string;
  categoria: string;
  caminho: string;
}

const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const semExtensao = (n: string) => n.replace(/\.[^.]+$/, '');

/** Nome para mostrar (sem extensão). */
export const rotuloDaArte = (a: Pick<ArteLista, 'nome'>) => semExtensao(a.nome);

/** a arte está na pasta (ou numa subpasta dela)? '' = qualquer pasta. */
export const naPasta = (artePasta: string, pasta: string) => !pasta || artePasta === pasta || artePasta.startsWith(`${pasta}/`);

/** Filtra por texto (nome ou pasta, sem acento nem maiúsculas) e por pasta, incluindo subpastas ('' = todas). */
export function filtrarArtes<T extends ArteLista>(artes: T[], busca: string, categoria = ''): T[] {
  const termos = semAcento(busca).split(/\s+/).filter(Boolean);
  return artes.filter((a) => {
    if (!naPasta(a.categoria, categoria)) return false;
    const alvo = semAcento(`${a.nome} ${a.categoria}`);
    return termos.every((t) => alvo.includes(t));
  });
}

/** Onde a arte vai: a escolha de "Colocar como" (imagem, token ou fundo). Shift ao soltar/clicar força o fundo. */
export const destinoDaArte = (como: ComoColocar, shift: boolean): ComoColocar => (shift ? 'fundo' : como);

/** Quantos px o ponteiro anda até um clique na miniatura virar arrasto. */
export const LIMIAR_ARRASTO_ARTE = 6;

/** O ponto (cliente) está dentro do retângulo? */
export const dentroDe = (r: { left: number; right: number; top: number; bottom: number }, x: number, y: number) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

/** Sobe a cada mudança na biblioteca (envio de arquivo): as galerias abertas recarregam a lista. */
export const versaoGaleria = writable(0);
export const avisarMudancaGaleria = () => versaoGaleria.update((v) => v + 1);
