// Arquitetura do deserto: cubos de adobe com platibanda e vigas saindo da parede, escadas por fora, toldos, cúpulas,
// cúpulas em bulbo, minaretes, torres de vento e palmeiras. Nada de telhado inclinado.
import { eli, pol, ret, traco, type Tinta } from '../formas';
import { ADOBE, AREIA, BRANCO, KX, KY, MADEIRA, OCRE, Obra, type Material } from '../obra';
import { casas, inscrever, x0De, type Porta } from '../registro';

const q = (v: number) => Math.round(v * 10) / 10;
const ARENITO: Material = AREIA;
const AZUL: Material = ['agua', 'ardosiaS'];
const OURO: Material = ['ouro', 'ouroS'];
const PANOS: Tinta[] = ['laca', 'agua', 'ouro', 'jade', 'magia'];

/** bloco de telhado reto: a laje afundada e a beirada da platibanda */
function laje(o: Obra, x0: number, x1: number, z0: number, z1: number, h: number, m: Material, borda = 5) {
  o.bloco(x0, x1, z0, z1, 0, h, m);
  o.topo(x0, x1, z0, z1, h, m[1]);
  o.topo(x0 + 3, x1 - 3, z0 + 3, z1 - 3, h, 'areiaS');
  // platibanda da frente e da direita
  o.bloco(x0, x1, z0, z0 + 3, h, h + borda, m).topo(x0, x1, z0, z0 + 3, h + borda, 'areia');
  o.bloco(x1 - 3, x1, z0 + 3, z1, h, h + borda, m).topo(x1 - 3, x1, z0 + 3, z1, h + borda, 'areia');
  o.linha([[x0 + 3, h + 2, z1], [x1 - 3, h + 2, z1]], m[1], 2.4);
}
/** as pontas das vigas de madeira saindo da parede */
function vigas(o: Obra, x0: number, x1: number, y: number, z: number, n: number) {
  for (let i = 0; i < n; i++) {
    const [a, b] = o.p([x0 + ((x1 - x0) * i) / (n - 1), y, z]);
    o.d.l(traco(a, b, a + 2.4, b + 6), 'sombra', 2.6);
    o.d.p(eli(a, b, 2), 'madeira', true, 1);
  }
}
/** porta em arco com a moldura pintada */
function porta(o: Obra, x: number, w: number, h: number, z = 0, moldura: Tinta = 'agua', f: Tinta = 'madeiraS') {
  o.arco(x, 0, w + 5, h + 5, z, moldura, true).arco(x, 0, w, h, z - 0.2, f, true);
}
const janelinha = (o: Obra, x: number, y: number, z = 0) => o.arco(x, y, 6, 10, z, 'escuro', true, 'madeiraS');
/** toldo de pano esticado, listrado, com duas estacas */
function toldo(o: Obra, x0: number, x1: number, y: number, z: number, cor: Tinta, estacas = true) {
  if (estacas) o.linha([[x0 + 1, 0, z - 10], [x0 + 1, y - 7, z - 10]], 'madeiraS', 1.8).linha([[x1 - 1, 0, z - 10], [x1 - 1, y - 7, z - 10]], 'madeiraS', 1.8);
  const n = Math.max(3, Math.round((x1 - x0) / 7)), d = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const a = x0 + i * d, b = a + d;
    o.curva(['M', [a, y, z], 'L', [b, y, z], 'L', [b, y - 6, z - 11], 'Q', [(a + b) / 2, y - 10.5, z - 11], [a, y - 6, z - 11], 'z'], i % 2 ? 'vela' : cor, true, 1.1);
  }
}
function pote(o: Obra, x: number, z: number, r = 3.6, cor: Tinta = 'tijolo') {
  const [a, b] = o.p([x, 0, z]);
  o.d.p(`M${q(a - r * 0.45)} ${q(b - r * 2.1)}c${q(-r)} ${q(r * 0.5)} ${q(-r * 0.8)} ${q(r * 1.6)} ${q(-r * 0.1)} ${q(r * 2.1)}h${q(r * 1.1)}c${q(r * 0.7)} ${q(-r * 0.5)} ${q(r * 0.9)} ${q(-r * 1.6)} ${q(-r * 0.1)} ${q(-r * 2.1)}z`, cor, true, 1.1);
  o.d.p(eli(a, b - r * 2.1, r * 0.55, r * 0.2), 'madeiraS', true, 0.9);
}
function palma(o: Obra, x: number, z: number, h: number, lado = 1) {
  const [a, b] = o.p([x, 0, z]);
  o.d.p(eli(a + h * 0.24, b, h * 0.3, h * 0.09), 'sombra', false);
  o.d.palmeira(a, b, h, lado);
}
function gente(o: Obra, x: number, z: number, roupa: Tinta = 'vela', pano: Tinta = 'agua') {
  o.pessoa(x, z, roupa);
  const [a, b] = o.p([x, 0, z]);
  o.d.p(`M${q(a - 3.4)} ${q(b - 9.5)}q0 -6 3.4 -6t3.4 6l-1.6 0q0 -3 -1.8 -3t-1.8 3z`, pano, true, 0.9);
}
function camelo(o: Obra, x: number, z: number, vira = 1) {
  const [a, b] = o.p([x, 0, z]);
  const X = (v: number) => q(a + v * vira), Y = (v: number) => q(b + v);
  o.d.p(eli(a + 3, b, 14, 3.6), 'sombra', false);
  o.d.l(`M${X(-8)} ${Y(-8)}l-1 8M${X(-4)} ${Y(-8)}l0 8M${X(5)} ${Y(-8)}l0 8M${X(9)} ${Y(-8)}l1 8`, 'madeiraS', 2.2);
  o.d.p(`M${X(-11)} ${Y(-9)}q${q(-1 * vira)} -8 ${q(7 * vira)} -8q${q(3 * vira)} -8 ${q(7 * vira)} 0q${q(5 * vira)} 0 ${q(7 * vira)} 3q${q(1 * vira)} -9 ${q(5 * vira)} -11q${q(1 * vira)} -4 ${q(6 * vira)} -1l${q(-1 * vira)} 3l${q(-3 * vira)} 0q${q(-1 * vira)} 7 ${q(-4 * vira)} 13q${q(-2 * vira)} 5 ${q(-9 * vira)} 5h${q(-10 * vira)}q${q(-4 * vira)} 0 ${q(-5 * vira)} -3z`, 'palhaS', true, 1.2);
  o.d.p(pol(a - 5 * vira, b - 18, a + 3 * vira, b - 18, a + 4 * vira, b - 10, a - 6 * vira, b - 10), 'laca', true, 1);
}

