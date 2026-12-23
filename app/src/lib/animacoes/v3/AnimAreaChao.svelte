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
  import {
    atualizarGotasFogo,
    criarPaletaFogo,
    desenharBrilhoFogoSuave,
    desenharChamaOrganica,
    desenharGotasFogo,
    emitirGotasFogo,
    escalarQtdFogo,
    obterConfigFogo,
    PALETA_FOGO_PADRAO,
    type PaletaFogoContinuo,
    type ParticulaFogo
  } from '../formas-fogo';
  import {
    comAlfa,
    criarRng,
    easeOutCubic,
    iniciarLoopCanvas,
    lerp,
    limitar,
    resolverCorCss,
    type Ponto
  } from '../motor-canvas';

  interface Props {
    /** Coordenada X do centro da área, em pixels. */
    x: number;
    /** Coordenada Y do centro da área, em pixels. */
    y: number;
    /** Largura da área retangular em pixels (padrão: 160). */
    largura?: number;
    /** Altura da área retangular em pixels (padrão: 160). */
    altura?: number;
    /** Atalho para área quadrada (`tamanho × tamanho`) se `largura`/`altura` não forem passadas. */
    tamanho?: number;
    /** Rotação opcional da área em graus (padrão: 0). */
    angulo?: number;
    /** Elemento mágico (define paleta e detalhe). Padrão: 'frio'. */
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
    largura = undefined,
    altura = undefined,
    tamanho = 160,
    angulo = 0,
    elemento = 'frio',
    cor = undefined,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const largEfetiva = $derived(largura && largura > 0 ? largura : tamanho);
  const altEfetiva = $derived(altura && altura > 0 ? altura : tamanho);
  const diag = $derived(Math.ceil(Math.hypot(largEfetiva, altEfetiva)) + 120);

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
      const palCel = PALETAS_CEL[el] ?? PALETAS_CEL.frio;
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
    const rad = (angulo * Math.PI) / 180;
    const ca = Math.cos(rad);
    const sa = Math.sin(rad);
    const w = largEfetiva;
    const h = altEfetiva;

    const fragmentos: FragmentoCel[] = [];
    const gotas: ParticulaFogo[] = [];

    // 9 pontos escalonados de irrupção dentro do retângulo (ordenados de trás para frente)
    const focos = [
      { fx: -0.34, fy: -0.3, atraso: 0.04 },
      { fx: 0.02, fy: -0.34, atraso: 0.1 },
      { fx: 0.35, fy: -0.26, atraso: 0.15 },
      { fx: -0.28, fy: 0.04, atraso: 0.08 },
      { fx: 0.0, fy: 0.0, atraso: 0.0 },
      { fx: 0.3, fy: 0.08, atraso: 0.18 },
      { fx: -0.32, fy: 0.34, atraso: 0.22 },
      { fx: 0.04, fy: 0.32, atraso: 0.14 },
      { fx: 0.34, fy: 0.3, atraso: 0.25 }
    ].map((f, idx) => ({ ...f, idx, emitiu: false }));

    return iniciarLoopCanvas({
      canvas,
      largura: diag,
      altura: diag,
      duracaoMs: 1000,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt, largura: cw, altura: ch }) => {
        const cx = cw / 2;
        const cy = ch / 2;
        const tSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarFragmentosCel(fragmentos, dt);
        atualizarGotasFogo(gotas, dt);

        const alfa = p < 0.12 ? p / 0.12 : p < 0.72 ? 1 : Math.max(0, 1 - (p - 0.72) / 0.28);
        const escArea = easeOutCubic(limitar(p / 0.22, 0, 1));
        const limiteFocos = cfgCel.nivel === 'baixa' ? 5 : focos.length;

        const paraMundo = (lx: number, ly: number): Ponto => ({
          x: cx + lx * ca - ly * sa,
          y: cy + lx * sa + ly * ca
        });

        // Emissão escalonada em cada foco
        for (let i = 0; i < limiteFocos; i++) {
          const f = focos[i];
          if (p >= f.atraso && !f.emitiu) {
            f.emitiu = true;
            const pos = paraMundo(f.fx * w, f.fy * h);
            if (ehFogo) {
              emitirGotasFogo(gotas, pos.x, pos.y, escalarQtdFogo(2, cfgFogo, 1), palFogo, {
                velMin: 24,
                velMax: 85,
                angMin: -Math.PI * 0.9,
                angMax: -Math.PI * 0.1,
                largMin: 2.8,
                largMax: 5.2,
                compMin: 8,
                compMax: 16,
                vidaMin: 0.2,
                vidaMax: 0.42,
                ay: -70,
                tipo: 'gota',
                aditivo: false
              });
            } else {
              emitirFragmentosErosao(fragmentos, pos.x, pos.y, escalarQtdCel(3, cfgCel, 1), 'estilhaco-cel', palCel, {
                velMin: 35,
                velMax: 120,
                angMin: -Math.PI * 0.95,
                angMax: -Math.PI * 0.05,
                tamMin: 3.5,
                tamMax: 7,
                vidaMin: 0.22,
                vidaMax: 0.44,
                atrito: 0.93,
                corOverride: palCel.claro,
                aditivo: false
              });
              emitirFragmentosErosao(fragmentos, pos.x, pos.y, escalarQtdCel(2, cfgCel, 1), 'fagulha-cel', palCel, {
                velMin: 40,
                velMax: 130,
                tamMin: 1.8,
                tamMax: 3.4,
                vidaMin: 0.18,
                vidaMax: 0.36,
                corOverride: palCel.claro,
                aditivo: true
              });
            }
          }
        }

        const ehEletrico = elemento === 'eletricidade' && !ehFogo;

        executarPipelineCel(ctx, {
          // CAMADA 1: Moldura tática cel-shaded no chão + bases dos focos
          fundoEscuro: () => {
            if (alfa > 0.01) {
              ctx.save();
              ctx.translate(cx, cy);
              ctx.rotate(rad);
              ctx.globalAlpha = alfa;

              const rw = w * escArea;
              const rh = h * escArea;

              // Preenchimento translúcido de contraste
              ctx.fillStyle = comAlfa(palCel.escuro, elemento === 'trevas' ? 0.56 : 0.28);
              ctx.fillRect(-rw / 2, -rh / 2, rw, rh);

              // Borda cel-shaded em 2 tons (contorno escuro + linha viva)
              ctx.strokeStyle = palCel.escuro;
              ctx.lineWidth = 5.4;
              ctx.strokeRect(-rw / 2, -rh / 2, rw, rh);

              ctx.strokeStyle = palCel.claro;
              ctx.lineWidth = 2.2;
              ctx.strokeRect(-rw / 2, -rh / 2, rw, rh);

              // Cantoneiras táticas marcadas
              const cLen = Math.min(18, rw * 0.16, rh * 0.16);
              ctx.strokeStyle = palCel.nucleo;
              ctx.lineWidth = 2.2;
              for (const sx of [-1, 1]) {
                for (const sy of [-1, 1]) {
                  const bx = sx * (rw / 2 - 4);
                  const by = sy * (rh / 2 - 4);
                  ctx.beginPath();
                  ctx.moveTo(bx - sx * cLen, by);
                  ctx.lineTo(bx, by);
                  ctx.lineTo(bx, by - sy * cLen);
                  ctx.stroke();
                }
              }
              ctx.restore();
            }

            // Bases 3/4 de contato nos focos já ativos
            for (let i = 0; i < limiteFocos; i++) {
              const f = focos[i];
              const lp = limitar((p - f.atraso) / (1 - f.atraso), 0, 1);
              if (lp <= 0) continue;
              const pos = paraMundo(f.fx * w, f.fy * h);
              const fEsc = easeOutCubic(limitar(lp / 0.26, 0, 1));
              const fAlfa = lp < 0.16 ? lp / 0.16 : lp < 0.7 ? 1 : Math.max(0, 1 - (lp - 0.7) / 0.3);
              desenharBaseContatoChao(ctx, pos.x, pos.y + 5, 26 * fEsc, {
                escalaY: 0.54,
                corSombra: palCel.fumacaEscura,
                corBorda: palCel.medio,
                corNucleo: elemento === 'acido' ? palCel.claro : undefined,
                alfa: fAlfa * 0.82
              });
            }
          },

          // CAMADA 2a: Irrupções escalonadas em cada foco (fogo contínuo / cristais / raios / ácido / trevas / energia)
          corpoCel: () => {
            for (let i = 0; i < limiteFocos; i++) {
              const f = focos[i];
              const lp = limitar((p - f.atraso) / (1 - f.atraso), 0, 1);
              if (lp <= 0.01) continue;
              const pos = paraMundo(f.fx * w, f.fy * h);
              const fEsc = easeOutCubic(limitar(lp / 0.28, 0, 1));
              const fAlfa = lp < 0.14 ? lp / 0.14 : lp < 0.72 ? 1 : Math.max(0, 1 - (lp - 0.72) / 0.28);
              const fEr = lp < 0.48 ? 0 : limitar((lp - 0.48) / 0.52, 0, 1);

              if (ehFogo) {
                desenharChamaOrganica(ctx, pos.x, pos.y + 4, 24 * fEsc, 52 * fEsc, palFogo, {
                  angulo: -Math.PI / 2 + ((i % 3) - 1) * 0.12,
                  tempoSeg: tSeg + i * 0.35,
                  semente: i * 1.7 + 0.5,
                  alfa: fAlfa,
                  erosao: fEr,
                  gotas: cfgFogo.nivel === 'alta' ? 1 : 0,
                  brilho: false,
                  cfg: cfgFogo
                });
              } else if (elemento === 'frio') {
                // Estaca principal + duas estacas menores de gelo cel-shaded
                const hC = 17 * fEsc * (1 - fEr * 0.55);
                desenharEstilhacoCel(ctx, pos.x, pos.y - hC * 0.65, hC, -Math.PI / 2, palCel, {
                  pose: 0,
                  alfa: fAlfa,
                  corPrincipal: palCel.claro,
                  corSombra: palCel.escuro
                });
                if (cfgCel.nivel !== 'baixa') {
                  desenharEstilhacoCel(ctx, pos.x - 9 * fEsc, pos.y - hC * 0.35, hC * 0.62, -Math.PI / 2 - 0.42, palCel, {
                    pose: 1,
                    alfa: fAlfa * 0.92,
                    corPrincipal: palCel.medio,
                    corSombra: palCel.escuro
                  });
                  desenharEstilhacoCel(ctx, pos.x + 9 * fEsc, pos.y - hC * 0.35, hC * 0.58, -Math.PI / 2 + 0.42, palCel, {
                    pose: 3,
                    alfa: fAlfa * 0.92,
                    corPrincipal: palCel.claro,
                    corSombra: palCel.escuro
                  });
                }
              } else if (ehEletrico) {
                const rng = criarRng(flip.quadro * 29 + i * 43 + 5);
                const ptsR: Ponto[] = [{ x: pos.x + (rng() - 0.5) * 14, y: pos.y - 54 * fEsc }];
                for (let s = 1; s <= 4; s++) {
                  const u = s / 4;
                  ptsR.push({
                    x: pos.x + (s % 2 === 0 ? 1 : -1) * lerp(4, 11, rng()) * Math.sin(u * Math.PI),
                    y: lerp(pos.y - 54 * fEsc, pos.y + 4, u)
                  });
                }
                desenharFitaVariavelCel(ctx, ptsR, {
                  larguraMax: 7.5,
                  perfil: () => 0.85,
                  corCorpo: palCel.claro,
                  corContorno: palCel.escuro,
                  corRim: cfgCel.rimLight ? palCel.nucleo : undefined,
                  alfa: fAlfa,
                  erosao: fEr
                });
                if (lp < 0.5) {
                  desenharImpactoPontiagudoCel(ctx, pos.x, pos.y, 18 * fEsc, palCel, {
                    pose: flip.pose(4, i),
                    alfa: Math.max(0, 1 - lp / 0.5),
                    corExterna: palCel.escuro
                  });
                }
              } else if (elemento === 'acido') {
                // Poça borbulhante cel-shaded + gotas subindo
                ctx.save();
                ctx.globalAlpha = fAlfa;
                ctx.fillStyle = palCel.escuro;
                ctx.beginPath();
                ctx.ellipse(pos.x, pos.y, 24 * fEsc, 14 * fEsc, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = palCel.medio;
                ctx.beginPath();
                ctx.ellipse(pos.x, pos.y, 20 * fEsc, 11 * fEsc, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = palCel.claro;
                ctx.beginPath();
                ctx.ellipse(pos.x - 3 * fEsc, pos.y - 2 * fEsc, 11 * fEsc * (1 - fEr * 0.5), 5.5 * fEsc * (1 - fEr * 0.5), 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
                if (cfgCel.nivel !== 'baixa' && fEr < 0.7) {
                  desenharNuvemCel(ctx, pos.x, pos.y - lp * 20, 10 * fEsc, palCel, {
                    pose: (i + Math.floor(flip.quadro / 3)) % 4,
                    luzX: pos.x,
                    luzY: pos.y,
                    alfa: fAlfa * 0.8,
                    erosao: fEr,
                    cfgCel
                  });
                }
              } else if (elemento === 'trevas') {
                const ptsT: Ponto[] = [];
                const aT = -Math.PI / 2 + ((i % 3) - 1) * 0.42;
                for (let s = 0; s <= 7; s++) {
                  const u = s / 7;
                  const ond = Math.sin(u * 4.5 - tSeg * 8 + i) * 9 * u;
                  ptsT.push({
                    x: pos.x + Math.cos(aT) * 44 * fEsc * u - Math.sin(aT) * ond,
                    y: pos.y + Math.sin(aT) * 44 * fEsc * u + Math.cos(aT) * ond
                  });
                }
                desenharFitaVariavelCel(ctx, ptsT, {
                  larguraMax: 10 * fEsc,
                  perfil: (u) => Math.pow(1 - u, 0.72),
                  corCorpo: palCel.escuro,
                  corRim: cfgCel.rimLight ? palCel.claro : palCel.medio,
                  ladoRim: i % 2 === 0 ? 1 : -1,
                  alfa: fAlfa,
                  erosao: fEr
                });
              } else {
                desenharImpactoPontiagudoCel(ctx, pos.x, pos.y - 6 * fEsc, 22 * fEsc, palCel, {
                  pose: flip.pose(4, i),
                  rotacao: i * 0.7 + flip.quadro * 0.14,
                  alfa: fAlfa * (1 - fEr * 0.7),
                  corExterna: palCel.escuro
                });
              }
            }

            if (ehFogo) desenharGotasFogo(ctx, gotas, false);
            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: Oclusão frontal — anéis frontais escalonados nos focos
          oclusaoFrontal: () => {
            for (let i = 0; i < limiteFocos; i++) {
              const f = focos[i];
              const lp = limitar((p - f.atraso) / (1 - f.atraso), 0, 1);
              if (lp <= 0.02 || lp >= 0.78) continue;
              const po = lp / 0.78;
              const pos = paraMundo(f.fx * w, f.fy * h);
              desenharAnelPerspectivaCel(ctx, pos.x, pos.y + 4, lerp(8, 30, easeOutCubic(po)), {
                escalaY: 0.54,
                espessura: lerp(6, 1.5, po),
                metade: 'frente',
                corExterna: palCel.escuro,
                corPrincipal: palCel.claro,
                corBrilho: palCel.nucleo,
                alfa: Math.max(0, 1 - po * 0.88),
                erosao: Math.max(0, (po - 0.34) / 0.66),
                pose: flip.quadro + i
              });
            }
          },

          // CAMADA 3: Brilho central suave + fagulhas
          topoLighter: () => {
            if (p < 0.72) {
              const fb = p < 0.18 ? p / 0.18 : Math.pow(1 - (p - 0.18) / 0.54, 1.3);
              if (ehFogo) {
                desenharBrilhoFogoSuave(ctx, cx, cy, w * 0.58, h * 0.52, fb * 0.45, palFogo, cfgFogo, rad);
              } else {
                desenharSpriteBrilho(ctx, cx, cy, Math.max(w, h) * 0.52, palCel.claro, fb * 0.42, palCel.nucleo, cfgCel);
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
