// Os desenhos dos ícones do mapa (ver formas.ts). Cada id do catálogo tem `n` desenhos.
import { Desenho, eli, pol, ret, traco } from './formas';
import { cranioDeDragao, ninhoDeDragao, ossadaDeDragao } from './enfeites';
import { DESENHOS_DE_BIOMA } from './iconesDeBioma';
import { DESENHOS_DE_CRIATURAS } from './criaturas';

type F = (d: Desenho) => void;

// ---------- povoados ----------

const cidade1: F = (d) => {
  d.sombra(0, 32, 44);
  d.casa(-12, 14, 18, 26).casa(14, 12, 20, 24, { chamine: true });
  d.torre(0, 14, 11, 36, 'cone', true);
  d.torre(-33, 30, 13, 30, 'cone').torre(33, 30, 13, 30, 'cone');
  d.muro(-27, 27, 31, 13).portao(0, 31, 11, 13);
};
const cidade2: F = (d) => {
  d.sombra(0, 32, 45);
  d.casa(-28, 16, 20, 22).casa(29, 18, 19, 22, { chamine: true });
  // catedral
  d.p(ret(-10, -12, 22, 36), 'parede').p(ret(1, -12, 11, 36), 'paredeS', false);
  d.p(pol(-13, -11, 1, -27, 15, -11), 'telha').p(pol(1, -27, 15, -11, 4, -11), 'telhaS');
  d.p(ret(-19, -22, 10, 46), 'pedra').p(ret(-14, -22, 5, 46), 'pedraS', false).p(pol(-21, -22, -14, -44, -7, -22), 'telha').p(pol(-14, -44, -7, -22, -13, -22), 'telhaS');
  d.p(eli(1, -4, 4.5), 'luz', true, 1.3).p(ret(-3, 12, 8, 12), 'madeiraS', true, 1.3);
  d.casa(-20, 31, 24, 22).casa(19, 31, 22, 20).casa(1, 33, 17, 17, { chamine: true });
};
const cidade3: F = (d) => {
  d.sombra(0, 32, 45);
  // cidade no alto de um morro
  d.p('M-46 32C-34 6-18-2 2-2s32 12 44 34z', 'grama').p('M2-2c16 0 32 12 44 34H16C20 16 14 4 2-2z', 'gramaS', false);
  d.torre(0, 2, 12, 30, 'ameias', true);
  d.casa(-18, 10, 17, 20).casa(18, 11, 17, 19, { chamine: true }).casa(1, 14, 17, 18);
  d.muro(-34, 34, 25, 9).portao(0, 25, 9, 9);
  d.torre(-35, 27, 9, 17, 'cone').torre(35, 27, 9, 17, 'cone');
};
const capital: F = (d) => {
  d.sombra(0, 33, 47);
  d.torre(-22, 8, 11, 34, 'cone', true).torre(22, 8, 11, 34, 'cone', true);
  d.p(ret(-14, -18, 28, 28), 'parede').p(ret(2, -18, 12, 28), 'paredeS', false);
  d.p('M-16-18c0-13 7-20 16-22c9 2 16 9 16 22z', 'telha').p('M0-40c9 2 16 9 16 22H6c2-10 0-18-6-22z', 'telhaS', false);
  d.l(traco(0, -40, 0, -48), 'tinta', 1.8).p(eli(0, -48, 2.4), 'ouro', true, 1);
  for (const x of [-9, -1, 7]) d.p(`M${x - 2} 4v-9a3 3 0 0 1 6 0v9z`, 'luz', true, 1);
  d.casa(-32, 20, 19, 22).casa(32, 20, 19, 22, { chamine: true });
  d.muro(-42, 42, 33, 11).portao(0, 33, 12, 12);
  d.torre(-42, 33, 10, 22, 'ameias').torre(42, 33, 10, 22, 'ameias');
};
const vila1: F = (d) => {
  d.sombra(0, 30, 40);
  d.casa(-8, 6, 24, 30, { chamine: true }).casa(-24, 28, 24, 27).casa(20, 24, 26, 30);
  d.arvore(36, 30, 8);
};
const vila2: F = (d) => {
  d.sombra(0, 30, 42);
  d.p(ret(2, -18, 13, 44), 'pedra').p(ret(9, -18, 6, 44), 'pedraS', false).p(pol(-1, -18, 8.5, -38, 18, -18), 'telha').p(pol(8.5, -38, 18, -18, 10, -18), 'telhaS');
  d.p(ret(5, -10, 6, 9), 'escuro', true, 1.1).l(traco(8.5, -38, 8.5, -47) + traco(5, -43, 12, -43), 'tinta', 1.8);
  d.casa(25, 24, 24, 27).casa(-22, 20, 28, 31, { chamine: true }).casa(1, 32, 22, 22);
  d.arvore(-42, 30, 7);
};
const vila3: F = (d) => {
  d.sombra(0, 30, 44);
  d.p(pol(-48, 32, -36, 14, 2, 14, -8, 32), 'palha', true, 1.2).l(traco(-40, 30, -30, 16) + traco(-31, 30, -21, 16) + traco(-22, 30, -12, 16) + traco(-13, 30, -3, 16), 'palhaS', 2);
  d.casa(-14, 10, 26, 30, { palha: true, chamine: true }).casa(22, 26, 30, 32, { palha: true });
  d.l(traco(2, 32, 46, 34) + traco(6, 33, 6, 27) + traco(18, 33, 18, 28) + traco(42, 34, 42, 29), 'madeiraS', 1.8);
};
const aldeia: F = (d) => {
  d.sombra(0, 30, 40);
  const oca = (x: number, y: number, r: number) => {
    d.p(ret(x - r * 0.75, y - r * 0.55, r * 1.5, r * 0.55), 'madeira').p(ret(x, y - r * 0.55, r * 0.75, r * 0.55), 'madeiraS', false);
    d.p(`M${x - r} ${y - r * 0.5}Q${x - r * 0.3} ${y - r * 1.2} ${x} ${y - r * 1.55}Q${x + r * 0.3} ${y - r * 1.2} ${x + r} ${y - r * 0.5}Q${x} ${y - r * 0.3} ${x - r} ${y - r * 0.5}z`, 'palha');
    d.p(`M${x} ${y - r * 1.55}Q${x + r * 0.3} ${y - r * 1.2} ${x + r} ${y - r * 0.5}Q${x + r * 0.55} ${y - r * 0.4} ${x + r * 0.2} ${y - r * 0.4}z`, 'palhaS', false);
    d.p(`M${x - r * 0.3} ${y}v${-r * 0.3}a${r * 0.2} ${r * 0.2} 0 0 1 ${r * 0.4} 0V${y}z`, 'escuro', true, 1.1);
  };
  oca(-2, 8, 17);
  d.parte({ t: 'fumaca', x: -2, y: -20 });
  oca(-25, 30, 18);
  oca(22, 27, 19);
};
const casa: F = (d) => {
  d.sombra(0, 30, 32).casa(-2, 29, 44, 52, { chamine: true });
  d.arvore(30, 30, 10);
};
const fazenda: F = (d) => {
  d.sombra(0, 30, 45);
  d.p(pol(-48, 34, -30, 10, 10, 10, -2, 34), 'terra', true, 1.2);
  for (let i = 0; i < 4; i++) d.l(traco(-44 + i * 11, 32, -28 + i * 11, 12), i % 2 ? 'palha' : 'grama', 3.2);
  d.casa(-20, 8, 26, 30, { chamine: true });
  // celeiro
  d.p(pol(6, 30, 6, 4, 14, -8, 30, -8, 38, 4, 38, 30), 'telha').p(pol(30, -8, 38, 4, 38, 30, 26, 30, 26, -2), 'telhaS', false);
  d.p(ret(14, 12, 14, 18), 'madeiraS').l(traco(14, 12, 28, 30) + traco(28, 12, 14, 30), 'madeira', 2);
};
const tendas: F = (d) => {
  d.sombra(0, 30, 42);
  const tenda = (x: number, y: number, w: number, h: number) => {
    d.p(pol(x - w / 2, y, x, y - h, x + w / 2, y), 'vela').p(pol(x, y - h, x + w / 2, y, x + w * 0.12, y), 'velaS', false);
    d.p(pol(x - w * 0.16, y, x, y - h * 0.55, x + w * 0.12, y), 'escuro', true, 1.2);
    d.l(traco(x - w * 0.26, y - h * 0.48, x - w * 0.04, y - h * 0.9), 'telha', 3);
    d.l(traco(x, y - h, x - 4, y - h - 7) + traco(x, y - h, x + 4, y - h - 7), 'madeiraS', 1.8);
  };
  tenda(-4, 8, 32, 34);
  tenda(-25, 31, 34, 34);
  tenda(23, 28, 36, 38);
};

// ---------- fortificações ----------

