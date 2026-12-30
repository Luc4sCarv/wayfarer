// O filtro inteiro sobre uma imagem: a parte ponto a ponto e, por cima, luz, tempo e papel velho num canvas. Roda no worker.
// Tudo é medido em fração do maior lado e sorteado com semente: a prévia pequena mostra o mesmo que sai no arquivo.
import { grao, mudarCor, misturar, nuvem, sorteador, texturas } from './pontos';
import { semEfeito, type Receita } from './receita';

type G = OffscreenCanvasRenderingContext2D;
const tela = (w: number, h: number): [OffscreenCanvas, G] => {
  const c = new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  return [c, c.getContext('2d', { willReadFrequently: true })!];
};
const por = (g: G, modo: GlobalCompositeOperation, alfa: number, faz: () => void) => {
  g.save();
  g.globalCompositeOperation = modo;
  g.globalAlpha = Math.min(1, alfa);
  g.imageSmoothingQuality = 'high';
  faz();
  g.restore();
};
/** uma mancha macia de cada cor, para neve, brasa e luz (o degradê a cada ponto seria caro) */
function bolinha(cor: string): OffscreenCanvas {
  const [c, g] = tela(64, 64);
  const d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  d.addColorStop(0, `rgba(${cor},1)`);
  d.addColorStop(0.35, `rgba(${cor},.75)`);
  d.addColorStop(1, `rgba(${cor},0)`);
  g.fillStyle = d;
  g.fillRect(0, 0, 64, 64);
  return c;
}
/** nuvem colorida pequena, ampliada depois */
function nuvemPintada(w: number, h: number, semente: number, escala: number, esticar: number, cor: (v: number) => [number, number, number, number]): OffscreenCanvas {
  const k = 320 / Math.max(w, h);
  const [c, g] = tela(w * k, h * k);
  const im = g.createImageData(c.width, c.height);
  const n = nuvem(c.width, c.height, semente, escala, esticar);
  for (let i = 0; i < n.length; i++) im.data.set(cor(n[i]), i * 4);
  g.putImageData(im, 0, 0);
  return c;
}
const entre = (a: number, b: number, v: number) => Math.min(1, Math.max(0, (v - a) / (b - a)));

