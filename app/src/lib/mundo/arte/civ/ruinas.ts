// Cidade em ruínas: paredes com o alto quebrado, janelas vazadas, vigas queimadas, entulho no chão, hera, mato e
// árvores secas. A mesma cidade de pedra, depois de abandonada.
import { eli, pol, ret, traco, type Tinta } from '../formas';
import { KX, KY, MADEIRA, Obra, PEDRA, PEDRA_CLARA, REBOCO, type Material, type P3 } from '../obra';
import { casas, inscrever, x0De, type Porta } from '../registro';

const q = (v: number) => Math.round(v * 10) / 10;
const CARVAO: Material = ['ardosiaS', 'escuro'];

/**
 * Parede de frente com o alto quebrado: `alto` são as alturas de um lado ao outro, igualmente espaçadas.
 * `esp` é a grossura (o que se vê por cima e no lado direito).
 */
function parede(o: Obra, x0: number, x1: number, z: number, alto: number[], m: Material = PEDRA, esp = 5) {
  const n = alto.length - 1, X = (i: number) => x0 + ((x1 - x0) * i) / n;
  o.face([[x1, 0, z], [x1, 0, z + esp], [x1, alto[n], z + esp], [x1, alto[n], z]], m[1]);
  for (let i = 0; i < n; i++) o.face([[X(i), alto[i], z], [X(i + 1), alto[i + 1], z], [X(i + 1), alto[i + 1], z + esp], [X(i), alto[i], z + esp]], 'pedraL', true, 1.1);
  o.face([[x0, 0, z], [x1, 0, z], ...alto.map((h, i): P3 => [X(i), h, z]).reverse()], m[0], true, 1.5);
}
/** parede que corre para o fundo (vista de lado), com o alto quebrado */
function paredeFundo(o: Obra, x: number, z0: number, z1: number, alto: number[], m: Material = PEDRA, esp = 4) {
  const n = alto.length - 1, Z = (i: number) => z0 + ((z1 - z0) * i) / n;
  o.face([[x, 0, z0], [x, 0, z1], ...alto.map((h, i): P3 => [x, h, Z(i)]).reverse()], m[1], true, 1.4);
  for (let i = n - 1; i >= 0; i--) o.face([[x - esp, alto[i], Z(i)], [x, alto[i], Z(i)], [x, alto[i + 1], Z(i + 1)], [x - esp, alto[i + 1], Z(i + 1)]], 'pedraL', true, 1.1);
  o.face([[x - esp, 0, z0], [x, 0, z0], [x, alto[0], z0], [x - esp, alto[0], z0]], m[0], true, 1.2);
}
/** monte de pedras caídas; `s` muda o arranjo */
function entulho(o: Obra, x: number, z: number, r: number, s = 0, cor: Tinta = 'pedra') {
  const [a, b] = o.p([x, 0, z]);
  o.d.p(eli(a, b, r * 1.25, r * 0.42), 'terra', false, undefined, 0.55);
  const n = Math.max(4, Math.round(r / 2));
  for (let i = 0; i < n; i++) {
    const t = ((i * 37 + s * 17) % 100) / 100, u = ((i * 61 + s * 29) % 100) / 100;
    const px = a + (t - 0.5) * r * 2, py = b - (1 - Math.abs(t - 0.5) * 2) * u * r * 0.55 + (u - 0.5) * r * 0.3;
    const k = 2.4 + ((i * 13 + s) % 4);
    o.d.p(pol(px - k, py, px - k * 0.5, py - k * 0.9, px + k * 0.6, py - k * 0.8, px + k, py - k * 0.1, px + k * 0.3, py + k * 0.35), i % 3 ? cor : 'pedraS', true, 1);
    o.d.p(pol(px - k * 0.5, py - k * 0.9, px + k * 0.6, py - k * 0.8, px, py - k * 0.4), 'pedraL', false);
  }
}
/** viga caída ou em pé, queimada */
function viga(o: Obra, a: P3, b: P3, w = 4, cor: Tinta = 'madeiraS') {
  o.linha([a, b], 'tinta', w + 1.8).linha([a, b], cor, w);
}
function mato(o: Obra, x: number, z: number, t = 1) {
  const [a, b] = o.p([x, 0, z]);
  o.d.l(`M${q(a)} ${q(b)}q${q(-1 * t)} ${q(-5 * t)} ${q(-4 * t)} ${q(-7 * t)}M${q(a)} ${q(b)}v${q(-9 * t)}M${q(a)} ${q(b)}q${q(1 * t)} ${q(-5 * t)} ${q(4.4 * t)} ${q(-6.4 * t)}`, 'folhaS', 1.5);
}
/** hera subindo pela parede */
function hera(o: Obra, x: number, y0: number, y1: number, z: number) {
  const n = Math.max(3, Math.round((y1 - y0) / 6));
  const pts: P3[] = Array.from({ length: n + 1 }, (_, i) => [x + (i % 2 ? 3.4 : -1.6), y0 + ((y1 - y0) * i) / n, z - 0.5]);
  o.linha(pts, 'folhaS', 1.6);
  for (let i = 1; i <= n; i++) {
    const [a, b] = o.p(pts[i]);
    o.d.p(eli(a + (i % 2 ? 2.4 : -2.4), b, 3, 2.2), i % 3 === 0 ? 'folhaL' : 'folha', true, 0.7).p(eli(a, b + 3, 2.2, 1.6), 'folhaS', false);
  }
}
function arvoreSeca(o: Obra, x: number, z: number, h: number) {
  const [a, b] = o.p([x, 0, z]);
  o.d.p(eli(a + h * 0.14, b, h * 0.26, h * 0.08), 'sombra', false);
  const X = (v: number) => q(a + v * h), Y = (v: number) => q(b + v * h);
  const d = `M${X(0)} ${Y(0)}Q${X(0.04)} ${Y(-0.3)} ${X(-0.02)} ${Y(-0.55)}L${X(-0.04)} ${Y(-1)}M${X(-0.02)} ${Y(-0.55)}L${X(-0.28)} ${Y(-0.78)}L${X(-0.3)} ${Y(-0.96)}M${X(-0.28)} ${Y(-0.78)}L${X(-0.46)} ${Y(-0.8)}M${X(0)} ${Y(-0.42)}L${X(0.26)} ${Y(-0.66)}L${X(0.44)} ${Y(-0.68)}M${X(0.26)} ${Y(-0.66)}L${X(0.24)} ${Y(-0.9)}`;
  o.d.l(d, 'tinta', Math.max(3, h * 0.085)).l(d, 'tronco', Math.max(1.4, h * 0.05));
}
/** janela sem nada: o escuro de dentro e o peitoril quebrado */
function vao(o: Obra, x: number, y: number, w: number, h: number, z: number, ogiva = false) {
  o.arco(x, y, w, h, z - 0.3, 'escuro', ogiva, 'pedraS');
  o.linha([[x - w / 2 - 1.5, y, z - 0.5], [x + w / 2 + 1.5, y, z - 0.5]], 'tinta', 1.6);
}
/** rachaduras */
function racha(o: Obra, x: number, y: number, z: number) {
  o.linha([[x, y, z - 0.3], [x - 3, y - 5, z - 0.3], [x + 1, y - 9, z - 0.3], [x - 2, y - 15, z - 0.3]], 'tinta', 1.1, 0.8);
}

