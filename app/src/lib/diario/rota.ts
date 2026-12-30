// Os conectores do fluxograma: só trechos retos, contornando as formas. TS puro.
// Acha o caminho numa grade com as linhas que importam (as bordas das formas, com folga), pelo menor comprimento e com
// poucas quinas.
import type { Lado } from './modelo';
import { FORA, pontaDe, porto, type Seta } from './quadro';

type Ponto = { x: number; y: number };
type Caixa = { x: number; y: number; w: number; h: number; forma?: string };

/** distância que o conector guarda das formas */
export const FOLGA = 18;
const QUINA = 24;

/** por que lados sair e chegar, num fluxo que desce */
export function ladosFluxo(a: Caixa, b: Caixa): [Lado, Lado] {
  const ax = a.x + a.w / 2, bx = b.x + b.w / 2;
  if (b.y >= a.y + a.h + 8) {
    // a decisão abre para o lado de quem está fora dela
    if (a.forma === 'decisao' && bx > a.x + a.w) return ['r', 't'];
    if (a.forma === 'decisao' && bx < a.x) return ['l', 't'];
    return ['b', 't'];
  }
  // voltando para cima: pela lateral, por fora do que está no meio
  if (b.y + b.h <= a.y - 8) return bx >= ax ? ['r', 'r'] : ['l', 'l'];
  return bx >= ax ? ['r', 'l'] : ['l', 'r'];
}

/** As saídas de uma decisão, cada uma por um lado: a que segue reto fica embaixo, as outras abrem para os lados. */
export function ladosDaDecisao(d: Caixa, alvos: readonly Caixa[]): [Lado, Lado][] {
  const r = alvos.map((b) => ladosFluxo(d, b));
  if (alvos.length < 2) return r;
  const meio = d.x + d.w / 2;
  const desvio = (b: Caixa) => Math.abs(b.x + b.w / 2 - meio);
  const usados = new Set<Lado>();
  // quem está mais reto escolhe primeiro (no empate, o mais perto)
  const ordem = alvos.map((_, k) => k).sort((i, j) => desvio(alvos[i]) - desvio(alvos[j]) || alvos[i].y - alvos[j].y);
  for (const k of ordem) {
    const b = alvos[k];
    const lado = b.x + b.w / 2 >= meio ? 'r' : 'l';
    const livre = [r[k][0], lado, lado === 'r' ? 'l' : 'r', 'b'].find((l) => !usados.has(l as Lado)) as Lado | undefined;
    if (!livre) continue;
    usados.add(livre);
    if (livre === r[k][0]) continue;
    // embaixo do losango, chega pelo mesmo lado por onde saiu; fora dele, por cima
    const abaixo = b.y >= d.y + d.h + 8;
    r[k] = [livre, !abaixo ? (b.y + b.h <= d.y - 8 ? livre : livre === 'r' ? 'l' : livre === 'l' ? 'r' : 't') : livre !== 'b' && b.x < d.x + d.w && b.x + b.w > d.x ? livre : 't'];
  }
  return r;
}

const dentro = (p: Ponto, c: Caixa, m: number) => p.x > c.x - m && p.x < c.x + c.w + m && p.y > c.y - m && p.y < c.y + c.h + m;

