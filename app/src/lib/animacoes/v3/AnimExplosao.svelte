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
    desenharImpactoPontiagudoCel,
    desenharNuvemCel,
    desenharSpriteBrilho,
    desenharVolutaCel,
    emitirFragmentosErosao,
    escalarQtdCel,
    executarPipelineCel,
    obterConfigCel,
    type FragmentoCel
  } from '../formas-cel';
  import {
    atualizarGotasFogo,
    criarPaletaFogo,
    desenharAnelDeFogoContinuo,
    desenharBrilhoFogoSuave,
    desenharExplosaoFogoContinua,
    desenharGotasFogo,
    emitirGotasFogo,
    escalarQtdFogo,
    obterConfigFogo,
    PALETA_FOGO_PADRAO,
    type PaletaFogoContinuo,
    type ParticulaFogo
  } from '../formas-fogo';
  import {
    criarRng,
    easeOutCubic,
    iniciarLoopCanvas,
    lerp,
    limitar,
    resolverCorCss,
    type Ponto
  } from '../motor-canvas';

  interface Props {
    /** Coordenada X do centro da explosão, em pixels. */
    x: number;
    /** Coordenada Y do centro da explosão, em pixels. */
    y: number;
    /** Raio da esfera/explosão em pixels (padrão: 90). */
    raio?: number;
    /** Diâmetro alternativo em pixels (usado se `raio` não for especificado). */
    tamanho?: number;
    /** Elemento mágico (define paleta e detalhe). Padrão: 'fogo'. */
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
    raio = undefined,
    tamanho = undefined,
    elemento = 'fogo',
    cor = undefined,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const raioEfetivo = $derived(
    typeof raio === 'number' && raio > 0
      ? raio
      : typeof tamanho === 'number' && tamanho > 0
        ? tamanho / 2
        : 90
  );
  const caixa = $derived(Math.max(210, raioEfetivo * 2 + 150));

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
      const palCel = PALETAS_CEL[el] ?? PALETAS_CEL.fogo;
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
    const r = raioEfetivo;
    const escalaY = 0.58;

    const fragmentos: FragmentoCel[] = [];
    const gotas: ParticulaFogo[] = [];

    const qtdNuvens = cfgCel.nivel === 'baixa' ? 6 : cfgCel.nivel === 'media' ? 8 : 10;
    const nuvensAnel = Array.from({ length: qtdNuvens }, (_, i) => {
      const a = (i * Math.PI * 2) / qtdNuvens + (i % 2 === 0 ? 0.14 : -0.1);
      return {
        ang: a,
        frente: Math.sin(a) >= 0.08,
        distF: lerp(0.7, 1.04, (i * 0.37) % 1),
        raioB: r * lerp(0.2, 0.3, (i * 0.61) % 1),
        pose: i % 4
      };
    });

    let emitiu = false;
    let erodiu = false;

    return iniciarLoopCanvas({
      canvas,
      largura: caixa,
      altura: caixa,
      duracaoMs: 920,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt, largura, altura }) => {
        const cx = largura / 2;
        const cy = altura / 2;
        const tSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarFragmentosCel(fragmentos, dt);
        atualizarGotasFogo(gotas, dt);

        if (!emitiu) {
          emitiu = true;
          if (ehFogo) {
            emitirGotasFogo(gotas, cx, cy - 4, escalarQtdFogo(8, cfgFogo, 3), palFogo, {
              velMin: 85 * (r / 90),
              velMax: 235 * (r / 90),
              raioSpawn: r * 0.48,
              largMin: 4,
              largMax: 8,
              compMin: 11,
              compMax: 22,
              vidaMin: 0.24,
              vidaMax: 0.5,
              ay: -80,
              tipo: 'gota',
              aditivo: false
            });
            emitirGotasFogo(gotas, cx, cy - 4, escalarQtdFogo(10, cfgFogo, 3), palFogo, {
              velMin: 95 * (r / 90),
              velMax: 270 * (r / 90),
              raioSpawn: r * 0.36,
              largMin: 2,
              largMax: 3.8,
              compMin: 9,
              compMax: 18,
              vidaMin: 0.22,
              vidaMax: 0.52,
              ay: -60,
              tipo: 'fagulha-fluxo',
              aditivo: true
            });
          } else {
            emitirFragmentosErosao(fragmentos, cx, cy, escalarQtdCel(13, cfgCel, 4), 'estilhaco-cel', palCel, {
              velMin: 85 * (r / 90),
              velMax: 245 * (r / 90),
              raioSpawn: r * 0.35,
              tamMin: 4.5,
              tamMax: 9.5,
              vidaMin: 0.26,
              vidaMax: 0.56,
              atrito: 0.92,
              corOverride: palCel.claro,
              aditivo: false
            });
            emitirFragmentosErosao(fragmentos, cx, cy, escalarQtdCel(14, cfgCel, 4), 'fagulha-cel', palCel, {
              velMin: 100 * (r / 90),
              velMax: 280 * (r / 90),
              raioSpawn: r * 0.3,
              tamMin: 2.2,
              tamMax: 4.4,
              vidaMin: 0.24,
              vidaMax: 0.54,
              atrito: 0.92,
              corOverride: palCel.claro,
              aditivo: true
            });
          }
        }

        if (!erodiu && p >= 0.56) {
          erodiu = true;
          if (ehFogo) {
            emitirGotasFogo(gotas, cx, cy - r * 0.16, escalarQtdFogo(5, cfgFogo, 2), palFogo, {
              velMin: 28,
              velMax: 95,
              angMin: -Math.PI * 0.9,
              angMax: -Math.PI * 0.1,
              raioSpawn: r * 0.62,
              largMin: 3.8,
              largMax: 7,
              compMin: 10,
              compMax: 19,
              vidaMin: 0.22,
              vidaMax: 0.42,
              ay: -95,
              tipo: 'gota',
              aditivo: false
            });
          } else if (cfgCel.camadasExtras) {
            emitirFragmentosErosao(fragmentos, cx, cy, escalarQtdCel(6, cfgCel, 2), 'voluta-cel', palCel, {
              velMin: 35,
              velMax: 100,
              raioSpawn: r * 0.55,
              tamMin: 9,
              tamMax: 16,
              vidaMin: 0.26,
              vidaMax: 0.46,
              ay: -40,
              atrito: 0.94,
              aditivo: false
            });
          }
        }

        const exp = easeOutCubic(limitar(p / 0.28, 0, 1));
        const erosao = p < 0.42 ? 0 : limitar((p - 0.42) / 0.56, 0, 1);
        const erosaoFumaca = p < 0.54 ? 0 : limitar((p - 0.54) / 0.46, 0, 1);
        const alfa = p < 0.08 ? p / 0.08 : p < 0.76 ? 1 : Math.max(0, 1 - (p - 0.76) / 0.24);
        const ehEletrico = elemento === 'eletricidade' && !ehFogo;

        executarPipelineCel(ctx, {
          // CAMADA 1: Base 3/4 no solo + anel traseiro + nuvens de fumaça traseiras
          fundoEscuro: () => {
            desenharBaseContatoChao(ctx, cx, cy + 6, r * 1.06 * exp, {
              escalaY,
              corSombra: palCel.fumacaEscura,
              corBorda: p < 0.58 ? palCel.medio : undefined,
              corNucleo: p < 0.4 ? palCel.claro : undefined,
              alfa: alfa * 0.86,
              rachaduras: cfgCel.nivel !== 'baixa',
              semente: 613
            });

            if (p < 0.76) {
              const po = p / 0.76;
              if (ehFogo) {
                desenharAnelDeFogoContinuo(ctx, cx, cy + 6, r * lerp(0.42, 1.28, easeOutCubic(po)), palFogo, {
                  escalaY,
                  alturaChama: r * lerp(0.28, 0.13, po),
                  metade: 'tras',
                  tempoSeg: tSeg,
                  erosao: Math.max(0, (po - 0.36) / 0.64),
                  alfa: Math.max(0, 1 - po * 0.86),
                  cfg: cfgFogo
                });
              } else {
                desenharAnelPerspectivaCel(ctx, cx, cy + 6, r * lerp(0.32, 1.24, easeOutCubic(po)), {
                  escalaY,
                  espessura: lerp(11, 2.2, po),
                  metade: 'tras',
                  corExterna: palCel.escuro,
                  corPrincipal: palCel.medio,
                  corBrilho: palCel.claro,
                  alfa: Math.max(0, 1 - po * 0.86),
                  erosao: Math.max(0, (po - 0.36) / 0.64),
                  pose: flip.quadro
                });
              }
            }

            for (const n of nuvensAnel) {
              if (n.frente) continue;
              const d = r * n.distF * lerp(0.44, 1.15, easeOutCubic(limitar(p * 1.35, 0, 1)));
              desenharNuvemCel(
                ctx,
                cx + Math.cos(n.ang) * d,
                cy + Math.sin(n.ang) * d * escalaY - p * r * 0.22,
                n.raioB * lerp(0.62, 1.22, exp),
                palCel,
                {
                  pose: n.pose + Math.floor(flip.quadro / 3),
                  rotacao: n.ang * 0.5,
                  luzX: cx,
                  luzY: cy - r * 0.1,
                  forcaRim: Math.max(0, 1 - p * 1.1),
                  alfa: alfa * 0.94,
                  erosao: erosaoFumaca,
                  cfgCel
                }
              );
            }
          },

          // CAMADA 2a: Corpo da explosão — Fogo contínuo em silhueta única OU esfera cel-shaded em fases
          corpoCel: () => {
            if (ehFogo) {
              if (erosao < 0.96) {
                desenharExplosaoFogoContinua(ctx, cx, cy + 6, r * 1.14, palFogo, {
                  tempoSeg: tSeg,
                  expansao: exp,
                  erosao,
                  alfa,
                  escalaY: 0.72,
                  alturaCoroa: 1.28,
                  gotas: 3,
                  cfg: cfgFogo
                });
              }
              desenharGotasFogo(ctx, gotas, false);
            } else {
              // Esfera cel-shaded em fases (ref 07: carga seca -> casca recortada -> erosão em arcos)
              const rEsf = r * lerp(0.28, 0.96, exp) * (1 - erosao * 0.12);
              if (erosao < 0.92 && alfa > 0.02) {
                ctx.save();
                ctx.globalAlpha = alfa * (1 - erosao * 0.55);

                // Casca escura externa + corpo principal + crescente iluminada
                if (erosao < 0.58) {
                  const fInt = 1 - erosao / 0.58;
                  ctx.fillStyle = palCel.escuro;
                  ctx.beginPath();
                  ctx.arc(cx, cy - r * 0.08, rEsf + 4.5, 0, Math.PI * 2);
                  ctx.fill();

                  ctx.fillStyle = elemento === 'trevas' ? palCel.escuro : palCel.medio;
                  ctx.beginPath();
                  ctx.arc(cx, cy - r * 0.08, rEsf, 0, Math.PI * 2);
                  ctx.fill();

                  // Anel interno recortado cel-shaded
                  ctx.fillStyle = elemento === 'trevas' ? palCel.medio : palCel.claro;
                  ctx.beginPath();
                  ctx.arc(cx, cy - r * 0.08, rEsf * 0.78 * fInt, 0, Math.PI * 2);
                  ctx.fill();
                }

                // Borda energética da esfera se erodindo em fragmentos (ref 07 fase 5–7)
                desenharAnelPerspectivaCel(ctx, cx, cy - r * 0.08, rEsf, {
                  escalaY: 1,
                  espessura: lerp(10, 2.5, erosao),
                  corExterna: palCel.escuro,
                  corPrincipal: palCel.claro,
                  corBrilho: palCel.nucleo,
                  alfa: alfa * (1 - erosao * 0.72),
                  erosao,
                  pose: flip.quadro
                });

                ctx.restore();
              }

              // Impacto pontiagudo central no clímax
              if (p < 0.54) {
                const pi = p / 0.54;
                desenharImpactoPontiagudoCel(ctx, cx, cy - r * 0.08, r * lerp(0.45, 1.06, easeOutCubic(pi)), palCel, {
                  pose: flip.pose(4, 0),
                  rotacao: flip.quadro * 0.2,
                  alfa: Math.max(0, 1 - pi * 1.04),
                  corExterna: palCel.escuro
                });
              }

              // Raios elétricos radiais ou tentáculos sombrios conforme o elemento
              if (ehEletrico && p < 0.75) {
                const qtdArc = cfgCel.nivel === 'baixa' ? 4 : 7;
                const rng = criarRng(flip.quadro * 37 + 19);
                for (let i = 0; i < qtdArc; i++) {
                  const a = (i * Math.PI * 2) / qtdArc + flip.quadro * 0.16;
                  const pts: Ponto[] = [{ x: cx, y: cy - r * 0.08 }];
                  const dMax = r * lerp(0.65, 1.08, exp);
                  for (let s = 1; s <= 4; s++) {
                    const f = s / 4;
                    const jit = (s % 2 === 0 ? 1 : -1) * lerp(0.08, 0.25, rng()) * Math.sin(f * Math.PI);
                    pts.push({
                      x: cx + Math.cos(a + jit) * dMax * f,
                      y: cy - r * 0.08 + Math.sin(a + jit) * dMax * f
                    });
                  }
                  desenharFitaVariavelCel(ctx, pts, {
                    larguraMax: 6.5,
                    perfil: (f) => Math.pow(1 - f, 0.55),
                    corCorpo: i % 2 === 0 ? palCel.claro : palCel.nucleo,
                    corContorno: palCel.escuro,
                    alfa: alfa * (1 - erosao),
                    erosao
                  });
                }
              } else if (elemento === 'trevas' && p < 0.82) {
                const qtdT = cfgCel.nivel === 'baixa' ? 4 : 7;
                for (let i = 0; i < qtdT; i++) {
                  const a = (i * Math.PI * 2) / qtdT + 0.2;
                  const pts: Ponto[] = [];
                  for (let s = 0; s <= 7; s++) {
                    const f = s / 7;
                    const d = r * exp * 0.96 * f;
                    const ond = Math.sin(f * 5 - tSeg * 8 + i) * r * 0.14 * f;
                    pts.push({
                      x: cx + Math.cos(a) * d - Math.sin(a) * ond,
                      y: cy + Math.sin(a) * d * 0.72 + Math.cos(a) * ond * 0.72
                    });
                  }
                  desenharFitaVariavelCel(ctx, pts, {
                    larguraMax: 11,
                    perfil: (f) => Math.pow(1 - f, 0.72),
                    corCorpo: palCel.escuro,
                    corRim: cfgCel.rimLight ? palCel.claro : undefined,
                    ladoRim: i % 2 === 0 ? 1 : -1,
                    alfa: alfa * 0.94,
                    erosao
                  });
                }
              }
            }

            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: Oclusão frontal — fumaça 3 tons + anel frontal + anel equatorial inclinado
          oclusaoFrontal: () => {
            for (const n of nuvensAnel) {
              if (!n.frente) continue;
              const d = r * n.distF * lerp(0.46, 1.16, easeOutCubic(limitar(p * 1.32, 0, 1)));
              desenharNuvemCel(
                ctx,
                cx + Math.cos(n.ang) * d,
                cy + Math.sin(n.ang) * d * escalaY + 5 - p * r * 0.14,
                n.raioB * lerp(0.66, 1.24, exp),
                palCel,
                {
                  pose: n.pose + Math.floor(flip.quadro / 3),
                  rotacao: n.ang * 0.5,
                  luzX: cx,
                  luzY: cy - r * 0.12,
                  forcaRim: Math.max(0, 1 - p * 1.08),
                  alfa: alfa * 0.94,
                  erosao: erosaoFumaca,
                  cfgCel
                }
              );
            }

            if (p < 0.76) {
              const po = p / 0.76;
              if (ehFogo) {
                desenharAnelDeFogoContinuo(ctx, cx, cy + 6, r * lerp(0.42, 1.28, easeOutCubic(po)), palFogo, {
                  escalaY,
                  alturaChama: r * lerp(0.3, 0.14, po),
                  metade: 'frente',
                  tempoSeg: tSeg,
                  erosao: Math.max(0, (po - 0.36) / 0.64),
                  alfa: Math.max(0, 1 - po * 0.84),
                  cfg: cfgFogo
                });
              } else {
                desenharAnelPerspectivaCel(ctx, cx, cy + 6, r * lerp(0.32, 1.24, easeOutCubic(po)), {
                  escalaY,
                  espessura: lerp(12.5, 2.4, po),
                  metade: 'frente',
                  corExterna: palCel.escuro,
                  corPrincipal: palCel.claro,
                  corBrilho: palCel.nucleo,
                  alfa: Math.max(0, 1 - po * 0.84),
                  erosao: Math.max(0, (po - 0.36) / 0.64),
                  pose: flip.quadro
                });
              }
            }

            if (cfgCel.camadasExtras && p > 0.16 && p < 0.86) {
              const pv = (p - 0.16) / 0.7;
              const av = Math.sin(pv * Math.PI);
              for (const lado of [-1, 1]) {
                desenharVolutaCel(
                  ctx,
                  cx + lado * r * lerp(0.54, 1.16, easeOutCubic(pv)),
                  cy + 6 - pv * 16,
                  r * lerp(0.2, 0.32, pv) * (1 - pv * 0.4),
                  lado > 0 ? -0.35 : Math.PI + 0.35,
                  palCel.fumacaEscura,
                  palCel.fumacaLuz,
                  { pose: flip.pose(3, lado > 0 ? 0 : 1), espelhar: lado < 0, alfa: av * 0.88 }
                );
              }
            }
          },

          // CAMADA 3: Brilho offscreen + fagulhas
          topoLighter: () => {
            if (p < 0.64) {
              const fn = p < 0.12 ? 1 : Math.pow(1 - (p - 0.12) / 0.52, 1.4);
              if (ehFogo) {
                desenharBrilhoFogoSuave(ctx, cx, cy - r * 0.1, r * 1.28 * exp, r * 1.1 * exp, fn * 0.7, palFogo, cfgFogo);
              } else {
                desenharSpriteBrilho(ctx, cx, cy - r * 0.08, r * 1.18 * exp, palCel.claro, fn * 0.68, palCel.nucleo, cfgCel);
              }
            }
            if (ehFogo) desenharGotasFogo(ctx, gotas, true);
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
