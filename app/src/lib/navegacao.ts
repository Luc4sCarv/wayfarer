// Estado de navegação da janela principal (puro, para poder testar).
import { proximaFrase } from './frases';

export type Tela = 'inicio' | 'mapas' | 'fichas' | 'ficha' | 'assistente' | 'diario' | 'homebrew' | 'tokens' | 'config' | 'entrar' | 'mesa' | 'mesa-jogador' | 'mesa-rede' | 'mesa-offline';

export interface EstadoNav {
  tela: Tela;
  fichaId: string | null;
  frase: string;
  /** mesa aberta (tela 'mesa' = mestre, 'mesa-jogador') */
  mesaId?: string | null;
  /** tela de onde a mesa foi aberta ("Sair da mesa" volta para ela) */
  origem?: Tela;
}

/** Vai para uma tela. Ao entrar em Fichas vindo de fora, sorteia frase nova (nunca igual à anterior). */
export function irPara(e: EstadoNav, destino: Tela, rand: () => number = Math.random): EstadoNav {
  const entrando = destino === 'fichas' && e.tela !== 'fichas' && e.tela !== 'ficha' && e.tela !== 'assistente';
  return { ...e, tela: destino, frase: entrando ? proximaFrase(e.frase, rand) : e.frase };
}

export function abrirFichaNav(e: EstadoNav, id: string): EstadoNav {
  return { ...e, tela: 'ficha', fichaId: id };
}

/** Abre a mesa de uma campanha (mestre ou jogador). Sempre volta ao Início. */
export function abrirMesaNav(e: EstadoNav, mesa: { id: string; papel: 'mestre' | 'jogador' }): EstadoNav {
  return { ...e, tela: mesa.papel === 'jogador' ? 'mesa-jogador' : 'mesa', mesaId: mesa.id, origem: 'inicio' };
}

/** "Sair da mesa": volta ao Início. */
export function sairDaMesaNav(e: EstadoNav): EstadoNav {
  return { ...e, tela: 'inicio', mesaId: null, origem: undefined };
}
