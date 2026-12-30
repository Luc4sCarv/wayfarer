// Arquitetura nórdica: madeira escura, telhados muito inclinados (de turfa com capim ou de tábua) com as pontas das
// vigas cruzadas em cabeça de dragão, escudos na parede, paliçada e pedras rúnicas.
import { eli, pol, ret, traco, type Tinta } from '../formas';
import { KX, KY, MADEIRA, Obra, PALHA, PEDRA, PEDRA_CLARA, type Material, type P3 } from '../obra';
import { casas, inscrever, x0De, type Porta } from '../registro';

const q = (v: number) => Math.round(v * 10) / 10;
const TURFA: Material = ['gramaS', 'folhaS'];
const TABUA: Material = ['madeiraS', 'tronco'];
const BREU: Material = ['tronco', 'escuro'];
const ESCUDOS: Tinta[] = ['vermelho', 'agua', 'ouro', 'vela', 'folhaS'];

/** as duas vigas que se cruzam no alto da empena, com a cabeça virada para fora */
function cruz(o: Obra, x: number, y: number, z: number, t = 1) {
  const [a, b] = o.p([x, y, z]);
  const d = `M${q(a + 7 * t)} ${q(b + 7 * t)}L${q(a - 7 * t)} ${q(b - 8 * t)}q${q(-4 * t)} ${q(-3 * t)} ${q(-7 * t)} ${q(-1 * t)}M${q(a - 7 * t)} ${q(b + 7 * t)}L${q(a + 7 * t)} ${q(b - 8 * t)}q${q(4 * t)} ${q(-3 * t)} ${q(7 * t)} ${q(-1 * t)}`;
  o.d.l(d, 'tinta', 4.4 * Math.min(t, 1.2)).l(d, 'madeira', 2.2 * Math.min(t, 1.2));
}
/** parede de tábuas em pé */
function tabuas(o: Obra, x0: number, x1: number, y0: number, y1: number, z = 0) {
  for (let x = x0 + 5; x < x1 - 2; x += 5.5) o.linha([[x, y0, z], [x, y1, z]], 'tronco', 1, 0.8);
}
/** parede de toras deitadas, com as pontas aparecendo nos cantos */
function toras(o: Obra, x0: number, x1: number, y0: number, y1: number, z = 0) {
  for (let y = y0 + 4.6; y < y1; y += 4.6) o.linha([[x0, y, z], [x1, y, z]], 'tronco', 1.2);
  for (let y = y0 + 2.3; y < y1; y += 4.6) {
    for (const x of [x0, x1]) {
      const [a, b] = o.p([x, y, z - 1]);
      o.d.p(eli(a, b, 2.5), 'palhaS', true, 0.9);
    }
  }
}
function escudo(o: Obra, x: number, y: number, z: number, cor: Tinta, r = 5) {
  o.disco(x, y, r, z, cor, 1.3);
  const [a, b] = o.p([x, y, z]);
  o.d.l(`M${q(a - r)} ${q(b)}h${q(r * 2)}M${q(a)} ${q(b - r)}v${q(r * 2)}`, 'vela', 1.2, 0.85).p(eli(a, b, r * 0.3), 'ferro', true, 0.8);
}
/** porta baixa de tábua com o batente entalhado */
function porta(o: Obra, x: number, w: number, h: number, z = 0) {
  o.arco(x, 0, w + 4, h + 3, z, 'madeira', false).arco(x, 0, w, h, z - 0.2, 'escuro', false);
  o.linha([[x - w / 2 - 3, h + 3, z - 0.4], [x + w / 2 + 3, h + 3, z - 0.4]], 'tinta', 2);
}
/** capim no alto de um telhado de turfa */
function capim(o: Obra, x0: number, x1: number, y: number, z: number) {
  for (let x = x0 + 3; x < x1; x += 7) {
    const [a, b] = o.p([x, y + (x % 3), z]);
    o.d.l(`M${q(a - 2.4)} ${q(b + 1)}l1 -5M${q(a)} ${q(b + 1)}v-6.4M${q(a + 2.4)} ${q(b + 1)}l-.6 -4.6`, 'folhaS', 1.2);
  }
}
/** telhado comprido com a água da frente descendo quase até o chão */
function telhadoBaixo(o: Obra, x0: number, x1: number, z0: number, z1: number, beira: number, h: number, r: number, m: Material, parede: Material) {
  const zm = (z0 + z1) / 2;
  o.face([[x1, 0, z0], [x1, 0, z1], [x1, h, z1], [x1, h + r, zm], [x1, h, z0]], parede[1]);
  o.face([[x0 - 4, h + r, zm], [x1 + 4, h + r, zm], [x1 + 4, beira, z1 + 4], [x0 - 4, beira, z1 + 4]], m[1]);
  o.face([[x0 - 4, beira, z0 - 6], [x1 + 4, beira, z0 - 6], [x1 + 4, h + r, zm], [x0 - 4, h + r, zm]], m[0]);
  o.linha([[x0 - 4, beira, z0 - 6], [x1 + 4, beira, z0 - 6]], 'madeira', 3);
  o.linha([[x1 + 4, beira, z0 - 6], [x1 + 4, h + r, zm], [x1 + 4, beira, z1 + 4]], 'madeira', 3.6);
  o.linha([[x1 + 4, beira, z0 - 6], [x1 + 4, h + r, zm], [x1 + 4, beira, z1 + 4]], 'tinta', 1.1);
  o.linha([[x0 - 4, h + r, zm], [x1 + 4, h + r, zm]], 'madeiraS', 3.4).linha([[x0 - 4, h + r, zm], [x1 + 4, h + r, zm]], 'tinta', 1.1);
}
/** fachada: porta, janelinha ou a parede do lado conforme a rua */
function frente(o: Obra, p: Porta, x0: number, x1: number, d: number, h: number) {
  const janela = (x: number) => o.janela(x, h * 0.34, 6, 7, 0);
  if (p === 'frente') {
    porta(o, x0 + 11, 9, h - 5);
    janela(x1 - 9);
  } else if (p === 'oeste') {
    porta(o, x1 - 11, 9, h - 5);
    janela(x0 + 9);
  } else {
    janela(x0 + 10);
    janela(x1 - 10);
    if (p === 'leste') o.portaLado(x1, d * 0.38, d * 0.26, h - 6);
  }
}

