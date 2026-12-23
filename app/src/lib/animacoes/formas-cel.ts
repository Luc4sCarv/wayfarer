import {
  obterConfigQualidade,
  type ConfigQualidade,
  type PaletaCel4,
  type QualidadeAnimacao
} from './elementos';
import { comAlfa, criarRng, lerp, limitar, type Ponto } from './motor-canvas';

/* ============================================================================
   Configuração cel-shaded por qualidade (v3)
   Baixa mantém a silhueta integralmente, cortando brilhos extras e partículas.
   ============================================================================ */

export interface ConfigCel {
  base: ConfigQualidade;
  nivel: QualidadeAnimacao;
  /** Quantidade de tons na fumaça cel-shaded (2 na baixa, 3 na média/alta). */
  tonsFumaca: 2 | 3;
  /** Ativa rim light recortado na fumaça e nas fitas. */
  rimLight: boolean;
  /** Ativa sprites offscreen de brilho (desligado na baixa para PCs fracos). */
  spritesBrilho: boolean;
  /** Cadência das poses-chave de flipbook (15–18 fps sobre movimento a 60 fps). */
  fpsFlipbook: number;
  /** Multiplicador de partículas e fragmentos de erosão. */
  fatorParticulas: number;
  /** Camadas secundárias (volutas extras, segunda onda de anéis, estilhaços menores). */
  camadasExtras: boolean;
}

export const CONFIG_CEL: Record<QualidadeAnimacao, ConfigCel> = {
  alta: {
    base: obterConfigQualidade('alta'),
    nivel: 'alta',
    tonsFumaca: 3,
    rimLight: true,
    spritesBrilho: true,
    fpsFlipbook: 18,
    fatorParticulas: 1.0,
    camadasExtras: true
  },
  media: {
    base: obterConfigQualidade('media'),
    nivel: 'media',
    tonsFumaca: 3,
    rimLight: true,
    spritesBrilho: true,
    fpsFlipbook: 16,
    fatorParticulas: 0.55,
    camadasExtras: true
  },
  baixa: {
    base: obterConfigQualidade('baixa'),
    nivel: 'baixa',
    tonsFumaca: 2,
    rimLight: false,
    spritesBrilho: false,
    fpsFlipbook: 15,
    fatorParticulas: 0.25,
    camadasExtras: false
  }
};

export function obterConfigCel(qualidade: QualidadeAnimacao = 'alta'): ConfigCel {
  return CONFIG_CEL[qualidade] ?? CONFIG_CEL.alta;
}

export function escalarQtdCel(base: number, cfgCel: ConfigCel, minimo = 2): number {
  return Math.max(minimo, Math.round(base * cfgCel.fatorParticulas));
}

/* ============================================================================
   Cadência de flipbook (~15–20 fps de poses-chave sobre movimento a 60 fps)
   ============================================================================ */

export interface EstadoFlipbook {
  /** Índice inteiro da pose atual (incrementa a ~15–18 fps). */
  quadro: number;
  /** Tempo quantizado em segundos (snapped ao fps do flipbook). */
  tempoPose: number;
  /** Seleciona um índice de silhueta em [0, total - 1] com offset opcional. */
  pose: (total: number, offset?: number) => number;
  /** Retorna valor pseudo-aleatório estável durante o quadro do flipbook (-1..1). */
  tremor: (semente: number) => number;
}

export function cadenciaFlipbook(tempoMs: number, fps = 18): EstadoFlipbook {
  const fpsSeguro = limitar(fps, 12, 24);
  const quadro = Math.floor((Math.max(0, tempoMs) / 1000) * fpsSeguro);
  const tempoPose = quadro / fpsSeguro;
  return {
    quadro,
    tempoPose,
    pose: (total: number, offset = 0) => {
      if (total <= 1) return 0;
      const idx = (quadro + Math.floor(offset)) % total;
      return idx < 0 ? idx + total : idx;
    },
    tremor: (semente: number) => {
      const h = Math.sin((quadro * 12.9898 + semente * 78.233)) * 43758.5453;
      return (h - Math.floor(h)) * 2 - 1;
    }
  };
}

/* ============================================================================
   Pipeline de camadas (zero shadowBlur / filter no loop)
   1. fundoEscuro: base de contato no chão + metades traseiras ('source-over')
   2. corpoCel: silhuetas chapadas cel-shaded ('source-over')
   3. oclusaoFrontal: fitas/nuvens/anéis que passam NA FRENTE ('source-over')
   4. topoLighter: somente núcleo luminoso e fagulhas ('lighter')
   ============================================================================ */

export interface CamadasPipelineCel {
  fundoEscuro?: () => void;
  corpoCel: () => void;
  oclusaoFrontal?: () => void;
  topoLighter?: () => void;
}

export function executarPipelineCel(
  ctx: CanvasRenderingContext2D,
  camadas: CamadasPipelineCel
): void {
  if (camadas.fundoEscuro) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    camadas.fundoEscuro();
    ctx.restore();
  }

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  camadas.corpoCel();
  ctx.restore();

  if (camadas.oclusaoFrontal) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    camadas.oclusaoFrontal();
    ctx.restore();
  }

  if (camadas.topoLighter) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    camadas.topoLighter();
    ctx.restore();
  }
}

/* ============================================================================
   Sprites pré-renderizados em canvas offscreen (zero shadowBlur/filter no loop)
   ============================================================================ */

const cacheSpritesBrilho = new Map<string, HTMLCanvasElement>();
const cacheSpritesFumaca = new Map<string, HTMLCanvasElement>();

function criarCanvasOffscreen(tam: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = tam;
  c.height = tam;
  return c;
}

/**
 * Pré-renderiza um sprite de brilho suave em canvas offscreen (96x96) uma única vez por combinação de cor.
 */
export function obterSpriteBrilho(cor: string, corNucleo = '#ffffff'): HTMLCanvasElement | null {
  const chave = `${cor}|${corNucleo}`;
  const existente = cacheSpritesBrilho.get(chave);
  if (existente) return existente;

  const tam = 96;
  const c = criarCanvasOffscreen(tam);
  if (!c) return null;
  const gctx = c.getContext('2d');
  if (!gctx) return null;

  const meio = tam / 2;
  const grad = gctx.createRadialGradient(meio, meio, 0, meio, meio, meio);
  grad.addColorStop(0, comAlfa(corNucleo, 0.92));
  grad.addColorStop(0.24, comAlfa(cor, 0.68));
  grad.addColorStop(0.6, comAlfa(cor, 0.18));
  grad.addColorStop(1, 'rgba(0,0,0,0)');

  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, tam, tam);

  if (cacheSpritesBrilho.size > 48) {
    const primeira = cacheSpritesBrilho.keys().next().value;
    if (primeira) cacheSpritesBrilho.delete(primeira);
  }
  cacheSpritesBrilho.set(chave, c);
  return c;
}

