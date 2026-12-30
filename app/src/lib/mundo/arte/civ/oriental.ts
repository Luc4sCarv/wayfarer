// Arquitetura oriental: casa de madeira sobre o embasamento, telhados largos de beiral curvo com as pontas para cima,
// colunas laqueadas, portas de correr de papel, pagode, lanternas e cerejeiras. Sem símbolos religiosos.
import { eli, pol, ret, traco, type Tinta } from '../formas';
import { ARDOSIA, BRANCO, JADE, KX, KY, LACA, MADEIRA, Obra, PEDRA, PEDRA_CLARA, TELHA, type Material, type P3 } from '../obra';
import { casas, inscrever, x0De, type Porta } from '../registro';

const q = (v: number) => Math.round(v * 10) / 10;
const TELHAS: Material[] = [ARDOSIA, JADE, TELHA];

/** colunas finas de madeira laqueada na frente */
function esteios(o: Obra, x0: number, x1: number, y0: number, y1: number, z: number, n: number, m: Material = LACA) {
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / (n - 1);
    o.bloco(x - 1.4, x + 1.4, z, z + 2.6, y0, y1, m);
  }
}
/** porta de correr: papel com a grade de ripas */
function shoji(o: Obra, x: number, y: number, w: number, h: number, z = 0) {
  const [a, b] = o.p([x - w / 2, y + h, z]);
  o.d.p(ret(a, b, w, h), 'vela', true, 1.3);
  let s = traco(a + w / 2, b, a + w / 2, b + h) + traco(a, b + h * 0.68, a + w, b + h * 0.68) + traco(a, b + h * 0.34, a + w, b + h * 0.34);
  s += traco(a + w / 4, b, a + w / 4, b + h * 0.68) + traco(a + (w * 3) / 4, b, a + (w * 3) / 4, b + h * 0.68);
  o.d.l(s, 'madeiraS', 0.8);
}
/** janela redonda com grade */
function redonda(o: Obra, x: number, y: number, r: number, z = 0) {
  o.disco(x, y, r + 1.6, z, 'madeiraS', 1.1).disco(x, y, r, z - 0.2, 'luz', 0.9);
  o.linha([[x - r, y, z - 0.4], [x + r, y, z - 0.4]], 'tinta', 0.8).linha([[x, y - r, z - 0.4], [x, y + r, z - 0.4]], 'tinta', 0.8);
}
function lanterna(o: Obra, x: number, y: number, z: number, r = 3.4) {
  const [a, b] = o.p([x, y, z]);
  o.d.l(`M${q(a)} ${q(b - r - 4)}v4`, 'tinta', 0.9);
  o.d.p(eli(a, b, r, r * 1.15), 'vermelho', true, 1).p(ret(a - r * 0.5, b - r * 1.4, r, r * 0.4), 'ouro', true, 0.7).p(ret(a - r * 0.5, b + r * 1.05, r, r * 0.4), 'ouro', true, 0.7);
  o.d.parte({ t: 'brilho', x: a, y: b, r: r * 0.7 });
}
function cerejeira(o: Obra, x: number, z: number, h: number) {
  const [a, b] = o.p([x, 0, z]);
  o.d.p(eli(a + h * 0.2, b, h * 0.4, h * 0.13), 'sombra', false);
  o.d.p(`M${q(a - h * 0.08)} ${q(b)}q${q(h * 0.14)} ${q(-h * 0.25)} ${q(h * 0.02)} ${q(-h * 0.45)}l${q(-h * 0.18)} ${q(-h * 0.14)}l${q(h * 0.05)} ${q(-h * 0.04)}l${q(h * 0.17)} ${q(h * 0.1)}l${q(h * 0.14)} ${q(-h * 0.18)}l${q(h * 0.05)} ${q(h * 0.04)}l${q(-h * 0.13)} ${q(h * 0.22)}q${q(-h * 0.06)} ${q(h * 0.24)} ${q(h * 0.02)} ${q(h * 0.45)}z`, 'tronco', true, 1.1);
  for (const [dx, dy, r] of [[-0.28, 0.66, 0.2], [0.24, 0.72, 0.22], [-0.02, 0.88, 0.24], [0.02, 0.62, 0.16]] as const) {
    o.d.p(eli(a + dx * h, b - dy * h, r * h, r * h * 0.74), 'telhaL', true, 1.2);
    o.d.p(eli(a + (dx - r * 0.25) * h, b - (dy + r * 0.2) * h, r * h * 0.4, r * h * 0.26), 'vela', false);
  }
}
function gente(o: Obra, x: number, z: number, roupa: Tinta = 'laca', chapeu = true) {
  const [a, b] = o.p([x, 0, z]);
  o.d.p(eli(a + 2, b, 4.6, 1.5), 'sombra', false);
  o.d.p(pol(a - 4, b, a - 2, b - 9, a + 2, b - 9, a + 4, b), roupa, true, 1);
  o.d.p(eli(a, b - 11, 2.5), 'pele', true, 1);
  if (chapeu) o.d.p(pol(a - 6, b - 11.5, a, b - 16, a + 6, b - 11.5), 'palha', true, 1);
}
/** muro branco com capa de telhas */
function capa(o: Obra, x0: number, x1: number, z0: number, z1: number, h: number, m: Material = ARDOSIA) {
  o.bloco(x0, x1, z0, z1, 0, 5, PEDRA);
  o.bloco(x0, x1, z0, z1, 5, h, BRANCO);
  o.face([[x0 - 1, h - 1, z0 - 3], [x1 + 1, h - 1, z0 - 3], [x1 + 1, h + 6, (z0 + z1) / 2], [x0 - 1, h + 6, (z0 + z1) / 2]], m[0]);
  o.face([[x1 + 1, h - 1, z0 - 3], [x1 + 1, h + 6, (z0 + z1) / 2], [x1 + 1, h, z1 + 2]], m[1]);
  for (let x = x0 + 4; x < x1; x += 6) o.linha([[x, h, z0 - 3], [x, h + 5.6, (z0 + z1) / 2]], m[1], 1.4);
  o.linha([[x0 - 1, h + 6.4, (z0 + z1) / 2], [x1 + 1, h + 6.4, (z0 + z1) / 2]], 'tinta', 2.4);
}
/** porta, janela ou papel conforme o lado virado para a rua */
function frente(o: Obra, p: Porta, x0: number, x1: number, d: number, y: number, h: number) {
  if (p === 'frente') {
    shoji(o, x0 + 11, y, 14, h);
    redonda(o, x1 - 9, y + h * 0.55, 5);
  } else if (p === 'oeste') {
    redonda(o, x0 + 9, y + h * 0.55, 5);
    shoji(o, x1 - 11, y, 14, h);
  } else {
    redonda(o, x0 + 10, y + h * 0.55, 5);
    redonda(o, x1 - 10, y + h * 0.55, 5);
    if (p === 'leste') o.face([[x1, y, d * 0.28], [x1, y, d * 0.72], [x1, y + h, d * 0.72], [x1, y + h, d * 0.28]], 'vela', true, 1.2).linha([[x1, y, d * 0.5], [x1, y + h, d * 0.5]], 'madeiraS', 0.9);
  }
}