// ---------- casas ----------

casas('nordica', 'n-casa-longa', 'Casa de turfa', 100, 62, 28, 3, (o, v, p) => {
  const w = 62, d = 28, x0 = x0De(w, d), x1 = x0 + w, h = 19, r = 20;
  o.sombra(x0 - 4, x1 + 4, -4, d, 28);
  o.bloco(x0, x1, 0, d, 0, h, MADEIRA);
  tabuas(o, x0, x1, 0, h);
  frente(o, p, x0, x1, d, h);
  if (p === 'frente' || p === 'oeste') escudo(o, p === 'frente' ? x0 + 30 : x1 - 30, 10, -1, ESCUDOS[v], 5.4);
  o.telhadoFrente(x0, x1, 0, d, h, r, v === 2 ? PALHA : TURFA, MADEIRA, 4);
  if (v !== 2) capim(o, x0, x1, h + r, d / 2);
  if (v === 1) capim(o, x0 + 6, x1 - 8, h + r * 0.4, d * 0.2);
  cruz(o, x0 - 4, h + r, d / 2, 0.8);
  cruz(o, x1 + 4, h + r, d / 2, 0.8);
  o.chamine(x0 + w * 0.62, d * 0.55, h + r - 4, h + r + 4, p !== 'costas');
}, { busca: 'viking nórdica turfa' });