/**
 * Pré-renderiza um sprite de nuvem/sombra atmosférica suave para fundo escuro/chão.
 */
export function obterSpriteFumaca(cor: string): HTMLCanvasElement | null {
  const existente = cacheSpritesFumaca.get(cor);
  if (existente) return existente;

  const tam = 64;
  const c = criarCanvasOffscreen(tam);
  if (!c) return null;
  const gctx = c.getContext('2d');
  if (!gctx) return null;

  const meio = tam / 2;
  const grad = gctx.createRadialGradient(meio, meio, meio * 0.12, meio, meio, meio);
  grad.addColorStop(0, comAlfa(cor, 0.72));
  grad.addColorStop(0.62, comAlfa(cor, 0.34));
  grad.addColorStop(1, 'rgba(0,0,0,0)');

  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, tam, tam);

  if (cacheSpritesFumaca.size > 32) {
    const primeira = cacheSpritesFumaca.keys().next().value;
    if (primeira) cacheSpritesFumaca.delete(primeira);
  }
  cacheSpritesFumaca.set(cor, c);
  return c;
}

export function desenharSpriteBrilho(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  raio: number,
  cor: string,
  alfa: number,
  corNucleo = '#ffffff',
  cfgCel?: ConfigCel
): void {
  if (cfgCel && !cfgCel.spritesBrilho) return;
  if (raio <= 1 || alfa <= 0.01) return;
  const sprite = obterSpriteBrilho(cor, corNucleo);
  if (!sprite) return;
  ctx.save();
  ctx.globalAlpha = limitar(alfa, 0, 1);
  ctx.drawImage(sprite, x - raio, y - raio, raio * 2, raio * 2);
  ctx.restore();
}

export function desenharSpriteFumaca(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  raioX: number,
  raioY: number,
  cor: string,
  alfa: number
): void {
  if (raioX <= 1 || raioY <= 1 || alfa <= 0.01) return;
  const sprite = obterSpriteFumaca(cor);
  if (!sprite) return;
  ctx.save();
  ctx.globalAlpha = limitar(alfa, 0, 1);
  ctx.drawImage(sprite, x - raioX, y - raioY, raioX * 2, raioY * 2);
  ctx.restore();
}

/* ============================================================================
   Biblioteca de silhuetas Path2D cel-shaded (lazy cache seguro para SSR)
   Coordenadas normalizadas em torno de [-1..1], escaladas no desenho.
   ============================================================================ */

interface BibliotecaPathsCel {
  linguasFogo: Path2D[];
  nuvens: Path2D[];
  estilhacos: Path2D[];
  volutas: Path2D[];
  impactos: Path2D[];
}

let cachePaths: BibliotecaPathsCel | null = null;

function criarPathLinguaPose(pose: number): Path2D {
  const p = new Path2D();
  // Base em y = 0.25, ponta principal subindo até y = -1.15 com recortes/entalhes assimétricos
  switch (pose % 6) {
    case 0:
      p.moveTo(0, 0.28);
      p.bezierCurveTo(-0.56, 0.22, -0.72, -0.18, -0.34, -0.46);
      p.lineTo(-0.52, -0.58);
      p.bezierCurveTo(-0.24, -0.74, -0.18, -0.96, 0.08, -1.16);
      p.bezierCurveTo(0.02, -0.82, 0.22, -0.74, 0.36, -0.92);
      p.bezierCurveTo(0.46, -0.62, 0.26, -0.42, 0.56, -0.34);
      p.bezierCurveTo(0.62, 0.04, 0.44, 0.25, 0, 0.28);
      p.closePath();
      break;
    case 1:
      p.moveTo(0, 0.26);
      p.bezierCurveTo(-0.62, 0.16, -0.6, -0.28, -0.26, -0.52);
      p.bezierCurveTo(-0.48, -0.66, -0.36, -0.9, -0.14, -1.14);
      p.bezierCurveTo(-0.08, -0.86, 0.08, -0.76, 0.24, -1.04);
      p.bezierCurveTo(0.32, -0.74, 0.52, -0.58, 0.42, -0.36);
      p.lineTo(0.6, -0.22);
      p.bezierCurveTo(0.56, 0.14, 0.36, 0.26, 0, 0.26);
      p.closePath();
      break;
    case 2:
      p.moveTo(0, 0.28);
      p.bezierCurveTo(-0.52, 0.22, -0.74, -0.08, -0.46, -0.36);
      p.lineTo(-0.28, -0.32);
      p.bezierCurveTo(-0.44, -0.62, -0.22, -0.94, 0.18, -1.18);
      p.bezierCurveTo(0.06, -0.84, 0.36, -0.64, 0.54, -0.42);
      p.lineTo(0.32, -0.3);
      p.bezierCurveTo(0.58, -0.06, 0.48, 0.24, 0, 0.28);
      p.closePath();
      break;
    case 3:
      p.moveTo(0, 0.26);
      p.bezierCurveTo(-0.58, 0.2, -0.66, -0.22, -0.42, -0.6);
      p.bezierCurveTo(-0.26, -0.48, -0.18, -0.86, -0.04, -1.12);
      p.bezierCurveTo(0.14, -0.88, 0.18, -0.68, 0.44, -0.86);
      p.bezierCurveTo(0.42, -0.56, 0.64, -0.28, 0.46, 0.06);
      p.bezierCurveTo(0.34, 0.22, 0.18, 0.26, 0, 0.26);
      p.closePath();
      break;
    case 4:
      p.moveTo(0, 0.28);
      p.bezierCurveTo(-0.64, 0.18, -0.62, -0.16, -0.3, -0.42);
      p.bezierCurveTo(-0.56, -0.54, -0.48, -0.82, -0.26, -0.98);
      p.bezierCurveTo(-0.16, -0.78, 0.02, -0.88, 0.12, -1.18);
      p.bezierCurveTo(0.24, -0.82, 0.5, -0.6, 0.58, -0.26);
      p.bezierCurveTo(0.4, -0.22, 0.52, 0.18, 0, 0.28);
      p.closePath();
      break;
    default:
      p.moveTo(0, 0.26);
      p.bezierCurveTo(-0.5, 0.24, -0.7, -0.14, -0.38, -0.5);
      p.lineTo(-0.18, -0.44);
      p.bezierCurveTo(-0.28, -0.74, -0.1, -0.98, -0.02, -1.15);
      p.bezierCurveTo(0.12, -0.92, 0.26, -0.72, 0.22, -0.54);
      p.lineTo(0.48, -0.68);
      p.bezierCurveTo(0.62, -0.3, 0.56, 0.2, 0, 0.26);
      p.closePath();
      break;
  }
  return p;
}

