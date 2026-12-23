// Visibilidade 2D (Fase 9): polígono do que se enxerga a partir de um ponto, com paredes como segmentos. TS puro.
// Algoritmo: raycasting angular. Para cada ponta de segmento lança três raios (a ponta e um pouco para cada lado), acha o
// obstáculo mais próximo de cada um, ordena pelo ângulo e liga os pontos de impacto: o resultado é um leque (polígono
// estrelado em torno da origem). Com alcance finito os raios são limitados e acrescentam-se raios igualmente espaçados
// para o contorno ficar redondo.
import type { Pt } from './geometria';

export interface Seg {
  a: Pt;
  b: Pt;
}
export interface Limites {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const EPS_ANGULO = 1e-4;
const EPS = 1e-9;

/** Distância de um ponto a um segmento. */
export function distanciaPontoSegmento(p: Pt, s: Seg): number {
  const dx = s.b.x - s.a.x;
  const dy = s.b.y - s.a.y;
  const c = dx * dx + dy * dy;
  if (c < EPS) return Math.hypot(p.x - s.a.x, p.y - s.a.y);
  const t = Math.max(0, Math.min(1, ((p.x - s.a.x) * dx + (p.y - s.a.y) * dy) / c));
  return Math.hypot(p.x - (s.a.x + t * dx), p.y - (s.a.y + t * dy));
}

/**
 * Distância (em múltiplos de `|d|`) ao longo do raio origem + t*d até o segmento, ou null se não cruza.
 * `d` não precisa ser unitário.
 */
function acertoRaio(ox: number, oy: number, dx: number, dy: number, s: Seg): number | null {
  const sx = s.b.x - s.a.x;
  const sy = s.b.y - s.a.y;
  const den = dx * sy - dy * sx;
  if (Math.abs(den) < EPS) return null; // paralelos
  const ax = s.a.x - ox;
  const ay = s.a.y - oy;
  const t = (ax * sy - ay * sx) / den;
  const u = (ax * dy - ay * dx) / den;
  if (t < 0 || u < -1e-9 || u > 1 + 1e-9) return null;
  return t;
}

/** O segmento (p -> q) cruza algum dos segmentos? Encostar só na ponta de uma parede também conta como cruzar. */
export function caminhoCruza(p: Pt, q: Pt, segs: readonly Seg[]): boolean {
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  if (Math.abs(dx) < EPS && Math.abs(dy) < EPS) return false;
  for (const s of segs) {
    const sx = s.b.x - s.a.x;
    const sy = s.b.y - s.a.y;
    const den = dx * sy - dy * sx;
    if (Math.abs(den) < EPS) continue;
    const ax = s.a.x - p.x;
    const ay = s.a.y - p.y;
    const t = (ax * sy - ay * sx) / den;
    const u = (ax * dy - ay * dx) / den;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return true;
  }
  return false;
}

/**
 * Polígono visível a partir de `o`. `raio` (px) limita o alcance (null = só os limites do mapa). `passos` é o número
 * de raios extras igualmente espaçados quando há raio (mais = contorno mais redondo, mais lento).
 * Sem nenhum segmento o resultado é o retângulo `limites` (ou o círculo, se houver raio).
 */
export function poligonoDeVisao(o: Pt, segs: readonly Seg[], limites: Limites, raio: number | null = null, passos = 64): Pt[] {
  const R = raio !== null && raio > 0 ? raio : null;
  // só interessam as paredes que podem aparecer no alcance
  const caixa: Limites = R ? { x0: Math.max(limites.x0, o.x - R), y0: Math.max(limites.y0, o.y - R), x1: Math.min(limites.x1, o.x + R), y1: Math.min(limites.y1, o.y + R) } : limites;
  const moldura: Seg[] = [
    { a: { x: limites.x0, y: limites.y0 }, b: { x: limites.x1, y: limites.y0 } },
    { a: { x: limites.x1, y: limites.y0 }, b: { x: limites.x1, y: limites.y1 } },
    { a: { x: limites.x1, y: limites.y1 }, b: { x: limites.x0, y: limites.y1 } },
    { a: { x: limites.x0, y: limites.y1 }, b: { x: limites.x0, y: limites.y0 } },
  ];
  const perto = segs.filter((s) => !(Math.max(s.a.x, s.b.x) < caixa.x0 || Math.min(s.a.x, s.b.x) > caixa.x1 || Math.max(s.a.y, s.b.y) < caixa.y0 || Math.min(s.a.y, s.b.y) > caixa.y1));
  const todos = [...perto, ...moldura];

  const angulos: number[] = [];
  const mais = (a: number) => angulos.push(a - EPS_ANGULO, a, a + EPS_ANGULO);
  for (const s of todos) {
    mais(Math.atan2(s.a.y - o.y, s.a.x - o.x));
    mais(Math.atan2(s.b.y - o.y, s.b.x - o.x));
  }
  if (R) for (let i = 0; i < passos; i++) angulos.push((i / passos) * Math.PI * 2 - Math.PI);
  angulos.sort((a, b) => a - b);

  const pontos: Pt[] = [];
  let ultimo = NaN;
  for (const a of angulos) {
    if (a === ultimo) continue;
    ultimo = a;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    let t = Infinity;
    for (const s of todos) {
      const h = acertoRaio(o.x, o.y, dx, dy, s);
      if (h !== null && h < t) t = h;
    }
    if (!Number.isFinite(t)) continue;
    if (R && t > R) t = R;
    pontos.push({ x: o.x + dx * t, y: o.y + dy * t });
  }
  return pontos;
}

/** O ponto está dentro do polígono (regra par-ímpar)? */
export function pontoNoPoligono(p: Pt, poli: readonly Pt[]): boolean {
  let dentro = false;
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
    const a = poli[i];
    const b = poli[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro;
  }
  return dentro;
}
