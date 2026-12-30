// A folha de um documento: o papel e as peças soltas (gravura, lacre, mancha, imagem, texto). Medidas em milímetros. TS puro.
// Fica dentro do livro (livro.ts); o texto corrido é o capítulo dele. Pode vir de um mundo de outra pessoa: tudo é conferido.
import { COR, limparFormato, type Alinhar } from './formato';

/** pontos da tela por milímetro */
export const PX = 96 / 25.4;

export const BORDAS = [['reta', 'Reta'], ['redonda', 'Cantos redondos'], ['rasgada', 'Rasgada'], ['queimada', 'Queimada'], ['colada', 'Colada'], ['fita', 'Fita'], ['bloquinho', 'Bloquinho'], ['tachinha', 'Tachinha']] as const;
export type Borda = (typeof BORDAS)[number][0];
export const PAUTAS = [['', 'Sem pauta'], ['linhas', 'Linhas'], ['quadros', 'Quadriculado'], ['tela', 'Tela futurista']] as const;
export type Pauta = Exclude<(typeof PAUTAS)[number][0], ''>;
export const TAMANHOS = [['A4', 210, 297], ['A5', 148, 210], ['Carta', 216, 279], ['Deitada', 297, 210], ['Cartão', 85, 120], ['Post-it', 90, 90]] as const;

export type Caixa = readonly [x: number, y: number, w: number, h: number];
export interface Papel {
  w: number;
  h: number;
  /** id de um papel do acervo; sem ele, liso */
  tex?: string;
  cor: string;
  borda: Borda;
  /** moldura do acervo (ou 'tela') e a cor dela */
  mold?: string;
  moldCor?: string;
  /** lugar e tamanho da moldura quando foi mexida (mm; pode passar da folha): x, y, largura, altura */
  moldC?: Caixa;
  pauta?: Pauta;
  margem: number;
  /** a cor, a fonte e o tamanho (px) de quem não tem outros */
  tinta: string;
  f?: string;
  letra: number;
  /** colunas do texto */
  col?: number;
  /** a forma do rasgo e das manchas do papel */
  semente: number;
}

export const EFEITOS = [['', 'Sem efeito'], ['sombra', 'Sombra'], ['relevo', 'Relevo'], ['contorno', 'Contorno'], ['brilho', 'Brilho'], ['carimbo', 'Carimbo']] as const;
export type Efeito = Exclude<(typeof EFEITOS)[number][0], ''>;

export interface Peca {
  id: string;
  /** o centro, a largura e o giro */
  x: number;
  y: number;
  w: number;
  g?: number;
  /** opacidade (%) */
  o?: number;
  atras?: true;
  mestre?: true;
  cor?: string;
  /** arte: `acervo:<id>`, `mancha:<tipo>:<número>` ou um caminho da galeria */
  src?: string;
  /** troca de matiz (graus), para lacres e imagens */
  h?: number;
  /** texto solto */
  txt?: string;
  f?: string;
  tam?: number;
  a?: Alinhar;
  b?: true;
  i?: true;
  ef?: Efeito;
}
export interface Folha {
  papel: Papel;
  pecas: Peca[];
}

export const LIMITE_PECAS = 300;
export const PAPEL: Papel = { w: 210, h: 297, cor: '#fffdf8', borda: 'reta', margem: 22, tinta: '#2b2118', letra: 17, semente: 1 };

const n = (v: unknown, min: number, max: number, padrao: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.min(max, Math.max(min, v)) * 100) / 100 : padrao);
const id = (v: unknown) => (typeof v === 'string' && /^[\w-]{1,64}$/.test(v) ? v : undefined);
const cor = (v: unknown) => (typeof v === 'string' && COR.test(v) ? v.toLowerCase() : undefined);
const um = <T extends string>(v: unknown, lista: readonly (readonly [T | '', ...unknown[]])[]) => (v !== '' && lista.some((x) => x[0] === v) ? (v as T) : undefined);
/** sem as chaves vazias */
function limpo<T extends object>(o: T): T {
  for (const k of Object.keys(o) as (keyof T)[]) if (o[k] === undefined || (o[k] as unknown) === false) delete o[k];
  return o;
}

function lerCaixa(v: unknown): Caixa | undefined {
  if (!Array.isArray(v) || v.length !== 4 || !v.every((x) => typeof x === 'number' && Number.isFinite(x))) return undefined;
  return [n(v[0], -600, 900, 0), n(v[1], -600, 1200, 0), n(v[2], 8, 1500, 100), n(v[3], 8, 1800, 100)];
}
/** O que aparece da folha: ela e a moldura, quando esta passa para fora (mm). */
export function areaDaFolha(f: Folha): { x: number; y: number; w: number; h: number } {
  const c = f.papel.mold ? f.papel.moldC : undefined;
  if (!c) return { x: 0, y: 0, w: f.papel.w, h: f.papel.h };
  const x = Math.min(0, c[0]), y = Math.min(0, c[1]);
  return { x, y, w: Math.max(f.papel.w, c[0] + c[2]) - x, h: Math.max(f.papel.h, c[1] + c[3]) - y };
}