function criarPathNuvemPose(pose: number): Path2D {
  const p = new Path2D();
  // Aglomerado orgânico recortado de 5 lóbulos (leitura cel-shaded de nuvem/explosão)
  const v = pose % 4;
  const lobos: Array<[number, number, number]> =
    v === 0
      ? [
          [0, 0.04, 0.62],
          [-0.48, 0.08, 0.44],
          [0.46, 0.1, 0.42],
          [-0.22, -0.38, 0.46],
          [0.28, -0.32, 0.4]
        ]
      : v === 1
        ? [
            [0.02, 0.06, 0.6],
            [-0.5, 0.02, 0.42],
            [0.48, -0.02, 0.46],
            [-0.14, -0.42, 0.44],
            [0.26, -0.36, 0.36]
          ]
        : v === 2
          ? [
              [-0.04, 0.08, 0.58],
              [-0.46, -0.12, 0.45],
              [0.46, 0.12, 0.44],
              [0.14, -0.4, 0.46],
              [-0.24, 0.3, 0.36]
            ]
          : [
              [0, 0, 0.6],
              [-0.44, 0.18, 0.42],
              [0.46, -0.14, 0.42],
              [-0.28, -0.34, 0.44],
              [0.24, 0.26, 0.38]
            ];

  for (const [cx, cy, r] of lobos) {
    p.moveTo(cx + r, cy);
    p.arc(cx, cy, r, 0, Math.PI * 2);
  }
  return p;
}

function criarPathEstilhacoPose(pose: number): Path2D {
  const p = new Path2D();
  switch (pose % 4) {
    case 0:
      // Agulha pontiaguda de impacto
      p.moveTo(1.25, 0);
      p.lineTo(0.12, -0.34);
      p.lineTo(-1.05, -0.08);
      p.lineTo(-0.55, 0.04);
      p.lineTo(-0.92, 0.2);
      p.lineTo(0.18, 0.3);
      p.closePath();
      break;
    case 1:
      // Lasca angular de cristal/rocha
      p.moveTo(1.05, -0.06);
      p.lineTo(0.28, -0.46);
      p.lineTo(-0.85, -0.22);
      p.lineTo(-0.95, 0.26);
      p.lineTo(0.1, 0.44);
      p.closePath();
      break;
    case 2:
      // Espinho curvo de energia
      p.moveTo(1.3, -0.04);
      p.quadraticCurveTo(0.25, -0.48, -0.95, -0.14);
      p.quadraticCurveTo(-0.15, 0.02, -0.78, 0.32);
      p.quadraticCurveTo(0.32, 0.3, 1.3, -0.04);
      p.closePath();
      break;
    default:
      // Triângulo chanfrado veloz
      p.moveTo(1.2, 0);
      p.lineTo(-0.35, -0.44);
      p.lineTo(-0.9, 0);
      p.lineTo(-0.35, 0.44);
      p.closePath();
      break;
  }
  return p;
}

function criarPathVolutaPose(pose: number): Path2D {
  const p = new Path2D();
  switch (pose % 3) {
    case 0:
      // Voluta em C enrolada (estilo anime fumaça/energia)
      p.moveTo(-0.95, 0.34);
      p.bezierCurveTo(-0.48, 0.56, 0.42, 0.5, 0.72, 0.06);
      p.bezierCurveTo(0.96, -0.32, 0.58, -0.78, 0.1, -0.66);
      p.bezierCurveTo(-0.28, -0.56, -0.34, -0.12, -0.02, -0.04);
      p.bezierCurveTo(0.18, 0.02, 0.24, -0.22, 0.06, -0.28);
      p.bezierCurveTo(0.28, -0.4, 0.52, -0.18, 0.36, 0.06);
      p.bezierCurveTo(0.14, 0.3, -0.46, 0.34, -0.95, 0.34);
      p.closePath();
      break;
    case 1:
      // Voluta em S chicoteada
      p.moveTo(-1.05, 0.16);
      p.bezierCurveTo(-0.62, -0.48, 0.08, -0.42, 0.38, -0.02);
      p.bezierCurveTo(0.62, 0.28, 0.94, 0.22, 1.0, -0.14);
      p.bezierCurveTo(0.84, 0.08, 0.64, 0.06, 0.48, -0.22);
      p.bezierCurveTo(0.14, -0.64, -0.68, -0.62, -1.05, 0.16);
      p.closePath();
      break;
    default:
      // Gancho espiral curto
      p.moveTo(-0.85, 0.42);
      p.bezierCurveTo(-0.18, 0.44, 0.58, 0.18, 0.64, -0.32);
      p.bezierCurveTo(0.68, -0.72, 0.14, -0.84, -0.14, -0.52);
      p.bezierCurveTo(-0.32, -0.3, -0.08, -0.06, 0.12, -0.2);
      p.bezierCurveTo(0.02, -0.38, 0.26, -0.5, 0.34, -0.28);
      p.bezierCurveTo(0.4, -0.02, -0.16, 0.24, -0.85, 0.42);
      p.closePath();
      break;
  }
  return p;
}

function criarPathImpactoPose(pose: number): Path2D {
  const p = new Path2D();
  const rng = criarRng(7103 + pose * 911);
  const pontas = 10 + (pose % 2) * 2;
  for (let i = 0; i < pontas * 2; i++) {
    const ehPonta = i % 2 === 0;
    const baseA = (i * Math.PI) / pontas + pose * 0.22;
    const jitterA = (rng() - 0.5) * 0.12;
    const r = ehPonta
      ? lerp(0.66, 1.24, rng()) * (i % 4 === 0 ? 1.15 : 0.88)
      : lerp(0.22, 0.38, rng());
    const x = Math.cos(baseA + jitterA) * r;
    const y = Math.sin(baseA + jitterA) * r;
    if (i === 0) p.moveTo(x, y);
    else p.lineTo(x, y);
  }
  p.closePath();
  return p;
}

