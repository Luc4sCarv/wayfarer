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
    desenharColunaEspiralFogo,
    desenharGotasFogo,
    emitirGotasFogo,
    escalarQtdFogo,
    obterConfigFogo,
    PALETA_FOGO_PADRAO,
    type PaletaFogoContinuo,
    type ParticulaFogo
  } from '../formas-fogo';
  import {
    easeOutCubic,
    iniciarLoopCanvas,
    lerp,
    limitar,
    resolverCorCss,
    type Ponto
  } from '../motor-canvas';

  interface Props {
    /** Coordenada X do centro da coluna (vista de cima), em pixels. */
    x: number;
    /** Coordenada Y do centro da coluna (vista de cima), em pixels. */
    y: number;
    /** Raio do cilindro em pixels (padrão: 68). */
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
        : 68
  );
  const caixa = $derived(Math.max(220, raioEfetivo * 3.4));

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
    const escalaY = 0.54;
    const altMax = r * 2.15;

    const fragmentos: FragmentoCel[] = [];
    const gotas: ParticulaFogo[] = [];

    const qtdNuvens = cfgCel.nivel === 'baixa' ? 4 : 6;
    const nuvensBase = Array.from({ length: qtdNuvens }, (_, i) => {
      const a = (i * Math.PI * 2) / qtdNuvens;
      return {
        ang: a,
        frente: Math.sin(a) >= 0.08,
        raioB: r * lerp(0.18, 0.28, (i * 0.53) % 1),
        pose: i % 4
      };
    });

    // Extrai segmentos das fitas espirais do vórtice (estilo ref 06: redemoinho cel com oclusão frente/trás)
    const extrairEspiralColuna = (
      cx: number,
      yBase: number,
      idx: number,
      total: number,
      tSeg: number,
      altAtual: number,
      querFrente: boolean
    ): Ponto[][] => {
      const segs: Ponto[][] = [];
      let atual: Ponto[] = [];
      const passos = 24;
      for (let s = 0; s <= passos; s++) {
        const f = s / passos;
        const a = f * Math.PI * 3.1 - tSeg * 6.8 + (idx * Math.PI * 2) / total;
        const sa = Math.sin(a);
        const rFunil = r * (0.62 + 0.42 * f - 0.16 * Math.sin(f * Math.PI));
        const px = cx + Math.cos(a) * rFunil;
        const py = yBase - f * altAtual + sa * rFunil * 0.24;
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

    let emitiu = false;
    let acum = 0;

    return iniciarLoopCanvas({
      canvas,
      largura: caixa,
      altura: caixa,
      duracaoMs: 1000,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt, largura, altura }) => {
        const cx = largura / 2;
        const yBase = altura * 0.68;
        const tSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarFragmentosCel(fragmentos, dt);
        atualizarGotasFogo(gotas, dt);

        const seloEsc = easeOutCubic(limitar(p / 0.18, 0, 1));
        const pCol = limitar((p - 0.1) / 0.9, 0, 1);
        const expCol = easeOutCubic(limitar(pCol / 0.24, 0, 1));
        const altAtual = altMax * expCol;
        const erosao = pCol < 0.5 ? 0 : limitar((pCol - 0.5) / 0.48, 0, 1);
        const alfa = p < 0.1 ? p / 0.1 : p < 0.74 ? 1 : Math.max(0, 1 - (p - 0.74) / 0.26);

        if (p >= 0.12 && !emitiu) {
          emitiu = true;
          if (ehFogo) {
            emitirGotasFogo(gotas, cx, yBase - 8, escalarQtdFogo(6, cfgFogo, 2), palFogo, {
              velMin: 55,
              velMax: 165,
              angMin: -Math.PI * 0.85,
              angMax: -Math.PI * 0.15,
              raioSpawn: r * 0.6,
              largMin: 3.5,
              largMax: 6.8,
              compMin: 10,
              compMax: 20,
              vidaMin: 0.24,
              vidaMax: 0.5,
              ay: -90,
              tipo: 'gota',
              aditivo: false
            });
          } else {
            emitirFragmentosErosao(fragmentos, cx, yBase - 8, escalarQtdCel(9, cfgCel, 3), 'estilhaco-cel', palCel, {
              velMin: 60,
              velMax: 180,
              angMin: -Math.PI * 0.9,
              angMax: -Math.PI * 0.1,
              raioSpawn: r * 0.55,
              tamMin: 4,
              tamMax: 8,
              vidaMin: 0.24,
              vidaMax: 0.5,
              ay: -65,
              atrito: 0.94,
              corOverride: palCel.claro,
              aditivo: false
            });
          }
        }

        acum += dt;
        if (p > 0.14 && p < 0.7 && acum > (cfgCel.nivel === 'baixa' ? 0.08 : 0.036)) {
          acum = 0;
          const a = Math.random() * Math.PI * 2;
          const px = cx + Math.cos(a) * r * 0.72;
          const py = yBase - Math.random() * altAtual * 0.6;
          if (ehFogo) {
            emitirGotasFogo(gotas, px, py, 1, palFogo, {
              velMin: 45,
              velMax: 120,
              angMin: -Math.PI * 0.7,
              angMax: -Math.PI * 0.3,
              largMin: 2,
              largMax: 3.6,
              compMin: 8,
              compMax: 15,
              vidaMin: 0.18,
              vidaMax: 0.36,
              ay: -75,
              tipo: 'fagulha-fluxo',
              aditivo: true
            });
          } else {
            emitirFragmentosErosao(fragmentos, px, py, 1, 'fagulha-cel', palCel, {
              velMin: 40,
              velMax: 125,
              angMin: -Math.PI * 0.75,
              angMax: -Math.PI * 0.25,
              tamMin: 2,
              tamMax: 3.8,
              vidaMin: 0.18,
              vidaMax: 0.38,
              ay: -55,
              corOverride: palCel.claro,
              aditivo: true
            });
          }
        }

        const qtdFitas = cfgCel.nivel === 'baixa' ? 2 : 3;

        executarPipelineCel(ctx, {
          // CAMADA 1: Base 3/4 + anel traseiro + nuvens traseiras + fitas espirais traseiras
          fundoEscuro: () => {
            desenharBaseContatoChao(ctx, cx, yBase + 4, r * 1.12 * seloEsc, {
              escalaY,
              corSombra: palCel.fumacaEscura,
              corBorda: palCel.medio,
              corNucleo: p > 0.12 && p < 0.6 ? palCel.claro : undefined,
              alfa: alfa * 0.88,
              rachaduras: cfgCel.nivel !== 'baixa',
              semente: 709
            });

            if (ehFogo && p > 0.1) {
              desenharAnelDeFogoContinuo(ctx, cx, yBase + 2, r * lerp(0.75, 1.18, expCol), palFogo, {
                escalaY,
                alturaChama: r * 0.32,
                metade: 'tras',
                tempoSeg: tSeg,
                erosao,
                alfa: alfa * 0.9,
                cfg: cfgFogo
              });
            } else {
              desenharAnelPerspectivaCel(ctx, cx, yBase + 2, r * 1.06 * seloEsc, {
                escalaY,
                espessura: 8,
                metade: 'tras',
                corExterna: palCel.escuro,
                corPrincipal: palCel.medio,
                corBrilho: palCel.claro,
                alfa: alfa * 0.9,
                erosao,
                pose: flip.quadro
              });
            }

            if (p > 0.1) {
              for (const n of nuvensBase) {
                if (n.frente) continue;
                const d = r * lerp(0.68, 1.08, expCol);
                desenharNuvemCel(
                  ctx,
                  cx + Math.cos(n.ang) * d,
                  yBase + Math.sin(n.ang) * d * escalaY - pCol * 12,
                  n.raioB * expCol,
                  palCel,
                  {
                    pose: n.pose + Math.floor(flip.quadro / 3),
                    rotacao: n.ang,
                    luzX: cx,
                    luzY: yBase - altAtual * 0.3,
                    forcaRim: Math.max(0, 1 - pCol * 1.05),
                    alfa: alfa * 0.9,
                    erosao,
                    cfgCel
                  }
                );
              }

              if (!ehFogo) {
                for (let f = 0; f < qtdFitas; f++) {
                  for (const pts of extrairEspiralColuna(cx, yBase, f, qtdFitas, tSeg, altAtual, false)) {
                    desenharFitaVariavelCel(ctx, pts, {
                      larguraMax: r * 0.24,
                      corCorpo: f % 2 === 0 ? palCel.escuro : palCel.medio,
                      corContorno: palCel.escuro,
                      alfa: alfa * 0.92,
                      erosao
                    });
                  }
                }
              }
            }
          },

          // CAMADA 2a: Coluna de Fogo Espiral Contínua OU Núcleo do Vórtice Cel-Shaded
          corpoCel: () => {
            if (p > 0.1 && erosao < 0.95) {
              if (ehFogo) {
                desenharColunaEspiralFogo(ctx, cx, yBase + 2, palFogo, {
                  largura: r * 1.48 * expCol,
                  altura: altAtual,
                  tempoSeg: tSeg,
                  erosao,
                  alfa,
                  cfg: cfgFogo
                });
              } else {
                // Funil/coluna cel-shaded 4 tons (ref 06: núcleo luminoso intenso no centro do redemoinho)
                const wBase = r * 0.62 * (1 - erosao * 0.4);
                const wTopo = r * 0.88 * (1 - erosao * 0.35);
                const desenharTronco = (escW: number, corP: string) => {
                  ctx.save();
                  ctx.globalAlpha = alfa;
                  ctx.fillStyle = corP;
                  ctx.beginPath();
                  ctx.moveTo(cx - wBase * escW, yBase);
                  ctx.quadraticCurveTo(
                    cx - wBase * 0.65 * escW + Math.sin(tSeg * 8) * 5,
                    yBase - altAtual * 0.5,
                    cx - wTopo * escW,
                    yBase - altAtual
                  );
                  ctx.lineTo(cx + wTopo * escW, yBase - altAtual);
                  ctx.quadraticCurveTo(
                    cx + wBase * 0.65 * escW + Math.sin(tSeg * 8) * 5,
                    yBase - altAtual * 0.5,
                    cx + wBase * escW,
                    yBase
                  );
                  ctx.closePath();
                  ctx.fill();
                  ctx.restore();
                };

                desenharTronco(1.12, palCel.escuro);
                desenharTronco(1.0, palCel.medio);
                desenharTronco(0.7, palCel.claro);
                if (erosao < 0.72) {
                  desenharTronco(0.36 * (1 - erosao * 0.5), palCel.nucleo);
                }

                if (pCol < 0.38) {
                  const pi = pCol / 0.38;
                  desenharImpactoPontiagudoCel(ctx, cx, yBase - 4, r * lerp(0.5, 1.15, easeOutCubic(pi)), palCel, {
                    pose: flip.pose(4, 0),
                    escalaY: 0.62,
                    alfa: Math.max(0, 1 - pi * 1.05),
                    corExterna: palCel.escuro
                  });
                }
              }
            }

            if (ehFogo) desenharGotasFogo(ctx, gotas, false);
            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: Oclusão frontal — fitas escuras/claras cruzando NA FRENTE (ref 06!) + anéis frontais + nuvens
          oclusaoFrontal: () => {
            if (p > 0.1) {
              if (!ehFogo) {
                for (let f = 0; f < qtdFitas; f++) {
                  for (const pts of extrairEspiralColuna(cx, yBase, f, qtdFitas, tSeg, altAtual, true)) {
                    desenharFitaVariavelCel(ctx, pts, {
                      larguraMax: r * (f === 0 ? 0.32 : 0.22),
                      corCorpo: f === 0 ? palCel.escuro : palCel.claro,
                      corContorno: palCel.escuro,
                      corRim: cfgCel.rimLight ? palCel.nucleo : undefined,
                      ladoRim: 1,
                      alfa,
                      erosao
                    });
                  }
                }
              }

              for (const n of nuvensBase) {
                if (!n.frente) continue;
                const d = r * lerp(0.7, 1.12, expCol);
                desenharNuvemCel(
                  ctx,
                  cx + Math.cos(n.ang) * d,
                  yBase + Math.sin(n.ang) * d * escalaY + 4 - pCol * 8,
                  n.raioB * expCol,
                  palCel,
                  {
                    pose: n.pose + Math.floor(flip.quadro / 3),
                    rotacao: n.ang,
                    luzX: cx,
                    luzY: yBase - altAtual * 0.3,
                    forcaRim: Math.max(0, 1 - pCol * 1.05),
                    alfa: alfa * 0.94,
                    erosao,
                    cfgCel
                  }
                );
              }

              // Anel de choque na base (metade frontal)
              if (ehFogo) {
                desenharAnelDeFogoContinuo(ctx, cx, yBase + 2, r * lerp(0.75, 1.18, expCol), palFogo, {
                  escalaY,
                  alturaChama: r * 0.36,
                  metade: 'frente',
                  tempoSeg: tSeg,
                  erosao,
                  alfa,
                  cfg: cfgFogo
                });
              } else {
                desenharAnelPerspectivaCel(ctx, cx, yBase + 2, r * 1.06 * seloEsc, {
                  escalaY,
                  espessura: 9,
                  metade: 'frente',
                  corExterna: palCel.escuro,
                  corPrincipal: palCel.claro,
                  corBrilho: palCel.nucleo,
                  alfa,
                  erosao,
                  pose: flip.quadro
                });
              }

              // Onda expansiva na queda do pilar
              if (pCol < 0.72) {
                const po = pCol / 0.72;
                desenharAnelPerspectivaCel(ctx, cx, yBase + 4, r * lerp(0.35, 1.45, easeOutCubic(po)), {
                  escalaY,
                  espessura: lerp(9, 2, po),
                  metade: 'frente',
                  corExterna: palCel.escuro,
                  corPrincipal: palCel.claro,
                  corBrilho: palCel.nucleo,
                  alfa: Math.max(0, 1 - po * 0.86),
                  erosao: Math.max(0, (po - 0.34) / 0.66),
                  pose: flip.quadro + 1
                });
              }
            }
          },

          // CAMADA 3: Brilho offscreen + fagulhas
          topoLighter: () => {
            if (p > 0.1 && p < 0.78) {
              const fb = p < 0.24 ? (p - 0.1) / 0.14 : Math.pow(1 - (p - 0.24) / 0.54, 1.35);
              if (ehFogo) {
                desenharBrilhoFogoSuave(ctx, cx, yBase - altAtual * 0.45, r * 1.15, altAtual * 0.62, fb * 0.58, palFogo, cfgFogo);
              } else {
                desenharSpriteBrilho(ctx, cx, yBase - altAtual * 0.42, r * 1.18, palCel.claro, fb * 0.64, palCel.nucleo, cfgCel);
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
    style:transform="translate3d({x}px, {y}px, 0) translate(-50%, -62%)"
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