function porCima(g: G, w: number, h: number, r: Receita) {
  const base = Math.max(w, h);
  // quantas gotas e flocos: conforme a área, para uma faixa comprida não ficar entupida
  const area = (w * h) / (base * base);
  const q = (k: keyof Receita) => ((r[k] as number) ?? 0) / 100;
  if (r.brilho) {
    const [c, p] = tela(w / 14, h / 14);
    p.imageSmoothingQuality = 'high';
    p.drawImage(g.canvas, 0, 0, c.width, c.height);
    por(g, 'screen', q('brilho') * 0.62, () => g.drawImage(c, 0, 0, w, h));
  }
  if (r.acesas) {
    // o que é mais claro que a vizinhança acende
    const k = 420 / base;
    const [c, p] = tela(w * k, h * k);
    p.drawImage(g.canvas, 0, 0, c.width, c.height);
    const [m, pm] = tela(c.width / 12, c.height / 12);
    pm.drawImage(c, 0, 0, m.width, m.height);
    const [v, pv] = tela(c.width, c.height);
    pv.imageSmoothingQuality = 'high';
    pv.drawImage(m, 0, 0, c.width, c.height);
    const a = p.getImageData(0, 0, c.width, c.height);
    const b = pv.getImageData(0, 0, c.width, c.height).data;
    for (let i = 0; i < a.data.length; i += 4) {
      const l = a.data[i] + a.data[i + 1] + a.data[i + 2];
      const viz = b[i] + b[i + 1] + b[i + 2];
      const f = entre(1.18, 1.75, l / (viz + 24)) * entre(30, 140, l);
      a.data[i] = 255;
      a.data[i + 1] = 186;
      a.data[i + 2] = 92;
      a.data[i + 3] = f * 255;
    }
    v.width = c.width;
    pv.putImageData(a, 0, 0);
    const [hal, ph] = tela(c.width / 5, c.height / 5);
    ph.imageSmoothingQuality = 'high';
    ph.drawImage(v, 0, 0, hal.width, hal.height);
    por(g, 'lighter', q('acesas') * 0.75, () => g.drawImage(v, 0, 0, w, h));
    por(g, 'lighter', q('acesas') * 0.8, () => g.drawImage(hal, 0, 0, w, h));
  }
  if (r.aurora) {
    const [c, p] = tela(260, (260 * h) / w);
    const s = sorteador(5);
    p.globalCompositeOperation = 'lighter';
    for (let f = 0; f < 3; f++) {
      const y0 = c.height * (0.3 + f * 0.13);
      const amp = c.height * (0.05 + s() * 0.05);
      const fase = s() * 6;
      for (let x = 0; x < c.width; x++) {
        const y = y0 + Math.sin(x / 34 + fase) * amp + Math.sin(x / 13 + fase * 2) * amp * 0.35;
        const alto = c.height * (0.2 + 0.1 * Math.sin(x / 9 + f) + s() * 0.05);
        const d = p.createLinearGradient(0, y - alto, 0, y + 3);
        d.addColorStop(0, 'rgba(110,60,210,0)');
        d.addColorStop(0.45, 'rgba(60,190,190,.22)');
        d.addColorStop(0.93, `rgba(70,255,160,${0.5 + 0.25 * Math.sin(x / 5 + f * 2)})`);
        d.addColorStop(1, 'rgba(70,255,160,0)');
        p.fillStyle = d;
        p.fillRect(x, y - alto, 1.4, alto + 3);
      }
    }
    por(g, 'screen', q('aurora'), () => g.drawImage(c, 0, 0, w, h));
  }
  if (r.raios) {
    const [c, p] = tela(200, (200 * h) / w);
    const s = sorteador(11);
    const L = Math.hypot(c.width, c.height) * 1.2;
    p.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 11; i++) {
      const a = 0.12 + (i / 11) * 1.25 + s() * 0.06;
      const larg = 0.018 + s() * 0.045;
      const d = p.createRadialGradient(0, 0, 0, 0, 0, L);
      d.addColorStop(0, `rgba(255,226,160,${0.34 + s() * 0.3})`);
      d.addColorStop(1, 'rgba(255,214,140,0)');
      p.fillStyle = d;
      p.beginPath();
      p.moveTo(-6, -6);
      p.lineTo(Math.cos(a - larg) * L, Math.sin(a - larg) * L);
      p.lineTo(Math.cos(a + larg) * L, Math.sin(a + larg) * L);
      p.fill();
    }
    const d = p.createRadialGradient(0, 0, 0, 0, 0, c.width * 0.75);
    d.addColorStop(0, 'rgba(255,232,180,.75)');
    d.addColorStop(1, 'rgba(255,220,150,0)');
    p.fillStyle = d;
    p.fillRect(0, 0, c.width, c.height);
    por(g, 'screen', q('raios'), () => g.drawImage(c, 0, 0, w, h));
  }
  if (r.velho) {
    const c = nuvemPintada(w, h, 23, 5, 1, (v) => {
      const m = entre(0.35, 0.72, v);
      return [246 - m * 58, 226 - m * 78, 182 - m * 92, 255];
    });
    por(g, 'multiply', q('velho'), () => g.drawImage(c, 0, 0, w, h));
    const s = sorteador(31);
    const mancha = bolinha('92,56,20');
    por(g, 'multiply', q('velho') * 0.5, () => {
      for (let i = 0; i < 26 * area + 4; i++) {
        const t = base * (0.004 + s() * s() * 0.05);
        g.drawImage(mancha, s() * w - t / 2, s() * h - t / 2, t, t * (0.7 + s() * 0.6));
      }
    });
    const d = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) / 2);
    d.addColorStop(0.55, 'rgba(90,52,16,0)');
    d.addColorStop(1, 'rgba(70,38,10,.75)');
    por(g, 'multiply', q('velho'), () => { g.fillStyle = d; g.fillRect(0, 0, w, h); });
  }
  if (r.nevoeiro) {
    const c = nuvemPintada(w, h, 7, 4, 1.8, (v) => [214, 220, 228, entre(0.2, 0.78, v) * 255]);
    por(g, 'source-over', q('nevoeiro') * 0.32, () => { g.fillStyle = '#cfd6de'; g.fillRect(0, 0, w, h); });
    por(g, 'source-over', q('nevoeiro') * 0.95, () => g.drawImage(c, 0, 0, w, h));
  }
  if (r.areia) {
    const c = nuvemPintada(w, h, 13, 9, 7, (v) => [205, 154, 86, entre(0.3, 0.68, v) * 255]);
    por(g, 'source-over', q('areia') * 0.9, () => g.drawImage(c, 0, 0, w, h));
    const s = sorteador(17);
    por(g, 'source-over', 0.55, () => {
      g.strokeStyle = '#efcf96';
      g.lineWidth = Math.max(0.5, base * 0.0009);
      g.beginPath();
      for (let i = 0; i < 700 * q('areia') * area; i++) {
        const x = s() * w;
        const y = s() * h;
        const l = base * (0.004 + s() * 0.02);
        g.moveTo(x, y);
        g.lineTo(x + l, y - l * 0.08);
      }
      g.stroke();
    });
  }
  if (r.chuva) {
    const s = sorteador(3);
    // três profundidades: longe, fina e apagada; perto, comprida e clara
    for (const [n, larg, comp, alfa] of [[900, 0.0007, 0.022, 0.24], [480, 0.0011, 0.04, 0.32], [130, 0.0019, 0.07, 0.34]] as const)
      por(g, 'source-over', alfa + 0.1 * q('chuva'), () => {
        g.strokeStyle = '#d5e2f0';
        g.lineWidth = Math.max(0.5, base * larg);
        g.lineCap = 'round';
        g.beginPath();
        for (let i = 0; i < n * q('chuva') * area; i++) {
          const x = s() * (w + h * 0.3);
          const y = s() * h * 1.1 - h * 0.1;
          const l = base * comp * (0.6 + s() * 0.8);
          g.moveTo(x, y);
          g.lineTo(x - l * 0.24, y + l);
        }
        g.stroke();
      });
  }
  if (r.neve) {
    const s = sorteador(41);
    const floco = bolinha('255,255,255');
    por(g, 'source-over', 1, () => {
      for (let i = 0; i < 900 * q('neve') * area; i++) {
        // poucos de perto (grandes e moles), muitos de longe
        const z = s() ** 5;
        const t = base * (0.0035 + z * 0.03);
        g.globalAlpha = 0.95 - z * 0.5;
        g.drawImage(floco, s() * w - t / 2, s() * h - t / 2, t, t);
      }
    });
  }
  if (r.petalas) {
    const s = sorteador(53);
    por(g, 'source-over', 1, () => {
      for (let i = 0; i < 170 * q('petalas') * area; i++) {
        const z = s() ** 3;
        const t = base * (0.005 + z * 0.02);
        g.save();
        g.translate(s() * w, s() * h);
        g.rotate(s() * 6.3);
        g.scale(1, 0.35 + s() * 0.4);
        g.globalAlpha = 0.95 - z * 0.25;
        g.fillStyle = ['#f7b9cb', '#fbd3de', '#ee9ab4'][Math.floor(s() * 3)];
        g.beginPath();
        g.moveTo(-t, 0);
        g.bezierCurveTo(-t * 0.4, -t * 1.1, t * 0.9, -t * 0.8, t, -t * 0.12);
        g.lineTo(t * 0.82, 0);
        g.lineTo(t, t * 0.12);
        g.bezierCurveTo(t * 0.9, t * 0.8, -t * 0.4, t * 1.1, -t, 0);
        g.fill();
        g.restore();
      }
    });
  }
  if (r.brasas) {
    const s = sorteador(61);
    const brasa = bolinha('255,120,30');
    const miolo = bolinha('255,226,150');
    por(g, 'lighter', 1, () => {
      for (let i = 0; i < 330 * q('brasas') * area; i++) {
        const x = s() * w;
        // mais embaixo
        const y = h * (1 - s() ** 1.7);
        const t = base * (0.006 + s() ** 4 * 0.03);
        g.globalAlpha = 0.45 + s() * 0.5;
        g.drawImage(brasa, x - t / 2, y - t / 2, t, t);
        g.drawImage(miolo, x - t / 7, y - t / 7, t / 3.5, t / 3.5);
      }
    });
  }
  if (r.beira) {
    const d = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) / 2);
    d.addColorStop(0.35, 'rgba(0,0,0,0)');
    d.addColorStop(1, 'rgba(0,0,0,.92)');
    por(g, 'source-over', q('beira'), () => { g.fillStyle = d; g.fillRect(0, 0, w, h); });
  }
}

export function filtrar(origem: ImageBitmap, r: Receita): OffscreenCanvas {
  const { width: w, height: h } = origem;
  const [c, g] = tela(w, h);
  g.drawImage(origem, 0, 0);
  if (semEfeito(r)) return c;
  const base = Math.max(w, h);
  const im = g.getImageData(0, 0, w, h);
  const parcial = (r.forca ?? 100) < 100 || r.onde;
  const antes = parcial ? im.data.slice() : null;
  mudarCor(im.data, r);
  texturas(im.data, w, h, r, base);
  g.putImageData(im, 0, 0);
  porCima(g, w, h, r);
  if (r.grao || antes) {
    const x = g.getImageData(0, 0, w, h);
    if (r.grao) grao(x.data, w, h, r.grao, base);
    if (antes) misturar(x.data, antes, w, h, r);
    g.putImageData(x, 0, 0);
  }
  // o que era transparente continua (chuva, nuvem e luz passam por cima de tudo)
  por(g, 'destination-in', 1, () => g.drawImage(origem, 0, 0));
  return c;
}
