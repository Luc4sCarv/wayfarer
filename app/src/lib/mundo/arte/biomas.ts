// O chão dos biomas naturais e fantásticos (etapa 4): o que nasce em cada um. Mesma caixa e mesma luz dos outros
// enfeites (noroeste clara, sudeste na sombra), traço leve porque aparecem aos montes.
import { Desenho, eli, pol, ret, traco } from './formas';

type F = (d: Desenho) => void;

/** copa redonda de qualquer cor, com o tronco: outono, cerejeira, árvore encantada */
export const copaDe = (cor: 'outono' | 'rosa' | 'roxo' | 'gema' | 'folha', tom: 'outonoS' | 'rosaS' | 'roxoS' | 'gemaS' | 'folhaS', brilho: 'palha' | 'rosaL' | 'gemaL' | 'vivo' | 'folhaL', r: number): F => (d) => {
  const y = 24;
  d.p(eli(8, y + 4, r * 0.95, r * 0.34), 'sombra', false);
  d.p(pol(-3.4, y + 4, -2, y - 14, 2, y - 14, 3.4, y + 4), 'tronco', 'tinta', 2);
  d.p(`M${-r} ${y - r * 0.9}c${-r * 0.1} ${-r * 0.75} ${r * 0.45} ${-r * 1.05} ${r * 0.85} ${-r * 0.85}c${r * 0.35} ${-r * 0.45} ${r * 1.15} ${-r * 0.15} ${r * 0.95} ${r * 0.3}c${r * 0.45} ${r * 0.15} ${r * 0.45} ${r * 0.85} 0 ${r}c0 ${r * 0.55} ${-r * 0.75} ${r * 0.7} ${-r} ${r * 0.35}c${-r * 0.45} ${r * 0.35} ${-r * 0.95} ${r * 0.05} ${-r * 0.8} ${-r * 0.8}z`, cor, 'tinta', 2.3);
  d.p(`M${r * 0.8} ${y - r * 1.1}c${r * 0.35} ${r * 0.55} ${-r * 0.2} ${r * 1.1} ${-r * 0.75} ${r * 0.85}c${-r * 0.4} ${r * 0.3} ${-r * 0.8} ${r * 0.05} ${-r * 0.75} ${-r * 0.3}c${r * 0.65} ${r * 0.1} ${r * 1.2} ${-r * 0.15} ${r * 1.5} ${-r * 0.55}z`, tom, false);
  d.p(eli(-r * 0.32, y - r * 1.38, r * 0.3, r * 0.22), brilho, false).p(eli(r * 0.12, y - r * 1.62, r * 0.14, r * 0.11), brilho, false);
};

const chaoDeFolhas = (a: 'outono' | 'rosa' | 'rosaL', b: 'outonoS' | 'palha' | 'rosa'): F => (d) => {
  for (let i = 0; i < 11; i++) {
    const x = Math.cos(i * 2.4) * (6 + i * 3.3), y = 8 + Math.sin(i * 2.4) * (3 + i * 1.5);
    d.p(eli(x, y, 4.6, 2.8), i % 3 ? a : b, false);
  }
};

// ---------- tundra ----------

const tufoTundra = (v: number): F => (d) => {
  d.p(eli(2, 22, 36, 12), v === 1 ? 'outonoS' : 'gramaS', false, undefined, 0.42); // o líquen
  const tufo = (x: number, y: number) => d.l(`M${x} ${y}q-4-12-12-18M${x + 3} ${y}q-1-16 2-25M${x + 7} ${y}q4-12 12-17M${x + 5} ${y}q6-5 15-5`, v === 2 ? 'palhaS' : 'couroS', 5.2);
  tufo(-20, 20);
  tufo(10, 28);
  // um arbusto anão, com bagas em um deles
  if (v) {
    d.p('M-4 12c-10 0-12-14-2-15c1-10 18-10 19 0c11 0 11 15 0 15z', v === 1 ? 'outonoS' : 'folhaS', 'tinta', 2.6);
    d.p(eli(0, -3, 4, 3), v === 1 ? 'outono' : 'folha', false);
    if (v === 2) for (const [x, y] of [[-3, 6], [6, 3], [11, 8]]) d.p(eli(x, y, 3.2), 'vermelho', false);
  }
};
/** mancha de neve rente ao chão: borda quebrada e sem traço, para não parecer nuvem */
const neveSuja = (v: number): F => (d) => {
  const c = v ? 'M-48 14l14-9 9 2 8-11 19 1 9 8 18-3 15 9-13 4-4 9-22-2-12 7-17-6-15 1z' : 'M-44 8l20-8 8 4 16-10 14 8 24 2 6 10-18 2-10 10-20-5-16 4-6-9-20-1z';
  d.p(c, 'neveS', false, undefined, 0.9);
  d.p(v ? 'M-44 12l12-8 9 2 8-10 18 1 9 7 17-2 11 6-13 3-6 6-20-2-12 6-15-6-13 1z' : 'M-39 7l17-7 8 3 15-9 13 8 23 2 4 6-17 2-10 7-18-5-15 4-7-8-13-1z', 'neve', false);
};

// ---------- cânion ----------