const castelo1: F = (d) => {
  d.sombra(0, 32, 46);
  d.p(ret(-15, -20, 30, 44), 'parede').p(ret(3, -20, 12, 44), 'paredeS', false);
  d.p(pol(-19, -19, 0, -42, 19, -19), 'telha').p(pol(0, -42, 19, -19, 4, -19), 'telhaS');
  d.p(ret(-5, -12, 4, 8), 'luz', true, 1).p(ret(4, -12, 4, 8), 'luz', true, 1);
  d.l(traco(0, -42, 0, -50), 'tinta', 1.6).parte({ t: 'bandeira', x: 0, y: -50, l: 12 });
  d.torre(-31, 30, 15, 42, 'cone', true).torre(31, 30, 15, 42, 'cone', true);
  d.muro(-24, 24, 32, 18).portao(0, 32, 14, 18);
  d.l(traco(-4, 19, -4, 31) + traco(0, 17, 0, 31) + traco(4, 19, 4, 31), 'madeiraS', 1.6);
};
const castelo2: F = (d) => {
  d.sombra(0, 32, 46);
  d.p('M-44 32l8-20 14-6 40-2 16 8 12 20z', 'rocha').p('M18 4l16 8 12 20H16l8-14z', 'rochaS', false);
  d.torre(-18, 10, 13, 38, 'ameias', true).torre(19, 8, 13, 34, 'ameias');
  d.p(ret(-9, -14, 20, 24), 'pedra').p(ret(3, -14, 8, 24), 'pedraS', false);
  d.p(ret(-3, -6, 5, 9), 'luz', true, 1);
  d.muro(-32, 32, 22, 12).portao(0, 22, 11, 12);
  d.torre(-33, 23, 10, 20, 'ameias').torre(33, 23, 10, 20, 'ameias');
};
const castelo3: F = (d) => {
  d.sombra(0, 32, 40);
  // palácio de agulhas
  d.torre(-24, 30, 11, 40, 'cone').torre(24, 30, 11, 40, 'cone');
  d.torre(-11, 22, 10, 48, 'cone', true).torre(12, 24, 10, 42, 'cone');
  d.torre(1, 20, 12, 56, 'cone', true);
  d.p(ret(-18, 8, 36, 24), 'parede').p(ret(4, 8, 14, 24), 'paredeS', false);
  d.p(pol(-22, 9, -11, -3, 11, -3, 22, 9), 'telha').p(pol(11, -3, 22, 9, 6, 9), 'telhaS', false);
  d.portao(0, 32, 12, 17);
  for (const x of [-13, 11]) d.p(`M${x} 24v-6a2.5 2.5 0 0 1 5 0v6z`, 'luz', true, 1);
};
const torre1: F = (d) => {
  d.sombra(0, 32, 24);
  d.torre(0, 31, 24, 50, 'cone', true).portao(0, 31, 10, 14);
  d.p(eli(-16, 30, 7, 4), 'folha', true, 1.2).p(eli(15, 31, 6, 3.5), 'folhaS', true, 1.2);
};
const torre2: F = (d) => {
  d.sombra(0, 32, 26);
  d.p(ret(-15, -28, 30, 60), 'pedra').p(ret(3, -28, 12, 60), 'pedraS', false);
  d.p('M-19-27v-18h8v7h7v-7h8v7h7v-7h8v18z', 'pedraL');
  d.l(traco(-12, -12, -4, -12) + traco(-7, 6, 2, 6) + traco(-12, 18, -6, 18), 'pedraS', 1.6);
  d.p(ret(-4, -20, 7, 10), 'luz', true, 1.2).p(ret(-4, -2, 7, 10), 'escuro', true, 1.2);
  d.portao(0, 32, 12, 16).l(traco(0, -36, 0, -60), 'tinta', 1.8).parte({ t: 'bandeira', x: 0, y: -60, l: 15 });
};
const torre3: F = (d) => {
  d.sombra(0, 32, 26);
  // torre antiga, inclinada, com hera
  d.p('M-14 32L-8-30 10-27 15 32z', 'pedra').p('M2-28l8 1 5 59H5z', 'pedraS', false);
  d.p('M-12-29L2-50 15-26z', 'telha').p('M2-50l13 24-10-2z', 'telhaS');
  d.p(eli(-2, -16, 4, 5), 'luz', true, 1.2).portao(1, 32, 10, 13);
  d.l('M-13 32c2-8 8-8 5-18s6-10 3-18M-8 14c4 2 6 0 7-4M-8 0c-3-1-5-4-4-7', 'folhaS', 2.4);
};
const forte: F = (d) => {
  d.sombra(0, 32, 46);
  d.casa(-4, 10, 26, 30, { chamine: true });
  d.p(ret(20, -20, 18, 16), 'madeira').p(pol(16, -19, 29, -34, 42, -19), 'telha').p(pol(29, -34, 42, -19, 32, -19), 'telhaS').p(ret(25, -15, 7, 7), 'escuro', true, 1);
  d.l(traco(23, -4, 23, 30) + traco(35, -4, 35, 30) + traco(23, 8, 35, 20), 'madeiraS', 2.6);
  for (let x = -42; x < 40; x += 8) d.p(pol(x, 32, x, 12, x + 4, 5, x + 8, 12, x + 8, 32), x > 0 ? 'madeiraS' : 'madeira', true, 1.4);
  d.portao(-6, 32, 13, 17);
};
const portao: F = (d) => {
  d.sombra(0, 32, 42);
  d.muro(-46, -20, 31, 18).muro(20, 46, 31, 18);
  d.torre(-19, 32, 16, 40, 'ameias', true).torre(19, 32, 16, 40, 'ameias', true);
  d.p(ret(-12, -8, 24, 40), 'pedra').p('M-9 32V10a9 9 0 0 1 18 0v22z', 'escuro');
  d.l(traco(-5, 6, -5, 31) + traco(0, 3, 0, 31) + traco(5, 6, 5, 31) + traco(-9, 16, 9, 16), 'madeira', 1.8);
  d.p(pol(-12, -8, 0, -17, 12, -8), 'telha');
};
const fortaleza: F = (d) => {
  d.sombra(0, 33, 47);
  d.pico(0, 32, 94, 72, true);
  d.p('M-22 32V6l6-8h32l6 8v26z', 'pedra').p('M4-2h12l6 8v26H4z', 'pedraS', false);
  d.p('M-24 7l8-12h32l8 12z', 'telha').p('M16-5l8 12H8z', 'telhaS', false);
  d.portao(0, 32, 16, 22).p(ret(-17, 10, 5, 8), 'luz', true, 1).p(ret(12, 10, 5, 8), 'luz', true, 1);
  d.torre(-25, 32, 10, 24, 'ameias', true).torre(25, 32, 10, 24, 'ameias', true);
};
const vigia: F = (d) => {
  d.sombra(0, 32, 22);
  d.l(traco(-14, 32, -8, -12) + traco(14, 32, 8, -12) + traco(-12, 20, 10, 4) + traco(12, 20, -10, 4), 'madeiraS', 3.4);
  d.p(ret(-14, -20, 28, 10), 'madeira').p(ret(-10, -32, 20, 12), 'escuro').l(traco(-9, -32, -9, -20) + traco(9, -32, 9, -20), 'madeira', 3);
  d.p(pol(-18, -31, 0, -46, 18, -31), 'telha').p(pol(0, -46, 18, -31, 5, -31), 'telhaS');
  d.parte({ t: 'fogo', x: 0, y: -22, r: 4 });
};
const muralha: F = (d) => {
  d.sombra(0, 26, 48, 7);
  d.muro(-47, 47, 25, 22);
  d.torre(-26, 27, 14, 34, 'ameias').torre(26, 27, 14, 34, 'ameias');
};

// ---------- religião e magia ----------

