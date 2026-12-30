// O que o quadro precisa saber do mundo em volta: as entradas, as relações entre elas e como abrir uma. Quem monta é a
// tela dos murais; o quadro não conhece os arquivos. Nada do que é só do mestre passa por aqui.
import type { RelacaoSalva } from '../mundo/modelo';
import type { CoisaNoQuadro } from './modelo';

export interface CartaoDeEntrada {
  id: string;
  nome: string;
  tipo: string;
  tipoNome: string;
  imagem?: string;
  /** começo do texto da entrada, sem marcação */
  resumo: string;
  etiquetas: { nome: string; cor: string }[];
}
export type AchadoNoQuadro = { tipo: 'imagem'; caminho: string } | { tipo: 'entrada' | 'mural' | CoisaNoQuadro['tipo']; id: string; nome: string };
export interface MundoDoQuadro {
  /** a janela "Buscar da biblioteca"; vazio = desistiu */
  buscar(): Promise<AchadoNoQuadro[]>;
  /** o nome e o que é; `null` = não existe mais (ou está na lixeira) */
  coisa(c: CoisaNoQuadro): { nome: string; sub: string } | null;
  abrirCoisa(c: CoisaNoQuadro): void;
  /** `null` = a entrada não existe mais (ou está na lixeira) */
  entrada(id: string): CartaoDeEntrada | null;
  lista: { id: string; nome: string; tipo: string; tipoNome: string }[];
  /** o que `a` é de `b`, pelas relações da Biblioteca */
  relacoes(a: string, b: string): string[];
  /** grava a relação; falso se não deu */
  /** as relações que a pessoa guardou neste mundo */
  relacoesSalvas?: readonly RelacaoSalva[];
  guardarRelacao?(r: Omit<RelacaoSalva, 'id'>): RelacaoSalva;
  relacionar(a: string, b: string, p: { tipo: string; invertida?: boolean; rotulo?: string; inverso?: string }): boolean;
  abrir(id: string): void;
  criar(nome: string): string;
}