// ---------- casas ----------

casas('oriental', 'o-casa-madeira', 'Casa de madeira', 78, 40, 28, 3, (o, v, p) => {
  const w = 40, d = 28, x0 = x0De(w, d), x1 = x0 + w, base = 5, h = 25;
  o.sombra(x0, x1, 0, d, 30);
  o.bloco(x0 - 2, x1 + 2, -3, d + 2, 0, base, PEDRA).topo(x0 - 2, x1 + 2, -3, d + 2, base, 'pedraL');
  o.bloco(x0 + 1, x1 - 1, 0, d, base, h, v === 2 ? MADEIRA : BRANCO);
  frente(o, p, x0 + 1, x1 - 1, d, base, 15);
  esteios(o, x0 + 2, x1 - 2, base, h, -1, 2, v === 1 ? MADEIRA : LACA);
  o.linha([[x0 + 1, h - 3, -1], [x1 - 1, h - 3, -1]], 'madeiraS', 2);
  o.telhadoCurvo(x0, x1, 0, d, h, 19, TELHAS[v], 7, 5, 9);
  if (p !== 'costas') lanterna(o, p === 'oeste' ? x0 + 19 : x1 - 17, h - 7, -5, 2.6);
}, { busca: 'oriental lar' });

casas('oriental', 'o-casa-varanda', 'Casa com varanda', 98, 46, 30, 3, (o, v, p) => {
  const w = 46, d = 30, x0 = x0De(w, d), x1 = x0 + w, base = 8, h = 29;
  o.sombra(x0, x1, -6, d, 34);
  // o assoalho sobre tocos
  for (const x of [x0, x0 + w / 2, x1 - 3]) o.bloco(x, x + 3, -8, -5, 0, base - 2, MADEIRA);
  o.bloco(x0 - 3, x1 + 3, -9, d + 2, base - 2.5, base, MADEIRA).topo(x0 - 3, x1 + 3, -9, d + 2, base, 'palha');
  o.bloco(x0 + 3, x1 - 3, 3, d, base, h, BRANCO);
  frente(o, p, x0 + 3, x1 - 3, d, base, 16);
  if (p === 'frente') shoji(o, x0 + w / 2 + 2, base, 9, 16, 3);
  // a beirada corrida sobre a varanda
  o.telhadoCurvo(x0, x1, -4, d, h, 9, TELHAS[(v + 1) % 3], 8, 4, 3);
  // o sótão com a segunda cumeeira
  o.bloco(x0 + 10, x1 - 10, 8, d - 6, h + 6, h + 17, BRANCO);
  redonda(o, x0 + w / 2 - 2, h + 12, 3.6, 8);
  o.telhadoCurvo(x0 + 10, x1 - 10, 8, d - 6, h + 17, 15, TELHAS[(v + 1) % 3], 8, 5, 7);
  esteios(o, x0, x1, base, h, -6, 3);
  o.linha([[x0 - 2, base + 8, -8], [x0 + 16, base + 8, -8]], 'laca', 2).linha([[x1 - 16, base + 8, -8], [x1 + 2, base + 8, -8]], 'laca', 2);
  if (p !== 'costas') {
    lanterna(o, x0 + 8, h - 7, -10);
    lanterna(o, x1 - 8, h - 7, -10);
  }
}, { busca: 'oriental varanda lanterna' });

