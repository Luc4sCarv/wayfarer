// Ajudas puras do menu do token (Y4): PV/PM direto no menu e posição dos menus dentro da área do mapa. TS puro, sem UI.

/**
 * Interpreta o campo "dano/cura" do mini-controle de PV/PM.
 *  "-5" = dano de 5; "+5" = cura de 5; "5" (sem sinal) = valor novo. Devolve o valor final (entre 0 e max) ou null se o texto não é número.
 */
export function aplicarCampoPontos(texto: string, atual: number, max: number): number | null {
  const t = texto.trim().replace(',', '.').replace('−', '-');
  if (!/^[+-]?\d+(\.\d+)?$/.test(t)) return null;
  const n = Math.round(Number(t));
  const v = t.startsWith('-') ? atual + n : t.startsWith('+') ? atual + n : n;
  return Math.max(0, Math.min(max, v));
}

/** Soma `delta` ao valor atual, sem sair de 0..max. */
export const ajustarPontos = (atual: number, delta: number, max: number) => Math.max(0, Math.min(max, atual + delta));

export interface EntradaPilha {
  /** centro do token na área (px) */
  cx: number;
  cy: number;
  /** distância do centro do token até a borda da pilha de botões (px) */
  raio: number;
  /** tamanho medido da pilha (px) */
  w: number;
  h: number;
  areaL: number;
  areaA: number;
  margem?: number;
  /** caixas dos outros tokens (px da área): a pilha foge delas */
  vizinhos?: Caixa[];
}
export interface Caixa {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
/** quanto a pilha aceita se afastar do token para não tapar os vizinhos */
const AFASTA_MAX = 240;

const sobreposto = (x: number, y: number, w: number, h: number, caixas: Caixa[]) =>
  caixas.reduce((s, c) => s + Math.max(0, Math.min(x + w, c.x1) - Math.max(x, c.x0)) * Math.max(0, Math.min(y + h, c.y1) - Math.max(y, c.y0)), 0);

/** O melhor lugar em volta do token: primeiro o que tapa menos os vizinhos, depois o mais perto do lugar de costume. */
function fugirDosVizinhos(a: Required<Omit<EntradaPilha, 'margem'>> & { margem: number }, padrao: { x: number; y: number; lado: 'direita' | 'esquerda' }) {
  const { cx, cy, raio, w, h, areaL, areaA, margem, vizinhos } = a;
  const prende = (v: number, max: number) => Math.max(margem, Math.min(v, max - margem));
  let melhor = { ...padrao, area: sobreposto(padrao.x, padrao.y, w, h, vizinhos), custo: 0 };
  const tentar = (x: number, y: number, lado: 'direita' | 'esquerda', custo: number) => {
    if (x < margem || y < margem || x > areaL - w - margem || y > areaA - h - margem) return;
    const area = sobreposto(x, y, w, h, vizinhos);
    if (area < melhor.area || (area === melhor.area && area === 0 && custo < melhor.custo)) melhor = { x, y, lado, area, custo };
  };
  if (melhor.area === 0) return melhor;
  melhor.custo = Infinity;
  const passos = Math.ceil((h / 2 + raio) / 16);
  for (let extra = 0; extra <= AFASTA_MAX; extra += 8) {
    for (let i = -passos; i <= passos; i++) {
      const y = prende(cy - h / 2 + i * 16, areaA - h);
      const custo = extra + Math.abs(i * 16) / 2;
      tentar(cx + raio + extra, y, 'direita', custo + (padrao.lado === 'direita' ? 0 : 8));
      tentar(cx - raio - w - extra, y, 'esquerda', custo + (padrao.lado === 'esquerda' ? 0 : 8));
    }
    for (let i = -6; i <= 6; i++) {
      const x = prende(cx - w / 2 + (i * w) / 12, areaL - w);
      const custo = extra + Math.abs((i * w) / 12) / 2 + 16;
      tentar(x, cy - raio - h - extra, 'direita', custo);
      tentar(x, cy + raio + extra, 'direita', custo);
    }
  }
  return melhor;
}

/**
 * Onde não há espaço: recorta da pilha o quadrado de cada vizinho (`clip-path` corta o desenho e o clique), então o token
 * continua visível e clicável. Coordenadas da pilha; devolve '' quando nenhum vizinho encosta nela. Os pedaços que sobram são
 * retângulos sem sobreposição (vizinhos empilhados não "tapam o furo").
 */
export function recorteDosVizinhos(x: number, y: number, w: number, h: number, vizinhos: Caixa[]): string {
  const furos = vizinhos
    .map((c) => ({ x0: Math.floor(c.x0 - x), y0: Math.floor(c.y0 - y), x1: Math.ceil(c.x1 - x), y1: Math.ceil(c.y1 - y) }))
    .filter((c) => c.x1 > 0 && c.y1 > 0 && c.x0 < w && c.y0 < h);
  if (!furos.length) return '';
  const folga = 24; // as sombras dos botões passam um pouco da caixa
  let restos: Caixa[] = [{ x0: -folga, y0: -folga, x1: Math.ceil(w) + folga, y1: Math.ceil(h) + folga }];
  for (const f of furos) {
    restos = restos.flatMap((r) => {
      if (f.x0 >= r.x1 || f.x1 <= r.x0 || f.y0 >= r.y1 || f.y1 <= r.y0) return [r];
      const meio = { y0: Math.max(r.y0, f.y0), y1: Math.min(r.y1, f.y1) };
      return [
        { ...r, y1: f.y0 },
        { ...r, y0: f.y1 },
        { x0: r.x0, x1: f.x0, ...meio },
        { x0: f.x1, x1: r.x1, ...meio },
      ].filter((p) => p.x1 > p.x0 && p.y1 > p.y0);
    });
  }
  // tudo tapado: um caminho vazio de verdade (path("") seria inválido e não cortaria nada)
  const d = restos.map((r) => `M${r.x0} ${r.y0}H${r.x1}V${r.y1}H${r.x0}Z`).join('') || 'M0 0Z';
  return `path("${d}")`;
}

/**
 * Onde fica a pilha de botões em volta do token: à direita se couber, senão à esquerda; na vertical, centrada no token mas
 * dentro da área. Devolve o `left` (relativo ao centro do token) e o `top` (relativo ao centro, antes do translateY(-50%) sair: aqui já é o deslocamento do topo).
 */
export function posicaoPilha({ cx, cy, raio, w, h, areaL, areaA, margem = 8, vizinhos = [] }: EntradaPilha): { left: number; top: number; lado: 'direita' | 'esquerda' } {
  if (areaL <= 0 || areaA <= 0 || w <= 0 || h <= 0) return { left: raio, top: -h / 2, lado: 'direita' };
  const cabeDireita = cx + raio + w + margem <= areaL;
  const cabeEsquerda = cx - raio - w - margem >= 0;
  const lado = cabeDireita || !cabeEsquerda ? 'direita' : 'esquerda';
  const bruto = lado === 'direita' ? cx + raio : cx - raio - w;
  // sem lado que caiba (área estreita): o que sobrar fica preso na borda
  const esq = Math.max(margem, Math.min(bruto, areaL - w - margem));
  const topo = Math.max(margem, Math.min(cy - h / 2, areaA - h - margem));
  const p = fugirDosVizinhos({ cx, cy, raio, w, h, areaL, areaA, margem, vizinhos }, { x: esq, y: topo, lado });
  return { left: p.x - cx, top: p.y - cy, lado: p.lado };
}

/** Posição (`left` e `top` dentro da área) do quadro de configuração: ao lado da pilha, virando para a esquerda se faltar espaço, e nunca fora da área. */
export function posicaoQuadro(args: { cx: number; cy: number; raio: number; pilhaL: number; lado?: 'direita' | 'esquerda'; quadroL: number; quadroA: number; areaL: number; areaA: number; margem?: number }): { left: number; top: number } {
  const { cx, cy, raio, pilhaL, lado = 'direita', quadroL, quadroA, areaL, areaA, margem = 8 } = args;
  const direita = cx + raio + pilhaL + 8;
  const esquerda = cx - raio - pilhaL - 8 - quadroL;
  const cabeD = direita + quadroL + margem <= areaL;
  const cabeE = esquerda >= margem;
  const bruto = lado === 'direita' ? (cabeD || !cabeE ? direita : esquerda) : (cabeE || !cabeD ? esquerda : direita);
  const left = areaL > 0 ? Math.max(margem, Math.min(bruto, areaL - quadroL - margem)) : bruto;
  const top = areaA > 0 ? Math.max(margem, Math.min(cy - 60, areaA - quadroA - margem)) : Math.max(margem, cy - 60);
  return { left, top };
}
