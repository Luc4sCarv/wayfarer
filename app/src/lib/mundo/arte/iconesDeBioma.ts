// Ícones próprios de cada bioma (etapa 4): de dois a quatro por terreno novo. Mesma régua dos outros ícones: contorno,
// volume, luz do noroeste e sombra no chão.
import { Desenho, eli, pol, ret, traco } from './formas';
import { cogumeloGigante, copaDe, cristal, engrenagem, florGigante, ilha } from './biomas';

type F = (d: Desenho) => void;

// ---------- tundra ----------

const rena: F = (d) => {
  d.sombra(2, 34, 30, 7);
  d.l('M-16 8v24M-6 10v22M12 10v22M22 8v24', 'tinta', 7).l('M-16 8v24M-6 10v22M12 10v22M22 8v24', 'couroS', 3.6);
  d.p('M-24 4c0-12 14-14 24-12s26 0 26 10s-12 16-28 14s-22-2-22-12z', 'couro').p('M26 2c0 12-12 16-28 14c-8-1-14-2-18-6c14 4 36 4 46-8z', 'couroS', false).p('M24-2l8-2-4 10z', 'branco', true, 1.6);
  d.p('M-18 4c-6-6-8-14-8-20l-12 4-4-8 12-8c10-4 18 4 16 14l-2 16z', 'couro').p('M-24-16c2 8 4 12 8 16l-2 8c-4-6-8-14-6-24z', 'branco', false);
  d.p(eli(-31, -23, 2), 'escuro', false).p(eli(-40, -16, 2.6), 'escuro', false);
  d.l('M-22-28c-2-8-10-10-10-18M-27-36l-9 0M-23-32l8-6M-18-27c4-10 14-10 16-20M-11-37l10 0M-9-40l-2-9', 'tinta', 6).l('M-22-28c-2-8-10-10-10-18M-27-36l-9 0M-23-32l8-6M-18-27c4-10 14-10 16-20M-11-37l10 0M-9-40l-2-9', 'osso', 2.8);
};
const iglu: F = (d) => {
  d.sombra(0, 30, 44, 9);
  d.p('M-36 30c0-32 16-48 36-48s36 16 36 48z', 'neve').p('M2-18c22 2 34 20 34 48H16c4-20-2-38-14-48z', 'neveS', false);
  d.l('M-34 16h70M-28 0h56M-16-12h32M-18 30V16M4 30V16M26 30V16M-8 16V0M16 16V0M-20 0l3-11M6 0v-12', 'neveS', 2);
  d.p('M-24 32V18c0-16 24-16 24 0v14z', 'neve').p('M-19 32V20c0-10 14-10 14 0v12z', 'escuro');
};

// ---------- cânion ----------

const arcoDePedra: F = (d) => {
  d.sombra(2, 32, 46);
  // duas colunas gastas pelo vento e a ponte de pedra fina por cima
  const fora = 'M-46 32c6-10 4-16 8-24c-4-8-2-16 2-20c-2-14 10-24 22-26c8-8 24-8 34-2c14 0 24 10 22 24c6 8 2 18-2 22c6 8 2 18 6 26H22c2-12-4-18-2-28c4-14-4-24-18-24s-20 10-18 22c4 8-4 18-2 30z';
  d.p(fora, 'reboco');
  d.p('M12-40c12 2 30 10 28 26c6 8 2 18-2 22c6 8 2 18 6 26H32c-2-14 6-20 0-28c6-14 0-36-20-46z', 'rebocoS', false);
  d.l('M-34-16q16 2 14-10M-42 8h22M-42 20l18 2M22-4l18-4M24 14h18M-14-34q14-6 30 0', 'tijolo', 4.4);
  d.p(fora, undefined);
  d.p('M-4 32l6-8 8 2 4 6zM-44 34l8-8 8 8z', 'rocha', true, 2);
};
const aldeiaNoPenhasco: F = (d) => {
  d.sombra(0, 33, 46);
  d.p('M-44 32l2-58 14-14 56 0 16 16v56z', 'reboco').p('M28-40l16 16v56H20l10-30z', 'rebocoS', false);
  d.p('M-34 14c2-30 14-40 34-40s32 10 34 40z', 'tijoloS');
  d.l('M-40-26h82M-42-14l14 2M30 0h12', 'tijolo', 4);
  for (const [x, y, w, h] of [[-22, 14, 16, 18], [-4, 14, 18, 26], [17, 14, 15, 16]]) {
    d.p(ret(x - w / 2, y - h, w, h), 'adobe').p(ret(x, y - h, w / 2, h), 'adobeS', false).p(ret(x - w / 2, y - h, w, h), undefined);
    d.p(ret(x - 2.6, y - 9, 5.2, 9), 'escuro', false).p(ret(x - 3, y - h + 4, 5, 5), 'escuro', false);
  }
  d.p(ret(-40, 14, 80, 6), 'palha').l('M-30 20v12M-10 20v12M14 20v12M32 20v12', 'madeira', 3).l('M22 32l8-18M28 32l8-18M24 27h7M26 22h7M28 17h7', 'madeiraS', 1.8);
};

// ---------- recife ----------