casas('oriental', 'o-sobrado', 'Sobrado de dois telhados', 104, 36, 26, 3, (o, v, p) => {
  const w = 36, d = 26, x0 = x0De(w, d), x1 = x0 + w, h = 24, m = TELHAS[v];
  o.sombra(x0, x1, 0, d, 50);
  o.bloco(x0 - 1, x1 + 1, -1, d + 1, 0, 4, PEDRA);
  o.bloco(x0, x1, 0, d, 4, h, v === 1 ? BRANCO : MADEIRA);
  frente(o, p, x0, x1, d, 4, 14);
  o.telhadoCurvo(x0, x1, 0, d, h, 10, m, 7, 4, 3);
  o.bloco(x0 + 4, x1 - 4, 3, d - 3, h + 5, h + 25, BRANCO);
  esteios(o, x0 + 5.5, x1 - 5.5, h + 7, h + 25, 2, 3);
  for (const x of [x0 + 11.5, x1 - 11.5]) shoji(o, x, h + 9, 8, 12, 2.8);
  o.linha([[x0 + 4, h + 13, 1], [x1 - 4, h + 13, 1]], 'laca', 2);
  o.telhadoCurvo(x0 + 4, x1 - 4, 3, d - 3, h + 25, 17, m, 8, 6, 7);
  if (p !== 'costas') lanterna(o, x1 - 4, h - 6, -5, 2.8);
}, { busca: 'oriental sobrado dois andares' });

