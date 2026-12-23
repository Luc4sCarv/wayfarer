// Geometria da grade do mapa (quadrada, hexagonal V/H e isométrica), conversão células <-> px e medidas. TS puro.
//
// Convenções (coordenadas do mundo = px do canvas da página; a grade tem origem em (dx, dy)):
// - Quadrado: célula = tam x tam.
// - Hex (V): hexágonos de "ponta para cima" (colunas verticais encaixadas); tam = distância entre lados paralelos (largura).
// - Hex (H): hexágonos de "lado plano para cima" (fileiras horizontais); tam = distância entre lados paralelos (altura).
// - Isométrica: losango 2:1, largura = tam e altura = tam/2.
// Células hexagonais usam coordenadas axiais (c = q, r); isométricas e quadradas usam (c, r) inteiros.

export type TipoGrade = 'quadrado' | 'hexV' | 'hexH' | 'iso';
export const TIPOS_GRADE: { id: TipoGrade; nome: string }[] = [
  { id: 'quadrado', nome: 'Quadrado' },
  { id: 'hexV', nome: 'Hex (V)' },
  { id: 'hexH', nome: 'Hex (H)' },
  { id: 'iso', nome: 'Isométrica' },
];
export const ehTipoGrade = (v: unknown): v is TipoGrade => TIPOS_GRADE.some((t) => t.id === v);

export type RegraDiagonal = 'tormenta20' | 'simples' | 'alternada' | 'euclidiana';
export const REGRAS_DIAGONAL: { id: RegraDiagonal; nome: string }[] = [
  { id: 'tormenta20', nome: 'Tormenta20 (diagonal custa o dobro)' },
  { id: 'simples', nome: 'Simples (diagonal = 1 célula)' },
  { id: 'alternada', nome: 'Alternada (1, 2, 1, 2...)' },
  { id: 'euclidiana', nome: 'Euclidiana (distância real)' },
];
export const ehRegraDiagonal = (v: unknown): v is RegraDiagonal => REGRAS_DIAGONAL.some((r) => r.id === v);

export type Unidade = 'm' | 'ft' | 'km' | 'mi';
export const UNIDADES: { id: Unidade; nome: string; sigla: string }[] = [
  { id: 'm', nome: 'Metros', sigla: 'm' },
  { id: 'ft', nome: 'Pés', sigla: 'pés' },
  { id: 'km', nome: 'Quilômetros', sigla: 'km' },
  { id: 'mi', nome: 'Milhas', sigla: 'mi' },
];
export const ehUnidade = (v: unknown): v is Unidade => UNIDADES.some((u) => u.id === v);
export const siglaUnidade = (u: Unidade) => UNIDADES.find((x) => x.id === u)?.sigla ?? u;

export interface Escala {
  /** quanto vale uma célula, na unidade */
  valor: number;
  unidade: Unidade;
  diagonal: RegraDiagonal;
}
export const escalaPadrao = (): Escala => ({ valor: 1.5, unidade: 'm', diagonal: 'tormenta20' });

export interface Pt {
  x: number;
  y: number;
}
export interface Celula {
  c: number;
  r: number;
}

/** O que a régua e o ajuste precisam saber da grade da página. */
export interface ContextoGrade {
  tipo: TipoGrade;
  tam: number;
  dx: number;
  dy: number;
  escala: Escala;
}

const RAIZ3 = Math.sqrt(3);
const arred = (n: number, casas = 4) => {
  const f = 10 ** casas;
  return Math.round(n * f) / f;
};

// ---------- células <-> px ----------
export const celulasParaPx = (celulas: number, tam: number) => arred(celulas * tam);
export const pxParaCelulas = (px: number, tam: number) => (tam > 0 ? arred(px / tam) : 0);

export interface Canvas {
  tam: number;
  colunas: number;
  linhas: number;
}
export type CampoCanvas = 'tam' | 'colunas' | 'linhas' | 'largura' | 'altura';

/** Largura e altura do canvas em px. */
export const dimensoesPx = (c: Canvas) => ({ largura: celulasParaPx(c.colunas, c.tam), altura: celulasParaPx(c.linhas, c.tam) });

/**
 * Edita um dos campos ligados (tamanho da célula, células e px de cada eixo) e recalcula os outros.
 * Mudar a largura/altura em px muda o número de células (a célula não muda); mudar a célula muda os px.
 */
