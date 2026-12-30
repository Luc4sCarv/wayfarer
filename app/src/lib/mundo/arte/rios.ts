// Os rios desenhados: barranco e areia, água com o meio mais fundo, foz, delta, ilhas e pedras, um jeito para cada
// comportamento, o que se mexe neles, e a ponte e a cachoeira postas em cima. Os rios de uma camada são desenhados juntos,
// em passadas (todas as margens, depois toda a água), para que dois que se encontram não mostrem emenda.
import type { Comportamento, Linha, Mapa, Simbolo } from '../mapa';
import { afinarPonta, emDistancia, maisPerto, sorteio, tracado, type NoRio, type Tracado } from '../rio';
import { misturar, rgbDe, tingir, tingirRgb, type Estilo } from './cores';

interface Tintas {
  /** o corte escuro da terra */
  barranco: string;
  areia: string;
  agua: string;
  meio: string;
  fundo: string;
  /** a sombra do barranco dentro d'água */
  sombra: string;
  brilho?: string;
}
const agua = (a: string, m: string, f: string, s: string): Tintas => ({ barranco: '#6a5638', areia: '#dcc88e', agua: a, meio: m, fundo: f, sombra: s });
const TINTAS: Record<Comportamento, Tintas> = {
  calmo: agua('#4687b8', '#3a78aa', '#2f689a', '#27567f'),
  normal: agua('#5fabcd', '#4f9ac0', '#4088b2', '#376f92'),
  correnteza: agua('#66b6d4', '#4fa2c8', '#3b8cb8', '#347296'),
  corredeiras: agua('#86c6da', '#6ab2cc', '#549dbc', '#3f7d9c'),
  congelado: { barranco: '#7f9ab2', areia: '#f4f8fc', agua: '#c3dfef', meio: '#aed1e8', fundo: '#99c3e0', sombra: '#7ea6c6' },
  seco: { barranco: '#76573a', areia: '#d3ae72', agua: '#b8935e', meio: '#ab8552', fundo: '#9c7747', sombra: '#7c5c38' },
  pantanoso: { barranco: '#3a3d24', areia: '#737646', agua: '#6c8252', meio: '#5d7246', fundo: '#4e633b', sombra: '#3d4c2e' },
  lava: { barranco: '#1f1412', areia: '#4a2b23', agua: '#d9481b', meio: '#f7801f', fundo: '#ffc23e', sombra: '#7d2410', brilho: '#ff8a2a' },
  subterraneo: agua('#5fabcd', '#4f9ac0', '#4088b2', '#376f92'),
  magico: { barranco: '#3a2b66', areia: '#b7a2e4', agua: '#7656d6', meio: '#8e7ae8', fundo: '#7fdcea', sombra: '#4b3596', brilho: '#a98cff' },
};
/** quanto a água anda na animação (0 = parada) */
const ANDA: Record<Comportamento, number> = { calmo: 0.35, normal: 1, correnteza: 2.3, corredeiras: 2.8, congelado: 0, seco: 0, pantanoso: 0.14, lava: 0.2, subterraneo: 0.6, magico: 0.6 };
export const jeitoDe = (i: Linha): Comportamento => i.comportamento ?? 'normal';

/** as cores de um rio no estilo do mapa; lava e rio mágico têm luz própria e não escurecem à noite */
export function tintasDoRio(i: Linha, estilo: Estilo): Tintas {
  const jeito = jeitoDe(i);
  let t = TINTAS[jeito];
  if (i.cor && jeito !== 'seco') t = { ...t, agua: i.cor, meio: misturar(i.cor, '#10243c', 0.14), fundo: misturar(i.cor, '#10243c', 0.28), sombra: misturar(i.cor, '#10243c', 0.42) };
  if (estilo === 'colorido') return t;
  const luz = jeito === 'lava' || jeito === 'magico';
  // no pergaminho, a lava e o rio mágico guardam metade da cor, para continuarem a se reconhecer
  const meia = (h: string) => {
    const a = rgbDe(h), b = tingirRgb(...a, 'pergaminho');
    return `rgb(${a.map((v, k) => Math.round((v + b[k]) / 2)).join()})`;
  };
  const c = (h: string) => (!luz ? tingir(h, estilo) : estilo === 'noite' ? h : meia(h));
  return { barranco: c(t.barranco), areia: c(t.areia), agua: c(t.agua), meio: c(t.meio), fundo: c(t.fundo), sombra: c(t.sombra), ...(t.brilho ? { brilho: c(t.brilho) } : {}) };
}

// ---------- traçados guardados ----------

const guardados = new WeakMap<Linha, { geracao: number; t: Tracado }>();
/** o traçado do rio; `geracao` muda quando o terreno muda (a foz pode ter mudado de lugar) */
export function tracadoDe(i: Linha, naAgua?: (x: number, y: number) => boolean, geracao = 0): Tracado {
  const g = guardados.get(i);
  if (g && g.geracao === geracao) return g.t;
  const t = tracado(i, naAgua);
  guardados.set(i, { geracao, t });
  return t;
}

// ---------- formas ----------

/** o ponto `k` do traçado, deslocado `lado` para a margem (negativo, a outra) */
function ao(t: Tracado, k: number, lado: number): [number, number] {
  const { p } = t, n = t.s.length;
  const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1);
  const tx = p[b * 2] - p[a * 2], ty = p[b * 2 + 1] - p[a * 2 + 1];
  const l = Math.hypot(tx, ty) || 1;
  return [p[k * 2] - (ty / l) * lado, p[k * 2 + 1] + (tx / l) * lado];
}

/** o contorno do rio, com a meia largura vezes `vezes` mais `mais` (somado à `r`, para juntar vários num só).
 *  De longe (`salto` > 1), usa um ponto a cada tantos. */
function contorno(r: Path2D, t: Tracado, vezes: number, mais: number, salto = 1) {
  const n = t.s.length;
  const meia = (k: number) => Math.max(0.3, t.m[k] * vezes + mais * (t.afina?.[k] ?? 1));
  const ida: [number, number][] = [], volta: [number, number][] = [];
  for (let k = 0; ; k = Math.min(n - 1, k + salto)) {
    ida.push(ao(t, k, meia(k)));
    volta.push(ao(t, k, -meia(k)));
    if (k === n - 1) break;
  }
  r.moveTo(...ida[0]);
  for (let k = 1; k < ida.length; k++) r.lineTo(...ida[k]);
  const fim = emDistancia(t, t.comprimento);
  // as pontas arredondadas, sempre no mesmo sentido (para vários rios somarem em vez de se furarem)
  r.arc(fim.x, fim.y, meia(n - 1), fim.angulo + Math.PI / 2, fim.angulo - Math.PI / 2, true);
  for (let k = volta.length - 1; k >= 0; k--) r.lineTo(...volta[k]);
  const ini = emDistancia(t, 0);
  r.arc(ini.x, ini.y, meia(0), ini.angulo - Math.PI / 2, ini.angulo + Math.PI / 2, true);
  r.closePath();
}
const contornos = (l: Tracado[], vezes: number, mais: (t: number) => number, salto: number) => {
  const r = new Path2D();
  l.forEach((t, k) => contorno(r, t, vezes, mais(k), salto));
  return r;
};

/** uma linha ao longo do rio, de `de` a `ate`, a uma fração `lado` da meia largura */
function trecho(r: Path2D, t: Tracado, de: number, ate: number, lado: number) {
  const passos = Math.max(2, Math.ceil((ate - de) / 6));
  for (let k = 0; k <= passos; k++) {
    const a = emDistancia(t, de + ((ate - de) * k) / passos);
    const x = a.x - Math.sin(a.angulo) * a.meia * lado, y = a.y + Math.cos(a.angulo) * a.meia * lado;
    if (k) r.lineTo(x, y);
    else r.moveTo(x, y);
  }
}
const noLado = (a: NoRio, lado: number): [number, number] => [a.x - Math.sin(a.angulo) * a.meia * lado, a.y + Math.cos(a.angulo) * a.meia * lado];

