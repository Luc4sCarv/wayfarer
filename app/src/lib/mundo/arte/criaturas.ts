// Criaturas, marcos e guerra do mapa do mundo (etapa 4). Mesma régua dos outros ícones: contorno, volume, luz do
// noroeste e sombra no chão. "telha" é a cor de destaque (nos exércitos, a cor do lado).
import { Desenho, eli, pol, ret, traco } from './formas';

type F = (d: Desenho) => void;

// ---------- criaturas ----------

const gigante: F = (d) => {
  d.sombra(0, 36, 38, 8);
  d.p(pol(-18, 36, -20, 10, -4, 10, -6, 36), 'couro').p(pol(6, 36, 4, 10, 20, 10, 18, 36), 'couroS');
  d.p('M-26-18c6-10 46-10 52 0l-6 32q-20 8-40 0z', 'pele').p('M8-24c10 0 16 2 18 6l-6 32q-8 4-18 4c10-14 12-28 6-42z', 'peleS', false);
  d.p('M-22 4q22 8 44 0l-2 14-8-4-6 8-8-6-8 6-6-8-6 4z', 'couro');
  d.l('M-26-14l-14 16 4 14M26-14l12 10 4-14', 'tinta', 13).l('M-26-14l-14 16 4 14', 'pele', 8.6).l('M26-14l12 10 4-14', 'peleS', 8.6);
  d.p(eli(0, -30, 14, 13), 'pele').p('M-12-27q12 8 24 0q0 20-12 22q-12-2-12-22z', 'couroS').l('M-9-34l6 2M9-34l-6 2', 'tinta', 2.6).p(eli(-5, -29, 2), 'escuro', false).p(eli(5, -29, 2), 'escuro', false);
  d.p('M36-18l4-28q2-10 10-6t2 14l-10 24z', 'madeira').p(eli(43, -38, 2.4), 'ferro').p(eli(47, -30, 2.4), 'ferro');
};
const hidra: F = (d) => {
  d.p(eli(0, 28, 48, 14), 'agua', false).l('M-40 34h22M18 36h22', 'aguaL', 2.6);
  const cabeca = (pescoco: string, x: number, y: number, vira: number) => {
    d.l(pescoco, 'tinta', 13).l(pescoco, 'folhaS', 9).l(pescoco, 'folha', 4);
    d.p(`M${x} ${y - 9}q${vira * 12}-4 ${vira * 20} 6l${-vira * 8} 2 ${vira * 6} 6q${-vira * 12} 6 ${-vira * 20}-2z`, 'folha', true, 2);
    d.p(eli(x + vira * 6, y - 4, 2), 'ouro', false).l(`M${x - vira * 2} ${y - 9}l${-vira * 6}-7`, 'tinta', 2.6);
  };
  cabeca('M-4 18C-18 10-34 4-30-14', -30, -16, -1);
  cabeca('M8 18C22 8 36 8 30-12', 30, -14, 1);
  cabeca('M2 16C-10-4 12-16 0-34', 0, -36, 1);
  d.p('M-30 30c0-18 14-22 30-22s30 4 30 22q-30 10-60 0z', 'folha').p('M12 10c12 4 18 10 18 20q-10 3-22 4c8-8 10-16 4-24z', 'folhaS', false).l('M-18 14q6 8 0 18M-4 10q6 10 0 24M10 10q6 8 2 20', 'folhaS', 2.2);
};
const grifo: F = (d) => {
  d.p(eli(6, 38, 28, 6), 'sombra', false);
  d.p('M-4-6C-6-30 14-46 42-44c-8 4-10 9-7 13c-7-1-10 3-9 8c-6-2-10 1-8 7c-6 1-9 6-6 14z', 'madeira').p('M2-6C6-22 18-34 34-38c-6 6-6 10-4 12c-8 2-10 6-9 10c-6 0-8 4-7 10z', 'madeiraS', false);
  d.p('M-18-4c8-6 26-6 34 2c8 8 4 20-6 22H-10C-22 16-26 4-18-4z', 'palha').p('M16-2c8 8 4 20-6 22H0c14-4 20-12 16-22z', 'palhaS', false);
  d.l('M-12 16l-6 16-6 2M2 18l0 16-6 2M14 14l10 16-4 4', 'tinta', 8).l('M-12 16l-6 16-6 2M2 18l0 16-6 2M14 14l10 16-4 4', 'palha', 4.4);
  d.p('M20 4c14 2 20-6 18-18c6 6 10 2 10-4c4 14-6 30-24 28z', 'palha', true, 1.8);
  d.p('M-20-2c-10-8-14-22-6-28c10-6 22 2 20 14l-2 14z', 'branco').p('M-28-28l-8-10 12 4z', 'branco').p('M-29-22c-8-2-15 2-15 14c4-5 7-6 11-4l4-2z', 'ouro').p(eli(-22, -21, 2.4), 'escuro', false);
  d.p('M-14-12C-16-34-2-48 20-50c-6 6-6 10-2 12c-7 2-9 6-7 10c-6 1-8 5-6 10c-5 2-9 8-10 14z', 'couro').l('M-11-18C-8-32 2-42 14-46M-8-12L8-26', 'couroS', 2.2);
};
const lobos: F = (d) => {
  const lobo = (x: number, y: number, k: number, cor: 'ferro' | 'granito' | 'ferroS', uiva: boolean) => {
    const X = (v: number) => x + v * k, Y = (v: number) => y + v * k;
    d.p(eli(X(4), Y(20), 24 * k, 5 * k), 'sombra', false);
    d.l(`M${X(-10)} ${Y(4)}v${15 * k}M${X(-3)} ${Y(5)}v${14 * k}M${X(10)} ${Y(5)}v${14 * k}M${X(17)} ${Y(3)}v${16 * k}`, 'tinta', 6.4 * k).l(`M${X(-10)} ${Y(4)}v${15 * k}M${X(-3)} ${Y(5)}v${14 * k}M${X(10)} ${Y(5)}v${14 * k}M${X(17)} ${Y(3)}v${16 * k}`, cor, 3 * k);
    d.p(`M${X(-16)} ${Y(0)}C${X(-12)} ${Y(-10)} ${X(12)} ${Y(-10)} ${X(22)} ${Y(-4)}L${X(34)} ${Y(-12)}C${X(34)} ${Y(-2)} ${X(28)} ${Y(4)} ${X(20)} ${Y(6)}C${X(6)} ${Y(12)} ${X(-12)} ${Y(10)} ${X(-16)} ${Y(0)}z`, cor, true, 2);
    // o que uiva: pescoço erguido, orelha para trás e o focinho aberto para o céu
    if (uiva) d.p(pol(X(-16), Y(4), X(-22), Y(-8), X(-24), Y(-18), X(-36), Y(-32), X(-32), Y(-35), X(-23), Y(-27), X(-27), Y(-38), X(-22), Y(-37), X(-16), Y(-26), X(-6), Y(-26), X(-12), Y(-18), X(-8), Y(-6), X(-4), Y(-2)), cor, true, 2).l(traco(X(-34), Y(-32), X(-25), Y(-25)), 'tinta', 1.8).p(eli(X(-19), Y(-23), 2 * k), 'ouro', false);
    else d.p(pol(X(-10), Y(-6), X(-14), Y(-18), X(-18), Y(-12), X(-23), Y(-18), X(-25), Y(-8), X(-38), Y(-2), X(-36), Y(4), X(-22), Y(4), X(-12), Y(6)), cor, true, 2).p(eli(X(-25), Y(-4), 1.8 * k), 'ouro', false).p(eli(X(-36), Y(0), 2 * k), 'escuro', false);
  };
  lobo(10, -6, 1.06, 'ferroS', true);
  lobo(-6, 18, 0.9, 'granito', false);
};
const aranha: F = (d) => {
  d.p(eli(4, 30, 40, 9), 'sombra', false);
  const pernas = 'M-10 0L-30-20-46 0M-12 6L-36-2-46 22M-10 12L-30 12-36 34M-4 16L-16 24-16 38M10 0L30-20 46 0M12 6L36-2 46 22M10 12L30 12 36 34M4 16L16 24 16 38';
  d.l(pernas, 'tinta', 7.4).l(pernas, 'roxoS', 3.6);
  d.p(eli(0, -10, 22, 20), 'escuro').p(eli(-7, -18, 8, 6), 'roxoS', false).p('M0-20l7 9-4 2 6 9-9-5-9 5 6-9-4-2z', 'vermelho', false);
  d.p(eli(0, 14, 14, 11), 'escuro');
  for (const [x, y, r] of [[-6, 12, 3.2], [6, 12, 3.2], [-10, 8, 1.8], [10, 8, 1.8], [-2, 9, 1.6], [2, 9, 1.6]]) d.p(eli(x, y, r), 'vermelho', false);
  d.l('M-5 22q-2 8 2 10M5 22q2 8-2 10', 'osso', 3);
};
const verme: F = (d) => {
  d.p(eli(0, 26, 48, 15), 'areia', true, 2).p(eli(0, 26, 30, 9), 'areiaS', false);
  const corpo = 'M2 28C-2 6 30-2 24-20C20-34 0-34-10-24';
  d.l(corpo, 'tinta', 31).l(corpo, 'adobeS', 26).l('M-2 26C-6 6 24-4 20-20C17-30 2-31-8-23', 'adobe', 14);
  d.l('M-8 14q14 4 24-2M4 0q12 8 24 4M14-12q8 10 20 10M10-32q0 10 8 18', 'couroS', 2.6);
  d.p(eli(-14, -18, 15, 17), 'adobe').p(eli(-16, -17, 10, 12), 'sangue').p(eli(-17, -16, 4.6, 6), 'escuro', false);
  d.l('M-24-25l4 5M-10-27l-3 6M-27-13l6-1M-6-13l-6-1M-22-6l3-6M-11-6l-2-6', 'osso', 3);
  d.p('M-34 30q8-14 20-6zM16 32q10-18 26-4z', 'areia').parte({ t: 'fumaca', x: 30, y: 22 });
};

