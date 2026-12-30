// As letras desenhadas de uma língua viram uma fonte TrueType, montada aqui mesmo: o texto escrito nelas quebra a linha,
// aumenta, muda de cor e é selecionado como qualquer outro. Letra que não foi desenhada aparece na fonte comum.
// Um som de mais de uma letra ("sh") e o segundo "a" (letra + marca invisível) são junções da fonte (GSUB, ccmp).
import type { Traco } from '../../lingua/modelo';

export const familiaDaLingua = (id: string) => `wf-lingua-${id.replace(/[^\w-]/g, '')}`;

const EM = 1000;
const ALTO = 760;
const FUNDO = -200;
/** o desenho é um quadro de 100 × 100; a letra usa a largura do que foi desenhado, com esta folga de cada lado */
const ESCALA = 8;
const FOLGA = 45;
const PENA = 27;

type Ponto = [number, number];
interface Desenho {
  largura: number;
  contornos: Ponto[][];
}

/** cada traço vira polígonos que se sobrepõem, todos no mesmo sentido (a sobreposição fica cheia) */
function engrossar(pts: Ponto[]): Ponto[][] {
  const r: Ponto[][] = [];
  const bola = ([x, y]: Ponto) => r.push(Array.from({ length: 10 }, (_, i) => [x + PENA * Math.cos((-i * Math.PI) / 5), y + PENA * Math.sin((-i * Math.PI) / 5)] as Ponto));
  bola(pts[0]);
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d < 1) continue;
    const nx = (-(b[1] - a[1]) / d) * PENA;
    const ny = ((b[0] - a[0]) / d) * PENA;
    r.push([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]]);
    bola(b);
  }
  return r;
}

/** um traço de muitos pontos tem mais detalhe do que a letra mostra */
function simplificar(pts: Ponto[]): Ponto[] {
  const r = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const u = r[r.length - 1];
    if (i === pts.length - 1 || Math.hypot(pts[i][0] - u[0], pts[i][1] - u[1]) >= 14) r.push(pts[i]);
  }
  return r;
}

function desenhar(tracos: readonly Traco[]): Desenho | null {
  const linhas = tracos.filter((t) => t.length >= 2 && t.every(Number.isFinite)).map((t) => {
    const p: Ponto[] = [];
    for (let i = 0; i + 1 < t.length; i += 2) p.push([Math.min(100, Math.max(0, t[i])) * ESCALA, ALTO - Math.min(100, Math.max(0, t[i + 1])) * ESCALA]);
    return p;
  });
  if (!linhas.length) return null;
  const xs = linhas.flat().map((p) => p[0]);
  const min = Math.min(...xs);
  const dx = FOLGA + PENA - min;
  return {
    largura: Math.round(Math.max(...xs) - min + 2 * (FOLGA + PENA)),
    contornos: linhas.flatMap((l) => engrossar(simplificar(l.map(([x, y]) => [x + dx, y] as Ponto)))).map((c) => c.map(([x, y]) => [Math.round(x), Math.round(y)] as Ponto)),
  };
}

class Bytes {
  b: number[] = [];
  u8(...v: number[]) { for (const x of v) this.b.push(x & 255); return this; }
  u16(...v: number[]) { for (const x of v) this.b.push((x >> 8) & 255, x & 255); return this; }
  u32(...v: number[]) { for (const x of v) this.b.push((x >>> 24) & 255, (x >>> 16) & 255, (x >>> 8) & 255, x & 255); return this; }
  txt(s: string) { for (const c of s) this.b.push(c.charCodeAt(0)); return this; }
}

