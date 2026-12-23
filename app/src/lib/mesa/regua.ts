// Régua da mesa: ajuste ao grid e distância em metros, pela regra de movimento do Tormenta20. TS puro.
//
// Livro Básico, cap. "Combate" > Movimentação > "Diagonais" (Referencia_Tormenta20.md, ~linha 54430):
// "Em um mapa, mover-se na diagonal custa o dobro. Ou seja, andar 1,5m (1 quadrado) na diagonal
// conta como 3m (2 quadrados)." Logo cada passo diagonal custa 2 quadrados (3 m) e cada passo reto
// custa 1 quadrado (1,5 m); não é a regra alternada de 1/2.
import { GRADE_PX } from './mapa';
import { distanciaNaGrade, distanciaReta, encaixar, escalaPadrao, siglaUnidade, type ContextoGrade } from './geometria';

export const METROS_POR_CELULA = 1.5;
export const CUSTO_DIAGONAL = 2;

export interface Pt {
  x: number;
  y: number;
}
export type Ajuste = 'centro' | 'canto' | 'livre';
export type FormaRegua = 'linha' | 'cone' | 'circulo';
export const AJUSTES: { id: Ajuste; nome: string }[] = [
  { id: 'centro', nome: 'Centro da célula' },
  { id: 'canto', nome: 'Canto da célula' },
  { id: 'livre', nome: 'Livre' },
];
export const FORMAS_REGUA: { id: FormaRegua; nome: string }[] = [
  { id: 'linha', nome: 'Linha' },
  { id: 'cone', nome: 'Cone' },
  { id: 'circulo', nome: 'Círculo' },
];

/** Prende o ponto ao grid (coordenadas do mapa; a grade tem origem em 0,0). */
export function ajustar(p: Pt, ajuste: Ajuste, tam = GRADE_PX): Pt {
  if (ajuste === 'livre') return { x: p.x, y: p.y };
  if (ajuste === 'canto') return { x: Math.round(p.x / tam) * tam, y: Math.round(p.y / tam) * tam };
  return { x: (Math.floor(p.x / tam) + 0.5) * tam, y: (Math.floor(p.y / tam) + 0.5) * tam };
}

export interface Medida {
  /** passos em cada eixo (quadrados) */
  dx: number;
  dy: number;
  diagonais: number;
  retos: number;
  /** custo em quadrados (diagonal conta 2) */
  celulas: number;
  metros: number;
}

/** Distância entre dois pontos: dx/dy arredondados em quadrados; diagonal custa o dobro. */
export function medirLinha(a: Pt, b: Pt, tam = GRADE_PX): Medida {
  const dx = Math.round(Math.abs(b.x - a.x) / tam);
  const dy = Math.round(Math.abs(b.y - a.y) / tam);
  const diagonais = Math.min(dx, dy);
  const retos = Math.max(dx, dy) - diagonais;
  const celulas = retos + CUSTO_DIAGONAL * diagonais;
  return { dx, dy, diagonais, retos, celulas, metros: celulas * METROS_POR_CELULA };
}

/** Raio/comprimento (cone e círculo): distância reta, em metros. */
export function medirRaio(a: Pt, b: Pt, tam = GRADE_PX): { celulas: number; metros: number } {
  const celulas = Math.hypot(b.x - a.x, b.y - a.y) / tam;
  return { celulas, metros: celulas * METROS_POR_CELULA };
}

/** Medida da forma: linha usa a regra de diagonais; cone e círculo, o raio. */
export function medir(forma: FormaRegua, a: Pt, b: Pt, tam = GRADE_PX): { celulas: number; metros: number } {
  return forma === 'linha' ? medirLinha(a, b, tam) : medirRaio(a, b, tam);
}

const num = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
export const formatarMetros = (m: number) => `${num(m)} m`;
export const formatarCelulas = (c: number) => `${num(c)} ${Math.abs(c - 1) < 1e-9 ? 'célula' : 'células'}`;
export const rotuloMedida = (forma: FormaRegua, a: Pt, b: Pt, tam = GRADE_PX) => {
  const m = medir(forma, a, b, tam);
  return `${formatarMetros(m.metros)} · ${formatarCelulas(m.celulas)}`;
};

/** Triângulo do cone: ponta em `a`, abertura final igual ao comprimento (meio ângulo ~26,6°). */
export function trianguloCone(a: Pt, b: Pt): [Pt, Pt, Pt] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  // perpendicular de meio comprimento
  const px = -dy / 2;
  const py = dx / 2;
  return [a, { x: b.x + px, y: b.y + py }, { x: b.x - px, y: b.y - py }];
}

/** Evento para a rede (futuro): quem quiser transmitir medições assina `onmedicao`. */
export interface EventoMedicao {
  forma: FormaRegua;
  a: Pt;
  b: Pt;
  /** distância na unidade da escala da página (metros, no padrão) */
  metros: number;
  unidade?: string;
  celulas: number;
  permanente: boolean;
  /** "Mostrar para outros" no momento da medição */
  mostrarParaOutros: boolean;
}

export type Exibicao = 'instantaneo' | 'permanente';
export interface ConfigRegua {
  forma: FormaRegua;
  ajuste: Ajuste;
  exibicao: Exibicao;
  mostrarParaOutros: boolean;
}
export const configReguaPadrao = (): ConfigRegua => ({ forma: 'linha', ajuste: 'centro', exibicao: 'instantaneo', mostrarParaOutros: true });

// ---------- régua pela grade e escala da página ----------
// A regra de diagonal, a escala por célula e a unidade vêm da página (`ContextoGrade`); o padrão é o do Tormenta20
// (1,5 m por célula, diagonal custa o dobro), igual às funções acima.
export const contextoPadrao = (): ContextoGrade => ({ tipo: 'quadrado', tam: GRADE_PX, dx: 0, dy: 0, escala: escalaPadrao() });

/** Prende o ponto à grade da página (quadrada, hex ou isométrica). */
export function ajustarNaGrade(p: Pt, ajuste: Ajuste, g: ContextoGrade): Pt {
  return ajuste === 'livre' ? { x: p.x, y: p.y } : encaixar(p, ajuste, g);
}

/** Medida da forma na grade da página: `celulas` é o custo; `valor` já está na unidade da escala. */
export function medirNaGrade(forma: FormaRegua, a: Pt, b: Pt, g: ContextoGrade): { celulas: number; valor: number } {
  return forma === 'linha' ? distanciaNaGrade(a, b, g) : distanciaReta(a, b, g);
}

export const formatarDistancia = (valor: number, g: ContextoGrade) => `${num(valor)} ${siglaUnidade(g.escala.unidade)}`;
export function rotuloNaGrade(forma: FormaRegua, a: Pt, b: Pt, g: ContextoGrade) {
  const m = medirNaGrade(forma, a, b, g);
  return `${formatarDistancia(m.valor, g)} · ${formatarCelulas(m.celulas)}`;
}
