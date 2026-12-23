<script lang="ts">
  import { onMount } from 'svelte';
  import { PALETAS_CEL, type QualidadeAnimacao } from '../elementos';
  import {
    atualizarFragmentosCel,
    cadenciaFlipbook,
    desenharBaseContatoChao,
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
    PALETA_FOGO_PADRAO,
    type ParticulaFogo
  } from '../formas-fogo';
  import { easeOutCubic, iniciarLoopCanvas, lerp, limitar, type Ponto } from '../motor-canvas';

  interface Props {
    /** Ponto de origem do conjurador (opcional; se omitido, detona direto em x, y). */
    de?: Ponto;
    /** Ponto de detonação (alternativa a x/y). */
    para?: Ponto;
    /** Coordenada X da detonação (se `para` não for passado). */
    x?: number;
    /** Coordenada Y da detonação (se `para` não for passado). */
    y?: number;
    /** Raio da esfera de fogo em pixels (padrão: 96). */
    raio?: number;
    /** Qualidade gráfica ('alta' | 'media' | 'baixa'). */
    qualidade?: QualidadeAnimacao;
    /** Se false (ou prefers-reduced-motion), pula a animação e encerra direto. */
    animar?: boolean;
    /** Callback chamado uma única vez ao concluir. */
    onfim?: () => void;
  }

  let {
    de = undefined,
    para = undefined,
    x = 0,
    y = 0,
    raio = 96,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const alvo = $derived<Ponto>(para ?? { x, y });
  const origem = $derived<Ponto>(de ?? { x: alvo.x - 120, y: alvo.y + 40 });
  const margem = $derived(raio + 92);

  const caixa = $derived.by(() => {
    const minX = Math.min(origem.x, alvo.x) - margem;
    const minY = Math.min(origem.y, alvo.y) - margem;
    const maxX = Math.max(origem.x, alvo.x) + margem;
    const maxY = Math.max(origem.y, alvo.y) + margem;
    return { x: minX, y: minY, w: Math.max(240, maxX - minX), h: Math.max(240, maxY - minY) };
  });

  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  /** Círculo arcano cel-shaded de evocação ígnea (perspectiva 3/4, anéis contra-rotativos, runas e erosão em lascas). */
  function desenharCirculoBolaDeFogoCel(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    raioBase: number,
    tempoSeg: number,
    alfa: number,
    erosao: number,
    metade: 'tras' | 'frente',
    palFogo: typeof PALETA_FOGO_PADRAO,
    qualNivel: QualidadeAnimacao
  ): void {
    const er = limitar(erosao, 0, 1);
    if (raioBase <= 3 || alfa <= 0.01 || er >= 0.98) return;
    const escalaY = 0.56;
    const aIni = metade === 'tras' ? Math.PI : 0;
    const aFim = metade === 'frente' ? Math.PI : Math.PI * 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = limitar(alfa, 0, 1);

    // Arco fatiado em perspectiva 3/4 (contorno escuro + 2 tons de fogo, erodindo em lascas)
    const desenharAroFatiado = (r: number, esp: number, rot: number, corMeio: string, corClaro: string, pedacos: number) => {
      const passo = (aFim - aIni) / pedacos;
      const gap = er <= 0.08 ? 0 : passo * limitar((er - 0.08) * 0.85, 0.06, 0.78);
      for (let k = 0; k < pedacos; k++) {
        const t0 = aIni + k * passo + gap * 0.5;
        const t1 = aIni + (k + 1) * passo - gap * 0.5;
        if (t1 - t0 <= 0.05) continue;
        const n = 10;
        const trazarFita = (w: number, offR = 0) => {
          ctx.beginPath();
          for (let i = 0; i <= n; i++) {
            const f = i / n;
            const a = lerp(t0, t1, f);
            const prof = 0.65 + 0.5 * ((Math.sin(a) + 1) * 0.5);
            const ponta = er > 0.08 ? Math.sin(f * Math.PI) : 1;
            const rr = r + offR + w * 0.5 * prof * (0.3 + 0.7 * ponta);
            const x = Math.cos(a) * rr;
            const y = Math.sin(a) * rr * escalaY;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          for (let i = n; i >= 0; i--) {
            const f = i / n;
            const a = lerp(t0, t1, f);
            const prof = 0.65 + 0.5 * ((Math.sin(a) + 1) * 0.5);
            const ponta = er > 0.08 ? Math.sin(f * Math.PI) : 1;
            const rr = Math.max(1, r + offR - w * 0.5 * prof * (0.3 + 0.7 * ponta));
            ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * escalaY);
          }
          ctx.closePath();
          ctx.fill();
        };
        const espEf = esp * (1 - er * 0.45);
        ctx.fillStyle = palFogo.borda;
        trazarFita(espEf + 3.2);
        ctx.fillStyle = corMeio;
        trazarFita(espEf);
        ctx.fillStyle = corClaro;
        trazarFita(Math.max(1.1, espEf * 0.36), -espEf * 0.14);

        // Lascas se desprendendo nas pontas durante a erosão
        if (er > 0.18 && qualNivel !== 'baixa') {
          const aL = (t0 + t1) * 0.5 + rot * 0.05;
          const rL = r + er * 14;
          const lx = Math.cos(aL) * rL;
          const ly = Math.sin(aL) * rL * escalaY - er * 10;
          ctx.fillStyle = palFogo.borda;
          ctx.beginPath();
          ctx.moveTo(lx, ly - 3.5 * (1 - er));
          ctx.lineTo(lx + 4 * (1 - er), ly);
          ctx.lineTo(lx, ly + 3.5 * (1 - er));
          ctx.lineTo(lx - 4 * (1 - er), ly);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = palFogo.destaque;
          ctx.fillRect(lx - 1.5 * (1 - er), ly - 1.5 * (1 - er), 3 * (1 - er), 3 * (1 - er));
        }
      }
    };

    // Anel externo girando horário e anel interno contra-rotativo
    desenharAroFatiado(raioBase, 5.6, tempoSeg * 3.2, palFogo.externo, palFogo.destaque, 3);
    desenharAroFatiado(raioBase * 0.74, 3.6, -tempoSeg * 4.4, palFogo.medio, palFogo.miolo, 3);

    // Plano interior (hexagrama + marcas radiais + 6 runas cel-shaded) desenhado na metade traseira
    if (metade === 'tras' && er < 0.85) {
      ctx.save();
      ctx.scale(1, escalaY);
      ctx.globalAlpha = limitar(alfa * (1 - er * 0.9), 0, 1);

      // Hexagrama girando no sentido horário
      ctx.save();
      ctx.rotate(tempoSeg * 3.1);
      const rHex = raioBase * 0.72;
      const trazarHex = () => {
        for (let g = 0; g < 2; g++) {
          ctx.beginPath();
          for (let i = 0; i < 3; i++) {
            const a = (i * Math.PI * 2) / 3 + (g * Math.PI) / 3;
            const px = Math.cos(a) * rHex;
            const py = Math.sin(a) * rHex;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
      };
      ctx.lineJoin = 'round';
      ctx.strokeStyle = palFogo.borda;
      ctx.lineWidth = 4.6;
      trazarHex();
      ctx.strokeStyle = palFogo.medio;
      ctx.lineWidth = 2.4;
      trazarHex();
      ctx.strokeStyle = palFogo.miolo;
      ctx.lineWidth = 1.0;
      trazarHex();
      ctx.restore();

      // Coroa de 6 glifos/runas cel-shaded girando no sentido oposto
      const qtdRunas = qualNivel === 'baixa' ? 4 : 6;
      ctx.save();
      ctx.rotate(-tempoSeg * 2.4);
      const rRuna = raioBase * 0.87;
      const tamR = Math.max(3.4, raioBase * 0.12);
      for (let i = 0; i < qtdRunas; i++) {
        const a = (i * Math.PI * 2) / qtdRunas;
        ctx.save();
        ctx.translate(Math.cos(a) * rRuna, Math.sin(a) * rRuna);
        ctx.rotate(a + Math.PI / 2);
        const trazarGlifo = () => {
          ctx.beginPath();
          if (i % 3 === 0) {
            ctx.moveTo(0, -tamR);
            ctx.lineTo(tamR * 0.65, 0);
            ctx.lineTo(0, tamR);
            ctx.lineTo(-tamR * 0.65, 0);
            ctx.closePath();
          } else if (i % 3 === 1) {
            ctx.moveTo(-tamR * 0.7, tamR * 0.6);
            ctx.lineTo(0, -tamR);
            ctx.lineTo(tamR * 0.7, tamR * 0.6);
            ctx.moveTo(-tamR * 0.45, 0);
            ctx.lineTo(tamR * 0.45, 0);
          } else {
            ctx.moveTo(0, -tamR);
            ctx.lineTo(0, tamR);
            ctx.moveTo(-tamR * 0.65, -tamR * 0.35);
            ctx.lineTo(tamR * 0.65, tamR * 0.35);
          }
          ctx.stroke();
        };
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = palFogo.borda;
        ctx.lineWidth = 3.2;
        trazarGlifo();
        ctx.strokeStyle = palFogo.destaque;
        ctx.lineWidth = 1.5;
        trazarGlifo();
        ctx.restore();
      }
      ctx.restore();

      ctx.restore();
    }

    ctx.restore();
  }

  onMount(() => {
    const palCel = PALETAS_CEL.fogo;
    const palFogo = PALETA_FOGO_PADRAO;
    const cfgCel = obterConfigCel(qualidade);
    const cfgFogo = obterConfigFogo(qualidade);
    const ox = origem.x - caixa.x;
    const oy = origem.y - caixa.y;
    const tx = alvo.x - caixa.x;
    const ty = alvo.y - caixa.y;
    const ang = Math.atan2(ty - oy, tx - ox);
    const ux = Math.cos(ang);
    const uy = Math.sin(ang);

    const fragmentos: FragmentoCel[] = [];
    const gotas: ParticulaFogo[] = [];

    // Nuvens estruturais de fumaça 3 tons ao redor da explosão (trás/frente)
    const qtdNuvens = cfgCel.nivel === 'baixa' ? 6 : cfgCel.nivel === 'media' ? 9 : 11;
    const nuvensAnel = Array.from({ length: qtdNuvens }, (_, i) => {
      const a = (i * Math.PI * 2) / qtdNuvens + (i % 2 === 0 ? 0.14 : -0.1);
      return {
        ang: a,
        frente: Math.sin(a) >= 0.08,
        distFator: lerp(0.72, 1.04, (i * 0.37) % 1),
        raioBase: raio * lerp(0.21, 0.31, (i * 0.61) % 1),
        pose: i % 4,
        rot: a * 0.5
      };
    });

    let detonou = false;
    let erodiu = false;
    let acumVoo = 0;

    return iniciarLoopCanvas({
      canvas,
      largura: caixa.w,
      altura: caixa.h,
      duracaoMs: 1350,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt }) => {
        const tSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarFragmentosCel(fragmentos, dt);
        atualizarGotasFogo(gotas, dt);

        // Posição fluida a 60 fps da esfera em voo (arco 3/4 sobre o mapa)
        const emVoo = p >= 0.13 && p <= 0.41;
        const tv = limitar((p - 0.13) / 0.27, 0, 1);
        const chaoX = lerp(ox, tx, tv);
        const chaoY = lerp(oy, ty, tv);
        const altArco = Math.sin(tv * Math.PI) * 26;
        const projX = chaoX;
        const projY = chaoY - altArco;
        const angVoo = Math.atan2(
          ty - oy - Math.cos(tv * Math.PI) * Math.PI * 26,
          tx - ox
        );

        if (emVoo) {
          acumVoo += dt;
          if (acumVoo > (cfgFogo.nivel === 'baixa' ? 0.075 : 0.036)) {
            acumVoo = 0;
            emitirGotasFogo(gotas, projX - ux * 16, projY - uy * 16, 1, palFogo, {
              velMin: 26,
              velMax: 78,
              angMin: ang + Math.PI - 0.5,
              angMax: ang + Math.PI + 0.5,
              largMin: 3,
              largMax: 5.5,
              compMin: 9,
              compMax: 16,
              vidaMin: 0.18,
              vidaMax: 0.32,
              ay: -32,
              tipo: 'gota',
              aditivo: false
            });
            if (cfgCel.camadasExtras) {
              emitirFragmentosErosao(fragmentos, projX - ux * 20, projY - uy * 20, 1, 'nuvem-cel', palCel, {
                velMin: 12,
                velMax: 36,
                angMin: ang + Math.PI - 0.45,
                angMax: ang + Math.PI + 0.45,
                tamMin: 6,
                tamMax: 11,
                vidaMin: 0.22,
                vidaMax: 0.38,
                luzX: projX,
                luzY: projY,
                aditivo: false
              });
              emitirGotasFogo(gotas, projX, projY, 1, palFogo, {
                velMin: 38,
                velMax: 98,
                angMin: ang + Math.PI - 0.6,
                angMax: ang + Math.PI + 0.6,
                largMin: 1.8,
                largMax: 3.2,
                compMin: 8,
                compMax: 14,
                vidaMin: 0.15,
                vidaMax: 0.28,
                tipo: 'fagulha-fluxo',
                aditivo: true
              });
            }
          }
        }

        // Eventos da detonação (poucas gotas/lascas se desprendendo nas bordas)
        const pd = limitar((p - 0.39) / 0.61, 0, 1);
        if (p >= 0.39 && !detonou) {
          detonou = true;
          emitirGotasFogo(gotas, tx, ty - 6, escalarQtdFogo(8, cfgFogo, 3), palFogo, {
            velMin: 95,
            velMax: 245,
            raioSpawn: raio * 0.55,
            largMin: 4.5,
            largMax: 8.5,
            compMin: 12,
            compMax: 24,
            vidaMin: 0.26,
            vidaMax: 0.52,
            ay: -88,
            atrito: 0.93,
            tipo: 'gota',
            aditivo: false
          });
          emitirGotasFogo(gotas, tx, ty - 6, escalarQtdFogo(10, cfgFogo, 3), palFogo, {
            velMin: 100,
            velMax: 290,
            raioSpawn: raio * 0.4,
            largMin: 2,
            largMax: 4,
            compMin: 9,
            compMax: 19,
            vidaMin: 0.24,
            vidaMax: 0.58,
            ay: -70,
            atrito: 0.93,
            tipo: 'fagulha-fluxo',
            aditivo: true
          });
        }
        if (p >= 0.66 && !erodiu) {
          erodiu = true;
          emitirGotasFogo(gotas, tx, ty - raio * 0.2, escalarQtdFogo(6, cfgFogo, 2), palFogo, {
            velMin: 30,
            velMax: 105,
            angMin: -Math.PI * 0.9,
            angMax: -Math.PI * 0.1,
            raioSpawn: raio * 0.68,
            largMin: 4,
            largMax: 7.5,
            compMin: 10,
            compMax: 20,
            vidaMin: 0.24,
            vidaMax: 0.46,
            ay: -105,
            atrito: 0.94,
            tipo: 'gota',
            aditivo: false
          });
          if (cfgCel.camadasExtras) {
            emitirFragmentosErosao(fragmentos, tx, ty, escalarQtdCel(6, cfgCel, 2), 'voluta-cel', palCel, {
              velMin: 35,
              velMax: 105,
              raioSpawn: raio * 0.58,
              tamMin: 9,
              tamMax: 17,
              vidaMin: 0.3,
              vidaMax: 0.52,
              ay: -45,
              atrito: 0.94,
              aditivo: false
            });
          }
        }

        const exp = easeOutCubic(limitar(pd / 0.28, 0, 1));
        const erosaoChama = limitar((pd - 0.38) / 0.58, 0, 1);
        const erosaoFumaca = limitar((pd - 0.52) / 0.48, 0, 1);
        const alfaDet = pd < 0.07 ? pd / 0.07 : pd < 0.78 ? 1 : Math.max(0, 1 - (pd - 0.78) / 0.22);

        executarPipelineCel(ctx, {
          // CAMADA 1: Base no chão 3/4 + metade traseira do anel de fogo + fumaça traseira
          fundoEscuro: () => {
            if (p < 0.28) {
              const pc = limitar(p / 0.14, 0, 1);
              const fc = p < 0.14 ? pc : Math.max(0, 1 - (p - 0.14) / 0.14);
              const erSelo = p < 0.14 ? 0 : limitar((p - 0.14) / 0.14, 0, 1);
              const rSelo = lerp(10, 38, easeOutCubic(pc));
              desenharBaseContatoChao(ctx, ox, oy + 6, rSelo * 1.06, {
                escalaY: 0.56,
                corSombra: palFogo.borda,
                corBorda: palFogo.externo,
                alfa: fc * 0.72
              });
              desenharCirculoBolaDeFogoCel(ctx, ox, oy + 6, rSelo, tSeg, fc * 0.96, erSelo, 'tras', palFogo, qualidade);
            }

            if (emVoo) {
              desenharBaseContatoChao(ctx, chaoX, chaoY + 8, lerp(16, 24, 1 - altArco / 30), {
                escalaY: 0.54,
                corSombra: palCel.fumacaEscura,
                alfa: 0.5
              });
            }

            if (p >= 0.39) {
              desenharBaseContatoChao(ctx, tx, ty + 6, raio * 1.06 * exp, {
                escalaY: 0.58,
                corSombra: palCel.fumacaEscura,
                corBorda: pd < 0.58 ? palFogo.borda : undefined,
                corNucleo: pd < 0.44 ? palFogo.externo : undefined,
                alfa: alfaDet * 0.86,
                rachaduras: cfgCel.nivel !== 'baixa',
                semente: 409
              });

              // Anel de fogo fino no chão em perspectiva 3/4 (metade traseira)
              if (pd < 0.7) {
                const po = pd / 0.7;
                desenharAnelDeFogoContinuo(ctx, tx, ty + 6, raio * lerp(0.45, 1.32, easeOutCubic(po)), palFogo, {
                  escalaY: 0.56,
                  alturaChama: raio * lerp(0.28, 0.14, po),
                  metade: 'tras',
                  tempoSeg: tSeg,
                  erosao: Math.max(0, (po - 0.36) / 0.64),
                  alfa: Math.max(0, 1 - po * 0.85),
                  cfg: cfgFogo
                });
              }

              // Nuvens de fumaça traseiras em 3 tons com rim laranja
              for (const n of nuvensAnel) {
                if (n.frente) continue;
                const d = raio * n.distFator * lerp(0.44, 1.15, easeOutCubic(limitar(pd * 1.32, 0, 1)));
                const nx = tx + Math.cos(n.ang) * d;
                const ny = ty + Math.sin(n.ang) * d * 0.58 - pd * raio * 0.24;
                desenharNuvemCel(ctx, nx, ny, n.raioBase * lerp(0.65, 1.24, exp), palCel, {
                  pose: n.pose + Math.floor(flip.quadro / 3),
                  rotacao: n.rot,
                  luzX: tx,
                  luzY: ty - raio * 0.1,
                  forcaRim: Math.max(0, 1 - pd * 1.1),
                  alfa: alfaDet * 0.94,
                  erosao: erosaoFumaca,
                  cfgCel
                });
              }
            }
          },

          // CAMADA 2: Corpo de fogo em SILHUETA ÚNICA (ignição → bola+cauda unificada → grande explosão única)
          corpoCel: () => {
            // Fase 1: Uma chama orgânica viva nascendo na mão do conjurador
            if (p < 0.16) {
              const pc = limitar(p / 0.11, 0, 1);
              const fc = p < 0.11 ? pc : Math.max(0, 1 - (p - 0.11) / 0.05);
              desenharChamaOrganica(ctx, ox, oy + 4, 28 * easeOutCubic(pc), 46 * easeOutCubic(pc), palFogo, {
                angulo: ang * 0.25 - Math.PI / 2,
                tempoSeg: tSeg * 1.3,
                semente: 1.2,
                alfa: fc,
                gotas: 2,
                cfg: cfgFogo
              });
            }

            // Fase 2: UMA única bola de fogo com cauda sinuosa integrada (sem rastro sobreposto)
            if (emVoo) {
              desenharBolaDeFogoContinua(ctx, projX, projY, 19, palFogo, {
                angulo: angVoo,
                comprimentoCauda: 102,
                tempoSeg: tSeg,
                cfg: cfgFogo
              });
            }

            // Fase 3 & 4: UMA grande explosão de fogo unificada (coroa integrada, zero mini-chamas empilhadas!)
            if (p >= 0.39 && erosaoChama < 0.97) {
              desenharExplosaoFogoContinua(ctx, tx, ty + 6, raio * 1.18, palFogo, {
                tempoSeg: tSeg,
                expansao: exp,
                erosao: erosaoChama,
                alfa: alfaDet,
                escalaY: 0.72,
                alturaCoroa: 1.32,
                gotas: 3,
                cfg: cfgFogo
              });
            }

            desenharGotasFogo(ctx, gotas, false);
            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: Oclusão frontal (frente do círculo arcano + nuvens de fumaça 3 tons + metade frontal do anel de fogo)
          oclusaoFrontal: () => {
            if (p < 0.28) {
              const pc = limitar(p / 0.14, 0, 1);
              const fc = p < 0.14 ? pc : Math.max(0, 1 - (p - 0.14) / 0.14);
              const erSelo = p < 0.14 ? 0 : limitar((p - 0.14) / 0.14, 0, 1);
              const rSelo = lerp(10, 38, easeOutCubic(pc));
              desenharCirculoBolaDeFogoCel(ctx, ox, oy + 6, rSelo, tSeg, fc, erSelo, 'frente', palFogo, qualidade);
            }
            if (p < 0.39) return;

            for (const n of nuvensAnel) {
              if (!n.frente) continue;
              const d = raio * n.distFator * lerp(0.46, 1.16, easeOutCubic(limitar(pd * 1.3, 0, 1)));
              const nx = tx + Math.cos(n.ang) * d;
              const ny = ty + Math.sin(n.ang) * d * 0.58 + 5 - pd * raio * 0.14;
              desenharNuvemCel(ctx, nx, ny, n.raioBase * lerp(0.68, 1.24, exp), palCel, {
                pose: n.pose + Math.floor(flip.quadro / 3),
                rotacao: n.rot,
                luzX: tx,
                luzY: ty - raio * 0.14,
                forcaRim: Math.max(0, 1 - pd * 1.08),
                alfa: alfaDet * 0.94,
                erosao: erosaoFumaca,
                cfgCel
              });
            }

            // Metade frontal do anel fino no chão (oclusão 3/4 sem brigar com a massa principal)
            if (pd < 0.7) {
              const po = pd / 0.7;
              desenharAnelDeFogoContinuo(ctx, tx, ty + 6, raio * lerp(0.45, 1.32, easeOutCubic(po)), palFogo, {
                escalaY: 0.56,
                alturaChama: raio * lerp(0.3, 0.14, po),
                metade: 'frente',
                tempoSeg: tSeg,
                erosao: Math.max(0, (po - 0.36) / 0.64),
                alfa: Math.max(0, 1 - po * 0.82),
                cfg: cfgFogo
              });
            }

            // Volutas quentes saindo dos flancos (média/alta)
            if (cfgCel.camadasExtras && pd > 0.16 && pd < 0.85) {
              const pv = (pd - 0.16) / 0.69;
              const av = Math.sin(pv * Math.PI);
              for (const lado of [-1, 1]) {
                desenharVolutaCel(
                  ctx,
                  tx + lado * raio * lerp(0.55, 1.18, easeOutCubic(pv)),
                  ty + 6 - pv * 18,
                  raio * lerp(0.22, 0.34, pv) * (1 - pv * 0.4),
                  lado > 0 ? -0.35 : Math.PI + 0.35,
                  palCel.fumacaEscura,
                  palCel.fumacaLuz,
                  { pose: flip.pose(3, lado > 0 ? 0 : 1), espelhar: lado < 0, alfa: av * 0.9 }
                );
              }
            }
          },

          // CAMADA 3: Topo 'lighter' — brilho suave pré-renderizado no núcleo + fagulhas de fluxo
          topoLighter: () => {
            if (emVoo) {
              desenharBrilhoFogoSuave(ctx, projX, projY, 38, 32, 0.68, palFogo, cfgFogo, angVoo);
            }
            if (p >= 0.39 && pd < 0.66) {
              const fNuc = pd < 0.12 ? 1 : Math.pow(1 - (pd - 0.12) / 0.54, 1.4);
              desenharBrilhoFogoSuave(
                ctx,
                tx,
                ty - raio * 0.12,
                raio * lerp(0.82, 1.38, exp),
                raio * lerp(0.72, 1.18, exp),
                fNuc * 0.72,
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
