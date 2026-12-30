// As peças de masmorra, vistas de cima. Cada uma é desenhada num quadrado de 64 (um quadrado da grade), com o meio em
// (0,0); a luz vem do noroeste, a sombra cai para o sudeste. Os ids vão gravados nos mapas: não mude um que já existe.
import { clarear, escurecer, tingir, type Estilo } from './cores';

export const CATEGORIAS_DE_PECA = [
  { id: 'm-portas', nome: 'Portas e passagens' },
  { id: 'm-moveis', nome: 'Móveis e objetos' },
  { id: 'm-cenario', nome: 'Cenário e luz' },
  { id: 'm-perigos', nome: 'Perigos e restos' },
] as const;
export type CategoriaDePeca = (typeof CATEGORIAS_DE_PECA)[number]['id'];

export interface Peca {
  id: string;
  nome: string;
  cat: CategoriaDePeca;
  n: number;
  busca?: string;
  /** largura e altura que o desenho ocupa, num quadrado de 64 */
  area: [number, number];
}

const p = (cat: CategoriaDePeca, id: string, nome: string, n: number, area: [number, number], busca = ''): Peca => ({ id: `m-${id}`, nome, cat, n, area, ...(busca ? { busca } : {}) });

export const PECAS: readonly Peca[] = [
  p('m-portas', 'porta', 'Porta', 2, [64, 20]),
  p('m-portas', 'porta-dupla', 'Porta dupla', 1, [64, 24]),
  p('m-portas', 'porta-trancada', 'Porta trancada', 1, [64, 24], 'fechadura chave cadeado'),
  p('m-portas', 'porta-secreta', 'Porta secreta', 1, [64, 24], 'passagem escondida'),
  p('m-portas', 'grade', 'Grade', 1, [64, 14], 'ferro portcullis'),
  p('m-portas', 'escada', 'Escada', 2, [56, 56], 'degraus sobe desce'),
  p('m-portas', 'escada-caracol', 'Escada em caracol', 1, [60, 60]),
  p('m-portas', 'alcapao', 'Alçapão', 2, [44, 44]),
  p('m-portas', 'ponte', 'Ponte', 2, [144, 62], 'tábuas fosso'),
  p('m-moveis', 'mesa', 'Mesa', 3, [88, 56], 'cadeiras taverna banquete'),
  p('m-moveis', 'cama', 'Cama', 2, [40, 60], 'quarto beliche'),
  p('m-moveis', 'estante', 'Estante', 2, [60, 22], 'livros prateleira biblioteca'),
  p('m-moveis', 'bau', 'Baú', 3, [40, 28], 'tesouro arca'),
  p('m-moveis', 'barris', 'Barris', 3, [50, 46], 'barril adega'),
  p('m-moveis', 'caixas', 'Caixas', 3, [50, 46], 'caixote carga'),
  p('m-moveis', 'jaula', 'Jaula', 1, [50, 50], 'cela prisão'),
  p('m-moveis', 'trono', 'Trono', 2, [44, 52], 'rei'),
  p('m-moveis', 'sarcofago', 'Sarcófago', 2, [36, 62], 'caixão túmulo'),
  p('m-moveis', 'altar', 'Altar', 2, [56, 36], 'templo sacrifício'),
  p('m-cenario', 'coluna', 'Coluna', 3, [34, 34], 'pilar'),
  p('m-cenario', 'estatua', 'Estátua', 3, [42, 42], 'guardião'),
  p('m-cenario', 'tocha', 'Tocha', 1, [20, 20], 'luz fogo'),
  p('m-cenario', 'braseiro', 'Braseiro', 2, [34, 34], 'luz fogo fogueira'),
  p('m-cenario', 'poco', 'Poço', 2, [46, 46], 'água fonte'),
  p('m-cenario', 'circulo-magico', 'Círculo mágico', 2, [96, 96], 'runas ritual'),
  p('m-cenario', 'cristais', 'Cristais', 3, [44, 44], 'mana luz'),
  p('m-perigos', 'armadilha', 'Armadilha', 3, [50, 50], 'estacas dardos placa'),
  p('m-perigos', 'teia', 'Teia', 2, [64, 64], 'aranha'),
  p('m-perigos', 'ossos', 'Ossos', 3, [44, 40], 'esqueleto caveira restos'),
  p('m-perigos', 'entulho', 'Entulho', 3, [52, 46], 'pedras desabamento'),
];

const porId = new Map(PECAS.map((x) => [x.id, x]));
export const pecaPorId = (id: string) => porId.get(id);
/** luz que a peça dá: raio em pontos do mapa e cor (r,g,b) */
export const LUZ_DA_PECA: Record<string, { raio: number; cor: string; alto: number }> = {
  'm-tocha': { raio: 200, cor: '255,166,72', alto: 0.42 },
  'm-braseiro': { raio: 260, cor: '255,148,60', alto: 0.46 },
  'm-circulo-magico': { raio: 170, cor: '150,130,255', alto: 0.3 },
  'm-cristais': { raio: 140, cor: '90,210,230', alto: 0.3 },
};

