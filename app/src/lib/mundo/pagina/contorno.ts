// O espaço que uma imagem ocupa no meio do texto: a caixa dela girada e por onde o texto passa em volta. TS puro.
type Ponto = [number, number];

/** Para cada faixa de altura do desenho, onde ele começa e termina (de 0 a 1); `null` = faixa vazia. */
export type Silhueta = ([number, number] | null)[];

/** Do canal alfa de uma redução da imagem. `null` se ela não tem fundo transparente. */
export function silhueta(rgba: ArrayLike<number>, w: number, h: number, faixas = 28): Silhueta | null {
  const r: Silhueta = Array(faixas).fill(null);
  let vazios = 0;
  for (let y = 0; y < h; y++) {
    const f = Math.min(faixas - 1, Math.floor((y / h) * faixas));
    for (let x = 0; x < w; x++) {
      if (rgba[(y * w + x) * 4 + 3] < 40) {
        vazios++;
        continue;
      }
      const a = r[f];
      if (!a) r[f] = [x / w, (x + 1) / w];
      else {
        a[0] = Math.min(a[0], x / w);
        a[1] = Math.max(a[1], (x + 1) / w);
      }
    }
  }
  return vazios > w * h * 0.01 && r.some(Boolean) ? r : null;
}

export interface Caixa {
  /** largura da caixa em relação à da imagem, e altura em relação à largura da caixa */
  w: number;
  prop: number;
  /** por onde o texto passa (CSS), ou '' quando é a caixa inteira */
  forma: string;
}
/** `prop`: altura / largura da imagem; `giro` em graus. */
export function caixaDaImagem(prop: number, giro: number, s: Silhueta | null): Caixa {
  const t = (giro * Math.PI) / 180;
  const [c, n] = [Math.cos(t), Math.sin(t)];
  const w = Math.abs(c) + prop * Math.abs(n);
  const h = Math.abs(n) + prop * Math.abs(c);
  if (!giro && !s) return { w, prop: h / w, forma: '' };
  const pontos: Ponto[] = [];
  if (s) {
    const passo = 1 / s.length;
    s.forEach((f, i) => f && pontos.push([f[1], i * passo], [f[1], (i + 1) * passo]));
    for (let i = s.length - 1; i >= 0; i--) if (s[i]) pontos.push([s[i]![0], (i + 1) * passo], [s[i]![0], i * passo]);
  } else pontos.push([0, 0], [1, 0], [1, 1], [0, 1]);
  const pc = (v: number) => `${Math.round(Math.min(1, Math.max(0, v)) * 1000) / 10}%`;
  const forma = pontos.map(([x, y]) => {
    const [px, py] = [x - 0.5, (y - 0.5) * prop];
    return `${pc((px * c - py * n) / w + 0.5)} ${pc((px * n + py * c) / h + 0.5)}`;
  });
  return { w, prop: h / w, forma: `polygon(${forma.join(', ')})` };
}