function obterBibliotecaPaths(): BibliotecaPathsCel | null {
  if (typeof Path2D === 'undefined') return null;
  if (cachePaths) return cachePaths;
  cachePaths = {
    linguasFogo: Array.from({ length: 6 }, (_, i) => criarPathLinguaPose(i)),
    nuvens: Array.from({ length: 4 }, (_, i) => criarPathNuvemPose(i)),
    estilhacos: Array.from({ length: 4 }, (_, i) => criarPathEstilhacoPose(i)),
    volutas: Array.from({ length: 3 }, (_, i) => criarPathVolutaPose(i)),
    impactos: Array.from({ length: 4 }, (_, i) => criarPathImpactoPose(i))
  };
  return cachePaths;
}

/* ============================================================================
   1. Línguas de fogo recortadas cel-shaded (3–4 tons chapados + erosão)
   ============================================================================ */

export interface OpcoesLinguaFogoCel {
  pose?: number;
  angulo?: number;
  alfa?: number;
  /** 0 = chama intacta; 0..1 = erosão em fragmentos no final da vida. */
  erosao?: number;
  contornoEscuro?: boolean;
}

export function desenharLinguaFogoCel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  largura: number,
  altura: number,
  paleta: PaletaCel4,
  opcoes: OpcoesLinguaFogoCel = {}
): void {
  const lib = obterBibliotecaPaths();
  if (!lib) return;
  const {
    pose = 0,
    angulo = -Math.PI / 2,
    alfa = 1,
    erosao = 0,
    contornoEscuro = true
  } = opcoes;

  const er = limitar(erosao, 0, 1);
  if (alfa <= 0.01 || er >= 0.99 || largura <= 1 || altura <= 1) return;

  const path = lib.linguasFogo[Math.abs(Math.floor(pose)) % lib.linguasFogo.length];
  const escalaEr = 1 - er * 0.55;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angulo + Math.PI / 2);
  ctx.globalAlpha = limitar(alfa, 0, 1);

  if (er > 0.45) {
    // Fase de erosão: a chama se parte em lascas pontiagudas desprendidas subindo
    const f = (er - 0.45) / 0.55;
    const est = lib.estilhacos[Math.abs(Math.floor(pose)) % lib.estilhacos.length];
    const lascas = [
      { ox: -largura * 0.24, oy: -altura * (0.35 + f * 0.55), s: (1 - f) * 0.42, cor: paleta.medio },
      { ox: largura * 0.18, oy: -altura * (0.52 + f * 0.65), s: (1 - f) * 0.34, cor: paleta.claro },
      { ox: -largura * 0.04, oy: -altura * (0.18 + f * 0.38), s: (1 - f) * 0.28, cor: paleta.nucleo }
    ];
    for (const l of lascas) {
      if (l.s <= 0.03) continue;
      ctx.save();
      ctx.translate(l.ox, l.oy);
      ctx.rotate(-Math.PI / 2 + (l.ox > 0 ? 0.2 : -0.2));
      ctx.scale(altura * l.s * 0.42, largura * l.s * 0.5);
      ctx.fillStyle = paleta.escuro;
      ctx.fill(est);
      ctx.scale(0.8, 0.8);
      ctx.fillStyle = l.cor;
      ctx.fill(est);
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  // Tom 4: contorno/sombra externa para leitura nítida em mapa claro e escuro
  if (contornoEscuro) {
    ctx.save();
    ctx.scale(largura * 0.62 * escalaEr, altura * 0.98 * escalaEr);
    ctx.fillStyle = paleta.escuro;
    ctx.fill(path);
    ctx.restore();
  }

  // Tom 3: corpo saturado recortado (laranja/vermelho)
  ctx.save();
  ctx.scale(largura * 0.54 * escalaEr, altura * 0.92 * escalaEr);
  ctx.fillStyle = paleta.medio;
  ctx.fill(path);
  ctx.restore();

  // Tom 2: corpo luminoso interno (amarelo vivo) deslocado levemente para a base
  ctx.save();
  ctx.translate(0, altura * 0.04);
  ctx.scale(largura * 0.36 * escalaEr, altura * 0.66 * escalaEr);
  ctx.fillStyle = paleta.claro;
  ctx.fill(path);
  ctx.restore();

  // Tom 1: núcleo incandescente recortado (creme/branco)
  if (er < 0.35) {
    ctx.save();
    ctx.translate(0, altura * 0.08);
    ctx.scale(largura * 0.2 * (1 - er), altura * 0.38 * (1 - er));
    ctx.fillStyle = paleta.nucleo;
    ctx.fill(path);
    ctx.restore();
  }

  ctx.restore();
}

/* ============================================================================
   2. Nuvens de fumaça cel-shaded em 2–3 tons com rim light recortado
   ============================================================================ */

export interface OpcoesNuvemCel {
  pose?: number;
  rotacao?: number;
  /** Direção do ponto luminoso (ex.: centro da explosão) em coords do canvas. */
  luzX?: number;
  luzY?: number;
  /** Intensidade do rim light (0..1). */
  forcaRim?: number;
  alfa?: number;
  /** 0 = cheia; 0..1 = encolhe e eroda em tufos menores. */
  erosao?: number;
  cfgCel?: ConfigCel;
}

export function desenharNuvemCel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  raio: number,
  paleta: PaletaCel4,
  opcoes: OpcoesNuvemCel = {}
): void {
  const lib = obterBibliotecaPaths();
  if (!lib) return;
  const {
    pose = 0,
    rotacao = 0,
    luzX = x,
    luzY = y - 20,
    forcaRim = 0.95,
    alfa = 1,
    erosao = 0,
    cfgCel = CONFIG_CEL.alta
  } = opcoes;

  const er = limitar(erosao, 0, 1);
  const rEf = raio * (1 - er * 0.62);
  if (rEf <= 1.2 || alfa <= 0.01 || er >= 0.98) return;

  const path = lib.nuvens[Math.abs(Math.floor(pose)) % lib.nuvens.length];
  const angLuz = Math.atan2(luzY - y, luzX - x) - rotacao;
  const lx = Math.cos(angLuz);
  const ly = Math.sin(angLuz);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotacao);
  ctx.scale(rEf, rEf);
  ctx.globalAlpha = limitar(alfa, 0, 1);

  // Tom 1 (base sombra densa)
  ctx.fillStyle = paleta.fumacaEscura;
  ctx.fill(path);

  // Recorte interno para meio-tom e rim light chapados (zero blur)
  ctx.clip(path);

  // Tom 2 (meio-tom deslocado em direção à luz)
  ctx.save();
  ctx.translate(lx * 0.24, ly * 0.24);
  ctx.scale(0.96, 0.96);
  ctx.fillStyle = paleta.fumacaMedia;
  ctx.fill(path);
  ctx.restore();

  // Tom 3 (rim light recortado voltado para a fonte luminosa — só média/alta)
  if (cfgCel.tonsFumaca >= 3 && cfgCel.rimLight && forcaRim > 0.05) {
    ctx.save();
    ctx.globalAlpha = limitar(alfa * forcaRim, 0, 1);
    // Desenha crescente recortada na borda iluminada: preenche com cor de rim e recorta interior
    ctx.fillStyle = paleta.fumacaLuz;
    ctx.fill(path);
    ctx.translate(-lx * 0.22, -ly * 0.22);
    ctx.scale(0.95, 0.95);
    ctx.fillStyle = paleta.fumacaMedia;
    ctx.fill(path);
    ctx.translate(-lx * 0.22, -ly * 0.22);
    ctx.fillStyle = paleta.fumacaEscura;
    ctx.fill(path);
    ctx.restore();
  }

  ctx.restore();
}

