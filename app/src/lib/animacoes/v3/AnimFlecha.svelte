<script lang="ts">
  import { onMount } from 'svelte';
  import { PALETAS_CEL, type PaletaCel4, type QualidadeAnimacao } from '../elementos';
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
  import {
    easeOutCubic,
    iniciarLoopCanvas,
    lerp,
    limitar,
    resolverCorCss,
    type Ponto
  } from '../motor-canvas';

  export type TipoProjetilFisico = 'flecha' | 'virote' | 'arremesso';

  interface Props {
    /** Ponto de origem do disparo em pixels. */
    de: Ponto;
    /** Ponto alvo do disparo em pixels. */
    para: Ponto;
    /** Estilo visual do projétil físico: 'flecha', 'virote' ou 'arremesso'. */
    tipo?: TipoProjetilFisico;
    /** Cor principal das penas/detalhe (padrão realista carmesim-couro se omitido). */
    cor?: string;
    /** Tamanho/escala base do projétil em pixels (padrão: 40). */
    tamanho?: number;
    /** Velocidade de voo em pixels por segundo (padrão: 1050). */
    velocidade?: number;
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
    tipo = 'flecha',
    cor = '#b8432e',
    tamanho = 40,
    velocidade = 1050,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const margem = 84;
  const caixa = $derived.by(() => {
    const minX = Math.min(de.x, para.x) - margem;
    const minY = Math.min(de.y, para.y) - margem;
    const maxX = Math.max(de.x, para.x) + margem;
    const maxY = Math.max(de.y, para.y) + margem;
    return { x: minX, y: minY, w: Math.max(140, maxX - minX), h: Math.max(140, maxY - minY) };
  });

  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  /**
   * Desenha o projétil físico com textura realista (madeira com veios, penas, aço forjado)
   * e contorno de tinta nítido para leitura imediata em mapas escuros e claros.
   */
  function desenharObjetoFisicoCel(
    ctx: CanvasRenderingContext2D,
    tipoProj: TipoProjetilFisico,
    escala: number,
    corPena: string,
    anguloGiro: number
  ): void {
    ctx.save();
    ctx.scale(escala, escala);

    if (tipoProj === 'flecha') {
      // Silhueta de contorno cel (garante leitura no mapa claro e escuro)
      ctx.fillStyle = '#1b1410';
      ctx.fillRect(-45.5, -2.9, 56, 5.8);
      ctx.beginPath();
      ctx.moveTo(5, -6.2);
      ctx.lineTo(26, 0);
      ctx.lineTo(5, 6.2);
      ctx.closePath();
      ctx.fill();

      // Empenas realistas com contorno escuro e barbas de pena
      for (const sinal of [-1, 1]) {
        ctx.fillStyle = '#1b1410';
        ctx.beginPath();
        ctx.moveTo(-25, sinal * 0.8);
        ctx.lineTo(-42.5, sinal * 9.0);
        ctx.lineTo(-47.5, sinal * 5.8);
        ctx.lineTo(-43, sinal * 0.8);
        ctx.closePath();
        ctx.fill();

        const gp = ctx.createLinearGradient(-44, 0, -25, sinal * 8);
        gp.addColorStop(0, '#f3ecde');
        gp.addColorStop(0.5, corPena);
        gp.addColorStop(1, '#5a2318');
        ctx.fillStyle = gp;
        ctx.beginPath();
        ctx.moveTo(-26.5, sinal * 1.4);
        ctx.lineTo(-42, sinal * 7.6);
        ctx.lineTo(-45.8, sinal * 5.2);
        ctx.lineTo(-42.2, sinal * 1.4);
        ctx.closePath();
        ctx.fill();

        // Barbas da pena
        ctx.strokeStyle = 'rgba(26,18,12,0.48)';
        ctx.lineWidth = 0.85;
        for (let k = 0; k < 4; k++) {
          const bx = -29.5 - k * 3.4;
          ctx.beginPath();
          ctx.moveTo(bx, sinal * 1.6);
          ctx.lineTo(bx - 3.4, sinal * 6.4);
          ctx.stroke();
        }
      }

      // Haste de madeira com luz superior, meio-tom e veios
      const gMad = ctx.createLinearGradient(-44, -2, -44, 2);
      gMad.addColorStop(0, '#deb480');
      gMad.addColorStop(0.48, '#a06c3a');
      gMad.addColorStop(1, '#5c381b');
      ctx.fillStyle = gMad;
      ctx.fillRect(-44, -1.7, 54, 3.4);

      ctx.strokeStyle = 'rgba(62,34,14,0.45)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(-36, -0.4);
      ctx.lineTo(-6, -0.4);
      ctx.moveTo(-22, 0.7);
      ctx.lineTo(4, 0.7);
      ctx.stroke();

      // Amarração de linho/couro
      ctx.fillStyle = '#331d11';
      ctx.fillRect(-27.5, -2.3, 3.0, 4.6);
      ctx.fillRect(5.5, -2.4, 3.4, 4.8);

      // Ponta metálica forjada com duas faces (clara e sombra)
      ctx.fillStyle = '#edf3f8';
      ctx.beginPath();
      ctx.moveTo(6.5, -4.8);
      ctx.lineTo(24.2, 0);
      ctx.lineTo(9.2, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#556170';
      ctx.beginPath();
      ctx.moveTo(6.5, 4.8);
      ctx.lineTo(24.2, 0);
      ctx.lineTo(9.2, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(9, -3.2);
      ctx.lineTo(21, -0.3);
      ctx.lineTo(10.5, -0.6);
      ctx.closePath();
      ctx.fill();
    } else if (tipoProj === 'virote') {
      // Virote de besta: mais curto, grosso e robusto
      ctx.fillStyle = '#181310';
      ctx.fillRect(-29.5, -4.0, 36.5, 8.0);
      ctx.beginPath();
      ctx.moveTo(4, -7.4);
      ctx.lineTo(25, 0);
      ctx.lineTo(4, 7.4);
      ctx.closePath();
      ctx.fill();

      // Aletas curtas e grossas
      for (const sinal of [-1, 1]) {
        ctx.fillStyle = '#181310';
        ctx.beginPath();
        ctx.moveTo(-13, sinal * 1.8);
        ctx.lineTo(-27.5, sinal * 8.2);
        ctx.lineTo(-30.5, sinal * 4.8);
        ctx.lineTo(-25.5, sinal * 1.8);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = corPena;
        ctx.beginPath();
        ctx.moveTo(-14.5, sinal * 2.2);
        ctx.lineTo(-26.8, sinal * 6.8);
        ctx.lineTo(-28.8, sinal * 4.6);
        ctx.lineTo(-24.8, sinal * 2.2);
        ctx.closePath();
        ctx.fill();
      }

      // Haste grossa de madeira escura com brilho superior
      const gMad = ctx.createLinearGradient(-28, -2.8, -28, 2.8);
      gMad.addColorStop(0, '#c2905a');
      gMad.addColorStop(0.5, '#7e5026');
      gMad.addColorStop(1, '#3d230f');
      ctx.fillStyle = gMad;
      ctx.fillRect(-28, -2.7, 34, 5.4);

      // Colar metálico reforçado
      ctx.fillStyle = '#73808d';
      ctx.fillRect(2.5, -3.5, 4.8, 7.0);
      ctx.fillStyle = '#c9d4de';
      ctx.fillRect(2.8, -3.1, 4.2, 2.0);

      // Ponta piramidal pesada de aço
      ctx.fillStyle = '#ebf1f7';
      ctx.beginPath();
      ctx.moveTo(5.5, -5.8);
      ctx.lineTo(23.2, 0);
      ctx.lineTo(7.5, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#47525e';
      ctx.beginPath();
      ctx.moveTo(5.5, 5.8);
      ctx.lineTo(23.2, 0);
      ctx.lineTo(7.5, 0);
      ctx.closePath();
      ctx.fill();
    } else {
      // Adaga de arremesso girando com rastro circular cel-shaded metálico
      ctx.save();
      ctx.strokeStyle = 'rgba(24,30,40,0.42)';
      ctx.lineWidth = 5.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 17, anguloGiro - 2.1, anguloGiro);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(232,242,255,0.72)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 17, anguloGiro - 2.0, anguloGiro);
      ctx.stroke();

      ctx.rotate(anguloGiro);

      // Contorno escuro da adaga
      ctx.fillStyle = '#17191f';
      ctx.beginPath();
      ctx.moveTo(-19, -3.5);
      ctx.lineTo(-6.5, -3.5);
      ctx.lineTo(-6.5, -8.0);
      ctx.lineTo(-1, -8.0);
      ctx.lineTo(-1, -5.2);
      ctx.lineTo(20.5, 0);
      ctx.lineTo(-1, 5.2);
      ctx.lineTo(-1, 8.0);
      ctx.lineTo(-6.5, 8.0);
      ctx.lineTo(-6.5, 3.5);
      ctx.lineTo(-19, 3.5);
      ctx.closePath();
      ctx.fill();

      // Pomo de latão
      ctx.fillStyle = '#c4a052';
      ctx.beginPath();
      ctx.arc(-16, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();

      // Cabo envolto em couro com ranhuras
      ctx.fillStyle = '#683b1d';
      ctx.fillRect(-14.5, -2.3, 10, 4.6);
      ctx.strokeStyle = '#2d160a';
      ctx.lineWidth = 1;
      for (let gx = -13; gx <= -6; gx += 2.5) {
        ctx.beginPath();
        ctx.moveTo(gx, -2.3);
        ctx.lineTo(gx + 1, 2.3);
        ctx.stroke();
      }

      // Guarda em latão/ferro
      ctx.fillStyle = '#d4b262';
      ctx.fillRect(-5.2, -6.6, 3.0, 13.2);
      ctx.fillStyle = '#7d6228';
      ctx.fillRect(-5.2, 1.5, 3.0, 5.1);

      // Lâmina de aço forjado em 2 tons + fio brilhante
      ctx.fillStyle = '#edf3f8';
      ctx.beginPath();
      ctx.moveTo(-2.2, -3.8);
      ctx.lineTo(18.6, 0);
      ctx.lineTo(-2.2, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#586573';
      ctx.beginPath();
      ctx.moveTo(-2.2, 3.8);
      ctx.lineTo(18.6, 0);
      ctx.lineTo(-2.2, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -2.8);
      ctx.lineTo(16, -0.2);
      ctx.lineTo(1, -0.7);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    ctx.restore();
  }

  onMount(() => {
    const corPena = resolverCorCss(cor, '#b8432e');
    const cfgCel = obterConfigCel(qualidade);
    const palImp: PaletaCel4 = {
      ...PALETAS_CEL.neutro,
      claro: '#f0d89a',
      medio: '#b89f78',
      escuro: '#241e18'
    };
    const escala = Math.max(0.55, tamanho / 40);
    const dx = para.x - de.x;
    const dy = para.y - de.y;
    const dist = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    const velSeg = velocidade > 0 ? velocidade : 1050;
    const durVoo = dist < 4 ? 0 : Math.round(limitar((dist / velSeg) * 1000, 210, 520));
    const durImpacto = 320;
    const durTotal = durVoo + durImpacto;

    const ox = de.x - caixa.x;
    const oy = de.y - caixa.y;
    const tx = para.x - caixa.x;
    const ty = para.y - caixa.y;
    const alturaArcoMax = Math.min(24, dist * 0.055);

    const fragmentos: FragmentoCel[] = [];
    let impactou = false;
    let acumTrilha = 0;

    return iniciarLoopCanvas({
      canvas,
      largura: caixa.w,
      altura: caixa.h,
      duracaoMs: durTotal,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, dt }) => {
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarFragmentosCel(fragmentos, dt);

        const emVoo = tempoMs <= durVoo;
        const tVoo = durVoo > 0 ? limitar(tempoMs / durVoo, 0, 1) : 1;
        const tImp = emVoo ? 0 : limitar((tempoMs - durVoo) / durImpacto, 0, 1);

        const chaoX = lerp(ox, tx, tVoo);
        const chaoY = lerp(oy, ty, tVoo);
        const altArco = Math.sin(tVoo * Math.PI) * alturaArcoMax;
        const px = chaoX;
        const py = chaoY - altArco;
        const inclinacaoArco =
          durVoo > 0 ? (Math.cos(tVoo * Math.PI) * alturaArcoMax * Math.PI) / Math.max(80, dist) : 0;
        const angVoo = ang - inclinacaoArco * (dx >= 0 ? 1 : -1);

        if (emVoo && durVoo > 0) {
          acumTrilha += dt;
          if (acumTrilha > (cfgCel.nivel === 'baixa' ? 0.065 : 0.026)) {
            acumTrilha = 0;
            emitirFragmentosErosao(
              fragmentos,
              px - Math.cos(angVoo) * 18 * escala,
              py - Math.sin(angVoo) * 18 * escala,
              1,
              'po-cel',
              palImp,
              {
                velMin: 14,
                velMax: 42,
                angMin: angVoo + Math.PI - 0.5,
                angMax: angVoo + Math.PI + 0.5,
                tamMin: 2.2 * escala,
                tamMax: 4.5 * escala,
                vidaMin: 0.14,
                vidaMax: 0.26,
                aditivo: false
              }
            );
          }
        } else if (!impactou) {
          impactou = true;
          emitirFragmentosErosao(fragmentos, tx, ty, escalarQtdCel(9, cfgCel, 3), 'fagulha-cel', palImp, {
            velMin: 100 * escala,
            velMax: 260 * escala,
            angMin: ang + Math.PI - 0.95,
            angMax: ang + Math.PI + 0.95,
            tamMin: 1.8 * escala,
            tamMax: 3.4 * escala,
            vidaMin: 0.14,
            vidaMax: 0.28,
            ay: 240,
            atrito: 0.91,
            corOverride: '#ffe094',
            aditivo: true
          });
          emitirFragmentosErosao(fragmentos, tx, ty, escalarQtdCel(6, cfgCel, 2), 'estilhaco-cel', palImp, {
            velMin: 80 * escala,
            velMax: 210 * escala,
            angMin: ang + Math.PI - 1.1,
            angMax: ang + Math.PI + 1.1,
            tamMin: 3.2 * escala,
            tamMax: 6.4 * escala,
            vidaMin: 0.18,
            vidaMax: 0.34,
            ay: 310,
            atrito: 0.93,
            corOverride: '#c7b89e',
            aditivo: false
          });
          emitirFragmentosErosao(fragmentos, tx, ty, escalarQtdCel(4, cfgCel, 2), 'nuvem-cel', palImp, {
            velMin: 35 * escala,
            velMax: 105 * escala,
            tamMin: 6 * escala,
            tamMax: 12 * escala,
            vidaMin: 0.2,
            vidaMax: 0.36,
            atrito: 0.9,
            luzX: tx,
            luzY: ty,
            aditivo: false
          });
        }

        executarPipelineCel(ctx, {
          // CAMADA 1: Sombra acompanhando o arco no chão + metade traseira do anel de impacto
          fundoEscuro: () => {
            if (emVoo && durVoo > 0) {
              desenharBaseContatoChao(
                ctx,
                chaoX,
                chaoY + 12 * escala,
                lerp(13, 20, 1 - altArco / Math.max(1, alturaArcoMax + 8)) * escala,
                {
                  escalaY: 0.42,
                  corSombra: '#1e1914',
                  alfa: 0.46
                }
              );
            } else {
              desenharBaseContatoChao(ctx, tx, ty + 8 * escala, 26 * escala * easeOutCubic(limitar(tImp * 2.6, 0, 1)), {
                escalaY: 0.56,
                corSombra: '#201a14',
                alfa: (1 - tImp) * 0.65
              });
              desenharAnelPerspectivaCel(ctx, tx, ty, lerp(8, 34, easeOutCubic(tImp)) * escala, {
                escalaY: 0.38,
                rotacao: ang + Math.PI / 2,
                espessura: lerp(6.5, 1.5, tImp) * escala,
                metade: 'tras',
                corExterna: '#241e18',
                corPrincipal: '#e8decb',
                corBrilho: '#ffffff',
                alfa: Math.max(0, 1 - tImp * 0.92),
                erosao: Math.max(0, (tImp - 0.32) / 0.68),
                pose: flip.quadro
              });
            }
          },

          // CAMADA 2a: Rastro leve de vento + objeto físico realista com textura + impacto
          corpoCel: () => {
            if (emVoo && durVoo > 0) {
              // Rastro leve cel-shaded seguindo o arco
              const rastroPts: Ponto[] = [];
              const tIni = Math.max(0, tVoo - (tipo === 'virote' ? 0.24 : 0.34));
              const sub = 7;
              for (let i = 0; i <= sub; i++) {
                const f = lerp(tIni, tVoo, i / sub);
                rastroPts.push({
                  x: lerp(ox, tx, f),
                  y: lerp(oy, ty, f) - Math.sin(f * Math.PI) * alturaArcoMax
                });
              }
              desenharFitaVariavelCel(ctx, rastroPts, {
                larguraMax: (tipo === 'virote' ? 5.2 : 4.2) * escala,
                perfil: (f) => Math.pow(f, 1.35),
                corCorpo: 'rgba(235, 229, 218, 0.58)',
                corContorno: 'rgba(42, 36, 30, 0.26)',
                alfa: 0.85
              });

              ctx.save();
              ctx.translate(px, py);
              ctx.rotate(angVoo);
              const giro = tipo === 'arremesso' ? tVoo * Math.PI * 2 * Math.max(2.6, dist / 90) : 0;
              desenharObjetoFisicoCel(ctx, tipo, escala, corPena, giro);
              ctx.restore();
            } else {
              // Estouro seco pontiagudo no ponto de impacto
              if (tImp < 0.42) {
                const pi = tImp / 0.42;
                desenharImpactoPontiagudoCel(ctx, tx, ty, lerp(14, 30, easeOutCubic(pi)) * escala, palImp, {
                  pose: flip.pose(4, 0),
                  rotacao: ang + Math.PI,
                  escalaX: 1.15,
                  escalaY: 0.78,
                  alfa: Math.max(0, 1 - pi * 1.05),
                  corExterna: '#241e18'
                });
              }

              // Vibração curta da flecha ou virote cravado antes de desaparecer
              if (tImp < 0.68 && tipo !== 'arremesso') {
                const fCrav = tImp / 0.68;
                const vib = Math.sin(fCrav * 58) * (1 - fCrav) * 0.13;
                ctx.save();
                ctx.globalAlpha = fCrav < 0.65 ? 1 : 1 - (fCrav - 0.65) / 0.35;
                ctx.translate(tx + Math.cos(ang) * 4 * escala, ty + Math.sin(ang) * 4 * escala);
                ctx.rotate(ang + vib);
                desenharObjetoFisicoCel(ctx, tipo, escala, corPena, 0);
                ctx.restore();
              }
            }

            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: Metade frontal do anel de choque
          oclusaoFrontal: () => {
            if (emVoo) return;
            desenharAnelPerspectivaCel(ctx, tx, ty, lerp(8, 34, easeOutCubic(tImp)) * escala, {
              escalaY: 0.38,
              rotacao: ang + Math.PI / 2,
              espessura: lerp(7.2, 1.6, tImp) * escala,
              metade: 'frente',
              corExterna: '#241e18',
              corPrincipal: '#f5efe2',
              corBrilho: '#ffffff',
              alfa: Math.max(0, 1 - tImp * 0.88),
              erosao: Math.max(0, (tImp - 0.32) / 0.68),
              pose: flip.quadro
            });
          },

          // CAMADA 3: Brilho metálico curto + faíscas
          topoLighter: () => {
            if (!emVoo && tImp < 0.34) {
              desenharSpriteBrilho(ctx, tx, ty, 24 * escala, '#ffe29c', (1 - tImp / 0.34) * 0.72, '#ffffff', cfgCel);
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