const templo1: F = (d) => {
  d.sombra(0, 32, 44);
  d.p(ret(-40, 24, 80, 8), 'pedra').p(ret(-35, 17, 70, 8), 'pedraL').p(ret(-30, -12, 60, 30), 'escuro', false);
  for (const x of [-30, -17, -4, 9, 22]) d.p(ret(x, -12, 8, 30), 'pedraL', true, 1.4).p(ret(x + 4.5, -12, 3.5, 30), 'pedraS', false);
  d.p(ret(-34, -19, 68, 8), 'pedra').p(pol(-37, -19, 0, -40, 37, -19), 'telha').p(pol(0, -40, 37, -19, 10, -19), 'telhaS');
  d.p(eli(0, -27, 4.5), 'ouro', true, 1.3);
};
const templo2: F = (d) => {
  d.sombra(0, 32, 36);
  d.p(ret(-28, -2, 40, 34), 'parede').p(ret(-6, -2, 18, 34), 'paredeS', false);
  d.p(pol(-33, -1, -8, -27, 17, -1), 'telha').p(pol(-8, -27, 17, -1, -2, -1), 'telhaS');
  d.p(ret(12, -20, 18, 52), 'pedra').p(ret(22, -20, 8, 52), 'pedraS', false).p(pol(9, -20, 21, -44, 33, -20), 'telha').p(pol(21, -44, 33, -20, 23, -20), 'telhaS');
  d.l(traco(21, -44, 21, -50) + traco(17, -47, 25, -47), 'ouro', 2.4);
  d.p('M16-5v-8a5 5 0 0 1 10 0v8z', 'escuro', true, 1.3).p(eli(21, -9, 2.6), 'ouro', true, 1);
  d.p(eli(-8, -8, 5), 'luz', true, 1.3).portao(-8, 32, 13, 18);
};
const templo3: F = (d) => {
  d.sombra(0, 32, 42);
  d.p(pol(-42, 32, -34, 17, 34, 17, 42, 32), 'pedra').p(pol(-30, 17, -23, 2, 23, 2, 30, 17), 'pedra').p(pol(-19, 2, -13, -13, 13, -13, 19, 2), 'pedra');
  d.p(pol(12, -13, 19, 2, 4, 2, 4, -13), 'pedraS', false).p(pol(22, 2, 30, 17, 4, 17, 4, 2), 'pedraS', false).p(pol(32, 17, 42, 32, 8, 32, 8, 17), 'pedraS', false);
  d.p(pol(-7, 32, -4, -13, 4, -13, 7, 32), 'pedraL', true, 1.2).l(traco(-6, 24, 6, 24) + traco(-5.5, 14, 5.5, 14) + traco(-5, 4, 5, 4) + traco(-4.5, -5, 4.5, -5), 'pedraS', 1.5);
  d.p(ret(-10, -28, 20, 15), 'pedraL').p(ret(-4, -24, 8, 11), 'escuro', true, 1.2).p(pol(-14, -27, 0, -39, 14, -27), 'telha').p(pol(0, -39, 14, -27, 3, -27), 'telhaS');
  d.parte({ t: 'fogo', x: 0, y: -40, r: 4 });
};
const mago: F = (d) => {
  d.sombra(0, 32, 30);
  d.p('M-20 32q4-16 14-18h14q12 4 14 18z', 'rocha').p('M8 14q12 4 14 18H6z', 'rochaS', false);
  d.p('M-10 24L-7-18 7-18 10 24z', 'pedra').p('M1-18h6l3 42H3z', 'pedraS', false);
  d.p('M-14-18c4-6 24-6 28 0l-3 4h-22z', 'pedraL');
  d.p('M-13-22C-6-24-2-36 3-50c1 9 6 20 11 28z', 'telha').p('M3-50c1 9 6 20 11 28L5-23C7-31 6-40 3-50z', 'telhaS', false);
  d.p(eli(0, -7, 3.4, 4.4), 'magiaL', true, 1.1).p(eli(1, 8, 3, 4), 'magiaL', true, 1.1).portao(0, 24, 8, 11);
  d.parte({ t: 'brilho', x: 3, y: -50, r: 7 }).parte({ t: 'brilho', x: -19, y: -20, r: 4 });
};
const menires: F = (d) => {
  d.sombra(0, 26, 42, 13);
  d.p(eli(0, 18, 36, 13), 'gramaS', false, undefined, 0.6);
  const pedra = (x: number, y: number, w: number, h: number) => d.p(`M${x - w / 2} ${y}l${w * 0.08} ${-h * 0.85}l${w * 0.4} ${-h * 0.15}l${w * 0.42} ${h * 0.18}l${w * 0.1} ${h * 0.82}z`, 'rocha').p(`M${x + w * 0.1} ${y - h * 0.97}l${w * 0.3} ${h * 0.15}l${w * 0.1} ${h * 0.82}h${-w * 0.35}z`, 'rochaS', false);
  pedra(-14, 6, 10, 22);
  pedra(8, 3, 11, 24);
  pedra(28, 13, 10, 23);
  pedra(-32, 17, 11, 25);
  d.p(pol(-6, 19, -2, 14, 8, 15, 10, 20), 'pedraL');
  pedra(-18, 31, 12, 27);
  pedra(17, 32, 13, 28);
  d.parte({ t: 'brilho', x: 1, y: 12, r: 6 });
};
const obelisco: F = (d) => {
  d.sombra(0, 32, 26);
  d.p(ret(-18, 24, 36, 8), 'pedra').p(ret(-13, 17, 26, 8), 'pedraL');
  d.p(pol(-8, 17, -5, -34, 0, -46, 5, -34, 8, 17), 'pedra').p(pol(0, -46, 5, -34, 8, 17, 0, 17), 'pedraS', false);
  d.l(traco(-2.5, -24, -2.5, -16) + traco(-4, -8, -1, -2, -4, 4), 'magia', 1.8).p(pol(-5, -34, 0, -46, 5, -34), 'ouro');
  d.parte({ t: 'brilho', x: 0, y: -46, r: 6 });
};
const altar: F = (d) => {
  d.sombra(0, 30, 38);
  d.p(pol(-34, 30, -28, 20, 28, 20, 34, 30), 'pedra').p(ret(-19, 2, 8, 18), 'pedra').p(ret(11, 2, 8, 18), 'pedraS');
  d.p(pol(-28, 2, -24, -7, 24, -7, 28, 2), 'pedraL').p(ret(-28, 2, 56, 5), 'pedraS');
  d.p('M-9-8c-2-5 3-8 9-8s11 3 9 8z', 'ouroS', true, 1.2);
  d.parte({ t: 'fogo', x: 0, y: -16, r: 8 });
  for (const x of [-38, 38]) {
    d.p(ret(x - 3, -2, 6, 30), 'pedra', true, 1.2);
    d.parte({ t: 'fogo', x, y: -4, r: 4 });
  }
};
const portal: F = (d) => {
  d.sombra(0, 32, 36);
  d.p(eli(0, 3, 21, 27), 'magia', false, undefined, 0.85).p(eli(0, 3, 13, 18), 'magiaL', false, undefined, 0.8).l('M-9 3c0-12 16-14 16-2s-12 12-12 4s8-8 8-3', 'branco', 2);
  d.p('M-30 32V2c0-20 14-36 30-36s30 16 30 36v30h-11V3c0-14-8-26-19-26s-19 12-19 26v29z', 'pedra');
  d.p('M8-32c13 4 22 18 22 34v30h-11V3c0-13-5-21-11-24z', 'pedraS', false);
  d.l(traco(-30, 14, -19, 14) + traco(-29, -4, -18, -1) + traco(-19, -24, -12, -16) + traco(0, -34, 0, -23) + traco(19, -24, 12, -16) + traco(29, -4, 18, -1) + traco(30, 14, 19, 14), 'tinta', 1.2);
  d.p(ret(-34, 28, 68, 5), 'pedraS');
  d.parte({ t: 'brilho', x: 0, y: 3, r: 12 });
};
const arvoreSagrada: F = (d) => {
  d.sombra(0, 32, 40);
  d.p('M-13 32q9-6 8-22q-2-10-12-14l4-3q8 2 11 9q0-10 5-15l4 2q-4 6-2 14q4-8 13-9l3 3q-12 4-14 15q-2 14 8 20z', 'tronco');
  d.p('M-30-2c-14 0-16-20-4-22c-4-14 14-22 22-14c4-12 24-12 28 0c10-6 24 4 18 14c12 4 8 22-6 22c-8 0-10-6-10-6c-6 8-18 6-20-2c-6 10-20 12-28 8z', 'folhaL');
  d.p('M16-38c10-6 24 4 18 14c12 4 8 22-6 22c-8 0-10-6-10-6c-6 8-18 6-20-2c16 0 22-12 18-28z', 'folha', false);
  for (const [x, y] of [[-26, -13], [-8, -28], [10, -16], [26, -12], [-2, -6], [-16, -2], [17, -32]]) d.p(eli(x, y, 2.4), 'ouro', true, 1);
  d.parte({ t: 'brilho', x: -8, y: -28, r: 5 }).parte({ t: 'brilho', x: 26, y: -12, r: 4 });
};
const cristal: F = (d) => {
  d.sombra(0, 30, 36);
  const c = (x: number, y: number, w: number, h: number, dx: number) =>
    d.p(pol(x - w / 2, y, x - w / 2 + dx * 0.7, y - h * 0.75, x + dx, y - h, x + w / 2 + dx * 0.7, y - h * 0.75, x + w / 2, y), 'magiaL').p(pol(x + dx, y - h, x + w / 2 + dx * 0.7, y - h * 0.75, x + w / 2, y, x, y), 'magia', false);
  c(-20, 26, 14, 36, -9);
  c(20, 27, 14, 30, 10);
  c(0, 29, 20, 62, 2);
  c(-11, 32, 11, 22, -5);
  c(13, 32, 10, 19, 4);
  d.p('M-34 33l8-8 12 2 10 6zM8 33l10-7 12 1 6 6z', 'rocha', true, 1.3);
  d.parte({ t: 'brilho', x: 2, y: -33, r: 7 }).parte({ t: 'brilho', x: -28, y: -8, r: 4 });
};

// ---------- natureza ----------

const montanha1: F = (d) => {
  d.sombra(0, 31, 46);
  d.pico(0, 31, 92, 72, true);
};
const montanha2: F = (d) => {
  d.sombra(0, 31, 48);
  d.pico(-20, 22, 54, 48, true).pico(24, 24, 50, 42, true).pico(2, 31, 72, 62, true);
};
const montanha3: F = (d) => {
  d.sombra(0, 31, 48);
  // serra velha, de cumes redondos, com mata no pé
  d.p('M-48 31C-36 14-30-26-13-30C1-33 7-16 14-9C20-19 31-18 35-7C41 8 43 21 49 31Q0 41-48 31z', 'rocha');
  d.p('M-13-30C1-33 7-16 14-9C20-19 31-18 35-7C41 8 43 21 49 31L17 35C21 18 15 3 4-3C3-16-3-27-13-30z', 'rochaS', false);
  d.l(traco(-22, -8, -30, 6) + traco(-12, -14, -20, 4, -20, 12) + traco(22, -5, 17, 2), 'rochaL', 2.4);
  d.l(traco(14, -9, 9, 2) + traco(30, 4, 26, 14) + traco(36, 14, 33, 23), 'tinta', 1.4, 0.4);
  d.p('M-48 31C-40 20-34 12-22 16c8-6 18 0 24 6c10-6 20 0 27 6l20 3Q0 41-48 31z', 'grama', 'tinta', 1.6);
  d.pinheiro(-27, 33, 24, 15).pinheiro(-14, 36, 19, 12).pinheiro(27, 34, 21, 13);
};
const vulcao: F = (d) => {
  d.sombra(0, 31, 48);
  d.p('M-48 31Q-22 14-12-22q4 5 12 4t12-4Q22 14 48 31Q0 40-48 31z', 'rocha').p('M12-22Q22 14 48 31q-16 4-30 4L22 8 8-4l4-6z', 'rochaS', false);
  d.p('M-12-22q4 5 12 4t12-4q-5-5-12-5t-12 5z', 'fogo');
  d.p('M-5-19c2 10-4 14-3 22s-6 12-4 18c6-4 4-10 8-16s1-12 6-16l-1-8z', 'fogo', true, 1.2).l('M-4-16c1 8-3 12-3 18', 'fogoL', 2.4);
  d.p('M6-19c0 8 8 10 7 18c6-6 0-12-1-20z', 'fogo', true, 1.2);
  d.parte({ t: 'fumaca', x: -1, y: -28 }).parte({ t: 'brilho', x: 0, y: -22, r: 10 });
};
const arvore1: F = (d) => {
  d.sombra(0, 30, 28).arvore(0, 30, 26);
};
const arvore2: F = (d) => {
  d.sombra(0, 31, 32);
  d.pinheiro(-19, 27, 46, 30).pinheiro(20, 28, 52, 32).pinheiro(1, 33, 70, 40);
};
const arvore3: F = (d) => {
  d.sombra(0, 31, 30);
  d.palmeira(10, 30, 40, 1).palmeira(-8, 32, 56, -1);
  d.p(eli(2, 31, 16, 4), 'areia', true, 1.2);
};
const bosque: F = (d) => {
  d.sombra(0, 30, 48);
  d.pinheiro(-24, 14, 42, 24).arvore(-2, 8, 15).pinheiro(24, 13, 46, 26);
  d.arvore(-32, 28, 13).arvore(34, 29, 13).pinheiro(-12, 31, 44, 26).arvore(13, 32, 17);
};
const arvoreMorta: F = (d) => {
  d.sombra(0, 31, 26);
  d.p('M-9 32q7-5 7-20l-2-14-16-12 2-3 15 9-3-20 3-13 3 0-2 13 5 14 10-9 2-12 3 1-1 12 9-4 1 3-13 8-9 10 2 18q1 14 10 19z', 'madeiraS');
  d.l(traco(0, 26, 1, 4) + traco(-14, -12, -16, -20) + traco(12, -4, 22, -2), 'tronco', 2);
  d.parte({ t: 'aves', x: 10, y: -34 });
};
const rochas: F = (d) => {
  d.sombra(0, 30, 42);
  const pedra = (x: number, y: number, r: number) => d.p(`M${x - r} ${y}l${r * 0.18} ${-r * 0.75}l${r * 0.55} ${-r * 0.45}l${r * 0.68} ${r * 0.12}l${r * 0.5} ${r * 0.62}l${r * 0.09} ${r * 0.46}z`, 'rocha').p(`M${x + r * 0.41} ${y - r * 1.08}l${r * 0.5} ${r * 0.62}l${r * 0.09} ${r * 0.46}h${-r * 0.7}l${r * 0.2} ${-r * 0.55}z`, 'rochaS', false).l(traco(x - r * 0.6, y - r * 0.7, x - r * 0.15, y - r * 0.95), 'rochaL', 2);
  pedra(2, 14, 20);
  pedra(-22, 29, 21);
  pedra(20, 30, 24);
  pedra(-1, 33, 11);
};
const oasis: F = (d) => {
  d.sombra(0, 28, 46, 10);
  d.p(eli(2, 22, 40, 13), 'areiaS', false).p(eli(2, 21, 32, 9.5), 'agua').p(eli(-5, 19, 17, 3.5), 'aguaL', false);
  d.palmeira(-30, 21, 48, -1).palmeira(32, 20, 42, 1).palmeira(-18, 19, 30, 1);
  d.p(eli(20, 32, 8, 3.4), 'grama', true, 1.2).p(eli(-26, 31, 7, 3), 'gramaS', true, 1.2);
  d.parte({ t: 'ondas', x: 6, y: 22, l: 24 });
};
const cachoeira: F = (d) => {
  d.sombra(0, 31, 46);
  d.p('M-46 30l6-40 12-14 18 4v50z', 'rocha').p('M46 30l-6-42-14-12-16 4v50z', 'rochaS');
  d.p('M-10-22h20v4c-2 14 4 36 8 48h-36c4-14 10-30 8-52z', 'agua').l('M-5-18c0 14-5 30-7 44M2-16c0 14 2 28 4 40', 'aguaL', 3);
  d.p(eli(0, 30, 30, 8), 'agua').p('M-20 30a7 7 0 0 1 12-4a8 8 0 0 1 14-1a7 7 0 0 1 13 5z', 'branco', true, 1.2);
  d.pinheiro(-32, -16, 24, 14).pinheiro(32, -16, 22, 13);
  d.parte({ t: 'ondas', x: 0, y: 32, l: 34 });
};
const colina: F = (d) => {
  d.sombra(0, 30, 48, 8);
  const morro = (x: number, y: number, w: number, h: number) => d.p(`M${x - w / 2} ${y}C${x - w * 0.3} ${y - h} ${x - w * 0.1} ${y - h * 1.15} ${x + w * 0.05} ${y - h * 1.1}C${x + w * 0.28} ${y - h} ${x + w * 0.38} ${y - h * 0.35} ${x + w / 2} ${y}Q${x} ${y + h * 0.18} ${x - w / 2} ${y}z`, 'grama').p(`M${x + w * 0.05} ${y - h * 1.1}C${x + w * 0.28} ${y - h} ${x + w * 0.38} ${y - h * 0.35} ${x + w / 2} ${y}Q${x + w * 0.3} ${y + h * 0.1} ${x + w * 0.12} ${y + h * 0.08}C${x + w * 0.24} ${y - h * 0.4} ${x + w * 0.2} ${y - h * 0.8} ${x + w * 0.05} ${y - h * 1.1}z`, 'gramaS', false);
  morro(14, 16, 56, 26);
  morro(-16, 30, 62, 30);
  morro(28, 32, 40, 18);
  d.l(traco(-28, 16, -26, 11) + traco(-24, 17, -23, 13) + traco(-8, 10, -6, 6) + traco(26, 24, 28, 20), 'gramaS', 2);
};