// ---------- marcos ----------

const arvoreMundo: F = (d) => {
  d.sombra(0, 38, 46, 9);
  d.p('M-24 40q14-8 14-30q0-14-10-22h40q-10 8-10 22q0 22 14 30l-14-3-4 6-6-6-6 6-4-6z', 'tronco').p('M10-12q-10 8-10 22q0 22 14 30l-10-2c-10-18-6-36 0-50z', 'madeiraS', false);
  d.p('M-30-6c-18 2-24-18-8-24c-8-16 16-26 26-18c4-12 26-12 30 0c14-8 32 4 26 16c16 6 10 28-8 26c-4 10-20 10-24 2c-8 8-22 8-26 0c-4 6-12 6-16-2z', 'folha');
  d.p('M44-30c16 6 10 28-8 26c-4 10-20 10-24 2c-6 6-14 7-20 4c24 2 48-8 52-32z', 'folhaS', false);
  d.p(eli(-22, -30, 14, 9), 'folhaL', false).p(eli(8, -40, 12, 7), 'folhaL', false);
  for (const [x, y] of [[-30, -16], [-4, -24], [22, -26], [30, -12], [8, -10]]) d.p(eli(x, y, 3), 'ouro', true, 1.2);
  d.p('M-4 38V26c0-10 10-10 10 0v12z', 'escuro').p(eli(1, 6, 4, 6), 'luz').parte({ t: 'brilho', x: -30, y: -18, r: 4 }).parte({ t: 'brilho', x: 22, y: -28, r: 4 }).parte({ t: 'aves', x: -30, y: -40, e: 1.4 });
};
const colosso: F = (d) => {
  d.sombra(0, 36, 36, 8);
  d.p(ret(-30, 26, 60, 12), 'granito').p(ret(4, 26, 26, 12), 'granitoS', false);
  d.p(pol(-15, 26, -13, -8, -3, -8, -4, 26), 'pedra').p(pol(5, 26, 3, -8, 13, -8, 16, 26), 'pedraS');
  d.p('M-18-24q18-8 36 0l-4 24h-28z', 'pedra').p('M4-27q9 0 14 3l-4 24H6z', 'pedraS', false).p('M-15 0h30l4 12q-19 6-38 0z', 'pedraS');
  d.p(eli(0, -34, 8, 9), 'pedra').p(pol(-9, -38, -6, -48, -2, -41, 0, -49, 3, -41, 7, -48, 9, -38), 'ouro');
  d.l('M-18-20l-10 14 6 10M18-20l10-8 0-14', 'tinta', 11).l('M-18-20l-10 14 6 10', 'pedra', 7).l('M18-20l10-8 0-14', 'pedraS', 7);
  d.l('M28-42v-6M-22 6v32', 'tinta', 5).l('M28-42v-6M-22 6v32', 'granitoL', 2.4).p(eli(28, -48, 6), 'luz').parte({ t: 'fogo', x: 28, y: -50, r: 6 });
};
const cratera: F = (d) => {
  d.p(eli(0, 8, 48, 30), 'terra', true, 2.4).p(eli(0, 6, 36, 21), 'terraS', true, 2).p(eli(2, 10, 26, 14), 'escuro', false);
  d.p('M-36 6c4-28 68-28 72 0c-10-14-62-14-72 0z', 'rochaS', false);
  d.p('M-8 8l6-10 12 2 6 10-8 8-12-2z', 'ferroS').p('M-2-2l12 2 6 10-8-2z', 'ferro', false).p(eli(2, 8, 4), 'fogo', false).p(eli(1, 7, 1.8), 'fogoL', false);
  d.l('M-46 18l-4 10M44 24l6 8M-30-18l-8-10M28-20l8-12M0 38l2 10', 'terraS', 4);
  d.p('M-44 30l8-8 8 8zM30 34l6-10 10 10z', 'rocha', true, 1.8).parte({ t: 'fumaca', x: 4, y: -4 }).parte({ t: 'brilho', x: 2, y: 8, r: 8 });
};
const espadaCravada: F = (d) => {
  d.sombra(6, 32, 42, 10);
  d.p('M-36 32q8-16 24-12t18-4q18-4 28 16q-34 10-70 0z', 'rocha').p('M6 16q18-4 28 16q-12 4-24 4z', 'rochaS', false);
  d.p(pol(-6, 24, -11, -24, 5, -25, 8, 20, 2, 28), 'granitoL').p(pol(-3, -25, 5, -25, 8, 20, 2, 28), 'granito', false).l('M-3-18l3 36', 'granitoS', 2);
  d.p('M-28-24q6-10 26-8t26-6l2 9q-12 6-28 6t-24 7z', 'ouro').p('M-2-32q14 1 26-6l2 9q-12 6-28 6z', 'ouroS', false);
  d.p(pol(-9, -31, -10, -45, 0, -46, 1, -32), 'couro').l('M-9-35l10-3M-10-40l10-3', 'couroS', 2.2).p(eli(-5, -49, 6, 5), 'ouro').p(eli(-3, -28, 3.4), 'vermelho');
  d.l('M-22 30l-10 8M20 30l12 8M-6 32l-2 10', 'tinta', 2.4).parte({ t: 'brilho', x: -3, y: -10, r: 6 }).parte({ t: 'aves', x: 26, y: -40, e: 1.3 });
};
const navioEncalhado: F = (d) => {
  d.p(eli(0, 28, 48, 13), 'areia', true, 2);
  d.p('M-42 8l12-6 56-14 18-10-2 14q-8 26-28 34l-38 4z', 'madeira').p('M42-8q-8 26-28 34l-38 4-6-8q38 4 72-30z', 'madeiraS', false);
  d.l('M-36 10l74-22M-30 19l58-18', 'madeiraS', 2.4).p('M-6 8l10 2 2 12-10 4-6-8z', 'escuro').p(eli(20, -2, 3.4), 'escuro');
  d.l('M-10 0l-10-48M16-10l18-30', 'tinta', 7).l('M-10 0l-10-48M16-10l18-30', 'madeira', 3.6).l('M-32-34l30-4', 'tinta', 4);
  d.p('M-31-33l27-4-3 14-7-3-2 10-7-6-5 5z', 'parede', true, 2).p('M-14-35l10-2-3 14-7-3z', 'paredeS', false);
  d.p('M-44 30q12-12 30-2t24 2z', 'areia').p('M14 34q10-16 30-6z', 'areiaS', false).l('M-48 38h20M22 40h22', 'aguaL', 3);
};