function bolha(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** uma pedra com contorno, volume e luz do noroeste */
function pedra(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, semente: number, corpo: string, claro: string, traco: string) {
  const forma = (dx: number, dy: number, k: number) => {
    ctx.beginPath();
    for (let a = 0; a < 7; a++) {
      const ang = (a / 7) * Math.PI * 2, d = r * k * (0.75 + sorteio(semente, a) * 0.45);
      const px = x + dx + Math.cos(ang) * d, py = y + dy + Math.sin(ang) * d * 0.8;
      if (a) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.closePath();
  };
  ctx.fillStyle = corpo;
  forma(0, 0, 1);
  ctx.fill();
  ctx.lineWidth = Math.max(0.5, r * 0.18);
  ctx.strokeStyle = traco;
  ctx.stroke();
  ctx.fillStyle = claro;
  forma(-r * 0.2, -r * 0.22, 0.55);
  ctx.fill();
}

function estrela(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  for (const [dx, dy] of [[r, 0], [0, r], [-r, 0], [0, -r]]) ctx.quadraticCurveTo(x, y, x + dx, y + dy);
  ctx.fill();
}

// ---------- desenho ----------

export interface OpcoesRios {
  z: number;
  dx: number;
  dy: number;
  estilo: Estilo;
  naAgua?: (x: number, y: number) => boolean;
  soNaAgua?: (pontos: number[]) => boolean;
  /** recorta o desenho à terra (o rio some ao chegar no mar) */
  recortar?: () => void;
  /** e o contrário: só na água, por onde a foz se espalha */
  recortarAgua?: () => void;
  /** o tamanho do mapa: quem sai pela beira não afina */
  limite?: [number, number];
  geracao?: number;
}

const prontos = new WeakMap<Tracado, { outros: Tracado[]; t: Tracado }>();
/** o traçado como se desenha: o afluente para no outro, e quem acaba no meio da terra termina em ponta */
function acabado(i: Linha, outros: Tracado[], o: OpcoesRios): Tracado {
  const base = tracadoDe(i, o.naAgua, o.geracao);
  const g = prontos.get(base);
  if (g && g.outros.length === outros.length && g.outros.every((x, k) => x === outros[k])) return g.t;
  let t = afinarNoEncontro(base, outros.filter((x) => x !== base));
  if (t === base && o.naAgua && !i.delta) t = afinarPonta(base, i.largura, o.naAgua, o.limite);
  prontos.set(base, { outros, t });
  return t;
}
/** quem pode receber um afluente */
const leitos = (rios: Linha[], o: OpcoesRios) => rios.filter((i) => jeitoDe(i) !== 'subterraneo').map((i) => tracadoDe(i, o.naAgua, o.geracao));

/** todos os rios de uma camada, juntos */
export function desenharRios(ctx: CanvasRenderingContext2D, rios: Linha[], o: OpcoesRios) {
  if (!rios.length) return;
  const { z, dx, dy, estilo } = o;
  const outros = leitos(rios, o);
  const lista = rios.map((i) => ({ i, t: acabado(i, outros, o), c: tintasDoRio(i, estilo), jeito: jeitoDe(i), mar: !!o.soNaAgua?.(i.pontos) }));
  const tinta = estilo === 'noite' ? '#04060f' : estilo === 'pergaminho' ? '#4a3420' : '#3b2f22';
  type R = (typeof lista)[number];
  const emMapa = (fn: () => void) => {
    ctx.save();
    ctx.translate(dx, dy);
    ctx.scale(z, z);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    fn();
    ctx.restore();
  };

  // subterrâneo: só o tracejado, por cima de qualquer chão
  emMapa(() => {
    for (const r of lista.filter((x) => x.jeito === 'subterraneo')) {
      const forma = new Path2D();
      contorno(forma, r.t, 1, 0);
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = r.c.agua;
      ctx.fill(forma);
      ctx.globalAlpha = 0.95;
      const passo = Math.max(r.i.largura * 0.7, 6 / z);
      ctx.setLineDash([passo, passo * 0.8]);
      for (const [cor, w] of [[estilo === 'noite' ? '#04060f' : '#fff4dc', 3.4], [r.c.sombra, 1.7]] as const) {
        ctx.strokeStyle = cor;
        ctx.lineWidth = Math.max(w * 0.7, w / z);
        for (const lado of [-1, 1]) {
          const p = new Path2D();
          trecho(p, r.t, 0, r.t.comprimento, lado);
          ctx.stroke(p);
        }
      }
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
  });

  const abertos = lista.filter((x) => x.jeito !== 'subterraneo');
  const grupo = (g: R[], recortado: boolean) => {
    if (!g.length) return;
    ctx.save();
    if (recortado) o.recortar?.();
    emMapa(() => {
      const t = g.map((r) => r.t);
      const borda = (k: number) => Math.max(1.8, g[k].i.largura * 0.17);
      // rios finos na tela: menos pontos e menos camadas (não se veriam, e é o que mais pesa)
      const larga = Math.max(...g.map((r) => r.i.largura)) * z;
      const longe = larga < 9;
      const salto = longe ? 2 : 1;
      // brilho em volta (lava, mágico)
      g.forEach((r) => {
        if (!r.c.brilho) return;
        ctx.fillStyle = r.c.brilho;
        for (const [mais, a] of [[1.1, 0.14], [0.6, 0.2], [0.3, 0.28]] as const) {
          const p = new Path2D();
          contorno(p, r.t, 1, r.i.largura * mais);
          ctx.globalAlpha = a;
          ctx.fill(p);
        }
        ctx.globalAlpha = 1;
      });
      // o traço de tinta, o barranco e a areia: uma cor de cada vez para todos
      const faixa = (cor: (r: R) => string, mais: (k: number) => number) => {
        for (const c of new Set(g.map(cor))) {
          const p = new Path2D();
          g.forEach((r, k) => cor(r) === c && contorno(p, r.t, 1, mais(k), salto));
          ctx.fillStyle = c;
          ctx.fill(p);
        }
      };
      if (!longe) {
        ctx.globalAlpha = 0.55;
        faixa(() => tinta, (k) => borda(k) * 1.75 + 0.9 / z);
        ctx.globalAlpha = 1;
      }
      faixa((r) => r.c.areia, (k) => borda(k) * 1.7);
      faixa((r) => r.c.barranco, (k) => borda(k) * 0.75);
      if (longe) {
        faixa((r) => r.c.agua, () => 0);
        for (const c of new Set(g.map((r) => r.c.meio))) {
          const p = new Path2D();
          g.forEach((r) => r.c.meio === c && contorno(p, r.t, 0.5, 0, salto));
          ctx.fillStyle = c;
          ctx.fill(p);
        }
        return;
      }
      // a água: primeiro na cor da sombra, depois a água deslocada dentro dela (sobra a sombra do barranco de cima)
      const toda = contornos(t, 1, () => 0, salto);
      faixa((r) => r.c.sombra, () => 0);
      ctx.save();
      ctx.clip(toda);
      // os de mesma cor e mesma sombra vão num traçado só
      const deslocados = new Map<string, { p: Path2D; s: number; cor: string }>();
      g.forEach((r, k) => {
        const s = Math.round(borda(k));
        let d = deslocados.get(`${r.c.agua} ${s}`);
        if (!d) deslocados.set(`${r.c.agua} ${s}`, (d = { p: new Path2D(), s, cor: r.c.agua }));
        contorno(d.p, r.t, 1, 0);
      });
      for (const d of deslocados.values()) {
        ctx.save();
        ctx.translate(d.s * 0.45, d.s * 0.8);
        ctx.fillStyle = d.cor;
        ctx.fill(d.p);
        ctx.restore();
      }
      // o meio, mais fundo
      for (const [vezes, cor] of [[0.6, 'meio'], [0.26, 'fundo']] as const) {
        for (const c of new Set(g.map((r) => r.c[cor]))) {
          const p = new Path2D();
          g.forEach((r) => r.c[cor] === c && contorno(p, r.t, vezes, 0));
          ctx.fillStyle = c;
          ctx.fill(p);
        }
      }
      ctx.restore();
    });
    emMapa(() => {
      // de muito longe, os miúdos viram sujeira (e pesam)
      for (const r of g) if (r.i.largura * z > 3) detalhes(ctx, r.i, r.t, r.c, estilo, z, tinta);
    });
    ctx.restore();
  };
  /** os que chegam à água sem delta: a margem se abre na praia e a água se desfaz no mar */
  const bocas = abertos.filter((r) => r.t.foz !== null && !r.mar && !r.i.delta);
  const naTerra = (fn: () => void) => {
    if (!bocas.length) return;
    ctx.save();
    o.recortar?.();
    emMapa(fn);
    ctx.restore();
  };
  naTerra(() => bocas.forEach((r) => praia(ctx, r.t, r.c, r.i.largura, estilo)));
  grupo(abertos.filter((r) => !r.mar), true);
  grupo(abertos.filter((r) => r.mar), false);
  naTerra(() => bocas.forEach((r) => encontroDaAreia(ctx, r.t, r.i.largura, estilo)));

  // na água: a boca do rio, que se desfaz (e cobre o traço da costa)
  if (bocas.length) {
    ctx.save();
    o.recortarAgua?.();
    emMapa(() => bocas.forEach((r) => r.jeito !== 'seco' && boca(ctx, r.t, r.c, r.jeito, estilo)));
    ctx.restore();
    // o vapor da lava sobe também sobre a praia
    emMapa(() => bocas.forEach((r) => r.jeito === 'lava' && vapor(ctx, r.t, estilo)));
  }
  emMapa(() => {
    for (const r of abertos) if (r.i.delta && r.jeito !== 'seco') delta(ctx, r.i, r.t, r.c, tinta, estilo);
  });
}

const caixas = new WeakMap<Tracado, [number, number, number, number]>();
/** a caixa em volta do rio, com a largura */
function caixaDe(t: Tracado): [number, number, number, number] {
  let c = caixas.get(t);
  if (c) return c;
  c = [Infinity, Infinity, -Infinity, -Infinity];
  for (let k = 0; k < t.s.length; k++) {
    const x = t.p[k * 2], y = t.p[k * 2 + 1], m = t.m[k];
    c = [Math.min(c[0], x - m), Math.min(c[1], y - m), Math.max(c[2], x + m), Math.max(c[3], y + m)];
  }
  caixas.set(t, c);
  return c;
}

/** um afluente para no meio do rio em que deságua, e perto do fim não fica mais largo que ele */
function afinarNoEncontro(t: Tracado, outros: Tracado[]): Tracado {
  const x = t.p[t.p.length - 2], y = t.p[t.p.length - 1];
  for (const o of outros) {
    // só quem tem o fim dentro da caixa do outro precisa de conta
    const c = caixaDe(o);
    if (x < c[0] || y < c[1] || x > c[2] || y > c[3]) continue;
    const p = maisPerto(o, x, y);
    if (p.d > p.meia) continue;
    // o traço à mão costuma passar um pouco do outro lado: corta onde chega ao meio do outro
    let n = t.s.length;
    for (let k = 1; k < t.s.length - 1; k++) {
      if (t.s[k] < t.comprimento - p.meia * 6) continue;
      const q = maisPerto(o, t.p[k * 2], t.p[k * 2 + 1]);
      if (q.d < q.meia * 0.3) {
        n = k + 1;
        break;
      }
    }
    const s = t.s.slice(0, n);
    const comprimento = s[n - 1];
    const de = comprimento - p.meia * 4;
    const m = t.m.slice(0, n).map((v, k) => (s[k] <= de ? v : v + (Math.min(v, p.meia * 0.8) - v) * Math.min(1, (s[k] - de) / (p.meia * 3))));
    return { ...t, p: t.p.slice(0, n * 2), s, m, comprimento, foz: null };
  }
  return t;
}

/** a cor da praia do terreno, em cada estilo */
const PRAIA: Record<Estilo, string> = { colorido: '#e9d6a0', pergaminho: '#ecdcb2', noite: '#5d6680' };

/** a areia das margens se abre em curva perto da foz, até virar praia */
function praia(ctx: CanvasRenderingContext2D, t: Tracado, c: Tintas, largura: number, estilo: Estilo) {
  const foz = t.foz!;
  const borda = Math.max(1.8, largura * 0.17);
  const meia = emDistancia(t, foz).meia;
  const de = Math.max(0, foz - meia * 4), ate = Math.min(t.comprimento, foz + meia * 1.6);
  const lados: [number, number][][] = [[], []];
  for (let k = 0; k <= 10; k++) {
    const a = emDistancia(t, de + ((ate - de) * k) / 10);
    const u = (a.s - de) / Math.max(1, foz - de);
    const d = a.meia + borda * 1.7 + meia * 0.85 * u ** 3;
    lados.forEach((l, n) => l.push(noLado(a, ((n ? -1 : 1) * d) / Math.max(0.3, a.meia))));
  }
  const p = new Path2D();
  p.moveTo(...lados[0][0]);
  for (const q of lados[0]) p.lineTo(...q);
  for (const q of lados[1].reverse()) p.lineTo(...q);
  p.closePath();
  const ini = emDistancia(t, de), fim = emDistancia(t, foz);
  const g = ctx.createLinearGradient(ini.x, ini.y, fim.x, fim.y);
  g.addColorStop(0, c.areia);
  g.addColorStop(1, PRAIA[estilo]);
  ctx.fillStyle = g;
  ctx.fill(p);
}

/** uma mancha que some do meio para fora, esticada no rumo do rio */
function mancha(ctx: CanvasRenderingContext2D, x: number, y: number, angulo: number, r: number, estica: number, cor: string, alfa: [number, number][]) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angulo);
  ctx.scale(estica, 1);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  const some = semCor(cor);
  for (const [em, a] of alfa) g.addColorStop(em, a >= 1 ? cor : a <= 0 ? some : comAlfa(cor, a));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** onde a margem encontra a costa, o barranco escuro se perde na areia */
function encontroDaAreia(ctx: CanvasRenderingContext2D, t: Tracado, largura: number, estilo: Estilo) {
  const a = emDistancia(t, t.foz!);
  const borda = Math.max(1.8, largura * 0.17);
  for (const lado of [-1, 1]) {
    const [x, y] = noLado(a, (lado * (a.meia + borda * 1.1)) / Math.max(0.3, a.meia));
    mancha(ctx, x, y, a.angulo, borda * 2.6, 1.3, PRAIA[estilo], [[0, 1], [0.4, 0.85], [1, 0]]);
  }
}

/** a foz: a água do rio entra no mar e se desfaz nele, sem borda (só se vê na água: quem chama recorta) */
function boca(ctx: CanvasRenderingContext2D, t: Tracado, c: Tintas, jeito: Comportamento, estilo: Estilo) {
  const a = emDistancia(t, t.foz!);
  const r = a.meia * 2.7;
  mancha(ctx, a.x, a.y, a.angulo, r, 1.45, c.agua, [[0, 1], [0.38, 0.92], [0.62, 0.55], [0.82, 0.2], [1, 0]]);
  mancha(ctx, a.x, a.y, a.angulo, a.meia * 0.66, 3.6, c.meio, [[0, 1], [0.45, 0.7], [1, 0]]);
  mancha(ctx, a.x, a.y, a.angulo, a.meia * 0.3, 6, c.fundo, [[0, 1], [0.45, 0.6], [1, 0]]);
  if (jeito === 'congelado' || jeito === 'lava' || jeito === 'pantanoso') return;
  ctx.strokeStyle = estilo === 'noite' ? '#9ec0e8' : '#f4fbfd';
  ctx.lineWidth = Math.max(1, a.meia * 0.1);
  for (const [k, alfa, abre] of [[2.3, 0.4, 0.5], [3.1, 0.2, 0.38]] as const) {
    ctx.globalAlpha = alfa;
    ctx.beginPath();
    ctx.arc(a.x, a.y, a.meia * k, a.angulo - abre, a.angulo + abre);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** o vapor onde a lava encontra a água */
function vapor(ctx: CanvasRenderingContext2D, t: Tracado, estilo: Estilo) {
  const a = emDistancia(t, t.foz!);
  const cor = estilo === 'noite' ? '#aab6cc' : estilo === 'pergaminho' ? '#fbf3dc' : '#ffffff';
  for (let k = 0; k < 9; k++) {
    const frente = (sorteio(t.semente, k + 200) * 2.6 - 0.2) * a.meia, lado = (sorteio(t.semente, k + 220) - 0.5) * a.meia * 3;
    const x = a.x + Math.cos(a.angulo) * frente - Math.sin(a.angulo) * lado;
    const y = a.y + Math.sin(a.angulo) * frente + Math.cos(a.angulo) * lado;
    mancha(ctx, x, y, 0, a.meia * (0.45 + sorteio(t.semente, k + 240) * 0.45), 1, cor, [[0, 0.6], [0.55, 0.32], [1, 0]]);
  }
}

/** a mesma cor, mais transparente (cores em #rrggbb ou rgb()) */
function comAlfa(c: string, a: number): string {
  if (c[0] === '#') return c + Math.round(a * 255).toString(16).padStart(2, '0');
  return c.replace('rgb(', 'rgba(').replace(')', `,${a})`);
}
const semCor = (c: string) => comAlfa(c, 0);

/** o que dá a cara de cada rio, por cima da água (parado) */
function detalhes(ctx: CanvasRenderingContext2D, i: Linha, t: Tracado, c: Tintas, estilo: Estilo, z: number, tinta: string) {
  const jeito = jeitoDe(i);
  const w = i.largura, L = t.comprimento, sem = t.semente;
  const fino = (v: number) => Math.max(0.7 / z, v);
  // de muito longe, os miúdos viram sujeira
  const perto = w * z > 4;
  const branco = estilo === 'noite' ? '#9dc0e6' : estilo === 'pergaminho' ? '#f6e9c8' : '#eefaff';
  /** lugares ao longo do rio, um a cada `cada`, sorteados um pouco para os lados */
  const lugares = (cada: number, semente: number, fn: (a: NoRio, sorte: (n: number) => number, k: number) => void, de = w * 1.5, ate = L - w * 0.5) => {
    for (let k = 0, d = de; d < ate; k++, d += cada) {
      const sorte = (n: number) => sorteio(sem + semente + k, n);
      fn(emDistancia(t, d + (sorte(1) - 0.5) * cada * 0.7), sorte, k);
    }
  };
  const riscos = (cada: number, comprimento: number, alfa: number, cor: string, grosso: number) => {
    const p = new Path2D();
    lugares(cada, 3, (a, sorte) => {
      const l = comprimento * (0.6 + sorte(2) * 0.8);
      trecho(p, t, a.s, Math.min(L, a.s + l), (sorte(3) - 0.5) * 1.15);
    });
    ctx.globalAlpha = alfa;
    ctx.strokeStyle = cor;
    ctx.lineWidth = fino(grosso);
    ctx.stroke(p);
    ctx.globalAlpha = 1;
  };
  /** pedra no meio da água, com a espuma do lado de onde a água vem */
  const pedraComEspuma = (a: NoRio, lado: number, r: number, semente: number, espuma: boolean) => {
    const [x, y] = noLado(a, lado);
    if (espuma) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a.angulo);
      ctx.strokeStyle = branco;
      ctx.lineWidth = fino(r * 0.42);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.45, Math.PI * 0.62, Math.PI * 1.38);
      ctx.stroke();
      // o rastro abrindo rio abaixo
      ctx.lineWidth = fino(r * 0.28);
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      for (const s of [-1, 1]) {
        ctx.moveTo(r * 0.8, s * r * 0.8);
        ctx.quadraticCurveTo(r * 2.2, s * r * 1.1, r * 3.4, s * r * 0.55);
      }
      ctx.stroke();
      ctx.restore();
    }
    pedra(ctx, x, y, r, semente, tingir('#8d8578', estilo), tingir('#c4bcac', estilo), tinta);
  };
  /** rachaduras tortas, atravessando o leito */
  const rachaduras = (cada: number, cor: string, grosso: number, alfa: number) => {
    const p = new Path2D();
    lugares(cada, 9, (a, sorte) => {
      let lado = -0.95 + sorte(2) * 0.5;
      let [x, y] = noLado(a, lado);
      p.moveTo(x, y);
      for (let n = 0; n < 4; n++) {
        lado += 0.3 + sorte(3 + n) * 0.3;
        const b = emDistancia(t, a.s + (sorte(9 + n) - 0.5) * cada * 1.1);
        [x, y] = noLado(b, Math.min(1, lado));
        p.lineTo(x, y);
        if (n === 1) {
          const d = emDistancia(t, b.s + cada * 0.55);
          p.lineTo(...noLado(d, lado - 0.2));
          p.moveTo(x, y);
        }
      }
    }, w * 0.4);
    ctx.globalAlpha = alfa;
    ctx.strokeStyle = cor;
    ctx.lineWidth = fino(grosso);
    ctx.stroke(p);
    ctx.globalAlpha = 1;
  };

  if (jeito === 'normal') {
    riscos(w * 3.4, w * 1.5, 0.5, branco, w * 0.1);
    if (perto) lugares(w * 11, 17, (a, sorte, k) => pedraComEspuma(a, (sorte(2) - 0.5) * 1.1, Math.max(2.4, a.meia * 0.32), sem + k, true));
  } else if (jeito === 'calmo') {
    riscos(w * 5.5, w * 1.8, 0.28, branco, w * 0.09);
    // o céu no espelho d'água
    lugares(w * 3.2, 13, (a, sorte) => {
      const [x, y] = noLado(a, (sorte(2) - 0.5) * 0.7);
      ctx.fillStyle = branco;
      ctx.globalAlpha = 0.16;
      ctx.beginPath();
      ctx.ellipse(x, y, a.meia * (0.9 + sorte(3)), a.meia * 0.3, a.angulo, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    });
  } else if (jeito === 'correnteza') {
    riscos(w * 1.5, w * 3, 0.55, branco, w * 0.09);
    riscos(w * 2.3, w * 1.4, 0.85, branco, w * 0.14);
  } else if (jeito === 'corredeiras') {
    riscos(w * 1.2, w * 0.9, 0.75, branco, w * 0.12);
    lugares(w * 1.5, 23, (a, sorte, k) => {
      pedraComEspuma(a, (sorte(2) - 0.5) * 1.3, Math.max(3, a.meia * (0.34 + sorte(3) * 0.24)), sem + k * 3, true);
      if (sorte(5) > 0.45) pedraComEspuma(emDistancia(t, a.s + w * 0.55), sorte(2) > 0.5 ? -0.72 : 0.72, Math.max(2.4, a.meia * 0.28), sem + k * 3 + 1, false);
      // espuma solta
      ctx.fillStyle = branco;
      for (let n = 0; n < 5; n++) {
        const b = emDistancia(t, a.s + w * (0.3 + sorte(10 + n) * 1.1));
        ctx.globalAlpha = 0.55 + sorte(20 + n) * 0.4;
        bolha(ctx, ...noLado(b, (sorte(30 + n) - 0.5) * 1.5), Math.max(0.7, b.meia * (0.07 + sorte(40 + n) * 0.11)));
      }
      ctx.globalAlpha = 1;
    }, w);
  } else if (jeito === 'congelado') {
    // placas de gelo e rachaduras brancas
    lugares(w * 2.4, 31, (a, sorte) => {
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.45;
      const [x, y] = noLado(a, (sorte(2) - 0.5) * 0.9);
      ctx.beginPath();
      ctx.ellipse(x, y, a.meia * (0.5 + sorte(3) * 0.5), a.meia * 0.28, a.angulo + (sorte(4) - 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    });
    rachaduras(w * 2, tingir('#6e97bc', estilo), w * 0.06, 0.85);
    riscos(w * 4, w * 1.6, 0.9, '#ffffff', w * 0.12);
  } else if (jeito === 'seco') {
    rachaduras(w * 0.95, tingir('#6a4a2a', estilo), w * 0.07, 0.9);
    if (perto) lugares(w * 1.8, 37, (a, sorte, k) => {
      const [x, y] = noLado(a, (sorte(2) - 0.5) * 1.7);
      pedra(ctx, x, y, Math.max(1, a.meia * (0.1 + sorte(3) * 0.16)), sem + k, tingir('#a89878', estilo), tingir('#cfc0a0', estilo), tinta);
    }, w);
  } else if (jeito === 'pantanoso') {
    if (!perto) return;
    lugares(w * 1.6, 41, (a, sorte) => {
      // vitórias-régias
      for (let n = 0; n < 3; n++) {
        const b = emDistancia(t, a.s + (sorte(5 + n) - 0.5) * w);
        const [x, y] = noLado(b, (sorte(8 + n) - 0.5) * 1.3);
        const r = Math.max(2.2, b.meia * (0.24 + sorte(11 + n) * 0.14));
        const corte = sorte(14 + n) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.arc(x, y, r, corte + 0.35, corte + Math.PI * 2 - 0.35);
        ctx.closePath();
        ctx.fillStyle = tingir(sorte(17 + n) > 0.5 ? '#6f9c3c' : '#86ab46', estilo);
        ctx.fill();
        ctx.lineWidth = fino(r * 0.16);
        ctx.strokeStyle = tingir('#35501f', estilo);
        ctx.stroke();
        if (n === 0 && sorte(20) > 0.6) {
          ctx.fillStyle = tingir('#f2c8d8', estilo);
          estrela(ctx, x, y, r * 0.8);
        }
      }
      // juncos na margem
      const lado = sorte(2) > 0.5 ? 1 : -1;
      const [x, y] = noLado(a, lado * 1.08);
      ctx.strokeStyle = tingir('#3f5424', estilo);
      ctx.lineWidth = fino(w * 0.07);
      ctx.beginPath();
      for (let n = -2; n <= 2; n++) {
        ctx.moveTo(x + n * w * 0.12, y);
        ctx.quadraticCurveTo(x + n * w * 0.14, y - w * 0.4, x + n * w * 0.24, y - w * (0.6 + sorte(30 + n) * 0.35));
      }
      ctx.stroke();
    });
  } else if (jeito === 'lava') {
    // placas de crosta boiando e veios claros
    riscos(w * 2.2, w * 1.3, 0.9, '#ffe27a', w * 0.14);
    lugares(w * 1.5, 43, (a, sorte, k) => {
      const [x, y] = noLado(a, (sorte(2) > 0.5 ? 1 : -1) * (0.35 + sorte(3) * 0.5));
      pedra(ctx, x, y, Math.max(1.4, a.meia * (0.18 + sorte(4) * 0.24)), sem + k, tingir('#3a211c', estilo), tingir('#5c342a', estilo), '#1a0e0c');
    }, w);
  } else if (jeito === 'magico') {
    riscos(w * 2.6, w * 2.2, 0.6, '#d8fbff', w * 0.1);
    lugares(w * 1.8, 47, (a, sorte) => {
      const [x, y] = noLado(a, (sorte(2) - 0.5) * 1.5);
      ctx.fillStyle = sorte(3) > 0.5 ? '#ffffff' : '#ffe9fb';
      estrela(ctx, x, y, Math.max(1.6, a.meia * (0.18 + sorte(4) * 0.3)));
    }, w);
  }
  if (i.ilhas && jeito !== 'seco') ilhas(ctx, i, t, estilo, tinta);
}

/** ilhotas compridas no sentido do rio, com mato e uma árvore nas maiores */
function ilhas(ctx: CanvasRenderingContext2D, i: Linha, t: Tracado, estilo: Estilo, tinta: string) {
  const w = i.largura, jeito = jeitoDe(i);
  const areia = tingir(jeito === 'lava' ? '#4c3028' : jeito === 'congelado' ? '#eef4fa' : '#e2cd92', estilo);
  const mato = tingir(jeito === 'lava' ? '#2c1a16' : jeito === 'congelado' ? '#d5e4f0' : jeito === 'pantanoso' ? '#62703a' : '#8db05a', estilo);
  for (let k = 0, d = w * 4.5; d < t.comprimento - w * 3; k++, d += w * 7.5) {
    const sorte = (n: number) => sorteio(t.semente + 71 + k, n);
    const a = emDistancia(t, d + (sorte(1) - 0.5) * w * 3);
    if (a.meia * 2 < w * 0.55 || (t.foz !== null && a.s > t.foz - w)) continue;
    const [x, y] = noLado(a, (sorte(2) - 0.5) * 0.35);
    const c = a.meia * (1.5 + sorte(3) * 0.9), l = a.meia * (0.4 + sorte(4) * 0.14);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a.angulo);
    // a ponta de cima é cheia e a de baixo se afina
    const forma = (k2: number) => {
      ctx.beginPath();
      ctx.moveTo(-c * k2, 0);
      ctx.bezierCurveTo(-c * 0.85 * k2, -l * 1.5 * k2, c * 0.1 * k2, -l * 1.15 * k2, c * 1.15 * k2, 0);
      ctx.bezierCurveTo(c * 0.1 * k2, l * 1.15 * k2, -c * 0.85 * k2, l * 1.5 * k2, -c * k2, 0);
    };
    forma(1.06);
    ctx.fillStyle = areia;
    ctx.fill();
    ctx.lineWidth = Math.max(0.6, w * 0.06);
    ctx.strokeStyle = tinta;
    ctx.stroke();
    forma(0.62);
    ctx.fillStyle = mato;
    ctx.fill();
    ctx.restore();
    if (jeito !== 'lava' && l > 2.4) {
      // copa com sombra no chão e luz do noroeste
      const r = Math.min(l * 0.62, w * 0.42);
      ctx.fillStyle = 'rgba(20, 30, 14, 0.3)';
      bolha(ctx, x + r * 0.6, y + r * 0.45, r);
      ctx.fillStyle = tingir(jeito === 'congelado' ? '#7f9c96' : '#46743a', estilo);
      bolha(ctx, x, y - r * 0.35, r);
      ctx.lineWidth = Math.max(0.5, r * 0.14);
      ctx.strokeStyle = tinta;
      ctx.stroke();
      ctx.fillStyle = tingir(jeito === 'congelado' ? '#e8f2f4' : '#72a250', estilo);
      bolha(ctx, x - r * 0.28, y - r * 0.62, r * 0.48);
    }
  }
}

/** a foz em leque: bancos de areia com mato e três braços que se abrem na água */
function delta(ctx: CanvasRenderingContext2D, i: Linha, t: Tracado, c: Tintas, tinta: string, estilo: Estilo) {
  const w = i.largura;
  const fim = t.foz ?? t.comprimento;
  const a = emDistancia(t, Math.max(t.comprimento * 0.3, fim - w * 2.6));
  const L = Math.max(w * 3, fim - a.s + w * 1.4);
  const ponta = (ang: number, d: number): [number, number] => [a.x + Math.cos(a.angulo + ang) * d, a.y + Math.sin(a.angulo + ang) * d];
  const sorte = (k: number, n: number) => sorteio(t.semente + k, n);
  // o leque de areia, com a beirada ondulada
  const leque = new Path2D();
  const borda = new Path2D();
  const pontas: [number, number][] = [];
  for (let k = 0; k <= 7; k++) pontas.push(ponta(-0.66 + (k / 7) * 1.32, L * (0.9 + sorte(k, 5) * 0.18)));
  // a ponta do leque fica abaixo da costa, para a areia não entrar no rio
  leque.moveTo(...ponta(0, L * 0.36));
  leque.quadraticCurveTo(...ponta(-0.46, L * 0.42), ...pontas[0]);
  borda.moveTo(...pontas[0]);
  for (let k = 1; k < pontas.length; k++) {
    const meio = ponta(-0.66 + ((k - 0.5) / 7) * 1.32, L * (1.02 + sorte(k, 6) * 0.14));
    leque.quadraticCurveTo(...meio, ...pontas[k]);
    borda.quadraticCurveTo(...meio, ...pontas[k]);
  }
  leque.quadraticCurveTo(...ponta(0.46, L * 0.42), ...ponta(0, L * 0.36));
  // água rasa em volta
  ctx.strokeStyle = tingir('#bfe6e4', estilo);
  for (const [larg, alfa] of [[w * 0.9, 0.3], [w * 0.45, 0.45]] as const) {
    ctx.globalAlpha = alfa;
    ctx.lineWidth = larg;
    ctx.stroke(borda);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = tingir('#e6d49c', estilo);
  ctx.fill(leque);
  ctx.strokeStyle = tinta;
  ctx.lineWidth = Math.max(0.8, w * 0.07);
  ctx.globalAlpha = 0.6;
  ctx.stroke(borda);
  ctx.globalAlpha = 1;
  // mato nos bancos entre os braços
  for (const [k, ang] of [-0.3, 0.3, -0.56, 0.57].entries()) {
    const [x, y] = ponta(ang, L * (k < 2 ? 0.74 : 0.62));
    ctx.fillStyle = tingir('#9cb262', estilo);
    for (let n = 0; n < 4; n++) bolha(ctx, x + (sorte(k, 20 + n) - 0.5) * w * 0.7, y + (sorte(k, 30 + n) - 0.5) * w * 0.55, w * (0.13 + sorte(k, 40 + n) * 0.1));
    ctx.fillStyle = tingir('#6c8c44', estilo);
    for (let n = 0; n < 3; n++) bolha(ctx, x + (sorte(k, 50 + n) - 0.5) * w * 0.6, y + (sorte(k, 60 + n) - 0.5) * w * 0.45, w * 0.09);
  }
  // os braços: nascem dentro do rio (sem ponta redonda) e somem na água
  ctx.lineCap = 'butt';
  const bracos = [-0.44, 0.02, 0.47].map((ang, k) => {
    const p = new Path2D();
    p.moveTo(a.x, a.y);
    const torto = (sorte(k, 9) - 0.5) * 0.34;
    const [x1, y1] = ponta(ang * 0.2 + torto, L * 0.4);
    const [x2, y2] = ponta(ang * 1.05 - torto, L * 0.75);
    const [x3, y3] = ponta(ang, L * 1.22);
    p.bezierCurveTo(x1, y1, x2, y2, x3, y3);
    return { p, x3, y3, larg: a.meia * (k === 1 ? 1.2 : 0.8) };
  });
  /** `desde`: onde o braço começa a aparecer; antes disso ele está dentro do rio, e a margem não pode riscar a água */
  const some = (cor: string, x: number, y: number, desde: number) => {
    const g = ctx.createLinearGradient(a.x, a.y, x, y);
    g.addColorStop(0, semCor(cor));
    g.addColorStop(desde, semCor(cor));
    g.addColorStop(desde + 0.14, cor);
    g.addColorStop(0.78, cor);
    g.addColorStop(1, semCor(cor));
    return g;
  };
  for (const [cor, mais, desde] of [[c.barranco, w * 0.16, 0.36], [c.agua, 0, 0.04]] as const) {
    for (const b of bracos) {
      ctx.strokeStyle = some(cor, b.x3, b.y3, desde);
      ctx.lineWidth = b.larg + mais;
      ctx.stroke(b.p);
    }
  }
  for (const b of bracos) {
    ctx.strokeStyle = some(c.meio, b.x3, b.y3, 0.12);
    ctx.lineWidth = b.larg * 0.42;
    ctx.stroke(b.p);
  }
  ctx.lineCap = 'round';
}

// ---------- o que se mexe ----------

export interface OpcoesAnimadas extends OpcoesRios {
  t: number;
  /** o ponto (na tela) está à vista? */
  visto: (x: number, y: number) => boolean;
}

/** a correnteza, a espuma, a lava que borbulha, as faíscas do rio mágico */
export function animarRios(ctx: CanvasRenderingContext2D, rios: Linha[], o: OpcoesAnimadas) {
  const { z, dx, dy, t: agora, estilo } = o;
  const outros = leitos(rios, o);
  for (const i of rios) {
    const jeito = jeitoDe(i);
    const vel = ANDA[jeito] * (i.velocidade ?? 1);
    const w = i.largura;
    if (w * z < 2.5 || (!vel && jeito !== 'congelado')) continue;
    const t = acabado(i, outros, o);
    const mar = o.soNaAgua?.(i.pontos);
    const L = t.comprimento;
    const tela = (x: number, y: number): [number, number] => [x * z + dx, y * z + dy];
    /** o ponto serve: está à vista e o rio não sumiu no mar ali */
    const serve = (a: NoRio) => (mar || jeito === 'subterraneo' || !o.naAgua?.(a.x, a.y)) && o.visto(...tela(a.x, a.y));
    const sorte = (k: number, n: number) => sorteio(t.semente + k, n);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    /** riscos que descem o rio, em `faixas` espalhadas pela largura */
    const riscos = (cada: number, comprimento: number, faixas: number, cor: string, alfa: number, grosso: number) => {
      // rio fino na tela: menos faixas e mais espaçadas
      if (w * z < 7) {
        faixas = 1;
        cada *= 1.6;
      } else if (w * z < 12) faixas = Math.min(faixas, 2);
      const p = new Path2D();
      for (let f = 0; f < faixas; f++) {
        const fase = sorte(f, 61) * cada + agora * vel * 34;
        const lado = faixas > 1 ? (f / (faixas - 1) - 0.5) * 1.1 : 0;
        for (let d = fase % cada, n = 0; d < L; d += cada, n++) {
          const a = emDistancia(t, d);
          if (!serve(a)) continue;
          const b = emDistancia(t, Math.min(L, d + comprimento));
          const torto = lado + (sorte(f * 31 + Math.floor((d - (fase % cada)) / cada - Math.floor(fase / cada)), 62) - 0.5) * 0.3;
          p.moveTo(...tela(...noLado(a, torto)));
          p.lineTo(...tela(...noLado(b, torto)));
        }
      }
      ctx.strokeStyle = cor;
      ctx.globalAlpha = alfa;
      ctx.lineWidth = Math.max(0.8, grosso * z);
      ctx.stroke(p);
      ctx.globalAlpha = 1;
    };
    /** pontos que descem o rio */
    const soltos = (cada: number, desenho: (x: number, y: number, a: NoRio, n: number) => void) => {
      const andado = agora * vel * 30;
      for (let n = 0, d = andado % cada; d < L; d += cada, n++) {
        const k = n - Math.floor(andado / cada);
        const a = emDistancia(t, d + (sorte(k, 63) - 0.5) * cada * 0.6);
        if (serve(a)) desenho(...tela(...noLado(a, (sorte(k, 64) - 0.5) * 1.2)), a, k);
      }
    };
    const branco = estilo === 'noite' ? '#b4d2f4' : estilo === 'pergaminho' ? '#fff6dc' : '#ffffff';

    if (jeito === 'calmo') riscos(w * 7, w * 0.9, 2, branco, 0.55, w * 0.08);
    else if (jeito === 'normal') riscos(w * 4.5, w * 0.8, 3, branco, 0.75, w * 0.09);
    else if (jeito === 'correnteza') riscos(w * 2.6, w * 1.5, 4, branco, 0.85, w * 0.1);
    else if (jeito === 'corredeiras') {
      riscos(w * 2.2, w * 0.55, 4, branco, 0.85, w * 0.12);
      // espuma que ferve
      ctx.fillStyle = branco;
      for (let k = 0, d = w * 1.4; d < L; k++, d += w * 1.7) {
        const a = emDistancia(t, d);
        if (!serve(a)) continue;
        for (let n = 0; n < 3; n++) {
          const f = (agora * 1.6 * (i.velocidade ?? 1) + sorte(k, 70 + n)) % 1;
          const b = emDistancia(t, d + w * (0.2 + f * 0.9));
          const [x, y] = tela(...noLado(b, (sorte(k, 80 + n) - 0.5) * 1.3));
          ctx.globalAlpha = Math.sin(f * Math.PI) * 0.85;
          bolha(ctx, x, y, Math.max(1, b.meia * (0.08 + f * 0.14) * z));
        }
      }
      ctx.globalAlpha = 1;
    } else if (jeito === 'congelado') {
      // só um brilho aqui e ali
      ctx.fillStyle = '#ffffff';
      for (let k = 0, d = w * 2; d < L; k++, d += w * 4) {
        const f = Math.sin(agora * 1.8 + sorte(k, 90) * 30);
        const a = emDistancia(t, d);
        if (f < 0.6 || !serve(a)) continue;
        ctx.globalAlpha = (f - 0.6) * 2.4;
        estrela(ctx, ...tela(...noLado(a, (sorte(k, 91) - 0.5) * 1.2)), Math.max(2, a.meia * 0.7 * z));
      }
      ctx.globalAlpha = 1;
    } else if (jeito === 'pantanoso') {
      // bolhas que estouram
      ctx.strokeStyle = tingir('#c8d8a0', estilo);
      ctx.lineWidth = Math.max(1, w * 0.05 * z);
      for (let k = 0, d = w; d < L; k++, d += w * 2.6) {
        const f = (agora * 0.35 * (i.velocidade ?? 1) + sorte(k, 92)) % 1;
        const a = emDistancia(t, d);
        if (f > 0.7 || !serve(a)) continue;
        const [x, y] = tela(...noLado(a, (sorte(k, 93) - 0.5) * 1.1));
        ctx.globalAlpha = 1 - f / 0.7;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1, a.meia * (0.06 + f * 0.3) * z), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (jeito === 'lava') {
      soltos(w * 2.2, (x, y, a, k) => {
        const f = 0.6 + 0.4 * Math.sin(agora * 2.2 + k);
        ctx.fillStyle = '#ffd75a';
        ctx.globalAlpha = 0.85 * f;
        ctx.beginPath();
        ctx.ellipse(x, y, Math.max(1.2, a.meia * 0.45 * z), Math.max(0.8, a.meia * 0.22 * z), a.angulo, 0, Math.PI * 2);
        ctx.fill();
      });
      // brasas que sobem
      ctx.fillStyle = '#ffb03a';
      for (let k = 0, d = w; d < L; k++, d += w * 2.4) {
        const f = (agora * 0.5 + sorte(k, 94)) % 1;
        const a = emDistancia(t, d);
        if (!serve(a)) continue;
        const [x, y] = tela(...noLado(a, (sorte(k, 95) - 0.5) * 1.3));
        ctx.globalAlpha = Math.sin(f * Math.PI);
        ctx.fillRect(x + Math.sin(f * 8 + k) * 3 * z, y - f * w * 2 * z, Math.max(1.2, 2.6 * z), Math.max(1.2, 2.6 * z));
      }
      // o vapor, onde a lava entra na água
      if (t.foz !== null && !mar && !i.delta) {
        const a = emDistancia(t, t.foz);
        ctx.fillStyle = estilo === 'noite' ? '#aab6cc' : estilo === 'pergaminho' ? '#fbf3dc' : '#ffffff';
        for (let k = 0; k < 7; k++) {
          const f = (agora * 0.3 + sorte(k, 96)) % 1;
          const lado = (sorte(k, 97) - 0.5) * a.meia * 2.6, frente = sorte(k, 98) * a.meia * 1.8;
          const x = a.x + Math.cos(a.angulo) * frente - Math.sin(a.angulo) * lado;
          const y = a.y + Math.sin(a.angulo) * frente + Math.cos(a.angulo) * lado - f * a.meia * 3;
          const [px, py] = tela(x, y);
          if (!o.visto(px, py)) continue;
          ctx.globalAlpha = Math.sin(f * Math.PI) * 0.4;
          bolha(ctx, px, py, Math.max(1, a.meia * (0.3 + f * 0.6) * z));
        }
      }
      ctx.globalAlpha = 1;
    } else if (jeito === 'magico') {
      riscos(w * 3.4, w * 1.1, 2, '#e8fdff', 0.7, w * 0.08);
      soltos(w * 1.6, (x, y, a, k) => {
        const f = 0.5 + 0.5 * Math.sin(agora * 3 + k * 1.7);
        const r = Math.max(1.5, a.meia * 0.3 * z);
        ctx.fillStyle = '#c9b4ff';
        ctx.globalAlpha = 0.35 * f;
        bolha(ctx, x, y, r * 2.2);
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = f;
        estrela(ctx, x, y - Math.sin(agora + k) * a.meia * 0.4 * z, r * 1.4);
      });
      ctx.globalAlpha = 1;
    } else if (jeito === 'subterraneo') riscos(w * 5, w * 0.5, 1, estilo === 'noite' ? '#b4d2f4' : '#2f648c', 0.6, w * 0.12);
    ctx.restore();
  }
}

// ---------- ponte e cachoeira sobre o rio ----------

export const PEDEM_RIO = new Set(['ponte', 'cachoeira']);

/** O rio sobre o qual a ponte ou a cachoeira está, e onde; `null` se não está mais sobre nenhum. */
export function rioDe(i: Simbolo, rios: Linha[], naAgua?: (x: number, y: number) => boolean, geracao = 0): { rio: Linha; em: NoRio } | null {
  let melhor: { rio: Linha; em: NoRio } | null = null;
  for (const rio of rios) {
    const em = maisPerto(tracadoDe(rio, naAgua, geracao), i.x, i.y);
    if (em.d <= em.meia + Math.max(10, i.tamanho * 0.3) && (!melhor || em.d < melhor.em.d)) melhor = { rio, em };
  }
  return melhor;
}

/** os rios que aparecem (camadas visíveis), para as pontes e as cachoeiras se alinharem */
export function riosVisiveis(m: Pick<Mapa, 'camadas' | 'itens'>): Linha[] {
  const v = new Set(m.camadas.filter((c) => c.visivel).map((c) => c.id));
  return m.itens.filter((i): i is Linha => i.tipo === 'rio' && v.has(i.camada));
}

/** meias medidas da ponte ou da cachoeira: `ao` = no sentido do rio, `de` = de uma margem à outra */
export function medidasSobreRio(i: Simbolo, rio: Linha, em: NoRio): { ao: number; de: number } {
  const margem = Math.max(3, rio.largura * 0.3);
  return i.simbolo === 'ponte' ? { ao: Math.max(6, i.tamanho * 0.17), de: em.meia + margem + Math.max(4, i.tamanho * 0.1) } : { ao: Math.max(10, i.tamanho * 0.36), de: em.meia + margem * 0.8 };
}

/** ponte ou cachoeira alinhada ao rio; `animada` = 'sim' põe a água caindo no instante `t` */
export function desenharSobreRio(ctx: CanvasRenderingContext2D, i: Simbolo, rio: Linha, em: NoRio, o: { z: number; dx: number; dy: number; estilo: Estilo }) {
  const { z, dx, dy, estilo } = o;
  const { ao: a, de } = medidasSobreRio(i, rio, em);
  const cor = (h: string) => tingir(h, estilo);
  const tinta = cor('#3b2a1c');
  const fio = Math.max(0.8 / z, a * 0.09);
  ctx.save();
  ctx.translate(em.x * z + dx, em.y * z + dy);
  ctx.scale(z, z);
  ctx.rotate(em.angulo);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // a sombra cai sempre para baixo e para a direita da tela, qualquer que seja o rumo do rio
  const sombra = (d: number): [number, number] => [Math.cos(-em.angulo + 1.05) * d, Math.sin(-em.angulo + 1.05) * d];
  if (i.simbolo === 'ponte') {
    const madeira = (i.variante ?? 0) % 2 === 1;
    const piso = cor(madeira ? '#b4834c' : '#cbc0aa');
    const parapeito = cor(madeira ? '#7d5530' : '#e4dccb');
    const [sx, sy] = sombra(a * 0.9);
    ctx.fillStyle = 'rgba(12, 16, 26, 0.32)';
    ctx.fillRect(-a + sx, -de + sy, a * 2, de * 2);
    ctx.fillStyle = piso;
    ctx.fillRect(-a, -de, a * 2, de * 2);
    // tábuas ou pedras atravessadas
    ctx.strokeStyle = tinta;
    ctx.lineWidth = fio * 0.55;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    const passo = Math.max(3, a * (madeira ? 0.5 : 0.8));
    for (let y = -de + passo, k = 0; y < de; y += passo, k++) {
      ctx.moveTo(-a, y);
      ctx.lineTo(a, y);
      if (!madeira) {
        const x = (k % 2 ? 0.33 : -0.33) * a;
        ctx.moveTo(x, y);
        ctx.lineTo(x, y - passo);
      }
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = fio;
    ctx.strokeRect(-a, -de, a * 2, de * 2);
    // parapeitos, com pilares nas pontas
    for (const lado of [-1, 1]) {
      const x = lado * a;
      ctx.fillStyle = parapeito;
      ctx.beginPath();
      ctx.rect(x - a * 0.2, -de, a * 0.4, de * 2);
      ctx.fill();
      ctx.stroke();
      for (const y of [-de, 0, de]) {
        ctx.beginPath();
        ctx.rect(x - a * 0.34, y - a * 0.34, a * 0.68, a * 0.68);
        ctx.fillStyle = parapeito;
        ctx.fill();
        ctx.stroke();
      }
    }
  } else {
    const lava = jeitoDe(rio) === 'lava';
    const c = tintasDoRio(rio, estilo);
    const clara = lava ? '#ffd75a' : cor('#f2fbff');
    // o degrau: a água de cima escurece junto à beirada, e o paredão faz sombra
    ctx.fillStyle = c.sombra;
    ctx.fillRect(-a * 0.5, -de * 0.9, a * 0.5, de * 1.8);
    const [sx, sy] = sombra(a * 0.35);
    ctx.fillStyle = 'rgba(8, 14, 24, 0.3)';
    ctx.fillRect(sx - a * 0.1, -de + sy, a * 0.5, de * 2);
    // névoa lá embaixo
    ctx.fillStyle = clara;
    ctx.globalAlpha = 0.3;
    for (const [y, r] of [[-0.55, 0.75], [0.05, 0.95], [0.6, 0.7]] as const) bolha(ctx, a * 1.75, y * de, de * r);
    ctx.globalAlpha = 1;
    // a cortina caindo
    const g = ctx.createLinearGradient(0, 0, a * 1.5, 0);
    g.addColorStop(0, clara);
    g.addColorStop(0.55, lava ? '#f7801f' : cor('#bfe6f4'));
    g.addColorStop(1, c.agua);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -de * 0.86);
    ctx.quadraticCurveTo(a * 0.6, -de * 0.95, a * 1.5, -de * 0.8);
    ctx.lineTo(a * 1.5, de * 0.8);
    ctx.quadraticCurveTo(a * 0.6, de * 0.95, 0, de * 0.86);
    ctx.fill();
    ctx.strokeStyle = clara;
    ctx.lineWidth = fio;
    ctx.beginPath();
    for (let k = 0; k < 7; k++) {
      const y = -de * 0.72 + (k / 6) * de * 1.44;
      ctx.moveTo(a * 0.05, y);
      ctx.lineTo(a * (0.55 + sorteio(k, 7) * 0.7), y);
    }
    ctx.stroke();
    // a espuma onde a água bate
    ctx.fillStyle = clara;
    for (let k = 0; k < 8; k++) bolha(ctx, a * (1.45 + sorteio(k, 11) * 0.4), -de * 0.82 + (k / 7) * de * 1.64, de * (0.1 + sorteio(k, 12) * 0.09));
    // a beirada de pedra e os rochedos das margens
    ctx.strokeStyle = tinta;
    ctx.lineWidth = fio * 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -de);
    ctx.quadraticCurveTo(a * 0.22, 0, 0, de);
    ctx.stroke();
    const rocha = cor(lava ? '#4a302a' : '#8a8274'), luz = cor(lava ? '#6d4336' : '#c2baa8');
    const r = Math.max(2.5, a * 0.36);
    for (const lado of [-1, 1]) {
      for (const [x, y, k] of [[-a * 0.3, de, 1.1], [a * 0.35, de * 1.08, 0.85], [a * 0.95, de * 0.98, 0.6]] as const) pedra(ctx, x, lado * y, r * k, lado * 7 + k * 100, rocha, luz, tinta);
    }
    pedra(ctx, 0, de * 0.12, r * 0.55, 3, rocha, luz, tinta);
  }
  ctx.restore();
}

/** a água da cachoeira caindo */
export function animarCachoeira(ctx: CanvasRenderingContext2D, i: Simbolo, rio: Linha, em: NoRio, o: { z: number; dx: number; dy: number; estilo: Estilo; t: number }) {
  const { z, dx, dy, t, estilo } = o;
  if (jeitoDe(rio) === 'congelado' || jeitoDe(rio) === 'seco') return;
  const { ao: a, de } = medidasSobreRio(i, rio, em);
  const clara = jeitoDe(rio) === 'lava' ? '#ffe68a' : tingir('#ffffff', estilo);
  ctx.save();
  ctx.translate(em.x * z + dx, em.y * z + dy);
  ctx.scale(z, z);
  ctx.rotate(em.angulo);
  ctx.strokeStyle = clara;
  ctx.fillStyle = clara;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1 / z, a * 0.1);
  ctx.beginPath();
  for (let k = 0; k < 9; k++) {
    const y = -de * 0.75 + (k / 8) * de * 1.5;
    const f = (t * 1.4 + sorteio(k, 21)) % 1;
    ctx.moveTo(f * a * 1.1, y);
    ctx.lineTo(f * a * 1.1 + a * 0.3, y);
  }
  ctx.stroke();
  for (let k = 0; k < 7; k++) {
    const f = (t * 0.9 + sorteio(k, 22)) % 1;
    ctx.globalAlpha = 0.8 * (1 - f);
    bolha(ctx, a * 1.5 + f * a * 0.9, -de * 0.8 + sorteio(k, 23) * de * 1.6, de * (0.08 + f * 0.16));
  }
  ctx.restore();
}
