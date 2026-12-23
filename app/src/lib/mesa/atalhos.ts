// Atalhos de teclado da mesa: a lista mostrada em Configurações e a interpretação dos "avançados" (estilo Roll20).
// TS puro. Os atalhos antigos (Delete, Ctrl+D, [ ], Ctrl+[ ], Esc, Ctrl+Z dos desenhos) continuam nos componentes deles
// e valem sempre; só estes daqui ligam e desligam em Configurações → Atalhos avançados.
import type { CamadaId } from './paginas';

export interface TeclaEvento {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  /** o foco está num campo de texto (input, textarea, select, contenteditable) */
  emCampo: boolean;
}

export type AcaoAtalho =
  | { t: 'camada'; camada: CamadaId }
  | { t: 'selecionarTudo' }
  | { t: 'enquadrar' }
  | { t: 'paginas' };

/** 1 a 4 trocam a camada ativa, na ordem do seletor de camadas. */
export const TECLA_CAMADA: Record<string, CamadaId> = { '1': 'tokens', '2': 'mestre', '3': 'mapa', '4': 'frente' };

/** Devolve a ação do atalho avançado, ou null se a tecla não é um (ou não vale para o papel / o foco). */
export function atalhoAvancado(e: TeclaEvento, ehMestre: boolean): AcaoAtalho | null {
  if (e.emCampo || e.altKey) return null;
  const k = e.key.toLowerCase();
  const ctrl = e.ctrlKey || e.metaKey;
  if (ctrl) {
    if (e.shiftKey || !ehMestre) return null;
    if (k === 'a') return { t: 'selecionarTudo' };
    return null;
  }
  if (e.shiftKey) return null;
  if (k === 'home') return { t: 'enquadrar' };
  if (!ehMestre) return null;
  if (k === 'p') return { t: 'paginas' };
  const camada = TECLA_CAMADA[k];
  return camada ? { t: 'camada', camada } : null;
}

export interface InfoAtalho {
  teclas: string;
  descricao: string;
  /** só vale com "Atalhos avançados" ligado */
  avancado?: boolean;
  soMestre?: boolean;
}
export interface GrupoAtalhos {
  grupo: string;
  itens: InfoAtalho[];
}

export const GRUPOS_ATALHOS: GrupoAtalhos[] = [
  {
    grupo: 'Mapa',
    itens: [
      { teclas: 'Roda do mouse', descricao: 'Aproxima e afasta o mapa' },
      { teclas: 'Home', descricao: 'Enquadra a página na tela', avancado: true },
      { teclas: 'P', descricao: 'Abre e fecha o menu de páginas', avancado: true, soMestre: true },
      { teclas: '1, 2, 3, 4', descricao: 'Camada ativa: Tokens, Mestre, Mapa, Frente', avancado: true, soMestre: true },
      { teclas: 'Clique longo (parado) no mapa', descricao: 'Ping; o mestre, com Shift, puxa a visão dos jogadores' },
      { teclas: 'N', descricao: 'Combate: passa para o próximo turno', soMestre: true },
      { teclas: 'Esc', descricao: 'Fecha menus e painéis; cancela o arrasto' },
    ],
  },
  {
    grupo: 'Tokens',
    itens: [
      { teclas: 'Ctrl + A', descricao: 'Seleciona todos os tokens da camada ativa', avancado: true, soMestre: true },
      { teclas: 'Ctrl + C, Ctrl + X, Ctrl + V', descricao: 'Copia, recorta e cola a seleção (tokens, luzes, paredes, peças, desenhos): a cópia cai perto do ponteiro, também em outra página (sempre ligados; o jogador só cola desenhos e textos)' },
      { teclas: 'Ctrl + D', descricao: 'Duplica a seleção (uma casa ao lado)' },
      { teclas: 'Delete ou Backspace', descricao: 'Apaga a seleção (com vários itens, pergunta antes)' },
      { teclas: 'Arrastar no vazio', descricao: 'Selecionar: desenha um retângulo azul e seleciona o que cai dentro; clicar no vazio ou Esc limpa' },
      { teclas: 'Shift ou Ctrl + clique / arrastar', descricao: 'Soma ou tira da seleção' },
      { teclas: 'Arrastar um selecionado', descricao: 'Move todos os selecionados juntos' },
      { teclas: '[ e ]', descricao: 'Gira o token 45 graus', soMestre: true },
      { teclas: 'Ctrl + [ e Ctrl + ]', descricao: 'Desce e sobe o token na pilha (com Shift: fundo e topo)', soMestre: true },
      { teclas: 'Alt ao arrastar', descricao: 'Ignora a grade enquanto arrasta' },
      { teclas: 'Shift + clique, Shift + arrastar', descricao: 'Soma tokens à seleção (clique) ou seleciona uma área (arrastar)' },
      { teclas: 'Esc', descricao: 'Limpa a seleção' },
      { teclas: 'Tab', descricao: 'Esconde ou mostra as barras de PV e PM de todos os tokens (com o foco no mapa)' },
    ],
  },
  {
    grupo: 'Desenhos',
    itens: [{ teclas: 'Ctrl + Z, Ctrl + Y', descricao: 'Desfaz e refaz desenhos, textos e medidas (os tokens não têm histórico)' }],
  },
];
