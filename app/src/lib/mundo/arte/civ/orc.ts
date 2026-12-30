// Arquitetura orc e goblin: nada é reto. Tendas de couro, barracos tortos de tábua remendada, montes de barro com
// presas, ossos, caveiras, estacas irregulares, ferro enferrujado e panos rasgados.
import { eli, pol, ret, traco, type Tinta } from '../formas';
import { COURO, FERRO, KX, KY, MADEIRA, Obra, OSSO, type Material, type P3 } from '../obra';
import { casas, inscrever, x0De, type Porta } from '../registro';

const q = (v: number) => Math.round(v * 10) / 10;
const LAMA: Material = ['terra', 'terraS'];
const PODRE: Material = ['madeira', 'madeiraS'];

/** um espeto de madeira ou osso, fino na ponta, podendo curvar */
function espeto(o: Obra, x: number, y: number, z: number, xx: number, yy: number, cor: Tinta = 'madeiraS', w = 3.4, curva = 0) {
  const [a, b] = o.p([x, y, z]), [c, e] = o.p([xx, yy, z]);
  const n = Math.hypot(c - a, e - b) || 1, nx = (-(e - b) / n) * (w / 2), ny = ((c - a) / n) * (w / 2);
  const mx = (a + c) / 2 + nx * curva, my = (b + e) / 2 + ny * curva;
  o.d.p(`M${q(a + nx)} ${q(b + ny)}Q${q(mx + nx / 2)} ${q(my + ny / 2)} ${q(c)} ${q(e)}Q${q(mx - nx / 2)} ${q(my - ny / 2)} ${q(a - nx)} ${q(b - ny)}z`, cor, true, 1.2);
}
/** presa de marfim, curvada para dentro */
function presa(o: Obra, x: number, y: number, z: number, h: number, lado: number, w = 6) {
  const [a, b] = o.p([x, y, z]);
  o.d.p(`M${q(a)} ${q(b)}Q${q(a + lado * h * 0.52)} ${q(b - h * 0.48)} ${q(a - lado * h * 0.04)} ${q(b - h)}Q${q(a + lado * h * 0.2)} ${q(b - h * 0.46)} ${q(a - lado * w)} ${q(b - h * 0.04)}z`, 'osso', true, 1.4);
  o.d.l(`M${q(a - lado * w * 0.3)} ${q(b - 2)}Q${q(a + lado * h * 0.3)} ${q(b - h * 0.47)} ${q(a)} ${q(b - h * 0.9)}`, 'ossoS', 1.3);
}
/** pano rasgado pendurado */
function trapo(o: Obra, x: number, y: number, z: number, w: number, h: number, cor: Tinta = 'sangue') {
  const [a, b] = o.p([x, y, z]);
  o.d.p(pol(a, b, a + w, b + 1, a + w - 1, b + h, a + w * 0.7, b + h * 0.6, a + w * 0.45, b + h * 1.1, a + w * 0.25, b + h * 0.7, a, b + h * 0.95), cor, true, 1.1);
}
/** remendo pregado */
function remendo(o: Obra, x: number, y: number, z: number, w: number, h: number, cor: Tinta) {
  o.face([[x, y, z], [x + w, y + 1.4, z], [x + w - 1, y + h, z], [x + 1.4, y + h - 1.6, z]], cor, true, 0.9);
  for (const [dx, dy] of [[1.6, 1.8], [w - 2.4, 2.8], [w - 2.6, h - 1.8], [2.6, h - 2.8]]) {
    const [a, b] = o.p([x + dx, y + dy, z - 0.2]);
    o.d.p(eli(a, b, 0.7), 'escuro', false);
  }
}
/** olhos brilhando no escuro */
function olhos(o: Obra, x: number, y: number, z: number) {
  const [a, b] = o.p([x, y, z]);
  o.d.p(eli(a - 2.2, b, 1.2), 'fogoL', false).p(eli(a + 2.2, b, 1.2), 'fogoL', false);
}
function goblin(o: Obra, x: number, z: number, grande = false, roupa: Tinta = 'couroS') {
  const [a, b] = o.p([x, 0, z]), k = grande ? 1.35 : 1;
  o.d.p(eli(a + 2, b, 4.6 * k, 1.5 * k), 'sombra', false);
  o.d.p(pol(a - 3.4 * k, b, a - 2.6 * k, b - 7 * k, a + 2.6 * k, b - 7 * k, a + 3.4 * k, b), roupa, true, 1);
  o.d.p(pol(a - 3 * k, b - 10 * k, a - 7 * k, b - 13 * k, a - 2 * k, b - 12 * k), 'folhaL', true, 0.9);
  o.d.p(pol(a + 3 * k, b - 10 * k, a + 7 * k, b - 13 * k, a + 2 * k, b - 12 * k), 'folhaL', true, 0.9);
  o.d.p(eli(a, b - 9.6 * k, 3.2 * k), 'folhaL', true, 1);
}
/** tenda cônica de couro: paus saindo no alto, remendos e a aba aberta */
function tenda(o: Obra, x: number, z: number, r: number, h: number, couro: Material, aberta = true, ang = 0) {
  const [a, b] = o.p([x, 0, z]), ry = r * 0.34, t = b - h, ta = a + ang;
  for (const [dx, dy] of [[-9, -13], [8, -15], [1, -18]]) o.d.l(`M${q(ta)} ${q(t + 4)}l${dx} ${dy}`, 'tinta', 3.4).l(`M${q(ta)} ${q(t + 4)}l${dx} ${dy}`, 'madeira', 1.6);
  o.d.p(`M${q(a - r)} ${q(b)}Q${q(a - r * 0.45)} ${q(b - h * 0.55)} ${q(ta)} ${q(t)}Q${q(a + r * 0.5)} ${q(b - h * 0.5)} ${q(a + r)} ${q(b)}a${q(r)} ${q(ry)} 0 0 1 ${q(-r * 2)} 0z`, couro[0], true, 1.6);
  o.d.p(`M${q(ta)} ${q(t)}Q${q(a + r * 0.5)} ${q(b - h * 0.5)} ${q(a + r)} ${q(b)}q${q(-r * 0.2)} ${q(ry * 0.8)} ${q(-r * 0.55)} ${q(ry * 0.92)}Q${q(a + r * 0.2)} ${q(b - h * 0.45)} ${q(ta)} ${q(t)}z`, couro[1], false);
  o.d.l(`M${q(ta)} ${q(t)}Q${q(a - r * 0.1)} ${q(b - h * 0.45)} ${q(a - r * 0.62)} ${q(b + ry * 0.7)}M${q(a - r * 0.6)} ${q(b - h * 0.3)}l${q(r * 0.34)} ${q(-h * 0.04)}`, couro[1], 1.4);
  if (aberta) {
    o.d.p(`M${q(a - r * 0.34)} ${q(b + ry * 0.92)}L${q(a)} ${q(b - h * 0.46)}L${q(a + r * 0.32)} ${q(b + ry * 0.93)}z`, 'escuro', true, 1.3);
    o.d.p(`M${q(a)} ${q(b - h * 0.46)}L${q(a + r * 0.32)} ${q(b + ry * 0.93)}L${q(a + r * 0.56)} ${q(b + ry * 0.5)}z`, couro[1], true, 1.2);
  }
  o.d.l(`M${q(ta - 5)} ${q(t + 8)}l10 -3`, 'tinta', 1.6);
}

