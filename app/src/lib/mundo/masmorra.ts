// A masmorra: de que é o piso, onde fica a rocha, por onde passa o contorno das paredes, o encaixe na grade, a porta
// secreta (que na imagem dos outros é parede) e o gerador de labirintos. TS puro, sem tela.
import type { Chao, ItemMapa, Parede, Simbolo } from './mapa';

/** lado de um quadrado da grade, em pontos do mapa */
export const QUADRADO = 64;
/** lado de uma amostra do piso: o contorno das paredes sai desta malha */
export const PASSO = 8;
/** meia grossura do vão que uma parede fecha entre dois pisos */
const MEIA = 8;

/** A ordem não muda: o número (a partir de 1) é o que vai na malha; 'rocha' apaga. */
export const PISOS_DE_MASMORRA = [
  { id: 'pedra', nome: 'Pedra' },
  { id: 'madeira', nome: 'Madeira' },
  { id: 'terra', nome: 'Terra' },
  { id: 'caverna', nome: 'Caverna' },
  { id: 'agua', nome: 'Água' },
  { id: 'fosso', nome: 'Fosso' },
  { id: 'rocha', nome: 'Rocha (apaga)' },
] as const;
export type PisoDeMasmorra = (typeof PISOS_DE_MASMORRA)[number]['id'];
export const FORMAS_DE_CHAO = ['sala', 'redonda', 'corredor', 'caverna'] as const;
export type FormaDeChao = (typeof FORMAS_DE_CHAO)[number];
export const MATERIAIS_DE_PAREDE = [
  { id: 'pedra', nome: 'Pedra' },
  { id: 'sebe', nome: 'Sebe' },
  { id: 'ruina', nome: 'Ruína' },
] as const;
export type MaterialDeParede = (typeof MATERIAIS_DE_PAREDE)[number]['id'];

export const PORTA_SECRETA = 'm-porta-secreta';
const indiceDoPiso = (p: string) => (p === 'rocha' ? 0 : Math.max(1, PISOS_DE_MASMORRA.findIndex((x) => x.id === p) + 1));

export const ehChao = (i: ItemMapa): i is Chao => i.tipo === 'chao';
export const ehParede = (i: ItemMapa): i is Parede => i.tipo === 'parede';
export const ehPortaSecreta = (i: ItemMapa): i is Simbolo => i.tipo === 'simbolo' && i.simbolo === PORTA_SECRETA;

// ---------- encaixe ----------

export const naGrade = (v: number) => Math.round(v / QUADRADO) * QUADRADO;
export const noQuadrado = (v: number) => (Math.floor(v / QUADRADO) + 0.5) * QUADRADO;

/** o retângulo, em quadrados inteiros, que cobre o arrasto (um clique dá um quadrado) */
export function salaDe(x0: number, y0: number, x1: number, y1: number): [number, number, number, number] {
  const de = (a: number, b: number) => {
    const i = Math.floor(Math.min(a, b) / QUADRADO), f = Math.ceil(Math.max(a, b) / QUADRADO);
    return [i * QUADRADO, Math.max(i + 1, f) * QUADRADO] as const;
  };
  // um arrasto que passa só um pouco da linha não ganha um quadrado a mais
  const folga = (a: number, b: number) => (Math.abs(b - a) > QUADRADO ? QUADRADO * 0.25 : 0);
  const [ax, bx] = de(Math.min(x0, x1) + folga(x0, x1), Math.max(x0, x1) - folga(x0, x1));
  const [ay, by] = de(Math.min(y0, y1) + folga(y0, y1), Math.max(y0, y1) - folga(y0, y1));
  return [ax, ay, bx, by];
}

/** onde fica o meio do corredor: no meio do quadrado (largura de 1) ou no cruzamento das linhas (largura de 2) */
export const noCorredor = (v: number, largura: number) => (Math.round(largura / QUADRADO) % 2 ? noQuadrado(v) : naGrade(v));

/**
 * O traço do corredor cresce por onde o mouse passa, só em linha reta e em ângulo reto; voltar pelo mesmo caminho
 * encolhe.
 */