// ---------- ferramentas de desenho ----------

interface Pincel {
  c: CanvasRenderingContext2D;
  cor: (hex: string) => string;
  tinta: string;
  /** forma com enchimento e contorno */
  f: (caminho: Path2D, fundo: string, traco?: number) => void;
  /** a sombra que a forma faz no chão */
  s: (caminho: Path2D, d?: number) => void;
  l: (d: string | Path2D, cor: string, largura: number) => void;
}

const ret = (x: number, y: number, w: number, h: number, r = 2) => {
  const q = new Path2D();
  q.roundRect(x, y, w, h, r);
  return q;
};
const bola = (x: number, y: number, rx: number, ry = rx) => {
  const q = new Path2D();
  q.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  return q;
};
const poli = (...v: number[]) => {
  const q = new Path2D();
  for (let k = 0; k < v.length; k += 2) (k ? q.lineTo : q.moveTo).call(q, v[k], v[k + 1]);
  q.closePath();
  return q;
};

const MADEIRA = '#9a6a3c', MADEIRA_E = '#6b4526', PEDRA = '#a9a195', PEDRA_E = '#766f66', FERRO = '#565961', OURO = '#d9a93a', PANO = '#9c3b3b', OSSO = '#e8e0c8';

type Desenho = (g: Pincel, v: number) => void;

/** os dois umbrais de pedra de uma porta */
function umbrais(g: Pincel) {
  for (const x of [-32, 23]) g.f(ret(x, -10, 9, 20, 1.5), g.cor(PEDRA_E));
}

