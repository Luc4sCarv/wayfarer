// Um parágrafo escrito nas letras de uma língua: um desenho (SVG) mostrado embaixo dele, na cor do texto.
import type { Traco } from '../../lingua/modelo';
import { caminhoDoTraco, partirNasLetras } from '../linguas/letras';

const ALTO = 30;
const LARGO = ALTO * 0.72;
const ESPACO = ALTO * 0.45;
const escapar = (s: string) => s.replace(/[&<>]/g, (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'));

export function escritaEmSvg(texto: string, letras: Record<string, Traco[]>, largura: number): { url: string; w: number; h: number } {
  let x = 0;
  let y = 0;
  let desenho = '';
  for (const palavra of texto.split(/\s+/).filter(Boolean)) {
    const sons = partirNasLetras(palavra, letras);
    const tam = sons.length * LARGO;
    if (x && x + tam > largura) {
      x = 0;
      y += ALTO * 1.25;
    }
    for (const c of sons) {
      // palavra maior que a linha quebra no meio
      if (x + LARGO > largura && x) {
        x = 0;
        y += ALTO * 1.25;
      }
      const tracos = letras[c.forma];
      if (tracos?.length) desenho += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${ALTO / 100}) translate(-14 0)" fill="none" stroke="#000" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">${tracos.map((t) => `<path d="${caminhoDoTraco(t)}"/>`).join('')}</g>`;
      else desenho += `<text x="${(x + LARGO / 2).toFixed(1)}" y="${(y + ALTO * 0.78).toFixed(1)}" font-family="serif" font-size="${ALTO * 0.85}" text-anchor="middle">${escapar(c.texto)}</text>`;
      x += LARGO;
    }
    x += ESPACO;
  }
  const w = Math.max(1, Math.round(largura));
  const h = Math.round(y + ALTO * 1.15);
  return { url: `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${desenho}</svg>`)}")`, w, h };
}
