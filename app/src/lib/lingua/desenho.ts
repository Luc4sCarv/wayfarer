// O desenho de uma letra como peças que se mexem depois: mão livre alisada, reta, curva de puxar e círculo. Do que está
// aqui saem os traços (listas de pontos) que o texto, a fonte e o arquivo usam. TS puro, num quadro de 100 × 100.
/** Um traço de uma letra desenhada: x0, y0, x1, y1… de 0 a 100. */
export type Traco = number[];

export type Forma = 'livre' | 'reta' | 'curva' | 'circulo';
export interface Peca {
  f: Forma;
  /** livre: os pontos por onde passa; reta: início e fim; curva: início, meio (por onde passa) e fim; círculo: centro e raios */
  p: number[];
}
export type Ponto = [number, number];

const r1 = (v: number) => Math.round(v * 10) / 10;
const preso = (v: number) => r1(Math.max(0, Math.min(100, v)));
export const pontosDe = (p: readonly number[]): Ponto[] => Array.from({ length: p.length >> 1 }, (_, i) => [p[i * 2], p[i * 2 + 1]]);
const lista = (pts: readonly Ponto[]) => pts.flatMap(([x, y]) => [preso(x), preso(y)]);

/** Tira os pontos que quase não mudam o desenho (Douglas-Peucker). */
export function simplificar(pts: readonly Ponto[], folga = 1.6): Ponto[] {
  if (pts.length < 3) return [...pts];
  const [a, b] = [pts[0], pts[pts.length - 1]];
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
  let longe = 0, i = 0;
  for (let k = 1; k < pts.length - 1; k++) {
    const e = d < 0.01 ? Math.hypot(pts[k][0] - a[0], pts[k][1] - a[1]) : Math.abs(dy * (pts[k][0] - a[0]) - dx * (pts[k][1] - a[1])) / d;
    if (e > longe) [longe, i] = [e, k];
  }
  if (longe <= folga) return [a, b];
  return [...simplificar(pts.slice(0, i + 1), folga).slice(0, -1), ...simplificar(pts.slice(i), folga)];
}

/** O tremido da mão some: cada ponto vira a média com os vizinhos (as pontas ficam). */
function assentar(pts: readonly Ponto[]): Ponto[] {
  return pts.map((p, i) => (i === 0 || i === pts.length - 1 ? p : [(pts[i - 1][0] + 2 * p[0] + pts[i + 1][0]) / 4, (pts[i - 1][1] + 2 * p[1] + pts[i + 1][1]) / 4]));
}

/** Um risco à mão vira poucos pontos, que depois se podem mover. */
export function maoLivre(riscado: readonly number[]): Peca {
  const pts = pontosDe(riscado);
  const poucos = simplificar(assentar(assentar(assentar(pts))));
  // dois pontos colados fazem um dente: fica um só (as pontas sempre ficam)
  const r: Ponto[] = [];
  poucos.forEach((p, i) => {
    const fim = i === poucos.length - 1;
    if (r.length && Math.hypot(p[0] - r[r.length - 1][0], p[1] - r[r.length - 1][1]) < 4) {
      if (!fim) return;
      if (r.length > 1) r.pop();
    }
    r.push(p);
  });
  return { f: 'livre', p: lista(r) };
}

/** quina de verdade continua quina; o resto passa macio pelos pontos (Catmull-Rom) */
const QUINA = Math.cos((62 * Math.PI) / 180);
function macio(pts: readonly Ponto[]): Ponto[] {
  if (pts.length < 3) return [...pts];
  const quina = pts.map((p, i) => {
    if (i === 0 || i === pts.length - 1) return true;
    const a = pts[i - 1], b = pts[i + 1];
    const u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]];
    const n = Math.hypot(u[0], u[1]) * Math.hypot(v[0], v[1]);
    return n > 0 && (u[0] * v[0] + u[1] * v[1]) / n < QUINA;
  });
  const r: Ponto[] = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const p1 = pts[i], p2 = pts[i + 1];
    const p0 = quina[i] ? p1 : pts[i - 1], p3 = quina[i + 1] ? p2 : pts[i + 2];
    const passos = Math.max(1, Math.min(14, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 3)));
    // centrípeta: com pontos a distâncias diferentes, a uniforme passa do ponto e faz bico
    const raiz = (a: Ponto, b: Ponto) => Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1]));
    const t01 = raiz(p0, p1), t12 = raiz(p1, p2), t23 = raiz(p2, p3);
    const reta = (j: 0 | 1) => p2[j] - p1[j];
    const m1 = (j: 0 | 1) => (t01 ? reta(j) + t12 * ((p1[j] - p0[j]) / t01 - (p2[j] - p0[j]) / (t01 + t12)) : reta(j));
    const m2 = (j: 0 | 1) => (t23 ? reta(j) + t12 * ((p3[j] - p2[j]) / t23 - (p3[j] - p1[j]) / (t12 + t23)) : reta(j));
    for (let k = 1; k <= passos; k++) {
      const t = k / passos, t2 = t * t, t3 = t2 * t;
      const c = (j: 0 | 1) => (2 * t3 - 3 * t2 + 1) * p1[j] + (t3 - 2 * t2 + t) * m1(j) + (3 * t2 - 2 * t3) * p2[j] + (t3 - t2) * m2(j);
      r.push([c(0), c(1)]);
    }
  }
  return r;
}