// ---------- costa e mar ----------

const porto: F = (d) => {
  d.sombra(-6, 16, 36, 8);
  d.p(eli(4, 27, 46, 12), 'agua', false).l('M-30 33q5-3 10 0t10 0M14 35q5-3 10 0t10 0', 'aguaL', 2);
  d.casa(-22, 12, 28, 34, { chamine: true }).casa(-40, 20, 16, 20);
  d.p(pol(-16, 12, 2, 12, 34, 28, 16, 30), 'madeira').l(traco(-6, 14, -12, 17) + traco(2, 17, -4, 20) + traco(10, 21, 4, 24) + traco(18, 25, 12, 28), 'madeiraS', 1.6);
  d.l(traco(-12, 17, -12, 25) + traco(16, 30, 16, 36) + traco(34, 28, 34, 35), 'madeiraS', 3);
  // barco atracado
  d.p('M12 12h32q-4 11-14 11q-12 0-18-11z', 'madeiraS').l(traco(28, 12, 28, -24), 'madeiraS', 2.6).p('M29-22q15 10 1 28z', 'vela').p('M27-18q-11 10-1 22z', 'velaS');
  d.parte({ t: 'bandeira', x: 28, y: -24, l: 10 }).parte({ t: 'ondas', x: 10, y: 30, l: 36 });
};
const farol: F = (d) => {
  d.sombra(0, 31, 32);
  d.p(eli(0, 30, 40, 10), 'agua', false).parte({ t: 'ondas', x: 0, y: 34, l: 34 });
  d.p('M-30 31l6-12 16-7 18 2 14 9 4 9q-28 8-58-1z', 'rocha').p('M10 14l14 9 4 9-22 3z', 'rochaS', false);
  d.p(pol(-12, 16, -7, -26, 7, -26, 12, 16), 'branco').p(pol(1, -26, 7, -26, 12, 16, 3, 16), 'pedra', false);
  d.p(pol(-10.6, 4, -9.6, -5, 9.6, -5, 10.6, 4), 'telha', true, 1.2).p(pol(-8.6, -13, -7.7, -20, 7.7, -20, 8.6, -13), 'telha', true, 1.2);
  d.portao(0, 16, 7, 10).p(ret(-10, -29, 20, 4), 'pedraS').p(ret(-6, -39, 12, 10), 'luz').l(traco(0, -39, 0, -29), 'tinta', 1.2);
  d.p(pol(-9, -39, 0, -49, 9, -39), 'telha').p(pol(0, -49, 9, -39, 2, -39), 'telhaS', false);
  d.parte({ t: 'farol', x: 0, y: -34 });
};
const casco = (d: Desenho, o: { escuro?: boolean } = {}) => {
  d.p('M-40 10q10 4 18 2h42l20-9q-3 18-16 24q-26 7-48 0Q-36 20-40 10z', o.escuro ? 'madeiraS' : 'madeira');
  d.p('M-33 19q30 8 66-1q-3 6-9 9q-26 7-48 0q-6-3-9-8z', o.escuro ? 'escuro' : 'madeiraS', false);
  d.l('M-36 16q34 9 71-4', o.escuro ? 'ouroS' : 'palha', 2);
};
const vela = (d: Desenho, x: number, y: number, w: number, h: number, f: 'vela' | 'telha' | 'escuro' = 'vela') => {
  d.p(`M${x - w / 2} ${y}q${w / 2} ${h * 0.16} ${w} 0q${w * 0.16} ${h * 0.55} ${-w * 0.04} ${h}q${-w * 0.46} ${h * 0.16} ${-w * 0.92} 0q${-w * 0.2} ${-h * 0.45} ${-w * 0.04} ${-h}z`, f, true, 1.6);
  d.p(`M${x + w * 0.16} ${y + h * 0.08}q${w * 0.2} 0 ${w * 0.34} ${-h * 0.08}q${w * 0.16} ${h * 0.55} ${-w * 0.04} ${h}q${-w * 0.14} ${h * 0.06} ${-w * 0.28} ${h * 0.06}q${w * 0.14} ${-h * 0.5} ${-w * 0.02} ${-h * 0.98}z`, f === 'vela' ? 'velaS' : f === 'telha' ? 'telhaS' : 'tinta', false);
};
const mar = (d: Desenho) => {
  d.l('M-46 32q6-4 12 0t12 0t12 0M4 35q6-4 12 0t12 0t12 0', 'aguaL', 2.4);
  d.parte({ t: 'ondas', x: 0, y: 30, l: 44 });
};
const navio1: F = (d) => {
  d.l(traco(-2, -46, -2, 12) + traco(24, -30, 24, 10) + traco(-26, -22, -26, 12) + traco(34, 6, 50, -6), 'madeiraS', 2.8);
  vela(d, -2, -40, 30, 20);
  vela(d, -2, -16, 36, 22);
  vela(d, 24, -24, 22, 26);
  d.p('M-26-20q-16 14-4 28q8-2 12-6z', 'vela', true, 1.6);
  casco(d);
  d.parte({ t: 'bandeira', x: -2, y: -47, l: 14 });
  mar(d);
};
const navio2: F = (d) => {
  d.l(traco(0, -40, 0, 14), 'madeiraS', 3);
  vela(d, 0, -34, 46, 38, 'telha');
  d.l(traco(-12, -30, -13, 1) + traco(12, -30, 13, 1), 'branco', 3.4);
  d.p('M-42 10q8 0 10-8q4 10 12 10h40q10 0 10-14q4-2 8 2q-6-2-6 4q0 18-14 22q-24 6-44 0Q-38 22-42 10z', 'madeira');
  d.p('M-30 20q28 7 58-2q-3 6-10 8q-20 5-40 0q-5-2-8-6z', 'madeiraS', false);
  for (const x of [-20, -7, 6, 19]) d.p(eli(x, 13, 5), 'telhaS', true, 1.2).p(eli(x, 13, 1.8), 'ouro', false);
  d.l(traco(-16, 20, -28, 34) + traco(-3, 20, -15, 35) + traco(10, 20, -2, 35) + traco(23, 20, 11, 34), 'madeiraS', 2.2);
  d.parte({ t: 'bandeira', x: 0, y: -41, l: 13 });
  mar(d);
};
const navio3: F = (d) => {
  d.l(traco(-6, -46, -4, 12) + traco(22, -34, 22, 12) + traco(32, 6, 50, -8), 'madeiraS', 2.8);
  vela(d, -5, -38, 34, 40, 'escuro');
  vela(d, 22, -27, 22, 30, 'escuro');
  d.p(eli(-6, -23, 6, 5.4), 'osso', true, 1).p(ret(-9, -20, 6, 5), 'osso', false).p(eli(-8.4, -23, 1.7), 'escuro', false).p(eli(-3.6, -23, 1.7), 'escuro', false);
  d.l(traco(-14, -13, 2, -7) + traco(2, -13, -14, -7), 'osso', 2);
  d.p(pol(-44, -2, -24, -2, -24, 10, -40, 12), 'madeiraS').p(ret(-38, 2, 4, 5), 'luz', true, 1).p(ret(-31, 2, 4, 5), 'luz', true, 1);
  casco(d, { escuro: true });
  d.parte({ t: 'bandeira', x: -6, y: -47, l: 13 });
  mar(d);
};
const barco: F = (d) => {
  d.p('M-30 8h60q-8 20-30 20T-30 8z', 'madeira').p('M-22 18q22 9 44 0q-8 10-22 10t-22-10z', 'madeiraS', false).p('M-30 8h60q-30 7-60 0z', 'escuro', false).p(ret(-6, 9, 12, 5), 'palha', true, 1.2);
  d.l(traco(-4, 8, -30, 30) + traco(6, 9, 34, 28), 'tronco', 2.8).p(eli(-32, 32, 4, 2.4), 'madeira', true, 1).p(eli(36, 30, 4, 2.4), 'madeira', true, 1);
  d.parte({ t: 'ondas', x: 0, y: 30, l: 36 });
};
const serpente: F = (d) => {
  d.p('M-46 26c0-22 22-24 24-2v2h-9c0-12-8-10-8 0z', 'folha').p('M-16 26c0-34 34-34 34 0h-11c0-18-12-18-12 0z', 'folha').p('M24 26c-4-20-2-42 8-48c6-4 16-2 18 6l-8 2 6 6c-6 4-12 2-15 0c-4 8-1 22 3 34z', 'folha');
  d.p('M34-22c6-4 16-2 16 6l-8 2 6 6c-4 2-8 2-11 2c4-8 2-14-3-16z', 'folhaS', false).p(eli(38, -18, 2), 'ouro', true, 1);
  d.p('M-12 4l3-9 5 7 4-9 4 9 5-6 1 10c-6-6-16-6-22-2zM28-16l-8-6 7-1-3-8 10 8z', 'telha', true, 1.3);
  d.l('M46-4l8 3-3 2', 'vermelho', 1.8);
  d.l('M-50 28q6-4 12 0t12 0t12 0t12 0t12 0t12 0t12 0', 'aguaL', 2.4).parte({ t: 'ondas', x: 0, y: 32, l: 46 });
};
const kraken: F = (d) => {
  const braco = (c: string, f: 'magia' | 'magiaL' = 'magia') => d.p(c, f, true, 1.8);
  braco('M-18 24c-14-4-28-18-24-32c2-8 12-8 12 0c-4-2-7 0-6 5c1 9 12 15 24 17z');
  braco('M18 24c16-2 30-16 28-30c-1-9-12-10-13-2c4-2 7 0 6 6c-1 9-12 14-26 16z');
  braco('M-12 20c-6-14-20-18-18-32c1-6 8-7 10-2c-4 0-5 3-4 7c3 8 14 11 20 24z', 'magiaL');
  braco('M14 20c2-14 16-20 12-34c-2-6-9-6-10 0c4-1 6 2 5 6c-2 9-12 14-15 28z', 'magiaL');
  d.p('M-20 26c-4-22 4-46 20-46s24 24 20 46q-20 8-40 0z', 'magia').p('M0-20c16 0 24 24 20 46q-6 2-12 3c6-18 4-36-8-49z', 'magiaL', false);
  d.p(eli(-7, 4, 5, 6), 'ouro', true, 1.3).p(eli(8, 4, 5, 6), 'ouro', true, 1.3).p(ret(-8, 1, 2, 7), 'escuro', false).p(ret(7, 1, 2, 7), 'escuro', false);
  d.l('M-46 30q6-4 12 0t12 0t12 0t12 0t12 0t12 0t12 0t8 0', 'aguaL', 2.6).parte({ t: 'ondas', x: 0, y: 34, l: 46 });
};
const baleia: F = (d) => {
  d.p('M-42 14c0-18 20-26 40-24s30 16 34 14c3-3 2-10-2-14c10 1 12 8 14 8s5-8 15-6c-4 4-8 8-8 14c-3 14-20 20-48 20s-45-2-45-12z', 'pedraS');
  d.p('M-42 14c0 10 18 12 45 12s40-4 46-14c-14 6-30 6-48 4s-34-4-43-2z', 'pedraL', false);
  d.p(eli(-27, 6, 2.4), 'escuro', false).l('M-40 16q12 2 22-1', 'tinta', 1.4).l('M-12-12q-2-12-12-14M-12-12q2-14 12-18M-12-12v-16', 'aguaL', 2.8);
  d.l('M-50 28q6-4 12 0t12 0t12 0t12 0t12 0t12 0t12 0t12 0', 'aguaL', 2.4).parte({ t: 'ondas', x: 0, y: 32, l: 46 });
};
const redemoinho: F = (d) => {
  d.p(eli(0, 6, 46, 28), 'agua', false).l('M-40 6c0-16 18-24 42-24s38 10 38 23s-16 21-36 21s-32-8-32-18s13-16 29-16s25 7 25 14s-9 12-21 12s-18-4-18-9s7-9 15-9s11 3 11 6', 'aguaL', 3.2);
  d.p(eli(2, 7, 6, 3.6), 'escuro', false, undefined, 0.8);
  d.parte({ t: 'ondas', x: 0, y: 8, l: 40 });
};
const recife: F = (d) => {
  d.p(eli(0, 22, 46, 14), 'aguaL', false, undefined, 0.55);
  const ponta = (x: number, y: number, w: number, h: number) => d.p(pol(x - w / 2, y, x - w * 0.18, y - h * 0.6, x, y - h, x + w * 0.22, y - h * 0.5, x + w / 2, y), 'rocha').p(pol(x, y - h, x + w * 0.22, y - h * 0.5, x + w / 2, y, x + w * 0.04, y), 'rochaS', false);
  ponta(-24, 22, 20, 26);
  ponta(2, 18, 24, 40);
  ponta(25, 25, 18, 22);
  ponta(-6, 30, 14, 14);
  d.l('M-38 25q7-5 14 0t14-1M-10 34q7-4 14 0M10 27q7-4 14 0t14 0', 'branco', 2.6);
  d.parte({ t: 'ondas', x: 0, y: 30, l: 40 });
};