casas('oriental', 'o-casa-rica', 'Solar murado', 152, 88, 44, 2, (o, v, p) => {
  const d = 44, x0 = x0De(88, d), x1 = x0 + 88, m = v ? JADE : ARDOSIA;
  o.chao(x0, x1, 0, d, 'pedraL', 0.85);
  o.sombra(x0, x1, 0, d, 30);
  capa(o, x0, x1, d - 5, d, 18, m);
  // o pavilhão de dentro, sobre o embasamento
  o.bloco(x0 + 18, x1 - 18, 14, 36, 0, 8, PEDRA_CLARA).topo(x0 + 18, x1 - 18, 14, 36, 8, 'pedraL');
  o.bloco(x0 + 22, x1 - 22, 18, 34, 8, 36, BRANCO);
  esteios(o, x0 + 23, x1 - 23, 8, 36, 16, 4);
  for (const x of [x0 + 32, x0 + 44, x1 - 32]) shoji(o, x, 10, 9, 20, 17.5);
  o.telhadoCurvo(x0 + 21, x1 - 21, 16, 35, 36, 24, m, 11, 9, 11);
  cerejeira(o, x0 + 11, 18, 36);
  o.arvore(x1 - 9, 22, 9);
  // o muro da frente com o portão coberto
  const px = p === 'oeste' ? x0 + 22 : p === 'leste' ? x1 - 22 : (x0 + x1) / 2;
  if (p === 'costas') capa(o, x0, x1, 0, 6, 18, m);
  else {
    capa(o, x0, px - 13, 0, 6, 18, m);
    capa(o, px + 13, x1, 0, 6, 18, m);
    o.bloco(px - 13, px + 13, 1, 7, 0, 23, MADEIRA);
    o.face([[px - 8, 0, 0.6], [px + 8, 0, 0.6], [px + 8, 18, 0.6], [px - 8, 18, 0.6]], v ? 'madeiraS' : 'lacaS', true, 1.2).linha([[px, 0, 0.4], [px, 18, 0.4]], 'tinta', 1);
    esteios(o, px - 11, px + 11, 0, 23, -2, 2);
    o.telhadoCurvo(px - 13, px + 13, -3, 9, 23, 11, m, 7, 6, 5);
    lanterna(o, px - 16, 14, -5, 3);
    lanterna(o, px + 16, 14, -5, 3);
  }
}, { busca: 'oriental rico mansão pátio' });

// ---------- comércio ----------

inscrever('oriental', 'comercio', 'o-casa-cha', 'Casa de chá', 140, [96, 38], [0, 1].map((v) => (o: Obra) => {
  o.chao(-62, 48, -18, 40, 'pedraL', 0.6);
  const x0 = -44, x1 = 22, d = 30, m = v ? TELHA : JADE;
  o.sombra(x0, x1, -6, d, 40);
  o.bloco(x0 - 3, x1 + 3, -12, d + 2, 0, 6, MADEIRA).topo(x0 - 3, x1 + 3, -12, d + 2, 6, 'palha');
  o.bloco(x0 + 2, x1 - 2, 8, d, 6, 30, BRANCO);
  for (const x of [x0 + 13, x0 + 29, x1 - 14]) shoji(o, x, 6, 13, 19, 8);
  // fregueses nas mesinhas da varanda
  for (const x of [x0 + 12, x1 - 14]) {
    o.cilindro(x, -2, 6, 6, 10, LACA);
    gente(o, x - 8, 4, v ? 'jade' : 'agua', false);
    gente(o, x + 9, 4, 'vela', false);
  }
  esteios(o, x0 - 1, x1 + 1, 6, 30, -10, 4);
  o.telhadoCurvo(x0, x1, -8, d, 30, 24, m, 9, 7, 13);
  for (let x = x0 + 9; x < x1 - 4; x += 16) lanterna(o, x, 23, -15, 3);
  // a placa e a cerejeira
  o.linha([[36, 0, -6], [36, 32, -6]], 'madeiraS', 2.4).linha([[30, 30, -6], [44, 30, -6]], 'madeira', 2.2);
  o.face([[32, 8, -7], [42, 8, -7], [42, 29, -7], [32, 29, -7]], 'vela', true, 1.3);
  const [a, b] = o.p([37, 25, -7.4]);
  o.d.l(`M${q(a - 2)} ${q(b)}h4M${q(a)} ${q(b - 2)}v7M${q(a - 2.5)} ${q(b + 9)}q2.5 3 5 0M${q(a - 2)} ${q(b + 14)}h4`, 'tinta', 1.3);
  cerejeira(o, 48, 18, 42);
}), { busca: 'oriental taverna estalagem chá' });