// ---------- casas ----------

casas('orc', 'g-tenda', 'Tenda de couro', 80, 40, 28, 3, (o, v, p) => {
  const c: Material = v === 1 ? LAMA : v === 2 ? ['couroS', 'madeiraS'] : COURO;
  tenda(o, 0, 8, 22 + v * 1.5, 40 + v * 3, c, p === 'frente' || p === 'oeste', v === 2 ? 4 : v === 1 ? -3 : 0);
  if (p === 'leste') {
    const [a, b] = o.p([0, 0, 8]);
    o.d.p(pol(a + 9, b + 6, a + 8, b - 17, a + 20, b + 1), 'escuro', true, 1.3);
  }
  if (v === 0 && p !== 'costas') o.caveira(-24, 5, -2, 4);
  if (v === 1) {
    espeto(o, 24, 0, -2, 26, 24, 'madeiraS', 3);
    o.caveira(26, 26, -3, 3.6);
  }
  if (v === 2 && p !== 'costas') {
    presa(o, -20, 0, -2, 18, -1, 4);
    presa(o, 20, 0, -2, 18, 1, 4);
  }
}, { busca: 'orc goblin cabana acampamento' });

casas('orc', 'g-barraco', 'Barraco torto', 84, 36, 26, 3, (o, v, p) => {
  const d = 26, x0 = x0De(36, d), x1 = x0 + 36, t = v === 1 ? -4 : 4;
  o.sombra(x0, x1, 0, d, 30);
  const h0 = 23 + t, h1 = 23 - t;
  o.face([[x1, 0, 0], [x1, 0, d], [x1 + 1, h1 + 3, d], [x1 + 3, h1, 0]], 'madeiraS', true, 1.4);
  o.face([[x0, 0, 0], [x1, 0, 0], [x1 + 3, h1, 0], [x0 - 2, h0, 0]], 'madeira', true, 1.5);
  for (let i = 1; i < 6; i++) o.linha([[x0 + 6 * i + (i % 2), 0, 0], [x0 + 6 * i + (i % 3) - 1, h0 + (h1 - h0) * (i / 6) - 1, 0]], 'tronco', 1.2);
  const porta = (x: number) => o.face([[x - 6, 0, -0.4], [x + 6, 0, -0.4], [x + 5, 15, -0.4], [x - 3, 18, -0.4]], 'escuro', true, 1.4);
  if (p === 'frente') {
    porta(x0 + 10);
    olhos(o, x0 + 10, 9, -1);
    remendo(o, x0 + 21, 7, -0.6, 11, 9, v === 2 ? 'ferro' : 'couro');
  } else if (p === 'oeste') {
    porta(x1 - 9);
    remendo(o, x0 + 4, 8, -0.6, 11, 9, 'ferro');
  } else {
    remendo(o, x0 + 5, 6, -0.6, 10, 11, 'couro');
    remendo(o, x0 + 21, 10, -0.6, 10, 8, 'ferro');
    if (p === 'leste') o.face([[x1 + 0.5, 0, 8], [x1 + 0.5, 0, 17], [x1 + 2, 15, 17], [x1 + 2, 17, 8]], 'escuro', true, 1.2);
  }
  // o telhado de chapa e couro, caído para um lado
  const c: Tinta = v === 2 ? 'couro' : v === 1 ? 'ferro' : 'palhaS';
  o.face([[x0 - 7, h0 - 1, -5], [x1 + 8, h1 - 1, -5], [x1 + 6, h1 + 13 + t, d / 2], [x0 - 5, h0 + 13 - t, d / 2]], c, true, 1.6);
  o.face([[x1 + 8, h1 - 1, -5], [x1 + 6, h1 + 13 + t, d / 2], [x1 + 5, h1, d + 3]], v === 1 ? 'ferroS' : 'madeiraS', true, 1.4);
  for (const k of [0.25, 0.55, 0.8]) o.linha([[x0 - 7 + 50 * k, h0 - 1 + (h1 - h0) * k, -5], [x0 - 5 + 48 * k, h0 + 13 - t + (h1 - h0 + 2 * t) * k, d / 2]], 'tinta', 1.1, 0.6);
  remendo(o, x0 + 8 + v * 8, h0 + 2, 2, 12, 7, v === 1 ? 'palhaS' : 'ferroS');
  for (const x of [x0 - 3, x1 + 3]) espeto(o, x, 20, 3, x + (x < 0 ? -7 : 7), 44 + (x < 0 ? t : -t), 'madeiraS', 3.6);
  if (v === 2) o.caveira(x0 + 18, h0 + 1, -6, 4);
  if (p !== 'costas' && v === 0) o.chamine(x1 - 9, 12, h1 + 6, h1 + 24, true, FERRO);
}, { busca: 'goblin barraco sucata' });