/* ============================================================================
   3. Estilhaços pontiagudos cel-shaded
   ============================================================================ */

export function desenharEstilhacoCel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tamanho: number,
  angulo: number,
  paleta: PaletaCel4,
  opcoes: { pose?: number; alfa?: number; corPrincipal?: string; corSombra?: string } = {}
): void {
  const lib = obterBibliotecaPaths();
  if (!lib || tamanho <= 0.8) return;
  const { pose = 0, alfa = 1, corPrincipal = paleta.claro, corSombra = paleta.escuro } = opcoes;
  if (alfa <= 0.01) return;

  const path = lib.estilhacos[Math.abs(Math.floor(pose)) % lib.estilhacos.length];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angulo);
  ctx.globalAlpha = limitar(alfa, 0, 1);

  ctx.scale(tamanho, tamanho);
  ctx.fillStyle = corSombra;
  ctx.fill(path);

  ctx.translate(0.06, -0.06);
  ctx.scale(0.78, 0.72);
  ctx.fillStyle = corPrincipal;
  ctx.fill(path);

  ctx.translate(0.14, 0);
  ctx.scale(0.45, 0.42);
  ctx.fillStyle = paleta.nucleo;
  ctx.fill(path);

  ctx.restore();
}

/* ============================================================================
   4. Volutas estilizadas (fumaça/energia enrolada)
   ============================================================================ */

export function desenharVolutaCel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tamanho: number,
  angulo: number,
  corCorpo: string,
  corRim: string,
  opcoes: { pose?: number; espelhar?: boolean; alfa?: number } = {}
): void {
  const lib = obterBibliotecaPaths();
  if (!lib || tamanho <= 1) return;
  const { pose = 0, espelhar = false, alfa = 1 } = opcoes;
  if (alfa <= 0.01) return;

  const path = lib.volutas[Math.abs(Math.floor(pose)) % lib.volutas.length];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angulo);
  ctx.scale(tamanho, espelhar ? -tamanho : tamanho);
  ctx.globalAlpha = limitar(alfa, 0, 1);

  ctx.fillStyle = corCorpo;
  ctx.fill(path);

  ctx.translate(0.04, -0.05);
  ctx.scale(0.76, 0.76);
  ctx.fillStyle = corRim;
  ctx.fill(path);

  ctx.restore();
}

/* ============================================================================
   5. Impacto pontiagudo cel-shaded (starburst assimétrico ref-2 / ref-5)
   ============================================================================ */

export function desenharImpactoPontiagudoCel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  raio: number,
  paleta: PaletaCel4,
  opcoes: {
    pose?: number;
    rotacao?: number;
    escalaX?: number;
    escalaY?: number;
    alfa?: number;
    corExterna?: string;
  } = {}
): void {
  const lib = obterBibliotecaPaths();
  if (!lib || raio <= 1) return;
  const {
    pose = 0,
    rotacao = 0,
    escalaX = 1,
    escalaY = 1,
    alfa = 1,
    corExterna = paleta.escuro
  } = opcoes;
  if (alfa <= 0.01) return;

  const path = lib.impactos[Math.abs(Math.floor(pose)) % lib.impactos.length];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotacao);
  ctx.scale(raio * escalaX, raio * escalaY);
  ctx.globalAlpha = limitar(alfa, 0, 1);

  ctx.fillStyle = corExterna;
  ctx.fill(path);

  ctx.scale(0.86, 0.86);
  ctx.fillStyle = paleta.medio;
  ctx.fill(path);

  ctx.rotate(0.14);
  ctx.scale(0.74, 0.74);
  ctx.fillStyle = paleta.claro;
  ctx.fill(path);

  ctx.scale(0.55, 0.55);
  ctx.fillStyle = paleta.nucleo;
  ctx.fill(path);

  ctx.restore();
}

/* ============================================================================
   6. Anéis de choque em perspectiva (vista 3/4 de mapa ou eixo de feixe)
   Suporta desenhar apenas a metade 'tras' ou 'frente' para oclusão 3D real!
   ============================================================================ */

export interface OpcoesAnelPerspectivaCel {
  /** Achatamento vertical/transversal (ex.: 0.56 no chão 3/4, 0.34 num feixe). */
  escalaY?: number;
  /** Rotação do eixo da elipse em radianos. */
  rotacao?: number;
  /** Espessura máxima na borda mais próxima (frente). */
  espessura?: number;
  /** Desenha tudo, só metade traseira (PI..2PI) ou só metade frontal (0..PI). */
  metade?: 'completo' | 'tras' | 'frente';
  corExterna?: string;
  corPrincipal: string;
  corBrilho?: string;
  alfa?: number;
  /** 0 = anel íntegro; 0..1 = quebra em segmentos erodidos. */
  erosao?: number;
  /** Semente/pose de flipbook para quebras estáveis. */
  pose?: number;
}

