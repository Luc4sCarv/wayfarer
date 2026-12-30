// Manchas desenhadas em código (sangue, tinta, café, digital, queimado): cada número dá uma diferente. O desenho é só a
// forma (a cor vem da peça), menos o queimado. TS puro.
import { sorteio } from './folha';

export const MANCHAS = [['sangue', 'Sangue', '#8e1010'], ['respingo', 'Respingos', '#8e1010'], ['escorrido', 'Escorrido', '#8e1010'], ['tinta', 'Tinta', '#17151c'], ['pingos', 'Pingos de tinta', '#17151c'], ['digital', 'Digital', '#2a211b'], ['cafe', 'Marca de caneca', '#6b4320'], ['umidade', 'Umidade', '#7a5a2c'], ['queimado', 'Queimado', '#000000']] as const;
export type Mancha = (typeof MANCHAS)[number][0];
export const corDaMancha = (tipo: string) => MANCHAS.find((m) => m[0] === tipo)?.[2] ?? '#17151c';

type R = () => number;
const f1 = (v: number) => v.toFixed(1);
/** contorno fechado e macio em volta de um ponto */
function bolha(r: R, x: number, y: number, raio: number, rugas: number, lados = 26): string {
  const fase = [r() * 7, r() * 7, r() * 7];
  const p = Array.from({ length: lados }, (_, i) => {
    const a = (i / lados) * Math.PI * 2;
    const k = 1 + rugas * (0.5 * Math.sin(3 * a + fase[0]) + 0.3 * Math.sin(5 * a + fase[1]) + 0.25 * Math.sin(9 * a + fase[2]) + (r() - 0.5) * 0.35);
    return [x + Math.cos(a) * raio * k, y + Math.sin(a) * raio * k];
  });
  const meio = (a: number[], b: number[]) => `${f1((a[0] + b[0]) / 2)} ${f1((a[1] + b[1]) / 2)}`;
  return `M${meio(p[lados - 1], p[0])}${p.map((q, i) => `Q${f1(q[0])} ${f1(q[1])} ${meio(q, p[(i + 1) % lados])}`).join('')}Z`;
}
/** gotas que voam do centro, menores e mais compridas quanto mais longe */
function gotas(r: R, x: number, y: number, de: number, ate: number, quantas: number, lado?: number): string {
  let s = '';
  for (let i = 0; i < quantas; i++) {
    const a = lado === undefined ? r() * 360 : lado + (r() - 0.5) * 70;
    const d = de + (ate - de) * r() ** 1.3;
    const t = (0.5 + 3.2 * r() ** 2) * (1.15 - (d / ate) * 0.7);
    s += `<ellipse cx="${f1(d)}" rx="${f1(t * (1 + r() * 0.9))}" ry="${f1(t)}" transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)})"/>`;
  }
  return s;
}