casas('orc', 'g-toca', 'Toca de barro', 88, 40, 28, 3, (o, v, p) => {
  const [a, b] = o.p([0, 0, 8]), r = 25, h = 34 + v * 3;
  o.d.p(eli(a + 7, b + 2, r + 6, 9), 'sombra', false);
  o.d.p(`M${q(a - r)} ${q(b)}C${q(a - r)} ${q(b - h * 0.8)} ${q(a - r * 0.55)} ${q(b - h)} ${q(a - 2)} ${q(b - h)}C${q(a + r * 0.6)} ${q(b - h - 2)} ${q(a + r)} ${q(b - h * 0.65)} ${q(a + r)} ${q(b)}Q${q(a)} ${q(b + 13)} ${q(a - r)} ${q(b)}z`, v === 2 ? 'adobeS' : 'terra', true, 1.6);
  o.d.p(`M${q(a + 5)} ${q(b - h + 1)}C${q(a + r * 0.7)} ${q(b - h + 2)} ${q(a + r)} ${q(b - h * 0.6)} ${q(a + r)} ${q(b)}q-4 4 -11 5.4C${q(a + r * 0.75)} ${q(b - h * 0.45)} ${q(a + r * 0.55)} ${q(b - h * 0.85)} ${q(a + 5)} ${q(b - h + 1)}z`, v === 2 ? 'madeiraS' : 'terraS', false);
  o.d.l(`M${q(a - r * 0.6)} ${q(b - h * 0.7)}l7 3M${q(a + 4)} ${q(b - h * 0.82)}l8 1M${q(a - r * 0.7)} ${q(b - h * 0.35)}l6 1`, 'tinta', 1.2, 0.6);
  const dx = p === 'oeste' ? -8 : p === 'leste' ? 10 : 0;
  if (p !== 'costas') {
    o.d.p(`M${q(a + dx - 9)} ${q(b + 6)}v-11q0 -10 9 -10t9 10v11z`, 'escuro', true, 1.6);
    olhos(o, dx, 9, 6);
    const [c, e] = [a + dx, b + 6];
    o.d.p(pol(c - 7, e - 17, c - 4.4, e - 12, c - 2.6, e - 18.6), 'osso', true, 0.8).p(pol(c + 7, e - 17, c + 4.4, e - 12, c + 2.6, e - 18.6), 'osso', true, 0.8);
  }
  presa(o, -r + 3, 0, 4, 26 + v * 3, -1, 6);
  presa(o, r - 3, 0, 4, 26 + v * 3, 1, 6);
  if (v === 1) {
    espeto(o, -2, h - 3, 8, -6, h + 16, 'madeiraS', 3);
    o.caveira(-6, h + 18, 7, 4);
  }
  if (v === 2) for (const x of [-9, 0, 9]) espeto(o, x, h - 5, 8, x * 1.8, h + 11, 'ossoS', 4, x / 6);
}, { busca: 'orc monte barro presas' });

