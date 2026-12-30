// Quadro do Diário (TS puro): a grade de pontos, a roda/touchpad e a geometria das setas.
import type { Lado, NoDiario } from './modelo';

/** menor distância entre pontos na tela (px); o passo dobra ou cai à metade para ficar entre este valor e o dobro */
export const PONTOS_MIN = 14;
/** distância entre pontos no quadro a 100% */
export const PASSO_MUNDO = 20;

/**
 * Grade no zoom `z`: `passo` é a distância na tela entre os pontos do nível fino, sempre em [PONTOS_MIN, 2×PONTOS_MIN).
 * Os pontos em múltiplos pares (nível grosso) são cheios; os do meio aparecem aos poucos (`forca` de 0 a 1). Quando o
 * passo chega ao dobro, todos viram o nível grosso do passo seguinte: nada pisca na troca.
 */
export function grade(z: number): { passo: number; forca: number } {
  const bruto = PASSO_MUNDO * z;
  const k = Math.ceil(Math.log2(PONTOS_MIN / bruto) - 1e-9);
  const passo = bruto * 2 ** k;
  const t = Math.min(1, Math.max(0, Math.log2(passo / PONTOS_MIN)));
  return { passo, forca: t * t * (3 - 2 * t) };
}

export type Aparelho = 'mouse' | 'touchpad';
export interface Roda {
  deltaX: number;
  deltaY: number;
  deltaMode: number;
  ctrlKey: boolean;
  metaKey: boolean;
  /** só o Chromium: passos inteiros de 120 = roda de mouse */
  wheelDeltaY?: number;
}
/**
 * A roda do mouse aproxima (ou rola, se a pessoa preferir); dois dedos no touchpad movem o quadro; pinça (que chega
 * com Ctrl) aproxima. `anterior` é o aparelho do mesmo gesto: os primeiros toques de um touchpad podem parecer roda.
 */
export function lerRoda(e: Roda, rodaFaz: 'aproxima' | 'rola', anterior?: Aparelho): { acao: 'zoom' | 'mover'; aparelho: Aparelho | undefined } {
  if (e.ctrlKey || e.metaKey) return { acao: 'zoom', aparelho: anterior };
  const wd = e.wheelDeltaY ?? 0;
  const aparelho: Aparelho = e.deltaX !== 0 ? 'touchpad' : (anterior ?? (e.deltaMode !== 0 || (wd !== 0 && wd % 120 === 0) ? 'mouse' : 'touchpad'));
  return { acao: aparelho === 'mouse' && rodaFaz === 'aproxima' ? 'zoom' : 'mover', aparelho };
}

/** Fator de zoom de um evento de roda: a pinça manda passos pequenos e precisa de mais ganho. */
export const fatorDaRoda = (deltaY: number, pinca: boolean) => Math.exp(-Math.max(-600, Math.min(600, deltaY)) / (pinca ? 100 : 500));

// ---------- setas ----------

type Ponto = { x: number; y: number };
type Caixa = Pick<NoDiario, 'x' | 'y' | 'w' | 'h'>;
/** direção para fora de cada lado */
export const FORA: Record<Lado, Ponto> = { t: { x: 0, y: -1 }, r: { x: 1, y: 0 }, b: { x: 0, y: 1 }, l: { x: -1, y: 0 } };
export const LADOS: readonly Lado[] = ['t', 'r', 'b', 'l'];
/** comprimento da ponta da seta, em unidades do quadro */
export const PONTA = 11;

/** O meio de um lado do cartão. */
export const meioDoLado = (n: Caixa, l: Lado): Ponto => ({ x: n.x + n.w / 2 + (FORA[l].x * n.w) / 2, y: n.y + n.h / 2 + (FORA[l].y * n.h) / 2 });
/** quanto o paralelogramo ("Dado") se inclina */
export const inclinacao = (n: Pick<Caixa, 'w'>) => Math.min(24, n.w * 0.15);
/** Onde a seta encosta: o meio do lado, sobre o desenho da forma. */
export function porto(n: Caixa & { forma?: string }, l: Lado): Ponto {
  const p = meioDoLado(n, l);
  if (n.forma === 'dado' && (l === 'l' || l === 'r')) p.x -= (FORA[l].x * inclinacao(n)) / 2;
  return p;
}

/** Os lados que se olham: lado a lado liga pela direita/esquerda; um em cima do outro, por baixo/cima. */
export function ladosAuto(a: Caixa, b: Caixa): [Lado, Lado] {
  const dx = b.x + b.w / 2 - (a.x + a.w / 2);
  const dy = b.y + b.h / 2 - (a.y + a.h / 2);
  if (Math.abs(dx) - (a.w + b.w) / 2 >= Math.abs(dy) - (a.h + b.h) / 2) return dx >= 0 ? ['r', 'l'] : ['l', 'r'];
  return dy >= 0 ? ['b', 't'] : ['t', 'b'];
}

/** O lado do cartão mais perto do ponto (onde a seta solta vai entrar). */
export function ladoMaisPerto(n: Caixa, p: Ponto): Lado {
  const dist = (l: Lado) => Math.hypot(meioDoLado(n, l).x - p.x, meioDoLado(n, l).y - p.y);
  return LADOS.reduce((m, l) => (dist(l) < dist(m) ? l : m), 't' as Lado);
}

