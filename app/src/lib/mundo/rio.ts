// A geometria dos rios (e das outras linhas): o caminho suave com largura, o que cruza o quê, mexer nos pontos e o rio que
// desce sozinho até a água. TS puro, sem tela.
import { simplificar, type Linha } from './mapa';

/** pontos seguidos ao longo da curva suave que passa pelos pontos de controle */
export function amostrar(p: number[], passo: number): number[] {
  const n = p.length / 2;
  const r = [p[0], p[1]];
  let ax = p[0], ay = p[1];
  const quad = (cx: number, cy: number, bx: number, by: number) => {
    const k = Math.max(1, Math.ceil((Math.hypot(cx - ax, cy - ay) + Math.hypot(bx - cx, by - cy)) / passo));
    for (let i = 1; i <= k; i++) {
      const t = i / k, u = 1 - t;
      r.push(u * u * ax + 2 * u * t * cx + t * t * bx, u * u * ay + 2 * u * t * cy + t * t * by);
    }
    ax = bx;
    ay = by;
  };
  for (let k = 1; k < n - 1; k++) quad(p[k * 2], p[k * 2 + 1], (p[k * 2] + p[k * 2 + 2]) / 2, (p[k * 2 + 1] + p[k * 2 + 3]) / 2);
  quad((ax + p[n * 2 - 2]) / 2, (ay + p[n * 2 - 1]) / 2, p[n * 2 - 2], p[n * 2 - 1]);
  return r;
}

/** número de 0 a 1 que depende só de quem pede */
export function sorteio(a: number, b = 0): number {
  let n = Math.imul(Math.round(a * 8), 374761393) + Math.imul(Math.round(b * 8), 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
/** ruído suave de uma dimensão, de -1 a 1 */
function onda(x: number, semente: number): number {
  const i = Math.floor(x), f = x - i;
  const a = sorteio(i, semente), b = sorteio(i + 1, semente);
  return (a + (b - a) * f * f * (3 - 2 * f)) * 2 - 1;
}

export interface Tracado {
  /** pontos ao longo do rio, da nascente à foz: x, y */
  p: number[];
  /** meia largura em cada ponto */
  m: number[];
  /** distância da nascente até cada ponto */
  s: number[];
  comprimento: number;
  /** distância em que o rio chega à água; sem foz no mar ou lago, `null` */
  foz: number | null;
  /** número que depende só do começo do rio, para os detalhes não mudarem de lugar */
  semente: number;
  /** na ponta que afina, quanto da margem sobra em cada amostra (sem isto, tudo) */
  afina?: number[];
}

const acumulado = (p: number[]) => {
  const s = [0];
  for (let k = 2; k < p.length; k += 2) s.push(s[s.length - 1] + Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]));
  return s;
};

/**
 * O caminho do rio como é desenhado: a curva suave, mais as voltas pedidas em "Mais curvas" (as pontas ficam onde estão),
 * com a largura indo da nascente à foz, variando de leve, e abrindo onde encontra o mar ou um lago.
 */
/** quem parou quase na água (na praia) segue reto mais um pouco: sem isso o rio termina cortado rente à costa */
function esticarAteAAgua(p: number[], alcance: number, naAgua: (x: number, y: number) => boolean): number[] {
  const n = p.length;
  const x = p[n - 2], y = p[n - 1];
  if (naAgua(x, y)) return p;
  // a direção do fim, olhando um pouco atrás para não seguir um tremor do traço
  let k = n - 4;
  while (k > 0 && Math.hypot(x - p[k], y - p[k + 1]) < alcance) k -= 2;
  const l = Math.hypot(x - p[k], y - p[k + 1]);
  if (!l) return p;
  const ux = (x - p[k]) / l, uy = (y - p[k + 1]) / l;
  for (let d = 3; d <= alcance; d += 3) {
    if (!naAgua(x + ux * d, y + uy * d)) continue;
    const fim = d + alcance * 0.5;
    const passos = Math.ceil(fim / 8);
    const q = p.slice();
    for (let j = 1; j <= passos; j++) q.push(x + (ux * fim * j) / passos, y + (uy * fim * j) / passos);
    return q;
  }
  return p;
}