casas('orc', 'g-casa-rica', 'Tenda do chefe', 140, 80, 40, 2, (o, v, p) => {
  o.chao(-52, 40, -10, 36, 'terra', 0.65);
  const c: Material = v ? ['couroS', 'madeiraS'] : COURO;
  tenda(o, -30, 22, 22, 44, LAMA, false, -4);
  tenda(o, 28, 24, 22, 46, c, false, 3);
  tenda(o, -4, 8, 36, 68, c, p === 'frente' || p === 'oeste', 0);
  if (p === 'leste') {
    const [a, b] = o.p([-4, 0, 8]);
    o.d.p(pol(a + 14, b + 10, a + 13, b - 28, a + 32, b + 2), 'escuro', true, 1.4);
  }
  if (p !== 'costas') {
    presa(o, -30, 0, -12, 48, -1, 9);
    presa(o, 24, 0, -12, 48, 1, 9);
    o.caveira(-4, 45, -6, 7);
  }
  for (const x of [-48, 46]) {
    espeto(o, x, 0, -6, x - 1, 40, 'madeiraS', 4);
    trapo(o, x - 1, 40, -7, x < 0 ? 11 : -11, 16, v ? 'magia' : 'sangue');
    o.caveira(x - 1, 43, -8, 4);
  }
}, { busca: 'orc chefe xamã rico' });

// ---------- comércio ----------

inscrever('orc', 'comercio', 'g-sucata', 'Banca de sucata', 130, [92, 34], [0, 1].map((v) => (o: Obra) => {
  o.chao(-58, 46, -16, 34, 'terra', 0.7);
  o.sombra(-44, 24, 0, 24, 30);
  for (const [x, h] of [[-42, 34], [20, 27]]) espeto(o, x, 0, 24, x - 1, h + 4, 'madeiraS', 4);
  // tralha empilhada atrás
  remendo(o, -36, 0, 22, 18, 15, 'ferro');
  remendo(o, -14, 0, 24, 14, 22, 'couroS');
  o.disco(10, 10, 9, 22, 'ferroS', 1.6).disco(10, 10, 3, 21.6, 'ferro', 1);
  goblin(o, -16, 10, false, v ? 'sangue' : 'couro');
  o.face([[-40, 0, -2], [16, 0, -2], [17, 10, -2], [-41, 12, -2]], 'madeira', true, 1.5);
  for (const x of [-28, -15, -2, 8]) o.linha([[x, 0, -2.4], [x + 1, 10.6, -2.4]], 'tronco', 1.2);
  // espadas, elmo e osso em cima do balcão
  for (const [x, c] of [[-34, 'ferro'], [-24, 'pedraL']] as const) espeto(o, x, 11, -3, x + 9, 20, c, 3);
  o.caveira(-6, 14, -3, 4);
  o.cupula(7, -1, 5, 11, FERRO, 1);
  o.face([[-48, 36, 24], [-10, 34, 24], [-6, 25, -8], [-20, 29, -8], [-30, 24, -8], [-46, 30, -8]], v ? 'couro' : 'sangue', true, 1.4);
  o.face([[-10, 34, 24], [24, 29, 24], [24, 20, -8], [10, 26, -8], [-6, 25, -8]], v ? 'couroS' : 'couro', true, 1.4);
  for (const [x, z] of [[-46, -6], [22, -6]]) espeto(o, x, 0, z, x + 1, 30, 'madeiraS', 3.4);
  // a pilha de sucata
  o.disco(34, 7, 7, 0, 'ferro', 1.4).disco(42, 5, 5, -4, 'ferroS', 1.2);
  espeto(o, 30, 0, -6, 44, 24, 'ferroS', 3);
  espeto(o, 44, 0, -2, 32, 20, 'madeira', 3);
  o.barril(-56, -6, 5, 11);
  goblin(o, 2, -14, v === 1, 'couroS');
}), { busca: 'goblin mercado ferro velho troca' });

