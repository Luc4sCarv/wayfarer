<script lang="ts">
  import { onMount } from 'svelte';
  import { PALETAS_CEL, type QualidadeAnimacao } from '../elementos';
  import {
    atualizarFragmentosCel,
    cadenciaFlipbook,
    desenharAnelPerspectivaCel,
    desenharBaseContatoChao,
    desenharEstilhacoCel,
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
    /** Ponto de origem (conjurador) em pixels. */
    de: Ponto;
    /** Ponto final da linha (opcional). */
    para?: Ponto;
    /** Direção em graus (usado se `para` for omitido). */
    angulo?: number;
    /** Comprimento da linha em pixels (usado se `para` for omitido). */
    comprimento?: number;
    /** Qualidade gráfica ('alta' | 'media' | 'baixa'). */
    qualidade?: QualidadeAnimacao;
    /** Se false (ou prefers-reduced-motion), pula a animação e encerra direto. */
    animar?: boolean;
    /** Callback chamado uma única vez ao concluir. */
    onfim?: () => void;
  }

  let {
    de,
    para = undefined,
    angulo = 0,
    comprimento = 340,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const geom = $derived.by(() => {
    if (para) {
      const dx = para.x - de.x;
      const dy = para.y - de.y;
      return { comp: Math.max(40, Math.hypot(dx, dy)), fim: para };
    }
    const rad = (angulo * Math.PI) / 180;
    const comp = Math.max(40, comprimento);
    return { comp, fim: { x: de.x + Math.cos(rad) * comp, y: de.y + Math.sin(rad) * comp } };
  });

  const margem = 116;
  const caixa = $derived.by(() => {
    const minX = Math.min(de.x, geom.fim.x) - margem;
    const minY = Math.min(de.y, geom.fim.y) - margem;
    const maxX = Math.max(de.x, geom.fim.x) + margem;
    const maxY = Math.max(de.y, geom.fim.y) + margem;
    return { x: minX, y: minY, w: Math.max(200, maxX - minX), h: Math.max(200, maxY - minY) };
  });

  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  /** Gera polilinha quebrada em zigue-zague duro (recalculada na cadência de flipbook). */
  function gerarPolilinhaRaio(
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
      const env = Math.sin(f * Math.PI);
      const sinal = i % 2 === 0 ? 1 : -1;
      const off = (sinal * lerp(0.35, 1, rng()) + (rng() - 0.5) * 0.5) * desloc * (0.3 + 0.7 * env);
      pts.push({
        x: x1 + dx * f + nx * off,
        y: y1 + dy * f + ny * off
      });
    }
    pts.push({ x: x2, y: y2 });
    return pts;
  }

  /** Gera ramificações angulares saindo dos vértices do tronco principal. */
  function gerarRamosRaio(
    tronco: Ponto[],
    qtd: number,
    compBase: number,
    angBase: number,
    semente: number
  ): Ponto[][] {
    if (tronco.length < 4 || qtd <= 0) return [];
    const rng = criarRng(semente);
    const ramos: Ponto[][] = [];
    for (let r = 0; r < qtd; r++) {
      const idx = Math.floor(lerp(1, tronco.length - 2, rng()));
      const p0 = tronco[idx];
      const lado = rng() > 0.5 ? 1 : -1;
      const a0 = angBase + lado * lerp(0.36, 1.02, rng());
      const comp = compBase * lerp(0.16, 0.34, rng());
      const passos = 4;
      const pts: Ponto[] = [p0];
      let px = p0.x;
      let py = p0.y;
      for (let s = 1; s <= passos; s++) {
        const a = a0 + (rng() - 0.5) * 0.75;
        px += Math.cos(a) * (comp / passos);
        py += Math.sin(a) * (comp / passos);
        pts.push({ x: px, y: py });
      }
      ramos.push(pts);
    }
    return ramos;
  }

  onMount(() => {
    const pal = PALETAS_CEL.eletricidade;
    const cfgCel = obterConfigCel(qualidade);
    const ox = de.x - caixa.x;
    const oy = de.y - caixa.y;
    const tx = geom.fim.x - caixa.x;
    const ty = geom.fim.y - caixa.y;
    const dx = tx - ox;
    const dy = ty - oy;
    const dist = Math.max(40, Math.hypot(dx, dy));
    const ang = Math.atan2(dy, dx);
    const ux = dx / dist;
    const uy = dy / dist;

    const fragmentos: FragmentoCel[] = [];
    const qtdAneis = cfgCel.nivel === 'baixa' ? 2 : cfgCel.nivel === 'media' ? 3 : 4;
    const aneisLinha = Array.from({ length: qtdAneis }, (_, i) => ({
      pos: lerp(0.16, 0.86, (i + 0.5) / qtdAneis),
      raio: lerp(22, 38, i % 2 === 0 ? 0.9 : 0.25)
    }));

    let disparou = false;
    let erodiu = false;
    let acumFaisca = 0;

    return iniciarLoopCanvas({
      canvas,
      largura: caixa.w,
      altura: caixa.h,
      duracaoMs: 1050,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt }) => {
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarFragmentosCel(fragmentos, dt);

        // Fase 1 (0..0.18): carga estática | Fase 2 (0.15..0.74): descarga em linha 30m | Fase 3 (0.64..1.0): erosão
        const ativoRaio = p >= 0.14 && p <= 0.88;
        const pd = limitar((p - 0.14) / 0.74, 0, 1);
        const avanco = easeOutCubic(limitar(pd / 0.15, 0, 1));
        const ex = lerp(ox, tx, avanco);
        const ey = lerp(oy, ty, avanco);
        const compAtual = dist * avanco;
        const erosaoRaio = pd < 0.56 ? 0 : limitar((pd - 0.56) / 0.44, 0, 1);
        const alfaRaio = pd < 0.06 ? pd / 0.06 : pd < 0.78 ? 1 : Math.max(0, 1 - (pd - 0.78) / 0.22);

        if (p >= 0.15 && !disparou) {
          disparou = true;
          const pontos = cfgCel.nivel === 'baixa' ? 3 : 5;
          for (let k = 0; k <= pontos; k++) {
            const frac = k / pontos;
            const px = lerp(ox, tx, frac);
            const py = lerp(oy, ty, frac);
            emitirFragmentosErosao(fragmentos, px, py, escalarQtdCel(5, cfgCel, 2), 'fagulha-cel', pal, {
              velMin: 95,
              velMax: 310,
              raioSpawn: 12,
              tamMin: 2.5,
              tamMax: 5.2,
              vidaMin: 0.16,
              vidaMax: 0.42,
              atrito: 0.91,
              corOverride: k % 2 === 0 ? pal.claro : pal.medio,
              aditivo: true
            });
            emitirFragmentosErosao(fragmentos, px, py, escalarQtdCel(3, cfgCel, 1), 'estilhaco-cel', pal, {
              velMin: 75,
              velMax: 220,
              raioSpawn: 14,
              tamMin: 4.5,
              tamMax: 9.5,
              vidaMin: 0.2,
              vidaMax: 0.46,
              atrito: 0.92,
              corOverride: pal.claro,
              aditivo: false
            });
          }
        }

        if (ativoRaio && pd < 0.62) {
          acumFaisca += dt;
          if (acumFaisca > (cfgCel.nivel === 'baixa' ? 0.065 : 0.022)) {
            acumFaisca = 0;
            const frac = Math.random() * avanco;
            emitirFragmentosErosao(fragmentos, lerp(ox, tx, frac), lerp(oy, ty, frac), 1, 'fagulha-cel', pal, {
              velMin: 70,
              velMax: 230,
              raioSpawn: 14,
              tamMin: 2.2,
              tamMax: 4.4,
              vidaMin: 0.14,
              vidaMax: 0.34,
              atrito: 0.92,
              corOverride: Math.random() > 0.4 ? pal.claro : pal.medio,
              aditivo: true
            });
          }
        }

        if (p >= 0.66 && !erodiu) {
          erodiu = true;
          const qtdE = escalarQtdCel(14, cfgCel, 5);
          for (let i = 0; i < qtdE; i++) {
            const frac = lerp(0.08, 0.96, i / Math.max(1, qtdE - 1));
            const px = lerp(ox, tx, frac);
            const py = lerp(oy, ty, frac);
            emitirFragmentosErosao(fragmentos, px, py, 1, i % 3 === 0 ? 'nuvem-cel' : 'estilhaco-cel', pal, {
              velMin: 30,
              velMax: 120,
              raioSpawn: 16,
              tamMin: i % 3 === 0 ? 8 : 4,
              tamMax: i % 3 === 0 ? 14 : 8.5,
              vidaMin: 0.22,
              vidaMax: 0.44,
              ay: -30,
              atrito: 0.94,
              luzX: px,
              luzY: py,
              corOverride: i % 2 === 0 ? pal.claro : pal.medio,
              aditivo: false
            });
          }
        }

        const segsTronco = Math.max(9, Math.round(dist / 24));
        const sem = flip.quadro * 19 + 7;
        const ptsTronco = ativoRaio
          ? gerarPolilinhaRaio(ox, oy, ex, ey, segsTronco, 32, sem)
          : [];
        const ptsSecTras = ativoRaio && cfgCel.nivel !== 'baixa'
          ? gerarPolilinhaRaio(ox, oy, ex, ey, Math.max(7, Math.round(dist / 32)), 26, sem + 131)
          : [];
        const ptsSecFrente = ativoRaio && cfgCel.camadasExtras
          ? gerarPolilinhaRaio(ox, oy, ex, ey, Math.max(7, Math.round(dist / 34)), 38, sem + 277)
          : [];
        const ramos = ativoRaio
          ? gerarRamosRaio(ptsTronco, cfgCel.nivel === 'baixa' ? 2 : cfgCel.nivel === 'media' ? 5 : 7, compAtual, ang, sem + 409)
          : [];

        executarPipelineCel(ctx, {
          // CAMADA 1: Base 3/4 na origem/fim + trilha no chão + anéis traseiros + arco traseiro
          fundoEscuro: () => {
            // Contato na origem
            if (p < 0.72) {
              const fc = p < 0.14 ? p / 0.14 : Math.max(0, 1 - (p - 0.14) / 0.58);
              desenharBaseContatoChao(ctx, ox, oy + 8, 34 * easeOutCubic(limitar(p / 0.16, 0, 1)), {
                escalaY: 0.56,
                corSombra: pal.escuro,
                corBorda: pal.medio,
                alfa: fc * 0.82
              });
            }

            if (ativoRaio && compAtual > 16) {
              // Sombra eletrizada projetada no chão ao longo da linha (contraste em mapa claro)
              desenharFitaVariavelCel(
                ctx,
                [
                  { x: ox, y: oy + 12 },
                  { x: lerp(ox, ex, 0.5), y: lerp(oy, ey, 0.5) + 12 },
                  { x: ex, y: ey + 12 }
                ],
                {
                  larguraMax: 28,
                  perfil: (f) => 0.65 + 0.35 * Math.sin(f * Math.PI),
                  corCorpo: pal.fumacaEscura,
                  alfa: alfaRaio * 0.38,
                  erosao: erosaoRaio
                }
              );

              // Base de impacto no final da linha
              desenharBaseContatoChao(ctx, ex, ey + 8, 52 * avanco, {
                escalaY: 0.56,
                corSombra: pal.fumacaEscura,
                corBorda: pd < 0.55 ? pal.medio : undefined,
                corNucleo: pd < 0.35 ? pal.claro : undefined,
                alfa: alfaRaio * 0.85,
                rachaduras: cfgCel.nivel !== 'baixa',
                semente: 317
              });

              // Anéis de choque em perspectiva (METADE TRASEIRA)
              for (let i = 0; i < aneisLinha.length; i++) {
                const aL = aneisLinha[i];
                const dA = dist * aL.pos;
                if (dA > compAtual) continue;
                desenharAnelPerspectivaCel(ctx, ox + ux * dA, oy + uy * dA, aL.raio * (0.78 + 0.3 * avanco), {
                  escalaY: 0.34,
                  rotacao: ang + Math.PI / 2,
                  espessura: 7,
                  metade: 'tras',
                  corExterna: pal.escuro,
                  corPrincipal: pal.medio,
                  corBrilho: pal.claro,
                  alfa: alfaRaio * 0.9,
                  erosao: erosaoRaio,
                  pose: flip.quadro + i
                });
              }

              // Segundo arco azul passando atrás
              if (ptsSecTras.length >= 2) {
                desenharFitaVariavelCel(ctx, ptsSecTras, {
                  larguraMax: 9,
                  perfil: (f) => 0.72 + 0.28 * Math.sin(f * Math.PI),
                  corCorpo: pal.medio,
                  corContorno: pal.escuro,
                  alfa: alfaRaio * 0.86,
                  erosao: erosaoRaio
                });
              }
            }
          },

          // CAMADA 2a: Carga estática + tronco cel-shaded recortado em 4 tons + ramificações + impactos
          corpoCel: () => {
            // Fase 1: Estalo de carga estática na origem
            if (p < 0.22) {
              const pc = limitar(p / 0.16, 0, 1);
              const fc = p < 0.16 ? pc : Math.max(0, 1 - (p - 0.16) / 0.06);
              desenharImpactoPontiagudoCel(ctx, ox, oy, 26 * easeOutCubic(pc), pal, {
                pose: flip.pose(4, 0),
                rotacao: flip.quadro * 0.45,
                alfa: fc * 0.92,
                corExterna: pal.escuro
              });
              const qtdArcos = cfgCel.nivel === 'baixa' ? 3 : 5;
              for (let i = 0; i < qtdArcos; i++) {
                const a = (i * Math.PI * 2) / qtdArcos + flip.quadro * 0.6;
                const arcPts = gerarPolilinhaRaio(
                  ox,
                  oy,
                  ox + Math.cos(a) * 34 * pc,
                  oy + Math.sin(a) * 34 * pc,
                  4,
                  8,
                  sem + i * 29
                );
                desenharFitaVariavelCel(ctx, arcPts, {
                  larguraMax: 4.5,
                  perfil: (f) => 1 - f * 0.7,
                  corCorpo: i % 2 === 0 ? pal.claro : pal.medio,
                  corContorno: pal.escuro,
                  alfa: fc
                });
              }
            }

            if (ativoRaio && ptsTronco.length >= 2) {
              const largBase = lerp(19, 11.5, pd) * (0.9 + 0.14 * flip.tremor(3));

              // Ramificações recortadas em 2 tons (contorno azul-escuro + corpo claro)
              for (let r = 0; r < ramos.length; r++) {
                desenharFitaVariavelCel(ctx, ramos[r], {
                  larguraMax: largBase * 0.46,
                  perfil: (f) => Math.pow(1 - f, 0.72),
                  corCorpo: r % 2 === 0 ? pal.claro : pal.medio,
                  corContorno: pal.escuro,
                  corRim: pal.nucleo,
                  alfa: alfaRaio * 0.95,
                  erosao: erosaoRaio
                });
              }

              // Tronco principal em 4 tons cel-shaded (escuro -> azul -> amarelo -> núcleo branco)
              desenharFitaVariavelCel(ctx, ptsTronco, {
                larguraMax: largBase + 7.5,
                perfil: (f) => 0.78 + 0.22 * Math.sin(f * Math.PI),
                corCorpo: pal.escuro,
                alfa: alfaRaio,
                erosao: erosaoRaio
              });
              desenharFitaVariavelCel(ctx, ptsTronco, {
                larguraMax: largBase + 1.5,
                perfil: (f) => 0.76 + 0.24 * Math.sin(f * Math.PI),
                corCorpo: pal.medio,
                alfa: alfaRaio,
                erosao: erosaoRaio
              });
              desenharFitaVariavelCel(ctx, ptsTronco, {
                larguraMax: largBase * 0.68,
                perfil: (f) => 0.74 + 0.26 * Math.sin(f * Math.PI),
                corCorpo: pal.claro,
                alfa: alfaRaio,
                erosao: erosaoRaio
              });
              if (erosaoRaio < 0.78) {
                desenharFitaVariavelCel(ctx, ptsTronco, {
                  larguraMax: largBase * 0.34,
                  perfil: (f) => 0.8 + 0.2 * Math.sin(f * Math.PI),
                  corCorpo: pal.nucleo,
                  alfa: alfaRaio,
                  erosao: erosaoRaio * 1.15
                });
              }

              // Impacto pontiagudo no disparo e na extremidade da linha
              if (pd < 0.55) {
                const pi = pd / 0.55;
                desenharImpactoPontiagudoCel(ctx, ox + ux * 10, oy + uy * 10, lerp(28, 52, easeOutCubic(pi)), pal, {
                  pose: flip.pose(4, 0),
                  rotacao: ang,
                  escalaX: 1.2,
                  escalaY: 0.82,
                  alfa: Math.max(0, 1 - pi * 1.05),
                  corExterna: pal.escuro
                });
                desenharImpactoPontiagudoCel(ctx, ex, ey, lerp(30, 66, easeOutCubic(pi)), pal, {
                  pose: flip.pose(4, 2),
                  rotacao: ang + flip.quadro * 0.22,
                  escalaX: 1.25,
                  escalaY: 0.88,
                  alfa: Math.max(0, 1 - pi * 1.02),
                  corExterna: pal.escuro
                });
              }

              // Nuvens de ozônio cel-shaded na extremidade (3 tons + rim azul-claro)
              if (pd > 0.12 && pd < 0.92) {
                const pn = (pd - 0.12) / 0.8;
                const qtdN = cfgCel.nivel === 'baixa' ? 2 : 4;
                for (let k = 0; k < qtdN; k++) {
                  const aN = ang + lerp(-1.2, 1.2, (k + 0.5) / qtdN);
                  const dN = lerp(12, 46, easeOutCubic(pn));
                  desenharNuvemCel(ctx, ex + Math.cos(aN) * dN, ey + Math.sin(aN) * dN * 0.65 - pn * 14, lerp(10, 17, pn), pal, {
                    pose: (k + Math.floor(flip.quadro / 2)) % 4,
                    rotacao: aN,
                    luzX: ex,
                    luzY: ey,
                    forcaRim: Math.max(0, 1 - pn * 1.1),
                    alfa: Math.max(0, 1 - pn * 0.85),
                    erosao: Math.max(0, (pn - 0.45) / 0.55),
                    cfgCel
                  });
                }
              }
            }

            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: Oclusão frontal — anéis frontais abraçando o raio + filamento frontal
          oclusaoFrontal: () => {
            if (!ativoRaio || compAtual <= 16) return;

            // Filamento elétrico cruzando NA FRENTE do tronco principal
            if (ptsSecFrente.length >= 2) {
              desenharFitaVariavelCel(ctx, ptsSecFrente, {
                larguraMax: 6.2,
                perfil: (f) => Math.sin(f * Math.PI),
                corCorpo: pal.escuro,
                corRim: cfgCel.rimLight ? pal.claro : pal.medio,
                ladoRim: 1,
                alfa: alfaRaio * 0.94,
                erosao: erosaoRaio
              });
            }

            // Metades frontais dos anéis em perspectiva ao longo da linha
            for (let i = 0; i < aneisLinha.length; i++) {
              const aL = aneisLinha[i];
              const dA = dist * aL.pos;
              if (dA > compAtual) continue;
              desenharAnelPerspectivaCel(ctx, ox + ux * dA, oy + uy * dA, aL.raio * (0.78 + 0.3 * avanco), {
                escalaY: 0.34,
                rotacao: ang + Math.PI / 2,
                espessura: 8.2,
                metade: 'frente',
                corExterna: pal.escuro,
                corPrincipal: pal.claro,
                corBrilho: pal.nucleo,
                alfa: alfaRaio,
                erosao: erosaoRaio,
                pose: flip.quadro + i
              });
            }

            // Anel de choque no solo na extremidade
            if (pd < 0.72) {
              const po = pd / 0.72;
              desenharAnelPerspectivaCel(ctx, ex, ey + 6, lerp(14, 68, easeOutCubic(po)), {
                escalaY: 0.56,
                espessura: lerp(10, 2.2, po),
                metade: 'frente',
                corExterna: pal.escuro,
                corPrincipal: pal.medio,
                corBrilho: pal.nucleo,
                alfa: Math.max(0, 1 - po * 0.84),
                erosao: Math.max(0, (po - 0.35) / 0.65),
                pose: flip.quadro
              });
            }

            // Agulhas elétricas disparando na frente em qualidade média/alta
            if (cfgCel.nivel !== 'baixa' && pd < 0.65) {
              for (let i = 0; i < 3; i++) {
                const f = ((flip.tempoPose * 3.8 + i * 0.33) % 0.85) + 0.08;
                const d = compAtual * f;
                const lat = (i % 2 === 0 ? 1 : -1) * 18;
                desenharEstilhacoCel(ctx, ox + ux * d - uy * lat, oy + uy * d + ux * lat, 7.5, ang, pal, {
                  pose: (flip.quadro + i) % 4,
                  alfa: alfaRaio * (1 - erosaoRaio),
                  corPrincipal: i % 2 === 0 ? pal.claro : pal.medio,
                  corSombra: pal.escuro
                });
              }
            }
          },

          // CAMADA 3: Topo 'lighter' restrito ao clarão de disparo/impacto e fagulhas
          topoLighter: () => {
            if (ativoRaio && pd < 0.58) {
              const fB = pd < 0.1 ? 1 : Math.pow(1 - (pd - 0.1) / 0.48, 1.45);
              desenharSpriteBrilho(ctx, ox, oy, 46, pal.medio, fB * 0.7, pal.nucleo, cfgCel);
              desenharSpriteBrilho(ctx, lerp(ox, ex, 0.5), lerp(oy, ey, 0.5), 54, pal.claro, fB * 0.42, pal.nucleo, cfgCel);
              desenharSpriteBrilho(ctx, ex, ey, 64, pal.medio, fB * 0.82, pal.nucleo, cfgCel);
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
