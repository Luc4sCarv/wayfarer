<script lang="ts">
  import { onMount } from 'svelte';
  import { PALETAS_CEL, type QualidadeAnimacao } from '../elementos';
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
  import { easeOutCubic, iniciarLoopCanvas, lerp, limitar, type Ponto } from '../motor-canvas';

  interface Props {
    /** Coordenada X do centro da área em pixels. */
    x: number;
    /** Coordenada Y do centro da área em pixels. */
    y: number;
    /** Raio da área dos tentáculos em pixels (padrão: 96). */
    raio?: number;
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
    raio = 96,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const caixa = $derived(Math.max(260, raio * 2 + 136));
  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  onMount(() => {
    const pal = PALETAS_CEL.trevas;
    const cfgCel = obterConfigCel(qualidade);
    const r = raio;
    const escalaY = 0.56;
    const fragmentos: FragmentoCel[] = [];

    // 10 tentáculos viscosos em perspectiva 3/4, separados em metade traseira (sin < 0) e frontal (sin >= 0)
    const qtdTents = cfgCel.nivel === 'baixa' ? 6 : cfgCel.nivel === 'media' ? 8 : 10;
    const tentaculos = Array.from({ length: qtdTents }, (_, i) => {
      const a = (i * Math.PI * 2) / qtdTents + (i % 2 === 0 ? 0.14 : -0.14);
      const dOrig = r * (0.2 + (i % 3) * 0.18);
      const sa = Math.sin(a);
      return {
        ox: Math.cos(a) * dOrig,
        oy: sa * dOrig * escalaY,
        frente: sa >= -0.05,
        ang: a + (i % 2 === 0 ? 0.28 : -0.28),
        comp: r * lerp(0.76, 1.12, (i % 4) / 3),
        esp: lerp(11.5, 17.5, (i % 3) / 2),
        curvatura: (i % 2 === 0 ? 1 : -1) * lerp(0.26, 0.44, (i * 0.37) % 1),
        fase: i * 1.18,
        atraso: 0.1 + (i % 4) * 0.04,
        tomCorpo: i % 2 === 0 ? pal.escuro : pal.fumacaMedia
      };
    });

    // Nuvens sombrias ao redor do portal (separadas em trás/frente)
    const qtdNuv = cfgCel.nivel === 'baixa' ? 5 : cfgCel.nivel === 'media' ? 7 : 10;
    const nuvensPortal = Array.from({ length: qtdNuv }, (_, i) => {
      const a = (i * Math.PI * 2) / qtdNuv + 0.2;
      return {
        ang: a,
        frente: Math.sin(a) >= 0,
        distF: lerp(0.72, 1.02, (i * 0.53) % 1),
        raio: r * lerp(0.18, 0.28, (i * 0.41) % 1),
        pose: i % 4
      };
    });

    let irrompeu = false;
    let erodiu = false;
    let acum = 0;

    // Constrói os pontos de um tentáculo cel-shaded emergindo para cima e chicoteando em 3/4
    const montarTentaculo = (
      cx: number,
      cy: number,
      t: (typeof tentaculos)[number],
      compAt: number,
      tempoSeg: number
    ): Ponto[] => {
      const pts: Ponto[] = [];
      const segs = 12;
      const baseX = cx + t.ox;
      const baseY = cy + t.oy;
      const chicote = Math.sin(tempoSeg * 5.6 + t.fase) * 0.3;
      const aEf = t.ang + chicote;
      const ca = Math.cos(aEf);
      const sa = Math.sin(aEf);
      const nx = -sa;
      const ny = ca;

      for (let s = 0; s <= segs; s++) {
        const f = s / segs;
        // Sobe verticalmente em perspectiva 3/4 enquanto se projeta para fora e se enrosca na ponta
        const elevacao = Math.sin(f * Math.PI * 0.82) * compAt * 0.42;
        const onda = Math.sin(f * 5.4 - tempoSeg * 7.8 + t.fase) * compAt * 0.18 * f;
        const gancho = f * f * t.curvatura * compAt * 0.35;
        pts.push({
          x: baseX + ca * compAt * f + nx * (onda + gancho),
          y: baseY + sa * compAt * f * 0.62 - elevacao + ny * (onda + gancho) * 0.55
        });
      }
      return pts;
    };

    return iniciarLoopCanvas({
      canvas,
      largura: caixa,
      altura: caixa,
      duracaoMs: 1450,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt, largura, altura }) => {
        const cx = largura / 2;
        const cy = altura / 2 + r * 0.14;
        const tempoSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarFragmentosCel(fragmentos, dt);

        const abertura = easeOutCubic(limitar(p / 0.22, 0, 1));
        const saida = p < 0.74 ? 1 : Math.max(0, (1 - p) / 0.26);
        const erosao = p < 0.68 ? 0 : limitar((p - 0.68) / 0.3, 0, 1);

        if (!irrompeu && p >= 0.14) {
          irrompeu = true;
          emitirFragmentosErosao(fragmentos, cx, cy, escalarQtdCel(14, cfgCel, 4), 'estilhaco-cel', pal, {
            velMin: 60,
            velMax: 185,
            raioSpawn: r * 0.45,
            tamMin: 5,
            tamMax: 10,
            vidaMin: 0.28,
            vidaMax: 0.56,
            ay: -40,
            atrito: 0.93,
            corOverride: pal.medio,
            aditivo: false
          });
          emitirFragmentosErosao(fragmentos, cx, cy, escalarQtdCel(12, cfgCel, 4), 'fagulha-cel', pal, {
            velMin: 55,
            velMax: 175,
            raioSpawn: r * 0.5,
            tamMin: 2.2,
            tamMax: 4.5,
            vidaMin: 0.24,
            vidaMax: 0.52,
            ay: -35,
            atrito: 0.93,
            corOverride: pal.claro,
            aditivo: true
          });
        }

        if (!erodiu && p >= 0.72) {
          erodiu = true;
          emitirFragmentosErosao(fragmentos, cx, cy - r * 0.15, escalarQtdCel(9, cfgCel, 3), 'voluta-cel', pal, {
            velMin: 30,
            velMax: 105,
            raioSpawn: r * 0.62,
            tamMin: 11,
            tamMax: 19,
            vidaMin: 0.28,
            vidaMax: 0.5,
            ay: -55,
            atrito: 0.94,
            corOverride: pal.escuro,
            aditivo: false
          });
        }

        acum += dt;
        if (p > 0.1 && p < 0.76 && acum > (cfgCel.nivel === 'baixa' ? 0.085 : 0.032)) {
          acum = 0;
          const a = Math.random() * Math.PI * 2;
          const d = Math.random() * r * 0.78;
          emitirFragmentosErosao(fragmentos, cx + Math.cos(a) * d, cy + Math.sin(a) * d * escalaY, 1, 'fagulha-cel', pal, {
            velMin: 22,
            velMax: 78,
            angMin: -Math.PI * 0.85,
            angMax: -Math.PI * 0.15,
            tamMin: 2,
            tamMax: 4,
            vidaMin: 0.28,
            vidaMax: 0.55,
            ay: -30,
            corOverride: pal.claro,
            aditivo: true
          });
        }

        const desenharTentaculoCel = (t: (typeof tentaculos)[number]) => {
          const lp = limitar((p - t.atraso) / (1 - t.atraso), 0, 1);
          if (lp <= 0) return;
          const crescer = easeOutCubic(limitar(lp / 0.24, 0, 1));
          const recolher = lp > 0.72 ? 1 - (lp - 0.72) / 0.28 : 1;
          const compAt = t.comp * crescer * recolher;
          if (compAt <= 6) return;

          const pts = montarTentaculo(cx, cy, t, compAt, tempoSeg);
          desenharFitaVariavelCel(ctx, pts, {
            larguraMax: t.esp,
            perfil: (f) => Math.pow(1 - f * 0.88, 0.75) * (0.28 + 0.72 * Math.sin(Math.min(1, f * 3) * (Math.PI / 2))),
            corCorpo: t.tomCorpo,
            corContorno: '#07010f',
            corRim: cfgCel.rimLight ? pal.claro : pal.medio,
            ladoRim: t.ox >= 0 ? -1 : 1,
            alfa: saida,
            erosao
          });

          // Ventosas/nós violeta recortados em média/alta
          if (cfgCel.camadasExtras && erosao < 0.55 && pts.length > 8) {
            ctx.save();
            ctx.globalAlpha = saida * (1 - erosao * 1.4);
            for (const idx of [3, 6, 9]) {
              const pt = pts[idx];
              const radV = Math.max(1.8, t.esp * 0.16 * (1 - idx / 13));
              ctx.fillStyle = pal.medio;
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, radV + 1, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = pal.nucleo;
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, radV * 0.55, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }
        };

        executarPipelineCel(ctx, {
          // CAMADA 1: Poça sombria 3/4 no solo + anel traseiro + nuvens traseiras + tentáculos de trás
          fundoEscuro: () => {
            const rPoca = r * 1.02 * abertura;
            desenharBaseContatoChao(ctx, cx, cy, rPoca * 1.1, {
              escalaY,
              corSombra: '#07010f',
              corBorda: pal.medio,
              alfa: saida * 0.94,
              rachaduras: cfgCel.nivel !== 'baixa',
              semente: 907
            });

            // Poça viscosa cel-shaded em 3 anéis chapados
            if (rPoca > 4) {
              ctx.save();
              ctx.translate(cx, cy);
              ctx.globalAlpha = saida;
              ctx.fillStyle = '#06000d';
              ctx.beginPath();
              ctx.ellipse(0, 0, rPoca * 0.88, rPoca * escalaY * 0.88, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = pal.escuro;
              ctx.beginPath();
              ctx.ellipse(0, 0, rPoca * 0.62, rPoca * escalaY * 0.62, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = pal.medio;
              ctx.beginPath();
              ctx.ellipse(0, 0, rPoca * 0.28 * (0.9 + 0.1 * flip.tremor(3)), rPoca * escalaY * 0.28, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }

            desenharAnelPerspectivaCel(ctx, cx, cy, rPoca * 0.96, {
              escalaY,
              espessura: 8.5,
              metade: 'tras',
              corExterna: '#05000a',
              corPrincipal: pal.medio,
              corBrilho: pal.claro,
              alfa: saida * 0.95,
              erosao,
              pose: flip.quadro
            });

            for (const n of nuvensPortal) {
              if (n.frente) continue;
              const d = r * n.distF * abertura;
              desenharNuvemCel(ctx, cx + Math.cos(n.ang) * d, cy + Math.sin(n.ang) * d * escalaY - p * 10, n.raio, pal, {
                pose: n.pose + Math.floor(flip.quadro / 3),
                rotacao: n.ang,
                luzX: cx,
                luzY: cy,
                forcaRim: 0.88,
                alfa: saida * 0.95,
                erosao,
                cfgCel
              });
            }

            // Tentáculos da metade traseira
            for (const t of tentaculos) {
              if (t.frente) continue;
              desenharTentaculoCel(t);
            }
          },

          // CAMADA 2a: Ruptura sombria pontiaguda + pulso central + fragmentos não-aditivos
          corpoCel: () => {
            if (p >= 0.08 && p < 0.36) {
              const pi = (p - 0.08) / 0.28;
              desenharImpactoPontiagudoCel(ctx, cx, cy, r * lerp(0.32, 0.92, easeOutCubic(pi)), pal, {
                pose: flip.pose(4, 0),
                rotacao: flip.quadro * 0.22,
                escalaY: 0.62,
                alfa: Math.max(0, 1 - pi * 1.04),
                corExterna: '#07010f'
              });
            }

            // Onda sombria no chão ao irromper
            if (p > 0.14 && p < 0.64) {
              const po = (p - 0.14) / 0.5;
              desenharAnelPerspectivaCel(ctx, cx, cy, r * lerp(0.24, 1.24, easeOutCubic(po)), {
                escalaY,
                espessura: lerp(10, 2.2, po),
                corExterna: '#07010f',
                corPrincipal: pal.medio,
                corBrilho: pal.claro,
                alfa: Math.max(0, 1 - po * 0.85),
                erosao: Math.max(0, (po - 0.36) / 0.64),
                pose: flip.quadro
              });
            }

            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: Oclusão frontal — tentáculos frontais + nuvens frontais com rim violeta + anel frontal
          oclusaoFrontal: () => {
            for (const t of tentaculos) {
              if (!t.frente) continue;
              desenharTentaculoCel(t);
            }

            const rPoca = r * 1.02 * abertura;
            desenharAnelPerspectivaCel(ctx, cx, cy, rPoca * 0.96, {
              escalaY,
              espessura: 10,
              metade: 'frente',
              corExterna: '#05000a',
              corPrincipal: pal.medio,
              corBrilho: pal.claro,
              alfa: saida,
              erosao,
              pose: flip.quadro
            });

            for (const n of nuvensPortal) {
              if (!n.frente) continue;
              const d = r * n.distF * abertura;
              desenharNuvemCel(ctx, cx + Math.cos(n.ang) * d, cy + Math.sin(n.ang) * d * escalaY + 4 - p * 6, n.raio, pal, {
                pose: n.pose + Math.floor(flip.quadro / 3),
                rotacao: n.ang,
                luzX: cx,
                luzY: cy,
                forcaRim: 0.92,
                alfa: saida,
                erosao,
                cfgCel
              });
            }

            // Volutas sombrias girando na borda (média/alta)
            if (cfgCel.camadasExtras && p > 0.14 && p < 0.84) {
              const pv = (p - 0.14) / 0.7;
              const av = Math.sin(pv * Math.PI);
              for (let v = 0; v < 2; v++) {
                const aV = tempoSeg * 2.2 + v * Math.PI;
                if (Math.sin(aV) < -0.1) continue;
                desenharVolutaCel(
                  ctx,
                  cx + Math.cos(aV) * r * 0.72 * abertura,
                  cy + Math.sin(aV) * r * 0.72 * escalaY,
                  r * 0.22,
                  aV + Math.PI * 0.5,
                  pal.escuro,
                  pal.fumacaLuz,
                  { pose: flip.pose(3, v), alfa: av * 0.92 }
                );
              }
            }
          },

          // CAMADA 3: Topo 'lighter' contido no centro abissal e fagulhas
          topoLighter: () => {
            if (saida > 0.02) {
              desenharSpriteBrilho(ctx, cx, cy, r * 0.62 * abertura, pal.medio, saida * 0.45, pal.claro, cfgCel);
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