export function seguirCorredor(p: number[], x: number, y: number, largura: number): number[] {
  const tx = noCorredor(x, largura), ty = noCorredor(y, largura);
  if (!p.length) return [tx, ty];
  // em quadradinhos, um de cada vez
  const casas: [number, number][] = [];
  for (let k = 0; k < p.length; k += 2) {
    if (!k) {
      casas.push([p[0], p[1]]);
      continue;
    }
    let [ax, ay] = casas[casas.length - 1];
    while (ax !== p[k] || ay !== p[k + 1]) {
      if (ax !== p[k]) ax += Math.sign(p[k] - ax) * QUADRADO;
      else ay += Math.sign(p[k + 1] - ay) * QUADRADO;
      casas.push([ax, ay]);
    }
  }
  let [ax, ay] = casas[casas.length - 1];
  for (let n = 0; n < 500 && (ax !== tx || ay !== ty); n++) {
    // primeiro pelo lado que falta mais
    if (Math.abs(tx - ax) >= Math.abs(ty - ay)) ax += Math.sign(tx - ax) * QUADRADO;
    else ay += Math.sign(ty - ay) * QUADRADO;
    const ja = casas.findIndex(([cx, cy]) => cx === ax && cy === ay);
    if (ja >= 0) casas.length = ja + 1;
    else casas.push([ax, ay]);
  }
  // só ficam as pontas e as quinas
  const r: number[] = [];
  for (let k = 0; k < casas.length; k++) {
    const [cx, cy] = casas[k];
    const a = casas[k - 1], b = casas[k + 1];
    if (a && b && (a[0] - cx) * (b[1] - cy) === (a[1] - cy) * (b[0] - cx)) continue;
    r.push(cx, cy);
  }
  return r;
}

/** a porta encaixa na beira de quadrado mais perto; a beira deitada dá a porta deitada (giro 0), a em pé, giro 90 */
export function encaixarPorta(x: number, y: number): { x: number; y: number; giro?: number } {
  const lx = Math.abs(x - naGrade(x)), ly = Math.abs(y - naGrade(y));
  return lx < ly ? { x: naGrade(x), y: noQuadrado(y), giro: 90 } : { x: noQuadrado(x), y: naGrade(y) };
}
/** o resto das peças encaixa no meio do quadrado ou da beira (de meio em meio quadrado) */
export const encaixarPeca = (x: number, y: number) => ({ x: Math.round(x / (QUADRADO / 2)) * (QUADRADO / 2), y: Math.round(y / (QUADRADO / 2)) * (QUADRADO / 2) });

/** peças que ficam na beira do quadrado, como portas */
export const EH_PORTA: ReadonlySet<string> = new Set(['m-porta', 'm-porta-dupla', 'm-porta-trancada', PORTA_SECRETA, 'm-grade']);

// ---------- a malha do piso ----------

export interface Malha {
  colunas: number;
  linhas: number;
  /** 0 é rocha; o resto é 1 + índice em PISOS_DE_MASMORRA */
  tipos: Uint8Array;
}

/** número de -1 a 1, suave e sempre igual para o mesmo lugar */
function ondular(x: number, y: number, semente: number): number {
  const sorte = (i: number, j: number) => {
    let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(semente, 1442695041);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
  const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  const a = sorte(i, j) + (sorte(i + 1, j) - sorte(i, j)) * su;
  const b = sorte(i, j + 1) + (sorte(i + 1, j + 1) - sorte(i, j + 1)) * su;
  return (a + (b - a) * sv) * 2 - 1;
}

function dentroDoPoligono(p: number[], x: number, y: number): boolean {
  let dentro = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (p[i + 1] > y !== p[j + 1] > y && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) dentro = !dentro;
  }
  return dentro;
}

/** marca as amostras cujo meio passa no teste, dentro da caixa dada */
function marcar(m: Malha, x0: number, y0: number, x1: number, y1: number, valor: number, teste: (x: number, y: number) => boolean) {
  const ate = (v: number, max: number) => Math.max(0, Math.min(max, v));
  for (let j = ate(Math.floor(y0 / PASSO), m.linhas); j < ate(Math.ceil(y1 / PASSO), m.linhas); j++) {
    for (let i = ate(Math.floor(x0 / PASSO), m.colunas); i < ate(Math.ceil(x1 / PASSO), m.colunas); i++) {
      if (teste((i + 0.5) * PASSO, (j + 0.5) * PASSO)) m.tipos[j * m.colunas + i] = valor;
    }
  }
}