// ---------- casas ----------

function porta(o: Obra, p: Porta, x0: number, x1: number, d: number) {
  if (p === 'frente') vao(o, x0 + 10, 0, 10, 17, 0);
  else if (p === 'oeste') vao(o, x1 - 10, 0, 10, 17, 0);
  else if (p === 'leste') o.face([[x1 + 0.3, 0, d * 0.34], [x1 + 0.3, 0, d * 0.62], [x1 + 0.3, 16, d * 0.62], [x1 + 0.3, 16, d * 0.34]], 'escuro', true, 1.2);
}

casas('ruinas', 'r-casa-sem-teto', 'Casa sem teto', 70, 38, 28, 3, (o, v, p) => {
  const d = 28, x0 = x0De(38, d), x1 = x0 + 38;
  const m: Material = v === 1 ? REBOCO : PEDRA;
  o.sombra(x0, x1, 0, d, 18);
  o.chao(x0, x1, 0, d, 'terraS', 0.8);
  parede(o, x0, x1, d - 4, [[28, 30, 17, 23, 12, 14], [15, 27, 31, 18, 22, 8], [22, 12, 16, 32, 26, 24]][v], m, 4);
  paredeFundo(o, x0 + 4, 4, d - 4, [[14, 24, 28], [20, 12, 15], [10, 18, 22]][v], m);
  entulho(o, x0 + 20, 16, 11, v);
  viga(o, [x0 + 6, 0, 8], [x1 - 8, 16 + v * 2, d - 6], 3.6);
  paredeFundo(o, x1, 4, d - 4, [[10, 13, 20], [22, 9, 8], [18, 26, 24]][v], m);
  parede(o, x0, x1, 0, [[20, 22, 12, 9, 16, 10], [9, 14, 8, 20, 24, 22], [24, 17, 19, 8, 11, 13]][v], m, 4);
  porta(o, p, x0, x1, d);
  if (p !== 'oeste') vao(o, x0 + 27, 5, 7, 8, 0);
  if (v === 0) hera(o, x0 + 2, 0, 19, 0);
  if (v === 2) hera(o, x1 - 3, 0, 14, 0);
  entulho(o, x1 - 4, -5, 6, v + 3);
  mato(o, x0 - 3, -2);
}, { busca: 'ruína abandonada' });