// ---------- casas ----------

function entrada(o: Obra, p: Porta, x0: number, x1: number, d: number, meio: number, moldura: Tinta, w = 10, h = 18) {
  if (p === 'frente') porta(o, meio, w, h, 0, moldura);
  else if (p === 'oeste') porta(o, x0 + 9, w - 1, h - 1, 0, moldura);
  else if (p === 'leste') o.face([[x1, 0, d * 0.32], [x1, 0, d * 0.68], [x1, h - 5, d * 0.68], [x1, h + 1, d * 0.5], [x1, h - 5, d * 0.32]], 'madeiraS', true, 1.2);
}

casas('deserto', 'd-casa-adobe', 'Casa de adobe', 66, 34, 28, 3, (o, v, p) => {
  const w = 34, d = 28, h = 25, x0 = x0De(w, d), x1 = x0 + w;
  const m: Material = v === 1 ? OCRE : ADOBE;
  o.sombra(x0, x1, 0, d, h);
  laje(o, x0, x1, 0, d, h, m);
  vigas(o, x0 + 5, x1 - 5, h - 4, 0, 4);
  entrada(o, p, x0, x1, d, x0 + 11, v === 2 ? 'jade' : 'agua');
  if (p !== 'oeste') janelinha(o, x0 + 26, 6);
  else janelinha(o, x0 + 25, 6);
  if (p === 'costas') janelinha(o, x0 + 9, 6);
  if (v === 1 && p === 'frente') toldo(o, x0 + 18, x1 + 2, 20, 0, 'laca');
  if (v === 2) o.cupula(x0 + 14, 16, 8, h, BRANCO);
  else o.caixote(x0 + 7, 14, 6, h);
  if (p !== 'costas') pote(o, x1 + 3, -4, 3.4);
}, { busca: 'deserto barro' });

