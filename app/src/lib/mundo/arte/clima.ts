// O tempo por área: o desenho parado (nuvens com contorno e volume, luz do noroeste e sombra no chão) e as partículas,
// que a camada de animação move e a imagem da mesa leva paradas. Poucas formas por área: roda em PC fraco.
import type { Clima, TipoDeClima } from '../mapa';
import { tingir, type Estilo } from './cores';
import { acaso } from './terreno';

export interface OndeClima {
  z: number;
  dx: number;
  dy: number;
  estilo: Estilo;
}

/** corpo, luz e sombra de cada nuvem */
const NUVEM: Record<'tempestade' | 'chuva' | 'tornado', [string, string, string]> = {
  tempestade: ['#6d7389', '#939bb2', '#4a5068'],
  chuva: ['#aebaca', '#dbe3ec', '#8795a9'],
  tornado: ['#8d8898', '#b4afbd', '#625d70'],
};
const AURORA = ['#4ee6a0', '#63c6f5', '#b58cf5'];
const AURORA_EM_TINTA = ['#3f8a68', '#3f789a', '#80588c'];

/** um número estável por área, para as nuvens não mudarem de lugar ao redesenhar */
const semente = (i: Clima) => {
  let n = 0;
  for (const c of i.id) n = (n * 31 + c.charCodeAt(0)) % 100000;
  return n;
};

/** o tamanho de uma nuvem e os lugares delas (em espiral, do meio para fora) */
function nuvensDa(i: Clima): { s: number; lugares: [number, number, number][] } {
  const s = Math.max(24, Math.min(110, i.raio * 0.4));
  const n = Math.max(2, Math.min(12, Math.round(0.85 * (i.raio / s) ** 2)));
  const gira = semente(i) % 628 / 100;
  const lugares: [number, number, number][] = [];
  for (let k = 0; k < n; k++) {
    const a = k * 2.399 + gira, r = i.raio * 0.72 * Math.sqrt((k + 0.4) / n);
    lugares.push([i.x + Math.cos(a) * r, i.y + Math.sin(a) * r * 0.8, s * (0.8 + 0.4 * acaso(k, semente(i), 3))]);
  }
  // de cima para baixo: a de baixo fica na frente
  return { s, lugares: lugares.sort((a, b) => a[1] - b[1]) };
}

const BOLOS: [number, number, number][] = [[-0.55, 0.1, 0.36], [-0.1, -0.14, 0.5], [0.42, 0, 0.42], [0.78, 0.18, 0.26]];
function contornoDaNuvem(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, mais: number) {
  ctx.beginPath();
  for (const [a, b, r] of BOLOS) {
    ctx.moveTo(x + a * s + r * s + mais, y + b * s);
    ctx.arc(x + a * s, y + b * s, r * s + mais, 0, Math.PI * 2);
  }
  ctx.rect(x - 0.55 * s, y + 0.08 * s, 1.33 * s, 0.38 * s + mais);
}

