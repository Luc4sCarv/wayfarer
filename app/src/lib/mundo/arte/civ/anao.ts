// Arquitetura anã: atarracada e pesada. Paredes de granito inclinadas para dentro, telhados em degraus ou de lajes em
// bico, portas de seis lados, chaminés enormes, cobre e ferro.
import { pol, traco, type Tinta } from '../formas';
import { ARDOSIA, COBRE, FERRO, GRANITO, KX, MADEIRA, Obra, PEDRA, PEDRA_CLARA, type Material, type P3 } from '../obra';
import { casas, inscrever, x0De, type Porta } from '../registro';

/** porta de seis lados com a moldura de pedra */
function portaHex(o: Obra, x: number, w: number, h: number, z = 0, f: Tinta = 'madeiraS') {
  const m = w / 2;
  const forma = (mm: number, hh: number): P3[] => [[x - mm, 0, z], [x - mm, hh * 0.62, z], [x - mm * 0.55, hh, z], [x + mm * 0.55, hh, z], [x + mm, hh * 0.62, z], [x + mm, 0, z]];
  o.face(forma(m + 2.5, h + 3), 'granitoL').face(forma(m, h), f, true, 1.1);
  if (f === 'madeiraS') o.linha([[x - m, h * 0.3, z], [x + m, h * 0.3, z]], 'ferroS', 1.8).linha([[x - m, h * 0.62, z], [x + m, h * 0.62, z]], 'ferroS', 1.8);
  return o;
}
const janelinha = (o: Obra, x: number, y: number, z = 0) => o.bloco(x - 4.5, x + 4.5, z - 1, z, y + 7, y + 9.5, ['granitoL', 'granito']).janela(x, y, 6, 7, z);
/** faixa em zigue-zague de cobre */
function faixa(o: Obra, x0: number, x1: number, y: number, z = 0, cor: Tinta = 'cobre') {
  const n = Math.max(3, Math.round((x1 - x0) / 7));
  const pts: P3[] = [];
  for (let i = 0; i <= n * 2; i++) pts.push([x0 + ((x1 - x0) * i) / (n * 2), y + (i % 2 ? 3.4 : 0), z]);
  o.linha(pts, 'tinta', 2.6).linha(pts, cor, 1.3);
}
function juntas(o: Obra, x0: number, x1: number, y0: number, y1: number, z = 0) {
  let k = 0;
  for (let y = y0 + 6; y < y1 - 2; y += 8, k++) {
    o.linha([[x0 + 2, y, z], [x1 - 2, y, z]], 'granitoS', 1, 0.8);
    for (let x = x0 + 8 + (k % 2) * 8; x < x1 - 4; x += 16) o.linha([[x, y - 8, z], [x, y, z]], 'granitoS', 1, 0.8);
  }
}
/** chaminé quadrada e grossa, com a coroa */
function chamine(o: Obra, x: number, z: number, l: number, y0: number, y1: number, fumaca = true) {
  o.bloco(x - l / 2, x + l / 2, z, z + l, y0, y1, GRANITO).bloco(x - l / 2 - 2, x + l / 2 + 2, z - 2, z + l + 2, y1, y1 + 4, PEDRA_CLARA).topo(x - l / 2 - 2, x + l / 2 + 2, z - 2, z + l + 2, y1 + 4, 'ferroS');
  if (fumaca) o.fumaca(x, y1 + 6, z + l / 2);
}
/** o braseiro aceso */
function braseiro(o: Obra, x: number, z: number, h = 10) {
  o.bloco(x - 2, x + 2, z, z + 4, 0, h, FERRO).face([[x - 6, h + 5, z], [x + 6, h + 5, z], [x + 3.5, h, z], [x - 3.5, h, z]], 'ferro');
  o.fogo(x, h + 7, z, 3.6);
}
function bigorna(o: Obra, x: number, z: number, k = 1) {
  o.face([[x - 7 * k, 0, z], [x + 7 * k, 0, z], [x + 4 * k, 4 * k, z], [x - 4 * k, 4 * k, z]], 'ferroS').bloco(x - 3 * k, x + 3 * k, z, z + 4 * k, 4 * k, 8 * k, FERRO);
  o.face([[x - 13 * k, 12 * k, z], [x - 6 * k, 8 * k, z], [x + 9 * k, 8 * k, z], [x + 9 * k, 13 * k, z], [x - 6 * k, 13 * k, z]], 'ferro');
  o.face([[x - 6 * k, 13 * k, z], [x + 9 * k, 13 * k, z], [x + 9 * k, 13 * k, z + 6 * k], [x - 6 * k, 13 * k, z + 6 * k]], 'ferro');
}
/** um anão: baixo, largo e barbudo */
function anao(o: Obra, x: number, z: number, roupa: Tinta = 'telha') {
  const [a, b] = o.p([x, 0, z]);
  o.d.p(pol(a - 4.5, b, a - 4, b - 7, a + 4, b - 7, a + 4.5, b), roupa, true, 1);
  o.d.p(`M${a - 3} ${b - 7}a3 3 0 0 1 6 0z`, 'ferro', true, 0.9).p(pol(a - 2.6, b - 6.6, a + 2.6, b - 6.6, a, b - 1.6), 'cobre', true, 0.8);
}