const coral = (v: number): F => (d) => {
  d.sombra(0, 30, 40, 9);
  const ramo = (c: string, cor: 'coral' | 'rosa' | 'roxo', s: 'coralS' | 'rosaS' | 'roxoS') => d.l(c, 'tinta', 15).l(c, s, 11).l(c, cor, 6.5);
  if (v === 0) {
    ramo('M20 28V4q-2-16 14-22M20 8q16-2 18-10M20 0q-10-6-8-18', 'rosa', 'rosaS');
    ramo('M-10 30V6M-10 14q-18-2-22-28M-10 8q-6-22 4-46M-10 0q14-6 16-24M-25-6q-8-2-13-10', 'coral', 'coralS');
  } else {
    ramo('M-22 28V10q-12-8-12-24M-22 12q10-8 8-22', 'roxo', 'roxoS');
    d.p('M-12 30c-4-30 10-46 26-46s30 16 26 46z', 'ouro').p('M22-14c14 6 22 22 18 44H24c8-16 8-32-2-44z', 'ouroS', false);
    d.l('M-2 22q-4-14 8-20t4-16M14 28q10-10 2-22t8-20M28 26q10-8 2-20', 'ouroS', 4);
  }
  d.p('M-34 34q10-12 30-8t38 8z', 'areia').parte({ t: 'brilho', x: -12, y: -30, r: 5 });
};
const tartaruga: F = (d) => {
  d.p(eli(4, 30, 36, 7), 'sombra', false);
  d.p('M-30 2c-12-6-20-2-18 8c6 0 12-2 18 2zM22 4c10-10 22-8 22 0c-6 0-12 4-18 10zM-20 14c-4 8-12 12-18 10c2-8 8-14 14-14zM18 14c6 8 14 10 18 8c-2-8-8-12-16-12z', 'folhaL', true, 2);
  d.p('M-28 10c0-28 14-36 28-36s28 10 26 36c-16 10-40 10-54 0z', 'folhaS').p('M-22 8c0-22 10-29 22-29s21 8 20 29c-14 6-30 6-42 0z', 'jade', false);
  d.l('M-10-18l-6 14 10 12h14l10-12-6-14-11-4zM-16-4l-8-2M18-4l7-3M-6 8l-4 6M8 8l4 6', 'jadeS', 2.4);
  d.p(eli(-1, -33, 9, 8), 'folhaL').p(eli(-5, -35, 2), 'escuro', false).p(eli(3, -35, 2), 'escuro', false);
};

// ---------- manguezal ----------

const palafita: F = (d) => {
  d.p(eli(2, 30, 46, 12), 'agua', false).l('M-36 34h24M10 30h28', 'aguaL', 2.6);
  d.l('M-24 4v28M-8 8v28M10 8v28M26 4v28M-24 14l16 14M10 14l16 14', 'tinta', 7).l('M-24 4v28M-8 8v28M10 8v28M26 4v28M-24 14l16 14M10 14l16 14', 'madeira', 3.6);
  d.p(ret(-34, 0, 68, 9), 'madeira').p(ret(-34, 5, 68, 4), 'madeiraS', false);
  d.p(ret(-24, -22, 44, 22), 'palha').p(ret(2, -22, 18, 22), 'palhaS', false).p(ret(-24, -22, 44, 22), undefined);
  d.p(ret(-14, -16, 11, 16), 'escuro').p(ret(5, -16, 10, 8), 'luz');
  d.p('M-36-18l20-24h28l22 24z', 'telha').p('M12-42l22 24H14z', 'telhaS').l('M-26-24h50M-19-32h36', 'telhaS', 2);
};
const jacare: F = (d) => {
  d.p(eli(0, 18, 48, 15), 'agua', false).l('M-40 26h20M18 30h22M24 8h18', 'aguaL', 2.6);
  d.p('M-46 4c0-8 8-10 16-8l10 2 4-10 12 0 4 8c12-4 26-2 32 6l14 12-18-2c-8 8-24 10-36 6l-22-2c-10 0-16-4-16-12z', 'folhaS');
  d.p('M-46 4c0-8 8-10 16-8l10 2 4-10 12 0 4 8c12-4 26-2 32 6c-18-4-34 2-52 4c-12 2-22 4-26-2z', 'folha', false);
  d.l('M-2-10l5-8 5 8M9-6l6-8 4 9M20-4l6-6 3 8M30 0l6-5 2 8', 'tinta', 2.4).p(eli(-14, -10, 5), 'folha').p(eli(-14, -11, 2.4), 'ouro', false).p(eli(-14, -11, 1), 'escuro', false);
  d.p(pol(-44, 7, -22, 9, -24, 14, -40, 12), 'sangue').l('M-42 7l3 4 3-4 3 4 3-4 3 4 3-4 3 4', 'branco', 1.6).p(eli(-41, -2, 1.6), 'escuro', false);
};

// ---------- outono ----------

const arvoreDeOutono = (v: number): F => (d) => {
  d.sombra(0, 32, 38, 8);
  if (v === 0) {
    copaDe('outono', 'outonoS', 'palha', 34)(d);
  } else {
    d.arvore(-20, 28, 17);
    d.p(ret(8, 2, 6, 30), 'tronco');
    d.p('M-8 4c-10-8-4-24 8-20c-2-16 22-24 28-8c14-4 22 14 10 22c2 12-18 18-24 8c-8 8-24 8-22-2z', 'outono').p('M36-4c2 12-18 18-24 8c-6 6-16 8-20 2c16 4 34 0 44-10z', 'outonoS', false).p(eli(6, -14, 9, 7), 'palha', false);
  }
  for (const [x, y, c] of [[-28, 32, 'outono'], [-10, 36, 'outonoS'], [24, 34, 'outono'], [36, 30, 'outonoS']] as const) d.p(eli(x, y, 4.6, 2.8), c, false);
};
const espantalho: F = (d) => {
  d.sombra(0, 34, 26, 6);
  d.l('M0-14v48M-32-6h64', 'tinta', 8).l('M0-14v48M-32-6h64', 'madeira', 4.4);
  d.p('M-12-12h24l4 30-8-3-4 5-6-4-6 4-6-3z', 'telha').p('M4-12h8l4 30-8-3-4 3z', 'telhaS', false);
  d.p(pol(-30, -11, -12, -12, -12, -1, -30, -1), 'telha').p(pol(12, -12, 30, -11, 30, -1, 12, -1), 'telhaS');
  d.l('M-32-6l-8-4M-32-4l-9 2M-32-2l-6 6M32-6l8-4M32-4l9 2M32-2l6 6M-6 19l-2 8M2 17l2 9', 'palhaS', 2.6);
  d.p(eli(0, -23, 11, 11), 'palha').p(eli(-4, -25, 2), 'escuro', false).p(eli(5, -25, 2), 'escuro', false).l('M-5-18q5 3 10 0', 'tinta', 1.8);
  d.p('M-20-30h40l-8-4c0-18-24-18-24 0z', 'couro').p('M-12-32h24v-4h-24z', 'couroS', false);
  d.p('M18-12c6-4 12-2 14 2l6 0-5 4c-2 4-12 4-15-6z', 'escuro');
};

