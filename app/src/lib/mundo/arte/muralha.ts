// A muralha de cidade desenhada em pé: panos curtos, torres e portões, cada peça com o seu chão, para as casas de dentro
// ficarem atrás da muralha da frente e na frente da muralha do fundo.
import { CHAO_DO_PREDIO, predioPorId } from './predios';
import type { Civilizacao } from './registro';
import { CANTO_DO_MURO, arredondar, comprimento, cruzar, naDistancia, portoesDe, type Portao } from '../cidade';
import { pontesDe } from './ruas';
import type { Linha } from '../mapa';
import { maisPerto, type Tracado } from '../rio';
import type { Estilo } from './cores';
import { corDa, desenharIcone, desenharPartes } from './pintar';
import { DESTAQUE_PADRAO } from './cores';
import type { Tinta } from './formas';

export interface OpcoesMuralha {
  z: number;
  dx: number;
  dy: number;
  estilo: Estilo;
  densidade: number;
  /** ícones das torres parados (na imagem da mesa, as bandeiras vão junto) */
  partes?: boolean;
  /** as ruas visíveis: onde passam, abre-se portão */
  ruas: { pontos: number[]; largura: number }[];
  /** onde a muralha passa sobre um rio, abre-se arco com grade */
  rios?: Tracado[];
}

export interface Peca {
  /** onde pisa o chão, em unidades do mapa */
  base: number;
  desenhar: () => void;
}
export interface MuralhaPronta {
  /** as sombras, desenhadas antes de tudo o que está de pé */
  sombras: () => void;
  pecas: Peca[];
}

export const alturaDoMuro = (i: Linha) => (i.muro === 'palicada' ? 22 : 30);
const PANO = 22;
const VAO_DAS_TORRES = 230;

/** o caminho da muralha em pontos seguidos; pontas que quase se tocam fecham o cerco */
export function trajetoDoMuro(i: Linha): { p: number[]; fechada: boolean } {
  const q = i.pontos;
  const n = q.length;
  const fechada = n >= 6 && Math.hypot(q[0] - q[n - 2], q[1] - q[n - 1]) < 48;
  const p = arredondar(fechada ? [...q.slice(0, n - 2), q[0], q[1]] : q, CANTO_DO_MURO, 6);
  return { p, fechada };
}

/** onde ficam as torres, em distância andada: pontas, cantos, a cada tanto e dos dois lados de cada portão */
export function torresDe(i: Linha, p: number[], fechada: boolean, portoes: Portao[]): number[] {
  const total = comprimento(p);
  const t: Tracado = { p, m: [], s: [0], comprimento: total, foz: null, semente: 0 };
  for (let k = 2; k < p.length; k += 2) t.s.push(t.s[t.s.length - 1] + Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]));
  const no = (s: number) => portoes.some((g) => s > g.de - 1 && s < g.ate + 1);
  const r: number[] = [];
  const por = (s: number, folga = 56) => {
    if (s < 0 || s > total || no(s) || r.some((v) => Math.abs(v - s) < folga || (fechada && Math.abs(Math.abs(v - s) - total) < folga))) return;
    r.push(s);
  };
  for (const g of portoes) r.push(Math.max(0, g.de), Math.min(total, g.ate));
  if (!fechada) {
    por(0, 30);
    por(total, 30);
  }
  // cantos: onde o traço muda de direção
  const q = i.pontos;
  const n = q.length / 2;
  for (let k = fechada ? 0 : 1; k < n - 1; k++) {
    const a = ((k - 1 + (n - 1)) % (n - 1)) * 2, c = (k + 1) * 2;
    const b = k * 2;
    const antes = fechada && k === 0 ? (n - 2) * 2 : a;
    const v = Math.atan2(q[b + 1] - q[antes + 1], q[b] - q[antes]), w = Math.atan2(q[c + 1] - q[b + 1], q[c] - q[b]);
    let d = Math.abs(w - v);
    if (d > Math.PI) d = 2 * Math.PI - d;
    if (d > 0.5) por(maisPerto(t, q[b], q[b + 1]).s);
  }
  // e no meio dos panos compridos
  const marcos = [...r].sort((a, b) => a - b);
  if (!marcos.length) por(0);
  const bordas = fechada ? [...marcos, (marcos[0] ?? 0) + total] : marcos;
  for (let k = 0; k + 1 < bordas.length; k++) {
    const vao = bordas[k + 1] - bordas[k];
    const partes = Math.floor(vao / VAO_DAS_TORRES);
    for (let j = 1; j <= partes; j++) por((bordas[k] + (vao * j) / (partes + 1)) % total);
  }
  return r;
}

/** quanto o alto de um muro que corre de cima a baixo pende para a esquerda, mostrando a face do leste */
export const PENDE = 0.42;

