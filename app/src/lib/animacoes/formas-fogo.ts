import {
  obterConfigQualidade,
  type ConfigQualidade,
  type PaletaCel4,
  type QualidadeAnimacao
} from './elementos';
import { comAlfa, lerp, limitar, type Ponto } from './motor-canvas';

/* ============================================================================
   Linguagem de Fogo Contínuo (v3 — Silhueta Única)
   Baseada nas referências:
   - fogo-1-chama-brilho.png (chama sinuosa + brilho suave ao redor)
   - fogo-2-chama-camadas.png (UMA massa grande com laranja/amarelo/miolo e
     recortes orgânicos esculpidos DENTRO da silhueta + poucas gotas soltas)
   - fogo-3-folha-de-estilos.png (bola, coluna/espiral, anel, rastro, explosão,
     cortina/queda, jato + amarelo destacando forma e direção do fluxo)

   Princípios:
   - Silhueta ÚNICA e contínua por arquétipo (zero mini-chamas sobrepostas)
   - Tons internos (laranja, amarelo, miolo) e fluxo clipados DENTRO do path
     principal (com recortes internos via evenodd)
   - Morph contínuo a ~60 fps (ondas harmônicas suaves, zero trocas bruscas)
   - Zero shadowBlur / ctx.filter no loop (brilho suave pré-renderizado offscreen)
   - Qualidade alta / media / baixa preservando a silhueta orgânica do fogo
   ============================================================================ */

export interface PaletaFogoContinuo {
  /** Borda sutil profunda (contraste em mapa claro e profundidade em mapa escuro). */
  borda: string;
  /** Massa externa saturada (vermelho-laranja vivo). */
  externo: string;
  /** Meio-tom luminoso (laranja dourado). */
  medio: string;
  /** Destaque principal e linhas de fluxo (amarelo vivo — ref 3). */
  destaque: string;
  /** Miolo incandescente (amarelo-creme quente). */
  miolo: string;
  /** Cor do halo de brilho suave pré-renderizado (ref 1). */
  brilho: string;
  /** Fumaça quente associada (3 tons). */
  fumacaEscura: string;
  fumacaMedia: string;
  fumacaLuz: string;
}

export const PALETA_FOGO_PADRAO: PaletaFogoContinuo = {
  borda: '#8c1d0b',
  externo: '#e85116',
  medio: '#ff8e1e',
  destaque: '#ffdf4a',
  miolo: '#fff8c4',
  brilho: '#ff7a1c',
  fumacaEscura: '#231921',
  fumacaMedia: '#4c3840',
  fumacaLuz: '#ff964f'
};

/** Variante mais vulcânica/magma (ex.: Lança Ígnea de Aleph, Terremoto/Magma). */
export const PALETA_FOGO_MAGMA: PaletaFogoContinuo = {
  borda: '#69120c',
  externo: '#db3c12',
  medio: '#ff7b1a',
  destaque: '#ffd640',
  miolo: '#fff5b8',
  brilho: '#ff6414',
  fumacaEscura: '#21151a',
  fumacaMedia: '#4a3136',
  fumacaLuz: '#ff8c42'
};

/** Variante solar/dourada (pronta para Cólera de Azgher). */
export const PALETA_FOGO_SOLAR: PaletaFogoContinuo = {
  borda: '#963b06',
  externo: '#f06e14',
  medio: '#ffa924',
  destaque: '#ffeb6b',
  miolo: '#ffffe0',
  brilho: '#ffae2b',
  fumacaEscura: '#332418',
  fumacaMedia: '#6e4e2e',
  fumacaLuz: '#ffe285'
};

/** Deriva uma paleta de fogo contínuo a partir de qualquer PaletaCel4. */
export function criarPaletaFogo(pal: PaletaCel4): PaletaFogoContinuo {
  return {
    borda: pal.escuro,
    externo: pal.medio,
    medio: pal.fumacaLuz,
    destaque: pal.claro,
    miolo: pal.nucleo,
    brilho: pal.medio,
    fumacaEscura: pal.fumacaEscura,
    fumacaMedia: pal.fumacaMedia,
    fumacaLuz: pal.fumacaLuz
  };
}

export interface ConfigFogo {
  base: ConfigQualidade;
  nivel: QualidadeAnimacao;
  /** Ativa sprite offscreen de brilho suave (ref 1) — desligado na baixa. */
  brilhoSuave: boolean;
  /** Ativa recortes/buracos internos via evenodd. */
  recortesInternos: boolean;
  /** Quantidade de linhas de fluxo amarelas por forma. */
  fatorFluxo: number;
  /** Quantidade de gotas/lascas desprendidas e partículas. */
  fatorGotas: number;
  /** Subdivisões das curvas orgânicas (mais leves na baixa). */
  passosCurva: number;
}

export const CONFIG_FOGO: Record<QualidadeAnimacao, ConfigFogo> = {
  alta: {
    base: obterConfigQualidade('alta'),
    nivel: 'alta',
    brilhoSuave: true,
    recortesInternos: true,
    fatorFluxo: 1.0,
    fatorGotas: 1.0,
    passosCurva: 16
  },
  media: {
    base: obterConfigQualidade('media'),
    nivel: 'media',
    brilhoSuave: true,
    recortesInternos: true,
    fatorFluxo: 0.65,
    fatorGotas: 0.6,
    passosCurva: 12
  },
  baixa: {
    base: obterConfigQualidade('baixa'),
    nivel: 'baixa',
    brilhoSuave: false,
    recortesInternos: false,
    fatorFluxo: 0.4,
    fatorGotas: 0.32,
    passosCurva: 9
  }
};

export function obterConfigFogo(qualidade: QualidadeAnimacao = 'alta'): ConfigFogo {
  return CONFIG_FOGO[qualidade] ?? CONFIG_FOGO.alta;
}

export function escalarQtdFogo(base: number, cfg: ConfigFogo, minimo = 2): number {
  return Math.max(minimo, Math.round(base * cfg.fatorGotas));
}

/* ============================================================================
   Brilho suave pré-renderizado em canvas offscreen (ref 1 · zero shadowBlur)
   ============================================================================ */

const cacheBrilhoFogo = new Map<string, HTMLCanvasElement>();

export function obterSpriteBrilhoFogo(
  corBrilho: string,
  corMiolo = '#fff8c4'
): HTMLCanvasElement | null {
  const chave = `${corBrilho}|${corMiolo}`;
  const cached = cacheBrilhoFogo.get(chave);
  if (cached) return cached;

  if (typeof document === 'undefined') return null;
  const tam = 128;
  const c = document.createElement('canvas');
  c.width = tam;
  c.height = tam;
  const g = c.getContext('2d');
  if (!g) return null;

  const meio = tam / 2;
  const grad = g.createRadialGradient(meio, meio, 0, meio, meio, meio);
  grad.addColorStop(0, comAlfa(corMiolo, 0.85));
  grad.addColorStop(0.22, comAlfa(corBrilho, 0.62));
  grad.addColorStop(0.54, comAlfa(corBrilho, 0.22));
  grad.addColorStop(0.8, comAlfa(corBrilho, 0.06));
  grad.addColorStop(1, 'rgba(0,0,0,0)');

  g.fillStyle = grad;
  g.fillRect(0, 0, tam, tam);

  if (cacheBrilhoFogo.size > 32) {
    const first = cacheBrilhoFogo.keys().next().value;
    if (first) cacheBrilhoFogo.delete(first);
  }
  cacheBrilhoFogo.set(chave, c);
  return c;
}

/**
 * Desenha um halo quente suave pré-renderizado (ref 1).
 * Respeita qualidade: desligado automaticamente em `baixa`.
 */
export function desenharBrilhoFogoSuave(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  raioX: number,
  raioY: number,
  alfa: number,
  paleta: PaletaFogoContinuo = PALETA_FOGO_PADRAO,
  cfg: ConfigFogo = CONFIG_FOGO.alta,
  rotacao = 0
): void {
  if (!cfg.brilhoSuave || raioX <= 1 || raioY <= 1 || alfa <= 0.01) return;
  const sprite = obterSpriteBrilhoFogo(paleta.brilho, paleta.miolo);
  if (!sprite) return;

  ctx.save();
  ctx.translate(x, y);
  if (rotacao) ctx.rotate(rotacao);
  ctx.globalAlpha = limitar(alfa, 0, 1);
  ctx.drawImage(sprite, -raioX, -raioY, raioX * 2, raioY * 2);
  ctx.restore();
}

/* ============================================================================
   Primitivas geométricas suaves (Catmull-Rom com suporte a pontas + recortes)
   ============================================================================ */

interface VerticeOrganico {
  x: number;
  y: number;
  /** Se true, reduz a tensão para formar ponta/gancho afiado de chama. */
  ponta?: boolean;
}

/** Adiciona um contorno fechado suave ao path atual (sem chamar beginPath). */
function adicionarContornoSuave(
  ctx: CanvasRenderingContext2D,
  pts: VerticeOrganico[]
): void {
  const n = pts.length;
  if (n < 3) return;
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const t1 = p1.ponta ? 0.05 : 0.22;
    const t2 = p2.ponta ? 0.05 : 0.22;
    const c1x = p1.x + (p2.x - p0.x) * t1;
    const c1y = p1.y + (p2.y - p0.y) * t1;
    const c2x = p2.x - (p3.x - p1.x) * t2;
    const c2y = p2.y - (p3.y - p1.y) * t2;
    ctx.bezierCurveTo(c1x, c1y, c2x, c2y, p2.x, p2.y);
  }
  ctx.closePath();
}

/** Adiciona um recorte interno orgânico (gota curvada) ao path atual para fill/clip('evenodd'). */
function adicionarRecorteGota(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  ang: number,
  curvatura = 0.25
): void {
  if (rx <= 0.6 || ry <= 0.6) return;
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const rot = (lx: number, ly: number): VerticeOrganico => ({
    x: cx + lx * ca - ly * sa,
    y: cy + lx * sa + ly * ca
  });
  const pts: VerticeOrganico[] = [
    { ...rot(0, -ry * 1.15), ponta: true },
    rot(rx * 0.92 + curvatura * rx, -ry * 0.15),
    rot(rx * 0.62, ry * 0.86),
    { ...rot(-curvatura * rx * 0.4, ry * 0.96), ponta: false },
    rot(-rx * 0.82 + curvatura * rx * 0.5, ry * 0.2),
    rot(-rx * 0.58 + curvatura * rx, -ry * 0.48)
  ];
  adicionarContornoSuave(ctx, pts);
}