const DESENHOS: Record<string, Desenho> = {
  'm-porta': (g, v) => {
    g.s(ret(-23, -6, 46, 12));
    g.f(ret(-23, -6.5, 46, 13, 1.5), g.cor(v ? '#70737c' : MADEIRA));
    for (const x of [-12, 0, 12]) g.l(`M${x} -6V6`, g.cor(v ? FERRO : MADEIRA_E), 1.6);
    g.l('M-23 0H23', g.cor(v ? '#43454c' : FERRO), 1.6);
    g.f(bola(14, 0, 2.6), g.cor(OURO), 1.2);
    umbrais(g);
  },
  'm-porta-dupla': (g) => {
    g.s(ret(-24, -7, 48, 14));
    for (const x of [-24, 1]) g.f(ret(x, -7, 23, 14, 1.5), g.cor(MADEIRA));
    for (const x of [-16, -8, 9, 17]) g.l(`M${x} -6.5V6.5`, g.cor(MADEIRA_E), 1.5);
    for (const x of [-4.5, 4.5]) g.f(bola(x, 0, 2.4), g.cor(OURO), 1.2);
    umbrais(g);
  },
  'm-porta-trancada': (g) => {
    g.s(ret(-23, -6, 46, 12));
    g.f(ret(-23, -6.5, 46, 13, 1.5), g.cor(MADEIRA_E));
    for (const x of [-15, 15]) g.f(ret(x - 2.5, -8, 5, 16, 1), g.cor(FERRO), 1.4);
    umbrais(g);
    // o cadeado, no meio
    g.l('M-4 -3v-3a4 4 0 0 1 8 0v3', g.cor(OURO), 2.4);
    g.f(ret(-7, -4, 14, 11, 2), g.cor(OURO), 1.6);
    g.f(bola(0, 1, 1.8), g.tinta, 0);
  },
  'm-porta-secreta': (g) => {
    // só o mestre vê: um contorno tracejado sobre a parede, com um S
    g.c.save();
    g.c.setLineDash([6, 4]);
    g.c.lineWidth = 2.6;
    g.c.strokeStyle = '#ffffff';
    g.c.stroke(ret(-30, -10, 60, 20, 3));
    g.c.setLineDash([]);
    g.c.restore();
    g.f(bola(0, 0, 12), '#7c2f6e', 2);
    g.l('M5 -5C2 -8 -6 -7 -5 -3S6 1 5 4S-3 8 -6 5', '#ffffff', 3);
  },
  'm-grade': (g) => {
    g.s(ret(-30, -3, 60, 6), 4);
    g.f(ret(-32, -3.5, 64, 7, 1), g.cor(FERRO), 1.4);
    for (let x = -24; x <= 24; x += 9.6) g.f(bola(x, 0, 3.4), g.cor('#8b8f99'), 1.4);
    for (const x of [-32, 26]) g.f(ret(x, -7, 6, 14, 1), g.cor(PEDRA_E), 1.6);
  },
  'm-escada': (g, v) => {
    g.f(ret(-28, -28, 56, 56, 2), g.cor('#3a332c'), 2.5);
    for (let k = 0; k < 7; k++) {
      // cada degrau um tom: o que sobe clareia, o que desce some no escuro
      const t = k / 6;
      const tom = v ? escurecer(PEDRA, t * 0.85) : clarear(PEDRA_E, t * 0.6);
      const meia = v ? 24 - k * 1.2 : 24;
      g.f(ret(-meia, -24 + k * 7, meia * 2, 7, 1), g.cor(tom), 1.2);
    }
    g.l(v ? 'M0 -18V14M-7 7L0 15L7 7' : 'M0 18V-14M-7 -7L0 -15L7 -7', g.cor('#f3e9d0'), 3);
  },
  'm-escada-caracol': (g) => {
    g.s(bola(0, 0, 30), 5);
    g.f(bola(0, 0, 30), g.cor('#3a332c'), 2.5);
    for (let k = 0; k < 11; k++) {
      const a = (k / 12) * Math.PI * 2, b = ((k + 0.92) / 12) * Math.PI * 2;
      g.f(poli(0, 0, Math.cos(a) * 28, Math.sin(a) * 28, Math.cos(b) * 28, Math.sin(b) * 28), g.cor(escurecer(PEDRA, k / 16)), 1.1);
    }
    g.f(bola(0, 0, 7), g.cor(PEDRA_E), 2);
  },
  'm-alcapao': (g, v) => {
    g.f(ret(-22, -22, 44, 44, 3), g.cor(FERRO), 2.4);
    if (v) {
      g.f(ret(-18, -18, 36, 36, 1), g.cor('#14100d'), 1.4);
      g.f(poli(-18, -18, 18, -18, 22, -30, -14, -30), g.cor(MADEIRA), 1.6);
      for (const y of [-6, 6]) g.l(`M-16 ${y}H16`, g.cor(MADEIRA_E), 3);
      return;
    }
    g.f(ret(-18, -18, 36, 36, 1), g.cor(MADEIRA), 1.4);
    for (const x of [-9, 0, 9]) g.l(`M${x} -17V17`, g.cor(MADEIRA_E), 1.4);
    for (const y of [-11, 11]) g.l(`M-18 ${y}H18`, g.cor(FERRO), 3);
    g.c.lineWidth = 2.6;
    g.c.strokeStyle = g.cor('#c9ccd3');
    g.c.stroke(bola(0, 1, 5.5));
  },
  'm-ponte': (g, v) => {
    // dois quadrados de comprimento, com folga para apoiar nas beiras
    g.s(ret(-70, -24, 140, 48), 9);
    if (v) {
      g.f(ret(-72, -26, 144, 52, 2), g.cor(PEDRA), 2.2);
      for (let x = -56; x < 72; x += 16) g.l(`M${x} -19V19`, g.cor(PEDRA_E), 1.4);
      g.l('M-72 0H72', g.cor(PEDRA_E), 1.2);
      for (const y of [-29, 20]) g.f(ret(-72, y, 144, 9, 2), g.cor(PEDRA_E), 1.8);
    } else {
      for (let k = 0; k < 14; k++) g.f(ret(-71 + k * 10.2, -23 + (k % 3) - 1, 9, 46 - (k % 2) * 3, 1.5), g.cor(k % 3 ? MADEIRA : MADEIRA_E), 1.4);
      // as cordas, frouxas, presas nos quatro esteios
      for (const s of [-1, 1]) {
        g.l(`M-69 ${s * 29}Q0 ${s * 21} 69 ${s * 29}`, g.tinta, 4.6);
        g.l(`M-69 ${s * 29}Q0 ${s * 21} 69 ${s * 29}`, g.cor('#cbb27c'), 2.4);
      }
    }
    for (const x of [-69, 69]) for (const y of [-28, 28]) g.f(bola(x, y, 5.5), g.cor(v ? PEDRA : MADEIRA_E), 1.8);
  },
  'm-mesa': (g, v) => {
    const cadeira = (x: number, y: number) => {
      g.s(ret(x - 6, y - 6, 12, 12), 3);
      g.f(ret(x - 6, y - 6, 12, 12, 3), g.cor(MADEIRA_E), 1.6);
    };
    if (v === 1) {
      for (let k = 0; k < 4; k++) cadeira(Math.cos((k * Math.PI) / 2) * 27, Math.sin((k * Math.PI) / 2) * 27);
      g.s(bola(0, 0, 21), 5);
      g.f(bola(0, 0, 21), g.cor(MADEIRA), 2.2);
      g.f(bola(-5, -4, 4.5), g.cor('#d8d2c2'), 1.2);
      g.f(bola(7, 5, 3), g.cor(OURO), 1.2);
      return;
    }
    const meia = v === 2 ? 44 : 26;
    for (let x = -meia + 12; x <= meia - 12; x += v === 2 ? 21 : 26) {
      cadeira(x, -22);
      cadeira(x, 22);
    }
    g.s(ret(-meia, -15, meia * 2, 30), 5);
    g.f(ret(-meia, -15, meia * 2, 30, 3), g.cor(MADEIRA), 2.2);
    for (const y of [-5, 5]) g.l(`M${-meia + 3} ${y}H${meia - 3}`, g.cor(MADEIRA_E), 1.2);
    for (let x = -meia + 10; x < meia - 6; x += 17) g.f(bola(x, x % 2 ? -5 : 5, 3.6), g.cor('#d8d2c2'), 1.2);
  },
  'm-cama': (g, v) => {
    g.s(ret(-19, -29, 38, 58), 5);
    g.f(ret(-19, -29, 38, 58, 3), g.cor(MADEIRA_E), 2);
    g.f(ret(-16, -25, 32, 51, 2), g.cor('#e6dcc4'), 1.4);
    g.f(ret(-12, -23, 24, 12, 5), g.cor('#f6f0e0'), 1.4);
    g.f(ret(-16, -7, 32, 33, 2), g.cor(v ? '#3f6a4e' : PANO), 1.6);
    g.l('M-16 -2H16', g.cor(v ? '#7fa889' : '#d8a15a'), 3);
  },
  'm-estante': (g, v) => {
    g.s(ret(-30, -11, 60, 22), 5);
    g.f(ret(-30, -11, 60, 22, 1.5), g.cor(MADEIRA_E), 2);
    const cores = v ? ['#4f7d4a', '#d9c9a0', '#7b4f96'] : [PANO, '#3f68a8', OURO, '#4f7d4a'];
    let x = -27;
    for (let k = 0; x < 24; k++) {
      const w = 4 + ((k * 7) % 4);
      if (v && k % 5 === 3) g.f(bola(x + 4, 0, 4), g.cor('#b9d6d0'), 1.2);
      else g.f(ret(x, -8 + (k % 3), w, 15 - (k % 3), 0.8), g.cor(cores[k % cores.length]), 1);
      x += w + (v && k % 5 === 3 ? 5 : 0.6);
    }
  },
  'm-bau': (g, v) => {
    g.s(ret(-19, -13, 38, 26), 5);
    if (v === 2) {
      g.f(ret(-19, -16, 38, 12, 3), g.cor(MADEIRA_E), 1.8);
      g.f(ret(-19, -6, 38, 20, 2), g.cor(MADEIRA), 2);
      g.f(ret(-16, -3, 32, 12, 2), g.cor('#3b2a18'), 1.2);
      for (let k = 0; k < 12; k++) g.f(bola(-13 + ((k * 5.3) % 27), -1 + ((k * 3.7) % 8), 3), g.cor(k % 5 ? OURO : '#e9d27a'), 0.9);
      return;
    }
    g.f(ret(-19, -13, 38, 26, 4), g.cor(v ? '#6a6e78' : MADEIRA), 2);
    g.f(ret(-19, -13, 38, 11, 3), g.cor(v ? '#8a8f9a' : clarear(MADEIRA, 0.2)), 1.2);
    for (const x of [-12, 9]) g.f(ret(x, -13, 3.5, 26, 0.5), g.cor(FERRO), 0.9);
    g.f(ret(-4, -3, 8, 9, 1.5), g.cor(OURO), 1.4);
  },
  'm-barris': (g, v) => {
    const barril = (x: number, y: number, r: number) => {
      g.s(bola(x, y, r), 4);
      g.f(bola(x, y, r), g.cor(MADEIRA), 2);
      g.c.lineWidth = 2;
      g.c.strokeStyle = g.cor(FERRO);
      g.c.stroke(bola(x, y, r * 0.72));
      g.l(`M${x - r * 0.5} ${y - r * 0.4}L${x + r * 0.4} ${y + r * 0.5}M${x - r * 0.1} ${y - r * 0.6}L${x + r * 0.6} ${y + r * 0.1}`, g.cor(MADEIRA_E), 1);
    };
    if (v === 0) barril(0, 0, 17);
    else if (v === 1) { barril(-11, -7, 13); barril(12, -2, 12); barril(-2, 13, 12); }
    else { barril(-12, -9, 12); barril(11, -10, 11); barril(-10, 12, 11); barril(12, 11, 12); }
  },
  'm-caixas': (g, v) => {
    const caixa = (x: number, y: number, l: number, a: number) => {
      g.c.save();
      g.c.translate(x, y);
      g.c.rotate(a);
      g.s(ret(-l / 2, -l / 2, l, l), 4);
      g.f(ret(-l / 2, -l / 2, l, l, 1.5), g.cor('#b98e55'), 2);
      g.l(`M${-l / 2 + 3} ${-l / 2 + 3}L${l / 2 - 3} ${l / 2 - 3}`, g.cor(MADEIRA_E), 2.4);
      g.c.lineWidth = 2.4;
      g.c.strokeStyle = g.cor(MADEIRA);
      g.c.stroke(ret(-l / 2 + 2.5, -l / 2 + 2.5, l - 5, l - 5, 1));
      g.c.restore();
    };
    if (v === 0) caixa(0, 0, 34, 0.1);
    else if (v === 1) { caixa(-9, -5, 28, -0.12); caixa(13, 11, 22, 0.3); }
    else { caixa(-11, -10, 23, 0.05); caixa(13, -6, 21, -0.25); caixa(1, 13, 25, 0.18); }
  },
  'm-jaula': (g) => {
    g.s(ret(-25, -25, 50, 50), 6);
    g.f(ret(-25, -25, 50, 50, 3), g.cor('#4a443c'), 2.4);
    g.f(bola(-5, 5, 9, 6), g.cor('#6e655a'), 0);
    for (let x = -17; x <= 17; x += 8.5) g.l(`M${x} -24V24`, g.cor('#aeb2bb'), 2.6);
    g.c.lineWidth = 4.5;
    g.c.strokeStyle = g.cor(FERRO);
    g.c.stroke(ret(-23, -23, 46, 46, 2));
  },
  'm-trono': (g, v) => {
    g.s(ret(-21, -24, 42, 48), 6);
    g.f(ret(-21, -26, 42, 14, 4), g.cor(v ? PEDRA_E : OURO), 2.2);
    for (const x of [-21, 13]) g.f(ret(x, -14, 8, 34, 3), g.cor(v ? PEDRA : '#c2952f'), 1.8);
    g.f(ret(-13, -12, 26, 32, 3), g.cor(v ? '#4b3f68' : PANO), 1.8);
    g.f(bola(0, -19, 4), g.cor(v ? '#8fd6c4' : PANO), 1.4);
    for (const x of [-17, 17]) g.f(bola(x, -26, 3.6), g.cor(v ? PEDRA : '#f0d27a'), 1.3);
  },
  'm-sarcofago': (g, v) => {
    const forma = poli(-10, -31, 10, -31, 18, -16, 14, 31, -14, 31, -18, -16);
    g.s(forma, 6);
    g.f(forma, g.cor(v ? OURO : PEDRA), 2.4);
    g.f(poli(-7, -25, 7, -25, 12, -14, 9, 26, -9, 26, -12, -14), g.cor(v ? '#e6c565' : clarear(PEDRA, 0.18)), 1.3);
    g.f(bola(0, -13, 6, 7), g.cor(v ? '#f2dc9a' : PEDRA_E), 1.3);
    g.l(v ? 'M-9 2H9M-9 9H9M-8 16H8' : 'M0 0V20M-7 6H7', g.cor(v ? '#3f68a8' : PEDRA_E), 2.4);
  },
  'm-altar': (g, v) => {
    g.s(ret(-28, -17, 56, 34), 6);
    g.f(ret(-28, -17, 56, 34, 3), g.cor(PEDRA), 2.4);
    g.f(ret(-23, -12, 46, 24, 2), g.cor(clarear(PEDRA, 0.2)), 1.2);
    if (v) {
      g.f(bola(0, 1, 11, 7), g.cor('#7c2626'), 0);
      g.f(bola(6, 6, 3), g.cor('#7c2626'), 0);
      g.l('M-12 -5L10 3', g.cor('#dfe3ea'), 2.6);
      g.l('M10 3L17 6', g.cor(MADEIRA_E), 4);
    } else {
      g.f(ret(-10, -17, 20, 34, 1), g.cor(PANO), 1.4);
      g.f(bola(0, 0, 5), g.cor(OURO), 1.4);
      for (const x of [-19, 19]) {
        g.f(bola(x, -5, 3), g.cor('#efe6cc'), 1.1);
        g.f(bola(x, -5.5, 1.6), '#ffb13d', 0);
      }
    }
  },
  'm-coluna': (g, v) => {
    if (v === 1) {
      g.s(ret(-15, -15, 30, 30), 8);
      g.f(ret(-16, -16, 32, 32, 2), g.cor(PEDRA_E), 2.4);
      g.f(ret(-10, -10, 20, 20, 1), g.cor(PEDRA), 1.6);
      return;
    }
    g.s(bola(0, 0, 15), 8);
    g.f(bola(0, 0, 16), g.cor(PEDRA_E), 2.4);
    if (v === 2) {
      // quebrada: o topo irregular e os pedaços em volta
      g.f(poli(-10, -6, -3, -11, 4, -5, 10, -8, 11, 4, 3, 10, -8, 8), g.cor(PEDRA), 1.6);
      for (const [x, y, r] of [[19, 10, 4.5], [13, 19, 3], [-19, 13, 3.5]]) g.f(poli(x - r, y, x, y - r, x + r, y + 1, x + 1, y + r), g.cor(PEDRA), 1.4);
      return;
    }
    g.f(bola(-1, -1, 10.5), g.cor(PEDRA), 1.6);
    g.f(bola(-3, -3, 4), g.cor(clarear(PEDRA, 0.3)), 0);
  },
  'm-estatua': (g, v) => {
    g.s(ret(-19, -19, 38, 38), 8);
    g.f(ret(-20, -20, 40, 40, 3), g.cor(PEDRA_E), 2.4);
    const claro = g.cor(clarear(PEDRA, 0.12));
    if (v === 0) {
      // guerreiro: ombros, cabeça, espada e escudo
      g.f(bola(0, 2, 14, 9), claro, 1.8);
      g.f(bola(0, -1, 6.5), g.cor(PEDRA), 1.8);
      g.f(bola(-12, 4, 5, 8), g.cor(PEDRA), 1.6);
      g.l('M12 -15V14', claro, 3.6);
      g.l('M7 7H17', claro, 3);
    } else if (v === 1) {
      // gárgula de asas abertas
      for (const s of [-1, 1]) g.f(poli(s * 4, -3, s * 18, -13, s * 16, -2, s * 19, 3, s * 12, 3, s * 13, 11, s * 4, 6), claro, 1.6);
      g.f(bola(0, 1, 7, 10), g.cor(PEDRA), 1.8);
      g.f(bola(0, -9, 5.5), claro, 1.6);
      g.l('M-5 -13L-8 -17M5 -13L8 -17', claro, 2.4);
    } else {
      // figura com manto e orbe
      g.f(poli(0, -12, 13, 13, -13, 13), claro, 1.8);
      g.f(bola(0, -6, 6), g.cor(PEDRA), 1.8);
      g.f(bola(0, 7, 5), g.cor('#8fd6c4'), 1.6);
    }
  },
  'm-tocha': (g) => {
    g.s(bola(0, 0, 8), 3);
    g.f(bola(0, 0, 8.5), g.cor(FERRO), 2);
    g.f(bola(0, 0, 5), '#ff8a2a', 0);
    g.f(poli(0, -9, 5, -1, 0, 4, -5, -1), '#ffb13d', 0);
    g.f(bola(0, 0, 2.6), '#ffe9a0', 0);
  },
  'm-braseiro': (g, v) => {
    g.s(bola(0, 0, 15), 6);
    for (let k = 0; k < 3; k++) {
      const a = -Math.PI / 2 + (k * Math.PI * 2) / 3;
      g.f(bola(Math.cos(a) * 15, Math.sin(a) * 15, 3.4), g.cor(FERRO), 1.3);
    }
    g.f(bola(0, 0, 14.5), g.cor(v ? OURO : FERRO), 2.2);
    g.f(bola(0, 0, 10), g.cor('#38201a'), 1.2);
    for (const [x, y, r] of [[-3, 2, 5], [4, 3, 4], [1, -3, 5.5]]) g.f(bola(x, y, r), '#e8601c', 0);
    g.f(poli(1, -13, 6, -1, 1, 5, -5, -1), '#ffb13d', 0);
    g.f(bola(0, 0, 3.2), '#ffe9a0', 0);
  },
  'm-poco': (g, v) => {
    g.s(bola(0, 0, 21), 6);
    g.f(bola(0, 0, 22), g.cor(PEDRA), 2.4);
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      g.l(`M${Math.cos(a) * 14} ${Math.sin(a) * 14}L${Math.cos(a) * 21} ${Math.sin(a) * 21}`, g.cor(PEDRA_E), 1.4);
    }
    g.f(bola(0, 0, 14), g.cor(v ? '#141210' : '#2f6f8c'), 2);
    if (!v) g.l('M-7 -2q4 -4 8 0M0 6q4 -3 8 0', g.cor('#bfe0ea'), 1.6);
  },
  'm-circulo-magico': (g, v) => {
    const luz = v ? '#e0567a' : '#8f7bff';
    const c = g.c;
    c.save();
    c.strokeStyle = g.cor(luz);
    for (const [a, w] of [[0.28, 10], [1, 2.6]] as const) {
      c.globalAlpha = a;
      c.lineWidth = w;
      c.stroke(bola(0, 0, 45));
      c.stroke(bola(0, 0, 36));
      const passo = v ? 3 : 2;
      const pontas = v ? 7 : 5;
      const q = new Path2D();
      for (let k = 0; k <= pontas; k++) {
        const g2 = -Math.PI / 2 + (k * passo * Math.PI * 2) / pontas;
        (k ? q.lineTo : q.moveTo).call(q, Math.cos(g2) * 36, Math.sin(g2) * 36);
      }
      c.stroke(q);
    }
    c.lineWidth = 2;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2, x = Math.cos(a) * 40.5, y = Math.sin(a) * 40.5;
      c.stroke(k % 3 === 0 ? bola(x, y, 2.6) : poli(x - 2.5, y + 2.5, x, y - 3, x + 2.5, y + 2.5));
    }
    c.restore();
  },
  'm-cristais': (g, v) => {
    const cor = ['#56c7d9', '#b07ae0', '#6fd28a'][v] ?? '#56c7d9';
    const cristal = (x: number, y: number, a: number, l: number, w: number) => {
      g.c.save();
      g.c.translate(x, y);
      g.c.rotate(a);
      g.s(poli(-w, 0, 0, -l, w, 0, 0, w), 4);
      g.f(poli(-w, 0, 0, -l, w, 0, 0, w), g.cor(cor), 1.8);
      g.f(poli(-w, 0, 0, -l, 0, w), g.cor(clarear(cor, 0.45)), 0);
      g.l(`M0 ${-l}V${w}`, g.tinta, 0.8);
      g.c.restore();
    };
    cristal(-9, 7, -0.7, 20, 6);
    cristal(10, 8, 0.8, 17, 5.5);
    cristal(0, 4, 0.05, 25, 7.5);
    cristal(-4, 11, -2.4, 11, 4);
  },
  'm-armadilha': (g, v) => {
    if (v === 0) {
      // fosso com estacas
      g.f(ret(-25, -25, 50, 50, 3), g.cor('#6b5f50'), 2.4);
      g.f(ret(-21, -21, 42, 42, 2), g.cor('#181310'), 1.4);
      for (let j = 0; j < 3; j++) {
        for (let i = 0; i < 3; i++) {
          const x = -13 + i * 13, y = -10 + j * 13;
          g.f(poli(x - 4.5, y + 4, x, y - 8, x + 4.5, y + 4), g.cor('#c9ccd3'), 1.2);
        }
      }
      return;
    }
    if (v === 1) {
      // placa de pressão
      g.f(ret(-23, -23, 46, 46, 3), g.cor('#57504a'), 2);
      g.f(ret(-18, -18, 36, 36, 2), g.cor(PEDRA), 1.8);
      for (const [x, y] of [[-13, -13], [13, -13], [-13, 13], [13, 13]]) g.f(bola(x, y, 2.4), g.cor(FERRO), 1);
      g.l('M-10 -10L10 10M10 -10L-10 10', g.cor('#a83a2a'), 3.4);
      return;
    }
    // dardos saindo dos lados
    for (const s of [-1, 1]) {
      g.f(ret(s * 25 - 4, -22, 8, 44, 2), g.cor(PEDRA_E), 1.8);
      for (const y of [-13, 0, 13]) {
        g.f(bola(s * 25, y, 2.4), g.tinta, 0);
        g.l(`M${s * 21} ${y}H${s * 6}`, g.cor('#c9ccd3'), 2.2);
        g.f(poli(s * 8, y - 4, s * 1, y, s * 8, y + 4), g.cor('#a83a2a'), 1);
      }
    }
  },
  'm-teia': (g, v) => {
    const c = g.c;
    c.save();
    c.strokeStyle = g.cor('#e8ecef');
    c.lineWidth = 1.3;
    c.globalAlpha = 0.85;
    const raios = v ? [0, 0.32, 0.66, 1.05, 1.57] : [0, 0.9, 1.75, 2.6, 3.5, 4.4, 5.35];
    // num canto (v = 1) ou solta no meio
    const [ox, oy, r] = v ? [-30, -30, 60] : [0, 0, 31];
    for (const a of raios) {
      c.beginPath();
      c.moveTo(ox, oy);
      c.lineTo(ox + Math.cos(a) * r, oy + Math.sin(a) * r);
      c.stroke();
    }
    const voltas = v ? raios : [...raios, Math.PI * 2];
    for (const f of [0.34, 0.6, 0.86]) {
      c.beginPath();
      voltas.forEach((a, k) => {
        const x = ox + Math.cos(a) * r * f, y = oy + Math.sin(a) * r * f;
        if (!k) return c.moveTo(x, y);
        const m = (a + voltas[k - 1]) / 2;
        c.quadraticCurveTo(ox + Math.cos(m) * r * f * 0.78, oy + Math.sin(m) * r * f * 0.78, x, y);
      });
      c.stroke();
    }
    c.restore();
  },
  'm-ossos': (g, v) => {
    const osso = (x1: number, y1: number, x2: number, y2: number) => {
      g.l(`M${x1} ${y1}L${x2} ${y2}`, g.tinta, 6.4);
      for (const [x, y] of [[x1, y1], [x2, y2]]) g.f(bola(x, y, 3.2), g.cor(OSSO), 1.4);
      g.l(`M${x1} ${y1}L${x2} ${y2}`, g.cor(OSSO), 3.6);
    };
    const caveira = (x: number, y: number) => {
      g.s(bola(x, y, 8), 3);
      g.f(bola(x, y - 1, 8.5, 8), g.cor(OSSO), 1.8);
      g.f(ret(x - 4.5, y + 4, 9, 6, 2), g.cor(OSSO), 1.4);
      for (const d of [-3.2, 3.2]) g.f(bola(x + d, y - 1, 2.3), g.tinta, 0);
    };
    if (v === 0) { osso(-18, 9, 9, -9); osso(-13, -11, 14, 8); caveira(8, 6); }
    else if (v === 1) { caveira(-8, -6); osso(0, 4, 19, 13); osso(-18, 12, -2, 16); osso(6, -13, 17, -4); }
    else {
      // um esqueleto caído
      g.l('M0 -8V9', g.cor(OSSO), 3.4);
      for (const y of [-5, 0, 5]) g.l(`M-8 ${y + 2}Q0 ${y - 3} 8 ${y + 2}`, g.cor(OSSO), 2.4);
      osso(-6, -6, -17, 4); osso(6, -6, 18, -11); osso(-3, 11, -12, 21); osso(3, 11, 13, 20);
      caveira(0, -17);
    }
  },
  'm-entulho': (g, v) => {
    const pedra = (x: number, y: number, r: number, k: number) => {
      const forma = poli(x - r, y + r * 0.2, x - r * 0.4, y - r * 0.8, x + r * 0.6, y - r * 0.7, x + r, y + r * 0.1, x + r * 0.3, y + r * 0.8, x - r * 0.6, y + r * 0.7);
      g.s(forma, 4);
      g.f(forma, g.cor(k % 2 ? PEDRA : PEDRA_E), 1.8);
      g.f(poli(x - r * 0.4, y - r * 0.8, x + r * 0.6, y - r * 0.7, x, y - r * 0.1), g.cor(clarear(k % 2 ? PEDRA : PEDRA_E, 0.25)), 0);
    };
    const lugares = [
      [[-8, 4, 13], [11, -4, 11], [3, 13, 8], [-14, -12, 6], [17, 12, 5]],
      [[0, -2, 16], [-17, 9, 7], [15, 10, 8], [12, -15, 5], [-12, -13, 5]],
      [[-14, -6, 9], [3, -10, 8], [14, 3, 10], [-5, 10, 9], [9, 16, 5], [-18, 13, 4]],
    ][v] ?? [];
    lugares.forEach(([x, y, r], k) => pedra(x, y, r, k));
  },
};

