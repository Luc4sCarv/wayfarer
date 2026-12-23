// Grade do painel de Dados: monta a expressão de cada clique. TS puro.
import { SUFIXO_MOD, type ModDado } from '../dados';
import type { Visibilidade } from './chat';

export interface LinhaDado {
  id: 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20' | 'd100' | 'fudge';
  rotulo: string;
  /** número de faces; 'f' = Fudge */
  faces: number | 'f';
}
export const LINHAS_DADOS: LinhaDado[] = [
  { id: 'd4', rotulo: 'D4', faces: 4 },
  { id: 'd6', rotulo: 'D6', faces: 6 },
  { id: 'd8', rotulo: 'D8', faces: 8 },
  { id: 'd10', rotulo: 'D10', faces: 10 },
  { id: 'd12', rotulo: 'D12', faces: 12 },
  { id: 'd20', rotulo: 'D20', faces: 20 },
  { id: 'd100', rotulo: 'D100', faces: 100 },
  { id: 'fudge', rotulo: 'Fudge', faces: 'f' },
];

export const ABAS_VISIBILIDADE: { id: Visibilidade; nome: string; dica: string }[] = [
  { id: 'todos', nome: 'Todos', dica: 'Todos na mesa veem o resultado' },
  { id: 'mestre', nome: 'Mestre', dica: 'Só você e o mestre veem o resultado' },
  { id: 'secreto', nome: 'Secreto', dica: 'Só você vê o resultado' },
];

export const MODS: { mod: ModDado; rotulo: string; curto: string; nome: string }[] = [
  { mod: 'explode', rotulo: '!', curto: 'Explode', nome: 'Explodir: cada máximo rola um dado extra' },
  { mod: 'composto', rotulo: '!!', curto: 'Composto', nome: 'Explodir composto: o extra soma no mesmo dado' },
  { mod: 'penetrante', rotulo: '!p', curto: 'Penetrante', nome: 'Penetrante: explode e cada extra vale -1' },
];

/** Expressão de um clique na grade ("3d6!", "4dF"). O Fudge não explode: ignora o modificador. */
export function expressaoGrade(linha: LinhaDado, qtd: number, mod: ModDado | null = null): string {
  if (linha.faces === 'f') return `${qtd}dF`;
  return `${qtd}d${linha.faces}${mod ? SUFIXO_MOD[mod] : ''}`;
}