casas('ruinas', 'r-casa-meia', 'Casa desabada', 84, 40, 28, 3, (o, v, p) => {
  const d = 28, x0 = x0De(40, d), x1 = x0 + 40, h = 24, xm = x0 + 22;
  const m: Material = v === 2 ? PEDRA : REBOCO;
  o.sombra(x0, x1, 0, d, 30);
  // a metade que ficou de pé, com parte do telhado
  o.face([[xm, 0, 0], [xm, 0, d], [xm, h, d], [xm, h + 16, d / 2], [xm, h, 0]], 'escuro', true, 1.4);
  o.bloco(x0, xm, 0, d, 0, h, m);
  o.face([[x0 - 3, h + 17, d / 2], [xm - 2, h + 17, d / 2], [xm + 4, h + 8, d * 0.74], [xm - 1, h, d + 3], [x0 - 3, h, d + 3]], 'telhaS');
  o.face([[x0 - 3, h - 2, -3], [xm + 4, h - 2, -3], [xm, h + 4, d * 0.1], [xm + 6, h + 8, d * 0.24], [xm - 3, h + 17, d / 2], [x0 - 3, h + 17, d / 2]], v === 1 ? 'ardosia' : 'telha', true, 1.5);
  for (const k of [0.3, 0.62]) o.linha([[x0 - 2, h - 2 + 19 * k, -3 + 17 * k], [xm + 1, h - 2 + 19 * k, -3 + 17 * k]], v === 1 ? 'ardosiaS' : 'telhaS', 1.1);
  o.face([[x0 + 7, h + 6, 3], [x0 + 13, h + 7, 4], [x0 + 11, h + 11, 8], [x0 + 6, h + 10, 7]], 'escuro', true, 0.9);
  // o resto caiu: tocos de parede, caibros e entulho
  o.chao(xm, x1, 0, d, 'terraS', 0.8);
  parede(o, xm, x1, d - 4, [18, 8, 13, 6], m, 4);
  viga(o, [xm, h + 15, d / 2], [x1 + 2, 6, 6], 3.4);
  viga(o, [xm, h - 1, 4], [x1 - 4, 0, 14], 3);
  viga(o, [xm, h + 8, d * 0.7], [x1 + 5, 12, d * 0.8], 3);
  entulho(o, xm + 11, 10, 11, v + 1);
  parede(o, xm, x1, 0, [13, 6, 9, 4], m, 4);
  porta(o, p, x0, x1 - 18, d);
  if (p === 'frente' || p === 'costas') vao(o, x0 + 18, 8, 6, 8, 0);
  else if (p === 'leste') vao(o, x0 + 10, 8, 7, 8, 0);
  if (v === 1) hera(o, x0 + 2, 0, h, 0);
  else racha(o, x0 + (p === 'oeste' ? 6 : 17), h - 1, 0);
  entulho(o, x1 + 1, -5, 7, v + 5);
  mato(o, x0 - 2, -3);
}, { busca: 'ruína desmoronada' });

casas('ruinas', 'r-casa-queimada', 'Casa queimada', 72, 38, 28, 3, (o, v, p) => {
  const d = 28, x0 = x0De(38, d), x1 = x0 + 38;
  o.chao(x0 - 3, x1 + 3, -3, d + 3, 'escuro', 0.3);
  o.chao(x0, x1, 0, d, 'ardosiaS', 0.55);
  // o alicerce
  parede(o, x0, x1, d - 4, [6, 7, 4, 8, 5], PEDRA, 4);
  paredeFundo(o, x0 + 4, 0, d - 4, [5, 8, 6], PEDRA);
  // a chaminé que sobrou
  const cx = v === 1 ? x0 + 8 : x1 - 12;
  o.bloco(cx - 6, cx + 6, d - 12, d - 4, 0, 30, PEDRA);
  o.pedras(cx - 6, cx + 6, 0, 30, d - 12);
  o.face([[cx - 3, 0, d - 12.4], [cx + 3, 0, d - 12.4], [cx + 3, 8, d - 12.4], [cx - 3, 8, d - 12.4]], 'escuro', true, 1);
  o.bloco(cx - 3.5, cx + 3.5, d - 11, d - 5, 30, 40 + v * 2, PEDRA);
  // esteios e vigas carbonizados
  viga(o, [x0 + 4, 0, d - 6], [x0 + 5, 24, d - 6], 3.6, 'escuro');
  viga(o, [x0 + 5, 22, d - 6], [x0 + 19, 17, d - 6], 3, 'escuro');
  viga(o, [x0 + 8 + v * 4, 0, 6], [x1 - 6, 7, d - 8], 3.6, 'escuro');
  viga(o, [x1 - 4, 0, 5], [x1 - 4, 15 + v * 3, 5], 3.6, 'escuro');
  viga(o, [x0 + 2, 1, 14], [x0 + 24, 4, 4], 3, 'ardosiaS');
  entulho(o, x0 + 16 + v * 3, 10, 9, v + 2, 'ardosia');
  paredeFundo(o, x1, 0, d - 4, [6, 4, 8], PEDRA);
  const px = p === 'oeste' ? x1 - 10 : x0 + 10;
  if (p === 'costas' || p === 'leste') parede(o, x0, x1, 0, [7, 5, 8, 4, 7, 6], PEDRA, 4);
  else {
    parede(o, x0, px - 6, 0, [6, 9, 7], PEDRA, 4);
    parede(o, px + 6, x1, 0, [8, 5, 7, 5], PEDRA, 4);
  }
  if (v === 2) o.fumaca(x0 + 18, 8, 10);
  mato(o, x1 + 2, -4);
}, { busca: 'ruína incêndio cinzas' });

