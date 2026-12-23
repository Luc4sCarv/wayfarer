// Sistemas de jogo disponíveis. Para adicionar outro, inclua uma entrada aqui.
export interface Sistema {
  id: string;
  nome: string;
}

export const SISTEMAS: Sistema[] = [{ id: 'tormenta20', nome: 'Tormenta20' }];

export const SISTEMA_PADRAO_ID = SISTEMAS[0].id;

export const sistemaPorId = (id: string | null | undefined): Sistema => SISTEMAS.find((s) => s.id === id) ?? SISTEMAS[0];