export function lerPapel(v: unknown): Papel {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const col = n(o.col, 1, 3, 1);
  return limpo({
    w: n(o.w, 30, 600, PAPEL.w), h: n(o.h, 30, 900, PAPEL.h), tex: id(o.tex), cor: cor(o.cor) ?? PAPEL.cor, borda: um<Borda>(o.borda, BORDAS) ?? 'reta', mold: id(o.mold), moldCor: cor(o.moldCor), moldC: lerCaixa(o.moldC),
    pauta: um<Pauta>(o.pauta, PAUTAS), margem: n(o.margem, 0, 90, PAPEL.margem), tinta: cor(o.tinta) ?? PAPEL.tinta, f: id(o.f), letra: n(o.letra, 5, 90, PAPEL.letra), col: col > 1 ? Math.round(col) : undefined, semente: Math.round(n(o.semente, 1, 1e6, 1)),
  });
}
export function lerPeca(v: unknown): Peca | null {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const ident = id(o.id);
  const src = typeof o.src === 'string' && o.src && o.src.length <= 1000 ? o.src : undefined;
  const txt = typeof o.txt === 'string' ? o.txt.slice(0, 5000) : undefined;
  if (!ident || (src === undefined) === (txt === undefined)) return null;
  const g = n(o.g, -180, 180, 0);
  const op = n(o.o, 5, 100, 100);
  const h = n(o.h, -180, 180, 0);
  return limpo({
    id: ident, x: n(o.x, -300, 900, 50), y: n(o.y, -300, 1200, 50), w: n(o.w, 2, 900, 40), g: g || undefined, o: op < 100 ? op : undefined, atras: o.atras === true || undefined, mestre: o.mestre === true || undefined, cor: cor(o.cor),
    ...(src !== undefined ? { src, h: h || undefined } : { txt: txt!, tam: n(o.tam, 4, 400, 17), f: limparFormato({ f: o.f }).f, a: limparFormato({ a: o.a }).a, b: o.b === true || undefined, i: o.i === true || undefined, ef: um<Efeito>(o.ef, EFEITOS) }),
  } as Peca);
}
export function lerFolha(v: unknown): Folha {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const vistos = new Set<string>();
  const pecas = (Array.isArray(o.pecas) ? o.pecas.slice(0, LIMITE_PECAS) : []).flatMap((x) => {
    const p = lerPeca(x);
    if (!p || vistos.has(p.id)) return [];
    vistos.add(p.id);
    return [p];
  });
  return { papel: lerPapel(o.papel), pecas };
}

/** arte que vem com o programa: não é arquivo da galeria */
export const ehDaCasa = (src: string) => src.startsWith('acervo:') || src.startsWith('mancha:');
export const semPecasDoMestre = (f: Folha): Folha => (f.pecas.some((p) => p.mestre) ? { ...f, pecas: f.pecas.filter((p) => !p.mestre) } : f);
export const imagensDaFolha = (f: Folha): string[] => f.pecas.flatMap((p) => (p.src && !ehDaCasa(p.src) ? [p.src] : []));
export function trocarImagensDaFolha(f: Folha, para: (c: string) => string | null): Folha {
  let mudou = false;
  const pecas = f.pecas.flatMap((p) => {
    if (!p.src || ehDaCasa(p.src)) return [p];
    const novo = para(p.src);
    if (novo === p.src) return [p];
    mudou = true;
    return novo === null ? [] : [{ ...p, src: novo }];
  });
  return mudou ? { ...f, pecas } : f;
}

/** Outro tamanho de folha. `acompanha`: letra, margem e peças crescem ou encolhem junto. */
export function redimensionar(f: Folha, w: number, h: number, acompanha: boolean): Folha {
  const c = f.papel.moldC;
  const papel = lerPapel({ ...f.papel, w, h, ...(c ? { moldC: [(c[0] * w) / f.papel.w, (c[1] * h) / f.papel.h, (c[2] * w) / f.papel.w, (c[3] * h) / f.papel.h] } : {}) });
  if (!acompanha) return { ...f, papel };
  const kx = papel.w / f.papel.w;
  const ky = papel.h / f.papel.h;
  // a menor das duas: nada passa a ficar de fora
  const k = Math.min(kx, ky);
  return { papel: lerPapel({ ...papel, letra: f.papel.letra * k, margem: f.papel.margem * k }), pecas: f.pecas.map((p) => lerPeca({ ...p, x: p.x * kx, y: p.y * ky, w: p.w * k, ...(p.txt !== undefined ? { tam: (p.tam ?? 17) * k } : {}) })!) };
}

/** sorteio com semente: o mesmo papel tem sempre o mesmo rasgo */
export function sorteio(semente: number): () => number {
  let s = (semente * 2654435761) >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
