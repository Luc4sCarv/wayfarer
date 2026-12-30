// Onde os pontos do grafo ficam: molas nas linhas, repulsão entre todos (Barnes-Hut, para não custar n²), um puxão para
// o meio e colisão. Para sozinha quando assenta. Sem sorteio: o mesmo mundo dá sempre o mesmo desenho. TS puro.
import { raioDe, type Grafo } from './grafo';

export type Posicao = readonly [number, number];

const REPULSAO = 900;
const COMPRIMENTO = 46;
const PUXAO = 0.045;
const ATRITO = 0.6;
const ESFRIA = 0.974;
const PARADA = 0.006;
const TETA2 = 0.81;

export class Simulacao {
  readonly n: number;
  readonly x: Float64Array;
  readonly y: Float64Array;
  private vx: Float64Array;
  private vy: Float64Array;
  readonly fixo: Uint8Array;
  readonly raio: Float64Array;
  private a: Int32Array;
  private b: Int32Array;
  private forca: Float64Array;
  private lado: Float64Array;
  alfa = 1;

  constructor(g: Grafo, x: Float64Array, y: Float64Array) {
    const n = (this.n = g.nos.length);
    this.x = x;
    this.y = y;
    this.vx = new Float64Array(n);
    this.vy = new Float64Array(n);
    this.fixo = new Uint8Array(n);
    this.raio = Float64Array.from(g.nos, (no) => raioDe(no.grau));
    this.a = Int32Array.from(g.arestas, (l) => l.a);
    this.b = Int32Array.from(g.arestas, (l) => l.b);
    const graus = new Int32Array(n);
    for (const l of g.arestas) {
      graus[l.a]++;
      graus[l.b]++;
    }
    // ponto muito ligado segura menos cada linha, senão puxa tudo para cima dele
    this.forca = Float64Array.from(g.arestas, (l) => (l.relacao ? 0.9 : 0.35) / Math.min(graus[l.a], graus[l.b]));
    this.lado = Float64Array.from(g.arestas, (l) => graus[l.a] / (graus[l.a] + graus[l.b]));
  }

  get parada() {
    return this.alfa < PARADA;
  }
  aquecer(v: number) {
    this.alfa = Math.max(this.alfa, v);
  }
  parar() {
    this.alfa = 0;
  }

  /** Um passo; `false` quando não há mais o que mexer. */
  passo(): boolean {
    if (this.parada) return false;
    const { n, x, y, vx, vy, fixo, a, b, alfa } = this;
    for (let k = 0; k < a.length; k++) {
      const i = a[k];
      const j = b[k];
      const dx = x[j] + vx[j] - x[i] - vx[i] || 0.01;
      const dy = y[j] + vy[j] - y[i] - vy[i] || 0.01;
      const l = Math.sqrt(dx * dx + dy * dy);
      const f = ((l - COMPRIMENTO - this.raio[i] - this.raio[j]) / l) * alfa * this.forca[k] * 0.5;
      const t = this.lado[k];
      vx[j] -= dx * f * t;
      vy[j] -= dy * f * t;
      vx[i] += dx * f * (1 - t);
      vy[i] += dy * f * (1 - t);
    }
    this.repelir();
    for (let i = 0; i < n; i++) {
      if (fixo[i]) {
        vx[i] = vy[i] = 0;
        continue;
      }
      vx[i] = (vx[i] - x[i] * PUXAO * alfa) * ATRITO;
      vy[i] = (vy[i] - y[i] * PUXAO * alfa) * ATRITO;
      // nada atravessa a tela num passo só
      vx[i] = Math.max(-60, Math.min(60, vx[i]));
      vy[i] = Math.max(-60, Math.min(60, vy[i]));
      x[i] += vx[i];
      y[i] += vy[i];
    }
    this.separar();
    this.alfa *= ESFRIA;
    return !this.parada;
  }

  // ---------- repulsão (quadtree em arrays, sem criar objetos a cada passo) ----------
  private filho = new Int32Array(0);
  private massa = new Float64Array(0);
  private somaX = new Float64Array(0);
  private somaY = new Float64Array(0);
  private ponto = new Int32Array(0);
  private celulas = 0;
  private pilha = new Int32Array(512);
  private limite = new Float64Array(32);