casas('nordica', 'n-casa-empena', 'Cabana de empena alta', 90, 32, 32, 3, (o, v, p) => {
  const w = 32, d = 32, x0 = x0De(w, d), x1 = x0 + w, xm = (x0 + x1) / 2, h = 10, r = 40;
  const m: Material = v === 0 ? TABUA : v === 1 ? TURFA : PALHA;
  o.sombra(x0 - 3, x1 + 3, 0, d, 34);
  o.bloco(x0, x1, 0, d, 0, h, MADEIRA);
  o.telhadoBico(x0, x1, 0, d, h, r, m, MADEIRA, 6);
  o.face([[x0, 0, -0.2], [x1, 0, -0.2], [x1, h, -0.2], [xm, h + r - 4, -0.2], [x0, h, -0.2]], 'madeira', true, 1.3);
  for (let x = x0 + 5; x < x1; x += 5.5) o.linha([[x, 0, -0.4], [x, h + (r - 6) * (1 - Math.abs(x - xm) / (w / 2)), -0.4]], 'tronco', 1);
  if (p !== 'costas') porta(o, p === 'leste' ? xm + 4 : p === 'oeste' ? xm - 4 : xm, 11, 18, -1);
  o.disco(xm, h + r * 0.52, 3.6, -1, 'luz', 1.3);
  o.linha([[x0 - 6, h - 1, -6], [xm, h + r, -6], [x1 + 6, h - 1, -6]], 'madeira', 3);
  cruz(o, xm, h + r, -6);
  if (v === 2 && p !== 'costas') escudo(o, x0 + 4, 9, -2, 'vermelho', 4.4);
}, { busca: 'viking cabana' });

casas('nordica', 'n-casa-toras', 'Casa de toras', 82, 38, 28, 3, (o, v, p) => {
  const w = 38, d = 28, x0 = x0De(w, d), x1 = x0 + w, h = 23;
  o.sombra(x0, x1, 0, d, 36);
  o.bloco(x0, x1, 0, d, 0, h, MADEIRA);
  toras(o, x0, x1, 0, h);
  frente(o, p, x0, x1, d, h);
  o.telhadoFrente(x0, x1, 0, d, h, 25, v === 1 ? TURFA : TABUA, MADEIRA, 5);
  cruz(o, x1 + 5, h + 25, d / 2, 0.75);
  cruz(o, x0 - 5, h + 25, d / 2, 0.75);
  o.chamine(x0 + 26, 17, h + 10, h + 28, p !== 'costas', PEDRA);
  if (v === 2 && p !== 'costas') {
    // a lenha empilhada
    for (const [dx, dy] of [[0, 2.6], [5, 2.6], [10, 2.6], [2.5, 7], [7.5, 7]]) {
      const [a, b] = o.p([x0 - 12 + dx, dy, -5]);
      o.d.p(eli(a, b, 2.7), 'palhaS', true, 1.1);
    }
  }
}, { busca: 'viking tronco' });

casas('nordica', 'n-casa-rica', 'Casa do jarl', 152, 100, 40, 2, (o, v, p) => {
  const w = 100, d = 40, x0 = x0De(w, d), x1 = x0 + w, h = 26, r = 30, m: Material = v ? TURFA : TABUA;
  o.sombra(x0 - 4, x1 + 4, -6, d, 40);
  o.bloco(x0, x1, 0, d, 0, h, MADEIRA);
  tabuas(o, x0, x1, 0, h);
  o.telhadoFrente(x0, x1, 0, d, h, r, m, MADEIRA, 5);
  if (v) capim(o, x0, x1, h + r, d / 2);
  cruz(o, x0 - 5, h + r, d / 2, 1.1);
  cruz(o, x1 + 5, h + r, d / 2, 1.1);
  const px = p === 'oeste' ? x0 + 26 : p === 'leste' ? x1 - 26 : (x0 + x1) / 2;
  const cores = v ? [0, 2, 0, 2] : [1, 3, 1, 3];
  let k = 0;
  for (const x of [x0 + 9, x0 + 23, x0 + 37, x1 - 37, x1 - 23, x1 - 9]) if (p === 'costas' || Math.abs(x - px) > 19) escudo(o, x, 12, -1, ESCUDOS[cores[k++ % 4]], 5.6);
  if (p !== 'costas') {
    // o alpendre de entrada com a própria empena
    o.bloco(px - 15, px + 15, -9, 0, 0, h + 2, MADEIRA);
    o.telhadoBico(px - 15, px + 15, -9, 14, h + 2, 24, m, MADEIRA, 4);
    porta(o, px, 14, 22, -9.4);
    o.linha([[px - 19, h + 1, -13], [px, h + 26, -13], [px + 19, h + 1, -13]], 'madeira', 3.4);
    cruz(o, px, h + 26, -13, 1.1);
  } else o.chamine(x0 + 60, 22, h + r - 4, h + r + 8, false);
  o.fumaca(x0 + 34, h + r + 5, d / 2);
}, { busca: 'viking rico chefe' });