export function desenharAnelPerspectivaCel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  raio: number,
  opcoes: OpcoesAnelPerspectivaCel
): void {
  const {
    escalaY = 0.56,
    rotacao = 0,
    espessura = 10,
    metade = 'completo',
    corExterna,
    corPrincipal,
    corBrilho,
    alfa = 1,
    erosao = 0,
    pose = 0
  } = opcoes;

  const er = limitar(erosao, 0, 1);
  if (raio <= 2 || espessura <= 0.4 || alfa <= 0.01 || er >= 0.98) return;

  const aIni = metade === 'tras' ? Math.PI : 0;
  const aFim = metade === 'frente' ? Math.PI : Math.PI * 2;
  const segsTotais = metade === 'completo' ? 32 : 18;

  // Constrói fita elíptica com espessura em perspectiva (mais grossa na frente, mais fina atrás)
  const desenharArcoCunha = (
    ang0: number,
    ang1: number,
    espBase: number,
    cor: string,
    offsetRadial = 0
  ) => {
    const passos = Math.max(4, Math.round(((ang1 - ang0) / (Math.PI * 2)) * segsTotais));
    const ext: Ponto[] = [];
    const inn: Ponto[] = [];
    for (let i = 0; i <= passos; i++) {
      const f = i / passos;
      const a = lerp(ang0, ang1, f);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // Fator de profundidade: sa = +1 (frente mais grossa), sa = -1 (trás mais fina)
      const prof = 0.62 + 0.55 * ((sa + 1) * 0.5);
      // Afila nas pontas quando quebrado por erosão
      const ponta = er > 0.08 ? Math.sin(f * Math.PI) : 1;
      const w = espBase * prof * (0.28 + 0.72 * ponta);
      const rExt = raio + offsetRadial + w * 0.5;
      const rInt = Math.max(0.5, raio + offsetRadial - w * 0.5);
      ext.push({ x: ca * rExt, y: sa * rExt * escalaY });
      inn.push({ x: ca * rInt, y: sa * rInt * escalaY });
    }
    ctx.beginPath();
    ctx.moveTo(ext[0].x, ext[0].y);
    for (let i = 1; i < ext.length; i++) ctx.lineTo(ext[i].x, ext[i].y);
    for (let i = inn.length - 1; i >= 0; i--) ctx.lineTo(inn[i].x, inn[i].y);
    ctx.closePath();
    ctx.fillStyle = cor;
    ctx.fill();
  };

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotacao);
  ctx.globalAlpha = limitar(alfa, 0, 1);

  // Segmentação por erosão no fim da vida
  const trechos: Array<[number, number]> = [];
  if (er <= 0.12) {
    trechos.push([aIni, aFim]);
  } else {
    const pedacos = metade === 'completo' ? 6 : 3;
    const passo = (aFim - aIni) / pedacos;
    const gap = passo * limitar((er - 0.12) * 0.88, 0.08, 0.78);
    const shift = (pose % 5) * 0.08;
    for (let k = 0; k < pedacos; k++) {
      const t0 = aIni + k * passo + gap * 0.5 + shift * 0.25;
      const t1 = aIni + (k + 1) * passo - gap * 0.5 + shift * 0.25;
      if (t1 - t0 > 0.06) {
        trechos.push([limitar(t0, aIni, aFim), limitar(t1, aIni, aFim)]);
      }
    }
  }

  for (const [t0, t1] of trechos) {
    if (t1 - t0 <= 0.04) continue;
    if (corExterna) {
      desenharArcoCunha(t0, t1, espessura * (1 - er * 0.4) + 3.2, corExterna, 0);
    }
    desenharArcoCunha(t0, t1, espessura * (1 - er * 0.45), corPrincipal, 0);
    if (corBrilho) {
      desenharArcoCunha(t0, t1, Math.max(1.2, espessura * 0.34 * (1 - er * 0.5)), corBrilho, -espessura * 0.14);
    }
  }

  ctx.restore();
}

/* ============================================================================
   7. Fitas de espessura variável cel-shaded (ref-3 vórtice / ref-4 espirais)
   Constrói polígono fechado ao longo de qualquer curva com rim recortado.
   ============================================================================ */

export interface OpcoesFitaVariavelCel {
  /** Largura máxima no ponto mais espesso da fita. */
  larguraMax: number;
  /** Perfil de largura ao longo de f in [0..1] (padrão: gota/chicote afilada). */
  perfil?: (f: number) => number;
  corCorpo: string;
  corContorno?: string;
  corRim?: string;
  /** Lado do rim light (+1 ou -1). */
  ladoRim?: 1 | -1;
  alfa?: number;
  /** 0..1 quebra a fita em fragmentos erodidos. */
  erosao?: number;
}