function glifo(d: Desenho): number[] {
  const todos = d.contornos.flat();
  const xs = todos.map((p) => p[0]);
  const ys = todos.map((p) => p[1]);
  const o = new Bytes().u16(d.contornos.length, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
  let fim = -1;
  for (const c of d.contornos) o.u16((fim += c.length));
  o.u16(0);
  // o bit 0x40 avisa que os contornos se sobrepõem
  todos.forEach((_, i) => o.u8(i ? 1 : 0x41));
  let antes = 0;
  for (const x of xs) { o.u16(x - antes); antes = x; }
  antes = 0;
  for (const y of ys) { o.u16(y - antes); antes = y; }
  while (o.b.length % 4) o.u8(0);
  return o.b;
}

export const soma = (b: ArrayLike<number>) => {
  let s = 0;
  for (let i = 0; i < b.length; i += 4) s = (s + (((b[i] << 24) | ((b[i + 1] ?? 0) << 16) | ((b[i + 2] ?? 0) << 8) | (b[i + 3] ?? 0)) >>> 0)) >>> 0;
  return s;
};

/** As junções: de várias letras (já em glifos) para um desenho só. Vale em qualquer texto, também com espaço entre letras. */
function juncoes(l: { de: number[]; para: number }[]): number[] {
  const por = new Map<number, { de: number[]; para: number }[]>();
  for (const x of l) por.set(x.de[0], [...(por.get(x.de[0]) ?? []), x]);
  const primeiros = [...por].sort((a, b) => a[0] - b[0]);
  const conjuntos = primeiros.map(([, xs]) => {
    // a mais longa primeiro
    const ligas = xs.sort((a, b) => b.de.length - a.de.length).map((x) => new Bytes().u16(x.para, x.de.length, ...x.de.slice(1)).b);
    let onde = 2 + 2 * ligas.length;
    const o = new Bytes().u16(ligas.length);
    for (const g of ligas) { o.u16(onde); onde += g.length; }
    return o.b.concat(...ligas);
  });
  const cobertura = new Bytes().u16(1, primeiros.length, ...primeiros.map(([g]) => g)).b;
  let onde = 6 + 2 * conjuntos.length + cobertura.length;
  const sub = new Bytes().u16(1, 6 + 2 * conjuntos.length, conjuntos.length);
  for (const c of conjuntos) { sub.u16(onde); onde += c.length; }
  const subtabela = sub.b.concat(cobertura, ...conjuntos);
  // sem idioma nenhum: serve para todos
  const escritas = new Bytes().u16(1).txt('DFLT').u16(8, 4, 0, 0, 0xffff, 1, 0).b;
  const recursos = new Bytes().u16(1).txt('ccmp').u16(8, 0, 1, 0).b;
  const buscas = new Bytes().u16(1, 4, 4, 0, 1, 8).b.concat(subtabela);
  return new Bytes().u32(0x10000).u16(10, 10 + escritas.length, 10 + escritas.length + recursos.length).b.concat(escritas, recursos, buscas);
}

export function montarFonte(letras: Record<string, Traco[]>): Uint8Array {
  const glifos: { d: Desenho | null; largura: number }[] = [{ d: null, largura: 500 }];
  const mapa = new Map<number, number>();
  const juntas: { forma: string; para: number }[] = [];
  for (const [letra, tracos] of Object.entries(letras)) {
    const d = desenhar(tracos);
    if (!d) continue;
    // um desenho só para a maiúscula e a minúscula
    for (const c of new Set([letra.toLocaleLowerCase('pt'), letra.toLocaleUpperCase('pt')])) {
      const cp = c.codePointAt(0)!;
      if ([...c].length === 1 && cp < 0xffff) mapa.set(cp, glifos.length);
    }
    if ([...letra].length > 1) juntas.push({ forma: letra, para: glifos.length });
    glifos.push({ d, largura: d.largura });
  }
  // letra com acento que não foi desenhada usa o desenho da letra sem ele
  for (const c of 'áàâãäéèêëíìîïóòôõöúùûüçñýÿ') {
    const base = mapa.get(c.normalize('NFD').codePointAt(0)!);
    if (base) for (const x of [c, c.toLocaleUpperCase('pt')]) if (!mapa.has(x.codePointAt(0)!)) mapa.set(x.codePointAt(0)!, base);
  }
  // a marca de "qual deles" não ocupa lugar; sozinha, fica o desenho da letra
  for (const c of new Set(juntas.flatMap((j) => [...j.forma].filter((x) => /[\uFE00-\uFE0F]/.test(x))))) {
    mapa.set(c.codePointAt(0)!, glifos.length);
    glifos.push({ d: null, largura: 0 });
  }
  // "sh", "Sh" e "SH" são o mesmo som; só junta letras que a fonte tem (senão a palavra troca de fonte no meio)
  const ligas = new Map<string, { de: number[]; para: number }>();
  for (const { forma, para } of juntas) {
    const alta = forma.toLocaleUpperCase('pt');
    for (const f of [forma, alta, [...alta][0] + [...forma].slice(1).join('')]) {
      const de = [...f].map((c) => mapa.get(c.codePointAt(0)!) ?? 0);
      if (de.length > 1 && de.every(Boolean)) ligas.set(de.join(), { de, para });
    }
  }
  const glyf: number[] = [];
  const loca: number[] = [0];
  let pontos = 0;
  let contornos = 0;
  for (const g of glifos) {
    if (g.d) {
      glyf.push(...glifo(g.d));
      pontos = Math.max(pontos, g.d.contornos.reduce((s, c) => s + c.length, 0));
      contornos = Math.max(contornos, g.d.contornos.length);
    }
    loca.push(glyf.length);
  }
  if (!glyf.length) glyf.push(0, 0, 0, 0);
  const max = Math.max(...glifos.map((g) => g.largura));

  // cmap: um segmento por letra, em ordem, e o último obrigatório
  const segs = [...mapa].sort((a, b) => a[0] - b[0]);
  const n = segs.length + 1;
  const pot = Math.floor(Math.log2(n));
  const cmap4 = new Bytes().u16(4, 16 + 8 * n, 0, n * 2, 2 ** (pot + 1), pot, n * 2 - 2 ** (pot + 1));
  cmap4.u16(...segs.map((s) => s[0]), 0xffff, 0, ...segs.map((s) => s[0]), 0xffff, ...segs.map((s) => s[1] - s[0]), 1, ...Array<number>(n).fill(0));

  const nomes: [number, string][] = [[1, 'Lingua'], [2, 'Regular'], [3, 'Lingua Wayfarer'], [4, 'Lingua'], [5, 'Version 1.0'], [6, 'Lingua']];
  const name = new Bytes().u16(0, nomes.length, 6 + 12 * nomes.length);
  let onde = 0;
  for (const [id, s] of nomes) { name.u16(3, 1, 0x409, id, s.length * 2, onde); onde += s.length * 2; }
  for (const [, s] of nomes) for (const c of s) name.u16(c.charCodeAt(0));

  const os2 = new Bytes().u16(4, 500, 400, 5, 0, 650, 700, 0, 140, 650, 700, 0, 480, 50, 260, 0).u8(...Array<number>(10).fill(0)).u32(1, 0, 0, 0).txt('WFAR')
    .u16(0x40, segs[0]?.[0] ?? 0x20, segs.at(-1)?.[0] ?? 0x20, ALTO, FUNDO, 0, 900, 260).u32(1, 0).u16(500, 700, 0, 0x20, 1);
  const tabelas: [string, number[]][] = [
    ...(ligas.size ? [['GSUB', juncoes([...ligas.values()])] as [string, number[]]] : []),
    ['OS/2', os2.b],
    ['cmap', new Bytes().u16(0, 1, 3, 1).u32(12).b.concat(cmap4.b)],
    ['glyf', glyf],
    ['head', new Bytes().u32(0x10000, 0x10000, 0, 0x5f0f3cf5).u16(0x3, EM).u32(0, 0, 0, 0).u16(0, FUNDO, max, 900, 0, 8, 2, 1, 0).b],
    ['hhea', new Bytes().u32(0x10000).u16(ALTO, FUNDO, 0, max, 0, 0, max, 1, 0, 0, 0, 0, 0, 0, 0, glifos.length).b],
    ['hmtx', new Bytes().u16(...glifos.flatMap((g) => [g.largura, g.d ? FOLGA : 0])).b],
    ['loca', new Bytes().u32(...loca).b],
    ['maxp', new Bytes().u32(0x10000).u16(glifos.length, pontos, contornos, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0).b],
    ['name', name.b],
    ['post', new Bytes().u32(0x30000, 0).u16(-100, 50).u32(0, 0, 0, 0, 0).b],
  ];
  const p2 = Math.floor(Math.log2(tabelas.length));
  const cabeca = new Bytes().u32(0x10000).u16(tabelas.length, 16 * 2 ** p2, p2, 16 * (tabelas.length - 2 ** p2));
  let lugar = 12 + 16 * tabelas.length;
  const total = lugar + tabelas.reduce((s, [, b]) => s + Math.ceil(b.length / 4) * 4, 0);
  const r = new Uint8Array(total);
  let head = 0;
  for (const [tag, b] of tabelas) {
    cabeca.txt(tag).u32(soma(b), lugar, b.length);
    r.set(b, lugar);
    if (tag === 'head') head = lugar;
    lugar += Math.ceil(b.length / 4) * 4;
  }
  r.set(cabeca.b, 0);
  r.set(new Bytes().u32(0xb1b0afba - soma(r)).b, head + 8);
  return r;
}