casas('deserto', 'd-casa-terraco', 'Casa de terraços', 96, 44, 30, 2, (o, v, p) => {
  const d = 30, x0 = x0De(44, d), x1 = x0 + 44, h = 24, h2 = 46;
  o.sombra(x0, x1, 0, d, h2 * 0.8);
  // o andar de cima fica atrás
  o.bloco(x0, x0 + 26, 10, d, h, h2, v ? OCRE : BRANCO);
  o.topo(x0, x0 + 26, 10, d, h2, v ? 'rebocoS' : 'velaS');
  o.bloco(x0, x0 + 26, 10, 13, h2, h2 + 5, v ? OCRE : BRANCO);
  janelinha(o, x0 + 8, h + 7, 10);
  janelinha(o, x0 + 19, h + 7, 10);
  laje(o, x0, x1, 0, d, h, v ? BRANCO : ADOBE, 4);
  // de novo a parte de cima, que a laje cobriu
  o.bloco(x0 + 3, x0 + 26, 10, d, h, h2, v ? OCRE : BRANCO);
  o.topo(x0 + 3, x0 + 26, 10, d, h2, 'areiaS');
  o.bloco(x0 + 3, x0 + 26, 10, 13, h2, h2 + 5, v ? OCRE : BRANCO);
  janelinha(o, x0 + 10, h + 8, 10);
  janelinha(o, x0 + 20, h + 8, 10);
  vigas(o, x0 + 6, x0 + 23, h2 - 4, 10, 3);
  // pérgola com pano no terraço
  o.linha([[x1 - 3, h, 3], [x1 - 3, h + 15, 3]], 'madeiraS', 1.8).linha([[x0 + 28, h, 3], [x0 + 28, h + 15, 3]], 'madeiraS', 1.8);
  o.face([[x0 + 26, h + 16, 2], [x1 - 1, h + 16, 2], [x1 - 1, h + 19, 16], [x0 + 26, h + 19, 16]], v ? 'agua' : 'laca', true, 1.1);
  entrada(o, p, x0, x1, d, x0 + 11, v ? 'laca' : 'agua');
  if (p !== 'leste') janelinha(o, x0 + 26, 6);
  // a escada encostada
  if (p !== 'leste') for (let i = 0; i < 6; i++) o.bloco(x1 - 14 + i * 2.6, x1 + 6, -7, -0.5, 0, 3.4 * (i + 1), ADOBE, i === 5);
  if (p !== 'leste') for (let i = 0; i < 6; i++) o.linha([[x1 - 14 + i * 2.6, 3.4 * (i + 1), -7], [x1 - 14 + i * 2.6 + 2.6, 3.4 * (i + 1), -7]], 'tinta', 1.1);
  pote(o, x0 - 3, -4, 3.6);
}, { busca: 'deserto sobrado escada' });

casas('deserto', 'd-casa-cupula', 'Casa de cúpula', 84, 34, 28, 3, (o, v, p) => {
  const d = 28, w = 34, x0 = x0De(w, d), x1 = x0 + w, h = 23, xm = (x0 + x1) / 2;
  const m: Material = v === 2 ? ADOBE : BRANCO;
  o.sombra(x0, x1, 0, d, 34);
  o.bloco(x0, x1, 0, d, 0, h, m);
  o.topo(x0, x1, 0, d, h, m[1]);
  o.bloco(x0 - 1.5, x1 + 1.5, -1.5, d + 1.5, h, h + 3, v === 1 ? AZUL : OCRE);
  o.topo(x0 - 1.5, x1 + 1.5, -1.5, d + 1.5, h + 3, 'areia');
  o.cupula(xm, d / 2, 14, h + 3, v === 1 ? AZUL : v === 2 ? OCRE : BRANCO, 1.15);
  for (const x of [x0 + 2, x1 - 2]) o.cupula(x, 3, 3.4, h + 3, m, 1.3);
  entrada(o, p, x0, x1, d, x0 + 12, v === 1 ? 'ouro' : 'agua');
  janelinha(o, x0 + 26, 6);
  if (p === 'costas') janelinha(o, x0 + 9, 6);
  if (p !== 'costas') pote(o, x0 - 3, -3, 3.2, 'agua');
}, { busca: 'deserto branca' });