inscrever('orc', 'comercio', 'g-caldeirao', 'Cozinha do caldeirão', 130, [92, 40], [0, 1].map((v) => (o: Obra) => {
  o.chao(-58, 46, -18, 36, 'terra', 0.7);
  tenda(o, -34, 20, 20, 42, v ? LAMA : COURO, true, -3);
  // o tripé e o caldeirão
  espeto(o, -2, 0, 8, 14, 46, 'madeiraS', 4);
  espeto(o, 36, 0, 8, 18, 46, 'madeiraS', 4);
  const [a, b] = o.p([17, 0, 2]);
  o.d.p(eli(a, b + 2, 20, 6), 'terraS', true, 1.2);
  o.d.parte({ t: 'fogo', x: a - 9, y: b, r: 6 });
  o.d.parte({ t: 'fogo', x: a + 9, y: b + 1, r: 5 });
  o.d.l(`M${q(a)} ${q(b - 44)}v18M${q(a - 14)} ${q(b - 18)}L${q(a)} ${q(b - 30)}L${q(a + 14)} ${q(b - 18)}`, 'tinta', 1.4);
  o.d.p(`M${q(a - 16)} ${q(b - 19)}q-3 17 16 17t16 -17z`, 'ferro', true, 1.8).p(eli(a, b - 19, 16.5, 5), 'ferroS', true, 1.6).p(eli(a, b - 19, 13, 3.4), v ? 'folhaL' : 'sangue', false);
  for (const [dx, dy, r] of [[-5, -20, 2], [4, -19, 2.6], [8, -22, 1.4]]) o.d.p(eli(a + dx, b + dy, r), v ? 'folha' : 'telha', true, 0.8);
  o.fumaca(17, 30, 2);
  goblin(o, 42, -6, true, 'couro');
  goblin(o, -8, -14, false, 'sangue');
  // ossos roídos
  for (const [x, z] of [[-24, -10], [28, -16], [6, -16]]) {
    const [c, e] = o.p([x, 0, z]);
    o.d.l(`M${q(c - 5)} ${q(e)}l10 -3`, 'tinta', 3.6).l(`M${q(c - 5)} ${q(e)}l10 -3`, 'osso', 2);
    o.d.p(eli(c - 5.4, e, 1.6), 'osso', true, 0.8).p(eli(c + 5.4, e - 3, 1.6), 'osso', true, 0.8);
  }
}), { busca: 'orc taverna cozinha sopa' });

// ---------- templo e sede ----------

/** caveira gigante de fera, com chifres */
function cranio(o: Obra, x: number, y: number, z: number, r: number, chifres = true) {
  const [a, b] = o.p([x, y, z]);
  if (chifres) {
    for (const s of [-1, 1]) o.d.p(`M${q(a + s * r * 0.7)} ${q(b - r * 0.5)}q${q(s * r * 1.3)} ${q(-r * 0.1)} ${q(s * r * 1.05)} ${q(-r * 1.3)}q${q(-s * r * 0.15)} ${q(r * 0.85)} ${q(-s * r * 1.3)} ${q(r * 0.7)}z`, 'ossoS', true, 1.4);
  }
  o.d.p(`M${q(a - r)} ${q(b - r * 0.2)}q0 ${q(-r)} ${q(r)} ${q(-r)}t${q(r)} ${q(r)}q0 ${q(r * 0.45)} ${q(-r * 0.42)} ${q(r * 0.6)}l${q(-r * 0.1)} ${q(r * 0.6)}h${q(-r * 0.96)}l${q(-r * 0.1)} ${q(-r * 0.6)}q${q(-r * 0.42)} ${q(-r * 0.15)} ${q(-r * 0.42)} ${q(-r * 0.6)}z`, 'osso', true, 1.6);
  for (const s of [-1, 1]) o.d.p(pol(a + s * r * 0.66, b - r * 0.45, a + s * r * 0.14, b - r * 0.14, a + s * r * 0.6, b + r * 0.06), 'escuro', false).p(eli(a + s * r * 0.45, b - r * 0.18, r * 0.1), 'fogo', false);
  o.d.p(pol(a - r * 0.14, b + r * 0.28, a, b + r * 0.02, a + r * 0.14, b + r * 0.28), 'escuro', false);
  o.d.l(`M${q(a - r * 0.3)} ${q(b + r * 0.62)}v${q(r * 0.34)}M${q(a)} ${q(b + r * 0.62)}v${q(r * 0.34)}M${q(a + r * 0.3)} ${q(b + r * 0.62)}v${q(r * 0.34)}`, 'tinta', 1.2);
}

