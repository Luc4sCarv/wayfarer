// Os mundos são livros: a cor do couro e o símbolo da capa. Sem escolha, cada mundo ganha uma cor pelo id (sempre a mesma).
import type { LivroDoMundo } from '../modelo';

export interface CorDeCapa {
  nome: string;
  couro: string;
  /** a beira e a dobra */
  sombra: string;
  /** letras, filete e símbolo */
  tinta: string;
}
export const CORES_DE_CAPA: readonly CorDeCapa[] = [
  { nome: 'Vinho', couro: '#6d1f2b', sombra: '#38101a', tinta: '#ecd08a' },
  { nome: 'Azul-noite', couro: '#22395e', sombra: '#101d33', tinta: '#ecd08a' },
  { nome: 'Verde-mata', couro: '#275040', sombra: '#122a21', tinta: '#ecd08a' },
  { nome: 'Couro', couro: '#7a4a27', sombra: '#3f2412', tinta: '#f5dfa8' },
  { nome: 'Preto', couro: '#26262b', sombra: '#0f0f12', tinta: '#dcc27c' },
  { nome: 'Roxo', couro: '#4a2c66', sombra: '#261437', tinta: '#ecd08a' },
  { nome: 'Petróleo', couro: '#1c5660', sombra: '#0c2c32', tinta: '#f0d99b' },
  { nome: 'Ferrugem', couro: '#93411f', sombra: '#4d1f0c', tinta: '#f8dfa6' },
  { nome: 'Cinza', couro: '#55606b', sombra: '#2b323a', tinta: '#f3e6c2' },
  { nome: 'Pergaminho', couro: '#dcc79a', sombra: '#a68c58', tinta: '#4b2f14' },
];
export const EMBLEMAS = [
  ['letra', 'Primeira letra'], ['bigorna', 'Bigorna'], ['espadas', 'Espadas'], ['coroa', 'Coroa'], ['castelo', 'Castelo'], ['escudo', 'Escudo'], ['caveira', 'Caveira'], ['chama', 'Chama'],
  ['sol', 'Sol'], ['lua', 'Lua'], ['estrela', 'Estrela'], ['olho', 'Olho'], ['montanha', 'Montanhas'], ['pinheiro', 'Árvore'], ['bussola', 'Bússola'], ['ancora', 'Âncora'], ['pena', 'Pena'], ['gema', 'Gema'],
] as const;
export type EmblemaId = (typeof EMBLEMAS)[number][0];

export function livroDe(m: { id: string; livro?: LivroDoMundo }): LivroDoMundo {
  if (m.livro) return m.livro;
  let h = 7;
  for (const c of m.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { cor: h % 9, emblema: 'letra' };
}
