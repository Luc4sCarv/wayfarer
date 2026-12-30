// Arquitetura élfica: alta e esguia. Paredes claras, telhados verdes em folha que terminam em ponta, portas em ogiva,
// varandas curvas, torres finas como agulhas e árvores dentro das casas.
import { eli, pol, ret, traco, type Tinta } from '../formas';
import { BRANCO, JADE, KX, MADEIRA, Obra, PEDRA_CLARA, type Material, type P3 } from '../obra';
import { casas, inscrever, x0De, type Porta } from '../registro';

const q = (v: number) => Math.round(v * 10) / 10;

/** cone côncavo, fino, com um arremate no alto */
function agulha(o: Obra, x: number, z: number, r: number, y: number, h: number, m: Material = JADE) {
  const [a, b] = o.p([x, y, z]);
  const R = r + 3, ry = R * 0.3;
  o.d.p(`M${q(a - R)} ${q(b)}Q${q(a - R * 0.22)} ${q(b - h * 0.3)} ${q(a)} ${q(b - h)}Q${q(a + R * 0.22)} ${q(b - h * 0.3)} ${q(a + R)} ${q(b)}a${q(R)} ${q(ry)} 0 0 1 ${q(-R * 2)} 0z`, m[0], true, 1.5);
  o.d.p(`M${q(a)} ${q(b - h)}Q${q(a + R * 0.22)} ${q(b - h * 0.3)} ${q(a + R)} ${q(b)}q${q(-R * 0.25)} ${q(ry * 0.8)} ${q(-R * 0.7)} ${q(ry * 0.95)}Q${q(a + R * 0.12)} ${q(b - h * 0.3)} ${q(a)} ${q(b - h)}z`, m[1], false);
  o.d.l(`M${q(a)} ${q(b - h)}v-7`, 'tinta', 1.4).p(eli(a, b - h - 8, 1.8), 'ouro', true, 0.8);
}
/** torre fina: fuste, balcãozinho e agulha */
function torreElfa(o: Obra, x: number, z: number, r: number, h: number, pico: number, m: Material = JADE, janelas = true) {
  o.cilindro(x, z, r, 0, h, BRANCO);
  if (janelas) for (let y = 12; y < h - 16; y += 26) o.arco(x - r * 0.2, y, Math.max(4.4, r * 0.55), 13, z - r * 0.3, 'luz', true);
  o.cilindro(x, z, r + 2.5, h - 5, h, PEDRA_CLARA);
  const [a, b] = o.p([x, h - 11, z]);
  o.d.l(`M${q(a - r)} ${q(b)}q${q(r * 0.15)} 6 ${q(-2.5)} 7M${q(a + r)} ${q(b)}q${q(-r * 0.15)} 6 2.5 7`, 'tinta', 1.2);
  agulha(o, x, z, r + 1, h, pico, m);
}
function hera(o: Obra, x: number, y0: number, y1: number, z = 0) {
  const pts: P3[] = [];
  for (let i = 0; i <= 6; i++) pts.push([x + (i % 2 ? 3 : -1), y0 + ((y1 - y0) * i) / 6, z]);
  o.linha(pts, 'folhaS', 1.6);
  for (let i = 1; i <= 6; i++) {
    const [a, b] = o.p(pts[i]);
    o.d.p(eli(a + (i % 2 ? 2 : -2), b, 2.6, 1.9), i % 3 ? 'folha' : 'folhaL', true, 0.7);
  }
}
/** árvore alta e clara, de copas em tufos */
function arvoreElfa(o: Obra, x: number, z: number, h: number, ouro = false) {
  const [a, b] = o.p([x, 0, z]);
  o.d.p(eli(a + h * 0.16, b, h * 0.26, h * 0.09), 'sombra', false);
  o.d.p(`M${q(a - 2.5)} ${q(b)}q${q(h * 0.05)} ${q(-h * 0.35)} ${q(1)} ${q(-h * 0.62)}l2 0q${q(-h * 0.02)} ${q(h * 0.3)} ${q(h * 0.04)} ${q(h * 0.62)}z`, 'vela', true, 1.1);
  const c: [Tinta, Tinta] = ouro ? ['ouro', 'ouroS'] : ['jade', 'jadeS'];
  for (const [dx, dy, r] of [[-0.14, 0.62, 0.17], [0.16, 0.66, 0.16], [0, 0.84, 0.2]] as const) {
    o.d.p(eli(a + dx * h, b - dy * h, r * h, r * h * 0.82), c[0], true, 1.3);
    o.d.p(`M${q(a + dx * h + r * h)} ${q(b - dy * h)}a${q(r * h)} ${q(r * h * 0.82)} 0 0 1 ${q(-r * h * 1.6)} ${q(r * h * 0.5)}q${q(r * h)} ${q(-r * h * 0.05)} ${q(r * h * 1.6)} ${q(-r * h * 0.5)}z`, c[1], false);
  }
  o.d.p(eli(a - h * 0.05, b - h * 0.9, h * 0.07, h * 0.045), ouro ? 'fogoL' : 'jadeL', false);
}
function elfo(o: Obra, x: number, z: number, roupa: Tinta = 'jade') {
  const [a, b] = o.p([x, 0, z]);
  o.d.p(pol(a - 3.4, b, a - 1.6, b - 10, a + 1.6, b - 10, a + 3.4, b), roupa, true, 1);
  o.d.p(eli(a, b - 12.6, 2.4), 'pele', true, 1).l(`M${q(a - 2.4)} ${q(b - 13)}l-2 -2M${q(a + 2.4)} ${q(b - 13)}l2 -2`, 'tinta', 1);
}