/**
 * Desenha uma linha de fluxo afilada nas duas pontas seguindo uma curva suave
 * ("amarelo para o destaque, seguir a forma original e mostrar a direção do fluxo").
 */
export function desenharLinhaFluxoFogo(
  ctx: CanvasRenderingContext2D,
  pontos: Ponto[],
  larguraMax: number,
  cor: string,
  alfa = 1,
  pico = 0.36
): void {
  const n = pontos.length;
  if (n < 2 || larguraMax <= 0.35 || alfa <= 0.01) return;

  const esq: Ponto[] = [];
  const dir: Ponto[] = [];

  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    const prev = pontos[Math.max(0, i - 1)];
    const next = pontos[Math.min(n - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = -dy / d;
    const ny = dx / d;

    const env =
      f < pico
        ? Math.sin((f / Math.max(0.05, pico)) * (Math.PI / 2))
        : Math.pow(Math.max(0, 1 - (f - pico) / Math.max(0.05, 1 - pico)), 1.35);
    const w = larguraMax * env * 0.5;
    esq.push({ x: pontos[i].x + nx * w, y: pontos[i].y + ny * w });
    dir.push({ x: pontos[i].x - nx * w, y: pontos[i].y - ny * w });
  }

  ctx.save();
  ctx.globalAlpha = limitar(alfa, 0, 1);
  ctx.fillStyle = cor;
  ctx.beginPath();
  ctx.moveTo(esq[0].x, esq[0].y);
  for (let i = 1; i < n; i++) ctx.lineTo(esq[i].x, esq[i].y);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(dir[i].x, dir[i].y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Desenha uma gota/lasca de chama curva desprendida (ref 1 + ref 2) em 2–3 tons.
 */
export function desenharGotaChama(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  largura: number,
  comprimento: number,
  angulo: number,
  curvatura: number,
  paleta: PaletaFogoContinuo = PALETA_FOGO_PADRAO,
  opcoes: { alfa?: number; comMiolo?: boolean; comBorda?: boolean } = {}
): void {
  const { alfa = 1, comMiolo = true, comBorda = true } = opcoes;
  if (largura <= 0.6 || comprimento <= 1.2 || alfa <= 0.01) return;

  const curva = limitar(curvatura, -1.2, 1.2);
  const trazar = (sx: number, sy: number, ox = 0, oy = 0) => {
    const w = largura * sx;
    const l = comprimento * sy;
    const c = curva * w * 1.15;
    ctx.beginPath();
    ctx.moveTo(ox + l * 0.62, oy + c * 0.22);
    ctx.bezierCurveTo(
      ox + l * 0.22,
      oy - w * 0.85 + c * 0.5,
      ox - l * 0.28,
      oy - w * 0.58 + c * 0.9,
      ox - l * 0.62,
      oy + c * 1.15
    );
    ctx.bezierCurveTo(
      ox - l * 0.2,
      oy + w * 0.22 + c * 0.5,
      ox + l * 0.26,
      oy + w * 0.72,
      ox + l * 0.62,
      oy + c * 0.22
    );
    ctx.closePath();
  };

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angulo);
  ctx.globalAlpha = limitar(alfa, 0, 1);

  if (comBorda) {
    ctx.fillStyle = paleta.borda;
    trazar(1.12, 1.06);
    ctx.fill();
  }

  ctx.fillStyle = paleta.externo;
  trazar(1.0, 1.0);
  ctx.fill();

  ctx.fillStyle = paleta.destaque;
  trazar(0.56, 0.72, comprimento * 0.08, -largura * 0.06);
  ctx.fill();

  if (comMiolo && largura >= 3.2) {
    ctx.fillStyle = paleta.miolo;
    trazar(0.28, 0.42, comprimento * 0.14, -largura * 0.08);
    ctx.fill();
  }

  ctx.restore();
}

/* ============================================================================
   1. Chama Orgânica Contínua (Ref 1 + Ref 2 — Silhueta Única)
   UMA única silhueta fluida com cristas/reentrâncias integradas no mesmo path,
   recortes internos via evenodd e faixas internas laranja/amarelo/miolo
   esculpidas DENTRO do clip — sem ganchos ou chamas separadas por cima.
   ============================================================================ */

export interface OpcoesChamaOrganica {
  /** Direção para onde a chama aponta em radianos (padrão: -PI/2 = para cima). */
  angulo?: number;
  /** Tempo contínuo em segundos (~60 fps, sem quantização de flipbook). */
  tempoSeg?: number;
  /** Semente para variar fase e assimetria entre chamas vizinhas. */
  semente?: number;
  /** Alfa global (0..1). */
  alfa?: number;
  /** Erosão orgânica no fim da vida (0..1): abre recortes e desfaz em gotas. */
  erosao?: number;
  /** Quantidade de gotas desprendidas nas bordas (padrão: 3). */
  gotas?: number;
  /** Ativa brilho suave pré-renderizado atrás (padrão: true). */
  brilho?: boolean;
  /** Intensidade da ondulação S (padrão: 1). */
  ondulacao?: number;
  /** Qualidade gráfica. */
  cfg?: ConfigFogo;
}

export function desenharChamaOrganica(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  largura: number,
  altura: number,
  paleta: PaletaFogoContinuo = PALETA_FOGO_PADRAO,
  opcoes: OpcoesChamaOrganica = {}
): void {
  const {
    angulo = -Math.PI / 2,
    tempoSeg = 0,
    semente = 0,
    alfa = 1,
    erosao = 0,
    gotas = 3,
    brilho = true,
    ondulacao = 1,
    cfg = CONFIG_FOGO.alta
  } = opcoes;

  const er = limitar(erosao, 0, 1);
  if (alfa <= 0.01 || er >= 0.99 || largura <= 1.2 || altura <= 1.5) return;

  const t = tempoSeg;
  const s0 = semente * 2.371;
  const escEr = 1 - er * 0.4;
  const W = largura * escEr;
  const H = altura * (1 - er * 0.24);

  // Espinha S sinuosa (ref 2): de s=0 (base) até s=1 (ponta)
  const espinhaX = (s: number, faseExtra = 0): number => {
    const amp1 = W * 0.26 * ondulacao * Math.pow(s, 0.92);
    const amp2 = W * 0.1 * ondulacao * s * s;
    return (
      amp1 * Math.sin(s * 3.8 - t * 4.8 + s0 + faseExtra) +
      amp2 * Math.cos(s * 5.8 - t * 7.2 + s0 * 1.4 + faseExtra)
    );
  };

  // Onda côncava + crista suave que sobe pelos flancos no MESMO contorno (ref 2!)
  const relevoFlanco = (s: number, fase: number, prof: number): number => {
    const pos = ((t * 0.54 + fase) % 1.3) - 0.15;
    const dCava = (s - pos) / 0.14;
    const dCrista = (s - (pos + 0.13)) / 0.095;
    const cava = Math.exp(-dCava * dCava) * prof;
    const crista = Math.exp(-dCrista * dCrista) * prof * 0.62;
    return -cava + crista;
  };

  const montarContorno = (
    escalaX: number,
    escalaY: number,
    offX: number,
    offY: number,
    faseSpin: number,
    forcaRelevo: number
  ): VerticeOrganico[] => {
    const passos = cfg.passosCurva;
    const dirPts: VerticeOrganico[] = [];
    const esqPts: VerticeOrganico[] = [];
    const yBase = H * 0.16 * escalaY + offY;
    const yTopo = -H * 0.98 * escalaY + offY;

    const pontaX = espinhaX(1, faseSpin) * escalaX + offX;
    const baseX = espinhaX(0, faseSpin) * 0.3 + offX;

    for (let i = 1; i < passos; i++) {
      const s = i / passos;
      const py = lerp(yBase, yTopo, s);
      const cx = espinhaX(s, faseSpin) * escalaX + offX;
      const envBase = Math.pow(Math.sin(Math.pow(s, 0.54) * Math.PI), 0.85);
      const rBase = W * 0.56 * escalaX * envBase;

      const rDir = relevoFlanco(s, s0 * 0.31 + 0.12, forcaRelevo);
      const rEsq = relevoFlanco(s, s0 * 0.31 + 0.72, forcaRelevo);
      const assim = 0.14 * Math.sin(s * 4.0 - t * 4.1 + s0);

      const wDir = Math.max(rBase * 0.2, rBase * (1 + rDir + assim));
      const wEsq = Math.max(rBase * 0.2, rBase * (1 + rEsq - assim));

      dirPts.push({ x: cx + wDir, y: py, ponta: rDir > forcaRelevo * 0.32 });
      esqPts.push({ x: cx - wEsq, y: py, ponta: rEsq > forcaRelevo * 0.32 });
    }

    const res: VerticeOrganico[] = [{ x: baseX, y: yBase + H * 0.05 * escalaY }];
    for (let i = 0; i < dirPts.length; i++) res.push(dirPts[i]);
    res.push({ x: pontaX, y: yTopo, ponta: true });
    for (let i = esqPts.length - 1; i >= 0; i--) res.push(esqPts[i]);
    return res;
  };

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angulo + Math.PI / 2);
  ctx.globalAlpha = limitar(alfa, 0, 1);

  // 0. Brilho suave pré-renderizado ao redor (ref 1)
  if (brilho && cfg.brilhoSuave && er < 0.88) {
    desenharBrilhoFogoSuave(
      ctx,
      espinhaX(0.35) * 0.55,
      -H * 0.36,
      W * 1.24,
      H * 0.88,
      alfa * (1 - er) * 0.56,
      paleta,
      cfg
    );
  }

  // Fase avançada de erosão: a chama se desfaz em poucas gotas subindo
  if (er > 0.64) {
    const f = (er - 0.64) / 0.36;
    const qtdF = escalarQtdFogo(4, cfg, 2);
    for (let k = 0; k < qtdF; k++) {
      const fk = k / Math.max(1, qtdF - 1);
      const sub = lerp(0.2, 0.96, fk) + f * 0.4;
      const gx = espinhaX(limitar(sub, 0, 1)) + Math.sin(k * 2.1 + t * 4) * W * 0.22;
      const gy = -H * sub;
      const esc = (1 - f) * lerp(0.55, 0.95, 1 - Math.abs(fk - 0.45));
      desenharGotaChama(
        ctx,
        gx,
        gy,
        W * 0.18 * esc,
        H * 0.25 * esc,
        -Math.PI / 2 + Math.cos(k * 1.7 + t * 3) * 0.32,
        k % 2 === 0 ? 0.45 : -0.45,
        paleta,
        { alfa: (1 - f) * alfa }
      );
    }
    ctx.restore();
    return;
  }

  // 1. Borda sutil profunda da silhueta única
  const contBorda = montarContorno(1.045, 1.025, 0, H * 0.012, 0, 0.42);
  ctx.fillStyle = paleta.borda;
  ctx.beginPath();
  adicionarContornoSuave(ctx, contBorda);
  ctx.fill();

  // 2. Silhueta única externa (vermelho-laranja) + recortes internos + CLIP para todas as camadas internas!
  const contExt = montarContorno(1.0, 1.0, 0, 0, 0, 0.44);
  ctx.save();
  ctx.beginPath();
  adicionarContornoSuave(ctx, contExt);

  if (cfg.recortesInternos) {
    const qtdBuracos = cfg.nivel === 'alta' ? 2 : 1;
    for (let b = 0; b < qtdBuracos; b++) {
      const fB = (t * 0.64 + b * 0.52 + s0 * 0.19) % 1;
      const sB = lerp(0.32, 0.84, fB);
      const vidaB = Math.sin(fB * Math.PI);
      const rEsc = (0.72 + er * 0.85) * vidaB;
      if (rEsc > 0.18) {
        const ladoB = b % 2 === 0 ? 1 : -1;
        const bx = espinhaX(sB) + ladoB * W * 0.18 * Math.sin(sB * Math.PI);
        const by = lerp(H * 0.12, -H * 0.94, sB);
        adicionarRecorteGota(
          ctx,
          bx,
          by,
          W * 0.105 * rEsc,
          H * 0.09 * rEsc,
          ladoB * 0.28,
          ladoB * 0.34
        );
      }
    }
  }

  ctx.fillStyle = paleta.externo;
  ctx.fill('evenodd');
  ctx.clip('evenodd');

  // 3. Meio-tom laranja dourado fluindo por dentro (deslocado suavemente para o lado da curva)
  const dirCurva = Math.sin(t * 3.8 + s0) >= 0 ? 1 : -1;
  const contMed = montarContorno(
    0.78,
    0.86,
    espinhaX(0.35, 0.32) * 0.18 + dirCurva * W * 0.05,
    H * 0.03,
    0.32,
    0.32
  );
  ctx.fillStyle = paleta.medio;
  ctx.beginPath();
  adicionarContornoSuave(ctx, contMed);
  ctx.fill();

  // 4. Grande faixa fluida amarela (ref 2: varre a barriga e sobe pela curva principal!)
  const ptsFaixaMain: Ponto[] = [];
  const subF = 10;
  for (let i = 0; i <= subF; i++) {
    const u = i / subF;
    const s = lerp(0.04, 0.9, u);
    const env = Math.sin(Math.pow(s, 0.54) * Math.PI);
    const desvio = W * 0.18 * env * Math.sin(u * Math.PI * 1.15 - t * 2.2 + s0);
    ptsFaixaMain.push({
      x: espinhaX(s, 0.35) + desvio,
      y: lerp(H * 0.14, -H * 0.92, s)
    });
  }
  desenharLinhaFluxoFogo(ctx, ptsFaixaMain, W * 0.44, paleta.destaque, 1, 0.26);

  // Língua amarela secundária abraçando a crista interna (ref 2)
  if (cfg.nivel !== 'baixa') {
    const ptsSec: Ponto[] = [];
    for (let i = 0; i <= 7; i++) {
      const u = i / 7;
      const s = lerp(0.18, 0.78, u);
      const env = Math.sin(Math.pow(s, 0.54) * Math.PI);
      ptsSec.push({
        x: espinhaX(s, 0.5) - dirCurva * W * 0.24 * env * Math.sin(u * Math.PI * 0.9 + 0.15),
        y: lerp(H * 0.12, -H * 0.88, s)
      });
    }
    desenharLinhaFluxoFogo(ctx, ptsSec, W * 0.17, paleta.destaque, 0.95, 0.38);
  }

  // Mordida orgânica interna em `externo` esculpindo a curva côncava no amarelo (ref 2!)
  const fMord = (t * 0.52 + s0 * 0.23) % 1;
  const sMord = lerp(0.28, 0.72, fMord);
  const vMord = Math.sin(fMord * Math.PI);
  if (vMord > 0.18) {
    ctx.fillStyle = paleta.externo;
    ctx.beginPath();
    adicionarRecorteGota(
      ctx,
      espinhaX(sMord) - dirCurva * W * 0.26,
      lerp(H * 0.12, -H * 0.9, sMord),
      W * 0.16 * vMord,
      H * 0.13 * vMord,
      -dirCurva * 0.45,
      -dirCurva * 0.4
    );
    ctx.fill();
  }

  // 5. Miolo creme-amarelo na base/coração quente (ref 1 + ref 2)
  if (er < 0.48) {
    const fMiolo = 1 - er / 0.48;
    const ptsMiolo: Ponto[] = [];
    for (let i = 0; i <= 6; i++) {
      const u = i / 6;
      const s = lerp(0.05, 0.48 * fMiolo + 0.08, u);
      ptsMiolo.push({
        x: espinhaX(s, 0.52) + dirCurva * W * 0.06 * Math.sin(u * Math.PI),
        y: lerp(H * 0.14, -H * 0.88, s)
      });
    }
    desenharLinhaFluxoFogo(ctx, ptsMiolo, W * 0.24 * fMiolo, paleta.miolo, 0.96, 0.28);
  }

  ctx.restore(); // sai do clip da silhueta única

  // 6. Poucas gotas/lascas curvas se desprendendo nas bordas externas (ref 2)
  const qtdGotas = gotas > 0 ? Math.max(1, Math.round(gotas * cfg.fatorGotas)) : 0;
  for (let i = 0; i < qtdGotas; i++) {
    const fase = (t * (0.62 + (i % 2) * 0.16) + i * 0.34 + s0 * 0.11) % 1;
    const vida = Math.sin(fase * Math.PI);
    if (vida <= 0.08) continue;
    const lado = i % 2 === 0 ? 1 : -1;
    const distY = lerp(H * 0.44, H * 1.34, Math.pow(fase, 0.86));
    const curvaX =
      espinhaX(limitar(fase * 0.9 + 0.2, 0, 1)) +
      lado * W * lerp(0.46, 0.82, fase) +
      Math.sin(fase * 4.8 + i) * W * 0.1;
    const tamE = vida * lerp(0.75, 1.05, (i * 0.37) % 1);
    desenharGotaChama(
      ctx,
      curvaX,
      -distY,
      W * 0.115 * tamE,
      H * 0.19 * tamE,
      -Math.PI / 2 + lado * lerp(0.42, 0.12, fase),
      lado * 0.55,
      paleta,
      { alfa: Math.min(1, vida * 1.3) }
    );
  }

  ctx.restore();
}

/* ============================================================================
   2. Bola de Fogo / Cometa Contínuo (Ref 3 topo-esquerda & base-direita)
   UMA silhueta contínua unindo a cabeça arredondada pressurizada e a cauda
   flamejante ondulante, com recortes e fluxo amarelo clipados DENTRO dela.
   ============================================================================ */

export interface OpcoesBolaDeFogoContinua {
  angulo?: number;
  comprimentoCauda?: number;
  tempoSeg?: number;
  alfa?: number;
  cfg?: ConfigFogo;
}

export function desenharBolaDeFogoContinua(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  raio: number,
  paleta: PaletaFogoContinuo = PALETA_FOGO_PADRAO,
  opcoes: OpcoesBolaDeFogoContinua = {}
): void {
  const {
    angulo = 0,
    comprimentoCauda = raio * 3.8,
    tempoSeg = 0,
    alfa = 1,
    cfg = CONFIG_FOGO.alta
  } = opcoes;

  if (raio <= 1 || alfa <= 0.01) return;
  const t = tempoSeg;

  // Espinha sinuosa da cauda (f=0 na cabeça -> f=1 na ponta traseira)
  const caudaY = (f: number, fase = 0): number =>
    Math.sin(f * 5.8 - t * 13.5 + fase) * raio * 0.22 * f +
    Math.cos(f * 9.5 - t * 18 + fase) * raio * 0.08 * f * f;

  // Constrói contorno único: nariz arredondado -> flanco superior -> ponta -> flanco inferior
  const montarBola = (escalaR: number, escalaC: number, fase: number): VerticeOrganico[] => {
    const R = raio * escalaR;
    const C = comprimentoCauda * escalaC;
    const pts: VerticeOrganico[] = [];
    // Nariz frontal arredondado
    pts.push({ x: R * 1.06, y: Math.sin(t * 8.5 + fase) * R * 0.04 });
    pts.push({ x: R * 0.74, y: -R * 0.8 });

    const segs = Math.max(6, Math.round(cfg.passosCurva * 0.7));
    for (let i = 1; i < segs; i++) {
      const f = i / segs;
      const px = lerp(R * 0.34, -C, f);
      const env = Math.pow(1 - f, 0.7) * (1 + 0.14 * Math.sin(f * Math.PI));
      const cy = caudaY(f, fase);
      const mord = Math.exp(-Math.pow((f - ((t * 1.35 + 0.24) % 0.95)) / 0.11, 2)) * R * 0.24;
      pts.push({ x: px, y: cy - Math.max(R * 0.12, R * 0.96 * env - mord) });
    }

    // Ponta chicoteada da cauda
    pts.push({ x: -C * 1.05, y: caudaY(1, fase), ponta: true });

    for (let i = segs - 1; i >= 1; i--) {
      const f = i / segs;
      const px = lerp(R * 0.34, -C, f);
      const env = Math.pow(1 - f, 0.7) * (1 + 0.14 * Math.sin(f * Math.PI));
      const cy = caudaY(f, fase + 0.5);
      const mord = Math.exp(-Math.pow((f - ((t * 1.35 + 0.7) % 0.95)) / 0.11, 2)) * R * 0.24;
      pts.push({ x: px, y: cy + Math.max(R * 0.12, R * 0.96 * env - mord) });
    }

    pts.push({ x: R * 0.74, y: R * 0.8 });
    return pts;
  };

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angulo);
  ctx.globalAlpha = limitar(alfa, 0, 1);

  // Brilho suave ao redor da cabeça (ref 1)
  desenharBrilhoFogoSuave(ctx, -raio * 0.22, 0, raio * 2.2, raio * 1.65, alfa * 0.62, paleta, cfg);

  // Camada 0: borda sutil da silhueta única
  ctx.fillStyle = paleta.borda;
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarBola(1.06, 1.03, 0));
  ctx.fill();

  // Camada 1: silhueta única + recortes internos + CLIP para todas as camadas internas
  ctx.save();
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarBola(1.0, 1.0, 0));
  if (cfg.recortesInternos) {
    const qRec = cfg.nivel === 'alta' ? 2 : 1;
    for (let r = 0; r < qRec; r++) {
      const f = (t * 1.55 + r * 0.52) % 1;
      const vida = Math.sin(f * Math.PI);
      if (vida > 0.2) {
        const bx = lerp(-raio * 0.3, -comprimentoCauda * 0.76, f);
        const by = caudaY(f) + (r % 2 === 0 ? -1 : 1) * raio * 0.28 * (1 - f * 0.5);
        adicionarRecorteGota(ctx, bx, by, raio * 0.17 * vida, raio * 0.3 * vida, Math.PI / 2, 0.25);
      }
    }
  }
  ctx.fillStyle = paleta.externo;
  ctx.fill('evenodd');
  ctx.clip('evenodd');

  // Camada 2: meio-tom laranja
  ctx.fillStyle = paleta.medio;
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarBola(0.82, 0.84, 0.42));
  ctx.fill();

  // Camada 3: destaque amarelo + faixas de fluxo varrendo da frente para trás (ref 3 topo-esq!)
  ctx.fillStyle = paleta.destaque;
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarBola(0.56, 0.58, 0.78));
  ctx.fill();

  const qtdLinhas = cfg.nivel === 'baixa' ? 2 : cfg.nivel === 'media' ? 3 : 4;
  for (let l = 0; l < qtdLinhas; l++) {
    const frac = (qtdLinhas as number) === 1 ? 0 : lerp(-0.72, 0.72, l / (qtdLinhas - 1));
    const ptsF: Ponto[] = [];
    for (let s = 0; s <= 7; s++) {
      const u = s / 7;
      const px = lerp(
        raio * (0.78 - Math.abs(frac) * 0.2),
        -comprimentoCauda * lerp(0.84, 0.58, Math.abs(frac)),
        u
      );
      const arcoY = frac * raio * (0.82 * Math.pow(1 - u, 0.54) + 0.12 * Math.sin(u * Math.PI));
      ptsF.push({ x: px, y: caudaY(u, l * 0.4) + arcoY });
    }
    desenharLinhaFluxoFogo(
      ctx,
      ptsF,
      raio * (Math.abs(frac) < 0.3 ? 0.28 : 0.17),
      Math.abs(frac) < 0.3 ? paleta.miolo : paleta.destaque,
      0.95,
      0.22
    );
  }

  // Camada 4: miolo incandescente na frente pressurizada
  ctx.fillStyle = paleta.miolo;
  ctx.beginPath();
  ctx.ellipse(raio * 0.28, 0, raio * 0.42, raio * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore(); // fim do clip

  // Poucas gotas de chama se desprendendo nos flancos
  const qtdG = escalarQtdFogo(3, cfg, 1);
  for (let i = 0; i < qtdG; i++) {
    const f = (t * 1.75 + i * 0.33) % 1;
    const vida = Math.sin(f * Math.PI);
    if (vida <= 0.12) continue;
    const lado = i % 2 === 0 ? 1 : -1;
    const gx = lerp(-raio * 0.15, -comprimentoCauda * 1.08, f);
    const gy = caudaY(f) + lado * raio * lerp(0.75, 1.24, f);
    desenharGotaChama(
      ctx,
      gx,
      gy,
      raio * 0.16 * vida,
      raio * 0.42 * vida,
      Math.PI + lado * 0.2,
      lado * 0.35,
      paleta,
      { alfa: vida * alfa }
    );
  }

  ctx.restore();
}