// ---------- casas ----------

casas('ana', 'a-casa-bloco', 'Casa de pedra', 76, 42, 30, 3, (o, v, porta) => {
  const w = 42, d = 30, h = 23, x0 = x0De(w, d), x1 = x0 + w;
  o.sombra(x0, x1, 0, d, h);
  o.talude(x0, x1, 0, d, 0, h, 3, GRANITO);
  juntas(o, x0 + 2, x1 - 2, 0, h);
  o.bloco(x0 - 1, x1 + 1, -1, d + 1, h, h + 5, PEDRA_CLARA).topo(x0 - 1, x1 + 1, -1, d + 1, h + 5, 'pedra');
  faixa(o, x0 + 1, x1 - 1, h + 0.8, -1);
  if (v === 2) o.talude(x0 + 5, x1 - 5, 4, d - 4, h + 5, h + 13, 5, ['cobre', 'cobreS'], 'cobre');
  else {
    o.talude(x0 + 5, x1 - 5, 4, d - 4, h + 5, h + 11, 2, GRANITO, 'granitoL');
    if (v === 1) o.talude(x0 + 12, x1 - 12, 9, d - 9, h + 11, h + 17, 2, GRANITO, 'granitoL');
  }
  if (porta === 'frente') {
    portaHex(o, x0 + 13, 13, 17);
    janelinha(o, x0 + 31, 8);
  } else if (porta === 'oeste') {
    portaHex(o, x0 + 9, 12, 16);
    janelinha(o, x0 + 24, 8);
    janelinha(o, x0 + 35, 8);
  } else if (porta === 'leste') {
    janelinha(o, x0 + 12, 8);
    janelinha(o, x0 + 29, 8);
    o.face([[x1, 0, 8], [x1, 0, 22], [x1 - 2, 12, 20], [x1 - 2, 16, 17], [x1 - 2, 16, 13], [x1 - 2, 12, 10]], 'madeiraS', true, 1.2);
  } else {
    janelinha(o, x0 + 12, 8);
    janelinha(o, x0 + 30, 8);
  }
  chamine(o, x1 - 9, d * 0.45, 9, h + 5, h + (v === 1 ? 26 : 22), v !== 2);
}, { busca: 'anão lar granito', cor: false });

casas('ana', 'a-casa-rocha', 'Casa escavada na rocha', 80, 46, 26, 2, (o, v, porta) => {
  const x0 = -30, x1 = 22, h = v ? 40 : 34;
  o.sombra(x0, x1, 0, 24, h * 0.7);
  // a pedra grande em que a casa foi talhada
  o.face([[x0 - 3, 0, 4], [x0 - 5, h * 0.42, 6], [x0 + 6, h * 0.86, 8], [x0 + 20, h + 3, 10], [x1 - 6, h * 0.9, 10], [x1 + 7, h * 0.55, 12], [x1 + 8, 0, 14], [x1 - 2, 0, 0]], 'rocha', true, 1.8);
  o.face([[x0 + 20, h + 3, 10], [x1 - 6, h * 0.9, 10], [x1 + 7, h * 0.55, 12], [x1 + 8, 0, 14], [x1 - 2, 0, 0], [x1 - 5, h * 0.5, 6], [x1 - 14, h * 0.68, 8]], 'rochaS', false);
  o.linha([[x0 + 1, h * 0.55, 6], [x0 + 10, h * 0.66, 7], [x0 + 16, h * 0.62, 8]], 'rochaS', 1.4).linha([[x0 + 9, h * 0.84, 8], [x0 + 20, h * 0.94, 9]], 'rochaL', 2.4);
  // a fachada talhada
  const fx0 = porta === 'leste' ? -10 : porta === 'oeste' ? -30 : -22, fx1 = fx0 + 32;
  o.talude(fx0, fx1, -3, 2, 0, 22, 2.5, GRANITO);
  o.bloco(fx0 - 1, fx1 + 1, -4, 3, 22, 27, PEDRA_CLARA);
  faixa(o, fx0 + 1, fx1 - 1, 23, -4, v ? 'ouro' : 'cobre');
  if (porta === 'costas') {
    janelinha(o, fx0 + 9, 8, -3);
    janelinha(o, fx0 + 23, 8, -3);
  } else {
    portaHex(o, fx0 + 11, 13, 17, -3);
    o.disco(fx0 + 25, 12, 4, -3, 'luz', 1.4).disco(fx0 + 25, 12, 4, -3, 'luz', 0.6);
  }
  chamine(o, v ? x0 + 8 : x1 - 6, 10, 7, h * 0.7, h + 9);
}, { busca: 'anão caverna toca montanha' });