// ---------- cerejeiras ----------

const cerejeira = (v: number): F => (d) => {
  d.sombra(0, 32, 40, 9);
  if (v === 0) copaDe('rosa', 'rosaS', 'rosaL', 34)(d);
  else {
    d.l('M-4 32q2-24-16-36M-2 18q4-16 24-22M-10 4q6-12 2-22', 'tinta', 11).l('M-4 32q2-24-16-36M-2 18q4-16 24-22M-10 4q6-12 2-22', 'tronco', 6.6);
    for (const [x, y, r] of [[-24, -10, 15], [-8, -24, 17], [22, -10, 15], [8, -16, 12]]) d.p(eli(x, y, r, r * 0.8), 'rosa', true, 2).p(eli(x - r * 0.3, y - r * 0.3, r * 0.45, r * 0.32), 'rosaL', false);
  }
  for (const [x, y] of [[-30, 26], [-20, 36], [20, 30], [34, 36], [12, 38]]) d.p(eli(x, y, 3.4, 2.2), 'rosa', false);
};
const torii: F = (d) => {
  d.sombra(0, 33, 40, 7);
  d.p(pol(-28, 32, -24, -22, -16, -22, -18, 32), 'laca').p(pol(28, 32, 24, -22, 16, -22, 18, 32), 'lacaS');
  d.p(ret(-30, -10, 60, 7), 'laca');
  d.p('M-44-34q44 10 88 0l-4 12q-40 7-80 0z', 'laca').p('M-46-38q46 11 92 0v6q-46 11-92 0z', 'ardosiaS');
  d.p(ret(-4, -22, 8, 12), 'ouro');
  d.p(ret(-33, 28, 18, 7), 'granito').p(ret(15, 28, 18, 7), 'granitoS');
};

// ---------- bambuzal ----------

const moitaDeBambu = (v: number): F => (d) => {
  d.sombra(0, 32, 36, 9);
  const canas: [number, number, number][] = v === 0 ? [[-22, 58, -6], [-6, 74, -1], [10, 62, 4], [24, 44, 9]] : [[-14, 72, -4], [4, 56, 2], [20, 70, 6]];
  for (const [x, h, incl] of canas) {
    const topo = 32 - h;
    d.l(traco(x, 32, x + incl, topo), 'tinta', 11).l(traco(x, 32, x + incl, topo), 'folhaL', 7).l(traco(x + 2.2, 31, x + incl + 2.2, topo), 'folha', 2.4);
    for (let n = 1; n < 4; n++) d.l(traco(x + (incl * n) / 4 - 5, 32 - (h * n) / 4, x + (incl * n) / 4 + 5, 32 - (h * n) / 4), 'tinta', 2.2);
    for (const [dx, dy] of [[-18, -2], [17, -6], [-10, -14]]) d.p(`M${x + incl} ${topo + 3}q${dx * 0.55} ${dy - 7} ${dx} ${dy + 3}q${-dx * 0.55} 4 ${-dx} ${-dy - 3}z`, dx < 0 ? 'folha' : 'folhaS', true, 1.5);
  }
  d.p('M-34 34q10-10 34-6t34 6z', 'grama');
};
const pagode: F = (d) => {
  d.sombra(0, 33, 40, 8);
  d.p(ret(-28, 26, 56, 8), 'granito').p(ret(4, 26, 24, 8), 'granitoS', false);
  for (const [y, w] of [[26, 36], [6, 28], [-14, 20]]) {
    d.p(ret(-w / 2, y - 16, w, 16), 'parede').p(ret(2, y - 16, w / 2 - 2, 16), 'paredeS', false).p(ret(-4, y - 11, 8, 11), 'madeiraS');
    d.p(`M${-w / 2 - 14} ${y - 13}q10-2 14-10h${w}q4 8 14 10q-${w / 2 + 14} 6-${w + 28} 0z`, 'telha').p(`M0 ${y - 23}h${w / 2}q4 8 14 10q-8 3-20 3z`, 'telhaS', false);
  }
  d.l('M0-37v-12', 'tinta', 3).p(eli(0, -43, 3.6), 'ouro').p(eli(0, -50, 2.4), 'ouro');
};

// ---------- salar ----------

const flamingo: F = (d) => {
  d.p(eli(2, 32, 34, 8), 'aguaL', false).l('M-20 34h14M10 36h16', 'branco', 2);
  d.l('M2 6l4 14-4 12M12 6l-2 26', 'tinta', 5).l('M2 6l4 14-4 12M12 6l-2 26', 'rosaS', 2.4);
  d.p('M-12-2c4-12 22-14 30-6l16 6-14 4c-2 8-12 12-22 10s-12-8-10-14z', 'rosa').p('M22-4l12 2-14 4c-2 6-10 10-18 10c10-4 16-8 20-16z', 'rosaS', false);
  const pescoco = 'M-8 0c-14-6-4-18-4-28c0-10-14-12-16-2';
  d.l(pescoco, 'tinta', 10).l(pescoco, 'rosa', 6);
  d.p(eli(-27, -30, 7, 6), 'rosa').p('M-33-30q-8 2-8 12q6-2 8-6z', 'branco').p('M-41-20q1-4 3-6l3 3q-2 3-6 3z', 'escuro', false).p(eli(-28, -32, 1.5), 'escuro', false);
};
const montesDeSalIcone: F = (d) => {
  d.sombra(0, 30, 46, 9);
  for (const [x, y, w, h] of [[14, 14, 34, 34], [-20, 30, 50, 46], [22, 32, 40, 34]]) {
    d.p(pol(x - w / 2, y, x - 2, y - h, x + 2, y - h, x + w / 2, y), 'branco').p(pol(x, y - h, x + 2, y - h, x + w / 2, y, x + w * 0.08, y), 'neveS', false);
  }
  d.l('M38 30l8-36', 'madeira', 3.4).p(pol(42, -6, 52, -4, 50, 6, 43, 4), 'ferro');
};