/** torre de rocha com o topo chato e as camadas de cores: o que faz o cânion parecer cânion */
const mesaDeRocha = (w: number, h: number, torre = false): F => (d) => {
  const y = 30, m = w / 2, t = y - h;
  d.p(eli(12, y + 3, m * 1.15, 8), 'sombra', false);
  d.p(pol(-m - 5, y, -m + 2, t + 6, -m + 8, t, m - 10, t - 2, m - 3, t + 8, m + 6, y), 'reboco', false);
  d.p(pol(m * 0.2, t - 1, m - 10, t - 2, m - 3, t + 8, m + 6, y, m * 0.35, y), 'rebocoS', false);
  // as camadas
  for (const [f, cor] of [[0.22, 'tijolo'], [0.5, 'tijoloS'], [0.72, 'tijolo']] as const) {
    const yy = t + h * f, a = m - 1 + f * 6;
    d.p(pol(-a, yy, a * 0.3, yy + 2, a, yy, a + 0.8, yy + h * 0.09, a * 0.3, yy + h * 0.11, -a - 0.8, yy + h * 0.09), cor, false);
  }
  d.p(pol(-m - 5, y, -m + 2, t + 6, -m + 8, t, m - 10, t - 2, m - 3, t + 8, m + 6, y), undefined, 'tinta', 2.3);
  d.p(pol(-m + 2, t + 6, -m + 8, t, m - 10, t - 2, m - 3, t + 8, m * 0.2, t + 10), 'palha', 'tinta', 1.8);
  d.l(traco(-m * 0.45, t + 12, -m * 0.5, y - 4) + traco(m * 0.55, t + 16, m * 0.62, y - 10), 'tinta', 1.5, 0.35);
  if (torre) d.p(pol(m + 6, y, m + 10, y - h * 0.45, m + 18, y - h * 0.5, m + 22, y), 'tijolo', 'tinta', 2);
};
/** a garganta: fina nas pontas, larga no meio e em zigue-zague, com a parede do lado de cá na luz */
const fendaDoCanion = (pts: readonly [number, number][]): F => (d) => {
  const n = pts.length - 1;
  const larg = (i: number) => 1 + Math.sin((i / n) * Math.PI) * 9;
  const lado = (dy: (i: number) => number) => pts.map(([x, y], i) => [x, y + dy(i)] as const);
  const forma = (cima: (i: number) => number, baixo: (i: number) => number) => pol(...[...lado(cima), ...lado(baixo).reverse()].flat());
  d.p(forma((i) => -larg(i) - 3, (i) => larg(i) + 2), 'rebocoS', false);
  d.p(forma((i) => -larg(i), larg), 'tijoloS', 'tinta', 2);
  d.p(forma((i) => -larg(i) * 0.15, (i) => larg(i) * 0.8), 'escuro', false);
  d.l(traco(...lado((i) => larg(i) + 1.6).flat()), 'palha', 2.2);
};
const FENDAS: readonly (readonly [number, number][])[] = [
  [[-48, 8], [-32, -4], [-20, 2], [-6, -8], [8, 6], [22, -2], [34, 4], [48, -6]],
  [[-46, -18], [-30, -12], [-24, 2], [-6, 0], [2, 14], [20, 10], [30, 22], [46, 24]],
  [[-46, 20], [-28, 12], [-18, 16], [-4, 0], [12, 2], [18, -12], [34, -12], [46, -22]],
];
const pedrasVermelhas: F = (d) => {
  d.p(eli(6, 26, 30, 7), 'sombra', false);
  d.p('M-26 26l5-14 13-6 12 7 5 13z', 'tijolo', 'tinta', 2.4).p('M-8 6l12 7 5 13H-2z', 'tijoloS', false);
  d.p('M8 26l4-10 10-3 9 13z', 'reboco', 'tinta', 2.2);
};

// ---------- recife e fundo do mar ----------

