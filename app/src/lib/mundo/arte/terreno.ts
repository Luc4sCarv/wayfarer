// O terreno desenhado numa imagem guardada: mar com profundidade, praia e linhas de água; costa irregular com traço de
// tinta; chão que passa suave de um ambiente a outro, sombreado pela altura; e por cima as árvores, picos, dunas... de
// cada ambiente. Pintar só refaz a região mexida.
import { FUNDO_DO_MAR, LAGO, RECIFE, TERRENOS, deBase64, ehAgua, type Terreno } from '../mapa';
import { tingirRgb, type Estilo, type Rgb } from './cores';
import { desenharIcone, desenharPartes } from './pintar';

/** ruído suave e sempre igual, de -1 a 1 */
export function ruido(x: number, y: number, semente: number): number {
  const i = Math.floor(x), j = Math.floor(y);
  const u = x - i, v = y - j;
  const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  const a = acaso(i, j, semente), b = acaso(i + 1, j, semente), c = acaso(i, j + 1, semente), d = acaso(i + 1, j + 1, semente);
  const ab = a + (b - a) * su;
  return (ab + (c + (d - c) * su - ab) * sv) * 2 - 1;
}
/** número de 0 a 1 que depende só do lugar */
export function acaso(i: number, j: number, semente: number): number {
  let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(semente, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

// ---------- cores ----------

/** cor do chão de cada ambiente no Colorido, na ordem de TERRENOS */
const CHAO: Rgb[] = TERRENOS.map((t) => t.cor as unknown as Rgb);
const PAPEL: Rgb = [232, 214, 170];
interface Paleta {
  chao: Rgb[];
  raso: Rgb;
  fundo: Rgb;
  lago: Rgb;
  recife: Rgb;
  abismo: Rgb;
  areia: string;
  tinta: string;
  espuma: string;
  linhaAgua: string;
}
/** chão que, no tom de noite comum, engolia o que está em pé: aqui bate mais luar */
const CHAO_AO_LUAR: Partial<Record<string, Rgb>> = { 'floresta-morta': [98, 108, 140], mortos: [84, 118, 122] };

export function paleta(estilo: Estilo): Paleta {
  if (estilo === 'pergaminho') {
    return {
      chao: CHAO.map((c) => {
        const t = tingirRgb(...c, 'pergaminho');
        return [PAPEL[0] * 0.55 + t[0] * 0.45, PAPEL[1] * 0.55 + t[1] * 0.45, PAPEL[2] * 0.55 + t[2] * 0.45] as Rgb;
      }),
      raso: [205, 194, 160], fundo: [176, 164, 132], lago: [192, 186, 158], recife: [188, 196, 164], abismo: [144, 138, 116], areia: '#ecdcb2', tinta: '#5a4028', espuma: '#f1e5c4', linhaAgua: '#6f5a40',
    };
  }
  if (estilo === 'noite') {
    return {
      chao: CHAO.map((c, i) => CHAO_AO_LUAR[TERRENOS[i].id] ?? tingirRgb(...c, 'noite')),
      raso: [44, 80, 112], fundo: [17, 31, 62], lago: [38, 70, 100], recife: [30, 92, 112], abismo: [30, 76, 104], areia: '#5d6680', tinta: '#0b1026', espuma: '#7fa0c8', linhaAgua: '#87aacf',
    };
  }
  return { chao: CHAO, raso: [118, 188, 196], fundo: [52, 104, 152], lago: [96, 164, 184], recife: [88, 186, 180], abismo: [34, 76, 110], areia: '#e9d6a0', tinta: '#4d3c2c', espuma: '#d7f0ee', linhaAgua: '#e6f6f6' };
}

// ---------- enfeites ----------

interface Regra {
  id: string;
  /** distância entre um e outro, em células */
  passo: number;
  /** tamanho, em células */
  tam: number;
  /** parte dos lugares que recebe */
  chance: number;
}
const r = (id: string, passo: number, tam: number, chance = 1): Regra => ({ id, passo, tam, chance });
/** o que nasce em cada ambiente (o índice é o de TERRENOS) */
const REGRAS: Regra[][] = [
  /* mar */ [r('_onda', 7, 2.6, 0.5)],
  /* terra */ [r('_capim', 3.2, 1.3, 0.4), r('_pedras', 5.5, 1.2, 0.35)],
  /* floresta */ [r('_folhosa', 1.35, 2.35, 0.93)],
  /* montanha */ [r('_pico', 2.6, 4.8, 0.96), r('_pedras', 3.1, 1.2, 0.25)],
  /* deserto */ [r('_duna', 3.3, 3.9, 0.8), r('_cacto', 7, 1.7, 0.4), r('_pedras', 6.5, 1.1, 0.35)],
  /* neve */ [r('_monte', 3.4, 3.8, 0.7), r('_pinheiroNevado', 2.5, 2.3, 0.9), r('_rochaNevada', 6, 2.2, 0.45)],
  /* campo */ [r('_capim', 1.9, 1.35, 0.75), r('_moita', 6, 1.5, 0.35)],
  /* colinas */ [r('_morro', 2.7, 3.7, 0.95), r('_capim', 3.7, 1.1, 0.4)],
  /* pantano */ [r('_poca', 2.8, 3, 0.55), r('_junco', 2.6, 1.9, 0.55), r('_seca', 5.5, 2.2, 0.45)],
  /* selva */ [r('_selva', 1.45, 2.8, 0.95)],
  /* savana */ [r('_capimSeco', 2.3, 1.35, 0.65), r('_acacia', 4.3, 2.9, 0.62)],
  /* lava */ [r('_lava', 2.9, 3.3, 0.6), r('_lavaPoco', 5.6, 3.8, 0.7), r('_pedraNegra', 3.7, 2, 0.45), r('_queimada', 5.2, 2.3, 0.45)],
  /* gelo */ [r('_fenda', 3.8, 4, 0.55), r('_banquisa', 4.6, 3, 0.5), r('_agulhas', 4.8, 2.3, 0.45)],
  /* corrompida */ [r('_corrompido', 2.5, 2.8, 0.75), r('_seca', 6, 2.3, 0.35), r('_olho', 8, 2.6, 0.5)],
  /* lago */ [r('_marola', 3.6, 1.8, 0.5)],
  /* calçamento */ [r('_calcada', 1.5, 1.7, 0.85)],
  /* terra batida */ [r('_sulco', 3, 2.6, 0.5), r('_pedras', 6, 0.9, 0.3)],
  /* plantação */ [r('_fileira', 2.2, 2.3, 1)],
  /* jardim */ [r('_canteiro', 3, 1.9, 0.55), r('_capim', 2.2, 1.1, 0.5)],
  /* montanhas nevadas */ [r('_picoAlto', 3, 4.9, 0.86), r('_geleira', 3.7, 3.8, 0.6), r('_pinheiroNevado', 2.6, 1.8, 0.45), r('_neblina', 5.2, 4.8, 0.55)],
  /* terra dos dragões */ [r('_ossada', 8, 4.2, 0.55), r('_rochaQueimada', 2.6, 2.7, 0.66), r('_ninho', 9.5, 3, 0.6), r('_tesouro', 11, 3, 0.55), r('_fumarola', 6, 2.6, 0.5)],
  /* tundra */ [r('_tundra', 2.1, 2.3, 0.72), r('_neveSuja', 4.2, 3.8, 0.55), r('_pedras', 4.4, 1.7, 0.4)],
  /* cânion */ [r('_mesa', 4.4, 4.2, 0.72), r('_fendaCanion', 6.5, 5.2, 0.62), r('_pedrasVermelhas', 3.4, 1.5, 0.45)],
  /* recife */ [r('_coral', 2.1, 2, 0.72), r('_alga', 4, 1.9, 0.45), r('_cardume', 6.5, 2.2, 0.5)],
  /* manguezal */ [r('_mangue', 2.5, 2.9, 0.68), r('_poca', 3.4, 2.6, 0.45), r('_junco', 4.5, 1.6, 0.35)],
  /* outono */ [r('_outono', 1.45, 2.4, 0.86), r('_folhasCaidas', 3.3, 2.2, 0.5)],
  /* cerejeiras */ [r('_cerejeira', 2.3, 2.6, 0.7), r('_petalas', 3.1, 2.2, 0.55), r('_capim', 3, 1.1, 0.35)],
  /* bambuzal */ [r('_bambu', 2.15, 2.9, 0.76), r('_capim', 3.2, 1.1, 0.4)],
  /* salar */ [r('_rachaSal', 2.6, 3.5, 0.92), r('_sal', 5.6, 2.1, 0.5), r('_espelho', 8, 4.6, 0.55)],
  /* gêiseres */ [r('_mineral', 3.8, 4, 0.55), r('_geiser', 4.6, 4, 0.74), r('_fonteTermal', 5.4, 3.4, 0.55), r('_pedras', 4, 1.3, 0.4)],
  /* encantada */ [r('_cogumeloGigante', 4, 3.4, 0.62), r('_arvoreLuz', 2.5, 2.7, 0.6), r('_cogumelinhos', 2.8, 1.5, 0.5)],
  /* floresta morta */ [r('_torta', 2.2, 2.7, 0.8), r('_toco', 5, 1.5, 0.4), r('_pedras', 5.5, 1.1, 0.3)],
  /* terra dos mortos */ [r('_lapide', 2.7, 2.6, 0.6), r('_ossinhos', 4.4, 2.1, 0.4), r('_torta', 6.5, 2.8, 0.45), r('_nevoaVerde', 5, 4.6, 0.55)],
  /* cristais */ [r('_cristal', 3.1, 3, 0.74), r('_pedras', 4, 1.2, 0.3)],
  /* ilhas */ [r('_ilha', 5.2, 5.4, 0.82), r('_nuvenzinha', 3.6, 3.4, 0.5)],
  /* vidro */ [r('_vidro', 3.6, 3.4, 0.62), r('_estilhacos', 3.4, 2.6, 0.55)],
  /* subterrâneo */ [r('_estalagmite', 3.2, 2.5, 0.55), r('_lagoLuz', 7, 4.2, 0.62), r('_fungosLuz', 3, 2.6, 0.55)],
  /* fundo do mar */ [r('_ruinaFunda', 5, 3.8, 0.66), r('_alga', 3.4, 2.4, 0.45), r('_coral', 4.6, 1.7, 0.4), r('_cardume', 7, 2.4, 0.45)],
  /* fadas */ [r('_flor', 2.7, 2.6, 0.6), r('_anelFadas', 7, 3.4, 0.6), r('_cogumelinhos', 4, 1.3, 0.4), r('_capim', 2.6, 1, 0.45)],
  /* mecânica */ [r('_engrenagem', 3.4, 3.2, 0.62), r('_canos', 6, 3, 0.6), r('_chapa', 4.4, 2.4, 0.5)],
];

// os que têm a luz desenhada de um lado só (espelhar poria o sol no lugar errado) ou não ganham nada com isso
const SEM_ESPELHO = new Set(['_onda', '_marola', '_poca', '_pico', '_picoNevado', '_picoAlto', '_morro', '_duna', '_fileira', '_mesa', '_cristal', '_ruinaFunda', '_ilha', '_engrenagem', '_canos', '_cogumeloGigante']);
/** o que fica rente ao chão é pintado antes de tudo que fica em pé */
const RENTE = new Set(['_neveSuja', '_fendaCanion', '_folhasCaidas', '_petalas', '_rachaSal', '_espelho', '_mineral', '_vidro']);
/** os botões que ficam melhor com outro enfeite, ou maior */
const AMOSTRA: Partial<Record<number, [string, number]>> = {
  0: ['_onda', 0.74], 1: ['_capim', 1], 3: ['_pico', 0.92], 5: ['_monte', 0.92], 6: ['_capim', 1],
  19: ['_picoAlto', 0.92], 20: ['_ossada', 0.92], 22: ['_mesa', 0.82], 23: ['_coral', 0.8], 24: ['_mangue', 0.84], 25: ['_outono', 0.86], 26: ['_cerejeira', 0.86], 27: ['_bambu', 0.9],
  28: ['_rachaSal', 0.95], 29: ['_geiser', 0.86], 30: ['_cogumeloGigante', 0.86], 31: ['_torta', 0.86], 32: ['_lapide', 0.8], 33: ['_cristal', 0.86], 34: ['_ilha', 0.96],
  35: ['_estilhacos', 0.86], 36: ['_fungosLuz', 0.9], 37: ['_ruinaFunda', 0.86], 38: ['_flor', 0.86], 39: ['_engrenagem', 0.92],
};

const BLOCO = 16;
/** tudo em células: quem desenha aplica a escala que quiser */
interface Contorno {
  terra: Path2D;
  costa: Path2D;
  /** um ponto da costa a cada tanto, com a direção da água: x, y, dx, dy */
  beira: number[];
}

/** um pedaço do mapa pintado com mais nitidez que a imagem inteira */
interface Azulejo {
  canvas: HTMLCanvasElement;
  kd: number;
  /** células que cobre */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** em que desenho foi usado pela última vez */
  visto: number;
}
/** lado da imagem de um pedaço, e quantos ficam guardados (~1 MB cada) */
const PEDACO = 512;
const MAX_PEDACOS = 40;
/** lado, em células, de cada parte da pintura aos poucos */
const PARTE = 32;

/** a amostra de um ambiente, para os botões: a cor com um dos enfeites */
export function amostraDoTerreno(ctx: CanvasRenderingContext2D, tipo: number, estilo: Estilo, lado: number) {
  const pal = paleta(estilo);
  const cor = tipo === 0 ? pal.fundo : tipo === LAGO ? pal.lago : tipo === RECIFE ? pal.recife : tipo === FUNDO_DO_MAR ? pal.abismo : pal.chao[tipo];
  ctx.fillStyle = `rgb(${cor.map(Math.round).join()})`;
  ctx.fillRect(0, 0, lado, lado);
  const [id, tam] = AMOSTRA[tipo] ?? [REGRAS[tipo][0].id, 0.74];
  desenharIcone(ctx, id, lado / 2, lado / 2 + (tipo === 3 ? lado * 0.04 : 0), lado * tam, { variante: 0, estilo });
}

export class PinturaDoTerreno {
  readonly canvas: HTMLCanvasElement;
  readonly tipos: Uint8Array;
  readonly altura: Uint8Array;
  readonly colunas: number;
  readonly linhas: number;
  /** pontos de imagem por célula */
  readonly k: number;
  private ctx: CanvasRenderingContext2D;
  private pal: Paleta;
  /** distância de cada célula de água até a terra (até 6), suavizada */
  private dist: Float32Array;
  /** a altura usada na luz: na água vale a da terra vizinha, para a praia não acender */
  private relevo: Float32Array;
  /** contornos por bloco de células (só o bloco mexido é refeito) e a soma deles */
  private blocos = new Map<number, Contorno>();
  private inteiro: { terra: Path2D; costa: Path2D } | null = null;
  private beiraToda: Float32Array | null = null;
  private amostra: HTMLCanvasElement;
  /** o que ainda falta pintar da imagem inteira (mapa grande se pinta aos poucos) */
  private fila: [number, number, number, number][] = [];
  private partes = 0;
  private azulejos = new Map<string, Azulejo>();
  private falta: { chave: string; kd: number; x0: number; y0: number; x1: number; y1: number; d: number }[] = [];
  private desenho = 0;

  constructor(t: Terreno, readonly estilo: Estilo, aosPoucos = false) {
    this.colunas = t.colunas;
    this.linhas = t.linhas;
    const n = t.colunas * t.linhas;
    this.tipos = deBase64(t.tipos, n);
    this.altura = deBase64(t.altura, n);
    this.dist = new Float32Array(n);
    this.relevo = new Float32Array(n);
    // mapa enorme: menos detalhe, para a imagem não passar de ~4 milhões de pontos
    this.k = Math.max(4, Math.min(16, Math.floor(Math.sqrt(4_500_000 / n))));
    this.canvas = document.createElement('canvas');
    this.canvas.width = t.colunas * this.k;
    this.canvas.height = t.linhas * this.k;
    this.ctx = this.canvas.getContext('2d')!;
    this.amostra = document.createElement('canvas');
    this.pal = paleta(estilo);
    this.distancias();
    for (let y = 0; y < t.linhas; y += PARTE) for (let x = 0; x < t.colunas; x += PARTE) this.fila.push([x, y, Math.min(t.colunas, x + PARTE), Math.min(t.linhas, y + PARTE)]);
    this.partes = this.fila.length;
    // enquanto não chega a sua vez, o lugar é mar
    this.ctx.fillStyle = `rgb(${this.pal.fundo.join()})`;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    if (!aosPoucos) this.continuar(Infinity);
  }

  get pronta() {
    return !this.fila.length;
  }
  /** de 0 a 1 */
  get progresso() {
    return 1 - this.fila.length / this.partes;
  }

  /** Pinta partes da imagem inteira por cerca de `ms` milissegundos. Devolve se acabou. */
  continuar(ms: number): boolean {
    const fim = performance.now() + ms;
    while (this.fila.length) {
      const [x0, y0, x1, y1] = this.fila.shift()!;
      this.pintarEm(this.ctx, this.k, x0, y0, x1, y1, 0, 0);
      if (performance.now() >= fim) break;
    }
    return !this.fila.length;
  }

  /** Troca a grade toda (desfazer) e redesenha só onde mudou. */
  trocar(t: Terreno) {
    const n = this.colunas * this.linhas;
    const tipos = deBase64(t.tipos, n);
    const altura = deBase64(t.altura, n);
    let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
    for (let i = 0; i < n; i++) {
      if (tipos[i] === this.tipos[i] && altura[i] === this.altura[i]) continue;
      const x = i % this.colunas, y = (i / this.colunas) | 0;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
    if (x1 < 0) return;
    this.tipos.set(tipos);
    this.altura.set(altura);
    this.pintar([x0, y0, x1, y1]);
  }

  private celula(x: number, y: number) {
    return (y < 0 ? 0 : y >= this.linhas ? this.linhas - 1 : y) * this.colunas + (x < 0 ? 0 : x >= this.colunas ? this.colunas - 1 : x);
  }
  private tipo(x: number, y: number) {
    const t = this.tipos[this.celula(x, y)];
    return t < TERRENOS.length ? t : 1;
  }

  /** `rect`: só as células que uma mudança ali alcança (mapa grande não refaz tudo a cada pincelada) */
  private distancias(rect?: [number, number, number, number]) {
    const { colunas, linhas, tipos, altura, relevo } = this;
    // o que muda fica até 7 células da mexida; a conta olha mais 7 em volta
    const corte = (m: number) => (rect ? [Math.max(0, rect[0] - m), Math.max(0, rect[1] - m), Math.min(colunas, rect[2] + 1 + m), Math.min(linhas, rect[3] + 1 + m)] : [0, 0, colunas, linhas]);
    const [jx0, jy0, jx1, jy1] = corte(14);
    const L = jx1 - jx0, A = jy1 - jy0;
    const dist = new Uint8Array(L * A);
    let fila: number[] = [];
    for (let y = 0; y < A; y++) {
      for (let x = 0; x < L; x++) {
        const i = y * L + x;
        dist[i] = ehAgua(tipos[(y + jy0) * colunas + x + jx0]) ? 6 : 0;
        if (!dist[i]) fila.push(i);
      }
    }
    for (let d = 1; d < 6 && fila.length; d++) {
      const prox: number[] = [];
      for (const i of fila) {
        const x = i % L, y = (i / L) | 0;
        for (const j of [x > 0 ? i - 1 : -1, x < L - 1 ? i + 1 : -1, y > 0 ? i - L : -1, y < A - 1 ? i + L : -1]) {
          if (j >= 0 && dist[j] > d) {
            dist[j] = d;
            prox.push(j);
          }
        }
      }
      fila = prox;
    }
    const [x0, y0, x1, y1] = corte(7);
    const perto = (v: number, max: number) => (v < 0 ? 0 : v >= max ? max - 1 : v);
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        let soma = 0, terra = 0, alt = 0;
        for (let b = -1; b <= 1; b++) {
          for (let a = -1; a <= 1; a++) {
            const j = this.celula(x + a, y + b);
            soma += dist[perto(y + b - jy0, A) * L + perto(x + a - jx0, L)];
            if (!ehAgua(tipos[j])) {
              terra++;
              alt += altura[j];
            }
          }
        }
        const i = y * colunas + x;
        this.dist[i] = ehAgua(tipos[i]) ? soma / 9 : 0;
        relevo[i] = ehAgua(tipos[i]) ? (terra ? alt / terra : 60) : altura[i];
      }
    }
  }

  /** quanto (u,v), em células, é terra: > 0 é terra. O ruído é o que faz a costa irregular. */
  private campo(u: number, v: number): number {
    const x = Math.floor(u - 0.5), y = Math.floor(v - 0.5);
    const fx = u - 0.5 - x, fy = v - 0.5 - y;
    const t = (a: number, b: number) => (ehAgua(this.tipos[this.celula(a, b)]) ? 0 : 1);
    const a = t(x, y), b = t(x + 1, y), c = t(x, y + 1), d = t(x + 1, y + 1);
    if (a === b && b === c && c === d) {
      if (!a) return -0.5;
      return 0.5;
    }
    const base = a + (b - a) * fx + (c + (d - c) * fx - (a + (b - a) * fx)) * fy;
    return base - 0.5 + ruido(u * 0.62, v * 0.62, 1) * 0.3 + ruido(u * 1.9, v * 1.9, 2) * 0.13;
  }

  /** contorno da terra (quadrados marchando) numa região, em pontos da imagem: o preenchimento e só a linha da costa */
  private contorno(x0: number, y0: number, x1: number, y1: number): Contorno {
    const P = 4, passo = 1 / P;
    const nx = Math.round((x1 - x0) * P), ny = Math.round((y1 - y0) * P);
    const f = new Float32Array((nx + 1) * (ny + 1));
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) f[j * (nx + 1) + i] = this.campo(x0 + i * passo, y0 + j * passo);
    const terra = new Path2D(), costa = new Path2D();
    const beira: number[] = [];
    let trechos = 0;
    const pts: number[] = [];
    const cruza: number[] = [];
    for (let j = 0; j < ny; j++) {
      let cheio = -1;
      const fecha = (i: number) => {
        if (cheio >= 0) terra.rect(x0 + cheio * passo, y0 + j * passo, (i - cheio) * passo, passo);
        cheio = -1;
      };
      for (let i = 0; i < nx; i++) {
        const o = j * (nx + 1) + i;
        const v = [f[o], f[o + 1], f[o + nx + 2], f[o + nx + 1]];
        const dentro = (v[0] > 0 ? 1 : 0) + (v[1] > 0 ? 1 : 0) + (v[2] > 0 ? 1 : 0) + (v[3] > 0 ? 1 : 0);
        if (dentro === 4) {
          if (cheio < 0) cheio = i;
          continue;
        }
        fecha(i);
        if (!dentro) continue;
        const cx = [x0 + i * passo, x0 + (i + 1) * passo, x0 + (i + 1) * passo, x0 + i * passo];
        const cy = [y0 + j * passo, y0 + j * passo, y0 + (j + 1) * passo, y0 + (j + 1) * passo];
        pts.length = 0;
        cruza.length = 0;
        for (let a = 0; a < 4; a++) {
          const b = (a + 1) % 4;
          if (v[a] > 0) pts.push(cx[a], cy[a]);
          if (v[a] > 0 !== v[b] > 0) {
            const t = v[a] / (v[a] - v[b]);
            const px = cx[a] + (cx[b] - cx[a]) * t, py = cy[a] + (cy[b] - cy[a]) * t;
            pts.push(px, py);
            cruza.push(px, py);
          }
        }
        terra.moveTo(pts[0], pts[1]);
        for (let a = 2; a < pts.length; a += 2) terra.lineTo(pts[a], pts[a + 1]);
        terra.closePath();
        for (let a = 0; a + 3 < cruza.length; a += 4) {
          costa.moveTo(cruza[a], cruza[a + 1]);
          costa.lineTo(cruza[a + 2], cruza[a + 3]);
          if (trechos++ % 6 === 0) {
            const mx = (cruza[a] + cruza[a + 2]) / 2, my = (cruza[a + 1] + cruza[a + 3]) / 2;
            let ax = cruza[a + 3] - cruza[a + 1], ay = cruza[a] - cruza[a + 2];
            const l = Math.hypot(ax, ay) || 1;
            ax /= l;
            ay /= l;
            // a normal tem de apontar para a água
            if (this.campo(mx + ax * 0.3, my + ay * 0.3) > 0) [ax, ay] = [-ax, -ay];
            beira.push(mx, my, ax, ay);
          }
        }
      }
      fecha(nx);
    }
    return { terra, costa, beira };
  }

  private bloco(i: number, j: number) {
    const chave = j * 100000 + i;
    let b = this.blocos.get(chave);
    if (!b) this.blocos.set(chave, (b = this.contorno(i * BLOCO, j * BLOCO, Math.min(this.colunas, (i + 1) * BLOCO), Math.min(this.linhas, (j + 1) * BLOCO))));
    return b;
  }

  private juntar(x0: number, y0: number, x1: number, y1: number) {
    const terra = new Path2D(), costa = new Path2D();
    for (let j = Math.floor(y0 / BLOCO); j * BLOCO < y1; j++) {
      for (let i = Math.floor(x0 / BLOCO); i * BLOCO < x1; i++) {
        const b = this.bloco(i, j);
        terra.addPath(b.terra);
        costa.addPath(b.costa);
      }
    }
    return { terra, costa };
  }

  /** pontos da costa do mapa inteiro, para a espuma */
  beira(): Float32Array {
    if (!this.beiraToda) {
      const r: number[] = [];
      for (let j = 0; j * BLOCO < this.linhas; j++) for (let i = 0; i * BLOCO < this.colunas; i++) for (const v of this.bloco(i, j).beira) r.push(v);
      this.beiraToda = Float32Array.from(r);
    }
    return this.beiraToda;
  }

  /** (x,y), em unidades do mapa, cai em mar ou lago? */
  naAgua(x: number, y: number, celula: number): boolean {
    return ehAgua(this.tipo(Math.floor(x / celula), Math.floor(y / celula)));
  }

  /** a terra e a costa do mapa inteiro, em células: os rios param na costa */
  contornos(): { terra: Path2D; costa: Path2D } {
    return (this.inteiro ??= this.juntar(0, 0, this.colunas, this.linhas));
  }

  /** A linha (em unidades do mapa) corre toda sobre água? Um rio assim é desenhado inteiro, em vez de sumir. */
  soNaAgua(pontos: number[], celula: number): boolean {
    for (let k = 0; k < pontos.length; k += 2) {
      const meio = k + 3 < pontos.length;
      for (const f of meio ? [0, 0.5] : [0]) {
        const x = pontos[k] + (meio ? (pontos[k + 2] - pontos[k]) * f : 0), y = pontos[k + 1] + (meio ? (pontos[k + 3] - pontos[k + 1]) * f : 0);
        if (!ehAgua(this.tipo(Math.floor(x / celula), Math.floor(y / celula)))) return false;
      }
    }
    return true;
  }

  /** Redesenha as células do retângulo (e a volta delas, por causa das bordas, da profundidade e das sombras). */
  pintar(rect: [number, number, number, number]) {
    const { colunas, linhas } = this;
    this.inteiro = null;
    this.beiraToda = null;
    for (let j = Math.floor((rect[1] - 2) / BLOCO); j <= Math.floor((rect[3] + 2) / BLOCO); j++) for (let i = Math.floor((rect[0] - 2) / BLOCO); i <= Math.floor((rect[2] + 2) / BLOCO); i++) this.blocos.delete(j * 100000 + i);
    this.distancias(rect);
    const M = 6;
    const x0 = Math.max(0, rect[0] - M), y0 = Math.max(0, rect[1] - M);
    const x1 = Math.min(colunas, rect[2] + 1 + M), y1 = Math.min(linhas, rect[3] + 1 + M);
    this.pintarEm(this.ctx, this.k, x0, y0, x1, y1, 0, 0);
    // os pedaços nítidos: o que está à vista se refaz junto, o resto se joga fora
    for (const [chave, a] of this.azulejos) {
      const ax = Math.max(x0, a.x0), ay = Math.max(y0, a.y0), bx = Math.min(x1, a.x1), by = Math.min(y1, a.y1);
      if (ax >= bx || ay >= by) continue;
      if (a.visto === this.desenho) this.pintarEm(a.canvas.getContext('2d')!, a.kd, ax, ay, bx, by, a.x0, a.y0);
      else this.azulejos.delete(chave);
    }
  }

  /** Pinta as células de (x0,y0) a (x1,y1) num canvas em que o ponto (0,0) é a célula (ox,oy), com `k` pontos por célula. */
  pintarEm(ctx: CanvasRenderingContext2D, k: number, x0: number, y0: number, x1: number, y1: number, ox: number, oy: number) {
    const { colunas, linhas, pal } = this;
    ctx.save();
    ctx.setTransform(k, 0, 0, k, -ox * k, -oy * k);
    ctx.beginPath();
    ctx.rect(x0, y0, x1 - x0, y1 - y0);
    ctx.clip();

    const { terra, costa } = this.juntar(Math.max(0, x0 - 2), Math.max(0, y0 - 2), Math.min(colunas, x1 + 2), Math.min(linhas, y1 + 2));
    // as cores do chão são calculadas em poucos pontos por célula: com a célula pequena na imagem, menos pontos bastam
    const S = k >= 12 ? 4 : k >= 8 ? 3 : 2;
    const enfeites = (agua: boolean) => {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, -ox * k, -oy * k);
      this.enfeitar(ctx, k, x0, y0, x1, y1, agua);
      ctx.restore();
    };
    // água
    this.fundoSuave(ctx, x0, y0, x1, y1, false, S);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // água rasa junto da costa, em faixas
    ctx.strokeStyle = pal.espuma;
    for (const [largura, a] of [[2.3, 0.1], [1.5, 0.16], [0.8, 0.28]] as const) {
      ctx.globalAlpha = a;
      ctx.lineWidth = largura;
      ctx.stroke(costa);
    }
    ctx.globalAlpha = 1;
    this.linhasDaAgua(ctx, k, x0, y0, x1, y1);
    enfeites(true);
    // sombra da terra na água
    ctx.save();
    ctx.translate(0.16, 0.3);
    ctx.fillStyle = 'rgba(10, 24, 44, 0.3)';
    ctx.fill(terra);
    ctx.restore();
    // chão
    ctx.save();
    ctx.clip(terra);
    this.fundoSuave(ctx, x0, y0, x1, y1, true, S);
    ctx.strokeStyle = pal.areia;
    ctx.lineWidth = 1.15;
    ctx.globalAlpha = 0.95;
    ctx.stroke(costa);
    ctx.globalAlpha = 1;
    ctx.restore();
    ctx.strokeStyle = pal.tinta;
    ctx.lineWidth = Math.max(1 / k, 0.14);
    ctx.stroke(costa);
    enfeites(false);
    ctx.restore();
  }

  // ---------- pedaços nítidos ----------

  /** quantos pedaços do que está à vista ainda não foram pintados */
  get faltando() {
    return this.falta.length;
  }

  /**
   * Por cima da imagem inteira, os pedaços com mais nitidez do que está na tela, quando ela ficaria esticada.
   * (`ox`,`oy`) = onde o mapa começa na tela; `cel` = tamanho de uma célula em pontos da tela.
   */
  detalhe(ctx: CanvasRenderingContext2D, ox: number, oy: number, cel: number, L: number, A: number, dpr: number) {
    this.desenho++;
    this.falta = [];
    const ponto = cel * dpr;
    if (this.k >= 16 || ponto <= this.k * 1.25) return;
    const kd = ponto <= 9 && this.k < 8 ? 8 : 16;
    const T = PEDACO / kd;
    const i1 = Math.min(Math.ceil(this.colunas / T), Math.ceil((L - ox) / cel / T));
    const j1 = Math.min(Math.ceil(this.linhas / T), Math.ceil((A - oy) / cel / T));
    // nas divisas, ponto inteiro da tela, para não sobrar um fio entre um e outro
    const px = (v: number) => Math.round(v * dpr) / dpr;
    for (let j = Math.max(0, Math.floor(-oy / cel / T)); j < j1; j++) {
      for (let i = Math.max(0, Math.floor(-ox / cel / T)); i < i1; i++) {
        const chave = `${kd}:${i}:${j}`;
        const x0 = i * T, y0 = j * T, x1 = Math.min(this.colunas, x0 + T), y1 = Math.min(this.linhas, y0 + T);
        const a = this.azulejos.get(chave);
        if (a) {
          a.visto = this.desenho;
          // o mais usado vai para o fim da fila de descarte
          this.azulejos.delete(chave);
          this.azulejos.set(chave, a);
          const l = px(ox + x0 * cel), t = px(oy + y0 * cel);
          ctx.drawImage(a.canvas, l, t, px(ox + x1 * cel) - l, px(oy + y1 * cel) - t);
        } else this.falta.push({ chave, kd, x0, y0, x1, y1, d: Math.hypot(ox + ((x0 + x1) / 2) * cel - L / 2, oy + ((y0 + y1) / 2) * cel - A / 2) });
      }
    }
    // primeiro o meio da tela
    this.falta.sort((a, b) => a.d - b.d);
  }

  /** Pinta um dos pedaços que faltam. */
  pintarPedaco() {
    const f = this.falta.shift();
    if (!f || !this.pronta) return;
    const canvas = document.createElement('canvas');
    canvas.width = (f.x1 - f.x0) * f.kd;
    canvas.height = (f.y1 - f.y0) * f.kd;
    this.pintarEm(canvas.getContext('2d')!, f.kd, f.x0, f.y0, f.x1, f.y1, f.x0, f.y0);
    this.azulejos.set(f.chave, { canvas, kd: f.kd, x0: f.x0, y0: f.y0, x1: f.x1, y1: f.y1, visto: this.desenho });
    for (const chave of this.azulejos.keys()) {
      if (this.azulejos.size <= MAX_PEDACOS) break;
      this.azulejos.delete(chave);
    }
  }

  /** a cor do chão (ou da água) calculada em poucos pontos por célula e esticada com suavidade */
  private fundoSuave(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, chao: boolean, S: number) {
    const ax = Math.max(0, x0 - 1), ay = Math.max(0, y0 - 1);
    const w = (Math.min(this.colunas, x1 + 1) - ax) * S, h = (Math.min(this.linhas, y1 + 1) - ay) * S;
    const c = this.amostra;
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    const img = g.createImageData(w, h);
    const d = img.data;
    const { pal, dist, relevo: altura } = this;
    let p = 0;
    for (let j = 0; j < h; j++) {
      const v = ay + (j + 0.5) / S;
      for (let i = 0; i < w; i++) {
        const u = ax + (i + 0.5) / S;
        let cr = 0, cg = 0, cb = 0;
        if (chao) {
          // ambientes vizinhos se misturam numa borda torta
          const wu = u + ruido(u * 0.7, v * 0.7, 3) * 0.55 + ruido(u * 2.1, v * 2.1, 4) * 0.2 - 0.5;
          const wv = v + ruido(u * 0.7, v * 0.7, 5) * 0.55 + ruido(u * 2.1, v * 2.1, 6) * 0.2 - 0.5;
          const x = Math.floor(wu), y = Math.floor(wv);
          let fx = wu - x, fy = wv - y;
          fx = fx * fx * (3 - 2 * fx);
          fy = fy * fy * (3 - 2 * fy);
          let soma = 0;
          for (let q = 0; q < 4; q++) {
            const t = this.tipo(x + (q & 1), y + (q >> 1));
            if (ehAgua(t)) continue;
            const peso = (q & 1 ? fx : 1 - fx) * (q >> 1 ? fy : 1 - fy) + 0.0001;
            const cor = pal.chao[t];
            cr += cor[0] * peso;
            cg += cor[1] * peso;
            cb += cor[2] * peso;
            soma += peso;
          }
          if (soma) [cr, cg, cb] = [cr / soma, cg / soma, cb / soma];
          else [cr, cg, cb] = pal.chao[1];
          // luz do noroeste pela diferença de altura, e manchas
          const hx = Math.floor(u - 0.5), hy = Math.floor(v - 0.5), gx = u - 0.5 - hx, gy = v - 0.5 - hy;
          const alt = (a: number, b: number) => (altura[this.celula(a, b)] * (1 - gx) + altura[this.celula(a + 1, b)] * gx) * (1 - gy) + (altura[this.celula(a, b + 1)] * (1 - gx) + altura[this.celula(a + 1, b + 1)] * gx) * gy;
          const luz = 1 + Math.max(-0.16, Math.min(0.13, (alt(hx, hy) - alt(hx - 1, hy - 1)) / 280));
          const mancha = 1 + ruido(u * 0.34, v * 0.34, 8) * 0.085 + ruido(u * 1.6, v * 1.6, 9) * 0.03;
          const k = luz * mancha;
          // o claro puxa para o branco devagar (a neve não estoura)
          if (k > 1) {
            const q = (k - 1) * 0.7;
            cr += (255 - cr) * q;
            cg += (255 - cg) * q;
            cb += (255 - cb) * q;
          } else {
            cr *= k;
            cg *= k;
            cb *= k;
          }
        } else {
          const x = Math.floor(u - 0.5), y = Math.floor(v - 0.5), fx = u - 0.5 - x, fy = v - 0.5 - y;
          const em = (a: number, b: number) => dist[this.celula(a, b)];
          const dd = (em(x, y) * (1 - fx) + em(x + 1, y) * fx) * (1 - fy) + (em(x, y + 1) * (1 - fx) + em(x + 1, y + 1) * fx) * fy;
          // quanto deste ponto é lago, recife ou fundo do mar (as bordas entre as águas saem suaves)
          const quanto = (qual: number) => {
            const e = (a: number, b: number) => (this.tipo(a, b) === qual ? 1 : 0);
            return (e(x, y) * (1 - fx) + e(x + 1, y) * fx) * (1 - fy) + (e(x, y + 1) * (1 - fx) + e(x + 1, y + 1) * fx) * fy;
          };
          const l = quanto(LAGO), rc = quanto(RECIFE), ab = quanto(FUNDO_DO_MAR);
          let t = Math.max(0, Math.min(1, (dd - 0.6 + ruido(u * 0.25, v * 0.25, 10) * 1.6) / 4.6));
          t = t * t * (3 - 2 * t);
          const mancha = 1 + ruido(u * 0.18, v * 0.3, 11) * 0.07 + ruido(u * 0.9, v * 1.8, 12) * 0.025;
          for (let q = 0; q < 3; q++) {
            const mar = pal.raso[q] + (pal.fundo[q] - pal.raso[q]) * t;
            const cor = (mar + (pal.lago[q] - mar) * l + (pal.recife[q] - mar) * rc + (pal.abismo[q] - mar) * ab) * mancha;
            if (q === 0) cr = cor;
            else if (q === 1) cg = cor;
            else cb = cor;
          }
        }
        d[p++] = cr;
        d[p++] = cg;
        d[p++] = cb;
        d[p++] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(c, ax, ay, w / S, h / S);
  }

  /** duas linhas finas acompanhando a costa, como nos mapas antigos */
  private linhasDaAgua(ctx: CanvasRenderingContext2D, k: number, x0: number, y0: number, x1: number, y1: number) {
    const { pal, dist } = this;
    const P = 2, passo = 1 / P;
    const ax = Math.max(0, x0 - 1), ay = Math.max(0, y0 - 1), bx = Math.min(this.colunas, x1 + 1), by = Math.min(this.linhas, y1 + 1);
    const nx = (bx - ax) * P, ny = (by - ay) * P;
    const f = new Float32Array((nx + 1) * (ny + 1));
    for (let j = 0; j <= ny; j++) {
      const v = ay + j * passo;
      for (let i = 0; i <= nx; i++) {
        const u = ax + i * passo;
        const x = Math.floor(u - 0.5), y = Math.floor(v - 0.5), fx = u - 0.5 - x, fy = v - 0.5 - y;
        const em = (a: number, b: number) => dist[this.celula(a, b)];
        f[j * (nx + 1) + i] = (em(x, y) * (1 - fx) + em(x + 1, y) * fx) * (1 - fy) + (em(x, y + 1) * (1 - fx) + em(x + 1, y + 1) * fx) * fy + ruido(u * 0.6, v * 0.6, 13) * 0.45;
      }
    }
    ctx.strokeStyle = pal.linhaAgua;
    ctx.lineWidth = Math.max(1 / k, 0.11);
    for (const [nivel, a] of [[1.7, 0.42], [3.1, 0.2]] as const) {
      const p = new Path2D();
      for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++) {
          const o = j * (nx + 1) + i;
          const v = [f[o] - nivel, f[o + 1] - nivel, f[o + nx + 2] - nivel, f[o + nx + 1] - nivel];
          if (v[0] > 0 === v[1] > 0 && v[1] > 0 === v[2] > 0 && v[2] > 0 === v[3] > 0) continue;
          const c = [[ax + i * passo, ay + j * passo], [ax + (i + 1) * passo, ay + j * passo], [ax + (i + 1) * passo, ay + (j + 1) * passo], [ax + i * passo, ay + (j + 1) * passo]];
          const cruza: number[] = [];
          for (let q = 0; q < 4; q++) {
            const s = (q + 1) % 4;
            if (v[q] > 0 === v[s] > 0) continue;
            const t = v[q] / (v[q] - v[s]);
            cruza.push(c[q][0] + (c[s][0] - c[q][0]) * t, c[q][1] + (c[s][1] - c[q][1]) * t);
          }
          for (let q = 0; q + 3 < cruza.length; q += 4) {
            p.moveTo(cruza[q], cruza[q + 1]);
            p.lineTo(cruza[q + 2], cruza[q + 3]);
          }
        }
      }
      ctx.globalAlpha = a;
      ctx.stroke(p);
    }
    ctx.globalAlpha = 1;
  }

  /**
   * Os enfeites saem de grades desencontradas e fixas (o mesmo lugar dá sempre o mesmo desenho), são postos de cima para
   * baixo, para o de baixo ficar na frente, e passam um pouco para fora da região, para a emenda não aparecer.
   */
  private enfeitar(ctx: CanvasRenderingContext2D, k: number, x0: number, y0: number, x1: number, y1: number, agua: boolean) {
    const { estilo } = this;
    const lista: { x: number; y: number; id: string; v: number; tam: number; esp: boolean }[] = [];
    const M = 5;
    REGRAS.forEach((regras, tipo) => {
      if (ehAgua(tipo) !== agua) return;
      regras.forEach((regra, n) => {
        const p = regra.passo, semente = tipo * 17 + n;
        for (let j = Math.floor((y0 - M) / p); j <= Math.ceil((y1 + M) / p); j++) {
          for (let i = Math.floor((x0 - M) / p); i <= Math.ceil((x1 + M) / p); i++) {
            const u = (i + (j % 2 ? 0.5 : 0) + 0.5) * p + (acaso(i, j, semente) - 0.5) * p * 0.75;
            const v = (j + 0.5) * p + (acaso(i, j, semente + 101) - 0.5) * p * 0.7;
            if (u < 0 || v < 0 || u >= this.colunas || v >= this.linhas) continue;
            if (this.tipo(Math.floor(u), Math.floor(v)) !== tipo || acaso(i, j, semente + 202) > regra.chance) continue;
            // nada em cima da praia; no mar, as ondas só longe da costa
            if (agua) {
              if (this.dist[this.celula(Math.floor(u), Math.floor(v))] < (tipo === 0 ? 4 : 1)) continue;
            } else if (this.campo(u, v - 0.1) < 0.45 || this.campo(u - 0.6, v) < 0.3 || this.campo(u + 0.6, v) < 0.3) continue;
            let tam = regra.tam * (0.85 + acaso(i, j, semente + 303) * 0.32);
            let id = regra.id;
            // serra: cumes grandes no miolo, contrafortes pequenos na beirada
            if ((tipo === 3 && id === '_pico') || id === '_picoAlto') {
              let miolo = 0;
              for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (this.tipo(Math.floor(u) + a, Math.floor(v) + b) === tipo) miolo++;
              tam *= (0.42 + (miolo / 25) * 0.78) * (0.8 + acaso(i, j, semente + 606) * 0.42);
            }
            // pinheiros em tufos na neve
            if (id === '_pinheiroNevado' && ruido(u * 0.2, v * 0.2, 31) < 0.12) continue;
            if (id === '_pico' && this.altura[this.celula(Math.floor(u), Math.floor(v))] > 212) id = '_picoNevado';
            // pinheiros em manchas dentro da mata
            if (id === '_folhosa' && ruido(u * 0.16, v * 0.16, 21) > 0.12) id = '_pinheiro';
            lista.push({ x: u, y: v, id, v: Math.floor(acaso(i, j, semente + 404) * 12), tam, esp: !SEM_ESPELHO.has(id) && acaso(i, j, semente + 505) > 0.5 });
          }
        }
      });
    });
    lista.sort((a, b) => Number(RENTE.has(b.id)) - Number(RENTE.has(a.id)) || a.y - b.y);
    for (const e of lista) {
      const ap = { variante: e.v, estilo, espelho: e.esp };
      const onda = e.id === '_onda' || e.id === '_marola';
      if (onda) ctx.globalAlpha = 0.45;
      desenharIcone(ctx, e.id, e.x * k, e.y * k, e.tam * k, ap);
      desenharPartes(ctx, e.id, e.x * k, e.y * k, e.tam * k, ap);
      if (onda) ctx.globalAlpha = 1;
    }
  }
}