// ---------- comércio ----------

inscrever('nordica', 'comercio', 'n-defumadouro', 'Defumadouro e peixaria', 130, [96, 34], [0, 1].map((v) => (o: Obra) => {
  const x0 = -48, x1 = -10, d = 28, h = 20;
  o.sombra(x0, 36, -4, d, 28);
  o.bloco(x0, x1, 0, d, 0, h, MADEIRA);
  toras(o, x0, x1, 0, h);
  porta(o, x0 + 13, 10, 16);
  o.telhadoFrente(x0, x1, 0, d, h, 24, v ? TURFA : TABUA, MADEIRA, 4);
  cruz(o, x1 + 4, h + 24, d / 2, 0.75);
  o.chamine(x0 + 12, 14, h + 18, h + 32, true, PEDRA).fumaca(x0 + 16, h + 38, 16);
  // o varal de peixes
  for (const z of [10, -6]) {
    o.linha([[-2, 0, z], [2, 28, z]], 'madeiraS', 2.4).linha([[40, 0, z], [36, 28, z]], 'madeiraS', 2.4).linha([[0, 26, z], [38, 26, z]], 'madeira', 2);
    for (let x = 6; x <= 32; x += 6.4) {
      const [a, b] = o.p([x, 25, z]);
      o.d.p(`M${q(a)} ${q(b)}q3.4 5 0 10q-3.4 -5 0 -10zM${q(a)} ${q(b + 9)}l-2.6 3.6h5.2z`, z > 0 ? 'ferroS' : 'pedraL', true, 0.9);
    }
  }
  o.barril(-6, -10).barril(3, -13).caixote(30, -15, 8);
  o.pessoa(16, -16, v ? 'folhaS' : 'agua');
}), { busca: 'viking mercado peixe' });

/** o casco de um navio comprido, visto de lado */
function navio(o: Obra, x: number, z: number, vela: boolean) {
  const [a, b] = o.p([x, 0, z]);
  o.d.p(eli(a + 8, b + 2, 46, 7), 'sombra', false);
  if (vela) {
    o.d.l(`M${q(a)} ${q(b - 10)}v-44`, 'madeiraS', 3);
    o.d.p(`M${q(a - 22)} ${q(b - 52)}h44q6 14 0 28q-22 6 -44 0q6 -14 0 -28z`, 'vela', true, 1.5).p(`M${q(a - 11)} ${q(b - 52)}q6 15 0 31h9q6 -16 0 -31zM${q(a + 11)} ${q(b - 52)}q6 14 0 30h8q5 -15 2 -30z`, 'vermelho', false);
  }
  o.d.p(`M${q(a - 42)} ${q(b - 22)}q2 16 16 19h52q15 -3 17 -20q-5 -6 -9 -1q3 1 4 3q-6 9 -18 9h-40q-14 -1 -17 -14z`, 'madeira', true, 1.6);
  o.d.l(`M${q(a - 33)} ${q(b - 9)}q30 7 66 0`, 'madeiraS', 1.3);
  o.d.p(`M${q(a - 42)} ${q(b - 22)}q-6 -4 -2 -9q5 -4 8 1l-4 1q4 3 -2 7z`, 'madeira', true, 1.3);
  for (let i = -22; i <= 22; i += 11) {
    o.d.p(eli(a + i, b - 11, 4.6), ESCUDOS[(i + 22) / 11], true, 1.2).p(eli(a + i, b - 11, 1.3), 'ferro', true, 0.7);
  }
}
inscrever('nordica', 'comercio', 'n-estaleiro', 'Estaleiro de navios', 160, [116, 46], [0, 1].map((v) => (o: Obra) => {
  o.chao(-66, 54, -18, 38, 'terra', 0.6);
  o.sombra(-60, -14, 6, 32, 36);
  // o galpão aberto
  for (const [x, z] of [[-60, 30], [-18, 30]]) o.bloco(x, x + 4, z, z + 4, 0, 26, MADEIRA);
  o.pessoa(-44, 20, 'folhaS').pessoa(-28, 24, 'vermelho');
  o.caixote(-52, 16, 9);
  for (const [x, z] of [[-60, 6], [-18, 6]]) o.bloco(x, x + 4, z, z + 4, 0, 26, MADEIRA);
  o.telhadoFrente(-60, -14, 6, 34, 26, 22, v ? TURFA : TABUA, MADEIRA, 4);
  cruz(o, -10, 48, 20, 0.8);
  navio(o, 14, -2, !v);
  for (const x of [-6, 30]) o.linha([[x, 0, -10], [x + 8, 10, -4]], 'madeiraS', 2.4);
  for (const [z, y] of [[-14, 2], [-14, 6]]) o.linha([[-60, y, z], [-30, y, z]], 'tinta', 4.6).linha([[-60, y, z], [-30, y, z]], 'palhaS', 2.6);
}), { busca: 'viking barco drakkar porto' });