casas('ana', 'a-casa-pico', 'Casa de lajes em bico', 80, 40, 30, 3, (o, v, porta) => {
  const w = 40, d = 30, h = 17, x0 = x0De(w, d), x1 = x0 + w, xm = (x0 + x1) / 2;
  const t: Material = v === 2 ? COBRE : v === 1 ? ['granito', 'granitoS'] : ARDOSIA;
  o.sombra(x0, x1, 0, d, 28);
  o.talude(x0, x1, 0, d, 0, h, 2, GRANITO);
  juntas(o, x0 + 1, x1 - 1, 0, h);
  // as duas águas, em lajes quebradas
  o.face([[xm, h + 25, 0], [xm, h + 25, d], [x1 - 6, h + 15, d], [x1 - 6, h + 15, 0]], t[0]);
  o.face([[x1 - 6, h + 15, 0], [x1 - 6, h + 15, d], [x1 + 4, h, d], [x1 + 4, h, 0]], t[1]);
  o.face([[x0 - 4, h, 0], [x0 + 6, h + 15, 0], [xm, h + 25, 0], [x1 - 6, h + 15, 0], [x1 + 4, h, 0]], 'granitoL');
  const borda: P3[] = [[x0 - 4, h, -1], [x0 + 6, h + 15, -1], [xm, h + 25, -1], [x1 - 6, h + 15, -1], [x1 + 4, h, -1]];
  o.linha(borda, 'tinta', 6).linha(borda, t[0], 3.4);
  o.linha([[x0 - 2, h, -1], [x1 + 2, h, -1]], 'tinta', 3.6).linha([[x0 - 2, h, -1], [x1 + 2, h, -1]], 'cobreS', 1.6);
  o.face([[xm, h + 16, -1], [xm + 4.5, h + 10, -1], [xm, h + 4, -1], [xm - 4.5, h + 10, -1]], 'luz', true, 1.3);
  o.disco(xm, h + 26, 2.4, -1, v === 2 ? 'ouro' : 'cobre');
  if (porta === 'frente') {
    portaHex(o, x0 + 13, 13, 15);
    janelinha(o, x0 + 30, 4);
  } else if (porta === 'oeste') {
    portaHex(o, x0 + 9, 11, 14);
    janelinha(o, x0 + 28, 4);
  } else if (porta === 'leste') {
    janelinha(o, x0 + 12, 4);
    o.face([[x1, 0, 8], [x1, 0, 21], [x1 - 1, 13, 18], [x1 - 1, 13, 11]], 'madeiraS', true, 1.2);
  } else {
    janelinha(o, x0 + 11, 4);
    janelinha(o, x0 + 29, 4);
  }
  if (v !== 2) chamine(o, x1 - 8, d * 0.55, 8, h + 8, h + 32);
}, { busca: 'anão telhado pedra' });