inscrever('orc', 'fe', 'g-altar', 'Altar dos totens', 210, [136, 60], [0, 1].map((v) => (o: Obra) => {
  o.chao(-84, 66, -30, 42, 'terra', 0.75);
  o.sombra(-44, 28, 0, 34, 40);
  // as costelas enormes em volta
  for (const [x, h, s] of [[-66, 74, -1], [50, 74, 1], [-52, 96, -1], [36, 96, 1]] as const) presa(o, x, 0, h > 80 ? 30 : 10, h, s, 11);
  o.talude(-46, 30, 4, 36, 0, 16, 5, ['rocha', 'rochaS'], 'rochaL');
  o.talude(-34, 18, 10, 30, 16, 30, 4, ['rocha', 'rochaS'], 'rochaL');
  // o totem central de caras empilhadas
  for (let i = 0; i < 3; i++) {
    const y = 30 + i * 24, m = 13 - i * 2;
    o.bloco(-8 - m, -8 + m, 14, 24, y, y + 24, (i + v) % 2 ? MADEIRA : ['laca', 'lacaS']);
    for (const s of [-1, 1]) o.face([[-8 + s * 8, y + 18, 13.6], [-8 + s * 2, y + 14, 13.6], [-8 + s * 8, y + 12, 13.6]], i === 2 ? 'fogoL' : 'osso', true, 1);
    o.face([[-15, y + 8, 13.6], [-1, y + 8, 13.6], [-4, y + 3, 13.6], [-12, y + 3, 13.6]], 'escuro', true, 1);
    for (const x of [-13, -8, -3]) o.face([[x - 1.4, y + 8, 13.4], [x + 1.4, y + 8, 13.4], [x, y + 4.4, 13.4]], 'osso', false);
  }
  cranio(o, -8, 114, 14, 15);
  // o sangue na pedra, os braseiros e o xamã
  o.face([[-20, 16, 3.6], [4, 16, 3.6], [2, 9, 3.6], [-3, 13, 3.6], [-8, 5, 3.6], [-13, 12, 3.6], [-18, 8, 3.6]], 'sangue', false);
  for (const x of [-64, 48]) {
    espeto(o, x - 6, 0, -12, x, 26, 'ferroS', 3);
    espeto(o, x + 6, 0, -12, x, 26, 'ferroS', 3);
    o.cilindro(x, -12, 7, 22, 28, FERRO).fogo(x, 33, -12, 8);
  }
  goblin(o, -8, -18, true, v ? 'magia' : 'sangue');
  for (const x of [-30, -22, 12, 20]) o.caveira(x, 3, -10 - (x % 3), 3.8);
}), { busca: 'orc goblin santuário xamã totem' });

/** estacas tortas e desiguais lado a lado */
function paus(o: Obra, x0: number, x1: number, h: number, z: number, semente = 0) {
  const n = Math.max(1, Math.round((x1 - x0) / 7.4)), d = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const k = (i * 7 + semente * 3) % 5, a = x0 + d * i, t = k - 2;
    o.face([[a, 0, z], [a + d, 0, z], [a + d + t * 0.8, h - 8 + k * 2.4, z], [a + d * 0.55 + t, h + 2 + k * 2.6, z], [a + t * 0.8, h - 9 + k * 2, z]], k % 2 ? 'madeira' : 'madeiraS', true, 1.3);
  }
}

