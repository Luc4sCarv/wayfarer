// Moldura de token feita pela pessoa: cor, textura, enfeites e desenho. Cabe num texto curto ("p1:...") que vai aonde o
// id de uma moldura pronta vai (ficha, token, rede). O servidor (mesa.rs, moldura_valida) só confere o começo, o tamanho e as
// letras; quem confere o resto é `lerMolduraPropria`. O desenho dela fica em lib/mesa/molduraPropriaSvg.ts.

export const TEXTURAS_MOLDURA = [
  { id: 'lisa', nome: 'Lisa' },
  { id: 'metal', nome: 'Metal' },
  { id: 'escovado', nome: 'Metal escovado' },
  { id: 'madeira', nome: 'Madeira' },
  { id: 'pedra', nome: 'Pedra' },
  { id: 'marmore', nome: 'Mármore' },
  { id: 'couro', nome: 'Couro' },
  { id: 'corda', nome: 'Corda' },
  { id: 'escamas', nome: 'Escamas' },
  { id: 'gelo', nome: 'Gelo' },
  { id: 'lava', nome: 'Lava' },
  { id: 'estrelas', nome: 'Céu estrelado' },
] as const;
export const ENFEITES_MOLDURA = [
  { id: 'nenhum', nome: 'Nenhum' },
  { id: 'rebites', nome: 'Rebites' },
  { id: 'gemas', nome: 'Gemas' },
  { id: 'losangos', nome: 'Losangos' },
  { id: 'espinhos', nome: 'Espinhos' },
  { id: 'garras', nome: 'Garras' },
  { id: 'chamas', nome: 'Chamas' },
  { id: 'folhas', nome: 'Folhas' },
  { id: 'runas', nome: 'Runas' },
  { id: 'estrelas', nome: 'Estrelas' },
  { id: 'luas', nome: 'Luas' },
  { id: 'caveiras', nome: 'Caveiras' },
] as const;
export const LINHAS_MOLDURA = [
  { id: 'nenhuma', nome: 'Sem linhas' },
  { id: 'dentro', nome: 'Por dentro' },
  { id: 'fora', nome: 'Por fora' },
  { id: 'duas', nome: 'As duas' },
] as const;
export type TexturaMoldura = (typeof TEXTURAS_MOLDURA)[number]['id'];
export type EnfeiteMoldura = (typeof ENFEITES_MOLDURA)[number]['id'];
export type LinhasMoldura = (typeof LINHAS_MOLDURA)[number]['id'];

export interface TracoMoldura {
  cor: string;
  /** 1 a 20 (em meios: 2 = 1 unidade do desenho) */
  grossura: number;
  /** quantas vezes se repete em volta */
  vezes: number;
  espelho: boolean;
  /** x, y, x, y... de -60 a 60; o token é o círculo de raio 50 */
  pontos: number[];
}
export interface MolduraPropria {
  textura: TexturaMoldura;
  cor: string;
  /** a segunda cor da textura (veios, brilho do metal, estrelas) */
  cor2: string;
  contorno: string;
  /** 2 a 13 */
  largura: number;
  linhas: LinhasMoldura;
  corLinha: string;
  enfeite: EnfeiteMoldura;
  quantos: number;
  /** % do tamanho normal */
  tamanho: number;
  /** % do espaço entre dois enfeites */
  giro: number;
  corEnfeite: string;
  /** 0 a 3 */
  brilho: number;
  corBrilho: string;
  tracos: TracoMoldura[];
}

export const PREFIXO_MOLDURA = 'p1:';
/** cabe folgado na mesa mesmo com o mestre pondo a mesma moldura em dezenas de tokens */
export const MAX_MOLDURA_PROPRIA = 2400;
export type MolduraPropriaTexto = `p1:${string}`;

export const MOLDURA_NOVA: MolduraPropria = {
  textura: 'metal', cor: '#c9973a', cor2: '#fff0b8', contorno: '#3b2a08', largura: 9, linhas: 'dentro', corLinha: '#ffe9a0',
  enfeite: 'gemas', quantos: 4, tamanho: 100, giro: 0, corEnfeite: '#b3262e', brilho: 0, corBrilho: '#ffd76a', tracos: [],
};

const COR = /^[0-9a-f]{6}$/;
const LADO = 36 * 36 - 1;
const doPonto = (v: number) => Math.max(0, Math.min(LADO, Math.round(((v + 60) / 120) * LADO))).toString(36).padStart(2, '0');
const paraPonto = (s: string) => Math.round(((parseInt(s, 36) / LADO) * 120 - 60) * 10) / 10;
const sem = (c: string) => c.slice(1).toLowerCase();

export function escreverMoldura(m: MolduraPropria): MolduraPropriaTexto {
  const campos = [m.textura, sem(m.cor), sem(m.cor2), sem(m.contorno), m.largura, m.linhas, sem(m.corLinha), m.enfeite, m.quantos, m.tamanho, m.giro, sem(m.corEnfeite), m.brilho, sem(m.corBrilho)];
  const tracos = m.tracos.map((t) => [sem(t.cor), t.grossura, t.vezes, t.espelho ? 1 : 0, t.pontos.map(doPonto).join('')].join(','));
  return `p1:${[...campos, tracos.join('|')].join(';')}`;
}