function porChao(m: Malha, c: Chao) {
  const v = indiceDoPiso(c.piso);
  const p = c.pontos;
  if (c.forma === 'sala' || c.forma === 'redonda') {
    const x0 = Math.min(p[0], p[2]), x1 = Math.max(p[0], p[2]), y0 = Math.min(p[1], p[3]), y1 = Math.max(p[1], p[3]);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2, ry = (y1 - y0) / 2;
    marcar(m, x0, y0, x1, y1, v, c.forma === 'sala' ? (x, y) => x > x0 && x < x1 && y > y0 && y < y1 : (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1);
    return;
  }
  if (c.forma === 'corredor') {
    const h = (c.largura ?? QUADRADO) / 2;
    // cada trecho é um retângulo com meia largura a mais nas pontas: as quinas fecham
    for (let k = 0; k < Math.max(2, p.length - 2); k += 2) {
      const ax = p[k], ay = p[k + 1], bx = p[k + 2] ?? ax, by = p[k + 3] ?? ay;
      const l = Math.hypot(bx - ax, by - ay);
      const ux = l ? (bx - ax) / l : 1, uy = l ? (by - ay) / l : 0;
      marcar(m, Math.min(ax, bx) - h * 1.5, Math.min(ay, by) - h * 1.5, Math.max(ax, bx) + h * 1.5, Math.max(ay, by) + h * 1.5, v, (x, y) => {
        const t = (x - ax) * ux + (y - ay) * uy, s = (x - ax) * -uy + (y - ay) * ux;
        return t > -h && t < l + h && Math.abs(s) < h;
      });
    }
    return;
  }
  // caverna: o contorno desenhado, roído por um ruído que depende do lugar
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let k = 0; k < p.length; k += 2) {
    x0 = Math.min(x0, p[k]);
    x1 = Math.max(x1, p[k]);
    y0 = Math.min(y0, p[k + 1]);
    y1 = Math.max(y1, p[k + 1]);
  }
  const s = c.semente ?? 1, f = 22;
  marcar(m, x0 - f, y0 - f, x1 + f, y1 + f, v, (x, y) =>
    dentroDoPoligono(p, x + ondular(x / 46, y / 46, s) * 17 + ondular(x / 19, y / 19, s + 1) * 6, y + ondular(x / 46, y / 46, s + 2) * 17 + ondular(x / 19, y / 19, s + 3) * 6));
}

// ---------- paredes ----------

/** o vão que uma parede fecha: um retângulo alinhado aos eixos ou, na diagonal, um traço com meia grossura */
export type Vao = { x0: number; y0: number; x1: number; y1: number } | { ax: number; ay: number; bx: number; by: number };

const pisoEm = (m: Malha, x: number, y: number) => {
  const i = Math.floor(x / PASSO), j = Math.floor(y / PASSO);
  return i >= 0 && j >= 0 && i < m.colunas && j < m.linhas && m.tipos[j * m.colunas + i] > 0;
};

/**
 * O que uma parede de um quadrado fecha. Só há o que fechar quando há piso dos dois lados. Se de um lado o piso continua
 * ao longo da parede (sala) e do outro não (corredor), fecha pelo lado do corredor, para a parede da sala ficar reta.
 */
export function vaoDaBeira(m: Malha, ax: number, ay: number, bx: number, by: number): Vao | null {
  const l = Math.hypot(bx - ax, by - ay);
  if (l < 1) return null;
  const deitada = Math.abs(by - ay) < 0.5, emPe = Math.abs(bx - ax) < 0.5;
  if (!deitada && !emPe) return { ax, ay, bx, by };
  const u = deitada ? [1, 0] : [0, 1], n = deitada ? [0, 1] : [1, 0];
  const cx = (ax + bx) / 2, cy = (ay + by) / 2;
  const tem = (ao: number, de: number) => pisoEm(m, cx + u[0] * ao + n[0] * de, cy + u[1] * ao + n[1] * de);
  if (!tem(0, -20) || !tem(0, 20)) return null;
  const lado = l / 2;
  /** quanto o piso continua ao longo da parede, deste lado */
  const segue = (s: number) => Number(tem(-lado - 12, s * 20)) + Number(tem(lado + 12, s * 20));
  const antes = segue(-1), depois = segue(1);
  const faixa: [number, number] = !antes && depois ? [-MEIA * 2, 0] : !depois && antes ? [0, MEIA * 2] : [-MEIA, MEIA];
  // meia grossura a mais em cada ponta: sem isso fica um dente na quina onde duas beiras se encontram
  const ate = lado + MEIA;
  return deitada
    ? { x0: cx - ate, x1: cx + ate, y0: cy + faixa[0], y1: cy + faixa[1] }
    : { x0: cx + faixa[0], x1: cx + faixa[1], y0: cy - ate, y1: cy + ate };
}

