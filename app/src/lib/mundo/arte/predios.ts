// Os prédios de cidade da civilização humana medieval: o que há (nome, categoria, tamanho no chão) e o desenho de cada
// um. Medidas em pontos do mapa: casa, taverna, templo e castelo guardam a mesma escala. Os ids vão gravados nos mapas.
import { eli, pol, ret, traco, type Desenho } from './formas';
import { inscrever, x0De, type CategoriaDeCidade, type F, type OpcoesDePredio, type Porta } from './registro';
import './civ/anao';
import './civ/elfo';
import './civ/deserto';
import './civ/oriental';
import './civ/nordico';
import './civ/orc';
import './civ/ruinas';
import { ARDOSIA, KX, KY, MADEIRA, OCRE, Obra, PALHA, PEDRA, PEDRA_CLARA, REBOCO, TELHA, TIJOLO, type Material } from './obra';

export { CHAO_DO_PREDIO, CIVILIZACOES, DESENHOS_DE_PREDIO, PREDIOS, predioPorId, ehCivilizacao } from './registro';
export type { CategoriaDeCidade, Civilizacao, Porta, Predio } from './registro';

/** o que é de rua e praça e serve a todas as civilizações */
const DE_TODAS = new Set(['h-fonte', 'h-poco', 'h-praca', 'h-jardim', 'h-horta', 'h-arvore', 'h-poste', 'h-cerca', 'h-carroca', 'h-cais', 'h-ponte']);
function predio(cat: CategoriaDeCidade, id: string, nome: string, lado: number, pe: [number, number], desenhos: F[], o: OpcoesDePredio = {}) {
  inscrever(DE_TODAS.has(id) ? undefined : 'humana', cat, id, nome, lado, pe, desenhos, o);
}

// ---------- casas ----------

interface Casa {
  w: number;
  d: number;
  h: number;
  r: number;
  m?: Material;
  t?: Material;
  /** empena para a frente (sem isto, a água do telhado virada para a frente) */
  bico?: boolean;
  porta?: Porta;
  andares?: number;
  enx?: boolean;
  /** baldrame de pedra */
  base?: boolean;
  /** 0 a 1: onde fica a chaminé */
  chamine?: number;
  fumaca?: boolean;
  janelas?: number;
  flores?: boolean;
  sacada?: boolean;
  remendo?: boolean;
  x?: number;
}

/** porta com o degrau do lado por onde se entra */
function moradia(o: Obra, c: Casa) {
  const { w, d, h, r } = c;
  const m = c.m ?? REBOCO, t = c.t ?? TELHA;
  const porta = c.porta ?? 'frente';
  const andares = c.andares ?? 1;
  const x0 = c.x ?? x0De(w, d), x1 = x0 + w;
  const andar = h / andares;
  const jh = Math.min(11, andar * 0.4), jw = Math.min(8, w * 0.18);
  o.sombra(x0, x1, 0, d, h);
  o.bloco(x0, x1, 0, d, 0, h, m);
  if (c.base) {
    o.bloco(x0, x1, 0, d, 0, 6, PEDRA);
    o.pedras(x0, x1, -2, 7);
  }
  if (m === MADEIRA) for (let x = x0 + 6; x < x1 - 3; x += 7) o.linha([[x, 1, 0], [x, h - 1, 0]], 'madeiraS', 1);
  if (m === PEDRA) o.pedras(x0, x1, 2, h);
  if (m === TIJOLO) o.pedras(x0, x1, 1, h, 0, 'tijoloS');
  if (c.enx) o.enxaimel(x0, x1, andares > 1 ? andar : 2, h, 0, w > 30);
  // andares de cima: fileiras de janelas
  const n = c.janelas ?? Math.max(1, Math.floor(w / 17));
  for (let f = 1; f < andares; f++) {
    o.linha([[x0, f * andar, 0], [x1, f * andar, 0], [x1, f * andar, d]], 'madeiraS', 2.2);
    for (let i = 0; i < n; i++) {
      const x = x0 + (w * (i + 0.5)) / n;
      o.janela(x, f * andar + andar * 0.28, jw, jh);
      if (c.flores) {
        const [a, b] = o.p([x, f * andar + andar * 0.28, 0]);
        o.d.p(ret(a - jw / 2 - 1, b, jw + 2, 3), 'madeiraS', true, 0.9);
        o.d.p(eli(a - 2.5, b, 2) + eli(a + 2.5, b, 2), 'vermelho', false);
      }
    }
  }
  if (c.sacada) {
    o.bloco(x0 + w * 0.28, x0 + w * 0.72, -6, 0, andar - 2, andar + 1, MADEIRA);
    for (let x = x0 + w * 0.28; x <= x0 + w * 0.72 + 0.1; x += (w * 0.44) / 5) o.linha([[x, andar + 1, -6], [x, andar + 8, -6]], 'madeiraS', 1.2);
    o.linha([[x0 + w * 0.28, andar + 8, -6], [x0 + w * 0.72, andar + 8, -6]], 'madeiraS', 2);
  }
  // térreo
  const ph = Math.min(17, andar * 0.72), pw = Math.min(10, w * 0.24);
  const degrau = (a: number, b: number, z0: number, z1: number) => o.face([[a, 0, z0], [b, 0, z0], [b, 0, z1], [a, 0, z1]], 'pedraS', true, 1);
  if (porta === 'frente') {
    const x = x0 + w * (w > 44 ? 0.5 : 0.3);
    degrau(x - pw * 0.8, x + pw * 0.8, -5, 0);
    o.porta(x, pw, ph);
    if (w > 44) {
      o.janela(x0 + w * 0.18, andar * 0.32, jw, jh);
      o.janela(x0 + w * 0.82, andar * 0.32, jw, jh);
    } else o.janela(x0 + w * 0.72, andar * 0.32, jw, jh);
    o.janelaLado(x1, d * 0.38, andar * 0.34, 7, jh);
  } else if (porta === 'leste') {
    degrau(x1, x1 + 7, d * 0.2, d * 0.2 + 12);
    o.portaLado(x1, d * 0.28, 11, ph);
    o.janela(x0 + w * 0.3, andar * 0.32, jw, jh);
    o.janela(x0 + w * 0.7, andar * 0.32, jw, jh);
  } else if (porta === 'oeste') {
    degrau(x0 - 8, x0 + pw + 4, -5, 0);
    o.porta(x0 + pw * 0.5 + 3, pw, ph);
    // alpendre que avança para a esquerda
    o.linha([[x0 - 7, 0, -4], [x0 - 7, ph + 1, -4]], 'madeiraS', 2);
    o.face([[x0 - 9, ph + 1, -6], [x0 + pw + 7, ph + 1, -6], [x0 + pw + 5, ph + 7, 0], [x0 - 5, ph + 7, 0]], t[1]);
    o.janela(x0 + w * 0.72, andar * 0.32, jw, jh);
    o.janelaLado(x1, d * 0.38, andar * 0.34, 7, jh);
  } else {
    o.janela(x0 + w * 0.26, andar * 0.34, jw * 0.8, jh * 0.8);
    o.janela(x0 + w * 0.7, andar * 0.34, jw * 0.8, jh * 0.8);
    o.janelaLado(x1, d * 0.38, andar * 0.34, 7, jh);
  }
  if (c.bico) {
    o.telhadoBico(x0, x1, 0, d, h, r, t, m);
    if (r > 14) o.janela(x0 + w / 2, h + 1, Math.min(7, jw), Math.min(8, jh));
  } else o.telhadoFrente(x0, x1, 0, d, h, r, t, m);
  if (c.remendo) {
    o.face([[x0 + w * 0.55, h + r * 0.35, d * 0.14], [x0 + w * 0.76, h + r * 0.32, d * 0.12], [x0 + w * 0.73, h + r * 0.65, d * 0.3], [x0 + w * 0.56, h + r * 0.62, d * 0.29]], 'madeiraS', true, 1);
  }
  if (c.chamine !== undefined) o.chamine(x0 + w * c.chamine, d * 0.56, h + r * 0.55, h + r + 7, c.fumaca);
}

/** as quatro frentes de uma casa mais os lados e os fundos, para o Bairro virar cada uma para a sua rua */
function casaDe(id: string, nome: string, lado: number, base: Casa, frentes: Partial<Casa>[], busca?: string) {
  const f: F[] = frentes.map((v) => (o: Obra) => moradia(o, { ...base, ...v }));
  const n = f.length;
  for (const porta of ['leste', 'oeste', 'costas'] as const) f.push((o) => moradia(o, { ...base, ...frentes[porta === 'oeste' ? 1 % n : 0], porta }));
  predio('casas', id, nome, lado, [base.w + KX * base.d, KY * base.d + 6], f, {
    cor: true,
    busca,
    viradas: { frente: [...Array(n).keys()], leste: [n], oeste: [n + 1], costas: [n + 2] },
  });
}

casaDe('h-casebre', 'Casebre', 60, { w: 28, d: 22, h: 16, r: 14, m: MADEIRA, t: PALHA }, [
  { remendo: true },
  { bico: true, m: OCRE },
  { m: OCRE, remendo: true },
  { bico: true, r: 16 },
], 'barraco pobre');
casaDe('h-casa-pobre', 'Casa pobre', 66, { w: 34, d: 24, h: 19, r: 16, m: OCRE, t: PALHA }, [
  { chamine: 0.8 },
  { bico: true, m: REBOCO },
  { m: MADEIRA, t: MADEIRA },
  { bico: true, t: MADEIRA, m: OCRE, chamine: 0.82 },
], 'humilde choupana');
casaDe('h-casa', 'Casa comum', 78, { w: 40, d: 30, h: 25, r: 19 }, [
  { chamine: 0.82 },
  { bico: true, enx: true },
  { m: OCRE, enx: true, chamine: 0.18 },
  { bico: true, m: PEDRA, chamine: 0.82 },
], 'moradia lar');
casaDe('h-sobrado', 'Sobrado', 100, { w: 38, d: 30, h: 44, r: 20, andares: 2 }, [
  { enx: true, chamine: 0.2 },
  { bico: true, enx: true },
  { m: OCRE, flores: true, chamine: 0.8 },
  { bico: true, m: TIJOLO },
], 'casa de dois andares');
casaDe('h-casa-rica', 'Casa rica', 112, { w: 54, d: 36, h: 46, r: 24, andares: 2, base: true }, [
  { sacada: true, chamine: 0.18, flores: true },
  { bico: true, enx: true, sacada: true, chamine: 0.84 },
  { m: PEDRA_CLARA, t: ARDOSIA, flores: true, chamine: 0.82 },
  { m: OCRE, t: ARDOSIA, bico: true, sacada: true },
], 'nobre burguês');

predio('casas', 'h-geminada', 'Casas geminadas', 116, [78, 20], [0, 1].map((v) => (o: Obra) => {
  const d = 28, x = x0De(76, d);
  moradia(o, { w: 26, d, h: 30, r: 20, x: x, bico: true, m: v ? OCRE : REBOCO, enx: true, janelas: 1 });
  moradia(o, { w: 26, d, h: 34, r: 20, x: x + 25, bico: true, m: v ? PEDRA : OCRE, t: v ? TELHA : ARDOSIA, chamine: 0.75 });
  moradia(o, { w: 26, d, h: 28, r: 18, x: x + 50, bico: true, m: v ? REBOCO : TIJOLO, janelas: 1 });
}), { cor: true, busca: 'fileira conjugadas' });

predio('casas', 'h-mansao', 'Mansão', 190, [134, 40], [0, 1].map((v) => (o: Obra) => {
  const t = v ? ARDOSIA : TELHA, m = v ? PEDRA_CLARA : OCRE;
  o.chao(-78, 62, -22, 36, 'grama', 0.8).chao(-12, 8, -26, 0, 'pedraL');
  moradia(o, { x: -62, w: 78, d: 36, h: 52, r: 26, andares: 2, base: true, m, t, janelas: 5, chamine: 0.16, flores: true });
  moradia(o, { x: 16, w: 34, d: 46, h: 46, r: 26, andares: 2, base: true, bico: true, m, t, janelas: 2 });
  o.frontao(-32, -6, 24, 14, -4).colunas(-30, -8, 24, 2, -4);
  for (const x of [-66, -52, -38, 24, 38, 52]) o.moita(x, -18, 5);
  o.arvore(-70, 6, 12);
}), { cor: true, busca: 'solar palacete nobre' });