casas('ruinas', 'r-casa-rica', 'Mansão arruinada', 140, 80, 40, 2, (o, v, p) => {
  const d = 40, x0 = x0De(80, d), x1 = x0 + 80;
  const m: Material = v ? REBOCO : PEDRA_CLARA;
  o.sombra(x0, x1, 0, d, 46);
  o.chao(x0, x1, 0, d, 'terraS', 0.75);
  parede(o, x0, x1, d - 5, v ? [44, 46, 30, 52, 50, 40, 22] : [52, 40, 48, 34, 20, 44, 46], m);
  for (let x = x0 + 14; x < x1 - 8; x += 17) vao(o, x, 8, 7, 11, d - 5);
  paredeFundo(o, x0 + 4, 5, d - 5, [42, 30, 44], m);
  entulho(o, x0 + 30, 22, 16, v);
  entulho(o, x1 - 20, 18, 12, v + 4);
  viga(o, [x0 + 8, 30, 10], [x0 + 52, 2, 26], 4.4);
  paredeFundo(o, x1, 5, d - 5, [24, 16, 36], m);
  const esq = v ? [22, 26, 24, 46, 52, 50] : [50, 52, 48, 30, 26, 34];
  const dir = v ? [44, 48, 34, 36] : [24, 16, 30, 26];
  parede(o, x0, x0 + 46, 0, esq, m);
  parede(o, x0 + 46, x1, 0, dir, m);
  const px = p === 'oeste' ? x0 + 20 : p === 'leste' ? x1 - 20 : x0 + 40;
  if (p !== 'costas') {
    o.arco(px, 0, 20, 27, -0.4, 'pedra', false).arco(px, 0, 13, 22, -0.6, 'escuro', false);
  }
  for (const x of [x0 + 12, x0 + 27, x1 - 26, x1 - 11]) {
    if (p !== 'costas' && Math.abs(x - px) < 14) continue;
    vao(o, x, 7, 8, 12, 0, true);
    if ((x < x0 + 46) !== !!v) vao(o, x, 29, 8, 12, 0, true);
  }
  racha(o, x0 + 52, 24, 0);
  hera(o, v ? x1 - 4 : x0 + 3, 0, 34, 0);
  entulho(o, px + 14, -8, 9, v + 1);
  arvoreSeca(o, x1 + 6, -2, 34);
  mato(o, x0 - 2, -5);
}, { busca: 'ruína casarão rico' });

// ---------- comércio ----------

inscrever('ruinas', 'comercio', 'r-mercado', 'Mercado abandonado', 130, [100, 34], [0, 1].map((v) => (o: Obra) => {
  o.chao(-62, 48, -16, 36, 'pedraL', 0.45);
  o.sombra(-46, 30, 0, 24, 20);
  // uma banca ainda de pé, com o toldo rasgado
  viga(o, [-46, 0, 16], [-46, 30, 16], 3);
  viga(o, [-18, 0, 16], [-19, 24, 16], 3);
  o.curva(['M', [-50, 30, 18], 'L', [-16, 25, 18], 'L', [-17, 19, 4], 'L', [-23, 22, 4], 'L', [-27, 11, 4], 'L', [-32, 21, 4], 'L', [-39, 17, 4], 'L', [-43, 25, 4], 'L', [-49, 20, 4], 'z'], v ? 'ardosia' : 'telhaS', true, 1.3);
  viga(o, [-44, 0, 0], [-44, 14, 0], 3);
  o.face([[-48, 10, -2], [-18, 6, -2], [-16, 10, 4], [-46, 15, 4]], 'madeira', true, 1.4);
  // as outras caídas
  o.face([[-6, 0, -4], [24, 0, 2], [20, 8, 10], [-8, 9, 6]], 'madeiraS', true, 1.4);
  for (const x of [0, 9, 17]) o.linha([[x - 4, 0.6, -3 + x * 0.2], [x - 6, 8.6, 7 + x * 0.2]], 'tronco', 1.2);
  viga(o, [2, 0, 20], [34, 14, 14], 3.2);
  viga(o, [30, 0, 22], [31, 22, 22], 3.2);
  o.face([[10, 3, 14], [32, 1, 8], [38, 6, 20], [16, 12, 24]], v ? 'palhaS' : 'ardosiaS', true, 1.2);
  o.barril(-58, -4, 5, 11);
  o.cilindro(36, -10, 5, 0, 5, MADEIRA);
  o.caixote(20, -14, 8).caixote(-32, -14, 7);
  for (const [x, z, r] of [[-4, 18, 9], [40, 6, 7]]) entulho(o, x, z, r, v + r);
  for (const [x, z] of [[-56, 14], [-24, -12], [12, -8], [44, 18], [-10, 30]]) mato(o, x, z);
}), { busca: 'ruína feira banca quebrada' });