// ---------- casas ----------

/** porta em ogiva com o arco de galhos */
function porta(o: Obra, x: number, w: number, h: number, z = 0) {
  o.arco(x, 0, w + 4, h + 4, z, 'jadeS', true).arco(x, 0, w, h, z - 0.2, 'madeiraS', true);
}
function lados(o: Obra, porta_: Porta, x0: number, x1: number, d: number, meio: number, y = 7) {
  if (porta_ === 'frente') porta(o, meio, 10, 19);
  else if (porta_ === 'oeste') porta(o, x0 + 8, 9, 18);
  else {
    o.arco(x0 + (x1 - x0) * 0.32, y, 7, 13, 0, 'luz', true).arco(x0 + (x1 - x0) * 0.68, y, 7, 13, 0, 'luz', true);
    if (porta_ === 'leste') o.face([[x1, 0, d * 0.35], [x1, 0, d * 0.65], [x1, 14, d * 0.65], [x1, 20, d * 0.5], [x1, 14, d * 0.35]], 'madeiraS', true, 1.2);
  }
}

casas('elfica', 'e-casa-ogiva', 'Casa de folha', 82, 36, 26, 3, (o, v, p) => {
  const w = 36, d = 26, h = 22, x0 = x0De(w, d), x1 = x0 + w, xm = (x0 + x1) / 2;
  o.sombra(x0, x1, 0, d, 34);
  o.bloco(x0, x1, 0, d, 0, h, BRANCO);
  o.linha([[x0, 1, 0], [x1, 1, 0], [x1, 1, d]], 'jadeS', 2.4);
  lados(o, p, x0, x1, d, x0 + 12);
  if (p === 'frente') o.arco(x0 + 27, 7, 8, 13, 0, 'luz', true);
  else if (p === 'oeste') o.arco(x0 + 26, 7, 8, 13, 0, 'luz', true);
  o.telhadoFolha(x0, x1, 0, d, h, 26 + v * 3, v === 1 ? ['jadeL', 'jade'] : JADE, BRANCO, 6);
  o.disco(xm, h + 9, 4.4, -0.5, 'luz', 1.3).linha([[xm, h + 4.6, -0.6], [xm, h + 13.4, -0.6]], 'tinta', 0.8);
  if (v === 2) hera(o, x1 - 2, 0, h + 4, -0.5);
  if (p !== 'costas') o.moita(x0 - 3, -3, 4, 'jade');
}, { busca: 'elfo lar folha' });