predio('casas', 'h-cortico', 'Cortiço', 134, [88, 28], [0, 1].map((v) => (o: Obra) => {
  const d = 34, x = x0De(70, d);
  moradia(o, { x, w: 42, d, h: 60, r: 18, andares: 3, m: v ? TIJOLO : OCRE, t: MADEIRA, janelas: 3, porta: 'frente', remendo: true, chamine: 0.2 });
  moradia(o, { x: x + 40, w: 30, d: d - 4, h: 50, r: 18, andares: 3, bico: true, m: v ? OCRE : MADEIRA, t: v ? TELHA : PALHA, janelas: 2 });
  // varal com roupas
  o.linha([[x - 4, 40, -6], [x + 30, 37, -6]], 'tinta', 0.9);
  for (const [k, cor] of [[4, 'branco'], [12, 'telha'], [21, 'areia']] as const) o.face([[x + k, 39.5, -6], [x + k + 6, 39, -6], [x + k + 5, 31, -6], [x + k + 1, 31.5, -6]], cor, true, 0.9);
  o.barril(x + 2, -7).caixote(x + 52, -9, 7);
}), { cor: true, busca: 'pensão pobre muitos' });

function cerca(o: Obra, x0: number, x1: number, z: number, h = 9) {
  o.linha([[x0, h * 0.7, z], [x1, h * 0.7, z]], 'madeiraS', 1.6).linha([[x0, h * 0.35, z], [x1, h * 0.35, z]], 'madeiraS', 1.4);
  const n = Math.max(1, Math.round((x1 - x0) / 9));
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    o.linha([[x, 0, z], [x, h, z]], 'tinta', 3).linha([[x, 0.5, z], [x, h - 0.5, z]], 'madeira', 1.5);
  }
}
function feno(o: Obra, x: number, z: number, r: number) {
  const [a, b] = o.p([x, 0, z]);
  o.d.p(`M${a - r} ${b}q${-r * 0.15} ${-r * 1.5} ${r} ${-r * 1.5}q${r * 1.15} 0 ${r} ${r * 1.5}z`, 'palha', true, 1.3);
  o.d.p(`M${a + r * 0.2} ${b - r * 1.45}q${r} ${r * 0.2} ${r * 0.8} ${r * 1.45}h${-r * 0.55}z`, 'palhaS', false);
}

predio('casas', 'h-fazenda', 'Casa de fazenda', 168, [128, 44], [0, 1].map((v) => (o: Obra) => {
  o.chao(-66, 60, -18, 48, 'terra', 0.6);
  // celeiro atrás à direita, casa na frente à esquerda
  moradia(o, { x: 6, w: 44, d: 36, h: 32, r: 24, bico: true, m: v ? MADEIRA : TIJOLO, t: v ? PALHA : ARDOSIA, porta: 'costas' });
  o.porta(28, 16, 22, 0, 'escuro');
  moradia(o, { x: -62, w: 46, d: 30, h: 25, r: 20, m: v ? OCRE : REBOCO, t: v ? TELHA : PALHA, enx: true, chamine: 0.22 });
  feno(o, -2, -8, 10);
  feno(o, 12, -14, 7);
  cerca(o, -66, -22, -20);
  cerca(o, 24, 62, -20);
  o.arvore(62, 8, 11);
}), { cor: true, busca: 'sítio celeiro campo' });

// ---------- comércio e ofício ----------

/** tabuleta pendurada num poste, com o desenho do ofício */
function tabuleta(o: Obra, x: number, z: number, simbolo: 'caneca' | 'pao' | 'folha' | 'cama' | 'tesoura' | 'martelo' | 'moeda', y = 24) {
  o.linha([[x, 0, z], [x, y + 8, z]], 'tinta', 3).linha([[x, 0.5, z], [x, y + 7, z]], 'madeira', 1.4);
  o.linha([[x, y + 6, z], [x + 13, y + 6, z]], 'madeiraS', 1.8);
  const [a, b] = o.p([x + 7.5, y + 4, z]);
  o.d.p(ret(a - 6.5, b, 13, 12), 'areia', true, 1.2);
  const d = o.d;
  if (simbolo === 'caneca') d.p(ret(a - 3.5, b + 3, 6, 7), 'ouroS', true, 0.9).l(`M${a + 2.5} ${b + 4.5}h2v3h-2`, 'tinta', 1).p(eli(a - 0.5, b + 3, 3.4, 1.4), 'branco', false);
  else if (simbolo === 'pao') d.p(eli(a, b + 6.5, 4.8, 3), 'madeira', true, 0.9).l(`M${a - 2} ${b + 4.5}l1 3M${a + 1} ${b + 4.5}l1 3`, 'madeiraS', 0.9);
  else if (simbolo === 'folha') d.p(`M${a - 4} ${b + 9}q0 -7 8 -7q0 7 -8 7z`, 'folha', true, 0.9).l(`M${a - 4} ${b + 10}l6 -6`, 'folhaS', 0.9);
  else if (simbolo === 'cama') d.p(ret(a - 4.5, b + 6, 9, 3), 'telha', true, 0.9).l(`M${a - 4.5} ${b + 3}v8M${a + 4.5} ${b + 7}v4`, 'tinta', 1.2);
  else if (simbolo === 'tesoura') d.l(`M${a - 3} ${b + 3}l6 6M${a + 3} ${b + 3}l-6 6`, 'tinta', 1.3).p(eli(a - 3, b + 9.3, 1.4) + eli(a + 3, b + 9.3, 1.4), undefined, true, 1);
  else if (simbolo === 'martelo') d.l(`M${a - 3} ${b + 10}l5 -5`, 'madeiraS', 1.6).p(pol(a, b + 2.5, a + 5, b + 7, a + 3, b + 9, a - 2, b + 4.5), 'pedraS', true, 0.9);
  else d.p(eli(a, b + 6, 4), 'ouro', true, 1).p(eli(a, b + 6, 1.8), 'ouroS', false);
}
/** toldo listrado sobre um balcão */
function toldo(o: Obra, x0: number, x1: number, y: number, z: number, avanco: number, cor: 'telha' | 'folha' | 'agua' | 'ouro' = 'telha') {
  const n = Math.max(3, Math.round((x1 - x0) / 7));
  const d = (x1 - x0) / n;
  for (let i = 0; i < n; i++) o.face([[x0 + i * d, y - 5, z - avanco], [x0 + (i + 1) * d, y - 5, z - avanco], [x0 + (i + 1) * d, y + 3, z], [x0 + i * d, y + 3, z]], i % 2 ? 'branco' : cor, false);
  o.face([[x0, y - 5, z - avanco], [x1, y - 5, z - avanco], [x1, y + 3, z], [x0, y + 3, z]], undefined, true, 1.2);
  for (let i = 0; i < n; i++) o.face([[x0 + i * d, y - 5, z - avanco], [x0 + (i + 1) * d, y - 5, z - avanco], [x0 + (i + 0.5) * d, y - 8, z - avanco]], i % 2 ? 'branco' : cor, true, 0.8);
}
function mercadoria(o: Obra, x0: number, x1: number, z: number, cores: ('vermelho' | 'folha' | 'ouro' | 'areia' | 'magia' | 'madeira')[]) {
  o.bloco(x0, x1, z, z + 7, 0, 9, MADEIRA).topo(x0, x1, z, z + 7, 9, 'madeira');
  const n = Math.floor((x1 - x0) / 5);
  for (let i = 0; i < n; i++) {
    const [a, b] = o.p([x0 + 3 + i * 5, 11, z + 3]);
    o.d.p(eli(a, b, 2.6, 2.2), cores[i % cores.length], true, 0.8);
  }
}

predio('comercio', 'h-taverna', 'Taverna', 116, [76, 26], [0, 1].map((v) => (o: Obra) => {
  const d = 36, x = x0De(58, d) - 4;
  moradia(o, { x, w: 58, d, h: 40, r: 26, andares: 2, enx: true, base: true, m: v ? OCRE : REBOCO, t: v ? ARDOSIA : TELHA, bico: !!v, chamine: 0.82, fumaca: true, janelas: 3 });
  o.barril(x + 4, -8).barril(x + 13, -10).barril(x + 8, -9, 4, 8);
  o.bloco(x + 40, x + 54, -12, -7, 0, 5, MADEIRA);
  tabuleta(o, x + 57, -8, 'caneca');
  o.pessoa(x + 30, -11, v ? 'folha' : 'agua');
}), { cor: true, busca: 'bar cerveja estalagem' });

predio('comercio', 'h-estalagem', 'Estalagem', 158, [116, 32], [0, 1].map((v) => (o: Obra) => {
  o.chao(-70, 62, -16, 34, 'terra', 0.55);
  moradia(o, { x: -66, w: 66, d: 36, h: 48, r: 26, andares: 2, enx: true, base: true, m: v ? OCRE : REBOCO, t: v ? ARDOSIA : TELHA, chamine: 0.18, fumaca: true, janelas: 4, flores: true });
  moradia(o, { x: 4, w: 42, d: 30, h: 26, r: 18, bico: true, m: MADEIRA, t: v ? TELHA : PALHA, porta: 'costas' });
  o.porta(25, 18, 20, 0, 'escuro');
  tabuleta(o, -2, -10, 'cama', 28);
  o.barril(-60, -8).caixote(12, -12, 8);
  feno(o, 46, -10, 8);
}), { cor: true, busca: 'hospedaria pousada viajantes' });

predio('comercio', 'h-ferraria', 'Ferraria', 108, [78, 30], [0, 1].map((v) => (o: Obra) => {
  o.chao(-44, 42, -16, 30, 'terra', 0.7);
  moradia(o, { x: -40, w: 38, d: 30, h: 28, r: 18, m: PEDRA, t: v ? ARDOSIA : TELHA, porta: 'frente', chamine: 0.8, fumaca: true });
  // o alpendre da forja
  o.bloco(2, 34, 16, 24, 0, 24, PEDRA);
  o.porta(18, 20, 18, 16, 'escuro');
  const [a, b] = o.p([18, 3, 15]);
  o.d.parte({ t: 'fogo', x: a, y: b, r: 4.5 });
  o.linha([[2, 0, -4], [2, 24, -4]], 'madeiraS', 2.6).linha([[36, 0, -4], [36, 24, -4]], 'madeiraS', 2.6);
  o.face([[0, 23, -8], [39, 23, -8], [39, 33, 22], [0, 33, 22]], v ? 'madeira' : 'telhaS');
  for (let x = 7; x < 37; x += 8) o.linha([[x, 23, -8], [x, 33, 22]], 'tinta', 0.9, 0.4);
  // bigorna
  o.bloco(14, 18, -2, 1, 0, 5, MADEIRA).bloco(10, 23, -3, 2, 5, 9, ['pedraS', 'escuro']);
  o.barril(30, -6, 4, 7).pessoa(6, -2, 'madeiraS');
  tabuleta(o, -36, -10, 'martelo');
}), { cor: true, busca: 'ferreiro forja armas' });

predio('comercio', 'h-padaria', 'Padaria', 100, [72, 26], [0, 1].map((v) => (o: Obra) => {
  moradia(o, { x: -38, w: 44, d: 32, h: 28, r: 20, m: v ? OCRE : REBOCO, bico: !!v, enx: !v });
  // o forno de barro
  o.bloco(6, 30, 6, 24, 0, 10, TIJOLO).cupula(18, 14, 13, 10, TIJOLO, 0.85);
  o.porta(16, 9, 8, 6, 'escuro');
  const [a, b] = o.p([16, 2, 5]);
  o.d.parte({ t: 'fogo', x: a, y: b, r: 2.6 });
  o.chamine(22, 16, 20, 34, true, TIJOLO);
  mercadoria(o, -32, -18, -10, ['madeira', 'areia']);
  tabuleta(o, 24, -8, 'pao', 20);
}), { cor: true, busca: 'padeiro pão forno' });

