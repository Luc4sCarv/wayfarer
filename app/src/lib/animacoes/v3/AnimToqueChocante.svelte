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
    emitirFragmentosErosao,
    escalarQtdCel,
    executarPipelineCel,
    obterConfigCel,
    type FragmentoCel
  } from '../formas-cel';
  import { criarRng, easeOutCubic, iniciarLoopCanvas, lerp, limitar, type Ponto } from '../motor-canvas';

  interface Props {
    /** Coordenada X do alvo em pixels. */
    x: number;
    /** Coordenada Y do alvo em pixels. */
    y: number;
    /** Diâmetro da descarga elétrica em pixels (padrão: 118). */
    tamanho?: number;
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
    tamanho = 118,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const caixa = $derived(Math.max(210, tamanho * 2.1));
  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  function gerarArcoZigueZague(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    segmentos: number,
    desloc: number,
    semente: number
  ): Ponto[] {
    const rng = criarRng(semente);
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = -dy / dist;
    const ny = dx / dist;
    const pts: Ponto[] = [{ x: x1, y: y1 }];
    for (let i = 1; i < segmentos; i++) {
      const f = i / segmentos;
      const sinal = i % 2 === 0 ? 1 : -1;
      const off = sinal * lerp(0.35, 1, rng()) * desloc * Math.sin(f * Math.PI);
      pts.push({ x: x1 + dx * f + nx * off, y: y1 + dy * f + ny * off });
    }
    pts.push({ x: x2, y: y2 });
    return pts;
  }

  onMount(() => {
    const pal = PALETAS_CEL.eletricidade;
    const cfgCel = obterConfigCel(qualidade);
    const r = tamanho * 0.5;
    const escalaY = 0.58;
    const fragmentos: FragmentoCel[] = [];

    let descarga1 = false;
    let descarga2 = false;
    let erodiu = false;
    let acum = 0;

    return iniciarLoopCanvas({
      canvas,
      largura: caixa,
      altura: caixa,
      duracaoMs: 950,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt, largura, altura }) => {
        const cx = largura / 2;
        const cy = altura / 2;
        const tempoSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarFragmentosCel(fragmentos, dt);

        if (!descarga1 && p >= 0.06) {
          descarga1 = true;
          emitirFragmentosErosao(fragmentos, cx, cy, escalarQtdCel(18, cfgCel, 6), 'fagulha-cel', pal, {
            velMin: 90,
            velMax: 295,
            raioSpawn: r * 0.25,
            tamMin: 2.5,
            tamMax: 5.2,
            vidaMin: 0.16,
            vidaMax: 0.38,
            atrito: 0.91,
            corOverride: pal.claro,
            aditivo: true
          });
          emitirFragmentosErosao(fragmentos, cx, cy, escalarQtdCel(10, cfgCel, 4), 'estilhaco-cel', pal, {
            velMin: 80,
            velMax: 225,
            raioSpawn: r * 0.24,
            tamMin: 4.5,
            tamMax: 9,
            vidaMin: 0.2,
            vidaMax: 0.42,
            atrito: 0.92,
            corOverride: pal.medio,
            aditivo: false
          });
        }

        if (!descarga2 && p >= 0.42) {
          descarga2 = true;
          emitirFragmentosErosao(fragmentos, cx, cy, escalarQtdCel(14, cfgCel, 5), 'fagulha-cel', pal, {
            velMin: 75,
            velMax: 250,
            raioSpawn: r * 0.32,
            tamMin: 2.2,
            tamMax: 4.6,
            vidaMin: 0.15,
            vidaMax: 0.35,
            atrito: 0.91,
            corOverride: pal.medio,
            aditivo: true
          });
        }

        if (!erodiu && p >= 0.68) {
          erodiu = true;
          emitirFragmentosErosao(fragmentos, cx, cy, escalarQtdCel(6, cfgCel, 2), 'nuvem-cel', pal, {
            velMin: 22,
            velMax: 78,
            raioSpawn: r * 0.45,
            tamMin: 8,
            tamMax: 14,
            vidaMin: 0.22,
            vidaMax: 0.38,
            ay: -28,
            luzX: cx,
            luzY: cy,
            aditivo: false
          });
        }

        acum += dt;
        if (p < 0.72 && acum > (cfgCel.nivel === 'baixa' ? 0.07 : 0.026)) {
          acum = 0;
          emitirFragmentosErosao(fragmentos, cx, cy, 1, 'fagulha-cel', pal, {
            velMin: 55,
            velMax: 175,
            raioSpawn: r * 0.45,
            tamMin: 2,
            tamMax: 4,
            vidaMin: 0.14,
            vidaMax: 0.28,
            atrito: 0.92,
            corOverride: pal.claro,
            aditivo: true
          });
        }

        const alfa = p < 0.08 ? p / 0.08 : p < 0.72 ? 1 : Math.max(0, (1 - p) / 0.28);
        const erosao = p < 0.6 ? 0 : limitar((p - 0.6) / 0.38, 0, 1);
        const sem = flip.quadro * 23 + 11;

        // Nós da gaiola elétrica em perspectiva 3/4 envolvendo o alvo (separados em trás/frente)
        const nos = cfgCel.nivel === 'baixa' ? 6 : 8;
        const ptsGaiola = Array.from({ length: nos }, (_, i) => {
          const a = (i * Math.PI * 2) / nos + tempoSeg * 2.4;
          const d = r * (0.76 + 0.18 * flip.tremor(i * 3 + 1));
          const sa = Math.sin(a);
          return {
            x: cx + Math.cos(a) * d,
            y: cy + sa * d * 0.76,
            frente: sa >= 0
          };
        });

        const desenharArcoCel = (pts: Ponto[], larg: number, corCorpo: string, corNuc = pal.nucleo) => {
          desenharFitaVariavelCel(ctx, pts, {
            larguraMax: larg + 4.4,
            perfil: (f) => 0.72 + 0.28 * Math.sin(f * Math.PI),
            corCorpo: pal.escuro,
            alfa,
            erosao
          });
          desenharFitaVariavelCel(ctx, pts, {
            larguraMax: larg,
            perfil: (f) => 0.72 + 0.28 * Math.sin(f * Math.PI),
            corCorpo,
            alfa,
            erosao
          });
          if (erosao < 0.7) {
            desenharFitaVariavelCel(ctx, pts, {
              larguraMax: larg * 0.42,
              perfil: (f) => 0.78 + 0.22 * Math.sin(f * Math.PI),
              corCorpo: corNuc,
              alfa,
              erosao: erosao * 1.15
            });
          }
        };

        executarPipelineCel(ctx, {
          // CAMADA 1: Base eletrizada 3/4 + anéis traseiros + arcos traseiros da gaiola
          fundoEscuro: () => {
            desenharBaseContatoChao(ctx, cx, cy + r * 0.2, r * 1.05 * easeOutCubic(limitar(p / 0.18, 0, 1)), {
              escalaY,
              corSombra: pal.escuro,
              corBorda: pal.medio,
              corNucleo: p < 0.55 ? pal.claro : undefined,
              alfa: alfa * 0.84,
              rachaduras: cfgCel.nivel !== 'baixa',
              semente: 613
            });

            // 1º e 2º pulsos de choque no chão (metade traseira)
            if (p < 0.62) {
              const p1 = p / 0.62;
              desenharAnelPerspectivaCel(ctx, cx, cy + r * 0.18, r * lerp(0.24, 1.32, easeOutCubic(p1)), {
                escalaY,
                espessura: lerp(10, 2.2, p1),
                metade: 'tras',
                corExterna: pal.escuro,
                corPrincipal: pal.medio,
                corBrilho: pal.claro,
                alfa: Math.max(0, 1 - p1 * 0.88),
                erosao: Math.max(0, (p1 - 0.35) / 0.65),
                pose: flip.quadro
              });
            }
            if (p >= 0.38) {
              const p2 = (p - 0.38) / 0.62;
              desenharAnelPerspectivaCel(ctx, cx, cy + r * 0.18, r * lerp(0.2, 1.24, easeOutCubic(p2)), {
                escalaY,
                espessura: lerp(9, 2, p2),
                metade: 'tras',
                corExterna: pal.escuro,
                corPrincipal: pal.claro,
                corBrilho: pal.nucleo,
                alfa: Math.max(0, 1 - p2 * 0.86),
                erosao: Math.max(0, (p2 - 0.35) / 0.65),
                pose: flip.quadro + 2
              });
            }

            // Arcos traseiros da gaiola
            for (let i = 0; i < nos; i++) {
              const a = ptsGaiola[i];
              const b = ptsGaiola[(i + 1) % nos];
              if (a.frente && b.frente) continue;
              const arc = gerarArcoZigueZague(a.x, a.y, b.x, b.y, 5, r * 0.22, sem + i * 31);
              desenharArcoCel(arc, 5.2, pal.medio);
            }
          },

          // CAMADA 2a: Dupla descarga pontiaguda + raios cruzando o alvo
          corpoCel: () => {
            // Estouro pontiagudo da 1ª descarga (0.04..0.38)
            if (p < 0.38) {
              const p1 = p / 0.38;
              desenharImpactoPontiagudoCel(ctx, cx, cy, r * lerp(0.45, 1.24, easeOutCubic(p1)), pal, {
                pose: flip.pose(4, 0),
                rotacao: flip.quadro * 0.32,
                escalaY: 0.86,
                alfa: Math.max(0, 1 - p1 * 1.05),
                corExterna: pal.escuro
              });
            }

            // Estouro pontiagudo da 2ª descarga (0.40..0.76)
            if (p >= 0.4 && p < 0.76) {
              const p2 = (p - 0.4) / 0.36;
              desenharImpactoPontiagudoCel(ctx, cx, cy, r * lerp(0.38, 1.14, easeOutCubic(p2)), pal, {
                pose: flip.pose(4, 2),
                rotacao: -flip.quadro * 0.38,
                escalaY: 0.88,
                alfa: Math.max(0, 1 - p2 * 1.05),
                corExterna: pal.escuro
              });
            }

            // Raios cortando diretamente o centro do alvo
            if (alfa > 0.02) {
              const qtdCentro = cfgCel.nivel === 'baixa' ? 2 : 3;
              for (let i = 0; i < qtdCentro; i++) {
                const p1 = ptsGaiola[i];
                const p2 = ptsGaiola[(i + Math.floor(nos / 2)) % nos];
                const arc = gerarArcoZigueZague(p1.x, p1.y, p2.x, p2.y, 6, r * 0.32, sem + 193 + i * 41);
                desenharArcoCel(arc, 7.2, i % 2 === 0 ? pal.claro : pal.medio);
              }
            }

            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: Oclusão frontal — arcos frontais da gaiola + anéis frontais + ozônio
          oclusaoFrontal: () => {
            for (let i = 0; i < nos; i++) {
              const a = ptsGaiola[i];
              const b = ptsGaiola[(i + 1) % nos];
              if (!a.frente && !b.frente) continue;
              const arc = gerarArcoZigueZague(a.x, a.y, b.x, b.y, 5, r * 0.24, sem + i * 31);
              desenharArcoCel(arc, 6.4, i % 2 === 0 ? pal.claro : pal.medio);
            }

            if (p < 0.62) {
              const p1 = p / 0.62;
              desenharAnelPerspectivaCel(ctx, cx, cy + r * 0.18, r * lerp(0.24, 1.32, easeOutCubic(p1)), {
                escalaY,
                espessura: lerp(11.5, 2.5, p1),
                metade: 'frente',
                corExterna: pal.escuro,
                corPrincipal: pal.claro,
                corBrilho: pal.nucleo,
                alfa: Math.max(0, 1 - p1 * 0.85),
                erosao: Math.max(0, (p1 - 0.35) / 0.65),
                pose: flip.quadro
              });
            }
            if (p >= 0.38) {
              const p2 = (p - 0.38) / 0.62;
              desenharAnelPerspectivaCel(ctx, cx, cy + r * 0.18, r * lerp(0.2, 1.24, easeOutCubic(p2)), {
                escalaY,
                espessura: lerp(10.5, 2.2, p2),
                metade: 'frente',
                corExterna: pal.escuro,
                corPrincipal: pal.medio,
                corBrilho: pal.nucleo,
                alfa: Math.max(0, 1 - p2 * 0.84),
                erosao: Math.max(0, (p2 - 0.35) / 0.65),
                pose: flip.quadro + 2
              });
            }

            // Nuvem de estalo de ozônio nos flancos (média/alta)
            if (cfgCel.camadasExtras && p > 0.16 && p < 0.82) {
              const pn = (p - 0.16) / 0.66;
              for (const lado of [-1, 1]) {
                desenharNuvemCel(ctx, cx + lado * r * lerp(0.55, 1.0, pn), cy + 6 - pn * 12, r * 0.24, pal, {
                  pose: (flip.quadro + (lado > 0 ? 0 : 2)) % 4,
                  rotacao: lado * 0.4,
                  luzX: cx,
                  luzY: cy,
                  forcaRim: Math.max(0, 1 - pn),
                  alfa: Math.sin(pn * Math.PI) * 0.9,
                  erosao: Math.max(0, (pn - 0.45) / 0.55),
                  cfgCel
                });
              }
            }
          },

          // CAMADA 3: Topo 'lighter' nos dois picos de descarga e fagulhas
          topoLighter: () => {
            const p1 = p < 0.38 ? Math.sin((p / 0.38) * Math.PI) : 0;
            const p2 = p >= 0.4 && p < 0.78 ? Math.sin(((p - 0.4) / 0.38) * Math.PI) : 0;
            const pico = Math.max(p1, p2);
            if (pico > 0.02) {
              desenharSpriteBrilho(ctx, cx, cy, r * 1.15, pal.medio, pico * 0.74, '#ffffff', cfgCel);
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
