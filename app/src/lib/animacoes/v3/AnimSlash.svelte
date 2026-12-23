<script lang="ts">
  import { onMount } from 'svelte';
  import type { PaletaCel4, QualidadeAnimacao } from '../elementos';
  import {
    atualizarFragmentosCel,
    cadenciaFlipbook,
    desenharEstilhacoCel,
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
  import { easeOutCubic, iniciarLoopCanvas, lerp, limitar, resolverCorCss, type Ponto } from '../motor-canvas';

  interface Props {
    /** Coordenada X do centro do alvo, em pixels. */
    x: number;
    /** Coordenada Y do centro do alvo, em pixels. */
    y: number;
    /** Diâmetro total do efeito em pixels. */
    tamanho?: number;
    /** Cor principal do corte (hex, rgb ou variável CSS). */
    cor?: string;
    /** Ângulo de rotação do corte em graus (0 = corte quase horizontal da esquerda para a direita). */
    angulo?: number;
    /** Qualidade gráfica v3 ('alta' | 'media' | 'baixa'). */
    qualidade?: QualidadeAnimacao;
    /** Se false (ou prefers-reduced-motion), pula a animação e encerra direto. */
    animar?: boolean;
    /** Callback chamado uma única vez ao finalizar a animação. */
    onfim?: () => void;
  }

  let {
    x,
    y,
    tamanho = 128,
    cor = 'var(--wf-destaque, #a8d5b5)',
    angulo = -35,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const caixa = $derived(Math.max(196, Math.round(tamanho * 1.95)));
  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  /** Deriva paleta cel-shaded de 4 tons a partir de qualquer cor CSS (hex ou rgb). */
  function derivarPaletaSlashCel(corResolvida: string): PaletaCel4 {
    let r = 168;
    let g = 213;
    let b = 181;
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
      nucleo: mix(r, g, b, 255, 255, 252, 0.86),
      claro: toHex(r, g, b),
      medio: mix(r, g, b, 18, 22, 34, 0.36),
      escuro: mix(r, g, b, 14, 14, 24, 0.78),
      fumacaEscura: mix(r, g, b, 18, 18, 26, 0.82),
      fumacaMedia: mix(r, g, b, 42, 44, 56, 0.62),
      fumacaLuz: mix(r, g, b, 255, 255, 255, 0.35)
    };
  }

  /** Desenha a silhueta em arco crescente da lâmina cel-shaded (coordenadas em -100..100). */
  function trazarCrescente(
    ctx: CanvasRenderingContext2D,
    p0x: number,
    p0y: number,
    c1x: number,
    c1y: number,
    c2x: number,
    c2y: number,
    p1x: number,
    p1y: number,
    b1x: number,
    b1y: number,
    b2x: number,
    b2y: number
  ): void {
    ctx.beginPath();
    ctx.moveTo(p0x, p0y);
    ctx.bezierCurveTo(c1x, c1y, c2x, c2y, p1x, p1y);
    ctx.bezierCurveTo(b1x, b1y, b2x, b2y, p0x, p0y);
    ctx.closePath();
    ctx.fill();
  }

  onMount(() => {
    const corFinal = resolverCorCss(cor, '#a8d5b5');
    const pal = derivarPaletaSlashCel(corFinal);
    const cfgCel = obterConfigCel(qualidade);
    const escala = tamanho / 200;
    const radBase = (angulo * Math.PI) / 180;
    const fragmentos: FragmentoCel[] = [];

    // 5 lascas/fagulhas guiadas acompanhando a tangente do corte (fiel à coreografia aprovada)
    const lascasGuia = [
      { x0: -22, y0: -6, dx: 48, dy: -36, rot: -0.66, atraso: 0.14, tam: 10 },
      { x0: 10, y0: -14, dx: 68, dy: -22, rot: -0.32, atraso: 0.17, tam: 11.5 },
      { x0: 28, y0: -8, dx: 78, dy: 12, rot: 0.22, atraso: 0.2, tam: 9.5 },
      { x0: -4, y0: 4, dx: 54, dy: 28, rot: 0.48, atraso: 0.22, tam: 8.5 },
      { x0: -32, y0: 14, dx: -30, dy: 30, rot: 2.35, atraso: 0.16, tam: 7.5 }
    ];

    let disparouLascas = false;

    return iniciarLoopCanvas({
      canvas,
      largura: caixa,
      altura: caixa,
      duracaoMs: 450,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt, largura, altura }) => {
        const cx = largura / 2;
        const cy = altura / 2;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarFragmentosCel(fragmentos, dt);

        // Emissão única de lascas e fagulhas no pico do corte
        if (!disparouLascas && p >= 0.14) {
          disparouLascas = true;
          emitirFragmentosErosao(fragmentos, cx, cy, escalarQtdCel(9, cfgCel, 3), 'fagulha-cel', pal, {
            velMin: tamanho * 1.4,
            velMax: tamanho * 3.1,
            angMin: radBase - 0.55,
            angMax: radBase + 0.55,
            raioSpawn: tamanho * 0.16,
            tamMin: 2.2,
            tamMax: 4.5,
            vidaMin: 0.16,
            vidaMax: 0.3,
            atrito: 0.9,
            corOverride: pal.claro,
            aditivo: true
          });
          emitirFragmentosErosao(fragmentos, cx, cy, escalarQtdCel(6, cfgCel, 2), 'estilhaco-cel', pal, {
            velMin: tamanho * 1.0,
            velMax: tamanho * 2.4,
            angMin: radBase - 0.72,
            angMax: radBase + 0.72,
            raioSpawn: tamanho * 0.14,
            tamMin: 4,
            tamMax: 8,
            vidaMin: 0.18,
            vidaMax: 0.32,
            atrito: 0.9,
            corOverride: pal.claro,
            aditivo: false
          });
        }

        // Movimento cortante veloz (60 fps) fiel ao timing do AnimSlash aprovado
        const ease = easeOutCubic(limitar(p / 0.58, 0, 1));
        const rotLamina = lerp(-0.54, 0.3, ease);
        const shiftX = lerp(-24, 16, ease);
        const shiftY = lerp(10, -6, ease);
        const scaleX = p < 0.18 ? lerp(0.54, 1.04, p / 0.18) : lerp(1.04, 1.12, (p - 0.18) / 0.82);
        const scaleY = p < 0.18 ? lerp(0.42, 1.06, p / 0.18) : lerp(1.06, 0.56, (p - 0.18) / 0.82);
        const alfaLamina = p < 0.12 ? p / 0.12 : p < 0.62 ? 1 : Math.max(0, 1 - (p - 0.62) / 0.38);
        const erosaoLamina = p < 0.54 ? 0 : limitar((p - 0.54) / 0.44, 0, 1);

        // Pontos da fita de vento/rastro atrasado
        const pTrilha = limitar((p - 0.08) / 0.84, 0, 1);
        const alfaTrilha = pTrilha < 0.24 ? pTrilha / 0.24 : Math.max(0, 1 - (pTrilha - 0.24) / 0.76);
        const ptsTrilha: Ponto[] = [];
        for (let i = 0; i <= 10; i++) {
          const f = i / 10;
          const lx = lerp(-86, 78, f);
          const ly = 44 - Math.sin(f * Math.PI) * 32 + f * -18;
          ptsTrilha.push({ x: lx, y: ly });
        }

        executarPipelineCel(ctx, {
          // CAMADA 1: Sombra seca no plano de corte + fita de vento secundária (rastro)
          fundoEscuro: () => {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(radBase);
            ctx.scale(escala, escala);

            // Sombra chapada leve sob o arco (dá peso em mapa claro)
            if (alfaLamina > 0.02) {
              ctx.save();
              ctx.translate(shiftX, shiftY + 12);
              ctx.rotate(rotLamina);
              ctx.scale(scaleX, scaleY);
              ctx.globalAlpha = alfaLamina * 0.28;
              ctx.fillStyle = pal.escuro;
              trazarCrescente(ctx, -88, 36, -34, -30, 36, -42, 90, -2, 34, 4, -30, 14);
              ctx.restore();
            }

            // Fita secundária de vento/velocidade
            if (pTrilha > 0.01 && alfaTrilha > 0.02) {
              ctx.save();
              ctx.translate(lerp(-14, 18, easeOutCubic(pTrilha)), lerp(10, -4, pTrilha));
              ctx.rotate(lerp(-0.32, 0.26, pTrilha));
              desenharFitaVariavelCel(ctx, ptsTrilha, {
                larguraMax: 16,
                perfil: (f) => Math.sin(Math.pow(f, 0.78) * Math.PI),
                corCorpo: pal.medio,
                corContorno: pal.escuro,
                corRim: cfgCel.rimLight ? pal.claro : undefined,
                ladoRim: -1,
                alfa: alfaTrilha * 0.88,
                erosao: Math.max(0, (pTrilha - 0.36) / 0.64)
              });
              ctx.restore();
            }

            ctx.restore();
          },

          // CAMADA 2a: Lâmina crescente cel-shaded em 4 tons + fenda central pontiaguda + erosão em lascas
          corpoCel: () => {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(radBase);
            ctx.scale(escala, escala);

            if (alfaLamina > 0.02) {
              ctx.save();
              ctx.translate(shiftX, shiftY);
              ctx.rotate(rotLamina);
              ctx.scale(scaleX, scaleY);
              ctx.globalAlpha = alfaLamina;

              if (erosaoLamina > 0.56) {
                // Fase de erosão: a lâmina se parte em 3 lascas cortantes velozes
                const fE = (erosaoLamina - 0.56) / 0.44;
                const pedacos = [
                  { px: -52 + fE * 18, py: 18 - fE * 12, ang: -0.42, tam: 22 * (1 - fE), cor: pal.medio },
                  { px: 4 + fE * 28, py: -14 - fE * 8, ang: -0.1, tam: 26 * (1 - fE), cor: pal.claro },
                  { px: 54 + fE * 34, py: -10 + fE * 6, ang: 0.28, tam: 20 * (1 - fE), cor: pal.nucleo }
                ];
                for (const pc of pedacos) {
                  if (pc.tam <= 1.5) continue;
                  desenharEstilhacoCel(ctx, pc.px, pc.py, pc.tam, pc.ang, pal, {
                    pose: flip.pose(4, pc.px > 0 ? 0 : 2),
                    alfa: alfaLamina,
                    corPrincipal: pc.cor,
                    corSombra: pal.escuro
                  });
                }
              } else {
                // Tom 4: Silhueta dura externa (contraste absoluto em fundo claro e escuro)
                ctx.fillStyle = pal.escuro;
                trazarCrescente(ctx, -90, 38, -36, -34, 38, -46, 92, -4, 36, 4, -28, 12);

                // Tom 3: Meio-tom saturado na parte traseira da lâmina
                ctx.fillStyle = pal.medio;
                trazarCrescente(ctx, -84, 32, -34, -28, 36, -38, 86, -4, 34, -1, -28, 7);

                // Tom 2: Corpo luminoso principal (cor do golpe chapada)
                ctx.fillStyle = pal.claro;
                trazarCrescente(ctx, -78, 26, -32, -26, 36, -36, 85, -4, 34, -8, -26, 0);

                // Tom 1: Fio branco incandescente na borda de ataque (desaparece antes para a cor brilhar)
                const alfaNuc = p < 0.14 ? p / 0.14 : Math.max(0, 1 - (p - 0.14) / 0.44);
                if (alfaNuc > 0.02) {
                  ctx.save();
                  ctx.globalAlpha = alfaNuc * alfaLamina;
                  ctx.fillStyle = pal.nucleo;
                  trazarCrescente(ctx, -66, 18, -26, -22, 34, -32, 83, -4, 34, -19, -22, -10);
                  ctx.restore();
                }
              }

              ctx.restore();
            }

            // Fenda de impacto central + estrelado pontiagudo seco (p 0.08..0.56)
            if (p >= 0.08 && p <= 0.58) {
              const pf = (p - 0.08) / 0.5;
              const af = pf < 0.2 ? pf / 0.2 : Math.max(0, 1 - (pf - 0.2) / 0.8);
              const eF = easeOutCubic(limitar(pf * 2.2, 0, 1));
              desenharImpactoPontiagudoCel(ctx, 2, -4, lerp(14, 34, eF), pal, {
                pose: flip.pose(4, 1),
                rotacao: 0,
                escalaX: 1.55,
                escalaY: 0.55,
                alfa: af * 0.92,
                corExterna: pal.escuro
              });

              // Fenda cortante central
              ctx.save();
              ctx.globalAlpha = af;
              ctx.scale(lerp(0.28, 1.2, eF), lerp(1.15, 0.25, pf));
              ctx.fillStyle = pal.escuro;
              ctx.beginPath();
              ctx.moveTo(-62, 12);
              ctx.quadraticCurveTo(2, -18, 66, -6);
              ctx.quadraticCurveTo(2, 2, -62, 12);
              ctx.closePath();
              ctx.fill();
              ctx.fillStyle = pal.nucleo;
              ctx.beginPath();
              ctx.moveTo(-54, 10);
              ctx.quadraticCurveTo(2, -12, 58, -6);
              ctx.quadraticCurveTo(2, -2, -54, 10);
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }

            ctx.restore();

            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: Oclusão frontal — lascas guiadas na tangente + fita rápida de fio de corte
          oclusaoFrontal: () => {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(radBase);
            ctx.scale(escala, escala);

            // Fita fina veloz cruzando a frente do corte (média/alta)
            if (cfgCel.camadasExtras && p > 0.1 && p < 0.68) {
              const pr = (p - 0.1) / 0.58;
              const ptsFrente: Ponto[] = [];
              for (let i = 0; i <= 8; i++) {
                const f = i / 8;
                const aF = lerp(-0.85, 0.72, f);
                ptsFrente.push({
                  x: Math.sin(aF) * 86 + lerp(-12, 16, pr),
                  y: -Math.cos(aF) * 44 + 28
                });
              }
              desenharFitaVariavelCel(ctx, ptsFrente, {
                larguraMax: 7.5,
                perfil: (f) => Math.sin(f * Math.PI),
                corCorpo: pal.nucleo,
                corContorno: pal.escuro,
                alfa: Math.sin(pr * Math.PI) * 0.94,
                erosao: Math.max(0, (pr - 0.4) / 0.6)
              });
            }

            // 5 lascas cel-shaded guiadas na tangente do corte
            const limLascas = cfgCel.nivel === 'baixa' ? 3 : lascasGuia.length;
            for (let i = 0; i < limLascas; i++) {
              const l = lascasGuia[i];
              if (p < l.atraso) continue;
              const lp = limitar((p - l.atraso) / (1 - l.atraso), 0, 1);
              const eL = easeOutCubic(lp);
              const escL = lp < 0.2 ? lerp(0.4, 1, lp / 0.2) : Math.max(0, 1 - (lp - 0.2) / 0.8);
              desenharEstilhacoCel(ctx, l.x0 + l.dx * eL, l.y0 + l.dy * eL, l.tam * escL, l.rot, pal, {
                pose: i % 4,
                alfa: lp < 0.8 ? 1 : 1 - (lp - 0.8) / 0.2,
                corPrincipal: i % 2 === 0 ? pal.nucleo : pal.claro,
                corSombra: pal.escuro
              });
            }

            ctx.restore();
          },

          // CAMADA 3: Topo 'lighter' contido no pico do impacto e fagulhas
          topoLighter: () => {
            if (p >= 0.06 && p < 0.42) {
              const fB = Math.sin(((p - 0.06) / 0.36) * Math.PI);
              desenharSpriteBrilho(ctx, cx, cy, tamanho * 0.42, pal.claro, fB * 0.65, '#ffffff', cfgCel);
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