const coralRamo = (cor: 'coral' | 'rosa' | 'roxo' | 'ouro', sombra: 'coralS' | 'rosaS' | 'roxoS' | 'ouroS'): F => (d) => {
  const c = 'M-2 28V10M-2 14q-14-2-16-20M-2 8q2-14-6-24M-2 18q14-4 16-22M16-2q8-4 8-12M-18-4q-8-4-8-12';
  d.p(eli(4, 30, 24, 6), 'sombra', false);
  d.l(c, sombra, 11).l(c, cor, 7);
  d.l('M-18-6v-8M-8-16v-6M18-4v-8', 'branco', 2.4, 0.7);
};
const coralCerebro = (cor: 'rosa' | 'vivoS' | 'ouro', sombra: 'rosaS' | 'gemaS' | 'ouroS'): F => (d) => {
  d.p('M-28 24c-2-22 14-34 28-34s30 12 28 34q-28 8-56 0z', cor, sombra, 2.6);
  d.l('M-18 18q-2-12 8-18t6-14M-2 24q10-10 2-18t8-18M14 22q10-6 4-18', sombra, 3.4);
};
/** moita de algas em fita, abrindo a partir da pedra */
const alga = (v: number): F => (d) => {
  d.p(eli(6, 30, 28, 8), 'sombra', false);
  const fitas: [string, 'folha' | 'folhaS'][] = v
    ? [['M-10 28q-18-12-8-24t-4-26', 'folhaS'], ['M10 28q16-10 6-22t8-22', 'folhaS'], ['M0 28q14-14-1-30t2-38', 'folha']]
    : [['M-8 28q-16-14-3-28t-7-34', 'folha'], ['M8 28q-10-10 4-22t-2-22', 'folhaS'], ['M12 28q20-6 14-18t10-16', 'folha']];
  for (const [c, cor] of fitas) d.l(c, 'tinta', 10).l(c, cor, 6.4);
  d.l(v ? 'M0 28q14-14-1-30t2-38' : 'M-8 28q-16-14-3-28t-7-34', 'folhaL', 1.8);
  d.p('M-18 30q4-10 16-9t20 9z', 'rochaS', 'tinta', 2);
};
const cardume: F = (d) => {
  for (const [x, y, c] of [[-22, -6, 'ouro'], [2, 6, 'fogo'], [16, -16, 'ouro']] as const) {
    d.p(`M${x - 11} ${y}q10-9 20 0q-10 9-20 0z`, c, 'tinta', 1.8).p(pol(x + 9, y, x + 17, y - 6, x + 17, y + 6), c, 'tinta', 1.6).p(eli(x - 5, y - 1, 1.5), 'escuro', false);
  }
};
const ruinaAfundada = (v: number): F => (d) => {
  d.p(eli(8, 30, 40, 9), 'sombra', false);
  const coluna = (x: number, h: number, quebrada: boolean) => {
    d.p(ret(x - 6, 30 - h, 12, h), 'gema', false, undefined, 0.75).p(ret(x + 1, 30 - h, 5, h), 'gemaS', false).p(ret(x - 6, 30 - h, 12, h), undefined, 'tinta', 2);
    if (quebrada) d.p(pol(x - 6, 30 - h, x - 2, 30 - h - 7, x + 1, 30 - h - 1, x + 6, 30 - h - 4, x + 6, 30 - h), 'gema', 'tinta', 1.8);
    else d.p(ret(x - 9, 30 - h - 6, 18, 6), 'gema', 'tinta', 1.8);
  };
  if (v === 0) {
    coluna(-22, 40, false);
    coluna(0, 24, true);
    coluna(22, 40, false);
    d.p(pol(-31, -16, -10, -25, 31, -16, 31, -11, -31, -11), 'gema', 'tinta', 2);
  } else {
    coluna(-14, 30, true);
    coluna(16, 18, true);
    d.p('M-40 30q4-10 16-8l4 8zM24 30l6-10 14 4-2 6z', 'gemaS', 'tinta', 2);
  }
};

// ---------- manguezal ----------

const mangue = (v: number): F => (d) => {
  d.p(eli(4, 28, 34, 9), 'agua', false, undefined, 0.8).p(eli(-10, 27, 13, 3), 'aguaL', false, undefined, 0.6);
  const raizes = 'M-2 6q-18 6-20 24M0 8q-6 10-8 22M2 8q8 8 8 22M4 6q18 4 20 22M-8 12q-2 8-16 12';
  d.l(raizes, 'tinta', 6).l(raizes, 'tronco', 3.2);
  d.l('M1 10q-2-12 2-22', 'tinta', 9).l('M1 10q-2-12 2-22', 'tronco', 5.4);
  const x = v ? 3 : -2;
  d.p(`M${x - 30}-14c-4-16 16-26 28-18c10-14 36-6 32 10c10 8 0 22-14 18c-6 10-28 10-32 0c-12 4-22-4-14-10z`, 'pinho', 'tinta', 2.4);
  d.p(`M${x + 18}-30c14 2 18 14 12 22c10 8 0 22-14 18c-4 6-14 8-20 6c20-8 30-24 22-46z`, 'pinhoS', false);
  d.p(eli(x - 14, -20, 9, 6), 'folha', false);
};

// ---------- bambuzal ----------

const bambu = (v: number): F => (d) => {
  d.p(eli(8, 30, 34, 9), 'sombra', false);
  const canas: [number, number, number][] = v === 0 ? [[-17, 60, -4], [1, 76, 1], [18, 52, 5]] : v === 1 ? [[-14, 72, -3], [10, 60, 3]] : [[-20, 46, -6], [-1, 66, 0], [17, 74, 3]];
  for (const [x, h, incl] of canas) {
    const topo = 30 - h;
    d.l(traco(x, 30, x + incl, topo), 'tinta', 11.6).l(traco(x, 30, x + incl, topo), 'folhaL', 7.6).l(traco(x + 2.4, 29, x + incl + 2.4, topo), 'folha', 2.6);
    for (let n = 1; n < 3; n++) d.l(traco(x + (incl * n) / 3 - 5.4, 30 - (h * n) / 3, x + (incl * n) / 3 + 5.4, 30 - (h * n) / 3), 'tinta', 2.6);
    for (const [dx, dy] of [[-21, -2], [20, -6], [-13, -16], [15, 9]]) d.p(`M${x + incl} ${topo + 3}q${dx * 0.55} ${dy - 8} ${dx} ${dy + 3}q${-dx * 0.55} ${5} ${-dx} ${-dy - 3}z`, dx < 0 ? 'folha' : 'folhaS', 'tinta', 1.6);
  }
};

// ---------- salar ----------