/* ============================================================================
   3. Explosão / Nuvem de Fogo Contínua (Ref 3 centro — Silhueta Única Grande)
   UMA ÚNICA silhueta orgânica volumosa (base assentada + ombros amplos +
   coroa alta de labaredas integradas no mesmo contorno, SEM empilhar lóbulos
   ou plumas separadas). Tons internos e recortes esculpidos DENTRO do clip.
   ============================================================================ */

export interface OpcoesExplosaoFogoContinua {
  tempoSeg?: number;
  /** 0..1 expansão inicial da massa. */
  expansao?: number;
  /** 0..1 erosão orgânica (abre buracos internos e desfaz em poucas gotas). */
  erosao?: number;
  alfa?: number;
  /** Achatamento 3/4 da base no mapa (padrão 0.74). */
  escalaY?: number;
  /** Fator de altura da coroa superior integrada (padrão: 1.24). */
  alturaCoroa?: number;
  /** Inclinação horizontal do topo para explosões direcionais (padrão: 0, -1..1). */
  inclinacao?: number;
  /** Quantidade de gotas soltas nas bordas externas (padrão: 3). */
  gotas?: number;
  cfg?: ConfigFogo;
}

export function desenharExplosaoFogoContinua(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  raio: number,
  paleta: PaletaFogoContinuo = PALETA_FOGO_PADRAO,
  opcoes: OpcoesExplosaoFogoContinua = {}
): void {
  const {
    tempoSeg = 0,
    expansao = 1,
    erosao = 0,
    alfa = 1,
    escalaY = 0.74,
    alturaCoroa = 1.24,
    inclinacao = 0,
    gotas = 3,
    cfg = CONFIG_FOGO.alta
  } = opcoes;

  const er = limitar(erosao, 0, 1);
  if (raio <= 2 || alfa <= 0.01 || er >= 0.98) return;

  const t = tempoSeg;
  const rEf = raio * Math.max(0.14, expansao);
  const sub = er * rEf * 0.24;
  const escMassa = 1 - er * 0.26;
  const incl = limitar(inclinacao, -1, 1);

  // Silhueta ÚNICA polar (nunca auto-intersecta → evenodd e clip 100% limpos!)
  const montarMassaUnica = (
    escala: number,
    fase: number,
    offX = 0,
    offY = 0,
    forcaOndas = 1
  ): VerticeOrganico[] => {
    const passos = cfg.nivel === 'baixa' ? 18 : cfg.nivel === 'media' ? 24 : 30;
    const pts: VerticeOrganico[] = [];
    for (let i = 0; i < passos; i++) {
      const a = (i / passos) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const topo = Math.max(0, -sa); // 0 na base, 1 no topo
      const base = Math.max(0, sa); // 1 na base

      // Envelope cúmulo: base larga assentada, ombros cheios, coroa alta subindo
      const perfilBase = 1 - base * 0.28 + topo * (alturaCoroa - 0.85) * 0.62;

      // Ondas amplas integradas (3 grandes cristas na coroa + respiração nos flancos)
      const onda1 = 0.14 * Math.sin(a * 3 - t * 3.6 + fase);
      const onda2 = 0.1 * Math.cos(a * 5 + t * 4.8 + fase * 1.3);
      const cristaTopo =
        topo > 0.25
          ? 0.15 * Math.pow(topo, 1.3) * Math.sin(a * 4 - t * 5.2 + fase)
          : 0;
      const puff = perfilBase + (onda1 + onda2 + cristaTopo) * forcaOndas;

      const rx = rEf * escMassa * escala * puff;
      const ry = rEf * escMassa * escala * puff * (sa < 0 ? lerp(escalaY, alturaCoroa * 0.88, topo) : escalaY * 0.72);
      const swayX =
        topo * rEf * 0.16 * incl +
        Math.pow(topo, 1.4) * Math.sin(t * 4.2 + fase) * rEf * 0.08 * forcaOndas;

      pts.push({
        x: offX + ca * rx + swayX,
        y: offY + sa * ry,
        ponta: topo > 0.68 && cristaTopo > 0.08 * forcaOndas
      });
    }
    return pts;
  };

  ctx.save();
  ctx.translate(x, y - sub);
  ctx.globalAlpha = limitar(alfa, 0, 1);

  // Brilho suave pré-renderizado por trás (ref 1)
  if (er < 0.85) {
    desenharBrilhoFogoSuave(
      ctx,
      incl * rEf * 0.12,
      -rEf * 0.18,
      rEf * 1.48,
      rEf * 1.24,
      alfa * (1 - er) * 0.62,
      paleta,
      cfg
    );
  }

  // Erosão final: dispersa em poucas gotas curvas subindo
  if (er > 0.68) {
    const f = (er - 0.68) / 0.32;
    const qtd = escalarQtdFogo(5, cfg, 2);
    for (let i = 0; i < qtd; i++) {
      const a = lerp(-Math.PI * 0.92, -Math.PI * 0.08, (i + 0.5) / qtd);
      const d = rEf * lerp(0.45, 0.98, (i * 0.43) % 1) * (1 + f * 0.32);
      desenharGotaChama(
        ctx,
        Math.cos(a) * d,
        Math.sin(a) * d * escalaY - f * rEf * 0.42,
        rEf * 0.13 * (1 - f),
        rEf * 0.25 * (1 - f),
        -Math.PI / 2 + Math.cos(a) * 0.38,
        Math.cos(a) * 0.5,
        paleta,
        { alfa: (1 - f) * alfa }
      );
    }
    ctx.restore();
    return;
  }

  // Camada 0: Borda sutil da silhueta única
  ctx.fillStyle = paleta.borda;
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarMassaUnica(1.04, 0, 0, rEf * 0.015, 0.96));
  ctx.fill();

  // Camada 1: Massa externa vermelho-laranja + recortes internos + CLIP para todas as camadas internas!
  ctx.save();
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarMassaUnica(1.0, 0, 0, 0, 1.0));

  if (cfg.recortesInternos) {
    const qR = cfg.nivel === 'alta' ? 3 : 2;
    for (let i = 0; i < qR; i++) {
      const fB = (t * 0.62 + i * (1 / qR)) % 1;
      const vidaB = Math.sin(fB * Math.PI);
      const escB = (0.55 + er * 1.15) * vidaB;
      if (escB > 0.2) {
        const angB = lerp(-Math.PI * 0.85, -Math.PI * 0.15, (i + 0.5) / qR);
        const distB = rEf * lerp(0.32, 0.72, fB) * escMassa;
        adicionarRecorteGota(
          ctx,
          Math.cos(angB) * distB + incl * rEf * 0.1 * fB,
          Math.sin(angB) * distB * 0.82 - rEf * 0.06,
          rEf * 0.11 * escB,
          rEf * 0.13 * escB,
          angB + Math.PI / 2,
          i % 2 === 0 ? 0.34 : -0.34
        );
      }
    }
  }

  ctx.fillStyle = paleta.externo;
  ctx.fill('evenodd');
  ctx.clip('evenodd');

  // Camada 2: Meio-tom laranja dourado (forma orgânica interna fluindo dentro da massa)
  ctx.fillStyle = paleta.medio;
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarMassaUnica(0.82, 0.55, incl * rEf * 0.04, rEf * 0.04, 0.85));
  ctx.fill();

  // Camada 3: Massa amarela interna (ref 2 + ref 3 centro: coração + cristas fluindo para cima)
  ctx.fillStyle = paleta.destaque;
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarMassaUnica(0.58, 1.05, incl * rEf * 0.06, rEf * 0.07, 0.76));
  ctx.fill();

  // Faixas de destaque amarelo varrendo os ombros e a coroa DENTRO da silhueta (ref 3 centro!)
  const qtdArcos = cfg.nivel === 'baixa' ? 2 : 3;
  for (let i = 0; i < qtdArcos; i++) {
    const lado = i === 0 ? 0 : i === 1 ? -1 : 1;
    const ptsA: Ponto[] = [];
    for (let s = 0; s <= 7; s++) {
      const u = s / 7;
      const a =
        lado === 0
          ? lerp(-Math.PI * 0.78, -Math.PI * 0.22, u)
          : lado < 0
            ? lerp(-Math.PI * 0.96, -Math.PI * 0.52, u)
            : lerp(-Math.PI * 0.48, -Math.PI * 0.04, u);
      const rArc = rEf * escMassa * (lado === 0 ? 0.74 : 0.76) * (1 + 0.08 * Math.sin(u * 4.5 - t * 5 + i));
      ptsA.push({
        x: Math.cos(a) * rArc + incl * rEf * 0.12 * Math.max(0, -Math.sin(a)),
        y: Math.sin(a) * rArc * lerp(escalaY, alturaCoroa * 0.82, Math.max(0, -Math.sin(a)))
      });
    }
    desenharLinhaFluxoFogo(ctx, ptsA, rEf * 0.14 * escMassa, paleta.destaque, 0.96, 0.46);
  }

  // Mordidas negativas suaves em `externo` entrando nos flancos do amarelo (profundidade estilo ref 2!)
  if (cfg.nivel !== 'baixa') {
    ctx.fillStyle = paleta.externo;
    for (const ld of [-1, 1]) {
      const fM = (t * 0.55 + (ld > 0 ? 0.18 : 0.68)) % 1;
      const vM = Math.sin(fM * Math.PI);
      if (vM > 0.22) {
        ctx.beginPath();
        adicionarRecorteGota(
          ctx,
          ld * rEf * lerp(0.56, 0.34, fM) * escMassa,
          lerp(rEf * 0.08, -rEf * 0.42, fM) * escMassa,
          rEf * 0.14 * vM,
          rEf * 0.16 * vM,
          ld * 0.55,
          ld * 0.36
        );
        ctx.fill();
      }
    }
  }

  // Camada 4: Miolo creme-amarelo no coração quente da base
  if (er < 0.52) {
    const fM = 1 - er / 0.52;
    ctx.fillStyle = paleta.miolo;
    ctx.beginPath();
    adicionarContornoSuave(ctx, montarMassaUnica(0.32 * fM, 1.45, 0, rEf * 0.08, 0.45));
    ctx.fill();
  }

  ctx.restore(); // sai do clip da silhueta única

  // Poucas gotas/lascas soltas se desprendendo na coroa externa
  const qtdTufos = gotas > 0 ? Math.max(1, Math.round(gotas * cfg.fatorGotas)) : 0;
  for (let i = 0; i < qtdTufos; i++) {
    const f = (t * 0.82 + i * 0.31) % 1;
    const vida = Math.sin(f * Math.PI);
    if (vida <= 0.12) continue;
    const a = lerp(-Math.PI * 0.9, -Math.PI * 0.1, (i + 0.5) / qtdTufos);
    const d = rEf * lerp(0.92, 1.28, f) * escMassa;
    desenharGotaChama(
      ctx,
      Math.cos(a) * d + incl * rEf * 0.15,
      Math.sin(a) * d * 0.88 - rEf * 0.08,
      rEf * 0.085 * vida,
      rEf * 0.18 * vida,
      a,
      Math.cos(a) * 0.48,
      paleta,
      { alfa: vida * alfa }
    );
  }

  ctx.restore();
}