// ---------- ruínas e perigos ----------

const coluna = (d: Desenho, x: number, y: number, h: number, quebrada = true) => {
  d.p(quebrada ? pol(x - 5, y, x - 5, y - h + 3, x - 1, y - h - 2, x + 1, y - h + 4, x + 5, y - h, x + 5, y) : ret(x - 5, y - h, 10, h), 'pedraL').p(ret(x + 1, y - h + 4, 4, h - 4), 'pedraS', false);
  d.p(ret(x - 7, y - 3, 14, 5), 'pedra', true, 1.2);
  if (!quebrada) d.p(ret(x - 7, y - h - 4, 14, 5), 'pedra', true, 1.2);
};
const mato: F = (d) => {
  d.p('M-44 33c2-8 8-8 10-2c4-8 12-4 10 2zM22 34c2-7 9-7 10-1c3-7 12-4 10 2z', 'folhaS', true, 1.2);
};
const ruina1: F = (d) => {
  d.sombra(0, 31, 44);
  coluna(d, -27, 28, 46, false);
  coluna(d, -6, 24, 32);
  d.p(pol(-34, -18, -2, -26, 0, -19, -32, -11), 'pedra');
  coluna(d, 15, 28, 20);
  coluna(d, 33, 30, 38);
  d.p(eli(2, 31, 11, 4.4), 'pedraL').p(pol(12, 33, 18, 26, 27, 34), 'pedra');
  mato(d);
};
const ruina2: F = (d) => {
  d.sombra(0, 31, 40);
  d.p('M-24 32V-26l7 4 3-12 9 9 5-4 2 13 8 3-4 8 2 37z', 'pedra').p('M2-28l2 13 8 3-4 8 2 36H-2z', 'pedraS', false);
  d.p(ret(-15, -14, 8, 11), 'escuro', true, 1.2).portao(-6, 32, 11, 16);
  d.l(traco(-20, 6, -14, 6) + traco(-12, 12, -4, 12) + traco(-18, -20, -18, -12), 'pedraS', 1.6);
  d.p(pol(12, 32, 18, 20, 30, 18, 34, 32), 'pedra').p(pol(26, 34, 32, 26, 44, 34), 'pedraS').p(pol(-40, 33, -34, 24, -26, 33), 'pedra');
  d.l('M-23 30c4-8-2-12 3-20s-2-12 2-18', 'folhaS', 2.4);
  mato(d);
  d.parte({ t: 'aves', x: 14, y: -34 });
};
const ruina3: F = (d) => {
  d.sombra(0, 31, 45);
  d.p('M-42 30V-4l6-8 5 6 5-14h8v24c0-12 6-20 18-20s18 8 18 20v-8l7 3 3-9 6 7 6-3v37H28V10C28-2 20-9 9-9S-10-2-10 10v20z', 'pedra');
  d.p('M9-20c12 0 18 8 18 20v30h1V10C28-2 20-9 9-9z', 'pedraS', false).p('M34-7l6 7 6-3v33H34z', 'pedraS', false);
  d.l(traco(-36, 6, -24, 6) + traco(-30, 16, -16, 16) + traco(30, 12, 42, 12) + traco(-38, -2, -32, -2), 'pedraS', 1.6);
  d.p(pol(-6, 32, -1, 24, 8, 32), 'pedraL').p(pol(8, 34, 14, 27, 22, 34), 'pedra');
  mato(d);
};
const caverna: F = (d) => {
  d.sombra(0, 31, 46);
  d.p('M-46 31C-44 0-28-26-2-28c24 0 44 26 48 59q-46 8-92 0z', 'rocha').p('M10-25c20 8 33 30 36 56q-9 2-18 3c0-28-6-48-18-59z', 'rochaS', false);
  d.p('M-20 33V14C-20 2-11-8 1-8s20 10 20 22v19q-20 4-41 0z', 'escuro');
  d.p(pol(-16, 0, -11, 10, -7, -5), 'rocha', true, 1.2).p(pol(4, -8, 9, 5, 14, -5), 'rocha', true, 1.2);
  d.l('M-34 10l8-8 2 8M-14-20l10-3M26 2l6 10M-38 24l6-5', 'rochaS', 2);
  d.p(eli(-7, 17, 1.8), 'luz', false).p(eli(3, 17, 1.8), 'luz', false);
  d.p(eli(-32, 32, 9, 4.5), 'rocha', true, 1.3).p(eli(30, 33, 10, 4.5), 'rochaS', true, 1.3);
};
const masmorra: F = (d) => {
  d.sombra(0, 31, 40);
  d.p('M-34 32V-2c0-22 16-36 34-36s34 14 34 36v34z', 'pedra').p('M6-37c17 4 28 18 28 35v34H20V0c0-14-6-26-14-37z', 'pedraS', false);
  d.p('M-18 32V3c0-12 8-19 18-19s18 7 18 19v29z', 'escuro');
  d.l(traco(-10, -11, -10, 32) + traco(0, -15, 0, 32) + traco(10, -11, 10, 32) + traco(-18, 6, 18, 6) + traco(-18, 20, 18, 20), 'pedraS', 2.4);
  d.l(traco(-34, 10, -19, 10) + traco(-33, -10, -18, -5) + traco(-20, -30, -11, -17) + traco(20, -30, 11, -17) + traco(33, -10, 18, -5) + traco(34, 10, 19, 10), 'tinta', 1.2);
  d.p(eli(0, -27, 6, 5.4), 'osso', true, 1.3).p(eli(-2.3, -27, 1.6), 'escuro', false).p(eli(2.3, -27, 1.6), 'escuro', false);
  for (const x of [-42, 42]) {
    d.l(traco(x, 32, x, 6), 'madeiraS', 3.6);
    d.parte({ t: 'fogo', x, y: 1, r: 5 });
  }
};
const covil: F = (d) => {
  d.sombra(0, 31, 47);
  d.p('M-48 32l10-30 8 8 8-34 12 20 9-30 11 28 10-14 6 30 10-8 12 30q-48 9-96 0z', 'rocha');
  d.p('M-1-36l11 28 10-14 6 30 10-8 12 30q-10 2-20 3L18 2 4-12z', 'rochaS', false);
  d.p('M-24 33C-22 14-12 4 2 4s22 10 24 29q-24 4-50 0z', 'escuro');
  d.p(eli(-4, 17, 3.4, 2.4), 'fogo', false).p(eli(10, 17, 3.4, 2.4), 'fogo', false);
  d.p('M-20 34c2-8 10-10 14-6c2-6 12-6 13 1c6-4 13 0 12 5z', 'ouro', true, 1.3).l('M-12 30l3-2M2 28h4M12 32l3-1', 'luz', 2);
  d.parte({ t: 'fumaca', x: 4, y: 6 }).parte({ t: 'brilho', x: -2, y: 30, r: 4 });
};
const espada = (d: Desenho, x: number, y: number, a: number) => {
  const c = Math.cos(a), s = Math.sin(a);
  const p = (u: number, v: number): [number, number] => [x + u * c - v * s, y + u * s + v * c];
  d.p(pol(...p(-2.4, 0), ...p(-2.4, -34), ...p(0, -39), ...p(2.4, -34), ...p(2.4, 0)), 'pedraL', true, 1.4);
  d.l(traco(...p(-7, 0), ...p(7, 0)), 'ouroS', 3.6).l(traco(...p(0, 1), ...p(0, 10)), 'madeiraS', 3.4).p(eli(...p(0, 12), 2.6), 'ouro', true, 1.2);
};
const batalha: F = (d) => {
  d.sombra(0, 30, 45, 9);
  d.p('M-40 30c6-10 20-6 24-12c8-6 22 0 24 6c10-2 20 4 22 8q-35 8-70-2z', 'terraS', false, undefined, 0.75);
  d.l(traco(-24, 26, -24, -38), 'madeiraS', 3).parte({ t: 'bandeira', x: -24, y: -38, l: 24 });
  espada(d, -2, 14, -0.55);
  espada(d, 8, 14, 0.55);
  d.p('M12 14l14-4 12 5c0 10-6 17-12 19c-8-3-14-10-14-20z', 'telha').p('M26 10l12 5c0 10-6 17-12 19z', 'telhaS', false).p(eli(25, 20, 3.6), 'ouro', true, 1.2);
  d.p(eli(-34, 26, 7, 6), 'osso', true, 1.4).p(eli(-36, 26, 1.8), 'escuro', false).p(eli(-31, 26, 1.8), 'escuro', false);
  d.l(traco(36, 4, 46, -16) + traco(-8, 30, 8, 34), 'madeiraS', 2.2);
  d.parte({ t: 'aves', x: 12, y: -36 });
};
const cemiterio: F = (d) => {
  d.sombra(0, 30, 45, 10);
  const lapide = (x: number, y: number, w: number, h: number) => d.p(`M${x - w / 2} ${y}v${-h + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${y}z`, 'pedraL').p(`M${x + w * 0.12} ${y - h + 1}a${w / 2} ${w / 2} 0 0 1 ${w * 0.38} ${w / 2 - 1}V${y}h${-w * 0.3}z`, 'pedraS', false);
  const cruz = (x: number, y: number, h: number) => d.l(traco(x, y, x, y - h) + traco(x - h * 0.32, y - h * 0.68, x + h * 0.32, y - h * 0.68), 'tinta', 5.6).l(traco(x, y - 1, x, y - h + 1) + traco(x - h * 0.3, y - h * 0.68, x + h * 0.3, y - h * 0.68), 'pedraL', 3);
  d.l(traco(-30, 6, -30, -26, -20, -36) + traco(-30, -14, -40, -22) + traco(-30, -20, -24, -24), 'madeiraS', 3);
  lapide(-8, 8, 13, 22);
  cruz(14, 6, 24);
  lapide(32, 13, 12, 19);
  lapide(-27, 25, 15, 24);
  lapide(3, 29, 16, 23);
  cruz(26, 32, 22);
  d.l('M-7-6v7M-10-3h6M-27 6v9M1 14h5M0 19h7', 'pedraS', 1.6);
  d.p('M-46 33c2-6 7-6 8-1c2-5 8-4 8 1zM36 35c2-6 7-6 8-1z', 'folhaS', true, 1);
  d.parte({ t: 'aves', x: 18, y: -30 });
};
const caveira: F = (d) => {
  d.sombra(0, 31, 34);
  d.l(traco(-32, 0, 30, 30) + traco(32, 0, -30, 30), 'tinta', 11).l(traco(-32, 0, 30, 30) + traco(32, 0, -30, 30), 'osso', 7.6);
  for (const [x, y] of [[-33, -1], [31, 31], [33, -1], [-31, 31]]) d.p(eli(x, y, 5.4), 'osso', true, 1.6);
  d.p('M-24-10c0-18 11-28 24-28s24 10 24 28c0 9-5 12-8 14l-1 12q-15 6-30 0l-1-12c-3-2-8-5-8-14z', 'osso');
  d.p('M4-38c13 3 20 13 20 28c0 9-5 12-8 14l-1 12q-4 2-8 2c8-20 8-40-3-56z', 'ossoS', false);
  d.p(eli(-10, -9, 7, 8), 'escuro', false).p(eli(11, -9, 7, 8), 'escuro', false).p(pol(-3, 6, 0, -1, 3, 6), 'escuro', false);
  d.l(traco(-8, 11, -8, 18) + traco(0, 12, 0, 19) + traco(8, 11, 8, 18), 'tinta', 1.6);
  d.p(eli(-10, -8, 2.2), 'fogo', false).p(eli(11, -8, 2.2), 'fogo', false);
};
const teias: F = (d) => {
  d.sombra(0, 31, 42);
  d.p('M-38 32l4-52 8 2-2 50zM32 32l-3-56 9-1 3 57z', 'madeiraS');
  let t = '';
  const cx = 2, cy = -4;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.2;
    t += traco(cx, cy, cx + Math.cos(a) * 34, cy + Math.sin(a) * 30);
  }
  for (const r of [9, 18, 27]) {
    const p: number[] = [];
    for (let i = 0; i <= 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.2;
      p.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.9);
    }
    t += traco(...p);
  }
  d.l(t, 'tinta', 2.6, 0.45).l(t, 'branco', 1.3);
  d.l('M16-32v36', 'branco', 1.2);
  d.l('M16 10l-12-8-3 8M16 10l12-8 3 8M16 14l-14 0-4 9M16 14l14 0 4 9M16 17l-10 7 0 9M16 17l10 7 0 9', 'escuro', 2.4);
  d.p(eli(16, 16, 8, 9), 'escuro', true, 1.2).p(eli(16, 6, 5), 'escuro', true, 1.2).p(eli(14, 5, 1.3), 'vermelho', false).p(eli(18, 5, 1.3), 'vermelho', false).p(pol(16, 13, 13, 18, 16, 23, 19, 18), 'vermelho', false);
};