export function editarCanvas(c: Canvas, campo: CampoCanvas, valor: number): Canvas {
  if (!Number.isFinite(valor) || valor <= 0) return c;
  switch (campo) {
    case 'tam':
      return { ...c, tam: arred(Math.min(Math.max(valor, 4), 2000)) };
    case 'colunas':
      return { ...c, colunas: arred(Math.min(valor, LIMITE_CELULAS)) };
    case 'linhas':
      return { ...c, linhas: arred(Math.min(valor, LIMITE_CELULAS)) };
    case 'largura':
      return { ...c, colunas: arred(Math.min(valor / c.tam, LIMITE_CELULAS)) };
    case 'altura':
      return { ...c, linhas: arred(Math.min(valor / c.tam, LIMITE_CELULAS)) };
  }
}
export const LIMITE_CELULAS = 500;

// ---------- hexágonos (coordenadas axiais) ----------
const raioHex = (tam: number) => tam / RAIZ3;

function arredondarHex(q: number, r: number): Celula {
  const x = q;
  const z = r;
  const y = -x - z;
  let rx = Math.round(x);
  let ry = Math.round(y);
  let rz = Math.round(z);
  const dx = Math.abs(rx - x);
  const dy = Math.abs(ry - y);
  const dz = Math.abs(rz - z);
  if (dx > dy && dx > dz) rx = -ry - rz;
  else if (dy > dz) ry = -rx - rz;
  else rz = -rx - ry;
  return { c: rx + 0, r: rz + 0 };
}

/** Célula que contém o ponto `p` (já sem o deslocamento da grade). */
export function celulaEm(tipo: TipoGrade, tam: number, p: Pt): Celula {
  switch (tipo) {
    case 'quadrado':
      return { c: Math.floor(p.x / tam), r: Math.floor(p.y / tam) };
    case 'hexV': {
      const R = raioHex(tam);
      return arredondarHex(((RAIZ3 / 3) * p.x - p.y / 3) / R, ((2 / 3) * p.y) / R);
    }
    case 'hexH': {
      const R = raioHex(tam);
      return arredondarHex(((2 / 3) * p.x) / R, ((-1 / 3) * p.x + (RAIZ3 / 3) * p.y) / R);
    }
    case 'iso': {
      const a = p.x / (tam / 2);
      const b = p.y / (tam / 4);
      return { c: Math.floor((b + a) / 2), r: Math.floor((b - a) / 2) };
    }
  }
}

/** Centro da célula, no mesmo referencial (sem deslocamento). */
export function centroDe(tipo: TipoGrade, tam: number, k: Celula): Pt {
  switch (tipo) {
    case 'quadrado':
      return { x: (k.c + 0.5) * tam, y: (k.r + 0.5) * tam };
    case 'hexV': {
      const R = raioHex(tam);
      return { x: R * (RAIZ3 * k.c + (RAIZ3 / 2) * k.r), y: R * 1.5 * k.r };
    }
    case 'hexH': {
      const R = raioHex(tam);
      return { x: R * 1.5 * k.c, y: R * ((RAIZ3 / 2) * k.c + RAIZ3 * k.r) };
    }
    case 'iso':
      return { x: ((k.c - k.r) * tam) / 2, y: ((k.c + k.r + 1) * tam) / 4 };
  }
}

/** Vértices da célula (4 no quadrado e na iso, 6 no hex). */
export function verticesDe(tipo: TipoGrade, tam: number, k: Celula): Pt[] {
  const m = centroDe(tipo, tam, k);
  switch (tipo) {
    case 'quadrado':
      return [
        { x: k.c * tam, y: k.r * tam },
        { x: (k.c + 1) * tam, y: k.r * tam },
        { x: (k.c + 1) * tam, y: (k.r + 1) * tam },
        { x: k.c * tam, y: (k.r + 1) * tam },
      ];
    case 'iso':
      return [
        { x: m.x, y: m.y - tam / 4 },
        { x: m.x + tam / 2, y: m.y },
        { x: m.x, y: m.y + tam / 4 },
        { x: m.x - tam / 2, y: m.y },
      ];
    case 'hexV':
    case 'hexH': {
      const R = raioHex(tam);
      const inicio = tipo === 'hexV' ? 30 : 0; // ponta para cima: primeiro vértice a 30°
      return Array.from({ length: 6 }, (_, i) => {
        const ang = ((inicio + 60 * i) * Math.PI) / 180;
        return { x: m.x + R * Math.cos(ang), y: m.y + R * Math.sin(ang) };
      });
    }
  }
}

