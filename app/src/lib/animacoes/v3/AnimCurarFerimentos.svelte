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
    /** Coordenada X do alvo em pixels. */
    x: number;
    /** Coordenada Y do alvo em pixels. */
    y: number;
    /** Diâmetro base da cura em pixels (padrão: 124). */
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
    tamanho = 124,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const caixa = $derived(Math.max(220, tamanho * 2.15));
  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  interface CruzCuraCel {
    x: number;
    y: number;
    vx: number;
    vy: number;
    tam: number;
    vida: number;
    vidaMax: number;
    dourada: boolean;
  }

  /** Desenha cruz divina cel-shaded (contorno escuro + corpo verde/dourado + núcleo branco). */
  function desenharCruzCel(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    tam: number,
    corContorno: string,
    corCorpo: string,
    corNucleo: string,
    alfa: number
  ): void {
    if (tam <= 1 || alfa <= 0.02) return;
    ctx.save();
    ctx.translate(px, py);
    ctx.globalAlpha = limitar(alfa, 0, 1);

    const b = tam * 0.36;
    const pad = Math.max(1.4, tam * 0.2);

    // Contorno escuro para legibilidade total em mapa claro e escuro
    ctx.fillStyle = corContorno;
    ctx.fillRect(-b - pad, -tam - pad, (b + pad) * 2, (tam + pad) * 2);
    ctx.fillRect(-tam - pad, -b - pad, (tam + pad) * 2, (b + pad) * 2);

    // Corpo vivo chapado
    ctx.fillStyle = corCorpo;
    ctx.fillRect(-b, -tam, b * 2, tam * 2);
    ctx.fillRect(-tam, -b, tam * 2, b * 2);

    // Núcleo claro
    ctx.fillStyle = corNucleo;
    ctx.fillRect(-b * 0.45, -tam * 0.68, b * 0.9, tam * 1.36);
    ctx.fillRect(-tam * 0.68, -b * 0.45, tam * 1.36, b * 0.9);

    ctx.restore();
  }

  onMount(() => {
    const pal = PALETAS_CEL.cura;
    const palLuz = PALETAS_CEL.luz;
    const cfgCel = obterConfigCel(qualidade);
    const r = tamanho * 0.5;
    const escalaY = 0.56;

    const fragmentos: FragmentoCel[] = [];
    const cruzes: CruzCuraCel[] = [];
    let pulso = false;
    let acum = 0;

    // Extrai segmentos das fitas espirais subindo ao redor do alvo divididos em TRÁS (sin < 0) e FRENTE (sin >= 0)
    const extrairEspiralCura = (
      cx: number,
      cy: number,
      idxFita: number,
      totalFitas: number,
      tempoSeg: number,
      progressoCol: number,
      querFrente: boolean
    ): Ponto[][] => {
      const segs: Ponto[][] = [];
      let atual: Ponto[] = [];
      const passos = 26;
      const altMax = r * 1.75 * easeOutCubic(limitar(progressoCol * 1.7, 0, 1));
      for (let s = 0; s <= passos; s++) {
        const f = s / passos;
        const a = f * Math.PI * 2.8 + tempoSeg * 4.4 + (idxFita * Math.PI * 2) / totalFitas;
        const raioAt = r * (0.88 - f * 0.36);
        const sa = Math.sin(a);
        const px = cx + Math.cos(a) * raioAt;
        const py = cy + r * 0.34 - f * altMax + sa * raioAt * 0.24;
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

    const emitirCruzes = (cx: number, cy: number, qtd: number) => {
      for (let i = 0; i < qtd; i++) {
        cruzes.push({
          x: cx + (Math.random() - 0.5) * r * 1.35,
          y: cy + lerp(-r * 0.2, r * 0.45, Math.random()),
          vx: (Math.random() - 0.5) * 18,
          vy: -lerp(42, 108, Math.random()),
          tam: lerp(4.2, 8.2, Math.random()),
          vida: 0,
          vidaMax: lerp(0.45, 0.82, Math.random()),
          dourada: i % 3 === 0
        });
      }
    };

    return iniciarLoopCanvas({
      canvas,
      largura: caixa,
      altura: caixa,
      duracaoMs: 1250,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt, largura, altura }) => {
        const cx = largura / 2;
        const cy = altura / 2 + r * 0.14;
        const tempoSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarFragmentosCel(fragmentos, dt);

        // Atualiza cruzes flutuantes a 60 fps
        for (let i = cruzes.length - 1; i >= 0; i--) {
          const c = cruzes[i];
          c.vida += dt;
          if (c.vida >= c.vidaMax) {
            cruzes.splice(i, 1);
            continue;
          }
          c.x += c.vx * dt;
          c.y += c.vy * dt;
        }

        const seloEsc = easeOutCubic(limitar(p / 0.22, 0, 1));
        const alfa = p < 0.14 ? p / 0.14 : p < 0.72 ? 1 : Math.max(0, (1 - p) / 0.28);
        const erosao = p < 0.62 ? 0 : limitar((p - 0.62) / 0.36, 0, 1);
        const pc = limitar((p - 0.12) / 0.88, 0, 1);

        if (!pulso && p >= 0.18) {
          pulso = true;
          emitirCruzes(cx, cy, escalarQtdCel(9, cfgCel, 3));
          emitirFragmentosErosao(fragmentos, cx, cy, escalarQtdCel(16, cfgCel, 5), 'fagulha-cel', pal, {
            velMin: 40,
            velMax: 135,
            angMin: -Math.PI * 0.88,
            angMax: -Math.PI * 0.12,
            raioSpawn: r * 0.55,
            tamMin: 2.2,
            tamMax: 4.5,
            vidaMin: 0.32,
            vidaMax: 0.68,
            ay: -40,
            atrito: 0.96,
            corOverride: palLuz.claro,
            aditivo: true
          });
        }

        acum += dt;
        if (p > 0.12 && p < 0.74 && acum > (cfgCel.nivel === 'baixa' ? 0.095 : 0.042)) {
          acum = 0;
          emitirCruzes(cx, cy, 1);
          if (cfgCel.camadasExtras) {
            emitirFragmentosErosao(fragmentos, cx + (Math.random() - 0.5) * r * 1.1, cy + r * 0.25, 1, 'fagulha-cel', pal, {
              velMin: 35,
              velMax: 90,
              angMin: -Math.PI * 0.65,
              angMax: -Math.PI * 0.35,
              tamMin: 2,
              tamMax: 3.8,
              vidaMin: 0.28,
              vidaMax: 0.56,
              ay: -30,
              corOverride: pal.claro,
              aditivo: true
            });
          }
        }

        const totalFitas = cfgCel.nivel === 'baixa' ? 2 : 3;

        executarPipelineCel(ctx, {
          // CAMADA 1: Base 3/4 no solo + selo divino + anéis traseiros + fitas espirais traseiras
          fundoEscuro: () => {
            desenharBaseContatoChao(ctx, cx, cy + r * 0.22, r * 1.04 * seloEsc, {
              escalaY,
              corSombra: pal.escuro,
              corBorda: pal.medio,
              corNucleo: p < 0.6 ? pal.claro : undefined,
              alfa: alfa * 0.72
            });

            // Selo divino cel-shaded completo no plano 3/4 (estrela 8 pontas + anel interno contra-rotativo + 8 runas sagradas)
            if (erosao < 0.88) {
              ctx.save();
              ctx.translate(cx, cy + r * 0.22);
              ctx.scale(1, escalaY);
              ctx.globalAlpha = alfa * (1 - erosao * 0.85) * 0.94;
              const rs = r * 0.86 * seloEsc;

              // Anel interno girando no sentido anti-horário com marcas sagradas
              ctx.save();
              ctx.rotate(-tempoSeg * 1.45);
              ctx.strokeStyle = pal.escuro;
              ctx.lineWidth = 4.6;
              ctx.beginPath();
              ctx.arc(0, 0, rs * 0.72, 0, Math.PI * 2);
              ctx.stroke();
              ctx.strokeStyle = pal.claro;
              ctx.lineWidth = 2.0;
              ctx.stroke();

              // 8 runas/glifos divinos entre o anel interno e o aro externo
              const qtdRunas = cfgCel.nivel === 'baixa' ? 4 : 8;
              const rRuna = rs * 0.94;
              const tamR = Math.max(4, rs * 0.11);
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              for (let i = 0; i < qtdRunas; i++) {
                const a = (i * Math.PI * 2) / qtdRunas;
                ctx.save();
                ctx.translate(Math.cos(a) * rRuna, Math.sin(a) * rRuna);
                ctx.rotate(a + Math.PI / 2);
                const trazarRuna = () => {
                  ctx.beginPath();
                  if (i % 2 === 0) {
                    // Cruz sagrada com losango
                    ctx.moveTo(0, -tamR);
                    ctx.lineTo(0, tamR);
                    ctx.moveTo(-tamR * 0.72, 0);
                    ctx.lineTo(tamR * 0.72, 0);
                    ctx.moveTo(0, -tamR * 0.5);
                    ctx.lineTo(tamR * 0.42, 0);
                    ctx.lineTo(0, tamR * 0.5);
                    ctx.lineTo(-tamR * 0.42, 0);
                    ctx.closePath();
                  } else {
                    // Cálice / arco solar
                    ctx.arc(0, 0, tamR * 0.55, -Math.PI * 0.75, Math.PI * 0.75);
                    ctx.moveTo(0, -tamR * 0.9);
                    ctx.lineTo(0, tamR * 0.9);
                  }
                  ctx.stroke();
                };
                ctx.strokeStyle = pal.escuro;
                ctx.lineWidth = 3.6;
                trazarRuna();
                ctx.strokeStyle = i % 2 === 0 ? palLuz.claro : pal.claro;
                ctx.lineWidth = 1.6;
                trazarRuna();
                ctx.restore();
              }
              ctx.restore();

              // Estrela octogonal + hexagrama interno girando no sentido horário
              ctx.save();
              ctx.rotate(tempoSeg * 0.95);
              const trazarEstrela = () => {
                for (let g = 0; g < 2; g++) {
                  ctx.beginPath();
                  for (let i = 0; i < 4; i++) {
                    const a = (i * Math.PI) / 2 + (g * Math.PI) / 4;
                    if (i === 0) ctx.moveTo(Math.cos(a) * rs, Math.sin(a) * rs);
                    else ctx.lineTo(Math.cos(a) * rs, Math.sin(a) * rs);
                  }
                  ctx.closePath();
                  ctx.stroke();
                }
              };
              ctx.lineJoin = 'round';
              ctx.strokeStyle = pal.escuro;
              ctx.lineWidth = 4.8;
              trazarEstrela();
              ctx.strokeStyle = palLuz.medio;
              ctx.lineWidth = 2.6;
              trazarEstrela();
              ctx.strokeStyle = palLuz.nucleo;
              ctx.lineWidth = 1.1;
              trazarEstrela();
              ctx.restore();

              ctx.restore();
            }

            // Metade traseira do aro externo + aro intermediário contra-rotativo + anel ascendente
            desenharAnelPerspectivaCel(ctx, cx, cy + r * 0.22, r * 1.06 * seloEsc, {
              escalaY,
              espessura: 7.5,
              metade: 'tras',
              corExterna: pal.escuro,
              corPrincipal: pal.medio,
              corBrilho: pal.claro,
              alfa: alfa * 0.94,
              erosao,
              pose: flip.quadro
            });
            desenharAnelPerspectivaCel(ctx, cx, cy + r * 0.22, r * 0.82 * seloEsc, {
              escalaY,
              espessura: 4.5,
              metade: 'tras',
              corExterna: palLuz.escuro,
              corPrincipal: palLuz.claro,
              corBrilho: '#ffffff',
              alfa: alfa * 0.9,
              erosao,
              pose: flip.quadro + 2
            });

            if (p > 0.16 && p < 0.88) {
              const pa = (p - 0.16) / 0.72;
              desenharAnelPerspectivaCel(ctx, cx, cy + r * 0.2 - pa * r * 1.35, r * lerp(0.92, 0.56, pa), {
                escalaY: 0.48,
                espessura: lerp(8, 3, pa),
                metade: 'tras',
                corExterna: palLuz.escuro,
                corPrincipal: palLuz.claro,
                corBrilho: '#ffffff',
                alfa: Math.sin(pa * Math.PI) * 0.95,
                erosao: Math.max(0, (pa - 0.45) / 0.55),
                pose: flip.quadro + 1
              });
            }

            // Metade traseira das fitas espirais subindo
            if (p > 0.12) {
              for (let f = 0; f < totalFitas; f++) {
                const segsTras = extrairEspiralCura(cx, cy, f, totalFitas, tempoSeg, pc, false);
                for (const pts of segsTras) {
                  desenharFitaVariavelCel(ctx, pts, {
                    larguraMax: 6.2,
                    corCorpo: f % 2 === 0 ? pal.medio : palLuz.medio,
                    corContorno: f % 2 === 0 ? pal.escuro : palLuz.escuro,
                    alfa: alfa * 0.9,
                    erosao
                  });
                }
              }
            }
          },

          // CAMADA 2a: Coluna de luz cel-shaded recortada em faixas + estrela de cura + cruzes
          corpoCel: () => {
            if (p > 0.12 && erosao < 0.95) {
              const altCol = r * 1.72 * easeOutCubic(limitar(pc * 2.1, 0, 1));
              const largCol = r * 0.62 * (1 - erosao * 0.45) * (0.94 + 0.06 * flip.tremor(5));
              const yBase = cy + r * 0.22;

              // Faixas verticais chapadas cel-shaded (3 tons + contorno fino)
              const desenharFaixaCol = (larg: number, cor: string, op: number, offX = 0) => {
                if (larg <= 0.8) return;
                ctx.save();
                ctx.globalAlpha = limitar(op * alfa, 0, 1);
                ctx.fillStyle = cor;
                const topoY = yBase - altCol;
                ctx.beginPath();
                ctx.moveTo(cx + offX - larg, yBase);
                ctx.lineTo(cx + offX - larg * 0.74, topoY + altCol * 0.14);
                ctx.lineTo(cx + offX, topoY);
                ctx.lineTo(cx + offX + larg * 0.74, topoY + altCol * 0.14);
                ctx.lineTo(cx + offX + larg, yBase);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
              };

              desenharFaixaCol(largCol + 3.5, pal.escuro, 0.55);
              desenharFaixaCol(largCol, pal.medio, 0.58);
              desenharFaixaCol(largCol * 0.66, pal.claro, 0.78);
              desenharFaixaCol(largCol * 0.34, pal.nucleo, 0.92);

              // Estrela/flor de cura recortada no pulso principal
              if (p > 0.16 && p < 0.62) {
                const pe = (p - 0.16) / 0.46;
                desenharImpactoPontiagudoCel(ctx, cx, cy - r * 0.12, r * lerp(0.32, 0.95, easeOutCubic(pe)), pal, {
                  pose: flip.pose(4, 0),
                  rotacao: flip.tempoPose * 1.6,
                  escalaY: 0.86,
                  alfa: Math.sin(pe * Math.PI) * 0.9,
                  corExterna: pal.escuro
                });
              }
            }

            // Cruzes divinas cel-shaded subindo
            for (const c of cruzes) {
              const t = limitar(c.vida / c.vidaMax, 0, 1);
              const esc = t < 0.15 ? t / 0.15 : t < 0.68 ? 1 : 1 - (t - 0.68) / 0.32;
              const aC = t < 0.8 ? 1 : 1 - (t - 0.8) / 0.2;
              desenharCruzCel(
                ctx,
                c.x,
                c.y,
                c.tam * esc,
                c.dourada ? palLuz.escuro : pal.escuro,
                c.dourada ? palLuz.claro : pal.claro,
                '#ffffff',
                aC
              );
            }

            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: Oclusão frontal — anéis frontais do selo + fitas espirais na frente da coluna
          oclusaoFrontal: () => {
            desenharAnelPerspectivaCel(ctx, cx, cy + r * 0.22, r * 1.06 * seloEsc, {
              escalaY,
              espessura: 8.5,
              metade: 'frente',
              corExterna: pal.escuro,
              corPrincipal: pal.claro,
              corBrilho: pal.nucleo,
              alfa,
              erosao,
              pose: flip.quadro
            });
            desenharAnelPerspectivaCel(ctx, cx, cy + r * 0.22, r * 0.82 * seloEsc, {
              escalaY,
              espessura: 5.2,
              metade: 'frente',
              corExterna: palLuz.escuro,
              corPrincipal: palLuz.claro,
              corBrilho: '#ffffff',
              alfa: alfa * 0.95,
              erosao,
              pose: flip.quadro + 2
            });

            if (p > 0.12) {
              for (let f = 0; f < totalFitas; f++) {
                const segsFrente = extrairEspiralCura(cx, cy, f, totalFitas, tempoSeg, pc, true);
                for (const pts of segsFrente) {
                  desenharFitaVariavelCel(ctx, pts, {
                    larguraMax: 7.4,
                    corCorpo: f % 2 === 0 ? pal.claro : palLuz.claro,
                    corContorno: f % 2 === 0 ? pal.escuro : palLuz.escuro,
                    corRim: cfgCel.rimLight ? '#ffffff' : undefined,
                    ladoRim: 1,
                    alfa,
                    erosao
                  });
                }
              }
            }

            // Anel dourado ascendente (metade frontal)
            if (p > 0.16 && p < 0.88) {
              const pa = (p - 0.16) / 0.72;
              desenharAnelPerspectivaCel(ctx, cx, cy + r * 0.2 - pa * r * 1.35, r * lerp(0.92, 0.56, pa), {
                escalaY: 0.48,
                espessura: lerp(9.5, 3.2, pa),
                metade: 'frente',
                corExterna: palLuz.escuro,
                corPrincipal: palLuz.claro,
                corBrilho: '#ffffff',
                alfa: Math.sin(pa * Math.PI),
                erosao: Math.max(0, (pa - 0.45) / 0.55),
                pose: flip.quadro + 1
              });
            }

            // Onda expansiva no chão no pico da cura
            if (p >= 0.2 && p < 0.82) {
              const pp = (p - 0.2) / 0.62;
              desenharAnelPerspectivaCel(ctx, cx, cy + r * 0.22, r * lerp(0.32, 1.34, easeOutCubic(pp)), {
                escalaY,
                espessura: lerp(8.5, 2, pp),
                corExterna: pal.escuro,
                corPrincipal: pal.claro,
                corBrilho: pal.nucleo,
                alfa: Math.max(0, 1 - pp * 0.88),
                erosao: Math.max(0, (pp - 0.36) / 0.64),
                pose: flip.quadro
              });
            }
          },

          // CAMADA 3: Topo 'lighter' contido no núcleo de luz positiva e centelhas
          topoLighter: () => {
            if (p > 0.1 && p < 0.82) {
              const fB = p < 0.26 ? (p - 0.1) / 0.16 : Math.pow(1 - (p - 0.26) / 0.56, 1.35);
              desenharSpriteBrilho(ctx, cx, cy - r * 0.18, r * 1.15, pal.claro, fB * 0.62, '#ffffff', cfgCel);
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
