// Alinhar o mapa à grade em 3 passos (âncora, escala, ajuste fino). TS puro.
//
// Modelo: a grade fica parada no mundo (linhas em dx + k*tam, dy + k*tam). A imagem tem escala `s` (px do mundo por px
// da imagem) e posição (x, y) do canto superior esquerdo. O alinhamento acha escala e posição tais que
//   1) o ponto-âncora da imagem (um canto de célula do desenho do mapa) cai numa interseção da grade;
//   2) a célula do desenho do mapa (medida pela amostra 3x3) ocupa exatamente `tam` px.
import type { Pt } from './geometria';

export interface Imagem {
  /** posição do canto superior esquerdo no mundo */
  x: number;
  y: number;
  /** px do mundo por px da imagem */
  escala: number;
  largura: number;
  altura: number;
}

export interface GradeFixa {
  tam: number;
  dx: number;
  dy: number;
}

export const ESCALA_MIN = 0.01;
export const ESCALA_MAX = 100;
export const PASSO_FINO = 1;
export const PASSO_SHIFT = 10;
/** Em cada clique/seta a célula do desenho muda 0,1 px da imagem (Shift: 1 px). */
export const PASSO_CELULA = 0.1;
export const AMOSTRA = 3;

const limitar = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
export const passoDe = (shift: boolean) => (shift ? PASSO_SHIFT : PASSO_FINO);

/** Ponto do mundo -> ponto da imagem (px da imagem). */
export const mundoParaImagem = (im: Imagem, p: Pt): Pt => ({ x: (p.x - im.x) / im.escala, y: (p.y - im.y) / im.escala });
/** Ponto da imagem -> ponto do mundo. */
export const imagemParaMundo = (im: Imagem, p: Pt): Pt => ({ x: im.x + p.x * im.escala, y: im.y + p.y * im.escala });

/** Mantém o ponto da imagem dentro da imagem. */
export const limitarNaImagem = (im: Imagem, p: Pt): Pt => ({ x: limitar(p.x, 0, im.largura), y: limitar(p.y, 0, im.altura) });

/** Passo 1: move a âncora (em px da imagem) por setas (dx, dy em passos). */
export const moverAncora = (im: Imagem, a: Pt, dx: number, dy: number, shift = false): Pt =>
  limitarNaImagem(im, { x: a.x + dx * passoDe(shift), y: a.y + dy * passoDe(shift) });

/** Passo 2: tamanho da célula do desenho (em px da imagem) que dá escala `s` com a grade de `tam`. */
export const celulaDaEscala = (escala: number, tam: number) => tam / escala;
export const escalaDaCelula = (celulaImg: number, tam: number) => limitar(tam / celulaImg, ESCALA_MIN, ESCALA_MAX);

/**
 * Passo 2, arrastando a alça do canto inferior direito da amostra 3x3: `ancora` é o canto superior esquerdo da amostra
 * e `alca` onde o ponteiro está (ambos no mundo, com a imagem na escala `escalaAtual`). Devolve o tamanho da célula em px da imagem.
 */
export function celulaPorArrasto(ancoraMundo: Pt, alca: Pt, escalaAtual: number): number {
  const lado = (Math.abs(alca.x - ancoraMundo.x) + Math.abs(alca.y - ancoraMundo.y)) / 2; // media dos dois eixos
  return Math.max(1, lado / (AMOSTRA * escalaAtual));
}

/** Setas ↑/↓ no passo 2: ↑ aumenta a escala (a célula do desenho encolhe). */
export const ajustarCelula = (celulaImg: number, sentido: 1 | -1, shift = false): number =>
  Math.max(1, celulaImg - sentido * PASSO_CELULA * (shift ? PASSO_SHIFT : 1));

export interface Resultado {
  x: number;
  y: number;
  escala: number;
}

/**
 * Aplica âncora + célula do desenho: escala = tam / celulaImg e posição tal que a âncora cai na interseção da grade
 * mais próxima da posição atual da imagem (a imagem anda o mínimo).
 */
export function resultadoAlinhamento(im: Imagem, ancora: Pt, celulaImg: number, g: GradeFixa): Resultado {
  const escala = escalaDaCelula(celulaImg, g.tam);
  // posição do mundo em que a âncora deve ficar (qualquer interseção): escolhe a que mantém a imagem mais perto
  const idealX = im.x + ancora.x * escala; // onde a âncora cairia sem mover a imagem
  const idealY = im.y + ancora.y * escala;
  const kx = Math.round((idealX - g.dx) / g.tam);
  const ky = Math.round((idealY - g.dy) / g.tam);
  const alvoX = g.dx + kx * g.tam;
  const alvoY = g.dy + ky * g.tam;
  return { escala, x: alvoX - ancora.x * escala, y: alvoY - ancora.y * escala };
}

/** Passo 3: move a imagem (botões X/Y +/-, setas, arrasto). */
export const deslocar = (r: Resultado, dx: number, dy: number): Resultado => ({ ...r, x: r.x + dx, y: r.y + dy });

export type EixoArrasto = 'xy' | 'x' | 'y';
/**
 * Passo 3: o que o ponteiro agarrou. Perto de uma interseção move os dois eixos; perto só de uma linha vertical move X;
 * só de uma horizontal move Y; longe de tudo, null. Coordenadas do mundo; `tol` em px do mundo.
 */
export function eixoAgarrado(p: Pt, g: GradeFixa, tol: number): EixoArrasto | null {
  const resto = (v: number, o: number) => {
    const m = (((v - o) % g.tam) + g.tam) % g.tam;
    return Math.min(m, g.tam - m);
  };
  const perX = resto(p.x, g.dx) <= tol;
  const perY = resto(p.y, g.dy) <= tol;
  if (perX && perY) return 'xy';
  if (perX) return 'x';
  if (perY) return 'y';
  return null;
}

/** Passo 3: `Reset` volta ao resultado do passo 2. */
export const reiniciarAjuste = (base: Resultado): Resultado => ({ ...base });

/** Texto "X: 100.00" da barra (2 casas, ponto decimal como no resto da interface de números técnicos). */
export const fmt2 = (n: number) => n.toFixed(2);