casas('deserto', 'd-casa-rica', 'Riad', 132, 74, 46, 2, (o, v, p) => {
  const d = 46, x0 = x0De(74, d), x1 = x0 + 74, h = 34;
  const m: Material = v ? OCRE : BRANCO;
  o.sombra(x0, x1, 0, d, h);
  // ala de trás
  o.bloco(x0, x1, 32, d, 0, h, m);
  o.topo(x0, x1, 32, d, h, 'areiaS');
  o.bloco(x0, x1, 32, 35, h, h + 4, m);
  for (let x = x0 + 14; x < x1 - 10; x += 15) janelinha(o, x, 18, 32);
  // o pátio, com o tanque e a palmeira
  o.topo(x0 + 16, x1 - 16, 8, 32, 0.5, 'areia');
  const [a, b] = o.p([x0 + 32, 1, 18]);
  o.d.p(ret(a - 11, b - 5, 22, 10), 'vela', true, 1.3).p(ret(a - 8, b - 3, 16, 6), 'agua', true, 1);
  palma(o, x0 + 48, 24, 46, v ? -1 : 1);
  // alas dos lados
  for (const [a0, a1] of [[x0, x0 + 18], [x1 - 18, x1]]) {
    laje(o, a0, a1, 6, 32, h - 6, m, 4);
    janelinha(o, (a0 + a1) / 2, 8, 6);
  }
  o.cupula(x0 + 9, 20, 8, h - 2, v ? BRANCO : AZUL, 1.2);
  o.bulbo(x1 - 9, 20, 7, h - 2, v ? AZUL : OURO, 1.5);
  // o muro da frente, com o portal trabalhado
  o.bloco(x0, x1, 0, 6, 0, 18, m).topo(x0, x1, 0, 6, 18, 'areia');
  for (let x = x0 + 6; x < x1; x += 9) o.arco(x, 9, 4, 6, 0, m[1], true, false);
  const px = p === 'oeste' ? x0 + 14 : p === 'leste' ? x1 - 14 : (x0 + x1) / 2;
  if (p !== 'costas') {
    o.bloco(px - 11, px + 11, -2, 6, 0, 30, m).topo(px - 11, px + 11, -2, 6, 30, 'areia');
    o.arco(px, 0, 18, 27, -2, v ? 'agua' : 'laca', true).arco(px, 0, 11, 21, -2.3, 'madeiraS', true);
    o.disco(px, 25.5, 1.8, -3, 'ouro', 0.8);
  }
  pote(o, x0 - 3, -5, 4);
  o.moita(x1 + 2, -5, 4.5, 'folha');
}, { busca: 'deserto rico pátio mercador' });

// ---------- comércio ----------

inscrever('deserto', 'comercio', 'd-bazar', 'Bazar', 150, [110, 40], [0, 1].map((v) => (o: Obra) => {
  o.chao(-68, 56, -18, 44, 'areia', 0.8);
  // o arco comprido do fundo
  o.sombra(-58, 40, 16, 34, 34);
  o.bloco(-58, 40, 22, 34, 0, 34, ADOBE).topo(-58, 40, 22, 34, 34, 'areiaS');
  for (let x = -46; x < 36; x += 22) o.arco(x, 0, 17, 28, 22, 'escuro', true, 'madeiraS');
  o.bulbo(-46, 28, 6, 34, AZUL, 1.3);
  o.cupula(-9, 28, 9, 34, BRANCO);
  o.bulbo(28, 28, 6, 34, AZUL, 1.3);
  // as bancas com toldos de cores diferentes
  for (const [i, x] of [-50, -16, 18].entries()) {
    o.bloco(x - 11, x + 11, -2, 6, 0, 8, MADEIRA).topo(x - 11, x + 11, -2, 6, 8, 'palha');
    for (let k = -7; k <= 7; k += 4.6) o.disco(x + k, 10, 2.4, 1, PANOS[(i + Math.round(k) + v + 10) % 5], 0.8);
    gente(o, x + 4, 12, i % 2 ? 'palha' : 'vela', PANOS[(i + v) % 5]);
    toldo(o, x - 15, x + 15, 29, 16, PANOS[(i + v * 2) % 5]);
  }
  for (const [x, z] of [[-62, -8], [-55, -12], [40, -6]]) pote(o, x, z, 4.2, x > 0 ? 'agua' : 'tijolo');
  // tapetes estendidos no chão
  for (const [x, c] of [[-32, 'laca'], [2, 'magia']] as const) {
    o.topo(x, x + 15, -15, -6, 0.5, c);
    o.topo(x + 3, x + 12, -13, -8, 0.6, 'ouro');
  }
  gente(o, -4, -12, 'jade', 'vela');
}), { busca: 'deserto mercado feira tapete' });