/** torre quadrada de anão: corpo inclinado, coroa que avança e degraus no alto */
function torreAna(o: Obra, x: number, z: number, l: number, h: number, o2: { fogo?: boolean; cobre?: boolean; bandeira?: boolean } = {}) {
  o.talude(x, x + l, z, z + l, 0, h - 10, l * 0.09, GRANITO);
  juntas(o, x + l * 0.1, x + l * 0.9, 0, h - 12, z + l * 0.06);
  for (let y = 14; y < h - 24; y += 22) o.bloco(x + l / 2 - 3, x + l / 2 + 3, z + l * 0.05, z + l * 0.05, y, y + 11, ['escuro', 'escuro']);
  // os cachorros que seguram a coroa
  for (const k of [0.16, 0.5, 0.84]) o.face([[x + l * k - 2.5, h - 10, z + 1], [x + l * k + 2.5, h - 10, z + 1], [x + l * k + 2.5, h - 17, z + 2], [x + l * k - 2.5, h - 14, z + 2]], 'granitoS', true, 1);
  o.bloco(x - 2, x + l + 2, z - 2, z + l + 2, h - 10, h, PEDRA_CLARA).topo(x - 2, x + l + 2, z - 2, z + l + 2, h, 'pedra');
  faixa(o, x - 1, x + l + 1, h - 7, z - 2);
  if (o2.cobre) o.talude(x + 1, x + l - 1, z + 1, z + l - 1, h, h + l * 0.55, l * 0.34, COBRE, 'cobre');
  else {
    const c = l * 0.2;
    for (const [px, pz] of [[x - 2, z + l - c + 2], [x + l - c + 2, z + l - c + 2], [x - 2, z - 2], [x + l - c + 2, z - 2]]) o.bloco(px, px + c, pz, pz + c, h, h + c, GRANITO).topo(px, px + c, pz, pz + c, h + c, 'granitoL');
    if (o2.fogo) {
      o.bloco(x + l / 2 - 4, x + l / 2 + 4, z + l / 2 - 4, z + l / 2 + 4, h, h + 6, FERRO);
      o.fogo(x + l / 2, h + 13, z + l / 2, 6);
    }
  }
  if (o2.bandeira) o.bandeira(x + l / 2, h + (o2.cobre ? l * 0.55 : 6), z + l / 2, 13);
}

casas('ana', 'a-casa-rica', 'Casa do clã', 138, 90, 40, 2, (o, v, porta) => {
  const d = 36, x0 = x0De(88, d), x1 = x0 + 88, h = 34;
  torreAna(o, x0 - 2, 14, 22, 54, { cobre: true });
  torreAna(o, x1 - 22, 14, 22, 54, { cobre: true, bandeira: true });
  o.sombra(x0 + 12, x1 - 12, 0, d, h);
  o.talude(x0 + 14, x1 - 14, 0, d, 0, h, 3, GRANITO);
  juntas(o, x0 + 16, x1 - 16, 0, h);
  o.bloco(x0 + 12, x1 - 12, -2, d + 1, h, h + 5, PEDRA_CLARA).topo(x0 + 12, x1 - 12, -2, d + 1, h + 5, 'pedra');
  faixa(o, x0 + 14, x1 - 14, h + 1, -2, v ? 'ouro' : 'cobre');
  const xm = (x0 + x1) / 2;
  // o frontão em degraus
  for (const [k, y] of [[24, h + 5], [16, h + 12], [8, h + 19]]) o.bloco(xm - k, xm + k, 0, 8, y, y + 7, GRANITO).topo(xm - k, xm + k, 0, 8, y + 7, 'granitoL');
  o.disco(xm, h + 15, 5, -0.5, v ? 'ouro' : 'cobre', 1.4).disco(xm, h + 15, 2, -0.5, 'escuro', 0.6);
  if (porta === 'costas') {
    for (const x of [xm - 20, xm, xm + 20]) janelinha(o, x, 14);
  } else {
    const px = porta === 'leste' ? xm + 8 : porta === 'oeste' ? xm - 8 : xm;
    portaHex(o, px, 18, 24);
    for (const x of [xm - 22, xm + 22]) if (Math.abs(x - px) > 16) janelinha(o, x, 12);
    braseiro(o, px - 15, -6, 8);
    braseiro(o, px + 15, -6, 8);
  }
  torreAna(o, x0 - 4, -4, 20, 42, { bandeira: true });
  torreAna(o, x1 - 16, -4, 20, 42);
  chamine(o, xm + 18, 26, 9, h + 5, h + 30);
}, { busca: 'anão nobre rico família' });

// ---------- comércio ----------