inscrever('ruinas', 'comercio', 'r-estalagem', 'Estalagem abandonada', 140, [96, 40], [0, 1].map((v) => (o: Obra) => {
  const x0 = -50, x1 = 24, d = 32, h = 40;
  o.sombra(x0, x1, 0, d, 50);
  o.bloco(x0, x1, 0, d, 0, h, REBOCO);
  o.enxaimel(x0, x1, 20, h, 0, false);
  o.bloco(x0, x1, -0.5, d, 0, 19, PEDRA);
  o.pedras(x0, x1, 0, 19, -0.5);
  o.telhadoFrente(x0, x1, 0, d, h, 30, v ? ['ardosia', 'ardosiaS'] : ['telha', 'telhaS'], REBOCO, 4);
  // os buracos no telhado, com os caibros
  for (const [a, b, w] of [[x0 + 10, h + 4, 20], [x1 - 24, h + 12, 16]] as const) {
    const za = -4 + (b - h + 2) * 0.62;
    o.face([[a, b, za], [a + w * 0.4, b + 2, za + 1], [a + w, b - 1, za], [a + w - 3, b + 11, za + 7], [a + w * 0.5, b + 9, za + 6], [a + 3, b + 12, za + 7]], 'escuro', true, 1.2);
    for (let k = 1; k < 3; k++) o.linha([[a + (w * k) / 3, b, za], [a + (w * k) / 3, b + 10, za + 6]], 'madeiraS', 2);
  }
  // janelas quebradas e tabuadas
  vao(o, x0 + 13, 24, 9, 11, -0.5);
  vao(o, x0 + 37, 24, 9, 11, -0.5);
  vao(o, x1 - 13, 24, 9, 11, -0.5);
  viga(o, [x0 + 32, 26, -2], [x0 + 43, 34, -2], 2.4, 'madeira');
  viga(o, [x1 - 18, 33, -2], [x1 - 8, 27, -2], 2.4, 'madeira');
  vao(o, x0 + 24, 0, 14, 18, -0.8);
  o.face([[x0 + 12, 0, -5], [x0 + 19, 0, -2], [x0 + 19, 17, -2], [x0 + 12, 15, -5]], 'madeiraS', true, 1.3);
  vao(o, x1 - 16, 5, 11, 10, -0.8);
  // a placa pendurada por um lado só
  o.linha([[x1, 30, -2], [x1 + 14, 30, -6]], 'tinta', 2);
  o.face([[x1 + 6, 29, -5], [x1 + 14, 29, -6], [x1 + 9, 14, -6], [x1 + 2, 16, -5]], 'madeira', true, 1.3);
  hera(o, x0 + 3, 0, h - 2, -0.5);
  entulho(o, x1 + 6, -6, 9, v + 2);
  o.barril(x0 - 2, -8, 5, 11);
  arvoreSeca(o, 44, 14, 40);
  for (const [x, z] of [[x0 + 36, -10], [x1 - 6, -12], [x0 + 6, -12]]) mato(o, x, z);
}), { busca: 'ruína taverna' });

// ---------- templo e sede ----------

inscrever('ruinas', 'fe', 'r-templo', 'Catedral em ruínas', 250, [130, 80], [0, 1].map((v) => (o: Obra) => {
  o.chao(-80, 64, -28, 62, 'terra', 0.4);
  o.sombra(-52, 36, 0, 56, 60);
  o.chao(-46, 30, 0, 56, 'pedra', 0.8);
  // o fundo e as paredes da nave, com os arcos vazados
  parede(o, -46, 30, 54, [34, 46, 68, 90, 62, 40, 30], PEDRA);
  o.arco(-8, 30, 16, 36, 54, 'escuro', true);
  paredeFundo(o, -40, 8, 54, [62, 30, 44, 22, 34], PEDRA, 5);
  for (const [x, z] of [[-24, 20], [-24, 40], [8, 20], [8, 40]]) {
    const h = z === 20 ? (x < 0 ? 26 : 12) : x < 0 ? 14 : 34;
    o.cilindro(x, z, 4.6, 0, h, PEDRA_CLARA);
  }
  entulho(o, -8, 30, 16, v);
  paredeFundo(o, 30, 8, 54, [46, 52, 24, 40, 28], PEDRA, 5);
  for (const z of [18, 34]) o.face([[30.4, 8, z], [30.4, 8, z + 8], [30.4, 24, z + 8], [30.4, 30, z + 4], [30.4, 24, z]], 'escuro', true, 1.1);
  // a torre quebrada
  o.bloco(-70, -46, 0, 26, 0, 66, PEDRA);
  parede(o, -70, -46, 0, v ? [66, 96, 104, 78, 86] : [92, 100, 72, 82, 66], PEDRA);
  o.pedras(-70, -46, 0, 66, 0);
  for (const y of [14, 44]) vao(o, -58, y, 9, 18, 0, true);
  racha(o, -52, 62, 0);
  // a fachada com a rosácea vazia
  parede(o, -46, 30, 0, v ? [40, 58, 72, 96, 98, 80, 54, 60, 34] : [58, 62, 84, 100, 92, 66, 70, 44, 38], PEDRA);
  o.pedras(-46, 30, 0, 36, 0);
  o.disco(-8, 62, 15, -0.5, 'pedraL', 1.8).disco(-8, 62, 11, -0.8, 'escuro', 1.4);
  for (const k of [0.4, 1.9, 3.6]) o.linha([[-8, 62, -1], [-8 + Math.cos(k) * 11, 62 + Math.sin(k) * 11, -1]], 'pedraL', 2);
  o.arco(-8, 0, 30, 42, -0.4, 'pedraL', true).arco(-8, 0, 22, 35, -0.7, 'pedra', true).arco(-8, 0, 15, 28, -1, 'escuro', true);
  for (const x of [-35, 19]) vao(o, x, 12, 9, 26, 0, true);
  for (const x of [-46, 30]) o.bloco(x - 4, x + 4, -6, 2, 0, 30, PEDRA).topo(x - 4, x + 4, -6, 2, 30, 'pedraL');
  hera(o, 25, 0, 40, -1);
  hera(o, -66, 0, 56, -0.5);
  entulho(o, 34, -10, 13, v + 3);
  entulho(o, -36, -14, 10, v + 5);
  arvoreSeca(o, 54, 16, 56);
  arvoreSeca(o, -78, -12, 36);
  for (const [x, z] of [[-20, -16], [10, -20], [44, -4], [-64, -10]]) mato(o, x, z, 1.2);
  const [a, b] = o.p([-20, 122, 10]);
  o.d.parte({ t: 'aves', x: a, y: b });
}), { busca: 'ruína igreja templo' });