inscrever('deserto', 'comercio', 'd-caravancara', 'Caravançará', 170, [118, 66], [0, 1].map((v) => (o: Obra) => {
  o.chao(-70, 56, -6, 56, 'areiaS', 0.9);
  o.sombra(-64, 46, 0, 56, 30);
  o.bloco(-64, 46, 46, 56, 0, 26, ADOBE).topo(-64, 46, 46, 56, 26, 'areia');
  for (let x = -52; x < 40; x += 16) o.arco(x, 0, 11, 17, 46, 'escuro', true, 'madeiraS');
  o.bloco(-64, -56, 6, 46, 0, 24, ADOBE).topo(-64, -56, 6, 46, 24, 'areia');
  camelo(o, -30, 24, 1);
  camelo(o, 4, 28, -1);
  palma(o, 24, 26, 46, -1);
  const [a, b] = o.p([-6, 0, 16]);
  o.d.p(eli(a, b, 12, 4.6), 'vela', true, 1.4).p(eli(a, b - 1, 8, 2.8), 'agua', true, 1);
  o.bloco(38, 46, 6, 46, 0, 24, ADOBE).topo(38, 46, 6, 46, 24, 'areia');
  // o muro da frente com a portada alta
  o.bloco(-64, 46, 0, 6, 0, 22, ADOBE).topo(-64, 46, 0, 6, 22, 'areia');
  for (let x = -60; x <= 42; x += 8) o.bloco(x - 2, x + 2, 0, 4, 22, 26, ADOBE);
  o.bloco(-28, 10, -4, 8, 0, 40, OCRE).topo(-28, 10, -4, 8, 40, 'areia');
  o.arco(-9, 0, 26, 35, -4, v ? 'laca' : 'agua', true).arco(-9, 0, 18, 29, -4.3, 'escuro', true);
  for (const x of [-60, 42]) o.cilindro(x, 3, 7, 0, 30, ADOBE).cupula(x, 3, 7, 30, BRANCO);
  gente(o, 22, -10, 'palha', 'laca');
  camelo(o, -44, -12, 1);
  o.caixote(18, -10, 8).caixote(27, -8, 7);
}), { busca: 'deserto estalagem camelo caravana' });

// ---------- templo e sede ----------

/** minarete: fuste, balcão, segundo fuste e bulbo */
function minarete(o: Obra, x: number, z: number, r: number, h: number, m: Material, c: Material) {
  o.cilindro(x, z, r, 0, h, m);
  for (let y = 16; y < h - 14; y += 24) o.arco(x - r * 0.2, y, 4.4, 9, z - r * 0.3, 'escuro', true);
  o.cilindro(x, z, r + 3.6, h - 4, h, OCRE);
  const [a, b] = o.p([x, h, z]);
  o.d.l(`M${q(a - r - 3)} ${q(b - 1)}v-6M${q(a)} ${q(b + 1)}v-6M${q(a + r + 3)} ${q(b - 1)}v-6`, 'tinta', 1.2);
  o.d.l(`M${q(a - r - 3.6)} ${q(b - 7)}q${q(r + 3.6)} ${q((r + 3.6) * 0.6)} ${q((r + 3.6) * 2)} 0`, 'madeiraS', 1.6);
  o.cilindro(x, z, r * 0.7, h, h + 18, m);
  o.bulbo(x, z, r * 0.95, h + 18, c, 1.8);
}

