import { campanhasDeJson, type Campanha } from './campanhas';
import { ameacasDeJson, ameacasParaJson, chaveAmeacas, type AmeacaMestre } from './mesa/ameacas';

const CH_CAMPANHAS = 'wayfarer-campanhas-v1';
const CH_NOME = 'wayfarer-nome-v1';
export const NOME_PADRAO = '';

export function carregarCampanhas(): Campanha[] {
  try {
    return campanhasDeJson(localStorage.getItem(CH_CAMPANHAS));
  } catch {
    return [];
  }
}

/** Retorna false se não coube (cota do localStorage). */
export function salvarCampanhas(l: Campanha[]): boolean {
  try {
    localStorage.setItem(CH_CAMPANHAS, JSON.stringify(l));
    return true;
  } catch {
    return false;
  }
}

export function carregarNome(): string {
  try {
    return localStorage.getItem(CH_NOME)?.trim() || NOME_PADRAO;
  } catch {
    return NOME_PADRAO;
  }
}

export function salvarNome(n: string): void {
  try {
    localStorage.setItem(CH_NOME, n.trim());
  } catch {
    /* ignora */
  }
}

// ---- fichas ----
import { carregarListaFichas, type FichaSalva } from './fichas';

export const CH_FICHAS = 'wayfarer-fichas-v1';
const CH_FICHA_ANTIGA = 'vtt-t20-ficha-v1'; // autosave de ficha única (fase 1-2)

export function carregarFichas(): FichaSalva[] {
  try {
    return carregarListaFichas(localStorage.getItem(CH_FICHAS), localStorage.getItem(CH_FICHA_ANTIGA));
  } catch {
    return [];
  }
}

export function salvarFichas(l: FichaSalva[]): boolean {
  try {
    localStorage.setItem(CH_FICHAS, JSON.stringify(l));
    return true;
  } catch {
    return false;
  }
}

// ---- barra lateral ----
import { lateralDeJson, type EstadoLateral } from './lateral';
const CH_LATERAL = 'wayfarer-lateral-v1';
export function carregarLateral(): EstadoLateral {
  try {
    return lateralDeJson(localStorage.getItem(CH_LATERAL));
  } catch {
    return lateralDeJson(null);
  }
}
export function salvarLateral(e: EstadoLateral): void {
  try {
    localStorage.setItem(CH_LATERAL, JSON.stringify(e));
  } catch {
    /* ignora */
  }
}

// ---- sistema de jogo ativo ----
import { SISTEMA_PADRAO_ID, sistemaPorId } from './sistemas';
export const CH_SISTEMA = 'sistemaAtivo';
export function carregarSistemaId(): string {
  try {
    return sistemaPorId(localStorage.getItem(CH_SISTEMA)).id;
  } catch {
    return SISTEMA_PADRAO_ID;
  }
}
export function salvarSistemaId(id: string): void {
  try {
    localStorage.setItem(CH_SISTEMA, id);
  } catch {
    /* ignora */
  }
}

// ---- mesa do jogador ----
import { chatDeJson, chaveChat, limitarMensagens, type Mensagem } from './mesa/chat';
import { posicaoDeJson, posicaoOpcionalDeJson, type Posicao } from './mesa/mapa';

export function carregarChat(mesaId: string): Mensagem[] {
  try {
    return chatDeJson(localStorage.getItem(chaveChat(mesaId)));
  } catch {
    return [];
  }
}
export function salvarChat(mesaId: string, l: Mensagem[]): void {
  try {
    localStorage.setItem(chaveChat(mesaId), JSON.stringify(limitarMensagens(l)));
  } catch {
    /* ignora */
  }
}

const CH_BARRA = 'wayfarer-mesa-barra-v1';
export function carregarPosicaoBarra(): Posicao {
  try {
    return posicaoDeJson(localStorage.getItem(CH_BARRA));
  } catch {
    return posicaoDeJson(null);
  }
}
export function salvarPosicaoBarra(p: Posicao): void {
  try {
    localStorage.setItem(CH_BARRA, JSON.stringify(p));
  } catch {
    /* ignora */
  }
}

const CH_ZOOM = 'wayfarer-mesa-zoom-v1';
export function carregarPosicaoZoom(): Posicao | null {
  try {
    return posicaoOpcionalDeJson(localStorage.getItem(CH_ZOOM));
  } catch {
    return null;
  }
}
export function salvarPosicaoZoom(p: Posicao): void {
  try {
    localStorage.setItem(CH_ZOOM, JSON.stringify(p));
  } catch {
    /* ignora */
  }
}