  private crescer(min: number) {
    const cap = Math.max(min, this.massa.length * 2, 1024);
    const f = new Int32Array(cap * 4);
    f.set(this.filho);
    const m = new Float64Array(cap);
    m.set(this.massa);
    const sx = new Float64Array(cap);
    sx.set(this.somaX);
    const sy = new Float64Array(cap);
    sy.set(this.somaY);
    const p = new Int32Array(cap);
    p.set(this.ponto);
    this.filho = f;
    this.massa = m;
    this.somaX = sx;
    this.somaY = sy;
    this.ponto = p;
  }
  private nova(): number {
    if (this.celulas >= this.massa.length) this.crescer(this.celulas + 1);
    const c = this.celulas++;
    this.filho.fill(0, c * 4, c * 4 + 4);
    this.massa[c] = this.somaX[c] = this.somaY[c] = 0;
    this.ponto[c] = -1;
    return c;
  }
  private repelir() {
    const { n, x, y } = this;
    if (n < 2) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < n; i++) {
      if (x[i] < x0) x0 = x[i];
      if (x[i] > x1) x1 = x[i];
      if (y[i] < y0) y0 = y[i];
      if (y[i] > y1) y1 = y[i];
    }
    const tam = Math.max(x1 - x0, y1 - y0, 1) + 1;
    this.celulas = 0;
    const raiz = this.nova();
    for (let i = 0; i < n; i++) {
      let c = raiz, cx = x0, cy = y0, s = tam;
      for (let nivel = 0; ; nivel++) {
        const vazia = this.massa[c] === 0;
        const dono = this.ponto[c];
        this.massa[c]++;
        this.somaX[c] += x[i];
        this.somaY[c] += y[i];
        if (vazia) {
          this.ponto[c] = i;
          break;
        }
        // pontos no mesmo lugar: ficam somados na mesma célula
        if (nivel > 24) {
          this.ponto[c] = -2;
          break;
        }
        s /= 2;
        if (dono >= 0) {
          // a folha vira galho: o ponto que estava nela desce
          const q = (x[dono] >= cx + s ? 1 : 0) + (y[dono] >= cy + s ? 2 : 0);
          const f = this.nova();
          this.filho[c * 4 + q] = f;
          this.massa[f] = 1;
          this.somaX[f] = x[dono];
          this.somaY[f] = y[dono];
          this.ponto[f] = dono;
          this.ponto[c] = -1;
        }
        const dir = x[i] >= cx + s ? 1 : 0;
        const baixo = y[i] >= cy + s ? 1 : 0;
        cx += dir * s;
        cy += baixo * s;
        const q = c * 4 + dir + baixo * 2;
        let f = this.filho[q];
        if (!f) {
          f = this.nova();
          this.filho[q] = f;
        }
        c = f;
      }
    }
    this.puxarDaArvore(raiz, tam);
  }

  /** A força de cada célula sobre cada ponto. É o laço mais repetido do grafo: tudo em variáveis locais. */
  private puxarDaArvore(raiz: number, tam: number) {
    const { n, x, y, vx, vy, fixo, filho, massa, somaX, somaY, ponto, pilha, celulas } = this;
    // o centro de cada célula, uma vez só
    for (let c = 0; c < celulas; c++) {
      somaX[c] /= massa[c];
      somaY[c] /= massa[c];
    }
    // até onde uma célula de cada nível ainda precisa ser aberta: (tamanho / teta)²
    const limite = this.limite;
    for (let k = 0, s = tam; k < limite.length; k++, s /= 2) limite[k] = (s * s) / TETA2;
    const k = REPULSAO * this.alfa;
    const fundo = pilha.length - 8;
    for (let i = 0; i < n; i++) {
      if (fixo[i]) continue;
      const px = x[i];
      const py = y[i];
      let ax = 0;
      let ay = 0;
      let c = raiz;
      let nivel = 0;
      let topo = 0;
      for (;;) {
        const dx = somaX[c] - px;
        const dy = somaY[c] - py;
        let d2 = dx * dx + dy * dy;
        const dono = ponto[c];
        if (dono !== -1 || d2 > limite[nivel]) {
          if (dono !== i) {
            if (d2 < 100) d2 = 100;
            const f = (k * massa[c]) / d2;
            // no mesmo lugar, cada um sai para um lado
            ax -= (dx || (i % 2 ? 1 : -1)) * f;
            ay -= (dy || (i % 3 ? 1 : -1)) * f;
          }
        } else if (topo < fundo) {
          const base = c * 4;
          for (let q = base; q < base + 4; q++) {
            const f = filho[q];
            if (f) {
              pilha[topo++] = f;
              pilha[topo++] = nivel + 1;
            }
          }
        }
        if (!topo) break;
        nivel = pilha[--topo];
        c = pilha[--topo];
      }
      vx[i] += ax;
      vy[i] += ay;
    }
  }

  // ---------- colisão (grade do tamanho do maior ponto) ----------
  private separar() {
    const { n, x, y, fixo, raio } = this;
    let maior = 0;
    for (let i = 0; i < n; i++) if (raio[i] > maior) maior = raio[i];
    const lado = maior * 2 + 14;
    const grade = new Map<number, number[]>();
    const chave = (i: number, j: number) => i * 100_003 + j;
    for (let i = 0; i < n; i++) {
      const gx = Math.floor(x[i] / lado);
      const gy = Math.floor(y[i] / lado);
      for (let u = gx - 1; u <= gx + 1; u++) {
        for (let v = gy - 1; v <= gy + 1; v++) {
          for (const j of grade.get(chave(u, v)) ?? []) {
            const dx = x[i] - x[j] || 0.01;
            const dy = y[i] - y[j] || 0.01;
            const min = raio[i] + raio[j] + 14;
            const d2 = dx * dx + dy * dy;
            if (d2 >= min * min) continue;
            const d = Math.sqrt(d2);
            const f = ((min - d) / d) * 0.5;
            const pi = fixo[i] ? 0 : fixo[j] ? 2 : 1;
            const pj = fixo[j] ? 0 : fixo[i] ? 2 : 1;
            x[i] += dx * f * pi;
            y[i] += dy * f * pi;
            x[j] -= dx * f * pj;
            y[j] -= dy * f * pj;
          }
        }
      }
      const k = chave(gx, gy);
      const l = grade.get(k);
      if (l) l.push(i);
      else grade.set(k, [i]);
    }
  }
}

