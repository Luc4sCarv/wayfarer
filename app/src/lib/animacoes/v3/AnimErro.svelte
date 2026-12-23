<script lang="ts">
  import { onMount } from 'svelte';
  import type { PaletaCel4, QualidadeAnimacao } from '../elementos';
  import {
    atualizarFragmentosCel,
    cadenciaFlipbook,
    desenharBaseContatoChao,
    desenharFitaVariavelCel,
    desenharFragmentosCel,
    desenharVolutaCel,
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
    /** Diâmetro total do efeito em pixels. */
    tamanho?: number;
    /** Cor discreta do vento de esquiva. */
    cor?: string;
    /** Lado por onde o risco de vento passa ao desviar do alvo. */
    lado?: 'direita' | 'esquerda';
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
    tamanho = 112,
    cor = 'var(--wf-texto-secundario, #c8c4bc)',
    lado = 'direita',
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const caixa = $derived(Math.max(168, Math.round(tamanho * 1.85)));
  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  function derivarPaletaVento(corResolvida: string): PaletaCel4 {
    let r = 200;
    let g = 196;
    let b = 188;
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
      claro: mix(r, g, b, 245, 242, 236, 0.45),
      medio: toHex(r, g, b),
      escuro: mix(r, g, b, 32, 30, 28, 0.72),
      fumacaEscura: mix(r, g, b, 48, 44, 38, 0.65),
      fumacaMedia: mix(r, g, b, 150, 144, 134, 0.45),
      fumacaLuz: mix(r, g, b, 255, 252, 245, 0.65)
    };
  }

  onMount(() => {
    const corBase = resolverCorCss(cor, '#c8c4bc');
    const pal = derivarPaletaVento(corBase);
    const cfgCel = obterConfigCel(qualidade);
    const espelho = lado === 'esquerda' ? -1 : 1;
    const escala = tamanho / 112;

    const fragmentos: FragmentoCel[] = [];
    let emitiu = false;

    const faixas = [
      { yOff: -16, larg: 7.5, raioCurva: 36, atraso: 0 },
      { yOff: 4, larg: 5.4, raioCurva: 45, atraso: 0.07 },
      { yOff: 22, larg: 4.0, raioCurva: 32, atraso: 0.14 }
    ];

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

        if (!emitiu) {
          emitiu = true;
          // Nuvens leves de poeira de esquiva + lascas de pó
          emitirFragmentosErosao(
            fragmentos,
            cx + espelho * 12 * escala,
            cy + 10 * escala,
            escalarQtdCel(6, cfgCel, 2),
            'nuvem-cel',
            pal,
            {
              velMin: 55 * escala,
              velMax: 145 * escala,
              angMin: espelho > 0 ? -0.95 : Math.PI - 0.15,
              angMax: espelho > 0 ? 0.15 : Math.PI + 0.95,
              raioSpawn: 14 * escala,
              tamMin: 6 * escala,
              tamMax: 12 * escala,
              vidaMin: 0.26,
              vidaMax: 0.48,
              atrito: 0.91,
              luzX: cx,
              luzY: cy - 20 * escala,
              aditivo: false
            }
          );
          if (cfgCel.camadasExtras) {
            emitirFragmentosErosao(
              fragmentos,
              cx + espelho * 10 * escala,
              cy,
              escalarQtdCel(7, cfgCel, 2),
              'po-cel',
              pal,
              {
                velMin: 75 * escala,
                velMax: 170 * escala,
                angMin: espelho > 0 ? -1.1 : Math.PI - 0.2,
                angMax: espelho > 0 ? 0.2 : Math.PI + 1.1,
                raioSpawn: 16 * escala,
                tamMin: 3 * escala,
                tamMax: 6 * escala,
                vidaMin: 0.24,
                vidaMax: 0.46,
                atrito: 0.92,
                aditivo: false
              }
            );
          }
        }

        const alfaBase = p < 0.14 ? p / 0.14 : p < 0.64 ? 1 : Math.max(0, 1 - (p - 0.64) / 0.36);

        executarPipelineCel(ctx, {
          // CAMADA 1: Sombra leve do passo de esquiva no solo
          fundoEscuro: () => {
            desenharBaseContatoChao(
              ctx,
              cx + espelho * lerp(4, 24, easeOutCubic(p)) * escala,
              cy + 24 * escala,
              24 * escala * easeOutCubic(limitar(p * 2.4, 0, 1)),
              {
                escalaY: 0.48,
                corSombra: pal.fumacaEscura,
                alfa: alfaBase * 0.42
              }
            );
          },

          // CAMADA 2a: Fitas de rajada de vento cel-shaded curvando ao redor do alvo + volutas
          corpoCel: () => {
            const limiteFaixas = cfgCel.nivel === 'baixa' ? 2 : faixas.length;
            for (let idx = 0; idx < limiteFaixas; idx++) {
              const f = faixas[idx];
              const lp = limitar((p - f.atraso) / (1 - f.atraso), 0, 1);
              if (lp <= 0.01 || lp >= 0.99) continue;

              const av = easeOutCubic(lp);
              const fAlfa = lp < 0.2 ? lp / 0.2 : Math.pow(1 - (lp - 0.2) / 0.8, 1.15);
              const er = lp < 0.45 ? 0 : limitar((lp - 0.45) / 0.55, 0, 1);

              const x0 = cx + espelho * lerp(-12, 14, av) * escala;
              const y0 = cy + (f.yOff + lerp(32, -4, av)) * escala;
              const cpx = cx + espelho * (f.raioCurva * 0.96 + av * 16) * escala;
              const cpy = cy + (f.yOff + 10 - av * 10) * escala;
              const x1 = cx + espelho * (f.raioCurva + av * 28) * escala;
              const y1 = cy + (f.yOff - 26 - av * 24) * escala;

              const pts: Ponto[] = [];
              const sub = 10;
              for (let s = 0; s <= sub; s++) {
                const t = s / sub;
                const u = 1 - t;
                pts.push({
                  x: u * u * x0 + 2 * u * t * cpx + t * t * x1,
                  y: u * u * y0 + 2 * u * t * cpy + t * t * y1
                });
              }

              desenharFitaVariavelCel(ctx, pts, {
                larguraMax: f.larg * escala,
                perfil: (t) => Math.sin(Math.pow(t, 0.78) * Math.PI),
                corCorpo: idx === 0 ? pal.claro : pal.medio,
                corContorno: pal.escuro,
                corRim: cfgCel.rimLight ? '#ffffff' : undefined,
                ladoRim: espelho > 0 ? 1 : -1,
                alfa: fAlfa * 0.94,
                erosao: er
              });
            }

            // Volutas de vento enroladas se desprendendo na ponta da esquiva
            if (p > 0.14 && p < 0.88) {
              const pv = (p - 0.14) / 0.74;
              const av = Math.sin(pv * Math.PI);
              desenharVolutaCel(
                ctx,
                cx + espelho * lerp(26, 56, easeOutCubic(pv)) * escala,
                cy + lerp(6, -24, easeOutCubic(pv)) * escala,
                lerp(13, 21, pv) * (1 - pv * 0.35) * escala,
                espelho > 0 ? -0.55 : Math.PI + 0.55,
                pal.fumacaEscura,
                pal.fumacaLuz,
                {
                  pose: flip.pose(3, 0),
                  espelhar: espelho < 0,
                  alfa: av * 0.86
                }
              );

              if (cfgCel.camadasExtras) {
                desenharVolutaCel(
                  ctx,
                  cx + espelho * lerp(18, 44, easeOutCubic(pv)) * escala,
                  cy + lerp(22, 4, easeOutCubic(pv)) * escala,
                  lerp(10, 16, pv) * (1 - pv * 0.4) * escala,
                  espelho > 0 ? -0.2 : Math.PI + 0.2,
                  pal.medio,
                  '#ffffff',
                  {
                    pose: flip.pose(3, 1),
                    espelhar: espelho > 0,
                    alfa: av * 0.78
                  }
                );
              }
            }

            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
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