// ---------- gêiseres ----------

const geiserIcone: F = (d) => {
  d.p(eli(0, 26, 46, 14), 'ouro', true, 2).p(eli(0, 24, 34, 10), 'outono', false).p(eli(0, 22, 23, 7), 'gema');
  d.p('M-9 22c-2-18-7-28-15-38c10 4 8-14 17-18c2 9 11 6 14-2c4 10 13 4 15 17c-10 5-11 22-13 41z', 'neve', 'gemaS', 2.4);
  d.p('M2-32c6 4 14-2 22 13c-10 5-11 22-13 41H2c6-18 7-36 0-54z', 'neveS', false);
  d.p(eli(-30, -8, 3), 'gemaL').p(eli(28, -30, 2.6), 'gemaL').p(eli(30, -2, 3.4), 'gemaL').p(eli(-20, -34, 2.4), 'gemaL');
  d.parte({ t: 'fumaca', x: 0, y: -34 });
};
const fonteTermalIcone: F = (d) => {
  d.p(eli(0, 10, 46, 28), 'ouro', true, 2.2).p(eli(0, 10, 37, 21), 'outono', false).p(eli(-1, 9, 29, 16), 'vivoS', false).p(eli(-2, 8, 18, 10), 'gemaS', false);
  d.l('M-22 2q10-8 24-5', 'gemaL', 3.4);
  d.p('M-44 22q4-12 14-8t6 12zM26 30q2-14 14-10t4 10z', 'rocha', true, 2).parte({ t: 'fumaca', x: -8, y: 4 }).parte({ t: 'fumaca', x: 14, y: 10 });
};

// ---------- encantada ----------

const cogumeloIcone = (v: number): F => (d) => {
  if (v === 0) cogumeloGigante('gema', 'gemaS', 56, 76)(d);
  else if (v === 1) cogumeloGigante('rosa', 'rosaS', 44, 68)(d);
  else {
    cogumeloGigante('roxo', 'roxoS', 58, 56)(d);
    d.p('M22 34v-18h8v18z', 'vela').p('M12 18q2-18 14-18t14 18z', 'gema').p(eli(22, 10, 3), 'vivo', false);
    d.p('M-30 34v-10h6v10z', 'vela').p('M-38 26q1-12 11-12t11 12z', 'rosa');
  }
};
const arvoreFalante: F = (d) => {
  d.sombra(0, 34, 38, 8);
  d.p('M-18 34q10-10 8-26q-2-14-10-18h40q-8 6-8 18q0 14 12 26l-14-3-8 6-8-6z', 'tronco').p('M12-10q-8 6-8 18q0 14 12 26l-12-3c-4-14-2-28 0-41z', 'madeiraS', false);
  d.l('M-20-10q-14 0-18-10M20-10q14 0 16-12', 'tinta', 8).l('M-20-10q-14 0-18-10M20-10q14 0 16-12', 'tronco', 4.4);
  d.p('M-34-14c-14-6-10-24 6-22c-2-14 20-20 28-8c10-12 32-4 28 10c16 0 16 22 0 24c-8 6-16 2-18-2c-8 4-18 4-22 0c-6 6-18 6-22-2z', 'jade').p('M28-20c16 0 16 22 0 24c-8 6-16 2-18-2c16-2 24-10 18-22z', 'jadeS', false).p(eli(-14, -32, 10, 7), 'folhaL', false);
  d.p(eli(-7, 4, 4, 5), 'escuro', false).p(eli(8, 4, 4, 5), 'escuro', false).p(eli(-8, 3, 1.6), 'vivo', false).p(eli(7, 3, 1.6), 'vivo', false);
  d.p('M-6 18q7-6 13 0q-6 9-13 0z', 'escuro').l('M-13-2l10 2M14-2L5 0', 'tinta', 2.6);
  d.parte({ t: 'brilho', x: -28, y: 6, r: 4 }).parte({ t: 'brilho', x: 30, y: 14, r: 4 });
};

// ---------- floresta morta ----------