predio('comercio', 'h-armazem', 'Armazém', 132, [100, 30], [0, 1].map((v) => (o: Obra) => {
  const d = 40, x = x0De(80, d);
  o.sombra(x, x + 80, 0, d, 34);
  o.bloco(x, x + 80, 0, d, 0, 34, v ? TIJOLO : MADEIRA);
  if (v) o.pedras(x, x + 80, 2, 34, 0, 'tijoloS');
  else for (let k = x + 7; k < x + 78; k += 8) o.linha([[k, 1, 0], [k, 33, 0]], 'madeiraS', 1.1);
  for (const k of [22, 58]) {
    o.porta(x + k, 17, 24, 0, 'escuro');
    o.linha([[x + k, 0, 0], [x + k, 15, 0]], 'madeiraS', 1.6);
  }
  o.janela(x + 40, 20, 8, 8).janela(x + 72, 20, 7, 8).janelaLado(x + 80, 14, 16, 10, 9);
  o.telhadoFrente(x, x + 80, 0, d, 34, 24, v ? ARDOSIA : TELHA, MADEIRA);
  o.caixote(x + 2, -10, 9).caixote(x + 12, -8, 8).caixote(x + 6, -9, 7, 9).barril(x + 74, -8).barril(x + 66, -11);
  for (const [k, z] of [[38, -9], [45, -7], [41, -12]]) {
    const [a, b] = o.p([x + k, 0, z]);
    o.d.p(`M${a - 4} ${b}q-1 -8 3 -9l-1 -2.5h4l-1 2.5q5 1 3 9z`, 'areia', true, 1);
  }
}), { cor: true, busca: 'depósito grãos galpão' });

predio('comercio', 'h-mercado', 'Mercado coberto', 150, [116, 40], [0, 1].map((v) => (o: Obra) => {
  o.chao(-62, 50, -10, 46, 'pedraL');
  const x0 = -58, x1 = 36, d = 42;
  o.sombra(x0, x1, 0, d, 30);
  for (const x of [x0 + 2, x0 + 33, x1 - 33, x1 - 2]) o.bloco(x - 3, x + 3, d - 6, d, 0, 30, v ? PEDRA : MADEIRA);
  mercadoria(o, x0 + 8, x0 + 36, 20, ['vermelho', 'folha', 'ouro']);
  mercadoria(o, x1 - 38, x1 - 8, 16, ['areia', 'madeira', 'magia']);
  o.pessoa(x0 + 24, 6, 'agua').pessoa(x1 - 22, 2, 'folha').pessoa(-8, 8, 'magia');
  for (const x of [x0 + 2, x0 + 33, x1 - 33, x1 - 2]) o.bloco(x - 3.5, x + 3.5, -2, 4, 0, 30, v ? PEDRA : MADEIRA);
  o.piramide(x0, x1, 0, d, 30, 34, v ? ARDOSIA : TELHA, 6);
  o.bloco(-18, -2, 16, 26, 56, 66, v ? PEDRA : REBOCO).piramide(-18, -2, 16, 26, 66, 14, v ? ARDOSIA : TELHA);
  o.bandeira(-10, 80, 21, 12);
  o.caixote(x0 - 2, -12, 8).barril(x1 + 4, -6);
}), { cor: true, busca: 'feira halles' });

predio('comercio', 'h-barracas', 'Barracas', 96, [70, 24], [0, 1, 2].map((v) => (o: Obra) => {
  const cores = (['telha', 'folha', 'agua', 'ouro'] as const);
  const barraca = (x: number, z: number, cor: (typeof cores)[number], m: ('vermelho' | 'folha' | 'ouro' | 'areia' | 'magia' | 'madeira')[]) => {
    o.sombra(x, x + 26, z, z + 12, 14);
    o.linha([[x + 1, 0, z + 12], [x + 1, 24, z + 12]], 'madeiraS', 2).linha([[x + 25, 0, z + 12], [x + 25, 24, z + 12]], 'madeiraS', 2);
    o.pessoa(x + 13, z + 8, 'madeiraS');
    mercadoria(o, x + 1, x + 25, z - 1, m);
    o.linha([[x + 1, 0, z - 3], [x + 1, 19, z - 3]], 'madeiraS', 1.8).linha([[x + 25, 0, z - 3], [x + 25, 19, z - 3]], 'madeiraS', 1.8);
    toldo(o, x - 1, x + 27, 24, z + 12, 18, cor);
  };
  barraca(2, 14, cores[(v + 1) % 4], ['areia', 'madeira']);
  barraca(-36, 4, cores[v % 4], ['vermelho', 'folha', 'ouro']);
  barraca(-2, -14, cores[(v + 2) % 4], ['magia', 'ouro', 'vermelho']);
  o.caixote(-34, -12, 7).pessoa(34, -6, 'agua');
}), { cor: true, busca: 'feira tendas vendedor mercado' });

predio('comercio', 'h-estabulo', 'Estábulo', 124, [94, 28], [0, 1].map((v) => (o: Obra) => {
  const d = 32, x = x0De(76, d) - 4;
  o.chao(x - 4, x + 80, -18, 6, 'terra', 0.7);
  o.sombra(x, x + 76, 0, d, 24);
  o.bloco(x, x + 76, 0, d, 0, 22, v ? TIJOLO : MADEIRA);
  for (let i = 0; i < 4; i++) {
    const a = x + 5 + i * 18;
    o.face([[a, 0, 0], [a + 13, 0, 0], [a + 13, 18, 0], [a, 18, 0]], 'escuro');
    if (i % 2 === v % 2) {
      const [px, py] = o.p([a + 6.5, 9, 0]);
      o.d.p(`M${px - 3} ${py - 3}l2 -5l1.5 3l2 -3l1 4q2 4 0 9l-4 1q-3 -3 -2.5 -9z`, i % 3 ? 'madeira' : 'areiaS', true, 1);
    }
    o.face([[a, 0, -0.5], [a + 13, 0, -0.5], [a + 13, 8, -0.5], [a, 8, -0.5]], 'madeira', true, 1.1);
    o.linha([[a, 0, -0.5], [a + 13, 8, -0.5]], 'madeiraS', 1);
  }
  o.telhadoFrente(x, x + 76, 0, d, 22, 20, v ? ARDOSIA : PALHA, MADEIRA, 4);
  feno(o, x + 80, -4, 9);
  o.barril(x + 2, -10, 4, 7);
  cerca(o, x + 20, x + 62, -17, 8);
}), { busca: 'cavalos cocheira' });

predio('comercio', 'h-banco', 'Banco', 112, [80, 26], [0, 1].map((v) => (o: Obra) => {
  const d = 34, x = x0De(62, d), t = v ? ARDOSIA : TELHA;
  o.sombra(x, x + 62, 0, d, 40);
  o.bloco(x - 3, x + 65, -6, d, 0, 4, PEDRA_CLARA).topo(x - 3, x + 65, -6, d, 4, 'pedraL');
  o.bloco(x, x + 62, 0, d, 4, 38, v ? PEDRA_CLARA : PEDRA);
  o.porta(x + 31, 14, 24, 0, 'escuro');
  for (const k of [12, 50]) {
    o.vitral(x + k, 12, 9, 16);
    o.linha([[x + k - 4, 18, 0], [x + k + 4, 18, 0]], 'tinta', 1);
  }
  o.janelaLado(x + 62, 12, 14, 9, 14);
  o.telhadoFrente(x, x + 62, 0, d, 38, 18, t, PEDRA_CLARA, 2);
  o.colunas(x + 19, x + 43, 34, 2, -3, 5).frontao(x + 16, x + 46, 34, 17, -5);
  const [a, b] = o.p([x + 31, 41.5, -5]);
  o.d.p(eli(a, b, 4), 'ouro', true, 1.1).p(eli(a, b, 1.7), 'ouroS', false);
}), { cor: true, busca: 'cofre dinheiro moedas' });

predio('comercio', 'h-boticario', 'Boticário', 92, [62, 24], [0, 1].map((v) => (o: Obra) => {
  moradia(o, { x: -30, w: 38, d: 30, h: 40, r: 22, andares: 2, bico: true, enx: true, m: v ? OCRE : REBOCO, t: v ? TELHA : ARDOSIA, chamine: 0.8, janelas: 2 });
  for (const [x, z] of [[14, -6], [20, -4], [17, -10]]) {
    o.cilindro(x, z, 3, 0, 5, TIJOLO);
    o.moita(x, z, 3.5);
  }
  for (const x of [-26, -20, -14]) {
    const [a, b] = o.p([x, 17, -2]);
    o.d.l(traco(a, b - 3, a, b + 1), 'tinta', 0.8).p(eli(a, b + 3, 2, 3), 'folhaS', true, 0.8);
  }
  tabuleta(o, 16, -12, 'folha', 20);
}), { cor: true, busca: 'ervas poções remédio curandeiro' });

predio('comercio', 'h-alfaiate', 'Alfaiate', 94, [66, 24], [0, 1].map((v) => (o: Obra) => {
  moradia(o, { x: -34, w: 46, d: 30, h: 38, r: 20, andares: 2, m: v ? REBOCO : OCRE, t: v ? ARDOSIA : TELHA, janelas: 3, chamine: 0.2 });
  toldo(o, -12, 12, 17, 0, 9, v ? 'folha' : 'agua');
  for (const [k, cor] of [[0, 'telha'], [1, 'magia'], [2, 'agua'], [3, 'ouro']] as const) o.cilindro(-6 + k * 5, -9, 2.3, 0, 13 - k, [cor, cor]);
  tabuleta(o, 18, -8, 'tesoura', 20);
}), { cor: true, busca: 'costureiro tecidos roupa' });

function rodaDAgua(o: Obra, x: number, z: number, r: number) {
  const [a, b] = o.p([x, r - 3, z]);
  o.d.p(eli(a + 4, b - 2, r * 0.8, r), 'madeiraS', true, 2);
  o.d.p(eli(a, b, r * 0.8, r), undefined, true, 4.4).l(eli(a, b, r * 0.8, r), 'madeira', 2.6);
  let raios = '';
  for (let k = 0; k < 8; k++) {
    const t = (k * Math.PI) / 4 + 0.3;
    raios += traco(a, b, a + Math.cos(t) * r * 0.92, b + Math.sin(t) * r * 1.14);
  }
  o.d.l(raios, 'madeiraS', 2.2).p(eli(a, b, 3, 3.6), 'pedraS', true, 1.2);
}
predio('comercio', 'h-moinho-agua', "Moinho d'água", 112, [80, 30], [0, 1].map((v) => (o: Obra) => {
  o.face([[6, 0, -14], [44, 0, -14], [52, 0, 34], [14, 0, 34]], 'agua', true, 1.2);
  o.linha([[12, 0, -6], [26, 0, -6]], 'aguaL', 1.4).linha([[24, 0, 12], [40, 0, 12]], 'aguaL', 1.4);
  moradia(o, { x: -44, w: 46, d: 32, h: 32, r: 24, bico: true, base: true, m: v ? MADEIRA : PEDRA, t: v ? PALHA : TELHA, chamine: 0.2 });
  rodaDAgua(o, 18, 4, 18);
  const [a, b] = o.p([22, 0, -4]);
  o.d.parte({ t: 'ondas', x: a, y: b, l: 16 });
  o.caixote(-48, -10, 8).barril(-36, -12);
}), { cor: true, busca: 'roda água farinha' });

/** galpão aberto: esteios e telhado */
function galpao(o: Obra, x0: number, x1: number, d: number, h: number, t: Material) {
  o.sombra(x0, x1, 0, d, h);
  for (const x of [x0 + 2, (x0 + x1) / 2, x1 - 2]) o.bloco(x - 2, x + 2, d - 4, d, 0, h, MADEIRA);
  return () => {
    for (const x of [x0 + 2, x1 - 2]) o.bloco(x - 2.5, x + 2.5, 0, 4, 0, h, MADEIRA);
    o.telhadoFrente(x0, x1, 0, d, h, 16, t, MADEIRA, 4);
  };
}
predio('comercio', 'h-serraria', 'Serraria', 120, [92, 34], [0, 1].map((v) => (o: Obra) => {
  o.chao(-56, 44, -16, 34, 'areia', 0.75);
  const tampa = galpao(o, -44, 16, 30, 24, v ? PALHA : TELHA);
  o.bloco(-30, 4, 8, 16, 0, 8, MADEIRA).topo(-30, 4, 8, 16, 8, 'palha');
  const [sx, sy] = o.p([-12, 13, 8]);
  o.d.p(eli(sx, sy, 7), 'pedraL', true, 1.2).p(eli(sx, sy, 2), 'pedraS', true, 0.9);
  o.pessoa(-28, 2, 'folha');
  tampa();
  // toras empilhadas
  for (const [x, y, z] of [[22, 0, -8], [31, 0, -8], [40, 0, -8], [26.5, 7.5, -8], [35.5, 7.5, -8], [31, 15, -8]]) {
    o.bloco(x - 4, x + 4, z, z + 16, y + 1, y + 8, MADEIRA);
    const [a, b] = o.p([x, y + 4.5, z]);
    o.d.p(eli(a, b, 4.5), 'palha', true, 1.2).p(eli(a, b, 2), undefined, 'madeiraS', 0.9);
  }
  for (const k of [0, 3, 6]) o.bloco(-52, -38, -14 + k, -11 + k, 0, 3, ['palha', 'palhaS']);
}), { cor: true, busca: 'madeira lenhador toras' });

