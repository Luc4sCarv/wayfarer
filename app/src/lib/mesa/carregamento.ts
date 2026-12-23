// Tela de carregamento do mapa na mesa do jogador (Y14b): números do progresso real (partes de 192 KiB recebidas) e aviso de conexão lenta. TS puro.
import { BYTES_POR_PARTE } from '../rede/imagens';
import type { ProgressoImagem } from '../rede/estado';

/** abaixo disto (MB/s, média desde o início) o aviso de conexão lenta aparece, depois de alguns segundos */
export const TAXA_LENTA_MBS = 0.4;
export const ESPERA_AVISO_MS = 3000;
/** sem chegar nenhuma parte por tanto tempo = parou */
export const PARADA_MS = 6000;
const MB = 1024 * 1024;

export interface ResumoCarregamento {
  /** 0..1 */
  fracao: number;
  percentual: number;
  mbRecebidos: number;
  /** estimado pelas partes (a última parte costuma ser menor) */
  mbTotal: number;
  taxaMBs: number;
  lenta: boolean;
  parada: boolean;
  /** "12,3 de 48,0 MB (25%)" */
  texto: string;
}

const fmt = (n: number) => n.toFixed(1).replace('.', ',');

export function resumoCarregamento(p: ProgressoImagem, agora: number): ResumoCarregamento {
  const total = Math.max(1, p.total);
  const fracao = Math.min(1, Math.max(0, p.recebidas / total));
  const mbRecebidos = (p.recebidas * BYTES_POR_PARTE) / MB;
  const mbTotal = (total * BYTES_POR_PARTE) / MB;
  const decorrido = Math.max(0, agora - p.desde);
  const taxaMBs = decorrido > 0 ? mbRecebidos / (decorrido / 1000) : 0;
  const incompleto = p.recebidas < total;
  const parada = incompleto && agora - p.ultimoEm >= PARADA_MS;
  const lenta = incompleto && !parada && decorrido >= ESPERA_AVISO_MS && taxaMBs < TAXA_LENTA_MBS;
  const percentual = Math.floor(fracao * 100);
  return { fracao, percentual, mbRecebidos, mbTotal, taxaMBs, lenta, parada, texto: `${fmt(Math.min(mbRecebidos, mbTotal))} de ${fmt(mbTotal)} MB (${percentual}%)` };
}
