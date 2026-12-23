// "Separar camada" (Fase 8.1): seleção de uma peça da imagem do mapa por varinha mágica, pincel e laço. TS puro (sem canvas),
// trabalha em Uint8Array de máscara (0 ou 1) numa imagem REDUZIDA para a seleção ficar leve em PC fraco; o recorte final
// amplia a máscara para a imagem inteira (ver SepararCamada.svelte).
//
// Imagem: RGBA como no ImageData ({ data, largura, altura }). Máscara: largura*altura bytes, 1 = selecionado.

export interface Pixels {
  data: Uint8ClampedArray | Uint8Array;
  largura: number;
  altura: number;
}
export type Mascara = Uint8Array;
export type ModoSelecao = 'somar' | 'subtrair';

export interface OpcoesVarinha {
  /** 0 a 100: distância de cor aceita em relação ao pixel clicado (0 = só a cor exata) */
  tolerancia: number;
  /** 0 a 100: quanto a borda (mudança brusca de cor) segura o preenchimento; 0 = ignora as bordas */
  bordas: number;
}
export const VARINHA_PADRAO: OpcoesVarinha = { tolerancia: 24, bordas: 50 };

/** Maior lado da imagem de trabalho (a seleção roda aqui; o recorte final usa a imagem inteira). */
export const LADO_TRABALHO = 1400;

/** Tamanho da imagem de trabalho: o maior lado vira no máximo `max`, sem ampliar. */
export function tamanhoDeTrabalho(l: number, a: number, max = LADO_TRABALHO): { largura: number; altura: number; k: number } {
  const k = Math.min(1, max / Math.max(l, a, 1));
  return { largura: Math.max(1, Math.round(l * k)), altura: Math.max(1, Math.round(a * k)), k };
}

export const mascaraVazia = (l: number, a: number): Mascara => new Uint8Array(l * a);
export const contar = (m: Mascara) => {
  let n = 0;
  for (let i = 0; i < m.length; i++) n += m[i];
  return n;
};

/** Distância entre duas cores RGB (0 a 441,7), com o alfa pesando: transparente é parecido com transparente. */
function distanciaCor(d: Pixels['data'], i: number, r: number, g: number, b: number, a: number): number {
  const da = (d[i + 3] - a) * 0.5;
  const aa = (d[i + 3] + a) / 510; // peso de cor: pixel transparente não tem cor de verdade
  const dr = (d[i] - r) * aa;
  const dg = (d[i + 1] - g) * aa;
  const db = (d[i + 2] - b) * aa;
  return Math.sqrt(dr * dr + dg * dg + db * db + da * da);
}

/** Gradiente de luminância (0 a ~255): onde a cor muda de repente. Usado para a varinha parar nas bordas do desenho. */
export function gradiente(p: Pixels): Uint8Array {
  const { data, largura: l, altura: a } = p;
  const lum = new Float32Array(l * a);
  for (let i = 0, k = 0; k < lum.length; i += 4, k++) lum[k] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  const g = new Uint8Array(l * a);
  for (let y = 1; y < a - 1; y++) {
    for (let x = 1; x < l - 1; x++) {
      const k = y * l + x;
      const gx = lum[k + 1] - lum[k - 1];
      const gy = lum[k + l] - lum[k - l];
      g[k] = Math.min(255, Math.abs(gx) + Math.abs(gy));
    }
  }
  // a moldura da imagem herda o valor do vizinho de dentro (senão a borda vaza por ali)
  if (l > 2 && a > 2) {
    for (let x = 0; x < l; x++) { g[x] = g[l + x]; g[(a - 1) * l + x] = g[(a - 2) * l + x]; }
    for (let y = 0; y < a; y++) { g[y * l] = g[y * l + 1]; g[y * l + l - 1] = g[y * l + l - 2]; }
  }
  return g;
}

/** Quanto de gradiente (por 0-255) barra o preenchimento para a força `bordas` (0-100). 0 = nunca barra. */
export const limiarDeBorda = (bordas: number) => (bordas <= 0 ? Infinity : Math.max(6, 120 - bordas * 1.1));

