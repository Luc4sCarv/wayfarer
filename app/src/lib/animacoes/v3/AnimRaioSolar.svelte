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
  import { easeOutCubic, iniciarLoopCanvas, lerp, limitar, type Ponto } from '../motor-canvas';

  interface Props {
    /** Ponto de origem (conjurador) em pixels. */
    de: Ponto;
    /** Ponto final da linha de luz (opcional). */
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
      return { comp: Math.max(40, Math.hypot(dx, dy)), rad: Math.atan2(dy, dx), fim: para };
    }
    const rad = (angulo * Math.PI) / 180;
    const comp = Math.max(40, comprimento);
    return { comp, rad, fim: { x: de.x + Math.cos(rad) * comp, y: de.y + Math.sin(rad) * comp } };
  });

  const margem = 118;
  const caixa = $derived.by(() => {
    const minX = Math.min(de.x, geom.fim.x) - margem;
    const minY = Math.min(de.y, geom.fim.y) - margem;
    const maxX = Math.max(de.x, geom.fim.x) + margem;
    const maxY = Math.max(de.y, geom.fim.y) + margem;
    return { x: minX, y: minY, w: Math.max(200, maxX - minX), h: Math.max(200, maxY - minY) };
  });

  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  /** Estrela solar recortada de 8 pontas com contorno bronze para leitura em mapa claro e escuro. */
  function desenharPrismaSolarCel(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    raio: number,
    rotacao: number,
    corEscuro: string,
    corMedio: string,
    corClaro: string,
    corNucleo: string,
    alfa: number
  ): void {
    if (raio <= 2 || alfa <= 0.01) return;
    const trazar = (rExt: number, rInt: number) => {
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8;
        const r = i % 2 === 0 ? rExt * (i % 4 === 0 ? 1.15 : 0.85) : rInt;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
    };
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotacao);
    ctx.globalAlpha = limitar(alfa, 0, 1);
    ctx.fillStyle = corEscuro;
    trazar(raio * 1.08, raio * 0.36);
    ctx.fillStyle = corMedio;
    trazar(raio * 0.94, raio * 0.3);
    ctx.fillStyle = corClaro;
    trazar(raio * 0.72, raio * 0.24);
    ctx.fillStyle = corNucleo;
    trazar(raio * 0.44, raio * 0.16);
    ctx.restore();
  }

  onMount(() => {
    const pal = PALETAS_CEL.luz;
    const cfgCel = obterConfigCel(qualidade);
    const ox = de.x - caixa.x;
    const oy = de.y - caixa.y;
    const tx = geom.fim.x - caixa.x;
    const ty = geom.fim.y - caixa.y;
    const { comp, rad } = geom;
    const ux = Math.cos(rad);
    const uy = Math.sin(rad);
    const nx = -uy;
    const ny = ux;

    const fragmentos: FragmentoCel[] = [];
    const qtdAneis = cfgCel.nivel === 'baixa' ? 2 : cfgCel.nivel === 'media' ? 3 : 4;
    const aneisRefracao = Array.from({ length: qtdAneis }, (_, i) => ({
      offset: i / qtdAneis,
      raio: lerp(26, 44, i % 2 === 0 ? 0.9 : 0.25)
    }));

    let disparou = false;
    let erodiu = false;
    let acum = 0;

    return iniciarLoopCanvas({
      canvas,
      largura: caixa.w,
      altura: caixa.h,
      duracaoMs: 1150,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt }) => {
        const tempoSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarFragmentosCel(fragmentos, dt);

        const fOrig = p < 0.2 ? p / 0.2 : p < 0.74 ? 1 : Math.max(0, (1 - p) / 0.26);
        const rSeloOrig = 46 * easeOutCubic(limitar(p / 0.2, 0, 1));
        const erSeloOrig = p < 0.56 ? 0 : limitar((p - 0.56) / 0.36, 0, 1);
        const ativoFeixe = p >= 0.18 && p <= 0.94;
        const pd = limitar((p - 0.18) / 0.76, 0, 1);
        const avanco = easeOutCubic(limitar(pd / 0.18, 0, 1));
        const compAtual = comp * avanco;
        const ex = ox + ux * compAtual;
        const ey = oy + uy * compAtual;
        const erosaoFeixe = pd < 0.54 ? 0 : limitar((pd - 0.54) / 0.44, 0, 1);
        const alfaFeixe = pd < 0.08 ? pd / 0.08 : pd < 0.78 ? 1 : Math.max(0, 1 - (pd - 0.78) / 0.22);

        if (p >= 0.19 && !disparou) {
          disparou = true;
          const pontos = cfgCel.nivel === 'baixa' ? 3 : 5;
          for (let k = 0; k <= pontos; k++) {
            const frac = k / pontos;
            const px = lerp(ox, tx, frac);
            const py = lerp(oy, ty, frac);
            emitirFragmentosErosao(fragmentos, px, py, escalarQtdCel(5, cfgCel, 2), 'fagulha-cel', pal, {
              velMin: 60,
              velMax: 195,
              raioSpawn: 16,
              tamMin: 2.5,
              tamMax: 5.2,
              vidaMin: 0.24,
              vidaMax: 0.56,
              atrito: 0.93,
              corOverride: pal.claro,
              aditivo: true
            });
            emitirFragmentosErosao(fragmentos, px, py, escalarQtdCel(3, cfgCel, 1), 'estilhaco-cel', pal, {
              velMin: 55,
              velMax: 165,
              raioSpawn: 14,
              tamMin: 4.5,
              tamMax: 9,
              vidaMin: 0.22,
              vidaMax: 0.48,
              atrito: 0.93,
              corOverride: pal.claro,
              aditivo: false
            });
          }
        }

        if (ativoFeixe && pd < 0.64) {
          acum += dt;
          if (acum > (cfgCel.nivel === 'baixa' ? 0.065 : 0.022)) {
            acum = 0;
            const frac = Math.random() * avanco;
            emitirFragmentosErosao(fragmentos, ox + ux * comp * frac, oy + uy * comp * frac, 1, 'fagulha-cel', pal, {
              velMin: 35,
              velMax: 120,
              raioSpawn: 18,
              tamMin: 2.2,
              tamMax: 4.4,
              vidaMin: 0.2,
              vidaMax: 0.44,
              atrito: 0.94,
              corOverride: pal.nucleo,
              aditivo: true
            });
          }
        }

        if (p >= 0.68 && !erodiu) {
          erodiu = true;
          const qtdE = escalarQtdCel(14, cfgCel, 5);
          for (let i = 0; i < qtdE; i++) {
            const frac = lerp(0.1, 0.96, i / Math.max(1, qtdE - 1));
            emitirFragmentosErosao(fragmentos, ox + ux * comp * frac, oy + uy * comp * frac, 1, 'estilhaco-cel', pal, {
              velMin: 40,
              velMax: 135,
              raioSpawn: 18,
              tamMin: 4.5,
              tamMax: 9,
              vidaMin: 0.22,
              vidaMax: 0.46,
              ay: -30,
              atrito: 0.94,
              corOverride: i % 2 === 0 ? pal.claro : pal.medio,
              aditivo: false
            });
          }
        }

        const ptsFeixe: Ponto[] = [];
        if (ativoFeixe && compAtual > 8) {
          const passos = 14;
          for (let i = 0; i <= passos; i++) {
            const f = i / passos;
            const trem = i === 0 || i === passos ? 0 : flip.tremor(i * 5 + 1) * 1.5;
            ptsFeixe.push({
              x: ox + ux * compAtual * f + nx * trem,
              y: oy + uy * compAtual * f + ny * trem
            });
          }
        }

        executarPipelineCel(ctx, {
          // CAMADA 1: Base 3/4 + sombra do feixe no chão + metades traseiras dos anéis de refração
          fundoEscuro: () => {
            desenharBaseContatoChao(ctx, ox, oy + 8, rSeloOrig * 1.04, {
              escalaY: 0.56,
              corSombra: pal.escuro,
              corBorda: pal.medio,
              corNucleo: p < 0.55 ? pal.claro : undefined,
              alfa: fOrig * 0.78
            });

            // Círculo arcano solar cel-shaded no conjurador (metade traseira + hexagrama + runas solares)
            if (fOrig > 0.01 && erSeloOrig < 0.94) {
              ctx.save();
              ctx.translate(ox, oy + 8);
              ctx.scale(1, 0.56);
              ctx.globalAlpha = fOrig * (1 - erSeloOrig * 0.85) * 0.94;

              // Hexagrama solar girando horário
              ctx.save();
              ctx.rotate(tempoSeg * 2.1);
              const rH = rSeloOrig * 0.76;
              const trazarHex = () => {
                for (let g = 0; g < 2; g++) {
                  ctx.beginPath();
                  for (let i = 0; i < 3; i++) {
                    const a = (i * Math.PI * 2) / 3 + (g * Math.PI) / 3;
                    if (i === 0) ctx.moveTo(Math.cos(a) * rH, Math.sin(a) * rH);
                    else ctx.lineTo(Math.cos(a) * rH, Math.sin(a) * rH);
                  }
                  ctx.closePath();
                  ctx.stroke();
                }
              };
              ctx.lineJoin = 'round';
              ctx.strokeStyle = pal.escuro;
              ctx.lineWidth = 4.6;
              trazarHex();
              ctx.strokeStyle = pal.medio;
              ctx.lineWidth = 2.4;
              trazarHex();
              ctx.strokeStyle = pal.nucleo;
              ctx.lineWidth = 1.0;
              trazarHex();
              ctx.restore();

              // 6 runas solares + marcas radiais girando em sentido oposto
              const qtdR = cfgCel.nivel === 'baixa' ? 4 : 6;
              ctx.save();
              ctx.rotate(-tempoSeg * 1.7);
              const rRuna = rSeloOrig * 0.9;
              const tamR = Math.max(3.8, rSeloOrig * 0.12);
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              for (let i = 0; i < qtdR; i++) {
                const a = (i * Math.PI * 2) / qtdR;
                ctx.save();
                ctx.translate(Math.cos(a) * rRuna, Math.sin(a) * rRuna);
                ctx.rotate(a + Math.PI / 2);
                const trazar = () => {
                  ctx.beginPath();
                  if (i % 2 === 0) {
                    ctx.arc(0, 0, tamR * 0.48, 0, Math.PI * 2);
                    ctx.moveTo(0, -tamR);
                    ctx.lineTo(0, tamR);
                    ctx.moveTo(-tamR * 0.85, 0);
                    ctx.lineTo(tamR * 0.85, 0);
                  } else {
                    ctx.moveTo(0, -tamR);
                    ctx.lineTo(tamR * 0.72, tamR * 0.65);
                    ctx.lineTo(-tamR * 0.72, tamR * 0.65);
                    ctx.closePath();
                  }
                  ctx.stroke();
                };
                ctx.strokeStyle = pal.escuro;
                ctx.lineWidth = 3.4;
                trazar();
                ctx.strokeStyle = pal.claro;
                ctx.lineWidth = 1.5;
                trazar();
                ctx.restore();
              }
              ctx.restore();
              ctx.restore();

              desenharAnelPerspectivaCel(ctx, ox, oy + 8, rSeloOrig, {
                escalaY: 0.56,
                espessura: 7.2,
                metade: 'tras',
                corExterna: pal.escuro,
                corPrincipal: pal.medio,
                corBrilho: pal.claro,
                alfa: fOrig * 0.94,
                erosao: erSeloOrig,
                pose: flip.quadro
              });
              desenharAnelPerspectivaCel(ctx, ox, oy + 8, rSeloOrig * 0.74, {
                escalaY: 0.56,
                espessura: 4.2,
                metade: 'tras',
                corExterna: pal.escuro,
                corPrincipal: pal.claro,
                corBrilho: pal.nucleo,
                alfa: fOrig * 0.9,
                erosao: erSeloOrig,
                pose: flip.quadro + 2
              });
            }

            if (ativoFeixe && compAtual > 16) {
              // Sombra quente sob o feixe solar (contraste nítido no mapa claro)
              desenharFitaVariavelCel(
                ctx,
                [
                  { x: ox, y: oy + 12 },
                  { x: lerp(ox, ex, 0.5), y: lerp(oy, ey, 0.5) + 12 },
                  { x: ex, y: ey + 12 }
                ],
                {
                  larguraMax: 38,
                  perfil: (f) => 0.74 + 0.26 * Math.sin(f * Math.PI),
                  corCorpo: pal.fumacaEscura,
                  alfa: alfaFeixe * 0.36,
                  erosao: erosaoFeixe
                }
              );

              desenharBaseContatoChao(ctx, ex, ey + 8, 52 * avanco, {
                escalaY: 0.56,
                corSombra: pal.escuro,
                corBorda: pal.medio,
                alfa: alfaFeixe * 0.78
              });

              // Anéis prismáticos de refração atravessando o feixe (METADE TRASEIRA)
              for (let i = 0; i < aneisRefracao.length; i++) {
                const aR = aneisRefracao[i];
                const fPos = (pd * 1.15 + aR.offset) % 1;
                const dA = comp * lerp(0.1, 0.94, fPos);
                if (dA > compAtual) continue;
                desenharAnelPerspectivaCel(ctx, ox + ux * dA, oy + uy * dA, aR.raio, {
                  escalaY: 0.34,
                  rotacao: rad + Math.PI / 2,
                  espessura: 7.2,
                  metade: 'tras',
                  corExterna: pal.escuro,
                  corPrincipal: pal.medio,
                  corBrilho: pal.claro,
                  alfa: Math.sin(fPos * Math.PI) * alfaFeixe * 0.92,
                  erosao: erosaoFeixe,
                  pose: flip.quadro + i
                });
              }
            }
          },

          // CAMADA 2a: Prisma solar na origem + rajada larga cel-shaded em 4 tons + impacto solar
          corpoCel: () => {
            // Prisma solar girando na origem
            desenharPrismaSolarCel(
              ctx,
              ox,
              oy,
              lerp(14, 42, easeOutCubic(limitar(p / 0.22, 0, 1))),
              tempoSeg * 2.2,
              pal.escuro,
              pal.medio,
              pal.claro,
              pal.nucleo,
              fOrig * 0.95
            );

            if (ativoFeixe && ptsFeixe.length >= 2) {
              const largBase = 34 * (0.94 + 0.08 * flip.tremor(9));

              // Rajada solar em 4 tons recortados (contorno bronze -> âmbar -> ouro -> núcleo branco)
              desenharFitaVariavelCel(ctx, ptsFeixe, {
                larguraMax: largBase + 8,
                perfil: (f) => 0.8 + 0.2 * Math.sin(f * Math.PI),
                corCorpo: pal.escuro,
                alfa: alfaFeixe,
                erosao: erosaoFeixe
              });
              desenharFitaVariavelCel(ctx, ptsFeixe, {
                larguraMax: largBase + 1,
                perfil: (f) => 0.78 + 0.22 * Math.sin(f * Math.PI),
                corCorpo: pal.medio,
                alfa: alfaFeixe,
                erosao: erosaoFeixe
              });
              desenharFitaVariavelCel(ctx, ptsFeixe, {
                larguraMax: largBase * 0.72,
                perfil: (f) => 0.8 + 0.2 * Math.sin(f * Math.PI),
                corCorpo: pal.claro,
                alfa: alfaFeixe,
                erosao: erosaoFeixe * 1.05
              });
              if (erosaoFeixe < 0.76) {
                desenharFitaVariavelCel(ctx, ptsFeixe, {
                  larguraMax: largBase * 0.38,
                  perfil: (f) => 0.82 + 0.18 * Math.sin(f * Math.PI),
                  corCorpo: pal.nucleo,
                  alfa: alfaFeixe,
                  erosao: erosaoFeixe * 1.2
                });
              }

              // Linhas rápidas paralelas de luz recortada acompanhando o feixe (média/alta)
              if (cfgCel.camadasExtras && erosaoFeixe < 0.7) {
                for (const lado of [-1, 1]) {
                  const desloc = lado * (largBase * 0.68 + (flip.quadro % 2) * 3);
                  const f0 = (tempoSeg * 3.6 + (lado > 0 ? 0 : 0.42)) % 0.62;
                  const f1 = Math.min(0.96, f0 + 0.3);
                  desenharFitaVariavelCel(
                    ctx,
                    [
                      { x: ox + ux * compAtual * f0 + nx * desloc, y: oy + uy * compAtual * f0 + ny * desloc },
                      { x: ox + ux * compAtual * ((f0 + f1) * 0.5) + nx * desloc, y: oy + uy * compAtual * ((f0 + f1) * 0.5) + ny * desloc },
                      { x: ox + ux * compAtual * f1 + nx * desloc, y: oy + uy * compAtual * f1 + ny * desloc }
                    ],
                    {
                      larguraMax: 4.2,
                      corCorpo: pal.claro,
                      corContorno: pal.escuro,
                      alfa: alfaFeixe * (1 - erosaoFeixe)
                    }
                  );
                }
              }

              // Estrela de ofuscamento solar na extremidade
              desenharPrismaSolarCel(
                ctx,
                ex,
                ey,
                lerp(24, 58, easeOutCubic(limitar(pd * 2.2, 0, 1))) * (1 - erosaoFeixe * 0.45),
                -tempoSeg * 2.4,
                pal.escuro,
                pal.medio,
                pal.claro,
                pal.nucleo,
                alfaFeixe
              );

              if (pd < 0.45) {
                const pi = pd / 0.45;
                desenharImpactoPontiagudoCel(ctx, ex, ey, lerp(24, 72, easeOutCubic(pi)), pal, {
                  pose: flip.pose(4, 1),
                  rotacao: rad,
                  escalaX: 1.25,
                  escalaY: 0.85,
                  alfa: Math.max(0, 1 - pi * 1.05),
                  corExterna: pal.escuro
                });
              }
            }

            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: Oclusão frontal — metade frontal do círculo solar + anéis prismáticos frontais abraçando o feixe
          oclusaoFrontal: () => {
            if (fOrig > 0.01 && erSeloOrig < 0.94) {
              desenharAnelPerspectivaCel(ctx, ox, oy + 8, rSeloOrig, {
                escalaY: 0.56,
                espessura: 8.2,
                metade: 'frente',
                corExterna: pal.escuro,
                corPrincipal: pal.claro,
                corBrilho: pal.nucleo,
                alfa: fOrig,
                erosao: erSeloOrig,
                pose: flip.quadro
              });
              desenharAnelPerspectivaCel(ctx, ox, oy + 8, rSeloOrig * 0.74, {
                escalaY: 0.56,
                espessura: 4.8,
                metade: 'frente',
                corExterna: pal.escuro,
                corPrincipal: pal.medio,
                corBrilho: pal.nucleo,
                alfa: fOrig * 0.94,
                erosao: erSeloOrig,
                pose: flip.quadro + 2
              });
            }
            if (!ativoFeixe || compAtual <= 16) return;

            for (let i = 0; i < aneisRefracao.length; i++) {
              const aR = aneisRefracao[i];
              const fPos = (pd * 1.15 + aR.offset) % 1;
              const dA = comp * lerp(0.1, 0.94, fPos);
              if (dA > compAtual) continue;
              desenharAnelPerspectivaCel(ctx, ox + ux * dA, oy + uy * dA, aR.raio, {
                escalaY: 0.34,
                rotacao: rad + Math.PI / 2,
                espessura: 8.6,
                metade: 'frente',
                corExterna: pal.escuro,
                corPrincipal: pal.claro,
                corBrilho: pal.nucleo,
                alfa: Math.sin(fPos * Math.PI) * alfaFeixe,
                erosao: erosaoFeixe,
                pose: flip.quadro + i
              });
            }

            // Onda solar no chão na ponta
            if (pd < 0.72) {
              const po = pd / 0.72;
              desenharAnelPerspectivaCel(ctx, ex, ey + 6, lerp(16, 72, easeOutCubic(po)), {
                escalaY: 0.56,
                espessura: lerp(10, 2.4, po),
                metade: 'frente',
                corExterna: pal.escuro,
                corPrincipal: pal.claro,
                corBrilho: pal.nucleo,
                alfa: Math.max(0, 1 - po * 0.85),
                erosao: Math.max(0, (po - 0.35) / 0.65),
                pose: flip.quadro
              });
            }

            // Nuvens cálidas de calor/poeira dourada na extremidade (média/alta)
            if (cfgCel.camadasExtras && pd > 0.14 && pd < 0.88) {
              const pn = (pd - 0.14) / 0.74;
              for (let k = 0; k < 3; k++) {
                const aN = rad + lerp(-0.9, 0.9, k / 2);
                const dN = lerp(14, 44, easeOutCubic(pn));
                desenharNuvemCel(ctx, ex + Math.cos(aN) * dN, ey + Math.sin(aN) * dN * 0.68 - pn * 12, lerp(11, 18, pn), pal, {
                  pose: (k + Math.floor(flip.quadro / 3)) % 4,
                  rotacao: aN,
                  luzX: ex,
                  luzY: ey,
                  forcaRim: Math.max(0, 1 - pn),
                  alfa: Math.max(0, 1 - pn * 0.9),
                  erosao: Math.max(0, (pn - 0.48) / 0.52),
                  cfgCel
                });
              }
            }
          },

          // CAMADA 3: Topo 'lighter' contido no prisma solar, ponta ofuscante e fagulhas
          topoLighter: () => {
            desenharSpriteBrilho(ctx, ox, oy, 46, pal.claro, fOrig * 0.62, '#ffffff', cfgCel);
            if (ativoFeixe && pd < 0.66) {
              const fB = pd < 0.12 ? 1 : Math.pow(1 - (pd - 0.12) / 0.54, 1.35);
              desenharSpriteBrilho(ctx, ex, ey, 68, pal.claro, fB * 0.78, '#ffffff', cfgCel);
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
