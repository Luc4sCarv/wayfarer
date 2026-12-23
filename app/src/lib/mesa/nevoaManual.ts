// Névoa manual (Y10): o mestre cobre e revela áreas da página à mão. TS puro, sem UI.
//
// Modelo: uma base (`cobertaTudo`) e uma lista ORDENADA de traços; o último traço que toca um ponto decide.
//   cobrir  = põe névoa;  revelar = tira névoa.  Formas: pincel (polilinha com espessura), retângulo (2 cantos), polígono (3+ pontos;
//   o laço à mão livre também vira polígono).
// Convivência com a névoa de visão (luz dinâmica): são independentes e se somam. A manual é decisão do mestre e vale sempre, inclusive
// com a luz dinâmica desligada; onde está coberta o jogador não vê nada, mesmo que o token dele "enxergue" ali. Onde está revelada,
// a névoa de visão (se ligada) continua valendo.
import type { Pt } from './geometria';
import { distanciaPontoSegmento, pontoNoPoligono } from './visibilidade';

export type ModoNevoa = 'cobrir' | 'revelar';
export type FormaNevoa = 'pincel' | 'retangulo' | 'poligono';
export const FORMAS_NEVOA: FormaNevoa[] = ['pincel', 'retangulo', 'poligono'];

export interface TracoNevoa {
  modo: ModoNevoa;
  forma: FormaNevoa;
  /** pincel: o caminho; retângulo: 2 cantos opostos; polígono: os vértices */
  pontos: Pt[];
  /** só pincel: raio em px do mundo */
  raio?: number;
}
export interface NevoaManual {
  /** a página inteira começa coberta */
  cobertaTudo: boolean;
  tracos: TracoNevoa[];
}

/** Limites (PC fraco e rede): a página inteira da mesa viaja com a névoa; ~8000 pontos dão uns 150 KB de JSON. */
export const MAX_TRACOS = 500;
export const MAX_PONTOS_TRACO = 300;
export const MAX_PONTOS_TOTAL = 8000;
export const RAIO_MIN = 2;
export const RAIO_MAX = 2000;

export const nevoaPadrao = (): NevoaManual => ({ cobertaTudo: false, tracos: [] });

const ehObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const ehNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const limitar = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const arred = (n: number) => Math.round(n * 10) / 10;

function tracoDeJson(v: unknown): TracoNevoa | null {
  if (!ehObj(v) || (v.modo !== 'cobrir' && v.modo !== 'revelar') || !FORMAS_NEVOA.includes(v.forma as FormaNevoa) || !Array.isArray(v.pontos)) return null;
  const forma = v.forma as FormaNevoa;
  const limite = forma === 'retangulo' ? 2 : MAX_PONTOS_TRACO;
  const pontos: Pt[] = [];
  for (const p of v.pontos) {
    if (pontos.length >= limite) break;
    if (ehObj(p) && ehNum(p.x) && ehNum(p.y)) pontos.push({ x: limitar(arred(p.x), -1e7, 1e7), y: limitar(arred(p.y), -1e7, 1e7) });
  }
  if (forma === 'retangulo' ? pontos.length !== 2 : forma === 'poligono' ? pontos.length < 3 : pontos.length < 1) return null;
  const t: TracoNevoa = { modo: v.modo, forma, pontos };
  if (forma === 'pincel') t.raio = ehNum(v.raio) ? limitar(arred(v.raio), RAIO_MIN, RAIO_MAX) : RAIO_MIN * 5;
  return t;
}

export const pontosDaNevoa = (n: NevoaManual) => n.tracos.reduce((s, t) => s + t.pontos.length, 0);

/** Lê a névoa (do disco ou da rede): o que não bater é descartado e os limites são aplicados. */
export function nevoaDeJson(v: unknown): NevoaManual {
  if (!ehObj(v)) return nevoaPadrao();
  const tracos: TracoNevoa[] = [];
  let total = 0;
  if (Array.isArray(v.tracos)) {
    for (const x of v.tracos) {
      if (tracos.length >= MAX_TRACOS) break;
      const t = tracoDeJson(x);
      if (!t || total + t.pontos.length > MAX_PONTOS_TOTAL) continue;
      total += t.pontos.length;
      tracos.push(t);
    }
  }
  return { cobertaTudo: v.cobertaTudo === true, tracos };
}

