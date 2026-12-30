// O que é só de um mapa de cidade: quem cobre quem, onde a muralha abre portão, o preenchimento de um bairro, o carimbo
// e o que se faz com vários itens de uma vez. TS puro, sem tela.
import { CHAO_DO_PREDIO, predioPorId, type Porta } from './arte/predios';
import type { Civilizacao } from './arte/registro';
import type { ItemMapa, Linha, Simbolo } from './mapa';

// ---------- quem cobre quem ----------

/** onde o ícone pisa o chão: é o que decide quem fica na frente */
export const baseDe = (i: Simbolo) => (predioPorId.has(i.simbolo) && !i.imagem ? i.y + i.tamanho * CHAO_DO_PREDIO : i.y);
export const ordemDe = (i: Simbolo) => (i.frente ?? 0) * 1e7 + baseDe(i);

export interface Caixa {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
/** o desenho de um prédio, sem as folgas da caixa do ícone (para escolher com o mouse); `null` se não é prédio */
export function caixaDoPredio(i: Simbolo): Caixa | null {
  const p = i.imagem ? undefined : predioPorId.get(i.simbolo);
  if (!p) return null;
  const k = i.tamanho / p.lado;
  const chao = baseDe(i);
  const alto = Math.max(16, Math.min(p.lado * 0.72, p.pe[1] + p.lado * 0.42));
  return { x0: i.x - (p.pe[0] / 2) * k, y0: chao - alto * k, x1: i.x + (p.pe[0] / 2) * k, y1: chao + 3 * k };
}

// ---------- linhas ----------

/**
 * O traçado de rua e muralha: retas, com o canto arredondado em até `raio`. (O `amostrar` dos rios curva de meio em meio
 * e transformaria um cerco de quatro cantos num ovo.)
 */
export function arredondar(p: number[], raio: number, passo: number): number[] {
  const r = [p[0], p[1]];
  let ax = p[0], ay = p[1];
  const reta = (bx: number, by: number) => {
    const k = Math.ceil(Math.hypot(bx - ax, by - ay) / passo);
    for (let i = 1; i <= k; i++) r.push(ax + ((bx - ax) * i) / k, ay + ((by - ay) * i) / k);
    ax = bx;
    ay = by;
  };
  for (let i = 2; i + 3 < p.length; i += 2) {
    const x = p[i], y = p[i + 1];
    const antes = Math.hypot(x - p[i - 2], y - p[i - 1]), depois = Math.hypot(p[i + 2] - x, p[i + 3] - y);
    if (!antes || !depois) continue;
    const de = Math.min(raio, antes / 2) / antes, ate = Math.min(raio, depois / 2) / depois;
    reta(x + (p[i - 2] - x) * de, y + (p[i - 1] - y) * de);
    const ix = ax, iy = ay, fx = x + (p[i + 2] - x) * ate, fy = y + (p[i + 3] - y) * ate;
    const k = Math.max(2, Math.ceil((raio * 2) / passo));
    for (let j = 1; j <= k; j++) {
      const t = j / k, u = 1 - t;
      r.push(u * u * ix + 2 * u * t * x + t * t * fx, u * u * iy + 2 * u * t * y + t * t * fy);
    }
    ax = fx;
    ay = fy;
  }
  reta(p[p.length - 2], p[p.length - 1]);
  return r;
}
export const CANTO_DA_RUA = 48;
export const CANTO_DO_MURO = 26;

export interface Cruzamento {
  x: number;
  y: number;
  /** distância andada na primeira linha até o ponto */
  s: number;
  /** direção (radianos) da segunda linha ali */
  angulo: number;
}
/** onde duas linhas (já amostradas) se cruzam */
export function cruzar(a: number[], b: number[]): Cruzamento[] {
  const r: Cruzamento[] = [];
  let s = 0;
  for (let i = 0; i + 3 < a.length; i += 2) {
    const ax = a[i], ay = a[i + 1], dx = a[i + 2] - ax, dy = a[i + 3] - ay;
    const l = Math.hypot(dx, dy);
    for (let j = 0; j + 3 < b.length; j += 2) {
      const bx = b[j], by = b[j + 1], ex = b[j + 2] - bx, ey = b[j + 3] - by;
      const den = dx * ey - dy * ex;
      if (!den) continue;
      const t = ((bx - ax) * ey - (by - ay) * ex) / den;
      const u = ((bx - ax) * dy - (by - ay) * dx) / den;
      if (t >= 0 && t < 1 && u >= 0 && u < 1) r.push({ x: ax + dx * t, y: ay + dy * t, s: s + l * t, angulo: Math.atan2(ey, ex) });
    }
    s += l;
  }
  return r;
}

/** o ponto e a direção a uma distância `s` do começo */
export function naDistancia(p: number[], s: number): { x: number; y: number; angulo: number } {
  let andado = 0;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1];
    const l = Math.hypot(dx, dy);
    if (andado + l >= s && l > 0) {
      const t = (s - andado) / l;
      return { x: p[i] + dx * t, y: p[i + 1] + dy * t, angulo: Math.atan2(dy, dx) };
    }
    andado += l;
  }
  const n = p.length;
  return { x: p[n - 2], y: p[n - 1], angulo: Math.atan2(p[n - 1] - p[n - 3], p[n - 2] - p[n - 4]) };
}
export function comprimento(p: number[]): number {
  let s = 0;
  for (let i = 0; i + 3 < p.length; i += 2) s += Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]);
  return s;
}