predio('comercio', 'h-curtume', 'Curtume', 116, [88, 34], [0, 1].map((v) => (o: Obra) => {
  o.chao(-52, 46, -18, 34, 'terra', 0.7);
  moradia(o, { x: -46, w: 36, d: 28, h: 24, r: 18, m: MADEIRA, t: v ? PALHA : MADEIRA, porta: 'frente', chamine: 0.8 });
  for (const [x, z, cor] of [[6, 16, 'areiaS'], [26, 8, 'madeira']] as const) {
    o.linha([[x, 0, z], [x, 24, z]], 'madeiraS', 2).linha([[x + 16, 0, z], [x + 16, 24, z]], 'madeiraS', 2).linha([[x, 23, z], [x + 16, 23, z]], 'madeiraS', 1.6);
    o.face([[x + 3, 21, z], [x + 8, 19, z], [x + 13, 21, z], [x + 12, 13, z], [x + 15, 6, z], [x + 9, 8, z], [x + 3, 5, z], [x + 5, 13, z]], cor, true, 1.1);
  }
  for (const [x, z, cor] of [[-2, -8, 'terraS'], [14, -10, 'sangue'], [30, -8, 'areiaS']] as const) {
    o.cilindro(x, z, 6.5, 0, 7, MADEIRA);
    const [a, b] = o.p([x, 7, z]);
    o.d.p(eli(a, b, 4.6, 1.4), cor, false);
  }
  o.pessoa(40, -4, 'terra');
}), { busca: 'couro peles tinas' });

// ---------- poder e saber ----------

/** escadaria rasa na frente de uma porta */
function escada(o: Obra, x0: number, x1: number, z: number, n = 3) {
  for (let i = 0; i < n; i++) {
    const zz = z - (n - i) * 3.5;
    o.bloco(x0 - (n - i) * 2.5, x1 + (n - i) * 2.5, zz, z, i * 2, i * 2 + 2, PEDRA_CLARA).topo(x0 - (n - i) * 2.5, x1 + (n - i) * 2.5, zz, z, i * 2 + 2, 'pedraL');
  }
}
/** torre quadrada com telhado de quatro águas */
function torreQuadrada(o: Obra, x: number, z: number, l: number, h: number, m: Material, t: Material, pico: number, bandeira = false) {
  o.bloco(x, x + l, z, z + l, 0, h, m);
  if (m === PEDRA) o.pedras(x, x + l, 2, h - 8, z);
  for (let y = 16; y < h - 14; y += 24) o.vitral(x + l / 2, y, 6, 11, z);
  o.bloco(x - 2, x + l + 2, z - 2, z + l + 2, h - 5, h, PEDRA_CLARA);
  o.piramide(x - 1, x + l + 1, z - 1, z + l + 1, h, pico, t);
  if (bandeira) o.bandeira(x + l / 2, h + pico, z + l / 2, 13);
}
function torreRedonda(o: Obra, x: number, z: number, r: number, h: number, m: Material, t: Material | null, pico: number, bandeira = false) {
  o.cilindro(x, z, r, 0, h, m);
  for (let y = 14; y < h - 14; y += 22) o.vitral(x - r * 0.15, y, 5, 10, z - r * 0.3);
  o.cilindro(x, z, r + 2.5, h - 6, h, PEDRA_CLARA);
  if (t) {
    o.cone(x, z, r + 2.5, h, pico, t);
    if (bandeira) o.bandeira(x, h + pico, z, 13);
  } else {
    for (let k = 0; k < 7; k++) {
      const a = Math.PI * (0.05 + (k / 6) * 0.9);
      const [px, py] = o.p([x - Math.cos(a) * (r + 1.5), h, z]);
      o.d.p(ret(px - 2.5, py - 5 + Math.sin(a) * (r * 0.3), 5, 6), k > 3 ? 'pedra' : 'pedraL', true, 1);
    }
    if (bandeira) o.bandeira(x, h, z, 14);
  }
}

predio('poder', 'h-prefeitura', 'Prefeitura', 176, [134, 40], [0, 1].map((v) => (o: Obra) => {
  const t = v ? ARDOSIA : TELHA, m = v ? OCRE : REBOCO;
  const d = 40, x = x0De(110, d);
  o.sombra(x, x + 110, 0, d, 46);
  o.bloco(x, x + 110, 0, d, 0, 44, m);
  o.bloco(x, x + 110, 0, d, 0, 18, PEDRA);
  o.pedras(x, x + 110, 0, 18);
  for (let i = 0; i < 6; i++) {
    const k = x + 10 + i * 18;
    if (i === 2 || i === 3) continue;
    o.vitral(k, 4, 9, 11).janela(k, 25, 9, 12);
  }
  o.linha([[x, 19, 0], [x + 110, 19, 0], [x + 110, 19, d]], 'madeiraS', 2.4);
  o.janelaLado(x + 110, 14, 24, 10, 12);
  o.telhadoFrente(x, x + 110, 0, d, 44, 24, t, m);
  torreQuadrada(o, x + 42, -6, 26, 76, m, t, 30, true);
  o.porta(x + 55, 15, 21, -6);
  const [a, b] = o.p([x + 55, 64, -6]);
  o.d.p(eli(a, b, 7.5), 'branco', true, 1.6).l(traco(a, b - 5, a, b, a + 3.5, b + 1.5), 'tinta', 1.3);
  escada(o, x + 45, x + 65, -6);
  o.bandeira(x + 6, 56, 2, 12).bandeira(x + 100, 56, 2, 12);
}), { cor: true, busca: 'conselho paço burgomestre' });

predio('poder', 'h-palacio', 'Palácio', 300, [236, 66], [0, 1].map((v) => (o: Obra) => {
  const t = v ? ARDOSIA : TELHA, m = v ? OCRE : PEDRA_CLARA;
  o.chao(-132, 112, -40, 64, 'pedraL');
  o.chao(-104, -40, -36, -12, 'grama').chao(28, 92, -36, -12, 'grama');
  for (const x of [-96, -74, -52, 36, 58, 80]) o.moita(x, -24, 6);
  // torres do fundo
  torreRedonda(o, -104, 50, 14, 92, m, t, 40, true);
  torreRedonda(o, 80, 50, 14, 92, m, t, 40, true);
  // corpo principal
  o.sombra(-100, 76, 12, 56, 60);
  o.bloco(-100, 76, 12, 56, 0, 58, m);
  o.bloco(-100, 76, 12, 56, 0, 6, PEDRA);
  for (let x = -90; x < 70; x += 17) {
    if (x > -40 && x < 16) continue;
    o.vitral(x, 10, 8, 15, 12).vitral(x, 34, 8, 14, 12);
  }
  o.linha([[-100, 30, 12], [76, 30, 12]], 'pedraS', 2.2);
  o.telhadoFrente(-100, 76, 12, 56, 58, 26, t, m);
  // alas que avançam
  for (const x of [-112, 66]) {
    o.sombra(x, x + 34, -6, 40, 54);
    o.bloco(x, x + 34, -6, 40, 0, 52, m).bloco(x, x + 34, -6, 40, 0, 6, PEDRA);
    for (const k of [9, 25]) o.vitral(x + k, 10, 8, 15, -6).vitral(x + k, 32, 8, 13, -6);
    o.telhadoBico(x, x + 34, -6, 40, 52, 26, t, m);
    const [a, b] = o.p([x + 17, 58, -6]);
    o.d.p(eli(a, b, 5), 'luz', true, 1.3);
  }
  // o bloco do meio, com cúpula
  o.bloco(-38, 14, 4, 40, 0, 72, m).bloco(-38, 14, 4, 40, 66, 74, PEDRA_CLARA);
  for (const x of [-27, -12, 3]) o.vitral(x, 44, 9, 18, 4);
  o.porta(-12, 20, 30, 4);
  o.cupula(-12, 20, 28, 74, t, 1.1);
  o.bandeira(-12, 110, 20, 18);
  o.colunas(-34, 10, 34, 4, 2, 6).frontao(-37, 13, 34, 16, -2);
  escada(o, -30, 6, -2, 4);
  torreRedonda(o, -116, -10, 10, 66, m, t, 28);
  torreRedonda(o, 104, -10, 10, 66, m, t, 28);
  o.pessoa(-30, -26, 'ouro').pessoa(8, -26, 'ouro');
}), { cor: true, busca: 'rei rainha corte sede do poder' });

predio('poder', 'h-quartel', 'Quartel', 148, [110, 40], [0, 1].map((v) => (o: Obra) => {
  o.chao(-70, 56, -22, 42, 'terra', 0.75);
  const d = 36;
  o.sombra(-60, 22, 8, 8 + d, 36);
  o.bloco(-60, 22, 8, 8 + d, 0, 34, PEDRA).pedras(-60, 22, 2, 30, 8);
  for (const x of [-48, -32, -6, 10]) o.janela(x, 16, 6, 11, 8);
  o.porta(-19, 14, 22, 8, 'escuro');
  if (v) o.telhadoFrente(-60, 22, 8, 8 + d, 34, 20, ARDOSIA, PEDRA);
  else o.ameias(-60, 22, 8, 8 + d, 34);
  torreRedonda(o, 34, 14, 15, 58, PEDRA, v ? TELHA : null, 28, true);
  o.bandeira(-19, 34, 8, 14);
  // boneco de treino e armas
  o.linha([[-44, 0, -10], [-44, 16, -10]], 'madeiraS', 2.4).linha([[-51, 12, -10], [-37, 12, -10]], 'madeiraS', 2);
  const [a, b] = o.p([-44, 19, -10]);
  o.d.p(eli(a, b, 3.6), 'palha', true, 1.2);
  for (const x of [4, 9, 14]) o.linha([[x, 0, -6], [x, 17, -6]], 'madeiraS', 1.4).face([[x - 2, 17, -6], [x, 22, -6], [x + 2, 17, -6]], 'pedraL', true, 0.8);
  o.pessoa(-30, -8, 'telha').pessoa(-20, -12, 'telha').pessoa(26, -10, 'telha');
}), { cor: true, busca: 'soldados guarda milícia caserna' });

predio('poder', 'h-prisao', 'Prisão', 124, [88, 34], [0, 1].map((v) => (o: Obra) => {
  const d = 36, x = x0De(66, d);
  o.sombra(x, x + 66, 0, d, 38);
  o.bloco(x, x + 66, 0, d, 0, 36, v ? PEDRA : ['pedraS', 'escuro']).pedras(x, x + 66, 2, 36, 0, v ? 'pedraS' : 'escuro');
  o.porta(x + 33, 14, 22, 0, 'escuro');
  for (const k of [-4, 0, 4]) o.linha([[x + 33 + k, 0, 0], [x + 33 + k, 19, 0]], 'pedraS', 1.2);
  for (const k of [11, 55]) for (const y of [8, 22]) {
    o.face([[x + k - 4, y, 0], [x + k + 4, y, 0], [x + k + 4, y + 8, 0], [x + k - 4, y + 8, 0]], 'escuro');
    for (const q of [-1.5, 1.5]) o.linha([[x + k + q, y, 0], [x + k + q, y + 8, 0]], 'pedraL', 1);
  }
  o.janelaLado(x + 66, 12, 18, 8, 9);
  o.ameias(x, x + 66, 0, d, 36);
  torreRedonda(o, x + 4, d - 4, 9, 54, PEDRA, v ? ARDOSIA : null, 18);
  cerca(o, x - 2, x + 18, -10, 7);
  o.pessoa(x + 48, -8, 'ardosia');
}), { busca: 'cadeia masmorra cela' });

