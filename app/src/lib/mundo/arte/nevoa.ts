// O desenho da névoa de "não explorado" e a cópia coberta de uma imagem de fundo (precisa de canvas).
import type { Mapa } from '../mapa';
import { lerNevoa, type Nevoa } from '../nevoa';
import type { Estilo } from './cores';
import { acaso } from './terreno';

/** base, clarão e sombra das nuvens */
const CORES: Record<Estilo, [string, string, string]> = {
  colorido: ['#b9c4cf', '#d8e0e7', '#9dabbb'],
  pergaminho: ['#d8c394', '#e9dab0', '#c1a973'],
  noite: ['#333d62', '#48557f', '#252d4b'],
};

const nuvens = new Map<Estilo, HTMLCanvasElement>();
/** um ladrilho de nuvens que emenda nas quatro beiras */
function nuvensDe(estilo: Estilo): HTMLCanvasElement {
  let c = nuvens.get(estilo);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const [base, claro, escuro] = CORES[estilo];
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 46; k++) {
    const x = acaso(k, 1, 91) * 256, y = acaso(k, 2, 91) * 256, r = 16 + acaso(k, 3, 91) * 34;
    const cor = k % 3 ? claro : escuro;
    for (const a of [x - 256, x, x + 256]) {
      for (const b of [y - 256, y, y + 256]) {
        const d = g.createRadialGradient(a, b, 0, a, b, r);
        d.addColorStop(0, cor);
        d.addColorStop(1, cor + '00');
        g.fillStyle = d;
        g.fillRect(a - r, b - r, r * 2, r * 2);
      }
    }
  }
  nuvens.set(estilo, c);
  return c;
}

let guardada: { chave: string; estilo: Estilo; canvas: HTMLCanvasElement } | null = null;
/** as nuvens recortadas no formato do que está coberto, com a beira macia */
function camada(n: Nevoa, d: Uint8Array, chave: string, estilo: Estilo): HTMLCanvasElement {
  if (guardada?.chave === chave && guardada.estilo === estilo) return guardada.canvas;
  const pequena = document.createElement('canvas');
  pequena.width = n.colunas;
  pequena.height = n.linhas;
  const g = pequena.getContext('2d')!;
  const pontos = g.createImageData(n.colunas, n.linhas);
  for (let i = 0; i < d.length; i++) pontos.data[i * 4 + 3] = d[i] ? 255 : 0;
  g.putImageData(pontos, 0, 0);
  const s = Math.min(4, Math.sqrt(2_000_000 / (n.colunas * n.linhas)));
  const c = guardada?.canvas ?? document.createElement('canvas');
  c.width = Math.max(1, Math.round(n.colunas * s));
  c.height = Math.max(1, Math.round(n.linhas * s));
  const x = c.getContext('2d')!;
  x.imageSmoothingEnabled = true;
  x.drawImage(pequena, 0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = x.createPattern(nuvensDe(estilo), 'repeat')!;
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
  guardada = { chave, estilo, canvas: c };
  return c;
}

export interface OndeDesenhar {
  estilo: Estilo;
  largura: number;
  altura: number;
  z: number;
  dx: number;
  dy: number;
}

/**
 * `opaca`: nada do que está embaixo aparece (imagem da mesa, mapa recebido); sem isto, o mestre vê através.
 * `chave` diz quando `d` mudou.
 */
export function desenharNevoa(ctx: CanvasRenderingContext2D, n: Nevoa, d: Uint8Array, chave: string, onde: OndeDesenhar, opaca: boolean) {
  const { estilo, largura, altura, z, dx, dy } = onde;
  const c = n.celula * z;
  ctx.save();
  ctx.beginPath();
  ctx.rect(dx, dy, largura * z, altura * z);
  ctx.clip();
  if (opaca) {
    // cada célula coberta, cheia e com uma folga: a beira macia das nuvens não deixa nada transparecer
    ctx.beginPath();
    for (let j = 0; j < n.linhas; j++) {
      for (let i = 0; i < n.colunas; i++) {
        if (!d[j * n.colunas + i]) continue;
        let fim = i + 1;
        while (fim < n.colunas && d[j * n.colunas + fim]) fim++;
        ctx.rect(dx + i * c - 1, dy + j * c - 1, (fim - i) * c + 2, c + 2);
        i = fim;
      }
    }
    ctx.fillStyle = CORES[estilo][0];
    ctx.fill();
  }
  ctx.globalAlpha = opaca ? 1 : 0.62;
  ctx.drawImage(camada(n, d, chave, estilo), dx, dy, n.colunas * c, n.linhas * c);
  ctx.restore();
}

const paraBlob = (c: HTMLCanvasElement, tipo: string, q?: number) => new Promise<Blob>((ok, erro) => c.toBlob((b) => (b ? ok(b) : erro(new Error('não deu para gerar a imagem'))), tipo, q));

/** A imagem de fundo com a névoa pintada por cima: é a única forma dela que sai num arquivo "sem segredos". */
export async function cobrirImagem(bytes: Uint8Array, m: Mapa): Promise<Uint8Array> {
  const n = m.nevoa;
  if (!n) throw new Error('mapa sem névoa');
  const bmp = await createImageBitmap(new Blob([bytes as BlobPart]));
  const c = document.createElement('canvas');
  const reduz = Math.min(1, 4096 / Math.max(bmp.width, bmp.height));
  c.width = Math.max(1, Math.round(bmp.width * reduz));
  c.height = Math.max(1, Math.round(bmp.height * reduz));
  const x = c.getContext('2d')!;
  x.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const f = m.fundo ?? { x: 0, y: 0, largura: m.largura, altura: m.altura };
  const estilo = m.estilo ?? 'colorido';
  const kx = c.width / f.largura, ky = c.height / f.altura;
  x.setTransform(kx, 0, 0, ky, -f.x * kx, -f.y * ky);
  // o pedaço da imagem que ficou para fora do mapa (depois de diminuir) também não vai
  x.beginPath();
  x.rect(f.x - 2, f.y - 2, f.largura + 4, f.altura + 4);
  x.rect(0, 0, m.largura, m.altura);
  x.fillStyle = CORES[estilo][0];
  x.fill('evenodd');
  const d = lerNevoa(n);
  desenharNevoa(x, n, d, n.dados, { estilo, largura: m.largura, altura: m.altura, z: 1, dx: 0, dy: 0 }, true);
  let blob = await paraBlob(c, 'image/png');
  if (blob.size > 8 * 1024 * 1024) blob = await paraBlob(c, 'image/jpeg', 0.9);
  return new Uint8Array(await blob.arrayBuffer());
}
