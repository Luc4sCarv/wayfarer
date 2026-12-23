// Empacotamento denso dos widgets (sem vãos). TypeScript puro.
// A grade tem `cols` colunas; cada widget ocupa `colunas` colunas e tem uma altura. Em ordem, cada widget vai para o lugar
// mais alto onde cabe (o menor y entre as posições possíveis; empate = mais à esquerda). Assim cada widget "sobe" até encostar
// no de cima, em qualquer coluna, e não sobram buracos embaixo dos mais baixos (como colunas de revista / masonry).
export interface CaixaEmpacotar {
  id: string;
  colunas: number;
  altura: number;
  /** coluna inicial travada: o widget só sobe ou desce nela (não pula para o lado quando um vizinho cresce) */
  x?: number;
}
export interface Posicao {
  id: string;
  /** coluna inicial (0 a cols-1) */
  x: number;
  /** distância do topo, em px */
  y: number;
  /** colunas ocupadas (limitadas a `cols`) */
  colunas: number;
  altura: number;
}

/** `espaco`: folga (px) somada abaixo de cada widget. Devolve as posições (na ordem de entrada) e a altura total. */
export function empacotar(itens: CaixaEmpacotar[], cols: number, espaco = 0): { posicoes: Posicao[]; altura: number } {
  const n = Math.max(1, Math.floor(cols));
  const topo = new Array<number>(n).fill(0);
  const posicoes: Posicao[] = [];
  for (const it of itens) {
    const c = Math.min(n, Math.max(1, Math.floor(it.colunas) || 1));
    const h = Math.max(0, it.altura) + espaco;
    let melhorX = 0;
    let melhorY = Infinity;
    const travada = it.x !== undefined && it.x >= 0 && it.x + c <= n ? it.x : null;
    for (let x = travada ?? 0; x + c <= n && (travada === null || x === travada); x++) {
      let y = 0;
      for (let k = x; k < x + c; k++) if (topo[k] > y) y = topo[k];
      if (y < melhorY) {
        melhorY = y;
        melhorX = x;
      }
    }
    for (let k = melhorX; k < melhorX + c; k++) topo[k] = melhorY + h;
    posicoes.push({ id: it.id, x: melhorX, y: melhorY, colunas: c, altura: it.altura });
  }
  return { posicoes, altura: Math.max(0, ...topo) };
}