/** as placas do salar: polígonos de borda marcada, que se encostam e formam a malha */
const rachaDeSal = (v: number): F => (d) => {
  const c = v === 0 ? pol(-46, 0, -26, -26, 14, -28, 44, -6, 30, 24, -20, 28) : v === 1 ? pol(-42, -16, -4, -30, 34, -18, 46, 12, 8, 30, -34, 20) : pol(-48, 8, -34, -20, 6, -22, 26, -32, 46, 0, 22, 26, -16, 20);
  d.p(c, 'branco', false, undefined, 0.45);
  d.l(c, 'palhaS', 2.6, 0.6);
};
/** montes de sal raspado, em cone, como no salar de verdade */
const montesDeSal: F = (d) => {
  d.p(eli(10, 24, 40, 9), 'sombra', false);
  for (const [x, y, w, h] of [[-20, 22, 34, 30], [18, 28, 30, 24], [8, 6, 22, 20]]) {
    d.p(pol(x - w / 2, y, x, y - h, x + w / 2, y), 'branco', 'pedra', 2.6);
    d.p(pol(x, y - h, x + w / 2, y, x + w * 0.08, y), 'neveS', false);
  }
};
/** a lâmina d'água que espelha o céu */
const espelhoDeSal: F = (d) => {
  d.p('M-48 2q14-16 38-12t30-4q28 2 28 16t-32 14q-18 8-34 2q-32 2-30-16z', 'aguaL', false, undefined, 0.75);
  d.p('M-30 2q14-8 30-5t22-2q14 3 8 8t-24 4q-14 4-24 0q-16 1-12-5z', 'gemaL', false, undefined, 0.8);
  d.l('M-18 4h20M10 10h18', 'branco', 3, 0.9);
};

// ---------- gêiseres ----------

/** as crostas coloridas do chão em volta */
const mineral = (v: number): F => (d) => {
  d.p(v ? 'M-46 4q10-22 36-16t30-6q30 6 22 24t-34 14q-20 10-34 0q-26-2-20-16z' : 'M-40-6q22-18 40-6t34 4q14 22-12 26t-30 10q-34 0-34-14q-8-12 2-20z', v ? 'ouro' : 'reboco', false, undefined, 0.5);
  d.p(eli(v ? 6 : -8, 4, 22, 11), v ? 'outono' : 'gema', false, undefined, 0.42);
};

const geiser = (jato: boolean): F => (d) => {
  d.p(eli(4, 24, 40, 14), 'ouro', false, undefined, 0.75).p(eli(2, 22, 31, 10.6), 'outono', false).p(eli(0, 20, 22, 7.4), 'gema', 'tinta', 2);
  d.p(eli(-6, 18.5, 8, 2.4), 'gemaL', false);
  if (jato) {
    d.p('M-7 20c-1-16-6-26-12-34c8 3 8-12 14-14c2 7 9 5 12 0c2 8 10 4 12 14c-7 4-10 18-12 34z', 'neve', 'gemaS', 2);
    d.p('M2-24c6 4 14 0 17 16c-7 4-10 18-12 28H0c6-14 6-30 2-44z', 'neveS', false);
    d.parte({ t: 'fumaca', x: 0, y: -26 });
  } else d.parte({ t: 'fumaca', x: 2, y: 10 });
};
const fonteTermal: F = (d) => {
  d.p(eli(0, 10, 38, 20), 'ouro', 'ouroS', 2.4).p(eli(0, 10, 30, 15), 'outono', false).p(eli(-1, 9, 23, 11), 'vivoS', false).p(eli(-2, 8, 14, 6.6), 'gemaS', false);
  d.l('M-16 4q8-5 18-3', 'gemaL', 2.8);
  d.parte({ t: 'fumaca', x: -4, y: 6 });
};

// ---------- encantada e fadas ----------

export const cogumeloGigante = (chapeu: 'rosa' | 'gema' | 'roxo' | 'vermelho', sombra: 'rosaS' | 'gemaS' | 'roxoS' | 'sangue', h: number, w: number): F => (d) => {
  const t = 30 - h;
  d.p(eli(10, 31, w * 0.55, 8), 'sombra', false);
  d.p(`M-7 30C-4 10-9 0-6 ${t + 12}h12C3 0 8 10 11 30z`, 'vela', 'tinta', 2.2).p(`M2 ${t + 12}H6C3 0 8 10 11 30H4C6 14 1 0 2 ${t + 12}z`, 'velaS', false);
  d.p(`M${-w / 2} ${t + 16}C${-w / 2} ${t - 4} ${-w * 0.2} ${t - 14} 0 ${t - 14}S${w / 2} ${t - 4} ${w / 2} ${t + 16}Q0 ${t + 26} ${-w / 2} ${t + 16}z`, chapeu, 'tinta', 2.6);
  d.p(`M${w * 0.04} ${t - 14}C${w * 0.28} ${t - 12} ${w / 2} ${t - 4} ${w / 2} ${t + 16}Q${w * 0.3} ${t + 21} ${w * 0.1} ${t + 21}C${w * 0.3} ${t + 6} ${w * 0.22} ${t - 8} ${w * 0.04} ${t - 14}z`, sombra, false);
  for (const [x, y, r] of [[-w * 0.24, t + 4, 6], [w * 0.02, t - 6, 4.6], [-w * 0.02, t + 12, 3.4], [w * 0.24, t + 8, 4.2]]) d.p(eli(x, y, r, r * 0.72), 'vivo', false);
  d.parte({ t: 'brilho', x: -w * 0.24, y: t + 4, r: 6 });
};
const cogumelinhos = (cor: 'vivo' | 'rosa' | 'gema' | 'vermelho'): F => (d) => {
  for (const [x, y, r] of [[-18, 20, 9], [2, 10, 12], [20, 24, 8]]) {
    d.p(ret(x - 2, y, 4, r), 'vela', 'tinta', 1.4);
    d.p(`M${x - r} ${y + 1}q0-${r * 1.2} ${r}-${r * 1.2}t${r} ${r * 1.2}z`, cor, 'tinta', 1.8);
    d.p(eli(x - r * 0.3, y - r * 0.55, r * 0.2), 'branco', false);
  }
};
const galhoLuminoso: F = (d) => {
  d.p(eli(8, 30, 26, 8), 'sombra', false);
  d.l('M0 30q-4-24 4-36M2-2q-14-6-18-22M2 4q14-4 20-20M-10-12q-10 0-14-6', 'tinta', 8).l('M0 30q-4-24 4-36M2-2q-14-6-18-22M2 4q14-4 20-20M-10-12q-10 0-14-6', 'roxoS', 4.8);
  for (const [x, y, r] of [[-18, -28, 11], [6, -34, 14], [24, -20, 10], [-26, -20, 7]]) d.p(eli(x, y, r, r * 0.86), 'gema', 'tinta', 2).p(eli(x - r * 0.3, y - r * 0.3, r * 0.4, r * 0.3), 'gemaL', false);
};