// ---------- muralha ----------

export interface Portao {
  /** trecho aberto, em distância andada na muralha */
  de: number;
  ate: number;
}
/** a muralha abre onde uma rua passa; portões que se encostam viram um só */
export function portoesDe(muro: number[], ruas: { pontos: number[]; largura: number }[]): Portao[] {
  const total = comprimento(muro);
  const r: Portao[] = [];
  for (const rua of ruas) {
    for (const c of cruzar(muro, arredondar(rua.pontos, CANTO_DA_RUA, 12))) {
      // quanto mais de lado a rua atravessa, maior o vão
      const a = naDistancia(muro, c.s).angulo;
      const seno = Math.max(0.45, Math.abs(Math.sin(c.angulo - a)));
      const meio = (rua.largura / 2 + 8) / seno;
      r.push({ de: Math.max(0, c.s - meio), ate: Math.min(total, c.s + meio) });
    }
  }
  r.sort((a, b) => a.de - b.de);
  const juntos: Portao[] = [];
  for (const p of r) {
    const u = juntos.at(-1);
    if (u && p.de <= u.ate + 10) u.ate = Math.max(u.ate, p.ate);
    else juntos.push({ ...p });
  }
  return juntos;
}

// ---------- o acaso que se repete ----------

export function sorteio(semente: number) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- bairro ----------

export const DENSIDADES = [{ id: 'esparsa', nome: 'Esparsa' }, { id: 'media', nome: 'Média' }, { id: 'apertada', nome: 'Apertada' }] as const;
export type Densidade = (typeof DENSIDADES)[number]['id'];
export const RIQUEZAS = [{ id: 'pobre', nome: 'Pobre' }, { id: 'media', nome: 'Média' }, { id: 'rica', nome: 'Rica' }] as const;
export type Riqueza = (typeof RIQUEZAS)[number]['id'];
export const MAX_DO_BAIRRO = 700;

