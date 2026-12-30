// A parte dos filtros que se faz ponto a ponto (cor, traço, retícula, trama, grão). TS puro, sem canvas.
import { COR_TINGIR, type Receita } from './receita';

export function sorteador(semente: number) {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const luz = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;
const suave = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const corDe = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

export function mudarCor(d: Uint8ClampedArray, r: Receita) {
  const p = (v: number | undefined) => (v ?? 0) / 100;
  const sat = r.cores ? (r.cores > 0 ? 1 + p(r.cores) * 1.2 : 1 + p(r.cores)) : 1;
  const calor = p(r.calor);
  const tingir = p(r.tingir);
  const [tr, tg, tb] = corDe(r.corTingir ?? COR_TINGIR);
  const claro = p(r.claridade);
  const cont = r.contraste ? (r.contraste > 0 ? 1 + p(r.contraste) * 1.4 : 1 + p(r.contraste) * 0.8) : 1;
  const desb = p(r.desbotar);
  const poucas = p(r.poucas);
  const niveis = poucas ? Math.round(14 - poucas * 11) : 0;
  const inv = p(r.inverter);
  if (sat === 1 && !calor && !tingir && !claro && cont === 1 && !desb && !niveis && !inv) return;
  // o que age em cada canal sozinho vai numa tabela
  const t = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    let v = i / 255;
    v = (v - 0.5) * cont + 0.5;
    // escurecer guarda os claros por último; clarear não estoura o branco
    v = claro < 0 ? v * (1 + claro * 0.82) : v + (1 - v) * claro * 0.6;
    v = v * (1 - desb * 0.42) + desb * 0.24;
    if (niveis) v = Math.round(Math.min(1, Math.max(0, v)) * (niveis - 1)) / (niveis - 1);
    v = Math.min(1, Math.max(0, v));
    t[i] = (v + (1 - 2 * v) * inv) * 255;
  }
  const cR = 1 + calor * 0.24;
  const cG = 1 + calor * 0.03;
  const cB = 1 - calor * 0.32;
  const s = sat * (1 - desb * 0.3);
  const ix = (v: number) => (v <= 0 ? 0 : v >= 255 ? 255 : (v + 0.5) | 0);
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    let R = d[i];
    let G = d[i + 1];
    let B = d[i + 2];
    const l = luz(R, G, B);
    R = (l + (R - l) * s) * cR;
    G = (l + (G - l) * s) * cG;
    B = (l + (B - l) * s) * cB;
    if (tingir) {
      // a cor pinta os meios-tons; preto e branco continuam pretos e brancos
      const k = l / 255;
      const a = k < 0.6 ? k / 0.6 : 1;
      const c = k < 0.6 ? 0 : (k - 0.6) / 0.4;
      R += ((tr * a) * (1 - c) + 255 * c - R) * tingir;
      G += ((tg * a) * (1 - c) + 255 * c - G) * tingir;
      B += ((tb * a) * (1 - c) + 255 * c - B) * tingir;
    }
    d[i] = t[ix(R)];
    d[i + 1] = t[ix(G)];
    d[i + 2] = t[ix(B)];
  }
}