/** a parede em pedaços de no máximo um quadrado */
function beiras(p: number[]): [number, number, number, number][] {
  const r: [number, number, number, number][] = [];
  for (let k = 0; k + 3 < p.length; k += 2) {
    const ax = p[k], ay = p[k + 1], bx = p[k + 2], by = p[k + 3];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / QUADRADO));
    for (let t = 0; t < n; t++) r.push([ax + ((bx - ax) * t) / n, ay + ((by - ay) * t) / n, ax + ((bx - ax) * (t + 1)) / n, ay + ((by - ay) * (t + 1)) / n]);
  }
  return r;
}

/** a beira do quadrado que uma porta ocupa */
export function beiraDaPorta(i: Simbolo): [number, number, number, number] {
  const a = ((i.giro ?? 0) * Math.PI) / 180;
  const dx = (Math.cos(a) * QUADRADO) / 2, dy = (Math.sin(a) * QUADRADO) / 2;
  const n = (v: number) => Math.round(v * 10) / 10;
  return [n(i.x - dx), n(i.y - dy), n(i.x + dx), n(i.y + dy)];
}

function fechar(m: Malha, v: Vao) {
  if ('x0' in v) return marcar(m, v.x0, v.y0, v.x1, v.y1, 0, (x, y) => x > v.x0 && x < v.x1 && y > v.y0 && y < v.y1);
  const l = Math.hypot(v.bx - v.ax, v.by - v.ay) || 1, ux = (v.bx - v.ax) / l, uy = (v.by - v.ay) / l;
  marcar(m, Math.min(v.ax, v.bx) - 16, Math.min(v.ay, v.by) - 16, Math.max(v.ax, v.bx) + 16, Math.max(v.ay, v.by) + 16, 0, (x, y) => {
    const t = (x - v.ax) * ux + (y - v.ay) * uy, s = (x - v.ax) * -uy + (y - v.ay) * ux;
    return t > -MEIA && t < l + MEIA && Math.abs(s) < MEIA;
  });
}

/** o piso como ele fica sem parede nenhuma */
function soOsPisos(chaos: readonly Chao[], largura: number, altura: number): Malha {
  const colunas = Math.ceil(largura / PASSO), linhas = Math.ceil(altura / PASSO);
  const m: Malha = { colunas, linhas, tipos: new Uint8Array(colunas * linhas) };
  for (const c of chaos) porChao(m, c);
  return m;
}

/**
 * A malha do piso com as paredes e as portas secretas fechadas. `paredes` são as de alvenaria (sem material); as portas
 * secretas fecham sempre, apareçam ou não.
 */
export function malhaDaMasmorra(chaos: readonly Chao[], paredes: readonly Parede[], portas: readonly Simbolo[], largura: number, altura: number): Malha {
  const m = soOsPisos(chaos, largura, altura);
  const vaos: Vao[] = [];
  for (const p of paredes) for (const b of beiras(p.pontos)) {
    const v = vaoDaBeira(m, ...b);
    if (v) vaos.push(v);
  }
  for (const p of portas) {
    const v = vaoDaBeira(m, ...beiraDaPorta(p));
    if (v) vaos.push(v);
  }
  for (const v of vaos) fechar(m, v);
  return m;
}

/** das portas secretas dadas, as que fecham alguma passagem neste piso: a beira de cada uma */
export function paredesDasPortas(chaos: readonly Chao[], portas: readonly Simbolo[], largura: number, altura: number): [number, number, number, number][] {
  if (!chaos.length || !portas.length) return [];
  const m = soOsPisos(chaos, largura, altura);
  return portas.map(beiraDaPorta).filter((b) => vaoDaBeira(m, ...b));
}

/**
 * Diz se uma peça, um nome, um marcador ou uma parede fica só no que é secreto: nenhum pedaço dela encosta em piso
 * público, e há piso secreto embaixo. A porta vale pelos dois lados (a porta comum de uma sala secreta continua à vista).
 */
