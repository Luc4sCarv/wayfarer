// O que o quadro precisa saber do mundo em volta: as entradas, as relações entre elas e como abrir uma. Quem monta é a
// tela dos murais; o quadro não conhece os arquivos. Nada do que é só do mestre passa por aqui.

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
export interface MundoDoQuadro {
  /** `null` = a entrada não existe mais (ou está na lixeira) */
  entrada(id: string): CartaoDeEntrada | null;
  lista: { id: string; nome: string; tipo: string; tipoNome: string }[];
  /** o que `a` é de `b`, pelas relações da Biblioteca */
  relacoes(a: string, b: string): string[];
  /** grava a relação; falso se não deu */
  relacionar(a: string, b: string, p: { tipo: string; invertida?: boolean; rotulo?: string; inverso?: string }): boolean;
  abrir(id: string): void;
  criar(nome: string): string;
}
