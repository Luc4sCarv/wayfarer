// Contexto do assistente de criação: os passos leem o rascunho e a análise daqui e alteram por `alterar`
// (que depois limpa só o que dependia da mudança e guarda os avisos).
import { getContext, setContext } from 'svelte';
import type { Catalogo } from '../regras/tipos';
import type { Analise, PassoId, Rascunho, Validacao, ValidacaoTotal } from '../regras/criacao';

export interface AssistCtx {
  readonly r: Rascunho;
  /** ficha montada a partir do rascunho + cálculos */
  readonly an: Analise;
  readonly cat: Catalogo;
  /** validação do passo aberto */
  readonly val: Validacao;
  /** validação de todos os passos (Resumo) */
  readonly total: ValidacaoTotal;
  /** sobe quando as magias terminam de carregar */
  readonly magiasCarregadas: boolean;
  alterar(fn: (r: Rascunho) => void): void;
  ir(passo: PassoId): void;
  /** envio/remoção da imagem do personagem (só no aplicativo) */
  readonly retratoPode: boolean;
  readonly retratoUrl: string;
  readonly retratoErro: string;
  enviarRetrato(arq: File): Promise<void>;
  removerRetrato(): Promise<void>;
  /** número aleatório em [0,1) (arrow: pode ser passado como RNG) */
  readonly rolar: () => number;
}

const CHAVE = Symbol('assistente');
export const fornecerAssist = (c: AssistCtx) => setContext(CHAVE, c);
export const usarAssist = () => getContext<AssistCtx>(CHAVE);

/** Liga/desliga um id numa lista (com limite opcional: o mais antigo sai). */
export function alternar(lista: string[], id: string, limite?: number) {
  const i = lista.indexOf(id);
  if (i >= 0) lista.splice(i, 1);
  else {
    lista.push(id);
    if (limite !== undefined) while (lista.length > limite) lista.shift();
  }
}

/** Marca/desmarca uma opção de uma escolha da raça (no máximo `qtd`; a mais antiga sai). */
export function marcarEscolha(mapa: Record<string, number[]>, chave: string, i: number, qtd: number) {
  const atual = mapa[chave] ?? [];
  mapa[chave] = atual.includes(i) ? atual.filter((x) => x !== i) : [...atual, i].slice(-qtd);
}

/** Troca o valor de um seletor posicional (perícias/poderes escolhidos), mantendo as posições. */
export function definirPosicao(lista: string[], i: number, valor: string, tamanho: number): string[] {
  const nova = Array.from({ length: tamanho }, (_, k) => lista[k] ?? '');
  nova[i] = valor;
  return nova;
}