export function escondidoEm(publicos: readonly Chao[], todos: readonly Chao[]): (i: ItemMapa) => boolean {
  const no = (cs: readonly Chao[], x: number, y: number) => cs.some((c) => c.piso !== 'rocha' && dentroDoChao(c, x, y));
  return (i) => {
    let pontos: [number, number][];
    if (i.tipo === 'simbolo' && EH_PORTA.has(i.simbolo)) {
      const [ax, ay, bx, by] = beiraDaPorta(i);
      const nx = ((ay - by) / QUADRADO) * 16, ny = ((bx - ax) / QUADRADO) * 16;
      pontos = [[i.x + nx, i.y + ny], [i.x - nx, i.y - ny]];
    } else if (i.tipo === 'parede') {
      if (!i.material) return false;
      pontos = [[(i.pontos[0] + i.pontos[2]) / 2, (i.pontos[1] + i.pontos[3]) / 2]];
      pontos = [-4, 4].flatMap((d): [number, number][] => [[pontos[0][0] + d, pontos[0][1]], [pontos[0][0], pontos[0][1] + d]]);
    } else if (i.tipo === 'simbolo' || i.tipo === 'nome' || i.tipo === 'marcador') {
      pontos = [[i.x - 3, i.y - 3], [i.x + 3, i.y - 3], [i.x - 3, i.y + 3], [i.x + 3, i.y + 3]];
    } else return false;
    return !pontos.some(([x, y]) => no(publicos, x, y)) && pontos.some(([x, y]) => no(todos, x, y));
  };
}

// ---------- contorno ----------

/** Ramer-Douglas-Peucker num laço fechado */
function enxugar(p: number[], folga: number): number[] {
  const n = p.length / 2;
  if (n < 4) return p;
  let longe = 0, d = -1;
  for (let k = 1; k < n; k++) {
    const v = Math.hypot(p[k * 2] - p[0], p[k * 2 + 1] - p[1]);
    if (v > d) [d, longe] = [v, k];
  }
  const fica = new Uint8Array(n + 1);
  fica[0] = fica[longe] = fica[n] = 1;
  const x = (k: number) => p[(k % n) * 2], y = (k: number) => p[(k % n) * 2 + 1];
  const pilha: [number, number][] = [[0, longe], [longe, n]];
  while (pilha.length) {
    const [a, b] = pilha.pop()!;
    const dx = x(b) - x(a), dy = y(b) - y(a), l = Math.hypot(dx, dy) || 1;
    let pior = 0, onde = -1;
    for (let i = a + 1; i < b; i++) {
      const v = Math.abs((x(i) - x(a)) * dy - (y(i) - y(a)) * dx) / l;
      if (v > pior) [pior, onde] = [v, i];
    }
    if (pior > folga) {
      fica[onde] = 1;
      pilha.push([a, onde], [onde, b]);
    }
  }
  const r: number[] = [];
  for (let k = 0; k < n; k++) if (fica[k]) r.push(x(k), y(k));
  return r;
}

/** as quinas de sala, que a malha corta em diagonal, voltam a ser quinas */
function aguçar(p: number[], quinas: Set<number>): number[] {
  const n = p.length / 2;
  if (n < 8) return p;
  const x = (k: number) => p[(((k % n) + n) % n) * 2], y = (k: number) => p[(((k % n) + n) % n) * 2 + 1];
  const deitado = (a: number) => y(a) === y(a + 1), emPe = (a: number) => x(a) === x(a + 1);
  /** três passos retos de um lado (e reto do outro): é quina de parede, não a escadinha de um círculo */
  const reto = (a: number, passo: number, f: (k: number) => boolean) => f(a) && f(a + passo) && f(a + passo * 2);
  const troca = new Map<number, [number, number]>();
  const some = new Set<number>();
  for (let k = 0; k < n; k++) {
    if (x(k) === x(k + 1) || y(k) === y(k + 1)) continue;
    const antes = k - 1, depois = k + 1;
    const quina = (de: (k: number) => boolean, para: (k: number) => boolean) => de(antes) && para(depois) && (reto(antes, -1, de) || reto(depois, 1, para));
    if (quina(deitado, emPe)) troca.set(k, [x(k + 1), y(k)]);
    else if (quina(emPe, deitado)) troca.set(k, [x(k), y(k + 1)]);
    else continue;
    some.add((k + 1) % n);
  }
  const r: number[] = [];
  for (let k = 0; k < n; k++) {
    const t = troca.get(k);
    if (t) {
      quinas.add(r.length / 2);
      r.push(...t);
    } else if (!some.has(k)) r.push(x(k), y(k));
  }
  return r;
}

/** tira a escadinha da malha nas curvas; as quinas de sala ficam vivas, e o que é reto continua reto */
function alisar(p: number[], quinas: ReadonlySet<number>): number[] {
  const n = p.length / 2;
  let de = p;
  for (let volta = 0; volta < 4; volta++) {
    const r = de.slice();
    for (let k = 0; k < n; k++) {
      if (quinas.has(k)) continue;
      const a = ((k + n - 1) % n) * 2, b = ((k + 1) % n) * 2;
      r[k * 2] = (de[a] + de[k * 2] * 2 + de[b]) / 4;
      r[k * 2 + 1] = (de[a + 1] + de[k * 2 + 1] * 2 + de[b + 1]) / 4;
    }
    de = r;
  }
  return de;
}