casas('elfica', 'e-casa-alta', 'Casa esguia', 112, 30, 24, 3, (o, v, p) => {
  const w = 30, d = 24, h = 42, x0 = x0De(w, d), x1 = x0 + w, xm = (x0 + x1) / 2;
  o.sombra(x0, x1, 0, d, 56);
  o.bloco(x0, x1, 0, d, 0, h, BRANCO);
  o.linha([[x0, 1, 0], [x1, 1, 0], [x1, 1, d]], 'jadeS', 2.4);
  lados(o, p, x0, x1, d, x0 + 10, 6);
  if (p === 'frente' || p === 'oeste') o.arco(x0 + 22, 6, 6.5, 13, 0, 'luz', true);
  o.arco(x0 + 9, 26, 6.5, 14, 0, 'luz', true).arco(x0 + 21, 26, 6.5, 14, 0, 'luz', true);
  // varanda curva
  const [a, b] = o.p([xm, 24, -5]);
  o.d.p(`M${q(a - 18)} ${q(b - 2)}q18 9 36 0l0 3q-18 9 -36 0z`, 'vela', true, 1.2).l(`M${q(a - 18)} ${q(b - 8)}q18 9 36 0`, 'jadeS', 1.8);
  for (let i = -15; i <= 15; i += 7.5) o.d.l(traco(a + i, b - 6 + (1 - (i / 18) ** 2) * 4, a + i, b - 1 + (1 - (i / 18) ** 2) * 4.4), 'tinta', 0.9);
  o.telhadoFolha(x0, x1, 0, d, h, 34 + v * 4, v === 2 ? ['jadeL', 'jade'] : JADE, BRANCO, 5);
  o.arco(xm, h + 4, 6, 12, -0.5, 'luz', true);
  if (v === 1) hera(o, x0 + 2, 0, h - 4, -0.5);
}, { busca: 'elfo sobrado torre' });

casas('elfica', 'e-casa-arvore', 'Casa na árvore', 118, 52, 22, 2, (o, v, p) => {
  const d = 22, chao = 34;
  o.sombra(-24, 20, 0, 24, 40);
  // a copa atrás
  const copa = (x: number, y: number, r: number) => {
    const [a, b] = o.p([x, y, 26]);
    o.d.p(eli(a, b, r, r * 0.8), v ? 'jade' : 'folha', true, 1.5).p(`M${q(a + r)} ${q(b)}a${q(r)} ${q(r * 0.8)} 0 0 1 ${q(-r * 1.6)} ${q(r * 0.5)}q${q(r * 0.9)} ${q(-r * 0.05)} ${q(r * 1.6)} ${q(-r * 0.5)}z`, v ? 'jadeS' : 'folhaS', false).p(eli(a - r * 0.3, b - r * 0.4, r * 0.34, r * 0.22), v ? 'jadeL' : 'folhaL', false);
  };
  copa(-28, 66, 18);
  copa(22, 70, 20);
  copa(-6, 84, 24);
  // o tronco, com as raízes
  o.face([[-16, 0, 4], [-8, 6, 4], [-8, chao, 4], [6, chao, 4], [7, 8, 4], [18, 0, 4], [6, 2, 0], [-2, 0, -2], [-8, 2, 0]], 'tronco', true, 1.6);
  o.face([[0, chao, 3], [6, chao, 3], [7, 8, 3], [18, 0, 3], [6, 2, 0], [1, 10, 2]], 'madeiraS', false);
  // o tabuado e os esteios
  o.linha([[-7, chao - 16, 4], [-26, chao - 1, 0]], 'madeiraS', 2.6).linha([[6, chao - 16, 4], [24, chao - 1, 0]], 'madeiraS', 2.6);
  o.bloco(-28, 24, -3, d, chao - 3, chao + 1, MADEIRA).topo(-28, 24, -3, d, chao + 1, 'madeira');
  // a casinha
  const x0 = -18, x1 = 14;
  o.bloco(x0, x1, 2, d, chao + 1, chao + 19, BRANCO);
  const alto = chao + 1;
  if (p === 'frente') o.arco(x0 + 9, alto, 8, 15, 2, 'madeiraS', true).arco(x0 + 23, alto + 4, 6, 10, 2, 'luz', true);
  else if (p === 'oeste') o.arco(x0 + 7, alto, 8, 15, 2, 'madeiraS', true).arco(x0 + 21, alto + 4, 6, 10, 2, 'luz', true);
  else o.arco(x0 + 10, alto + 4, 6, 11, 2, 'luz', true).arco(x0 + 22, alto + 4, 6, 11, 2, 'luz', true);
  o.telhadoFolha(x0, x1, 2, d, chao + 19, 22, v ? ['jadeL', 'jade'] : JADE, BRANCO, 5);
  // parapeito e escada
  for (let x = -27; x <= 23; x += 10) o.linha([[x, chao + 1, -3], [x, chao + 8, -3]], 'tinta', 1.2);
  o.linha([[-28, chao + 8, -3], [24, chao + 8, -3]], 'madeira', 1.8);
  const ex = p === 'leste' ? 20 : p === 'oeste' ? -30 : -22;
  o.linha([[ex, 0, -8], [ex + 4, chao, -3]], 'tinta', 1.6).linha([[ex + 8, 0, -8], [ex + 12, chao, -3]], 'tinta', 1.6);
  for (let k = 1; k < 7; k++) o.linha([[ex + (4 * k) / 7, (chao * k) / 7, -8 + (5 * k) / 7], [ex + 8 + (4 * k) / 7, (chao * k) / 7, -8 + (5 * k) / 7]], 'madeiraS', 1.6);
  const [a, b] = o.p([20, chao - 6, -3]);
  o.d.l(`M${q(a)} ${q(b - 8)}v6`, 'tinta', 0.8).p(eli(a, b + 1, 2.6, 3.4), 'fogoL', true, 1);
  o.d.parte({ t: 'brilho', x: a, y: b + 1, r: 3 });
}, { busca: 'elfo carvalho copa' });

