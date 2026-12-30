// O desenho da masmorra, visto de cima: a rocha com hachura, a parede com grossura, o piso com textura, a sombra da
// parede no chão, a grade e a luz das tochas. Também as paredes soltas (sebe, pedra, ruína) de qualquer mapa.
import { QUADRADO, PISOS_DE_MASMORRA, contornos, ehChao, ehParede, ehPortaSecreta, malhaDaMasmorra, type MaterialDeParede } from '../masmorra';
import type { Mapa, Parede, Simbolo } from '../mapa';
import { clarear, escurecer, tingir, type Estilo } from './cores';
import { LUZ_DA_PECA } from './pecas';

/** grossura da parede em volta do piso */
export const GROSSURA = 14;

interface Cores {
  rocha: string;
  hachura: string;
  parede: string;
  borda: string;
  junta: string;
  grade: string;
  /** na ordem de PISOS_DE_MASMORRA (sem a rocha) */
  pisos: string[];
  sombra: number;
}
const CORES: Record<Estilo, Cores> = {
  colorido: { rocha: '#37302b', hachura: '#6a5e52', parede: '#a1947f', borda: '#221b16', junta: '#6f6354', grade: 'rgba(40,28,16,0.22)', pisos: ['#c3b59b', '#b48552', '#a3845d', '#97866f', '#4f8ca9', '#1d1815'], sombra: 0.3 },
  pergaminho: { rocha: '#d9c79f', hachura: '#80684a', parede: '#8a6d4a', borda: '#3d2b19', junta: '#c3a97e', grade: 'rgba(90,64,34,0.3)', pisos: ['#f1e7cb', '#e6cfa0', '#e7d6b0', '#dfcda6', '#bcc6b4', '#6a563f'], sombra: 0.18 },
  noite: { rocha: '#0c0f1d', hachura: '#2a3152', parede: '#626b92', borda: '#04060e', junta: '#3b4263', grade: 'rgba(160,180,240,0.16)', pisos: ['#3d4460', '#4b3d4a', '#423e4c', '#393c51', '#1f4470', '#06070d'], sombra: 0.4 },
};

