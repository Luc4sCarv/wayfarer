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
export type MolduraId = (typeof MOLDURAS)[number]['id'];
export const ehMoldura = (v: unknown): v is MolduraId => MOLDURAS.some((m) => m.id === v);

/** Tamanho máximo do resumo público da história (o que os outros jogadores leem). */
export const MAX_HISTORIA_RESUMO = 2000;
/** no token: o mestre tirou a moldura, mesmo que o dono tenha escolhido uma */
export const SEM_MOLDURA = 'nenhuma';
export type MolduraToken = MolduraId | typeof SEM_MOLDURA;
export const ehMolduraToken = (v: unknown): v is MolduraToken => v === SEM_MOLDURA || ehMoldura(v);