predio('poder', 'h-tribunal', 'Tribunal', 140, [104, 34], [0, 1].map((v) => (o: Obra) => {
  const d = 40, x = x0De(84, d), m = v ? OCRE : PEDRA_CLARA, t = v ? ARDOSIA : TELHA;
  o.sombra(x, x + 84, 0, d, 46);
  o.bloco(x, x + 84, 8, d, 0, 42, m);
  for (const k of [10, 74]) o.vitral(x + k, 14, 9, 20, 8);
  o.janelaLado(x + 84, 18, 14, 10, 18);
  o.porta(x + 42, 16, 26, 8);
  o.telhadoFrente(x, x + 84, 8, d, 42, 20, t, m);
  o.bloco(x + 14, x + 70, -8, 10, 36, 42, PEDRA_CLARA);
  o.colunas(x + 17, x + 67, 36, 4, -5, 6).frontao(x + 14, x + 70, 42, 24, -8);
  const [a, b] = o.p([x + 42, 53, -8]);
  o.d.l(traco(a, b - 6, a, b + 7) + traco(a - 8, b - 3, a + 8, b - 3), 'tinta', 1.5).p(`M${a - 12} ${b + 2}h8l-4 4z` + `M${a + 4} ${b + 2}h8l-4 4z`, 'ouro', true, 0.9).l(traco(a - 8, b - 3, a - 8, b + 2) + traco(a + 8, b - 3, a + 8, b + 2), 'tinta', 0.8);
  escada(o, x + 18, x + 66, -8, 3);
}), { cor: true, busca: 'juiz justiça corte lei' });

predio('poder', 'h-academia', 'Academia', 188, [120, 40], [0, 1].map((v) => (o: Obra) => {
  const t = v ? TELHA : ARDOSIA;
  o.chao(-70, 50, -16, 44, 'pedraL', 0.9);
  torreRedonda(o, 36, 34, 17, 96, PEDRA, t, 44, true);
  moradia(o, { x: -62, w: 80, d: 36, h: 46, r: 28, andares: 2, base: true, m: v ? OCRE : PEDRA, t, janelas: 5 });
  o.frontao(-34, -10, 24, 14, -3).colunas(-32, -12, 24, 2, -3);
  o.cupula(-22, 20, 15, 70, t, 1);
  const [a, b] = o.p([36, 74, 17]);
  o.d.p(eli(a, b, 6), 'luz', true, 1.6);
  o.arvore(-68, 0, 11).pessoa(-6, -10, 'magia').pessoa(6, -8, 'agua');
}), { cor: true, busca: 'escola universidade magia estudo' });

predio('poder', 'h-biblioteca', 'Biblioteca', 150, [112, 36], [0, 1].map((v) => (o: Obra) => {
  const d = 42, x = x0De(90, d), m = v ? TIJOLO : PEDRA_CLARA, t = v ? TELHA : ARDOSIA;
  o.sombra(x, x + 90, 0, d, 52);
  o.bloco(x, x + 90, 0, d, 0, 50, m);
  o.bloco(x, x + 90, 0, d, 0, 6, PEDRA);
  for (const k of [11, 27, 63, 79]) {
    o.vitral(x + k, 10, 9, 32);
    o.linha([[x + k, 10, 0], [x + k, 41, 0]], 'tinta', 0.9).linha([[x + k - 4.5, 24, 0], [x + k + 4.5, 24, 0]], 'tinta', 0.9);
  }
  for (let k = 0; k <= 90; k += 18) if (k !== 36 && k !== 54) o.bloco(x + k - 2.5, x + k + 2.5, -5, 0, 0, 40, PEDRA_CLARA);
  o.porta(x + 45, 16, 24);
  o.janelaLado(x + 90, 16, 14, 11, 26);
  o.telhadoFrente(x, x + 90, 0, d, 50, 26, t, m);
  o.bloco(x + 30, x + 60, -4, 10, 46, 62, m).telhadoBico(x + 30, x + 60, -4, 20, 62, 18, t, m);
  const [a, b] = o.p([x + 45, 56, -4]);
  o.d.p(pol(a - 9, b - 4, a, b - 1, a + 9, b - 4, a + 9, b + 5, a, b + 8, a - 9, b + 5), 'branco', true, 1.2).l(traco(a, b - 1, a, b + 8), 'tinta', 1);
  escada(o, x + 36, x + 54, 0, 2);
}), { cor: true, busca: 'livros arquivo saber' });

predio('poder', 'h-guilda', 'Guilda', 140, [100, 36], [0, 1].map((v) => (o: Obra) => {
  const t = v ? ARDOSIA : TELHA;
  moradia(o, { x: -46, w: 68, d: 42, h: 46, r: 34, andares: 2, bico: true, enx: true, base: true, m: v ? OCRE : REBOCO, t, janelas: 4 });
  // estandartes na fachada
  for (const x of [-38, 10]) {
    o.face([[x, 42, -2], [x + 9, 42, -2], [x + 9, 20, -2], [x + 4.5, 24, -2], [x, 20, -2]], 'telha', true, 1.3);
    const [a, b] = o.p([x + 4.5, 34, -2]);
    o.d.p(eli(a, b, 2.8), 'ouro', true, 0.9);
  }
  o.bandeira(-12, 80, 0, 16);
  tabuleta(o, 28, -10, 'moeda', 24);
  o.caixote(-52, -10, 8).barril(-42, -12);
}), { cor: true, busca: 'corporação mercadores artesãos aventureiros' });

predio('poder', 'h-arena', 'Arena', 280, [220, 96], [0, 1].map((v) => (o: Obra) => {
  const m = v ? OCRE : PEDRA_CLARA, H = 42;
  const [cx, cy] = [0, o.g - 52];
  const anel = (rx: number, ry: number, sobe: number) => eli(cx, cy - sobe, rx, ry);
  const d = o.d;
  d.p(eli(cx + 12, cy + 8, 114, 52), 'sombra', false);
  // a parede de fora: do chão até o alto
  d.p(`M${cx - 110} ${cy - H}V${cy}A110 50 0 0 0 ${cx + 110} ${cy}V${cy - H}z`, m[0], true, 1.8);
  d.p(`M${cx + 30} ${cy - H + 48}V${cy + 48}A110 50 0 0 0 ${cx + 110} ${cy}V${cy - H}A110 50 0 0 1 ${cx + 30} ${cy - H + 48}z`, m[1], false);
  for (const sobe of [0, 20]) {
    for (let k = -9; k <= 9; k++) {
      const x = cx + k * 11.4;
      const y = cy + 50 * Math.sqrt(Math.max(0, 1 - ((x - cx) / 110) ** 2)) - sobe - 2;
      const l = 7 * Math.sqrt(Math.max(0.15, 1 - ((x - cx) / 116) ** 2));
      d.p(`M${x - l / 2} ${y}v-9a${l / 2} ${l / 2} 0 0 1 ${l} 0v9z`, 'escuro', true, 1);
    }
  }
  d.l(`M${cx - 110} ${cy - 20}A110 50 0 0 0 ${cx + 110} ${cy - 20}`, 'tinta', 1.8);
  // a arquibancada e a areia
  d.p(anel(110, 50, H), m[0], true, 1.8);
  d.p(anel(94, 42, H - 1), 'pedraS', true, 1.2);
  for (const [rx, ry] of [[84, 37], [73, 31], [62, 26]]) d.l(anel(rx, ry, H - 3), 'pedraL', 2);
  d.p(anel(54, 22, H - 8), 'areia', true, 2);
  for (let k = 0; k < 40; k++) {
    const a = (k * 2.39) % (Math.PI * 2), f = 0.66 + ((k * 7) % 5) * 0.07;
    d.p(eli(cx + Math.cos(a) * 92 * f, cy - H + 3 + Math.sin(a) * 40 * f, 2), (['telha', 'agua', 'folha', 'branco'] as const)[k % 4], false);
  }
  o.pessoa(-14, 100, 'telha').pessoa(14, 104, 'agua');
  for (const [x, y] of [[-110, -H], [110, -H], [-55, -H - 43], [55, -H - 43]]) {
    const b = cy + y;
    d.l(traco(cx + x, b, cx + x, b - 18), 'tinta', 1.8).parte({ t: 'bandeira', x: cx + x, y: b - 18, l: 13 });
  }
  // o portão principal
  d.p(`M${cx - 16} ${cy + 55}v-36a16 16 0 0 1 32 0v36z`, m[0], true, 1.8).p(`M${cx - 10} ${cy + 55}v-28a10 10 0 0 1 20 0v28z`, 'escuro', true, 1.4);
}), { cor: true, busca: 'coliseu luta gladiadores torneio' });

predio('poder', 'h-teatro', 'Teatro', 150, [112, 56], [0, 1].map((v) => (o: Obra) => {
  o.sombra(-44, 40, 4, 56, 40);
  o.cilindro(-2, 30, 50, 0, 44, v ? OCRE : REBOCO);
  const [a, b] = o.p([-2, 0, 30]);
  let madeira = '';
  for (let k = -4; k <= 4; k++) {
    const x = a + k * 11, y = b + 15 * Math.sqrt(Math.max(0, 1 - (k / 4.6) ** 2));
    madeira += traco(x, y, x, y - 44);
    o.d.p(ret(x - 3, y - 34, 6, 8), 'luz', true, 1);
  }
  o.d.l(madeira, 'madeiraS', 2).l(`M${a - 50} ${b - 22}a50 15 0 0 0 100 0`, 'madeiraS', 2.4);
  // o telhado em anel, com o pátio aberto no meio
  const [c, e] = o.p([-2, 44, 30]);
  o.d.p(eli(c, e, 55, 20), v ? 'palha' : 'telha', true, 1.8).p(eli(c, e - 7, 34, 11), v ? 'palhaS' : 'telhaS', true, 1.4).p(eli(c, e - 5, 26, 8), 'areia', true, 1.2);
  o.bloco(-16, 14, 30, 42, 46, 66, OCRE).telhadoBico(-16, 14, 30, 42, 66, 16, v ? TELHA : ARDOSIA, OCRE);
  o.bandeira(-1, 82, 30, 15);
  o.porta(-2, 17, 24, -18);
  for (const x of [-24, 20]) o.face([[x - 5, 26, -16], [x + 5, 26, -16], [x + 5, 8, -16], [x - 5, 8, -16]], 'telha', true, 1.2);
}), { cor: true, busca: 'palco ópera atores' });

predio('poder', 'h-banhos', 'Casa de banhos', 150, [116, 40], [0, 1].map((v) => (o: Obra) => {
  const m = v ? OCRE : PEDRA_CLARA, t = v ? TELHA : ARDOSIA;
  const d = 40, x = x0De(94, d);
  o.sombra(x, x + 94, 0, d, 30);
  o.bloco(x, x + 94, 0, d, 0, 28, m);
  o.bloco(x - 2, x + 96, -2, d + 2, 28, 33, PEDRA_CLARA).topo(x - 2, x + 96, -2, d + 2, 33, 'pedra');
  for (const k of [12, 28, 66, 82]) o.vitral(x + k, 7, 9, 16, 0, 'aguaL');
  o.cupula(x + 20, 22, 18, 33, t, 0.9).cupula(x + 74, 22, 18, 33, t, 0.9).cupula(x + 47, 20, 25, 33, t, 1);
  o.bloco(x + 34, x + 60, -8, 0, 0, 34, m).frontao(x + 34, x + 60, 34, 13, -8, 2).porta(x + 47, 14, 24, -8, 'escuro');
  o.d.parte({ t: 'fumaca', x: o.p([x + 20, 54, 22])[0], y: o.p([x + 20, 54, 22])[1] });
  o.d.parte({ t: 'fumaca', x: o.p([x + 74, 54, 22])[0], y: o.p([x + 74, 54, 22])[1] });
  o.pessoa(x + 66, -10, 'branco');
}), { cor: true, busca: 'termas sauna' });

// ---------- fé e morte ----------

/** o emblema do templo: um sol, sem religião de livro nenhum */
function sol(o: Obra, x: number, y: number, z: number, r: number) {
  const [a, b] = o.p([x, y, z]);
  let raios = '';
  for (let k = 0; k < 8; k++) {
    const t = (k * Math.PI) / 4;
    raios += traco(a + Math.cos(t) * r * 0.9, b + Math.sin(t) * r * 0.9, a + Math.cos(t) * r * 1.7, b + Math.sin(t) * r * 1.7);
  }
  o.d.l(raios, 'ouroS', Math.max(1.2, r * 0.3)).p(eli(a, b, r), 'ouro', true, 1.2);
}