/**
 * De onde cada ponto parte: o lugar que já tinha (guardado ou arrastado); senão, perto dos vizinhos que já têm; senão,
 * numa espiral com os mais ligados no meio. `novos` = quantos não tinham lugar.
 */
export function posicoesIniciais(g: Grafo, conhecidas: ReadonlyMap<string, Posicao>): { x: Float64Array; y: Float64Array; novos: number } {
  const n = g.nos.length;
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  const semLugar: number[] = [];
  g.nos.forEach((no, i) => {
    const p = conhecidas.get(no.id);
    if (p) [x[i], y[i]] = p;
    else semLugar.push(i);
  });
  const tem = new Uint8Array(n).fill(1);
  for (const i of semLugar) tem[i] = 0;
  semLugar.sort((a, b) => g.nos[b].grau - g.nos[a].grau || a - b);
  const passo = 2.399963;
  semLugar.forEach((i, k) => {
    let sx = 0, sy = 0, q = 0;
    for (const l of g.ligadas[i]) {
      const a = g.arestas[l];
      const o = a.a === i ? a.b : a.a;
      if (!tem[o] || !conhecidas.has(g.nos[o].id)) continue;
      sx += x[o];
      sy += y[o];
      q++;
    }
    if (q) {
      x[i] = sx / q + 60 * Math.cos(k * passo);
      y[i] = sy / q + 60 * Math.sin(k * passo);
    } else {
      const r = 34 * Math.sqrt(k + 0.5);
      // longe do que já está no lugar
      const fora = conhecidas.size ? 30 * Math.sqrt(conhecidas.size) : 0;
      x[i] = (r + fora) * Math.cos(k * passo);
      y[i] = (r + fora) * Math.sin(k * passo);
    }
    tem[i] = 1;
  });
  return { x, y, novos: semLugar.length };
}