const acaso = (i: number, j: number, k: number) => {
  let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

const azulejos = new Map<Estilo, HTMLCanvasElement>();
/** hachura de mapa antigo: feixes curtos de traços, cada um numa direção */
function hachura(estilo: Estilo): HTMLCanvasElement {
  let c = azulejos.get(estilo);
  if (c) return c;
  c = document.createElement('canvas');
  const lado = 120, k = 2;
  c.width = c.height = lado * k;
  const g = c.getContext('2d')!;
  g.scale(k, k);
  g.strokeStyle = CORES[estilo].hachura;
  g.lineWidth = 1.5;
  g.lineCap = 'round';
  const passo = 20;
  for (let j = 0; j < lado / passo; j++) {
    for (let i = 0; i < lado / passo; i++) {
      const cx = (i + 0.5) * passo + (acaso(i, j, 1) - 0.5) * 8, cy = (j + 0.5) * passo + (acaso(i, j, 2) - 0.5) * 8;
      const a = acaso(i, j, 3) * Math.PI;
      // o que passa da beirada volta pelo outro lado, para o azulejo não ter emenda
      for (const ox of [-lado, 0, lado]) {
        for (const oy of [-lado, 0, lado]) {
          for (let n = -2; n <= 2; n++) {
            const px = cx + ox - Math.sin(a) * n * 4.4, py = cy + oy + Math.cos(a) * n * 4.4, m = 9 - Math.abs(n) * 1.2;
            g.beginPath();
            g.moveTo(px - Math.cos(a) * m, py - Math.sin(a) * m);
            g.lineTo(px + Math.cos(a) * m, py + Math.sin(a) * m);
            g.stroke();
          }
        }
      }
    }
  }
  azulejos.set(estilo, c);
  return c;
}

function caminhoDe(lacos: number[][]): Path2D {
  const r = new Path2D();
  for (const p of lacos) {
    r.moveTo(p[0], p[1]);
    for (let k = 2; k < p.length; k += 2) r.lineTo(p[k], p[k + 1]);
    r.closePath();
  }
  return r;
}

interface Desenho {
  chave: string;
  todo: Path2D;
  porPiso: (Path2D | null)[];
  /** o que é de camada do mestre, para marcar na tela */
  segredo: Path2D | null;
  vazio: boolean;
}
const guardados: Desenho[] = [];

type Itens = Pick<Mapa, 'camadas' | 'itens'>;

/** o contorno do piso muda pouco: fica guardado pelo que o define */
function geometria(m: Itens, largura: number, altura: number, marcarMestre: boolean): Desenho {
  const visiveis = new Map(m.camadas.filter((c) => c.visivel).map((c) => [c.id, c]));
  const chaos = m.itens.filter(ehChao).filter((i) => visiveis.has(i.camada));
  // na ordem das camadas, como o resto do mapa
  const ordem = new Map(m.camadas.map((c, k) => [c.id, k]));
  chaos.sort((a, b) => ordem.get(a.camada)! - ordem.get(b.camada)!);
  const paredes = m.itens.filter(ehParede).filter((i) => !i.material && visiveis.has(i.camada));
  // a porta secreta fecha a passagem mesmo com a camada dela escondida
  const portas = m.itens.filter(ehPortaSecreta);
  const chave = [largura, altura, marcarMestre, ...chaos.map((c) => `${c.forma}|${c.piso}|${c.largura}|${c.semente}|${!!visiveis.get(c.camada)!.mestre}|${c.pontos.join()}`), '/', ...paredes.map((p) => p.pontos.join()), '/', ...portas.map((p) => `${p.x},${p.y},${p.giro ?? 0}`)].join(';');
  const achado = guardados.find((d) => d.chave === chave);
  if (achado) return achado;
  const malha = malhaDaMasmorra(chaos, paredes, portas, largura, altura);
  const lacos = contornos(malha);
  const porPiso = PISOS_DE_MASMORRA.slice(0, -1).map((_, k) => {
    const l = contornos(malha, (t) => t === k + 1);
    return l.length ? caminhoDe(l) : null;
  });
  let segredo: Path2D | null = null;
  const secretos = chaos.filter((c) => visiveis.get(c.camada)!.mestre);
  if (marcarMestre && secretos.length) {
    segredo = caminhoDe(contornos(malhaDaMasmorra(secretos, paredes, portas, largura, altura)));
  }
  const d: Desenho = { chave, todo: caminhoDe(lacos), porPiso, segredo, vazio: !lacos.length };
  guardados.unshift(d);
  guardados.length = Math.min(guardados.length, 4);
  return d;
}

/** a textura de cada piso, quadrado a quadrado, só no que está à vista */
function textura(c: CanvasRenderingContext2D, piso: number, cor: string, x0: number, y0: number, x1: number, y1: number) {
  const escura = escurecer(cor, 0.34), clara = clarear(cor, 0.3), Q = QUADRADO;
  c.lineCap = 'round';
  for (let j = Math.floor(y0 / Q); j * Q < y1; j++) {
    for (let i = Math.floor(x0 / Q); i * Q < x1; i++) {
      const x = i * Q, y = j * Q;
      const s = (k: number) => acaso(i, j, k);
      switch (piso) {
        case 0: {
          // lajes: uma inteira, duas ou quatro por quadrado
          const tipo = Math.floor(s(1) * 4);
          const lajes: [number, number, number, number][] = tipo === 0 ? [[0, 0, Q, Q]] : tipo === 1 ? [[0, 0, Q, Q / 2], [0, Q / 2, Q, Q / 2]] : tipo === 2 ? [[0, 0, Q / 2, Q], [Q / 2, 0, Q / 2, Q]] : [[0, 0, Q * 0.55, Q * 0.45], [Q * 0.55, 0, Q * 0.45, Q * 0.45], [0, Q * 0.45, Q * 0.4, Q * 0.55], [Q * 0.4, Q * 0.45, Q * 0.6, Q * 0.55]];
          lajes.forEach(([a, b, w, h], k) => {
            const t = acaso(i * 7 + k, j * 5, 9);
            c.globalAlpha = Math.abs(t - 0.5) * 0.3;
            c.fillStyle = t > 0.5 ? clara : escura;
            c.fillRect(x + a, y + b, w, h);
            c.globalAlpha = 0.5;
            c.strokeStyle = escura;
            c.lineWidth = 1.2;
            c.strokeRect(x + a + 1, y + b + 1, w - 2, h - 2);
          });
          if (s(2) > 0.82) {
            c.globalAlpha = 0.55;
            c.beginPath();
            c.moveTo(x + s(3) * Q, y + s(4) * Q * 0.4);
            c.lineTo(x + Q * 0.5, y + Q * (0.4 + s(5) * 0.2));
            c.lineTo(x + s(6) * Q, y + Q * (0.6 + s(7) * 0.3));
            c.stroke();
          }
          break;
        }
        case 1: {
          // tábuas deitadas, com as emendas desencontradas
          for (let k = 0; k < 4; k++) {
            const t = acaso(i, j * 4 + k, 11);
            c.globalAlpha = Math.abs(t - 0.5) * 0.45;
            c.fillStyle = t > 0.5 ? clara : escura;
            c.fillRect(x, y + k * 16, Q, 16);
            c.globalAlpha = 0.6;
            c.strokeStyle = escura;
            c.lineWidth = 1.2;
            c.beginPath();
            c.moveTo(x, y + k * 16 + 0.5);
            c.lineTo(x + Q, y + k * 16 + 0.5);
            const e = x + acaso(i, j * 4 + k, 12) * Q;
            c.moveTo(e, y + k * 16);
            c.lineTo(e, y + k * 16 + 16);
            c.stroke();
          }
          break;
        }
        case 2:
        case 3: {
          // terra batida e chão de caverna: manchas e pedrinhas
          const manchas = piso === 3 ? 5 : 3;
          for (let k = 0; k < manchas; k++) {
            const t = acaso(i * 9 + k, j, 21);
            c.globalAlpha = piso === 3 ? 0.2 : 0.14;
            c.fillStyle = t > 0.5 ? clara : escura;
            c.beginPath();
            c.ellipse(x + acaso(i, j * 9 + k, 22) * Q, y + acaso(i * 3 + k, j, 23) * Q, 8 + t * 16, 5 + t * 10, t * 3, 0, Math.PI * 2);
            c.fill();
          }
          c.globalAlpha = 0.65;
          c.fillStyle = escura;
          for (let k = 0; k < 6; k++) {
            c.beginPath();
            c.arc(x + acaso(i * 11 + k, j, 24) * Q, y + acaso(i, j * 11 + k, 25) * Q, 0.8 + acaso(i + k, j - k, 26) * (piso === 3 ? 2.6 : 1.6), 0, Math.PI * 2);
            c.fill();
          }
          break;
        }
        case 4: {
          c.strokeStyle = clara;
          c.lineWidth = 1.8;
          c.globalAlpha = 0.75;
          for (let k = 0; k < 2; k++) {
            const a = x + 6 + s(31 + k) * (Q - 30), b = y + 14 + k * 30 + s(33 + k) * 8;
            c.beginPath();
            c.moveTo(a, b);
            c.quadraticCurveTo(a + 6, b - 5, a + 12, b);
            c.quadraticCurveTo(a + 18, b + 5, a + 24, b);
            c.stroke();
          }
          break;
        }
      }
    }
  }
  c.globalAlpha = 1;
}

export interface TracoDaMasmorra {
  z: number;
  dx: number;
  dy: number;
  estilo: Estilo;
  largura: number;
  altura: number;
  grade: boolean;
  marcarMestre?: boolean;
}

/** a masmorra inteira, menos as peças: vai por baixo de tudo */
export function desenharMasmorra(c: CanvasRenderingContext2D, m: Itens, t: TracoDaMasmorra) {
  const { z, dx, dy, estilo, largura, altura } = t;
  const cor = CORES[estilo];
  const g = geometria(m, largura, altura, !!t.marcarMestre);
  c.save();
  c.translate(dx, dy);
  c.scale(z, z);
  c.beginPath();
  c.rect(0, 0, largura, altura);
  c.clip();
  // o pedaço do mapa que está à vista
  const tr = c.getTransform();
  const x0 = Math.max(0, -tr.e / tr.a), y0 = Math.max(0, -tr.f / tr.d), x1 = Math.min(largura, (c.canvas.width - tr.e) / tr.a), y1 = Math.min(altura, (c.canvas.height - tr.f) / tr.d);
  c.fillStyle = cor.rocha;
  c.fillRect(0, 0, largura, altura);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  if (g.vazio) {
    // sem nenhuma sala, só a rocha com a grade, para se saber onde começar
    if (t.grade) grade(c, cor, z, x0, y0, x1, y1);
    c.restore();
    return;
  }
  // a hachura fica num halo em volta das salas
  const padrao = c.createPattern(hachura(estilo), 'repeat')!;
  padrao.setTransform(new DOMMatrix().scale(0.5));
  c.strokeStyle = padrao;
  c.lineWidth = (GROSSURA + 34) * 2;
  c.stroke(g.todo);
  // a parede: o contorno escuro, a pedra e as juntas
  c.strokeStyle = cor.borda;
  c.lineWidth = GROSSURA * 2 + 5;
  c.stroke(g.todo);
  c.strokeStyle = cor.parede;
  c.lineWidth = GROSSURA * 2 - 1;
  c.stroke(g.todo);
  if (z > 0.14) {
    c.save();
    c.strokeStyle = cor.junta;
    c.lineWidth = GROSSURA * 2 - 1;
    c.lineCap = 'butt';
    c.setLineDash([2, 24]);
    c.stroke(g.todo);
    c.restore();
  }
  // o piso: primeiro um fundo só (sem fresta entre dois pisos), depois cada um
  c.fillStyle = cor.pisos[0];
  c.fill(g.todo, 'evenodd');
  g.porPiso.forEach((caminho, k) => {
    if (!caminho) return;
    c.save();
    c.fillStyle = cor.pisos[k];
    c.fill(caminho, 'evenodd');
    c.clip(caminho, 'evenodd');
    if (z * QUADRADO >= 11) textura(c, k, cor.pisos[k], x0, y0, x1, y1);
    // água e fosso ficam abaixo do chão: a beira escurece
    if (k >= 4) {
      c.strokeStyle = 'rgba(0,0,0,0.22)';
      for (const w of k === 5 ? [44, 26, 12] : [26, 12]) {
        c.lineWidth = w;
        c.stroke(caminho);
      }
      c.strokeStyle = cor.borda;
      c.lineWidth = 3;
      c.stroke(caminho);
    }
    c.restore();
  });
  c.save();
  c.clip(g.todo, 'evenodd');
  // a sombra das paredes do norte e do oeste sobre o chão
  c.save();
  c.translate(7, 9);
  c.strokeStyle = `rgba(14,8,6,${cor.sombra * 0.55})`;
  c.lineWidth = 26;
  c.stroke(g.todo);
  c.lineWidth = 13;
  c.stroke(g.todo);
  c.restore();
  c.strokeStyle = `rgba(14,8,6,${cor.sombra * 0.7})`;
  c.lineWidth = 7;
  c.stroke(g.todo);
  if (t.grade) grade(c, cor, z, x0, y0, x1, y1);
  c.restore();
  c.strokeStyle = cor.borda;
  c.lineWidth = 2.4;
  c.stroke(g.todo);
  if (g.segredo) {
    c.save();
    c.fillStyle = 'rgba(140, 50, 130, 0.24)';
    c.fill(g.segredo, 'evenodd');
    c.strokeStyle = '#d99a1e';
    c.lineWidth = 2 / z;
    c.setLineDash([8 / z, 6 / z]);
    c.stroke(g.segredo);
    c.restore();
  }
  c.restore();
}

function grade(c: CanvasRenderingContext2D, cor: Cores, z: number, x0: number, y0: number, x1: number, y1: number) {
  if (z * QUADRADO < 8) return;
  c.strokeStyle = cor.grade;
  c.lineWidth = Math.max(1.2, 1 / z);
  c.beginPath();
  for (let x = Math.ceil(x0 / QUADRADO) * QUADRADO; x <= x1; x += QUADRADO) {
    c.moveTo(x, y0);
    c.lineTo(x, y1);
  }
  for (let y = Math.ceil(y0 / QUADRADO) * QUADRADO; y <= y1; y += QUADRADO) {
    c.moveTo(x0, y);
    c.lineTo(x1, y);
  }
  c.stroke();
}

// ---------- luz ----------

export interface Luz {
  x: number;
  y: number;
  raio: number;
  cor: string;
  alto: number;
}
export function luzesDe(m: Itens): Luz[] {
  const visiveis = new Set(m.camadas.filter((c) => c.visivel).map((c) => c.id));
  return m.itens
    .filter((i): i is Simbolo => i.tipo === 'simbolo' && visiveis.has(i.camada) && i.simbolo in LUZ_DA_PECA)
    .map((i) => {
      const l = LUZ_DA_PECA[i.simbolo];
      return { x: i.x, y: i.y, raio: l.raio * Math.max(0.6, i.tamanho / QUADRADO), cor: l.cor, alto: l.alto };
    });
}

/** a luz das tochas: o resto do piso escurece um pouco e cada fogo esquenta a sua volta, sem passar para a rocha */
export function desenharLuzes(c: CanvasRenderingContext2D, m: Itens, t: TracoDaMasmorra) {
  const luzes = luzesDe(m);
  if (!luzes.length) return;
  const g = geometria(m, t.largura, t.altura, !!t.marcarMestre);
  if (g.vazio) return;
  const forca = t.estilo === 'pergaminho' ? 0.55 : t.estilo === 'noite' ? 1.15 : 1;
  c.save();
  c.translate(t.dx, t.dy);
  c.scale(t.z, t.z);
  c.clip(g.todo, 'evenodd');
  c.fillStyle = `rgba(16,10,34,${t.estilo === 'pergaminho' ? 0.06 : 0.2})`;
  c.fill(g.todo, 'evenodd');
  for (const l of luzes) {
    const brilho = (op: GlobalCompositeOperation, a: number, r: number) => {
      const d = c.createRadialGradient(l.x, l.y, 0, l.x, l.y, r);
      d.addColorStop(0, `rgba(${l.cor},${Math.min(1, a)})`);
      d.addColorStop(0.55, `rgba(${l.cor},${Math.min(1, a * 0.45)})`);
      d.addColorStop(1, `rgba(${l.cor},0)`);
      c.globalCompositeOperation = op;
      c.fillStyle = d;
      c.fillRect(l.x - r, l.y - r, r * 2, r * 2);
    };
    brilho('soft-light', l.alto * 2 * forca, l.raio);
    brilho('source-over', l.alto * 0.42 * forca, l.raio * 0.8);
  }
  c.restore();
}

/** o tremor do fogo, na camada que se mexe */
export function desenharFaiscas(c: CanvasRenderingContext2D, m: Itens, q: { z: number; dx: number; dy: number; t: number }) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  luzesDe(m).forEach((l, k) => {
    const x = l.x * q.z + q.dx, y = l.y * q.z + q.dy;
    const forca = 0.07 + 0.035 * Math.sin(q.t * 8.3 + k * 2.1) + 0.025 * Math.sin(q.t * 13.7 + k);
    const r = l.raio * q.z * (0.3 + 0.02 * Math.sin(q.t * 6 + k));
    if (r < 3) return;
    const d = c.createRadialGradient(x, y, 0, x, y, r);
    d.addColorStop(0, `rgba(${l.cor},${forca * 2})`);
    d.addColorStop(1, `rgba(${l.cor},0)`);
    c.fillStyle = d;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  });
  c.restore();
}

