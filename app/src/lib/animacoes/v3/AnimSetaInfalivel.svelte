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
    desenharSpriteBrilho,
    emitirFragmentosErosao,
    escalarQtdCel,
    executarPipelineCel,
    obterConfigCel,
    type FragmentoCel
  } from '../formas-cel';
  import { easeOutCubic, iniciarLoopCanvas, lerp, limitar, type Ponto } from '../motor-canvas';

  interface Props {
    /** Ponto de origem (conjurador) em pixels. */
    de: Ponto;
    /** Lista de alvos em pixels. */
    alvos?: Ponto[];
    /** Alvo único alternativo. */
    para?: Ponto;
    /** Quantidade de setas arcanas (padrão: 5). */
    quantidade?: number;
    /** Qualidade gráfica ('alta' | 'media' | 'baixa'). */
    qualidade?: QualidadeAnimacao;
    /** Se false (ou prefers-reduced-motion), pula a animação e encerra direto. */
    animar?: boolean;
    /** Callback chamado uma única vez ao concluir. */
    onfim?: () => void;
  }

  let {
    de,
    alvos = undefined,
    para = undefined,
    quantidade = 5,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const listaAlvos = $derived.by<Ponto[]>(() => {
    if (alvos && alvos.length > 0) return alvos;
    if (para) return [para];
    return [{ x: de.x + 220, y: de.y }];
  });

  const margem = 118;
  const caixa = $derived.by(() => {
    const pts = [de, ...listaAlvos];
    const minX = Math.min(...pts.map((p) => p.x)) - margem;
    const minY = Math.min(...pts.map((p) => p.y)) - margem;
    const maxX = Math.max(...pts.map((p) => p.x)) + margem;
    const maxY = Math.max(...pts.map((p) => p.y)) + margem;
    return { x: minX, y: minY, w: Math.max(200, maxX - minX), h: Math.max(200, maxY - minY) };
  });

  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  /** Desenha ponta de seta arcana recortada em 4 tons cel-shaded. */
  function desenharPontaSetaCel(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angulo: number,
    escala: number,
    corCorpo: string,
    corClaro: string,
    corEscuro: string,
    corNucleo: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angulo);
    ctx.scale(escala, escala);

    // Silhueta externa escura (leitura nítida em mapa claro e escuro)
    ctx.fillStyle = corEscuro;
    ctx.beginPath();
    ctx.moveTo(21, 0);
    ctx.lineTo(-2, -9.2);
    ctx.lineTo(-14, -2.5);
    ctx.lineTo(-9, 0);
    ctx.lineTo(-14, 2.5);
    ctx.lineTo(-2, 9.2);
    ctx.closePath();
    ctx.fill();

    // Corpo saturado
    ctx.fillStyle = corCorpo;
    ctx.beginPath();
    ctx.moveTo(17.5, 0);
    ctx.lineTo(-2.5, -6.5);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-2.5, 6.5);
    ctx.closePath();
    ctx.fill();

    // Faceta iluminada superior
    ctx.fillStyle = corClaro;
    ctx.beginPath();
    ctx.moveTo(17.5, 0);
    ctx.lineTo(-2.5, -6.5);
    ctx.lineTo(-5, 0);
    ctx.closePath();
    ctx.fill();

    // Núcleo incandescente
    ctx.fillStyle = corNucleo;
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(-1, -2.4);
    ctx.lineTo(-4.5, 0);
    ctx.lineTo(-1, 2.4);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  onMount(() => {
    const pal = PALETAS_CEL.essencia;
    const cfgCel = obterConfigCel(qualidade);
    const ox = de.x - caixa.x;
    const oy = de.y - caixa.y;
    const qtd = Math.max(2, Math.min(10, Math.round(quantidade)));
    const escalaY = 0.56;

    const setas = Array.from({ length: qtd }, (_, i) => {
      const alvo = listaAlvos[i % listaAlvos.length];
      const tx = alvo.x - caixa.x;
      const ty = alvo.y - caixa.y;
      const angBase = Math.atan2(ty - oy, tx - ox);
      const leque = lerp(-1.18, 1.18, qtd === 1 ? 0.5 : i / (qtd - 1));
      const sx = ox + Math.cos(angBase + leque) * 38;
      const sy = oy + Math.sin(angBase + leque) * 38 * 0.78 - 10;
      const dist = Math.max(40, Math.hypot(tx - sx, ty - sy));
      const nx = -(ty - sy) / dist;
      const ny = (tx - sx) / dist;
      const curva = (leque >= 0 ? 1 : -1) * Math.min(118, dist * 0.36) * (0.7 + Math.abs(leque) * 0.44);
      return {
        sx,
        sy,
        tx,
        ty,
        cpx: (sx + tx) * 0.46 + nx * curva,
        cpy: (sy + ty) * 0.46 + ny * curva,
        tInicio: 170 + i * 74,
        durVoo: 360,
        impactou: false,
        acum: 0,
        corPrimaria: i % 2 === 0 ? pal.medio : pal.claro,
        corSecundaria: i % 2 === 0 ? pal.claro : pal.medio
      };
    });

    const durTotal = Math.max(1100, Math.max(...setas.map((s) => s.tInicio + s.durVoo)) + 300);
    const fragmentos: FragmentoCel[] = [];

    const bezier = (s: (typeof setas)[number], t: number): Ponto => {
      const u = 1 - t;
      return {
        x: u * u * s.sx + 2 * u * t * s.cpx + t * t * s.tx,
        y: u * u * s.sy + 2 * u * t * s.cpy + t * t * s.ty
      };
    };

    return iniciarLoopCanvas({
      canvas,
      largura: caixa.w,
      altura: caixa.h,
      duracaoMs: durTotal,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, dt }) => {
        const tempoSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarFragmentosCel(fragmentos, dt);

        const fSelo = tempoMs < 150 ? tempoMs / 150 : tempoMs < 620 ? Math.max(0, 1 - (tempoMs - 200) / 420) : 0;
        const rSelo = 42 * easeOutCubic(limitar(tempoMs / 170, 0, 1));
        const erSelo = tempoMs < 360 ? 0 : limitar((tempoMs - 360) / 260, 0, 1);

        // Eventos de rastro e impacto das setas (trajetórias fluidas a 60 fps)
        for (let i = 0; i < setas.length; i++) {
          const s = setas[i];
          const lt = tempoMs - s.tInicio;
          if (lt >= 0 && lt <= s.durVoo) {
            const t = lt / s.durVoo;
            const at = bezier(s, t);
            s.acum += dt;
            if (s.acum > (cfgCel.nivel === 'baixa' ? 0.065 : 0.024)) {
              s.acum = 0;
              emitirFragmentosErosao(fragmentos, at.x, at.y, 1, 'fagulha-cel', pal, {
                velMin: 18,
                velMax: 65,
                raioSpawn: 4,
                tamMin: 2,
                tamMax: 3.8,
                vidaMin: 0.16,
                vidaMax: 0.32,
                atrito: 0.94,
                corOverride: s.corPrimaria,
                aditivo: true
              });
            }
          } else if (lt > s.durVoo && !s.impactou) {
            s.impactou = true;
            emitirFragmentosErosao(fragmentos, s.tx, s.ty, escalarQtdCel(7, cfgCel, 2), 'estilhaco-cel', pal, {
              velMin: 75,
              velMax: 215,
              raioSpawn: 6,
              tamMin: 4,
              tamMax: 8.5,
              vidaMin: 0.2,
              vidaMax: 0.44,
              atrito: 0.92,
              corOverride: s.corPrimaria,
              aditivo: false
            });
            emitirFragmentosErosao(fragmentos, s.tx, s.ty, escalarQtdCel(8, cfgCel, 3), 'fagulha-cel', pal, {
              velMin: 80,
              velMax: 245,
              raioSpawn: 6,
              tamMin: 2.2,
              tamMax: 4.5,
              vidaMin: 0.18,
              vidaMax: 0.38,
              atrito: 0.91,
              corOverride: s.corSecundaria,
              aditivo: true
            });
          }
        }

        executarPipelineCel(ctx, {
          // CAMADA 1: Base 3/4 no conjurador + selo traseiro + sombras sob as setas + bases nos alvos
          fundoEscuro: () => {
            if (fSelo > 0.01) {
              desenharBaseContatoChao(ctx, ox, oy + 8, rSelo * 1.12, {
                escalaY,
                corSombra: pal.fumacaEscura,
                corBorda: pal.medio,
                alfa: fSelo * 0.8
              });

              // Círculo arcano cel-shaded de Talude (hexagrama + aro interno contra-rotativo + 6 runas arcanas)
              if (erSelo < 0.85) {
                ctx.save();
                ctx.translate(ox, oy + 8);
                ctx.scale(1, escalaY);
                ctx.globalAlpha = fSelo * (1 - erSelo * 0.85) * 0.95;
                const rp = rSelo * 0.76;

                // Hexagrama girando no sentido horário
                ctx.save();
                ctx.rotate(tempoSeg * 2.4);
                const trazar = () => {
                  for (let g = 0; g < 2; g++) {
                    ctx.beginPath();
                    for (let k = 0; k < 3; k++) {
                      const a = (k * Math.PI * 2) / 3 + (g * Math.PI) / 3;
                      if (k === 0) ctx.moveTo(Math.cos(a) * rp, Math.sin(a) * rp);
                      else ctx.lineTo(Math.cos(a) * rp, Math.sin(a) * rp);
                    }
                    ctx.closePath();
                    ctx.stroke();
                  }
                };
                ctx.lineJoin = 'round';
                ctx.strokeStyle = pal.escuro;
                ctx.lineWidth = 4.6;
                trazar();
                ctx.strokeStyle = pal.medio;
                ctx.lineWidth = 2.4;
                trazar();
                ctx.strokeStyle = pal.nucleo;
                ctx.lineWidth = 1.0;
                trazar();
                ctx.restore();

                // 6 glifos arcanos de Talude girando no sentido anti-horário entre os dois anéis
                const qtdRunas = cfgCel.nivel === 'baixa' ? 4 : 6;
                ctx.save();
                ctx.rotate(-tempoSeg * 2.9);
                const rRuna = rSelo * 0.91;
                const tamR = Math.max(3.6, rSelo * 0.12);
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                for (let k = 0; k < qtdRunas; k++) {
                  const a = (k * Math.PI * 2) / qtdRunas;
                  ctx.save();
                  ctx.translate(Math.cos(a) * rRuna, Math.sin(a) * rRuna);
                  ctx.rotate(a + Math.PI / 2);
                  const trazarGlifo = () => {
                    ctx.beginPath();
                    if (k % 3 === 0) {
                      // Seta rúnica de Talude
                      ctx.moveTo(0, -tamR);
                      ctx.lineTo(tamR * 0.65, 0);
                      ctx.lineTo(0, tamR);
                      ctx.lineTo(-tamR * 0.65, 0);
                      ctx.closePath();
                      ctx.moveTo(0, -tamR * 1.1);
                      ctx.lineTo(0, tamR * 1.1);
                    } else if (k % 3 === 1) {
                      // Chevron duplo arcano
                      ctx.moveTo(-tamR * 0.65, tamR * 0.4);
                      ctx.lineTo(0, -tamR * 0.85);
                      ctx.lineTo(tamR * 0.65, tamR * 0.4);
                      ctx.moveTo(-tamR * 0.45, tamR * 0.85);
                      ctx.lineTo(0, -tamR * 0.1);
                      ctx.lineTo(tamR * 0.45, tamR * 0.85);
                    } else {
                      // Ampulheta rúnica
                      ctx.moveTo(-tamR * 0.6, -tamR * 0.8);
                      ctx.lineTo(tamR * 0.6, -tamR * 0.8);
                      ctx.lineTo(-tamR * 0.6, tamR * 0.8);
                      ctx.lineTo(tamR * 0.6, tamR * 0.8);
                    }
                    ctx.stroke();
                  };
                  ctx.strokeStyle = pal.escuro;
                  ctx.lineWidth = 3.4;
                  trazarGlifo();
                  ctx.strokeStyle = k % 2 === 0 ? pal.claro : pal.medio;
                  ctx.lineWidth = 1.6;
                  trazarGlifo();
                  ctx.restore();
                }
                ctx.restore();

                ctx.restore();
              }

              desenharAnelPerspectivaCel(ctx, ox, oy + 8, rSelo * 1.06, {
                escalaY,
                espessura: 7.5,
                metade: 'tras',
                corExterna: pal.escuro,
                corPrincipal: pal.medio,
                corBrilho: pal.claro,
                alfa: fSelo * 0.94,
                erosao: erSelo,
                pose: flip.quadro
              });
              desenharAnelPerspectivaCel(ctx, ox, oy + 8, rSelo * 0.76, {
                escalaY,
                espessura: 4.4,
                metade: 'tras',
                corExterna: pal.escuro,
                corPrincipal: pal.claro,
                corBrilho: pal.nucleo,
                alfa: fSelo * 0.9,
                erosao: erSelo,
                pose: flip.quadro + 2
              });
            }

            // Sombras das setas em voo + bases de impacto nos alvos
            for (let i = 0; i < setas.length; i++) {
              const s = setas[i];
              const lt = tempoMs - s.tInicio;
              if (lt >= 0 && lt <= s.durVoo) {
                const t = lt / s.durVoo;
                const at = bezier(s, t);
                desenharBaseContatoChao(ctx, at.x, at.y + 14, 12, {
                  escalaY: 0.52,
                  corSombra: pal.fumacaEscura,
                  alfa: 0.42
                });
              } else if (lt > s.durVoo) {
                const tImp = limitar((lt - s.durVoo) / 280, 0, 1);
                if (tImp < 1) {
                  desenharBaseContatoChao(ctx, s.tx, s.ty + 6, lerp(16, 36, easeOutCubic(tImp)), {
                    escalaY,
                    corSombra: pal.fumacaEscura,
                    corBorda: tImp < 0.5 ? s.corPrimaria : undefined,
                    alfa: (1 - tImp) * 0.72
                  });
                  desenharAnelPerspectivaCel(ctx, s.tx, s.ty + 6, lerp(8, 42, easeOutCubic(tImp)), {
                    escalaY,
                    espessura: lerp(7, 1.8, tImp),
                    metade: 'tras',
                    corExterna: pal.escuro,
                    corPrincipal: s.corPrimaria,
                    corBrilho: pal.nucleo,
                    alfa: (1 - tImp * 0.85),
                    erosao: Math.max(0, (tImp - 0.35) / 0.65),
                    pose: flip.quadro + i
                  });
                }
              }
            }
          },

          // CAMADA 2a: Pontos de invocação + fitas de rastro + pontas cristalinas + impactos pontiagudos
          corpoCel: () => {
            for (let i = 0; i < setas.length; i++) {
              const s = setas[i];
              if (tempoMs < s.tInicio) {
                const pc = limitar(tempoMs / s.tInicio, 0, 1);
                desenharImpactoPontiagudoCel(ctx, s.sx, s.sy, lerp(4, 13, easeOutCubic(pc)), pal, {
                  pose: flip.pose(4, i),
                  rotacao: flip.tempoPose * 4.5 + i,
                  alfa: pc,
                  corExterna: pal.escuro
                });
                continue;
              }

              const lt = tempoMs - s.tInicio;
              if (lt <= s.durVoo) {
                const t = lt / s.durVoo;
                const at = bezier(s, t);
                const ant = bezier(s, Math.max(0, t - 0.04));
                const ang = Math.atan2(at.y - ant.y, at.x - ant.x);

                // Fita de rastro cel-shaded de espessura variável (contorno escuro + corpo vivo + rim)
                const ptsRastro: Ponto[] = [];
                const t0 = Math.max(0, t - 0.44);
                const segs = 12;
                for (let k = 0; k <= segs; k++) {
                  ptsRastro.push(bezier(s, lerp(t0, t, k / segs)));
                }
                desenharFitaVariavelCel(ctx, ptsRastro, {
                  larguraMax: 11.5,
                  perfil: (f) => Math.pow(f, 0.85),
                  corCorpo: s.corPrimaria,
                  corContorno: pal.escuro,
                  corRim: cfgCel.rimLight ? pal.nucleo : s.corSecundaria,
                  ladoRim: i % 2 === 0 ? 1 : -1
                });

                desenharPontaSetaCel(
                  ctx,
                  at.x,
                  at.y,
                  ang,
                  1.04,
                  s.corPrimaria,
                  s.corSecundaria,
                  pal.escuro,
                  pal.nucleo
                );
              } else {
                const tImp = limitar((lt - s.durVoo) / 280, 0, 1);
                if (tImp < 1) {
                  desenharImpactoPontiagudoCel(ctx, s.tx, s.ty, lerp(14, 38, easeOutCubic(tImp)), pal, {
                    pose: flip.pose(4, i),
                    rotacao: tImp * 1.4 + i,
                    escalaY: 0.84,
                    alfa: Math.max(0, 1 - tImp * 1.05),
                    corExterna: pal.escuro
                  });
                }
              }
            }

            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: Oclusão frontal — metade frontal dos anéis do selo de Talude + anéis frontais dos impactos
          oclusaoFrontal: () => {
            if (fSelo > 0.01) {
              desenharAnelPerspectivaCel(ctx, ox, oy + 8, rSelo * 1.06, {
                escalaY,
                espessura: 8.5,
                metade: 'frente',
                corExterna: pal.escuro,
                corPrincipal: pal.claro,
                corBrilho: pal.nucleo,
                alfa: fSelo,
                erosao: erSelo,
                pose: flip.quadro
              });
              desenharAnelPerspectivaCel(ctx, ox, oy + 8, rSelo * 0.76, {
                escalaY,
                espessura: 4.8,
                metade: 'frente',
                corExterna: pal.escuro,
                corPrincipal: pal.medio,
                corBrilho: pal.nucleo,
                alfa: fSelo * 0.94,
                erosao: erSelo,
                pose: flip.quadro + 2
              });
            }

            for (let i = 0; i < setas.length; i++) {
              const s = setas[i];
              const lt = tempoMs - s.tInicio;
              if (lt <= s.durVoo) continue;
              const tImp = limitar((lt - s.durVoo) / 280, 0, 1);
              if (tImp >= 1) continue;
              desenharAnelPerspectivaCel(ctx, s.tx, s.ty + 6, lerp(8, 42, easeOutCubic(tImp)), {
                escalaY,
                espessura: lerp(8, 2, tImp),
                metade: 'frente',
                corExterna: pal.escuro,
                corPrincipal: s.corSecundaria,
                corBrilho: pal.nucleo,
                alfa: 1 - tImp * 0.82,
                erosao: Math.max(0, (tImp - 0.35) / 0.65),
                pose: flip.quadro + i
              });
            }
          },

          // CAMADA 3: Topo 'lighter' nos núcleos das setas, estouros e fagulhas
          topoLighter: () => {
            for (let i = 0; i < setas.length; i++) {
              const s = setas[i];
              const lt = tempoMs - s.tInicio;
              if (lt >= 0 && lt <= s.durVoo) {
                const at = bezier(s, lt / s.durVoo);
                desenharSpriteBrilho(ctx, at.x, at.y, 20, s.corPrimaria, 0.58, pal.nucleo, cfgCel);
              } else if (lt > s.durVoo) {
                const tImp = limitar((lt - s.durVoo) / 220, 0, 1);
                if (tImp < 1) {
                  desenharSpriteBrilho(ctx, s.tx, s.ty, lerp(18, 40, easeOutCubic(tImp)), s.corPrimaria, (1 - tImp) * 0.72, '#ffffff', cfgCel);
                }
              }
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
    style:transform="translate3d({caixa.x}px, {caixa.y}px, 0)"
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