/** `s` em pontos da tela */
function nuvem(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, cores: [string, string, string], estilo: Estilo) {
  const [corpo, luz, sombra] = cores.map((c) => tingir(c, estilo));
  contornoDaNuvem(ctx, x, y, s, Math.max(1, s * 0.045));
  ctx.fillStyle = tingir('#2b2a3a', estilo);
  ctx.fill();
  contornoDaNuvem(ctx, x, y, s, 0);
  ctx.fillStyle = corpo;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = sombra;
  ctx.beginPath();
  ctx.ellipse(x + 0.2 * s, y + 0.52 * s, 1.2 * s, 0.3 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = luz;
  ctx.beginPath();
  for (const [a, b, r] of BOLOS.slice(0, 3)) {
    ctx.moveTo(x + (a - r * 0.18) * s + r * 0.55 * s, y + (b - r * 0.28) * s);
    ctx.arc(x + (a - r * 0.18) * s, y + (b - r * 0.28) * s, r * 0.55 * s, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.restore();
}

/** um véu redondo que some na beirada: o chão da área */
function veu(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, cor: string, forca: number) {
  const g = ctx.createRadialGradient(x, y, r * 0.35, x, y, r);
  g.addColorStop(0, cor);
  g.addColorStop(1, comAlfa(cor, 0));
  ctx.save();
  ctx.globalAlpha = forca;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** o funil: fatias que estreitam e entortam até o chão */
function funil(i: Clima): { x: number; y: number; alto: number; largo: number } {
  const alto = Math.max(50, Math.min(320, i.raio * 1.15));
  return { x: i.x, y: i.y + alto * 0.35, alto, largo: alto * 0.46 };
}
const meioDoFunil = (f: ReturnType<typeof funil>, h: number) => f.x + Math.sin(h * 4.4) * f.largo * 0.12 + h * f.largo * 0.1;
const meiaDoFunil = (f: ReturnType<typeof funil>, h: number) => f.largo * (0.07 + 0.43 * h ** 1.6);

/** a parte parada de uma área de tempo */
export function desenharClima(ctx: CanvasRenderingContext2D, i: Clima, o: OndeClima) {
  const { z, dx, dy, estilo } = o;
  const X = (v: number) => v * z + dx, Y = (v: number) => v * z + dy;
  const x = X(i.x), y = Y(i.y), r = i.raio * z;
  ctx.save();
  switch (i.clima) {
    case 'tempestade':
    case 'chuva': {
      const forte = i.clima === 'tempestade';
      veu(ctx, x, y, r * 1.08, tingir(forte ? '#232844' : '#4a6488', estilo), forte ? 0.38 : 0.24);
      const { lugares } = nuvensDa(i);
      ctx.fillStyle = 'rgba(14, 16, 34, 0.2)';
      ctx.beginPath();
      for (const [a, b, s] of lugares) {
        ctx.moveTo(X(a + s * 1.1), Y(b + s * 0.95));
        ctx.ellipse(X(a + s * 0.35), Y(b + s * 0.95), s * 0.75 * z, s * 0.24 * z, 0, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.globalAlpha = 0.93;
      for (const [a, b, s] of lugares) nuvem(ctx, X(a), Y(b), s * z, NUVEM[i.clima], estilo);
      break;
    }
    case 'neblina': {
      veu(ctx, x, y, r, tingir('#eef2f4', estilo), 0.55);
      const n = Math.max(6, Math.min(26, Math.round(i.raio / 14)));
      for (let k = 0; k < n; k++) {
        const a = k * 2.399, d = i.raio * 0.82 * Math.sqrt((k + 0.5) / n);
        const larg = i.raio * (0.22 + 0.2 * acaso(k, 5, 9));
        faixaDeNeblina(ctx, X(i.x + Math.cos(a) * d), Y(i.y + Math.sin(a) * d * 0.75), larg * z, estilo, 0.3);
      }
      break;
    }
    case 'tornado': {
      veu(ctx, x, y, r, tingir('#5a5468', estilo), 0.26);
      const f = funil(i);
      ctx.fillStyle = 'rgba(14, 12, 26, 0.26)';
      ctx.beginPath();
      ctx.ellipse(X(f.x + f.largo * 0.4), Y(f.y + f.alto * 0.03), f.largo * 0.75 * z, f.largo * 0.2 * z, 0, 0, Math.PI * 2);
      ctx.fill();
      const corpo = new Path2D();
      const passos = 14;
      for (let k = 0; k <= passos; k++) {
        const h = k / passos;
        const p: [number, number] = [X(meioDoFunil(f, h) - meiaDoFunil(f, h)), Y(f.y - f.alto * h)];
        if (k) corpo.lineTo(...p);
        else corpo.moveTo(...p);
      }
      for (let k = passos; k >= 0; k--) {
        const h = k / passos;
        corpo.lineTo(X(meioDoFunil(f, h) + meiaDoFunil(f, h)), Y(f.y - f.alto * h));
      }
      corpo.closePath();
      ctx.lineJoin = 'round';
      ctx.strokeStyle = tingir('#2b2a3a', estilo);
      ctx.lineWidth = Math.max(1.6, f.alto * 0.028 * z);
      ctx.stroke(corpo);
      ctx.fillStyle = tingir(NUVEM.tornado[0], estilo);
      ctx.fill(corpo);
      ctx.save();
      ctx.clip(corpo);
      // as voltas do vento, com a luz do lado noroeste
      ctx.lineCap = 'round';
      for (let k = 1; k < 9; k++) {
        const h = k / 9, meio = meioDoFunil(f, h), meia = meiaDoFunil(f, h);
        for (const [cor, sobe, de, ate] of [[NUVEM.tornado[1], 0.022, 0.1, 0.75], [NUVEM.tornado[2], -0.012, 0.3, 1.1]] as const) {
          ctx.strokeStyle = tingir(cor, estilo);
          ctx.lineWidth = f.alto * 0.032 * z;
          ctx.beginPath();
          ctx.ellipse(X(meio), Y(f.y - f.alto * (h + sobe)), meia * z, meia * 0.3 * z, -0.12, Math.PI * de, Math.PI * ate);
          ctx.stroke();
        }
      }
      ctx.restore();
      nuvem(ctx, X(meioDoFunil(f, 1) - f.largo * 0.08), Y(f.y - f.alto * 1.03), f.largo * 0.72 * z, NUVEM.tornado, estilo);
      break;
    }
    case 'aurora': {
      veu(ctx, x, y, r, tingir('#2b3f7a', estilo), 0.3);
      for (let k = 0; k < 3; k++) cortina(ctx, i, k, 0, o, 0.8);
      break;
    }
  }
  ctx.restore();
}

function faixaDeNeblina(ctx: CanvasRenderingContext2D, x: number, y: number, larg: number, estilo: Estilo, forca: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.34);
  const g = ctx.createRadialGradient(0, 0, larg * 0.1, 0, 0, larg);
  const cor = estilo === 'pergaminho' ? '#fffaec' : tingir('#ffffff', estilo);
  g.addColorStop(0, cor);
  g.addColorStop(1, comAlfa(cor, 0));
  ctx.globalAlpha = forca * 2;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, larg, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** a mesma cor com transparência (`#rrggbb` ou `rgb(…)`), para os degradês não escurecerem no meio */
function comAlfa(cor: string, a: number): string {
  const n = cor.startsWith('#') ? [1, 3, 5].map((k) => parseInt(cor.slice(k, k + 2), 16)) : cor.match(/\d+/g)!.slice(0, 3).map(Number);
  return `rgba(${n.join()}, ${a})`;
}

/** uma cortina de luz: um pano de pé ondulado que se esfuma para cima, com raios */
function cortina(ctx: CanvasRenderingContext2D, i: Clima, k: number, t: number, o: OndeClima, forca: number) {
  const { z, dx, dy, estilo } = o;
  // a aurora é luz: à noite não se apaga como o resto
  // no pergaminho, em vez do tom único do papel, três tintas apagadas
  const cor = estilo === 'pergaminho' ? AURORA_EM_TINTA[k] : AURORA[k];
  const larg = i.raio * 1.6, x0 = i.x - larg / 2 + (k - 1) * i.raio * 0.16, base = i.y + (k - 1) * i.raio * 0.3 + i.raio * 0.2;
  const passos = 24, alto = i.raio * 0.62;
  const onda = (f: number) => base + Math.sin(f * 6.5 + k * 2.1 + t * 0.6) * i.raio * 0.12;
  const sobe = (f: number) => alto * (0.72 + 0.28 * Math.sin(f * 13 + k * 3 - t * 0.9)) * Math.sin(Math.PI * (0.03 + f * 0.94)) ** 0.7;
  const X = (f: number) => (x0 + larg * f) * z + dx, Y = (v: number) => v * z + dy;
  const pano = new Path2D();
  for (let n = 0; n <= passos; n++) pano.lineTo(X(n / passos), Y(onda(n / passos)));
  for (let n = passos; n >= 0; n--) pano.lineTo(X(n / passos + 0.03), Y(onda(n / passos) - sobe(n / passos)));
  pano.closePath();
  const g = ctx.createLinearGradient(0, Y(base - alto), 0, Y(base + i.raio * 0.12));
  g.addColorStop(0, comAlfa(cor, 0));
  g.addColorStop(0.6, comAlfa(cor, 0.38));
  g.addColorStop(1, comAlfa(cor, 0.85));
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = forca;
  ctx.fillStyle = g;
  ctx.fill(pano);
  // os raios
  ctx.strokeStyle = cor;
  ctx.lineWidth = Math.max(1, i.raio * 0.022 * z);
  for (let n = 1; n < passos; n++) {
    const f = (n + acaso(n, k, 17) * 0.7) / passos;
    ctx.globalAlpha = forca * 0.55 * (0.45 + 0.55 * Math.sin(t * 1.4 + n * 2.3 + k));
    if (ctx.globalAlpha <= 0.02) continue;
    ctx.beginPath();
    ctx.moveTo(X(f), Y(onda(f)));
    ctx.lineTo(X(f + 0.025), Y(onda(f) - sobe(f) * (0.45 + 0.5 * acaso(n, k, 23))));
    ctx.stroke();
  }
  // o clarão no pé
  ctx.globalAlpha = forca * 0.45;
  ctx.lineWidth = Math.max(2, i.raio * 0.07 * z);
  ctx.beginPath();
  for (let n = 0; n <= passos; n++) {
    const f = n / passos;
    if (n) ctx.lineTo(X(f), Y(onda(f)));
    else ctx.moveTo(X(f), Y(onda(f)));
  }
  ctx.stroke();
  ctx.restore();
}

/** quantas partículas por área, no máximo */
const GOTAS = 90;

/** o que se mexe numa área de tempo; com `t` = 0 é o retrato parado (imagem da mesa, animação desligada) */
export function animarClima(ctx: CanvasRenderingContext2D, i: Clima, o: OndeClima, t: number) {
  const { z, dx, dy, estilo } = o;
  const X = (v: number) => v * z + dx, Y = (v: number) => v * z + dy;
  const s = semente(i);
  ctx.save();
  ctx.lineCap = 'round';
  if (i.clima === 'chuva' || i.clima === 'tempestade') {
    const forte = i.clima === 'tempestade';
    const { s: tam, lugares } = nuvensDa(i);
    const n = Math.min(GOTAS, Math.round(i.raio / 3) + 12);
    const comp = tam * (forte ? 0.3 : 0.22), queda = tam * 1.15;
    ctx.strokeStyle = tingir(forte ? '#c4d4f5' : '#eaf4ff', estilo);
    ctx.lineWidth = Math.max(1, tam * 0.028 * z);
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    for (let k = 0; k < n; k++) {
      const [a, b, l] = lugares[k % lugares.length];
      const f = (t * (forte ? 1.5 : 1.1) + acaso(k, s, 21)) % 1;
      const x = a + (acaso(k, s, 22) - 0.45) * l * 1.6 - f * queda * (forte ? 0.35 : 0.15);
      const y = b + l * 0.48 + f * queda;
      ctx.moveTo(X(x), Y(y));
      ctx.lineTo(X(x - comp * (forte ? 0.35 : 0.15)), Y(y + comp));
    }
    ctx.stroke();
    if (forte) {
      // um raio de cada vez, em nuvens diferentes; parado, um sempre aparece
      const volta = Math.floor(t / 1.7), f = (t / 1.7) % 1;
      if (t === 0 || f < 0.13 || (f > 0.2 && f < 0.25)) {
        const [a, b, l] = lugares[(volta + s) % lugares.length];
        const pontos: [number, number][] = [[0, 0.3], [-0.2, 0.72], [0.03, 0.72], [-0.24, 1.35], [0.3, 0.6], [0.07, 0.6], [0.24, 0.3]];
        ctx.beginPath();
        for (const [k, [px, py]] of pontos.entries()) {
          if (k) ctx.lineTo(X(a + px * l), Y(b + py * l));
          else ctx.moveTo(X(a + px * l), Y(b + py * l));
        }
        ctx.closePath();
        ctx.globalAlpha = 1;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = tingir('#4a3510', estilo);
        ctx.lineWidth = Math.max(1, l * 0.07 * z);
        ctx.stroke();
        ctx.fillStyle = estilo === 'noite' ? '#fff6b8' : tingir('#ffe14a', estilo);
        ctx.fill();
      }
    }
  } else if (i.clima === 'tornado') {
    const f = funil(i);
    // destroços girando em volta, e a poeira no pé
    for (let k = 0; k < 22; k++) {
      const h = acaso(k, s, 31) * 0.8, a = acaso(k, s, 32) * 6.3 + t * (3.6 - h * 1.8);
      const r = meiaDoFunil(f, h) * (1.15 + 0.5 * acaso(k, s, 33));
      const x = meioDoFunil(f, h) + Math.cos(a) * r, y = f.y - f.alto * h + Math.sin(a) * r * 0.3;
      // atrás do funil não aparece
      if (Math.sin(a) < 0 && Math.abs(Math.cos(a)) * r < meiaDoFunil(f, h)) continue;
      const g = Math.max(1.4, f.alto * 0.026 * z);
      ctx.fillStyle = tingir(k % 3 ? '#5b4a38' : '#3f6b34', estilo);
      ctx.fillRect(X(x) - g / 2, Y(y) - g / 2, g, g * 0.7);
    }
    ctx.strokeStyle = tingir('#d8ccb0', estilo);
    ctx.lineWidth = Math.max(1, f.alto * 0.022 * z);
    for (let k = 0; k < 3; k++) {
      const a = t * 3 + k * 2.1;
      ctx.globalAlpha = 0.75 - k * 0.18;
      ctx.beginPath();
      ctx.ellipse(X(f.x), Y(f.y - k * f.alto * 0.02), f.largo * (0.22 + k * 0.14) * z, f.largo * (0.06 + k * 0.04) * z, 0, a, a + 3.6);
      ctx.stroke();
    }
  } else if (i.clima === 'neblina') {
    const n = Math.max(3, Math.min(8, Math.round(i.raio / 45)));
    for (let k = 0; k < n; k++) {
      const f = (t * 0.045 * (0.6 + acaso(k, s, 41)) + acaso(k, s, 42)) % 1;
      const x = i.x + (f - 0.5) * i.raio * 1.5, y = i.y + (acaso(k, s, 43) - 0.5) * i.raio * 1.1;
      faixaDeNeblina(ctx, X(x), Y(y), i.raio * 0.34 * z, estilo, 0.34 * Math.sin(f * Math.PI));
    }
  } else if (i.clima === 'aurora') {
    for (let k = 0; k < 3; k++) cortina(ctx, i, k, t * (0.8 + k * 0.25), o, 0.28 + 0.16 * Math.sin(t * 0.9 + k * 2));
    // estrelinhas
    ctx.fillStyle = '#ffffff';
    for (let k = 0; k < 14; k++) {
      const a = acaso(k, s, 51) * 6.3, d = Math.sqrt(acaso(k, s, 52)) * i.raio * 0.85;
      const g = Math.max(1, 2.4 * z);
      ctx.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(t * 1.3 + k));
      ctx.fillRect(X(i.x + Math.cos(a) * d), Y(i.y + Math.sin(a) * d * 0.8), g, g);
    }
  }
  ctx.restore();
}

/** o raio com que uma área nasce quando se só clica */
export const RAIO_DE_CLIMA: Record<TipoDeClima, number> = { tempestade: 180, chuva: 160, neblina: 160, tornado: 110, aurora: 220 };