/** quantos de cada um cabem num bairro só: três estátuas lado a lado parecem erro */
const NO_MAXIMO: Record<string, number> = {
  'h-estatua': 1, 'h-fonte': 1, 'h-poco': 2, 'h-barracas': 2, 'h-horta': 4,
  'a-monumento': 1, 'a-mercado': 2, 'a-forja': 3, 'a-cervejaria': 2,
  'e-monumento': 1, 'e-pavilhao': 2, 'e-atelie': 3,
  'd-monumento': 1, 'd-bazar': 2, 'd-caravancara': 1,
  'o-monumento': 1, 'o-barracas': 2, 'o-casa-cha': 2,
  'n-monumento': 1, 'n-estaleiro': 1, 'n-defumadouro': 3,
  'g-monumento': 1, 'g-sucata': 2, 'g-caldeirao': 2,
  'r-monumento': 1, 'r-mercado': 2, 'r-estalagem': 2,
};
export interface Povo {
  /** a casa que entra na mão ao escolher a civilização */
  casa: string;
  /** o que entra onde o sorteado não coube */
  pequena: Record<Riqueza, string>;
  /** o que se constrói em cada riqueza, com o peso de cada coisa */
  mistura: Record<Riqueza, [string, number][]>;
}
const sempre = (id: string): Record<Riqueza, string> => ({ pobre: id, media: id, rica: id });
export const POVOS: Record<Civilizacao, Povo> = {
  humana: {
    casa: 'h-casa',
    pequena: { pobre: 'h-casebre', media: 'h-casebre', rica: 'h-casa' },
    mistura: {
      pobre: [['h-casebre', 34], ['h-casa-pobre', 40], ['h-casa', 6], ['h-cortico', 7], ['h-barracas', 3], ['h-poco', 2], ['h-horta', 3], ['h-arvore', 5]],
      media: [['h-casa', 46], ['h-sobrado', 20], ['h-geminada', 9], ['h-casa-pobre', 5], ['h-taverna', 3], ['h-boticario', 2], ['h-alfaiate', 2], ['h-padaria', 3], ['h-barracas', 2], ['h-poco', 2], ['h-arvore', 6]],
      rica: [['h-casa-rica', 40], ['h-sobrado', 22], ['h-mansao', 9], ['h-casa', 8], ['h-jardim', 7], ['h-estatua', 2], ['h-fonte', 2], ['h-arvore', 12]],
    },
  },
  ana: {
    casa: 'a-casa-bloco',
    pequena: sempre('a-casa-bloco'),
    mistura: {
      pobre: [['a-casa-bloco', 40], ['a-casa-rocha', 34], ['a-casa-pico', 12], ['a-forja', 3], ['a-cervejaria', 2], ['a-mercado', 1], ['h-poco', 2]],
      media: [['a-casa-bloco', 32], ['a-casa-pico', 32], ['a-casa-rocha', 14], ['a-forja', 4], ['a-cervejaria', 3], ['a-mercado', 2], ['h-poco', 2]],
      rica: [['a-casa-rica', 40], ['a-casa-pico', 28], ['a-casa-bloco', 14], ['a-forja', 3], ['a-monumento', 2], ['h-fonte', 2]],
    },
  },
  elfica: {
    casa: 'e-casa-ogiva',
    pequena: sempre('e-casa-ogiva'),
    mistura: {
      pobre: [['e-casa-ogiva', 56], ['e-casa-alta', 14], ['e-casa-arvore', 12], ['e-arvore', 14], ['h-poco', 1], ['h-horta', 3]],
      media: [['e-casa-ogiva', 36], ['e-casa-alta', 30], ['e-casa-arvore', 10], ['e-atelie', 3], ['e-pavilhao', 2], ['e-arvore', 14], ['h-fonte', 1]],
      rica: [['e-casa-rica', 30], ['e-casa-alta', 26], ['e-casa-ogiva', 14], ['e-casa-arvore', 8], ['e-arvore', 18], ['h-jardim', 8], ['h-fonte', 2], ['e-monumento', 1]],
    },
  },
  deserto: {
    casa: 'd-casa-adobe',
    pequena: sempre('d-casa-adobe'),
    mistura: {
      pobre: [['d-casa-adobe', 66], ['d-casa-terraco', 14], ['d-casa-cupula', 8], ['d-bazar', 2], ['h-poco', 2], ['d-palmeira', 8]],
      media: [['d-casa-adobe', 34], ['d-casa-terraco', 28], ['d-casa-cupula', 24], ['d-bazar', 2], ['d-caravancara', 1], ['h-poco', 2], ['d-palmeira', 10]],
      rica: [['d-casa-rica', 36], ['d-casa-cupula', 28], ['d-casa-terraco', 16], ['d-palmeira', 14], ['h-jardim', 5], ['h-fonte', 2], ['d-monumento', 1]],
    },
  },
  oriental: {
    casa: 'o-casa-madeira',
    pequena: sempre('o-casa-madeira'),
    mistura: {
      pobre: [['o-casa-madeira', 80], ['o-sobrado', 6], ['o-barracas', 2], ['h-poco', 2], ['h-horta', 4], ['o-cerejeira', 6]],
      media: [['o-casa-madeira', 38], ['o-casa-varanda', 24], ['o-sobrado', 22], ['o-casa-cha', 2], ['o-barracas', 2], ['o-cerejeira', 10], ['h-poco', 1]],
      rica: [['o-casa-rica', 30], ['o-casa-varanda', 28], ['o-sobrado', 20], ['o-cerejeira', 16], ['h-jardim', 5], ['o-monumento', 2]],
    },
  },
  nordica: {
    casa: 'n-casa-longa',
    pequena: sempre('n-casa-toras'),
    mistura: {
      pobre: [['n-casa-toras', 45], ['n-casa-empena', 34], ['n-casa-longa', 10], ['n-defumadouro', 2], ['n-fogueira', 3], ['h-horta', 4], ['h-poco', 2]],
      media: [['n-casa-longa', 30], ['n-casa-empena', 28], ['n-casa-toras', 30], ['n-defumadouro', 3], ['n-estaleiro', 1], ['n-fogueira', 3], ['h-arvore', 6], ['h-poco', 1]],
      rica: [['n-casa-rica', 32], ['n-casa-longa', 36], ['n-casa-toras', 12], ['n-casa-empena', 8], ['n-fogueira', 3], ['h-arvore', 8], ['n-monumento', 1]],
    },
  },
  orc: {
    casa: 'g-barraco',
    pequena: sempre('g-tenda'),
    mistura: {
      pobre: [['g-tenda', 46], ['g-barraco', 32], ['g-toca', 16], ['g-sucata', 2], ['n-fogueira', 4]],
      media: [['g-barraco', 34], ['g-toca', 28], ['g-tenda', 26], ['g-sucata', 3], ['g-caldeirao', 3], ['n-fogueira', 3]],
      rica: [['g-casa-rica', 30], ['g-toca', 30], ['g-barraco', 20], ['g-tenda', 10], ['g-caldeirao', 2], ['n-fogueira', 3], ['g-monumento', 2]],
    },
  },
  ruinas: {
    casa: 'r-casa-meia',
    pequena: sempre('r-casa-sem-teto'),
    mistura: {
      pobre: [['r-casa-sem-teto', 38], ['r-casa-queimada', 30], ['r-casa-meia', 20], ['r-entulho', 8], ['r-arvore-seca', 6]],
      media: [['r-casa-meia', 34], ['r-casa-sem-teto', 32], ['r-casa-queimada', 14], ['r-mercado', 2], ['r-estalagem', 2], ['r-entulho', 7], ['r-arvore-seca', 7]],
      rica: [['r-casa-rica', 28], ['r-casa-meia', 30], ['r-casa-sem-teto', 14], ['r-arvore-seca', 10], ['r-entulho', 6], ['r-monumento', 2]],
    },
  },
};
/** o que o carimbo espalha como mato, sem seguir a mão em fila */
export const SOLTOS: ReadonlySet<string> = new Set(['h-arvore', 'e-arvore', 'd-palmeira', 'o-cerejeira', 'r-arvore-seca', 'r-entulho']);
const TELHADOS: Record<Riqueza, string[]> = {
  pobre: ['#8e5b3e', '#8a3b32', '#a9713f'],
  media: ['#b4503a', '#b4503a', '#8e5b3e', '#c2723a', '#8a3b32'],
  rica: ['#5d6b7a', '#3f68a8', '#8a3b32', '#b4503a', '#4f6a5a'],
};
/** folga de lado, fundo de cada fileira (fração do tamanho) e quantos lugares ficam ocupados */
const APERTO: Record<Densidade, { folga: number; fundo: number; chance: number }> = {
  esparsa: { folga: 20, fundo: 0.8, chance: 0.6 },
  media: { folga: 4, fundo: 0.54, chance: 0.95 },
  apertada: { folga: -3, fundo: 0.43, chance: 1 },
};