const n1 = (v: number) => Math.round(v * 10) / 10;
function curva(p: Ponto, dp: Ponto, q: Ponto, dq: Ponto): string {
  const c = Math.min(160, Math.max(30, Math.hypot(q.x - p.x, q.y - p.y) * 0.45));
  return `M${n1(p.x)} ${n1(p.y)}C${n1(p.x + dp.x * c)} ${n1(p.y + dp.y * c)} ${n1(q.x + dq.x * c)} ${n1(q.y + dq.y * c)} ${n1(q.x)} ${n1(q.y)}`;
}

export interface Seta {
  /** caminho SVG da curva (termina na base da ponta) */
  d: string;
  /** triângulo da ponta, encostado no cartão de chegada */
  ponta: string;
  lados: [Lado, Lado];
  /** o meio do caminho (onde vai o nome da seta) */
  meio: Ponto;
}
/** o triângulo que encosta em `tip`, apontando contra a direção `fora` */
export function pontaDe(tip: Ponto, fora: Ponto): { base: Ponto; pontos: string } {
  const base = { x: tip.x + fora.x * PONTA, y: tip.y + fora.y * PONTA };
  const meia = PONTA * 0.55;
  const asa = (s: number) => `${n1(base.x - fora.y * meia * s)},${n1(base.y + fora.x * meia * s)}`;
  return { base, pontos: `${n1(tip.x)},${n1(tip.y)} ${asa(1)} ${asa(-1)}` };
}
/** Seta de `a` para `b`, saindo e chegando pelos lados (os gravados, ou os que se olham). */
export function seta(a: Caixa, b: Caixa, la?: Lado, lb?: Lado): Seta {
  const [auto1, auto2] = ladosAuto(a, b);
  const l1 = la ?? auto1;
  const l2 = lb ?? auto2;
  const p = meioDoLado(a, l1);
  const tip = meioDoLado(b, l2);
  const d2 = FORA[l2];
  const { base, pontos } = pontaDe(tip, d2);
  const c = Math.min(160, Math.max(30, Math.hypot(base.x - p.x, base.y - p.y) * 0.45));
  // o ponto do meio da curva (t = 0,5)
  const meio = { x: (p.x + base.x) / 2 + (3 * c * (FORA[l1].x + d2.x)) / 8, y: (p.y + base.y) / 2 + (3 * c * (FORA[l1].y + d2.y)) / 8 };
  return { d: curva(p, FORA[l1], base, d2), ponta: pontos, lados: [l1, l2], meio };
}
/** A seta sendo puxada: do lado do cartão até o ponteiro. */
export function setaSolta(a: Caixa, la: Lado, p: Ponto): string {
  const i = meioDoLado(a, la);
  const volta = { x: i.x - p.x, y: i.y - p.y };
  const t = Math.hypot(volta.x, volta.y) || 1;
  return curva(i, FORA[la], p, { x: volta.x / t, y: volta.y / t });
}

/** Onde pôr um cartão novo para o meio do lado `l` dele cair no ponto (seta solta no vazio). */
export function pousarPeloLado(n: Pick<NoDiario, 'w' | 'h'>, l: Lado, p: Ponto): Ponto {
  const m = meioDoLado({ x: 0, y: 0, w: n.w, h: n.h }, l);
  return { x: Math.round(p.x - m.x), y: Math.round(p.y - m.y) };
}
export const ladoOposto = (l: Lado): Lado => (l === 't' ? 'b' : l === 'b' ? 't' : l === 'l' ? 'r' : 'l');

// ---------- seleção por área ----------
/** Os cartões que a área toca (cantos em qualquer ordem). */
export function nosNaArea(nos: readonly NoDiario[], a: Ponto, b: Ponto): string[] {
  const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
  return nos.filter((n) => n.x < x1 && n.x + n.w > x0 && n.y < y1 && n.y + n.h > y0).map((n) => n.id);
}

/**
 * Onde fica a barrinha de ações da seleção: acima dela; sem espaço, abaixo; nunca fora do quadro nem em cima dos
 * cartões escolhidos (surgir sob o ponteiro atrapalharia o duplo clique). Tudo em pixels do quadro.
 */
export function lugarDaBarra(sel: { x0: number; y0: number; x1: number; y1: number }, barra: { w: number; h: number }, area: { w: number; h: number }, folgaDireita = 56): { x: number; y: number } | null {
  if (sel.x1 < 0 || sel.y1 < 0 || sel.x0 > area.w || sel.y0 > area.h) return null;
  const x = Math.max(8, Math.min((Math.max(sel.x0, 0) + Math.min(sel.x1, area.w)) / 2 - barra.w / 2, area.w - folgaDireita - barra.w));
  const acima = sel.y0 - barra.h - 14;
  const abaixo = sel.y1 + 14;
  const y = acima >= 8 ? acima : abaixo + barra.h <= area.h - 8 ? abaixo : 8;
  return { x: Math.round(x), y: Math.round(y) };
}