// ---------- distância ----------
/** Custo em células de andar (dx, dy) passos pelos dois eixos, conforme a regra de diagonal. */
export function custoDiagonal(dx: number, dy: number, regra: RegraDiagonal): number {
  const a = Math.abs(dx);
  const b = Math.abs(dy);
  const diag = Math.min(a, b);
  const ret = Math.max(a, b) - diag;
  switch (regra) {
    case 'tormenta20':
      return ret + 2 * diag; // Livro Básico, Combate > Movimentação > Diagonais: diagonal custa o dobro
    case 'simples':
      return Math.max(a, b);
    case 'alternada':
      return ret + diag + Math.floor(diag / 2); // 1, 2, 1, 2...
    case 'euclidiana':
      return Math.hypot(a, b);
  }
}

export const distanciaHex = (a: Celula, b: Celula) => {
  const dq = a.c - b.c;
  const dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
};

export interface Distancia {
  /** passos em cada eixo da grade */
  dx: number;
  dy: number;
  diagonais: number;
  retos: number;
  /** custo em células */
  celulas: number;
  /** custo na unidade da escala */
  valor: number;
}

/** Distância entre dois pontos do mundo, pela regra da página. */
export function distanciaNaGrade(a: Pt, b: Pt, g: ContextoGrade): Distancia {
  let dx: number;
  let dy: number;
  let celulas: number;
  if (g.tipo === 'hexV' || g.tipo === 'hexH') {
    const ka = celulaEm(g.tipo, g.tam, { x: a.x - g.dx, y: a.y - g.dy });
    const kb = celulaEm(g.tipo, g.tam, { x: b.x - g.dx, y: b.y - g.dy });
    dx = Math.abs(kb.c - ka.c);
    dy = Math.abs(kb.r - ka.r);
    celulas = distanciaHex(ka, kb);
  } else if (g.tipo === 'iso') {
    const ka = celulaEm('iso', g.tam, { x: a.x - g.dx, y: a.y - g.dy });
    const kb = celulaEm('iso', g.tam, { x: b.x - g.dx, y: b.y - g.dy });
    dx = Math.abs(kb.c - ka.c);
    dy = Math.abs(kb.r - ka.r);
    celulas = custoDiagonal(dx, dy, g.escala.diagonal);
  } else {
    dx = Math.round(Math.abs(b.x - a.x) / g.tam);
    dy = Math.round(Math.abs(b.y - a.y) / g.tam);
    celulas = custoDiagonal(dx, dy, g.escala.diagonal);
  }
  const diagonais = Math.min(dx, dy);
  return { dx, dy, diagonais, retos: Math.max(dx, dy) - diagonais, celulas, valor: arred(celulas * g.escala.valor, 6) };
}

/** Distância reta (cone/círculo): raio em células da grade e na unidade. */
export function distanciaReta(a: Pt, b: Pt, g: ContextoGrade): { celulas: number; valor: number } {
  const celulas = Math.hypot(b.x - a.x, b.y - a.y) / g.tam;
  return { celulas, valor: celulas * g.escala.valor };
}

// ---------- encaixe ----------
/** Prende o ponto ao centro ou ao vértice mais próximo da célula que o contém. */
export function encaixar(p: Pt, modo: 'centro' | 'canto', g: ContextoGrade): Pt {
  const rel = { x: p.x - g.dx, y: p.y - g.dy };
  const k = celulaEm(g.tipo, g.tam, rel);
  if (modo === 'centro') {
    const c = centroDe(g.tipo, g.tam, k);
    return { x: c.x + g.dx, y: c.y + g.dy };
  }
  if (g.tipo === 'quadrado') {
    return { x: Math.round(rel.x / g.tam) * g.tam + g.dx, y: Math.round(rel.y / g.tam) * g.tam + g.dy };
  }
  let melhor = verticesDe(g.tipo, g.tam, k)[0];
  let d = Infinity;
  for (const v of verticesDe(g.tipo, g.tam, k)) {
    const dd = Math.hypot(v.x - rel.x, v.y - rel.y);
    if (dd < d) {
      d = dd;
      melhor = v;
    }
  }
  return { x: melhor.x + g.dx, y: melhor.y + g.dy };
}

