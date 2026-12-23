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
    desenharRunaArcana,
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
    /** Diâmetro total do efeito em pixels (padrão: 96). */
    tamanho?: number;
    /** Elemento mágico (define paleta e detalhe). Padrão: 'essencia'. */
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
    tamanho = 96,
    elemento = 'essencia',
    cor = undefined,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const caixa = $derived(Math.max(176, Math.round(tamanho * 2.05)));
  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  function resolverPaletaMental(el: ElementoMagia, corManual?: string): PaletaCel4 {
    const corRes = corManual?.trim() ? resolverCorCss(corManual, '') : '';
    if (!corRes) return PALETAS_CEL[el] ?? PALETAS_CEL.essencia;

    const c = corRes.trim();
    let r = 142;
    let g = 68;
    let b = 255;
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
      nucleo: mix(255, 255, 252, 0.85),
      claro: mix(240, 248, 255, 0.3),
      medio: toHex(r, g, b),
      escuro: mix(18, 10, 32, 0.78),
      fumacaEscura: '#191033',
      fumacaMedia: '#412b73',
      fumacaLuz: mix(240, 248, 255, 0.45)
    };
  }

  /** Desenha runa psíquica com contorno escuro (legível em mapa claro e escuro). */
  function desenharRunaCel(
    ctx: CanvasRenderingContext2D,
    rx: number,
    ry: number,
    tam: number,
    indice: number,
    pal: PaletaCel4,
    alfa: number,
    rot: number
  ): void {
    if (tam <= 1 || alfa <= 0.02) return;
    ctx.save();
    ctx.globalAlpha = limitar(alfa, 0, 1);
    ctx.fillStyle = pal.escuro;
    ctx.beginPath();
    ctx.arc(rx, ry, tam * 1.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.claro;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
    desenharRunaArcana(ctx, rx, ry, tam * 0.86, indice, pal.claro, pal.nucleo, alfa, rot);
  }

  onMount(() => {
    const pal = resolverPaletaMental(elemento, cor);
    const cfgCel = obterConfigCel(qualidade);
    const r = tamanho * 0.5;
    const escalaY = 0.6;

    const fragmentos: FragmentoCel[] = [];
    let acum = 0;

    return iniciarLoopCanvas({
      canvas,
      largura: caixa,
      altura: caixa,
      duracaoMs: 920,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt, largura, altura }) => {
        const cx = largura / 2;
        const cy = altura / 2 - r * 0.24;
        const tSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarFragmentosCel(fragmentos, dt);

        const exp = easeOutCubic(limitar(p * 2.2, 0, 1));
        const alfa = p < 0.16 ? p / 0.16 : p < 0.7 ? 1 : Math.max(0, (1 - p) / 0.3);
        const erosao = p < 0.58 ? 0 : limitar((p - 0.58) / 0.4, 0, 1);

        acum += dt;
        if (p < 0.72 && acum > (cfgCel.nivel === 'baixa' ? 0.09 : 0.04)) {
          acum = 0;
          const a = Math.random() * Math.PI * 2;
          emitirFragmentosErosao(
            fragmentos,
            cx + Math.cos(a) * r * 0.58,
            cy + Math.sin(a) * r * 0.32,
            escalarQtdCel(2, cfgCel, 1),
            'fagulha-cel',
            pal,
            {
              velMin: 24,
              velMax: 68,
              angMin: -Math.PI * 0.75,
              angMax: -Math.PI * 0.25,
              tamMin: 1.8,
              tamMax: 3.4,
              vidaMin: 0.28,
              vidaMax: 0.56,
              ay: -25,
              corOverride: pal.claro,
              aditivo: true
            }
          );
        }

        // Runas orbitantes divididas em trás/frente
        const runas = Array.from({ length: 3 }, (_, i) => {
          const a = (i * Math.PI * 2) / 3 + tSeg * 2.45;
          return {
            i,
            frente: Math.sin(a) >= 0,
            rx: cx + Math.cos(a) * r * 0.82 * exp,
            ry: cy + Math.sin(a) * r * 0.44 * exp
          };
        });

        const construirEspiral = (dir: 1 | -1, fase: number): Ponto[] => {
          const pts: Ponto[] = [];
          const passos = cfgCel.nivel === 'baixa' ? 22 : 34;
          for (let s = 0; s <= passos; s++) {
            const f = s / passos;
            const ang = f * Math.PI * 3.8 * dir + tSeg * 4.8 * dir + fase;
            const rad = r * 0.94 * f * exp;
            pts.push({
              x: cx + Math.cos(ang) * rad,
              y: cy + Math.sin(ang) * rad * escalaY
            });
          }
          return pts;
        };

        executarPipelineCel(ctx, {
          // CAMADA 1: Ondas psíquicas traseiras + runas traseiras
          fundoEscuro: () => {
            desenharAnelPerspectivaCel(ctx, cx, cy, r * lerp(0.22, 1.15, easeOutCubic(p)), {
              escalaY,
              espessura: lerp(6.5, 1.8, p),
              metade: 'tras',
              corExterna: pal.escuro,
              corPrincipal: pal.medio,
              corBrilho: pal.claro,
              alfa: (1 - p) * 0.88,
              erosao: Math.max(0, (p - 0.35) / 0.65),
              pose: flip.quadro
            });

            for (const rn of runas) {
              if (rn.frente) continue;
              desenharRunaCel(ctx, rn.rx, rn.ry, 7.5, rn.i + 1, pal, alfa * 0.9, tSeg * 1.8);
            }
          },

          // CAMADA 2a: Dupla espiral hipnótica cel-shaded com contorno escuro
          corpoCel: () => {
            if (alfa > 0.02) {
              const esp1 = construirEspiral(1, 0);
              desenharFitaVariavelCel(ctx, esp1, {
                larguraMax: 6.4,
                perfil: (f) => 0.32 + 0.68 * Math.sin(f * Math.PI),
                corCorpo: pal.medio,
                corContorno: pal.escuro,
                corRim: cfgCel.rimLight ? pal.claro : undefined,
                ladoRim: 1,
                alfa: alfa * 0.96,
                erosao
              });

              const esp2 = construirEspiral(-1, Math.PI);
              desenharFitaVariavelCel(ctx, esp2, {
                larguraMax: 4.8,
                perfil: (f) => 0.28 + 0.72 * Math.sin(f * Math.PI),
                corCorpo: pal.claro,
                corContorno: pal.escuro,
                corRim: cfgCel.rimLight ? pal.nucleo : undefined,
                ladoRim: -1,
                alfa: alfa * 0.92,
                erosao
              });

              // Olho / foco psíquico central
              if (erosao < 0.75) {
                const rC = 7.5 * exp * (1 - erosao * 0.65);
                ctx.save();
                ctx.globalAlpha = alfa;
                ctx.fillStyle = pal.escuro;
                ctx.beginPath();
                ctx.ellipse(cx, cy, rC + 3, (rC + 2) * 0.62, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = pal.claro;
                ctx.beginPath();
                ctx.ellipse(cx, cy, rC, rC * 0.62, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = pal.nucleo;
                ctx.beginPath();
                ctx.arc(cx, cy, rC * 0.42, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              }
            }

            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: Oclusão frontal — ondas frontais + runas frontais
          oclusaoFrontal: () => {
            desenharAnelPerspectivaCel(ctx, cx, cy, r * lerp(0.22, 1.15, easeOutCubic(p)), {
              escalaY,
              espessura: lerp(7.5, 2, p),
              metade: 'frente',
              corExterna: pal.escuro,
              corPrincipal: pal.claro,
              corBrilho: pal.nucleo,
              alfa: (1 - p) * 0.92,
              erosao: Math.max(0, (p - 0.35) / 0.65),
              pose: flip.quadro
            });

            if (cfgCel.camadasExtras && p > 0.24) {
              const p2 = (p - 0.24) / 0.76;
              desenharAnelPerspectivaCel(ctx, cx, cy, r * lerp(0.18, 1.02, easeOutCubic(p2)), {
                escalaY,
                espessura: lerp(5.5, 1.4, p2),
                metade: 'frente',
                corExterna: pal.escuro,
                corPrincipal: pal.medio,
                corBrilho: pal.nucleo,
                alfa: (1 - p2) * 0.82,
                erosao: Math.max(0, (p2 - 0.32) / 0.68),
                pose: flip.quadro + 1
              });
            }

            for (const rn of runas) {
              if (!rn.frente) continue;
              desenharRunaCel(ctx, rn.rx, rn.ry, 8.2, rn.i + 1, pal, alfa, tSeg * 1.8);
            }
          },

          // CAMADA 3: Brilho offscreen psíquico + fagulhas
          topoLighter: () => {
            desenharSpriteBrilho(ctx, cx, cy, r * 1.02, pal.claro, alfa * 0.54, pal.nucleo, cfgCel);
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
