// As ruas da cidade: todas saem juntas (primeiro as beiradas, depois o piso), para os cruzamentos ficarem limpos, e onde
// passam por cima de um rio ganham ponte.
import { cruzar } from '../cidade';
import type { Linha, Piso } from '../mapa';
import { CANTO_DA_RUA, arredondar } from '../cidade';
import { maisPerto, type Tracado } from '../rio';
import { tingir, type Estilo } from './cores';

const PISO: Record<Piso, { beira: string; chao: string; grao: string }> = {
  terra: { beira: '#8a6a45', chao: '#c19d70', grao: '#9a7650' },
  calcada: { beira: '#6f6152', chao: '#c9bca2', grao: '#a39378' },
  avenida: { beira: '#5f5346', chao: '#dbcfb4', grao: '#b4a48a' },
};
const ORDEM: Piso[] = ['terra', 'calcada', 'avenida'];
const pisoDe = (r: Linha): Piso => r.piso ?? 'calcada';

/** um ladrilho de pedras, repetido no mapa todo: nos cruzamentos o calçamento continua sem emenda */
const ladrilhos = new Map<string, HTMLCanvasElement>();
const LADO = 96;
function ladrilho(piso: Piso, estilo: Estilo): HTMLCanvasElement {
  const k = piso + estilo;
  let c = ladrilhos.get(k);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = LADO;
  const g = c.getContext('2d')!;
  let s = 7;
  const n = () => (s = (s * 48271) % 2147483647) / 2147483647;
  g.strokeStyle = tingir(PISO[piso].grao, estilo);
  g.fillStyle = tingir(PISO[piso].grao, estilo);
  g.lineWidth = 1.1;
  const passo = piso === 'avenida' ? 16 : 12;
  for (let y = 0; y < LADO; y += passo) {
    for (let x = (y / passo) % 2 ? passo / 2 : 0; x < LADO; x += passo) {
      if (piso === 'terra') {
        if (n() < 0.22) {
          g.globalAlpha = 0.45;
          g.beginPath();
          g.ellipse(x + n() * 6, y + n() * 6, 1.6, 1.1, 0, 0, 7);
          g.fill();
        }
      } else if (n() < 0.85) {
        g.globalAlpha = 0.45 + n() * 0.35;
        const rx = passo * (0.3 + n() * 0.14);
        // as pedras da beira do ladrilho saem também do outro lado
        for (const dx of [0, -LADO]) {
          g.beginPath();
          g.ellipse(x + dx + n() * 0.01 + passo / 2, y + passo / 2, rx, passo * 0.26, 0, 0, 7);
          g.stroke();
        }
      }
    }
  }
  ladrilhos.set(k, c);
  return c;
}

export interface OpcoesRuas {
  z: number;
  dx: number;
  dy: number;
  estilo: Estilo;
  /** o traçado de um rio, para a ponte */
  rios: Tracado[];
}

/** o caminho de uma rua na tela */
function caminhoDe(p: number[], o: OpcoesRuas): Path2D {
  const r = new Path2D();
  r.moveTo(p[0] * o.z + o.dx, p[1] * o.z + o.dy);
  for (let k = 2; k < p.length; k += 2) r.lineTo(p[k] * o.z + o.dx, p[k + 1] * o.z + o.dy);
  return r;
}

const amostras = new WeakMap<Linha, number[]>();
export function trajetoDaRua(r: Linha): number[] {
  let p = amostras.get(r);
  if (!p) amostras.set(r, (p = arredondar(r.pontos, CANTO_DA_RUA, 10)));
  return p;
}