casas('elfica', 'e-casa-rica', 'Vila élfica', 160, 104, 34, 2, (o, v, p) => {
  o.chao(-72, 58, -18, 40, 'pedraL', 0.7);
  torreElfa(o, -46, 26, 11, 58, 40);
  torreElfa(o, 34, 26, 11, 68, 44);
  const x0 = -36, x1 = 24, d = 30, h = 34;
  o.sombra(x0, x1, 0, d, 50);
  o.bloco(x0, x1, 0, d, 0, h, BRANCO);
  o.linha([[x0, 1, 0], [x1, 1, 0], [x1, 1, d]], 'jadeS', 2.6);
  const px = p === 'oeste' ? x0 + 12 : p === 'leste' ? x1 - 10 : -6;
  if (p !== 'costas') porta(o, px, 12, 24);
  for (const x of [x0 + 9, -6, x1 - 9]) if (p === 'costas' || Math.abs(x - px) > 12) o.arco(x, 7, 8, 17, 0, 'luz', true);
  o.telhadoFolha(x0, x1, 0, d, h, 38, v ? ['jadeL', 'jade'] : JADE, BRANCO, 7);
  o.disco(-6, h + 14, 6.5, -0.5, 'luz', 1.4);
  for (let k = 0; k < 6; k++) o.linha([[-6, h + 14, -1], [-6 + Math.cos(k) * 6, h + 14 + Math.sin(k) * 6, -1]], 'tinta', 0.7);
  // arcos do jardim dos dois lados
  for (const [a0, a1] of [[-72, -44], [30, 56]]) {
    o.bloco(a0, a1, -6, -2, 16, 20, PEDRA_CLARA);
    for (const x of [a0 + 2, (a0 + a1) / 2, a1 - 2]) o.bloco(x - 1.6, x + 1.6, -6, -2, 0, 17, BRANCO);
    for (const x of [a0 + 8, a1 - 8]) o.arco(x, 0, 10, 16, -4, 'jadeS', true, false);
  }
  arvoreElfa(o, -64, 8, 46, !!v);
  o.moita(46, -14, 5, 'jade').moita(56, -10, 4, 'jade');
}, { busca: 'elfo nobre rico jardim' });