/* ============================================================================
   4. Anel de Fogo Contínuo em Perspectiva 3/4 (Ref 3 topo-direita)
   Parede única suave com clip para os tons internos. Suporta
   `metade: 'completo' | 'tras' | 'frente'` para oclusão 3D real.
   ============================================================================ */

export interface OpcoesAnelDeFogoContinuo {
  escalaY?: number;
  rotacao?: number;
  alturaChama?: number;
  metade?: 'completo' | 'tras' | 'frente';
  tempoSeg?: number;
  erosao?: number;
  alfa?: number;
  direcaoChama?: number;
  cfg?: ConfigFogo;
}

export function desenharAnelDeFogoContinuo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  raio: number,
  paleta: PaletaFogoContinuo = PALETA_FOGO_PADRAO,
  opcoes: OpcoesAnelDeFogoContinuo = {}
): void {
  const {
    escalaY = 0.56,
    rotacao = 0,
    alturaChama = Math.max(14, raio * 0.36),
    metade = 'completo',
    tempoSeg = 0,
    erosao = 0,
    alfa = 1,
    direcaoChama = -1,
    cfg = CONFIG_FOGO.alta
  } = opcoes;

  const er = limitar(erosao, 0, 1);
  if (raio <= 3 || alturaChama <= 1.5 || alfa <= 0.01 || er >= 0.98) return;

  const t = tempoSeg;
  const aIni = metade === 'tras' ? Math.PI : 0;
  const aFim = metade === 'frente' ? Math.PI : Math.PI * 2;
  const passos =
    metade === 'completo'
      ? cfg.nivel === 'baixa'
        ? 28
        : 40
      : cfg.nivel === 'baixa'
        ? 16
        : 22;
  const altEf = alturaChama * (1 - er * 0.52);

  // Ondas mais amplas e fluidas (menos dentes serrilhados!)
  const alturaEm = (a: number, faseExtra = 0): number => {
    const w1 = Math.sin(a * 5 - t * 5.8 + faseExtra);
    const w2 = Math.sin(a * 9 + t * 7.2 + faseExtra * 1.3);
    const picos = Math.pow(Math.max(0, 0.54 + 0.32 * w1 + 0.2 * w2), 1.18);
    const falha = er > 0.18 ? Math.max(0, Math.sin(a * 3 + 0.8) - (1 - er * 1.35)) : 0;
    return Math.max(0.12, picos * (1 - falha * 1.35));
  };

  const montarFaixa = (
    fatorAlt: number,
    offBase: number,
    faseExtra: number,
    inclinacao = 0.18
  ): VerticeOrganico[] => {
    const basePts: VerticeOrganico[] = [];
    const topoPts: VerticeOrganico[] = [];
    for (let i = 0; i <= passos; i++) {
      const f = i / passos;
      const a = lerp(aIni, aFim, f);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const bordaSuave = metade === 'completo' ? 1 : Math.sin(f * Math.PI * 0.92 + 0.12);
      const h = altEf * fatorAlt * alturaEm(a, faseExtra) * (0.28 + 0.72 * bordaSuave);
      const bx = ca * raio;
      const by = sa * raio * escalaY + offBase;
      const sway = Math.sin(a * 4 - t * 6.8 + faseExtra) * h * 0.18;
      basePts.push({ x: bx, y: by });
      topoPts.push({
        x: bx + ca * h * inclinacao + sway,
        y: by + direcaoChama * h
      });
    }
    return [...basePts, ...topoPts.reverse()];
  };

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotacao);
  ctx.globalAlpha = limitar(alfa, 0, 1);

  // Linha fina de ancoragem da base
  ctx.strokeStyle = paleta.borda;
  ctx.lineWidth = Math.max(1.6, altEf * 0.12);
  ctx.beginPath();
  ctx.ellipse(0, 1.5, raio, raio * escalaY, 0, aIni, aFim);
  ctx.stroke();

  // Camada 0: borda sutil
  ctx.fillStyle = paleta.borda;
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarFaixa(1.06, 1.5, 0, 0.21));
  ctx.fill();

  // Camada 1: parede única + clip para camadas internas
  ctx.save();
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarFaixa(1.0, 0.5, 0, 0.19));
  ctx.fillStyle = paleta.externo;
  ctx.fill();
  ctx.clip();

  ctx.fillStyle = paleta.medio;
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarFaixa(0.7, 0, 0.35, 0.14));
  ctx.fill();

  ctx.fillStyle = paleta.destaque;
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarFaixa(0.42, -0.5, 0.7, 0.08));
  ctx.fill();

  if (er < 0.55) {
    ctx.strokeStyle = paleta.miolo;
    ctx.lineWidth = Math.max(1.4, altEf * 0.12 * (1 - er));
    ctx.beginPath();
    ctx.ellipse(0, 0, raio * 0.99, raio * escalaY * 0.99, 0, aIni, aFim);
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
}