/** coluna de pé ou partida, com o capitel se estiver inteira */
function coluna(o: Obra, x: number, z: number, h: number, inteira = false, r = 5) {
  o.bloco(x - r - 1.5, x + r + 1.5, z - 3, z + 3, 0, 4, PEDRA_CLARA);
  o.cilindro(x, z, r, 4, h, PEDRA_CLARA);
  const [a, b] = o.p([x, 4, z]), [, t] = o.p([x, h, z]);
  o.d.l(`M${q(a - r * 0.35)} ${q(b)}V${q(t + 2)}M${q(a + r * 0.2)} ${q(b + 1)}V${q(t + 3)}`, 'pedraS', 1.1);
  if (inteira) o.bloco(x - r - 2, x + r + 2, z - 4, z + 4, h, h + 5, PEDRA_CLARA).topo(x - r - 2, x + r + 2, z - 4, z + 4, h + 5, 'pedraL');
  else o.d.p(pol(a - r, t, a - r * 0.3, t - 6, a + r * 0.1, t - 1, a + r * 0.6, t - 4, a + r, t), 'pedra', true, 1.1);
}

inscrever('ruinas', 'poder', 'r-palacio', 'Palácio em ruínas', 290, [204, 84], [0, 1].map((v) => (o: Obra) => {
  o.chao(-118, 94, -36, 66, 'terra', 0.4);
  o.sombra(-100, 76, 0, 56, 70);
  o.chao(-94, 70, -6, 56, 'pedra', 0.8);
  // o corpo do fundo
  parede(o, -76, 52, 50, v ? [46, 52, 70, 66, 40, 58, 80, 74, 50] : [70, 78, 48, 56, 82, 88, 60, 40, 46], PEDRA_CLARA, 7);
  for (let x = -62; x <= 40; x += 20) {
    vao(o, x, 8, 10, 22, 50, true);
    if ((x < -10) !== !!v) vao(o, x, 36, 9, 14, 50);
  }
  paredeFundo(o, -72, 8, 50, [30, 54, 46], PEDRA);
  entulho(o, -30, 32, 20, v);
  entulho(o, 24, 36, 15, v + 7);
  viga(o, [-60, 36, 46], [-10, 3, 22], 5);
  paredeFundo(o, 52, 8, 50, [20, 34, 50], PEDRA);
  // as duas torres, uma inteira até onde dá
  const alta = v ? 70 : -96, baixa = v ? -96 : 70;
  o.cilindro(alta, 22, 16, 0, 84, PEDRA);
  o.cilindro(alta, 22, 18, 84, 90, PEDRA_CLARA);
  for (const y of [20, 52]) vao(o, alta - 4, y, 7, 14, 7, true);
  const [a, b] = o.p([alta, 90, 22]);
  o.d.p(`M${q(a - 19)} ${q(b)}L${q(a - 3)} ${q(b - 40)}L${q(a + 2)} ${q(b - 22)}L${q(a + 8)} ${q(b - 26)}L${q(a + 19)} ${q(b)}a19 6 0 0 1 -38 0z`, 'ardosia', true, 1.6).p(`M${q(a + 8)} ${q(b - 26)}L${q(a + 19)} ${q(b)}q-6 4 -13 5z`, 'ardosiaS', false);
  o.cilindro(baixa, 22, 16, 0, 40, PEDRA);
  const [c, e] = o.p([baixa, 40, 22]);
  o.d.p(`M${q(c - 16)} ${q(e)}l1 -16l8 6l5 -14l9 10l9 -3l0 17q-16 9 -32 0z`, 'pedra', true, 1.5).p(eli(c, e - 1, 10, 3), 'escuro', false);
  vao(o, baixa - 4, 12, 7, 14, 7, true);
  // o pórtico: colunas, umas de pé, outras no chão
  o.bloco(-52, 28, -10, 8, 0, 6, PEDRA_CLARA).topo(-52, 28, -10, 8, 6, 'pedraL');
  o.bloco(-58, 34, -18, -10, 0, 3, PEDRA_CLARA).topo(-58, 34, -18, -10, 3, 'pedraL');
  const hs = v ? [20, 52, 52, 52, 30, 14] : [52, 52, 52, 24, 40, 18];
  [-46, -32, -18, -6, 8, 22].forEach((x, i) => coluna(o, x, 0, hs[i], hs[i] === 52));
  const x0 = v ? -37 : -51, x1 = v ? -1 : -13;
  o.bloco(x0, x1, -5, 5, 57, 66, PEDRA_CLARA);
  o.frontao(x0, x0 + 20, 66, 14, -5, 0);
  // tambores de coluna caídos
  for (const [x, z] of [[38, -14], [50, -12], [62, -16]]) {
    o.linha([[x, 5, z], [x + 9, 5, z + 1]], 'tinta', 11).linha([[x, 5, z], [x + 9, 5, z + 1]], 'pedraL', 8.4);
    const [m, n] = o.p([x, 5, z]);
    o.d.p(eli(m, n, 3, 5), 'pedra', true, 1.1);
  }
  entulho(o, 66, 4, 14, v + 2);
  entulho(o, -70, -14, 12, v + 9);
  hera(o, alta - 12, 0, 60, 8);
  hera(o, 40, 0, 38, 50);
  arvoreSeca(o, v ? -112 : 90, -6, 58);
  arvoreSeca(o, v ? 88 : -114, 30, 40);
  for (const [x, z] of [[-64, -24], [-20, -26], [20, -28], [70, -24], [-100, -12]]) mato(o, x, z, 1.3);
  const [f, g] = o.p([20, 128, 30]);
  o.d.parte({ t: 'aves', x: f, y: g });
}), { busca: 'ruína castelo sede do poder' });

