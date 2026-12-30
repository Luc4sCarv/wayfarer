// O desenho (SVG) de uma moldura feita pela pessoa. Mesmas medidas das prontas (moldurasSvg.ts): token de raio 50, moldura até 60.
import type { EnfeiteMoldura, MolduraPropria, TexturaMoldura, TracoMoldura } from '../regras/molduraPropria';
import { RUNAS, grad, n, repetir, volta, type EstiloBarras } from './moldurasSvg';
import type { FormaToken } from './tokens';

const canais = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** mistura de `a` com `b` (0 = a, 1 = b) */
export function misturar(a: string, b: string, t: number): string {
  const [x, y] = [canais(a), canais(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}
const clara = (c: string, t: number) => misturar(c, '#ffffff', t);
const escura = (c: string, t: number) => misturar(c, '#000000', t);

/** manchas da segunda cor: ruído com `k` de contraste e `i` de quanto cobre; `relevo` faz sombra nas saliências */
const RUIDO: Partial<Record<TexturaMoldura, { tipo: 'fractalNoise' | 'turbulence'; freq: string; oitavas: number; k: number; i: number; relevo?: number }>> = {
  madeira: { tipo: 'fractalNoise', freq: '0.03 0.32', oitavas: 3, k: 3.4, i: -1.4 },
  pedra: { tipo: 'fractalNoise', freq: '0.16', oitavas: 4, k: 2.2, i: -0.85, relevo: 3.2 },
  marmore: { tipo: 'turbulence', freq: '0.035 0.06', oitavas: 4, k: -9, i: 1.5 },
  couro: { tipo: 'turbulence', freq: '0.34', oitavas: 2, k: 1.4, i: -0.2, relevo: 1.8 },
  gelo: { tipo: 'fractalNoise', freq: '0.05 0.09', oitavas: 2, k: 4.2, i: -1.8, relevo: 5 },
  lava: { tipo: 'turbulence', freq: '0.06', oitavas: 3, k: -8, i: 1.7 },
  estrelas: { tipo: 'fractalNoise', freq: '0.045', oitavas: 3, k: 3, i: -1.25 },
};
function filtro(m: MolduraPropria): string {
  const r = RUIDO[m.textura];
  if (!r) return '';
  const [vr, vg, vb] = canais(m.cor2).map((v) => n(v / 255));
  return `<filter id="t" x="-60" y="-60" width="120" height="120" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">` +
    `<feTurbulence type="${r.tipo}" baseFrequency="${r.freq}" numOctaves="${r.oitavas}" seed="7" result="r"/>` +
    `<feColorMatrix in="r" values="0 0 0 0 ${vr} 0 0 0 0 ${vg} 0 0 0 0 ${vb} 0 0 0 ${r.k} ${r.i}" result="v"/>` +
    `<feMerge result="p"><feMergeNode in="SourceGraphic"/><feMergeNode in="v"/></feMerge>` +
    (r.relevo ? `<feDiffuseLighting in="r" surfaceScale="${r.relevo}" diffuseConstant="1.25" lighting-color="#ffffff" result="l"><feDistantLight azimuth="225" elevation="52"/></feDiffuseLighting><feComposite in="p" in2="l" operator="arithmetic" k1="1" result="p"/>` : '') +
    `<feComposite in="p" in2="SourceAlpha" operator="in"/></filter>`;
}

/** o aro sem as linhas e os enfeites; `r` é o meio dele e `l` a largura */
function corpo(m: MolduraPropria, f: FormaToken, r: number, l: number): string {
  const liso = (cor: string) => volta(f, r, `stroke="${cor}" stroke-width="${l}"`);
  switch (m.textura) {
    case 'metal':
      return liso('url(#g)');
    case 'escovado': {
      const riscos = Math.max(3, Math.round(l * 1.6));
      return liso('url(#g)') + Array.from({ length: riscos }, (_, i) => volta(f, n(r - l / 2 + ((i + 0.5) * l) / riscos), `stroke="${i % 2 ? clara(m.cor2, 0.2) : escura(m.cor, 0.45)}" stroke-width="${n((l / riscos) * 0.55)}" opacity="${[0.55, 0.35, 0.7, 0.45][i % 4]}" stroke-dasharray="${23 + ((i * 17) % 31)} ${2 + (i % 3)}"`)).join('');
    }
    case 'corda': {
      const q = Math.round(330 / Math.max(5, l * 0.9));
      return liso(escura(m.cor, 0.45)) + repetir(f, q, r, () => `<path d="M${n(-l * 0.5)} ${n(l * 0.46)}C${n(-l * 0.1)} ${n(l * 0.4)} ${n(l * 0.1)} ${n(-l * 0.4)} ${n(l * 0.5)} ${n(-l * 0.46)}" fill="none" stroke="${m.cor}" stroke-width="${n(l * 0.42)}" stroke-linecap="round"/><path d="M${n(-l * 0.4)} ${n(l * 0.3)}C${n(-l * 0.1)} ${n(l * 0.25)} ${n(l * 0.05)} ${n(-l * 0.35)} ${n(l * 0.35)} ${n(-l * 0.42)}" fill="none" stroke="${m.cor2}" stroke-width="${n(l * 0.1)}" stroke-linecap="round" opacity="0.8"/>`);
    }
    case 'escamas': {
      const [fileiras, e] = [l > 6 ? 3 : 2, l / (l > 6 ? 3 : 2)];
      const q = Math.round(325 / (e * 1.5));
      return liso(escura(m.cor, 0.5)) + Array.from({ length: fileiras }, (_, i) => repetir(f, q, n(r - l / 2 + e * (i + 0.1)), () => `<path d="M${n(-e * 0.8)} 0C${n(-e * 0.8)} ${n(-e * 0.9)} 0 ${n(-e * 1.25)} 0 ${n(-e * 1.25)}C0 ${n(-e * 1.25)} ${n(e * 0.8)} ${n(-e * 0.9)} ${n(e * 0.8)} 0Z" fill="url(#g)" stroke="${escura(m.cor, 0.62)}" stroke-width="0.5"/>`, i % 2 ? 0.5 : 0)).reverse().join('');
    }
    case 'estrelas':
      return `<g filter="url(#t)">${liso(m.cor)}</g>` + repetir(f, 46, r, (i) => `<circle cy="${n((((i * 37) % 11) / 10 - 0.5) * l * 0.8)}" r="${[0.7, 0.45, 1.1, 0.55][i % 4]}" fill="${clara(m.cor2, 0.6)}"/>`);
    case 'lisa':
      return liso(m.cor);
    default:
      return `<g filter="url(#t)">${liso(m.cor)}</g>`;
  }
}

/** até onde cada enfeite chega para fora, para não ser cortado na beira do desenho */
const ALCANCE: Record<Exclude<EnfeiteMoldura, 'nenhum'>, number> = { rebites: 3.3, gemas: 5, losangos: 7.1, espinhos: 8, garras: 8, chamas: 8.3, folhas: 8, runas: 4.8, estrelas: 6.6, luas: 5.5, caveiras: 7 };
type Peca = (cor: string, luz: string, sombra: string, i: number) => string;
/** cada enfeite aponta para fora (para cima) e nasce no meio do aro */
const PECAS: Record<Exclude<EnfeiteMoldura, 'nenhum'>, Peca> = {
  rebites: (c, l, s) => `<circle r="2.7" fill="${c}" stroke="${s}" stroke-width="1"/><circle cx="-0.8" cy="-0.8" r="0.9" fill="${l}"/>`,
  gemas: (c, l, s) => `<circle r="5" fill="${s}"/><circle r="4" fill="${c}"/><path d="M-2.6 -1.2A3 3 0 0 1 0.6 -2.8" fill="none" stroke="${l}" stroke-width="1.1" stroke-linecap="round"/><circle cx="1.4" cy="1.6" r="0.8" fill="${l}" opacity="0.6"/>`,
  losangos: (c, l, s) => `<path d="M0 -6.5L5 0L0 6.5L-5 0Z" fill="${c}" stroke="${s}" stroke-width="1.1" stroke-linejoin="round"/><path d="M0 -6.5L5 0H-5Z" fill="${l}" opacity="0.4"/>`,
  espinhos: (c, l, s) => `<path d="M-4 2.5L0 -7.5L4 2.5Z" fill="${c}" stroke="${s}" stroke-width="0.9" stroke-linejoin="round"/><path d="M-2.6 1.8L0 -6L-0.4 1.8Z" fill="${l}" opacity="0.6"/>`,
  garras: (c, l, s) => `<path d="M-3.6 3C-4 -2 -1.5 -6.5 4.5 -7.5C2 -4.5 2.8 -1 3.6 3Z" fill="${c}" stroke="${s}" stroke-width="0.9" stroke-linejoin="round"/><path d="M-2.3 1.8C-2.5 -2 -0.5 -4.8 2 -6" fill="none" stroke="${l}" stroke-width="0.9" stroke-linecap="round" opacity="0.8"/>`,
  chamas: (c, l, s) => `<path d="M0 4C-4.8 4 -5 -0.5 -2.6 -3C-2.4 -1.4 -1.6 -1 -1 -1.6C-1.6 -4.4 0.4 -6.2 1.4 -8C1.6 -5 5 -3 4.4 0.6C4 3 2 4 0 4Z" fill="${c}" stroke="${s}" stroke-width="0.6"/><path d="M0.2 3C-2.2 3 -2 0.6 -0.6 -0.6C-0.2 0.4 0.6 0 0.8 -2C2.6 -0.4 2.8 3 0.2 3Z" fill="${l}"/>`,
  folhas: (c, l, s, i) => `<g transform="rotate(${i % 2 ? 62 : -62}) translate(0 3)"><path d="M0 0C5 -3 5 -9 0 -12C-5 -9 -5 -3 0 0Z" fill="${c}" stroke="${s}" stroke-width="0.8"/><path d="M0 -1V-10" stroke="${l}" stroke-width="0.6"/></g>`,
  runas: (c, l, _s, i) => `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${RUNAS[i % RUNAS.length]}" transform="scale(1.3)" stroke="${c}" stroke-width="1.7"/><path d="${RUNAS[i % RUNAS.length]}" transform="scale(1.3)" stroke="${l}" stroke-width="0.6"/></g>`,
  estrelas: (c, l, s) => `<path d="M0 -6.2L1.6 -2.1L5.9 -1.9L2.5 0.8L3.7 5L0 2.6L-3.7 5L-2.5 0.8L-5.9 -1.9L-1.6 -2.1Z" fill="${c}" stroke="${s}" stroke-width="0.8" stroke-linejoin="round"/><path d="M0 -4.6L1 -1.6L0 0L-1 -1.6Z" fill="${l}" opacity="0.7"/>`,
  luas: (c, l, s) => `<path d="M2.2 -4.8A5 5 0 1 0 4.8 2.2A4.2 4.2 0 0 1 2.2 -4.8Z" fill="${c}" stroke="${s}" stroke-width="0.8" stroke-linejoin="round"/><path d="M-3.4 1.2A3.8 3.8 0 0 1 -0.8 -3.4" fill="none" stroke="${l}" stroke-width="0.8" stroke-linecap="round"/>`,
  caveiras: (c, l, s) => `<path d="M-4.6 -1.4C-4.6 -8 4.6 -8 4.6 -1.4C4.6 0.6 3.6 1.2 3 1.8V4.2H-3V1.8C-3.6 1.2 -4.6 0.6 -4.6 -1.4Z" fill="${c}" stroke="${s}" stroke-width="0.8" stroke-linejoin="round"/><circle cx="-1.9" cy="-1.2" r="1.35" fill="${s}"/><circle cx="1.9" cy="-1.2" r="1.35" fill="${s}"/><path d="M0 0.4L-0.7 1.7H0.7ZM-1.2 2.7V4.2M0 2.7V4.2M1.2 2.7V4.2" fill="${s}" stroke="${s}" stroke-width="0.5"/><path d="M-3.2 -3.4C-2.6 -5 -1.4 -5.6 0 -5.7" fill="none" stroke="${l}" stroke-width="0.7" stroke-linecap="round"/>`,
};

/** o caminho de um traço, macio (cada ponto puxa a curva até o meio do caminho para o próximo) */
export function caminhoDoTraco(p: readonly number[]): string {
  if (p.length < 4) return `M${n(p[0])} ${n(p[1])}h0.01`;
  let d = `M${n(p[0])} ${n(p[1])}`;
  if (p.length === 4) return `${d}L${n(p[2])} ${n(p[3])}`;
  for (let i = 2; i < p.length - 2; i += 2) d += `Q${n(p[i])} ${n(p[i + 1])} ${n((p[i] + p[i + 2]) / 2)} ${n((p[i + 1] + p[i + 3]) / 2)}`;
  return `${d}L${n(p.at(-2)!)} ${n(p.at(-1)!)}`;
}
export function svgDoTraco(t: TracoMoldura): string {
  const um = `<path d="${caminhoDoTraco(t.pontos)}"/>`;
  const par = t.espelho ? `${um}<g transform="scale(-1 1)">${um}</g>` : um;
  const voltas = Array.from({ length: t.vezes }, (_, i) => (i ? `<g transform="rotate(${n((i * 360) / t.vezes)})">${par}</g>` : par)).join('');
  return `<g fill="none" stroke="${t.cor}" stroke-width="${t.grossura / 2}" stroke-linecap="round" stroke-linejoin="round">${voltas}</g>`;
}

export function svgMolduraPropria(m: MolduraPropria, f: FormaToken): string {
  const l = m.largura;
  // começa um pouco para dentro da foto, para não sobrar fresta
  // com brilho, o aro recua o bastante para a luz não acabar num corte reto
  const r = Math.min(47 + l / 2, 60 - l / 2 - (m.brilho ? 1.7 + 1.7 * m.brilho : 1.2));
  const metal = m.textura === 'escamas' ? [clara(m.cor, 0.25), m.cor2, m.cor, escura(m.cor, 0.35)] : [m.cor2, m.cor, escura(m.cor, 0.45), misturar(m.cor, m.cor2, 0.7), m.cor, escura(m.cor, 0.35), m.cor2];
  const aro = (cor: string, mais = 0) => volta(f, r, `stroke="${cor}" stroke-width="${n(l + mais)}"`);
  const brilho = m.brilho ? `<g filter="url(#b)" opacity="${[0, 0.6, 0.85, 1][m.brilho]}">${aro(m.corBrilho, 1 + m.brilho)}</g>` : '';
  const linha = (raio: number) => volta(f, n(raio), `stroke="${m.corLinha}" stroke-width="1"`);
  const fio = Math.min(1.6, l * 0.22);
  const peca = m.enfeite === 'nenhum' ? '' : repetir(f, m.quantos, n(Math.min(r, 60 - (ALCANCE[m.enfeite] * m.tamanho) / 100)), (i) => `<g transform="scale(${n(m.tamanho / 100)})">${PECAS[m.enfeite as Exclude<EnfeiteMoldura, 'nenhum'>](m.corEnfeite, clara(m.corEnfeite, 0.6), escura(m.corEnfeite, 0.68), i)}</g>`, m.giro / 100);
  return `<defs>${grad('g', metal)}<linearGradient id="v" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.32"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.4"/></linearGradient>` +
    `<filter id="b" x="-60" y="-60" width="120" height="120" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="${n(0.6 + m.brilho * 0.6)}"/></filter>${filtro(m)}</defs>` +
    brilho + aro(m.contorno, 2.4) + corpo(m, f, r, l) + aro('url(#v)') +
    (m.linhas === 'dentro' || m.linhas === 'duas' ? linha(r - l / 2 + fio) : '') + (m.linhas === 'fora' || m.linhas === 'duas' ? linha(r + l / 2 - fio) : '') +
    peca + m.tracos.map(svgDoTraco).join('');
}

export function barrasDaPropria(m: MolduraPropria): EstiloBarras {
  return { pv: '#d9534f', pm: '#4f8fe0', trilho: escura(m.contorno, 0.6), borda: m.cor, redonda: !['pedra', 'madeira', 'gelo', 'escamas'].includes(m.textura) && !['espinhos', 'garras'].includes(m.enfeite) };
}