// ---- largura do painel direito da mesa ----
import { painelDeJson } from './mesa/painel';
const CH_PAINEL = 'wayfarer-mesa-painel-v1';
export function carregarLarguraPainel(janela: number): number {
  try {
    return painelDeJson(localStorage.getItem(CH_PAINEL), janela);
  } catch {
    return painelDeJson(null, janela);
  }
}
export function salvarLarguraPainel(l: number): void {
  try {
    localStorage.setItem(CH_PAINEL, String(Math.round(l)));
  } catch {
    /* ignora */
  }
}

// ---- anotações e ferramentas da mesa ----
import { anotacoesDeJson, anotacoesParaJson, chaveAnotacoes, configDeJson, configPadrao, type Anotacao, type ConfigFerramentas } from './mesa/anotacoes';

export function carregarAnotacoes(mesaId: string): Anotacao[] {
  try {
    return anotacoesDeJson(localStorage.getItem(chaveAnotacoes(mesaId)));
  } catch {
    return [];
  }
}
export function salvarAnotacoes(mesaId: string, l: Anotacao[]): void {
  try {
    localStorage.setItem(chaveAnotacoes(mesaId), anotacoesParaJson(l));
  } catch {
    /* ignora */
  }
}

const CH_FERRAMENTAS = 'wayfarer-mesa-ferramentas-v1';
export function carregarConfigFerramentas(): ConfigFerramentas {
  try {
    return configDeJson(localStorage.getItem(CH_FERRAMENTAS));
  } catch {
    return configPadrao();
  }
}
export function salvarConfigFerramentas(c: ConfigFerramentas): void {
  try {
    localStorage.setItem(CH_FERRAMENTAS, JSON.stringify(c));
  } catch {
    /* ignora */
  }
}

// ---- páginas do mapa (lado do mestre, por mesa) ----
import { estadoDeJson, estadoInicialPaginas, estadoParaJson, type EstadoPaginas, type PadroesPagina } from './mesa/paginas';

export const chavePaginas = (mesaId: string) => `wayfarer-paginas-v1-${mesaId}`;
export function carregarPaginas(mesaId: string, padroes?: PadroesPagina): EstadoPaginas {
  try {
    return estadoDeJson(localStorage.getItem(chavePaginas(mesaId)), padroes);
  } catch {
    return estadoInicialPaginas(padroes);
  }
}
/** false se não coube (cota do localStorage). */
export function salvarPaginas(mesaId: string, e: EstadoPaginas): boolean {
  try {
    localStorage.setItem(chavePaginas(mesaId), estadoParaJson(e));
    return true;
  } catch {
    return false;
  }
}
export function apagarPaginas(mesaId: string): void {
  try {
    localStorage.removeItem(chavePaginas(mesaId));
  } catch {
    /* ignora */
  }
}

// ---- posição da barra do mapa (mestre) ----
const CH_BARRA_MAPA = 'wayfarer-mesa-barra-mapa-v1';
export function carregarPosicaoBarraMapa(): Posicao | null {
  try {
    return posicaoOpcionalDeJson(localStorage.getItem(CH_BARRA_MAPA));
  } catch {
    return null;
  }
}
export function salvarPosicaoBarraMapa(p: Posicao): void {
  try {
    localStorage.setItem(CH_BARRA_MAPA, JSON.stringify(p));
  } catch {
    /* ignora */
  }
}

// ---------- ameaças do mestre (por mesa) ----------
export function carregarAmeacas(mesaId: string): AmeacaMestre[] {
  try {
    return ameacasDeJson(localStorage.getItem(chaveAmeacas(mesaId)));
  } catch {
    return [];
  }
}
/** false se não coube (cota do localStorage). */
export function salvarAmeacas(mesaId: string, l: AmeacaMestre[]): boolean {
  try {
    localStorage.setItem(chaveAmeacas(mesaId), ameacasParaJson(l));
    return true;
  } catch {
    return false;
  }
}
export function apagarAmeacas(mesaId: string): void {
  try {
    localStorage.removeItem(chaveAmeacas(mesaId));
  } catch {
    /* ignora */
  }
}