/** O rio que acaba no meio da terra (sem foz, e longe da beira do mapa, por onde poderia sair) termina em ponta. */
export function afinarPonta(t: Tracado, foz: number, naAgua: (x: number, y: number) => boolean, limite?: [number, number]): Tracado {
  const x = t.p[t.p.length - 2], y = t.p[t.p.length - 1];
  if (t.foz !== null || naAgua(x, y)) return t;
  if (limite && (x < foz * 1.5 || y < foz * 1.5 || x > limite[0] - foz * 1.5 || y > limite[1] - foz * 1.5)) return t;
  const de = Math.min(t.comprimento * 0.6, foz * 8);
  const afina = t.s.map((d) => Math.max(0.06, Math.min(1, (t.comprimento - d) / de) ** 0.8));
  return { ...t, afina, m: t.m.map((v, k) => v * afina[k]) };
}

export function tracado(i: Linha, naAgua?: (x: number, y: number) => boolean): Tracado {
  const semente = Math.floor(sorteio(i.pontos[0], i.pontos[1]) * 1000);
  const foz = i.largura;
  const nasce = i.nascente ?? Math.max(1.2, foz * 0.16);
  let p = amostrar(i.pontos, Math.max(3, Math.min(16, foz * 0.55)));
  let s = acumulado(p);
  if (i.curvas) {
    const total = s[s.length - 1] || 1;
    const volta = Math.max(70, foz * 9);
    const alcance = i.curvas * Math.min(volta * 0.24, total * 0.09);
    const q = p.slice();
    for (let k = 1; k < s.length - 1; k++) {
      const a = k - 1, b = k + 1;
      const tx = p[b * 2] - p[a * 2], ty = p[b * 2 + 1] - p[a * 2 + 1];
      const l = Math.hypot(tx, ty) || 1;
      const ponta = Math.min(1, s[k] / (volta * 0.6), (total - s[k]) / (volta * 0.6));
      // voltas de tamanhos diferentes: o passo e o alcance também são sorteados
      const fase = (s[k] / volta) * Math.PI * 2 + semente + onda(s[k] / (volta * 0.9), semente + 3) * 2.2;
      const d = alcance * ponta * (Math.sin(fase) * (0.75 + 0.55 * onda(s[k] / (volta * 1.3), semente + 5)) + 0.5 * onda(s[k] / (volta * 0.45), semente));
      q[k * 2] = p[k * 2] - (ty / l) * d;
      q[k * 2 + 1] = p[k * 2 + 1] + (tx / l) * d;
    }
    p = q;
    s = acumulado(p);
  }
  if (naAgua) {
    const ate = esticarAteAAgua(p, foz, naAgua);
    if (ate !== p) {
      p = ate;
      s = acumulado(p);
    }
  }
  const n = s.length;
  const comprimento = s[n - 1] || 1;
  // onde a água começa, olhando da foz para trás
  let chega: number | null = null;
  if (naAgua && naAgua(p[n * 2 - 2], p[n * 2 - 1])) {
    let k = n - 1;
    while (k > 0 && naAgua(p[(k - 1) * 2], p[(k - 1) * 2 + 1])) k--;
    // um rio inteiro sobre a água não tem foz
    if (k > 0) chega = s[k];
  }
  const m = s.map((d) => {
    const f = d / comprimento;
    let w = nasce + (foz - nasce) * Math.pow(f, 0.85);
    w *= 1 + onda(d / (foz * 3.2), semente + 7) * 0.13 + onda(d / (foz * 1.1), semente + 13) * 0.06;
    if (chega !== null) {
      const perto = Math.max(0, 1 - Math.abs(chega - d) / (foz * 5));
      w *= 1 + perto * perto * 1.15;
    }
    return w / 2;
  });
  return { p, m, s, comprimento, foz: chega, semente };
}