/** como cada povo levanta a sua muralha */
export interface Feitio {
  /** o ícone da torre */
  torre: string;
  face: Tinta;
  lado: Tinta;
  topo: Tinta;
  junta: Tinta;
  /** o que arremata o alto */
  coroa: 'ameias' | 'largas' | 'pontas' | 'redondas' | 'telhas' | 'estacas' | 'espinhos' | 'quebrada';
  /** na paliçada: a madeira na luz e na sombra */
  pau: [Tinta, Tinta];
  /** o que passa por cima da rua no portão */
  verga: 'arco' | 'laje' | 'ogiva' | 'bico' | 'telhado' | 'viga' | 'ossos' | 'quebrada';
  /** faixa pintada na face */
  faixa?: Tinta;
}
export const FEITIOS: Record<Civilizacao, Feitio> = {
  humana: { torre: 'h-torre-muro', face: 'pedra', lado: 'pedraS', topo: 'pedraL', junta: 'pedraS', coroa: 'ameias', pau: ['madeira', 'madeiraS'], verga: 'arco' },
  ana: { torre: 'a-torre-muro', face: 'granito', lado: 'granitoS', topo: 'granitoL', junta: 'granitoS', coroa: 'largas', pau: ['madeira', 'madeiraS'], verga: 'laje', faixa: 'cobre' },
  elfica: { torre: 'e-torre-muro', face: 'vela', lado: 'velaS', topo: 'jadeL', junta: 'velaS', coroa: 'pontas', pau: ['vela', 'velaS'], verga: 'bico', faixa: 'jade' },
  deserto: { torre: 'd-torre-muro', face: 'adobe', lado: 'adobeS', topo: 'areia', junta: 'adobeS', coroa: 'redondas', pau: ['palha', 'palhaS'], verga: 'ogiva' },
  oriental: { torre: 'o-torre-muro', face: 'vela', lado: 'velaS', topo: 'ardosia', junta: 'velaS', coroa: 'telhas', pau: ['laca', 'lacaS'], verga: 'telhado' },
  nordica: { torre: 'n-torre-muro', face: 'pedra', lado: 'pedraS', topo: 'pedraL', junta: 'pedraS', coroa: 'estacas', pau: ['madeira', 'madeiraS'], verga: 'viga' },
  orc: { torre: 'g-torre-muro', face: 'rocha', lado: 'rochaS', topo: 'rochaL', junta: 'rochaS', coroa: 'espinhos', pau: ['madeira', 'madeiraS'], verga: 'ossos' },
  ruinas: { torre: 'r-torre-muro', face: 'pedra', lado: 'pedraS', topo: 'pedraL', junta: 'pedraS', coroa: 'quebrada', pau: ['madeiraS', 'tronco'], verga: 'quebrada' },
};
export const feitioDe = (i: Linha) => FEITIOS[i.civ ?? 'humana'];

/** um número de 0 a 1 que é sempre o mesmo para a mesma distância andada (as falhas das ruínas e das paliçadas tortas) */
const ruido = (s: number) => {
  const v = Math.sin(Math.round(s) * 12.9898) * 43758.5453;
  return v - Math.floor(v);
};