// ---------- caminhos ----------

const ponte: F = (d) => {
  d.p('M-20 32q6-22 2-40h36q-4 18 2 40z', 'agua', false).l('M-10 24q5-3 10 0t10 0M-8 4q4-3 8 0t8 0', 'aguaL', 2);
  d.p('M-48 16C-28-8 28-8 48 16v12H34c-4-22-64-22-68 0h-14z', 'pedra').p('M20-7c12 4 22 12 28 23v12H34c-2-10-8-15-14-18z', 'pedraS', false);
  d.p('M-48 16C-28-8 28-8 48 16v-8C28-18-28-18-48 8z', 'pedraL').l('M-34 2v8M-18-6v8M0-10v8M18-6v8M34 2v8', 'pedraS', 1.8);
  d.parte({ t: 'ondas', x: 0, y: 26, l: 18 });
};
const estalagem: F = (d) => {
  d.sombra(0, 31, 42);
  d.casa(-8, 31, 52, 62, { chamine: true });
  d.p(ret(-30, 12, 9, 9), 'luz', true, 1.2);
  d.l(traco(24, 32, 24, -14, 40, -14), 'madeiraS', 3).l(traco(29, -14, 29, -9) + traco(39, -14, 39, -9), 'tinta', 1.2);
  d.p(ret(25, -9, 18, 16), 'madeira').p(ret(30, -5, 7, 9), 'ouro', true, 1.1).l('M37-3q4 1 0 5', 'ouro', 1.8).p(ret(30, -6, 7, 3), 'branco', false);
  d.p(eli(30, 30, 6, 7), 'madeira').l(traco(24.5, 27, 35.5, 27) + traco(24.5, 33, 35.5, 33), 'tinta', 1.4);
};
const acampamento: F = (d) => {
  d.sombra(0, 31, 44);
  d.pinheiro(32, 20, 46, 24);
  d.p(pol(-42, 28, -18, -18, 8, 28), 'vela').p(pol(-18, -18, 8, 28, -10, 28), 'velaS', false).p(pol(-26, 28, -18, 2, -10, 28), 'escuro', true, 1.3);
  d.l(traco(-18, -18, -23, -28) + traco(-18, -18, -12, -28), 'madeiraS', 2).l(traco(-36, 18, -22, -8), 'telha', 3.4);
  d.l(traco(12, 34, 30, 28) + traco(12, 28, 30, 34), 'tronco', 4.4);
  for (const [x, y] of [[9, 32], [14, 37], [22, 38], [30, 36], [33, 31]]) d.p(eli(x, y, 3.2, 2.4), 'rocha', true, 1);
  d.parte({ t: 'fogo', x: 21, y: 25, r: 9 }).parte({ t: 'fumaca', x: 21, y: 12 });
};
const mina: F = (d) => {
  d.sombra(0, 31, 46);
  d.p('M-46 31l8-30 16-20 24-8 22 14 14 16 8 28q-46 8-92 0z', 'terra').p('M2-27l22 14 14 16 8 28-24 4 4-30z', 'terraS', false);
  d.p(pol(-18, 32, -15, -2, 15, -2, 18, 32), 'escuro');
  d.l(traco(-19, 33, -16, -3) + traco(19, 33, 16, -3) + traco(-21, -3, 21, -3), 'tinta', 8.4).l(traco(-19, 32, -16, -3) + traco(19, 32, 16, -3) + traco(-20, -3, 20, -3), 'madeira', 5);
  d.l(traco(-8, 36, -3, 18) + traco(10, 36, 4, 18) + traco(-6, 29, 8, 29), 'pedraL', 2);
  d.p(pol(20, 22, 40, 22, 37, 32, 23, 32), 'madeiraS').p('M22 22l4-6 5 4 4-5 4 7z', 'rocha', true, 1.2).p(eli(31, 17, 2.4), 'ouro', false).p(eli(26, 33, 3), 'escuro', true, 1).p(eli(35, 33, 3), 'escuro', true, 1);
  d.p('M-42 12l10-4 2 8zM30-4l8 6-9 2z', 'rocha', true, 1.2);
};
const moinho: F = (d) => {
  d.sombra(0, 31, 30);
  d.p(pol(-18, 31, -11, -10, 11, -10, 18, 31), 'parede').p(pol(2, -10, 11, -10, 18, 31, 6, 31), 'paredeS', false);
  d.p('M-14-10C-12-24-4-28 0-32c4 4 12 8 14 22z', 'telha').p('M0-32c4 4 12 8 14 22H4c2-9 0-16-4-22z', 'telhaS', false);
  d.portao(0, 31, 10, 15).p(ret(-6, 4, 6, 7), 'luz', true, 1.1);
  d.parte({ t: 'moinho', x: 0, y: -13, r: 34 });
  d.p('M-44 32c2-6 8-6 10-1c3-6 10-3 8 2zM24 34c2-6 9-6 10-1c3-5 10-3 8 2z', 'palha', true, 1.2);
};
const placa: F = (d) => {
  d.sombra(0, 31, 24, 6);
  d.p(ret(-3, -34, 6, 66), 'madeiraS');
  d.p(pol(-2, -32, 26, -32, 36, -24, 26, -16, -2, -16), 'madeira').p(pol(2, -12, -28, -12, -38, -4, -28, 4, 2, 4), 'palha').p(pol(-2, 8, 22, 8, 30, 15, 22, 22, -2, 22), 'madeira');
  d.l(traco(5, -27, 22, -27) + traco(5, -21, 17, -21) + traco(-28, -7, -6, -7) + traco(-24, -1, -8, -1) + traco(5, 13, 18, 13), 'tinta', 1.5);
  d.p('M-18 33c2-6 8-6 10-1c4-6 10-3 8 1zM4 34c2-6 8-5 10 0z', 'folhaS', true, 1.2);
};
const poco: F = (d) => {
  d.sombra(0, 31, 30);
  d.l(traco(-20, 12, -20, -20) + traco(20, 12, 20, -20), 'madeiraS', 4.4);
  d.p(pol(-30, -18, 0, -40, 30, -18), 'telha').p(pol(0, -40, 30, -18, 8, -18), 'telhaS');
  d.l(traco(-20, -10, 20, -10), 'tronco', 3).l(traco(2, -10, 2, 4), 'tinta', 1.4).p(pol(-4, 3, 8, 3, 6, 12, -2, 12), 'madeira', true, 1.2);
  d.p('M-26 12v14c0 4 12 7 26 7s26-3 26-7V12z', 'pedra').p('M6 18c12-1 20-3 20-6v14c0 4-10 6-20 7z', 'pedraS', false).p(eli(0, 12, 26, 7), 'pedraL').p(eli(0, 12, 18, 4), 'escuro', false);
  d.l(traco(-14, 20, -14, 29) + traco(0, 19, 0, 32) + traco(14, 20, 14, 29) + 'M-26 23q26 8 52 0', 'pedraS', 1.6);
};

