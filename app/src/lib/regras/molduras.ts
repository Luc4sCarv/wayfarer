import { lerMolduraPropria, type MolduraPropriaTexto } from './molduraPropria';

// Molduras de token: os ids que valem (na ficha, no token e na rede). Os desenhos ficam em lib/mesa/moldurasSvg.ts.
export const MOLDURAS = [
  { id: 'ouro', nome: 'Ouro' },
  { id: 'prata', nome: 'Prata' },
  { id: 'ferro', nome: 'Ferro rebitado' },
  { id: 'madeira', nome: 'Madeira' },
  { id: 'runas', nome: 'Runas' },
  { id: 'espinhos', nome: 'Espinhos' },
  { id: 'folhas', nome: 'Folhas' },
  { id: 'pedra', nome: 'Pedra' },
] as const;
export type MolduraPronta = (typeof MOLDURAS)[number]['id'];
/** uma das prontas, ou uma feita pela pessoa (o texto "p1:..." inteiro) */
export type MolduraId = MolduraPronta | MolduraPropriaTexto;
export const ehPronta = (v: unknown): v is MolduraPronta => MOLDURAS.some((m) => m.id === v);
export const ehMoldura = (v: unknown): v is MolduraId => ehPronta(v) || lerMolduraPropria(v) !== null;

/** Tamanho máximo do resumo público da história (o que os outros jogadores leem). */
export const MAX_HISTORIA_RESUMO = 2000;
/** no token: o mestre tirou a moldura, mesmo que o dono tenha escolhido uma */
export const SEM_MOLDURA = 'nenhuma';
export type MolduraToken = MolduraId | typeof SEM_MOLDURA;
export const ehMolduraToken = (v: unknown): v is MolduraToken => v === SEM_MOLDURA || ehMoldura(v);