/**
 * Varinha mágica: preenche a partir de (sx, sy) tudo que é parecido (cor dentro da tolerância, medida contra o pixel
 * clicado) e conectado, sem atravessar bordas fortes. `grad` (de `gradiente`) pode ser reaproveitado entre cliques.
 */
export function varinha(p: Pixels, sx: number, sy: number, op: OpcoesVarinha, grad?: Uint8Array): Mascara {
  const { data, largura: l, altura: a } = p;
  const m = mascaraVazia(l, a);
  const x0 = Math.floor(sx);
  const y0 = Math.floor(sy);
  if (x0 < 0 || y0 < 0 || x0 >= l || y0 >= a) return m;
  const s = (y0 * l + x0) * 4;
  const [r, g, b, al] = [data[s], data[s + 1], data[s + 2], data[s + 3]];
  const tol = Math.max(0, op.tolerancia) * 2.55 * 1.2;
  const limiar = limiarDeBorda(op.bordas);
  const gr = limiar === Infinity ? null : (grad ?? gradiente(p));
  const serve = (x: number, y: number) => {
    const k = y * l + x;
    if (m[k]) return false;
    if (distanciaCor(data, k * 4, r, g, b, al) > tol) return false;
    // a borda só barra quando o ponto de partida não é ele mesmo uma borda (clicar na linha preta seleciona a linha)
    return !(gr && gr[k] > limiar && !(x === x0 && y === y0));
  };
  // preenchimento por linhas (rápido e sem recursão)
  const pilha: number[] = [x0, y0];
  while (pilha.length) {
    const y = pilha.pop()!;
    let x = pilha.pop()!;
    if (!serve(x, y)) continue;
    while (x > 0 && serve(x - 1, y)) x--;
    let acima = false;
    let abaixo = false;
    while (x < l && serve(x, y)) {
      m[y * l + x] = 1;
      if (y > 0) {
        const ok = !m[(y - 1) * l + x] && serve(x, y - 1);
        if (ok && !acima) pilha.push(x, y - 1);
        acima = ok;
      }
      if (y < a - 1) {
        const ok = !m[(y + 1) * l + x] && serve(x, y + 1);
        if (ok && !abaixo) pilha.push(x, y + 1);
        abaixo = ok;
      }
      x++;
    }
  }
  return m;
}

/** Une (somar) ou tira (subtrair) `b` de `a`; devolve uma máscara nova. */
export function combinar(a: Mascara, b: Mascara, modo: ModoSelecao): Mascara {
  const r = new Uint8Array(a.length);
  if (modo === 'somar') for (let i = 0; i < r.length; i++) r[i] = a[i] | b[i];
  else for (let i = 0; i < r.length; i++) r[i] = a[i] & (b[i] ^ 1);
  return r;
}

/** Pincel redondo: marca (somar) ou apaga (subtrair) um disco de raio `raio` em (cx, cy). Altera `m` no lugar. */
export function pincel(m: Mascara, l: number, a: number, cx: number, cy: number, raio: number, modo: ModoSelecao): void {
  const v = modo === 'somar' ? 1 : 0;
  const r = Math.max(0.5, raio);
  const ya = Math.max(0, Math.floor(cy - r));
  const yb = Math.min(a - 1, Math.ceil(cy + r));
  const xa = Math.max(0, Math.floor(cx - r));
  const xb = Math.min(l - 1, Math.ceil(cx + r));
  for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) m[y * l + x] = v;
}

/** Traço do pincel entre dois pontos (sem buracos quando o mouse anda rápido). */
export function tracoPincel(m: Mascara, l: number, a: number, de: { x: number; y: number }, para: { x: number; y: number }, raio: number, modo: ModoSelecao): void {
  const passos = Math.max(1, Math.ceil(Math.hypot(para.x - de.x, para.y - de.y) / Math.max(1, raio / 2)));
  for (let i = 0; i <= passos; i++) pincel(m, l, a, de.x + ((para.x - de.x) * i) / passos, de.y + ((para.y - de.y) * i) / passos, raio, modo);
}