const arvoreRetorcida = (v: number): F => (d) => {
  d.sombra(0, 34, 30, 7);
  const t = v === 0
    ? 'M-14 34q14-10 4-30q-12-18-6-26l-20-8 2-6 22 8 0-20 6 0 2 24 14 8 8-16 14-2 0 6-10 2-10 18q-6 8 2 18q8 12 14 22l-14-6-6 8z'
    : 'M-10 34q4-16-10-28q-18-16-8-36l-10-8 4-5 12 10q8-14 26-8l-2 6q-14-2-18 8q-4 12 8 18l8-12 18-4 2-10 6 2-3 14-19 6q-10 14 2 24q8 10 8 23l-12-4z';
  d.p(t, 'couroS', true, 2.4);
  d.l(v ? 'M-14-6q6 8 8 20M-22-20q0 8 4 12' : 'M0 24q8-14-4-28', 'escuro', 3);
  d.p(eli(v ? -4 : -2, v ? 8 : 2, 4, 6), 'escuro', false);
  // uma coruja no oco, ou uma corda velha balançando
  if (v === 0) d.p(eli(-4.4, 1, 1.5), 'ouro', false).p(eli(-0.4, 1, 1.5), 'ouro', false);
  else d.l('M14-18v12', 'tinta', 1.6).p(eli(14, -3, 4), 'escuro');
};
const cabanaDeBruxa: F = (d) => {
  d.sombra(0, 33, 42, 8);
  d.l('M-18 10l-8 24M-18 10l4 24M18 10l8 24M18 10l-4 24', 'tinta', 7).l('M-18 10l-8 24M-18 10l4 24M18 10l8 24M18 10l-4 24', 'couro', 3.6);
  d.p('M-26-14l4 28 46-4-2-26z', 'madeira').p('M4-15l18-1 2 26-18 2z', 'madeiraS', false);
  d.p(ret(-16, -6, 13, 19), 'escuro').p(eli(12, -2, 7), 'vivo').l('M12-9v14M5-2h14', 'tinta', 1.6);
  d.p('M-38-10q18-12 24-30q4-10 16-14q-4 8 0 10q6 16 34 30q-20-6-38 0q-20-4-36 4z', 'telhaS').p('M2-54q-4 8 0 10q6 16 34 30q-14-4-26-2q2-20-8-38z', 'telha', false);
  d.p(ret(18, -36, 9, 14), 'pedra').parte({ t: 'fumaca', x: 22, y: -38 });
  d.p('M26 34c-2-12 18-12 18-2c0 4-6 6-18 2z', 'ferro').p(eli(35, 24, 8, 2.6), 'vivo');
};

// ---------- terra dos mortos ----------

const tumulo = (v: number): F => (d) => {
  d.sombra(0, 30, 42, 9);
  d.p('M-42 34q16-18 44-16t40 16q-42 10-84 0z', 'terraS');
  if (v === 0) {
    d.p('M-22 28v-44c0-28 40-28 40 0v44z', 'granito').p('M0-36c14 2 18 12 18 20v44H6v-52z', 'granitoS', false);
    d.l('M-2-26v26M-12-18h20', 'tinta', 4.4).l('M-14 8h24M-14 16h18', 'granitoS', 2.6);
  } else {
    d.p(pol(-8, 28, -8, -14, -24, -14, -24, -26, -8, -26, -8, -44, 6, -44, 6, -26, 22, -26, 22, -14, 6, -14, 6, 28), 'granito');
    d.p(pol(1, -43, 6, -44, 6, -26, 22, -26, 22, -14, 6, -14, 6, 28, 1, 28), 'granitoS', false);
    d.p(eli(-1, -20, 7), 'granitoL').p('M16 16l18-10 4 22-18 6z', 'granitoS');
  }
  d.p(eli(-32, 32, 8, 3), 'vivo', false, undefined, 0.5).p(eli(30, 36, 10, 3), 'vivo', false, undefined, 0.45);
};
const maoDaCova: F = (d) => {
  d.p(eli(0, 26, 44, 13), 'terraS', true, 2).p(eli(0, 25, 24, 7), 'escuro', false);
  const dedos = 'M0 24V2M0 4L-20-14l-4-12M-2 2L-9-22l1-14M1 2L4-24l2-14M3 3L15-18l5-12M2 16L18 2l12-2';
  d.l(dedos, 'tinta', 10).l(dedos, 'osso', 6).l('M-20-14h.1M-9-22h.1M4-24h.1M15-18h.1M18 2h.1', 'ossoS', 7);
  d.p('M-30 30q8-12 18-4t18-2q8-8 16 6q-24 10-52 0z', 'terra', true, 2);
};

// ---------- cristais ----------

const cristalGigante = (v: number): F => (d) => {
  d.sombra(0, 32, 44, 10);
  if (v === 0) {
    cristal(d, -22, 30, 22, 46, 'gema', 'gemaS', -14);
    cristal(d, 24, 30, 20, 40, 'gema', 'gemaS', 14);
    cristal(d, 0, 32, 30, 82, 'gema', 'gemaS', 2);
    cristal(d, 13, 34, 16, 28, 'gema', 'gemaS', 6);
  } else {
    cristal(d, 18, 30, 22, 58, 'roxo', 'roxoS', 12);
    cristal(d, -12, 32, 28, 72, 'rosa', 'rosaS', -10);
    cristal(d, -30, 32, 14, 30, 'roxo', 'roxoS', -10);
    cristal(d, 8, 34, 18, 34, 'roxo', 'roxoS', 2);
  }
  d.p('M-34 36q8-10 22-6t26-2q12 0 20 8q-34 8-68 0z', 'rocha', true, 2).parte({ t: 'brilho', x: -6, y: -34, r: 7 });
};
const golem: F = (d) => {
  d.sombra(0, 34, 34, 8);
  d.p(pol(-20, 34, -22, 12, -10, 8, -6, 34), 'gemaS').p(pol(6, 34, 10, 8, 22, 12, 20, 34), 'gemaS');
  d.p(pol(-24, -18, -8, -28, 18, -24, 26, -4, 14, 14, -12, 14, -28, 0), 'gema').p(pol(2, -26, 18, -24, 26, -4, 14, 14, 0, 14, 10, -6), 'gemaS', false);
  d.p(pol(-26, -18, -44, -2, -40, 18, -30, 20, -28, 2, -20, -6), 'gema').p(pol(26, -18, 44, -2, 40, 20, 30, 22, 28, 2, 18, -8), 'gemaS');
  d.p(pol(-8, -28, -10, -42, 0, -48, 10, -42, 8, -26), 'gemaL').p(eli(-4, -37, 2.2), 'magia', false).p(eli(4, -37, 2.2), 'magia', false);
  cristal(d, -18, -18, 10, 22, 'roxo', 'roxoS', -8);
  cristal(d, 20, -18, 9, 18, 'roxo', 'roxoS', 8);
  d.p(pol(-6, -12, 2, -18, 8, -10, 0, 0), 'gemaL').parte({ t: 'brilho', x: 1, y: -10, r: 6 });
};

// ---------- ilhas flutuantes ----------