predio('fe', 'h-capela', 'Capela', 108, [60, 28], [0, 1].map((v) => (o: Obra) => {
  const d = 46, x = x0De(36, d), m = v ? PEDRA_CLARA : REBOCO, t = v ? TELHA : ARDOSIA;
  o.sombra(x, x + 36, 0, d, 34);
  o.bloco(x, x + 36, 0, d, 0, 30, m);
  if (v) o.pedras(x, x + 36, 2, 30);
  o.porta(x + 18, 12, 19);
  for (const z of [10, 28]) o.janelaLado(x + 36, z, 9, 7, 13);
  o.telhadoBico(x, x + 36, 0, d, 30, 24, t, m);
  const [a, b] = o.p([x + 18, 37, 0]);
  o.d.p(eli(a, b, 4.6), 'luz', true, 1.3);
  o.bloco(x + 12, x + 24, 6, 18, 48, 62, m).porta(x + 18, 5, 8, 6, 'escuro');
  o.porta(x + 18, 5, 0, 6);
  const [p1, p2] = o.p([x + 18, 56, 6]);
  o.d.p(eli(p1, p2, 2.6, 3), 'ouro', true, 0.9);
  o.piramide(x + 11, x + 25, 5, 19, 62, 20, t, 2);
  sol(o, x + 18, 87, 12, 3);
  o.moita(x - 7, -2, 5).moita(x + 44, -2, 5);
}), { cor: true, busca: 'igreja templo pequeno oração' });

predio('fe', 'h-catedral', 'Catedral', 290, [152, 78], [0, 1].map((v) => (o: Obra) => {
  const m = v ? OCRE : PEDRA_CLARA, t = v ? TELHA : ARDOSIA;
  o.chao(-90, 70, -30, 96, 'pedraL', 0.9);
  o.sombra(-52, 36, 8, 120, 80);
  // nave principal
  o.bloco(-44, 28, 14, 118, 0, 76, m);
  for (let z = 58; z < 108; z += 20) o.janelaLado(28, z, 26, 10, 30);
  o.telhadoBico(-44, 28, 14, 118, 76, 44, t, m);
  // braços do cruzeiro
  o.bloco(28, 62, 66, 100, 0, 58, m);
  o.vitral(45, 14, 14, 32, 66);
  o.telhadoBico(28, 62, 66, 100, 58, 30, t, m);
  // contrafortes
  for (let z = 24; z < 70; z += 20) o.bloco(28, 36, z, z + 7, 0, 46, PEDRA).face([[28, 62, z], [36, 46, z], [28, 46, z]], 'pedra');
  // torres da frente
  for (const x of [-66, 24]) {
    o.sombra(x, x + 36, -8, 28, 110);
    o.bloco(x, x + 36, -8, 26, 0, 112, m).pedras(x, x + 36, 4, 24, -8);
    o.bloco(x - 2, x + 38, -10, 28, 66, 71, PEDRA_CLARA);
    for (const k of [10, 26]) o.vitral(x + k, 78, 9, 24, -8, 'escuro').vitral(x + k, 28, 8, 26, -8);
    o.bloco(x - 2, x + 38, -10, 28, 112, 118, PEDRA_CLARA);
    o.piramide(x + 2, x + 34, -6, 24, 118, 62, t, 1);
    for (const [k, z] of [[-1, -9], [32, -9], [32, 22]]) o.bloco(x + k, x + k + 5, z, z + 5, 118, 128, PEDRA_CLARA).piramide(x + k, x + k + 5, z, z + 5, 128, 12, t, 1);
    sol(o, x + 18, 184, 9, 4);
  }
  // fachada do meio
  o.bloco(-30, 24, 0, 16, 0, 76, m);
  o.frontao(-30, 24, 76, 44, 0, 2);
  const [a, b] = o.p([-3, 62, 0]);
  o.d.p(eli(a, b, 16), 'pedra', true, 1.8).p(eli(a, b, 12.5), 'luz', true, 1.4);
  let petalas = '';
  for (let k = 0; k < 8; k++) {
    const an = (k * Math.PI) / 4;
    petalas += traco(a, b, a + Math.cos(an) * 12.5, b + Math.sin(an) * 12.5);
  }
  o.d.l(petalas, 'tinta', 1.1).p(eli(a, b, 4), 'ouro', true, 1);
  sol(o, -3, 104, 0, 5);
  o.vitral(-3, 0, 30, 36, 0, 'pedra').porta(-3, 22, 30, -1);
  o.linha([[-3, 0, -1], [-3, 26, -1]], 'tinta', 1.2);
  o.vitral(-22, 0, 10, 20, 0, 'escuro').vitral(16, 0, 10, 20, 0, 'escuro');
  escada(o, -26, 20, -2, 3);
  o.pessoa(-20, -22, 'magia').pessoa(2, -26, 'folha');
}), { cor: true, busca: 'igreja grande templo maior' });

predio('fe', 'h-mosteiro', 'Mosteiro', 220, [172, 90], [0, 1].map((v) => (o: Obra) => {
  const m = v ? OCRE : PEDRA_CLARA, t = v ? ARDOSIA : TELHA;
  o.chao(-90, 56, -10, 100, 'pedraL', 0.9);
  // ala do fundo com a torre
  torreQuadrada(o, 34, 84, 26, 88, m, t, 30);
  sol(o, 47, 122, 97, 3.5);
  const fundo = 70;
  o.bloco(-80, 34, fundo, fundo + 26, 0, 40, m);
  for (let x = -68; x < 30; x += 16) o.vitral(x, 8, 8, 20, fundo, 'escuro');
  o.telhadoFrente(-80, 34, fundo, fundo + 26, 40, 22, t, m);
  // o pátio com o jardim
  o.chao(-56, 22, 10, fundo, 'grama');
  o.linha([[-17, 0, 10], [-17, 0, fundo]], 'areia', 7).linha([[-56, 0, 40], [22, 0, 40]], 'areia', 7);
  o.cilindro(-17, 40, 9, 0, 5, PEDRA);
  const [a, b] = o.p([-17, 5, 40]);
  o.d.p(eli(a, b, 6.5, 2), 'agua', false);
  o.moita(-42, 52, 5).moita(6, 56, 5).moita(-40, 24, 5).moita(4, 24, 5);
  // alas dos lados
  for (const x of [-82, 24]) {
    o.sombra(x, x + 24, 4, fundo, 34);
    o.bloco(x, x + 24, 4, fundo + 8, 0, 34, m);
    for (let z = 18; z < fundo - 8; z += 18) o.janelaLado(x + 24, z, 10, 7, 13);
    o.vitral(x + 12, 8, 9, 18, 4);
    o.telhadoBico(x, x + 24, 4, fundo + 8, 34, 20, t, m);
  }
  // muro da frente com o portal
  o.bloco(-58, -30, 4, 12, 0, 20, m).bloco(-4, 24, 4, 12, 0, 20, m);
  o.bloco(-32, -2, 2, 12, 0, 30, m).porta(-17, 16, 24, 2, 'escuro').telhadoBico(-32, -2, 2, 12, 30, 14, t, m);
  o.pessoa(-24, 26, 'madeiraS').pessoa(2, 34, 'madeiraS');
}), { cor: true, busca: 'abadia monges claustro convento' });

predio('fe', 'h-santuario', 'Santuário', 80, [44, 24], [0, 1].map((v) => (o: Obra) => {
  o.sombra(-20, 12, 0, 24, 26);
  o.bloco(-22, 16, -4, 26, 0, 5, PEDRA).topo(-22, 16, -4, 26, 5, 'pedraL');
  for (const [x, z] of [[-18, 20], [8, 20]]) o.bloco(x, x + 4, z, z + 4, 5, 28, PEDRA_CLARA);
  o.bloco(-9, 1, 6, 14, 5, 14, PEDRA);
  if (v) sol(o, -4, 21, 8, 4);
  else {
    const [a, b] = o.p([-4, 16, 8]);
    o.d.parte({ t: 'fogo', x: a, y: b, r: 3.4 });
  }
  for (const [x, z] of [[-18, 0], [8, 0]]) o.bloco(x, x + 4, z, z + 4, 5, 28, PEDRA_CLARA);
  o.bloco(-21, 15, -3, 27, 28, 33, PEDRA_CLARA);
  if (v) o.cupula(-3, 12, 17, 33, ARDOSIA, 0.85);
  else o.piramide(-21, 15, -3, 27, 33, 18, TELHA);
  o.moita(-28, -2, 4).moita(24, 0, 4);
}), { cor: true, busca: 'altar oratório deus' });

predio('fe', 'h-cripta', 'Cripta', 80, [50, 30], [0, 1].map((v) => (o: Obra) => {
  o.chao(-30, 24, -14, 30, 'terra', 0.6);
  o.sombra(-22, 14, 2, 30, 24);
  o.bloco(-22, 14, 2, 30, 0, 20, v ? PEDRA : ['pedraS', 'escuro']).pedras(-22, 14, 1, 20, 2);
  o.telhadoBico(-22, 14, 2, 30, 20, 16, v ? ARDOSIA : ['pedra', 'pedraS'], PEDRA);
  o.vitral(-4, 0, 16, 19, 2, 'escuro');
  for (const k of [3, 7]) o.linha([[-11, k, 2], [3, k, 2]], 'pedraS', 1);
  const [a, b] = o.p([-4, 27, 2]);
  o.d.p(eli(a, b, 4, 3.6), 'osso', true, 1).p(eli(a - 1.5, b, 1) + eli(a + 1.5, b, 1), 'escuro', false);
  for (const [x, z] of [[-28, -8], [20, -4], [26, 6]]) {
    const [p, q] = o.p([x, 0, z]);
    o.d.p(`M${p - 3.5} ${q}v-7a3.5 3.5 0 0 1 7 0v7z`, 'pedraL', true, 1.1);
  }
}), { busca: 'túmulo mortos catacumba' });

predio('fe', 'h-mausoleu', 'Mausoléu', 104, [66, 30], [0, 1].map((v) => (o: Obra) => {
  const t = v ? ARDOSIA : TELHA, d = 34, x = x0De(44, d);
  o.sombra(x, x + 44, 0, d, 38);
  o.bloco(x - 4, x + 48, -6, d + 2, 0, 5, PEDRA).topo(x - 4, x + 48, -6, d + 2, 5, 'pedraL');
  o.bloco(x, x + 44, 2, d, 5, 34, PEDRA_CLARA);
  o.vitral(x + 22, 5, 14, 23, 2, 'escuro');
  o.bloco(x - 2, x + 46, 0, d + 2, 34, 39, PEDRA_CLARA).topo(x - 2, x + 46, 0, d + 2, 39, 'pedra');
  o.cupula(x + 22, d / 2 + 1, 18, 39, t, 1.05);
  o.colunas(x + 5, x + 39, 34, 4, 0, 4);
  o.frontao(x + 2, x + 42, 39, 11, -2, 1);
  o.moita(x - 8, -8, 4).moita(x + 56, -4, 4);
}), { cor: true, busca: 'túmulo nobre morte jazigo' });

// ---------- defesa ----------

/** um pano de muralha com o caminho de cima e os merlões */
function pano(o: Obra, x0: number, x1: number, z0: number, z1: number, h: number) {
  o.sombra(x0, x1, z0, z1, h);
  o.bloco(x0, x1, z0, z1, 0, h, PEDRA).pedras(x0, x1, 2, h, z0);
  o.topo(x0, x1, z0, z1, h, 'pedraS');
  o.ameias(x0, x1, z0, z1, h);
}
function torreDeMuro(o: Obra, x: number, z: number, r: number, h: number, t: Material | null, bandeira = false) {
  torreRedonda(o, x, z, r, h, PEDRA, t, r * 1.8, bandeira);
}