inscrever('oriental', 'comercio', 'o-barracas', 'Feira de lanternas', 140, [104, 30], [0, 1].map((v) => (o: Obra) => {
  o.chao(-62, 50, -16, 34, 'pedraL', 0.65);
  for (const [i, x] of [-38, -4, 30].entries()) {
    const m: Material = [LACA, JADE, ARDOSIA][(i + v) % 3];
    o.sombra(x - 13, x + 13, 0, 16, 26);
    o.bloco(x - 12, x - 10, 12, 15, 0, 26, MADEIRA).bloco(x + 10, x + 12, 12, 15, 0, 26, MADEIRA);
    gente(o, x + 2, 11, i === 1 ? 'agua' : 'vela', false);
    o.bloco(x - 13, x + 13, -1, 7, 0, 10, MADEIRA).topo(x - 13, x + 13, -1, 7, 10, 'palha');
    for (let k = -8; k <= 8; k += 5.4) o.disco(x + k, 12, 2.4, 1, (['vermelho', 'ouro', 'folha'] as Tinta[])[(i + Math.round(k + 8)) % 3], 0.8);
    o.face([[x - 9, 1, -1.5], [x + 9, 1, -1.5], [x + 9, 9, -1.5], [x - 9, 9, -1.5]], m[0], true, 1);
    o.bloco(x - 12, x - 10, -2, 0, 0, 26, MADEIRA).bloco(x + 10, x + 12, -2, 0, 0, 26, MADEIRA);
    o.telhadoCurvo(x - 12, x + 12, -1, 15, 26, 12, m, 5, 4, 4);
    lanterna(o, x - 13, 18, -5, 3);
    lanterna(o, x + 13, 18, -5, 3);
  }
  gente(o, -20, -12, 'palha');
  gente(o, 16, -10, 'jade');
  o.barril(46, -6).caixote(-60, -10, 8);
}), { busca: 'oriental mercado banca' });

// ---------- templo e sede ----------

/** um andar de pagode: parede, colunas, grade e telhado */
function andar(o: Obra, meia: number, y: number, h: number, z0: number, z1: number, m: Material, janelas: number) {
  o.bloco(-meia - 9, meia - 9, z0, z1, y, y + h, BRANCO);
  esteios(o, -meia - 8, meia - 10, y, y + h, z0 - 1, janelas + 1);
  for (let i = 0; i < janelas; i++) shoji(o, -meia - 9 + ((i + 0.5) * meia * 2) / janelas, y + 3, meia * 2 > 34 ? 8 : 6, h - 6, z0);
  o.telhadoCurvo(-meia - 9, meia - 9, z0, z1, y + h, 9, m, 10, 6, 6);
}

inscrever('oriental', 'fe', 'o-pagode', 'Pagode', 250, [116, 56], [0, 1].map((v) => (o: Obra) => {
  const m: Material = v ? JADE : ARDOSIA;
  o.chao(-78, 62, -24, 46, 'pedraL', 0.7);
  o.sombra(-44, 28, 0, 44, 90);
  o.bloco(-46, 28, -2, 44, 0, 10, PEDRA_CLARA).topo(-46, 28, -2, 44, 10, 'pedraL');
  let y = 10;
  const andares = 5;
  for (let i = 0; i < andares; i++) {
    const meia = 29 - i * 3.6, h = i ? 17 : 24;
    andar(o, meia, y, h, 6 + i * 2.4, 36 - i * 2.4, m, i < 3 ? 3 : 2);
    y += h + 5;
  }
  // a agulha de anéis no alto
  o.linha([[-9, y, 21], [-9, y + 34, 21]], 'tinta', 2.6);
  for (let k = 0; k < 4; k++) {
    const [a, b] = o.p([-9, y + 8 + k * 6, 21]);
    o.d.p(eli(a, b, 6 - k, 2.2), 'ouro', true, 0.9);
  }
  const [a, b] = o.p([-9, y + 36, 21]);
  o.d.p(eli(a, b, 3), 'ouro', true, 1);
  o.d.parte({ t: 'brilho', x: a, y: b, r: 3 });
  // escada e lanternas de pedra
  for (let i = 0; i < 4; i++) o.topo(-22 + i * 1.5, 4 - i * 1.5, -20 + i * 4.5, -16 + i * 4.5, i * 2.6 + 1, 'pedraL');
  o.face([[-22, 0, -20], [4, 0, -20], [0, 10, -2], [-18, 10, -2]], 'pedra', true, 1.2);
  for (let i = 1; i < 4; i++) o.linha([[-22 + i, i * 2.5, -20 + i * 4.5], [4 - i, i * 2.5, -20 + i * 4.5]], 'tinta', 0.9);
  for (const x of [-50, 34]) lanternaDePedra(o, x, -12);
  cerejeira(o, -66, 20, 52);
  cerejeira(o, 54, 14, 46);
}), { busca: 'oriental templo torre' });

