/** O pedaço quadrado do retrato que aparece no token, em frações: canto na largura e na altura, e lado sobre o menor lado. */
export interface FocoDoToken { x: number; y: number; l: number }
export function focoValido(v: unknown): v is FocoDoToken {
  const f = v as FocoDoToken | null;
  return !!f && typeof f === 'object' && [f.x, f.y, f.l].every((n) => typeof n === 'number' && n >= 0 && n <= 1) && f.l >= 0.02;
}
/** Quadrado da imagem w x h: o escolhido ou, sem escolha, no meio da largura e perto do topo (numa imagem em pé, é onde está o rosto). */
export function recorteQuadrado(w: number, h: number, foco?: FocoDoToken): { sx: number; sy: number; lado: number } {
  const menor = Math.max(1, Math.min(w, h));
  if (focoValido(foco)) {
    const lado = Math.max(1, Math.round(menor * foco.l));
    return { sx: Math.min(w - lado, Math.round(w * foco.x)), sy: Math.min(h - lado, Math.round(h * foco.y)), lado };
  }
  return { sx: Math.floor((w - menor) / 2), sy: Math.floor((h - menor) * 0.1), lado: menor };
}