// ---------- comércio ----------

inscrever('elfica', 'comercio', 'e-pavilhao', 'Pavilhão do mercado', 140, [106, 36], [0, 1].map((v) => (o: Obra) => {
  o.chao(-64, 50, -14, 40, 'pedraL', 0.75);
  const x0 = -52, x1 = 34, d = 30, h = 30;
  o.sombra(x0, x1, 0, d, h);
  for (const x of [x0 + 3, x0 + 30, x1 - 30, x1 - 3]) o.bloco(x - 1.8, x + 1.8, d - 3, d, 0, h, BRANCO);
  for (const [x, cor] of [[x0 + 20, 'vermelho'], [x1 - 20, 'magia']] as const) {
    o.bloco(x - 13, x + 13, 8, 16, 0, 9, BRANCO).topo(x - 13, x + 13, 8, 16, 9, 'madeira');
    for (let i = -9; i <= 9; i += 6) o.disco(x + i, 12, 3, 8, i % 12 ? cor : 'ouro', 0.9);
    elfo(o, x, 20, v ? 'magia' : 'jade');
  }
  elfo(o, -8, -4, 'agua');
  for (const x of [x0 + 3, x1 - 3]) o.bloco(x - 2, x + 2, -2, 2, 0, h, BRANCO);
  for (const x of [x0 + 3, x0 + 30, x1 - 30, x1 - 3]) o.linha([[x - 9, h, -2], [x, h - 9, -2], [x + 9, h, -2]], 'jadeS', 1.8);
  // o telhado em folha larga, de duas pontas
  o.telhadoFolha(x0, -9, 0, d, h, 24, JADE, BRANCO, 7);
  o.telhadoFolha(-9, x1, 0, d, h, 24, v ? ['jadeL', 'jade'] : JADE, BRANCO, 7);
  o.caixote(x0 - 6, -12, 8).moita(x1 + 8, -6, 5, 'jade');
}), { busca: 'elfo feira banca' });

inscrever('elfica', 'comercio', 'e-atelie', 'Ateliê de arcos e ervas', 120, [86, 30], [0, 1].map((v) => (o: Obra) => {
  const x0 = -44, x1 = -4, d = 28, h = 26;
  o.sombra(x0, 30, 0, d, h);
  o.bloco(x0, x1, 0, d, 0, h, BRANCO);
  porta(o, x0 + 13, 11, 20);
  o.arco(x0 + 31, 6, 9, 15, 0, 'luz', true);
  o.telhadoFolha(x0, x1, 0, d, h, 30, v ? ['jadeL', 'jade'] : JADE, BRANCO, 6);
  o.disco((x0 + x1) / 2, h + 11, 4.5, -0.5, 'luz', 1.3);
  // o cabide de arcos e o alvo
  o.linha([[4, 0, -6], [4, 24, -6]], 'madeiraS', 2.2).linha([[30, 0, -6], [30, 24, -6]], 'madeiraS', 2.2).linha([[2, 22, -6], [32, 22, -6]], 'madeira', 2);
  for (const x of [9, 17, 25]) {
    const [a, b] = o.p([x, 22, -7]);
    o.d.l(`M${q(a)} ${q(b)}q9 10 0 19`, 'madeira', 2.2).l(`M${q(a)} ${q(b)}v19`, 'tinta', 0.7);
  }
  for (const [r, f] of [[10, 'vela'], [6.6, 'jade'], [3.2, 'vermelho']] as const) o.disco(24, 11, r, 12, f, 1);
  for (const [x, z] of [[-40, -8], [-32, -10]]) o.cilindro(x, z, 3.2, 0, 5, PEDRA_CLARA).moita(x, z, 3.8, 'jade');
  elfo(o, -6, -10, 'folha');
  arvoreElfa(o, 40, 10, 50);
}), { busca: 'elfo arqueiro poção' });

// ---------- templo e sede ----------

