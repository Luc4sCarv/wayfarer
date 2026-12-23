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
    desenharAnelDeFogoContinuo,
    desenharBrilhoFogoSuave,
    desenharExplosaoFogoContinua,
    desenharGotasFogo,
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
    /** Coordenada X do centro do alvo, em pixels. */
    x: number;
    /** Coordenada Y do centro do alvo, em pixels. */
    y: number;
    /** Diâmetro total do efeito em pixels (padrão: 96). */
    tamanho?: number;
    /** Elemento mágico (define paleta e detalhe). Padrão: 'eletricidade'. */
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
    x,
    y,
    tamanho = 96,
    elemento = 'eletricidade',
    cor = undefined,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const caixa = $derived(Math.max(176, Math.round(tamanho * 2.15)));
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
      const palCel = PALETAS_CEL[el] ?? PALETAS_CEL.eletricidade;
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
    const r = tamanho * 0.5;
    const escalaY = 0.56;

    const fragmentos: FragmentoCel[] = [];
    const gotas: ParticulaFogo[] = [];
    let emitiu = false;

    const gerarArcoGaiola = (cx: number, cy: number, idx: number, semente: number, rAtual: number): Ponto[] => {
      const rng = criarRng(semente + idx * 53);
      const aIni = (idx * Math.PI * 2) / 5 + (rng() - 0.5) * 0.35;
      const aFim = aIni + lerp(1.2, 2.2, rng());
      const pts: Ponto[] = [];
      const passos = 6;
      for (let i = 0; i <= passos; i++) {
        const f = i / passos;
        const a = lerp(aIni, aFim, f);
        const jit = (i % 2 === 0 ? 1 : -1) * lerp(4, 11, rng()) * Math.sin(f * Math.PI);
        const rad = rAtual + jit;
        pts.push({
          x: cx + Math.cos(a) * rad,
          y: cy + Math.sin(a) * rad * 0.72
        });
      }
      return pts;
    };

    return iniciarLoopCanvas({
      canvas,
      largura: caixa,
      altura: caixa,
      duracaoMs: 740,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt, largura, altura }) => {
        const cx = largura / 2;
        const cy = altura / 2;
        const tSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarFragmentosCel(fragmentos, dt);
        atualizarGotasFogo(gotas, dt);

        if (!emitiu) {
          emitiu = true;
          if (ehFogo) {
            emitirGotasFogo(gotas, cx, cy, escalarQtdFogo(6, cfgFogo, 2), palFogo, {
              velMin: 65,
              velMax: 185,
              raioSpawn: r * 0.35,
              largMin: 3.2,
              largMax: 6.2,
              compMin: 9,
              compMax: 18,
              vidaMin: 0.2,
              vidaMax: 0.42,
              ay: -65,
              tipo: 'gota',
              aditivo: false
            });
            emitirGotasFogo(gotas, cx, cy, escalarQtdFogo(8, cfgFogo, 3), palFogo, {
              velMin: 80,
              velMax: 215,
              largMin: 1.8,
              largMax: 3.4,
              compMin: 8,
              compMax: 15,
              vidaMin: 0.18,
              vidaMax: 0.4,
              tipo: 'fagulha-fluxo',
              aditivo: true
            });
          } else {
            emitirFragmentosErosao(fragmentos, cx, cy, escalarQtdCel(9, cfgCel, 3), 'estilhaco-cel', palCel, {
              velMin: 75,
              velMax: 210,
              raioSpawn: r * 0.32,
              tamMin: 3.8,
              tamMax: 7.8,
              vidaMin: 0.2,
              vidaMax: 0.44,
              atrito: 0.91,
              corOverride: palCel.claro,
              aditivo: false
            });
            emitirFragmentosErosao(fragmentos, cx, cy, escalarQtdCel(12, cfgCel, 4), 'fagulha-cel', palCel, {
              velMin: 95,
              velMax: 245,
              raioSpawn: r * 0.3,
              tamMin: 2,
              tamMax: 4,
              vidaMin: 0.18,
              vidaMax: 0.4,
              atrito: 0.91,
              corOverride: palCel.claro,
              aditivo: true
            });
          }
        }

        const exp = easeOutCubic(limitar(p / 0.28, 0, 1));
        const erosao = p < 0.45 ? 0 : limitar((p - 0.45) / 0.53, 0, 1);
        const alfa = p < 0.1 ? p / 0.1 : p < 0.7 ? 1 : Math.max(0, 1 - (p - 0.7) / 0.3);
        const ehEletrico = elemento === 'eletricidade' && !ehFogo;

        executarPipelineCel(ctx, {
          // CAMADA 1: Base 3/4 + anel traseiro + arcos traseiros da gaiola
          fundoEscuro: () => {
            desenharBaseContatoChao(ctx, cx, cy + r * 0.24, r * 1.12 * exp, {
              escalaY,
              corSombra: palCel.fumacaEscura,
              corBorda: palCel.medio,
              corNucleo: p < 0.45 ? palCel.claro : undefined,
              alfa: alfa * 0.82
            });

            if (ehFogo) {
              desenharAnelDeFogoContinuo(ctx, cx, cy + r * 0.16, r * lerp(0.55, 1.15, exp), palFogo, {
                escalaY,
                alturaChama: r * 0.42,
                metade: 'tras',
                tempoSeg: tSeg,
                erosao,
                alfa: alfa * 0.9,
                cfg: cfgFogo
              });
            } else {
              desenharAnelPerspectivaCel(ctx, cx, cy + r * 0.16, r * lerp(0.42, 1.24, exp), {
                escalaY,
                espessura: lerp(8.5, 2, p),
                metade: 'tras',
                corExterna: palCel.escuro,
                corPrincipal: palCel.medio,
                corBrilho: palCel.claro,
                alfa: alfa * 0.9,
                erosao,
                pose: flip.quadro
              });
            }
          },

          // CAMADA 2a: Descarga concentrada envolvendo o alvo
          corpoCel: () => {
            if (ehFogo) {
              if (erosao < 0.94) {
                desenharExplosaoFogoContinua(ctx, cx, cy + 4, r * 1.12, palFogo, {
                  tempoSeg: tSeg,
                  expansao: exp,
                  erosao,
                  alfa,
                  escalaY: 0.76,
                  alturaCoroa: 1.22,
                  gotas: 3,
                  cfg: cfgFogo
                });
              }
              desenharGotasFogo(ctx, gotas, false);
            } else {
              // Descarga seca pontiaguda (pulso duplo em eletricidade)
              if (p < 0.45) {
                const pi = p / 0.45;
                desenharImpactoPontiagudoCel(ctx, cx, cy, r * lerp(0.55, 1.18, easeOutCubic(pi)), palCel, {
                  pose: flip.pose(4, 0),
                  rotacao: flip.quadro * 0.24,
                  alfa: Math.max(0, 1 - pi * 1.04),
                  corExterna: palCel.escuro
                });
              } else if (ehEletrico && p < 0.76) {
                const pi2 = (p - 0.45) / 0.31;
                desenharImpactoPontiagudoCel(ctx, cx, cy, r * lerp(0.35, 0.92, easeOutCubic(pi2)), palCel, {
                  pose: flip.pose(4, 2),
                  rotacao: -flip.quadro * 0.28,
                  alfa: Math.max(0, 1 - pi2 * 1.05),
                  corExterna: palCel.escuro
                });
              }

              // Gaiola de arcos elétricos OU fitas envolventes para outros elementos
              if (ehEletrico) {
                const qtdArc = cfgCel.nivel === 'baixa' ? 3 : 5;
                for (let i = 0; i < qtdArc; i++) {
                  const pts = gerarArcoGaiola(cx, cy, i, flip.quadro * 29 + 11, r * lerp(0.75, 1.08, exp));
                  desenharFitaVariavelCel(ctx, pts, {
                    larguraMax: 6.8,
                    perfil: (f) => Math.sin(f * Math.PI),
                    corCorpo: i % 2 === 0 ? palCel.claro : palCel.medio,
                    corContorno: palCel.escuro,
                    corRim: cfgCel.rimLight ? palCel.nucleo : undefined,
                    alfa,
                    erosao
                  });
                }
              } else {
                // Esfera envolvente recortada (estilo ref 07)
                desenharAnelPerspectivaCel(ctx, cx, cy, r * lerp(0.52, 1.04, exp), {
                  escalaY: 0.96,
                  espessura: lerp(9, 2.2, erosao),
                  corExterna: palCel.escuro,
                  corPrincipal: palCel.claro,
                  corBrilho: palCel.nucleo,
                  alfa: alfa * 0.94,
                  erosao,
                  pose: flip.quadro
                });
              }
            }

            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: Oclusão frontal — anéis frontais abraçando o alvo
          oclusaoFrontal: () => {
            if (ehFogo) {
              desenharAnelDeFogoContinuo(ctx, cx, cy + r * 0.16, r * lerp(0.55, 1.15, exp), palFogo, {
                escalaY,
                alturaChama: r * 0.46,
                metade: 'frente',
                tempoSeg: tSeg,
                erosao,
                alfa,
                cfg: cfgFogo
              });
            } else {
              desenharAnelPerspectivaCel(ctx, cx, cy + r * 0.16, r * lerp(0.42, 1.24, exp), {
                escalaY,
                espessura: lerp(9.5, 2.2, p),
                metade: 'frente',
                corExterna: palCel.escuro,
                corPrincipal: palCel.claro,
                corBrilho: palCel.nucleo,
                alfa,
                erosao,
                pose: flip.quadro
              });

              if (cfgCel.camadasExtras && p < 0.85) {
                const p2 = p / 0.85;
                desenharAnelPerspectivaCel(ctx, cx, cy - r * 0.1, r * lerp(0.55, 1.12, easeOutCubic(p2)), {
                  escalaY: 0.46,
                  rotacao: -0.35 + tSeg * 1.4,
                  espessura: lerp(6.5, 1.6, p2),
                  metade: 'frente',
                  corExterna: palCel.escuro,
                  corPrincipal: palCel.medio,
                  corBrilho: palCel.nucleo,
                  alfa: Math.max(0, 1 - p2 * 0.88),
                  erosao: Math.max(0, (p2 - 0.35) / 0.65),
                  pose: flip.quadro + 1
                });
              }
            }
          },

          // CAMADA 3: Brilho offscreen + fagulhas
          topoLighter: () => {
            if (p < 0.62) {
              const fb = p < 0.12 ? 1 : Math.pow(1 - (p - 0.12) / 0.5, 1.4);
              if (ehFogo) {
                desenharBrilhoFogoSuave(ctx, cx, cy, r * 1.25, r * 1.05, fb * 0.68, palFogo, cfgFogo);
              } else {
                desenharSpriteBrilho(ctx, cx, cy, r * 1.2, palCel.claro, fb * 0.68, palCel.nucleo, cfgCel);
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