inscrever('ana', 'comercio', 'a-forja', 'Grande forja', 150, [100, 36], [0, 1].map((v) => (o: Obra) => {
  o.chao(-70, 58, -20, 40, 'granito', 0.45);
  const x0 = -60, x1 = 26, d = 36, h = 36;
  o.sombra(x0, x1, 0, d, h);
  chamine(o, x0 + 16, 16, 24, 0, 92);
  o.talude(x0, x1, 0, d, 0, h, 3, GRANITO);
  juntas(o, x0 + 2, x1 - 2, 0, h);
  o.bloco(x0 - 1, x1 + 1, -2, d, h, h + 6, PEDRA_CLARA).topo(x0 - 1, x1 + 1, -2, d, h + 6, 'pedra');
  faixa(o, x0 + 1, x1 - 1, h + 1.4, -2, v ? 'ouro' : 'cobre');
  o.talude(x0 + 34, x1 - 6, 4, d - 4, h + 6, h + 18, 7, v ? ARDOSIA : COBRE, v ? 'ardosia' : 'cobre');
  chamine(o, x1 - 12, 14, 12, h + 6, h + 32, false);
  // a boca da fornalha
  o.arco(-10, 0, 32, 28, -0.5, 'escuro');
  o.fogo(-18, 5, -1, 6).fogo(-9, 6, -1, 8).fogo(0, 4, -1, 5);
  janelinha(o, x0 + 14, 12);
  bigorna(o, 36, -8, 1.2);
  anao(o, 22, -12, 'ferroS');
  anao(o, -36, -10, 'telha');
  for (const [x, z] of [[44, 10], [52, 10], [48, 4]]) o.bloco(x - 4, x + 4, z, z + 6, 0, 4, COBRE).topo(x - 4, x + 4, z, z + 6, 4, 'cobre');
}), { busca: 'ferreiro armas metal anão' });

inscrever('ana', 'comercio', 'a-cervejaria', 'Cervejaria', 132, [92, 32], [0, 1].map((v) => (o: Obra) => {
  const x0 = -54, x1 = 14, d = 34, h = 30;
  o.sombra(x0, 46, 0, d, h);
  o.talude(x0, x1, 0, d, 0, h, 3, GRANITO);
  juntas(o, x0 + 2, x1 - 2, 0, h);
  o.face([[x0 - 4, h, 0], [x0 + 8, h + 18, 0], [(x0 + x1) / 2, h + 26, 0], [x1 - 8, h + 18, 0], [x1 + 4, h, 0]], v ? 'cobre' : 'ardosia', true, 1.8);
  o.face([[(x0 + x1) / 2, h + 26, 0], [x1 - 8, h + 18, 0], [x1 + 4, h, 0], [x1 + 4, h, d], [x1 - 8, h + 18, d], [(x0 + x1) / 2, h + 26, d]], v ? 'cobreS' : 'ardosiaS');
  o.linha([[x0 - 3, h, -1], [x1 + 3, h, -1]], 'tinta', 4).linha([[x0 - 3, h, -1], [x1 + 3, h, -1]], 'cobre', 2);
  portaHex(o, x0 + 20, 16, 22);
  janelinha(o, x0 + 48, 10);
  // o tonel gigante, deitado
  o.face([[20, 0, 2], [48, 0, 2], [44, 8, 2], [24, 8, 2]], 'madeiraS');
  o.cilindro(34, 12, 17, 4, 22, MADEIRA);
  o.disco(34, 22, 18, -2, 'madeira', 2).disco(34, 22, 13, -2, 'madeiraS', 1.2).disco(34, 22, 3, -2, 'ferroS', 1);
  o.linha([[34, 8, -2], [34, 36, -2]], 'madeiraS', 1.2).linha([[24, 22, -2], [44, 22, -2]], 'madeiraS', 1.2);
  o.barril(x0 + 2, -8, 5, 10).barril(x0 + 40, -9, 5, 10);
  anao(o, -18, -10, 'folha');
  anao(o, 10, -12, 'agua');
  chamine(o, x0 + 6, 18, 10, h, h + 36);
}), { busca: 'taverna cerveja hidromel anão' });