export function muralha(ctx: CanvasRenderingContext2D, i: Linha, o: OpcoesMuralha): MuralhaPronta {
  const { z, dx, dy, estilo } = o;
  const { p, fechada } = trajetoDoMuro(i);
  const total = comprimento(p);
  const portoes = portoesDe(p, o.ruas);
  const madeira = i.muro === 'palicada';
  const F = feitioDe(i);
  const ruina = F.coroa === 'quebrada';
  const H = alturaDoMuro(i), T = i.largura, m = T / 2;
  const cor = (t: Tinta) => corDa(t, DESTAQUE_PADRAO, estilo);
  const tinta = cor('tinta');
  const X = (x: number) => x * z + dx, Y = (y: number, h = 0) => (y - h) * z + dy;
  const linha = Math.max(0.6, 1.5 * z);
  const fino = Math.max(0.5, 1.2 * z);

  /** quanto pende ali: nada no muro deitado, `PENDE` no que corre de cima a baixo, sem degrau nos cantos */
  const pende = (s: number) => {
    let soma = 0;
    for (const d of [-21, -7, 7, 21]) {
      const v = fechada ? (s + d + total) % total : Math.max(0, Math.min(total, s + d));
      soma += Math.sin(naDistancia(p, v).angulo) ** 2;
    }
    return (PENDE * soma) / 4;
  };

  type Ponto = [number, number];
  const poligono = (pts: number[], fill: string, stroke = false) => {
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let k = 2; k < pts.length; k += 2) ctx.lineTo(pts[k], pts[k + 1]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = tinta;
      ctx.lineWidth = linha;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  };
  const risco = (x0: number, y0: number, x1: number, y1: number, c = tinta, w = linha) => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.stroke();
  };
  /** casco convexo de poucos pontos (as faces que se veem de um pano) */
  const casco = (q: Ponto[]) => {
    q.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const vira = (o0: Ponto, a: Ponto, b: Ponto) => (a[0] - o0[0]) * (b[1] - o0[1]) - (a[1] - o0[1]) * (b[0] - o0[0]);
    const meia = (l: Ponto[]) => {
      const r: Ponto[] = [];
      for (const v of l) {
        while (r.length > 1 && vira(r[r.length - 2], r[r.length - 1], v) <= 0) r.pop();
        r.push(v);
      }
      r.pop();
      return r;
    };
    return [...meia(q), ...meia([...q].reverse())].flat();
  };

  // os trechos entre um portão e outro, em panos curtos
  const cheios: [number, number][] = [];
  let de = 0;
  for (const g of portoes) {
    if (g.de > de) cheios.push([de, g.de]);
    de = Math.max(de, g.ate);
  }
  if (de < total) cheios.push([de, total]);
  const panos: [number, number][] = [];
  for (const [a, b] of cheios) {
    const n = Math.max(1, Math.ceil((b - a) / PANO));
    for (let k = 0; k < n; k++) panos.push([a + ((b - a) * k) / n, a + ((b - a) * (k + 1)) / n]);
  }

  const pecas: Peca[] = [];
  const sombrasDe: number[][] = [];

  const naAgua = (x: number, y: number) => !!o.rios?.some((t) => {
    const q = maisPerto(t, x, y);
    return q.d < q.meia - 1;
  });
  /** a altura do muro ali: inteira, menos nas ruínas */
  const altura = (s: number) => (ruina ? H * (0.3 + 0.75 * ruido(s)) : H);

  /** um trecho do muro já medido: as pontas no chão, a normal que aponta para quem vê, o quanto pende e a altura */
  interface Trecho {
    s0: number;
    s1: number;
    a: { x: number; y: number };
    b: { x: number; y: number };
    nx: number;
    ny: number;
    k0: number;
    k1: number;
    h0: number;
    h1: number;
    deitado: boolean;
  }
  function medir(s0: number, s1: number, a: { x: number; y: number }, b: { x: number; y: number }): Trecho {
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const ux = (b.x - a.x) / l, uy = (b.y - a.y) / l;
    const k0 = pende(s0), k1 = pende(s1);
    let nx = -uy, ny = ux;
    if ((nx * (k0 + k1)) / 2 + ny < 0) [nx, ny] = [-nx, -ny];
    return { s0, s1, a, b, nx, ny, k0, k1, h0: altura(s0), h1: altura(s1), deitado: Math.abs(ux) >= Math.abs(uy) };
  }
  /** o ponto da tela a uma fração `f` do trecho, `off` para fora do meio e `h` de altura */
  const em = (t: Trecho, f: number, off: number, h: number): Ponto => {
    const k = t.k0 + (t.k1 - t.k0) * f;
    return [X(t.a.x + (t.b.x - t.a.x) * f + t.nx * off - k * h), Y(t.a.y + (t.b.y - t.a.y) * f + t.ny * off, h)];
  };

  /** um dente sobre o muro, com o chão dele em (x, y) já na altura `h`: frente, lado do leste e tampa */
  function dente(x: number, y: number, h: number, k: number, meia: number, fundo: number, alto: number, forma: 'reto' | 'redondo', face: Tinta) {
    const t = x - k * alto;
    if (k > 0.1) poligono([X(x + meia), Y(y, h), X(x + meia), Y(y - fundo, h), X(t + meia), Y(y - fundo, h + alto), X(t + meia), Y(y, h + alto)], cor(F.lado), true);
    if (forma === 'redondo') {
      ctx.beginPath();
      ctx.moveTo(X(x - meia), Y(y, h));
      ctx.lineTo(X(t - meia), Y(y, h + alto * 0.55));
      ctx.quadraticCurveTo(X(t - meia), Y(y, h + alto * 1.25), X(t), Y(y, h + alto * 1.25));
      ctx.quadraticCurveTo(X(t + meia), Y(y, h + alto * 1.25), X(t + meia), Y(y, h + alto * 0.55));
      ctx.lineTo(X(x + meia), Y(y, h));
      ctx.closePath();
      ctx.fillStyle = cor(face);
      ctx.fill();
      ctx.strokeStyle = tinta;
      ctx.lineWidth = linha;
      ctx.stroke();
      return;
    }
    poligono([X(x - meia), Y(y, h), X(x + meia), Y(y, h), X(t + meia), Y(y, h + alto), X(t - meia), Y(y, h + alto)], cor(face), true);
    poligono([X(t - meia), Y(y, h + alto), X(t + meia), Y(y, h + alto), X(t + meia), Y(y - fundo, h + alto), X(t - meia), Y(y - fundo, h + alto)], cor(F.topo), true);
  }
  /** uma ponta (estaca, espinho, pináculo) em pé sobre o muro */
  function ponta(x: number, y: number, h: number, k: number, meia: number, reta: number, bico: number, claro: Tinta, escuro: Tinta) {
    const t = x - k * (reta + bico);
    const meio = x - k * reta;
    poligono([X(x - meia), Y(y, h), X(meio - meia), Y(y, h + reta), X(t), Y(y, h + reta + bico), X(meio + meia), Y(y, h + reta), X(x + meia), Y(y, h)], cor(claro), true);
    poligono([X(x + meia * 0.15), Y(y, h), X(t), Y(y, h + reta + bico - 1.5), X(meio + meia), Y(y, h + reta), X(x + meia), Y(y, h)], cor(escuro));
  }

  /** uma ponta de tora (ou um dente redondo) vista de cima */
  function toco([x, y]: Ponto, r: number, claro: Tinta, miolo: Tinta) {
    ctx.beginPath();
    ctx.arc(x, y, r * z, 0, Math.PI * 2);
    ctx.fillStyle = cor(claro);
    ctx.fill();
    ctx.strokeStyle = tinta;
    ctx.lineWidth = fino;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x - 0.3 * r * z, y - 0.3 * r * z, r * 0.36 * z, 0, Math.PI * 2);
    ctx.fillStyle = cor(miolo);
    ctx.fill();
  }
  /** passa por cada lugar do trecho, de `passo` em `passo` do muro inteiro (não recomeça em cada pano) */
  const aCada = (t: Trecho, passo: number, f: (fr: number, h: number, n: number) => void) => {
    for (let s = Math.ceil(t.s0 / passo) * passo; s < t.s1; s += passo) {
      const fr = (s - t.s0) / (t.s1 - t.s0);
      f(fr, t.h0 + (t.h1 - t.h0) * fr, Math.round(s / passo));
    }
  };
  /**
   * Num muro de cima a baixo os dentes são uma mureta corrida, na beira que se vê, com os vãos recortados: dente por
   * dente, um embaixo do outro, parecem os degraus de uma escada.
   */
  function mureta(t: Trecho, larg: number, passo: number, vao: number) {
    const fora = m - 0.3, dentro = fora - larg, sobe = 6;
    const q = (f: number, off: number, mais: number) => em(t, f, off, t.h0 + (t.h1 - t.h0) * f + mais);
    poligono([...q(0, fora, 0), ...q(1, fora, 0), ...q(1, fora, sobe), ...q(0, fora, sobe)], cor(F.face));
    poligono([...q(0, fora, sobe), ...q(1, fora, sobe), ...q(1, dentro, sobe), ...q(0, dentro, sobe)], cor(F.topo));
    const l = t.s1 - t.s0 || 1;
    for (let s = Math.floor(t.s0 / passo) * passo; s < t.s1; s += passo) {
      const a = Math.max(0, (s - t.s0) / l), b = Math.min(1, (s + vao - t.s0) / l);
      if (b <= a) continue;
      poligono([...q(a, dentro - 0.6, sobe), ...q(a, fora, sobe), ...q(a, fora, 0), ...q(b, fora, 0), ...q(b, fora, sobe), ...q(b, dentro - 0.6, sobe)], cor(F.topo));
      risco(...q(a, fora, 0), ...q(b, fora, 0), tinta, fino);
      if (s >= t.s0) {
        risco(...q(a, dentro, sobe), ...q(a, fora, sobe), tinta, fino);
        risco(...q(a, fora, sobe), ...q(a, fora, 0), tinta, fino);
      }
      if (s + vao <= t.s1) {
        risco(...q(b, dentro, sobe), ...q(b, fora, sobe), tinta, fino);
        risco(...q(b, fora, sobe), ...q(b, fora, 0), tinta, fino);
      }
    }
    // as beiras compridas, só onde há dente
    for (let s = Math.floor(t.s0 / passo) * passo; s < t.s1; s += passo) {
      const a = Math.max(0, (s + vao - t.s0) / l), b = Math.min(1, (s + passo - t.s0) / l);
      if (b <= a) continue;
      risco(...q(a, fora, sobe), ...q(b, fora, sobe), tinta, fino);
      risco(...q(a, dentro, sobe), ...q(b, dentro, sobe), tinta, fino);
      risco(...q(a, fora, 0), ...q(b, fora, 0), tinta, fino);
    }
  }

  /** o caminho de cima e o arremate dele */
  function alto(t: Trecho) {
    const { a, b, nx, ny, s0, s1, deitado } = t;
    const aba = F.coroa === 'telhas' ? m + 3 : m;
    poligono([...em(t, 0, aba, t.h0), ...em(t, 1, aba, t.h1), ...em(t, 1, -aba, t.h1), ...em(t, 0, -aba, t.h0)], cor(F.topo));
    if (F.coroa === 'telhas') {
      // a água de fora na sombra, com as fiadas, e a cumeeira no meio
      poligono([...em(t, 0, aba, t.h0), ...em(t, 1, aba, t.h1), ...em(t, 1, 0, t.h1 + 4), ...em(t, 0, 0, t.h0 + 4)], cor('ardosiaS'));
      poligono([...em(t, 0, -aba, t.h0), ...em(t, 1, -aba, t.h1), ...em(t, 1, 0, t.h1 + 4), ...em(t, 0, 0, t.h0 + 4)], cor('ardosia'));
      const l = s1 - s0;
      for (let s = Math.ceil(s0 / 7) * 7; s < s1 && z > 0.3 && deitado; s += 7) {
        const f = (s - s0) / l;
        risco(...em(t, f, aba, t.h0), ...em(t, f, 0.5, t.h0 + 4), cor('tinta'), Math.max(0.4, 0.8 * z));
      }
      risco(...em(t, 0, aba, t.h0), ...em(t, 1, aba, t.h1));
      risco(...em(t, 0, -aba, t.h0), ...em(t, 1, -aba, t.h1));
      risco(...em(t, 0, 0, t.h0 + 4), ...em(t, 1, 0, t.h1 + 4), tinta, Math.max(1, 3 * z));
      return;
    }
    risco(...em(t, 0, m, t.h0), ...em(t, 1, m, t.h1));
    risco(...em(t, 0, -m, t.h0), ...em(t, 1, -m, t.h1));
    if (z < 0.2 || F.coroa === 'quebrada') return;
    // de que lado fica cada beira: a de trás primeiro
    const beiras = ny >= 0 ? [-1, 1] : [1, -1];
    if (!deitado) {
      // do outro lado, um parapeito baixo e corrido; os dentes, só na beira que mostra a face
      const c = -(m - 1.6);
      risco(...em(t, 0, c, t.h0 + 2), ...em(t, 1, c, t.h1 + 2), tinta, Math.max(1.2, 4.2 * z));
      risco(...em(t, 0, c, t.h0 + 2), ...em(t, 1, c, t.h1 + 2), cor(F.face), Math.max(0.8, 2 * z));
      switch (F.coroa) {
        case 'ameias':
          mureta(t, 4, 17, 6);
          break;
        case 'largas':
          mureta(t, 6, 27, 8);
          break;
        case 'redondas':
          aCada(t, 11, (fr, h) => toco(em(t, fr, m - 2.6, h + 4), 3.8, F.face, F.topo));
          break;
        case 'pontas':
          aCada(t, 21, (fr, h) => toco(em(t, fr, m - 2.6, h + 3), 3, 'vela', 'jade'));
          break;
        case 'estacas':
          aCada(t, 6.6, (fr, h, n) => toco(em(t, fr, m - 2.6, h + 6 + (n % 3 === 0 ? 2 : 0)), 3.6, F.pau[0], 'palhaS'));
          break;
        case 'espinhos':
          aCada(t, 17, (fr, h, n) => {
            const [x, y] = em(t, fr, m - 2.6, h);
            poligono([x - 3 * z, y, x + (1 + (n % 3)) * z, y - (9 + ((n * 5) % 6)) * z, x + 3 * z, y], cor('osso'), true);
          });
          break;
      }
      return;
    }
    /** cada lugar de um arremate numa beira do muro deitado */
    const cada = (passo: number, lado: number, meia: number, f: (x: number, y: number, h: number, k: number, n: number) => void) => {
      for (let s = Math.ceil(s0 / passo) * passo; s < s1; s += passo) {
        const q = naDistancia(p, s), fr = (s - s0) / (s1 - s0);
        const k = t.k0 + (t.k1 - t.k0) * fr, h = t.h0 + (t.h1 - t.h0) * fr;
        f(q.x + nx * lado * (m - meia + 0.5) - k * h, q.y + ny * lado * (m - 2.5), h, k, Math.round(s / passo));
      }
    };
    for (const lado of beiras) {
      switch (F.coroa) {
        case 'ameias':
          cada(11, lado, 3, (x, y, h, k) => dente(x, y, h, k, 3, 3, 5, 'reto', F.face));
          break;
        case 'largas':
          cada(19, lado, 5, (x, y, h, k) => dente(x, y, h, k, 5, 4, 7, 'reto', F.face));
          break;
        case 'redondas':
          cada(12, lado, 3.6, (x, y, h, k) => dente(x, y, h, k, 3.6, 3, 6.5, 'redondo', F.face));
          break;
        case 'pontas':
          cada(14, lado, 2.6, (x, y, h, k) => ponta(x, y, h, k, 2.6, 3, 8, 'vela', 'velaS'));
          break;
        case 'estacas':
          cada(6.4, lado, 3, (x, y, h, k, n) => ponta(x, y, h, k, 3.1, 8 + (n % 3 === 0 ? 2 : 0), 5, F.pau[0], F.pau[1]));
          break;
        case 'espinhos':
          cada(12, lado, 3, (x, y, h, k, n) => ponta(x, y, h, k, 2.4 + (n % 2), 2, 7 + ((n * 5) % 7), 'osso', 'ossoS'));
          break;
      }
    }
  }
  /** o arco por onde o rio passa, na face do pano */
  function arcoDeAgua(t: Trecho) {
    const ponto = (f: number, h: number) => em(t, f, m, h);
    const teto = H * 0.62;
    ctx.beginPath();
    ctx.moveTo(...ponto(0.08, -1));
    ctx.lineTo(...ponto(0.08, teto * 0.55));
    ctx.quadraticCurveTo(...ponto(0.5, teto * 1.35), ...ponto(0.92, teto * 0.55));
    ctx.lineTo(...ponto(0.92, -1));
    ctx.closePath();
    ctx.fillStyle = tinta;
    ctx.fill();
    // visto de quina o vão é estreito: a grade viraria um rabisco
    if (t.deitado) for (const f of [0.3, 0.5, 0.7]) risco(...ponto(f, -1), ...ponto(f, teto * 0.85), cor('pedraS'), Math.max(0.6, 1.6 * z));
  }
  /** a face que se vê: juntas das pedras e a faixa de cada povo */
  function juntas(t: Trecho) {
    const { s0, s1 } = t;
    const h = Math.min(t.h0, t.h1);
    if (F.coroa === 'telhas') {
      // reboco caiado sobre um rodapé de pedra
      poligono([...em(t, 0, m, 0), ...em(t, 1, m, 0), ...em(t, 1, m, 7), ...em(t, 0, m, 7)], cor('pedra'));
      risco(...em(t, 0, m, 7), ...em(t, 1, m, 7), cor('tinta'), fino);
      return;
    }
    if (F.faixa) {
      risco(...em(t, 0, m, h * 0.72), ...em(t, 1, m, h * 0.72), cor(F.faixa), Math.max(0.8, 3.4 * z));
    }
    if (z <= 0.3) return;
    const l = s1 - s0 || 1;
    // duas fiadas corridas e as juntas em pé, desencontradas
    const fiadas = [0, h * 0.34, h * 0.66];
    if (!t.deitado) {
      ctx.save();
      ctx.globalAlpha = 0.4;
      for (const y of fiadas.slice(1)) risco(...em(t, 0, m, y), ...em(t, 1, m, y), tinta, Math.max(0.4, 0.9 * z));
      ctx.restore();
    }
    const passo = t.deitado ? 15 : 26;
    ctx.save();
    if (!t.deitado) ctx.globalAlpha = 0.4;
    for (let c = 0; c < (t.deitado ? 2 : 3); c++) {
      for (let s = Math.ceil((s0 - (c % 2) * 8) / passo) * passo + (c % 2) * 8; s < s1; s += passo) {
        const f = (s - s0) / l;
        if (t.deitado) {
          if (s + 7 < s1) risco(...em(t, f, m, c * 8 + 7), ...em(t, f + 7 / l, m, c * 8 + 7), cor(F.junta), fino);
        } else risco(...em(t, f, m, fiadas[c]), ...em(t, f, m, c === 2 ? h : fiadas[c + 1]), tinta, Math.max(0.4, 0.9 * z));
      }
    }
    ctx.restore();
  }

  for (const [s0, s1] of panos) {
    const a0 = naDistancia(p, s0), b0 = naDistancia(p, s1);
    const l = Math.hypot(b0.x - a0.x, b0.y - a0.y) || 1;
    const ux = (b0.x - a0.x) / l, uy = (b0.y - a0.y) / l;
    // um pouco além das pontas, para não aparecer emenda
    const t = medir(s0, s1, { x: a0.x - ux * 0.8, y: a0.y - uy * 0.8 }, { x: b0.x + ux * 0.8, y: b0.y + uy * 0.8 });
    const { a, b, nx, ny, deitado } = t;
    sombrasDe.push([X(a.x - nx * m), Y(a.y - ny * m), X(b.x - nx * m), Y(b.y - ny * m), X(b.x + nx * m + H * 0.45), Y(b.y + ny * m + H * 0.3), X(a.x + nx * m + H * 0.45), Y(a.y + ny * m + H * 0.3)]);
    if (madeira) {
      const passo = 7;
      if (!deitado) {
        pecas.push({
          base: Math.max(a.y, b.y) + 3,
          desenhar: () => {
            // um pano da ruína cai inteiro de vez em quando; o resto é uma fileira de toras vista de quina
            if (ruina && ruido((s0 + s1) / 2 + 11) < 0.2) return;
            const h = (f: number) => (ruina ? H * (0.3 + 0.6 * ruido(f ? s1 : s0)) : H - 3);
            poligono([...em(t, 0, 3.4, 0), ...em(t, 1, 3.4, 0), ...em(t, 1, 3.4, h(1)), ...em(t, 0, 3.4, h(0))], cor(F.pau[1]));
            poligono([...em(t, 0, 3.4, h(0)), ...em(t, 1, 3.4, h(1)), ...em(t, 1, -3, h(1)), ...em(t, 0, -3, h(0))], cor(F.pau[0]));
            risco(...em(t, 0, 3.4, 0), ...em(t, 1, 3.4, 0));
            risco(...em(t, 0, 3.4, h(0) * 0.45), ...em(t, 1, 3.4, h(1) * 0.45), cor(F.verga === 'ossos' ? 'ferro' : F.pau[0]), Math.max(0.8, 2.6 * z));
            risco(...em(t, 0, -3, h(0)), ...em(t, 1, -3, h(1)));
            aCada(t, 7, (fr, _h, n) => {
              if (ruina && ruido(n * 7) < 0.35) return;
              const alto = h(0) + (h(1) - h(0)) * fr + (((n * 5) % 7) - 3) * 0.7 + (F.verga === 'ossos' ? (((n * 7) % 5) - 2) * 1.6 : 0);
              const osso = F.verga === 'ossos' && n % 5 === 0;
              toco(em(t, fr, 0.4, alto + 3), 4.2, osso ? 'osso' : F.pau[0], osso ? 'ossoS' : F.verga === 'bico' ? 'jade' : F.pau[1]);
            });
          },
        });
        continue;
      }
      pecas.push({
        base: Math.max(a.y, b.y) + 3,
        desenhar: () => {
          for (let s = Math.ceil(s0 / passo) * passo; s < s1; s += passo) {
            const q = naDistancia(p, s);
            const n = Math.round(s / passo);
            // nas ruínas faltam estacas; a dos orcs é torta e desigual
            if (ruina && ruido(s) < 0.3) continue;
            const torta = F.verga === 'ossos' ? (((n * 7) % 5) - 2) * 2 : 0;
            const h = (ruina ? H * (0.3 + 0.6 * ruido(s + 3)) : H - 2 + (((n * 5) % 7) - 3)) + torta;
            // no muro deitado a estaca fica em pé, sem pender
            const x = q.x, topo = x;
            poligono([X(x - 3.6), Y(q.y + 2), X(topo - 3.6), Y(q.y + 2, h), X(topo + torta), Y(q.y + 2, h + 7), X(topo + 3.6), Y(q.y + 2, h), X(x + 3.6), Y(q.y + 2)], cor(F.pau[0]), true);
            poligono([X(x + 0.4), Y(q.y + 2), X(topo + 0.4), Y(q.y + 2, h + 5), X(topo + 3.6), Y(q.y + 2, h), X(x + 3.6), Y(q.y + 2)], cor(F.pau[1]));
            if (F.verga === 'bico') poligono([X(topo - 2), Y(q.y + 2, h + 3), X(topo), Y(q.y + 2, h + 9), X(topo + 2), Y(q.y + 2, h + 3)], cor('jade'), true);
          }
          if (!ruina) risco(X(a.x), Y(a.y + 2, H * 0.4), X(b.x), Y(b.y + 2, H * 0.4), cor(F.verga === 'ossos' ? 'ferro' : F.pau[1]), Math.max(1, 3.4 * z));
        },
      });
      continue;
    }
    // nas ruínas, há pedaços do muro que caíram de todo
    const caido = ruina && ruido((s0 + s1) / 2 + 11) < 0.14;
    pecas.push({
      base: Math.max(a.y, b.y) + m,
      desenhar: () => {
        if (caido) {
          for (let k = 0; k < 6 && z > 0.15; k++) {
            const f = ruido(s0 + k * 13), g = ruido(s0 + k * 29 + 5);
            const x = a.x + (b.x - a.x) * f + (g - 0.5) * T, y = a.y + (b.y - a.y) * f + (ruido(s0 + k * 7) - 0.5) * T;
            const r = 3 + g * 3;
            poligono([X(x - r), Y(y), X(x - r * 0.4), Y(y, r), X(x + r * 0.7), Y(y, r * 0.8), X(x + r), Y(y)], cor(k % 2 ? F.face : F.topo), true);
          }
          return;
        }
        const cantos: Ponto[] = [];
        for (const f of [0, 1]) for (const off of [-m, m]) {
          cantos.push(em(t, f, off, 0));
          cantos.push(em(t, f, off, f ? t.h1 : t.h0));
        }
        poligono(casco(cantos), cor(deitado ? F.face : F.lado));
        juntas(t);
        // a linha do chão e, de cima a baixo, a quina do leste
        risco(...em(t, 0, m, 0), ...em(t, 1, m, 0));
        if (naAgua((a.x + b.x) / 2, (a.y + b.y) / 2)) arcoDeAgua(t);
        alto(t);
      },
    });
  }

  // as torres
  const torre = predioPorId.get(F.torre)!;
  for (const s of torresDe(i, p, fechada, portoes)) {
    const q = naDistancia(p, s);
    const portao = portoes.some((g) => Math.abs(g.de - s) < 1 || Math.abs(g.ate - s) < 1);
    if (madeira && (i.civ ?? 'humana') === 'humana') {
      pecas.push({
        base: q.y + 6,
        desenhar: () => {
          const h = portao ? H + 16 : H + 6;
          const t = q.x;
          poligono([X(q.x - 6), Y(q.y + 4), X(t - 6), Y(q.y + 4, h), X(t), Y(q.y + 4, h + 10), X(t + 6), Y(q.y + 4, h), X(q.x + 6), Y(q.y + 4)], cor('madeira'), true);
          poligono([X(q.x + 1), Y(q.y + 4), X(t + 1), Y(q.y + 4, h + 8), X(t + 6), Y(q.y + 4, h), X(q.x + 6), Y(q.y + 4)], cor('madeiraS'), true);
        },
      });
      continue;
    }
    // a torre é o ícone de torre de muro do povo, na grossura desta muralha
    const escala = Math.max(0.75, T / 16) * (portao ? 1.06 : 0.94);
    const tam = torre.lado * escala;
    pecas.push({
      base: q.y + T / 2 + 2,
      desenhar: () => {
        const cx = X(q.x + ((torre.civ === 'humana' ? -1 : 2) * escala) - pende(s) * H * 0.5), cy = Y(q.y + T / 2 + 3 * escala - CHAO_DO_PREDIO * tam);
        const ap = { variante: portao ? 1 : 0, estilo };
        desenharIcone(ctx, F.torre, cx, cy, tam * z, ap, 0, o.densidade);
        if (o.partes) desenharPartes(ctx, F.torre, cx, cy, tam * z, ap, 0, 0);
      },
    });
  }

  // os portões: onde a muralha corre de lado a lado, a verga passa por cima da rua
  for (const g of portoes) {
    const a = naDistancia(p, g.de), b = naDistancia(p, g.ate);
    if (Math.abs(b.x - a.x) < Math.abs(b.y - a.y)) continue;
    const [e, d] = a.x <= b.x ? [a, b] : [b, a];
    const mx = (e.x + d.x) / 2, my = (e.y + d.y) / 2;
    pecas.push({
      base: Math.max(a.y, b.y) + m + 1,
      desenhar: () => {
        /** ponto da verga: fração do vão e altura */
        const v = (f: number, h: number, sobra = 0): Ponto => [X(e.x + (d.x - e.x) * f + sobra), Y(e.y + (d.y - e.y) * f + m, h)];
        const contorno = (w = linha * 1.2) => {
          ctx.strokeStyle = tinta;
          ctx.lineWidth = w;
          ctx.lineJoin = 'round';
          ctx.stroke();
        };
        const trave = (h: number, grossa: number, c: Tinta) => {
          risco(...v(0, h, -4), ...v(1, h, 4), tinta, Math.max(1.5, (grossa + 2.6) * z));
          risco(...v(0, h, -4), ...v(1, h, 4), cor(c), Math.max(1, grossa * z));
        };
        /** dentes, presas ou caveira pendurados na trave */
        const presas = () => {
          for (const f of [0.2, 0.38, 0.62, 0.8]) poligono([...v(f - 0.05, H + 7), ...v(f + 0.05, H + 7), ...v(f, H - 5)], cor('osso'), true);
          const [cx, cy] = v(0.5, H + 14), r = 7 * z;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fillStyle = cor('osso');
          ctx.fill();
          contorno(linha);
          ctx.fillStyle = tinta;
          for (const s of [-1, 1]) {
            ctx.beginPath();
            ctx.arc(cx + s * r * 0.42, cy - r * 0.05, r * 0.28, 0, Math.PI * 2);
            ctx.fill();
          }
        };
        /** as pontas cruzadas em cima da trave */
        const cruzadas = () => {
          for (const [f, s] of [[0.02, -1], [0.98, 1]]) {
            const [x, y] = v(f, H + 12);
            for (const t of [-1, 1]) {
              risco(x - t * 6 * z, y + 6 * z, x + t * 6 * z, y - 9 * z, tinta, Math.max(1.5, 4.6 * z));
              risco(x - t * 6 * z, y + 6 * z, x + t * 6 * z, y - 9 * z, cor('madeira'), Math.max(1, 2.4 * z));
            }
            risco(x + s * 6 * z, y - 9 * z, x + s * 11 * z, y - 9 * z, tinta, linha);
          }
        };
        if (madeira) {
          if (F.verga === 'quebrada') {
            risco(...v(0, H + 8, -3), ...v(0.55, H - 14), tinta, Math.max(1.5, 6 * z));
            risco(...v(0, H + 8, -3), ...v(0.55, H - 14), cor(F.pau[0]), Math.max(1, 3.4 * z));
            return;
          }
          trave(H + 10, 3.4, F.pau[0]);
          if (F.verga === 'ossos') presas();
          else if (F.verga === 'viga') cruzadas();
          return;
        }
        ctx.beginPath();
        switch (F.verga) {
          case 'laje': {
            // verga chata e pesada, com os cantos do vão chanfrados e o escudo no meio
            ctx.moveTo(...v(0, H - 20));
            ctx.lineTo(...v(0.18, H - 5));
            ctx.lineTo(...v(0.82, H - 5));
            ctx.lineTo(...v(1, H - 20));
            ctx.lineTo(...v(1, H + 8, 2));
            ctx.lineTo(...v(0, H + 8, -2));
            ctx.closePath();
            ctx.fillStyle = cor(F.face);
            ctx.fill();
            contorno();
            risco(...v(0, H + 1), ...v(1, H + 1), cor(F.faixa!), Math.max(1, 3.4 * z));
            const [x, y] = v(0.5, H + 2);
            ctx.beginPath();
            ctx.moveTo(x, y - 9 * z);
            ctx.lineTo(x + 8 * z, y);
            ctx.lineTo(x, y + 9 * z);
            ctx.lineTo(x - 8 * z, y);
            ctx.closePath();
            ctx.fillStyle = cor('ouro');
            ctx.fill();
            contorno(linha);
            return;
          }
          case 'bico':
          case 'ogiva': {
            const pico = F.verga === 'bico' ? H + 26 : H + 12;
            ctx.moveTo(...v(0, H - 22));
            ctx.quadraticCurveTo(...v(0.08, H - 2), ...v(0.5, H + (F.verga === 'bico' ? 8 : 0)));
            ctx.quadraticCurveTo(...v(0.92, H - 2), ...v(1, H - 22));
            ctx.lineTo(...v(1, H + 2));
            ctx.quadraticCurveTo(...v(0.68, H + 6), ...v(0.5, pico));
            ctx.quadraticCurveTo(...v(0.32, H + 6), ...v(0, H + 2));
            ctx.closePath();
            ctx.fillStyle = cor(F.face);
            ctx.fill();
            contorno();
            const [x, y] = v(0.5, pico);
            ctx.beginPath();
            ctx.arc(x, y - 3 * z, 3.4 * z, 0, Math.PI * 2);
            ctx.fillStyle = cor('ouro');
            ctx.fill();
            contorno(linha);
            if (F.verga === 'bico') risco(...v(0, H + 1), ...v(0.5, H + 9), cor('jade'), Math.max(1, 2.6 * z));
            return;
          }
          case 'telhado': {
            trave(H - 2, 6, 'laca');
            ctx.beginPath();
            ctx.moveTo(...v(0, H + 6, -10));
            ctx.quadraticCurveTo(...v(0.5, H), ...v(1, H + 6, 10));
            ctx.quadraticCurveTo(...v(0.86, H + 12), ...v(0.82, H + 22));
            ctx.lineTo(...v(0.18, H + 22));
            ctx.quadraticCurveTo(...v(0.14, H + 12), ...v(0, H + 6, -10));
            ctx.closePath();
            ctx.fillStyle = cor('ardosia');
            ctx.fill();
            contorno();
            for (let f = 0.24; f < 0.8; f += 0.11) risco(...v(f, H + 5), ...v(f, H + 20), cor('ardosiaS'), fino);
            risco(...v(0.16, H + 22), ...v(0.84, H + 22), tinta, Math.max(1.5, 4 * z));
            return;
          }
          case 'viga':
            trave(H - 2, 7, 'madeira');
            trave(H + 9, 5, 'madeiraS');
            cruzadas();
            return;
          case 'ossos':
            trave(H + 6, 7, 'madeira');
            presas();
            return;
          case 'quebrada': {
            // só sobrou o começo do arco de um dos lados
            ctx.moveTo(...v(0, H - 18));
            ctx.quadraticCurveTo(...v(0.14, H - 2), ...v(0.38, H - 1));
            ctx.lineTo(...v(0.3, H + 6));
            ctx.lineTo(...v(0.18, H + 3));
            ctx.lineTo(...v(0, H + 9));
            ctx.closePath();
            ctx.fillStyle = cor(F.face);
            ctx.fill();
            contorno();
            return;
          }
        }
        ctx.moveTo(...v(0, H - 20));
        ctx.quadraticCurveTo(X(mx), Y(my + m, H + 2), ...v(1, H - 20));
        ctx.lineTo(...v(1, H));
        ctx.lineTo(...v(0, H));
        ctx.closePath();
        ctx.fillStyle = cor(F.face);
        ctx.fill();
        contorno();
        alto(medir(g.de, g.ate, e, d));
      },
    });
  }

  return {
    sombras: () => {
      ctx.save();
      ctx.globalAlpha = estilo === 'noite' ? 0.4 : 0.22;
      ctx.beginPath();
      for (const q of sombrasDe) {
        // todos no mesmo sentido, para as sombras que se encostam não se anularem
        let area = 0;
        for (let k = 0; k < q.length; k += 2) area += q[k] * q[(k + 3) % q.length] - q[(k + 2) % q.length] * q[k + 1];
        const n = q.length / 2;
        for (let j = 0; j < n; j++) {
          const k = (area >= 0 ? j : n - 1 - j) * 2;
          if (j) ctx.lineTo(q[k], q[k + 1]);
          else ctx.moveTo(q[k], q[k + 1]);
        }
        ctx.closePath();
      }
      ctx.fillStyle = '#1c1410';
      ctx.fill('nonzero');
      ctx.restore();
    },
    pecas,
  };
}

