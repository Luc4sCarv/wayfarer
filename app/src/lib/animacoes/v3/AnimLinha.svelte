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
    desenharAnelDeFogoContinuo,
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
    /** Ponto final opcional (se fornecido, calcula ângulo e comprimento automaticamente). */
    para?: Ponto;
    /** Direção da linha em graus (usado quando `para` não é informado). Padrão: 0. */
    angulo?: number;
    /** Comprimento da linha em pixels (usado quando `para` não é informado). Padrão: 320. */
    comprimento?: number;
    /** Largura/espessura da faixa da linha em pixels (padrão: 36). */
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
    de,
    para = undefined,
    angulo = 0,
    comprimento = 320,
    tamanho = 36,
    elemento = 'eletricidade',
    cor = undefined,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const geom = $derived.by(() => {
    if (para) {
      const dx = para.x - de.x;
      const dy = para.y - de.y;
      return { comp: Math.max(28, Math.hypot(dx, dy)), rad: Math.atan2(dy, dx), fim: para };
    }
    const rad = (angulo * Math.PI) / 180;
    const comp = Math.max(28, comprimento);
    return { comp, rad, fim: { x: de.x + Math.cos(rad) * comp, y: de.y + Math.sin(rad) * comp } };
  });

  const margem = 108;
  const caixa = $derived.by(() => {
    const minX = Math.min(de.x, geom.fim.x) - margem;
    const minY = Math.min(de.y, geom.fim.y) - margem;
    const maxX = Math.max(de.x, geom.fim.x) + margem;
    const maxY = Math.max(de.y, geom.fim.y) + margem;
    return { x: minX, y: minY, w: Math.max(190, maxX - minX), h: Math.max(190, maxY - minY) };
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

  function gerarPolilinhaZigue(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    segs: number,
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
    for (let i = 1; i < segs; i++) {
      const f = i / segs;
      const env = Math.sin(f * Math.PI);
      const sinal = i % 2 === 0 ? 1 : -1;
      const off = (sinal * lerp(0.32, 1, rng()) + (rng() - 0.5) * 0.45) * desloc * (0.28 + 0.72 * env);
      pts.push({ x: x1 + dx * f + nx * off, y: y1 + dy * f + ny * off });
    }
    pts.push({ x: x2, y: y2 });
    return pts;
  }

  function gerarRamosZigue(tronco: Ponto[], qtd: number, compBase: number, angBase: number, semente: number): Ponto[][] {
    if (tronco.length < 4 || qtd <= 0) return [];
    const rng = criarRng(semente);
    const ramos: Ponto[][] = [];
    for (let r = 0; r < qtd; r++) {
      const idx = Math.floor(lerp(1, tronco.length - 2, rng()));
      const p0 = tronco[idx];
      const lado = rng() > 0.5 ? 1 : -1;
      const a0 = angBase + lado * lerp(0.35, 1.0, rng());
      const comp = compBase * lerp(0.14, 0.28, rng());
      const pts: Ponto[] = [p0];
      let px = p0.x;
      let py = p0.y;
      for (let s = 1; s <= 3; s++) {
        const a = a0 + (rng() - 0.5) * 0.7;
        px += Math.cos(a) * (comp / 3);
        py += Math.sin(a) * (comp / 3);
        pts.push({ x: px, y: py });
      }
      ramos.push(pts);
    }
    return ramos;
  }

  onMount(() => {
    const { palCel, palFogo, ehFogo } = resolverPaletasV3(elemento, cor);
    const cfgCel = obterConfigCel(qualidade);
    const cfgFogo = obterConfigFogo(qualidade);
    const ox = de.x - caixa.x;
    const oy = de.y - caixa.y;
    const tx = geom.fim.x - caixa.x;
    const ty = geom.fim.y - caixa.y;
    const { comp, rad } = geom;
    const ux = Math.cos(rad);
    const uy = Math.sin(rad);
    const nx = -uy;
    const ny = ux;
    const larg = Math.max(16, tamanho);

    const fragmentos: FragmentoCel[] = [];
    const gotas: ParticulaFogo[] = [];
    const qtdAneis = cfgCel.nivel === 'baixa' ? 2 : 3;
    const posAneis = Array.from({ length: qtdAneis }, (_, i) => lerp(0.18, 0.84, (i + 0.5) / qtdAneis));

    let disparou = false;
    let acum = 0;

    return iniciarLoopCanvas({
      canvas,
      largura: caixa.w,
      altura: caixa.h,
      duracaoMs: 840,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt }) => {
        const tSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarFragmentosCel(fragmentos, dt);
        atualizarGotasFogo(gotas, dt);

        const avanco = easeOutCubic(limitar(p / 0.22, 0, 1));
        const ex = lerp(ox, tx, avanco);
        const ey = lerp(oy, ty, avanco);
        const compAtual = comp * avanco;
        const erosao = p < 0.54 ? 0 : limitar((p - 0.54) / 0.44, 0, 1);
        const alfa = p < 0.1 ? p / 0.1 : p < 0.7 ? 1 : Math.max(0, 1 - (p - 0.7) / 0.3);

        if (p >= 0.08 && !disparou) {
          disparou = true;
          const marcos = cfgCel.nivel === 'baixa' ? 3 : 5;
          for (let k = 0; k <= marcos; k++) {
            const frac = k / marcos;
            const px = lerp(ox, tx, frac);
            const py = lerp(oy, ty, frac);
            if (ehFogo) {
              emitirGotasFogo(gotas, px, py, escalarQtdFogo(2, cfgFogo, 1), palFogo, {
                velMin: 55,
                velMax: 165,
                raioSpawn: larg * 0.4,
                largMin: 3,
                largMax: 6,
                compMin: 9,
                compMax: 18,
                vidaMin: 0.2,
                vidaMax: 0.42,
                ay: -55,
                tipo: 'gota',
                aditivo: false
              });
            } else {
              emitirFragmentosErosao(fragmentos, px, py, escalarQtdCel(3, cfgCel, 1), 'estilhaco-cel', palCel, {
                velMin: 60,
                velMax: 185,
                raioSpawn: larg * 0.35,
                tamMin: 4,
                tamMax: 8,
                vidaMin: 0.2,
                vidaMax: 0.42,
                atrito: 0.92,
                corOverride: palCel.claro,
                aditivo: false
              });
            }
          }
        }

        acum += dt;
        if (p > 0.06 && p < 0.66 && acum > (cfgCel.nivel === 'baixa' ? 0.07 : 0.028)) {
          acum = 0;
          const frac = Math.random() * avanco;
          const px = lerp(ox, tx, frac) + nx * (Math.random() - 0.5) * larg * 0.55;
          const py = lerp(oy, ty, frac) + ny * (Math.random() - 0.5) * larg * 0.55;
          if (ehFogo) {
            emitirGotasFogo(gotas, px, py, 1, palFogo, {
              velMin: 40,
              velMax: 120,
              angMin: rad - 0.5,
              angMax: rad + 0.5,
              largMin: 2,
              largMax: 3.6,
              compMin: 8,
              compMax: 16,
              vidaMin: 0.16,
              vidaMax: 0.32,
              tipo: 'fagulha-fluxo',
              aditivo: true
            });
          } else {
            emitirFragmentosErosao(fragmentos, px, py, 1, 'fagulha-cel', palCel, {
              velMin: 45,
              velMax: 150,
              tamMin: 2,
              tamMax: 4,
              vidaMin: 0.16,
              vidaMax: 0.34,
              corOverride: palCel.claro,
              aditivo: true
            });
          }
        }

        const ehEletrico = elemento === 'eletricidade' && !ehFogo;
        const sem = flip.quadro * 19 + 11;
        const ptsTronco = ehEletrico
          ? gerarPolilinhaZigue(ox, oy, ex, ey, Math.max(8, Math.round(comp / 24)), larg * 0.85, sem)
          : [];
        const ptsArcoSec = ehEletrico && cfgCel.nivel !== 'baixa'
          ? gerarPolilinhaZigue(ox, oy, ex, ey, Math.max(6, Math.round(comp / 32)), larg * 0.65, sem + 131)
          : [];
        const ramos = ehEletrico
          ? gerarRamosZigue(ptsTronco, cfgCel.nivel === 'baixa' ? 2 : cfgCel.nivel === 'media' ? 4 : 6, compAtual, rad, sem + 257)
          : [];

        const ptsFaixa: Ponto[] = [];
        if (!ehEletrico) {
          const segs = 14;
          for (let i = 0; i <= segs; i++) {
            const f = i / segs;
            const ond = Math.sin(f * 7.5 - tSeg * 16) * larg * 0.12 * Math.sin(f * Math.PI);
            ptsFaixa.push({
              x: ox + ux * compAtual * f + nx * ond,
              y: oy + uy * compAtual * f + ny * ond
            });
          }
        }

        executarPipelineCel(ctx, {
          // CAMADA 1: Sombra da faixa no chão + bases + anéis traseiros
          fundoEscuro: () => {
            desenharBaseContatoChao(ctx, ox, oy + 8, larg * 0.95 * avanco, {
              escalaY: 0.56,
              corSombra: palCel.escuro,
              corBorda: palCel.medio,
              alfa: alfa * 0.78
            });

            if (compAtual > 16) {
              desenharFitaVariavelCel(
                ctx,
                [
                  { x: ox, y: oy + 12 },
                  { x: lerp(ox, ex, 0.5), y: lerp(oy, ey, 0.5) + 12 },
                  { x: ex, y: ey + 12 }
                ],
                {
                  larguraMax: larg * 0.9,
                  perfil: (f) => 0.72 + 0.28 * Math.sin(f * Math.PI),
                  corCorpo: palCel.fumacaEscura,
                  alfa: alfa * 0.34,
                  erosao
                }
              );

              desenharBaseContatoChao(ctx, ex, ey + 8, larg * 1.15 * avanco, {
                escalaY: 0.56,
                corSombra: palCel.fumacaEscura,
                corBorda: p < 0.6 ? palCel.medio : undefined,
                alfa: alfa * 0.82
              });

              for (let i = 0; i < posAneis.length; i++) {
                const dA = comp * posAneis[i];
                if (dA > compAtual) continue;
                const ax = ox + ux * dA;
                const ay = oy + uy * dA;
                if (ehFogo) {
                  desenharAnelDeFogoContinuo(ctx, ax, ay, larg * 0.86, palFogo, {
                    escalaY: 0.34,
                    rotacao: rad + Math.PI / 2,
                    alturaChama: larg * 0.5,
                    metade: 'tras',
                    tempoSeg: tSeg,
                    erosao,
                    alfa: alfa * 0.86,
                    cfg: cfgFogo
                  });
                } else {
                  desenharAnelPerspectivaCel(ctx, ax, ay, larg * 0.86, {
                    escalaY: 0.34,
                    rotacao: rad + Math.PI / 2,
                    espessura: 6.5,
                    metade: 'tras',
                    corExterna: palCel.escuro,
                    corPrincipal: palCel.medio,
                    corBrilho: palCel.claro,
                    alfa: alfa * 0.88,
                    erosao,
                    pose: flip.quadro + i
                  });
                }
              }

              if (ptsArcoSec.length >= 2) {
                desenharFitaVariavelCel(ctx, ptsArcoSec, {
                  larguraMax: larg * 0.22,
                  perfil: (f) => 0.7 + 0.3 * Math.sin(f * Math.PI),
                  corCorpo: palCel.medio,
                  corContorno: palCel.escuro,
                  alfa: alfa * 0.82,
                  erosao
                });
              }
            }
          },

          // CAMADA 2a: Corpo principal da linha (fogo contínuo / relâmpago zigue-zague / faixa cel-shaded)
          corpoCel: () => {
            if (alfa > 0.01 && compAtual > 10) {
              if (ehFogo) {
                desenharRastroCometaFogo(ctx, ptsFaixa, palFogo, {
                  larguraMax: larg * 1.28,
                  tempoSeg: tSeg,
                  erosao,
                  alfa,
                  perfil: (f) => 0.78 + 0.22 * Math.sin(f * Math.PI),
                  cfg: cfgFogo
                });
                if (avanco > 0.82) {
                  desenharExplosaoFogoContinua(ctx, ex, ey + 2, larg * 1.45, palFogo, {
                    tempoSeg: tSeg,
                    expansao: avanco,
                    erosao,
                    alfa: alfa * 0.95,
                    escalaY: 0.76,
                    alturaCoroa: 1.18,
                    inclinacao: ux * 0.6,
                    gotas: 3,
                    cfg: cfgFogo
                  });
                }
              } else if (ehEletrico) {
                const lTronco = larg * 0.44 * (0.9 + 0.14 * flip.tremor(4));
                for (let r = 0; r < ramos.length; r++) {
                  desenharFitaVariavelCel(ctx, ramos[r], {
                    larguraMax: lTronco * 0.46,
                    perfil: (f) => Math.pow(1 - f, 0.72),
                    corCorpo: r % 2 === 0 ? palCel.claro : palCel.medio,
                    corContorno: palCel.escuro,
                    alfa: alfa * 0.94,
                    erosao
                  });
                }
                desenharFitaVariavelCel(ctx, ptsTronco, {
                  larguraMax: lTronco + 7,
                  perfil: (f) => 0.78 + 0.22 * Math.sin(f * Math.PI),
                  corCorpo: palCel.escuro,
                  alfa,
                  erosao
                });
                desenharFitaVariavelCel(ctx, ptsTronco, {
                  larguraMax: lTronco + 1.5,
                  perfil: (f) => 0.78 + 0.22 * Math.sin(f * Math.PI),
                  corCorpo: palCel.medio,
                  alfa,
                  erosao
                });
                desenharFitaVariavelCel(ctx, ptsTronco, {
                  larguraMax: lTronco * 0.66,
                  perfil: (f) => 0.78 + 0.22 * Math.sin(f * Math.PI),
                  corCorpo: palCel.claro,
                  alfa,
                  erosao
                });
                if (erosao < 0.78) {
                  desenharFitaVariavelCel(ctx, ptsTronco, {
                    larguraMax: lTronco * 0.34,
                    perfil: (f) => 0.82 + 0.18 * Math.sin(f * Math.PI),
                    corCorpo: palCel.nucleo,
                    alfa,
                    erosao: erosao * 1.15
                  });
                }
              } else {
                const lFaixa = larg * 0.94;
                desenharFitaVariavelCel(ctx, ptsFaixa, {
                  larguraMax: lFaixa + 6,
                  perfil: (f) => 0.78 + 0.22 * Math.sin(f * Math.PI),
                  corCorpo: palCel.escuro,
                  alfa,
                  erosao
                });
                desenharFitaVariavelCel(ctx, ptsFaixa, {
                  larguraMax: lFaixa,
                  perfil: (f) => 0.78 + 0.22 * Math.sin(f * Math.PI),
                  corCorpo: palCel.medio,
                  alfa,
                  erosao
                });
                desenharFitaVariavelCel(ctx, ptsFaixa, {
                  larguraMax: lFaixa * 0.62,
                  perfil: (f) => 0.8 + 0.2 * Math.sin(f * Math.PI),
                  corCorpo: palCel.claro,
                  alfa,
                  erosao
                });
                if (erosao < 0.78) {
                  desenharFitaVariavelCel(ctx, ptsFaixa, {
                    larguraMax: lFaixa * 0.3,
                    perfil: (f) => 0.82 + 0.18 * Math.sin(f * Math.PI),
                    corCorpo: palCel.nucleo,
                    alfa,
                    erosao: erosao * 1.15
                  });
                }
              }

              // Impacto pontiagudo na origem e extremidade
              if (!ehFogo && p < 0.56) {
                const pi = p / 0.56;
                desenharImpactoPontiagudoCel(ctx, ox + ux * 8, oy + uy * 8, lerp(22, larg * 1.2, easeOutCubic(pi)), palCel, {
                  pose: flip.pose(4, 0),
                  rotacao: rad,
                  escalaX: 1.15,
                  escalaY: 0.82,
                  alfa: Math.max(0, 1 - pi * 1.04),
                  corExterna: palCel.escuro
                });
                desenharImpactoPontiagudoCel(ctx, ex, ey, lerp(24, larg * 1.5, easeOutCubic(pi)), palCel, {
                  pose: flip.pose(4, 2),
                  rotacao: rad + flip.quadro * 0.2,
                  escalaX: 1.2,
                  escalaY: 0.86,
                  alfa: Math.max(0, 1 - pi * 1.02),
                  corExterna: palCel.escuro
                });
              }

              // Nuvens cel na extremidade
              if (cfgCel.nivel !== 'baixa' && p > 0.14 && p < 0.9) {
                const pn = (p - 0.14) / 0.76;
                for (let k = 0; k < 3; k++) {
                  const aN = rad + lerp(-1.1, 1.1, k / 2);
                  const dN = lerp(12, larg * 1.15, easeOutCubic(pn));
                  desenharNuvemCel(
                    ctx,
                    ex + Math.cos(aN) * dN,
                    ey + Math.sin(aN) * dN * 0.65 - pn * 12,
                    lerp(9, 15, pn),
                    palCel,
                    {
                      pose: (k + Math.floor(flip.quadro / 2)) % 4,
                      rotacao: aN,
                      luzX: ex,
                      luzY: ey,
                      forcaRim: Math.max(0, 1 - pn * 1.1),
                      alfa: Math.max(0, 1 - pn * 0.86),
                      erosao: Math.max(0, (pn - 0.45) / 0.55),
                      cfgCel
                    }
                  );
                }
              }
            }

            if (ehFogo) desenharGotasFogo(ctx, gotas, false);
            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: Oclusão frontal — anéis frontais ao longo da linha
          oclusaoFrontal: () => {
            if (compAtual <= 16) return;
            for (let i = 0; i < posAneis.length; i++) {
              const dA = comp * posAneis[i];
              if (dA > compAtual) continue;
              const ax = ox + ux * dA;
              const ay = oy + uy * dA;
              if (ehFogo) {
                desenharAnelDeFogoContinuo(ctx, ax, ay, larg * 0.86, palFogo, {
                  escalaY: 0.34,
                  rotacao: rad + Math.PI / 2,
                  alturaChama: larg * 0.56,
                  metade: 'frente',
                  tempoSeg: tSeg,
                  erosao,
                  alfa,
                  cfg: cfgFogo
                });
              } else {
                desenharAnelPerspectivaCel(ctx, ax, ay, larg * 0.86, {
                  escalaY: 0.34,
                  rotacao: rad + Math.PI / 2,
                  espessura: 7.5,
                  metade: 'frente',
                  corExterna: palCel.escuro,
                  corPrincipal: palCel.claro,
                  corBrilho: palCel.nucleo,
                  alfa,
                  erosao,
                  pose: flip.quadro + i
                });
              }
            }
          },

          // CAMADA 3: Brilhos suaves offscreen + fagulhas
          topoLighter: () => {
            if (p < 0.65) {
              const fb = p < 0.14 ? p / 0.14 : Math.pow(1 - (p - 0.14) / 0.51, 1.4);
              if (ehFogo) {
                desenharBrilhoFogoSuave(ctx, ox, oy, larg * 1.4, larg * 1.2, fb * 0.65, palFogo, cfgFogo);
                desenharBrilhoFogoSuave(ctx, ex, ey, larg * 1.8, larg * 1.5, fb * 0.74, palFogo, cfgFogo);
              } else {
                desenharSpriteBrilho(ctx, ox, oy, larg * 1.35, palCel.claro, fb * 0.64, palCel.nucleo, cfgCel);
                desenharSpriteBrilho(ctx, ex, ey, larg * 1.65, palCel.claro, fb * 0.76, palCel.nucleo, cfgCel);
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