// ---------- floresta morta e terra dos mortos ----------

const arvoreTorta = (v: number): F => (d) => {
  d.p(eli(6, 32, 22, 6), 'sombra', false);
  const tronco = v ? 'M-8 32q8-8 4-22q-6-14 6-26l-14-10 3-3 14 9 2-18 4 1-2 20 14-8 2 4-14 12q-8 8-2 18q6 14 2 23z' : 'M-6 32q10-10 0-24q-10-16-4-24l-16-6 2-4 16 5 2-17 4 0-1 19 12 6 10-12 3 3-10 15-9-4q-4 6 2 16q12 14 3 26z';
  d.p(tronco, 'couroS', 'tinta', 2.2);
  d.l(v ? 'M0 4q-4-10 2-18' : 'M0 22q4-10-2-18', 'escuro', 2.4).p(eli(v ? 1 : -2, v ? 14 : 12, 2.6, 4), 'escuro', false);
};
const toco: F = (d) => {
  d.p(eli(6, 26, 26, 8), 'sombra', false);
  d.p('M-18 26l3-22h28l4 22q-18 7-35 0z', 'couroS', 'tinta', 2.2).p(eli(-1, 4, 14, 5.4), 'madeira', 'tinta', 2).p(eli(-1, 4, 7, 2.6), undefined, 'madeiraS', 1.6);
  d.l('M-20 28l-10 4M18 26l12 6M-12 14l1 8', 'tinta', 2.6);
};
const lapide = (v: number): F => (d) => {
  d.p(eli(6, 24, 26, 8), 'sombra', false).p('M-26 26q22-10 52 0q-26 6-52 0z', 'terraS', false);
  if (v === 0) d.p('M-12 24V-6c0-18 26-18 26 0v30z', 'granito', 'tinta', 2.3).p('M3-19c8 1 11 7 11 13v30H6V-6z', 'granitoS', false).l('M-5-2h12M1-8v18', 'tinta', 2.6);
  else if (v === 1) d.p(pol(-4, 24, -4, -4, -15, -4, -15, -12, -4, -12, -4, -24, 6, -24, 6, -12, 17, -12, 17, -4, 6, -4, 6, 24), 'granito', 'tinta', 2.3).p(ret(1, -23, 4, 47), 'granitoS', false);
  else d.p('M-18 24l4-34 16-6 12 8-2 32z', 'granito', 'tinta', 2.3).p('M2-16l12 8-2 32H6z', 'granitoS', false).l('M-6-2l8 4-4 8', 'tinta', 1.8);
};
const ossinhos: F = (d) => {
  d.p(eli(-10, 14, 11, 9), 'osso', 'tinta', 2).p(eli(-14, 13, 2.6), 'escuro', false).p(eli(-6, 13, 2.6), 'escuro', false).l('M-13 21v4M-9 22v4M-5 21v4', 'tinta', 1.8);
  d.l('M6 24l24-12M10 8l18 20', 'tinta', 6.4).l('M6 24l24-12M10 8l18 20', 'osso', 3.4);
};
const nevoaVerde = (vira: number): F => (d) => {
  for (const [x, y, rx, ry, a] of [[0, 16, 46, 10, 0.3], [-18, 9, 24, 9, 0.24], [18, 8, 22, 10, 0.24]]) d.p(eli(x * vira, y, rx, ry), 'vivo', false, undefined, a * 0.6);
  d.l(`M${-40 * vira} 22q${18 * vira} -6 ${34 * vira} 0t${36 * vira} -2`, 'branco', 3, 0.35);
};

// ---------- cristais e vidro ----------

