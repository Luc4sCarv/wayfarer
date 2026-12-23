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
    desenharEstilhacoCel,
    desenharFragmentosCel,
    desenharSpriteBrilho,
    emitirFragmentosErosao,
    executarPipelineCel,
    obterConfigCel,
    type FragmentoCel
  } from '../formas-cel';
  import {
    criarPaletaFogo,
    desenharAnelDeFogoContinuo,
    desenharBrilhoFogoSuave,
    obterConfigFogo,
    PALETA_FOGO_PADRAO,
    type PaletaFogoContinuo
  } from '../formas-fogo';
  import {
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
    /** Diâmetro total da aura em pixels (padrão: 104). */
    tamanho?: number;
    /** Elemento mágico (define paleta e detalhe). Padrão: 'essencia'. */
    elemento?: ElementoMagia;
    /** Cor manual opcional (tem prioridade sobre o elemento). */
    cor?: string;
    /** Quando true, após surgir mantém um loop leve contínuo (ou estático sem movimento) sem chamar `onfim`. */
    persistente?: boolean;
    /** Qualidade gráfica ('alta' | 'media' | 'baixa'). */
    qualidade?: QualidadeAnimacao;
    /** Se false (ou prefers-reduced-motion), não anima (se persistente, mantém estático; senão encerra). */
    animar?: boolean;
    /** Callback chamado ao finalizar (quando `persistente` é false). */
    onfim?: () => void;
  }

  let {
    x,
    y,
    tamanho = 104,
    elemento = 'essencia',
    cor = undefined,
    persistente = false,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const caixa = $derived(Math.max(176, Math.round(tamanho * 1.85)));
  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  function parseRgb(corStr: string): [number, number, number] | null {
    const c = corStr.trim();
    if (c.startsWith('#')) {
      let hex = c.slice(1);
      if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
      if (hex.length === 6) {
        const n = parseInt(hex, 16);
        if (!Number.isNaN(n)) return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      }
    }
    const m = c.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
    return null;
  }

  function resolverPaletasV3(
    el: ElementoMagia,
    corManual?: string
  ): { palCel: PaletaCel4; palFogo: PaletaFogoContinuo; ehFogo: boolean } {
    const corRes = corManual?.trim() ? resolverCorCss(corManual, '') : '';
    if (!corRes) {
      const palCel = PALETAS_CEL[el] ?? PALETAS_CEL.essencia;
      const ehFogo = el === 'fogo';
      return {
        palCel,
        palFogo: ehFogo ? PALETA_FOGO_PADRAO : criarPaletaFogo(palCel),
        ehFogo
      };
    }

    const rgb = parseRgb(corRes);
    if (!rgb) {
      const palCel = resolverElemento(el, corRes).cel;
      return { palCel, palFogo: criarPaletaFogo(palCel), ehFogo: el === 'fogo' };
    }
    const [r, g, b] = rgb;
    const toHex = (rr: number, gg: number, bb: number) =>
      `#${[rr, gg, bb]
        .map((v) => Math.round(limitar(v, 0, 255)).toString(16).padStart(2, '0'))
        .join('')}`;
    const mix = (r2: number, g2: number, b2: number, t: number) =>
      toHex(lerp(r, r2, t), lerp(g, g2, t), lerp(b, b2, t));

    const palCel: PaletaCel4 = {
      nucleo: mix(255, 255, 248, 0.85),
      claro: mix(255, 246, 200, 0.22),
      medio: toHex(r, g, b),
      escuro: mix(16, 12, 22, 0.72),
      fumacaEscura: mix(18, 16, 22, 0.84),
      fumacaMedia: mix(44, 40, 48, 0.65),
      fumacaLuz: mix(255, 245, 225, 0.38)
    };
    const ehFogo = el === 'fogo' || (r >= 190 && r - b >= 75 && g <= 185);
    const palFogo: PaletaFogoContinuo = {
      borda: mix(56, 12, 8, 0.65),
      externo: toHex(r, g, b),
      medio: mix(255, 165, 36, 0.42),
      destaque: mix(255, 232, 92, 0.68),
      miolo: '#fff9cf',
      brilho: toHex(r, g, b),
      fumacaEscura: palCel.fumacaEscura,
      fumacaMedia: palCel.fumacaMedia,
      fumacaLuz: palCel.fumacaLuz
    };
    return { palCel, palFogo, ehFogo };
  }

  onMount(() => {
    const { palCel, palFogo, ehFogo } = resolverPaletasV3(elemento, cor);
    const cfgCel = obterConfigCel(qualidade);
    const cfgFogo = obterConfigFogo(qualidade);
    const r = tamanho * 0.5;
    const escalaY = 0.56;

    const fragmentos: FragmentoCel[] = [];
    let acum = 0;

    return iniciarLoopCanvas({
      canvas,
      largura: caixa,
      altura: caixa,
      duracaoMs: persistente ? Infinity : 960,
      qualidade,
      animar,
      estaticoSeReduzido: persistente,
      onQuadro: ({ ctx, tempoMs, p, dt, largura, altura }) => {
        const cx = largura / 2;
        const cy = altura / 2;
        const tSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        if (dt > 0) atualizarFragmentosCel(fragmentos, dt);

        const entrada = dt === 0 ? 1 : easeOutCubic(limitar(tempoMs / 260, 0, 1));
        const saida = persistente ? 1 : p < 0.72 ? 1 : Math.max(0, (1 - p) / 0.28);
        const erosao = persistente ? 0 : p < 0.66 ? 0 : limitar((p - 0.66) / 0.34, 0, 1);
        const pulso = dt === 0 ? 1 : 0.95 + 0.05 * Math.sin(tSeg * 3.2);
        const alfa = entrada * saida;

        if (dt > 0 && saida > 0.2) {
          acum += dt;
          const intervalo = cfgCel.nivel === 'baixa' ? 0.26 : cfgCel.nivel === 'media' ? 0.14 : 0.085;
          if (acum > intervalo) {
            acum = 0;
            const a = Math.random() * Math.PI * 2;
            emitirFragmentosErosao(
              fragmentos,
              cx + Math.cos(a) * r * 0.9,
              cy + Math.sin(a) * r * escalaY * 0.9,
              1,
              'fagulha-cel',
              palCel,
              {
                velMin: 16,
                velMax: 42,
                angMin: -Math.PI * 0.75,
                angMax: -Math.PI * 0.25,
                tamMin: 1.8,
                tamMax: 3.4,
                vidaMin: 0.3,
                vidaMax: 0.56,
                ay: -18,
                corOverride: palCel.claro,
                aditivo: true
              }
            );
          }
        }

        const qtdOrbitas = cfgCel.nivel === 'baixa' ? 3 : 6;
        const orbitas = Array.from({ length: qtdOrbitas }, (_, i) => {
          const a = (i * Math.PI * 2) / qtdOrbitas + tSeg * 1.6;
          return {
            a,
            frente: Math.sin(a) >= 0,
            ox: cx + Math.cos(a) * r * 1.02 * pulso,
            oy: cy + Math.sin(a) * r * escalaY * 1.02 * pulso,
            i
          };
        });

        const desenharHexagono = (raioHex: number, rot: number) => {
          ctx.save();
          ctx.translate(cx, cy + 4);
          ctx.scale(1, escalaY);
          ctx.rotate(rot);
          ctx.globalAlpha = alfa * (1 - erosao * 0.85) * 0.9;
          const trazar = () => {
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
              const a = (i * Math.PI * 2) / 6;
              const px = Math.cos(a) * raioHex;
              const py = Math.sin(a) * raioHex;
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.stroke();
          };
          ctx.lineJoin = 'round';
          ctx.strokeStyle = palCel.escuro;
          ctx.lineWidth = 4.6;
          trazar();
          ctx.strokeStyle = palCel.claro;
          ctx.lineWidth = 2.0;
          trazar();
          ctx.restore();
        };

        executarPipelineCel(ctx, {
          // CAMADA 1: Base 3/4 + hexágono rúnico + anel traseiro + fragmentos em órbita traseira
          fundoEscuro: () => {
            desenharBaseContatoChao(ctx, cx, cy + 4, r * 1.06 * entrada, {
              escalaY,
              corSombra: palCel.escuro,
              corBorda: palCel.medio,
              alfa: alfa * 0.62
            });

            desenharHexagono(r * 0.92 * entrada * pulso, -tSeg * 0.55);

            if (ehFogo) {
              desenharAnelDeFogoContinuo(ctx, cx, cy + 4, r * 0.98 * entrada * pulso, palFogo, {
                escalaY,
                alturaChama: r * 0.34,
                metade: 'tras',
                tempoSeg: tSeg,
                erosao,
                alfa: alfa * 0.9,
                cfg: cfgFogo
              });
            } else {
              desenharAnelPerspectivaCel(ctx, cx, cy + 4, r * 0.98 * entrada * pulso, {
                escalaY,
                espessura: 7,
                metade: 'tras',
                corExterna: palCel.escuro,
                corPrincipal: palCel.medio,
                corBrilho: palCel.claro,
                alfa: alfa * 0.92,
                erosao,
                pose: flip.quadro
              });
            }

            for (const o of orbitas) {
              if (o.frente) continue;
              desenharEstilhacoCel(ctx, o.ox, o.oy - 8, 5.2 * entrada, o.a + Math.PI / 2, palCel, {
                pose: o.i % 4,
                alfa: alfa * 0.85,
                corPrincipal: o.i % 2 === 0 ? palCel.claro : palCel.medio,
                corSombra: palCel.escuro
              });
            }
          },

          // CAMADA 2a: Aro vertical de proteção (escudo cel-shaded contido)
          corpoCel: () => {
            if (cfgCel.nivel !== 'baixa' && !ehFogo) {
              desenharAnelPerspectivaCel(ctx, cx, cy - 2, r * 0.88 * entrada * pulso, {
                escalaY: 0.94,
                espessura: 4.5,
                corExterna: palCel.escuro,
                corPrincipal: palCel.medio,
                corBrilho: palCel.nucleo,
                alfa: alfa * 0.62,
                erosao,
                pose: flip.quadro + 1
              });
            }
            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: Oclusão frontal — anel frontal + estilhaços orbitando na frente
          oclusaoFrontal: () => {
            if (ehFogo) {
              desenharAnelDeFogoContinuo(ctx, cx, cy + 4, r * 0.98 * entrada * pulso, palFogo, {
                escalaY,
                alturaChama: r * 0.38,
                metade: 'frente',
                tempoSeg: tSeg,
                erosao,
                alfa,
                cfg: cfgFogo
              });
            } else {
              desenharAnelPerspectivaCel(ctx, cx, cy + 4, r * 0.98 * entrada * pulso, {
                escalaY,
                espessura: 8.2,
                metade: 'frente',
                corExterna: palCel.escuro,
                corPrincipal: palCel.claro,
                corBrilho: palCel.nucleo,
                alfa,
                erosao,
                pose: flip.quadro
              });
            }

            for (const o of orbitas) {
              if (!o.frente) continue;
              desenharEstilhacoCel(ctx, o.ox, o.oy - 8, 6.2 * entrada, o.a + Math.PI / 2, palCel, {
                pose: o.i % 4,
                alfa,
                corPrincipal: o.i % 2 === 0 ? palCel.nucleo : palCel.claro,
                corSombra: palCel.escuro
              });
            }
          },

          // CAMADA 3: Brilho offscreen sutil + fagulhas
          topoLighter: () => {
            if (ehFogo) {
              desenharBrilhoFogoSuave(ctx, cx, cy, r * 1.15 * pulso, r * 0.9 * pulso, alfa * 0.44, palFogo, cfgFogo);
            } else {
              desenharSpriteBrilho(ctx, cx, cy, r * 1.12 * pulso, palCel.claro, alfa * 0.44, palCel.nucleo, cfgCel);
            }
            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, true);
          }
        });
      },
      onFim: () => {
        if (!persistente) {
          visivel = false;
          onfim?.();
        }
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