// ---------- guerra ----------

const tenda = (d: Desenho, x: number, y: number, k: number) => {
  d.p(pol(x - 11 * k, y, x, y - 17 * k, x + 11 * k, y), 'telha', true, 1.8).p(pol(x, y - 17 * k, x + 11 * k, y, x + 3 * k, y), 'telhaS', false).p(pol(x - 3 * k, y, x, y - 7 * k, x + 3 * k, y), 'escuro', false);
};
/** a cidade no meio, cercada de tendas e estacas */
const cerco: F = (d) => {
  d.p(eli(0, 6, 48, 36), 'terra', true, 1.8).p(eli(0, 4, 30, 22), 'grama', false);
  tenda(d, -22, -20, 0.9);
  tenda(d, 4, -28, 0.9);
  tenda(d, 28, -18, 0.9);
  d.torre(-10, 10, 10, 24, 'ameias').torre(12, 10, 10, 20, 'ameias').muro(-17, 19, 18, 9).portao(1, 18, 7, 8);
  d.p(eli(2, -16, 5, 3), 'fogo', false).parte({ t: 'fumaca', x: 4, y: -18 }).parte({ t: 'fogo', x: 2, y: -15, r: 4 });
  tenda(d, -38, 8, 1);
  tenda(d, 39, 10, 1);
  tenda(d, -22, 36, 1);
  tenda(d, 2, 40, 1);
  tenda(d, 26, 35, 1);
  d.l('M-34 22l7 7M-27 22l-7 7M30 22l7 7M37 22l-7 7M-12 28l7 7M-5 28l-7 7', 'madeira', 3);
};
const catapulta: F = (d) => {
  d.sombra(2, 30, 44, 9);
  d.l('M-34 20h64M-28 8h58', 'tinta', 10).l('M-34 20h64', 'madeira', 6).l('M-28 8h58', 'madeiraS', 6);
  d.l('M-12 16L0-16l12 32M-6 0h12', 'tinta', 8.4).l('M-12 16L0-16l12 32M-6 0h12', 'madeira', 4.6);
  d.l('M22 14L-28-28', 'tinta', 9).l('M22 14L-28-28', 'madeira', 5.4);
  d.p('M-42-34q4 16 22 8l-6-10z', 'ferro').p(eli(-31, -34, 8), 'rocha').p(eli(-33, -36, 2.6), 'rochaL', false);
  d.p(ret(16, 8, 14, 14), 'ferroS').p(eli(1, -16, 3.4), 'ferro');
  for (const x of [-24, 22]) {
    d.p(eli(x, 26, 11), 'madeiraS').p(eli(x, 26, 6), 'madeira', false).l(`M${x - 8} 26h16M${x} 18v16`, 'tinta', 2).p(eli(x, 26, 2.6), 'ferro');
  }
  d.p(eli(36, 26, 6), 'rocha').p(eli(43, 31, 5), 'rochaS');
  d.l('M0-18v-20', 'tinta', 2.4).parte({ t: 'bandeira', x: 0, y: -38, l: 16 });
};
/** fileiras de soldados com o estandarte; a cor de destaque é a do lado */
const exercito = (v: number): F => (d) => {
  d.p(eli(2, 22, 48, 20), 'sombra', false);
  const soldado = (x: number, y: number, lanca: boolean) => {
    if (lanca) d.l(traco(x + 6, y + 6, x + 6, y - 24), 'tinta', 2.6).p(pol(x + 3.6, y - 23, x + 6, y - 31, x + 8.4, y - 23), 'granitoL', true, 1.2);
    d.p(`M${x - 6} ${y + 8}v-10q6-6 12 0v10z`, 'telha', true, 1.6).p(eli(x, y - 9, 5, 5.4), 'ferro', true, 1.6).p(eli(x, y - 6.6, 3, 2.4), 'pele', false);
    d.p(eli(x - 4, y + 2, 4.6, 6), 'telhaS', true, 1.6).p(eli(x - 4, y + 2, 1.6), 'ouro', false);
  };
  if (v === 0) {
    for (let f = 0; f < 3; f++) for (let c = 0; c < 4; c++) soldado(-27 + c * 17 + f * 4, -6 + f * 15, f === 0);
    d.l('M-38 16v-58', 'tinta', 5).l('M-38 16v-58', 'madeira', 2.4).p('M-38-42h22l-5 9 5 9h-22z', 'telha').p(eli(-30, -33, 3.4), 'ouro').p(eli(-38, -45, 2.6), 'ouro');
  } else {
    // cunha de cavalaria
    const cavaleiro = (x: number, y: number) => {
      d.l(`M${x - 8} ${y + 6}v9M${x - 2} ${y + 7}v8M${x + 7} ${y + 7}v8M${x + 12} ${y + 5}v10`, 'tinta', 4.4).l(`M${x - 8} ${y + 6}v9M${x - 2} ${y + 7}v8M${x + 7} ${y + 7}v8M${x + 12} ${y + 5}v10`, 'couroS', 2);
      d.p(`M${x - 11} ${y + 2}q4-7 20-3l7-2-3 9q-6 6-18 4z`, 'couro', true, 1.6).p(pol(x - 10, y + 3, x - 17, y - 8, x - 12, y - 11, x - 4, y), 'couro', true, 1.6);
      d.p(`M${x - 3} ${y - 2}v-9q5-4 9 0v10z`, 'telha', true, 1.6).p(eli(x + 1.6, y - 16, 4.2), 'ferro', true, 1.6);
      d.l(traco(x + 8, y, x - 18, y - 17), 'tinta', 2.4);
    };
    cavaleiro(14, -18);
    cavaleiro(26, 8);
    cavaleiro(-14, -4);
    cavaleiro(4, 22);
    d.l('M34 0v-42', 'tinta', 4.6).l('M34 0v-42', 'madeira', 2.2).p('M34-42h-22l5 9-5 9h22z', 'telha').p(eli(26, -33, 3.4), 'ouro');
  }
};

export const DESENHOS_DE_CRIATURAS: Record<string, readonly F[]> = {
  gigante: [gigante],
  hidra: [hidra],
  grifo: [grifo],
  lobos: [lobos],
  'aranha-gigante': [aranha],
  'verme-de-areia': [verme],
  'arvore-mundo': [arvoreMundo],
  'estatua-colossal': [colosso],
  cratera: [cratera],
  'espada-cravada': [espadaCravada],
  'navio-encalhado': [navioEncalhado],
  cerco: [cerco],
  catapulta: [catapulta],
  exercito: [exercito(0), exercito(1)],
};