const ilhaIcone = (v: number): F => (d) => {
  if (v === 0) ilha(86, 3, true)(d);
  else {
    ilha(72, 0)(d);
    d.torre(-10, -12, 14, 30, 'cone', true).casa(14, -10, 20, 22);
  }
};
const navioVoador: F = (d) => {
  d.p(eli(6, 40, 26, 6), 'sombra', false);
  d.p('M-30-24C-30-48 30-48 32-24C30-6-28-6-30-24z', 'palha').p('M14-41c22 8 24 30 4 36c8-10 8-26-4-36z', 'palhaS', false).l('M-8-41q-8 16 0 33M10-42q8 16 0 34M-30-24h62', 'palhaS', 2.2);
  d.l('M-22-12l4 16M22-12l-4 16M0-8v12', 'tinta', 1.8);
  d.p('M-36 2h70l-10 18q-24 8-48 0z', 'madeira').p('M34 2l-10 18q-12 4-24 4q18-6 22-22z', 'madeiraS', false).l('M-34 8h62', 'ouro', 2.4);
  for (const x of [-18, -4, 10]) d.p(eli(x, 14, 2.6), 'luz');
  d.p('M-36 4l-12-8v18l12-4z', 'telha').p('M-14 20q-8 10-20 10q4-6 6-12z', 'telhaS').p('M10 22q8 10 20 8q-4-6-8-12z', 'telhaS');
  d.l('M0-42v-8', 'tinta', 2).parte({ t: 'bandeira', x: 0, y: -50, l: 16 });
};

// ---------- deserto de vidro ----------

const pinaculoDeVidro = (v: number): F => (d) => {
  d.sombra(0, 32, 44, 10);
  d.p('M-42 30q12-12 32-8t30-4q18 0 24 12q-40 12-86 0z', 'gemaL', 'gema', 2.4);
  const lasca = (x: number, w: number, h: number, incl: number) => {
    d.p(pol(x - w / 2, 28, x + incl - w * 0.1, 28 - h * 0.62, x + incl, 28 - h, x + incl + w * 0.18, 28 - h * 0.55, x + w / 2, 28), 'gemaL');
    d.p(pol(x + incl, 28 - h, x + incl + w * 0.18, 28 - h * 0.55, x + w / 2, 28, x + w * 0.08, 28), 'gema', false);
    d.l(traco(x - w * 0.2, 22, x + incl * 0.7 - w * 0.06, 28 - h * 0.6), 'branco', 2.8);
  };
  if (v === 0) {
    lasca(-24, 20, 40, -10);
    lasca(22, 22, 48, 12);
    lasca(0, 30, 78, 3);
  } else {
    // uma onda de areia que o fogo congelou em vidro
    d.p('M-38 30C-30 4-22-28 8-38c22-6 36 10 28 24c-4-10-16-14-22-4c-8 12 2 32 26 48z', 'gemaL');
    d.p('M36-14c-4-10-16-14-22-4c-8 12 2 32 26 48H12C-2 12-6-12 8-38c22-6 36 10 28 24z', 'gema', false);
    d.l('M-28 24C-20 0-12-18 2-27M-14 26C-10 8-6-4 0-12', 'branco', 3.2);
    d.p('M-38 30C-30 4-22-28 8-38c22-6 36 10 28 24c-4-10-16-14-22-4c-8 12 2 32 26 48', undefined);
    lasca(-34, 14, 30, -6);
  }
  d.parte({ t: 'brilho', x: v ? -10 : 2, y: v ? -30 : -40, r: 7 });
};

/** o que o fogo pegou em pé e ficou guardado dentro do vidro */
const ruinaVitrificada: F = (d) => {
  d.sombra(0, 30, 46, 10);
  d.p('M-42 30q6-14 22-10t24-6q24-2 36 16q-40 12-82 0z', 'areia', true, 2);
  d.p(pol(-22, 22, -22, -14, -17, -20, -13, -13, -10, -16, -10, 22), 'granito').p(pol(2, 22, 2, -30, 14, -30, 14, 22), 'granito').p(ret(9, -30, 5, 52), 'granitoS', false).p(ret(0, -37, 16, 7), 'granito');
  const redoma = 'M-34 22C-40-16-18-44 2-44s40 26 32 66q-32 10-68 0z';
  d.p(redoma, 'gemaL', 'gema', 3, 0.45);
  d.l('M-24 8C-28-14-18-30-6-35M-26 18v-3', 'branco', 4.4);
  d.l('M12-42l-6 14 8 8M30-8l-12 6 2 10', 'gema', 2.2);
  d.parte({ t: 'brilho', x: -16, y: -26, r: 6 });
};

// ---------- subterrâneo ----------

