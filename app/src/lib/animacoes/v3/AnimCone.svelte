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
    desenharNuvemCel,
    desenharSpriteBrilho,
    desenharVolutaCel,
    emitirFragmentosErosao,
    escalarQtdCel,
    executarPipelineCel,
    obterConfigCel,
    type FragmentoCel
  } from '../formas-cel';
  import {
    atualizarGotasFogo,
    criarPaletaFogo,
    desenharAnelDeFogoContinuo,
    desenharBrilhoFogoSuave,
    desenharGotasFogo,
    desenharJatoConeFogoContinuo,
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
    /** Direção central do cone em graus (0 = direita). */
    angulo?: number;
    /** Alcance/comprimento do cone em pixels (padrão: 200). */
    comprimento?: number;
    /** Ângulo total de abertura do cone em graus (padrão: 60). */
    abertura?: number;
    /** Elemento mágico (define paleta e detalhe). Padrão: 'fogo'. */
    elemento?: ElementoMagia;
    /** Cor manual opcional (tem prioridade sobre o elemento). */
    cor?: string;
    /** Qualidade gráfica ('alta' | 'media' | 'baixa'). */
    qualidade?: QualidadeAnimacao;
    /** Se false (ou prefers-reduced-motion), pula a animação e encerra direto. */
    animar?: boolean;
    /** Callback chamado uma única vez ao concluir. */
    onfim?: () => void;
  }

  let {
    de,
    angulo = 0,
    comprimento = 200,
    abertura = 60,
    elemento = 'fogo',
    cor = undefined,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const compSeguro = $derived(Math.max(55, comprimento));
  const aberturaSegura = $derived(limitar(abertura, 18, 160));
  const margem = 88;
  const caixa = $derived(Math.max(240, (compSeguro + margem) * 2));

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
      const palCel = PALETAS_CEL[el] ?? PALETAS_CEL.fogo;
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
    const ehFogo = el === 'fogo' || (r >= 190 && r - b >= 75 && g <= 185);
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
    const radCentral = (angulo * Math.PI) / 180;
    const meiaAb = ((aberturaSegura / 2) * Math.PI) / 180;
    const ux = Math.cos(radCentral);
    const uy = Math.sin(radCentral);

    const fragmentos: FragmentoCel[] = [];
    const gotas: ParticulaFogo[] = [];

    const qtdNuvens = cfgCel.nivel === 'baixa' ? 4 : cfgCel.nivel === 'media' ? 6 : 8;
    const nuvensBorda = Array.from({ length: qtdNuvens }, (_, i) => {
      const f = qtdNuvens <= 1 ? 0.5 : i / (qtdNuvens - 1);
      const a = lerp(radCentral - meiaAb * 1.06, radCentral + meiaAb * 1.06, f);
      return {
        ang: a,
        distF: lerp(0.86, 1.1, i % 2 === 0 ? 0.92 : 0.32),
        raio: lerp(13, 22, (i * 0.53) % 1),
        frente: i % 2 === 1,
        pose: i % 4
      };
    });

    let disparou = false;
    let acum = 0;

    return iniciarLoopCanvas({
      canvas,
      largura: caixa,
      altura: caixa,
      duracaoMs: 920,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt, largura, altura }) => {
        const cx = largura / 2;
        const cy = altura / 2;
        const tSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarFragmentosCel(fragmentos, dt);
        atualizarGotasFogo(gotas, dt);

        const exp = easeOutCubic(limitar(p / 0.28, 0, 1));
        const alcance = compSeguro * exp;
        const erosao = p < 0.48 ? 0 : limitar((p - 0.48) / 0.5, 0, 1);
        const alfa = p < 0.08 ? p / 0.08 : p < 0.74 ? 1 : Math.max(0, 1 - (p - 0.74) / 0.26);

        if (p >= 0.07 && !disparou) {
          disparou = true;
          if (ehFogo) {
            emitirGotasFogo(gotas, cx + ux * 16, cy + uy * 16, escalarQtdFogo(6, cfgFogo, 2), palFogo, {
              velMin: compSeguro * 0.85,
              velMax: compSeguro * 1.8,
              angMin: radCentral - meiaAb * 0.94,
              angMax: radCentral + meiaAb * 0.94,
              largMin: 3.5,
              largMax: 6.5,
              compMin: 10,
              compMax: 20,
              vidaMin: 0.22,
              vidaMax: 0.46,
              ay: -38,
              tipo: 'gota',
              aditivo: false
            });
            emitirGotasFogo(gotas, cx + ux * 14, cy + uy * 14, escalarQtdFogo(9, cfgFogo, 3), palFogo, {
              velMin: compSeguro * 0.95,
              velMax: compSeguro * 2.05,
              angMin: radCentral - meiaAb * 0.96,
              angMax: radCentral + meiaAb * 0.96,
              largMin: 2,
              largMax: 3.6,
              compMin: 9,
              compMax: 18,
              vidaMin: 0.2,
              vidaMax: 0.46,
              tipo: 'fagulha-fluxo',
              aditivo: true
            });
          } else {
            emitirFragmentosErosao(fragmentos, cx + ux * 14, cy + uy * 14, escalarQtdCel(11, cfgCel, 4), 'estilhaco-cel', palCel, {
              velMin: compSeguro * 0.8,
              velMax: compSeguro * 1.75,
              angMin: radCentral - meiaAb * 0.94,
              angMax: radCentral + meiaAb * 0.94,
              tamMin: 4,
              tamMax: 8.5,
              vidaMin: 0.24,
              vidaMax: 0.5,
              atrito: 0.93,
              corOverride: palCel.claro,
              aditivo: false
            });
            emitirFragmentosErosao(fragmentos, cx + ux * 12, cy + uy * 12, escalarQtdCel(12, cfgCel, 4), 'fagulha-cel', palCel, {
              velMin: compSeguro * 0.9,
              velMax: compSeguro * 1.95,
              angMin: radCentral - meiaAb * 0.96,
              angMax: radCentral + meiaAb * 0.96,
              tamMin: 2.2,
              tamMax: 4,
              vidaMin: 0.22,
              vidaMax: 0.48,
              corOverride: palCel.claro,
              aditivo: true
            });
          }
        }

        acum += dt;
        if (p > 0.1 && p < 0.62 && acum > (cfgCel.nivel === 'baixa' ? 0.085 : 0.04)) {
          acum = 0;
          const a = lerp(radCentral - meiaAb * 0.95, radCentral + meiaAb * 0.95, Math.random());
          const d = alcance * lerp(0.35, 0.96, Math.random());
          if (ehFogo) {
            emitirGotasFogo(gotas, cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1, palFogo, {
              velMin: 45,
              velMax: 120,
              angMin: a - 0.2,
              angMax: a + 0.2,
              largMin: 2.4,
              largMax: 4.4,
              compMin: 8,
              compMax: 15,
              vidaMin: 0.18,
              vidaMax: 0.34,
              tipo: 'fagulha-fluxo',
              aditivo: true
            });
          } else {
            emitirFragmentosErosao(fragmentos, cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1, 'fagulha-cel', palCel, {
              velMin: 45,
              velMax: 130,
              angMin: a - 0.25,
              angMax: a + 0.25,
              tamMin: 2,
              tamMax: 3.8,
              vidaMin: 0.18,
              vidaMax: 0.36,
              corOverride: palCel.claro,
              aditivo: true
            });
          }
        }

        const ehEletrico = elemento === 'eletricidade' && !ehFogo;

        // Desenha cone recortado cel-shaded para elementos não-fogo
        const desenharConeCel = (
          escComp: number,
          escAb: number,
          corP: string,
          fase: number
        ) => {
          const compL = alcance * escComp;
          const abL = meiaAb * escAb * (1 - erosao * 0.22);
          const rIni = compL * erosao * 0.34;
          const segFrente = 12;
          ctx.fillStyle = corP;
          ctx.beginPath();
          ctx.moveTo(cx + ux * rIni, cy + uy * rIni);
          for (let i = 0; i <= segFrente; i++) {
            const f = i / segFrente;
            const a = radCentral + lerp(-abL, abL, f);
            const recorte =
              1 +
              0.085 * Math.sin(f * Math.PI * 5 - tSeg * 8 + fase) +
              0.045 * Math.cos(f * Math.PI * 9 + flip.quadro * 0.6);
            const r = compL * (0.94 + 0.1 * Math.sin(f * Math.PI)) * recorte;
            ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
          }
          ctx.closePath();
          ctx.fill();
        };

        executarPipelineCel(ctx, {
          // CAMADA 1: Base no conjurador + sombra no chão + anel traseiro de bocal + nuvens traseiras
          fundoEscuro: () => {
            desenharBaseContatoChao(ctx, cx, cy + 8, 30 * easeOutCubic(limitar(p / 0.16, 0, 1)), {
              escalaY: 0.56,
              corSombra: palCel.fumacaEscura,
              corBorda: palCel.medio,
              alfa: alfa * 0.78
            });

            if (alcance > 10) {
              ctx.save();
              ctx.translate(cx, cy + 12);
              ctx.rotate(radCentral);
              ctx.globalAlpha = alfa * (1 - erosao) * 0.32;
              ctx.fillStyle = palCel.fumacaEscura;
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.arc(0, 0, alcance * 0.98, -meiaAb * 1.02, meiaAb * 1.02);
              ctx.closePath();
              ctx.fill();
              ctx.restore();

              if (p < 0.45) {
                const pa = p / 0.45;
                if (ehFogo) {
                  desenharAnelDeFogoContinuo(ctx, cx + ux * 16, cy + uy * 16, lerp(14, 38, easeOutCubic(pa)), palFogo, {
                    escalaY: 0.34,
                    rotacao: radCentral + Math.PI / 2,
                    alturaChama: lerp(12, 6, pa),
                    metade: 'tras',
                    tempoSeg: tSeg,
                    erosao: Math.max(0, (pa - 0.38) / 0.62),
                    alfa: Math.max(0, 1 - pa * 0.88),
                    cfg: cfgFogo
                  });
                } else {
                  desenharAnelPerspectivaCel(ctx, cx + ux * 16, cy + uy * 16, lerp(14, 38, easeOutCubic(pa)), {
                    escalaY: 0.34,
                    rotacao: radCentral + Math.PI / 2,
                    espessura: lerp(7, 2, pa),
                    metade: 'tras',
                    corExterna: palCel.escuro,
                    corPrincipal: palCel.medio,
                    corBrilho: palCel.claro,
                    alfa: Math.max(0, 1 - pa * 0.88),
                    erosao: Math.max(0, (pa - 0.38) / 0.62),
                    pose: flip.quadro
                  });
                }
              }

              for (const n of nuvensBorda) {
                if (n.frente) continue;
                const d = alcance * n.distF * lerp(0.75, 1.08, exp);
                desenharNuvemCel(
                  ctx,
                  cx + Math.cos(n.ang) * d,
                  cy + Math.sin(n.ang) * d - p * 12,
                  n.raio * lerp(0.65, 1.18, exp),
                  palCel,
                  {
                    pose: n.pose + Math.floor(flip.quadro / 3),
                    rotacao: n.ang,
                    luzX: cx + ux * alcance * 0.4,
                    luzY: cy + uy * alcance * 0.4,
                    forcaRim: Math.max(0, 1 - p * 1.05),
                    alfa: alfa * 0.9,
                    erosao: Math.max(0, (p - 0.56) / 0.44),
                    cfgCel
                  }
                );
              }
            }
          },

          // CAMADA 2a: Corpo do cone — Fogo contínuo em silhueta única OU cel-shaded 4 tons por elemento
          corpoCel: () => {
            if (alcance > 10 && alfa > 0.01) {
              if (ehFogo) {
                desenharJatoConeFogoContinuo(ctx, cx, cy, palFogo, {
                  angulo: radCentral,
                  comprimento: alcance,
                  meiaAbertura: meiaAb,
                  tempoSeg: tSeg,
                  erosao,
                  alfa,
                  gotas: 4,
                  cfg: cfgFogo
                });
              } else {
                ctx.save();
                ctx.globalAlpha = alfa;
                desenharConeCel(1.03, 1.04, palCel.escuro, 0);
                desenharConeCel(1.0, 1.0, palCel.medio, 0.3);
                desenharConeCel(0.84, 0.8, palCel.claro, 0.8);
                if (erosao < 0.68) {
                  desenharConeCel(0.54 * (1 - erosao * 0.5), 0.5, palCel.nucleo, 1.4);
                }
                ctx.restore();

                // Detalhe direcional interno por elemento (raios elétricos / fitas de fluxo / tentáculos)
                const qtdFeixes = cfgCel.nivel === 'baixa' ? 3 : cfgCel.nivel === 'media' ? 4 : 5;
                for (let i = 0; i < qtdFeixes; i++) {
                  const frac = qtdFeixes === 1 ? 0 : lerp(-0.84, 0.84, i / (qtdFeixes - 1));
                  const aBase = radCentral + frac * meiaAb;
                  const pts: Ponto[] = [];
                  const rng = criarRng(flip.quadro * 29 + i * 53 + 7);
                  const segs = ehEletrico ? 7 : 8;
                  for (let s = 0; s <= segs; s++) {
                    const u = s / segs;
                    const d = alcance * lerp(0.06, 0.98, u);
                    const jit = ehEletrico
                      ? (s % 2 === 0 ? 1 : -1) * lerp(0.04, 0.14, rng()) * meiaAb * Math.sin(u * Math.PI)
                      : Math.sin(u * 5.2 - tSeg * 12 + i * 1.4) * 0.075 * meiaAb * u;
                    const af = aBase + jit;
                    pts.push({ x: cx + Math.cos(af) * d, y: cy + Math.sin(af) * d });
                  }
                  desenharFitaVariavelCel(ctx, pts, {
                    larguraMax: ehEletrico ? 6.5 : 8.2,
                    perfil: (f) => Math.sin(Math.pow(f, 0.65) * Math.PI),
                    corCorpo: elemento === 'trevas' ? palCel.escuro : i % 2 === 0 ? palCel.nucleo : palCel.claro,
                    corContorno: palCel.escuro,
                    corRim: cfgCel.rimLight ? palCel.fumacaLuz : undefined,
                    ladoRim: i % 2 === 0 ? 1 : -1,
                    alfa: alfa * 0.92,
                    erosao
                  });
                }
              }
            }

            if (ehFogo) desenharGotasFogo(ctx, gotas, false);
            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: Oclusão frontal — anel frontal + nuvens de borda + volutas laterais
          oclusaoFrontal: () => {
            if (alcance <= 10) return;
            if (p < 0.45) {
              const pa = p / 0.45;
              if (ehFogo) {
                desenharAnelDeFogoContinuo(ctx, cx + ux * 16, cy + uy * 16, lerp(14, 38, easeOutCubic(pa)), palFogo, {
                  escalaY: 0.34,
                  rotacao: radCentral + Math.PI / 2,
                  alturaChama: lerp(13, 6.5, pa),
                  metade: 'frente',
                  tempoSeg: tSeg,
                  erosao: Math.max(0, (pa - 0.38) / 0.62),
                  alfa: Math.max(0, 1 - pa * 0.86),
                  cfg: cfgFogo
                });
              } else {
                desenharAnelPerspectivaCel(ctx, cx + ux * 16, cy + uy * 16, lerp(14, 38, easeOutCubic(pa)), {
                  escalaY: 0.34,
                  rotacao: radCentral + Math.PI / 2,
                  espessura: lerp(8, 2.2, pa),
                  metade: 'frente',
                  corExterna: palCel.escuro,
                  corPrincipal: palCel.claro,
                  corBrilho: palCel.nucleo,
                  alfa: Math.max(0, 1 - pa * 0.86),
                  erosao: Math.max(0, (pa - 0.38) / 0.62),
                  pose: flip.quadro
                });
              }
            }

            for (const n of nuvensBorda) {
              if (!n.frente) continue;
              const d = alcance * n.distF * lerp(0.75, 1.1, exp);
              desenharNuvemCel(
                ctx,
                cx + Math.cos(n.ang) * d,
                cy + Math.sin(n.ang) * d + 4 - p * 8,
                n.raio * lerp(0.68, 1.2, exp),
                palCel,
                {
                  pose: n.pose + Math.floor(flip.quadro / 3),
                  rotacao: n.ang,
                  luzX: cx + ux * alcance * 0.4,
                  luzY: cy + uy * alcance * 0.4,
                  forcaRim: Math.max(0, 1 - p * 1.05),
                  alfa: alfa * 0.92,
                  erosao: Math.max(0, (p - 0.56) / 0.44),
                  cfgCel
                }
              );
            }

            if (cfgCel.camadasExtras && p > 0.14 && p < 0.84) {
              const pv = (p - 0.14) / 0.7;
              const av = Math.sin(pv * Math.PI);
              for (const lado of [-1, 1]) {
                const aV = radCentral + lado * meiaAb * 1.02;
                const dV = alcance * lerp(0.5, 0.96, pv);
                desenharVolutaCel(
                  ctx,
                  cx + Math.cos(aV) * dV,
                  cy + Math.sin(aV) * dV - pv * 8,
                  lerp(14, 22, pv) * (1 - pv * 0.35),
                  aV + lado * 0.35,
                  palCel.fumacaEscura,
                  palCel.fumacaLuz,
                  { pose: flip.pose(3, lado > 0 ? 0 : 1), espelhar: lado < 0, alfa: av * 0.88 }
                );
              }
            }
          },

          // CAMADA 3: Brilho offscreen + fagulhas
          topoLighter: () => {
            if (p < 0.65) {
              const fb = p < 0.12 ? p / 0.12 : Math.pow(1 - (p - 0.12) / 0.53, 1.4);
              if (ehFogo) {
                desenharBrilhoFogoSuave(ctx, cx + ux * 18, cy + uy * 18, 46, 42, fb * 0.66, palFogo, cfgFogo);
                desenharBrilhoFogoSuave(
                  ctx,
                  cx + ux * alcance * 0.54,
                  cy + uy * alcance * 0.54,
                  alcance * 0.44,
                  Math.max(32, alcance * Math.sin(meiaAb) * 0.9),
                  fb * 0.44,
                  palFogo,
                  cfgFogo,
                  radCentral
                );
              } else {
                desenharSpriteBrilho(ctx, cx + ux * 16, cy + uy * 16, 44, palCel.claro, fb * 0.64, palCel.nucleo, cfgCel);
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
    style:transform="translate3d({de.x}px, {de.y}px, 0) translate(-50%, -50%)"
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