inscrever('ana', 'comercio', 'a-mercado', 'Mercado de pedra', 140, [110, 36], [0, 1].map((v) => (o: Obra) => {
  o.chao(-64, 52, -16, 40, 'granitoL', 0.7);
  const x0 = -56, x1 = 36, d = 30, h = 28;
  o.sombra(x0, x1, 0, d, h);
  for (const x of [x0 + 5, (x0 + x1) / 2, x1 - 5]) o.talude(x - 6, x + 6, d - 8, d, 0, h, 1.5, GRANITO);
  for (const [x, cor] of [[x0 + 22, 'cobre'], [x1 - 22, 'ferro']] as const) {
    o.bloco(x - 14, x + 14, 6, 14, 0, 9, MADEIRA).topo(x - 14, x + 14, 6, 14, 9, 'madeira');
    for (let i = -10; i <= 10; i += 5) o.disco(x + i, 12, 3, 6, i % 2 ? cor : 'ouro', 0.9);
    anao(o, x, 18, v ? 'agua' : 'telha');
  }
  for (const x of [x0 + 5, (x0 + x1) / 2, x1 - 5]) o.talude(x - 6, x + 6, -4, 4, 0, h, 1.5, GRANITO);
  o.bloco(x0 - 2, x1 + 2, -6, d + 2, h, h + 7, PEDRA_CLARA).topo(x0 - 2, x1 + 2, -6, d + 2, h + 7, 'pedra');
  faixa(o, x0, x1, h + 1.6, -6, v ? 'ouro' : 'cobre');
  o.talude(x0 + 6, x1 - 6, 0, d - 4, h + 7, h + 15, 4, GRANITO, 'granitoL');
  o.talude(x0 + 22, x1 - 22, 4, d - 10, h + 15, h + 23, 4, GRANITO, 'granitoL');
  o.caixote(x0 - 8, -10, 9).barril(x1 + 8, -8);
}), { busca: 'feira banca minério anão' });

// ---------- templo e sede ----------

inscrever('ana', 'fe', 'a-templo', 'Templo na montanha', 260, [184, 70], [0, 1].map((v) => (o: Obra) => {
  o.chao(-112, 92, -34, 50, 'granito', 0.4);
  // a montanha
  o.sombra(-100, 76, 20, 70, 110);
  o.face([[-110, 0, 34], [-92, 56, 40], [-66, 74, 44], [-42, 118, 50], [-20, 138, 52], [2, 112, 52], [30, 122, 50], [52, 76, 46], [82, 52, 42], [96, 0, 40]], 'rocha', true, 2);
  o.face([[-20, 138, 52], [2, 112, 52], [30, 122, 50], [52, 76, 46], [82, 52, 42], [96, 0, 40], [46, 0, 40], [56, 50, 46], [22, 92, 50], [8, 74, 52]], 'rochaS', false);
  o.face([[-42, 118, 50], [-20, 138, 52], [2, 112, 52], [-8, 114, 52], [-14, 122, 52], [-24, 110, 52], [-30, 120, 50]], 'neve', true, 1.2);
  // a fachada talhada
  o.talude(-62, 50, 6, 30, 0, 78, 7, GRANITO);
  juntas(o, -54, 42, 0, 74, 12);
  o.bloco(-58, 46, 4, 20, 78, 88, PEDRA_CLARA).topo(-58, 46, 4, 20, 88, 'pedra');
  faixa(o, -56, 44, 80, 4, v ? 'ouro' : 'cobre');
  for (const [k, y] of [[34, 88], [22, 98], [10, 108]]) o.bloco(-6 - k, -6 + k, 6, 18, y, y + 10, GRANITO).topo(-6 - k, -6 + k, 6, 18, y + 10, 'granitoL');
  o.disco(-6, 101, 8, 5, v ? 'ouro' : 'cobre', 1.6).disco(-6, 101, 3.4, 5, 'escuro', 0.8);
  portaHex(o, -6, 40, 56, 6, 'escuro');
  o.linha([[-6, 0, 6], [-6, 56, 6]], 'ferroS', 1.6);
  for (const x of [-48, 36]) {
    o.talude(x - 10, x + 10, -6, 8, 0, 66, 3, GRANITO);
    o.bloco(x - 12, x + 12, -8, 10, 66, 76, PEDRA_CLARA).topo(x - 12, x + 12, -8, 10, 76, 'pedra');
    // o rosto talhado no pilar
    o.face([[x - 6, 46, -7], [x + 6, 46, -7], [x + 7, 36, -7], [x, 22, -7], [x - 7, 36, -7]], 'granitoL', true, 1.3);
    o.face([[x - 7, 46, -8], [x + 7, 46, -8], [x + 4, 54, -8], [x - 4, 54, -8]], v ? 'ouro' : 'cobre', true, 1.3);
    o.linha([[x - 3.5, 43, -8], [x - 1, 43, -8]], 'tinta', 2).linha([[x + 1, 43, -8], [x + 3.5, 43, -8]], 'tinta', 2);
  }
  for (let i = 0; i < 4; i++) o.bloco(-30 - (4 - i) * 4, 18 + (4 - i) * 4, -20 + i * 4, 4, i * 2.5, (i + 1) * 2.5, PEDRA_CLARA).topo(-30 - (4 - i) * 4, 18 + (4 - i) * 4, -20 + i * 4, 4, (i + 1) * 2.5, 'pedraL');
  braseiro(o, -66, -18, 16);
  braseiro(o, 54, -18, 16);
  anao(o, -16, -26, 'telha');
  anao(o, 6, -26, 'agua');
}), { busca: 'anão santuário caverna' });