// ---------- linhas da grade (para desenhar) ----------
export interface Retangulo {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * Segmentos [x1,y1,x2,y2, ...] da grade dentro de `area` (coordenadas do mundo). No hex cada aresta sai uma vez só.
 * `limite` evita milhares de segmentos quando o zoom é muito pequeno: devolve null se houver linhas demais.
 */
export function segmentosGrade(tipo: TipoGrade, tam: number, dx: number, dy: number, area: Retangulo, max = 6000): number[] | null {
  const seg: number[] = [];
  const ax0 = area.x0 - dx;
  const ay0 = area.y0 - dy;
  const ax1 = area.x1 - dx;
  const ay1 = area.y1 - dy;
  const empurrar = (a: number, b: number, c: number, d: number) => seg.push(a + dx, b + dy, c + dx, d + dy);
  if (tipo === 'quadrado') {
    const c0 = Math.ceil(ax0 / tam);
    const c1 = Math.floor(ax1 / tam);
    const r0 = Math.ceil(ay0 / tam);
    const r1 = Math.floor(ay1 / tam);
    if (c1 - c0 + (r1 - r0) > max) return null;
    for (let c = c0; c <= c1; c++) empurrar(c * tam, ay0, c * tam, ay1);
    for (let r = r0; r <= r1; r++) empurrar(ax0, r * tam, ax1, r * tam);
    return seg;
  }
  if (tipo === 'iso') {
    // u = k  =>  y = k*H - x*H/W ;  v = k  =>  y = k*H + x*H/W   (W = tam, H = tam/2)
    const W = tam;
    const H = tam / 2;
    const m = H / W;
    const kA0 = Math.floor((ay0 + m * ax0) / H) - 1;
    const kA1 = Math.ceil((ay1 + m * ax1) / H) + 1;
    const kB0 = Math.floor((ay0 - m * ax1) / H) - 1;
    const kB1 = Math.ceil((ay1 - m * ax0) / H) + 1;
    if (kA1 - kA0 + (kB1 - kB0) > max) return null;
    for (let k = kA0; k <= kA1; k++) empurrar(ax0, k * H - ax0 * m, ax1, k * H - ax1 * m);
    for (let k = kB0; k <= kB1; k++) empurrar(ax0, k * H + ax0 * m, ax1, k * H + ax1 * m);
    return seg;
  }
  // hex: percorre as células que tocam a área e desenha 3 das 6 arestas de cada uma
  const R = raioHex(tam);
  const estimativa = ((ax1 - ax0) / tam + 2) * ((ay1 - ay0) / tam + 2);
  if (estimativa * 3 > max) return null;
  const folga = tam * 1.2;
  const desenhar = (c: number, r: number) => {
    const v = verticesDe(tipo, tam, { c, r });
    for (const i of [3, 4, 5]) {
      const p = v[i];
      const q = v[(i + 1) % 6];
      empurrar(p.x, p.y, q.x, q.y);
    }
  };
  if (tipo === 'hexV') {
    // centro: x = tam*(c + r/2), y = 1,5R*r
    const r0 = Math.floor((ay0 - folga) / (1.5 * R));
    const r1 = Math.ceil((ay1 + folga) / (1.5 * R));
    for (let r = r0; r <= r1; r++) {
      const c0 = Math.ceil((ax0 - folga) / tam - r / 2);
      const c1 = Math.floor((ax1 + folga) / tam - r / 2);
      for (let c = c0; c <= c1; c++) desenhar(c, r);
    }
  } else {
    // centro: x = 1,5R*c, y = tam*(c/2 + r)
    const c0 = Math.floor((ax0 - folga) / (1.5 * R));
    const c1 = Math.ceil((ax1 + folga) / (1.5 * R));
    for (let c = c0; c <= c1; c++) {
      const r0 = Math.ceil((ay0 - folga) / tam - c / 2);
      const r1 = Math.floor((ay1 + folga) / tam - c / 2);
      for (let r = r0; r <= r1; r++) desenhar(c, r);
    }
  }
  return seg;
}
