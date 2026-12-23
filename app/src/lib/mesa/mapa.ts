// Mapa da mesa: zoom, pan e posição da barra de ferramentas. TS puro.
export const ZOOM_MIN = 0.2;
export const ZOOM_MAX = 4;
export const ZOOM_PASSO = 0.1;
export const GRADE_PX = 50; // lado de uma casa a 100%

export interface VistaMapa {
  zoom: number;
  /** deslocamento do mapa em px (origem do mundo na tela) */
  x: number;
  y: number;
}

export const vistaInicial = (): VistaMapa => ({ zoom: 1, x: 0, y: 0 });

export const limitarZoom = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(z * 100) / 100));

/** Muda o zoom mantendo fixo o ponto (px, py) da tela, relativo ao canto do mapa. */
export function zoomEmPonto(v: VistaMapa, novo: number, px: number, py: number): VistaMapa {
  const z = limitarZoom(novo);
  const k = z / v.zoom;
  return { zoom: z, x: px - (px - v.x) * k, y: py - (py - v.y) * k };
}

/** Roda do mouse: para cima aproxima. */
export const zoomDaRoda = (v: VistaMapa, deltaY: number, px: number, py: number): VistaMapa =>
  zoomEmPonto(v, v.zoom * (deltaY < 0 ? 1.1 : 1 / 1.1), px, py);

/** Leva a vista para que o ponto do mundo fique no centro da área (sem mudar o zoom). */
export const centralizarEm = (v: VistaMapa, p: { x: number; y: number }, areaL: number, areaA: number): VistaMapa => ({ ...v, x: areaL / 2 - p.x * v.zoom, y: areaA / 2 - p.y * v.zoom });

export const mover = (v: VistaMapa, dx: number, dy: number): VistaMapa => ({ ...v, x: v.x + dx, y: v.y + dy });

/** Recentra: zoom 100% com a origem no centro da área. */
export const recentrar = (larg: number, alt: number): VistaMapa => ({ zoom: 1, x: larg / 2, y: alt / 2 });

export const percentual = (v: VistaMapa) => Math.round(v.zoom * 100);

// ---- barra de ferramentas ----
export interface Posicao {
  x: number;
  y: number;
}
export const POSICAO_BARRA: Posicao = { x: 12, y: 12 };

/** Mantém a barra (largura/altura aproximadas) dentro da área visível. */
export function limitarPosicao(p: Posicao, areaL: number, areaA: number, barraL: number, barraA: number): Posicao {
  return {
    x: Math.round(Math.min(Math.max(0, areaL - barraL), Math.max(0, p.x))),
    y: Math.round(Math.min(Math.max(0, areaA - barraA), Math.max(0, p.y))),
  };
}

export function posicaoDeJson(txt: string | null): Posicao {
  try {
    const v = JSON.parse(txt ?? '');
    return Number.isFinite(v?.x) && Number.isFinite(v?.y) ? { x: Math.max(0, v.x), y: Math.max(0, v.y) } : { ...POSICAO_BARRA };
  } catch {
    return { ...POSICAO_BARRA };
  }
}

// ---- barra de zoom ----
/** Posição padrão do zoom: centralizado embaixo, com 14 px de margem. */
export const posicaoPadraoZoom = (areaL: number, areaA: number, zoomL: number, zoomA: number): Posicao => ({
  x: Math.round((areaL - zoomL) / 2),
  y: Math.round(areaA - zoomA - 14),
});

/** Posição salva do zoom; null = nunca movida (usa o padrão). */
export function posicaoOpcionalDeJson(txt: string | null): Posicao | null {
  try {
    const v = JSON.parse(txt ?? '');
    return Number.isFinite(v?.x) && Number.isFinite(v?.y) ? { x: Math.max(0, v.x), y: Math.max(0, v.y) } : null;
  } catch {
    return null;
  }
}

// ---- painéis das ferramentas ----
/**
 * Posição do painel flutuante colado à barra (horizontal): abaixo dela se couber (ou se houver mais espaço
 * embaixo que em cima), senão acima. Alinha com a esquerda da barra e prende dentro da área.
 */