const DESENHOS: Record<Mancha, (r: R) => string> = {
  sangue: (r) => `<path d="${bolha(r, 50, 50, 23, 0.16)}" opacity=".88"/><path d="${bolha(r, 50, 50, 19, 0.2)}" opacity=".5"/>${gotas(r, 50, 50, 24, 47, 26)}`,
  respingo: (r) => gotas(r, 12, 50, 2, 86, 70, 0) + gotas(r, 12, 50, 2, 40, 14, 0),
  escorrido: (r) => {
    let s = `<path d="${bolha(r, 50, 16, 13, 0.2)}"/>`;
    for (let i = 0; i < 5; i++) {
      const x = 40 + i * 5 + (r() - 0.5) * 3;
      const fim = 30 + r() * 62;
      const t = 0.9 + r() * 1.4;
      s += `<path d="M${f1(x - t)} 16C${f1(x - t * 0.5)} ${f1(fim * 0.6)} ${f1(x - t)} ${f1(fim - 5)} ${f1(x - t * 1.3)} ${f1(fim)}A${f1(t * 1.4)} ${f1(t * 1.7)} 0 0 0 ${f1(x + t * 1.3)} ${f1(fim)}C${f1(x + t)} ${f1(fim - 5)} ${f1(x + t * 0.5)} ${f1(fim * 0.6)} ${f1(x + t)} 16Z"/>`;
    }
    return s;
  },
  tinta: (r) => `<path d="${bolha(r, 50, 50, 24, 0.26, 34)}"/>${gotas(r, 50, 50, 25, 48, 16)}`,
  pingos: (r) => Array.from({ length: 7 }, () => `<path d="${bolha(r, 14 + r() * 72, 14 + r() * 72, 1.5 + r() * 6, 0.12, 14)}"/>`).join('') + gotas(r, 50, 50, 4, 46, 24),
  digital: (r) => {
    const cx = 50 + (r() - 0.5) * 6;
    const cy = 56 + (r() - 0.5) * 8;
    let s = '';
    for (let i = 1; i < 15; i++) s += `<path d="M${f1(cx - i * 2.7)} ${f1(cy + 34)}C${f1(cx - i * 2.9)} ${f1(cy - i * 1.4)} ${f1(cx - i * 1.7)} ${f1(cy - i * 3.6)} ${f1(cx + (r() - 0.5) * 2)} ${f1(cy - i * 3.6)}S${f1(cx + i * 2.9)} ${f1(cy - i * 1.4)} ${f1(cx + i * 2.7)} ${f1(cy + 34)}" stroke-dasharray="${f1(9 + r() * 24)} ${f1(0.6 + r() * 1.6)} ${f1(4 + r() * 12)} ${f1(0.5 + r() * 1.2)}" opacity="${f1(0.6 + r() * 0.4)}"/>`;
    return `<defs><clipPath id="d"><ellipse cx="50" cy="50" rx="29" ry="41"/></clipPath><filter id="r" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="${Math.floor(r() * 99)}"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter></defs><g clip-path="url(#d)" filter="url(#r)" fill="none" stroke="#000" stroke-width="1.35" stroke-linecap="round">${s}</g>`;
  },
  cafe: (r) => {
    const v = r() * 360;
    const anel = (raio: number, t: number, o: number) => `<circle cx="50" cy="50" r="${raio}" fill="none" stroke="#000" stroke-width="${t}" opacity="${o}" stroke-dasharray="${f1(150 + r() * 70)} ${f1(6 + r() * 22)} 40 3" transform="rotate(${f1(v)} 50 50)"/>`;
    return `<circle cx="50" cy="50" r="38" opacity=".09"/>${anel(39, 3.4, 0.35)}${anel(40.6, 1, 0.55)}${anel(37.2, 0.7, 0.4)}${gotas(r, 50, 50, 42, 49, 5)}`;
  },
  umidade: (r) => `<path d="${bolha(r, 50, 50, 36, 0.13, 40)}" opacity=".12"/><path d="${bolha(r, 48, 52, 27, 0.16, 36)}" opacity=".1"/><path d="${bolha(r, 50, 50, 36, 0.13, 40)}" fill="none" stroke="#000" stroke-width=".9" opacity=".22"/>`,
  queimado: (r) => {
    const s = r;
    const d = bolha(s, 50, 50, 21, 0.3, 40);
    return `<defs><radialGradient id="q"><stop offset=".45" stop-color="#160a04"/><stop offset=".62" stop-color="#3d1d0a" stop-opacity=".85"/><stop offset="1" stop-color="#8a5422" stop-opacity="0"/></radialGradient><filter id="b"><feGaussianBlur stdDeviation="1.1"/></filter></defs><circle cx="50" cy="50" r="46" fill="url(#q)"/><path d="${d}" fill="#0b0603" filter="url(#b)"/>`;
  },
};

/** o SVG de `mancha:<tipo>:<número>`; null se o tipo não existe */
export function svgDaMancha(src: string): string | null {
  const [, tipo, num] = src.split(':');
  if (!Object.hasOwn(DESENHOS, tipo ?? '')) return null;
  const s = Math.abs(Math.round(Number(num))) || 1;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="400" height="400">${DESENHOS[tipo as Mancha](sorteio(s * 31 + tipo.length))}</svg>`;
}