const fungoLuminoso = (v: number): F => (d) => {
  d.p(eli(0, 26, 46, 16), 'escuro', false).p(eli(0, 24, 34, 11), 'vivo', false, undefined, 0.3);
  for (const [x, y, r] of v ? [[-20, 8, 16], [14, -16, 24], [26, 18, 11], [-4, 20, 9]] : [[-12, -10, 23], [18, 4, 17], [-28, 16, 10]]) {
    d.l(traco(x - 1, y, x + 2, 28), 'tinta', 9).l(traco(x - 1, y, x + 2, 28), 'vivoS', 5.4);
    d.p(`M${x - r} ${y + 3}q0-${r * 1.2} ${r}-${r * 1.2}t${r} ${r * 1.2}q-${r} 6-${r * 2} 0z`, 'vivo', true, 2.2).p(eli(x - r * 0.35, y - r * 0.45, r * 0.24, r * 0.16), 'gemaL', false);
  }
  d.parte({ t: 'brilho', x: v ? 14 : -12, y: v ? -24 : -18, r: 6 });
};
const cidadeSubterranea: F = (d) => {
  d.sombra(0, 34, 46, 8);
  d.p('M-48 34V-10C-44-52 44-52 48-10v44z', 'rocha').p('M14-40c22 6 34 18 34 30v44H34c4-30-2-58-20-74z', 'rochaS', false);
  d.p('M-38 34V-4C-32-38 32-38 38-4v38z', 'escuro');
  d.p('M-30-22l6 14 5-16zM-2-30l5 18 6-18zM22-24l4 13 6-10z', 'rochaS', true, 1.4);
  for (const [x, w, h] of [[-23, 17, 24], [-4, 16, 36], [15, 18, 20]]) {
    d.p(ret(x - w / 2, 34 - h, w, h), 'granitoS').p(pol(x - w / 2 - 2, 34 - h, x, 34 - h - 10, x + w / 2 + 2, 34 - h), 'ardosia');
    for (let y = 34 - h + 6; y < 28; y += 10) d.p(ret(x - 3, y, 5, 5), 'luz', false).p(ret(x - 3, y, 5, 5), 'fogoL', false);
  }
  d.p(eli(-33, 28, 5, 3.4), 'vivo').p(eli(33, 29, 4.6, 3.2), 'vivo').parte({ t: 'brilho', x: -33, y: 26, r: 5 }).parte({ t: 'brilho', x: 33, y: 27, r: 5 });
};

// ---------- fundo do mar ----------

const temploSubmerso: F = (d) => {
  d.p(eli(0, 26, 48, 16), 'agua', false).p(eli(4, 28, 36, 10), 'gemaS', false);
  d.p(ret(-36, 20, 72, 9), 'gema').p(ret(4, 20, 32, 9), 'gemaS', false);
  for (const [x, h] of [[-27, 38], [-10, 38], [8, 22], [26, 38]]) {
    d.p(ret(x - 5, 20 - h, 10, h), 'gema').p(ret(x + 1, 20 - h, 4, h), 'gemaS', false).p(ret(x - 7, 20 - h - 4, 14, 5), 'gemaL');
    if (h < 30) d.p(pol(x - 7, -6, x - 2, -12, x + 1, -7, x + 7, -10, x + 7, -2, x - 7, -2), 'gema');
  }
  d.p('M-36-22L-9-42L18-22z', 'gema').p('M-9-42L18-22H-2z', 'gemaS', false).p(eli(-9, -29, 4), 'ouro');
  d.l('M-44 28q-6-12 2-20t0-18M42 28q8-10 0-20t4-16', 'folha', 4.6).p(eli(16, -34, 3), 'gemaL').p(eli(22, -44, 2), 'gemaL').p(eli(30, -30, 2.4), 'gemaL');
};
const conchaGigante: F = (d) => {
  d.p(eli(0, 28, 46, 12), 'agua', false).p(eli(4, 30, 34, 8), 'sombra', false);
  d.p('M-36 8C-46-30-16-44 0-44s46 14 36 52z', 'rosa').p('M14-40c24 8 30 26 22 48H18c10-16 10-34-4-48z', 'rosaS', false);
  d.l('M-2 8V-40M-14 8l-12-42M10 8l12-42M-26 8l-14-26M22 8l16-26', 'rosaS', 2.6);
  d.p('M-36 8q36 12 72 0c0 16-16 24-36 24s-36-8-36-24z', 'roxo').p('M36 8c0 16-16 24-36 24q22-8 24-20z', 'roxoS', false);
  d.p(eli(0, 8, 33, 8), 'rosaL').p(eli(0, 4, 10, 10), 'branco').p(eli(-3, 1, 3.4), 'gemaL', false).parte({ t: 'brilho', x: 0, y: 2, r: 6 });
};

// ---------- fadas ----------

const casaDeFada: F = (d) => {
  d.sombra(0, 33, 40, 8);
  d.p('M-18 32q-6-22 4-34h28q10 12 4 34z', 'vela').p('M6-2h8q10 12 4 34H8q8-18-2-34z', 'velaS', false);
  d.p('M-6 32V18c0-14 16-14 16 0v14z', 'madeira').p(eli(6, 22, 1.8), 'ouro', false).p(eli(-11, 10, 5.4), 'luz').l('M-11 5v10M-16 10h10', 'tinta', 1.4).p(eli(-11, 10, 4), 'fogoL', false, undefined, 0.6);
  d.p('M-42 4C-40-26-20-44 0-44s40 18 42 48q-42 10-84 0z', 'telha').p('M6-44c22 4 34 22 36 48q-12 3-24 4c4-22 0-40-12-52z', 'telhaS', false);
  for (const [x, y, r] of [[-22, -16, 8], [2, -30, 6], [16, -10, 7.4], [-4, -6, 4.4], [-32, 0, 4]]) d.p(eli(x, y, r, r * 0.74), 'branco', false);
  d.p(ret(20, -38, 7, 12), 'pedra').parte({ t: 'fumaca', x: 23, y: -40 });
  d.p('M-36 34q0-12 8-12t8 12z', 'rosa').p('M26 36q0-10 8-10t8 10z', 'gema').parte({ t: 'brilho', x: -34, y: -28, r: 4 }).parte({ t: 'brilho', x: 36, y: -18, r: 4 });
};
const anelDeFadasIcone: F = (d) => {
  d.p(eli(0, 8, 46, 30), 'vivo', false, undefined, 0.28);
  for (let i = 0; i < 9; i++) {
    const a = (i * Math.PI * 2) / 9 - 0.3, x = Math.cos(a) * 36, y = 8 + Math.sin(a) * 23;
    d.p(ret(x - 2.4, y, 4.8, 10), 'vela', true, 1.6).p(`M${x - 9} ${y + 2}q0-12 9-12t9 12z`, i % 2 ? 'vermelho' : 'rosa', true, 2).p(eli(x - 3, y - 4, 2), 'branco', false);
  }
  d.parte({ t: 'brilho', x: 0, y: 4, r: 9 }).parte({ t: 'brilho', x: -10, y: -6, r: 4 }).parte({ t: 'brilho', x: 12, y: 14, r: 4 });
};
const florEncantada: F = (d) => {
  florGigante('rosa', 'rosaS')(d);
  d.p('M22-6c8-14 20-12 18-2c-2 6-10 8-18 2zM22-6c10-2 16 4 12 10c-6 4-12-2-12-10z', 'gemaL', 'gemaS', 1.6).p(eli(21, -6, 3, 5), 'ouro', true, 1.4);
};