// ---------- templo e sede ----------

inscrever('nordica', 'fe', 'n-templo', 'Templo de madeira', 230, [106, 58], [0, 1].map((v) => (o: Obra) => {
  const m: Material = v ? BREU : TABUA;
  o.chao(-72, 58, -26, 46, 'terra', 0.45);
  o.sombra(-46, 30, -4, 44, 90);
  const andar = (meia: number, z0: number, z1: number, y0: number, y1: number, r: number) => {
    const x0 = -8 - meia, x1 = -8 + meia;
    o.bloco(x0, x1, z0, z1, y0, y1, MADEIRA);
    tabuas(o, x0, x1, y0, y1, z0);
    o.telhadoBico(x0, x1, z0, z1, y1, r, m, MADEIRA, 8);
    // escamas de tábua
    for (let k = 0.2; k < 0.9; k += 0.2) o.linha([[x0 - 8 + (meia + 8) * k, y1 - 1 + (r + 1) * k, z0 - 8], [x0 - 8 + (meia + 8) * k, y1 - 1 + (r + 1) * k, z1]], 'tinta', 0.8, 0.5);
    cruz(o, -8, y1 + r, z0 - 8);
  };
  andar(34, 2, 40, 0, 26, 30);
  andar(23, 6, 36, 38, 62, 30);
  andar(13, 12, 30, 76, 96, 30);
  // a agulha
  o.piramide(-14, -2, 14, 26, 122, 30, m, 1);
  cruz(o, -8, 153, 20, 0.6);
  // o alpendre
  o.bloco(-26, 10, -10, 2, 0, 24, MADEIRA);
  tabuas(o, -26, 10, 0, 24, -10);
  o.telhadoBico(-26, 10, -10, 6, 24, 24, m, MADEIRA, 5);
  porta(o, -8, 14, 22, -10.4);
  o.disco(-8, 34, 4.4, -15.4, 'ouro', 1.1);
  cruz(o, -8, 48, -15);
  for (const x of [-52, 36]) {
    o.cilindro(x, -8, 3, 0, 22, PEDRA);
    o.fogo(x, 26, -8, 5);
    o.cilindro(x, -8, 5, 20, 24, ['ferro', 'ferroS']);
  }
}), { busca: 'viking igreja de tábuas santuário' });