// ---------- defesa e monumento ----------

inscrever('ruinas', 'defesa', 'r-torre', 'Torre partida', 150, [46, 28], [0, 1].map((v) => (o: Obra) => {
  o.sombra(-18, 12, 0, 24, 70);
  o.bloco(-18, 10, 0, 22, 0, 54, PEDRA);
  paredeFundo(o, 10, 0, 22, v ? [54, 72, 64, 82] : [78, 86, 60, 54], PEDRA);
  parede(o, -18, 10, 0, v ? [92, 100, 70, 76, 56, 54] : [56, 68, 60, 88, 104, 78], PEDRA);
  o.pedras(-18, 10, 0, 54, 0);
  vao(o, -4, 0, 11, 18, 0);
  vao(o, -4, 30, 7, 14, 0, true);
  vao(o, v ? -11 : 3, 58, 7, 13, 0, true);
  racha(o, v ? 4 : -12, 54, 0);
  hera(o, v ? 6 : -14, 0, 44, 0);
  entulho(o, 14, -6, 11, v);
  entulho(o, -22, -2, 7, v + 4);
  mato(o, -10, -8);
}), { busca: 'ruína vigia torre quebrada' });

function panoRuina(o: Obra, x0: number, x1: number, alto: number[]) {
  o.sombra(x0, x1, 0, 11, 24);
  parede(o, x0, x1, 0, alto, PEDRA, 11);
  o.pedras(x0, x1, 0, Math.min(...alto), 0);
}
inscrever('ruinas', 'defesa', 'r-muro', 'Muralha caída', 96, [78, 14], [0, 1].map((v) => (o: Obra) => {
  panoRuina(o, -38, 32, v ? [24, 30, 16, 8, 13, 27, 24] : [28, 22, 26, 29, 15, 19, 26]);
  entulho(o, v ? -6 : 12, -5, 9, v);
  hera(o, v ? -32 : -14, 0, 18, 0);
}), { busca: 'ruína muro' });

inscrever('ruinas', 'defesa', 'r-portao', 'Portão arruinado', 130, [100, 22], [0, 1].map((v) => (o: Obra) => {
  o.cilindro(-42, 9, 12, 0, v ? 52 : 32, PEDRA);
  if (v) o.cilindro(-42, 9, 14, 52, 57, PEDRA_CLARA);
  o.sombra(-30, 24, 0, 16, 40);
  parede(o, -32, -16, 2, [44, 50, 46], PEDRA, 12);
  parede(o, 10, 26, 2, v ? [30, 24, 32] : [46, 38, 28], PEDRA, 12);
  if (!v) {
    // o arco ainda de pé
    o.curva(['M', [-16, 30, 2], 'Q', [-3, 50, 2], [10, 30, 2], 'L', [10, 44, 2], 'L', [2, 50, 2], 'L', [-6, 47, 2], 'L', [-16, 46, 2], 'z'], 'pedra', true, 1.6);
    for (let k = 1; k < 5; k++) o.linha([[-16 + k * 5.2, 30 + Math.sin((k / 5) * Math.PI) * 10, 1.6], [-17 + k * 5.4, 45, 1.6]], 'pedraS', 1.1);
    viga(o, [-14, 0, 6], [-10, 28, 6], 5, 'madeira');
  } else {
    o.curva(['M', [-16, 30, 2], 'Q', [-11, 40, 2], [-4, 41, 2], 'L', [-7, 46, 2], 'L', [-16, 44, 2], 'z'], 'pedra', true, 1.6);
    viga(o, [-16, 4, 4], [12, 1, -6], 6, 'madeira');
  }
  o.cilindro(36, 9, 12, 0, v ? 28 : 50, PEDRA);
  for (const [x, h] of [[-42, v ? 57 : 32], [36, v ? 28 : 50]]) {
    const [a, b] = o.p([x, h, 9]);
    o.d.p(`M${q(a - 12)} ${q(b)}l2 -7l6 3l4 -8l6 6l6 -2v8q-12 7 -24 0z`, 'pedra', true, 1.3);
  }
  for (const x of [-44, 34]) o.arco(x, 14, 5, 12, -3, 'escuro', true);
  entulho(o, 2, -8, 10, v + 1);
  entulho(o, 26, -6, 8, v + 6);
  hera(o, -28, 0, 36, 2);
  mato(o, -30, -8);
}), { busca: 'ruína porta muralha' });

