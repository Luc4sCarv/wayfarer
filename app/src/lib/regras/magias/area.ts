// Área sobre a grade (TS puro). Livro Básico, "Área" (~linha 52450): esfera e cilindro surgem no cruzamento de
// quatro quadrados; cone e linha surgem adjacentes a quem lança; a linha tem 1,5m de largura.
// Regra usada: uma criatura é atingida se o CENTRO de algum dos quadrados que ela ocupa estiver dentro da área.
import type { Alcance, Area } from './tipos';

/** Coordenadas em CÉLULAS da grade (não em pixels). */
export interface Ponto {
  x: number;
  y: number;
}

export interface Ocupante {
  id: string;
  /** centro do token */
  x: number;
  y: number;
  /** lado em quadrados (1 = Médio) */
  lado: number;
}

export interface Molde {
  area: Area;
  /** o alcance do efeito preparado; obrigatório dizer, porque área de alcance pessoal não pega quem lança */
  alcance: Alcance | undefined;
  /** o `inclui_voce` do efeito */
  inclui_voce?: boolean;
  /** esfera/cilindro/nuvem/quadrado: o centro; cone/linha: o ponto de partida (centro de quem lança) */
  origem: Ponto;
  /** cone/linha: para onde aponta */
  alvo?: Ponto;
  /** metros por quadrado (1,5 no livro) */
  metrosPorCelula?: number;
  /** quem lança: precisa vir no cone, na linha e em todo alcance pessoal, para ficar de fora */
  conjurador?: Ocupante;
}

/** Abertura do cone em graus. O livro só mostra um desenho; é a mesma do efeito de cone do app. */
export const ABERTURA_CONE = 60;
const FOLGA = 1e-6;

/** Metros por quadrado a partir da escala da página. */
export const metrosPorCelula = (valor: number, unidade: string) => (unidade === 'ft' ? valor * 0.3 : valor);

export function centrosOcupados(o: Ocupante): Ponto[] {
  const n = Math.max(1, Math.round(o.lado));
  // menor que um quadrado (Minúsculo): vale o próprio centro
  if (o.lado < 1) return [{ x: o.x, y: o.y }];
  const r: Ponto[] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) r.push({ x: o.x - n / 2 + 0.5 + i, y: o.y - n / 2 + 0.5 + j });
  return r;
}

export function pontoNaArea(p: Ponto, molde: Molde): boolean {
  const { area, origem, alvo } = molde;
  const m = area.m / (molde.metrosPorCelula ?? 1.5);
  const dx = p.x - origem.x;
  const dy = p.y - origem.y;
  if (area.forma === 'cubo' || area.forma === 'quadrado') return Math.abs(dx) <= m / 2 + FOLGA && Math.abs(dy) <= m / 2 + FOLGA;
  if (area.forma !== 'cone' && area.forma !== 'linha') return Math.hypot(dx, dy) <= m + FOLGA;
  if (!alvo) return false;
  const vx = alvo.x - origem.x;
  const vy = alvo.y - origem.y;
  const v = Math.hypot(vx, vy);
  if (v < FOLGA) return false;
  const frente = (dx * vx + dy * vy) / v;
  const lado = Math.abs(dx * vy - dy * vx) / v;
  if (frente <= FOLGA) return false;
  // o alcance conta a partir da borda de quem lança, não do centro dele
  const borda = (molde.conjurador?.lado ?? 1) / 2;
  if (area.forma === 'linha') return frente <= m + borda + FOLGA && lado <= 0.5 * (1.5 / (molde.metrosPorCelula ?? 1.5)) + FOLGA;
  return Math.hypot(dx, dy) <= m + borda + FOLGA && Math.atan2(lado, frente) <= (ABERTURA_CONE / 2) * (Math.PI / 180) + FOLGA;
}

/**
 * Quem está na área. Quem lança nunca entra no próprio cone/linha, nem em área de alcance pessoal que não o mencione
 * (livro, "Pessoal": "habilidade de área que se inicia a partir do personagem e só o afeta se mencionar").
 */
export function atingidos(molde: Molde, ocupantes: readonly Ocupante[]): string[] {
  const sai = molde.area.forma === 'cone' || molde.area.forma === 'linha' || (molde.alcance === 'pessoal' && !molde.inclui_voce);
  return ocupantes
    .filter((o) => !(sai && o.id === molde.conjurador?.id))
    .filter((o) => centrosOcupados(o).some((p) => pontoNaArea(p, molde)))
    .map((o) => o.id);
}

/** Onde a origem deve encaixar: esfera, cilindro e nuvem no cruzamento; quadrado/cubo conforme o lado. */
export function encaixarOrigem(p: Ponto, area: Area, mpc = 1.5): Ponto {
  const lados = Math.max(1, Math.round(area.m / mpc));
  const centro = (area.forma === 'cubo' || area.forma === 'quadrado') && lados % 2 === 1;
  const f = (v: number) => (centro ? Math.floor(v) + 0.5 : Math.round(v));
  return { x: f(p.x), y: f(p.y) };
}

/** Alcance em metros (~linha 52385). Toque: adjacente. */
export const ALCANCE_M: Record<string, number> = { pessoal: 0, toque: 1.5, curto: 9, medio: 30, longo: 90 };