predio('defesa', 'h-muro', 'Muro reto', 96, [78, 14], [0, 1].map((v) => (o: Obra) => {
  pano(o, -40, 34, 0, 14, 28);
  if (v) o.porta(-4, 8, 12, 0, 'escuro');
}), { busca: 'muralha parede' });
predio('defesa', 'h-muro-canto', 'Canto de muro', 110, [80, 40], [(o: Obra) => {
  pano(o, -36, -22, 8, 52, 28);
  pano(o, -36, 26, 0, 14, 28);
  torreDeMuro(o, -29, 7, 13, 42, null);
}, (o: Obra) => {
  pano(o, -26, 26, 0, 14, 28);
  pano(o, 16, 30, 8, 52, 28);
  torreDeMuro(o, 23, 7, 13, 42, null);
}], { busca: 'muralha esquina' });
predio('defesa', 'h-torre-muro', 'Torre de muro', 96, [38, 18], [
  (o: Obra) => torreDeMuro(o, -1, 6, 16, 46, null),
  (o: Obra) => torreDeMuro(o, -1, 6, 16, 46, TELHA),
  (o: Obra) => torreDeMuro(o, -1, 6, 16, 46, ARDOSIA, true),
], { cor: true, busca: 'muralha vigia' });
predio('defesa', 'h-portao', 'Portão da muralha', 130, [96, 20], [0, 1].map((v) => (o: Obra) => {
  o.sombra(-44, 38, 0, 18, 46);
  o.bloco(-28, 22, 4, 16, 0, 40, PEDRA).pedras(-28, 22, 26, 40, 4);
  o.vitral(-3, 0, 28, 31, 4, 'escuro');
  if (v) for (let x = -14; x <= 8; x += 5.5) o.linha([[x, 1, 4], [x, 27, 4]], 'madeira', 2);
  else {
    o.linha([[-13, 26, 4], [7, 26, 4]], 'pedraS', 1.2);
    for (let x = -11; x <= 6; x += 5.5) o.linha([[x, 19, 4], [x, 30, 4]], 'pedraS', 1.6);
  }
  o.ameias(-28, 22, 4, 16, 40);
  torreDeMuro(o, -34, 8, 14, 56, v ? TELHA : null, !v);
  torreDeMuro(o, 28, 8, 14, 56, v ? TELHA : null, !v);
}), { cor: true, busca: 'entrada muralha' });
predio('defesa', 'h-ponte-levadica', 'Ponte levadiça', 130, [96, 46], [0, 1].map((v) => (o: Obra) => {
  o.face([[-56, 0, -40], [44, 0, -40], [52, 0, -12], [-48, 0, -12]], 'agua', true, 1.4);
  o.linha([[-44, 0, -28], [-24, 0, -28]], 'aguaL', 1.4).linha([[14, 0, -20], [34, 0, -20]], 'aguaL', 1.4);
  o.bloco(-24, 18, 4, 16, 0, 40, PEDRA).vitral(-3, 0, 26, 29, 4, 'escuro');
  o.ameias(-24, 18, 4, 16, 40);
  torreDeMuro(o, -30, 8, 13, 56, v ? ARDOSIA : TELHA, true);
  torreDeMuro(o, 24, 8, 13, 56, v ? ARDOSIA : TELHA);
  // o tabuleiro abaixado e as correntes
  o.face([[-16, 1, -44], [10, 1, -44], [10, 1, 4], [-16, 1, 4]], 'madeira', true, 1.8);
  for (let z = -38; z < 2; z += 7) o.linha([[-16, 1, z], [10, 1, z]], 'madeiraS', 1.1);
  o.linha([[-15, 1, -40], [-15, 30, 4]], 'tinta', 1.4).linha([[9, 1, -40], [9, 30, 4]], 'tinta', 1.4);
}), { cor: true, busca: 'fosso castelo entrada' });
function estaca(o: Obra, x: number, z: number, h: number) {
  o.bloco(x - 3, x + 3, z, z + 5, 0, h, MADEIRA);
  o.face([[x - 3, h, z], [x, h + 7, z + 2], [x + 3, h, z]], 'palha', true, 1.2);
  o.face([[x + 3, h, z], [x, h + 7, z + 2], [x + 3, h, z + 5]], 'madeiraS', true, 1.2);
}
predio('defesa', 'h-palicada', 'Paliçada', 100, [76, 10], [0, 1].map((v) => (o: Obra) => {
  o.sombra(-40, 34, 0, 6, 26);
  for (let i = 0; i < 11; i++) estaca(o, -36 + i * 6.8, 0, 22 + ((i * 5 + v * 3) % 7));
  o.linha([[-40, 8, -1], [34, 8, -1]], 'madeiraS', 2.4);
  if (v) o.porta(-3, 16, 20, -2, 'escuro');
}), { busca: 'estacas madeira cerca defesa' });
predio('defesa', 'h-torre', 'Torre', 150, [44, 22], [0, 1, 2].map((v) => (o: Obra) => {
  torreRedonda(o, -2, 8, 19, 88, v === 2 ? OCRE : PEDRA, v === 1 ? null : v ? ARDOSIA : TELHA, 40, true);
  o.porta(-6, 11, 16, -4);
}), { cor: true, busca: 'vigia mago' });
predio('defesa', 'h-castelo', 'Castelo', 280, [212, 96], [0, 1].map((v) => (o: Obra) => {
  const t = v ? ARDOSIA : TELHA;
  o.chao(-106, 82, -12, 112, 'terra', 0.5);
  // fundo: muro e torres
  pano(o, -92, 52, 92, 104, 34);
  torreRedonda(o, -92, 98, 15, 62, PEDRA, t, 30, true);
  torreRedonda(o, 56, 98, 15, 62, PEDRA, t, 30, true);
  pano(o, -100, -88, 8, 94, 34);
  // a torre de menagem
  o.sombra(-50, 16, 40, 82, 92);
  o.bloco(-46, 12, 44, 80, 0, 88, PEDRA_CLARA).pedras(-46, 12, 8, 84, 44);
  for (const x of [-32, -16, 0]) o.vitral(x, 56, 7, 15, 44).vitral(x, 26, 7, 13, 44);
  o.ameias(-46, 12, 44, 80, 88, PEDRA_CLARA, 7, 7);
  torreRedonda(o, -46, 46, 11, 108, PEDRA_CLARA, t, 30);
  torreRedonda(o, 16, 56, 11, 116, PEDRA_CLARA, t, 34, true);
  o.telhadoFrente(-38, 6, 50, 76, 92, 24, t, PEDRA_CLARA);
  o.bandeira(-17, 116, 62, 18);
  moradia(o, { x: 22, w: 30, d: 28, h: 28, r: 18, m: OCRE, t, porta: 'costas' });
  pano(o, 52, 64, 8, 94, 34);
  // frente: muro, torres e portão
  pano(o, -92, -34, 0, 14, 34);
  pano(o, -2, 56, 0, 14, 34);
  o.bloco(-34, -2, 2, 14, 0, 48, PEDRA).vitral(-18, 0, 24, 31, 2, 'escuro');
  for (let x = -26; x <= -10; x += 5.3) o.linha([[x, 1, 2], [x, 27, 2]], 'madeira', 1.8);
  o.ameias(-34, -2, 2, 14, 48);
  torreRedonda(o, -38, 6, 12, 60, PEDRA, t, 26);
  torreRedonda(o, 2, 6, 12, 60, PEDRA, t, 26);
  torreRedonda(o, -94, 8, 17, 58, PEDRA, t, 34, true);
  torreRedonda(o, 60, 8, 17, 58, PEDRA, t, 34, true);
}), { cor: true, busca: 'fortaleza rei nobre' });

// ---------- rua e praça ----------

function chafariz(o: Obra, x: number, z: number, r: number) {
  const [a, b] = o.p([x, 0, z]);
  o.d.p(eli(a + 4, b + 3, r * 1.1, r * 0.45), 'sombra', false);
  o.cilindro(x, z, r, 0, 8, PEDRA_CLARA);
  o.d.p(eli(a, b - 8, r * 0.82, r * 0.24), 'agua', true, 1.2);
  o.cilindro(x, z, r * 0.16, 7, 24, PEDRA);
  o.cilindro(x, z, r * 0.4, 22, 27, PEDRA_CLARA);
  o.d.p(eli(a, b - 27, r * 0.3, r * 0.09), 'agua', false);
  o.d.l(`M${a} ${b - 36}q${-r * 0.55} 2 ${-r * 0.55} 24M${a} ${b - 36}q${r * 0.55} 2 ${r * 0.55} 24M${a} ${b - 36}v9`, 'aguaL', 2.4);
  o.d.parte({ t: 'ondas', x: a, y: b - 8, l: r * 0.9 });
}
predio('rua', 'h-fonte', 'Fonte', 72, [50, 24], [
  (o: Obra) => chafariz(o, -4, 8, 22),
  (o: Obra) => {
    chafariz(o, -4, 8, 24);
    sol(o, -4, 40, 8, 3.5);
  },
], { busca: 'chafariz água praça' });

function estatua(o: Obra, v: number) {
  o.sombra(-13, 9, 0, 18, 34);
  o.bloco(-16, 12, -3, 21, 0, 5, PEDRA).topo(-16, 12, -3, 21, 5, 'pedraL');
  o.bloco(-12, 8, 1, 17, 5, 22, PEDRA_CLARA).topo(-12, 8, 1, 17, 22, 'pedraL');
  const [a, b] = o.p([-2, 22, 8]);
  const d = o.d;
  if (v === 1) {
    // obelisco
    d.p(pol(a - 7, b, a - 4, b - 40, a, b - 48, a + 4, b - 40, a + 7, b), 'pedraL').p(pol(a, b - 48, a + 4, b - 40, a + 7, b, a + 1, b), 'pedra', false).p(eli(a, b - 25, 3), 'ouro', true, 1);
    return;
  }
  const bronze = v === 2 ? 'ouro' : 'pedra', sombra = v === 2 ? 'ouroS' : 'pedraS';
  d.p(pol(a - 6, b, a - 4, b - 16, a + 4, b - 16, a + 6, b), bronze).p(pol(a, b - 16, a + 4, b - 16, a + 6, b, a + 1, b), sombra, false);
  d.p(eli(a, b - 20, 4), bronze, true, 1.2);
  d.l(traco(a + 4, b - 13, a + 10, b - 22, a + 10, b - 36), 'tinta', 3).l(traco(a + 10, b - 22, a + 10, b - 35), sombra, 1.4).l(traco(a + 7, b - 22, a + 13, b - 22), 'tinta', 1.6);
  d.p(`M${a - 9} ${b - 15}h8v7q-4 6 -8 0z`, bronze, true, 1.2);
}
predio('rua', 'h-estatua', 'Estátua e monumento', 92, [34, 20], [0, 1, 2].map((v) => (o: Obra) => estatua(o, v)), { busca: 'monumento obelisco herói' });

predio('rua', 'h-poco', 'Poço', 60, [32, 18], [0, 1].map((v) => (o: Obra) => {
  o.cilindro(-2, 6, 14, 0, 11, PEDRA);
  const [a, b] = o.p([-2, 11, 6]);
  o.d.p(eli(a, b, 10, 3), 'escuro', false);
  o.linha([[-14, 8, 6], [-14, 28, 6]], 'madeiraS', 2.4).linha([[10, 8, 6], [10, 28, 6]], 'madeiraS', 2.4).linha([[-14, 24, 6], [10, 24, 6]], 'madeira', 2);
  o.linha([[-2, 24, 6], [-2, 17, 6]], 'tinta', 0.8).cilindro(-2, 6, 3.4, 13, 18, MADEIRA);
  o.telhadoFrente(-17, 13, -1, 13, 28, 12, v ? PALHA : TELHA, MADEIRA, 2);
}), { cor: true, busca: 'água balde' });

predio('rua', 'h-praca', 'Praça', 200, [160, 70], [0, 1].map((v) => (o: Obra) => {
  const [a, b] = o.p([-16, 0, 36]);
  o.d.p(eli(a, b, 86, 46), 'pedra', true, 2).p(eli(a, b, 74, 39), 'pedraL', true, 1.2).p(eli(a, b, 48, 25), 'pedra', true, 1.2).p(eli(a, b, 34, 17), 'pedraL', false);
  for (let k = 0; k < 12; k++) {
    const t = (k * Math.PI) / 6;
    o.d.l(traco(a + Math.cos(t) * 48, b + Math.sin(t) * 25, a + Math.cos(t) * 74, b + Math.sin(t) * 39), 'pedraS', 1.4);
  }
  o.arvore(-70, 54, 13).arvore(36, 54, 13);
  const banco = (x: number, z: number) => o.bloco(x, x + 16, z, z + 5, 3, 6, MADEIRA).bloco(x + 1, x + 3, z + 1, z + 4, 0, 3, PEDRA).bloco(x + 13, x + 15, z + 1, z + 4, 0, 3, PEDRA);
  banco(-52, 52);
  banco(14, 52);
  if (v) estatua(o, 2);
  chafariz(o, -18, 36, 22);
  banco(-64, 16);
  banco(28, 16);
  o.pessoa(-44, 22, 'telha').pessoa(12, 28, 'agua').pessoa(-28, 6, 'folha').pessoa(-20, 8, 'magia');
  o.arvore(-78, 14, 13).arvore(48, 14, 13);
}), { busca: 'largo calçada centro' });