inscrever('ruinas', 'defesa', 'r-torre-muro', 'Bastião desmoronado', 86, [32, 18], [0, 1].map((v) => (o: Obra) => {
  o.sombra(-16, 10, 0, 20, 36);
  o.cilindro(-3, 9, 13, 0, 28, PEDRA);
  const [a, b] = o.p([-3, 28, 9]);
  o.d.p(v ? `M${q(a - 13)} ${q(b)}l1 -18l8 4l4 -8l6 16l8 2v4q-13 8 -27 0z` : `M${q(a - 13)} ${q(b)}l2 -7l7 4l5 -6l5 -12l7 4v17q-13 8 -26 0z`, 'pedra', true, 1.5);
  o.d.p(eli(a, b - 1, 8, 2.6), 'escuro', false);
  o.arco(-6, 10, 5, 11, -3, 'escuro', true);
  entulho(o, v ? 12 : -16, -5, 8, v + 8);
}), { busca: 'ruína torre muralha' });

inscrever('ruinas', 'rua', 'r-monumento', 'Estátua tombada', 130, [70, 30], [0, 1].map((v) => (o: Obra) => {
  o.chao(-44, 36, -12, 32, 'terra', 0.5);
  o.sombra(-26, 4, 6, 24, 26);
  if (v) {
    // o que resta: três colunas e um pedaço da arquitrave
    coluna(o, -26, 14, 58, true);
    coluna(o, -4, 14, 58, true);
    coluna(o, 20, 14, 26);
    o.bloco(-34, 4, 10, 18, 63, 72, PEDRA_CLARA).topo(-34, 4, 10, 18, 72, 'pedraL');
    entulho(o, 22, -4, 11, 3);
    hera(o, -28, 0, 46, 8);
  } else {
    // o pedestal com os pés, e a cabeça no chão
    o.bloco(-26, 2, 6, 24, 0, 24, PEDRA);
    o.bloco(-29, 5, 3, 27, 24, 29, PEDRA_CLARA).topo(-29, 5, 3, 27, 29, 'pedraL');
    o.pedras(-26, 2, 0, 24, 6);
    for (const x of [-20, -8]) o.bloco(x, x + 7, 10, 20, 29, 44 - (x < -10 ? 0 : 6), ['pedra', 'pedraS']).topo(x, x + 7, 10, 20, 44 - (x < -10 ? 0 : 6), 'pedraL');
    const [a, b] = o.p([20, 0, 2]);
    o.d.p(eli(a, b + 1, 17, 5), 'sombra', false);
    o.d.p(`M${q(a - 14)} ${q(b - 2)}q-3 -18 12 -22q16 -1 17 14q0 11 -10 12q-12 1 -19 -4z`, 'pedra', true, 1.7);
    o.d.p(`M${q(a - 12)} ${q(b - 14)}q4 -12 15 -10q11 2 12 12q-7 -7 -14 -6t-13 4z`, 'pedraS', true, 1.2);
    o.d.l(`M${q(a - 7)} ${q(b - 8)}l6 2M${q(a + 4)} ${q(b - 5)}l6 1M${q(a + 1)} ${q(b - 5)}l-1 4M${q(a - 4)} ${q(b + 1)}l7 1`, 'tinta', 1.5);
    hera(o, -24, 0, 22, 6);
  }
  entulho(o, -34, -4, 7, v + 2);
  for (const [x, z] of [[-40, 8], [6, -8], [34, 14]]) mato(o, x, z, 1.1);
}), { busca: 'ruína estátua colunas' });

inscrever('ruinas', 'rua', 'r-entulho', 'Entulho', 60, [26, 16], [(o: Obra) => { entulho(o, 0, 4, 13, 1); viga(o, [-12, 1, 0], [10, 12, 8], 3); }, (o: Obra) => entulho(o, 0, 4, 11, 4), (o: Obra) => { entulho(o, -5, 6, 10, 7); entulho(o, 9, 0, 7, 2); mato(o, -14, 0); }], { busca: 'ruína pedras destroços' });

inscrever('ruinas', 'rua', 'r-arvore-seca', 'Árvore seca', 70, [20, 12], [(o: Obra) => arvoreSeca(o, 0, 0, 42), (o: Obra) => arvoreSeca(o, 0, 0, 34), (o: Obra) => { arvoreSeca(o, -10, 4, 28); arvoreSeca(o, 8, 0, 40); }], { busca: 'ruína árvore morta' });
