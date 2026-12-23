// Chat flutuante (Y8b): quando fica transparente, quando fecha sozinho e quando entra sozinho, minimizado (início do combate). TS puro.

/** sem mouse em cima, foco nem mensagem nova por este tempo, a janela fica transparente */
export const CHAT_TRANSPARENTE_APOS_MS = 5000;
/** sem uso por mais que isto, a janela fecha */
export const CHAT_FECHA_APOS_MS = 5 * 60 * 1000;
/** opacidade da janela transparente (ainda dá para ver que está ali) */
export const CHAT_OPACIDADE_ESMAECIDO = 0.35;

export type SituacaoChat = 'ativo' | 'transparente' | 'fechar';

export interface UsoChat {
  /** mouse em cima ou foco dentro da janela */
  dentro: boolean;
  /** último clique/tecla/rolagem dentro, ou a abertura */
  ultimoUso: number;
  /** chegada da última mensagem */
  ultimaMensagem: number;
}

/**
 * - 'fechar': ninguém usou (clique, tecla, mouse) há mais de 5 min e o mouse não está em cima;
 * - 'transparente': mouse fora e nem uso nem mensagem nova há alguns segundos;
 * - 'ativo': o resto.
 */
export function situacaoDoChat(agora: number, uso: UsoChat): SituacaoChat {
  if (uso.dentro) return 'ativo';
  if (agora - uso.ultimoUso > CHAT_FECHA_APOS_MS) return 'fechar';
  const ultima = Math.max(uso.ultimoUso, uso.ultimaMensagem);
  return agora - ultima > CHAT_TRANSPARENTE_APOS_MS ? 'transparente' : 'ativo';
}

/** o combate acabou de começar (de parado para ativo): o chat aparece minimizado para todos. Entrar na mesa com o combate em curso não abre. */
export const combateComecou = (antes: boolean | null, agora: boolean): boolean => antes === false && agora;