export function desenharFitaVariavelCel(
  ctx: CanvasRenderingContext2D,
  pontos: Ponto[],
  opcoes: OpcoesFitaVariavelCel
): void {
  if (pontos.length < 2) return;
  const {
    larguraMax,
    perfil = (f: number) => Math.sin(Math.pow(f, 0.72) * Math.PI),
    corCorpo,
    corContorno,
    corRim,
    ladoRim = 1,
    alfa = 1,
    erosao = 0
  } = opcoes;

  const er = limitar(erosao, 0, 1);
  if (larguraMax <= 0.4 || alfa <= 0.01 || er >= 0.98) return;

  const desenharTrecho = (seg: Ponto[], fIni: number, fFim: number) => {
    if (seg.length < 2) return;
    const esq: Ponto[] = [];
    const dir: Ponto[] = [];
    const rimEsq: Ponto[] = [];
    const rimDir: Ponto[] = [];

    for (let i = 0; i < seg.length; i++) {
      const fLocal = i / (seg.length - 1);
      const fGlobal = lerp(fIni, fFim, fLocal);
      const prev = seg[Math.max(0, i - 1)];
      const next = seg[Math.min(seg.length - 1, i + 1)];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const d = Math.hypot(dx, dy) || 1;
      const nx = -dy / d;
      const ny = dx / d;

      const pontaTrecho = er > 0.1 ? Math.sin(fLocal * Math.PI) : 1;
      const w = Math.max(0.2, larguraMax * perfil(fGlobal) * (1 - er * 0.55) * (0.25 + 0.75 * pontaTrecho) * 0.5);
      esq.push({ x: seg[i].x + nx * w, y: seg[i].y + ny * w });
      dir.push({ x: seg[i].x - nx * w, y: seg[i].y - ny * w });

      if (corRim) {
        const s = ladoRim;
        rimEsq.push({ x: seg[i].x + nx * s * w, y: seg[i].y + ny * s * w });
        rimDir.push({ x: seg[i].x + nx * s * w * 0.42, y: seg[i].y + ny * s * w * 0.42 });
      }
    }

    ctx.beginPath();
    ctx.moveTo(esq[0].x, esq[0].y);
    for (let i = 1; i < esq.length; i++) ctx.lineTo(esq[i].x, esq[i].y);
    for (let i = dir.length - 1; i >= 0; i--) ctx.lineTo(dir[i].x, dir[i].y);
    ctx.closePath();

    ctx.fillStyle = corCorpo;
    ctx.fill();

    if (corContorno) {
      ctx.strokeStyle = corContorno;
      ctx.lineWidth = Math.max(1.2, larguraMax * 0.14);
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    if (corRim && rimEsq.length >= 2) {
      ctx.beginPath();
      ctx.moveTo(rimEsq[0].x, rimEsq[0].y);
      for (let i = 1; i < rimEsq.length; i++) ctx.lineTo(rimEsq[i].x, rimEsq[i].y);
      for (let i = rimDir.length - 1; i >= 0; i--) ctx.lineTo(rimDir[i].x, rimDir[i].y);
      ctx.closePath();
      ctx.fillStyle = corRim;
      ctx.fill();
    }
  };

  ctx.save();
  ctx.globalAlpha = limitar(alfa, 0, 1);

  if (er <= 0.14 || pontos.length < 6) {
    desenharTrecho(pontos, 0, 1);
  } else {
    // Quebra a fita em 3 fragmentos erodidos ao longo do comprimento
    const blocos = 3;
    const tamBloco = Math.floor(pontos.length / blocos);
    const corte = Math.floor(tamBloco * limitar((er - 0.14) * 0.72, 0.1, 0.7));
    for (let b = 0; b < blocos; b++) {
      const i0 = b * tamBloco + Math.floor(corte * 0.5);
      const i1 = Math.min(pontos.length - 1, (b + 1) * tamBloco - Math.floor(corte * 0.5));
      if (i1 - i0 >= 2) {
        desenharTrecho(
          pontos.slice(i0, i1 + 1),
          i0 / (pontos.length - 1),
          i1 / (pontos.length - 1)
        );
      }
    }
  }

  ctx.restore();
}

/* ============================================================================
   8. Base de contato no chão (adaptação para vista de cima / 3/4 do mapa)
   Garante ancoragem física e contraste tanto em mapa escuro quanto claro!
   ============================================================================ */

export interface OpcoesBaseContatoChao {
  /** Achatamento 3/4 da perspectiva do mapa (padrão 0.56). */
  escalaY?: number;
  corSombra?: string;
  corBorda?: string;
  corNucleo?: string;
  alfa?: number;
  /** Adiciona rachaduras/entalhes cel-shaded no piso ao redor do contato. */
  rachaduras?: boolean;
  semente?: number;
}

export function desenharBaseContatoChao(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  raio: number,
  opcoes: OpcoesBaseContatoChao = {}
): void {
  const {
    escalaY = 0.56,
    corSombra = '#120a14',
    corBorda,
    corNucleo,
    alfa = 0.7,
    rachaduras = false,
    semente = 17
  } = opcoes;

  if (raio <= 2 || alfa <= 0.01) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = limitar(alfa, 0, 1);

  // Sombra suave pré-renderizada no contato para ancorar sem poluir
  desenharSpriteFumaca(ctx, 0, 0, raio * 1.12, raio * escalaY * 1.12, corSombra, 0.62);

  // Elipse cel-shaded chapada de contato no solo (dá peso no mapa claro e escuro)
  ctx.fillStyle = comAlfa(corSombra, 0.78);
  ctx.beginPath();
  ctx.ellipse(0, 0, raio * 0.78, raio * escalaY * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();

  if (corBorda) {
    ctx.strokeStyle = corBorda;
    ctx.lineWidth = Math.max(1.5, raio * 0.045);
    ctx.beginPath();
    ctx.ellipse(0, 0, raio * 0.82, raio * escalaY * 0.82, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (corNucleo) {
    ctx.fillStyle = corNucleo;
    ctx.beginPath();
    ctx.ellipse(0, 0, raio * 0.34, raio * escalaY * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (rachaduras) {
    const rng = criarRng(semente);
    const qtd = 7;
    ctx.strokeStyle = corSombra;
    ctx.lineCap = 'round';
    for (let i = 0; i < qtd; i++) {
      const a = (i * Math.PI * 2) / qtd + (rng() - 0.5) * 0.35;
      const r0 = raio * 0.32;
      const r1 = raio * lerp(0.72, 1.06, rng());
      const am = a + (rng() - 0.5) * 0.25;
      const rm = lerp(r0, r1, 0.55);
      ctx.lineWidth = lerp(1.6, 3.1, rng());
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0 * escalaY);
      ctx.lineTo(Math.cos(am) * rm, Math.sin(am) * rm * escalaY);
      ctx.lineTo(Math.cos(a + 0.08) * r1, Math.sin(a + 0.08) * r1 * escalaY);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/* ============================================================================
   9. Sistema de partículas & erosão em fragmentos cel-shaded
   Movimento fluido a 60 fps + poses/formas recortadas a ~15–18 fps
   ============================================================================ */

export type TipoFragmentoCel =
  | 'brasa-cel'
  | 'fagulha-cel'
  | 'estilhaco-cel'
  | 'floco-chama'
  | 'nuvem-cel'
  | 'voluta-cel'
  | 'po-cel';

export interface FragmentoCel {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ax?: number;
  ay?: number;
  atrito?: number;
  vida: number;
  vidaMax: number;
  tamanho: number;
  tamanhoFim?: number;
  rot: number;
  vRot?: number;
  pose: number;
  paleta: PaletaCel4;
  tipo: TipoFragmentoCel;
  corOverride?: string;
  /** Origem da luz para rim light de nuvens cel. */
  luzX?: number;
  luzY?: number;
  /** Se true, entra na camada 'lighter' (apenas núcleo/fagulhas). */
  aditivo?: boolean;
}

export function emitirFragmentosErosao(
  lista: FragmentoCel[],
  x: number,
  y: number,
  qtd: number,
  tipo: TipoFragmentoCel,
  paleta: PaletaCel4,
  opcoes: {
    velMin?: number;
    velMax?: number;
    angMin?: number;
    angMax?: number;
    raioSpawn?: number;
    tamMin?: number;
    tamMax?: number;
    vidaMin?: number;
    vidaMax?: number;
    ay?: number;
    atrito?: number;
    luzX?: number;
    luzY?: number;
    aditivo?: boolean;
    corOverride?: string;
  } = {}
): void {
  const {
    velMin = 35,
    velMax = 160,
    angMin = 0,
    angMax = Math.PI * 2,
    raioSpawn = 10,
    tamMin = 4,
    tamMax = 12,
    vidaMin = 0.25,
    vidaMax = 0.65,
    ay = 0,
    atrito = 0.94,
    luzX = x,
    luzY = y,
    aditivo = tipo === 'fagulha-cel' || tipo === 'brasa-cel',
    corOverride
  } = opcoes;

  for (let i = 0; i < qtd; i++) {
    const a = lerp(angMin, angMax, Math.random());
    const v = lerp(velMin, velMax, Math.random());
    const d = Math.random() * raioSpawn;
    lista.push({
      x: x + Math.cos(a) * d,
      y: y + Math.sin(a) * d,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      ay,
      atrito,
      vida: 0,
      vidaMax: lerp(vidaMin, vidaMax, Math.random()),
      tamanho: lerp(tamMin, tamMax, Math.random()),
      rot: a,
      vRot: (Math.random() - 0.5) * 6.5,
      pose: Math.floor(Math.random() * 6),
      paleta,
      tipo,
      luzX,
      luzY,
      aditivo,
      corOverride
    });
  }
}

export function atualizarFragmentosCel(lista: FragmentoCel[], dt: number): void {
  for (let i = lista.length - 1; i >= 0; i--) {
    const f = lista[i];
    f.vida += dt;
    if (f.vida >= f.vidaMax) {
      lista.splice(i, 1);
      continue;
    }
    if (f.ax) f.vx += f.ax * dt;
    if (f.ay) f.vy += f.ay * dt;
    if (f.atrito) {
      const k = Math.pow(f.atrito, dt * 60);
      f.vx *= k;
      f.vy *= k;
    }
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (f.vRot) f.rot += f.vRot * dt;
  }
}

/**
 * Desenha os fragmentos filtrando por camada:
 * - `camadaAditiva = false` → corpo cel-shaded ('source-over')
 * - `camadaAditiva = true`  → topo 'lighter' (apenas fagulhas e brasas incandescentes)
 */
export function desenharFragmentosCel(
  ctx: CanvasRenderingContext2D,
  lista: FragmentoCel[],
  flip: EstadoFlipbook,
  cfgCel: ConfigCel,
  camadaAditiva: boolean
): void {
  for (let i = 0; i < lista.length; i++) {
    const f = lista[i];
    if (Boolean(f.aditivo) !== camadaAditiva) continue;

    const t = limitar(f.vida / f.vidaMax, 0, 1);
    // Erosão cel-shaded: mantém opacidade nítida e encolhe bruscamente no terço final
    const escalaVida = t < 0.1 ? lerp(0.55, 1, t / 0.1) : t < 0.65 ? 1 : Math.pow(1 - (t - 0.65) / 0.35, 1.4);
    const alfa = t < 0.82 ? 1 : Math.max(0, 1 - (t - 0.82) / 0.18);
    const tam = (f.tamanhoFim !== undefined ? lerp(f.tamanho, f.tamanhoFim, t) : f.tamanho) * escalaVida;
    if (tam <= 0.45 || alfa <= 0.02) continue;

    // Poses em cadência de flipbook (~15–18 fps) enquanto posição flui a 60 fps
    const poseAtual = f.pose + Math.floor(flip.quadro / 2);

    switch (f.tipo) {
      case 'nuvem-cel': {
        desenharNuvemCel(ctx, f.x, f.y, tam, f.paleta, {
          pose: poseAtual,
          rotacao: Math.round(f.rot * 6) / 6,
          luzX: f.luzX ?? f.x,
          luzY: f.luzY ?? f.y,
          forcaRim: Math.max(0, 1 - t * 1.1),
          alfa,
          erosao: Math.max(0, (t - 0.52) / 0.48),
          cfgCel
        });
        break;
      }
      case 'floco-chama': {
        const angVel = Math.atan2(f.vy, f.vx);
        desenharLinguaFogoCel(ctx, f.x, f.y, tam * 0.9, tam * 1.85, f.paleta, {
          pose: poseAtual,
          angulo: angVel,
          alfa,
          erosao: Math.max(0, (t - 0.45) / 0.55)
        });
        break;
      }
      case 'voluta-cel': {
        desenharVolutaCel(
          ctx,
          f.x,
          f.y,
          tam,
          f.rot,
          f.corOverride ?? f.paleta.fumacaEscura,
          f.paleta.fumacaLuz,
          { pose: poseAtual, espelhar: f.pose % 2 === 0, alfa }
        );
        break;
      }
      case 'estilhaco-cel': {
        desenharEstilhacoCel(ctx, f.x, f.y, tam, f.rot, f.paleta, {
          pose: f.pose,
          alfa,
          corPrincipal: f.corOverride ?? f.paleta.claro,
          corSombra: f.paleta.escuro
        });
        break;
      }
      case 'po-cel': {
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        ctx.globalAlpha = alfa;
        ctx.fillStyle = f.paleta.fumacaEscura;
        ctx.beginPath();
        ctx.moveTo(tam, 0);
        ctx.lineTo(0, -tam * 0.75);
        ctx.lineTo(-tam * 0.85, 0.1 * tam);
        ctx.lineTo(0.1 * tam, tam * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = f.corOverride ?? f.paleta.fumacaMedia;
        ctx.fillRect(-tam * 0.4, -tam * 0.35, tam * 0.8, tam * 0.5);
        ctx.restore();
        break;
      }
      case 'brasa-cel': {
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(Math.atan2(f.vy, f.vx));
        ctx.globalAlpha = alfa;
        ctx.fillStyle = f.corOverride ?? f.paleta.claro;
        ctx.beginPath();
        ctx.moveTo(tam * 1.9, 0);
        ctx.lineTo(0, -tam * 0.65);
        ctx.lineTo(-tam * 1.5, 0);
        ctx.lineTo(0, tam * 0.65);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = f.paleta.nucleo;
        ctx.fillRect(-tam * 0.5, -tam * 0.25, tam * 1.2, tam * 0.5);
        ctx.restore();
        break;
      }
      case 'fagulha-cel': {
        const ang = Math.atan2(f.vy, f.vx);
        const comp = Math.max(tam * 2.6, Math.hypot(f.vx, f.vy) * 0.048);
        ctx.save();
        ctx.globalAlpha = alfa;
        ctx.translate(f.x, f.y);
        ctx.rotate(ang);
        ctx.fillStyle = f.corOverride ?? f.paleta.claro;
        ctx.beginPath();
        ctx.moveTo(tam * 0.8, 0);
        ctx.lineTo(-comp * 0.35, -tam * 0.5);
        ctx.lineTo(-comp, 0);
        ctx.lineTo(-comp * 0.35, tam * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = f.paleta.nucleo;
        ctx.beginPath();
        ctx.moveTo(tam * 0.6, 0);
        ctx.lineTo(-comp * 0.55, -tam * 0.2);
        ctx.lineTo(-comp * 0.55, tam * 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        break;
      }
    }
  }
}