inscrever('deserto', 'fe', 'd-templo', 'Templo de cúpula', 230, [150, 64], [0, 1].map((v) => (o: Obra) => {
  const c: Material = v ? OURO : AZUL;
  o.chao(-92, 72, -30, 46, 'areia', 0.85);
  o.sombra(-62, 44, 0, 44, 70);
  minarete(o, -76, 24, 8, 92, BRANCO, c);
  minarete(o, 62, 24, 8, 92, BRANCO, c);
  o.bloco(-58, 40, 8, 42, 0, 36, BRANCO).topo(-58, 40, 8, 42, 36, 'velaS');
  for (const x of [-48, 30]) o.cupula(x, 22, 11, 36, c, 1.1);
  o.cilindro(-9, 26, 30, 36, 50, OCRE);
  for (let x = -30; x <= 12; x += 10.5) o.arco(x, 36, 5, 9, 17, 'luz', true);
  o.cupula(-9, 26, 30, 50, c, 1.35);
  const [a, b] = o.p([-9, 50 + 30 * 1.35 + 8, 26]);
  o.d.l(`M${q(a)} ${q(b + 6)}v-8`, 'tinta', 1.6).p(`M${q(a + 3)} ${q(b - 9)}a5 5 0 1 0 0 8a4 4 0 1 1 0 -8z`, 'ouro', true, 1);
  // o portal
  o.bloco(-32, 14, 0, 10, 0, 52, BRANCO).topo(-32, 14, 0, 10, 52, 'velaS');
  o.arco(-9, 0, 36, 47, 0, c[0], true).arco(-9, 0, 28, 39, -0.3, 'vela', true).arco(-9, 0, 18, 28, -0.6, 'madeiraS', true);
  o.linha([[-9, 0, -0.8], [-9, 22, -0.8]], 'tinta', 1.1);
  for (const x of [-30, 12]) o.bulbo(x, 3, 3.6, 52, c, 1.8);
  for (const x of [-48, 30]) o.arco(x, 6, 11, 23, 8, 'luz', true);
  for (let i = 0; i < 3; i++) o.topo(-30 + i * 3, 12 - i * 3, -18 + i * 6, -12 + i * 6, i * 2 + 1, 'pedraL');
  palma(o, -86, -8, 52, -1);
  palma(o, 68, -8, 46, 1);
  gente(o, -40, -18, 'vela', 'vela');
  gente(o, 26, -20, 'agua', 'vela');
}), { busca: 'deserto santuário cúpula minarete' });

inscrever('deserto', 'poder', 'd-palacio', 'Palácio do sultanato', 290, [214, 80], [0, 1].map((v) => (o: Obra) => {
  const c: Material = v ? AZUL : OURO, c2: Material = v ? OURO : AZUL;
  o.chao(-122, 100, -36, 66, 'areia', 0.85);
  o.sombra(-100, 76, 4, 58, 80);
  // fundo: o corpo alto com o bulbo grande
  o.bloco(-46, 24, 28, 58, 0, 78, BRANCO).topo(-46, 24, 28, 58, 78, 'velaS');
  o.cilindro(-11, 42, 22, 78, 88, OCRE);
  o.bulbo(-11, 42, 26, 88, c, 1.7);
  for (const x of [-42, 20]) o.cilindro(x, 32, 6, 78, 92, BRANCO).bulbo(x, 32, 7.5, 92, c2, 1.7);
  for (let x = -34; x <= 14; x += 16) janelinha(o, x, 62, 28);
  // alas
  for (const [a0, a1] of [[-96, -44], [22, 74]]) {
    o.bloco(a0, a1, 16, 46, 0, 46, BRANCO).topo(a0, a1, 16, 46, 46, 'velaS');
    for (let x = a0 + 4; x <= a1 - 2; x += 8) o.bloco(x - 2, x + 2, 16, 20, 46, 51, BRANCO);
    for (let x = a0 + 10; x < a1 - 4; x += 16) {
      o.arco(x, 4, 11, 19, 16, 'escuro', true, c2[0]);
      o.arco(x, 28, 7, 12, 16, 'luz', true);
    }
    o.cupula((a0 + a1) / 2, 30, 14, 46, c2, 1.25);
  }
  minarete(o, -100, 22, 7, 72, OCRE, c);
  minarete(o, 80, 22, 7, 72, OCRE, c);
  // o portal
  o.bloco(-38, 16, 4, 22, 0, 62, OCRE).topo(-38, 16, 4, 22, 62, 'areia');
  for (let x = -34; x <= 12; x += 9.2) o.bloco(x - 2.4, x + 2.4, 4, 8, 62, 68, OCRE);
  o.arco(-11, 0, 40, 54, 4, c2[0], true).arco(-11, 0, 32, 46, 3.7, 'vela', true).arco(-11, 0, 22, 35, 3.4, 'madeiraS', true);
  o.linha([[-11, 0, 3], [-11, 28, 3]], 'tinta', 1.2);
  o.disco(-11, 56.5, 3.6, 3, 'ouro', 1);
  for (const x of [-34, 12]) o.bandeira(x, 68, 5, 12);
  // o jardim com espelhos d'água
  for (const x of [-66, 44]) {
    o.topo(x - 20, x + 20, -22, -2, 0.6, 'vela');
    o.topo(x - 16, x + 16, -19, -5, 0.8, 'agua');
    const [a, b] = o.p([x, 0, -12]);
    o.d.parte({ t: 'ondas', x: a, y: b, l: 12 });
  }
  palma(o, -108, -12, 60, -1);
  palma(o, -40, -18, 42, 1);
  palma(o, 18, -18, 42, -1);
  palma(o, 86, -12, 60, 1);
  gente(o, -24, -22, 'laca', 'ouro');
  gente(o, 2, -22, 'laca', 'ouro');
}), { busca: 'deserto sultão vizir sede do poder' });