inscrever('elfica', 'fe', 'e-templo', 'Templo da lua', 250, [150, 64], [0, 1].map((v) => (o: Obra) => {
  const ouro = !!v;
  o.chao(-96, 76, -34, 44, 'pedraL', 0.65);
  arvoreElfa(o, -76, 26, 88, ouro);
  arvoreElfa(o, 66, 26, 88, ouro);
  torreElfa(o, -12, 34, 15, 112, 66);
  o.sombra(-60, 36, 0, 30, 80);
  for (const [a0, a1] of [[-60, -30], [6, 36]]) {
    o.bloco(a0, a1, 4, 28, 0, 36, BRANCO);
    for (const x of [a0 + 8, a1 - 8]) o.arco(x, 8, 8, 20, 4, 'luz', true);
    o.telhadoFolha(a0, a1, 4, 28, 36, 30, JADE, BRANCO, 6);
  }
  o.bloco(-32, 8, -2, 26, 0, 66, BRANCO);
  o.telhadoFolha(-32, 8, -2, 26, 66, 48, JADE, BRANCO, 8);
  // a grande janela redonda
  o.disco(-12, 56, 14, -2.5, 'jadeS', 1.6).disco(-12, 56, 11, -2.6, 'luz', 1.2);
  for (let k = 0; k < 8; k++) o.linha([[-12, 56, -3], [-12 + Math.cos((k * Math.PI) / 4) * 11, 56 + Math.sin((k * Math.PI) / 4) * 11, -3]], 'tinta', 0.8);
  o.disco(-12, 56, 3.4, -3.2, 'ouro', 0.9);
  porta(o, -12, 18, 34, -2.4);
  // a lua no alto
  const [a, b] = o.p([-12, 122, -3]);
  o.d.p(`M${q(a)} ${q(b - 8)}a8 8 0 1 0 8 11a6.5 6.5 0 1 1 -8 -11z`, 'ouro', true, 1.2);
  for (let i = 0; i < 4; i++) {
    const [c, e] = o.p([-12, i * 2.6, -20 + i * 5]);
    o.d.p(`M${q(c - 30 + i * 4)} ${q(e)}q${q(30 - i * 4)} ${q(13 - i)} ${q(60 - i * 8)} 0l0 -3q${q(-30 + i * 4)} ${q(13 - i)} ${q(-60 + i * 8)} 0z`, 'pedraL', true, 1.2);
  }
  for (const x of [-46, 24]) {
    o.cilindro(x, -14, 2.2, 0, 22, BRANCO);
    const [c, e] = o.p([x, 26, -14]);
    o.d.p(eli(c, e, 4, 5), 'jadeL', true, 1.1);
    o.d.parte({ t: 'brilho', x: c, y: e, r: 4 });
  }
  elfo(o, -34, -22, 'vela');
  elfo(o, 12, -22, 'vela');
}), { busca: 'elfo santuário deusa' });