// ---------- paredes soltas ----------

const MURO: Record<MaterialDeParede, [string, string, string]> = {
  pedra: ['#9d9588', '#c2bbae', '#2c2520'],
  sebe: ['#4f8040', '#74a857', '#1f3318'],
  ruina: ['#8f877a', '#b3ab9b', '#332c25'],
};

/** o que sobrou de um muro: blocos soltos, tortos, com falhas e caliça ao pé */
function ruina(c: CanvasRenderingContext2D, paredes: readonly Parede[], base: string, luz: string, borda: string) {
  const bloco = (x: number, y: number, w: number, h: number, a: number, cor: string, alto: boolean) => {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.fillStyle = 'rgba(18,12,8,0.28)';
    c.fillRect(-w / 2 + 5, -h / 2 + 7, w, h);
    c.fillStyle = cor;
    c.strokeStyle = borda;
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(-w / 2, -h / 2, w, h, 2);
    c.fill();
    c.stroke();
    if (alto) {
      c.fillStyle = luz;
      c.fillRect(-w / 2 + 2, -h / 2 + 2, w - 5, h * 0.36);
    }
    c.restore();
  };
  for (const p of paredes) {
    for (let i = 0; i + 3 < p.pontos.length; i += 2) {
      const [ax, ay, bx, by] = p.pontos.slice(i, i + 4);
      const l = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax);
      const n = Math.max(1, Math.round(l / 16));
      for (let k = 0; k < n; k++) {
        const x = ax + ((bx - ax) * (k + 0.5)) / n, y = ay + ((by - ay) * (k + 0.5)) / n;
        const s = (j: number) => acaso(Math.round(x * 3), Math.round(y * 3), 60 + j);
        const caiu = s(0) < 0.24;
        if (!caiu) bloco(x + (s(1) - 0.5) * 3, y + (s(2) - 0.5) * 4, l / n - 1 - s(3) * 3, 13 + s(4) * 7, a + (s(5) - 0.5) * 0.3, s(6) > 0.5 ? base : luz, s(6) <= 0.5);
        // a caliça: mais onde o bloco caiu
        for (let j = 0; j < (caiu ? 3 : s(7) < 0.3 ? 1 : 0); j++) {
          const d = (s(10 + j) - 0.5) * 34, e = (s(20 + j) - 0.5) * 14;
          bloco(x + e * Math.cos(a) - d * Math.sin(a), y + e * Math.sin(a) + d * Math.cos(a), 4 + s(30 + j) * 6, 4 + s(40 + j) * 5, s(50 + j) * 3, s(8) > 0.5 ? base : luz, false);
        }
      }
    }
  }
}