/* ============================================================================
   5. Jato / Cone Contínuo de Fogo (Ref 3 base-dir — Silhueta Única Grande!)
   UMA ÚNICA massa contínua saindo do bocal, alargando pelos flancos e se
   abrindo numa grande frente billowing de fogo integrada ao MESMO path —
   ZERO mini-chamas sobrepostas! Tons internos e recortes clipados DENTRO.
   ============================================================================ */

export interface OpcoesJatoConeFogoContinuo {
  angulo: number;
  comprimento: number;
  /** Meia abertura em radianos. */
  meiaAbertura: number;
  tempoSeg?: number;
  erosao?: number;
  alfa?: number;
  /** Quantidade de gotas soltas nas bordas externas (padrão: 4). */
  gotas?: number;
  cfg?: ConfigFogo;
}

export function desenharJatoConeFogoContinuo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  paleta: PaletaFogoContinuo = PALETA_FOGO_PADRAO,
  opcoes: OpcoesJatoConeFogoContinuo
): void {
  const {
    angulo,
    comprimento,
    meiaAbertura,
    tempoSeg = 0,
    erosao = 0,
    alfa = 1,
    gotas = 4,
    cfg = CONFIG_FOGO.alta
  } = opcoes;

  const er = limitar(erosao, 0, 1);
  if (comprimento <= 10 || alfa <= 0.01 || er >= 0.98) return;

  const t = tempoSeg;
  const rIni = comprimento * er * 0.34;
  const abEf = meiaAbertura * (1 - er * 0.2);

  // Silhueta ÚNICA integrando bocal + leque + grande nuvem billowing na frente!
  const montarConeUnificado = (
    escalaComp: number,
    escalaAb: number,
    fase: number,
    forcaOndas = 1
  ): VerticeOrganico[] => {
    const comp = comprimento * escalaComp;
    const ab = abEf * escalaAb;
    const pts: VerticeOrganico[] = [];
    const subLado = Math.max(5, Math.round(cfg.passosCurva * 0.5));
    const subFrente = Math.max(11, Math.round(cfg.passosCurva * 0.95));

    // Origem estreita nas mãos do conjurador
    pts.push({ x: rIni, y: 0, ponta: true });

    // Flanco superior abrindo em ombro largo na chegada à frente billowing
    for (let i = 1; i <= subLado; i++) {
      const f = i / subLado;
      const d = lerp(rIni + 6, comp * 0.94, f);
      // Curva suave que bojudamente se expande perto da ponta (f > 0.65)
      const bojoOmbro = f > 0.55 ? Math.sin(((f - 0.55) / 0.45) * Math.PI * 0.65) * 0.14 : 0;
      const a = -ab * (0.76 + 0.24 * Math.sin(f * Math.PI * 0.72) + bojoOmbro);
      const ond = Math.sin(f * 5.2 - t * 11.5 + fase) * ab * 0.1 * f * forcaOndas;
      const mord =
        Math.exp(-Math.pow((f - ((t * 1.2 + 0.2) % 1)) / 0.13, 2)) * ab * 0.18 * forcaOndas;
      const af = a + ond + mord;
      pts.push({ x: Math.cos(af) * d, y: Math.sin(af) * d });
    }

    // Frente billowing ampla: grandes lóbulos fluidos de fogo integrados num só contorno!
    const abFrente = ab * 1.09;
    for (let i = 1; i < subFrente; i++) {
      const f = i / subFrente;
      const a = lerp(-abFrente, abFrente, f);
      const arco = 0.94 + 0.16 * Math.sin(f * Math.PI);
      // 3 grandes lóbulos amplos + ondulação secundária contínua (sem dentes serrilhados)
      const loboGrande = 0.11 * Math.sin(f * Math.PI * 3.0 - t * 6.4 + fase);
      const loboMedio = 0.065 * Math.cos(f * Math.PI * 5.0 + t * 8.2 + fase * 1.3);
      const rF = comp * (arco + (loboGrande + loboMedio) * forcaOndas);
      pts.push({
        x: Math.cos(a) * rF,
        y: Math.sin(a) * rF,
        ponta: loboGrande > 0.075 && f > 0.18 && f < 0.82
      });
    }

    // Flanco inferior retornando à origem
    for (let i = subLado; i >= 1; i--) {
      const f = i / subLado;
      const d = lerp(rIni + 6, comp * 0.94, f);
      const bojoOmbro = f > 0.55 ? Math.sin(((f - 0.55) / 0.45) * Math.PI * 0.65) * 0.14 : 0;
      const a = ab * (0.76 + 0.24 * Math.sin(f * Math.PI * 0.72) + bojoOmbro);
      const ond = Math.sin(f * 5.2 - t * 11.5 + fase + 1.35) * ab * 0.1 * f * forcaOndas;
      const mord =
        Math.exp(-Math.pow((f - ((t * 1.2 + 0.68) % 1)) / 0.13, 2)) * ab * 0.18 * forcaOndas;
      const af = a + ond - mord;
      pts.push({ x: Math.cos(af) * d, y: Math.sin(af) * d });
    }

    return pts;
  };

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angulo);
  ctx.globalAlpha = limitar(alfa, 0, 1);

  // Brilho suave ao longo do jato (ref 1)
  if (er < 0.82) {
    desenharBrilhoFogoSuave(
      ctx,
      comprimento * 0.48,
      0,
      comprimento * 0.74,
      Math.max(40, comprimento * Math.sin(abEf) * 1.35),
      alfa * (1 - er) * 0.5,
      paleta,
      cfg
    );
  }

  // Erosão final: quebra em poucas gotas/lascas avançando no leque
  if (er > 0.64) {
    const f = (er - 0.64) / 0.36;
    const qtd = escalarQtdFogo(5, cfg, 2);
    for (let i = 0; i < qtd; i++) {
      const a = lerp(-abEf * 0.84, abEf * 0.84, (i + 0.5) / qtd);
      const d = comprimento * lerp(0.5, 1.04, (i * 0.37) % 1) + f * 24;
      desenharGotaChama(
        ctx,
        Math.cos(a) * d,
        Math.sin(a) * d,
        10 * (1 - f),
        25 * (1 - f),
        a,
        (i % 2 === 0 ? 1 : -1) * 0.42,
        paleta,
        { alfa: (1 - f) * alfa }
      );
    }
    ctx.restore();
    return;
  }

  // Camada 0: Borda sutil da silhueta única
  ctx.fillStyle = paleta.borda;
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarConeUnificado(1.028, 1.045, 0, 0.96));
  ctx.fill();

  // Camada 1: Massa externa vermelho-laranja + recortes internos + CLIP!
  ctx.save();
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarConeUnificado(1.0, 1.0, 0, 1.0));
  if (cfg.recortesInternos) {
    const qR = cfg.nivel === 'alta' ? 3 : 2;
    for (let r = 0; r < qR; r++) {
      const f = (t * 1.25 + r * (1 / qR)) % 1;
      const vida = Math.sin(f * Math.PI);
      if (vida > 0.18) {
        const d = lerp(rIni + comprimento * 0.32, comprimento * 0.9, f);
        const a = lerp(-abEf * 0.62, abEf * 0.62, (r * 0.61 + 0.18) % 1);
        const tamR = comprimento * (0.048 + er * 0.045) * vida;
        adicionarRecorteGota(
          ctx,
          Math.cos(a) * d,
          Math.sin(a) * d,
          tamR * 0.68,
          tamR * 1.45,
          a + Math.PI / 2,
          r % 2 === 0 ? 0.28 : -0.28
        );
      }
    }
  }
  ctx.fillStyle = paleta.externo;
  ctx.fill('evenodd');
  ctx.clip('evenodd');

  // Camada 2: Meio-tom laranja dourado (acompanhando a massa até os lóbulos da frente)
  ctx.fillStyle = paleta.medio;
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarConeUnificado(0.88, 0.84, 0.52, 0.9));
  ctx.fill();

  // Camada 3: Massa amarela interna (bocal + língua central + faixas de fluxo direcionais!)
  ctx.fillStyle = paleta.destaque;
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarConeUnificado(0.68, 0.6, 1.02, 0.78));
  ctx.fill();

  // Faixas fluidas amarelas varrendo do bocal até a cabeça billowing (ref 3 base-direita!)
  const qtdRaios = cfg.nivel === 'baixa' ? 2 : cfg.nivel === 'media' ? 3 : 5;
  for (let i = 0; i < qtdRaios; i++) {
    const frac = (qtdRaios as number) === 1 ? 0 : lerp(-0.78, 0.78, i / (qtdRaios - 1));
    const aBase = frac * abEf;
    const ptsF: Ponto[] = [];
    const compLinha = comprimento * lerp(0.96, 0.78, Math.abs(frac));
    for (let s = 0; s <= 8; s++) {
      const u = s / 8;
      const d = lerp(rIni + 6, compLinha, u);
      const ond = Math.sin(u * 5.8 - t * 13.5 + i * 1.15) * (0.055 + 0.045 * u) * abEf;
      const af = aBase * (0.58 + 0.42 * u) + ond;
      ptsF.push({ x: Math.cos(af) * d, y: Math.sin(af) * d });
    }
    desenharLinhaFluxoFogo(
      ctx,
      ptsF,
      Math.max(4, comprimento * (Math.abs(frac) < 0.3 ? 0.075 : 0.048)),
      Math.abs(frac) < 0.28 ? paleta.miolo : paleta.destaque,
      0.95,
      0.26
    );
  }

  // Arcos internos suaves na dobra da cabeça frontal (esculpem o volume billowing dentro da massa)
  if (cfg.nivel !== 'baixa') {
    ctx.fillStyle = paleta.externo;
    for (const ld of [-1, 1]) {
      const fM = (t * 0.9 + (ld > 0 ? 0.15 : 0.65)) % 1;
      const vM = Math.sin(fM * Math.PI);
      if (vM > 0.22) {
        const dM = comprimento * lerp(0.54, 0.86, fM);
        const aM = ld * abEf * lerp(0.45, 0.72, fM);
        ctx.beginPath();
        adicionarRecorteGota(
          ctx,
          Math.cos(aM) * dM,
          Math.sin(aM) * dM,
          comprimento * 0.042 * vM,
          comprimento * 0.088 * vM,
          aM + Math.PI / 2,
          ld * 0.34
        );
        ctx.fill();
      }
    }
  }

  // Camada 4: Miolo incandescente no bocal/coração do jato
  if (er < 0.52) {
    const fM = 1 - er / 0.52;
    ctx.fillStyle = paleta.miolo;
    ctx.beginPath();
    adicionarContornoSuave(ctx, montarConeUnificado(0.4 * fM, 0.36 * fM, 1.4, 0.45));
    ctx.fill();
  }

  ctx.restore(); // fim do clip da silhueta única

  // Poucas gotas curvas se desprendendo nas bordas externas e ponta
  const qtdG = gotas > 0 ? Math.max(1, Math.round(gotas * cfg.fatorGotas)) : 0;
  for (let i = 0; i < qtdG; i++) {
    const f = (t * 1.35 + i * (1 / Math.max(1, qtdG))) % 1;
    const vida = Math.sin(f * Math.PI);
    if (vida <= 0.12) continue;
    const lado = i % 2 === 0 ? 1 : -1;
    const a = lado * abEf * lerp(0.84, 1.18, (i * 0.43) % 1);
    const d = comprimento * lerp(0.55, 1.16, f);
    desenharGotaChama(
      ctx,
      Math.cos(a) * d,
      Math.sin(a) * d,
      Math.max(3.2, comprimento * 0.028) * vida,
      Math.max(8, comprimento * 0.082) * vida,
      a + lado * 0.16,
      lado * 0.45,
      paleta,
      { alfa: vida * alfa }
    );
  }

  ctx.restore();
}