export interface TerrenoDoBairro {
  /** contorno da área, fechado: x,y,x,y... */
  area: number[];
  ruas: { pontos: number[]; largura: number }[];
  /** rios já amostrados, com a meia largura */
  rios: { pontos: number[]; meia: number }[];
  muros: { pontos: number[]; largura: number }[];
  /** o que já está construído */
  ocupados: Simbolo[];
  naAgua?: (x: number, y: number) => boolean;
  limite: [number, number];
}
export interface JeitoDoBairro {
  densidade: Densidade;
  riqueza: Riqueza;
  semente: number;
  /** de que povo são as construções (sem isto, humana medieval) */
  civ?: Civilizacao;
}
export type NovoSimbolo = Omit<Simbolo, 'id' | 'camada'>;

export function dentroDaArea(p: number[], x: number, y: number): boolean {
  let dentro = false;
  const n = p.length / 2;
  for (let k = 0, j = n - 1; k < n; j = k++) {
    const xk = p[k * 2], yk = p[k * 2 + 1], xj = p[j * 2], yj = p[j * 2 + 1];
    if (yk > y !== yj > y && x < ((xj - xk) * (y - yk)) / (yj - yk) + xk) dentro = !dentro;
  }
  return dentro;
}

/** distância entre um trecho de reta e um retângulo (0 se se tocam) */
function distanciaAoRetangulo(ax: number, ay: number, bx: number, by: number, c: Caixa): number {
  // passa por dentro?
  let de = 0, ate = 1, fora = false;
  for (const [p, q] of [[ax - bx, ax - c.x0], [bx - ax, c.x1 - ax], [ay - by, ay - c.y0], [by - ay, c.y1 - ay]]) {
    if (!p) {
      if (q < 0) fora = true;
      continue;
    }
    const t = q / p;
    if (p < 0) de = Math.max(de, t);
    else ate = Math.min(ate, t);
  }
  if (!fora && de <= ate) return 0;
  const aoRet = (x: number, y: number) => Math.hypot(Math.max(c.x0 - x, 0, x - c.x1), Math.max(c.y0 - y, 0, y - c.y1));
  const aoTrecho = (x: number, y: number) => {
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - ax - dx * t, y - ay - dy * t);
  };
  return Math.min(aoRet(ax, ay), aoRet(bx, by), aoTrecho(c.x0, c.y0), aoTrecho(c.x1, c.y0), aoTrecho(c.x0, c.y1), aoTrecho(c.x1, c.y1));
}