// ---------- terra mecânica ----------

const engrenagemIcone = (v: number): F => (d) => {
  d.p(eli(4, 28, 46, 12), 'sombra', false);
  if (v === 0) {
    engrenagem(d, 0, 2, 44, 'cobre', 'cobreS', 10);
  } else {
    engrenagem(d, -16, -10, 30, 'ouro', 'ouroS', 9);
    engrenagem(d, 16, 16, 26, 'ferro', 'ferroS', 8);
  }
  d.parte({ t: 'fumaca', x: v ? 24 : 0, y: v ? -18 : -22 });
};
const automato: F = (d) => {
  d.sombra(0, 34, 34, 8);
  d.p(ret(-18, 14, 11, 20), 'ferro').p(ret(7, 14, 11, 20), 'ferroS').p(ret(-22, 30, 17, 6), 'ferroS').p(ret(5, 30, 17, 6), 'ferroS');
  d.p('M-24-16h48l-6 32h-36z', 'cobre').p('M4-16h20l-6 32H8z', 'cobreS', false).p(eli(0, -1, 9), 'escuro').p(eli(0, -1, 5), 'fogo', false).p(eli(-1.4, -2.4, 2), 'fogoL', false);
  d.l('M-24-10l-14 10 2 16M24-10l14 10-2 16', 'tinta', 10).l('M-24-10l-14 10 2 16M24-10l14 10-2 16', 'ferro', 6);
  d.p(eli(-36, 19, 6), 'cobre').p(eli(36, 19, 6), 'cobreS').p(eli(-24, -13, 6), 'ouro').p(eli(24, -13, 6), 'ouroS');
  d.p('M-13-18v-14q13-12 26 0v14z', 'cobre').p(ret(-9, -30, 18, 6), 'escuro').p(eli(-4, -27, 2.2), 'vivo', false).p(eli(4, -27, 2.2), 'vivo', false);
  d.l('M0-39v-8', 'tinta', 2.6).p(eli(0, -48, 3), 'vermelho');
};
const torreAVapor: F = (d) => {
  d.sombra(0, 33, 44, 9);
  d.p(ret(-34, 8, 68, 26), 'tijolo').p(ret(6, 8, 28, 26), 'tijoloS', false).p(ret(-34, 8, 68, 26), undefined);
  d.p(pol(-20, 8, -15, -28, 9, -28, 14, 8), 'ferro').p(pol(0, -28, 9, -28, 14, 8, 2, 8), 'ferroS', false);
  d.p(ret(-18, -34, 30, 7), 'cobre').p(ret(19, -30, 10, 38), 'tijolo').p(ret(17, -34, 14, 5), 'cobreS');
  d.l('M-12-14h20M-14 0h26', 'cobre', 3.4);
  engrenagem(d, -26, 6, 14, 'ouro', 'ouroS', 8);
  d.p('M-6 34V22c0-10 14-10 14 0v12z', 'escuro').p(ret(16, 17, 10, 8), 'luz');
  d.parte({ t: 'fumaca', x: -3, y: -36 }).parte({ t: 'fumaca', x: 24, y: -36 });
};

export const DESENHOS_DE_BIOMA: Record<string, readonly F[]> = {
  rena: [rena],
  iglu: [iglu],
  'arco-de-pedra': [arcoDePedra],
  'aldeia-no-penhasco': [aldeiaNoPenhasco],
  coral: [coral(0), coral(1)],
  tartaruga: [tartaruga],
  palafita: [palafita],
  jacare: [jacare],
  'arvore-de-outono': [arvoreDeOutono(0), arvoreDeOutono(1)],
  espantalho: [espantalho],
  cerejeira: [cerejeira(0), cerejeira(1)],
  torii: [torii],
  bambu: [moitaDeBambu(0), moitaDeBambu(1)],
  pagode: [pagode],
  flamingo: [flamingo],
  'montes-de-sal': [montesDeSalIcone],
  geiser: [geiserIcone],
  'fonte-termal': [fonteTermalIcone],
  'cogumelo-gigante': [cogumeloIcone(0), cogumeloIcone(1), cogumeloIcone(2)],
  'arvore-falante': [arvoreFalante],
  'arvore-retorcida': [arvoreRetorcida(0), arvoreRetorcida(1)],
  'cabana-de-bruxa': [cabanaDeBruxa],
  tumulo: [tumulo(0), tumulo(1)],
  'mao-da-cova': [maoDaCova],
  'cristal-gigante': [cristalGigante(0), cristalGigante(1)],
  'golem-de-cristal': [golem],
  'ilha-flutuante': [ilhaIcone(0), ilhaIcone(1)],
  'navio-voador': [navioVoador],
  'pinaculo-de-vidro': [pinaculoDeVidro(0), pinaculoDeVidro(1)],
  'ruina-vitrificada': [ruinaVitrificada],
  'fungo-luminoso': [fungoLuminoso(0), fungoLuminoso(1)],
  'cidade-subterranea': [cidadeSubterranea],
  'templo-submerso': [temploSubmerso],
  'concha-gigante': [conchaGigante],
  'casa-de-fada': [casaDeFada],
  'anel-de-fadas': [anelDeFadasIcone],
  'flor-gigante': [florEncantada],
  'roda-dentada': [engrenagemIcone(0), engrenagemIcone(1)],
  automato: [automato],
  'torre-a-vapor': [torreAVapor],
};