/* ============================================================================
   6. Rastro / Cometa / Arco de Fogo (Ref 3 meio-esquerda — Silhueta Única)
   Fita orgânica flamejante ao longo de qualquer curva de pontos, com recortes
   e linhas de fluxo amarelas clipadas DENTRO da silhueta única.
   ============================================================================ */

export interface OpcoesRastroCometaFogo {
  larguraMax: number;
  tempoSeg?: number;
  erosao?: number;
  alfa?: number;
  perfil?: (f: number) => number;
  cfg?: ConfigFogo;
}

export function desenharRastroCometaFogo(
  ctx: CanvasRenderingContext2D,
  pontos: Ponto[],
  paleta: PaletaFogoContinuo = PALETA_FOGO_PADRAO,
  opcoes: OpcoesRastroCometaFogo
): void {
  const n = pontos.length;
  if (n < 3) return;
  const {
    larguraMax,
    tempoSeg = 0,
    erosao = 0,
    alfa = 1,
    perfil = (f: number) => Math.pow(Math.sin(Math.pow(f, 0.7) * Math.PI), 0.78),
    cfg = CONFIG_FOGO.alta
  } = opcoes;

  const er = limitar(erosao, 0, 1);
  if (larguraMax <= 0.8 || alfa <= 0.01 || er >= 0.98) return;
  const t = tempoSeg;

  const normais: Ponto[] = [];
  for (let i = 0; i < n; i++) {
    const prev = pontos[Math.max(0, i - 1)];
    const next = pontos[Math.min(n - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const d = Math.hypot(dx, dy) || 1;
    normais.push({ x: -dy / d, y: dx / d });
  }

  const montarFita = (escalaL: number, fase: number, ondulacaoL: number): VerticeOrganico[] => {
    const esq: VerticeOrganico[] = [];
    const dir: VerticeOrganico[] = [];
    for (let i = 1; i < n - 1; i++) {
      const f = i / (n - 1);
      const wBase = larguraMax * escalaL * perfil(f) * (1 - er * 0.45) * 0.5;
      const ondA = 1 + ondulacaoL * Math.sin(f * 7.8 - t * 12 + fase);
      const ondB = 1 + ondulacaoL * Math.cos(f * 6.8 - t * 10.5 + fase);
      const w1 = Math.max(0.4, wBase * ondA);
      const w2 = Math.max(0.4, wBase * ondB);
      esq.push({ x: pontos[i].x + normais[i].x * w1, y: pontos[i].y + normais[i].y * w1 });
      dir.push({ x: pontos[i].x - normais[i].x * w2, y: pontos[i].y - normais[i].y * w2 });
    }
    return [
      { x: pontos[0].x, y: pontos[0].y, ponta: true },
      ...esq,
      { x: pontos[n - 1].x, y: pontos[n - 1].y, ponta: true },
      ...dir.reverse()
    ];
  };

  ctx.save();
  ctx.globalAlpha = limitar(alfa, 0, 1);

  // Camada 0: Borda sutil
  ctx.fillStyle = paleta.borda;
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarFita(1.08, 0, 0.2));
  ctx.fill();

  // Camada 1: Massa externa + recorte interno + CLIP
  ctx.save();
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarFita(1.0, 0, 0.22));
  if (cfg.recortesInternos && larguraMax >= 12) {
    const idx = Math.floor(lerp(n * 0.28, n * 0.72, (t * 1.05) % 1));
    const pt = pontos[limitar(idx, 1, n - 2)];
    const prev = pontos[Math.max(0, idx - 1)];
    const next = pontos[Math.min(n - 1, idx + 1)];
    const ang = Math.atan2(next.y - prev.y, next.x - prev.x);
    adicionarRecorteGota(ctx, pt.x, pt.y, larguraMax * 0.14, larguraMax * 0.36, ang + Math.PI / 2, 0.22);
  }
  ctx.fillStyle = paleta.externo;
  ctx.fill('evenodd');
  ctx.clip('evenodd');

  // Camada 2: Meio-tom laranja
  ctx.fillStyle = paleta.medio;
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarFita(0.74, 0.45, 0.15));
  ctx.fill();

  // Camada 3: Linhas de fluxo amarelas e creme ao longo do arco (ref 3 meio-esquerda!)
  const qtdL = cfg.nivel === 'baixa' ? 1 : cfg.nivel === 'media' ? 2 : 3;
  for (let l = 0; l < qtdL; l++) {
    const desloc = qtdL === 1 ? 0 : lerp(-0.32, 0.32, l / (qtdL - 1));
    const ptsF = pontos.map((pt, i) => {
      const f = i / (n - 1);
      const off = desloc * larguraMax * perfil(f) * 0.5;
      return { x: pt.x + normais[i].x * off, y: pt.y + normais[i].y * off };
    });
    desenharLinhaFluxoFogo(
      ctx,
      ptsF,
      larguraMax * (l === Math.floor(qtdL / 2) ? 0.34 : 0.17),
      l === Math.floor(qtdL / 2) ? paleta.miolo : paleta.destaque,
      0.96,
      0.32
    );
  }

  ctx.restore();
  ctx.restore();
}