// ---------- decoração ----------

const agulha = (d: Desenho, a: number, r: number, l: number) => {
  const c = Math.cos(a), s = Math.sin(a);
  const ponta = [c * r, s * r], e = [c * l - s * l, s * l + c * l], f = [c * l + s * l, s * l - c * l];
  d.p(pol(0, 0, e[0], e[1], ponta[0], ponta[1]), 'telha', true, 1.2).p(pol(0, 0, ponta[0], ponta[1], f[0], f[1]), 'branco', true, 1.2);
};
const rosa1: F = (d) => {
  d.l(eli(0, 4, 32) + eli(0, 4, 27), 'tinta', 1.4);
  d.camadas.push({ d: 'M0 0', s: false });
  const inicio = d.camadas.length;
  for (let k = 0; k < 4; k++) agulha(d, (k * Math.PI) / 2 + Math.PI / 4, 30, 5);
  for (let k = 0; k < 4; k++) agulha(d, (k * Math.PI) / 2, 42, 8);
  for (const c of d.camadas.slice(inicio)) c.d = c.d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${x} ${Number(y) + 4}`);
  d.p(eli(0, 4, 5), 'ouro', true, 1.4).l('M-4-41v-9l8 9v-9', 'tinta', 2.4);
};
const rosa2: F = (d) => {
  d.p(eli(0, 4, 36), 'vela', true, 2.4).p(eli(0, 4, 29), undefined, true, 1.2);
  let marcas = '';
  for (let k = 0; k < 32; k++) {
    const a = (k / 32) * Math.PI * 2, r = k % 4 ? 33 : 29;
    marcas += traco(Math.cos(a) * r, 4 + Math.sin(a) * r, Math.cos(a) * 36, 4 + Math.sin(a) * 36);
  }
  d.l(marcas, 'tinta', 1.2);
  d.p(pol(0, -24, 7, 4, -7, 4), 'telha').p(pol(0, -24, 7, 4, 0, 4), 'telhaS', false).p(pol(0, 32, 7, 4, -7, 4), 'pedra').p(pol(0, 32, 7, 4, 0, 4), 'pedraS', false);
  d.p(eli(0, 4, 4), 'ouro', true, 1.4).l('M-4-37v-10l8 10v-10', 'tinta', 2.4);
};
const bandeira1: F = (d) => {
  d.sombra(0, 31, 18, 5);
  d.l(traco(-14, 32, -14, -40), 'tinta', 6).l(traco(-14, 31, -14, -40), 'madeira', 3.2).p(eli(-14, -42, 3.6), 'ouro', true, 1.4);
  d.parte({ t: 'bandeira', x: -14, y: -38, l: 48 });
};
const bandeira2: F = (d) => {
  d.sombra(0, 31, 22, 5);
  d.l(traco(0, 32, 0, -42), 'tinta', 6).l(traco(0, 31, 0, -42), 'madeira', 3.2);
  d.p('M-24-34h48v44l-12-8-12 14-12-14-12 8z', 'telha').p('M0-34h24v44l-12-8L0 16z', 'telhaS', false);
  d.p(eli(0, -14, 10), 'ouro', true, 1.6).p(pol(0, -22, 3, -16, 9, -15, 4, -11, 6, -5, 0, -9, -6, -5, -4, -11, -9, -15, -3, -16), 'branco', true, 1);
  d.l(traco(-27, -35, 27, -35), 'tinta', 5).l(traco(-26, -35, 26, -35), 'madeira', 2.6).p(eli(0, -43, 3.6), 'ouro', true, 1.4);
};
const escudo = 'M-28-32h56v26C28 14 14 28 0 34C-14 28-28 14-28-6z';
const brasao1: F = (d) => {
  d.p(escudo, 'telha').p('M0-32h28v26C28 14 14 28 0 34z', 'telhaS', false);
  d.p(pol(0, -22, 5, -10, 18, -9, 8, -1, 12, 14, 0, 6, -12, 14, -8, -1, -18, -9, -5, -10), 'ouro', true, 1.6).p(escudo, undefined, true, 3);
};
const brasao2: F = (d) => {
  d.p(escudo, 'pedraL').p('M-28-32H0v32h-28zM0 0h28v-6C28 14 14 28 0 34z', 'telha', false);
  d.l('M0-32v66M-28 0h56', 'tinta', 1.6).p(escudo, undefined, true, 3);
  d.p(pol(-20, -36, -20, -46, -10, -40, 0, -48, 10, -40, 20, -46, 20, -36), 'ouro', true, 1.6);
};
const dragao: F = (d) => {
  d.p('M-4-6C-14-30-34-34-48-28c8 2 10 8 9 12c6-3 12 0 13 6c5-3 11-1 12 5c4-3 8-2 10 1z', 'telha').p('M10-8C18-30 34-38 48-34c-7 4-9 9-8 13c-6-2-11 1-11 7c-5-2-10 0-10 6c-3-2-6-2-8 0z', 'telha');
  d.p('M-48-28c14-6 34-2 44 22l-4 3C-18-24-34-30-48-28zM48-34C34-38 18-30 10-8l4 4C20-24 34-34 48-34z', 'telhaS', false);
  d.p('M-30 30c14 6 30 0 30-12c0-8-8-12-6-20c2-6 10-8 14-4c2-8 12-10 16-4l10 4-4 6c-6 0-10-2-12 2c-4 8 6 10 4 20c-2 14-22 24-40 18c-6-2-10-6-12-10z', 'telha');
  d.p('M4 6c4 8 8 10 6 18c-4 8-14 12-24 10c14-4 18-10 16-18c0-4-2-8 2-10z', 'ouro', false);
  d.p(eli(17, -8, 2.2), 'luz', true, 1).l('M-30 30c-6 0-10-4-10-8l-8 2 4-10', 'tinta', 2).p('M8-13l-2-10 8 8z', 'ouro', true, 1.2);
  d.l('M34-4q6 2 8 6', 'fogo', 3);
};
/** enrolado, dormindo em cima do ouro */
const dragaoDormindo: F = (d) => {
  d.sombra(0, 30, 46, 11);
  d.p('M-42 30c6-12 18-12 24-8c6-10 24-10 30-2c10-6 26 0 30 12q-42 8-84-2z', 'ouro', true, 1.8);
  for (const [x, y] of [[-28, 30], [-8, 28], [18, 30], [32, 31]]) d.p(eli(x, y, 4, 2.4), 'ouroS', false);
  d.p('M-34 10C-40-20-4-34 20-22C40-12 44 16 26 24C8 32-18 30-26 20C-10 24 16 22 20 6C24-10-2-16-14-4C-20 2-24 12-34 10z', 'telha');
  d.p('M20-22C40-12 44 16 26 24C14 29 0 29-10 26C18 26 32 14 30-2C28-10 26-18 20-22z', 'telhaS', false);
  d.p('M-12-14C-4-42 22-46 38-32c-8 0-10 4-9 8c-6-1-9 2-9 6c-6-3-11 0-11 4c-6-3-12-2-21 0z', 'telha').p('M-4-18C6-34 20-40 38-32C26-36 8-30-4-18z', 'telhaS', false);
  d.p('M-26 20C-36 22-48 16-48 6c0-4 4-8 10-7l2-9 6 7 6-8 1 11c8 4 9 14 2 20z', 'telha');
  d.l('M-38 8q4-3 8 0', 'tinta', 2).p(eli(-44, 9, 1.4), 'escuro', false).l('M-48 13q8 3 14 0', 'tinta', 1.4);
  d.l('M-18-12l-3-7M-4-19l-1-8M12-19l3-7M27-10l7-4', 'ouro', 3).parte({ t: 'fumaca', x: -48, y: 4 });
};
/** em voo, de lado, cuspindo fogo */
const dragaoVoando: F = (d) => {
  d.p(eli(8, 36, 26, 5), 'sombra', false);
  d.p('M-6-4C-8-26 8-44 34-48c-7 6-9 11-6 15c-7-1-10 3-9 8c-6-2-10 1-8 7c-6 1-8 6-4 14z', 'telhaS');
  d.p('M-26-6c8-6 20-4 28 2c10 6 18 6 24 0c4-5 10-6 18-2c-8 0-10 4-12 9c-6 12-20 16-34 10c-10-4-16-9-24-9z', 'telha');
  d.p('M-22 0c10 2 16 10 28 12c8 2 18-1 22-6c-4 12-18 16-32 10c-8-3-12-9-18-16z', 'ouro', false);
  d.p('M42-8l8-6-3 8 6 6-9 2-4-4z', 'telha', true, 1.6);
  d.p('M-24-7c-6-10-16-10-20-5l-4 6 6 2 8 0c-2 4 0 8 6 8c4 0 8-4 8-8z', 'telha').p('M-30-12l-1-10 7 8M-38-12l-4-9 8 6', 'ouro', true, 1.2).p(eli(-37, -7, 1.6), 'luz', true, 1);
  d.p('M2 0C0-20 14-36 40-36c-8 5-9 10-7 14c-7-1-10 3-9 9c-6-2-10 1-8 7c-5 0-10 2-12 8z', 'telha').l('M3-2C10-20 22-32 40-36M10-6L32-22M12 0l12-14', 'telhaS', 2.2);
  d.p('M-47-4c-6 4-8 10-5 16c2-4 4-5 7-4c0 4 2 7 6 8c-1-6 0-10 4-14z', 'fogo', 'tinta', 1.2).p('M-44 0c-2 3-3 6-1 9c1-3 3-4 5-3c-1-3 0-5 0-6z', 'fogoL', false);
  d.l('M4 14l-4 10M18 14l2 11', 'tinta', 3.4).parte({ t: 'fogo', x: -46, y: 8, r: 4 });
};
const estatuaDeDragao: F = (d) => {
  d.sombra(0, 33, 38, 8);
  d.p(ret(-26, 18, 52, 16), 'pedra', false).p(ret(4, 18, 22, 16), 'pedraS', false).p(ret(-26, 18, 52, 16), undefined);
  d.p(ret(-30, 13, 60, 7), 'pedraL').l('M-16 26h12M6 28h10', 'tinta', 1.4, 0.5);
  d.p('M-2-12C-12-34-32-40-46-34c8 3 9 8 8 12c6-2 11 0 11 5c5-2 10 0 10 5c5-1 10 2 13 10z', 'pedraS').p('M10-12C20-34 36-40 46-34c-8 3-9 8-8 12c-6-2-10 0-10 5c-5-2-9 0-9 5c-5-1-8 2-9 6z', 'pedraS');
  d.p('M-14 13c-2-14 4-22 8-27c2-6 0-12-4-14l-8 2-8-4 8-7c4-6 14-6 18-1c6 6 6 14 4 22c10 8 16 16 12 29z', 'pedra');
  d.p('M4-20c6 6 2 12 0 18c10 6 12 10 10 15h-4c2-12-8-16-14-20c6-4 10-8 8-13z', 'pedraS', false);
  d.p('M12 13c10 2 18-2 18-10c6 8 0 16-10 17z', 'pedra', true, 1.6).p('M-7-34l-2-9 7 6M1-30l5-8 2 9', 'pedraL', true, 1.3);
  d.p(eli(-14, -29, 1.8), 'escuro', false).l('M-8 13v-12M2 13c0-6 2-10 6-12', 'tinta', 1.8);
};
const aves: F = (d) => {
  d.parte({ t: 'aves', x: 0, y: 0, e: 2.4 });
};
const nuvem: F = (d) => {
  d.p('M-40 18c-12 0-12-18 2-18c-2-14 18-22 26-10c4-18 34-16 34 2c14-8 28 4 22 16c8 2 6 10-2 10z', 'branco').p('M-44 14c8 4 20 2 24 0c6 6 22 6 28 0c8 6 26 4 36-2c6 4 2 10-4 10h-80c-4 0-6-4-4-8z', 'pedraL', false);
  d.l('M-30 26h34M8 30h28M-18 32h12', 'pedra', 2.4);
};
const faixa: F = (d) => {
  d.p('M-48-6l20-2v26l-20 3 8-13zM48-6l-20-2v26l20 3-8-13z', 'telhaS');
  d.p('M-34-14q34-10 68 0v26q-34-10-68 0z', 'vela').p('M-34 4q34-10 68 0v8q-34-10-68 0z', 'velaS', false).l('M-26-8q26-6 52 0M-26 6q26-6 52 0', 'telha', 2);
  d.p('M-34-14v26l6 6V-9zM34-14v26l-6 6V-9z', 'telha', true, 1.4);
};

export const DESENHOS: Record<string, readonly F[]> = {
  cidade: [cidade1, cidade2, cidade3],
  capital: [capital],
  vila: [vila1, vila2, vila3],
  aldeia: [aldeia],
  casa: [casa],
  fazenda: [fazenda],
  tendas: [tendas],
  castelo: [castelo1, castelo2, castelo3],
  torre: [torre1, torre2, torre3],
  forte: [forte],
  portao: [portao],
  fortaleza: [fortaleza],
  vigia: [vigia],
  muralha: [muralha],
  templo: [templo1, templo2, templo3],
  mago: [mago],
  menires: [menires],
  obelisco: [obelisco],
  altar: [altar],
  portal: [portal],
  'arvore-sagrada': [arvoreSagrada],
  cristal: [cristal],
  montanha: [montanha1, montanha2, montanha3],
  vulcao: [vulcao],
  arvore: [arvore1, arvore2, arvore3],
  bosque: [bosque],
  'arvore-morta': [arvoreMorta],
  rochas: [rochas],
  oasis: [oasis],
  cachoeira: [cachoeira],
  colina: [colina],
  porto: [porto],
  farol: [farol],
  navio: [navio1, navio2, navio3],
  barco: [barco],
  serpente: [serpente],
  kraken: [kraken],
  baleia: [baleia],
  redemoinho: [redemoinho],
  recife: [recife],
  ruina: [ruina1, ruina2, ruina3],
  caverna: [caverna],
  masmorra: [masmorra],
  covil: [covil],
  batalha: [batalha],
  cemiterio: [cemiterio],
  caveira: [caveira],
  teias: [teias],
  ponte: [ponte],
  estalagem: [estalagem],
  acampamento: [acampamento],
  mina: [mina],
  moinho: [moinho],
  placa: [placa],
  poco: [poco],
  rosa: [rosa1, rosa2],
  bandeira: [bandeira1, bandeira2],
  brasao: [brasao1, brasao2],
  dragao: [dragao, dragaoDormindo, dragaoVoando],
  ninho: [ninhoDeDragao(3), ninhoDeDragao(2)],
  ossada: [cranioDeDragao, ossadaDeDragao],
  'estatua-dragao': [estatuaDeDragao],
  aves: [aves],
  nuvem: [nuvem],
  faixa: [faixa],
  ...DESENHOS_DE_BIOMA,
  ...DESENHOS_DE_CRIATURAS,
};
