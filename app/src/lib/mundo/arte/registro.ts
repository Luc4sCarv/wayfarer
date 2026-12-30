// O registro das construções de cidade: cada civilização se inscreve aqui (nome, categoria, tamanho no chão e desenhos).
// Os ids vão gravados nos mapas: não mude um id que já existe.
import type { Desenho } from './formas';
import { KX, KY, Obra } from './obra';

export type CategoriaDeCidade = 'casas' | 'comercio' | 'poder' | 'fe' | 'defesa' | 'rua';
export type Porta = 'frente' | 'leste' | 'oeste' | 'costas';

/** de que povo é a arquitetura */
export const CIVILIZACOES = [
  { id: 'humana', nome: 'Humana medieval' },
  { id: 'ana', nome: 'Anã' },
  { id: 'elfica', nome: 'Élfica' },
  { id: 'deserto', nome: 'Do deserto' },
  { id: 'oriental', nome: 'Oriental' },
  { id: 'nordica', nome: 'Nórdica' },
  { id: 'orc', nome: 'Orc e goblin' },
  { id: 'ruinas', nome: 'Cidade em ruínas' },
] as const;
export type Civilizacao = (typeof CIVILIZACOES)[number]['id'];
export const ehCivilizacao = (v: unknown): v is Civilizacao => CIVILIZACOES.some((c) => c.id === v);

export interface Predio {
  id: string;
  nome: string;
  cat: CategoriaDeCidade;
  /** sem civilização, serve a todas (rua e praça) */
  civ?: Civilizacao;
  /** quantos desenhos */
  n: number;
  /** telhado ou bandeira mudam de cor */
  cor?: boolean;
  /** a cor com que entra, se não for a de sempre */
  tom?: string;
  /** tamanho com que entra, em pontos do mapa (o mesmo da caixa do desenho) */
  lado: number;
  /** o lugar que ocupa no chão: largura e fundo, em pontos do mapa */
  pe: [number, number];
  busca?: string;
  /** que desenho usar conforme o lado da rua */
  viradas?: Record<Porta, number[]>;
}

export type F = (o: Obra) => void;
export const PREDIOS: Predio[] = [];
export const DESENHOS_DE_PREDIO: Record<string, ((d: Desenho) => void)[]> = {};
export const predioPorId = new Map<string, Predio>();
/** o chão do desenho fica abaixo do meio: fração do tamanho (a ordem de quem cobre quem vem daqui) */
export const CHAO_DO_PREDIO = 0.32;

export interface OpcoesDePredio {
  cor?: boolean;
  tom?: string;
  busca?: string;
  viradas?: Record<Porta, number[]>;
}
export function inscrever(civ: Civilizacao | undefined, cat: CategoriaDeCidade, id: string, nome: string, lado: number, pe: [number, number], desenhos: F[], o: OpcoesDePredio = {}) {
  const p: Predio = { id, nome, cat, ...(civ ? { civ } : {}), n: desenhos.length, lado, pe, ...o };
  PREDIOS.push(p);
  predioPorId.set(id, p);
  DESENHOS_DE_PREDIO[id] = desenhos.map((f) => (d: Desenho) => f(new Obra(lado, d)));
}
/**
 * Uma casa com várias frentes mais os dois lados e os fundos, para o Bairro virar cada uma para a sua rua.
 * `f(o, v, porta)`: `v` é a variação (0 a `frentes - 1`).
 */
export function casas(civ: Civilizacao, id: string, nome: string, lado: number, w: number, d: number, frentes: number, f: (o: Obra, v: number, porta: Porta) => void, o: OpcoesDePredio = {}) {
  const lista: F[] = Array.from({ length: frentes }, (_, v) => (obra: Obra) => f(obra, v, 'frente'));
  lista.push((obra) => f(obra, 0, 'leste'), (obra) => f(obra, 1 % frentes, 'oeste'), (obra) => f(obra, 0, 'costas'));
  inscrever(civ, 'casas', id, nome, lado, [w + KX * d, KY * d + 6], lista, {
    ...o,
    viradas: { frente: [...Array(frentes).keys()], leste: [frentes], oeste: [frentes + 1], costas: [frentes + 2] },
  });
}
/** onde o bloco de largura `w` e fundo `d` começa, para o desenho (com o lado que recua) ficar no meio */
export const x0De = (w: number, d: number) => -(w + KX * d) / 2;
