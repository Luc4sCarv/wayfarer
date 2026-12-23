<script lang="ts">
  import { onMount } from 'svelte';
  import type { PaletaCel4, QualidadeAnimacao } from '../elementos';
  import {
    atualizarFragmentosCel,
    cadenciaFlipbook,
    desenharAnelPerspectivaCel,
    desenharBaseContatoChao,
    desenharFragmentosCel,
    desenharImpactoPontiagudoCel,
    desenharSpriteBrilho,
    emitirFragmentosErosao,
    escalarQtdCel,
    executarPipelineCel,
    obterConfigCel,
    type FragmentoCel
  } from '../formas-cel';
  import {
    desenharEstrela4,
    easeOutBack,
    easeOutCubic,
    iniciarLoopCanvas,
    lerp,
    limitar,
    resolverCorCss
  } from '../motor-canvas';

  interface Props {
    /** Coordenada X do centro do alvo, em pixels. */
    x: number;
    /** Coordenada Y do centro do alvo, em pixels. */
    y: number;
    /** Diâmetro total do efeito em pixels. */
    tamanho?: number;
    /** Cor principal do destaque de crítico (padrão: dourado vivo). */
    cor?: string;
    /** Qualidade gráfica ('alta' | 'media' | 'baixa'). */
    qualidade?: QualidadeAnimacao;
    /** Se false (ou prefers-reduced-motion), pula a animação e encerra direto. */
    animar?: boolean;
    /** Callback chamado uma única vez ao finalizar a animação. */
    onfim?: () => void;
  }

  let {
    x,
    y,
    tamanho = 156,
    cor = '#f5cc4c',
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const caixa = $derived(Math.max(210, Math.round(tamanho * 1.85)));
  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  function derivarPaletaCritico(corResolvida: string): PaletaCel4 {
    let r = 245;
    let g = 204;
    let b = 76;
    const limpa = corResolvida.trim();
    if (limpa.startsWith('#')) {
      let hex = limpa.slice(1);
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
      const m = limpa.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
      if (m) {
        r = Number(m[1]);
        g = Number(m[2]);
        b = Number(m[3]);
      }
    }
    const toHex = (rr: number, gg: number, bb: number) =>
      `#${[rr, gg, bb]
        .map((v) => Math.round(limitar(v, 0, 255)).toString(16).padStart(2, '0'))
        .join('')}`;
    const mix = (r1: number, g1: number, b1: number, r2: number, g2: number, b2: number, t: number) =>
      toHex(lerp(r1, r2, t), lerp(g1, g2, t), lerp(b1, b2, t));

    return {
      nucleo: '#fffff4',
      claro: toHex(r, g, b),
      medio: mix(r, g, b, 196, 102, 12, 0.48),
      escuro: mix(r, g, b, 68, 32, 6, 0.8),
      fumacaEscura: '#3d2812',
      fumacaMedia: '#8a6228',
      fumacaLuz: '#fff2b0'
    };
  }

  onMount(() => {
    const corBase = resolverCorCss(cor, '#f5cc4c');
    const pal = derivarPaletaCritico(corBase);
    const cfgCel = obterConfigCel(qualidade);
    const raio = tamanho * 0.5;
    const escalaY = 0.58;

    const fragmentos: FragmentoCel[] = [];
    let emitiu = false;

    return iniciarLoopCanvas({
      canvas,
      largura: caixa,
      altura: caixa,
      duracaoMs: 740,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt, largura, altura }) => {
        const cx = largura / 2;
        const cy = altura / 2;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarFragmentosCel(fragmentos, dt);

        if (!emitiu) {
          emitiu = true;
          emitirFragmentosErosao(fragmentos, cx, cy, escalarQtdCel(14, cfgCel, 4), 'estilhaco-cel', pal, {
            velMin: 115 * (raio / 78),
            velMax: 300 * (raio / 78),
            raioSpawn: 10,
            tamMin: 4.5,
            tamMax: 9.2,
            vidaMin: 0.28,
            vidaMax: 0.56,
            atrito: 0.91,
            corOverride: pal.claro,
            aditivo: false
          });
          emitirFragmentosErosao(fragmentos, cx, cy, escalarQtdCel(16, cfgCel, 5), 'fagulha-cel', pal, {
            velMin: 135 * (raio / 78),
            velMax: 345 * (raio / 78),
            raioSpawn: 8,
            tamMin: 2.4,
            tamMax: 4.8,
            vidaMin: 0.24,
            vidaMax: 0.52,
            atrito: 0.91,
            corOverride: pal.claro,
            aditivo: true
          });
        }

        const fEntrada = easeOutBack(limitar(p / 0.24, 0, 1));
        const exp = easeOutCubic(limitar(p / 0.34, 0, 1));
        const alfa = p < 0.14 ? p / 0.14 : p < 0.62 ? 1 : Math.max(0, 1 - (p - 0.62) / 0.38);
        const erosao = p < 0.44 ? 0 : limitar((p - 0.44) / 0.54, 0, 1);

        executarPipelineCel(ctx, {
          // CAMADA 1: Base dourada/bronze 3/4 (contraste no mapa claro) + anel traseiro
          fundoEscuro: () => {
            desenharBaseContatoChao(ctx, cx, cy + 8, raio * 0.96 * exp, {
              escalaY,
              corSombra: pal.escuro,
              corBorda: pal.medio,
              corNucleo: p < 0.5 ? pal.claro : undefined,
              alfa: alfa * 0.72
            });

            if (p < 0.85) {
              const po = p / 0.85;
              desenharAnelPerspectivaCel(ctx, cx, cy + 4, raio * lerp(0.24, 1.26, easeOutCubic(po)), {
                escalaY,
                espessura: lerp(10, 2, po),
                metade: 'tras',
                corExterna: pal.escuro,
                corPrincipal: pal.medio,
                corBrilho: pal.claro,
                alfa: Math.max(0, 1 - po * 0.86),
                erosao: Math.max(0, (po - 0.36) / 0.64),
                pose: flip.quadro
              });
            }
          },

          // CAMADA 2a: Clarão pontiagudo, cruz anamórfica, estrela e losango com contorno escuro (legível em mapa claro!)
          corpoCel: () => {
            // Estouro pontiagudo seco no impacto
            if (p < 0.48) {
              const pi = p / 0.48;
              desenharImpactoPontiagudoCel(ctx, cx, cy, raio * lerp(0.45, 1.05, easeOutCubic(pi)), pal, {
                pose: flip.pose(4, 0),
                rotacao: flip.quadro * 0.18,
                alfa: Math.max(0, 1 - pi * 1.02),
                corExterna: pal.escuro
              });
            }

            if (alfa > 0.02 && erosao < 0.95) {
              ctx.save();
              ctx.translate(cx, cy);
              ctx.globalAlpha = alfa;

              const compH = raio * 1.38 * fEntrada * (1 - erosao * 0.38);
              const compV = raio * 1.12 * fEntrada * (1 - erosao * 0.38);
              const espH = raio * 0.115 * (1 - erosao * 0.5);
              const espV = raio * 0.095 * (1 - erosao * 0.5);

              // Cruz anamórfica cel-shaded (contorno bronze-escuro -> dourado -> miolo branco)
              const trazarCruz = (ch: number, cv: number, eh: number, ev: number) => {
                ctx.beginPath();
                ctx.moveTo(-ch, 0);
                ctx.lineTo(0, -eh);
                ctx.lineTo(ch, 0);
                ctx.lineTo(0, eh);
                ctx.closePath();
                ctx.fill();

                ctx.beginPath();
                ctx.moveTo(0, -cv);
                ctx.lineTo(ev, 0);
                ctx.lineTo(0, cv);
                ctx.lineTo(-ev, 0);
                ctx.closePath();
                ctx.fill();
              };

              ctx.fillStyle = pal.escuro;
              trazarCruz(compH + 5, compV + 5, espH + 3.2, espV + 3.2);
              ctx.fillStyle = pal.medio;
              trazarCruz(compH + 1, compV + 1, espH + 0.8, espV + 0.8);
              ctx.fillStyle = pal.claro;
              trazarCruz(compH * 0.92, compV * 0.92, espH * 0.72, espV * 0.72);
              ctx.fillStyle = pal.nucleo;
              trazarCruz(compH * 0.65, compV * 0.65, espH * 0.38, espV * 0.38);

              // Losango rúnico rotativo com contorno escuro para contraste forte em mapa claro
              ctx.save();
              ctx.rotate(Math.PI / 4 + p * 0.42);
              const ld = raio * lerp(0.32, 0.88, exp);
              ctx.strokeStyle = pal.escuro;
              ctx.lineWidth = 5.4 * (1 - erosao * 0.5);
              ctx.strokeRect(-ld * 0.5, -ld * 0.5, ld, ld);
              ctx.strokeStyle = pal.claro;
              ctx.lineWidth = 2.4 * (1 - erosao * 0.5);
              ctx.strokeRect(-ld * 0.5, -ld * 0.5, ld, ld);
              ctx.restore();

              // Estrela central girando em 3 tons + contorno
              ctx.save();
              ctx.rotate(p * 0.95);
              const rEst = raio * 0.68 * fEntrada * (1 - erosao * 0.45);
              ctx.fillStyle = pal.escuro;
              desenharEstrela4(ctx, rEst + 4.5, rEst * 0.28 + 2.6);
              ctx.fillStyle = pal.medio;
              desenharEstrela4(ctx, rEst + 1, rEst * 0.25);
              ctx.fillStyle = pal.claro;
              desenharEstrela4(ctx, rEst * 0.86, rEst * 0.2);
              ctx.fillStyle = pal.nucleo;
              desenharEstrela4(ctx, rEst * 0.56, rEst * 0.12);
              ctx.restore();

              ctx.restore();
            }

            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: Oclusão frontal — anel dourado principal + segundo anel inclinado
          oclusaoFrontal: () => {
            if (p < 0.85) {
              const po = p / 0.85;
              desenharAnelPerspectivaCel(ctx, cx, cy + 4, raio * lerp(0.24, 1.26, easeOutCubic(po)), {
                escalaY,
                espessura: lerp(11.5, 2.2, po),
                metade: 'frente',
                corExterna: pal.escuro,
                corPrincipal: pal.claro,
                corBrilho: pal.nucleo,
                alfa: Math.max(0, 1 - po * 0.84),
                erosao: Math.max(0, (po - 0.36) / 0.64),
                pose: flip.quadro
              });
            }
            if (cfgCel.camadasExtras && p > 0.1 && p < 0.92) {
              const p2 = (p - 0.1) / 0.82;
              desenharAnelPerspectivaCel(ctx, cx, cy, raio * lerp(0.2, 1.04, easeOutCubic(p2)), {
                escalaY: 0.48,
                rotacao: -0.35,
                espessura: lerp(6.5, 1.5, p2),
                metade: 'frente',
                corExterna: pal.escuro,
                corPrincipal: pal.nucleo,
                corBrilho: '#ffffff',
                alfa: Math.max(0, 1 - p2 * 0.88),
                erosao: Math.max(0, (p2 - 0.32) / 0.68),
                pose: flip.quadro + 2
              });
            }
          },

          // CAMADA 3: Clarão offscreen dourado + fagulhas brilhantes
          topoLighter: () => {
            if (p < 0.56) {
              const fb = p < 0.14 ? p / 0.14 : Math.pow(1 - (p - 0.14) / 0.42, 1.35);
              desenharSpriteBrilho(ctx, cx, cy, raio * 1.18, pal.claro, fb * 0.72, '#ffffff', cfgCel);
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