/** `base` = o maior lado da imagem: os desenhos têm o mesmo tamanho relativo na prévia e no final */
export function texturas(d: Uint8ClampedArray, w: number, h: number, r: Receita, base: number) {
  const n = w * h;
  if (r.traco) {
    const q = r.traco / 100;
    const L = new Uint8Array(n);
    for (let i = 0; i < n; i++) L[i] = luz(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
    const e = Math.max(1, Math.round(base / 1100));
    const passo = Math.max(2.4, base / 260);
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - e) * w;
      const y1 = Math.min(h - 1, y + e) * w;
      const ym = y * w;
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - e);
        const x1 = Math.min(w - 1, x + e);
        const gx = L[y0 + x1] + 2 * L[ym + x1] + L[y1 + x1] - L[y0 + x0] - 2 * L[ym + x0] - L[y1 + x0];
        const gy = L[y1 + x0] + 2 * L[y1 + x] + L[y1 + x1] - L[y0 + x0] - 2 * L[y0 + x] - L[y0 + x1];
        let tinta = suave(70, 260, Math.hypot(gx, gy));
        // hachura nas sombras, cruzada nas mais fundas
        const l = L[ym + x];
        if (l < 120) tinta = Math.max(tinta, suave(0.45, 0.95, Math.abs(((((x + y) / passo) % 1) + 1) % 1 - 0.5) * 2) * suave(120, 50, l) * 0.9);
        if (l < 62) tinta = Math.max(tinta, suave(0.45, 0.95, Math.abs(((((x - y) / passo) % 1) + 1) % 1 - 0.5) * 2) * suave(62, 15, l));
        const i = (ym + x) * 4;
        // com pouco traço ele fica por cima das cores; com muito, sobra só papel e tinta
        const papel = suave(0.45, 1, q);
        const m = 1 - tinta * Math.min(1, q * 1.4);
        for (let c = 0; c < 3; c++) {
          const fundo = d[i + c] + (244 - c * 8 - d[i + c]) * papel;
          d[i + c] = fundo * m + (34 - c * 6) * (1 - m);
        }
      }
    }
  }
  if (r.pontos) {
    const q = r.pontos / 100;
    const cel = Math.max(3, base / 210);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const u = (x + y) / cel / 1.414;
        const v = (x - y) / cel / 1.414;
        const du = u - Math.floor(u) - 0.5;
        const dv = v - Math.floor(v) - 0.5;
        const l = luz(d[i], d[i + 1], d[i + 2]) / 255;
        const raio = Math.sqrt(1 - l) * 0.74;
        const tinta = suave(raio + 0.12, raio - 0.12, Math.hypot(du, dv));
        for (let c = 0; c < 3; c++) d[i + c] += (242 - c * 6 - tinta * (208 - c * 4) - d[i + c]) * q;
      }
  }
  if (r.tecido) {
    const q = r.tecido / 100;
    const fio = Math.max(2, base / 300);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const a = x / fio;
        const b = y / fio;
        const porCima = (Math.floor(a) + Math.floor(b)) & 1;
        const f = porCima ? a - Math.floor(a) : b - Math.floor(b);
        const m = 1 - q * (0.42 - Math.sin(f * Math.PI) * 0.46 + (porCima ? 0 : 0.07));
        const i = (y * w + x) * 4;
        d[i] *= m;
        d[i + 1] *= m;
        d[i + 2] *= m;
      }
  }
}
export function grao(d: Uint8ClampedArray, w: number, h: number, v: number, base: number) {
  const q = (v / 100) * 62;
  const cel = Math.max(1, base / 1300);
  const N = 256;
  const s = sorteador(99);
  const t = Float32Array.from({ length: N * N }, () => s() + s() - 1);
  for (let y = 0; y < h; y++) {
    const l = ((y / cel) & (N - 1)) * N;
    for (let x = 0; x < w; x++) {
      const z = t[l + ((x / cel) & (N - 1))] * q;
      const i = (y * w + x) * 4;
      d[i] += z;
      d[i + 1] += z;
      d[i + 2] += z;
    }
  }
}
/** nuvem de ruído de 0 a 1 (sempre a mesma para a mesma semente) */
export function nuvem(w: number, h: number, semente: number, escala: number, esticar = 1): Float32Array {
  const N = 64;
  const s = sorteador(semente);
  const g = Float32Array.from({ length: N * N }, () => s());
  const em = (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = suave(0, 1, x - xi);
    const fy = suave(0, 1, y - yi);
    const v = (a: number, b: number) => g[(b & (N - 1)) * N + (a & (N - 1))];
    return (v(xi, yi) * (1 - fx) + v(xi + 1, yi) * fx) * (1 - fy) + (v(xi, yi + 1) * (1 - fx) + v(xi + 1, yi + 1) * fx) * fy;
  };
  const r = new Float32Array(w * h);
  const k = escala / Math.max(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const a = (x * k) / esticar;
      const b = y * k;
      r[y * w + x] = (em(a, b) * 8 + em(a * 2 + 9, b * 2 + 5) * 4 + em(a * 4 + 3, b * 4 + 17) * 2 + em(a * 8 + 7, b * 8 + 1)) / 15;
    }
  return r;
}
/** quanto do filtro entra em cada lugar (0 a 1) */
export function mascara(onde: Receita['onde'], x: number, y: number): number {
  if (onde === 'cima') return suave(0.65, 0.25, y);
  if (onde === 'baixo') return suave(0.35, 0.75, y);
  const d = Math.hypot((x - 0.5) * 2, (y - 0.5) * 2);
  if (onde === 'beira') return suave(0.45, 1.05, d);
  if (onde === 'meio') return suave(1, 0.4, d);
  return 1;
}
export function misturar(d: Uint8ClampedArray, original: Uint8ClampedArray, w: number, h: number, r: Receita) {
  const forca = (r.forca ?? 100) / 100;
  if (forca === 1 && !r.onde) return;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const m = forca * mascara(r.onde, (x + 0.5) / w, (y + 0.5) / h);
      const i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) d[i + c] = original[i + c] + (d[i + c] - original[i + c]) * m;
    }
}