export interface NoRio {
  x: number;
  y: number;
  /** direção do rio ali (da nascente à foz), em radianos */
  angulo: number;
  /** meia largura ali */
  meia: number;
  /** distância da nascente */
  s: number;
  /** distância do ponto perguntado ao meio do rio */
  d: number;
}

/** O ponto do traçado a `d` da nascente. */
export function emDistancia(t: Tracado, d: number): NoRio {
  const { p, m, s } = t;
  let a = 0, b = s.length - 1;
  while (b - a > 1) {
    const meio = (a + b) >> 1;
    if (s[meio] <= d) a = meio;
    else b = meio;
  }
  const f = Math.max(0, Math.min(1, (d - s[a]) / (s[b] - s[a] || 1)));
  const x = p[a * 2] + (p[b * 2] - p[a * 2]) * f, y = p[a * 2 + 1] + (p[b * 2 + 1] - p[a * 2 + 1]) * f;
  return { x, y, angulo: Math.atan2(p[b * 2 + 1] - p[a * 2 + 1], p[b * 2] - p[a * 2]), meia: m[a] + (m[b] - m[a]) * f, s: d, d: 0 };
}

/** O ponto do rio mais perto de (x,y). */
export function maisPerto(t: Tracado, x: number, y: number): NoRio {
  const { p, s } = t;
  let melhor = Infinity, em = 0;
  for (let k = 0; k + 3 < p.length; k += 2) {
    const dx = p[k + 2] - p[k], dy = p[k + 3] - p[k + 1];
    const f = Math.max(0, Math.min(1, ((x - p[k]) * dx + (y - p[k + 1]) * dy) / (dx * dx + dy * dy || 1)));
    const d = Math.hypot(x - p[k] - f * dx, y - p[k + 1] - f * dy);
    if (d < melhor) [melhor, em] = [d, s[k / 2] + (s[k / 2 + 1] - s[k / 2]) * f];
  }
  return { ...emDistancia(t, em), d: melhor };
}

/** Onde duas linhas se cruzam (a segunda já é um traçado amostrado). */
export function cruzamentos(a: number[], b: number[]): { x: number; y: number }[] {
  const r: { x: number; y: number }[] = [];
  for (let i = 0; i + 3 < a.length; i += 2) {
    for (let j = 0; j + 3 < b.length; j += 2) {
      const ax = a[i + 2] - a[i], ay = a[i + 3] - a[i + 1], bx = b[j + 2] - b[j], by = b[j + 3] - b[j + 1];
      const det = ax * by - ay * bx;
      if (!det) continue;
      const t = ((b[j] - a[i]) * by - (b[j + 1] - a[i + 1]) * bx) / det;
      const u = ((b[j] - a[i]) * ay - (b[j + 1] - a[i + 1]) * ax) / det;
      if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const x = a[i] + ax * t, y = a[i + 1] + ay * t;
      // um cruzamento que raspa duas vezes no mesmo lugar conta uma
      if (!r.some((c) => Math.hypot(c.x - x, c.y - y) < 24)) r.push({ x, y });
    }
  }
  return r;
}

// ---------- mexer nos pontos ----------

const um = (v: number) => Math.round(v * 10) / 10;
export const moverPonto = (p: number[], k: number, x: number, y: number) => p.map((v, i) => (i === k * 2 ? um(x) : i === k * 2 + 1 ? um(y) : v));
/** um ponto novo depois do de número `k` */
export const inserirPonto = (p: number[], k: number, x: number, y: number) => [...p.slice(0, k * 2 + 2), um(x), um(y), ...p.slice(k * 2 + 2)];
/** `null` se sobrariam menos pontos que o mínimo */
export const tirarPonto = (p: number[], k: number, minimo = 2) => (p.length / 2 <= minimo ? null : [...p.slice(0, k * 2), ...p.slice(k * 2 + 2)]);
/** a nascente vira foz */
export function inverter(p: number[]): number[] {
  const r: number[] = [];
  for (let k = p.length - 2; k >= 0; k -= 2) r.push(p[k], p[k + 1]);
  return r;
}