inscrever('elfica', 'poder', 'e-palacio', 'Palácio das agulhas', 300, [216, 76], [0, 1].map((v) => (o: Obra) => {
  const m: Material = v ? ['jadeL', 'jade'] : JADE;
  o.chao(-128, 108, -40, 64, 'pedraL', 0.8);
  torreElfa(o, -92, 46, 12, 104, 56, m);
  torreElfa(o, 68, 46, 12, 104, 56, m);
  torreElfa(o, -46, 50, 10, 118, 60, m);
  torreElfa(o, 22, 50, 10, 118, 60, m);
  torreElfa(o, -12, 44, 16, 130, 76, m);
  // alas
  o.sombra(-96, 74, 6, 40, 70);
  for (const [a0, a1] of [[-96, -46], [24, 74]]) {
    o.bloco(a0, a1, 10, 38, 0, 40, BRANCO);
    for (let x = a0 + 9; x < a1 - 4; x += 16) o.arco(x, 8, 8, 23, 10, 'luz', true);
    o.linha([[a0, 36, 10], [a1, 36, 10]], 'jadeS', 3);
    o.telhadoFolha(a0, (a0 + a1) / 2, 10, 38, 40, 28, m, BRANCO, 5);
    o.telhadoFolha((a0 + a1) / 2, a1, 10, 38, 40, 28, m, BRANCO, 5);
  }
  // o corpo do meio
  o.bloco(-48, 26, 0, 36, 0, 60, BRANCO);
  for (const x of [-36, 14]) o.arco(x, 10, 10, 34, 0, 'luz', true);
  o.linha([[-48, 56, 0], [26, 56, 0], [26, 56, 36]], 'jadeS', 3);
  o.telhadoFolha(-48, 26, 0, 36, 60, 52, m, BRANCO, 9);
  o.disco(-11, 82, 10, -0.5, 'luz', 1.6).disco(-11, 82, 3.4, -0.8, 'ouro', 1);
  porta(o, -11, 22, 40, -0.4);
  // passarelas entre as torres
  for (const [a0, a1] of [[-86, -52], [30, 62]]) {
    const [a, b] = o.p([a0, 78, 46]), [c] = o.p([a1, 78, 46]);
    o.d.p(`M${q(a)} ${q(b)}Q${q((a + c) / 2)} ${q(b - 16)} ${q(c)} ${q(b)}l0 5Q${q((a + c) / 2)} ${q(b - 9)} ${q(a)} ${q(b + 5)}z`, 'vela', true, 1.3);
  }
  // escadaria e o espelho d'água
  for (let i = 0; i < 3; i++) o.bloco(-34 - (3 - i) * 5, 12 + (3 - i) * 5, -18 + i * 6, 0, i * 2.4, (i + 1) * 2.4, PEDRA_CLARA).topo(-34 - (3 - i) * 5, 12 + (3 - i) * 5, -18 + i * 6, 0, (i + 1) * 2.4, 'pedraL');
  for (const x of [-72, 50]) {
    const [a, b] = o.p([x, 0, -22]);
    o.d.p(eli(a, b, 26, 10), 'vela', true, 1.6).p(eli(a, b, 21, 7.4), 'agua', true, 1);
    o.d.parte({ t: 'ondas', x: a, y: b, l: 12 });
  }
  arvoreElfa(o, -108, 2, 66, !v);
  arvoreElfa(o, 92, 2, 66, !v);
  elfo(o, -30, -30, 'ouro');
  elfo(o, 8, -30, 'ouro');
}), { busca: 'elfo rainha corte sede do poder' });

// ---------- defesa, monumento e árvore ----------

inscrever('elfica', 'defesa', 'e-torre', 'Torre élfica', 170, [40, 24], [0, 1].map((v) => (o: Obra) => {
  const m: Material = v ? ['jadeL', 'jade'] : JADE;
  o.sombra(-14, 8, 0, 22, 100);
  torreElfa(o, -4, 10, 12, 82, 0, m);
  // o mirante que se abre
  o.face([[-16, 82, 0], [8, 82, 0], [14, 92, -2], [-22, 92, -2]], 'vela', true, 1.4);
  o.cilindro(-4, 10, 19, 92, 95, PEDRA_CLARA);
  for (const x of [-18, -9, 1, 10]) o.linha([[x, 95, 0], [x, 108, 0]], 'tinta', 2.6).linha([[x, 95, 0], [x, 108, 0]], 'vela', 1.2);
  agulha(o, -4, 10, 17, 108, 48, m);
  porta(o, -6, 10, 18, -2);
}), { busca: 'elfo vigia mago' });

