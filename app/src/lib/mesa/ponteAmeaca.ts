// A ficha de uma ameaça em janela separada do Windows: a mesa (janela principal) é a dona dos dados. A janela pede e mostra;
// tudo o que se clica nela volta para a mesa e acontece lá (chat, mapa, mira). As duas conversam por BroadcastChannel.
import type { AmeacaMestre } from './ameacas';
import type { Token } from './tokens';

export const CANAL_AMEACA = 'wayfarer-ameaca-v1';

/** o que o painel usa de cada token da ameaça */
export type TokenDaJanela = Pick<Token, 'id' | 'nome' | 'condicoes'>;
export interface EstadoAmeaca {
  mesaId: string;
  ameaca: AmeacaMestre;
  url: string | null;
  tokens: TokenDaJanela[];
  padrao: string | null;
}
export type Acao = 'mudar' | 'colocar' | 'ataque' | 'teste' | 'dano' | 'imagem' | 'mensagem' | 'lancar';
export type RecadoAmeaca =
  | { tipo: 'ola' | 'tchau' | 'fim' | 'mesa'; id: string }
  | { tipo: 'estado'; id: string; estado: EstadoAmeaca }
  | { tipo: 'acao'; id: string; acao: Acao; args: unknown[] };

/** estas continuam no mapa ou num seletor da mesa: a janela principal vem para a frente */
export const PEDE_A_MESA: ReadonlySet<Acao> = new Set<Acao>(['colocar', 'ataque', 'imagem', 'lancar']);

/** cópia sem as amarras do Svelte (o canal só leva dado simples) */
export const simples = <T>(v: T): T => JSON.parse(JSON.stringify(v ?? null)) as T;
