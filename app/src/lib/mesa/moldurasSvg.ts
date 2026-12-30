// Desenhos das molduras de token (SVG feito aqui, sem arquivos de fora) e o estilo das barras que acompanham cada uma.
// Sistema de coordenadas: o token é o círculo (ou quadrado) de raio 50 no centro; a moldura vai até 60 (MOLDURA_ESCALA).
import { lerMolduraPropria } from '../regras/molduraPropria';
import { ehPronta, type MolduraId, type MolduraPronta } from '../regras/molduras';
import { barrasDaPropria, svgMolduraPropria } from './molduraPropriaSvg';
import type { FormaToken } from './tokens';

/** lado do desenho da moldura em relação ao lado do token */
export const MOLDURA_ESCALA = 1.2;

export interface EstiloBarras {
  pv: string;
  pm: string;
  /** fundo e contorno da barra */
  trilho: string;
  borda: string;
  /** pontas arredondadas (senão retas) */
  redonda: boolean;
}
export const BARRAS_PADRAO: EstiloBarras = { pv: '#c9504c', pm: '#4f8fe0', trilho: 'rgba(0,0,0,0.65)', borda: 'rgba(0,0,0,0.65)', redonda: false };
const BARRAS_MOLDURA: Record<MolduraPronta, EstiloBarras> = {
  ouro: { pv: '#d9534f', pm: '#4f8fe0', trilho: '#2a1e05', borda: '#e8c15a', redonda: true },
  prata: { pv: '#c94f6d', pm: '#5aa7e0', trilho: '#1c232b', borda: '#cfd8e3', redonda: true },
  ferro: { pv: '#b8403a', pm: '#4a7fb5', trilho: '#14161a', borda: '#7b838f', redonda: false },
  madeira: { pv: '#b9482f', pm: '#4d8fa6', trilho: '#2b1a0c', borda: '#a5723f', redonda: false },
  runas: { pv: '#e0556f', pm: '#37d6e8', trilho: '#10151f', borda: '#37d6e8', redonda: false },
  espinhos: { pv: '#e2352f', pm: '#9a5bd6', trilho: '#17060a', borda: '#8f1d24', redonda: false },
  folhas: { pv: '#cf6a3c', pm: '#3fa7a0', trilho: '#0f2012', borda: '#6fae4a', redonda: true },
  pedra: { pv: '#b5544a', pm: '#5b86b8', trilho: '#24262a', borda: '#a7a8a4', redonda: false },
};

export function barrasDaMoldura(id: MolduraId | undefined): EstiloBarras {
  if (!id) return BARRAS_PADRAO;
  if (ehPronta(id)) return BARRAS_MOLDURA[id];
  const m = lerMolduraPropria(id);
  return m ? barrasDaPropria(m) : BARRAS_PADRAO;
}

export const n = (v: number) => Math.round(v * 100) / 100;

/** Ponto na volta de raio `r`: `t` de 0 a 1 a partir do alto, no sentido horário; `a` é o ângulo "para fora" em graus. */
function ponto(forma: FormaToken, t: number, r: number): { x: number; y: number; a: number } {
  if (forma === 'redondo') {
    const ang = t * Math.PI * 2 - Math.PI / 2;
    return { x: n(Math.cos(ang) * r), y: n(Math.sin(ang) * r), a: n(t * 360) };
  }
  // quadrado: começa no meio do lado de cima
  const p = (((t + 0.125) % 1) + 1) % 1; // 0 = canto superior esquerdo
  const lado = Math.floor(p * 4);
  const f = n(p * 4 - lado) * 2 * r - r;
  return [
    { x: n(f), y: -r, a: 0 },
    { x: r, y: n(f), a: 90 },
    { x: n(-f), y: r, a: 180 },
    { x: -r, y: n(-f), a: 270 },
  ][lado];
}

/** traço que acompanha a forma do token */
export const volta = (forma: FormaToken, r: number, attrs: string) =>
  forma === 'redondo' ? `<circle r="${r}" fill="none" ${attrs}/>` : `<rect x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}" rx="${n(r * 0.14)}" fill="none" ${attrs}/>`;

/** repete `peca` (desenhada apontando para cima, na origem) `q` vezes em volta */
export const repetir = (forma: FormaToken, q: number, r: number, peca: (i: number) => string, desloc = 0) =>
  Array.from({ length: q }, (_, i) => {
    const p = ponto(forma, (i + desloc) / q, r);
    return `<g transform="translate(${p.x} ${p.y}) rotate(${p.a})">${peca(i)}</g>`;
  }).join('');