/**
 * Os laços que separam o piso da rocha (marching squares sobre a malha). `vale` diz o que conta como dentro. Para pintar
 * use a regra "evenodd": buracos de rocha no meio do piso saem como outros laços.
 */
export function contornos(m: Malha, vale: (tipo: number) => boolean = (t) => t > 0): number[][] {
  const { colunas: C, linhas: L, tipos } = m;
  const dentro = (i: number, j: number) => (i >= 0 && j >= 0 && i < C && j < L && vale(tipos[j * C + i]) ? 1 : 0);
  // os pontos ficam em meias amostras, para caberem numa chave inteira
  const larg = C * 2 + 4;
  const chave = (x: number, y: number) => (y + 1) * larg + (x + 1);
  const vizinhos = new Map<number, number[]>();
  const ligar = (a: number, b: number) => {
    const va = vizinhos.get(a);
    if (va) va.push(b);
    else vizinhos.set(a, [b]);
    const vb = vizinhos.get(b);
    if (vb) vb.push(a);
    else vizinhos.set(b, [a]);
  };
  for (let j = -1; j < L; j++) {
    for (let i = -1; i < C; i++) {
      const a = dentro(i, j), b = dentro(i + 1, j), c = dentro(i + 1, j + 1), d = dentro(i, j + 1);
      const caso = a | (b << 1) | (c << 2) | (d << 3);
      if (caso === 0 || caso === 15) continue;
      const x = 2 * i + 1, y = 2 * j + 1;
      const cima = chave(x + 1, y), direita = chave(x + 2, y + 1), baixo = chave(x + 1, y + 2), esquerda = chave(x, y + 1);
      switch (caso) {
        case 1: case 14: ligar(esquerda, cima); break;
        case 2: case 13: ligar(cima, direita); break;
        case 4: case 11: ligar(direita, baixo); break;
        case 8: case 7: ligar(baixo, esquerda); break;
        case 3: case 12: ligar(esquerda, direita); break;
        case 6: case 9: ligar(cima, baixo); break;
        case 5: ligar(esquerda, cima); ligar(direita, baixo); break;
        case 10: ligar(cima, direita); ligar(baixo, esquerda); break;
      }
    }
  }
  const laços: number[][] = [];
  const visto = new Set<number>();
  for (const inicio of vizinhos.keys()) {
    if (visto.has(inicio)) continue;
    const p: number[] = [];
    let antes = -1, agora = inicio;
    while (!visto.has(agora)) {
      visto.add(agora);
      p.push(((agora % larg) - 1) * (PASSO / 2), (Math.floor(agora / larg) - 1) * (PASSO / 2));
      const v = vizinhos.get(agora)!;
      const prox = v[0] !== antes ? v[0] : v[1];
      antes = agora;
      agora = prox;
    }
    if (p.length < 6) continue;
    const quinas = new Set<number>();
    const vivo = aguçar(p, quinas);
    laços.push(enxugar(alisar(vivo, quinas), 1.2).map((v) => Math.round(v * 10) / 10));
  }
  return laços;
}

// ---------- labirintos ----------

export interface Labirinto {
  colunas: number;
  linhas: number;
  /** canto de cima à esquerda da primeira casa e o lado de cada uma */
  x: number;
  y: number;
  passo: number;
  /** paredes de dentro, uma por lado de casa: [x0, y0, x1, y1] */
  dentro: [number, number, number, number][];
  /** a cerca de fora, já sem os dois vãos */
  fora: [number, number, number, number][];
  /** casa [coluna, linha] por onde se entra e por onde se sai, e de que lado fica o vão */
  entrada: { casa: [number, number]; lado: 'oeste' | 'norte' };
  saida: { casa: [number, number]; lado: 'leste' | 'sul' };
}

function sorteador(semente: number) {
  let s = semente % 2147483647 || 1;
  if (s < 0) s += 2147483646;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}

/**
 * Um labirinto na área: busca em profundidade, que liga todas as casas (por isso sempre há caminho da entrada à saída).
 * `falhas` abre uma parte das paredes (ruína): só acrescenta caminhos.
 */
