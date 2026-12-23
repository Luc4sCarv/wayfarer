// Sussurros no chat: quem pode receber, contagem de não lidos por pessoa e texto do aviso. TS puro.
import type { AlvoSussurro, Mensagem } from './chat';
import type { JogadorOnline, PapelRede } from '../rede/protocolo';

/** `id` vazio = o mestre (o jogador só tem ele; para o mestre, cada jogador tem o próprio id). */
export const ID_MESTRE = '';

/**
 * Para quem esta pessoa pode sussurrar: o mestre, a cada jogador conectado; o jogador, só ao mestre
 * (o servidor só entrega sussurro a jogador vindo do mestre).
 */
export function alvosDeSussurro(papel: PapelRede, jogadores: JogadorOnline[], meuId: string): AlvoSussurro[] {
  if (papel !== 'mestre') return [{ id: ID_MESTRE, nome: 'Mestre' }];
  return jogadores
    .filter((j) => j.papel === 'jogador' && j.id !== meuId)
    .map((j) => ({ id: j.id, nome: j.nome, ...(j.resumo?.personagem && j.resumo.personagem !== j.nome ? { outros: [j.resumo.personagem] } : {}) }));
}

/** Mensagem de texto sussurrada que veio de outra pessoa (não a minha). */
export const sussurroRecebido = (m: Mensagem, meuId: string): m is Mensagem & { tipo: 'texto'; sussurro: NonNullable<Extract<Mensagem, { tipo: 'texto' }>['sussurro']> } =>
  m.tipo === 'texto' && !!m.sussurro && !!m.sussurro.deId && m.sussurro.deId !== meuId;

/** Com quem é a conversa desta mensagem: para o mestre, quem mandou; para o jogador, sempre o mestre. */
export const chaveDaConversa = (m: Mensagem & { tipo: 'texto'; sussurro: { deId: string } }, papel: PapelRede): string => (papel === 'mestre' ? m.sussurro.deId : ID_MESTRE);

export interface NaoLida { n: number; nome: string; ultimoId: string; ultimoTexto: string }
export type NaoLidas = Record<string, NaoLida>;

/** Soma um sussurro recebido à contagem da conversa (imutável). `nome` é o de quem sussurrou. */
export function somarNaoLida(atual: NaoLidas, chave: string, nome: string, m: { id: string; texto: string }): NaoLidas {
  const a = atual[chave];
  return { ...atual, [chave]: { n: (a?.n ?? 0) + 1, nome, ultimoId: m.id, ultimoTexto: m.texto } };
}

/** Zera a conversa `chave` (ou todas, sem chave). */
export function zerarNaoLidas(atual: NaoLidas, chave?: string): NaoLidas {
  if (chave === undefined) return Object.keys(atual).length ? {} : atual;
  if (!(chave in atual)) return atual;
  const { [chave]: _, ...resto } = atual;
  return resto;
}

export const totalNaoLidas = (n: NaoLidas): number => Object.values(n).reduce((s, x) => s + x.n, 0);

/** Texto curto do aviso: `Ana sussurrou: oi...`. */
export function textoDoAviso(nome: string, texto: string, max = 80): string {
  const t = texto.replace(/\s+/g, ' ').trim();
  return `${nome} sussurrou: ${t.length > max ? t.slice(0, max - 1) + '…' : t}`;
}

/**
 * Processa as mensagens novas (as ainda não vistas em `vistas`) e devolve os sussurros recebidos, na ordem.
 * Na primeira leitura (`primeira`), só marca como vistas: o histórico antigo não vira aviso.
 */
export function novosSussurros(mensagens: Mensagem[], vistas: Set<string>, meuId: string, primeira: boolean): (Mensagem & { tipo: 'texto'; sussurro: { deId: string; paraId: string; paraNome: string } })[] {
  const novos: ReturnType<typeof novosSussurros> = [];
  for (const m of mensagens) {
    if (vistas.has(m.id)) continue;
    vistas.add(m.id);
    if (!primeira && sussurroRecebido(m, meuId)) novos.push(m);
  }
  return novos;
}