inscrever('ana', 'poder', 'a-salao', 'Salão do rei sob a pedra', 300, [220, 80], [0, 1].map((v) => (o: Obra) => {
  const t: Material = v ? ARDOSIA : COBRE, topo: Tinta = v ? 'ardosia' : 'cobre';
  o.chao(-132, 112, -40, 70, 'granitoL', 0.75);
  torreAna(o, -114, 46, 30, 92, { cobre: true, bandeira: true });
  torreAna(o, 70, 46, 30, 92, { cobre: true, bandeira: true });
  o.sombra(-102, 82, 6, 62, 80);
  // três andares de pirâmide
  o.talude(-102, 82, 8, 62, 0, 40, 6, GRANITO, 'granitoL');
  juntas(o, -96, 76, 0, 38, 10);
  o.talude(-74, 54, 18, 56, 40, 70, 6, GRANITO, 'granitoL');
  faixa(o, -70, 50, 62, 20, 'ouro');
  o.talude(-46, 26, 26, 50, 70, 94, 6, GRANITO, 'granitoL');
  o.talude(-34, 14, 30, 46, 94, 116, 16, t, topo);
  o.bandeira(-10, 116, 38, 20);
  for (let x = -64; x <= 46; x += 18) o.bloco(x - 3, x + 3, 19, 19, 46, 58, ['luz', 'luz']);
  for (const x of [-26, -10, 6]) o.disco(x, 83, 4, 27, 'luz', 1.3);
  // o portal
  o.talude(-42, 22, -6, 10, 0, 50, 4, PEDRA_CLARA, 'pedra');
  o.face([[-42, 50, -6], [-28, 68, -6], [8, 68, -6], [22, 50, -6]], 'granito', true, 1.8);
  faixa(o, -38, 18, 50.5, -7, 'ouro');
  portaHex(o, -10, 34, 46, -7, 'escuro');
  // a bigorna do reino sobre o portal
  o.face([[-22, 62, -8], [-16, 57, -8], [2, 57, -8], [2, 63, -8], [-16, 63, -8]], 'ouro', true, 1.2);
  for (let i = 0; i < 4; i++) o.bloco(-34 - (4 - i) * 5, 14 + (4 - i) * 5, -30 + i * 6, -6, i * 2.5, (i + 1) * 2.5, PEDRA_CLARA).topo(-34 - (4 - i) * 5, 14 + (4 - i) * 5, -30 + i * 6, -6, (i + 1) * 2.5, 'pedraL');
  for (const x of [-84, -64, 44, 64]) {
    portaHex(o, x, 12, 18, 8, 'luz');
  }
  for (const x of [-58, 38]) braseiro(o, x, -20, 14);
  torreAna(o, -124, -10, 28, 62, { fogo: true });
  torreAna(o, 82, -10, 28, 62, { fogo: true });
  anao(o, -30, -36, 'ouro');
  anao(o, 10, -36, 'ouro');
}), { busca: 'anão rei palácio trono sede do poder' });

// ---------- defesa e monumento ----------

inscrever('ana', 'defesa', 'a-torre', 'Torre anã', 150, [52, 28], [0, 1].map((v) => (o: Obra) => {
  const l = 38, x = -(l + KX * l) / 2;
  o.sombra(x, x + l, 0, l, 80);
  torreAna(o, x, 0, l, 92, { fogo: !v, cobre: !!v, bandeira: !!v });
  portaHex(o, x + l / 2, 14, 18, 2);
}), { busca: 'vigia farol anão' });