/** grade de vizinhança: só se compara com o que está perto */
function vizinhanca() {
  const casas = new Map<number, Caixa[]>();
  const LADO = 128;
  const cada = (c: Caixa, f: (k: number) => void) => {
    for (let j = Math.floor(c.y0 / LADO); j <= Math.floor(c.y1 / LADO); j++) for (let i = Math.floor(c.x0 / LADO); i <= Math.floor(c.x1 / LADO); i++) f(j * 4096 + i);
  };
  return {
    por(c: Caixa) {
      cada(c, (k) => {
        const l = casas.get(k);
        if (l) l.push(c);
        else casas.set(k, [c]);
      });
    },
    toca(c: Caixa) {
      let r = false;
      cada(c, (k) => {
        if (!r) r = !!casas.get(k)?.some((o) => c.x0 < o.x1 && c.x1 > o.x0 && c.y0 < o.y1 && c.y1 > o.y0);
      });
      return r;
    },
  };
}

/**
 * Enche a área de casas: primeiro ao longo das ruas, viradas para elas, depois o miolo em fileiras. Respeita ruas,
 * rios, muralhas, água e o que já está lá. A mesma semente dá o mesmo bairro.
 */
export function gerarBairro(t: TerrenoDoBairro, jeito: JeitoDoBairro): NovoSimbolo[] {
  const acaso = sorteio(jeito.semente);
  const aperto = APERTO[jeito.densidade];
  const povo = POVOS[jeito.civ ?? 'humana'];
  const mistura = povo.mistura[jeito.riqueza];
  const total = mistura.reduce((a, b) => a + b[1], 0);
  const sortear = () => {
    let v = acaso() * total;
    for (const [id, peso] of mistura) if ((v -= peso) < 0) return id;
    return mistura[0][0];
  };
  const menor = povo.pequena[jeito.riqueza];
  const ruas = t.ruas.map((r) => ({ p: arredondar(r.pontos, CANTO_DA_RUA, 24), meia: r.largura / 2 }));
  const linhas = [
    ...ruas.map((r) => ({ ...r, tipo: 'rua' as const })),
    ...t.rios.map((r) => ({ p: r.pontos, meia: r.meia, tipo: 'rio' as const })),
    ...t.muros.map((r) => ({ p: arredondar(r.pontos, CANTO_DO_MURO, 24), meia: r.largura / 2, tipo: 'muro' as const })),
  ];
  const ocupado = vizinhanca();
  for (const s of t.ocupados) {
    const c = caixaDoPredio(s);
    const p = predioPorId.get(s.simbolo);
    if (c && p) {
      const k = s.tamanho / p.lado;
      ocupado.por({ x0: c.x0, y0: baseDe(s) - Math.max(p.pe[1], p.lado * 0.4) * k, x1: c.x1, y1: baseDe(s) + 2 });
    } else ocupado.por({ x0: s.x - s.tamanho * 0.4, y0: s.y - s.tamanho * 0.2, x1: s.x + s.tamanho * 0.4, y1: s.y + s.tamanho * 0.4 });
  }
  const r: NovoSimbolo[] = [];
  const quantos: Record<string, number> = {};

  /** tenta pôr o prédio com o chão em (x, chão) */
  function por(id: string, x: number, chao: number, porta: Porta): boolean {
    const p = predioPorId.get(id)!;
    if ((quantos[id] ?? 0) >= (NO_MAXIMO[id] ?? Infinity)) return false;
    const tamanho = Math.round(p.lado * (0.95 + acaso() * 0.1));
    const k = tamanho / p.lado;
    const meio = (p.pe[0] / 2) * k;
    // o lugar no chão, que não pode bater no de outro
    const fundo = Math.max(p.pe[1], p.lado * aperto.fundo) * k;
    const lugar = { x0: x - meio - aperto.folga / 2, y0: chao - fundo, x1: x + meio + aperto.folga / 2, y1: chao };
    for (const [a, b] of [[x - meio, chao], [x + meio, chao], [x, chao - p.pe[1] * k], [x, chao]]) if (!dentroDaArea(t.area, a, b)) return false;
    if (lugar.x0 < 0 || lugar.y0 < 0 || lugar.x1 > t.limite[0] || lugar.y1 > t.limite[1]) return false;
    if (ocupado.toca(lugar)) return false;
    if (t.naAgua) for (const [a, b] of [[lugar.x0, chao], [lugar.x1, chao], [x, chao - fundo], [x, chao]]) if (t.naAgua(a, b)) return false;
    const solo = { x0: x - meio, y0: chao - p.pe[1] * k, x1: x + meio, y1: chao };
    // o desenho sobe acima do chão: não cobre a rua de trás; e a muralha da frente não pode cobri-lo
    const alto = Math.min(p.lado * 0.42, p.pe[1] + p.lado * 0.18) * k;
    for (const l of linhas) {
      const caixa = l.tipo === 'rua' ? { ...solo, y0: Math.min(solo.y0, chao - alto) } : l.tipo === 'muro' ? { ...solo, y1: chao + 24 } : solo;
      const folga = l.meia + (l.tipo === 'rio' ? 6 : 2);
      for (let i = 0; i + 3 < l.p.length; i += 2) if (distanciaAoRetangulo(l.p[i], l.p[i + 1], l.p[i + 2], l.p[i + 3], caixa) < folga) return false;
    }
    const lista = p.viradas?.[porta];
    const variante = lista ? lista[Math.floor(acaso() * lista.length)] : Math.floor(acaso() * p.n);
    const telhados = TELHADOS[jeito.riqueza];
    const cor = p.cor ? telhados[Math.floor(acaso() * telhados.length)] : undefined;
    ocupado.por(lugar);
    quantos[id] = (quantos[id] ?? 0) + 1;
    r.push({ tipo: 'simbolo', x: Math.round(x), y: Math.round(chao - tamanho * CHAO_DO_PREDIO), simbolo: id, tamanho, ...(variante ? { variante } : {}), ...(cor && cor !== '#b4503a' ? { cor } : {}) });
    return true;
  }
  /** o que sair no sorteio; se não couber, uma casa pequena */
  const construir = (x: number, chao: number, porta: Porta) => r.length < MAX_DO_BAIRRO && acaso() < aperto.chance && (por(sortear(), x, chao, porta) || por(menor, x, chao, porta));

  // ao longo das ruas, dos dois lados
  const passo = 6;
  for (const rua of ruas) {
    const fim = comprimento(rua.p);
    for (const lado of [-1, 1]) {
      for (let s = 10; s < fim; s += passo) {
        if (r.length >= MAX_DO_BAIRRO) break;
        const q = naDistancia(rua.p, s);
        // a normal que aponta para o lado em que se constrói
        let nx = -Math.sin(q.angulo) * lado, ny = Math.cos(q.angulo) * lado;
        const deitada = Math.abs(ny) >= Math.abs(nx);
        const id = sortear();
        const p = predioPorId.get(id)!;
        const meio = p.pe[0] / 2, afasta = rua.meia + 5;
        let x: number, chao: number, porta: Porta;
        if (deitada && ny < 0) [x, chao, porta] = [q.x + nx * afasta, q.y + ny * afasta, 'frente'];
        else if (deitada) [x, chao, porta] = [q.x + nx * afasta, q.y + ny * (afasta + Math.min(p.lado * 0.42, p.pe[1] + p.lado * 0.18)), 'costas'];
        else [x, chao, porta] = [q.x + nx * (afasta + meio), q.y + p.pe[1] / 2, nx < 0 ? 'leste' : 'oeste'];
        if (acaso() >= aperto.chance) {
          s += p.pe[0];
          continue;
        }
        if (por(id, x, chao, porta) || por(menor, x, chao, porta)) s += p.pe[0] * 0.6;
      }
    }
  }
  // o miolo, em fileiras um pouco tortas
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let k = 0; k < t.area.length; k += 2) {
    x0 = Math.min(x0, t.area[k]);
    x1 = Math.max(x1, t.area[k]);
    y0 = Math.min(y0, t.area[k + 1]);
    y1 = Math.max(y1, t.area[k + 1]);
  }
  const fileira = 78 * aperto.fundo;
  for (let y = y0 + 20; y <= y1 && r.length < MAX_DO_BAIRRO; y += fileira * 0.55) {
    for (let x = x0 + 16 + acaso() * 30; x <= x1 && r.length < MAX_DO_BAIRRO; x += 14 + Math.max(0, aperto.folga)) construir(x + (acaso() - 0.5) * 8, y + (acaso() - 0.5) * 10, 'frente');
  }
  return r;
}