function lanternaDePedra(o: Obra, x: number, z: number) {
  o.bloco(x - 4, x + 4, z, z + 6, 0, 3, PEDRA).bloco(x - 1.8, x + 1.8, z + 2, z + 4, 3, 13, PEDRA);
  o.bloco(x - 4, x + 4, z, z + 6, 13, 20, PEDRA_CLARA);
  o.face([[x - 2, 14.5, z - 0.3], [x + 2, 14.5, z - 0.3], [x + 2, 18.5, z - 0.3], [x - 2, 18.5, z - 0.3]], 'luz', true, 0.9);
  o.piramide(x - 4, x + 4, z, z + 6, 20, 6, PEDRA, 2.4);
}

inscrever('oriental', 'poder', 'o-palacio', 'Palácio dos terraços', 290, [210, 82], [0, 1].map((v) => (o: Obra) => {
  const m: Material = v ? JADE : TELHA;
  o.chao(-126, 100, -34, 66, 'pedraL', 0.75);
  o.sombra(-100, 76, 0, 60, 70);
  // os dois terraços de pedra
  o.bloco(-96, 72, -4, 58, 0, 12, PEDRA_CLARA).topo(-96, 72, -4, 58, 12, 'pedraL');
  o.bloco(-70, 46, 14, 52, 12, 22, PEDRA_CLARA).topo(-70, 46, 14, 52, 22, 'pedraL');
  for (let x = -92; x <= 68; x += 10) if (x < -34 || x > 10) o.linha([[x, 12, -4], [x, 19, -4]], 'laca', 1.6);
  o.linha([[-96, 19, -4], [-36, 19, -4]], 'laca', 2.2).linha([[12, 19, -4], [72, 19, -4]], 'laca', 2.2);
  // o salão principal, em dois telhados
  o.bloco(-60, 36, 22, 48, 22, 52, BRANCO);
  esteios(o, -59, 35, 22, 52, 19, 7);
  for (let x = -51; x <= 29; x += 16) shoji(o, x, 23, 10, 22, 22);
  o.telhadoCurvo(-62, 38, 16, 52, 52, 17, m, 14, 10, 8);
  o.bloco(-44, 20, 26, 44, 62, 78, BRANCO);
  esteios(o, -43, 19, 62, 78, 25, 6);
  o.disco(-12, 72, 6, 24, 'ouro', 1.2).disco(-12, 72, 3, 23.6, 'laca', 0.9);
  o.telhadoCurvo(-44, 20, 26, 44, 78, 30, m, 17, 12, 16);
  for (const x of [-42, 18]) {
    const [a, b] = o.p([x, 112, 35]);
    o.d.p(`M${q(a)} ${q(b + 4)}q${x < 0 ? -9 : 9} -6 ${x < 0 ? -3 : 3} -14q${x < 0 ? -1 : 1} 6 ${x < 0 ? 7 : -7} 9z`, 'ouro', true, 1.1);
  }
  // pavilhões dos lados
  for (const x of [-84, 60]) {
    o.bloco(x - 12, x + 12, 16, 36, 12, 34, BRANCO);
    esteios(o, x - 11, x + 11, 12, 34, 14, 3);
    redonda(o, x, 24, 5, 16);
    o.telhadoCurvo(x - 12, x + 12, 16, 36, 34, 17, m, 10, 8, 7);
  }
  // a escadaria
  o.face([[-36, 0, -22], [12, 0, -22], [8, 12, -4], [-32, 12, -4]], 'pedra', true, 1.3);
  for (let i = 1; i < 5; i++) o.linha([[-36 + i * 0.8, i * 2.4, -22 + i * 3.6], [12 - i * 0.8, i * 2.4, -22 + i * 3.6]], 'tinta', 0.9);
  o.face([[-16, 0, -22.4], [-8, 0, -22.4], [-9, 12, -4.4], [-15, 12, -4.4]], 'laca', true, 1);
  for (const x of [-44, 20]) lanternaDePedra(o, x, -20);
  for (const x of [-112, 88]) cerejeira(o, x, 4, 56);
  o.bandeira(-90, 12, 0, 18).bandeira(66, 12, 0, 18);
  gente(o, -56, -18, 'laca');
  gente(o, 34, -18, 'laca');
}), { busca: 'oriental castelo imperador sede do poder' });