export function desenharRuas(ctx: CanvasRenderingContext2D, ruas: Linha[], o: OpcoesRuas) {
  if (!ruas.length) return;
  const { z, estilo } = o;
  const cor = (h: string) => tingir(h, estilo);
  const caminhos = ruas.map((r) => ({ r, piso: pisoDe(r), c: caminhoDe(trajetoDaRua(r), o) }));
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // as beiradas de todas, antes de qualquer piso
  for (const { r, piso, c } of caminhos) {
    ctx.strokeStyle = cor(PISO[piso].beira);
    ctx.globalAlpha = piso === 'terra' ? 0.55 : 0.85;
    ctx.lineWidth = (r.largura + (piso === 'terra' ? 3 : 5)) * z;
    ctx.stroke(c);
  }
  ctx.globalAlpha = 1;
  for (const piso of ORDEM) {
    const daqui = caminhos.filter((x) => x.piso === piso);
    if (!daqui.length) continue;
    ctx.strokeStyle = cor(PISO[piso].chao);
    for (const { r, c } of daqui) {
      ctx.lineWidth = r.largura * z;
      ctx.stroke(c);
    }
    // de muito longe as pedras viram chuvisco
    if (z > 0.22) {
      const pedras = ctx.createPattern(ladrilho(piso, estilo), 'repeat')!;
      pedras.setTransform(new DOMMatrix([z, 0, 0, z, o.dx, o.dy]));
      ctx.strokeStyle = pedras;
      for (const { r, c } of daqui) {
        ctx.lineWidth = (r.largura - 4) * z;
        ctx.stroke(c);
      }
    }
    if (piso === 'terra') {
      // os dois sulcos das carroças
      ctx.strokeStyle = cor('#a07c52');
      ctx.globalAlpha = 0.5;
      ctx.setLineDash([18 * z, 9 * z]);
      for (const { r, c } of daqui) {
        ctx.lineWidth = r.largura * 0.46 * z;
        ctx.stroke(c);
        ctx.strokeStyle = cor(PISO.terra.chao);
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        ctx.lineWidth = r.largura * 0.3 * z;
        ctx.stroke(c);
        ctx.strokeStyle = cor('#a07c52');
        ctx.globalAlpha = 0.5;
        ctx.setLineDash([18 * z, 9 * z]);
      }
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    } else if (piso === 'avenida') {
      ctx.strokeStyle = cor('#ece3cf');
      ctx.setLineDash([22 * z, 12 * z]);
      for (const { r, c } of daqui) {
        ctx.lineWidth = r.largura * 0.14 * z;
        ctx.stroke(c);
      }
      ctx.setLineDash([]);
    }
  }
  pontes(ctx, ruas, o);
  ctx.restore();
}

/** onde a rua atravessa um rio: o tabuleiro e os dois parapeitos, com a sombra na água */
export function pontesDe(rua: Linha, rios: Tracado[]): { x: number; y: number; angulo: number; meio: number }[] {
  const p = trajetoDaRua(rua);
  const r: { x: number; y: number; angulo: number; meio: number }[] = [];
  for (const t of rios) {
    for (const c of cruzar(p, t.p)) {
      const agua = maisPerto(t, c.x, c.y).meia;
      // direção da rua ali: a do trecho dela
      let angulo = 0;
      let s = 0;
      for (let i = 0; i + 3 < p.length; i += 2) {
        s += Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]);
        if (s >= c.s) {
          angulo = Math.atan2(p[i + 3] - p[i + 1], p[i + 2] - p[i]);
          break;
        }
      }
      const seno = Math.max(0.5, Math.abs(Math.sin(c.angulo - angulo)));
      r.push({ x: c.x, y: c.y, angulo, meio: agua / seno + 14 });
    }
  }
  return r;
}

function pontes(ctx: CanvasRenderingContext2D, ruas: Linha[], o: OpcoesRuas) {
  if (!o.rios.length) return;
  const { z, estilo } = o;
  const cor = (h: string) => tingir(h, estilo);
  ctx.lineCap = 'butt';
  for (const rua of ruas) {
    const madeira = pisoDe(rua) === 'terra';
    for (const b of pontesDe(rua, o.rios)) {
      const w = rua.largura;
      ctx.save();
      ctx.translate(b.x * z + o.dx, b.y * z + o.dy);
      ctx.rotate(b.angulo);
      ctx.scale(z, z);
      const L = b.meio;
      ctx.fillStyle = 'rgba(20, 30, 45, 0.3)';
      ctx.fillRect(-L + 6, -w / 2 + 9, L * 2 - 2, w + 4);
      ctx.fillStyle = cor(madeira ? '#a9713f' : '#c9bca2');
      ctx.strokeStyle = cor('#3a2a20');
      ctx.lineWidth = 2;
      ctx.fillRect(-L, -w / 2 - 2, L * 2, w + 4);
      ctx.strokeRect(-L, -w / 2 - 2, L * 2, w + 4);
      ctx.strokeStyle = cor(madeira ? '#70472a' : '#a39378');
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let x = -L + 8; x < L - 4; x += madeira ? 7 : 11) {
        ctx.moveTo(x, -w / 2);
        ctx.lineTo(x, w / 2);
      }
      ctx.stroke();
      for (const lado of [-1, 1]) {
        const y = lado * (w / 2 + 2);
        ctx.fillStyle = cor(madeira ? '#70472a' : '#e6dfd0');
        ctx.strokeStyle = cor('#3a2a20');
        ctx.lineWidth = 1.6;
        ctx.fillRect(-L - 3, y - 3.5, L * 2 + 6, 7);
        ctx.strokeRect(-L - 3, y - 3.5, L * 2 + 6, 7);
        for (const x of [-L - 3, -4, L - 5]) {
          ctx.fillRect(x, y - 5.5, 8, 11);
          ctx.strokeRect(x, y - 5.5, 8, 11);
        }
      }
      ctx.restore();
    }
  }
}