inscrever('orc', 'poder', 'g-fortaleza', 'Fortaleza do senhor da guerra', 280, [200, 80], [0, 1].map((v) => (o: Obra) => {
  o.chao(-116, 94, -36, 62, 'terra', 0.75);
  o.sombra(-80, 58, -4, 56, 90);
  // o salão alto de couro e tábua
  o.face([[36, 0, 30], [36, 0, 56], [28, 62, 50], [28, 62, 34]], 'madeiraS', true, 1.5);
  o.face([[-60, 0, 30], [36, 0, 30], [28, 62, 34], [-50, 66, 34]], 'madeira', true, 1.6);
  for (let x = -52; x < 34; x += 9) o.linha([[x, 0, 30], [x + 1, 62, 33]], 'tronco', 1.3);
  o.face([[-66, 60, 24], [42, 56, 24], [22, 96, 44], [-10, 90, 44], [-34, 104, 44]], v ? 'couroS' : 'couro', true, 1.7);
  o.face([[42, 56, 24], [22, 96, 44], [40, 58, 60]], 'madeiraS', true, 1.5);
  remendo(o, -44, 66, 25, 22, 14, 'ferro');
  remendo(o, 2, 64, 25, 18, 16, v ? 'couro' : 'couroS');
  for (const [x, y, xx, yy] of [[-60, 60, -86, 108], [-34, 96, -46, 138], [-10, 86, -4, 132], [22, 90, 44, 130], [40, 56, 70, 96]]) espeto(o, x, y, 34, xx, yy, 'madeiraS', 6);
  // torres tortas dos lados
  for (const [x, t] of [[-90, -4], [72, 4]]) {
    o.talude(x - 14, x + 14, 14, 40, 0, 68, 4, PODRE);
    for (const y of [20, 44]) o.linha([[x - 13, y, 14], [x + 12, y + 6, 14]], 'ferro', 3);
    olhos(o, x, 56, 13);
    o.face([[x - 18, 66, 10], [x + 18, 68, 10], [x + t, 100, 26]], v ? 'sangue' : 'ferro', true, 1.6);
    espeto(o, x + t, 98, 26, x + t * 3, 122, 'ossoS', 4);
    trapo(o, x + t * 3, 120, 25, t > 0 ? -16 : 16, 22, v ? 'magia' : 'sangue');
  }
  cranio(o, -12, 66, 20, 24);
  // a paliçada da frente com a boca
  paus(o, -96, -40, 30, 0, v);
  paus(o, 16, 76, 30, 0, v + 2);
  for (const x of [-80, -54, 30, 60]) o.caveira(x, 26, -2, 4.6);
  o.bloco(-38, 14, -2, 14, 0, 34, ['escuro', 'escuro']);
  presa(o, -40, 0, -4, 52, -1, 11);
  presa(o, 16, 0, -4, 52, 1, 11);
  for (const x of [-30, -20, -4, 6]) o.face([[x - 4, 34, -3], [x + 4, 34, -3], [x, 24, -3]], 'osso', true, 1.2);
  o.linha([[-40, 35, -3.4], [16, 35, -3.4]], 'ferro', 4);
  for (const x of [-58, 34]) {
    o.cilindro(x, -24, 7, 0, 10, FERRO);
    o.fogo(x, 16, -24, 8);
  }
  goblin(o, -38, -20, true, 'ferro');
  goblin(o, 14, -20, true, 'ferro');
}), { busca: 'orc chefe guerra trono sede do poder' });

// ---------- defesa e monumento ----------

inscrever('orc', 'defesa', 'g-torre', 'Atalaia torta', 150, [46, 28], [0, 1].map((v) => (o: Obra) => {
  o.sombra(-18, 12, 0, 24, 70);
  const pe = (x: number, z: number, xc: number, zc: number) => espeto(o, x, 0, z, xc, 66 + (z % 3), 'madeiraS', 6);
  pe(-20, 20, -6, 16);
  pe(14, 20, 6, 16);
  o.linha([[-15, 20, 6], [10, 40, 6]], 'madeira', 3).linha([[9, 14, 6], [-10, 50, 6]], 'madeira', 3);
  pe(-22, 0, -8, 4);
  pe(12, 0, 10, 4);
  trapo(o, -15, 36, 2, 13, 17, v ? 'magia' : 'sangue');
  // o ninho torto
  o.face([[-18, 60, 0], [12, 68, 0], [18, 86, 0], [-22, 78, 0]], 'madeira', true, 1.6);
  o.face([[12, 68, 0], [15, 70, 18], [20, 86, 18], [18, 86, 0]], 'madeiraS', true, 1.4);
  for (let i = 1; i < 5; i++) o.linha([[-18 + i * 6, 60 + i * 1.6, -0.4], [-22 + i * 8, 78 + i * 1.6, -0.4]], 'tronco', 1.2);
  remendo(o, -6, 68, -1, 12, 8, 'ferro');
  goblin(o, -4, 6, false, 'sangue');
  const [a, b] = o.p([-4, 82, 6]);
  o.d.p(eli(a, b, 3.6), 'folhaL', true, 1);
  for (const x of [-17, 11]) espeto(o, x, 76, 6, x + (x < 0 ? -2 : 3), 102, 'madeiraS', 3.4);
  o.face([[-25, 96, -2], [16, 104, -2], [4, 122, 10]], v ? 'ferro' : 'couro', true, 1.6);
  cranio(o, 3, 124, 9, 7);
}), { busca: 'goblin vigia' });

inscrever('orc', 'defesa', 'g-muro', 'Paliçada de estacas', 96, [78, 14], [0, 1].map((v) => (o: Obra) => {
  o.sombra(-38, 32, 0, 11, 24);
  paus(o, -37, 31, 22, 8, v + 1);
  o.linha([[-38, 12, 4], [32, 15, 4]], 'tinta', 4).linha([[-38, 12, 4], [32, 15, 4]], 'ferroS', 2.2);
  paus(o, -38, 32, 17, 0, v);
  o.linha([[-38, 9, -0.6], [32, 11, -0.6]], 'tinta', 4).linha([[-38, 9, -0.6], [32, 11, -0.6]], 'ferro', 2.2);
  if (v) o.caveira(-4, 22, -2, 4.4);
}), { busca: 'muro orc paliçada' });

