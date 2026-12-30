// As cores do mapa nos três estilos. A arte é escrita com as cores do "Colorido"; Pergaminho (sépia e tinta) e Noite
// saem da mesma cor por transformação, para que trocar de estilo não exija outro desenho.

export const ESTILOS = [
  { id: 'colorido', nome: 'Colorido' },
  { id: 'pergaminho', nome: 'Pergaminho' },
  { id: 'noite', nome: 'Noite' },
] as const;
export type Estilo = (typeof ESTILOS)[number]['id'];
export const ehEstilo = (v: unknown): v is Estilo => ESTILOS.some((e) => e.id === v);

export type Rgb = readonly [number, number, number];

export function rgbDe(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function tingirRgb(r: number, g: number, b: number, estilo: Estilo): [number, number, number] {
  if (estilo === 'colorido') return [r, g, b];
  const l = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
  if (estilo === 'pergaminho') {
    // da tinta marrom ao papel, guardando um pouco da cor de cada coisa
    const t = Math.min(1, l * 1.12);
    return [(58 + (238 - 58) * t) * 0.84 + r * 0.16, (38 + (220 - 38) * t) * 0.84 + g * 0.16, (22 + (178 - 22) * t) * 0.84 + b * 0.16];
  }
  // noite: luz fria de lua
  return [r * 0.27 + l * 20 + 6, g * 0.34 + l * 28 + 10, b * 0.46 + l * 48 + 26];
}

const guardadas = new Map<string, string>();
/** `#rrggbb` no estilo pedido, como cor de canvas. */
export function tingir(hex: string, estilo: Estilo): string {
  if (estilo === 'colorido') return hex;
  const k = estilo + hex;
  let v = guardadas.get(k);
  if (!v) {
    const [r, g, b] = tingirRgb(...rgbDe(hex), estilo);
    guardadas.set(k, (v = `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`));
  }
  return v;
}

export function misturar(a: string, b: string, t: number): string {
  const x = rgbDe(a), y = rgbDe(b);
  return '#' + [0, 1, 2].map((i) => Math.round(x[i] + (y[i] - x[i]) * t).toString(16).padStart(2, '0')).join('');
}
export const escurecer = (hex: string, t = 0.28) => misturar(hex, '#1e1420', t);
export const clarear = (hex: string, t = 0.25) => misturar(hex, '#fff6e0', t);

/** cores de destaque (telhados e bandeiras) que se pode escolher */
export const DESTAQUES = [
  { id: '#b4503a', nome: 'Vermelho' },
  { id: '#3f68a8', nome: 'Azul' },
  { id: '#4f7d4a', nome: 'Verde' },
  { id: '#7b4f96', nome: 'Roxo' },
  { id: '#c2952f', nome: 'Dourado' },
  { id: '#54545e', nome: 'Ardósia' },
  { id: '#e6e0d2', nome: 'Branco' },
] as const;
export const DESTAQUE_PADRAO = DESTAQUES[0].id;