export function gerarLabirinto(area: [number, number, number, number], passo: number, semente: number, falhas = 0): Labirinto | null {
  const [x0, y0, x1, y1] = area;
  const colunas = Math.floor(Math.abs(x1 - x0) / passo), linhas = Math.floor(Math.abs(y1 - y0) / passo);
  if (colunas < 2 || linhas < 2 || colunas * linhas > 2500) return null;
  const x = Math.min(x0, x1), y = Math.min(y0, y1);
  const acaso = sorteador(semente);
  for (let k = 0; k < 8; k++) acaso();
  const inteiro = (n: number) => Math.min(n - 1, Math.floor(acaso() * n));
  // abertos: passagem para o leste e para o sul de cada casa
  const leste = new Uint8Array(colunas * linhas), sul = new Uint8Array(colunas * linhas);
  const visto = new Uint8Array(colunas * linhas);
  const pilha = [inteiro(colunas * linhas)];
  visto[pilha[0]] = 1;
  while (pilha.length) {
    const c = pilha[pilha.length - 1], i = c % colunas, j = (c / colunas) | 0;
    const livres = [i > 0 ? c - 1 : -1, i < colunas - 1 ? c + 1 : -1, j > 0 ? c - colunas : -1, j < linhas - 1 ? c + colunas : -1].filter((v) => v >= 0 && !visto[v]);
    if (!livres.length) {
      pilha.pop();
      continue;
    }
    const v = livres[inteiro(livres.length)];
    if (v === c + 1) leste[c] = 1;
    else if (v === c - 1) leste[v] = 1;
    else if (v === c + colunas) sul[c] = 1;
    else sul[v] = 1;
    visto[v] = 1;
    pilha.push(v);
  }
  const deitado = colunas * 1.3 >= linhas;
  const entrada: Labirinto['entrada'] = deitado ? { casa: [0, inteiro(linhas)], lado: 'oeste' } : { casa: [inteiro(colunas), 0], lado: 'norte' };
  const saida: Labirinto['saida'] = deitado ? { casa: [colunas - 1, inteiro(linhas)], lado: 'leste' } : { casa: [inteiro(colunas), linhas - 1], lado: 'sul' };
  const dentro: Labirinto['dentro'] = [];
  const X = (i: number) => x + i * passo, Y = (j: number) => y + j * passo;
  for (let j = 0; j < linhas; j++) {
    for (let i = 0; i < colunas; i++) {
      const c = j * colunas + i;
      if (i < colunas - 1 && !leste[c] && !(falhas && acaso() < falhas)) dentro.push([X(i + 1), Y(j), X(i + 1), Y(j + 1)]);
      if (j < linhas - 1 && !sul[c] && !(falhas && acaso() < falhas)) dentro.push([X(i), Y(j + 1), X(i + 1), Y(j + 1)]);
    }
  }
  const fora: Labirinto['fora'] = [];
  for (let i = 0; i < colunas; i++) {
    if (!(entrada.lado === 'norte' && entrada.casa[0] === i)) fora.push([X(i), y, X(i + 1), y]);
    if (!(saida.lado === 'sul' && saida.casa[0] === i)) fora.push([X(i), Y(linhas), X(i + 1), Y(linhas)]);
  }
  for (let j = 0; j < linhas; j++) {
    if (!(entrada.lado === 'oeste' && entrada.casa[1] === j)) fora.push([x, Y(j), x, Y(j + 1)]);
    if (!(saida.lado === 'leste' && saida.casa[1] === j)) fora.push([X(colunas), Y(j), X(colunas), Y(j + 1)]);
  }
  return { colunas, linhas, x, y, passo, dentro, fora, entrada, saida };
}

/** o meio da casa e o ponto um passo para fora, pelo vão */
export function vaoDoLabirinto(l: Labirinto, qual: 'entrada' | 'saida'): { dentro: [number, number]; fora: [number, number] } {
  const { casa, lado } = l[qual];
  const dentro: [number, number] = [l.x + (casa[0] + 0.5) * l.passo, l.y + (casa[1] + 0.5) * l.passo];
  const d = { oeste: [-1, 0], leste: [1, 0], norte: [0, -1], sul: [0, 1] }[lado];
  return { dentro, fora: [dentro[0] + d[0] * l.passo, dentro[1] + d[1] * l.passo] };
}

/** o que o labirinto põe no mapa, ainda sem id nem camada */
export type NovoDoLabirinto = Omit<Chao, 'id' | 'camada'> | Omit<Parede, 'id' | 'camada'>;

