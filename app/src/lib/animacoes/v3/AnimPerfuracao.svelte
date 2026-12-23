<script lang="ts">
  import { onMount } from 'svelte';
  import type { PaletaCel4, QualidadeAnimacao } from '../elementos';
  import {
    atualizarFragmentosCel,
    cadenciaFlipbook,
    desenharAnelPerspectivaCel,
    desenharBaseContatoChao,
    desenharFitaVariavelCel,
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
    /** Comprimento/escala do efeito em pixels. */
    tamanho?: number;
    /** Cor principal da estocada. */
    cor?: string;
    /** Direção da estocada em graus (0 = esquerda para direita). */
    angulo?: number;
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
    tamanho = 128,
    cor = 'var(--wf-destaque, #a8d5b5)',
    angulo = 0,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const caixa = $derived(Math.max(200, Math.round(tamanho * 2.05)));
  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  function derivarPaletaPerfuracao(corResolvida: string): PaletaCel4 {
    let r = 168;
    let g = 213;
    let b = 181;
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
      nucleo: '#ffffff',
      claro: toHex(r, g, b),
      medio: mix(r, g, b, 34, 44, 58, 0.38),
      escuro: '#161b22',
      fumacaEscura: '#343638',
      fumacaMedia: '#8e8a82',
      fumacaLuz: '#e6e2d8'
    };
  }

  onMount(() => {
    const corBase = resolverCorCss(cor, '#a8d5b5');
    const pal = derivarPaletaPerfuracao(corBase);
    const cfgCel = obterConfigCel(qualidade);
    const rad = (angulo * Math.PI) / 180;
    const ux = Math.cos(rad);
    const uy = Math.sin(rad);
    const nx = -uy;
    const ny = ux;
    const escala = tamanho / 128;

    const fragmentos: FragmentoCel[] = [];
    let emitiu = false;

    return iniciarLoopCanvas({
      canvas,
      largura: caixa,
      altura: caixa,
      duracaoMs: 600,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt, largura, altura }) => {
        const cx = largura / 2;
        const cy = altura / 2;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarFragmentosCel(fragmentos, dt);

        if (!emitiu && p >= 0.08) {
          emitiu = true;
          // Faíscas perfurando adiante no cone de saída
          emitirFragmentosErosao(
            fragmentos,
            cx + ux * 12 * escala,
            cy + uy * 12 * escala,
            escalarQtdCel(14, cfgCel, 4),
            'fagulha-cel',
            pal,
            {
              velMin: 185 * escala,
              velMax: 420 * escala,
              angMin: rad - 0.38,
              angMax: rad + 0.38,
              raioSpawn: 6 * escala,
              tamMin: 2.2 * escala,
              tamMax: 4.5 * escala,
              vidaMin: 0.16,
              vidaMax: 0.34,
              atrito: 0.9,
              corOverride: pal.claro,
              aditivo: true
            }
          );
          // Estilhaços metálicos/armadura voando com peso
          emitirFragmentosErosao(
            fragmentos,
            cx + ux * 8 * escala,
            cy + uy * 8 * escala,
            escalarQtdCel(9, cfgCel, 3),
            'estilhaco-cel',
            pal,
            {
              velMin: 140 * escala,
              velMax: 320 * escala,
              angMin: rad - 0.55,
              angMax: rad + 0.55,
              raioSpawn: 8 * escala,
              tamMin: 4.5 * escala,
              tamMax: 9 * escala,
              vidaMin: 0.22,
              vidaMax: 0.44,
              ay: 240,
              atrito: 0.94,
              corOverride: '#dce6f0',
              aditivo: false
            }
          );
          // Poeira cel soprada pelo impacto
          emitirFragmentosErosao(
            fragmentos,
            cx,
            cy,
            escalarQtdCel(6, cfgCel, 2),
            'nuvem-cel',
            pal,
            {
              velMin: 55 * escala,
              velMax: 145 * escala,
              angMin: rad - 0.72,
              angMax: rad + 0.72,
              raioSpawn: 10 * escala,
              tamMin: 8 * escala,
              tamMax: 15 * escala,
              vidaMin: 0.24,
              vidaMax: 0.46,
              atrito: 0.9,
              luzX: cx + ux * 16 * escala,
              luzY: cy + uy * 16 * escala,
              aditivo: false
            }
          );
        }

        const estP = easeOutCubic(limitar(p / 0.34, 0, 1));
        const erosao = p < 0.42 ? 0 : limitar((p - 0.42) / 0.54, 0, 1);
        const alfa = p < 0.08 ? p / 0.08 : p < 0.64 ? 1 : Math.max(0, 1 - (p - 0.64) / 0.36);

        // Pontos de posição da estocada
        const xIni = lerp(-92, -32, estP) * escala;
        const xPonta = lerp(-8, 102, estP) * escala;
        const largCunha = lerp(16, 4.5, p) * escala * (1 - erosao * 0.45);

        executarPipelineCel(ctx, {
          // CAMADA 1: Sombra no chão + metade traseira dos anéis de ruptura de ar
          fundoEscuro: () => {
            desenharBaseContatoChao(ctx, cx + ux * 10 * escala, cy + uy * 10 * escala + 10 * escala, 38 * escala * estP, {
              escalaY: 0.5,
              corSombra: pal.escuro,
              alfa: alfa * 0.52
            });

            if (p > 0.05 && p < 0.76) {
              const ap = (p - 0.05) / 0.71;
              desenharAnelPerspectivaCel(
                ctx,
                cx + ux * 8 * escala,
                cy + uy * 8 * escala,
                lerp(12, 54, easeOutCubic(ap)) * escala,
                {
                  escalaY: 0.34,
                  rotacao: rad + Math.PI / 2,
                  espessura: lerp(8.5, 2, ap) * escala,
                  metade: 'tras',
                  corExterna: pal.escuro,
                  corPrincipal: pal.claro,
                  corBrilho: '#ffffff',
                  alfa: Math.max(0, 1 - ap * 0.9),
                  erosao: Math.max(0, (ap - 0.32) / 0.68),
                  pose: flip.quadro
                }
              );
            }
          },

          // CAMADA 2a: Cunha metálica/energética cel-shaded em 4 tons + fitas de velocidade + impacto
          corpoCel: () => {
            if (alfa > 0.02 && erosao < 0.94) {
              ctx.save();
              ctx.translate(cx, cy);
              ctx.rotate(rad);
              ctx.globalAlpha = alfa;

              // Contorno escuro para legibilidade em mapa claro e escuro
              ctx.fillStyle = pal.escuro;
              ctx.beginPath();
              ctx.moveTo(xIni - 5 * escala, 0);
              ctx.lineTo(xPonta - 28 * escala, -(largCunha + 3.6 * escala));
              ctx.lineTo(xPonta + 8 * escala, 0);
              ctx.lineTo(xPonta - 28 * escala, largCunha + 3.6 * escala);
              ctx.closePath();
              ctx.fill();

              // Meio-tom saturado
              ctx.fillStyle = pal.medio;
              ctx.beginPath();
              ctx.moveTo(xIni, 0);
              ctx.lineTo(xPonta - 26 * escala, -largCunha);
              ctx.lineTo(xPonta + 4 * escala, 0);
              ctx.lineTo(xPonta - 26 * escala, largCunha);
              ctx.closePath();
              ctx.fill();

              // Faceta superior iluminada (cel-shaded)
              ctx.fillStyle = pal.claro;
              ctx.beginPath();
              ctx.moveTo(xIni + 10 * escala, 0);
              ctx.lineTo(xPonta - 24 * escala, -largCunha * 0.88);
              ctx.lineTo(xPonta + 4 * escala, 0);
              ctx.lineTo(xPonta - 20 * escala, largCunha * 0.35);
              ctx.closePath();
              ctx.fill();

              // Núcleo branco-aço cortante
              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.moveTo(xIni + 24 * escala, 0);
              ctx.lineTo(xPonta - 20 * escala, -largCunha * 0.36);
              ctx.lineTo(xPonta + 5 * escala, 0);
              ctx.lineTo(xPonta - 20 * escala, largCunha * 0.24);
              ctx.closePath();
              ctx.fill();

              ctx.restore();

              // Fitas de deslocamento de ar nos flancos
              for (const lado of [-1, 1]) {
                const ptsF: Ponto[] = [
                  {
                    x: cx + ux * (xIni - 6 * escala) + nx * lado * largCunha * 1.45,
                    y: cy + uy * (xIni - 6 * escala) + ny * lado * largCunha * 1.45
                  },
                  {
                    x: cx + ux * lerp(xIni, xPonta, 0.55) + nx * lado * largCunha * 1.05,
                    y: cy + uy * lerp(xIni, xPonta, 0.55) + ny * lado * largCunha * 1.05
                  },
                  {
                    x: cx + ux * (xPonta - 20 * escala) + nx * lado * largCunha * 0.45,
                    y: cy + uy * (xPonta - 20 * escala) + ny * lado * largCunha * 0.45
                  }
                ];
                desenharFitaVariavelCel(ctx, ptsF, {
                  larguraMax: 4.5 * escala,
                  corCorpo: pal.claro,
                  corContorno: pal.escuro,
                  corRim: cfgCel.rimLight ? '#ffffff' : undefined,
                  ladoRim: lado > 0 ? 1 : -1,
                  alfa: alfa * 0.9,
                  erosao
                });
              }
            }

            // Estouro pontiagudo alongado no ponto de perfuração
            if (p > 0.04 && p < 0.46) {
              const pi = (p - 0.04) / 0.42;
              desenharImpactoPontiagudoCel(
                ctx,
                cx + ux * 12 * escala,
                cy + uy * 12 * escala,
                lerp(20, 44, easeOutCubic(pi)) * escala,
                pal,
                {
                  pose: flip.pose(4, 1),
                  rotacao: rad,
                  escalaX: 1.38,
                  escalaY: 0.72,
                  alfa: Math.max(0, 1 - pi * 1.04),
                  corExterna: pal.escuro
                }
              );
            }

            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: Oclusão frontal — metade frontal do anel de ruptura + segundo anel menor
          oclusaoFrontal: () => {
            if (p > 0.05 && p < 0.76) {
              const ap = (p - 0.05) / 0.71;
              desenharAnelPerspectivaCel(
                ctx,
                cx + ux * 8 * escala,
                cy + uy * 8 * escala,
                lerp(12, 54, easeOutCubic(ap)) * escala,
                {
                  escalaY: 0.34,
                  rotacao: rad + Math.PI / 2,
                  espessura: lerp(9.5, 2.2, ap) * escala,
                  metade: 'frente',
                  corExterna: pal.escuro,
                  corPrincipal: pal.claro,
                  corBrilho: '#ffffff',
                  alfa: Math.max(0, 1 - ap * 0.86),
                  erosao: Math.max(0, (ap - 0.32) / 0.68),
                  pose: flip.quadro
                }
              );
            }
            if (cfgCel.camadasExtras && p > 0.11 && p < 0.78) {
              const ap2 = (p - 0.11) / 0.67;
              desenharAnelPerspectivaCel(
                ctx,
                cx + ux * 28 * escala,
                cy + uy * 28 * escala,
                lerp(8, 34, easeOutCubic(ap2)) * escala,
                {
                  escalaY: 0.32,
                  rotacao: rad + Math.PI / 2,
                  espessura: lerp(6, 1.5, ap2) * escala,
                  metade: 'frente',
                  corExterna: pal.escuro,
                  corPrincipal: '#e8eff5',
                  corBrilho: '#ffffff',
                  alfa: Math.max(0, 1 - ap2 * 0.9),
                  erosao: Math.max(0, (ap2 - 0.3) / 0.7),
                  pose: flip.quadro + 1
                }
              );
            }
          },

          // CAMADA 3: Brilho offscreen contido na entrada + faíscas
          topoLighter: () => {
            if (p < 0.36) {
              const fp = Math.pow(1 - p / 0.36, 1.3);
              desenharSpriteBrilho(
                ctx,
                cx + ux * 14 * escala,
                cy + uy * 14 * escala,
                38 * escala,
                pal.claro,
                fp * 0.74,
                '#ffffff',
                cfgCel
              );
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