// ---------- carimbo ----------

/** o que muda de um carimbo para o outro: o desenho, um pouco do tamanho e, fora os prédios, o espelho */
export function variarCarimbo(base: NovoSimbolo, desenhos: number, acaso: () => number): NovoSimbolo {
  const predio = predioPorId.has(base.simbolo);
  const variante = base.imagem ? 0 : Math.floor(acaso() * desenhos);
  const r: NovoSimbolo = { ...base, tamanho: Math.round(base.tamanho * (0.88 + acaso() * 0.24)) };
  delete r.variante;
  delete r.espelho;
  if (variante) r.variante = variante;
  // os prédios guardam o lado que recua: espelhar uns sim outros não bagunça a rua
  if (!predio && acaso() < 0.5) r.espelho = true;
  return r;
}

// ---------- vários de uma vez ----------

const n1 = (v: number) => Math.round(v * 10) / 10;
export function moverItem(i: ItemMapa, dx: number, dy: number): ItemMapa {
  if ('pontos' in i) return { ...i, pontos: i.pontos.map((v, k) => n1(v + (k % 2 ? dy : dx))) };
  return { ...i, x: n1(i.x + dx), y: n1(i.y + dy) };
}
/** onde o item está, para alinhar e para a área de escolha */
export function pontoDoItem(i: ItemMapa): [number, number] {
  if ('pontos' in i) {
    let x = 0, y = 0;
    for (let k = 0; k < i.pontos.length; k += 2) {
      x += i.pontos[k];
      y += i.pontos[k + 1];
    }
    return [(x * 2) / i.pontos.length, (y * 2) / i.pontos.length];
  }
  if (i.tipo === 'imagem') return [i.x + i.largura / 2, i.y + i.altura / 2];
  return [i.x, i.y];
}
/** os itens com o ponto dentro do retângulo (linhas e regiões entram se todos os pontos couberem) */
export function naArea(itens: readonly ItemMapa[], c: Caixa): ItemMapa[] {
  const dentro = (x: number, y: number) => x >= c.x0 && x <= c.x1 && y >= c.y0 && y <= c.y1;
  return itens.filter((i) => ('pontos' in i ? i.pontos.every((_, k) => k % 2 || dentro(i.pontos[k], i.pontos[k + 1])) : dentro(...pontoDoItem(i))));
}
export function duplicar(itens: readonly ItemMapa[], ids: ReadonlySet<string>, novoId: () => string, desvio = 32): { itens: ItemMapa[]; novos: string[] } {
  const novos: ItemMapa[] = itens.filter((i) => ids.has(i.id)).map((i) => ({ ...moverItem(i, desvio, desvio), id: novoId() }));
  return { itens: [...itens, ...novos], novos: novos.map((i) => i.id) };
}
/** cada ícone, nome ou imagem escolhido vai para o cruzamento da grade mais perto */
export function alinharNaGrade(itens: readonly ItemMapa[], ids: ReadonlySet<string>, passo = 16): ItemMapa[] {
  const g = (v: number) => Math.round(v / passo) * passo;
  return itens.map((i) => (ids.has(i.id) && !('pontos' in i) ? { ...i, x: g(i.x), y: g(i.y) } : i));
}
/** à frente ou atrás dos vizinhos; repetir desfaz */
export function trazer(itens: readonly ItemMapa[], ids: ReadonlySet<string>, lado: 1 | -1): ItemMapa[] {
  const escolhidos = itens.filter((i): i is Simbolo => ids.has(i.id) && i.tipo === 'simbolo');
  const ja = escolhidos.every((i) => i.frente === lado);
  return itens.map((i) => {
    if (!ids.has(i.id) || i.tipo !== 'simbolo') return i;
    const { frente: _f, ...resto } = i;
    return ja ? resto : { ...resto, frente: lado };
  });
}

export const ehRua = (i: ItemMapa): i is Linha => i.tipo === 'rua';
export const ehMuroDeCidade = (i: ItemMapa): i is Linha => i.tipo === 'muralha' && !!(i as Linha).muro;