// ---------- defesa e monumento ----------

inscrever('oriental', 'defesa', 'o-torre', 'Torre de vigia', 150, [48, 28], [0, 1].map((v) => (o: Obra) => {
  const m: Material = v ? TELHA : ARDOSIA;
  o.sombra(-20, 12, 0, 26, 84);
  o.talude(-22, 14, -2, 26, 0, 38, 6, PEDRA, 'pedraL');
  o.pedras(-18, 10, 0, 36, 0);
  porta(o, -4, -1);
  o.bloco(-18, 10, 4, 20, 38, 58, BRANCO);
  for (const x of [-11, -4, 3]) o.face([[x - 1.6, 44, 3.6], [x + 1.6, 44, 3.6], [x + 1.6, 52, 3.6], [x - 1.6, 52, 3.6]], 'escuro', true, 1);
  o.telhadoCurvo(-18, 10, 4, 20, 58, 9, m, 9, 6, 4);
  o.bloco(-15, 7, 6, 18, 63, 80, BRANCO);
  esteios(o, -14, 6, 63, 80, 4, 3);
  o.linha([[-15, 70, 3], [7, 70, 3]], 'laca', 2);
  o.telhadoCurvo(-15, 7, 6, 18, 80, 18, m, 9, 7, 7);
  o.bandeira(-4, 98, 12, 12);
}), { busca: 'oriental vigia' });
function porta(o: Obra, x: number, z: number) {
  o.face([[x - 6, 0, z - 1.6], [x + 6, 0, z - 1.6], [x + 6, 17, z - 0.8], [x - 6, 17, z - 0.8]], 'madeiraS', true, 1.3).linha([[x, 0, z - 1.8], [x, 17, z - 1]], 'tinta', 1);
  o.linha([[x - 8, 19, z - 0.6], [x + 8, 19, z - 0.6]], 'laca', 3);
}

function panoOriental(o: Obra, x0: number, x1: number, z0: number, z1: number, h: number) {
  o.sombra(x0, x1, z0, z1, h);
  capa(o, x0, x1, z0, z1, h);
  for (let x = x0 + 13; x < x1 - 6; x += 18) o.face([[x - 2.4, 9, z0], [x + 2.4, 9, z0], [x + 2.4, 15, z0], [x - 2.4, 15, z0]], 'escuro', true, 1);
}
inscrever('oriental', 'defesa', 'o-muro', 'Muralha caiada', 96, [78, 14], [(o: Obra) => panoOriental(o, -38, 32, 0, 11, 24)], { busca: 'muro oriental' });
inscrever('oriental', 'defesa', 'o-portao', 'Portão com torre', 140, [100, 22], [0, 1].map((v) => (o: Obra) => {
  const m: Material = v ? TELHA : ARDOSIA;
  capa(o, -54, -30, 4, 14, 24, m);
  o.sombra(-30, 24, 0, 18, 56);
  o.talude(-34, 28, 0, 18, 0, 36, 3, PEDRA, 'pedraL');
  o.arco(-3, 0, 26, 32, 0, 'escuro', false);
  if (!v) o.arco(-3, 0, 23, 30, -0.3, 'lacaS', false).linha([[-3, 0, -0.6], [-3, 27, -0.6]], 'tinta', 1.2);
  o.bloco(-26, 20, 3, 15, 36, 54, BRANCO);
  esteios(o, -25, 19, 36, 54, 2, 5);
  o.linha([[-26, 43, 1], [20, 43, 1]], 'laca', 2);
  o.telhadoCurvo(-28, 22, 2, 16, 54, 20, m, 12, 9, 11);
  capa(o, 24, 48, 4, 14, 24, m);
  lanterna(o, -22, 26, -4, 3);
  lanterna(o, 16, 26, -4, 3);
}), { busca: 'porta oriental muralha' });
inscrever('oriental', 'defesa', 'o-torre-muro', 'Torreão caiado', 86, [34, 20], [0, 1].map((v) => (o: Obra) => {
  o.sombra(-16, 10, 0, 20, 40);
  o.talude(-18, 12, -1, 19, 0, 20, 3, PEDRA, 'pedraL');
  o.bloco(-14, 8, 3, 15, 20, 34, BRANCO);
  o.face([[-7, 24, 2.6], [1, 24, 2.6], [1, 30, 2.6], [-7, 30, 2.6]], 'escuro', true, 1);
  o.telhadoCurvo(-14, 8, 3, 15, 34, v ? 18 : 15, v ? TELHA : ARDOSIA, 8, 6, 6);
  if (v) o.bandeira(-3, 52, 9, 11);
}), { busca: 'torre muralha oriental' });