/** pano de muralha anã: grosso, inclinado, de ameias quadradas e grandes */
function panoAnao(o: Obra, x0: number, x1: number, z0: number, z1: number, h: number) {
  o.sombra(x0, x1, z0, z1, h);
  o.talude(x0, x1, z0, z1, 0, h, 2, GRANITO, 'granitoL');
  juntas(o, x0 + 1, x1 - 1, 0, h, z0 + 1);
  faixa(o, x0 + 2, x1 - 2, h - 8, z0 + 1);
  const n = Math.max(2, Math.round((x1 - x0) / 18));
  for (let i = 0; i < n; i++) {
    const a = x0 + 2 + (i * (x1 - x0 - 4)) / n;
    o.bloco(a, a + 9, z0 + 2, z0 + 8, h, h + 8, GRANITO).topo(a, a + 9, z0 + 2, z0 + 8, h + 8, 'granitoL');
  }
}
inscrever('ana', 'defesa', 'a-muro', 'Muralha anã', 96, [78, 16], [(o: Obra) => panoAnao(o, -40, 34, 0, 14, 30)], { busca: 'muro pedra anão' });
inscrever('ana', 'defesa', 'a-portao', 'Portão anão', 130, [100, 22], [0, 1].map((v) => (o: Obra) => {
  panoAnao(o, -30, 24, 6, 18, 40);
  portaHex(o, -3, 26, 32, 5, v ? 'escuro' : 'madeiraS');
  o.disco(-3, 38, 4.5, 4, 'ouro');
  torreAna(o, -52, -2, 22, 52, { fogo: true });
  torreAna(o, 26, -2, 22, 52, { fogo: true });
}), { busca: 'porta muralha anão' });
inscrever('ana', 'defesa', 'a-torre-muro', 'Bastião anão', 96, [38, 18], [0, 1].map((v) => (o: Obra) => {
  o.sombra(-19, 9, -2, 24, 44);
  torreAna(o, -19, -2, 28, 46, { fogo: !!v, bandeira: !!v });
}), { cor: true, busca: 'torre muralha anão' });

inscrever('ana', 'rua', 'a-monumento', 'Monumento anão', 130, [70, 30], [0, 1].map((v) => (o: Obra) => {
  o.sombra(-32, 24, 0, 30, 40);
  o.talude(-34, 26, -6, 28, 0, 10, 3, GRANITO, 'granitoL');
  o.talude(-26, 18, 0, 22, 10, 26, 3, PEDRA_CLARA, 'pedra');
  faixa(o, -23, 15, 17, 1);
  if (v) {
    bigorna(o, -2, 6, 2.6);
    o.linha([[-10, 34, 2], [12, 60, 2]], 'tinta', 6).linha([[-10, 34, 2], [12, 60, 2]], 'madeira', 3.4);
    o.bloco(5, 21, 0, 6, 55, 68, FERRO).topo(5, 21, 0, 6, 68, 'ferro');
    return;
  }
  // o rei barbudo, de machado
  o.face([[-20, 26, 8], [-22, 52, 8], [-12, 62, 8], [6, 62, 8], [16, 52, 8], [14, 26, 8]], 'granito', true, 1.8);
  o.face([[-13, 58, 7], [7, 58, 7], [9, 44, 7], [-3, 28, 7], [-15, 44, 7]], 'granitoL', true, 1.5);
  o.linha([[-8, 50, 6], [-6, 36, 6]], 'granitoS', 1.2).linha([[2, 50, 6], [0, 36, 6]], 'granitoS', 1.2);
  o.disco(-3, 66, 8.5, 6, 'pedra', 1.5);
  o.face([[-13, 68, 5], [7, 68, 5], [4, 78, 5], [-10, 78, 5]], 'cobre', true, 1.5);
  o.linha([[-13, 72, 5], [-20, 80, 5]], 'tinta', 3).linha([[7, 72, 5], [14, 80, 5]], 'tinta', 3);
  o.linha([[18, 26, 2], [18, 74, 2]], 'tinta', 4.6).linha([[18, 26, 2], [18, 74, 2]], 'madeira', 2.4);
  o.face([[18, 76, 1], [30, 80, 1], [32, 66, 1], [18, 70, 1]], 'ferro', true, 1.4);
}), { busca: 'estátua herói bigorna anão' });