/**
 * Os pisos e as paredes de um labirinto. Na masmorra ele ganha chão (e um quadrado para fora em cada vão), e a parede de
 * pedra é a própria alvenaria; nos outros mapas, as paredes ficam de pé sobre o terreno, com a cerca em volta.
 */
export function itensDoLabirinto(l: Labirinto, material: MaterialDeParede, masmorra: boolean, largura: number, altura: number): NovoDoLabirinto[] {
  const parede = (b: [number, number, number, number]): NovoDoLabirinto => ({ tipo: 'parede', pontos: [...b], ...(masmorra && material === 'pedra' ? {} : { material }) });
  if (!masmorra) return [...l.dentro, ...l.fora].map(parede);
  const piso: PisoDeMasmorra = material === 'sebe' ? 'terra' : 'pedra';
  const sala = (x0: number, y0: number, x1: number, y1: number): NovoDoLabirinto => ({ tipo: 'chao', forma: 'sala', pontos: [x0, y0, x1, y1], piso });
  const r = [sala(l.x, l.y, l.x + l.colunas * l.passo, l.y + l.linhas * l.passo)];
  for (const qual of ['entrada', 'saida'] as const) {
    const [x, y] = vaoDoLabirinto(l, qual).fora;
    if (x > 0 && y > 0 && x < largura && y < altura) r.push(sala(x - l.passo / 2, y - l.passo / 2, x + l.passo / 2, y + l.passo / 2));
  }
  // a alvenaria já tem a rocha em volta; a sebe e a ruína precisam da cerca desenhada
  return [...r, ...l.dentro.map(parede), ...(material === 'pedra' ? [] : l.fora.map(parede))];
}

/** a beira de quadrado mais perto do ponto: [x0, y0, x1, y1] */
export function beiraMaisPerto(x: number, y: number): [number, number, number, number] {
  const p = encaixarPorta(x, y);
  const meio = QUADRADO / 2;
  return p.giro ? [p.x, p.y - meio, p.x, p.y + meio] : [p.x - meio, p.y, p.x + meio, p.y];
}
/** as beiras de uma linha reta ao longo da grade, do cruzamento onde o arrasto começou até onde acabou */
export function beirasEmLinha(x0: number, y0: number, x1: number, y1: number): [number, number, number, number][] {
  const ax = naGrade(x0), ay = naGrade(y0);
  const deitada = Math.abs(x1 - x0) >= Math.abs(y1 - y0);
  const fim = deitada ? naGrade(x1) : naGrade(y1), de = deitada ? ax : ay;
  const passo = Math.sign(fim - de) * QUADRADO;
  const r: [number, number, number, number][] = [];
  for (let v = de; passo && v !== fim; v += passo) {
    const a = Math.min(v, v + passo), b = Math.max(v, v + passo);
    r.push(deitada ? [a, ay, b, ay] : [ax, a, ax, b]);
  }
  return r;
}
export const mesmaBeira = (p: number[], b: [number, number, number, number]) => p.length === 4 && ((p[0] === b[0] && p[1] === b[1] && p[2] === b[2] && p[3] === b[3]) || (p[0] === b[2] && p[1] === b[3] && p[2] === b[0] && p[3] === b[1]));

/** o ponto está no piso desta forma? (para pegar uma sala com o mouse) */
export function dentroDoChao(c: Chao, x: number, y: number): boolean {
  const p = c.pontos;
  if (c.forma === 'sala' || c.forma === 'redonda') {
    const x0 = Math.min(p[0], p[2]), x1 = Math.max(p[0], p[2]), y0 = Math.min(p[1], p[3]), y1 = Math.max(p[1], p[3]);
    if (c.forma === 'sala') return x >= x0 && x <= x1 && y >= y0 && y <= y1;
    return ((x - (x0 + x1) / 2) / ((x1 - x0) / 2)) ** 2 + ((y - (y0 + y1) / 2) / ((y1 - y0) / 2)) ** 2 <= 1;
  }
  if (c.forma === 'caverna') return dentroDoPoligono(p, x, y);
  const h = (c.largura ?? QUADRADO) / 2;
  for (let k = 0; k < Math.max(2, p.length - 2); k += 2) {
    const ax = p[k], ay = p[k + 1], dx = (p[k + 2] ?? ax) - ax, dy = (p[k + 3] ?? ay) - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.abs(x - ax - t * dx) <= h && Math.abs(y - ay - t * dy) <= h) return true;
  }
  return false;
}
