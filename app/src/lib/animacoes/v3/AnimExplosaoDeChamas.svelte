<script lang="ts">
  import { onMount } from 'svelte';
  import { PALETAS_CEL, type QualidadeAnimacao } from '../elementos';
  import {
    cadenciaFlipbook,
    desenharBaseContatoChao,
    desenharNuvemCel,
    desenharVolutaCel,
    executarPipelineCel,
    obterConfigCel
  } from '../formas-cel';
  import {
    atualizarGotasFogo,
    desenharAnelDeFogoContinuo,
    desenharBrilhoFogoSuave,
    desenharGotasFogo,
    desenharJatoConeFogoContinuo,
    emitirGotasFogo,
    escalarQtdFogo,
    obterConfigFogo,
    PALETA_FOGO_PADRAO,
    type ParticulaFogo
  } from '../formas-fogo';
  import { easeOutCubic, iniciarLoopCanvas, lerp, limitar, type Ponto } from '../motor-canvas';

  interface Props {
    /** Ponto de origem (mãos do conjurador) em pixels. */
    de: Ponto;
    /** Direção central do cone em graus (0 = direita). */
    angulo?: number;
    /** Comprimento do leque de chamas em pixels (padrão: 220). */
    comprimento?: number;
    /** Abertura do cone em graus (padrão: 68). */
    abertura?: number;
    /** Qualidade gráfica ('alta' | 'media' | 'baixa'). */
    qualidade?: QualidadeAnimacao;
    /** Se false (ou prefers-reduced-motion), pula a animação e encerra direto. */
    animar?: boolean;
    /** Callback chamado uma única vez ao concluir. */
    onfim?: () => void;
  }

  let {
    de,
    angulo = 0,
    comprimento = 220,
    abertura = 68,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const compSeguro = $derived(Math.max(70, comprimento));
  const aberturaSeg = $derived(limitar(abertura, 25, 130));
  const caixa = $derived(Math.max(280, (compSeguro + 96) * 2));

  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  onMount(() => {
    const palCel = PALETAS_CEL.fogo;
    const palFogo = PALETA_FOGO_PADRAO;
    const cfgCel = obterConfigCel(qualidade);
    const cfgFogo = obterConfigFogo(qualidade);
    const radCentro = (angulo * Math.PI) / 180;
    const meiaAb = ((aberturaSeg / 2) * Math.PI) / 180;
    const ux = Math.cos(radCentro);
    const uy = Math.sin(radCentro);

    const gotas: ParticulaFogo[] = [];

    // Nuvens de fumaça 3 tons nas bordas externas do leque (trás/frente)
    const qtdNuvens = cfgCel.nivel === 'baixa' ? 5 : cfgCel.nivel === 'media' ? 7 : 9;
    const nuvensLeque = Array.from({ length: qtdNuvens }, (_, i) => {
      const f = qtdNuvens <= 1 ? 0.5 : i / (qtdNuvens - 1);
      const a = lerp(radCentro - meiaAb * 1.1, radCentro + meiaAb * 1.1, f);
      return {
        ang: a,
        distF: lerp(0.9, 1.14, i % 2 === 0 ? 0.92 : 0.32),
        raio: lerp(15, 25, (i * 0.57) % 1),
        frente: i % 2 === 1,
        pose: i % 4
      };
    });

    let disparou = false;
    let erodiu = false;
    let acum = 0;

    return iniciarLoopCanvas({
      canvas,
      largura: caixa,
      altura: caixa,
      duracaoMs: 1150,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt, largura, altura }) => {
        const cx = largura / 2;
        const cy = altura / 2;
        const tSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarGotasFogo(gotas, dt);

        const pf = limitar((p - 0.05) / 0.95, 0, 1);
        const exp = easeOutCubic(limitar(pf / 0.28, 0, 1));
        const alcance = compSeguro * exp;
        const erosaoCone = pf < 0.48 ? 0 : limitar((pf - 0.48) / 0.5, 0, 1);
        const erosaoFumaca = pf < 0.58 ? 0 : limitar((pf - 0.58) / 0.42, 0, 1);
        const alfaCone = pf < 0.07 ? pf / 0.07 : pf < 0.78 ? 1 : Math.max(0, 1 - (pf - 0.78) / 0.22);

        if (p >= 0.08 && !disparou) {
          disparou = true;
          emitirGotasFogo(gotas, cx + ux * 18, cy + uy * 18, escalarQtdFogo(7, cfgFogo, 3), palFogo, {
            velMin: compSeguro * 0.9,
            velMax: compSeguro * 1.9,
            angMin: radCentro - meiaAb * 0.96,
            angMax: radCentro + meiaAb * 0.96,
            raioSpawn: 10,
            largMin: 3.5,
            largMax: 7,
            compMin: 11,
            compMax: 21,
            vidaMin: 0.24,
            vidaMax: 0.48,
            ay: -40,
            atrito: 0.93,
            tipo: 'gota',
            aditivo: false
          });
          emitirGotasFogo(gotas, cx + ux * 14, cy + uy * 14, escalarQtdFogo(10, cfgFogo, 3), palFogo, {
            velMin: compSeguro * 0.98,
            velMax: compSeguro * 2.15,
            angMin: radCentro - meiaAb * 0.98,
            angMax: radCentro + meiaAb * 0.98,
            raioSpawn: 10,
            largMin: 2,
            largMax: 3.8,
            compMin: 9,
            compMax: 19,
            vidaMin: 0.22,
            vidaMax: 0.52,
            ay: -38,
            atrito: 0.93,
            tipo: 'fagulha-fluxo',
            aditivo: true
          });
        }

        if (p >= 0.1 && pf < 0.6) {
          acum += dt;
          if (acum > (cfgFogo.nivel === 'baixa' ? 0.095 : 0.048)) {
            acum = 0;
            const lado = Math.random() > 0.5 ? 1 : -1;
            const a = radCentro + lado * meiaAb * lerp(0.82, 1.08, Math.random());
            const d = alcance * lerp(0.45, 0.98, Math.random());
            emitirGotasFogo(gotas, cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1, palFogo, {
              velMin: 55,
              velMax: 145,
              angMin: a - 0.2,
              angMax: a + 0.2,
              largMin: 2.8,
              largMax: 5,
              compMin: 8,
              compMax: 16,
              vidaMin: 0.2,
              vidaMax: 0.36,
              ay: -45,
              tipo: Math.random() > 0.4 ? 'fagulha-fluxo' : 'gota',
              aditivo: Math.random() > 0.4
            });
          }
        }

        if (p >= 0.62 && !erodiu) {
          erodiu = true;
          const qtdE = escalarQtdFogo(6, cfgFogo, 2);
          for (let i = 0; i < qtdE; i++) {
            const a = lerp(radCentro - meiaAb * 0.95, radCentro + meiaAb * 0.95, (i + 0.5) / qtdE);
            const d = compSeguro * lerp(0.55, 1.02, Math.random());
            emitirGotasFogo(gotas, cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1, palFogo, {
              velMin: 35,
              velMax: 100,
              angMin: a - 0.32,
              angMax: a + 0.32,
              largMin: 4,
              largMax: 7.5,
              compMin: 11,
              compMax: 21,
              vidaMin: 0.22,
              vidaMax: 0.44,
              ay: -75,
              atrito: 0.94,
              tipo: 'gota',
              aditivo: false
            });
          }
        }

        executarPipelineCel(ctx, {
          // CAMADA 1: Base no conjurador + sombra quente no solo + anel de ignição traseiro + fumaça traseira
          fundoEscuro: () => {
            if (p < 0.72) {
              const fc = p < 0.14 ? p / 0.14 : Math.max(0, 1 - (p - 0.14) / 0.58);
              desenharBaseContatoChao(ctx, cx, cy + 8, 34 * easeOutCubic(limitar(p / 0.16, 0, 1)), {
                escalaY: 0.56,
                corSombra: palCel.fumacaEscura,
                corBorda: palFogo.externo,
                alfa: fc * 0.78
              });
            }

            if (p >= 0.08 && alcance > 12) {
              // Sombra suave no chão sob o leque (ancoragem 3/4 em mapa claro e escuro)
              ctx.save();
              ctx.translate(cx, cy + 12);
              ctx.rotate(radCentro);
              ctx.globalAlpha = alfaCone * (1 - erosaoCone) * 0.34;
              ctx.fillStyle = palCel.fumacaEscura;
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.arc(0, 0, alcance * 0.98, -meiaAb * 1.02, meiaAb * 1.02);
              ctx.closePath();
              ctx.fill();
              ctx.restore();

              // Anel fino de ignição perpendicular (metade traseira)
              if (pf < 0.42) {
                const pa = pf / 0.42;
                desenharAnelDeFogoContinuo(ctx, cx + ux * 16, cy + uy * 16, lerp(14, 42, easeOutCubic(pa)), palFogo, {
                  escalaY: 0.34,
                  rotacao: radCentro + Math.PI / 2,
                  alturaChama: lerp(13, 6, pa),
                  metade: 'tras',
                  tempoSeg: tSeg,
                  erosao: Math.max(0, (pa - 0.38) / 0.62),
                  alfa: Math.max(0, 1 - pa * 0.88),
                  cfg: cfgFogo
                });
              }

              // Nuvens traseiras na borda do leque
              for (const n of nuvensLeque) {
                if (n.frente) continue;
                const d = alcance * n.distF * lerp(0.75, 1.08, exp);
                desenharNuvemCel(
                  ctx,
                  cx + Math.cos(n.ang) * d,
                  cy + Math.sin(n.ang) * d - pf * 14,
                  n.raio * lerp(0.65, 1.2, exp),
                  palCel,
                  {
                    pose: n.pose + Math.floor(flip.quadro / 3),
                    rotacao: n.ang,
                    luzX: cx + ux * alcance * 0.4,
                    luzY: cy + uy * alcance * 0.4,
                    forcaRim: Math.max(0, 1 - pf * 1.05),
                    alfa: alfaCone * 0.92,
                    erosao: erosaoFumaca,
                    cfgCel
                  }
                );
              }
            }
          },

          // CAMADA 2a: UMA ÚNICA silhueta contínua de cone + frente billowing (zero mini-chamas sobrepostas!)
          corpoCel: () => {
            if (p >= 0.05 && alcance > 10) {
              desenharJatoConeFogoContinuo(ctx, cx, cy, palFogo, {
                angulo: radCentro,
                comprimento: alcance,
                meiaAbertura: meiaAb,
                tempoSeg: tSeg,
                erosao: erosaoCone,
                alfa: alfaCone,
                gotas: 4,
                cfg: cfgFogo
              });
            }

            desenharGotasFogo(ctx, gotas, false);
          },

          // CAMADA 2b: Oclusão frontal — anel fino de ignição + nuvens de fumaça 3 tons + volutas
          oclusaoFrontal: () => {
            if (p < 0.05 || alcance <= 10) return;

            if (pf < 0.42) {
              const pa = pf / 0.42;
              desenharAnelDeFogoContinuo(ctx, cx + ux * 16, cy + uy * 16, lerp(14, 42, easeOutCubic(pa)), palFogo, {
                escalaY: 0.34,
                rotacao: radCentro + Math.PI / 2,
                alturaChama: lerp(14, 7, pa),
                metade: 'frente',
                tempoSeg: tSeg,
                erosao: Math.max(0, (pa - 0.38) / 0.62),
                alfa: Math.max(0, 1 - pa * 0.86),
                cfg: cfgFogo
              });
            }

            for (const n of nuvensLeque) {
              if (!n.frente) continue;
              const d = alcance * n.distF * lerp(0.75, 1.1, exp);
              desenharNuvemCel(
                ctx,
                cx + Math.cos(n.ang) * d,
                cy + Math.sin(n.ang) * d + 4 - pf * 10,
                n.raio * lerp(0.68, 1.22, exp),
                palCel,
                {
                  pose: n.pose + Math.floor(flip.quadro / 3),
                  rotacao: n.ang,
                  luzX: cx + ux * alcance * 0.4,
                  luzY: cy + uy * alcance * 0.4,
                  forcaRim: Math.max(0, 1 - pf * 1.05),
                  alfa: alfaCone * 0.94,
                  erosao: erosaoFumaca,
                  cfgCel
                }
              );
            }

            if (cfgCel.camadasExtras && pf > 0.14 && pf < 0.85) {
              const pv = (pf - 0.14) / 0.71;
              const av = Math.sin(pv * Math.PI);
              for (const lado of [-1, 1]) {
                const aV = radCentro + lado * meiaAb * 1.04;
                const dV = alcance * lerp(0.5, 0.96, pv);
                desenharVolutaCel(
                  ctx,
                  cx + Math.cos(aV) * dV,
                  cy + Math.sin(aV) * dV - pv * 10,
                  lerp(15, 25, pv) * (1 - pv * 0.35),
                  aV + lado * 0.4,
                  palCel.fumacaEscura,
                  palCel.fumacaLuz,
                  { pose: flip.pose(3, lado > 0 ? 0 : 1), espelhar: lado < 0, alfa: av * 0.9 }
                );
              }
            }
          },

          // CAMADA 3: Topo 'lighter' — brilho suave pré-renderizado + fagulhas de fluxo
          topoLighter: () => {
            if (p >= 0.08 && pf < 0.65) {
              const fB = pf < 0.12 ? pf / 0.12 : Math.pow(1 - (pf - 0.12) / 0.53, 1.4);
              desenharBrilhoFogoSuave(ctx, cx + ux * 18, cy + uy * 18, 52, 46, fB * 0.68, palFogo, cfgFogo);
              desenharBrilhoFogoSuave(
                ctx,
                cx + ux * alcance * 0.56,
                cy + uy * alcance * 0.56,
                alcance * 0.46,
                Math.max(36, alcance * Math.sin(meiaAb) * 0.95),
                fB * 0.46,
                palFogo,
                cfgFogo,
                radCentro
              );
            }
            desenharGotasFogo(ctx, gotas, true);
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
    style:transform="translate3d({de.x}px, {de.y}px, 0) translate(-50%, -50%)"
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