inscrever('oriental', 'rua', 'o-monumento', 'Monumento oriental', 130, [70, 30], [0, 1].map((v) => (o: Obra) => {
  o.sombra(-30, 24, 0, 28, 30);
  o.bloco(-34, 28, -4, 28, 0, 7, PEDRA_CLARA).topo(-34, 28, -4, 28, 7, 'pedraL');
  if (v) {
    // a grande lanterna de pedra entre cerejeiras
    cerejeira(o, -26, 20, 46);
    o.bloco(-12, 6, 6, 20, 7, 14, PEDRA).bloco(-7, 1, 10, 16, 14, 36, PEDRA);
    o.bloco(-14, 8, 5, 21, 36, 42, PEDRA_CLARA).bloco(-10, 4, 8, 18, 42, 56, PEDRA_CLARA);
    o.face([[-7, 45, 7.6], [1, 45, 7.6], [1, 53, 7.6], [-7, 53, 7.6]], 'luz', true, 1.1);
    const [a, b] = o.p([-3, 49, 7]);
    o.d.parte({ t: 'brilho', x: a, y: b, r: 5 });
    o.telhadoCurvo(-13, 7, 5, 21, 56, 14, PEDRA, 6, 5, 5);
    o.cilindro(-3, 13, 3, 70, 77, PEDRA_CLARA);
    cerejeira(o, 24, 2, 34);
    return;
  }
  // o pavilhão do sino
  for (const [x, z] of [[-22, 18], [16, 18]]) o.bloco(x, x + 4, z, z + 4, 7, 44, LACA);
  o.linha([[-20, 44, 12], [18, 44, 12]], 'madeiraS', 3.4);
  const [a, b] = o.p([-1, 40, 12]);
  o.d.p(`M${q(a - 11)} ${q(b + 24)}q2 -28 11 -28t11 28q-11 4 -22 0z`, 'cobre', true, 1.6).p(`M${q(a + 3)} ${q(b - 3)}q7 4 8 27l-6 1.6q2 -18 -2 -28.6z`, 'cobreS', false).l(`M${q(a - 10)} ${q(b + 17)}q10 3 20 0M${q(a)} ${q(b - 4)}v-4`, 'tinta', 1.3);
  for (const [x, z] of [[-22, 2], [16, 2]]) o.bloco(x, x + 4, z, z + 4, 7, 44, LACA);
  o.telhadoCurvo(-24, 22, 0, 24, 44, 21, ARDOSIA, 9, 8, 13);
}), { busca: 'sino lanterna estátua oriental' });

inscrever('oriental', 'rua', 'o-cerejeira', 'Cerejeira', 80, [24, 14], [(o: Obra) => cerejeira(o, 0, 0, 40), (o: Obra) => cerejeira(o, 0, 0, 32), (o: Obra) => { cerejeira(o, -12, 6, 30); cerejeira(o, 10, 0, 38); }], { busca: 'árvore flor sakura oriental' });