/** Os pontos do caminho, de `a` até `b`. */
export function rota(a: Caixa, b: Caixa, l1: Lado, l2: Lado, outros: readonly Caixa[] = []): Ponto[] {
  const p = porto(a, l1), q = porto(b, l2);
  const p1 = { x: p.x + FORA[l1].x * FOLGA, y: p.y + FORA[l1].y * FOLGA };
  const q1 = { x: q.x + FORA[l2].x * FOLGA, y: q.y + FORA[l2].y * FOLGA };
  // só o que está por perto atrapalha
  const x0 = Math.min(a.x, b.x) - 160, x1 = Math.max(a.x + a.w, b.x + b.w) + 160;
  const y0 = Math.min(a.y, b.y) - 160, y1 = Math.max(a.y + a.h, b.y + b.h) + 160;
  const perto = outros.filter((c) => c.x < x1 && c.x + c.w > x0 && c.y < y1 && c.y + c.h > y0).slice(0, 40);
  const m = FOLGA - 2;
  const caixas = [a, b, ...perto].filter((c) => !dentro(p1, c, m) && !dentro(q1, c, m));
  const unicos = (l: number[]) => [...new Set(l.map((v) => Math.round(v * 10) / 10))].sort((u, v) => u - v);
  const xs = unicos([p1.x, q1.x, (p1.x + q1.x) / 2, ...[a, b, ...perto].flatMap((c) => [c.x - FOLGA, c.x + c.w + FOLGA])]);
  const ys = unicos([p1.y, q1.y, (p1.y + q1.y) / 2, ...[a, b, ...perto].flatMap((c) => [c.y - FOLGA, c.y + c.h + FOLGA])]);
  const perto1 = (l: number[], v: number) => l.indexOf(Math.round(v * 10) / 10);
  const nx = xs.length, ny = ys.length;
  const livre = (i0: number, j0: number, i1: number, j1: number) => {
    const ax = Math.min(xs[i0], xs[i1]), bx = Math.max(xs[i0], xs[i1]), ay = Math.min(ys[j0], ys[j1]), by = Math.max(ys[j0], ys[j1]);
    return !caixas.some((c) => bx > c.x - m && ax < c.x + c.w + m && by > c.y - m && ay < c.y + c.h + m);
  };
  // estado: nó da grade e o eixo em que se chegou (0 deitado, 1 em pé)
  const estado = (i: number, j: number, e: number) => (j * nx + i) * 2 + e;
  const custo = new Float64Array(nx * ny * 2).fill(Infinity);
  const veio = new Int32Array(nx * ny * 2).fill(-1);
  const ini = estado(perto1(xs, p1.x), perto1(ys, p1.y), FORA[l1].x ? 0 : 1);
  const gi = perto1(xs, q1.x), gj = perto1(ys, q1.y), eixoFim = FORA[l2].x ? 0 : 1;
  const falta = (i: number, j: number) => Math.abs(xs[i] - xs[gi]) + Math.abs(ys[j] - ys[gj]);
  const fila: [number, number][] = [];
  const por = (v: number, s: number) => {
    fila.push([v, s]);
    for (let k = fila.length - 1; k > 0; ) {
      const pai = (k - 1) >> 1;
      if (fila[pai][0] <= fila[k][0]) break;
      [fila[pai], fila[k]] = [fila[k], fila[pai]];
      k = pai;
    }
  };
  const tirar = () => {
    const r = fila[0];
    const u = fila.pop()!;
    if (fila.length) {
      fila[0] = u;
      for (let k = 0; ; ) {
        const e = 2 * k + 1, d = e + 1;
        let menor = k;
        if (e < fila.length && fila[e][0] < fila[menor][0]) menor = e;
        if (d < fila.length && fila[d][0] < fila[menor][0]) menor = d;
        if (menor === k) break;
        [fila[menor], fila[k]] = [fila[k], fila[menor]];
        k = menor;
      }
    }
    return r;
  };
  custo[ini] = 0;
  por(0, ini);
  let fim = -1;
  let melhor = Infinity;
  while (fila.length) {
    const [estimado, s] = tirar();
    if (estimado >= melhor) break;
    const e = s & 1, n = s >> 1, i = n % nx, j = (n - i) / nx;
    if (i === gi && j === gj) {
      const total = custo[s] + (e === eixoFim ? 0 : QUINA);
      if (total < melhor) {
        melhor = total;
        fim = s;
      }
      continue;
    }
    for (const [di, dj, eixo] of [[1, 0, 0], [-1, 0, 0], [0, 1, 1], [0, -1, 1]] as const) {
      const u = i + di, v = j + dj;
      if (u < 0 || v < 0 || u >= nx || v >= ny || !livre(i, j, u, v)) continue;
      const g = custo[s] + Math.abs(xs[u] - xs[i]) + Math.abs(ys[v] - ys[j]) + (eixo === e ? 0 : QUINA);
      const t = estado(u, v, eixo);
      if (g < custo[t]) {
        custo[t] = g;
        veio[t] = s;
        por(g + falta(u, v), t);
      }
    }
  }
  let meio: Ponto[] = [];
  if (fim >= 0) for (let s = fim; s >= 0; s = veio[s]) {
    const n = s >> 1, i = n % nx;
    meio.push({ x: xs[i], y: ys[(n - i) / nx] });
  }
  meio = fim >= 0 ? meio.reverse() : [p1, { x: q1.x, y: p1.y }, q1];
  return enxugar([p, ...meio, q]);
}