inscrever('nordica', 'poder', 'n-salao', 'Salão do hidromel', 280, [202, 82], [0, 1].map((v) => (o: Obra) => {
  const m: Material = v ? TURFA : (['palhaS', 'madeiraS'] as Material);
  o.chao(-118, 96, -38, 64, 'terra', 0.55);
  const x0 = -92, x1 = 66, d = 56, beira = 14, h = 40, r = 52;
  o.sombra(x0, x1, -10, d, 60);
  o.bloco(x0, x1, 0, d, 0, beira + 2, MADEIRA);
  tabuas(o, x0, x1, 0, beira);
  for (let x = x0 + 12; x < x1; x += 22) o.linha([[x, 0, -1], [x, beira + 2, -6]], 'madeira', 3);
  telhadoBaixo(o, x0, x1, 0, d, beira, h, r - h + 40, m, MADEIRA);
  const topo = h + (r - h + 40);
  if (v) capim(o, x0, x1, topo, d / 2);
  cruz(o, x0 - 4, topo, d / 2, 1.5);
  cruz(o, x1 + 4, topo, d / 2, 1.5);
  // o grande pórtico
  o.bloco(-34, 8, -16, 0, 0, 34, MADEIRA);
  tabuas(o, -34, 8, 0, 34, -16);
  o.telhadoBico(-34, 8, -16, 20, 34, 40, v ? TURFA : TABUA, MADEIRA, 6);
  o.face([[-30, 36, -16.4], [-13, 68, -16.4], [4, 36, -16.4]], 'madeira', true, 1.2);
  escudo(o, -13, 49, -17, 'vermelho', 9);
  o.linha([[-42, 33, -23], [-13, 75, -23], [16, 33, -23]], 'madeira', 4).linha([[-42, 33, -23], [-13, 75, -23], [16, 33, -23]], 'tinta', 1);
  cruz(o, -13, 75, -23, 1.5);
  porta(o, -13, 20, 28, -16.4);
  for (const x of [-30, 4]) o.bloco(x - 2.4, x + 2.4, -20, -17, 0, 34, MADEIRA);
  for (const [i, x] of [-78, -62, -46, 24, 40, 56].entries()) escudo(o, x, 9, -2, ESCUDOS[(i + v) % 5], 6);
  o.fumaca(-50, topo + 6, d / 2).fumaca(30, topo + 6, d / 2);
  // estandartes, fogueiras e guardas
  o.bandeira(-104, 0, -12, 26).bandeira(78, 0, -12, 26);
  for (const x of [-56, 30]) {
    o.cilindro(x, -28, 6, 0, 5, PEDRA);
    o.fogo(x, 9, -28, 6);
  }
  for (const x of [-32, 8]) {
    o.pessoa(x, -26, 'folhaS');
    const [a, b] = o.p([x + 5, 0, -26]);
    o.d.l(`M${q(a)} ${q(b)}v-22`, 'madeiraS', 1.6).p(pol(a - 2, b - 21, a, b - 27, a + 2, b - 21), 'ferro', true, 0.8);
  }
}), { busca: 'viking salão grande jarl rei sede do poder' });

// ---------- defesa e monumento ----------

/** estacas apontadas lado a lado */
function estacas(o: Obra, x0: number, x1: number, y0: number, y1: number, z: number, z1: number) {
  const n = Math.max(1, Math.round((x1 - x0) / 6.4)), d = (x1 - x0) / n;
  o.bloco(x0, x1, z, z1, y0, y1 - 6, TABUA);
  for (let i = 0; i < n; i++) {
    const a = x0 + d * i, b = a + d, h = y1 + (i % 3 === 1 ? 2 : 0);
    o.face([[a, y0, z - 0.5], [b, y0, z - 0.5], [b, h - 6, z - 0.5], [(a + b) / 2, h, z - 0.5], [a, h - 6, z - 0.5]], 'madeira', true, 1.2);
    o.face([[(a + b) / 2, y0, z - 0.6], [b, y0, z - 0.6], [b, h - 6, z - 0.6], [(a + b) / 2, h, z - 0.6]], 'madeiraS', false);
  }
}

inscrever('nordica', 'defesa', 'n-torre', 'Torre de vigia de madeira', 140, [44, 28], [0, 1].map((v) => (o: Obra) => {
  o.sombra(-18, 12, 0, 24, 70);
  const pe = (x: number, z: number, xc: number, zc: number) => o.linha([[x, 0, z], [xc, 62, zc]], 'tinta', 5).linha([[x, 0, z], [xc, 62, zc]], 'madeiraS', 3);
  pe(-18, 22, -13, 18);
  pe(14, 22, 9, 18);
  o.linha([[-16, 12, 6], [11, 44, 5]], 'madeiraS', 2).linha([[11, 12, 6], [-16, 44, 5]], 'madeiraS', 2);
  pe(-18, 0, -13, 4);
  pe(14, 0, 9, 4);
  // a escada
  o.linha([[-9, 0, -4], [-7, 62, 2]], 'tinta', 1.5).linha([[1, 0, -4], [3, 62, 2]], 'tinta', 1.5);
  for (let k = 1; k < 10; k++) o.linha([[-9 + 0.2 * k, 6.2 * k, -4 + 0.6 * k], [1 + 0.2 * k, 6.2 * k, -4 + 0.6 * k]], 'madeiraS', 1.5);
  o.bloco(-18, 14, 0, 22, 62, 66, MADEIRA).topo(-18, 14, 0, 22, 66, 'palha');
  o.pessoa(-4, 8, 'vermelho');
  o.bloco(-18, 14, 0, 3, 66, 76, TABUA);
  for (const x of [-12, -2, 8]) escudo(o, x, 70, -1, ESCUDOS[v ? 1 : 0], 4);
  for (const [x, z] of [[-17, 2], [11, 2], [11, 18]]) o.bloco(x, x + 2.4, z, z + 2.4, 76, 90, MADEIRA);
  o.telhadoBico(-17, 13, 1, 21, 90, 26, v ? TURFA : TABUA, MADEIRA, 4);
  cruz(o, -2, 116, -3, 0.85);
}), { busca: 'viking vigia' });

