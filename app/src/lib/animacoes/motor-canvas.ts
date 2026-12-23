import {
  obterConfigQualidade,
  type ConfigQualidade,
  type DefinicaoElemento,
  type ElementoMagia,
  type QualidadeAnimacao
} from './elementos';

export interface Ponto {
  x: number;
  y: number;
}

export type TipoParticula =
  | 'brasa'
  | 'labareda'
  | 'fumaca'
  | 'faisca'
  | 'cristal'
  | 'nevoa'
  | 'gota'
  | 'bolha'
  | 'sombra'
  | 'luz'
  | 'runa'
  | 'cruz'
  | 'poeira'
  | 'pedra'
  | 'estrela';

export interface Particula {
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
  cor: string;
  corSec?: string;
  corNuc?: string;
  alfa?: number;
  rot?: number;
  vRot?: number;
  tipo: TipoParticula;
  indice?: number;
}

export interface ContextoQuadro {
  ctx: CanvasRenderingContext2D;
  /** Tempo decorrido em ms. */
  tempoMs: number;
  /** Progresso normalizado 0..1 (para duração finita). */
  p: number;
  /** Delta de tempo em segundos (limitado para estabilidade). */
  dt: number;
  largura: number;
  altura: number;
  cfg: ConfigQualidade;
}