/** sebe, pedra ou ruína de pé sobre o chão, em qualquer mapa; todas as de um material saem juntas, sem emenda */
export function desenharParedes(c: CanvasRenderingContext2D, paredes: readonly Parede[], t: { z: number; dx: number; dy: number; estilo: Estilo }) {
  if (!paredes.length) return;
  const { z, dx, dy, estilo } = t;
  c.save();
  c.translate(dx, dy);
  c.scale(z, z);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  for (const material of ['pedra', 'ruina', 'sebe'] as const) {
    const deste = paredes.filter((p) => (p.material ?? 'pedra') === material);
    if (!deste.length) continue;
    const [base, luz, borda] = MURO[material].map((h) => tingir(h, estilo));
    const fio = new Path2D();
    for (const p of deste) {
      fio.moveTo(p.pontos[0], p.pontos[1]);
      for (let k = 2; k < p.pontos.length; k += 2) fio.lineTo(p.pontos[k], p.pontos[k + 1]);
    }
    const risco = (cor: string, w: number, x = 0, y = 0) => {
      c.save();
      c.translate(x, y);
      c.strokeStyle = cor;
      c.lineWidth = w;
      c.stroke(fio);
      c.restore();
    };
    /** o que se salpica ao longo da parede */
    const aoLongo = (passo: number, f: (x: number, y: number, k: number) => void) => {
      for (const p of deste) {
        for (let i = 0; i + 3 < p.pontos.length; i += 2) {
          const [ax, ay, bx, by] = p.pontos.slice(i, i + 4);
          const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / passo));
          for (let k = 0; k <= n; k++) {
            const x = ax + ((bx - ax) * k) / n, y = ay + ((by - ay) * k) / n;
            f(x, y, Math.round(x * 7 + y * 13));
          }
        }
      }
    };
    if (material === 'ruina') {
      ruina(c, deste, base, luz, borda);
      continue;
    }
    // a pedra tem as pontas retas; a sebe, redondas
    c.lineCap = material === 'pedra' ? 'square' : 'round';
    c.lineJoin = material === 'pedra' ? 'miter' : 'round';
    risco('rgba(18,12,8,0.28)', 19, 8, 10);
    if (material === 'sebe') {
      risco(borda, 23);
      risco(base, 18);
      if (z > 0.2) {
        aoLongo(8, (x, y, k) => {
          for (let n = 0; n < 3; n++) {
            const a = acaso(k, n, 41) * Math.PI * 2, r = 3 + acaso(k, n, 42) * 7;
            c.fillStyle = acaso(k, n, 43) > 0.5 ? luz : base;
            c.strokeStyle = borda;
            c.lineWidth = 0.9;
            c.beginPath();
            c.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, 4.6, 3.4, a, 0, Math.PI * 2);
            c.fill();
            c.stroke();
          }
        });
      }
      continue;
    }
    risco(borda, 21);
    risco(base, 16);
    risco(luz, 9, -1.5, -2);
    if (z > 0.2) {
      c.save();
      c.lineCap = 'butt';
      c.setLineDash([1.6, 17]);
      risco(borda, 15);
      c.restore();
    }
  }
  c.restore();
}