const lidas = new Map<string, MolduraPropria | null>();
/** `null` se o texto não é uma moldura inteira e dentro dos limites: nada dele chega ao desenho sem passar por aqui. */
export function lerMolduraPropria(v: unknown): MolduraPropria | null {
  if (typeof v !== 'string' || !v.startsWith(PREFIXO_MOLDURA) || v.length > MAX_MOLDURA_PROPRIA) return null;
  let m = lidas.get(v);
  if (m === undefined) {
    if (lidas.size > 300) lidas.clear();
    lidas.set(v, (m = ler(v.slice(PREFIXO_MOLDURA.length))));
  }
  return m;
}
function ler(s: string): MolduraPropria | null {
  const p = s.split(';');
  if (p.length !== 15) return null;
  let bom = true;
  const nada = <T>(x: T): T => { bom = false; return x; };
  const cor = (x: string) => (COR.test(x) ? `#${x}` : nada('#000000'));
  const num = (x: string, a: number, b: number) => (/^\d{1,3}$/.test(x) && +x >= a && +x <= b ? +x : nada(a));
  const um = <T extends string>(l: readonly { id: T }[], x: string): T => l.find((o) => o.id === x)?.id ?? nada(l[0].id);
  const tracos = p[14] ? p[14].split('|').map((t): TracoMoldura => {
    const q = t.split(',');
    if (q.length !== 5 || !/^([0-9a-z]{4})+$/.test(q[4]) || !/^[01]$/.test(q[3])) return nada({ cor: '#000000', grossura: 1, vezes: 1, espelho: false, pontos: [] });
    return { cor: cor(q[0]), grossura: num(q[1], 1, 20), vezes: num(q[2], 1, 24), espelho: q[3] === '1', pontos: q[4].match(/../g)!.map(paraPonto) };
  }) : [];
  const m: MolduraPropria = {
    textura: um(TEXTURAS_MOLDURA, p[0]), cor: cor(p[1]), cor2: cor(p[2]), contorno: cor(p[3]), largura: num(p[4], 2, 13), linhas: um(LINHAS_MOLDURA, p[5]), corLinha: cor(p[6]),
    enfeite: um(ENFEITES_MOLDURA, p[7]), quantos: num(p[8], 1, 32), tamanho: num(p[9], 40, 200), giro: num(p[10], 0, 100), corEnfeite: cor(p[11]), brilho: num(p[12], 0, 3), corBrilho: cor(p[13]), tracos,
  };
  return bom ? m : null;
}

/** Menos pontos, mesmo desenho: tira os que estão a menos de `folga` da linha entre os vizinhos (Douglas-Peucker). */
export function enxugar(p: readonly number[], folga = 0.45): number[] {
  const n = p.length / 2;
  if (n < 3) return [...p];
  const fica = new Uint8Array(n);
  fica[0] = fica[n - 1] = 1;
  const pilha: [number, number][] = [[0, n - 1]];
  while (pilha.length) {
    const [a, b] = pilha.pop()!;
    const [ax, ay] = [p[a * 2], p[a * 2 + 1]];
    const [dx, dy] = [p[b * 2] - ax, p[b * 2 + 1] - ay];
    const d2 = dx * dx + dy * dy;
    let [longe, qual] = [folga * folga, -1];
    for (let i = a + 1; i < b; i++) {
      const [px, py] = [p[i * 2] - ax, p[i * 2 + 1] - ay];
      const t = d2 ? Math.max(0, Math.min(1, (px * dx + py * dy) / d2)) : 0;
      const d = (px - t * dx) ** 2 + (py - t * dy) ** 2;
      if (d > longe) [longe, qual] = [d, i];
    }
    if (qual > 0) {
      fica[qual] = 1;
      pilha.push([a, qual], [qual, b]);
    }
  }
  return p.filter((_, i) => fica[i >> 1]);
}

/** O traço (o de cima primeiro) que passa a até `folga` do ponto, contando as repetições em volta e o espelho; -1 = nenhum. */
export function tracoNoPonto(tracos: readonly TracoMoldura[], x: number, y: number, folga = 2.5): number {
  for (let i = tracos.length - 1; i >= 0; i--) {
    const t = tracos[i];
    const perto = folga + t.grossura / 4;
    for (let v = 0; v < t.vezes; v++) {
      const a = (-v * 2 * Math.PI) / t.vezes;
      const [px, py] = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
      if (passa(t.pontos, px, py, perto) || (t.espelho && passa(t.pontos, -px, py, perto))) return i;
    }
  }
  return -1;
}
function passa(p: readonly number[], x: number, y: number, perto: number): boolean {
  if (p.length === 2) return Math.hypot(x - p[0], y - p[1]) <= perto;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [dx, dy] = [p[i + 2] - p[i], p[i + 3] - p[i + 1]];
    const d2 = dx * dx + dy * dy;
    const t = d2 ? Math.max(0, Math.min(1, ((x - p[i]) * dx + (y - p[i + 1]) * dy) / d2)) : 0;
    if (Math.hypot(x - p[i] - t * dx, y - p[i + 1] - t * dy) <= perto) return true;
  }
  return false;
}