/* ============================================================================
   7. Espiral / Coluna de Fogo Contínua (Ref 3 topo-centro — Silhueta Única)
   Pronta para Coluna de Chamas, Cólera de Azgher e AnimColuna (fogo).
   ============================================================================ */

export interface OpcoesColunaEspiralFogo {
  largura: number;
  altura: number;
  tempoSeg?: number;
  erosao?: number;
  alfa?: number;
  cfg?: ConfigFogo;
}

export function desenharColunaEspiralFogo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  paleta: PaletaFogoContinuo = PALETA_FOGO_PADRAO,
  opcoes: OpcoesColunaEspiralFogo
): void {
  const {
    largura,
    altura,
    tempoSeg = 0,
    erosao = 0,
    alfa = 1,
    cfg = CONFIG_FOGO.alta
  } = opcoes;

  const er = limitar(erosao, 0, 1);
  if (largura <= 2 || altura <= 4 || alfa <= 0.01 || er >= 0.98) return;
  const t = tempoSeg;
  const W = largura * (1 - er * 0.35);
  const H = altura;

  const raioEm = (s: number): number => {
    const ampulheta = 0.52 + 0.42 * Math.cos((s - 0.5) * Math.PI * 1.85) * -1;
    const base = lerp(0.84, 1.0, s) - Math.sin(s * Math.PI) * 0.42;
    return W * 0.5 * Math.max(0.28, base * 0.72 + ampulheta * 0.28);
  };

  const montarColuna = (escalaX: number, fase: number): VerticeOrganico[] => {
    const passos = cfg.passosCurva;
    const dir: VerticeOrganico[] = [];
    const esq: VerticeOrganico[] = [];
    for (let i = 0; i <= passos; i++) {
      const s = i / passos;
      const py = lerp(0, -H, s);
      const torcao = Math.sin(s * 5.0 - t * 6.0 + fase) * W * 0.14;
      const r = raioEm(s) * escalaX * (1 + 0.11 * Math.sin(s * 7.2 - t * 7.6 + fase));
      dir.push({ x: torcao + r, y: py });
      esq.push({ x: torcao - r, y: py });
    }
    return [...dir, ...esq.reverse()];
  };

  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = limitar(alfa, 0, 1);

  desenharBrilhoFogoSuave(ctx, 0, -H * 0.48, W * 1.15, H * 0.64, alfa * (1 - er) * 0.52, paleta, cfg);

  ctx.fillStyle = paleta.borda;
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarColuna(1.05, 0));
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarColuna(1.0, 0));
  ctx.fillStyle = paleta.externo;
  ctx.fill();
  ctx.clip();

  ctx.fillStyle = paleta.medio;
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarColuna(0.76, 0.4));
  ctx.fill();

  // Fitas diagonais amarelas envolvendo a espiral dentro da silhueta (ref 3 topo-centro!)
  const qtdEsp = cfg.nivel === 'baixa' ? 2 : cfg.nivel === 'media' ? 3 : 4;
  for (let e = 0; e < qtdEsp; e++) {
    const pts: Ponto[] = [];
    const sub = 12;
    for (let i = 0; i <= sub; i++) {
      const s = i / sub;
      const ang = s * Math.PI * 2.4 - t * 5.6 + (e * Math.PI * 2) / qtdEsp;
      const sa = Math.sin(ang);
      if (sa < -0.15) continue;
      const torcao = Math.sin(s * 5.0 - t * 6.0) * W * 0.14;
      const r = raioEm(s) * 0.94;
      pts.push({ x: torcao + Math.cos(ang) * r, y: lerp(-H * 0.04, -H * 0.96, s) });
    }
    if (pts.length >= 3) {
      desenharLinhaFluxoFogo(
        ctx,
        pts,
        W * (e % 2 === 0 ? 0.16 : 0.1),
        e % 2 === 0 ? paleta.destaque : paleta.miolo,
        0.95,
        0.48
      );
    }
  }

  for (const sRing of [0.05, 0.95]) {
    const r = raioEm(sRing) * 0.96;
    const ptsA: Ponto[] = [];
    for (let i = 0; i <= 10; i++) {
      const a = lerp(0.15, Math.PI - 0.15, i / 10);
      ptsA.push({ x: Math.cos(a) * r, y: -H * sRing + Math.sin(a) * r * 0.24 });
    }
    desenharLinhaFluxoFogo(ctx, ptsA, W * 0.12, paleta.miolo, 0.92, 0.5);
  }

  ctx.restore();
  ctx.restore();
}