inscrever('orc', 'defesa', 'g-portao', 'Portão de presas', 140, [104, 22], [0, 1].map((v) => (o: Obra) => {
  o.sombra(-52, 44, 0, 14, 30);
  paus(o, -54, -30, 28, 3, 1);
  paus(o, 24, 48, 28, 3, 4);
  o.bloco(-28, 22, 9, 13, 0, 44, ['escuro', 'escuro']);
  if (!v) paus(o, -24, 18, 26, 6, 2);
  for (const x of [-34, 20]) {
    o.talude(x, x + 14, 0, 16, 0, 52, 2.4, PODRE);
    o.linha([[x, 16, 0], [x + 14, 20, 0]], 'ferro', 3).linha([[x + 1, 38, 0], [x + 13, 34, 0]], 'ferro', 3);
  }
  presa(o, -38, 0, -4, 62, -1, 11);
  presa(o, 32, 0, -4, 62, 1, 11);
  o.face([[-32, 44, -1], [28, 48, -1], [27, 56, -1], [-33, 54, -1]], 'madeira', true, 1.6);
  for (const x of [-22, -12, 6, 16]) o.face([[x - 3.6, 45, -1.4], [x + 3.6, 45, -1.4], [x, 35, -1.4]], 'osso', true, 1.2);
  cranio(o, -3, 64, -2, 13);
  for (const x of [-27, 21]) {
    espeto(o, x, 52, 4, x + (x < 0 ? -4 : 4), 82, 'madeiraS', 4);
    o.caveira(x + (x < 0 ? -4 : 4), 84, 2, 4.4);
  }
}), { busca: 'porta orc paliçada' });

inscrever('orc', 'defesa', 'g-torre-muro', 'Poleiro de estacas', 90, [34, 20], [0, 1].map((v) => (o: Obra) => {
  o.sombra(-16, 10, 0, 20, 44);
  o.talude(-17, 11, 0, 18, 0, 36, 4, PODRE);
  o.linha([[-16, 12, 0], [10, 17, 0]], 'ferro', 3);
  olhos(o, -3, 25, 0);
  paus(o, -18, 12, 14, -0.5, v + 3);
  o.face([[-18, 36, -1], [13, 38, -1], [14, 43, -1], [-19, 42, -1]], 'madeira', true, 1.4);
  for (const [x, t] of [[-15, -5], [9, 5], [-3, 1]]) espeto(o, x, 40, 6, x + t, 56 + Math.abs(t), 'madeiraS', 3.6);
  if (v) trapo(o, -2, 57, 5, 13, 15);
  else cranio(o, -3, 50, 0, 7);
}), { busca: 'torre muralha orc' });

inscrever('orc', 'rua', 'g-monumento', 'Totem da caveira', 140, [56, 28], [0, 1].map((v) => (o: Obra) => {
  o.sombra(-24, 20, 0, 26, 40);
  const [a, b] = o.p([-2, 0, 10]);
  o.d.p(eli(a, b, 34, 14), 'terra', true, 1.2);
  if (v) {
    // o punho de pedra
    o.talude(-16, 10, 4, 20, 0, 34, -1.5, ['rocha', 'rochaS'], 'rochaL');
    for (let i = 0; i < 4; i++) o.bloco(-18 + i * 7.6, -11.4 + i * 7.6, 0, 16, 34, 52 - (i === 3 ? 4 : 0), ['rocha', 'rochaS']).topo(-18 + i * 7.6, -11.4 + i * 7.6, 0, 16, 52 - (i === 3 ? 4 : 0), 'rochaL');
    o.bloco(-19, 2, -5, 2, 30, 39, ['rocha', 'rochaS']).topo(-19, 2, -5, 2, 39, 'rochaL');
    o.linha([[-15, 10, 3], [9, 13, 3]], 'ferro', 4);
  } else {
    o.bloco(-7, 1, 6, 14, 0, 62, MADEIRA);
    for (const y of [14, 32]) o.linha([[-7, y, 6], [1, y + 3, 6]], 'ferro', 3);
    espeto(o, -30, 46, 8, 24, 52, 'madeiraS', 5);
    trapo(o, -28, 46, 7, 12, 20, 'sangue');
    trapo(o, 10, 50, 7, 11, 16, 'magia');
    cranio(o, -3, 74, 5, 16);
  }
  for (const [x, z] of [[-24, -4], [18, -2], [-12, -10], [8, -8]]) o.caveira(x, 3, z, 4);
}), { busca: 'estátua orc totem caveira punho' });
