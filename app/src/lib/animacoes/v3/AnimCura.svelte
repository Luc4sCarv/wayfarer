<script lang="ts">
  import { onMount } from 'svelte';
  import {
    PALETAS_CEL,
    resolverElemento,
    type ElementoMagia,
    type PaletaCel4,
    type QualidadeAnimacao
  } from '../elementos';
  import {
    atualizarFragmentosCel,
    cadenciaFlipbook,
    desenharAnelPerspectivaCel,
    desenharBaseContatoChao,
    desenharFitaVariavelCel,
    desenharFragmentosCel,
    desenharSpriteBrilho,
    emitirFragmentosErosao,
    escalarQtdCel,
    executarPipelineCel,
    obterConfigCel,
    type FragmentoCel
  } from '../formas-cel';
  import {
    easeOutCubic,
    iniciarLoopCanvas,
    lerp,
    limitar,
    resolverCorCss,
    type Ponto
  } from '../motor-canvas';

  interface Props {
    /** Coordenada X do centro do alvo, em pixels. */
    x: number;
    /** Coordenada Y do centro do alvo, em pixels. */
    y: number;
    /** Diâmetro total do efeito em pixels (padrão: 112). */
    tamanho?: number;
    /** Elemento mágico (padrão: 'cura' — verde-luz). */
    elemento?: ElementoMagia;
    /** Cor manual opcional (tem prioridade sobre o elemento). */
    cor?: string;
    /** Qualidade gráfica ('alta' | 'media' | 'baixa'). */
    qualidade?: QualidadeAnimacao;
    /** Se false (ou prefers-reduced-motion), pula a animação e encerra direto. */
    animar?: boolean;
    /** Callback chamado uma única vez ao concluir. */
    onfim?: () => void;
  }

  let {
    x,
    y,
    tamanho = 112,
    elemento = 'cura',
    cor = undefined,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const caixa = $derived(Math.max(196, Math.round(tamanho * 2.05)));
  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  interface CruzCuraCel {
    x: number;
    y: number;
    vx: number;
    vy: number;
    tam: number;
    vida: number;
    vidaMax: number;
    dourada: boolean;
  }

  function resolverPaletaCura(el: ElementoMagia, corManual?: string): PaletaCel4 {
    const corRes = corManual?.trim() ? resolverCorCss(corManual, '') : '';
    if (!corRes) return PALETAS_CEL[el] ?? PALETAS_CEL.cura;

    const c = corRes.trim();
    let r = 120;
    let g = 245;
    let b = 178;
    if (c.startsWith('#')) {
      let hex = c.slice(1);
      if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
      if (hex.length === 6) {
        const n = parseInt(hex, 16);
        if (!Number.isNaN(n)) {
          r = (n >> 16) & 255;
          g = (n >> 8) & 255;
          b = n & 255;
        }
      }
    } else {
      const m = c.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
      if (m) {
        r = Number(m[1]);
        g = Number(m[2]);
        b = Number(m[3]);
      } else {
        return resolverElemento(el, corRes).cel;
      }
    }
    const toHex = (rr: number, gg: number, bb: number) =>
      `#${[rr, gg, bb]
        .map((v) => Math.round(limitar(v, 0, 255)).toString(16).padStart(2, '0'))
        .join('')}`;
    const mix = (r2: number, g2: number, b2: number, t: number) =>
      toHex(lerp(r, r2, t), lerp(g, g2, t), lerp(b, b2, t));

    return {
      nucleo: '#f8fff9',
      claro: toHex(r, g, b),
      medio: mix(14, 72, 48, 0.36),
      escuro: mix(10, 32, 24, 0.76),
      fumacaEscura: '#17382b',
      fumacaMedia: '#37735a',
      fumacaLuz: mix(255, 255, 245, 0.45)
    };
  }

  function desenharCruzCel(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    tam: number,
    corContorno: string,
    corCorpo: string,
    corNucleo: string,
    alfa: number
  ): void {
    if (tam <= 1 || alfa <= 0.02) return;
    ctx.save();
    ctx.translate(px, py);
    ctx.globalAlpha = limitar(alfa, 0, 1);

    const b = tam * 0.36;
    const pad = Math.max(1.3, tam * 0.2);

    ctx.fillStyle = corContorno;
    ctx.fillRect(-b - pad, -tam - pad, (b + pad) * 2, (tam + pad) * 2);
    ctx.fillRect(-tam - pad, -b - pad, (tam + pad) * 2, (b + pad) * 2);

    ctx.fillStyle = corCorpo;
    ctx.fillRect(-b, -tam, b * 2, tam * 2);
    ctx.fillRect(-tam, -b, tam * 2, b * 2);

    ctx.fillStyle = corNucleo;
    ctx.fillRect(-b * 0.45, -tam * 0.68, b * 0.9, tam * 1.36);
    ctx.fillRect(-tam * 0.68, -b * 0.45, tam * 1.36, b * 0.9);

    ctx.restore();
  }

  onMount(() => {
    const pal = resolverPaletaCura(elemento, cor);
    const palLuz = PALETAS_CEL.luz;
    const cfgCel = obterConfigCel(qualidade);
    const r = tamanho * 0.5;
    const escalaY = 0.56;

    const fragmentos: FragmentoCel[] = [];
    const cruzes: CruzCuraCel[] = [];
    let pulso = false;
    let acum = 0;

    const extrairEspiral = (
      cx: number,
      cy: number,
      idxFita: number,
      totalFitas: number,
      tSeg: number,
      progresso: number,
      querFrente: boolean
    ): Ponto[][] => {
      const segs: Ponto[][] = [];
      let atual: Ponto[] = [];
      const passos = 22;
      const altMax = r * 1.55 * easeOutCubic(limitar(progresso * 1.65, 0, 1));
      for (let s = 0; s <= passos; s++) {
        const f = s / passos;
        const a = f * Math.PI * 2.5 + tSeg * 4.5 + (idxFita * Math.PI * 2) / totalFitas;
        const raioAt = r * (0.86 - f * 0.34);
        const sa = Math.sin(a);
        const px = cx + Math.cos(a) * raioAt;
        const py = cy + r * 0.32 - f * altMax + sa * raioAt * 0.24;
        if ((sa >= 0) === querFrente) {
          atual.push({ x: px, y: py });
        } else if (atual.length >= 2) {
          segs.push(atual);
          atual = [];
        } else {
          atual = [];
        }
      }
      if (atual.length >= 2) segs.push(atual);
      return segs;
    };

    const emitirCruzes = (cx: number, cy: number, qtd: number) => {
      for (let i = 0; i < qtd; i++) {
        cruzes.push({
          x: cx + (Math.random() - 0.5) * r * 1.35,
          y: cy + lerp(-r * 0.12, r * 0.44, Math.random()),
          vx: (Math.random() - 0.5) * 16,
          vy: -lerp(38, 98, Math.random()),
          tam: lerp(4, 7.6, Math.random()),
          vida: 0,
          vidaMax: lerp(0.4, 0.72, Math.random()),
          dourada: i % 3 === 0
        });
      }
    };

    return iniciarLoopCanvas({
      canvas,
      largura: caixa,
      altura: caixa,
      duracaoMs: 960,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt, largura, altura }) => {
        const cx = largura / 2;
        const cy = altura / 2 + r * 0.1;
        const tSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarFragmentosCel(fragmentos, dt);

        for (let i = cruzes.length - 1; i >= 0; i--) {
          const c = cruzes[i];
          c.vida += dt;
          if (c.vida >= c.vidaMax) {
            cruzes.splice(i, 1);
            continue;
          }
          c.x += c.vx * dt;
          c.y += c.vy * dt;
        }

        const seloEsc = easeOutCubic(limitar(p / 0.24, 0, 1));
        const alfa = p < 0.14 ? p / 0.14 : p < 0.72 ? 1 : Math.max(0, (1 - p) / 0.28);
        const erosao = p < 0.58 ? 0 : limitar((p - 0.58) / 0.4, 0, 1);

        if (!pulso && p >= 0.12) {
          pulso = true;
          emitirCruzes(cx, cy, escalarQtdCel(7, cfgCel, 3));
          emitirFragmentosErosao(fragmentos, cx, cy, escalarQtdCel(12, cfgCel, 4), 'fagulha-cel', pal, {
            velMin: 35,
            velMax: 115,
            angMin: -Math.PI * 0.88,
            angMax: -Math.PI * 0.12,
            raioSpawn: r * 0.55,
            tamMin: 2,
            tamMax: 4,
            vidaMin: 0.28,
            vidaMax: 0.58,
            ay: -35,
            atrito: 0.96,
            corOverride: pal.claro,
            aditivo: true
          });
        }

        acum += dt;
        if (p > 0.1 && p < 0.72 && acum > (cfgCel.nivel === 'baixa' ? 0.1 : 0.048)) {
          acum = 0;
          emitirCruzes(cx, cy, 1);
        }

        const totalFitas = cfgCel.nivel === 'baixa' ? 2 : 3;

        executarPipelineCel(ctx, {
          // CAMADA 1: Halo de contato no solo + anéis traseiros + fitas espirais traseiras
          fundoEscuro: () => {
            desenharBaseContatoChao(ctx, cx, cy + r * 0.22, r * 1.02 * seloEsc, {
              escalaY,
              corSombra: pal.escuro,
              corBorda: pal.medio,
              corNucleo: p < 0.6 ? pal.claro : undefined,
              alfa: alfa * 0.7
            });

            desenharAnelPerspectivaCel(ctx, cx, cy + r * 0.22, r * 0.94 * seloEsc, {
              escalaY,
              espessura: 7,
              metade: 'tras',
              corExterna: pal.escuro,
              corPrincipal: pal.medio,
              corBrilho: pal.claro,
              alfa: alfa * 0.9,
              erosao,
              pose: flip.quadro
            });

            if (p > 0.14 && p < 0.88) {
              const pa = (p - 0.14) / 0.74;
              desenharAnelPerspectivaCel(ctx, cx, cy + r * 0.2 - pa * r * 1.18, r * lerp(0.88, 0.54, pa), {
                escalaY: 0.48,
                espessura: lerp(7.5, 2.5, pa),
                metade: 'tras',
                corExterna: palLuz.escuro,
                corPrincipal: palLuz.claro,
                corBrilho: '#ffffff',
                alfa: Math.sin(pa * Math.PI) * 0.92,
                erosao: Math.max(0, (pa - 0.45) / 0.55),
                pose: flip.quadro + 1
              });
            }

            for (let f = 0; f < totalFitas; f++) {
              for (const pts of extrairEspiral(cx, cy, f, totalFitas, tSeg, p, false)) {
                desenharFitaVariavelCel(ctx, pts, {
                  larguraMax: 5.5,
                  corCorpo: f % 2 === 0 ? pal.medio : palLuz.medio,
                  corContorno: f % 2 === 0 ? pal.escuro : palLuz.escuro,
                  alfa: alfa * 0.88,
                  erosao
                });
              }
            }
          },

          // CAMADA 2a: Halo suave central cel-shaded + cruzes subindo
          corpoCel: () => {
            if (erosao < 0.92) {
              const altH = r * 1.48 * easeOutCubic(limitar(p * 2.2, 0, 1));
              const largH = r * 0.52 * (1 - erosao * 0.48);
              const yBase = cy + r * 0.22;

              const desenharCol = (larg: number, corP: string, op: number) => {
                if (larg <= 0.8) return;
                ctx.save();
                ctx.globalAlpha = limitar(op * alfa, 0, 1);
                ctx.fillStyle = corP;
                ctx.beginPath();
                ctx.moveTo(cx - larg, yBase);
                ctx.lineTo(cx - larg * 0.72, yBase - altH * 0.86);
                ctx.lineTo(cx, yBase - altH);
                ctx.lineTo(cx + larg * 0.72, yBase - altH * 0.86);
                ctx.lineTo(cx + larg, yBase);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
              };

              desenharCol(largH + 3, pal.escuro, 0.42);
              desenharCol(largH, pal.medio, 0.46);
              desenharCol(largH * 0.64, pal.claro, 0.68);
              desenharCol(largH * 0.32, pal.nucleo, 0.86);
            }

            for (const c of cruzes) {
              const t = limitar(c.vida / c.vidaMax, 0, 1);
              const esc = t < 0.16 ? t / 0.16 : t < 0.68 ? 1 : 1 - (t - 0.68) / 0.32;
              const aC = t < 0.8 ? 1 : 1 - (t - 0.8) / 0.2;
              desenharCruzCel(
                ctx,
                c.x,
                c.y,
                c.tam * esc,
                c.dourada && !cor ? palLuz.escuro : pal.escuro,
                c.dourada && !cor ? palLuz.claro : pal.claro,
                '#ffffff',
                aC
              );
            }

            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: Oclusão frontal — fitas na frente + anel base + anel ascendente
          oclusaoFrontal: () => {
            desenharAnelPerspectivaCel(ctx, cx, cy + r * 0.22, r * 0.94 * seloEsc, {
              escalaY,
              espessura: 8,
              metade: 'frente',
              corExterna: pal.escuro,
              corPrincipal: pal.claro,
              corBrilho: pal.nucleo,
              alfa,
              erosao,
              pose: flip.quadro
            });

            for (let f = 0; f < totalFitas; f++) {
              for (const pts of extrairEspiral(cx, cy, f, totalFitas, tSeg, p, true)) {
                desenharFitaVariavelCel(ctx, pts, {
                  larguraMax: 6.8,
                  corCorpo: f % 2 === 0 ? pal.claro : !cor ? palLuz.claro : pal.nucleo,
                  corContorno: f % 2 === 0 ? pal.escuro : !cor ? palLuz.escuro : pal.escuro,
                  corRim: cfgCel.rimLight ? '#ffffff' : undefined,
                  ladoRim: 1,
                  alfa,
                  erosao
                });
              }
            }

            if (p > 0.14 && p < 0.88) {
              const pa = (p - 0.14) / 0.74;
              desenharAnelPerspectivaCel(ctx, cx, cy + r * 0.2 - pa * r * 1.18, r * lerp(0.88, 0.54, pa), {
                escalaY: 0.48,
                espessura: lerp(8.5, 2.8, pa),
                metade: 'frente',
                corExterna: palLuz.escuro,
                corPrincipal: !cor ? palLuz.claro : pal.claro,
                corBrilho: '#ffffff',
                alfa: Math.sin(pa * Math.PI),
                erosao: Math.max(0, (pa - 0.45) / 0.55),
                pose: flip.quadro + 1
              });
            }
          },

          // CAMADA 3: Brilho offscreen contido + fagulhas
          topoLighter: () => {
            if (p < 0.82) {
              const fb = p < 0.22 ? p / 0.22 : Math.pow(1 - (p - 0.22) / 0.6, 1.35);
              desenharSpriteBrilho(ctx, cx, cy - r * 0.12, r * 1.12, pal.claro, fb * 0.6, '#ffffff', cfgCel);
            }
            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, true);
          }
        });
      },
      onFim: () => {
        visivel = false;
        onfim?.();
      }
    });
  });
</script>

{#if visivel}
  <canvas
    bind:this={canvas}
    class="wf-fx-canvas"
    style:transform="translate3d({x}px, {y}px, 0) translate(-50%, -50%)"
    aria-hidden="true"
  ></canvas>
{/if}

<style>
  .wf-fx-canvas {
    position: absolute;
    left: 0;
    top: 0;
    pointer-events: none;
    will-change: transform;
  }
</style>