/** tira os pontos repetidos e os que estão no meio de uma reta */
function enxugar(l: Ponto[]): Ponto[] {
  const r: Ponto[] = [];
  for (const p of l) {
    const a = r[r.length - 1], b = r[r.length - 2];
    if (a && Math.abs(a.x - p.x) < 0.5 && Math.abs(a.y - p.y) < 0.5) continue;
    if (a && b && ((Math.abs(b.x - a.x) < 0.5 && Math.abs(a.x - p.x) < 0.5 && (a.y - b.y) * (p.y - a.y) > 0) || (Math.abs(b.y - a.y) < 0.5 && Math.abs(a.y - p.y) < 0.5 && (a.x - b.x) * (p.x - a.x) > 0))) r.pop();
    r.push(p);
  }
  return r;
}

const n1 = (v: number) => Math.round(v * 10) / 10;
/** O caminho em SVG, com as quinas arredondadas. */
export function caminho(l: readonly Ponto[], raio = 10): string {
  let d = `M${n1(l[0].x)} ${n1(l[0].y)}`;
  for (let k = 1; k < l.length - 1; k++) {
    const a = l[k - 1], b = l[k], c = l[k + 1];
    const d1 = Math.hypot(b.x - a.x, b.y - a.y), d2 = Math.hypot(c.x - b.x, c.y - b.y);
    const r = Math.min(raio, d1 / 2, d2 / 2);
    d += `L${n1(b.x - ((b.x - a.x) / (d1 || 1)) * r)} ${n1(b.y - ((b.y - a.y) / (d1 || 1)) * r)}Q${n1(b.x)} ${n1(b.y)} ${n1(b.x + ((c.x - b.x) / (d2 || 1)) * r)} ${n1(b.y + ((c.y - b.y) / (d2 || 1)) * r)}`;
  }
  const u = l[l.length - 1];
  return `${d}L${n1(u.x)} ${n1(u.y)}`;
}

export function meioDoCaminho(l: readonly Ponto[]): Ponto {
  const trechos = l.slice(1).map((p, k) => Math.hypot(p.x - l[k].x, p.y - l[k].y));
  let falta = trechos.reduce((s, v) => s + v, 0) / 2;
  for (let k = 0; k < trechos.length; k++) {
    if (falta <= trechos[k]) {
      const f = trechos[k] ? falta / trechos[k] : 0;
      return { x: l[k].x + (l[k + 1].x - l[k].x) * f, y: l[k].y + (l[k + 1].y - l[k].y) * f };
    }
    falta -= trechos[k];
  }
  return l[0];
}

/** O conector pronto para desenhar, no mesmo formato da seta curva. */
export function conector(a: Caixa, b: Caixa, outros: readonly Caixa[], la?: Lado, lb?: Lado): Seta {
  const [x, y] = ladosFluxo(a, b);
  const l1 = la ?? x, l2 = lb ?? y;
  const l = rota(a, b, l1, l2, outros);
  const { base, pontos } = pontaDe(l[l.length - 1], FORA[l2]);
  return { d: caminho([...l.slice(0, -1), base]), ponta: pontos, lados: [l1, l2], meio: meioDoCaminho(l) };
}