/** onde a água que corre não pode ser vista (quatro cantos cada): as pontes das ruas e os arcos das muralhas */
export function tampasSobreAgua(ruas: Linha[], muros: Linha[], rios: Tracado[]): number[][] {
  const r: number[][] = [];
  const faixa = (x: number, y: number, angulo: number, meio: number, lado: number, acima: number) => {
    const ux = Math.cos(angulo) * meio, uy = Math.sin(angulo) * meio, nx = -Math.sin(angulo) * lado, ny = Math.cos(angulo) * lado;
    const s = ny >= 0 ? 1 : -1;
    r.push([x - ux - nx * s, y - uy - ny * s - acima, x + ux - nx * s, y + uy - ny * s - acima, x + ux + nx * s, y + uy + ny * s, x - ux + nx * s, y - uy + ny * s]);
  };
  for (const rua of ruas) for (const b of pontesDe(rua, rios)) faixa(b.x, b.y, b.angulo, b.meio, rua.largura / 2 + 5, 6);
  for (const muro of muros) {
    const { p } = trajetoDoMuro(muro);
    for (const t of rios) {
      for (const c of cruzar(p, t.p)) {
        const a = naDistancia(p, c.s).angulo;
        const meio = maisPerto(t, c.x, c.y).meia / Math.max(0.5, Math.abs(Math.sin(c.angulo - a))) + 10;
        // o muro que corre de cima a baixo pende para a esquerda: a tampa alarga junto
        faixa(c.x, c.y, a, meio, muro.largura / 2 + 1 + PENDE * alturaDoMuro(muro) * Math.sin(a) ** 2, alturaDoMuro(muro) + 6);
      }
    }
  }
  return r;
}