export const cristal = (d: Desenho, x: number, y: number, w: number, h: number, cor: 'gema' | 'roxo' | 'rosa', sombra: 'gemaS' | 'roxoS' | 'rosaS', incl = 0) => {
  const tx = x + incl;
  d.p(pol(x - w / 2, y, tx - w / 2, y - h * 0.72, tx, y - h, tx + w / 2, y - h * 0.72, x + w / 2, y), cor, 'tinta', 2.2);
  d.p(pol(tx, y - h, tx + w / 2, y - h * 0.72, x + w / 2, y, x + w * 0.05, y), sombra, false);
  d.l(traco(tx - w * 0.22, y - h * 0.68, x - w * 0.22, y - h * 0.1), 'branco', 2.2, 0.85);
};
const moitaDeCristal = (cor: 'gema' | 'roxo' | 'rosa', sombra: 'gemaS' | 'roxoS' | 'rosaS'): F => (d) => {
  d.p(eli(6, 30, 34, 9), 'sombra', false);
  cristal(d, -18, 28, 15, 38, cor, sombra, -8);
  cristal(d, 18, 30, 14, 30, cor, sombra, 9);
  cristal(d, 0, 30, 21, 62, cor, sombra, 1);
  cristal(d, 9, 32, 11, 22, cor, sombra, 3);
  d.parte({ t: 'brilho', x: -3, y: -16, r: 6 });
};
const placaDeVidro = (v: number): F => (d) => {
  const p = v === 0 ? [-40, 14, -8, -10, 26, -4, 40, 16, 4, 28] : v === 1 ? [-30, -2, 10, -16, 34, 8, 12, 22, -22, 24] : [-44, 8, -16, -4, 8, 2, 22, 22, -12, 26];
  d.p(pol(...p), 'gemaL', 'gema', 2.4, 0.7);
  d.l(traco(p[0] + 14, p[1], p[2] + 6, p[3] + 10) + traco(p[0] + 26, p[1] + 4, p[2] + 16, p[3] + 14), 'branco', 3, 0.95);
};
const estilhacos: F = (d) => {
  d.p(eli(10, 26, 38, 9), 'sombra', false);
  for (const [x, h, w, incl] of [[-22, 36, 17, -10], [2, 62, 20, 4], [24, 30, 15, 12], [-6, 20, 12, -2]]) {
    d.p(pol(x - w / 2, 24, x + incl, 24 - h, x + w / 2, 24), 'gemaL', 'tinta', 2).p(pol(x + incl, 24 - h, x + w / 2, 24, x + 1, 24), 'gema', false, undefined, 0.8);
    d.l(traco(x - w * 0.16, 22, x + incl * 0.7, 24 - h * 0.66), 'branco', 2);
  }
};

// ---------- subterrâneo ----------

const lagoLuminoso: F = (d) => {
  d.p('M-44 10q4-20 26-18t32-4q28 4 28 20t-34 20q-22 4-32-4q-22 0-20-14z', 'escuro', 'tinta', 2.2);
  d.p('M-36 10q4-13 20-12t26-3q22 3 21 14t-27 14q-18 3-26-3q-16 0-14-10z', 'vivoS', false).p('M-24 9q6-7 18-6t18-2q12 3 10 9t-18 7q-12 2-18-2q-12 0-10-6z', 'vivo', false, undefined, 0.85);
  d.l('M-12 8q8-4 16 0', 'gemaL', 2.6);
  d.parte({ t: 'brilho', x: 10, y: 6, r: 6 });
};
const fungosDeLuz = (v: number): F => (d) => {
  d.p(eli(2, 22, 34, 14), 'vivo', false, undefined, 0.16);
  for (const [x, y, r] of v ? [[-16, 16, 10], [4, 2, 14], [22, 20, 7]] : [[-6, 8, 13], [16, 18, 9]]) {
    d.l(traco(x, y, x + 2, y + r * 1.3), 'vivoS', 3.4);
    d.p(`M${x - r} ${y + 1}q0-${r * 1.2} ${r}-${r * 1.2}t${r} ${r * 1.2}z`, 'vivo', 'vivoS', 2.4);
    d.p(eli(x - r * 0.35, y - r * 0.5, r * 0.22), 'gemaL', false);
  }
  d.parte({ t: 'brilho', x: v ? 4 : -6, y: v ? -6 : 0, r: 5 });
};
const estalagmite: F = (d) => {
  d.p(eli(6, 30, 30, 7), 'sombra', false);
  for (const [x, h, w] of [[-16, 30, 18], [16, 22, 16], [0, 54, 24]]) {
    d.p(`M${x - w / 2} 30Q${x - w * 0.18} ${30 - h * 0.45} ${x} ${30 - h}Q${x + w * 0.18} ${30 - h * 0.45} ${x + w / 2} 30z`, 'granitoS', 'tinta', 2.2);
    d.p(`M${x} ${30 - h}Q${x + w * 0.18} ${30 - h * 0.45} ${x + w / 2} 30H${x + w * 0.08}z`, 'escuro', false);
    d.l(traco(x - w * 0.14, 30 - h * 0.5, x - w * 0.24, 25), 'granito', 2.4);
  }
};

// ---------- ilhas flutuantes ----------