export function prefereMovimentoReduzido(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

export function limitar(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeOutCubic(t: number): number {
  const u = 1 - limitar(t, 0, 1);
  return 1 - u * u * u;
}

export function easeInOutQuad(t: number): number {
  const c = limitar(t, 0, 1);
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

export function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = limitar(t, 0, 1);
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

/** PRNG determinístico rápido (Mulberry32) para texturas e raios estáveis por quadro. */
export function criarRng(semente: number): () => number {
  let a = semente | 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Converte cor hex/CSS para rgba. Aceita #rgb, #rrggbb ou devolve a própria cor com globalAlpha.
 */
export function comAlfa(cor: string, alfa: number): string {
  const a = limitar(alfa, 0, 1);
  const c = cor.trim();
  if (c.startsWith('#')) {
    let hex = c.slice(1);
    if (hex.length === 3) {
      hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    }
    if (hex.length === 6) {
      const n = parseInt(hex, 16);
      const r = (n >> 16) & 255;
      const g = (n >> 8) & 255;
      const b = n & 255;
      return `rgba(${r},${g},${b},${a.toFixed(3)})`;
    }
  }
  return c;
}

/**
 * Resolve cores CSS (incluindo var(--...)) para uso seguro no Canvas 2D.
 */
export function resolverCorCss(cor: string | undefined, fallback: string): string {
  if (!cor) return fallback;
  const limpa = cor.trim();
  if (!limpa.startsWith('var(')) return limpa;
  if (typeof window === 'undefined' || typeof document === 'undefined') return fallback;
  const match = limpa.match(/^var\(\s*(--[^,\s)]+)\s*(?:,\s*([^)]+))?\)$/);
  if (!match) return fallback;
  const val = getComputedStyle(document.documentElement).getPropertyValue(match[1]).trim();
  return val || match[2]?.trim() || fallback;
}

/**
 * Inicia o loop de Canvas 2D respeitando qualidade, animar e prefers-reduced-motion.
 */
/** 0 = sem limite (um desenho por quadro da tela). */
let intervaloMinimo = 0;
export function definirFpsAnimacoes(fps: number): void {
  intervaloMinimo = fps > 0 ? 1000 / fps : 0;
}

export function iniciarLoopCanvas(opcoes: {
  canvas: HTMLCanvasElement | undefined;
  largura: number;
  altura: number;
  duracaoMs: number;
  qualidade?: QualidadeAnimacao;
  animar?: boolean;
  estaticoSeReduzido?: boolean;
  onQuadro: (q: ContextoQuadro) => void;
  onFim?: () => void;
}): () => void {
  const {
    canvas,
    largura,
    altura,
    duracaoMs,
    qualidade = 'alta',
    animar = true,
    estaticoSeReduzido = false,
    onQuadro,
    onFim
  } = opcoes;

  let cancelado = false;
  let terminou = false;
  let rafId = 0;
  let timerId = 0;

  const finalizar = () => {
    if (terminou || cancelado) return;
    terminou = true;
    onFim?.();
  };

  const reduzido = !animar || prefereMovimentoReduzido();
  const cfg = obterConfigQualidade(qualidade);

  if (!canvas || typeof window === 'undefined') {
    timerId = typeof window !== 'undefined' ? window.setTimeout(finalizar, 0) : 0;
    return () => {
      cancelado = true;
      if (timerId) window.clearTimeout(timerId);
    };
  }

  const dpr = Math.min(window.devicePixelRatio || 1, cfg.maxDpr);
  const w = Math.max(1, Math.round(largura));
  const h = Math.max(1, Math.round(altura));
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    timerId = window.setTimeout(finalizar, 0);
    return () => {
      cancelado = true;
      window.clearTimeout(timerId);
    };
  }

  if (reduzido) {
    if (estaticoSeReduzido) {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      onQuadro({ ctx, tempoMs: 0, p: 0.5, dt: 0, largura: w, altura: h, cfg });
      ctx.restore();
      return () => {
        cancelado = true;
      };
    }
    timerId = window.setTimeout(finalizar, 0);
    return () => {
      cancelado = true;
      window.clearTimeout(timerId);
    };
  }

  const inicio = performance.now();
  let ultimo = inicio;

  const passo = (agora: number) => {
    if (cancelado) return;
    // pula o desenho, mas nunca o último (a animação termina na hora certa); 1 ms de folga para o relógio da tela
    if (intervaloMinimo && agora - ultimo < intervaloMinimo - 1 && agora - inicio < duracaoMs) {
      rafId = window.requestAnimationFrame(passo);
      return;
    }
    const tempoMs = agora - inicio;
    const dt = Math.min(0.05, Math.max(0.001, (agora - ultimo) / 1000));
    ultimo = agora;
    const infinito = !Number.isFinite(duracaoMs);
    const p = infinito ? (tempoMs % 10000) / 10000 : limitar(tempoMs / duracaoMs, 0, 1);

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    onQuadro({ ctx, tempoMs, p, dt, largura: w, altura: h, cfg });
    ctx.restore();

    if (!infinito && tempoMs >= duracaoMs) {
      finalizar();
      return;
    }
    rafId = window.requestAnimationFrame(passo);
  };

  rafId = window.requestAnimationFrame(passo);

  return () => {
    cancelado = true;
    if (rafId) window.cancelAnimationFrame(rafId);
    if (timerId) window.clearTimeout(timerId);
  };
}

/** Calcula quantidade escalonada pela qualidade (garantindo mínimo). */
export function escalarQtd(base: number, cfg: ConfigQualidade, minimo = 2): number {
  return Math.max(minimo, Math.round(base * cfg.fatorParticulas));
}

/* ============================================================================
   Sistema de partículas leve (Canvas 2D)
   ============================================================================ */

export function atualizarEDesenharParticulas(
  ctx: CanvasRenderingContext2D,
  particulas: Particula[],
  dt: number,
  cfg: ConfigQualidade
): void {
  for (let i = particulas.length - 1; i >= 0; i--) {
    const pt = particulas[i];
    pt.vida += dt;
    if (pt.vida >= pt.vidaMax) {
      particulas.splice(i, 1);
      continue;
    }

    const t = pt.vida / pt.vidaMax;
    if (pt.ax) pt.vx += pt.ax * dt;
    if (pt.ay) pt.vy += pt.ay * dt;
    if (pt.atrito) {
      const f = Math.pow(pt.atrito, dt * 60);
      pt.vx *= f;
      pt.vy *= f;
    }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.vRot) pt.rot = (pt.rot ?? 0) + pt.vRot * dt;

    const tam = pt.tamanhoFim !== undefined ? lerp(pt.tamanho, pt.tamanhoFim, t) : pt.tamanho * (1 - t * 0.55);
    const baseAlfa = pt.alfa ?? 1;
    const curvaAlfa = t < 0.14 ? t / 0.14 : Math.pow(1 - (t - 0.14) / 0.86, 1.35);
    const alfa = limitar(baseAlfa * curvaAlfa, 0, 1);
    if (alfa <= 0.01 || tam <= 0.25) continue;

    ctx.save();
    ctx.globalAlpha = alfa;

    switch (pt.tipo) {
      case 'labareda': {
        ctx.globalCompositeOperation = 'lighter';
        const grad = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, tam);
        grad.addColorStop(0, pt.corNuc ?? '#fff6c7');
        grad.addColorStop(0.45, pt.cor);
        grad.addColorStop(0.82, pt.corSec ?? '#b81d0f');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, tam, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'brasa': {
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(pt.x, pt.y);
        const ang = Math.atan2(pt.vy, pt.vx);
        ctx.rotate(ang);
        ctx.fillStyle = pt.corNuc ?? '#fff6c7';
        ctx.beginPath();
        ctx.ellipse(0, 0, tam * 1.9, tam * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
        if (cfg.brilho) {
          ctx.fillStyle = comAlfa(pt.cor, 0.55);
          ctx.beginPath();
          ctx.arc(0, 0, tam * 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'fumaca':
      case 'nevoa':
      case 'sombra':
      case 'poeira': {
        const g = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, tam);
        g.addColorStop(0, comAlfa(pt.cor, 0.65));
        g.addColorStop(0.6, comAlfa(pt.corSec ?? pt.cor, 0.28));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, tam, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'faisca': {
        ctx.globalCompositeOperation = 'lighter';
        const ang = Math.atan2(pt.vy, pt.vx);
        const comp = Math.max(tam * 2.4, Math.hypot(pt.vx, pt.vy) * 0.045);
        ctx.strokeStyle = pt.corNuc ?? '#ffffff';
        ctx.lineWidth = Math.max(1.1, tam * 0.6);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pt.x - Math.cos(ang) * comp, pt.y - Math.sin(ang) * comp);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
        if (cfg.brilho) {
          ctx.strokeStyle = comAlfa(pt.cor, 0.7);
          ctx.lineWidth = Math.max(2.2, tam * 1.25);
          ctx.stroke();
        }
        break;
      }
      case 'cristal': {
        desenharCristalGelo(
          ctx,
          pt.x,
          pt.y,
          tam,
          pt.rot ?? 0,
          pt.corNuc ?? '#f2fcff',
          pt.cor,
          pt.corSec ?? '#1d6ec7',
          alfa
        );
        break;
      }
      case 'gota': {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(Math.atan2(pt.vy, pt.vx));
        ctx.fillStyle = pt.cor;
        ctx.beginPath();
        ctx.moveTo(tam * 1.5, 0);
        ctx.quadraticCurveTo(0, -tam * 0.85, -tam * 1.2, 0);
        ctx.quadraticCurveTo(0, tam * 0.85, tam * 1.5, 0);
        ctx.fill();
        ctx.fillStyle = pt.corNuc ?? '#f0ffcf';
        ctx.beginPath();
        ctx.arc(tam * 0.35, -tam * 0.18, tam * 0.28, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'bolha': {
        ctx.strokeStyle = pt.cor;
        ctx.fillStyle = comAlfa(pt.corSec ?? pt.cor, 0.32);
        ctx.lineWidth = Math.max(1, tam * 0.22);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, tam, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = pt.corNuc ?? '#f0ffcf';
        ctx.beginPath();
        ctx.arc(pt.x - tam * 0.3, pt.y - tam * 0.3, tam * 0.26, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'luz':
      case 'estrela': {
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot ?? 0);
        ctx.fillStyle = pt.cor;
        desenharEstrela4(ctx, tam * 1.45, tam * 0.34);
        ctx.fillStyle = pt.corNuc ?? '#ffffff';
        desenharEstrela4(ctx, tam * 0.85, tam * 0.22);
        break;
      }
      case 'cruz': {
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(pt.x, pt.y);
        ctx.fillStyle = pt.cor;
        const b = tam * 0.32;
        ctx.fillRect(-b, -tam, b * 2, tam * 2);
        ctx.fillRect(-tam, -b, tam * 2, b * 2);
        ctx.fillStyle = pt.corNuc ?? '#ffffff';
        ctx.fillRect(-b * 0.55, -tam * 0.72, b * 1.1, tam * 1.44);
        ctx.fillRect(-tam * 0.72, -b * 0.55, tam * 1.44, b * 1.1);
        break;
      }
      case 'runa': {
        ctx.globalCompositeOperation = 'lighter';
        desenharRunaArcana(ctx, pt.x, pt.y, tam, pt.indice ?? 0, pt.cor, pt.corNuc ?? '#ffffff', alfa, pt.rot ?? 0);
        break;
      }
      case 'pedra': {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot ?? 0);
        ctx.fillStyle = pt.cor;
        ctx.beginPath();
        ctx.moveTo(-tam, -tam * 0.4);
        ctx.lineTo(tam * 0.2, -tam * 0.9);
        ctx.lineTo(tam, -tam * 0.1);
        ctx.lineTo(tam * 0.5, tam * 0.85);
        ctx.lineTo(-tam * 0.7, tam * 0.6);
        ctx.closePath();
        ctx.fill();
        if (pt.corSec) {
          ctx.strokeStyle = pt.corSec;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        break;
      }
    }

    ctx.restore();
  }
}

export function desenharEstrela4(ctx: CanvasRenderingContext2D, rExt: number, rInt: number): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? rExt : rInt;
    const a = (i * Math.PI) / 4;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
}

/* ============================================================================
   Desenho procedural dos elementos (Fogo, Eletricidade, Frio, Ácido, Trevas,
   Luz, Essência, Cura, Neutro)
   ============================================================================ */

/** Labareda animada com núcleo claro, corpo laranja/vermelho e ponta ondulante. */
export function desenharLabareda(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  largura: number,
  altura: number,
  tempoSeg: number,
  paleta: DefinicaoElemento,
  fase = 0,
  angulo = -Math.PI / 2,
  alfa = 1
): void {
  const osc1 = Math.sin(tempoSeg * 17 + fase) * largura * 0.26;
  const osc2 = Math.cos(tempoSeg * 23 + fase * 1.7) * largura * 0.16;
  const h = altura * (0.9 + 0.14 * Math.sin(tempoSeg * 19 + fase * 0.8));

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angulo + Math.PI / 2);
  ctx.globalAlpha = limitar(alfa, 0, 1);
  ctx.globalCompositeOperation = 'lighter';

  // Camada externa (vermelho/laranja escuro)
  const gExt = ctx.createLinearGradient(0, largura * 0.25, 0, -h);
  gExt.addColorStop(0, paleta.cor);
  gExt.addColorStop(0.55, paleta.corSecundaria);
  gExt.addColorStop(1, 'rgba(180,25,10,0)');
  ctx.fillStyle = gExt;
  ctx.beginPath();
  ctx.moveTo(0, largura * 0.35);
  ctx.bezierCurveTo(-largura * 0.85, -h * 0.1, -largura * 0.5 + osc2, -h * 0.65, osc1, -h);
  ctx.bezierCurveTo(largura * 0.5 + osc2, -h * 0.65, largura * 0.85, -h * 0.1, 0, largura * 0.35);
  ctx.closePath();
  ctx.fill();

  // Camada média (laranja vivo)
  const gMed = ctx.createLinearGradient(0, largura * 0.2, 0, -h * 0.78);
  gMed.addColorStop(0, paleta.corNucleo);
  gMed.addColorStop(0.45, paleta.cor);
  gMed.addColorStop(1, 'rgba(255,100,20,0)');
  ctx.fillStyle = gMed;
  ctx.beginPath();
  ctx.moveTo(0, largura * 0.22);
  ctx.bezierCurveTo(-largura * 0.55, -h * 0.08, -largura * 0.32 + osc1 * 0.5, -h * 0.48, osc1 * 0.65, -h * 0.78);
  ctx.bezierCurveTo(largura * 0.32 + osc1 * 0.5, -h * 0.48, largura * 0.55, -h * 0.08, 0, largura * 0.22);
  ctx.closePath();
  ctx.fill();

  // Núcleo incandescente claro
  ctx.fillStyle = comAlfa(paleta.corNucleo, 0.92);
  ctx.beginPath();
  ctx.moveTo(0, largura * 0.12);
  ctx.bezierCurveTo(-largura * 0.28, -h * 0.05, -largura * 0.15, -h * 0.3, osc2 * 0.4, -h * 0.48);
  ctx.bezierCurveTo(largura * 0.15, -h * 0.3, largura * 0.28, -h * 0.05, 0, largura * 0.12);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/** Raio elétrico em zigue-zague com ramificações procedurais (redesenha a cada semente). */
export function desenharRaioEletrico(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  opcoes: {
    deslocamento?: number;
    segmentos?: number;
    ramificacoes?: number;
    cor?: string;
    corSec?: string;
    corNuc?: string;
    espessura?: number;
    semente?: number;
    alfa?: number;
    brilho?: boolean;
  } = {}
): void {
  const {
    deslocamento = 26,
    segmentos = 10,
    ramificacoes = 3,
    cor = '#ffe44d',
    corSec = '#4db8ff',
    corNuc = '#ffffff',
    espessura = 3,
    semente = 1,
    alfa = 1,
    brilho = true
  } = opcoes;

  const rng = criarRng(semente);
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) return;
  const nx = -dy / dist;
  const ny = dx / dist;

  const pts: Ponto[] = [{ x: x1, y: y1 }];
  for (let i = 1; i < segmentos; i++) {
    const f = i / segmentos;
    const envelope = Math.sin(f * Math.PI);
    const off = (rng() - 0.5) * 2 * deslocamento * (0.35 + 0.65 * envelope);
    pts.push({
      x: x1 + dx * f + nx * off,
      y: y1 + dy * f + ny * off
    });
  }
  pts.push({ x: x2, y: y2 });

  const trazar = (caminho: Ponto[], larg: number, estilo: string, op: number) => {
    ctx.beginPath();
    ctx.moveTo(caminho[0].x, caminho[0].y);
    for (let i = 1; i < caminho.length; i++) ctx.lineTo(caminho[i].x, caminho[i].y);
    ctx.strokeStyle = estilo;
    ctx.lineWidth = larg;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = limitar(op * alfa, 0, 1);
    ctx.stroke();
  };

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  if (brilho) {
    trazar(pts, espessura * 4.4, corSec, 0.24);
    trazar(pts, espessura * 2.4, cor, 0.52);
  } else {
    trazar(pts, espessura * 2.0, cor, 0.55);
  }
  trazar(pts, espessura, corNuc, 0.96);

  // Ramificações secundárias
  const numRamos = Math.max(0, Math.round(ramificacoes));
  for (let r = 0; r < numRamos; r++) {
    const idx = Math.floor(lerp(1, Math.max(2, pts.length - 2), rng()));
    const origem = pts[idx];
    const angBase = Math.atan2(dy, dx) + (rng() > 0.5 ? 1 : -1) * lerp(0.35, 1.05, rng());
    const compRamo = dist * lerp(0.16, 0.36, rng());
    const passos = 4;
    const ramo: Ponto[] = [origem];
    let rx = origem.x;
    let ry = origem.y;
    for (let s = 1; s <= passos; s++) {
      const a = angBase + (rng() - 0.5) * 0.7;
      rx += Math.cos(a) * (compRamo / passos);
      ry += Math.sin(a) * (compRamo / passos);
      ramo.push({ x: rx, y: ry });
    }
    if (brilho) trazar(ramo, espessura * 1.4, cor, 0.42);
    trazar(ramo, Math.max(0.9, espessura * 0.52), corNuc, 0.82);
  }

  ctx.restore();
}

/** Cristal/estilhaço de gelo facetado. */
export function desenharCristalGelo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tamanho: number,
  angulo: number,
  corNuc: string,
  cor: string,
  corSec: string,
  alfa = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angulo);
  ctx.globalAlpha = limitar(alfa, 0, 1);

  ctx.beginPath();
  ctx.moveTo(tamanho * 1.5, 0);
  ctx.lineTo(tamanho * 0.25, -tamanho * 0.55);
  ctx.lineTo(-tamanho * 1.15, 0);
  ctx.lineTo(tamanho * 0.25, tamanho * 0.55);
  ctx.closePath();

  const grad = ctx.createLinearGradient(-tamanho, -tamanho * 0.5, tamanho, tamanho * 0.5);
  grad.addColorStop(0, corSec);
  grad.addColorStop(0.5, cor);
  grad.addColorStop(1, corNuc);
  ctx.fillStyle = grad;
  ctx.fill();

  // Faceta brilhante superior
  ctx.fillStyle = comAlfa(corNuc, 0.75);
  ctx.beginPath();
  ctx.moveTo(tamanho * 1.5, 0);
  ctx.lineTo(tamanho * 0.25, -tamanho * 0.55);
  ctx.lineTo(-tamanho * 0.35, 0);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = comAlfa(corNuc, 0.85);
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();
}

/** Padrão de geada ramificada se espalhando a partir de (x, y). */
export function desenharGeada(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  raio: number,
  progresso: number,
  paleta: DefinicaoElemento,
  ramos = 6,
  alfa = 0.8
): void {
  const r = raio * limitar(progresso, 0, 1);
  if (r < 2) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = limitar(alfa, 0, 1);
  ctx.strokeStyle = paleta.corNucleo;
  ctx.lineCap = 'round';

  for (let i = 0; i < ramos; i++) {
    const a = (i * Math.PI * 2) / ramos;
    ctx.save();
    ctx.rotate(a);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = paleta.cor;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(r, 0);
    ctx.stroke();

    ctx.lineWidth = 1.1;
    ctx.strokeStyle = paleta.corNucleo;
    for (let k = 1; k <= 3; k++) {
      const d = r * (k * 0.27);
      const b = r * (0.26 - k * 0.045);
      ctx.beginPath();
      ctx.moveTo(d, 0);
      ctx.lineTo(d + b * 0.65, -b);
      ctx.moveTo(d, 0);
      ctx.lineTo(d + b * 0.65, b);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

/** Tentáculo sinuoso de trevas emergindo de (x0, y0). */
export function desenharTentaculo(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  angulo: number,
  comprimento: number,
  espessura: number,
  tempoSeg: number,
  fase: number,
  paleta: DefinicaoElemento,
  alfa = 1
): void {
  const segs = 10;
  const esq: Ponto[] = [];
  const dir: Ponto[] = [];
  const ca = Math.cos(angulo);
  const sa = Math.sin(angulo);
  const nx = -sa;
  const ny = ca;

  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const onda = Math.sin(f * 5.2 - tempoSeg * 7.5 + fase) * comprimento * 0.16 * f;
    const cx = x0 + ca * comprimento * f + nx * onda;
    const cy = y0 + sa * comprimento * f + ny * onda;
    const w = espessura * Math.pow(1 - f, 0.85);
    esq.push({ x: cx + nx * w, y: cy + ny * w });
    dir.push({ x: cx - nx * w, y: cy - ny * w });
  }

  ctx.save();
  ctx.globalAlpha = limitar(alfa, 0, 1);

  // Halo sombrio
  ctx.beginPath();
  ctx.moveTo(esq[0].x, esq[0].y);
  for (let i = 1; i <= segs; i++) ctx.lineTo(esq[i].x, esq[i].y);
  for (let i = segs; i >= 0; i--) ctx.lineTo(dir[i].x, dir[i].y);
  ctx.closePath();

  const grad = ctx.createLinearGradient(x0, y0, x0 + ca * comprimento, y0 + sa * comprimento);
  grad.addColorStop(0, '#0d0417');
  grad.addColorStop(0.55, paleta.corSecundaria);
  grad.addColorStop(1, paleta.cor);
  ctx.fillStyle = grad;
  ctx.fill();

  // Veio luminoso violeta sutil
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  for (let i = 1; i <= segs; i++) {
    const mx = (esq[i].x + dir[i].x) * 0.5;
    const my = (esq[i].y + dir[i].y) * 0.5;
    ctx.lineTo(mx, my);
  }
  ctx.strokeStyle = comAlfa(paleta.corNucleo, 0.35);
  ctx.lineWidth = Math.max(1, espessura * 0.22);
  ctx.stroke();

  ctx.restore();
}

/** Halo de luz com raios solares girando. */
export function desenharHaloLuz(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  raio: number,
  qtdRaios: number,
  tempoSeg: number,
  paleta: DefinicaoElemento,
  alfa = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = limitar(alfa, 0, 1);
  ctx.globalCompositeOperation = 'lighter';

  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, raio);
  g.addColorStop(0, paleta.corNucleo);
  g.addColorStop(0.35, comAlfa(paleta.cor, 0.72));
  g.addColorStop(0.75, comAlfa(paleta.corSecundaria, 0.22));
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, raio, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(tempoSeg * 0.65);
  for (let i = 0; i < qtdRaios; i++) {
    const a = (i * Math.PI * 2) / qtdRaios;
    const comp = raio * (i % 2 === 0 ? 1.15 : 0.82);
    const w = raio * (i % 2 === 0 ? 0.08 : 0.045);
    ctx.save();
    ctx.rotate(a);
    const gr = ctx.createLinearGradient(0, 0, comp, 0);
    gr.addColorStop(0, comAlfa(paleta.corNucleo, 0.85));
    gr.addColorStop(0.5, comAlfa(paleta.cor, 0.35));
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(0, -w * 0.4);
    ctx.lineTo(comp, -w);
    ctx.lineTo(comp, w);
    ctx.lineTo(0, w * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/** Runa arcana geométrica original (6 glifos distintos). */
export function desenharRunaArcana(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tamanho: number,
  indice: number,
  cor: string,
  corNuc: string,
  alfa = 1,
  rot = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = limitar(alfa, 0, 1);
  ctx.strokeStyle = cor;
  ctx.lineWidth = Math.max(1.2, tamanho * 0.16);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const r = tamanho;
  const tipo = Math.abs(indice) % 6;
  ctx.beginPath();
  if (tipo === 0) {
    // Losango + haste vertical
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.7, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.7, 0);
    ctx.closePath();
    ctx.moveTo(0, -r * 1.15);
    ctx.lineTo(0, r * 1.15);
  } else if (tipo === 1) {
    // Triângulo + barra
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.85, r * 0.7);
    ctx.lineTo(-r * 0.85, r * 0.7);
    ctx.closePath();
    ctx.moveTo(-r * 0.65, -r * 0.1);
    ctx.lineTo(r * 0.65, -r * 0.1);
  } else if (tipo === 2) {
    // Cruz arcana com aro
    ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
  } else if (tipo === 3) {
    // Seta dupla
    ctx.moveTo(-r * 0.5, -r * 0.7);
    ctx.lineTo(r * 0.5, 0);
    ctx.lineTo(-r * 0.5, r * 0.7);
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
  } else if (tipo === 4) {
    // Ampulheta rúnica
    ctx.moveTo(-r * 0.7, -r * 0.85);
    ctx.lineTo(r * 0.7, -r * 0.85);
    ctx.lineTo(-r * 0.7, r * 0.85);
    ctx.lineTo(r * 0.7, r * 0.85);
  } else {
    // Arco crescente + ponto
    ctx.arc(0, 0, r * 0.75, -Math.PI * 0.7, Math.PI * 0.7);
    ctx.moveTo(-r * 0.35, 0);
    ctx.lineTo(r * 0.75, 0);
  }
  ctx.stroke();

  ctx.strokeStyle = corNuc;
  ctx.lineWidth = Math.max(0.7, tamanho * 0.08);
  ctx.stroke();
  ctx.restore();
}

/** Selo arcano concêntrico com polígonos e runas ao redor. */
export function desenharSeloArcano(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  raio: number,
  rot: number,
  paleta: DefinicaoElemento,
  alfa = 0.85,
  complexidade: 'simples' | 'rico' = 'rico'
): void {
  if (raio < 3 || alfa <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = limitar(alfa, 0, 1);
  ctx.globalCompositeOperation = 'lighter';

  // Anel externo
  ctx.strokeStyle = paleta.cor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, raio, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = comAlfa(paleta.corNucleo, 0.7);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, raio * 0.86, 0, Math.PI * 2);
  ctx.stroke();

  // Polígono inscrito (estrela de 6 pontas)
  ctx.strokeStyle = comAlfa(paleta.corSecundaria, 0.85);
  ctx.lineWidth = 1.35;
  for (let g = 0; g < 2; g++) {
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + (g * Math.PI) / 3;
      const px = Math.cos(a) * raio * 0.84;
      const py = Math.sin(a) * raio * 0.84;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }

  if (complexidade === 'rico') {
    const qtd = 6;
    for (let i = 0; i < qtd; i++) {
      const a = (i * Math.PI * 2) / qtd;
      desenharRunaArcana(
        ctx,
        Math.cos(a) * raio * 0.93,
        Math.sin(a) * raio * 0.93,
        Math.max(4, raio * 0.085),
        i,
        paleta.cor,
        paleta.corNucleo,
        alfa * 0.9,
        a + Math.PI / 2
      );
    }
  }

  ctx.restore();
}

/** Onda de choque dupla (anel principal + brilho interno). */
export function desenharOndaChoque(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  raio: number,
  espessura: number,
  cor: string,
  corNuc: string,
  alfa: number
): void {
  if (raio <= 0.5 || alfa <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = limitar(alfa, 0, 1);
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = cor;
  ctx.lineWidth = espessura;
  ctx.beginPath();
  ctx.arc(x, y, raio, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = corNuc;
  ctx.lineWidth = Math.max(1, espessura * 0.4);
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.5, raio - espessura * 0.35), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Emite um lote de partículas autênticas para qualquer um dos 9 elementos. */
export function emitirParticulasElementais(
  lista: Particula[],
  x: number,
  y: number,
  qtd: number,
  elemento: ElementoMagia,
  paleta: DefinicaoElemento,
  opcoes: {
    velMin?: number;
    velMax?: number;
    angMin?: number;
    angMax?: number;
    raioSpawn?: number;
    escala?: number;
    vidaMin?: number;
    vidaMax?: number;
  } = {}
): void {
  const {
    velMin = 30,
    velMax = 150,
    angMin = 0,
    angMax = Math.PI * 2,
    raioSpawn = 8,
    escala = 1,
    vidaMin = 0.25,
    vidaMax = 0.65
  } = opcoes;

  for (let i = 0; i < qtd; i++) {
    const a = lerp(angMin, angMax, Math.random());
    const vel = lerp(velMin, velMax, Math.random());
    const dist = Math.random() * raioSpawn;
    const sx = x + Math.cos(a) * dist;
    const sy = y + Math.sin(a) * dist;
    const vidaMaxP = lerp(vidaMin, vidaMax, Math.random());

    switch (elemento) {
      case 'fogo': {
        const r = Math.random();
        if (r < 0.42) {
          lista.push({
            x: sx,
            y: sy,
            vx: Math.cos(a) * vel * 0.75,
            vy: Math.sin(a) * vel * 0.75 - 35 * escala,
            ay: -75 * escala,
            atrito: 0.94,
            vida: 0,
            vidaMax: vidaMaxP * 0.9,
            tamanho: lerp(7, 16, Math.random()) * escala,
            tamanhoFim: 2 * escala,
            cor: paleta.cor,
            corSec: paleta.corSecundaria,
            corNuc: paleta.corNucleo,
            tipo: 'labareda'
          });
        } else if (r < 0.8) {
          lista.push({
            x: sx,
            y: sy,
            vx: Math.cos(a) * vel * 1.25,
            vy: Math.sin(a) * vel * 1.25 - 45 * escala,
            ay: -60 * escala,
            atrito: 0.96,
            vida: 0,
            vidaMax: vidaMaxP * 1.15,
            tamanho: lerp(1.6, 3.6, Math.random()) * escala,
            cor: paleta.cor,
            corNuc: paleta.corNucleo,
            tipo: 'brasa'
          });
        } else {
          lista.push({
            x: sx,
            y: sy,
            vx: Math.cos(a) * vel * 0.45,
            vy: Math.sin(a) * vel * 0.45 - 50 * escala,
            atrito: 0.95,
            vida: 0,
            vidaMax: vidaMaxP * 1.3,
            tamanho: lerp(8, 16, Math.random()) * escala,
            tamanhoFim: lerp(18, 28, Math.random()) * escala,
            cor: paleta.corFumaca,
            alfa: 0.42,
            tipo: 'fumaca'
          });
        }
        break;
      }
      case 'eletricidade': {
        lista.push({
          x: sx,
          y: sy,
          vx: Math.cos(a) * vel * 1.65,
          vy: Math.sin(a) * vel * 1.65,
          atrito: 0.9,
          vida: 0,
          vidaMax: vidaMaxP * 0.65,
          tamanho: lerp(1.5, 3.2, Math.random()) * escala,
          cor: Math.random() > 0.35 ? paleta.cor : paleta.corSecundaria,
          corNuc: '#ffffff',
          tipo: 'faisca'
        });
        break;
      }
      case 'frio': {
        const ehCristal = Math.random() < 0.62;
        lista.push({
          x: sx,
          y: sy,
          vx: Math.cos(a) * vel * (ehCristal ? 1.1 : 0.45),
          vy: Math.sin(a) * vel * (ehCristal ? 1.1 : 0.45),
          atrito: 0.93,
          vida: 0,
          vidaMax: vidaMaxP * (ehCristal ? 1.0 : 1.35),
          tamanho: (ehCristal ? lerp(4.5, 9.5, Math.random()) : lerp(10, 22, Math.random())) * escala,
          tamanhoFim: ehCristal ? 2 * escala : 26 * escala,
          cor: ehCristal ? paleta.cor : paleta.corFumaca,
          corSec: paleta.corSecundaria,
          corNuc: paleta.corNucleo,
          rot: a,
          vRot: (Math.random() - 0.5) * 7,
          alfa: ehCristal ? 0.95 : 0.38,
          tipo: ehCristal ? 'cristal' : 'nevoa'
        });
        break;
      }
      case 'acido': {
        const r = Math.random();
        const tipo: TipoParticula = r < 0.5 ? 'gota' : r < 0.8 ? 'bolha' : 'fumaca';
        lista.push({
          x: sx,
          y: sy,
          vx: Math.cos(a) * vel * (tipo === 'gota' ? 1.1 : 0.35),
          vy: Math.sin(a) * vel * (tipo === 'gota' ? 1.1 : 0.35) + (tipo === 'gota' ? 40 : -35) * escala,
          ay: (tipo === 'gota' ? 110 : -35) * escala,
          atrito: 0.95,
          vida: 0,
          vidaMax: vidaMaxP * (tipo === 'fumaca' ? 1.25 : 0.95),
          tamanho: (tipo === 'fumaca' ? lerp(9, 18, Math.random()) : lerp(3, 6.5, Math.random())) * escala,
          tamanhoFim: tipo === 'bolha' ? lerp(5, 9, Math.random()) * escala : undefined,
          cor: tipo === 'fumaca' ? paleta.corFumaca : paleta.cor,
          corSec: paleta.corSecundaria,
          corNuc: paleta.corNucleo,
          alfa: tipo === 'fumaca' ? 0.4 : 0.95,
          tipo
        });
        break;
      }
      case 'trevas': {
        const ehFumaca = Math.random() < 0.65;
        lista.push({
          x: sx,
          y: sy,
          vx: Math.cos(a) * vel * (ehFumaca ? 0.55 : 0.95),
          vy: Math.sin(a) * vel * (ehFumaca ? 0.55 : 0.95) - 18 * escala,
          atrito: 0.94,
          vida: 0,
          vidaMax: vidaMaxP * 1.25,
          tamanho: (ehFumaca ? lerp(10, 22, Math.random()) : lerp(3, 6, Math.random())) * escala,
          tamanhoFim: ehFumaca ? 28 * escala : 1.5 * escala,
          cor: ehFumaca ? paleta.corSecundaria : paleta.cor,
          corSec: '#0a0314',
          corNuc: paleta.corNucleo,
          alfa: ehFumaca ? 0.7 : 0.9,
          tipo: ehFumaca ? 'sombra' : 'brasa'
        });
        break;
      }
      case 'luz': {
        lista.push({
          x: sx,
          y: sy,
          vx: Math.cos(a) * vel * 0.95,
          vy: Math.sin(a) * vel * 0.95,
          atrito: 0.93,
          vida: 0,
          vidaMax: vidaMaxP,
          tamanho: lerp(3.5, 8.5, Math.random()) * escala,
          cor: paleta.cor,
          corNuc: paleta.corNucleo,
          rot: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 4,
          tipo: 'luz'
        });
        break;
      }
      case 'essencia': {
        const ehRuna = Math.random() < 0.35;
        lista.push({
          x: sx,
          y: sy,
          vx: Math.cos(a) * vel * (ehRuna ? 0.65 : 1.05),
          vy: Math.sin(a) * vel * (ehRuna ? 0.65 : 1.05),
          atrito: 0.94,
          vida: 0,
          vidaMax: vidaMaxP * 1.1,
          tamanho: (ehRuna ? lerp(5, 9, Math.random()) : lerp(3, 6.5, Math.random())) * escala,
          cor: Math.random() > 0.45 ? paleta.cor : paleta.corSecundaria,
          corNuc: paleta.corNucleo,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 4,
          indice: i,
          tipo: ehRuna ? 'runa' : 'estrela'
        });
        break;
      }
      case 'cura': {
        const ehCruz = Math.random() < 0.38;
        lista.push({
          x: sx,
          y: sy,
          vx: Math.cos(a) * vel * 0.35,
          vy: -lerp(35, 95, Math.random()) * escala,
          atrito: 0.97,
          vida: 0,
          vidaMax: vidaMaxP * 1.25,
          tamanho: lerp(4, 7.5, Math.random()) * escala,
          cor: Math.random() > 0.35 ? paleta.cor : paleta.corSecundaria,
          corNuc: paleta.corNucleo,
          tipo: ehCruz ? 'cruz' : 'luz'
        });
        break;
      }
      default: {
        lista.push({
          x: sx,
          y: sy,
          vx: Math.cos(a) * vel,
          vy: Math.sin(a) * vel,
          atrito: 0.92,
          vida: 0,
          vidaMax: vidaMaxP * 0.85,
          tamanho: lerp(2, 4.5, Math.random()) * escala,
          cor: paleta.cor,
          corNuc: paleta.corNucleo,
          tipo: 'faisca'
        });
        break;
      }
    }
  }
}

/* ============================================================================
   Desenho realista com textura para projéteis físicos (flecha/virote/arremesso)
   ============================================================================ */

export function desenharProjetilFisico(
  ctx: CanvasRenderingContext2D,
  tipo: 'flecha' | 'virote' | 'arremesso',
  escala: number,
  corPena: string,
  anguloGiro = 0
): void {
  ctx.save();
  ctx.scale(escala, escala);

  if (tipo === 'flecha') {
    // Empenas com textura de barbas de pena
    const desenharPena = (sinal: number) => {
      ctx.save();
      const gp = ctx.createLinearGradient(-44, 0, -24, sinal * 8);
      gp.addColorStop(0, '#f3ede0');
      gp.addColorStop(0.55, corPena);
      gp.addColorStop(1, '#5c2a1e');
      ctx.fillStyle = gp;
      ctx.beginPath();
      ctx.moveTo(-26, sinal * 1);
      ctx.lineTo(-42, sinal * 7.5);
      ctx.lineTo(-46, sinal * 5.2);
      ctx.lineTo(-42, sinal * 1);
      ctx.closePath();
      ctx.fill();

      // Riscos das barbas da pena
      ctx.strokeStyle = 'rgba(20,16,12,0.42)';
      ctx.lineWidth = 0.7;
      for (let k = 0; k < 4; k++) {
        const bx = -29 - k * 3.5;
        ctx.beginPath();
        ctx.moveTo(bx, sinal * 1.2);
        ctx.lineTo(bx - 3.5, sinal * 6.2);
        ctx.stroke();
      }
      ctx.restore();
    };
    desenharPena(-1);
    desenharPena(1);

    // Haste de madeira com gradiente e veios
    const gMad = ctx.createLinearGradient(-44, -2, -44, 2);
    gMad.addColorStop(0, '#d2a673');
    gMad.addColorStop(0.45, '#9b6b3c');
    gMad.addColorStop(1, '#59381c');
    ctx.fillStyle = gMad;
    ctx.fillRect(-44, -1.6, 54, 3.2);

    // Amarração de corda (empenas e ponta)
    ctx.fillStyle = '#3a2214';
    ctx.fillRect(-27, -2.0, 2.8, 4.0);
    ctx.fillRect(6, -2.1, 3.2, 4.2);

    // Ponta metálica forjada com chanfro brilhante
    const gMetSup = ctx.createLinearGradient(7, -5, 24, 0);
    gMetSup.addColorStop(0, '#8d99a6');
    gMetSup.addColorStop(0.5, '#e8eff5');
    gMetSup.addColorStop(1, '#ffffff');
    ctx.fillStyle = gMetSup;
    ctx.beginPath();
    ctx.moveTo(6, -4.8);
    ctx.lineTo(24, 0);
    ctx.lineTo(9, 0);
    ctx.closePath();
    ctx.fill();

    const gMetInf = ctx.createLinearGradient(7, 0, 24, 5);
    gMetInf.addColorStop(0, '#3e4752');
    gMetInf.addColorStop(0.6, '#6e7b8a');
    gMetInf.addColorStop(1, '#b8c4d1');
    ctx.fillStyle = gMetInf;
    ctx.beginPath();
    ctx.moveTo(6, 4.8);
    ctx.lineTo(24, 0);
    ctx.lineTo(9, 0);
    ctx.closePath();
    ctx.fill();
  } else if (tipo === 'virote') {
    // Aletas curtas e robustas de couro/pena escura
    for (const sinal of [-1, 1]) {
      ctx.fillStyle = corPena;
      ctx.beginPath();
      ctx.moveTo(-14, sinal * 1.6);
      ctx.lineTo(-27, sinal * 6.8);
      ctx.lineTo(-29, sinal * 4.5);
      ctx.lineTo(-25, sinal * 1.6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    // Haste mais curta e grossa de madeira escura
    const gMad = ctx.createLinearGradient(-28, -2.6, -28, 2.6);
    gMad.addColorStop(0, '#b88652');
    gMad.addColorStop(0.5, '#7a4f28');
    gMad.addColorStop(1, '#3d2410');
    ctx.fillStyle = gMad;
    ctx.fillRect(-28, -2.5, 34, 5.0);

    // Colar metálico reforçado
    ctx.fillStyle = '#5c6670';
    ctx.fillRect(3, -3.1, 4.5, 6.2);

    // Ponta piramidal pesada de aço (perfura-armadura)
    ctx.fillStyle = '#e5edf4';
    ctx.beginPath();
    ctx.moveTo(5, -5.8);
    ctx.lineTo(23, 0);
    ctx.lineTo(7, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#4c5763';
    ctx.beginPath();
    ctx.moveTo(5, 5.8);
    ctx.lineTo(23, 0);
    ctx.lineTo(7, 0);
    ctx.closePath();
    ctx.fill();
  } else {
    // Adaga de arremesso girando com rastro circular metálico
    ctx.save();
    ctx.strokeStyle = 'rgba(230,240,255,0.34)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 17, anguloGiro - 1.9, anguloGiro);
    ctx.stroke();

    ctx.rotate(anguloGiro);

    // Pomo metálico
    ctx.fillStyle = '#a68846';
    ctx.beginPath();
    ctx.arc(-16, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Cabo envolto em couro marrom com ranhuras
    ctx.fillStyle = '#593319';
    ctx.fillRect(-14.5, -2.2, 10, 4.4);
    ctx.strokeStyle = '#2e180b';
    ctx.lineWidth = 0.9;
    for (let x = -13; x <= -6; x += 2.5) {
      ctx.beginPath();
      ctx.moveTo(x, -2.2);
      ctx.lineTo(x + 1, 2.2);
      ctx.stroke();
    }

    // Guarda em latão/ferro
    ctx.fillStyle = '#c4a456';
    ctx.fillRect(-5, -6.5, 2.8, 13);

    // Lâmina de aço forjado (dois gumes)
    const gLam1 = ctx.createLinearGradient(-2, -4, 19, 0);
    gLam1.addColorStop(0, '#c7d3de');
    gLam1.addColorStop(0.5, '#ffffff');
    gLam1.addColorStop(1, '#dce6f0');
    ctx.fillStyle = gLam1;
    ctx.beginPath();
    ctx.moveTo(-2.2, -3.8);
    ctx.lineTo(18.5, 0);
    ctx.lineTo(-2.2, 0);
    ctx.closePath();
    ctx.fill();

    const gLam2 = ctx.createLinearGradient(-2, 0, 19, 4);
    gLam2.addColorStop(0, '#4f5b66');
    gLam2.addColorStop(0.6, '#7f8f9e');
    gLam2.addColorStop(1, '#b8c6d4');
    ctx.fillStyle = gLam2;
    ctx.beginPath();
    ctx.moveTo(-2.2, 3.8);
    ctx.lineTo(18.5, 0);
    ctx.lineTo(-2.2, 0);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  ctx.restore();
}
