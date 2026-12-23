<script lang="ts">
  import { onMount } from 'svelte';
  import { PALETAS_CEL, type QualidadeAnimacao } from '../elementos';
  import {
    atualizarFragmentosCel,
    cadenciaFlipbook,
    desenharBaseContatoChao,
    desenharEstilhacoCel,
    desenharFragmentosCel,
    desenharNuvemCel,
    desenharVolutaCel,
    emitirFragmentosErosao,
    escalarQtdCel,
    executarPipelineCel,
    obterConfigCel,
    type FragmentoCel
  } from '../formas-cel';
  import {
    atualizarGotasFogo,
    desenharAnelDeFogoContinuo,
    desenharBolaDeFogoContinua,
    desenharBrilhoFogoSuave,
    desenharChamaOrganica,
    desenharExplosaoFogoContinua,
    desenharGotasFogo,
    emitirGotasFogo,
    escalarQtdFogo,
    obterConfigFogo,
    PALETA_FOGO_MAGMA,
    type ParticulaFogo
  } from '../formas-fogo';
  import { easeOutCubic, iniciarLoopCanvas, lerp, limitar, type Ponto } from '../motor-canvas';

  interface Props {
    /** Ponto de origem (conjurador) em pixels. */
    de: Ponto;
    /** Ponto de impacto (alvo) em pixels. */
    para: Ponto;
    /** Qualidade gráfica ('alta' | 'media' | 'baixa'). */
    qualidade?: QualidadeAnimacao;
    /** Se false (ou prefers-reduced-motion), pula a animação e encerra direto. */
    animar?: boolean;
    /** Callback chamado uma única vez ao concluir. */
    onfim?: () => void;
  }

  let {
    de,
    para,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const margem = 128;
  const caixa = $derived.by(() => {
    const minX = Math.min(de.x, para.x) - margem;
    const minY = Math.min(de.y, para.y) - margem;
    const maxX = Math.max(de.x, para.x) + margem;
    const maxY = Math.max(de.y, para.y) + margem;
    return { x: minX, y: minY, w: Math.max(220, maxX - minX), h: Math.max(220, maxY - minY) };
  });

  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  interface RespingoRocha {
    x: number;
    y: number;
    vx: number;
    vy: number;
    z: number;
    vz: number;
    tam: number;
    rot: number;
    vRot: number;
    vida: number;
    vidaMax: number;
    pose: number;
  }

  /** Desenha a lança de magma/obsidiana recortada em 4 tons cel-shaded. */
  function desenharLancaMagmaCel(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angulo: number,
    escala: number,
    alfa = 1
  ): void {
    const pal = PALETA_FOGO_MAGMA;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angulo);
    ctx.scale(escala, escala);
    ctx.globalAlpha = limitar(alfa, 0, 1);

    // Contorno escuro de obsidiana
    ctx.fillStyle = '#1c0c10';
    ctx.beginPath();
    ctx.moveTo(46, 0);
    ctx.lineTo(14, -12.5);
    ctx.lineTo(-42, -6.2);
    ctx.lineTo(-52, 0);
    ctx.lineTo(-42, 6.2);
    ctx.lineTo(14, 12.5);
    ctx.closePath();
    ctx.fill();

    // Corpo vulcânico de rocha fundida
    ctx.fillStyle = '#471a18';
    ctx.beginPath();
    ctx.moveTo(40, 0);
    ctx.lineTo(13, -9.2);
    ctx.lineTo(-40, -3.8);
    ctx.lineTo(-47, 0);
    ctx.lineTo(-40, 3.8);
    ctx.lineTo(13, 9.2);
    ctx.closePath();
    ctx.fill();

    // Borda superior de lava viva
    ctx.fillStyle = pal.externo;
    ctx.beginPath();
    ctx.moveTo(41, 0);
    ctx.lineTo(14, -8.5);
    ctx.lineTo(-14, -4.5);
    ctx.lineTo(-8, 0);
    ctx.lineTo(14, 7.2);
    ctx.closePath();
    ctx.fill();

    // Ponta incandescente amarela + veio de magma na haste
    ctx.fillStyle = pal.destaque;
    ctx.beginPath();
    ctx.moveTo(41, 0);
    ctx.lineTo(16, -5.2);
    ctx.lineTo(-24, -1.6);
    ctx.lineTo(-24, 1.6);
    ctx.lineTo(16, 5.2);
    ctx.closePath();
    ctx.fill();

    // Miolo creme afiado na ponta
    ctx.fillStyle = pal.miolo;
    ctx.beginPath();
    ctx.moveTo(39, 0);
    ctx.lineTo(18, -2.8);
    ctx.lineTo(6, 0);
    ctx.lineTo(18, 2.8);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  onMount(() => {
    const palCel = PALETAS_CEL.fogo;
    const palFogo = PALETA_FOGO_MAGMA;
    const cfgCel = obterConfigCel(qualidade);
    const cfgFogo = obterConfigFogo(qualidade);
    const ox = de.x - caixa.x;
    const oy = de.y - caixa.y;
    const tx = para.x - caixa.x;
    const ty = para.y - caixa.y;
    const ang = Math.atan2(ty - oy, tx - ox);
    const ux = Math.cos(ang);
    const uy = Math.sin(ang);
    const escalaY = 0.56;

    const fragmentos: FragmentoCel[] = [];
    const gotas: ParticulaFogo[] = [];
    const rochas: RespingoRocha[] = [];
    let impactou = false;
    let erodiu = false;
    let acumVoo = 0;

    // Nuvens vulcânicas no impacto separadas em trás/frente
    const qtdNuv = cfgCel.nivel === 'baixa' ? 6 : cfgCel.nivel === 'media' ? 8 : 10;
    const nuvensImp = Array.from({ length: qtdNuv }, (_, i) => {
      const a = (i * Math.PI * 2) / qtdNuv;
      return {
        ang: a,
        frente: Math.sin(a) >= 0.08,
        distF: lerp(0.66, 1.0, (i * 0.41) % 1),
        raio: lerp(15, 23, (i * 0.53) % 1),
        pose: i % 4
      };
    });

    return iniciarLoopCanvas({
      canvas,
      largura: caixa.w,
      altura: caixa.h,
      duracaoMs: 1250,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt }) => {
        const tSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarFragmentosCel(fragmentos, dt);
        atualizarGotasFogo(gotas, dt);

        // Atualiza respingos de rocha incandescente com gravidade 3/4 (fiel ao Livro Básico!)
        for (let i = rochas.length - 1; i >= 0; i--) {
          const rk = rochas[i];
          rk.vida += dt;
          if (rk.vida >= rk.vidaMax) {
            rochas.splice(i, 1);
            continue;
          }
          rk.x += rk.vx * dt;
          rk.y += rk.vy * dt;
          rk.vz -= 520 * dt;
          rk.z += rk.vz * dt;
          if (rk.z < 0) {
            rk.z = 0;
            rk.vz *= -0.35;
            rk.vx *= 0.65;
            rk.vy *= 0.65;
          }
          rk.rot += rk.vRot * dt;
        }

        // Fase 1 (0..0.22): forja vulcânica | Fase 2 (0.20..0.48): voo | Fase 3/4 (0.46..1.0): perfuração + fogo + rochas
        const emVoo = p >= 0.2 && p <= 0.48;
        const tv = limitar((p - 0.2) / 0.27, 0, 1);
        const px = lerp(ox, tx, tv);
        const py = lerp(oy, ty, tv);
        const altVoo = Math.sin(tv * Math.PI) * 14;

        if (emVoo) {
          acumVoo += dt;
          if (acumVoo > (cfgFogo.nivel === 'baixa' ? 0.075 : 0.036)) {
            acumVoo = 0;
            emitirGotasFogo(gotas, px - ux * 22, py - altVoo - uy * 22, 1, palFogo, {
              velMin: 36,
              velMax: 98,
              angMin: ang + Math.PI - 0.5,
              angMax: ang + Math.PI + 0.5,
              largMin: 2.8,
              largMax: 5,
              compMin: 9,
              compMax: 16,
              vidaMin: 0.16,
              vidaMax: 0.3,
              ay: -28,
              tipo: 'gota',
              aditivo: false
            });
            if (cfgCel.camadasExtras) {
              emitirGotasFogo(gotas, px - ux * 18, py - altVoo - uy * 18, 1, palFogo, {
                velMin: 50,
                velMax: 120,
                angMin: ang + Math.PI - 0.55,
                angMax: ang + Math.PI + 0.55,
                largMin: 1.8,
                largMax: 3.4,
                compMin: 8,
                compMax: 16,
                vidaMin: 0.14,
                vidaMax: 0.28,
                tipo: 'fagulha-fluxo',
                aditivo: true
              });
              emitirFragmentosErosao(fragmentos, px - ux * 28, py - altVoo - uy * 28, 1, 'nuvem-cel', palCel, {
                velMin: 14,
                velMax: 42,
                angMin: ang + Math.PI - 0.45,
                angMax: ang + Math.PI + 0.45,
                tamMin: 7,
                tamMax: 12,
                vidaMin: 0.22,
                vidaMax: 0.38,
                luzX: px,
                luzY: py - altVoo,
                aditivo: false
              });
            }
          }
        }

        const pd = limitar((p - 0.46) / 0.54, 0, 1);
        const exp = easeOutCubic(limitar(pd / 0.3, 0, 1));
        const erosaoChama = limitar((pd - 0.4) / 0.56, 0, 1);
        const erosaoFumaca = limitar((pd - 0.54) / 0.46, 0, 1);
        const alfaImp = pd < 0.08 ? pd / 0.08 : pd < 0.78 ? 1 : Math.max(0, 1 - (pd - 0.78) / 0.22);

        if (p >= 0.46 && !impactou) {
          impactou = true;
          emitirGotasFogo(gotas, tx, ty, escalarQtdFogo(7, cfgFogo, 3), palFogo, {
            velMin: 95,
            velMax: 240,
            angMin: ang - 1.15,
            angMax: ang + 1.15,
            raioSpawn: 28,
            largMin: 4,
            largMax: 8,
            compMin: 12,
            compMax: 23,
            vidaMin: 0.24,
            vidaMax: 0.48,
            ay: -75,
            atrito: 0.92,
            tipo: 'gota',
            aditivo: false
          });
          emitirGotasFogo(gotas, tx, ty, escalarQtdFogo(10, cfgFogo, 3), palFogo, {
            velMin: 95,
            velMax: 275,
            raioSpawn: 22,
            largMin: 2,
            largMax: 4,
            compMin: 9,
            compMax: 19,
            vidaMin: 0.22,
            vidaMax: 0.52,
            ay: -50,
            atrito: 0.93,
            tipo: 'fagulha-fluxo',
            aditivo: true
          });

          // Respingos de rocha incandescente espalhando para criaturas adjacentes
          const qtdRochas = escalarQtdCel(14, cfgCel, 5);
          for (let i = 0; i < qtdRochas; i++) {
            const a = (i * Math.PI * 2) / qtdRochas + (Math.random() - 0.5) * 0.45;
            const vel = lerp(95, 220, Math.random());
            rochas.push({
              x: tx,
              y: ty,
              vx: Math.cos(a) * vel,
              vy: Math.sin(a) * vel * 0.65,
              z: 6,
              vz: lerp(120, 235, Math.random()),
              tam: lerp(5.5, 10.5, Math.random()),
              rot: a,
              vRot: (Math.random() - 0.5) * 14,
              vida: 0,
              vidaMax: lerp(0.42, 0.66, Math.random()),
              pose: i % 4
            });
          }
        }

        if (p >= 0.7 && !erodiu) {
          erodiu = true;
          emitirGotasFogo(gotas, tx, ty - 8, escalarQtdFogo(5, cfgFogo, 2), palFogo, {
            velMin: 30,
            velMax: 95,
            angMin: -Math.PI * 0.9,
            angMax: -Math.PI * 0.1,
            raioSpawn: 48,
            largMin: 4,
            largMax: 7.5,
            compMin: 10,
            compMax: 20,
            vidaMin: 0.22,
            vidaMax: 0.42,
            ay: -88,
            atrito: 0.94,
            tipo: 'gota',
            aditivo: false
          });
        }

        executarPipelineCel(ctx, {
          // CAMADA 1: Base 3/4 origem/voo/cratera + anéis de fogo traseiros + fumaça traseira
          fundoEscuro: () => {
            if (p < 0.34) {
              const fc = p < 0.16 ? p / 0.16 : Math.max(0, 1 - (p - 0.16) / 0.18);
              desenharBaseContatoChao(ctx, ox, oy + 8, 32 * easeOutCubic(limitar(p / 0.18, 0, 1)), {
                escalaY,
                corSombra: palCel.fumacaEscura,
                corBorda: palFogo.externo,
                alfa: fc * 0.78
              });
              desenharAnelDeFogoContinuo(
                ctx,
                ox + ux * 14,
                oy + uy * 14,
                26 * easeOutCubic(limitar(p / 0.18, 0, 1)),
                palFogo,
                {
                  escalaY: 0.36,
                  rotacao: ang + Math.PI / 2,
                  alturaChama: 15,
                  metade: 'tras',
                  tempoSeg: tSeg,
                  alfa: fc * 0.9,
                  cfg: cfgFogo
                }
              );
            }

            if (emVoo) {
              desenharBaseContatoChao(ctx, px, py + 10, 22, {
                escalaY: 0.48,
                corSombra: palCel.fumacaEscura,
                alfa: 0.48
              });
            }

            if (p >= 0.46) {
              desenharBaseContatoChao(ctx, tx, ty + 8, 84 * exp, {
                escalaY,
                corSombra: palCel.fumacaEscura,
                corBorda: pd < 0.6 ? palFogo.externo : undefined,
                corNucleo: pd < 0.48 ? palFogo.destaque : undefined,
                alfa: alfaImp * 0.88,
                rachaduras: cfgCel.nivel !== 'baixa',
                semente: 733
              });

              if (pd < 0.7) {
                const po = pd / 0.7;
                desenharAnelDeFogoContinuo(ctx, tx, ty + 6, lerp(24, 98, easeOutCubic(po)), palFogo, {
                  escalaY,
                  alturaChama: lerp(22, 10, po),
                  metade: 'tras',
                  tempoSeg: tSeg,
                  erosao: Math.max(0, (po - 0.36) / 0.64),
                  alfa: Math.max(0, 1 - po * 0.85),
                  cfg: cfgFogo
                });
              }

              for (const n of nuvensImp) {
                if (n.frente) continue;
                const d = 78 * n.distF * lerp(0.44, 1.12, easeOutCubic(limitar(pd * 1.38, 0, 1)));
                desenharNuvemCel(
                  ctx,
                  tx + Math.cos(n.ang) * d,
                  ty + Math.sin(n.ang) * d * escalaY - pd * 18,
                  n.raio * lerp(0.65, 1.2, exp),
                  palCel,
                  {
                    pose: n.pose + Math.floor(flip.quadro / 3),
                    rotacao: n.ang,
                    luzX: tx,
                    luzY: ty,
                    forcaRim: Math.max(0, 1 - pd * 1.08),
                    alfa: alfaImp * 0.94,
                    erosao: erosaoFumaca,
                    cfgCel
                  }
                );
              }

              // Sombras no solo sob cada respingo de rocha
              for (const rk of rochas) {
                const t = rk.vida / rk.vidaMax;
                desenharBaseContatoChao(ctx, rk.x, rk.y + 6, rk.tam * 1.1, {
                  escalaY: 0.54,
                  corSombra: palCel.fumacaEscura,
                  corNucleo: rk.z < 4 ? palFogo.externo : undefined,
                  alfa: (1 - t) * 0.55
                });
              }
            }
          },

          // CAMADA 2a: Forja ígnea + bainha única em voo + perfuração + grande explosão única + rochas
          corpoCel: () => {
            // Fase 1: Forja da lança envolta em UMA chama contínua
            if (p < 0.21) {
              const pc = limitar(p / 0.17, 0, 1);
              desenharChamaOrganica(ctx, ox - ux * 14, oy - uy * 14, 24 * pc, 48 * pc, palFogo, {
                angulo: ang + Math.PI,
                tempoSeg: tSeg * 1.35,
                semente: 3.1,
                alfa: pc,
                gotas: 2,
                cfg: cfgFogo
              });
              desenharLancaMagmaCel(ctx, ox, oy, ang, easeOutCubic(pc), pc);
            }

            // Fase 2: Voo rasante com UMA bainha+cauda flamejante unificada + lança de obsidiana
            if (emVoo) {
              const vy = py - altVoo;
              desenharBolaDeFogoContinua(ctx, px - ux * 10, vy - uy * 10, 16, palFogo, {
                angulo: ang,
                comprimentoCauda: 112,
                tempoSeg: tSeg * 1.1,
                cfg: cfgFogo
              });
              desenharLancaMagmaCel(ctx, px, vy, ang, 1.08, 1);
            }

            // Fase 3 & 4: Perfuração atravessando + UMA grande explosão vulcânica única + rochas incandescentes
            if (p >= 0.46) {
              // Cunha de perfuração seca atravessando o alvo (identidade de dano perfurante!)
              if (pd < 0.42) {
                const pp = pd / 0.42;
                const eP = easeOutCubic(pp);
                ctx.save();
                ctx.translate(tx, ty);
                ctx.rotate(ang);
                ctx.globalAlpha = Math.max(0, 1 - pp * 1.05);
                const compPerf = lerp(34, 96, eP);
                const largPerf = lerp(18, 4, pp);
                ctx.fillStyle = palFogo.borda;
                ctx.beginPath();
                ctx.moveTo(-26, 0);
                ctx.lineTo(14, -(largPerf + 4));
                ctx.lineTo(compPerf + 8, 0);
                ctx.lineTo(14, largPerf + 4);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = palFogo.destaque;
                ctx.beginPath();
                ctx.moveTo(-20, 0);
                ctx.lineTo(16, -largPerf);
                ctx.lineTo(compPerf, 0);
                ctx.lineTo(16, largPerf);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = palFogo.miolo;
                ctx.beginPath();
                ctx.moveTo(-10, 0);
                ctx.lineTo(18, -largPerf * 0.45);
                ctx.lineTo(compPerf * 0.85, 0);
                ctx.lineTo(18, largPerf * 0.45);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
              }

              // UMA grande explosão vulcânica unificada inclinada no vetor do impacto (zero mini-chamas empilhadas!)
              if (erosaoChama < 0.96) {
                desenharExplosaoFogoContinua(ctx, tx + ux * 10, ty + uy * 8, 80, palFogo, {
                  tempoSeg: tSeg,
                  expansao: exp,
                  erosao: erosaoChama,
                  alfa: alfaImp,
                  escalaY: 0.72,
                  alturaCoroa: 1.28,
                  inclinacao: ux * 0.75,
                  gotas: 3,
                  cfg: cfgFogo
                });
              }

              // Lascas de rocha vulcânica incandescente voando em arco parabólico 3/4
              for (const rk of rochas) {
                const t = rk.vida / rk.vidaMax;
                const esc = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
                desenharEstilhacoCel(ctx, rk.x, rk.y - rk.z, rk.tam * esc, rk.rot, palCel, {
                  pose: rk.pose,
                  alfa: t < 0.82 ? 1 : 1 - (t - 0.82) / 0.18,
                  corPrincipal: rk.pose % 2 === 0 ? palFogo.externo : '#4a1b16',
                  corSombra: '#1a0a0d'
                });
              }
            }

            desenharGotasFogo(ctx, gotas, false);
            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: Oclusão frontal — anel de forja frontal + nuvens vulcânicas frontais + anel de fogo frontal
          oclusaoFrontal: () => {
            if (p < 0.34) {
              const fc = p < 0.16 ? p / 0.16 : Math.max(0, 1 - (p - 0.16) / 0.18);
              desenharAnelDeFogoContinuo(
                ctx,
                ox + ux * 14,
                oy + uy * 14,
                26 * easeOutCubic(limitar(p / 0.18, 0, 1)),
                palFogo,
                {
                  escalaY: 0.36,
                  rotacao: ang + Math.PI / 2,
                  alturaChama: 16,
                  metade: 'frente',
                  tempoSeg: tSeg,
                  alfa: fc,
                  cfg: cfgFogo
                }
              );
            }

            if (p < 0.46) return;

            for (const n of nuvensImp) {
              if (!n.frente) continue;
              const d = 78 * n.distF * lerp(0.46, 1.14, easeOutCubic(limitar(pd * 1.38, 0, 1)));
              desenharNuvemCel(
                ctx,
                tx + Math.cos(n.ang) * d,
                ty + Math.sin(n.ang) * d * escalaY + 4 - pd * 12,
                n.raio * lerp(0.68, 1.24, exp),
                palCel,
                {
                  pose: n.pose + Math.floor(flip.quadro / 3),
                  rotacao: n.ang,
                  luzX: tx,
                  luzY: ty,
                  forcaRim: Math.max(0, 1 - pd * 1.08),
                  alfa: alfaImp * 0.94,
                  erosao: erosaoFumaca,
                  cfgCel
                }
              );
            }

            if (pd < 0.7) {
              const po = pd / 0.7;
              desenharAnelDeFogoContinuo(ctx, tx, ty + 6, lerp(24, 98, easeOutCubic(po)), palFogo, {
                escalaY,
                alturaChama: lerp(24, 11, po),
                metade: 'frente',
                tempoSeg: tSeg,
                erosao: Math.max(0, (po - 0.36) / 0.64),
                alfa: Math.max(0, 1 - po * 0.83),
                cfg: cfgFogo
              });
            }

            if (cfgCel.camadasExtras && pd > 0.15 && pd < 0.85) {
              const pv = (pd - 0.15) / 0.7;
              const av = Math.sin(pv * Math.PI);
              for (const lado of [-1, 1]) {
                desenharVolutaCel(
                  ctx,
                  tx + lado * lerp(34, 82, easeOutCubic(pv)),
                  ty + 6 - pv * 14,
                  lerp(16, 25, pv) * (1 - pv * 0.4),
                  lado > 0 ? -0.35 : Math.PI + 0.35,
                  palCel.fumacaEscura,
                  palCel.fumacaLuz,
                  { pose: flip.pose(3, lado > 0 ? 0 : 1), espelhar: lado < 0, alfa: av * 0.9 }
                );
              }
            }
          },

          // CAMADA 3: Topo 'lighter' — brilho suave pré-renderizado + fagulhas de fluxo
          topoLighter: () => {
            if (emVoo) {
              desenharBrilhoFogoSuave(ctx, px, py - altVoo, 36, 28, 0.64, palFogo, cfgFogo, ang);
            }
            if (p >= 0.46 && pd < 0.64) {
              const fB = pd < 0.12 ? 1 : Math.pow(1 - (pd - 0.12) / 0.52, 1.4);
              desenharBrilhoFogoSuave(
                ctx,
                tx,
                ty - 6,
                lerp(46, 92, exp),
                lerp(38, 76, exp),
                fB * 0.72,
                palFogo,
                cfgFogo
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