function panoElfo(o: Obra, x0: number, x1: number, z0: number, z1: number, h: number) {
  o.sombra(x0, x1, z0, z1, h);
  o.bloco(x0, x1, z0, z1, 0, h, BRANCO);
  for (let x = x0 + 9; x < x1 - 4; x += 17) o.arco(x, 4, 8, h - 10, z0, 'velaS', true, 'velaS');
  o.bloco(x0 - 1, x1 + 1, z0 - 1.5, z1 + 1, h, h + 5, JADE).topo(x0 - 1, x1 + 1, z0 - 1.5, z1 + 1, h + 5, 'jadeL');
  for (let x = x0 + 9; x < x1 - 4; x += 17) {
    const [a, b] = o.p([x, h + 5, z0 + 3]);
    o.d.p(`M${q(a - 3.4)} ${q(b)}q0 -5 3.4 -11q3.4 6 3.4 11z`, 'vela', true, 1.1);
  }
}
inscrever('elfica', 'defesa', 'e-muro', 'Muralha élfica', 96, [78, 14], [(o: Obra) => panoElfo(o, -38, 32, 0, 11, 30)], { busca: 'muro elfo' });
inscrever('elfica', 'defesa', 'e-portao', 'Portão élfico', 130, [96, 20], [0, 1].map((v) => (o: Obra) => {
  torreElfa(o, -40, 8, 11, 48, 34, JADE, false);
  torreElfa(o, 32, 8, 11, 48, 34, JADE, false);
  panoElfo(o, -30, 24, 6, 16, 34);
  o.arco(-3, 0, 30, 42, 5, 'jadeS', true).arco(-3, 0, 23, 36, 4.8, v ? 'escuro' : 'madeiraS', true);
  if (!v) o.linha([[-3, 0, 4.6], [-3, 34, 4.6]], 'tinta', 1.2);
  o.disco(-3, 45, 4, 4, 'ouro', 1.1);
}), { busca: 'porta elfo muralha' });
inscrever('elfica', 'defesa', 'e-torre-muro', 'Torreta élfica', 96, [28, 16], [0, 1].map((v) => (o: Obra) => {
  o.sombra(-14, 6, 0, 18, 44);
  torreElfa(o, -3, 8, 10, 40, v ? 30 : 36, JADE, false);
  o.arco(-5, 14, 5, 13, 0, 'luz', true);
}), { busca: 'torre muralha elfo' });

inscrever('elfica', 'rua', 'e-monumento', 'Monumento élfico', 130, [64, 28], [0, 1].map((v) => (o: Obra) => {
  o.sombra(-28, 22, 0, 30, 30);
  const [a, b] = o.p([-4, 0, 12]);
  o.d.p(eli(a, b, 36, 15), 'vela', true, 1.6).p(eli(a, b - 4, 28, 11), 'pedraL', true, 1.4).p(eli(a, b - 6, 20, 7.5), v ? 'agua' : 'vela', true, 1.2);
  if (v) {
    // o crescente com o cristal
    o.d.p(`M${q(a)} ${q(b - 76)}a34 34 0 1 0 26 56a30 30 0 1 1 -26 -56z`, 'vela', true, 1.6);
    o.d.p(pol(a, b - 52, a + 7, b - 40, a, b - 24, a - 7, b - 40), 'jadeL', true, 1.3).p(pol(a, b - 52, a + 7, b - 40, a, b - 24), 'jade', false);
    o.d.parte({ t: 'brilho', x: a, y: b - 40, r: 5 });
    o.d.parte({ t: 'ondas', x: a, y: b - 6, l: 18 });
    return;
  }
  // a árvore de prata
  o.d.p(`M${q(a - 6)} ${q(b - 6)}q6 -4 4 -22q-2 -12 -16 -20l3 -3q10 6 14 14q-2 -16 1 -28l4 0q2 14 0 26q6 -10 17 -14l2 4q-14 8 -16 20q-2 12 4 23z`, 'vela', true, 1.4);
  for (const [dx, dy, r] of [[-20, -52, 11], [18, -50, 11], [0, -68, 14], [-9, -40, 7], [12, -38, 7]]) {
    o.d.p(eli(a + dx, b + dy, r, r * 0.75), 'jadeL', true, 1.2).p(eli(a + dx + r * 0.25, b + dy + r * 0.2, r * 0.55, r * 0.4), 'jade', false);
  }
  o.d.parte({ t: 'brilho', x: a, y: b - 68, r: 4 });
}), { busca: 'estátua elfo árvore de prata lua' });

inscrever('elfica', 'rua', 'e-arvore', 'Árvore dos elfos', 70, [22, 12], [(o: Obra) => arvoreElfa(o, 0, 0, 44), (o: Obra) => arvoreElfa(o, 0, 0, 36), (o: Obra) => arvoreElfa(o, 0, 0, 44, true)], { busca: 'árvore elfo dourada' });