/** a ilha voa: grama por cima, pedra em ponta por baixo e a sombra lá embaixo, separada */
export const ilha = (w: number, arvores: number, queda = false): F => (d) => {
  const m = w / 2;
  d.p(eli(6, 38, m * 0.66, 7), 'sombra', false);
  d.p(`M${-m} -8C${-m * 0.7} 4 ${-m * 0.45} 2 ${-m * 0.3} 14L${-m * 0.14} 10L0 28L${m * 0.14} 12L${m * 0.34} 16C${m * 0.45} 2 ${m * 0.75} 4 ${m} -8z`, 'rocha', 'tinta', 2.4);
  d.p(`M${m * 0.1} -8L0 28L${m * 0.14} 12L${m * 0.34} 16C${m * 0.45} 2 ${m * 0.75} 4 ${m} -8z`, 'rochaS', false);
  d.p(`M${-m} -8C${-m * 0.8} -22 ${m * 0.8} -22 ${m} -8C${m * 0.7} 0 ${-m * 0.7} 0 ${-m} -8z`, 'grama', 'tinta', 2.2);
  d.p(`M${m * 0.35} -18C${m * 0.75} -16 ${m} -12 ${m} -8C${m * 0.7} -3 ${m * 0.3} -2 0 -2C${m * 0.4} -6 ${m * 0.55} -12 ${m * 0.35} -18z`, 'gramaS', false);
  if (queda) d.l(`M${-m * 0.55} -5q-3 14 -1 30`, 'aguaL', 5).l(`M${-m * 0.55} -5q-3 14 -1 30`, 'branco', 1.8);
  for (let k = 0; k < arvores; k++) d.arvore(-m * 0.45 + k * m * 0.42, -10 - (k % 2) * 4, 7.6);
};
const nuvenzinha = (vira: number): F => (d) => {
  const x = (v: number) => v * vira;
  d.p(`M${x(-40)} 16C${x(-48)} 4 ${x(-28)} -2 ${x(-20)} 4C${x(-18)} -14 ${x(10)} -14 ${x(12)} 2C${x(24)} -6 ${x(44)} 6 ${x(36)} 16C${x(14)} 24 ${x(-18)} 24 ${x(-40)} 16z`, 'branco', false, undefined, 0.8);
  d.l(`M${x(-28)} 20q${x(26)} 6 ${x(52)} -2`, 'neveS', 3, 0.6);
};

// ---------- fadas ----------

export const florGigante = (petala: 'rosa' | 'gema' | 'ouro' | 'roxo', sombra: 'rosaS' | 'gemaS' | 'ouroS' | 'roxoS'): F => (d) => {
  d.p(eli(8, 32, 22, 6), 'sombra', false);
  d.l('M0 32q-6-22 2-38', 'tinta', 7).l('M0 32q-6-22 2-38', 'folha', 4);
  d.p('M-2 14q-18-12-26-2q12 12 26 2z', 'folha', 'tinta', 1.8).p('M0 22q16-12 24-4q-10 12-24 4z', 'folhaS', 'tinta', 1.8);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI / 2;
    d.p(eli(2 + Math.cos(a) * 14, -14 + Math.sin(a) * 12, 10.5, 9), i < 3 ? sombra : petala, 'tinta', 1.8);
  }
  d.p(eli(2, -14, 8.4, 7.4), 'fogoL', 'tinta', 2).p(eli(0, -16, 3, 2.4), 'branco', false);
  d.parte({ t: 'brilho', x: 2, y: -14, r: 4.6 });
};
const anelDeFadas: F = (d) => {
  d.p(eli(0, 8, 40, 24), 'vivo', false, undefined, 0.2);
  for (let i = 0; i < 9; i++) {
    const a = (i * Math.PI * 2) / 9, x = Math.cos(a) * 34, y = 8 + Math.sin(a) * 20;
    d.p(ret(x - 1.6, y, 3.2, 7), 'vela', 'tinta', 1.2).p(`M${x - 6.4} ${y + 1}q0-8 6.4-8t6.4 8z`, i % 2 ? 'vermelho' : 'rosa', 'tinta', 1.5);
  }
  d.parte({ t: 'brilho', x: 0, y: 6, r: 7 });
};

// ---------- terra mecânica ----------

/** roda dentada deitada no chão, meio enterrada */
export const engrenagem = (d: Desenho, x: number, y: number, r: number, cor: 'cobre' | 'ferro' | 'ouro', sombra: 'cobreS' | 'ferroS' | 'ouroS', dentes = 9) => {
  const roda = (dy: number) => {
    let p = '';
    for (let i = 0; i < dentes * 4; i++) {
      const a = (i * Math.PI) / (dentes * 2), rr = i % 4 < 2 ? r : r * 0.78;
      p += `${i ? 'L' : 'M'}${(x + Math.cos(a) * rr).toFixed(1)} ${(y + dy + Math.sin(a) * rr * 0.72).toFixed(1)}`;
    }
    return `${p}z`;
  };
  d.p(roda(r * 0.2), sombra, 'tinta', 2.2); // a espessura
  d.p(roda(0), cor, 'tinta', 2.2).p(eli(x, y, r * 0.34, r * 0.25), 'escuro', 'tinta', 2);
  d.l(`M${x - r * 0.52} ${y - r * 0.12}Q${x - r * 0.36} ${y - r * 0.44} ${x} ${y - r * 0.5}`, sombra, 2.6);
};
const engrenagens = (v: number): F => (d) => {
  d.p(eli(8, 22, 40, 13), 'sombra', false);
  if (v) engrenagem(d, 18, 14, 18, 'ferro', 'ferroS', 8);
  engrenagem(d, v ? -12 : -2, v ? 0 : 6, v ? 26 : 32, 'cobre', 'cobreS');
};
const canos: F = (d) => {
  d.p(eli(8, 30, 34, 8), 'sombra', false);
  const c = 'M-36 28V0q0-10 10-10h30q10 0 10-10v-16';
  d.l(c, 'tinta', 15).l(c, 'cobre', 10).l('M-33 26V2q0-8 8-8h30q12 0 12-12v-18', 'cobreS', 3.4);
  d.p(ret(-43, 20, 14, 8), 'ferro', 'tinta', 2).p(ret(7, -38, 14, 7), 'ferro', 'tinta', 2).p(eli(-12, -10, 8, 8), 'ferro', 'tinta', 2.2).l('M-12-18v16M-20-10h16', 'ouro', 2.6);
  d.p(ret(14, 6, 26, 24), 'ferroS', 'tinta', 2.2).p(eli(27, 17, 6), 'fogo', 'tinta', 1.8);
  d.parte({ t: 'fumaca', x: 15, y: -38 });
};
const chapa: F = (d) => {
  d.p('M-38 6l30-20 42 8-10 30-46 6z', 'ferro', 'tinta', 2.3).p('M-38 6l16 24 46-6 10-30-10 26-46 6z', 'ferroS', false);
  for (const [x, y] of [[-28, 6], [-7, -8], [22, -3], [16, 18], [-20, 22]]) d.p(eli(x, y, 2.4), 'granitoL', 'ferroS', 1.2);
  d.l('M-22 10l30-10M-10 18l26-8', 'ferroS', 2.2);
};