/** Os pontos do traço, para desenhar. */
export function tracoDe(x: Peca): Traco {
  const p = x.p;
  if (x.f === 'livre') return lista(macio(pontosDe(p)));
  if (x.f === 'reta') return lista(pontosDe(p));
  if (x.f === 'curva') {
    const [ax, ay, mx, my, bx, by] = p;
    // o meio está na curva; o puxador da parábola fica no dobro da distância
    const cx = 2 * mx - (ax + bx) / 2, cy = 2 * my - (ay + by) / 2;
    return lista(Array.from({ length: 21 }, (_, i) => {
      const t = i / 20, s = 1 - t;
      return [s * s * ax + 2 * s * t * cx + t * t * bx, s * s * ay + 2 * s * t * cy + t * t * by] as Ponto;
    }));
  }
  const [cx, cy, rx, ry] = p;
  return lista(Array.from({ length: 33 }, (_, i) => [cx + rx * Math.cos((i * Math.PI) / 16), cy + ry * Math.sin((i * Math.PI) / 16)] as Ponto));
}
export const tracosDe = (pecas: readonly Peca[]): Traco[] => pecas.map(tracoDe);

/** Letra desenhada antes desta versão: cada traço vira uma peça que se mexe. */
export const pecasDeTracos = (tracos: readonly Traco[]): Peca[] => tracos.map((t) => (t.length === 4 ? { f: 'reta', p: [...t] } : { f: 'livre', p: lista(simplificar(pontosDe(t))) }));

// ---------- os pontos de pegar ----------
export const alcas = (x: Peca): Ponto[] => (x.f === 'circulo' ? [[x.p[0], x.p[1]], [x.p[0] + x.p[2], x.p[1]], [x.p[0], x.p[1] + x.p[3]]] : pontosDe(x.p));

export function moverAlca(x: Peca, i: number, [px, py]: Ponto): Peca {
  if (x.f === 'circulo') {
    const [cx, cy, rx, ry] = x.p;
    if (i === 0) return { ...x, p: [preso(px), preso(py), rx, ry] };
    return { ...x, p: i === 1 ? [cx, cy, Math.max(2, r1(Math.abs(px - cx))), ry] : [cx, cy, rx, Math.max(2, r1(Math.abs(py - cy)))] };
  }
  const p = [...x.p];
  p[i * 2] = preso(px);
  p[i * 2 + 1] = preso(py);
  return { ...x, p };
}
/** Leva a peça inteira, sem deixar nenhum ponto sair do quadro. */
export function mover(x: Peca, dx: number, dy: number): Peca {
  const t = pontosDe(tracoDe(x));
  const [xs, ys] = [t.map((p) => p[0]), t.map((p) => p[1])];
  const ax = Math.max(-Math.min(...xs), Math.min(100 - Math.max(...xs), dx)), ay = Math.max(-Math.min(...ys), Math.min(100 - Math.max(...ys), dy));
  return { ...x, p: x.p.map((v, i) => (x.f === 'circulo' && i > 1 ? v : r1(v + (i % 2 ? ay : ax)))) };
}
export const espelhar = (x: Peca, eixo: 'lados' | 'cima'): Peca => ({ ...x, p: x.p.map((v, i) => (x.f === 'circulo' && i > 1 ? v : i % 2 === (eixo === 'lados' ? 0 : 1) ? r1(100 - v) : v)) });
export const mesmaPeca = (a: Peca, b: Peca) => a.f === b.f && a.p.join() === b.p.join();

/** A peça mais perto do ponto, até `ate` de distância; -1 se nenhuma. */
export function pecaEm(pecas: readonly Peca[], [x, y]: Ponto, ate = 6): number {
  let melhor = -1, d = ate;
  pecas.forEach((q, i) => {
    const t = pontosDe(tracoDe(q));
    t.forEach((a, k) => {
      const b = t[k + 1] ?? a;
      const vx = b[0] - a[0], vy = b[1] - a[1], n = vx * vx + vy * vy;
      const s = n ? Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / n)) : 0;
      const e = Math.hypot(a[0] + s * vx - x, a[1] + s * vy - y);
      if (e <= d) [d, melhor] = [e, i];
    });
  });
  return melhor;
}

export const PASSO = 10;
/** O ímã: a ponta de um traço que esteja perto, senão o ponto da grade. */
export function imantar([x, y]: Ponto, pecas: readonly Peca[] = []): Ponto {
  for (const q of pecas) for (const [a, b] of q.f === 'circulo' ? [] : [pontosDe(q.p)[0], pontosDe(q.p).at(-1)!]) if (Math.hypot(a - x, b - y) < 4) return [a, b];
  return [Math.round(x / PASSO) * PASSO, Math.round(y / PASSO) * PASSO];
}