// ---------- defesa e monumento ----------

/** merlões redondos */
function dentes(o: Obra, x0: number, x1: number, y: number, z: number, m: Material, passo = 12) {
  const n = Math.max(1, Math.round((x1 - x0) / passo)), d = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const c = x0 + d * (i + 0.5);
    o.curva(['M', [c - 4, y, z], 'L', [c - 4, y + 4, z], 'Q', [c - 4, y + 10, z], [c, y + 10, z], 'Q', [c + 4, y + 10, z], [c + 4, y + 4, z], 'L', [c + 4, y, z], 'z'], m[0], true, 1.2);
  }
}

inscrever('deserto', 'defesa', 'd-torre', 'Torre de vento', 150, [44, 28], [0, 1].map((v) => (o: Obra) => {
  o.sombra(-18, 10, 0, 24, 90);
  o.talude(-19, 13, 0, 24, 0, 84, 4, v ? OCRE : ADOBE, 'areiaS');
  vigas(o, -12, 6, 26, 2, 3);
  vigas(o, -11, 5, 56, 3, 3);
  porta(o, -4, 10, 17, 0);
  // o alto, com as fendas que pegam o vento
  o.bloco(-17, 11, 3, 21, 84, 116, v ? OCRE : ADOBE);
  for (const x of [-11, -3, 5]) o.arco(x, 88, 5, 24, 3, 'escuro', true);
  for (const z of [7, 13]) o.face([[11, 88, z], [11, 88, z + 4], [11, 108, z + 4], [11, 108, z]], 'escuro', false);
  o.bloco(-19, 13, 1, 23, 116, 121, BRANCO).topo(-19, 13, 1, 23, 121, 'velaS');
  if (v) o.bulbo(-3, 12, 9, 121, AZUL, 1.5);
  else o.bandeira(-3, 121, 12, 14);
}), { busca: 'deserto vigia minarete' });