/* ============================================================================
   8. Cortina / Queda de Fogo Contínua (Ref 3 base-esquerda — Silhueta Única)
   Pronta para Chuva de Meteoros, Cólera de Azgher e muros/áreas de fogo.
   ============================================================================ */

export interface OpcoesCortinaQuedaFogo {
  largura: number;
  altura: number;
  tempoSeg?: number;
  alfa?: number;
  cfg?: ConfigFogo;
}

export function desenharCortinaQuedaFogo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  paleta: PaletaFogoContinuo = PALETA_FOGO_PADRAO,
  opcoes: OpcoesCortinaQuedaFogo
): void {
  const { largura, altura, tempoSeg = 0, alfa = 1, cfg = CONFIG_FOGO.alta } = opcoes;
  if (largura <= 4 || altura <= 4 || alfa <= 0.01) return;
  const t = tempoSeg;
  const passos = cfg.nivel === 'baixa' ? 10 : cfg.nivel === 'media' ? 14 : 18;

  const montarCortina = (escalaAlt: number, escalaLarg: number, fase: number): VerticeOrganico[] => {
    const w = largura * escalaLarg;
    const pts: VerticeOrganico[] = [
      { x: -w * 0.5, y: 0, ponta: true },
      { x: w * 0.5, y: 0, ponta: true }
    ];
    for (let i = passos; i >= 0; i--) {
      const f = i / passos;
      const px = lerp(-w * 0.5, w * 0.5, f);
      const onda1 = 0.5 + 0.5 * Math.sin(f * Math.PI * 5.0 + t * 4.8 + fase);
      const onda2 = 0.5 + 0.5 * Math.cos(f * Math.PI * 8.0 - t * 6.2 + fase);
      const borda = 0.72 + 0.28 * Math.sin(f * Math.PI);
      const h = altura * escalaAlt * borda * lerp(0.42, 1.02, onda1 * 0.65 + onda2 * 0.35);
      pts.push({ x: px, y: h, ponta: onda1 > 0.85 });
    }
    return pts;
  };

  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = limitar(alfa, 0, 1);

  desenharBrilhoFogoSuave(ctx, 0, altura * 0.36, largura * 0.78, altura * 0.65, alfa * 0.48, paleta, cfg);

  ctx.fillStyle = paleta.borda;
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarCortina(1.03, 1.025, 0));
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarCortina(1.0, 1.0, 0));
  if (cfg.recortesInternos) {
    for (let r = 0; r < 2; r++) {
      const f = (t * 0.75 + r * 0.5) % 1;
      const v = Math.sin(f * Math.PI);
      if (v > 0.2) {
        adicionarRecorteGota(
          ctx,
          lerp(-largura * 0.28, largura * 0.28, r),
          lerp(altura * 0.22, altura * 0.68, f),
          largura * 0.045 * v,
          altura * 0.1 * v,
          0,
          r === 0 ? 0.2 : -0.2
        );
      }
    }
  }
  ctx.fillStyle = paleta.externo;
  ctx.fill('evenodd');
  ctx.clip('evenodd');

  ctx.fillStyle = paleta.medio;
  ctx.beginPath();
  adicionarContornoSuave(ctx, montarCortina(0.84, 0.94, 0.42));
  ctx.fill();

  const qtdF = cfg.nivel === 'baixa' ? 3 : cfg.nivel === 'media' ? 4 : 6;
  for (let i = 0; i < qtdF; i++) {
    const f = (i + 0.5) / qtdF;
    const px = lerp(-largura * 0.42, largura * 0.42, f);
    const comp = altura * lerp(0.45, 0.92, 0.5 + 0.5 * Math.sin(i * 2.1 + t * 5.2));
    const pts: Ponto[] = [
      { x: px, y: 2 },
      { x: px + Math.sin(t * 5.5 + i) * 3, y: comp * 0.48 },
      { x: px - Math.sin(t * 4.8 + i) * 2.5, y: comp }
    ];
    desenharLinhaFluxoFogo(
      ctx,
      pts,
      largura * 0.072,
      i % 2 === 0 ? paleta.destaque : paleta.miolo,
      0.94,
      0.28
    );
  }

  ctx.restore();
  ctx.restore();
}

/* ============================================================================
   9. Sistema leve de Gotas & Lascas de Chama Contínuas (60 fps)
   ============================================================================ */

export interface ParticulaFogo {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ay: number;
  atrito: number;
  vida: number;
  vidaMax: number;
  largura: number;
  comprimento: number;
  curvatura: number;
  tipo: 'gota' | 'fagulha-fluxo';
  paleta: PaletaFogoContinuo;
  aditivo: boolean;
}

export function emitirGotasFogo(
  lista: ParticulaFogo[],
  x: number,
  y: number,
  qtd: number,
  paleta: PaletaFogoContinuo = PALETA_FOGO_PADRAO,
  opcoes: {
    velMin?: number;
    velMax?: number;
    angMin?: number;
    angMax?: number;
    raioSpawn?: number;
    largMin?: number;
    largMax?: number;
    compMin?: number;
    compMax?: number;
    vidaMin?: number;
    vidaMax?: number;
    ay?: number;
    atrito?: number;
    tipo?: 'gota' | 'fagulha-fluxo';
    aditivo?: boolean;
  } = {}
): void {
  const {
    velMin = 40,
    velMax = 180,
    angMin = 0,
    angMax = Math.PI * 2,
    raioSpawn = 12,
    largMin = 4,
    largMax = 9,
    compMin = 10,
    compMax = 24,
    vidaMin = 0.25,
    vidaMax = 0.62,
    ay = -65,
    atrito = 0.93,
    tipo = 'gota',
    aditivo = tipo === 'fagulha-fluxo'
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
      largura: lerp(largMin, largMax, Math.random()),
      comprimento: lerp(compMin, compMax, Math.random()),
      curvatura: (Math.random() > 0.5 ? 1 : -1) * lerp(0.25, 0.72, Math.random()),
      tipo,
      paleta,
      aditivo
    });
  }
}

export function atualizarGotasFogo(lista: ParticulaFogo[], dt: number): void {
  for (let i = lista.length - 1; i >= 0; i--) {
    const p = lista[i];
    p.vida += dt;
    if (p.vida >= p.vidaMax) {
      lista.splice(i, 1);
      continue;
    }
    p.vy += p.ay * dt;
    const k = Math.pow(p.atrito, dt * 60);
    p.vx *= k;
    p.vy *= k;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}

export function desenharGotasFogo(
  ctx: CanvasRenderingContext2D,
  lista: ParticulaFogo[],
  camadaAditiva: boolean
): void {
  for (let i = 0; i < lista.length; i++) {
    const p = lista[i];
    if (p.aditivo !== camadaAditiva) continue;
    const t = limitar(p.vida / p.vidaMax, 0, 1);
    const esc = t < 0.14 ? lerp(0.45, 1, t / 0.14) : Math.pow(1 - (t - 0.14) / 0.86, 1.25);
    const alfa = t < 0.75 ? 1 : Math.max(0, 1 - (t - 0.75) / 0.25);
    if (esc <= 0.04 || alfa <= 0.02) continue;

    const ang = Math.atan2(p.vy, p.vx);
    if (p.tipo === 'gota') {
      desenharGotaChama(
        ctx,
        p.x,
        p.y,
        p.largura * esc,
        p.comprimento * esc,
        ang,
        p.curvatura,
        p.paleta,
        { alfa, comMiolo: esc > 0.45 }
      );
    } else {
      const comp = Math.max(p.comprimento * esc, Math.hypot(p.vx, p.vy) * 0.055);
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const nx = -sa;
      const ny = ca;
      const pts: Ponto[] = [
        { x: p.x - ca * comp * 0.65, y: p.y - sa * comp * 0.65 },
        {
          x: p.x + nx * p.curvatura * comp * 0.18,
          y: p.y + ny * p.curvatura * comp * 0.18
        },
        { x: p.x + ca * comp * 0.45, y: p.y + sa * comp * 0.45 }
      ];
      desenharLinhaFluxoFogo(ctx, pts, Math.max(1.5, p.largura * esc), p.paleta.destaque, alfa, 0.65);
      desenharLinhaFluxoFogo(ctx, pts.slice(1), Math.max(0.9, p.largura * 0.52 * esc), p.paleta.miolo, alfa, 0.55);
    }
  }
}