export const ENFEITES_DE_BIOMA: Record<string, readonly F[]> = {
  _tundra: [tufoTundra(0), tufoTundra(1), tufoTundra(2)],
  _neveSuja: [neveSuja(0), neveSuja(1)],
  _mesa: [mesaDeRocha(46, 52), mesaDeRocha(62, 40), mesaDeRocha(30, 60), mesaDeRocha(40, 36, true)],
  _fendaCanion: FENDAS.map(fendaDoCanion),
  _pedrasVermelhas: [pedrasVermelhas],
  _coral: [coralRamo('coral', 'coralS'), coralCerebro('rosa', 'rosaS'), coralRamo('rosa', 'rosaS'), coralCerebro('ouro', 'ouroS'), coralRamo('roxo', 'roxoS'), coralCerebro('vivoS', 'gemaS'), coralRamo('ouro', 'ouroS')],
  _alga: [alga(0), alga(1)],
  _cardume: [cardume],
  _ruinaFunda: [ruinaAfundada(0), ruinaAfundada(1)],
  _mangue: [mangue(0), mangue(1)],
  _outono: [copaDe('outono', 'outonoS', 'palha', 26), copaDe('outono', 'outonoS', 'palha', 21), copaDe('outono', 'outonoS', 'palha', 29), copaDe('folha', 'folhaS', 'folhaL', 20)],
  _folhasCaidas: [chaoDeFolhas('outono', 'outonoS'), chaoDeFolhas('outono', 'palha')],
  _cerejeira: [copaDe('rosa', 'rosaS', 'rosaL', 26), copaDe('rosa', 'rosaS', 'rosaL', 21), copaDe('rosa', 'rosaS', 'rosaL', 29)],
  _petalas: [chaoDeFolhas('rosa', 'rosa'), chaoDeFolhas('rosaL', 'rosa')],
  _bambu: [bambu(0), bambu(1), bambu(2)],
  _rachaSal: [rachaDeSal(0), rachaDeSal(1), rachaDeSal(2)],
  _sal: [montesDeSal],
  _espelho: [espelhoDeSal],
  _mineral: [mineral(0), mineral(1)],
  _geiser: [geiser(true), geiser(false), geiser(true)],
  _fonteTermal: [fonteTermal],
  _cogumeloGigante: [cogumeloGigante('gema', 'gemaS', 58, 62), cogumeloGigante('rosa', 'rosaS', 46, 54), cogumeloGigante('roxo', 'roxoS', 66, 50)],
  _cogumelinhos: [cogumelinhos('vivo'), cogumelinhos('rosa'), cogumelinhos('gema')],
  _arvoreLuz: [galhoLuminoso, copaDe('roxo', 'roxoS', 'vivo', 24)],
  _torta: [arvoreTorta(0), arvoreTorta(1)],
  _toco: [toco],
  _lapide: [lapide(0), lapide(1), lapide(2)],
  _ossinhos: [ossinhos],
  _nevoaVerde: [nevoaVerde(1), nevoaVerde(-1)],
  _cristal: [moitaDeCristal('gema', 'gemaS'), moitaDeCristal('roxo', 'roxoS'), moitaDeCristal('rosa', 'rosaS'), moitaDeCristal('gema', 'gemaS')],
  _vidro: [placaDeVidro(0), placaDeVidro(1), placaDeVidro(2)],
  _estilhacos: [estilhacos],
  _lagoLuz: [lagoLuminoso],
  _fungosLuz: [fungosDeLuz(0), fungosDeLuz(1)],
  _estalagmite: [estalagmite],
  _ilha: [ilha(76, 2), ilha(58, 1, true), ilha(84, 3), ilha(40, 1), ilha(30, 0)],
  _nuvenzinha: [nuvenzinha(1), nuvenzinha(-1)],
  _flor: [florGigante('rosa', 'rosaS'), florGigante('gema', 'gemaS'), florGigante('ouro', 'ouroS'), florGigante('roxo', 'roxoS')],
  _anelFadas: [anelDeFadas],
  _engrenagem: [engrenagens(0), engrenagens(1)],
  _canos: [canos],
  _chapa: [chapa],
};
