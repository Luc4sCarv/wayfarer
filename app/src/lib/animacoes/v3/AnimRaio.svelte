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
    /** Ponto de impacto (alvo) em pixels. */
    para: Ponto;
    /** Elemento mágico (define paleta e detalhe). Padrão: 'essencia'. */
    elemento?: ElementoMagia;
    /** Cor manual opcional (tem prioridade sobre o elemento). */
    cor?: string;
    /** Espessura visual do feixe em pixels (padrão: 20). */
    tamanho?: number;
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
    elemento = 'essencia',
    cor = undefined,
    tamanho = 20,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const margem = 96;
  const caixa = $derived.by(() => {
    const minX = Math.min(de.x, para.x) - margem;
    const minY = Math.min(de.y, para.y) - margem;
    const maxX = Math.max(de.x, para.x) + margem;
    const maxY = Math.max(de.y, para.y) + margem;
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
      const off = (sinal * lerp(0.35, 1, rng()) + (rng() - 0.5) * 0.45) * desloc * (0.28 + 0.72 * env);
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
      const a0 = angBase + lado * lerp(0.38, 1.05, rng());
      const comp = compBase * lerp(0.14, 0.3, rng());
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
    const tx = para.x - caixa.x;
    const ty = para.y - caixa.y;
    const dx = tx - ox;
    const dy = ty - oy;
    const dist = Math.max(18, Math.hypot(dx, dy));
    const ang = Math.atan2(dy, dx);
    const ux = dx / dist;
    const uy = dy / dist;
    const nx = -uy;
    const ny = ux;
    const esp = Math.max(10, tamanho);

    const fragmentos: FragmentoCel[] = [];
    const gotas: ParticulaFogo[] = [];
    let impactou = false;
    let acum = 0;

    const extrairHelice = (
      compAtual: number,
      tempoSeg: number,
      fase: number,
      querFrente: boolean
    ): Ponto[][] => {
      const segs: Ponto[][] = [];
      let atual: Ponto[] = [];
      const passos = 20;
      for (let i = 0; i <= passos; i++) {
        const f = i / passos;
        const a = f * Math.PI * 4.4 - tempoSeg * 14 + fase;
        const sa = Math.sin(a);
        const lat = Math.cos(a) * esp * 0.72 * Math.sin(f * Math.PI);
        const px = ox + ux * compAtual * f + nx * lat;
        const py = oy + uy * compAtual * f + ny * lat;
        if ((sa >= 0) === querFrente) {
          atual.push({ x: px, y: py });
        } else if (atual.length >= 2) {
          segs.push(atual);
          atual = [];
        } else {
          atual = [];
        }
      }
      if (atual.length >= 2) segs.push(atual);
      return segs;
    };

    return iniciarLoopCanvas({
      canvas,
      largura: caixa.w,
      altura: caixa.h,
      duracaoMs: 740,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt }) => {
        const tSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        atualizarFragmentosCel(fragmentos, dt);
        atualizarGotasFogo(gotas, dt);

        const avanco = easeOutCubic(limitar(p / 0.2, 0, 1));
        const ex = lerp(ox, tx, avanco);
        const ey = lerp(oy, ty, avanco);
        const compAtual = dist * avanco;
        const erosao = p < 0.56 ? 0 : limitar((p - 0.56) / 0.42, 0, 1);
        const alfa = p < 0.1 ? p / 0.1 : p < 0.7 ? 1 : Math.max(0, 1 - (p - 0.7) / 0.3);

        if (!impactou && avanco >= 0.94) {
          impactou = true;
          if (ehFogo) {
            emitirGotasFogo(gotas, tx, ty, escalarQtdFogo(7, cfgFogo, 2), palFogo, {
              velMin: 75,
              velMax: 210,
              raioSpawn: 10,
              largMin: 3.5,
              largMax: 7,
              compMin: 10,
              compMax: 20,
              vidaMin: 0.2,
              vidaMax: 0.42,
              ay: -65,
              tipo: 'gota',
              aditivo: false
            });
            emitirGotasFogo(gotas, tx, ty, escalarQtdFogo(8, cfgFogo, 3), palFogo, {
              velMin: 90,
              velMax: 240,
              largMin: 2,
              largMax: 3.5,
              compMin: 8,
              compMax: 16,
              vidaMin: 0.18,
              vidaMax: 0.38,
              tipo: 'fagulha-fluxo',
              aditivo: true
            });
          } else {
            emitirFragmentosErosao(fragmentos, tx, ty, escalarQtdCel(9, cfgCel, 3), 'estilhaco-cel', palCel, {
              velMin: 80,
              velMax: 230,
              raioSpawn: 10,
              tamMin: 4,
              tamMax: 8.5,
              vidaMin: 0.2,
              vidaMax: 0.42,
              atrito: 0.91,
              corOverride: palCel.claro,
              aditivo: false
            });
            emitirFragmentosErosao(fragmentos, tx, ty, escalarQtdCel(10, cfgCel, 3), 'fagulha-cel', palCel, {
              velMin: 95,
              velMax: 260,
              tamMin: 2.2,
              tamMax: 4.2,
              vidaMin: 0.18,
              vidaMax: 0.4,
              corOverride: palCel.claro,
              aditivo: true
            });
          }
        }

        acum += dt;
        if (p > 0.08 && p < 0.65 && acum > (cfgCel.nivel === 'baixa' ? 0.075 : 0.032)) {
          acum = 0;
          const frac = Math.random() * avanco;
          const px = lerp(ox, tx, frac);
          const py = lerp(oy, ty, frac);
          if (ehFogo) {
            emitirGotasFogo(gotas, px, py, 1, palFogo, {
              velMin: 30,
              velMax: 95,
              largMin: 2,
              largMax: 3.6,
              compMin: 8,
              compMax: 15,
              vidaMin: 0.15,
              vidaMax: 0.3,
              tipo: 'fagulha-fluxo',
              aditivo: true
            });
          } else {
            emitirFragmentosErosao(fragmentos, px, py, 1, 'fagulha-cel', palCel, {
              velMin: 35,
              velMax: 110,
              raioSpawn: esp * 0.45,
              tamMin: 2,
              tamMax: 3.6,
              vidaMin: 0.15,
              vidaMax: 0.3,
              corOverride: palCel.claro,
              aditivo: true
            });
          }
        }

        const ehEletrico = elemento === 'eletricidade' && !ehFogo;
        const semRaio = flip.quadro * 23 + 17;
        const ptsRaio = ehEletrico
          ? gerarPolilinhaZigue(ox, oy, ex, ey, Math.max(7, Math.round(dist / 22)), esp * 1.18, semRaio)
          : [];
        const ramosRaio = ehEletrico
          ? gerarRamosZigue(ptsRaio, cfgCel.nivel === 'baixa' ? 1 : cfgCel.nivel === 'media' ? 3 : 5, compAtual, ang, semRaio + 97)
          : [];

        // Pontos de feixe suave ondulante (para fogo ou demais elementos)
        const ptsFeixe: Ponto[] = [];
        if (!ehEletrico) {
          const segs = 12;
          for (let i = 0; i <= segs; i++) {
            const f = i / segs;
            const ond = Math.sin(f * 8 - tSeg * 20) * esp * 0.12 * Math.sin(f * Math.PI);
            ptsFeixe.push({
              x: ox + ux * compAtual * f + nx * ond,
              y: oy + uy * compAtual * f + ny * ond
            });
          }
        }

        const posAneis = cfgCel.nivel === 'baixa' ? [0.45] : [0.28, 0.68];

        executarPipelineCel(ctx, {
          // CAMADA 1: Bases 3/4 + anéis traseiros + hélice traseira
          fundoEscuro: () => {
            desenharBaseContatoChao(ctx, ox, oy + 6, esp * 1.35 * avanco, {
              escalaY: 0.56,
              corSombra: palCel.escuro,
              corBorda: palCel.medio,
              alfa: alfa * 0.72
            });

            if (avanco > 0.8) {
              desenharBaseContatoChao(ctx, tx, ty + 6, esp * 1.9, {
                escalaY: 0.56,
                corSombra: palCel.fumacaEscura,
                corBorda: palCel.medio,
                alfa: alfa * 0.8
              });
            }

            for (let i = 0; i < posAneis.length; i++) {
              const dA = dist * posAneis[i];
              if (dA > compAtual) continue;
              const ax = ox + ux * dA;
              const ay = oy + uy * dA;
              if (ehFogo) {
                desenharAnelDeFogoContinuo(ctx, ax, ay, esp * 1.25, palFogo, {
                  escalaY: 0.34,
                  rotacao: ang + Math.PI / 2,
                  alturaChama: esp * 0.7,
                  metade: 'tras',
                  tempoSeg: tSeg,
                  erosao,
                  alfa: alfa * 0.85,
                  cfg: cfgFogo
                });
              } else {
                desenharAnelPerspectivaCel(ctx, ax, ay, esp * 1.25, {
                  escalaY: 0.34,
                  rotacao: ang + Math.PI / 2,
                  espessura: 5.5,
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

            if (!ehEletrico && !ehFogo && cfgCel.nivel !== 'baixa') {
              for (const seg of extrairHelice(compAtual, tSeg, 0, false)) {
                desenharFitaVariavelCel(ctx, seg, {
                  larguraMax: esp * 0.26,
                  corCorpo: palCel.medio,
                  corContorno: palCel.escuro,
                  alfa: alfa * 0.85,
                  erosao
                });
              }
            }
          },

          // CAMADA 2a: Corpo principal do feixe + impacto no destino
          corpoCel: () => {
            if (alfa > 0.01 && compAtual > 6) {
              if (ehFogo) {
                desenharRastroCometaFogo(ctx, ptsFeixe, palFogo, {
                  larguraMax: esp * 1.45,
                  tempoSeg: tSeg,
                  erosao,
                  alfa,
                  perfil: (f) => 0.72 + 0.28 * Math.sin(f * Math.PI),
                  cfg: cfgFogo
                });
              } else if (ehEletrico) {
                const larg = esp * 0.62 * (0.9 + 0.14 * flip.tremor(2));
                for (let r = 0; r < ramosRaio.length; r++) {
                  desenharFitaVariavelCel(ctx, ramosRaio[r], {
                    larguraMax: larg * 0.48,
                    perfil: (f) => Math.pow(1 - f, 0.7),
                    corCorpo: r % 2 === 0 ? palCel.claro : palCel.medio,
                    corContorno: palCel.escuro,
                    alfa: alfa * 0.94,
                    erosao
                  });
                }
                desenharFitaVariavelCel(ctx, ptsRaio, {
                  larguraMax: larg + 6,
                  perfil: (f) => 0.78 + 0.22 * Math.sin(f * Math.PI),
                  corCorpo: palCel.escuro,
                  alfa,
                  erosao
                });
                desenharFitaVariavelCel(ctx, ptsRaio, {
                  larguraMax: larg + 1,
                  perfil: (f) => 0.78 + 0.22 * Math.sin(f * Math.PI),
                  corCorpo: palCel.medio,
                  alfa,
                  erosao
                });
                desenharFitaVariavelCel(ctx, ptsRaio, {
                  larguraMax: larg * 0.65,
                  perfil: (f) => 0.78 + 0.22 * Math.sin(f * Math.PI),
                  corCorpo: palCel.claro,
                  alfa,
                  erosao
                });
                if (erosao < 0.76) {
                  desenharFitaVariavelCel(ctx, ptsRaio, {
                    larguraMax: larg * 0.34,
                    perfil: (f) => 0.82 + 0.18 * Math.sin(f * Math.PI),
                    corCorpo: palCel.nucleo,
                    alfa,
                    erosao: erosao * 1.15
                  });
                }
              } else {
                const larg = esp * 0.92 * (0.92 + 0.1 * Math.sin(tSeg * 28));
                desenharFitaVariavelCel(ctx, ptsFeixe, {
                  larguraMax: larg + 5.5,
                  perfil: (f) => 0.72 + 0.28 * Math.sin(f * Math.PI),
                  corCorpo: palCel.escuro,
                  alfa,
                  erosao
                });
                desenharFitaVariavelCel(ctx, ptsFeixe, {
                  larguraMax: larg,
                  perfil: (f) => 0.72 + 0.28 * Math.sin(f * Math.PI),
                  corCorpo: palCel.medio,
                  alfa,
                  erosao
                });
                desenharFitaVariavelCel(ctx, ptsFeixe, {
                  larguraMax: larg * 0.62,
                  perfil: (f) => 0.76 + 0.24 * Math.sin(f * Math.PI),
                  corCorpo: palCel.claro,
                  alfa,
                  erosao
                });
                if (erosao < 0.78) {
                  desenharFitaVariavelCel(ctx, ptsFeixe, {
                    larguraMax: larg * 0.3,
                    perfil: (f) => 0.8 + 0.2 * Math.sin(f * Math.PI),
                    corCorpo: palCel.nucleo,
                    alfa,
                    erosao: erosao * 1.15
                  });
                }
              }
            }

            // Impacto no destino
            if (avanco > 0.82) {
              const pImp = limitar((p - 0.16) / 0.84, 0, 1);
              if (ehFogo) {
                desenharExplosaoFogoContinua(ctx, tx, ty + 2, esp * 2.15, palFogo, {
                  tempoSeg: tSeg,
                  expansao: easeOutCubic(limitar(pImp / 0.26, 0, 1)),
                  erosao: limitar((pImp - 0.42) / 0.58, 0, 1),
                  alfa: Math.max(0, 1 - pImp * 0.9),
                  escalaY: 0.74,
                  alturaCoroa: 1.2,
                  inclinacao: ux * 0.55,
                  gotas: 3,
                  cfg: cfgFogo
                });
              } else {
                if (pImp < 0.66) {
                  const pi = pImp / 0.66;
                  desenharImpactoPontiagudoCel(ctx, tx, ty, lerp(esp * 0.9, esp * 2.3, easeOutCubic(pi)), palCel, {
                    pose: flip.pose(4, 1),
                    rotacao: ang + flip.quadro * 0.18,
                    escalaX: 1.2,
                    escalaY: 0.85,
                    alfa: Math.max(0, 1 - pi * 1.04),
                    corExterna: palCel.escuro
                  });
                }
                if (cfgCel.nivel !== 'baixa' && pImp < 0.85) {
                  desenharNuvemCel(ctx, tx - ux * 8, ty + 4, esp * lerp(0.55, 1.05, pImp), palCel, {
                    pose: flip.pose(4, 0),
                    luzX: tx,
                    luzY: ty,
                    forcaRim: Math.max(0, 1 - pImp),
                    alfa: Math.max(0, 1 - pImp) * 0.88,
                    erosao: Math.max(0, (pImp - 0.45) / 0.55),
                    cfgCel
                  });
                }
              }
            }

            if (ehFogo) desenharGotasFogo(ctx, gotas, false);
            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // CAMADA 2b: Oclusão frontal — anéis frontais + hélice frontal + anel de impacto
          oclusaoFrontal: () => {
            if (!ehEletrico && !ehFogo && cfgCel.nivel !== 'baixa') {
              for (const seg of extrairHelice(compAtual, tSeg, 0, true)) {
                desenharFitaVariavelCel(ctx, seg, {
                  larguraMax: esp * 0.3,
                  corCorpo: palCel.claro,
                  corContorno: palCel.escuro,
                  corRim: cfgCel.rimLight ? palCel.nucleo : undefined,
                  ladoRim: 1,
                  alfa,
                  erosao
                });
              }
            }

            for (let i = 0; i < posAneis.length; i++) {
              const dA = dist * posAneis[i];
              if (dA > compAtual) continue;
              const ax = ox + ux * dA;
              const ay = oy + uy * dA;
              if (ehFogo) {
                desenharAnelDeFogoContinuo(ctx, ax, ay, esp * 1.25, palFogo, {
                  escalaY: 0.34,
                  rotacao: ang + Math.PI / 2,
                  alturaChama: esp * 0.78,
                  metade: 'frente',
                  tempoSeg: tSeg,
                  erosao,
                  alfa,
                  cfg: cfgFogo
                });
              } else {
                desenharAnelPerspectivaCel(ctx, ax, ay, esp * 1.25, {
                  escalaY: 0.34,
                  rotacao: ang + Math.PI / 2,
                  espessura: 6.5,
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

            if (avanco > 0.82) {
              const pImp = limitar((p - 0.16) / 0.84, 0, 1);
              desenharAnelPerspectivaCel(ctx, tx, ty + 4, lerp(esp * 0.5, esp * 2.45, easeOutCubic(pImp)), {
                escalaY: 0.56,
                espessura: lerp(8, 1.8, pImp),
                metade: 'frente',
                corExterna: palCel.escuro,
                corPrincipal: palCel.claro,
                corBrilho: palCel.nucleo,
                alfa: Math.max(0, 1 - pImp * 0.88),
                erosao: Math.max(0, (pImp - 0.35) / 0.65),
                pose: flip.quadro
              });
            }
          },

          // CAMADA 3: Brilhos suaves offscreen e fagulhas
          topoLighter: () => {
            if (alfa > 0.05) {
              if (ehFogo) {
                desenharBrilhoFogoSuave(ctx, ox, oy, esp * 1.6, esp * 1.4, alfa * 0.58, palFogo, cfgFogo);
                if (avanco > 0.8) {
                  desenharBrilhoFogoSuave(ctx, tx, ty, esp * 2.4, esp * 2.0, alfa * 0.72, palFogo, cfgFogo);
                }
              } else {
                desenharSpriteBrilho(ctx, ox, oy, esp * 1.6, palCel.claro, alfa * 0.55, palCel.nucleo, cfgCel);
                if (avanco > 0.8) {
                  desenharSpriteBrilho(ctx, tx, ty, esp * 2.3, palCel.claro, alfa * 0.72, palCel.nucleo, cfgCel);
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