predio('rua', 'h-jardim', 'Jardim', 130, [100, 50], [0, 1, 2].map((v) => (o: Obra) => {
  o.chao(-56, 36, 0, 50, 'grama').face([[-56, 0, 0], [36, 0, 0], [36, 0, 50], [-56, 0, 50]], undefined, true, 1.4);
  o.linha([[-10, 0, 0], [-10, 0, 50]], 'areia', 8).linha([[-56, 0, 25], [36, 0, 25]], 'areia', 8);
  const flores = ['vermelho', 'ouro', 'magiaL', 'branco'] as const;
  let k = v;
  for (const [cx, cz] of [[-33, 37], [13, 37], [-33, 12], [13, 12]]) {
    const [a, b] = o.p([cx, 0, cz]);
    o.d.p(eli(a, b, 14, 5.5), 'folha', true, 1);
    for (let i = 0; i < 9; i++) o.d.p(eli(a + Math.cos(i * 2.4) * (i + 2), b + Math.sin(i * 2.4) * (i * 0.45) - 1, 1.7), flores[(k + (i % 2)) % 4], false);
    k++;
  }
  for (let x = -52; x <= 34; x += 8) o.moita(x, 50, 5, 'folhaS');
  if (v === 2) chafariz(o, -10, 25, 11);
  else o.arvore(-10, 27, 10);
  for (let x = -52; x <= -24; x += 8) o.moita(x, 0, 4.5, 'folhaS');
  for (let x = 4; x <= 34; x += 8) o.moita(x, 0, 4.5, 'folhaS');
}), { busca: 'canteiro flores parque' });

predio('rua', 'h-horta', 'Horta', 112, [86, 44], [0, 1].map((v) => (o: Obra) => {
  o.face([[-48, 0, 0], [30, 0, 0], [30, 0, 44], [-48, 0, 44]], 'terra', true, 1.6);
  cerca(o, -48, 30, 44, 8);
  for (let z = 36, f = 0; z > 3; z -= 9, f++) {
    o.linha([[-44, 0, z], [26, 0, z]], 'terraS', 3.4);
    for (let x = -40; x < 26; x += 9) o.moita(x, z, 3 + ((f + v) % 3) * 0.6, (f + v) % 3 === 2 ? 'folhaS' : 'folha');
  }
  o.linha([[18, 0, 22], [18, 18, 22]], 'madeiraS', 2).linha([[11, 13, 22], [25, 13, 22]], 'madeiraS', 1.6);
  const [a, b] = o.p([18, 20, 22]);
  o.d.p(eli(a, b, 3.4), 'palha', true, 1).p(pol(a - 6, b - 2, a, b - 7, a + 6, b - 2), 'palhaS', true, 1);
  cerca(o, -48, -16, -2, 8);
  cerca(o, -2, 30, -2, 8);
}), { busca: 'plantação canteiro legumes' });

predio('rua', 'h-arvore', 'Árvore de rua', 56, [20, 12], [
  (o: Obra) => o.arvore(0, 0, 14),
  (o: Obra) => o.arvore(0, 0, 11),
  (o: Obra) => {
    o.arvore(0, 0, 13);
    const [a, b] = o.p([0, 0, 0]);
    for (const [x, y] of [[-6, -22], [3, -26], [7, -18], [-2, -16]]) o.d.p(eli(a + x, b + y, 2), 'vermelho', true, 0.8);
  },
  (o: Obra) => {
    const [a, b] = o.p([0, 0, 0]);
    o.d.p(eli(a + 6, b, 11, 4), 'sombra', false).pinheiro(a, b, 40, 24);
  },
  (o: Obra) => {
    const [a, b] = o.p([0, 0, 0]);
    o.d.p(eli(a + 5, b, 9, 3.4), 'sombra', false).p(ret(a - 1.5, b - 8, 3, 8), 'tronco', true, 1.1).p(eli(a, b - 23, 8, 17), 'folha', true, 1.4).p(eli(a + 2.5, b - 21, 4.5, 13), 'folhaS', false).p(eli(a - 3, b - 29, 2.5, 6), 'folhaL', false);
  },
], { busca: 'carvalho pinheiro pomar' });

predio('rua', 'h-poste', 'Poste com lampião', 56, [10, 8], [0, 1].map((v) => (o: Obra) => {
  const [a, b] = o.p([0, 0, 0]);
  o.d.p(eli(a + 5, b, 6, 2), 'sombra', false);
  o.linha([[0, 0, 0], [0, 28, 0]], 'tinta', 3.6).linha([[0, 1, 0], [0, 27, 0]], v ? 'madeira' : 'ardosia', 1.8);
  o.linha([[0, 28, 0], [7, 30, 0]], 'tinta', 2);
  const [c, d] = o.p([7, 27, 0]);
  o.d.p(pol(c - 4, d - 2, c, d - 7, c + 4, d - 2), 'ardosiaS', true, 1).p(pol(c - 3.4, d - 2, c + 3.4, d - 2, c + 2.4, d + 5, c - 2.4, d + 5), 'luz', true, 1);
  o.d.parte({ t: 'brilho', x: c, y: d + 1, r: 3 });
}), { busca: 'luz lanterna' });

predio('rua', 'h-cerca', 'Cerca', 70, [56, 6], [
  (o: Obra) => cerca(o, -28, 28, 0, 12),
  (o: Obra) => {
    o.bloco(-28, 28, 0, 6, 0, 8, PEDRA).topo(-28, 28, 0, 6, 8, 'pedraL').pedras(-28, 28, -1, 9);
  },
  (o: Obra) => {
    for (let x = -26; x <= 26; x += 8) o.moita(x, 0, 6, 'folhaS');
  },
], { busca: 'mureta sebe' });

function rodaDeCarro(o: Obra, x: number, y: number, z: number, r: number) {
  const [a, b] = o.p([x, y, z]);
  o.d.p(eli(a, b, r), undefined, true, 3.6).l(eli(a, b, r), 'madeira', 2);
  o.d.l(traco(a - r, b, a + r, b) + traco(a, b - r, a, b + r) + traco(a - r * 0.7, b - r * 0.7, a + r * 0.7, b + r * 0.7) + traco(a - r * 0.7, b + r * 0.7, a + r * 0.7, b - r * 0.7), 'madeiraS', 1.3).p(eli(a, b, 2), 'pedraS', true, 0.8);
}
predio('rua', 'h-carroca', 'Carroça', 64, [42, 16], [0, 1, 2].map((v) => (o: Obra) => {
  o.sombra(-20, 14, 0, 14, 12);
  rodaDeCarro(o, -8, 8, 14, 8);
  o.bloco(-20, 12, 0, 14, 8, 17, MADEIRA).topo(-20, 12, 0, 14, 17, 'madeiraS');
  o.linha([[12, 12, 4], [28, 3, 4]], 'madeiraS', 2.4);
  if (v === 0) for (const [x, z] of [[-13, 6], [-4, 5], [5, 7]]) {
    const [a, b] = o.p([x, 17, z]);
    o.d.p(`M${a - 5} ${b}q-1 -9 5 -9q6 0 5 9z`, 'areia', true, 1);
  }
  else if (v === 1) {
    const [a, b] = o.p([-4, 17, 7]);
    o.d.p(`M${a - 14} ${b}q2 -12 15 -12q12 0 13 12z`, 'palha', true, 1.3);
  } else o.barril(-12, 5, 4.4, 9).barril(1, 5, 4.4, 9);
  rodaDeCarro(o, -10, 8, -1, 8);
}), { busca: 'vagão transporte' });

predio('rua', 'h-cais', 'Cais', 150, [110, 40], [0, 1].map((v) => (o: Obra) => {
  const tabuado = (x0: number, x1: number, z0: number, z1: number) => {
    for (const x of [x0 + 2, (x0 + x1) / 2, x1 - 2]) for (const z of [z0, z1]) o.linha([[x, -6, z], [x, 3, z]], 'madeiraS', 4);
    o.face([[x0, 3, z0], [x1, 3, z0], [x1, 3, z1], [x0, 3, z1]], 'madeira', true, 1.6);
    for (let x = x0 + 8; x < x1; x += 8) o.linha([[x, 3, z0], [x, 3, z1]], 'madeiraS', 1.1);
  };
  if (v) tabuado(-10, 10, -30, 12);
  tabuado(-56, 40, 8, 30);
  o.caixote(-48, 14, 9, 3).caixote(-37, 17, 8, 3).barril(30, 18, 4, 9);
  for (const x of [-54, -18, 18, 38]) o.cilindro(x, 9, 2.6, 0, 11, MADEIRA);
  // um barco amarrado
  const [a, b] = o.p([22, -3, -12]);
  o.d.p(`M${a - 24} ${b - 6}q24 6 48 0q-6 12 -24 12q-18 0 -24 -12z`, 'madeira', true, 1.6).p(`M${a - 20} ${b - 5}q20 4 40 0q-20 -6 -40 0z`, 'madeiraS', true, 1);
  o.d.l(traco(a - 22, b - 5, a - 30, b - 16), 'tinta', 0.9);
}), { busca: 'porto doca píer' });

predio('rua', 'h-ponte', 'Ponte de pedra', 130, [104, 24], [0, 1].map((v) => (o: Obra) => {
  const m = v ? 'madeira' : 'pedra', s = v ? 'madeiraS' : 'pedraS', l = v ? 'palha' : 'pedraL';
  const [a, b] = o.p([-6, 0, 0]);
  const d = o.d;
  const deck = (dy: number) => `M${a - 56} ${b + dy}Q${a} ${b - 30 + dy} ${a + 56} ${b + dy}`;
  // o tabuleiro, visto de cima, e o lado de frente com o arco
  d.p(`${deck(-18)}L${a + 56} ${b}Q${a} ${b - 30} ${a - 56} ${b}z`, l, true, 1.6);
  d.l(deck(-18), 'tinta', 4.6).l(deck(-18), m, 2.6);
  d.p(`${deck(0)}L${a + 56} ${b + 12}H${a + 34}Q${a} ${b - 26} ${a - 34} ${b + 12}H${a - 56}z`, m, true, 1.8);
  d.p(`M${a - 34} ${b + 12}Q${a} ${b - 26} ${a + 34} ${b + 12}Q${a} ${b - 14} ${a - 34} ${b + 12}z`, s, true, 1.2);
  d.l(deck(-4), s, 2);
  d.l(deck(-6), 'tinta', 4).l(deck(-6), l, 2.2);
}), { busca: 'arco rio travessia' });

predio('rua', 'h-forca', 'Forca', 84, [50, 28], [(o: Obra) => {
  o.sombra(-24, 16, 0, 26, 14);
  for (const [x, z] of [[-22, 24], [14, 24], [-22, 2], [14, 2]]) o.bloco(x - 2, x + 2, z - 2, z + 2, 0, 11, MADEIRA);
  o.bloco(-26, 18, -2, 28, 11, 14, MADEIRA).topo(-26, 18, -2, 28, 14, 'madeira');
  o.linha([[-16, 14, 14], [-16, 50, 14]], 'tinta', 4.4).linha([[-16, 15, 14], [-16, 49, 14]], 'madeira', 2.4);
  o.linha([[-16, 49, 14], [8, 49, 14]], 'tinta', 4.4).linha([[-15, 49, 14], [7, 49, 14]], 'madeira', 2.4).linha([[-16, 38, 14], [-6, 49, 14]], 'madeiraS', 2);
  o.linha([[4, 49, 14], [4, 36, 14]], 'palhaS', 1.4);
  const [a, b] = o.p([4, 32, 14]);
  o.d.l(eli(a, b, 3, 4), 'palhaS', 1.4);
  for (let k = 0; k < 3; k++) o.bloco(18, 24 - k * 0.5, 4 + k * 4, 10 + k * 4, k * 3.6, 3.6 + k * 3.6, MADEIRA);
}, (o: Obra) => {
  // pelourinho
  o.sombra(-14, 8, 0, 20, 14);
  o.bloco(-18, 12, -3, 23, 0, 6, PEDRA).topo(-18, 12, -3, 23, 6, 'pedraL');
  o.bloco(-6, 0, 7, 13, 6, 34, MADEIRA).bloco(-18, 12, 7, 11, 34, 42, MADEIRA);
  const [a, b] = o.p([-3, 38, 7]);
  o.d.p(eli(a, b, 3.4) + eli(a - 9, b, 2) + eli(a + 9, b, 2), 'escuro', true, 1);
}], { busca: 'pelourinho execução castigo' });
