<script lang="ts">
  import { onMount } from 'svelte';
  import {
    PALETAS_CEL,
    resolverElemento,
    type ElementoMagia,
    type PaletaCel4,
    type QualidadeAnimacao
  } from '../elementos';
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
    atualizarGotasFogo,
    criarPaletaFogo,
    desenharBolaDeFogoContinua,
    desenharBrilhoFogoSuave,
    desenharExplosaoFogoContinua,
    desenharGotasFogo,
    desenharRastroCometaFogo,
    emitirGotasFogo,
    escalarQtdFogo,
    obterConfigFogo,
    PALETA_FOGO_PADRAO,
    type PaletaFogoContinuo,
    type ParticulaFogo
  } from '../formas-fogo';
  import {
    criarRng,
    easeOutCubic,
    iniciarLoopCanvas,
    lerp,
    limitar,
    resolverCorCss,
    type Ponto
  } from '../motor-canvas';

  interface Props {
    /** Ponto de origem (conjurador) em pixels. */
    de: Ponto;
    /** Lista de 1 ou mais alvos em pixels (as setas são distribuídas entre eles). */
    alvos?: Ponto[];
    /** Atalho para alvo único caso não passe `alvos`. */
    para?: Ponto;
    /** Quantidade de setas disparadas na salva (padrão: 3). */
    quantidade?: number;
    /** Elemento mágico (define paleta e detalhe). Padrão: 'essencia'. */
    elemento?: ElementoMagia;
    /** Cor manual opcional (tem prioridade sobre o elemento). */
    cor?: string;
    /** Tamanho/escala base de cada seta em pixels (padrão: 28). */
    tamanho?: number;
    /** Qualidade gráfica ('alta' | 'media' | 'baixa'). */
    qualidade?: QualidadeAnimacao;
    /** Se false (ou prefers-reduced-motion), pula a animação e encerra direto. */
    animar?: boolean;
    /** Callback chamado uma única vez ao concluir todas as setas. */
    onfim?: () => void;
  }

  let {
    de,
    alvos = undefined,
    para = undefined,
    quantidade = 3,
    elemento = 'essencia',
    cor = undefined,
    tamanho = 28,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const listaAlvos = $derived.by<Ponto[]>(() => {
    if (alvos && alvos.length > 0) return alvos;
    if (para) return [para];
    return [{ x: de.x + 180, y: de.y }];
  });

  const margem = 96;
  const caixa = $derived.by(() => {
    const pts = [de, ...listaAlvos];
    const minX = Math.min(...pts.map((p) => p.x)) - margem;
    const minY = Math.min(...pts.map((p) => p.y)) - margem;
    const maxX = Math.max(...pts.map((p) => p.x)) + margem;
    const maxY = Math.max(...pts.map((p) => p.y)) + margem;
    return { x: minX, y: minY, w: Math.max(180, maxX - minX), h: Math.max(180, maxY - minY) };
  });

  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  function parseRgb(corStr: string): [number, number, number] | null {
    const c = corStr.trim();
    if (c.startsWith('#')) {
      let hex = c.slice(1);
      if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
      if (hex.length === 6) {
        const n = parseInt(hex, 16);
        if (!Number.isNaN(n)) return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      }
    }
    const m = c.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
    return null;
  }

  function resolverPaletasV3(
    el: ElementoMagia,
    corManual?: string
  ): { palCel: PaletaCel4; palFogo: PaletaFogoContinuo; ehFogo: boolean } {
    const corRes = corManual?.trim() ? resolverCorCss(corManual, '') : '';
    if (!corRes) {
      const palCel = PALETAS_CEL[el] ?? PALETAS_CEL.essencia;
      const ehFogo = el === 'fogo';
      return {
        palCel,
        palFogo: ehFogo ? PALETA_FOGO_PADRAO : criarPaletaFogo(palCel),
        ehFogo
      };
    }

    const rgb = parseRgb(corRes);
    if (!rgb) {
      const palCel = resolverElemento(el, corRes).cel;
      return { palCel, palFogo: criarPaletaFogo(palCel), ehFogo: el === 'fogo' };
    }

    const [r, g, b] = rgb;
    const toHex = (rr: number, gg: number, bb: number) =>
      `#${[rr, gg, bb]
        .map((v) => Math.round(limitar(v, 0, 255)).toString(16).padStart(2, '0'))
        .join('')}`;
    const mix = (r2: number, g2: number, b2: number, t: number) =>
      toHex(lerp(r, r2, t), lerp(g, g2, t), lerp(b, b2, t));

    const palCel: PaletaCel4 = {
      nucleo: mix(255, 255, 248, 0.85),
      claro: mix(255, 246, 200, 0.22),
      medio: toHex(r, g, b),
      escuro: mix(16, 12, 22, 0.72),
      fumacaEscura: mix(18, 16, 22, 0.84),
      fumacaMedia: mix(44, 40, 48, 0.65),
      fumacaLuz: mix(255, 245, 225, 0.38)
    };
    const ehQuente = r >= 190 && r - b >= 75 && g <= 185;
    const ehFogo = el === 'fogo' || ehQuente;
    const palFogo: PaletaFogoContinuo = {
      borda: mix(56, 12, 8, 0.65),
      externo: toHex(r, g, b),
      medio: mix(255, 165, 36, 0.42),
      destaque: mix(255, 232, 92, 0.68),
      miolo: '#fff9cf',
      brilho: toHex(r, g, b),
      fumacaEscura: palCel.fumacaEscura,
      fumacaMedia: palCel.fumacaMedia,
      fumacaLuz: palCel.fumacaLuz
    };
    return { palCel, palFogo, ehFogo };
  }

  onMount(() => {
    const { palCel, palFogo, ehFogo } = resolverPaletasV3(elemento, cor);
    const cfgCel = obterConfigCel(qualidade);
    const cfgFogo = obterConfigFogo(qualidade);
    const escala = Math.max(0.55, tamanho / 28);
    const qtdSetas = Math.max(1, Math.min(12, Math.round(quantidade)));
    const ox = de.x - caixa.x;
    const oy = de.y - caixa.y;

    const setas = Array.from({ length: qtdSetas }, (_, i) => {
      const alvo = listaAlvos[i % listaAlvos.length];
      const tx = alvo.x - caixa.x;
      const ty = alvo.y - caixa.y;
      const dx = tx - ox;
      const dy = ty - oy;
      const dist = Math.max(24, Math.hypot(dx, dy));
      const nx = -dy / dist;
      const ny = dx / dist;
      const sinal = i % 2 === 0 ? 1 : -1;
      const curv = sinal * Math.min(84, Math.max(28, dist * 0.25)) * (0.76 + (i % 3) * 0.22);
      const cpx = ox + dx * 0.48 + nx * curv;
      const cpy = oy + dy * 0.48 + ny * curv;
      const atraso = i * 75;
      const durVoo = Math.round(limitar(dist * 1.15, 270, 460));
      return { tx, ty, cpx, cpy, atraso, durVoo, impactou: false, acum: 0 };
    });

    const durImpacto = 310;
    const durTotal = Math.max(...setas.map((s) => s.atraso + s.durVoo)) + durImpacto;
    const fragmentos: FragmentoCel[] = [];
    const gotas: ParticulaFogo[] = [];

    const posBezier = (s: (typeof setas)[number], t: number): Ponto => {
      const u = 1 - t;
      return {
        x: u * u * ox + 2 * u * t * s.cpx + t * t * s.tx,
        y: u * u * oy + 2 * u * t * s.cpy + t * t * s.ty
      };
    };

    const desenharPontaCristalina = (
      ctx: CanvasRenderingContext2D,
      px: number,
      py: number,
      ang: number,
      esc: number
    ) => {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang);
      ctx.scale(esc, esc);

      ctx.fillStyle = palCel.escuro;
      ctx.beginPath();
      ctx.moveTo(19, 0);
      ctx.lineTo(-4, -9.2);
      ctx.lineTo(-13, 0);
      ctx.lineTo(-4, 9.2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = palCel.medio;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-4, -6.6);
      ctx.lineTo(-10, 0);
      ctx.lineTo(-4, 6.6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = palCel.claro;
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(-3, -5.6);
      ctx.lineTo(-7, 0);
      ctx.lineTo(-1, 2.2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = palCel.nucleo;
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(-1, -2.5);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-1, 2.5);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    };

    return iniciarLoopCanvas({
      canvas,
      largura: caixa.w,
      altura: caixa.h,
      duracaoMs: durTotal,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, dt }) => {
        const tSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarFragmentosCel(fragmentos, dt);
        atualizarGotasFogo(gotas, dt);

        // Emissão de partículas durante voo e impacto
        for (let idx = 0; idx < setas.length; idx++) {
          const s = setas[idx];
          const lt = tempoMs - s.atraso;
          if (lt < 0) continue;

          if (lt <= s.durVoo) {
            const t = lt / s.durVoo;
            const atual = posBezier(s, t);
            const ant = posBezier(s, Math.max(0, t - 0.05));
            const ang = Math.atan2(atual.y - ant.y, atual.x - ant.x);

            s.acum += dt;
            if (s.acum > (cfgCel.nivel === 'baixa' ? 0.08 : 0.036)) {
              s.acum = 0;
              if (ehFogo) {
                emitirGotasFogo(gotas, atual.x, atual.y, 1, palFogo, {
                  velMin: 24,
                  velMax: 68,
                  angMin: ang + Math.PI - 0.5,
                  angMax: ang + Math.PI + 0.5,
                  largMin: 2.2 * escala,
                  largMax: 4 * escala,
                  compMin: 7 * escala,
                  compMax: 13 * escala,
                  vidaMin: 0.14,
                  vidaMax: 0.26,
                  tipo: 'fagulha-fluxo',
                  aditivo: true
                });
              } else {
                emitirFragmentosErosao(fragmentos, atual.x, atual.y, 1, 'fagulha-cel', palCel, {
                  velMin: 20,
                  velMax: 62,
                  angMin: ang + Math.PI - 0.55,
                  angMax: ang + Math.PI + 0.55,
                  tamMin: 1.8 * escala,
                  tamMax: 3.4 * escala,
                  vidaMin: 0.14,
                  vidaMax: 0.28,
                  corOverride: palCel.claro,
                  aditivo: true
                });
              }
            }
          } else if (!s.impactou) {
            s.impactou = true;
            if (ehFogo) {
              emitirGotasFogo(gotas, s.tx, s.ty, escalarQtdFogo(5, cfgFogo, 2), palFogo, {
                velMin: 55 * escala,
                velMax: 165 * escala,
                raioSpawn: 6,
                largMin: 3 * escala,
                largMax: 6 * escala,
                compMin: 9 * escala,
                compMax: 18 * escala,
                vidaMin: 0.18,
                vidaMax: 0.36,
                ay: -55,
                tipo: 'gota',
                aditivo: false
              });
              emitirGotasFogo(gotas, s.tx, s.ty, escalarQtdFogo(6, cfgFogo, 2), palFogo, {
                velMin: 70 * escala,
                velMax: 190 * escala,
                largMin: 1.8 * escala,
                largMax: 3.2 * escala,
                compMin: 8 * escala,
                compMax: 15 * escala,
                vidaMin: 0.16,
                vidaMax: 0.34,
                tipo: 'fagulha-fluxo',
                aditivo: true
              });
            } else {
              emitirFragmentosErosao(fragmentos, s.tx, s.ty, escalarQtdCel(6, cfgCel, 2), 'estilhaco-cel', palCel, {
                velMin: 70 * escala,
                velMax: 195 * escala,
                raioSpawn: 6,
                tamMin: 3.5 * escala,
                tamMax: 7 * escala,
                vidaMin: 0.18,
                vidaMax: 0.36,
                atrito: 0.91,
                corOverride: palCel.claro,
                aditivo: false
              });
              emitirFragmentosErosao(fragmentos, s.tx, s.ty, escalarQtdCel(7, cfgCel, 2), 'fagulha-cel', palCel, {
                velMin: 85 * escala,
                velMax: 220 * escala,
                tamMin: 2 * escala,
                tamMax: 3.8 * escala,
                vidaMin: 0.16,
                vidaMax: 0.34,
                corOverride: palCel.claro,
                aditivo: true
              });
            }
          }
        }

        const alfaOrigem = tempoMs < 320 ? (tempoMs < 80 ? tempoMs / 80 : 1 - (tempoMs - 80) / 240) : 0;

        executarPipelineCel(ctx, {
          // CAMADA 1: Base 3/4 na origem + metades traseiras dos impactos
          fundoEscuro: () => {
            if (alfaOrigem > 0.01) {
              desenharBaseContatoChao(ctx, ox, oy + 6, 30 * escala * easeOutCubic(limitar(tempoMs / 120, 0, 1)), {
                escalaY: 0.56,
                corSombra: palCel.escuro,
                corBorda: palCel.medio,
                alfa: alfaOrigem * 0.78
              });
              desenharAnelPerspectivaCel(ctx, ox, oy + 4, 28 * escala, {
                escalaY: 0.56,
                espessura: 5.5 * escala,
                metade: 'tras',
                corExterna: palCel.escuro,
                corPrincipal: palCel.claro,
                alfa: alfaOrigem * 0.9,
                pose: flip.quadro
              });
            }

            for (let idx = 0; idx < setas.length; idx++) {
              const s = setas[idx];
              const lt = tempoMs - s.atraso;
              if (lt <= s.durVoo) continue;
              const tImp = limitar((lt - s.durVoo) / durImpacto, 0, 1);
              if (tImp >= 1) continue;
              desenharAnelPerspectivaCel(ctx, s.tx, s.ty + 4, lerp(8, 34, easeOutCubic(tImp)) * escala, {
                escalaY: 0.56,
                espessura: lerp(7, 1.8, tImp) * escala,
                metade: 'tras',
                corExterna: palCel.escuro,
                corPrincipal: palCel.medio,
                corBrilho: palCel.claro,
                alfa: Math.max(0, 1 - tImp * 0.9),
                erosao: Math.max(0, (tImp - 0.34) / 0.66),
                pose: flip.quadro + idx
              });
            }
          },

          // CAMADA 2a: Setas em voo (fogo contínuo / raio zigue-zague / fita cel + ponta cristalina) e estouros
          corpoCel: () => {
            for (let idx = 0; idx < setas.length; idx++) {
              const s = setas[idx];
              const lt = tempoMs - s.atraso;
              if (lt < 0) continue;

              if (lt <= s.durVoo) {
                const t = lt / s.durVoo;
                const atual = posBezier(s, t);
                const ant = posBezier(s, Math.max(0, t - 0.05));
                const ang = Math.atan2(atual.y - ant.y, atual.x - ant.x);

                const tIni = Math.max(0, t - 0.36);
                const ptsRastro: Ponto[] = [];
                const passos = 10;
                for (let k = 0; k <= passos; k++) {
                  ptsRastro.push(posBezier(s, lerp(tIni, t, k / passos)));
                }

                if (ehFogo) {
                  desenharRastroCometaFogo(ctx, ptsRastro, palFogo, {
                    larguraMax: 13 * escala,
                    tempoSeg: tSeg + idx * 0.4,
                    perfil: (f) => Math.pow(f, 0.85),
                    cfg: cfgFogo
                  });
                  desenharBolaDeFogoContinua(ctx, atual.x, atual.y, 9.5 * escala, palFogo, {
                    angulo: ang,
                    comprimentoCauda: 30 * escala,
                    tempoSeg: tSeg + idx * 0.5,
                    cfg: cfgFogo
                  });
                } else if (elemento === 'eletricidade') {
                  const rng = criarRng(flip.quadro * 31 + idx * 73 + 11);
                  const ptsZ = ptsRastro.map((pt, k) => {
                    if (k === 0 || k === ptsRastro.length - 1) return pt;
                    const off = (k % 2 === 0 ? 1 : -1) * lerp(4, 10, rng()) * escala;
                    return { x: pt.x - Math.sin(ang) * off, y: pt.y + Math.cos(ang) * off };
                  });
                  desenharFitaVariavelCel(ctx, ptsZ, {
                    larguraMax: 8.5 * escala,
                    perfil: (f) => 0.25 + 0.75 * f,
                    corCorpo: palCel.claro,
                    corContorno: palCel.escuro,
                    corRim: cfgCel.rimLight ? palCel.nucleo : undefined,
                    alfa: 0.96
                  });
                  desenharPontaCristalina(ctx, atual.x, atual.y, ang, escala);
                } else {
                  desenharFitaVariavelCel(ctx, ptsRastro, {
                    larguraMax: 10.5 * escala,
                    perfil: (f) => Math.pow(f, 0.8),
                    corCorpo: palCel.medio,
                    corContorno: palCel.escuro,
                    corRim: cfgCel.rimLight ? palCel.claro : undefined,
                    ladoRim: idx % 2 === 0 ? 1 : -1,
                    alfa: 0.95
                  });
                  desenharPontaCristalina(ctx, atual.x, atual.y, ang, escala);
                }
              } else {
                const tImp = limitar((lt - s.durVoo) / durImpacto, 0, 1);
                if (tImp < 1) {
                  if (ehFogo) {
                    desenharExplosaoFogoContinua(ctx, s.tx, s.ty + 2, 32 * escala, palFogo, {
                      tempoSeg: tSeg + idx,
                      expansao: easeOutCubic(limitar(tImp / 0.32, 0, 1)),
                      erosao: limitar((tImp - 0.35) / 0.65, 0, 1),
                      alfa: Math.max(0, 1 - tImp * 0.95),
                      escalaY: 0.76,
                      alturaCoroa: 1.15,
                      gotas: 2,
                      cfg: cfgFogo
                    });
                  } else if (tImp < 0.72) {
                    const pi = tImp / 0.72;
                    desenharImpactoPontiagudoCel(ctx, s.tx, s.ty, lerp(14, 34, easeOutCubic(pi)) * escala, palCel, {
                      pose: flip.pose(4, idx),
                      rotacao: idx * 0.9 + flip.quadro * 0.2,
                      alfa: Math.max(0, 1 - pi * 1.04),
                      corExterna: palCel.escuro
                    });
                  }
                }
              }
            }

            if (ehFogo) desenharGotasFogo(ctx, gotas, false);
            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: Metades frontais dos anéis de origem e impacto
          oclusaoFrontal: () => {
            if (alfaOrigem > 0.01) {
              desenharAnelPerspectivaCel(ctx, ox, oy + 4, 28 * escala, {
                escalaY: 0.56,
                espessura: 6.2 * escala,
                metade: 'frente',
                corExterna: palCel.escuro,
                corPrincipal: palCel.claro,
                corBrilho: palCel.nucleo,
                alfa: alfaOrigem,
                pose: flip.quadro
              });
            }

            for (let idx = 0; idx < setas.length; idx++) {
              const s = setas[idx];
              const lt = tempoMs - s.atraso;
              if (lt <= s.durVoo) continue;
              const tImp = limitar((lt - s.durVoo) / durImpacto, 0, 1);
              if (tImp >= 1) continue;
              desenharAnelPerspectivaCel(ctx, s.tx, s.ty + 4, lerp(8, 34, easeOutCubic(tImp)) * escala, {
                escalaY: 0.56,
                espessura: lerp(8, 2, tImp) * escala,
                metade: 'frente',
                corExterna: palCel.escuro,
                corPrincipal: palCel.claro,
                corBrilho: palCel.nucleo,
                alfa: Math.max(0, 1 - tImp * 0.86),
                erosao: Math.max(0, (tImp - 0.34) / 0.66),
                pose: flip.quadro + idx
              });
            }
          },

          // CAMADA 3: Brilhos suaves offscreen e fagulhas
          topoLighter: () => {
            if (alfaOrigem > 0.02) {
              desenharSpriteBrilho(ctx, ox, oy, 28 * escala, palCel.claro, alfaOrigem * 0.65, palCel.nucleo, cfgCel);
            }
            for (let idx = 0; idx < setas.length; idx++) {
              const s = setas[idx];
              const lt = tempoMs - s.atraso;
              if (lt < 0) continue;
              if (lt <= s.durVoo) {
                const atual = posBezier(s, lt / s.durVoo);
                if (ehFogo) {
                  desenharBrilhoFogoSuave(ctx, atual.x, atual.y, 20 * escala, 18 * escala, 0.55, palFogo, cfgFogo);
                } else {
                  desenharSpriteBrilho(ctx, atual.x, atual.y, 18 * escala, palCel.claro, 0.52, palCel.nucleo, cfgCel);
                }
              } else {
                const tImp = limitar((lt - s.durVoo) / durImpacto, 0, 1);
                if (tImp < 0.55) {
                  const fb = 1 - tImp / 0.55;
                  if (ehFogo) {
                    desenharBrilhoFogoSuave(ctx, s.tx, s.ty, 36 * escala, 30 * escala, fb * 0.68, palFogo, cfgFogo);
                  } else {
                    desenharSpriteBrilho(ctx, s.tx, s.ty, 32 * escala, palCel.claro, fb * 0.68, palCel.nucleo, cfgCel);
                  }
                }
              }
            }
            if (ehFogo) desenharGotasFogo(ctx, gotas, true);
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