function panoDeserto(o: Obra, x0: number, x1: number, z0: number, z1: number, h: number) {
  o.sombra(x0, x1, z0, z1, h);
  o.talude(x0, x1, z0, z1, 0, h, 1.5, ADOBE, 'areia');
  o.linha([[x0 + 2, 9, z0], [x1 - 2, 9, z0]], 'adobeS', 2);
  for (let x = x0 + 9; x < x1 - 6; x += 14) {
    const [a, b] = o.p([x, h - 9, z0 + 1]);
    o.d.p(pol(a - 3, b, a, b - 5, a + 3, b), 'escuro', false);
  }
  dentes(o, x0 + 1, x1 - 1, h, z0 + 2, ADOBE);
}
inscrever('deserto', 'defesa', 'd-muro', 'Muralha de adobe', 96, [78, 14], [(o: Obra) => panoDeserto(o, -38, 32, 0, 11, 26)], { busca: 'muro deserto' });
inscrever('deserto', 'defesa', 'd-portao', 'Portão do deserto', 130, [100, 20], [0, 1].map((v) => (o: Obra) => {
  o.cilindro(-42, 9, 12, 0, 46, ADOBE).cupula(-42, 9, 12, 46, v ? AZUL : BRANCO);
  o.cilindro(36, 9, 12, 0, 46, ADOBE).cupula(36, 9, 12, 46, v ? AZUL : BRANCO);
  for (const x of [-44, 34]) o.arco(x, 24, 5, 11, -2, 'escuro', true);
  o.sombra(-30, 24, 4, 16, 44);
  o.bloco(-32, 26, 4, 16, 0, 44, OCRE).topo(-32, 26, 4, 16, 44, 'areia');
  dentes(o, -30, 24, 44, 6, OCRE, 11);
  o.arco(-3, 0, 36, 40, 4, v ? 'agua' : 'laca', true).arco(-3, 0, 27, 34, 3.7, 'escuro', true);
  if (!v) {
    o.arco(-3, 0, 25, 32, 3.4, 'madeiraS', true).linha([[-3, 0, 3], [-3, 26, 3]], 'tinta', 1.2);
    for (const x of [-11, 5]) for (const y of [8, 17]) o.disco(x, y, 1.6, 3, 'ferro', 0.8);
  }
}), { busca: 'porta deserto muralha' });
inscrever('deserto', 'defesa', 'd-torre-muro', 'Bastião de adobe', 86, [32, 18], [0, 1].map((v) => (o: Obra) => {
  o.sombra(-15, 9, 0, 20, 40);
  o.cilindro(-3, 9, 13, 0, 36, ADOBE);
  o.cilindro(-3, 9, 15, 36, 40, OCRE);
  o.arco(-6, 16, 5, 11, -3, 'escuro', true);
  if (v) o.bandeira(-3, 40, 9, 13).cupula(-3, 9, 8, 40, BRANCO);
  else o.cupula(-3, 9, 13, 40, BRANCO, 1.1);
}), { busca: 'torre muralha deserto' });

inscrever('deserto', 'rua', 'd-monumento', 'Monumento do deserto', 130, [62, 28], [0, 1].map((v) => (o: Obra) => {
  o.sombra(-30, 24, 0, 28, 30);
  o.talude(-32, 26, -2, 28, 0, 8, 3, ARENITO, 'areia');
  o.talude(-24, 18, 4, 22, 8, 15, 2, ARENITO, 'areia');
  if (v) {
    // o leão deitado
    const [a, b] = o.p([-4, 15, 12]);
    o.d.p(`M${q(a - 22)} ${q(b)}l0 -7q2 -10 14 -10l14 0q0 -12 8 -18q9 -7 16 0q7 8 2 18l-2 9l8 0q4 3 0 8z`, 'palha', true, 1.6);
    o.d.p(`M${q(a + 6)} ${q(b - 17)}q0 -12 8 -18q9 -7 16 0q-4 -2 -9 1q-8 5 -6 17q1 9 -5 14z`, 'palhaS', false);
    o.d.p(eli(a + 19, b - 23, 6.5, 7.5), 'areia', true, 1.2).l(`M${q(a + 16)} ${q(b - 24)}h2M${q(a + 22)} ${q(b - 24)}h2M${q(a + 17)} ${q(b - 19)}q2 2 5 0`, 'tinta', 1.2);
    o.d.l(`M${q(a - 14)} ${q(b - 2)}q0 -8 8 -9M${q(a - 22)} ${q(b - 3)}q-8 -2 -4 -10`, 'tinta', 1.4);
    pote(o, -34, -8, 4);
    pote(o, 26, -8, 4);
    return;
  }
  // o obelisco
  o.talude(-11, 5, 7, 19, 15, 96, 3.6, ARENITO);
  o.piramide(-7.4, 1.4, 10.6, 15.4, 96, 12, OURO, 0);
  for (let y = 26; y < 86; y += 12) {
    o.disco(-3, y, 2.2, 8, 'madeiraS', 0.7);
    o.linha([[-5.6, y - 5.5, 8], [-0.4, y - 5.5, 8]], 'madeiraS', 1.4);
  }
  palma(o, 24, 6, 40, 1);
}), { busca: 'estátua obelisco leão esfinge' });

inscrever('deserto', 'rua', 'd-palmeira', 'Palmeira', 80, [20, 12], [(o: Obra) => palma(o, -4, 0, 46), (o: Obra) => palma(o, 4, 0, 38, -1), (o: Obra) => { palma(o, -10, 4, 34, -1); palma(o, 4, 0, 46); }], { busca: 'árvore deserto oásis tamareira' });