export function posicaoPainel(barra: Posicao, barraL: number, barraA: number, areaL: number, areaA: number, painelL: number, painelA: number, folga = 6, ancoraX = 0): Posicao {
  const abaixo = areaA - (barra.y + barraA);
  const acima = barra.y;
  const emBaixo = abaixo >= painelA + folga || abaixo >= acima;
  const y = emBaixo ? barra.y + barraA + folga : barra.y - folga - painelA;
  const x = Math.min(Math.max(0, areaL - painelL), Math.max(0, barra.x + ancoraX));
  return { x: Math.round(x), y: Math.round(Math.min(Math.max(0, areaA - painelA), Math.max(0, y))) };
}

// ---- enquadrar a página na área ----
/** Zoom e posição que mostram o canvas inteiro (com folga) centralizado na área; não amplia além de 100%. */
export function enquadrar(areaL: number, areaA: number, largPx: number, altPx: number, folga = 24): VistaMapa {
  if (!(largPx > 0 && altPx > 0 && areaL > 0 && areaA > 0)) return { zoom: 1, x: areaL / 2, y: areaA / 2 };
  const z = limitarZoom(Math.min(1, (areaL - 2 * folga) / largPx, (areaA - 2 * folga) / altPx));
  return { zoom: z, x: (areaL - largPx * z) / 2, y: (areaA - altPx * z) / 2 };
}

// ---- junção entre o botão de origem e o painel (8.0.3) ----
export const CTX_ORIGEM = 'origem-painel';
/** Onde está o menu que abriu o painel: caixa dele e o x (absoluto) do centro do botão clicado. */
export interface OrigemPainel { barra: Posicao; barraL: number; barraA: number; centroX: number }
export const LARG_PONTE = 34;
export const RAIO_PONTE = 3;
export interface PontePainel { x: number; y: number; w: number; h: number }
/**
 * Ponte (aba) entre o botão de origem e o painel, em coordenadas relativas ao painel. Cobre uma borda de cada lado (1 px).
 * Devolve null se a origem e o painel não estão frente a frente (distância vertical maior que `maxGap` ou sobrepostos)
 * ou se o botão ficou fora da largura do painel. Painéis não são arrastáveis (seguem a origem), então em geral há ponte.
 */
export function pontePainel(o: OrigemPainel, painel: Posicao, painelL: number, painelA: number, larg = LARG_PONTE, maxGap = 40): PontePainel | null {
  const topoBarra = o.barra.y;
  const baseBarra = o.barra.y + o.barraA;
  const abaixo = painel.y - baseBarra; // painel abaixo da origem
  const acima = topoBarra - (painel.y + painelA); // painel acima da origem
  let yAbs: number;
  let gap: number;
  if (abaixo >= 0 && abaixo <= maxGap) {
    gap = abaixo;
    yAbs = baseBarra - 1;
  } else if (acima >= 0 && acima <= maxGap) {
    gap = acima;
    yAbs = painel.y + painelA - 1;
  } else return null;
  const esq = o.centroX - larg / 2;
  const margem = RECUO_PONTE;
  if (esq < painel.x + margem || esq + larg > painel.x + painelL - margem) return null;
  return { x: Math.round(esq - painel.x), y: Math.round(yAbs - painel.y), w: larg, h: gap + 2 };
}
/** O painel nasce com a esquerda um pouco antes do botão, para a ponte ficar dentro das bordas dele. */
export const RECUO_PONTE = 8;
export const LADO_MAIS = 20;

/** Ponte desenhada pela barra superior, em coordenadas da barra: de x, com w de largura, descendo h px a partir da borda inferior dela. */
export interface PonteBarra { x: number; w: number; h: number }
/**
 * Ponte entre o botão da barra (botaoL..botaoR, x relativo à mesa) e o painel logo abaixo (painel.y = vão até a barra).
 * Fica sob o botão e dentro da largura do painel (menos a margem dos cantos arredondados): se o painel foi empurrado
 * para a esquerda, a ponte fica só na parte do botão que ainda está sobre o painel; sem sobra suficiente, null.
 */
export function ponteBarra(botaoL: number, botaoR: number, painel: Posicao, painelL: number, margem = RECUO_PONTE, minimo = 14): PonteBarra | null {
  const l = Math.max(botaoL, painel.x + margem);
  const r = Math.min(botaoR, painel.x + painelL - margem);
  if (!(painelL > 0) || r - l < minimo || painel.y < 0 || painel.y > 40) return null;
  return { x: Math.round(l), w: Math.round(r - l), h: Math.round(painel.y) + 2 };
}