export const temNevoaManual = (n: NevoaManual) => n.cobertaTudo || n.tracos.some((t) => t.modo === 'cobrir');

/** O traço cabe nos limites? */
export const cabeTraco = (n: NevoaManual, t: TracoNevoa) => n.tracos.length < MAX_TRACOS && pontosDaNevoa(n) + t.pontos.length <= MAX_PONTOS_TOTAL;

/** Acrescenta um traço (normalizado). Passando do limite ou com forma inválida, devolve a mesma névoa. */
export function adicionarTraco(n: NevoaManual, t: TracoNevoa): NevoaManual {
  const novo = tracoDeJson(t);
  if (!novo || !cabeTraco(n, novo)) return n;
  return { ...n, tracos: [...n.tracos, novo] };
}
/** Tudo coberto (apaga os traços: nada mais a lembrar). */
export const cobrirTudo = (): NevoaManual => ({ cobertaTudo: true, tracos: [] });
/** Tudo revelado (apaga os traços). */
export const revelarTudo = (): NevoaManual => nevoaPadrao();

/** Afina um caminho à mão livre: só guarda um ponto novo quando andou `passo` px; sempre guarda o último; no máximo `max` pontos. */
export function afinarCaminho(pts: readonly Pt[], passo: number, max = MAX_PONTOS_TRACO): Pt[] {
  if (pts.length <= 1) return pts.slice();
  const saida: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const u = saida[saida.length - 1];
    if (Math.hypot(pts[i].x - u.x, pts[i].y - u.y) >= passo) saida.push(pts[i]);
  }
  saida.push(pts[pts.length - 1]);
  if (saida.length <= max) return saida;
  const k = (saida.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => saida[Math.round(i * k)]);
}

function tocaTraco(t: TracoNevoa, p: Pt): boolean {
  if (t.forma === 'retangulo') {
    const [a, b] = t.pontos;
    return p.x >= Math.min(a.x, b.x) && p.x <= Math.max(a.x, b.x) && p.y >= Math.min(a.y, b.y) && p.y <= Math.max(a.y, b.y);
  }
  if (t.forma === 'poligono') return pontoNoPoligono(p, t.pontos);
  const r = t.raio ?? RAIO_MIN;
  if (t.pontos.length === 1) return Math.hypot(p.x - t.pontos[0].x, p.y - t.pontos[0].y) <= r;
  for (let i = 0; i + 1 < t.pontos.length; i++) if (distanciaPontoSegmento(p, { a: t.pontos[i], b: t.pontos[i + 1] }) <= r) return true;
  return false;
}

/** O ponto está sob névoa manual? O último traço que o toca decide; sem nenhum, vale a base. */
export function cobertoNoPonto(n: NevoaManual, p: Pt): boolean {
  for (let i = n.tracos.length - 1; i >= 0; i--) if (tocaTraco(n.tracos[i], p)) return n.tracos[i].modo === 'cobrir';
  return n.cobertaTudo;
}

/** Mexe em todas as coordenadas (a célula da página mudou de tamanho). */
export const escalarNevoa = (n: NevoaManual, k: number): NevoaManual =>
  k === 1 || !n.tracos.length
    ? n
    : { ...n, tracos: n.tracos.map((t) => ({ ...t, pontos: t.pontos.map((q) => ({ x: arred(q.x * k), y: arred(q.y * k) })), ...(t.raio !== undefined ? { raio: limitar(arred(t.raio * k), RAIO_MIN, RAIO_MAX) } : {}) })) };

/** Assinatura curta (cache e comparação): muda quando a névoa muda. */
export const assinaturaNevoa = (n: NevoaManual) => `${n.cobertaTudo ? 1 : 0}:${n.tracos.length}:${pontosDaNevoa(n)}:${n.tracos.length ? n.tracos[n.tracos.length - 1].pontos[0].x + ',' + n.tracos[n.tracos.length - 1].pontos[0].y : ''}`;