// ---------- descer sozinho ----------

/**
 * O caminho mais baixo da célula clicada até a água (mar ou lago), pela altura do terreno: subir custa muito, andar no alto
 * custa um pouco, e um sorteio fixo por célula dá as voltas. Devolve os pontos em células, ou `null` se não há água
 * alcançável ou se o clique já foi na água.
 */
export function descer(tipos: Uint8Array, altura: Uint8Array, colunas: number, linhas: number, x: number, y: number, ehAgua: (t: number) => boolean): number[] | null {
  x = Math.floor(x);
  y = Math.floor(y);
  if (x < 0 || y < 0 || x >= colunas || y >= linhas || ehAgua(tipos[y * colunas + x])) return null;
  const n = colunas * linhas;
  const custo = new Float32Array(n).fill(Infinity);
  const veio = new Int32Array(n).fill(-1);
  // fila por prioridade (monte binário): pares custo, célula
  const monte: [number, number][] = [];
  const entrar = (c: number, i: number) => {
    monte.push([c, i]);
    let a = monte.length - 1;
    while (a > 0) {
      const pai = (a - 1) >> 1;
      if (monte[pai][0] <= monte[a][0]) break;
      [monte[pai], monte[a]] = [monte[a], monte[pai]];
      a = pai;
    }
  };
  const sair = (): [number, number] => {
    const topo = monte[0];
    const fim = monte.pop()!;
    if (monte.length) {
      monte[0] = fim;
      for (let a = 0; ; ) {
        let menor = a;
        for (const b of [a * 2 + 1, a * 2 + 2]) if (b < monte.length && monte[b][0] < monte[menor][0]) menor = b;
        if (menor === a) break;
        [monte[menor], monte[a]] = [monte[a], monte[menor]];
        a = menor;
      }
    }
    return topo;
  };
  const comeco = y * colunas + x;
  custo[comeco] = 0;
  entrar(0, comeco);
  while (monte.length) {
    const [c, i] = sair();
    if (c > custo[i]) continue;
    if (ehAgua(tipos[i])) {
      const r: number[] = [];
      for (let j = i; j >= 0; j = veio[j]) r.push((j % colunas) + 0.5, ((j / colunas) | 0) + 0.5);
      return inverter(r);
    }
    const a = i % colunas, b = (i / colunas) | 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || a + dx < 0 || b + dy < 0 || a + dx >= colunas || b + dy >= linhas) continue;
        const j = i + dy * colunas + dx;
        const passo = dx && dy ? 1.414 : 1;
        const alto = altura[j] / 90;
        const novo = c + passo * (1 + alto * alto + sorteio(a + dx, b + dy) * 1.6) + Math.max(0, altura[j] - altura[i]) * 0.35;
        if (novo < custo[j]) {
          custo[j] = novo;
          veio[j] = i;
          entrar(novo, j);
        }
      }
    }
  }
  return null;
}

/** `descer` já em unidades do mapa, com os pontos enxugados, entrando um pouco na água */
export function rioQueDesce(tipos: Uint8Array, altura: Uint8Array, colunas: number, linhas: number, celula: number, x: number, y: number, ehAgua: (t: number) => boolean): number[] | null {
  const r = descer(tipos, altura, colunas, linhas, x / celula, y / celula, ehAgua);
  if (!r || r.length < 4) return null;
  const n = r.length;
  // segue mais um pouco na mesma direção, para a foz abrir dentro d'água
  r.push(r[n - 2] + (r[n - 2] - r[n - 4]) * 1.5, r[n - 1] + (r[n - 1] - r[n - 3]) * 1.5);
  const p = simplificar(r.map((v) => v * celula), celula * 0.9);
  p[0] = um(x);
  p[1] = um(y);
  return p;
}