/** Laço poligonal: máscara do interior do polígono (regra par-ímpar). Menos de 3 pontos => vazia. */
export function lacoPoligonal(pontos: readonly { x: number; y: number }[], l: number, a: number): Mascara {
  const m = mascaraVazia(l, a);
  const n = pontos.length;
  if (n < 3) return m;
  for (let y = 0; y < a; y++) {
    const yc = y + 0.5;
    const xs: number[] = [];
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const p = pontos[i];
      const q = pontos[j];
      if (p.y > yc !== q.y > yc) xs.push(p.x + ((yc - p.y) * (q.x - p.x)) / (q.y - p.y));
    }
    xs.sort((u, v) => u - v);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xa = Math.max(0, Math.round(xs[k]));
      const xb = Math.min(l, Math.round(xs[k + 1]));
      for (let x = xa; x < xb; x++) m[y * l + x] = 1;
    }
  }
  return m;
}

/** Dilata (+raio) ou erode (-raio) em quadrado, em duas passadas (rápido). */
function morfologia(m: Mascara, l: number, a: number, raio: number, dilatar: boolean): Mascara {
  if (raio <= 0) return m;
  const alvo = dilatar ? 1 : 0;
  const passada = (src: Uint8Array, horizontal: boolean) => {
    const dst = new Uint8Array(src.length);
    const nA = horizontal ? a : l;
    const nB = horizontal ? l : a;
    for (let u = 0; u < nA; u++) {
      let ultimo = -Infinity; // posição do último pixel igual ao alvo
      const idx = (v: number) => (horizontal ? u * l + v : v * l + u);
      // varredura nos dois sentidos: distância até o pixel `alvo` mais perto
      const proximo = new Int32Array(nB).fill(1e9);
      ultimo = -1e9;
      for (let v = 0; v < nB; v++) {
        if (src[idx(v)] === alvo) ultimo = v;
        proximo[v] = v - ultimo;
      }
      ultimo = 1e9;
      for (let v = nB - 1; v >= 0; v--) {
        if (src[idx(v)] === alvo) ultimo = v;
        proximo[v] = Math.min(proximo[v], ultimo - v);
      }
      for (let v = 0; v < nB; v++) dst[idx(v)] = proximo[v] <= raio ? alvo : (alvo ^ 1);
    }
    return dst;
  };
  const r = passada(passada(m, true), false);
  // fora da imagem conta como "não alvo": na erosão a borda da imagem não come a seleção
  return r;
}
/** Fechamento (dilata e erode) por `raio` px: tampa buracos e frestas finas da seleção. */
export function fechar(m: Mascara, l: number, a: number, raio: number): Mascara {
  const r = Math.round(raio);
  if (r <= 0) return m;
  return morfologia(morfologia(m, l, a, r, true), l, a, r, false);
}
/** Abertura (erode e dilata): tira ruídos e pontas finas. */
export function abrir(m: Mascara, l: number, a: number, raio: number): Mascara {
  const r = Math.round(raio);
  if (r <= 0) return m;
  return morfologia(morfologia(m, l, a, r, false), l, a, r, true);
}

/** Preenche os buracos (áreas fora da seleção que não tocam a borda da imagem). */
export function preencherBuracos(m: Mascara, l: number, a: number): Mascara {
  const fora = new Uint8Array(m.length); // 1 = ligado à borda e não selecionado
  const pilha: number[] = [];
  const empurrar = (x: number, y: number) => {
    const k = y * l + x;
    if (!m[k] && !fora[k]) {
      fora[k] = 1;
      pilha.push(k);
    }
  };
  for (let x = 0; x < l; x++) {
    empurrar(x, 0);
    empurrar(x, a - 1);
  }
  for (let y = 0; y < a; y++) {
    empurrar(0, y);
    empurrar(l - 1, y);
  }
  while (pilha.length) {
    const k = pilha.pop()!;
    const x = k % l;
    const y = (k - x) / l;
    if (x > 0) empurrar(x - 1, y);
    if (x < l - 1) empurrar(x + 1, y);
    if (y > 0) empurrar(x, y - 1);
    if (y < a - 1) empurrar(x, y + 1);
  }
  const r = new Uint8Array(m.length);
  for (let i = 0; i < r.length; i++) r[i] = fora[i] ? 0 : 1;
  return r;
}

