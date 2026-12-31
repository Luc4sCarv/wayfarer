// Recortar uma imagem da galeria: `recortarImagem(caminho)` abre a janela e devolve o caminho do pedaço (um arquivo novo na
// pasta "Recortes"), ou `null` se a pessoa desistiu. O original nunca muda. Aqui também fica a conta da moldura, sem tela.
import { daParaFiltrar } from '../filtro/filtro';
import { recorteQuadrado, type FocoDoToken } from '../regras/focoDoToken';

export const daParaRecortar = daParaFiltrar;
export interface PedidoRecorte {
  caminho: string;
  resolver: (caminho: string | null) => void;
  /** a forma já escolhida ao abrir */
  forma?: FormaDoRecorte;
  /** oferece "Usar inteira" (devolve o próprio caminho): quando a janela abriu sozinha */
  inteira?: boolean;
  titulo?: string;
  /** só escolher o quadrado que aparece (nada é gravado) */
  quadro?: { ler: () => Promise<Blob>; foco?: FocoDoToken; resolver: (f: FocoDoToken | null) => void };
}
let anfitriao: ((p: PedidoRecorte) => void) | null = null;
export const registrarRecorte = (a: typeof anfitriao) => void (anfitriao = a);
export function recortarImagem(caminho: string, op: Pick<PedidoRecorte, 'forma' | 'inteira' | 'titulo'> = {}): Promise<string | null> {
  return new Promise((ok) => (anfitriao && daParaRecortar(caminho) ? anfitriao({ ...op, caminho, resolver: ok }) : ok(null)));
}
/** Que quadrado da imagem aparece no token. `null` = desistiu. */
export function escolherQuadro(ler: () => Promise<Blob>, foco: FocoDoToken | undefined, titulo: string): Promise<FocoDoToken | null> {
  return new Promise((ok) => (anfitriao ? anfitriao({ caminho: '', titulo, resolver: () => ok(null), quadro: { ler, foco, resolver: ok } }) : ok(null)));
}

/** proporção = largura / altura; 0 = livre */
export const FORMAS = [
  { id: 'livre', nome: 'Livre', p: 0 },
  { id: 'quadrado', nome: 'Quadrado', p: 1 },
  { id: 'circulo', nome: 'Círculo', p: 1 },
  { id: 'retrato', nome: 'Retrato', p: 3 / 4 },
  { id: 'deitado', nome: 'Deitado', p: 16 / 9 },
] as const;
export type FormaDoRecorte = (typeof FORMAS)[number]['id'];

export interface Caixa { x: number; y: number; w: number; h: number }
export const MINIMO = 16;
const entre = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** A maior caixa da proporção pedida: no meio e, se sobra altura, perto do topo (onde está o rosto). */
export function caixaInicial(l: number, a: number, p: number): Caixa {
  if (!p) return { x: 0, y: 0, w: l, h: a };
  const w = Math.min(l, a * p);
  return { x: (l - w) / 2, y: (a - w / p) * 0.1, w, h: w / p };
}
export function caixaDoFoco(l: number, a: number, foco?: FocoDoToken): Caixa {
  const { sx, sy, lado } = recorteQuadrado(l, a, foco);
  return { x: sx, y: sy, w: lado, h: lado };
}
export const focoDaCaixa = (c: Caixa, l: number, a: number): FocoDoToken => ({ x: entre(c.x / l, 0, 1), y: entre(c.y / a, 0, 1), l: entre(c.w / Math.min(l, a), 0.02, 1) });
export const moverCaixa = (c: Caixa, dx: number, dy: number, l: number, a: number): Caixa => ({ ...c, x: entre(c.x + dx, 0, l - c.w), y: entre(c.y + dy, 0, a - c.h) });
/** Puxa um canto ou lado (`n`, `se`...). O canto oposto não sai do lugar, e a proporção é mantida. */
export function puxarCaixa(c: Caixa, borda: string, dx: number, dy: number, l: number, a: number, p: number): Caixa {
  let x0 = c.x, y0 = c.y, x1 = c.x + c.w, y1 = c.y + c.h;
  if (borda.includes('w')) x0 = entre(x0 + dx, 0, x1 - MINIMO);
  if (borda.includes('e')) x1 = entre(x1 + dx, x0 + MINIMO, l);
  if (borda.includes('n')) y0 = entre(y0 + dy, 0, y1 - MINIMO);
  if (borda.includes('s')) y1 = entre(y1 + dy, y0 + MINIMO, a);
  if (p) {
    const oeste = borda.includes('w'), norte = borda.includes('n');
    // num lado, a outra medida acompanha; num canto, vale a maior das duas
    const w0 = borda === 'n' || borda === 's' ? (y1 - y0) * p : borda === 'e' || borda === 'w' ? x1 - x0 : Math.max(x1 - x0, (y1 - y0) * p);
    const w = Math.min(w0, oeste ? x1 : l - x0, (norte ? y1 : a - y0) * p);
    if (oeste) x0 = x1 - w;
    else x1 = x0 + w;
    if (norte) y0 = y1 - w / p;
    else y1 = y0 + w / p;
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
/** quanto a imagem ocupa depois de girada */
export function medidasGiradas(l: number, a: number, graus: number): { l: number; a: number } {
  const r = (graus * Math.PI) / 180, s = Math.abs(Math.sin(r)), c = Math.abs(Math.cos(r));
  return { l: l * c + a * s, a: l * s + a * c };
}