/** desenha a peça com o meio em (x,y), num quadrado de lado `tam` */
export function desenharPeca(c: CanvasRenderingContext2D, id: string, variante: number, x: number, y: number, tam: number, giro: number, espelho: boolean, estilo: Estilo): boolean {
  const info = porId.get(id);
  const desenho = DESENHOS[id];
  if (!info || !desenho) return false;
  const cor = (hex: string) => tingir(hex, estilo);
  const tinta = cor('#241a14');
  const g: Pincel = {
    c,
    cor,
    tinta,
    f: (caminho, fundo, traco = 2) => {
      c.fillStyle = fundo;
      c.fill(caminho);
      if (!traco) return;
      c.lineWidth = traco;
      c.strokeStyle = tinta;
      c.stroke(caminho);
    },
    s: (caminho, d = 5) => {
      // a sombra cai sempre para o mesmo lado, mesmo com a peça girada
      const a = (-giro * Math.PI) / 180;
      const dx = Math.cos(a) * d * 0.8 - Math.sin(a) * d, dy = Math.sin(a) * d * 0.8 + Math.cos(a) * d;
      c.save();
      c.translate(espelho ? -dx : dx, dy);
      c.fillStyle = 'rgba(12, 8, 6, 0.3)';
      c.fill(caminho);
      c.restore();
    },
    l: (d, corDoTraco, largura) => {
      c.lineWidth = largura;
      c.strokeStyle = corDoTraco;
      c.stroke(typeof d === 'string' ? new Path2D(d) : d);
    },
  };
  c.save();
  c.translate(x, y);
  if (giro) c.rotate((giro * Math.PI) / 180);
  if (espelho) c.scale(-1, 1);
  c.scale(tam / 64, tam / 64);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  desenho(g, ((variante % info.n) + info.n) % info.n);
  c.restore();
  return true;
}
/** os ids que têm desenho (para o teste conferir o catálogo) */
export const PECAS_DESENHADAS = Object.keys(DESENHOS);