export const grad = (id: string, cores: string[]) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${cores.map((c, i) => `<stop offset="${n(i / (cores.length - 1))}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const anel = (forma: FormaToken, cor: string, borda: string, r = 52, l = 8) =>
  volta(forma, r, `stroke="${borda}" stroke-width="${l + 2.5}"`) + volta(forma, r, `stroke="${cor}" stroke-width="${l}"`);

export const RUNAS = ['M-2 -3L0 3L2 -3', 'M0 -3V3M0 -1L2 -3', 'M-2 3L0 -3L2 3M-1 1H1', 'M-2 -3H2L-2 3H2', 'M0 -3V3M-2 -1L2 1'];

const DESENHOS: Record<MolduraPronta, (f: FormaToken) => string> = {
  ouro: (f) =>
    `<defs>${grad('g', ['#fff1b0', '#d9a520', '#8a6410', '#f2cf5b'])}</defs>` +
    anel(f, 'url(#g)', '#4a3305') +
    volta(f, 49, 'stroke="#fff3c2" stroke-width="0.8"') +
    repetir(f, 4, 53, () => '<path d="M0 -6L5 0L0 6L-5 0Z" fill="#b3262e" stroke="#ffe9a0" stroke-width="1.4"/>') +
    repetir(f, 4, 53, () => '<circle r="2.4" fill="#ffe9a0" stroke="#4a3305" stroke-width="0.8"/>', 0.5),
  prata: (f) =>
    `<defs>${grad('g', ['#ffffff', '#aab4c0', '#6d7784', '#e6ecf3'])}</defs>` +
    anel(f, 'url(#g)', '#2b333d', 50.5, 3.5) +
    anel(f, 'url(#g)', '#2b333d', 56, 3) +
    repetir(f, 16, 53.2, () => '<circle r="1.7" fill="#dfe7f0" stroke="#2b333d" stroke-width="0.6"/>'),
  ferro: (f) =>
    `<defs>${grad('g', ['#7d848d', '#3b4047', '#23262b', '#5a616a'])}</defs>` +
    anel(f, 'url(#g)', '#0c0d0f', 52.5, 10) +
    repetir(f, 12, 52.5, () => '<circle r="2.6" fill="#8c939d" stroke="#101114" stroke-width="1"/><circle cx="-0.8" cy="-0.8" r="0.8" fill="#dfe3e8"/>'),
  madeira: (f) =>
    anel(f, '#8a5a2b', '#3a2210', 53, 10) +
    volta(f, 50.5, 'stroke="#b98a52" stroke-width="1" stroke-dasharray="17 6"') +
    volta(f, 54, 'stroke="#5c3817" stroke-width="1.2" stroke-dasharray="11 9"') +
    volta(f, 56.5, 'stroke="#b98a52" stroke-width="0.7" stroke-dasharray="7 13"') +
    repetir(f, 4, 53, () => '<rect x="-4" y="-6.5" width="8" height="13" rx="1.5" fill="#4a3a2a" stroke="#1d1308" stroke-width="1"/><circle cy="-3" r="1.3" fill="#c9b08a"/><circle cy="3" r="1.3" fill="#c9b08a"/>', 0.5),
  runas: (f) =>
    anel(f, '#232a3a', '#0a0d14', 53, 11) +
    volta(f, 48, 'stroke="#37d6e8" stroke-width="1"') +
    volta(f, 58.2, 'stroke="#37d6e8" stroke-width="0.8" opacity="0.7"') +
    repetir(f, 10, 53, (i) => `<path d="${RUNAS[i % RUNAS.length]}" transform="scale(1.25)" fill="none" stroke="#7ff1ff" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>`),
  espinhos: (f) =>
    repetir(f, 16, 52, (i) => `<path d="M-4.5 0L${i % 2 ? 2 : -2} ${i % 2 ? -7 : -8.5}L4.5 0Z" fill="#8f1d24" stroke="#1c0406" stroke-width="1"/>`) +
    anel(f, '#3a0d12', '#c4343c', 51, 5) +
    repetir(f, 16, 51, () => '<path d="M-2.5 2L0 -2L2.5 2Z" fill="#e8b7a0"/>', 0.5),
  folhas: (f) =>
    volta(f, 52, 'stroke="#3f6b2a" stroke-width="3.5"') +
    volta(f, 52, 'stroke="#83b857" stroke-width="1" stroke-dasharray="9 7"') +
    repetir(f, 14, 52, (i) => `<g transform="rotate(${i % 2 ? 58 : -122})"><path d="M0 0C5 -3 5 -9 0 -12C-5 -9 -5 -3 0 0Z" fill="${i % 2 ? '#6fae4a' : '#4f8c37'}" stroke="#1f3a14" stroke-width="0.8"/><path d="M0 -1V-10" stroke="#c9e7a8" stroke-width="0.5"/></g>`) +
    repetir(f, 4, 53, () => '<circle r="2.6" fill="#e8d25a" stroke="#6b5a10" stroke-width="0.8"/>', 0.25),
  pedra: (f) =>
    anel(f, '#8b8d89', '#2f302d', 53.5, 10) +
    volta(f, 49.8, 'stroke="#b9bbb6" stroke-width="1.4"') +
    repetir(f, 14, 53.5, (i) => `<path d="M0 -5.5L${i % 2 ? 1.5 : -1.5} 0L0 5.5" fill="none" stroke="#3b3d39" stroke-width="1.3"/>`) +
    repetir(f, 14, 54, (i) => `<circle cx="${i % 3 ? 1 : -1}" r="${i % 2 ? 1 : 1.6}" fill="#6a6c68"/>`, 0.5),
};

export function svgMoldura(id: MolduraId, forma: FormaToken): string {
  const m = ehPronta(id) ? null : lerMolduraPropria(id);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 -60 120 120" width="480" height="480">${m ? svgMolduraPropria(m, forma) : ehPronta(id) ? DESENHOS[id](forma) : ''}</svg>`;
}
const urls = new Map<string, string>();
export function urlMoldura(id: MolduraId, forma: FormaToken = 'redondo'): string {
  const k = `${id}|${forma}`;
  let u = urls.get(k);
  // quem está desenhando gera uma por traço
  if (!u && urls.size > 200) urls.clear();
  if (!u) urls.set(k, (u = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMoldura(id, forma))}`));
  return u;
}