function panoNordico(o: Obra, x0: number, x1: number, z0: number, z1: number, h: number) {
  o.sombra(x0, x1, z0, z1, h);
  o.bloco(x0, x1, z0 - 1.5, z1 + 1, 0, 7, PEDRA).topo(x0, x1, z0 - 1.5, z1 + 1, 7, 'pedraL');
  o.pedras(x0, x1, -1, 8, z0 - 1.5);
  estacas(o, x0, x1, 7, h, z0 + 1, z1 - 2);
  o.linha([[x0, h - 13, z0], [x1, h - 13, z0]], 'tronco', 2.6);
}
inscrever('nordica', 'defesa', 'n-muro', 'Paliçada nórdica', 96, [78, 14], [(o: Obra) => panoNordico(o, -38, 32, 0, 11, 30)], { busca: 'muro paliçada viking' });
inscrever('nordica', 'defesa', 'n-portao', 'Portão de toras', 130, [100, 22], [0, 1].map((v) => (o: Obra) => {
  panoNordico(o, -54, -32, 3, 14, 32);
  panoNordico(o, 26, 46, 3, 14, 32);
  o.sombra(-32, 26, 0, 18, 56);
  o.bloco(-23, 17, 8, 12, 0, 40, ['escuro', 'escuro']);
  if (!v) {
    o.bloco(-22, -4, 5, 8, 0, 36, MADEIRA);
    o.bloco(-2, 16, 5, 8, 0, 36, MADEIRA);
    tabuas(o, -22, -4, 0, 36, 5);
    tabuas(o, -2, 16, 0, 36, 5);
    for (const y of [9, 27]) o.linha([[-22, y, 4.6], [16, y, 4.6]], 'ferro', 2.6);
  }
  for (const x of [-33, 17]) {
    o.bloco(x, x + 10, 2, 16, 0, 48, MADEIRA);
    toras(o, x, x + 10, 0, 48, 2);
  }
  o.bloco(-36, 30, 0, 18, 44, 50, MADEIRA);
  o.telhadoFrente(-30, 24, 2, 16, 56, 18, v ? TURFA : TABUA, MADEIRA, 6);
  for (const x of [-30, -12, 6, 21]) o.bloco(x, x + 3, 2, 5, 50, 56, MADEIRA);
  cruz(o, 30, 74, 9, 0.9);
  cruz(o, -36, 74, 9, 0.9);
  o.caveira(-3, 47, -1, 4.4);
}), { busca: 'porta viking paliçada' });
inscrever('nordica', 'defesa', 'n-torre-muro', 'Bastião de toras', 86, [32, 20], [0, 1].map((v) => (o: Obra) => {
  o.sombra(-16, 10, 0, 20, 44);
  o.bloco(-17, 11, -1, 18, 0, 7, PEDRA);
  o.bloco(-15, 9, 1, 16, 7, 36, MADEIRA);
  toras(o, -15, 9, 7, 36, 1);
  o.arco(-3, 18, 4, 11, 0.6, 'escuro', false);
  o.bloco(-18, 12, -2, 19, 36, 40, MADEIRA).topo(-18, 12, -2, 19, 40, 'palha');
  if (v) {
    estacas(o, -16, 10, 40, 52, -1, 1);
    o.bandeira(-3, 40, 10, 14);
  } else {
    for (const [x, z] of [[-14, 2], [7, 2], [7, 14]]) o.bloco(x, x + 2.4, z, z + 2.4, 40, 50, MADEIRA);
    o.piramide(-15, 9, 1, 16, 50, 16, TABUA, 3);
    cruz(o, -3, 66, 8, 0.6);
  }
}), { busca: 'torre muralha viking' });