/** Remove "ilhas" menores que `minimo` pixels (poeira da seleção). */
export function removerIlhas(m: Mascara, l: number, a: number, minimo: number): Mascara {
  if (minimo <= 1) return m;
  const r = new Uint8Array(m);
  const visto = new Uint8Array(m.length);
  for (let i0 = 0; i0 < m.length; i0++) {
    if (!m[i0] || visto[i0]) continue;
    const comp: number[] = [i0];
    visto[i0] = 1;
    for (let q = 0; q < comp.length; q++) {
      const k = comp[q];
      const x = k % l;
      const y = (k - x) / l;
      const viz = [x > 0 ? k - 1 : -1, x < l - 1 ? k + 1 : -1, y > 0 ? k - l : -1, y < a - 1 ? k + l : -1];
      for (const v of viz) if (v >= 0 && m[v] && !visto[v]) { visto[v] = 1; comp.push(v); }
    }
    if (comp.length < minimo) for (const k of comp) r[k] = 0;
  }
  return r;
}

/**
 * Suavização da borda da seleção (controle único 0-10): fecha frestas e buracos, tira ruído. Não muda o tamanho geral.
 * 0 = devolve a seleção como está.
 */
export function suavizar(m: Mascara, l: number, a: number, nivel: number): Mascara {
  const n = Math.round(nivel);
  if (n <= 0) return m;
  let r = fechar(m, l, a, n);
  r = preencherBuracos(r, l, a);
  r = removerIlhas(r, l, a, n * n * 3);
  return abrir(r, l, a, Math.max(0, Math.floor(n / 2)));
}

/** Caixa que envolve a seleção (em px da máscara), ou null se vazia. `fim` é exclusivo. */
export function caixaDaMascara(m: Mascara, l: number, a: number): { x: number; y: number; largura: number; altura: number } | null {
  let x0 = l;
  let y0 = a;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < a; y++) {
    for (let x = 0; x < l; x++) {
      if (!m[y * l + x]) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      y1 = y;
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, largura: x1 - x0 + 1, altura: y1 - y0 + 1 };
}

/** Contorno da seleção (pixels da seleção com algum vizinho fora): para desenhar a "formiguinha" na prévia. */
export function contorno(m: Mascara, l: number, a: number): Uint8Array {
  const c = new Uint8Array(m.length);
  for (let y = 0; y < a; y++) {
    for (let x = 0; x < l; x++) {
      const k = y * l + x;
      if (!m[k]) continue;
      if (x === 0 || y === 0 || x === l - 1 || y === a - 1 || !m[k - 1] || !m[k + 1] || !m[k - l] || !m[k + l]) c[k] = 1;
    }
  }
  return c;
}

/** Pilha de desfazer (passo a passo durante a seleção). Guarda cópias da máscara; limita a memória. */
export class HistoricoMascara {
  private pilha: Mascara[] = [];
  private readonly limite: number;
  constructor(inicial: Mascara, limite = 40) {
    this.pilha = [inicial];
    this.limite = limite;
  }
  get atual(): Mascara {
    return this.pilha[this.pilha.length - 1];
  }
  get podeDesfazer() {
    return this.pilha.length > 1;
  }
  /** registra um novo estado (a máscara não pode ser alterada depois) */
  empurrar(m: Mascara) {
    this.pilha.push(m);
    if (this.pilha.length > this.limite) this.pilha.shift();
  }
  desfazer(): Mascara {
    if (this.pilha.length > 1) this.pilha.pop();
    return this.atual;
  }
}