/** pedra em pé com as runas */
function runa(o: Obra, x: number, z: number, w: number, h: number, cor: Tinta = 'vermelho') {
  const [a, b] = o.p([x, 0, z]);
  o.d.p(eli(a + w * 0.4, b + 1, w * 0.85, w * 0.24), 'sombra', false);
  o.d.p(`M${q(a - w / 2)} ${q(b)}l${q(w * 0.06)} ${q(-h * 0.7)}q${q(w * 0.1)} ${q(-h * 0.3)} ${q(w * 0.5)} ${q(-h * 0.3)}q${q(w * 0.36)} ${q(h * 0.04)} ${q(w * 0.4)} ${q(h * 0.34)}l${q(w * 0.04)} ${q(h * 0.66)}z`, 'pedra', true, 1.6);
  o.d.p(`M${q(a + w * 0.2)} ${q(b - h * 0.93)}q${q(w * 0.24)} ${q(h * 0.1)} ${q(w * 0.26)} ${q(h * 0.27)}l${q(w * 0.04)} ${q(h * 0.66)}h${q(-w * 0.2)}z`, 'pedraS', false);
  o.d.l(`M${q(a - w * 0.3)} ${q(b - h * 0.1)}v${q(-h * 0.55)}q${q(w * 0.06)} ${q(-h * 0.22)} ${q(w * 0.3)} ${q(-h * 0.22)}q${q(w * 0.26)} ${q(h * 0.02)} ${q(w * 0.28)} ${q(h * 0.24)}v${q(h * 0.5)}`, cor, 2.2);
  let s = '';
  for (let i = 0; i < 4; i++) {
    const y = b - h * (0.18 + i * 0.15);
    s += i % 2 ? `M${q(a - 3)} ${q(y)}l6 -5M${q(a)} ${q(y + 1)}v-7` : `M${q(a - 2)} ${q(y + 1)}v-7l4 3.4l-4 3.4`;
  }
  o.d.l(s, 'tinta', 1.3);
}
inscrever('nordica', 'rua', 'n-monumento', 'Pedra rúnica', 130, [56, 26], [0, 1].map((v) => (o: Obra) => {
  const [a, b] = o.p([-2, 0, 8]);
  o.d.p(eli(a, b, 34, 14), 'terra', true, 1.2, 0.8);
  if (v) {
    for (const [x, z, h] of [[-20, 16, 40], [14, 18, 46], [-4, 8, 60]]) runa(o, x, z, 18, h, x === -4 ? 'vermelho' : 'agua');
  } else runa(o, -2, 8, 34, 84);
  for (let k = 0; k < 9; k++) {
    const t = Math.PI * (0.05 + (k / 8) * 0.9);
    const x = a - Math.cos(t) * 30, y = b + Math.sin(t) * 12;
    o.d.p(eli(x, y, 4, 2.8), 'rocha', true, 1.1);
  }
}), { busca: 'estátua runa menir viking' });

// serve a todos os povos
inscrever(undefined, 'rua', 'n-fogueira', 'Fogueira', 56, [22, 14], [0, 1].map((v) => (o: Obra) => {
  const [a, b] = o.p([-2, 0, 4]);
  o.d.p(eli(a, b, 14, 6), 'terraS', true, 1.2);
  o.d.l(`M${q(a - 8)} ${q(b + 1)}l15 -6M${q(a - 7)} ${q(b - 5)}l14 7`, 'tinta', 4.4).l(`M${q(a - 8)} ${q(b + 1)}l15 -6M${q(a - 7)} ${q(b - 5)}l14 7`, 'madeira', 2.4);
  o.d.parte({ t: 'fogo', x: a, y: b - 5, r: v ? 8 : 6 });
}), { busca: 'fogo acampamento' });
