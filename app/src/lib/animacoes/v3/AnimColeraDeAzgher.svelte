<script lang="ts">
  import { onMount } from 'svelte';
  import { PALETAS_CEL, type PaletaCel4, type QualidadeAnimacao } from '../elementos';
  import {
    atualizarFragmentosCel,
    cadenciaFlipbook,
    desenharEstilhacoCel,
    desenharFitaVariavelCel,
    desenharFragmentosCel,
    desenharImpactoPontiagudoCel,
    desenharNuvemCel,
    desenharSpriteBrilho,
    desenharSpriteFumaca,
    desenharVolutaCel,
    emitirFragmentosErosao,
    escalarQtdCel,
    executarPipelineCel,
    obterConfigCel,
    type FragmentoCel
  } from '../formas-cel';
  import {
    desenharBrilhoFogoSuave,
    desenharChamaOrganica,
    desenharGotaChama,
    desenharLinhaFluxoFogo,
    obterConfigFogo,
    PALETA_FOGO_SOLAR
  } from '../formas-fogo';
  import {
    easeOutCubic,
    iniciarLoopCanvas,
    lerp,
    limitar,
    type Ponto
  } from '../motor-canvas';

  interface Props {
    /** Coordenada X do centro do fulgor solar de Azgher, em pixels. */
    x: number;
    /** Coordenada Y do centro do fulgor solar em pixels. */
    y: number;
    /** Raio da influência solar em pixels (padrão: 136). */
    raio?: number;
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
    raio = 136,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const caixa = $derived(Math.max(420, raio * 2 + 220));
  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  onMount(() => {
    const cfgCel = obterConfigCel(qualidade);
    const cfgFogo = obterConfigFogo(qualidade);
    const palSolar = PALETA_FOGO_SOLAR;
    const r = raio;
    const escalaY = 0.56; // Perspectiva 3/4 do mapa tático

    // Paleta solar contida: contorno bronze-carvão + 3 tons laranja/ouro + 1 destaque branco-amarelo
    const COR_CONTORNO = '#290b02';
    const COR_BRASA = '#b53208';
    const COR_SOLAR = '#eb6910';
    const COR_OURO = '#ffba24';
    const COR_DESTAQUE = '#fff282';
    const COR_NUCLEO = '#fffef0';

    const palSolCel: PaletaCel4 = {
      ...PALETAS_CEL.luz,
      nucleo: COR_NUCLEO,
      claro: COR_OURO,
      medio: COR_SOLAR,
      escuro: COR_CONTORNO,
      fumacaEscura: '#240c05',
      fumacaMedia: '#5e220c',
      fumacaLuz: '#ffdc6b'
    };

    const fragmentos: FragmentoCel[] = [];

    // 5 fitas solares GRANDES e legíveis em espiral 3D (divididas em trás sin<0 e frente sin>=0),
    // com uma fita frontal dedicada a cruzar o disco solar projetando sombra própria!
    const qtdFitas = cfgCel.nivel === 'baixa' ? 3 : cfgCel.nivel === 'media' ? 4 : 5;
    const fitas = Array.from({ length: qtdFitas }, (_, i) => ({
      baseAng: (i * Math.PI * 2) / qtdFitas + 0.35,
      vel: lerp(2.5, 3.2, (i * 0.43) % 1),
      larg: r * lerp(0.16, 0.22, i % 2 === 0 ? 0.9 : 0.3),
      altIni: i === 0 ? r * 0.02 : lerp(-r * 0.09, r * 0.09, (i * 0.37) % 1),
      inclina: i === 0 ? 0.44 : lerp(0.5, 0.64, (i * 0.59) % 1),
      subida: lerp(r * 0.04, r * 0.11, (i * 0.47) % 1),
      tomCorpo: i % 2 === 0 ? COR_BRASA : COR_SOLAR,
      corRim: i % 2 === 0 ? COR_DESTAQUE : COR_OURO,
      comFluxo: i % 2 === 0
    }));

    // 4 labaredas curvas em S na borda externa do selo
    const qtdChamas = cfgCel.nivel === 'baixa' ? 2 : cfgCel.nivel === 'media' ? 3 : 4;
    const labaredas = Array.from({ length: qtdChamas }, (_, i) => ({
      angBase: (i * Math.PI * 2) / qtdChamas + 0.4,
      distF: lerp(0.8, 0.95, (i * 0.41) % 1),
      largF: lerp(0.14, 0.18, (i * 0.53) % 1),
      altF: lerp(0.34, 0.48, (i * 0.31) % 1),
      semente: i * 2.1 + 0.6
    }));

    // Lascas solares e gotas pequenas mantidas na PERIFERIA (quantidade enxuta para não poluir)
    const qtdOrbitas = cfgCel.nivel === 'baixa' ? 6 : cfgCel.nivel === 'media' ? 9 : 12;
    const orbitas = Array.from({ length: qtdOrbitas }, (_, i) => ({
      ang: (i * Math.PI * 2) / qtdOrbitas,
      dist: r * lerp(0.76, 1.2, (i * 0.67) % 1),
      velAng: lerp(2.2, 3.6, (i * 0.39) % 1),
      velExp: lerp(0.12, 0.28, (i * 0.53) % 1),
      alt: lerp(-r * 0.2, r * 0.14, (i * 0.73) % 1),
      tam: lerp(3.6, 6.8, (i * 0.47) % 1),
      ehGota: i % 3 !== 0,
      pose: i % 4
    }));

    let detonou = false;
    let colapsou = false;
    let acumPart = 0;

    /**
     * Anel solar em perspectiva 3/4 com alta resolução (48 passos/metade — curva 100% lisa,
     * espessura contínua em sin(a) = 0 para junção invisível entre trás e frente).
     */
    const desenharAnelSolarSuave = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      raioAnel: number,
      opcoes: {
        escalaY?: number;
        espessura?: number;
        metade?: 'completo' | 'tras' | 'frente';
        corExterna?: string;
        corPrincipal: string;
        corBrilho?: string;
        alfa?: number;
        erosao?: number;
        pose?: number;
      }
    ) => {
      const {
        escalaY: ey = escalaY,
        espessura = 10,
        metade = 'completo',
        corExterna,
        corPrincipal,
        corBrilho,
        alfa = 1,
        erosao = 0,
        pose = 0
      } = opcoes;
      const er = limitar(erosao, 0, 1);
      if (raioAnel <= 2 || espessura <= 0.4 || alfa <= 0.01 || er >= 0.98) return;

      const aIni = metade === 'tras' ? Math.PI : 0;
      const aFim = metade === 'frente' ? Math.PI : Math.PI * 2;
      const segsTotais = metade === 'completo' ? 96 : 48;

      const desenharArco = (a0: number, a1: number, espB: number, cor: string, offR = 0) => {
        const passos = Math.max(12, Math.round(((a1 - a0) / (Math.PI * 2)) * segsTotais));
        const ext: Ponto[] = [];
        const inn: Ponto[] = [];
        for (let i = 0; i <= passos; i++) {
          const f = i / passos;
          const a = lerp(a0, a1, f);
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          const prof = 0.64 + 0.52 * ((sa + 1) * 0.5);
          const ponta = er > 0.08 ? Math.sin(f * Math.PI) : 1;
          const w = espB * prof * (0.2 + 0.8 * ponta);
          const rE = raioAnel + offR + w * 0.5;
          const rI = Math.max(0.5, raioAnel + offR - w * 0.5);
          ext.push({ x: ca * rE, y: sa * rE * ey });
          inn.push({ x: ca * rI, y: sa * rI * ey });
        }
        ctx.beginPath();
        ctx.moveTo(ext[0].x, ext[0].y);
        for (let i = 1; i < ext.length; i++) ctx.lineTo(ext[i].x, ext[i].y);
        for (let i = inn.length - 1; i >= 0; i--) ctx.lineTo(inn[i].x, inn[i].y);
        ctx.closePath();
        ctx.fillStyle = cor;
        ctx.fill();
      };

      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = limitar(alfa, 0, 1);

      const trechos: Array<[number, number]> = [];
      if (er <= 0.12) {
        trechos.push([aIni, aFim]);
      } else {
        const pedacos = metade === 'completo' ? 6 : 3;
        const passo = (aFim - aIni) / pedacos;
        const gap = passo * limitar((er - 0.12) * 0.88, 0.08, 0.78);
        const shift = (pose % 5) * 0.07;
        for (let k = 0; k < pedacos; k++) {
          const t0 = aIni + k * passo + gap * 0.5 + shift * 0.25;
          const t1 = aIni + (k + 1) * passo - gap * 0.5 + shift * 0.25;
          if (t1 - t0 > 0.05) trechos.push([limitar(t0, aIni, aFim), limitar(t1, aIni, aFim)]);
        }
      }

      for (const [t0, t1] of trechos) {
        if (t1 - t0 <= 0.04) continue;
        if (corExterna) desenharArco(t0, t1, espessura * (1 - er * 0.45) + 3.0, corExterna, 0);
        desenharArco(t0, t1, espessura * (1 - er * 0.5), corPrincipal, 0);
        if (corBrilho) {
          desenharArco(
            t0,
            t1,
            Math.max(1.1, espessura * 0.36 * (1 - er * 0.55)),
            corBrilho,
            -espessura * 0.12
          );
        }
      }
      ctx.restore();
    };

    /**
     * Selo Solar de Azgher simplificado e limpo:
     * - Massa de sombra quente em 3 tons no interior (sem ruído de fios amarelos no clímax!)
     * - Aro solar principal liso (arcos finos dourados apagando na dissipação, sem mancha marrom)
     * - 6 runas solares limpas na faixa externa (frente/trás)
     */
    const desenharSeloSolarLimpo = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      rSelo: number,
      tSeg: number,
      alfaSelo: number,
      alfaSombra: number,
      alfaMioloCarga: number,
      erosao: number,
      metade: 'tras' | 'frente',
      pose: number
    ) => {
      const er = limitar(erosao, 0, 1);
      if (rSelo < 4 || alfaSelo <= 0.01 || er >= 0.98) return;

      // Massa de sombra quente em 3 tons no interior (metade traseira, some antes da dissipação!)
      if (metade === 'tras' && alfaSombra > 0.02) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.globalAlpha = limitar(alfaSombra, 0, 1);

        // Halo suave de ancoragem
        desenharSpriteFumaca(ctx, 0, 0, rSelo * 1.15, rSelo * escalaY * 1.15, '#180602', 0.62);

        // Tom 1: massa externa profunda
        ctx.fillStyle = '#1f0903';
        ctx.beginPath();
        ctx.ellipse(0, 0, rSelo * 0.96, rSelo * escalaY * 0.96, 0, 0, Math.PI * 2);
        ctx.fill();

        // Tom 2: sombra quente intermediária
        ctx.fillStyle = '#3b1305';
        ctx.beginPath();
        ctx.ellipse(0, 0, rSelo * 0.72, rSelo * escalaY * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();

        // Tom 3: brasa suave no miolo (dá profundidade sem poluir com linhas)
        ctx.fillStyle = '#5e2008';
        ctx.beginPath();
        ctx.ellipse(0, 0, rSelo * 0.42, rSelo * escalaY * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();

        // Durante a carga (antes da detonação): 4 marcas solares cardeais + disco solar central
        if (alfaMioloCarga > 0.02) {
          ctx.save();
          ctx.scale(1, escalaY);
          ctx.globalAlpha = limitar(alfaSombra * alfaMioloCarga, 0, 1);
          ctx.rotate(tSeg * 0.55);

          // 4 raios cardeais simples e elegantes (sem estrela de 2 quadrados ruidosa)
          ctx.strokeStyle = COR_OURO;
          ctx.lineWidth = 2.0;
          ctx.lineCap = 'round';
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 2;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * rSelo * 0.34, Math.sin(a) * rSelo * 0.34);
            ctx.lineTo(Math.cos(a) * rSelo * 0.78, Math.sin(a) * rSelo * 0.78);
            ctx.stroke();
          }

          // Disco solar central no chão (alvo da queda)
          ctx.fillStyle = COR_CONTORNO;
          ctx.beginPath();
          ctx.arc(0, 0, rSelo * 0.24, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = COR_OURO;
          ctx.beginPath();
          ctx.arc(0, 0, rSelo * 0.18, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = COR_NUCLEO;
          ctx.beginPath();
          ctx.arc(0, 0, rSelo * 0.09, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      // Aro externo principal liso (na dissipação vira arcos finos dourados limpos sem contorno pesado!)
      desenharAnelSolarSuave(ctx, cx, cy, rSelo, {
        escalaY,
        espessura: lerp(7.2, 2.6, er),
        metade,
        corExterna: er < 0.45 ? COR_CONTORNO : undefined,
        corPrincipal: er < 0.45 ? COR_SOLAR : COR_OURO,
        corBrilho: er < 0.45 ? COR_OURO : COR_NUCLEO,
        alfa: alfaSelo,
        erosao: er,
        pose
      });

      // Aro interno secundário sutil (mais forte na carga, apaga suavemente na dissipação)
      if (cfgCel.nivel !== 'baixa' && er < 0.65) {
        desenharAnelSolarSuave(ctx, cx, cy, rSelo * 0.76, {
          escalaY,
          espessura: lerp(3.4, 1.4, er / 0.65),
          metade,
          corExterna: er < 0.3 ? COR_CONTORNO : undefined,
          corPrincipal: COR_OURO,
          corBrilho: COR_DESTAQUE,
          alfa: alfaSelo * (0.45 + 0.55 * alfaMioloCarga) * (1 - er / 0.65),
          erosao: er,
          pose: pose + 2
        });
      }

      // 6 runas solares limpas na faixa entre os anéis (somem suavemente na dissipação)
      if (er < 0.55) {
        const qR = cfgCel.nivel === 'baixa' ? 4 : 6;
        const alfaRuna = alfaSelo * (1 - er / 0.55) * (0.55 + 0.45 * alfaMioloCarga);
        for (let i = 0; i < qR; i++) {
          const a = (i * Math.PI * 2) / qR + tSeg * 0.72;
          const sa = Math.sin(a);
          if (metade === 'tras' && sa >= 0) continue;
          if (metade === 'frente' && sa < 0) continue;
          const rOrb = rSelo * 0.88;
          const rx = cx + Math.cos(a) * rOrb;
          const ry = cy + sa * rOrb * escalaY;
          const rG = Math.max(4.5, Math.min(8.5, rSelo * 0.095));
          ctx.save();
          ctx.translate(rx, ry);
          ctx.scale(1, Math.max(0.65, escalaY + 0.14));
          ctx.rotate(a + Math.PI / 2);
          ctx.globalAlpha = limitar(alfaRuna, 0, 1);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          const trRuna = () => {
            ctx.beginPath();
            if (i % 3 === 0) {
              ctx.arc(0, 0, rG * 0.48, 0, Math.PI * 2);
              ctx.moveTo(0, -rG * 0.95);
              ctx.lineTo(0, rG * 0.95);
            } else if (i % 3 === 1) {
              ctx.arc(0, 0, rG * 0.68, -Math.PI * 0.7, Math.PI * 0.62);
              ctx.moveTo(-rG * 0.3, 0);
              ctx.lineTo(rG * 0.68, 0);
            } else {
              ctx.moveTo(0, -rG * 0.95);
              ctx.lineTo(rG * 0.68, rG * 0.68);
              ctx.lineTo(-rG * 0.68, rG * 0.68);
              ctx.closePath();
            }
            ctx.stroke();
          };
          ctx.strokeStyle = COR_CONTORNO;
          ctx.lineWidth = Math.max(2.4, rG * 0.4);
          trRuna();
          ctx.strokeStyle = COR_OURO;
          ctx.lineWidth = Math.max(1.3, rG * 0.2);
          trRuna();
          ctx.restore();
        }
      }
    };

    /**
     * Extrai 2 fitas solares longas em hélice fluida descendo ao redor da coluna (44 passos).
     * Na retração pós-impacto (p = 0.30..0.35), vira luz dourada sem fios marrons fantasmas.
     */
    const extrairHeliceColuna = (
      cx: number,
      yTop: number,
      yBot: number,
      raioHel: number,
      faseBase: number,
      tSeg: number,
      erCol: number,
      querFrente: boolean
    ): Ponto[][] => {
      const segs: Ponto[][] = [];
      let atual: Ponto[] = [];
      const passos = 44;
      for (let s = 0; s <= passos; s++) {
        const f = s / passos;
        const a = faseBase + f * Math.PI * 2.15 - tSeg * 6.0;
        const ehFrente = Math.sin(a) >= 0;
        const env = lerp(1.52, 0.48, Math.pow(f, 0.58)) * (1 - erCol * 0.55);
        const rAtual = raioHel * env;
        const px = cx + Math.cos(a) * rAtual;
        const py = lerp(yTop, yBot, f) + Math.sin(a) * rAtual * 0.34;
        if (ehFrente === querFrente) {
          atual.push({ x: px, y: py });
        } else {
          if (atual.length >= 3) segs.push(atual);
          atual = [];
        }
      }
      if (atual.length >= 3) segs.push(atual);
      return segs;
    };

    /**
     * Coluna celestial de luz solar com paredes côncavas em curva Bézier (ampulheta afinando).
     * Ao tocar o alvo (p = 0.30..0.35), dissolve-se em luz amarelo-branco em ponta curva — zero fios fantasmas!
     */
    const desenharColunaSolarBezier = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      yBot: number,
      largBase: number,
      tSeg: number,
      alfa: number,
      erosao: number
    ) => {
      const er = limitar(erosao, 0, 1);
      if (yBot <= 8 || alfa <= 0.01 || er >= 0.96) return;
      const yTop = -8;
      const escEr = Math.pow(1 - er, 1.4);
      const wTop = largBase * 1.46 * escEr;
      const wCintura = largBase * 0.44 * escEr;
      const wBot = largBase * lerp(0.5, 0.14, er) * escEr;

      const trazarFeixe = (escalaW: number, fase: number) => {
        const wt = wTop * escalaW;
        const wc = wCintura * escalaW;
        const wb = wBot * escalaW;
        const sway1 = Math.sin(tSeg * 7.5 + fase) * largBase * 0.15 * escEr;
        const sway2 = Math.cos(tSeg * 9.2 + fase) * largBase * 0.11 * escEr;
        const y1 = lerp(yTop, yBot, 0.36);
        const y2 = lerp(yTop, yBot, 0.76);
        ctx.beginPath();
        ctx.moveTo(cx - wt, yTop);
        ctx.bezierCurveTo(cx - wc * 1.38 + sway1, y1, cx - wc * 0.85 - sway2, y2, cx - wb, yBot);
        ctx.quadraticCurveTo(cx, yBot + Math.max(4, wb * 0.7), cx + wb, yBot);
        ctx.bezierCurveTo(cx + wc * 0.85 - sway2, y2, cx + wc * 1.38 + sway1, y1, cx + wt, yTop);
        ctx.closePath();
        ctx.fill();
      };

      ctx.save();
      ctx.globalAlpha = limitar(alfa, 0, 1);
      if (er < 0.35) {
        ctx.fillStyle = COR_CONTORNO;
        trazarFeixe(1.24, 0);
        ctx.fillStyle = COR_SOLAR;
        trazarFeixe(1.0, 0.3);
      }
      ctx.fillStyle = er < 0.35 ? COR_OURO : COR_DESTAQUE;
      trazarFeixe(er < 0.35 ? 0.64 : 0.85, 0.65);
      ctx.fillStyle = COR_NUCLEO;
      trazarFeixe(0.38, 1.0);
      ctx.restore();
    };

    /**
     * Coroa solar curta e bem curva (8 raios-foice em Bézier) curvados no mesmo sentido da espiral (-curv).
     */
    const desenharCoroaRaiosCurvos = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      rNuc: number,
      compMax: number,
      tSeg: number,
      alfa: number,
      erosao: number,
      qtdRaios: number
    ) => {
      const er = limitar(erosao, 0, 1);
      if (compMax <= 3 || alfa <= 0.01 || er >= 0.96) return;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = limitar(alfa, 0, 1);

      for (let i = 0; i < qtdRaios; i++) {
        const ehPrinc = i % 2 === 0;
        const fracE = (i * 0.6180339) % 1;
        if (er > 0.35 && fracE < (er - 0.35) * 1.35) continue;

        const aBase = (i * Math.PI * 2) / qtdRaios + tSeg * 1.35;
        const osc = Math.sin(i * 2.3 + tSeg * 6.5) * 0.08;
        const comp = compMax * (ehPrinc ? 1.0 : 0.68) * (1 + osc) * (1 - er * 0.45);
        const rBase = rNuc * (1.1 + er * 0.2);
        const curv = ehPrinc ? -0.68 : -0.5;
        const wAng = (ehPrinc ? 0.28 : 0.2) * (1 - er * 0.35);

        const trazarRaio = (escW: number, escC: number, offAng = 0) => {
          const rP = rBase + comp * escC;
          const w = wAng * escW;
          const a0 = aBase - w + offAng;
          const a1 = aBase + w + offAng;
          const aPt = aBase + curv * escC + offAng * 0.45;
          const rM1 = lerp(rBase, rP, 0.46);
          const rM2 = lerp(rBase, rP, 0.8);
          ctx.beginPath();
          ctx.moveTo(Math.cos(a1) * rBase, Math.sin(a1) * rBase);
          ctx.bezierCurveTo(
            Math.cos(aBase + w * 0.52 + curv * 0.22) * rM1,
            Math.sin(aBase + w * 0.52 + curv * 0.22) * rM1,
            Math.cos(aPt + w * 0.28) * rM2,
            Math.sin(aPt + w * 0.28) * rM2,
            Math.cos(aPt) * rP,
            Math.sin(aPt) * rP
          );
          ctx.bezierCurveTo(
            Math.cos(aBase + curv * 0.65 - w * 0.28) * lerp(rBase, rP, 0.64),
            Math.sin(aBase + curv * 0.65 - w * 0.28) * lerp(rBase, rP, 0.64),
            Math.cos(a0 + curv * 0.14) * lerp(rBase, rP, 0.28),
            Math.sin(a0 + curv * 0.14) * lerp(rBase, rP, 0.28),
            Math.cos(a0) * rBase,
            Math.sin(a0) * rBase
          );
          ctx.closePath();
          ctx.fill();
        };

        if (er < 0.55) {
          ctx.fillStyle = COR_CONTORNO;
          trazarRaio(1.22, 1.09);
        }
        ctx.fillStyle = er < 0.5 ? (ehPrinc ? COR_SOLAR : COR_BRASA) : COR_OURO;
        trazarRaio(1.0, 1.0);
        ctx.fillStyle = er < 0.5 ? COR_OURO : COR_DESTAQUE;
        trazarRaio(0.56, 0.86, wAng * 0.24);
        if (cfgCel.nivel !== 'baixa' && er < 0.72) {
          const ptsFluxo: Ponto[] = [];
          for (let s = 0; s <= 6; s++) {
            const u = s / 6;
            const aU = aBase + wAng * 0.24 * (1 - u) + curv * Math.pow(u, 1.15);
            const rU = lerp(rBase * 1.02, rBase + comp * 0.88, u);
            ptsFluxo.push({ x: Math.cos(aU) * rU, y: Math.sin(aU) * rU });
          }
          desenharLinhaFluxoFogo(
            ctx,
            ptsFluxo,
            Math.max(1.6, rNuc * (ehPrinc ? 0.14 : 0.09)),
            COR_DESTAQUE,
            0.94,
            0.26
          );
        }
      }
      ctx.restore();
    };

    /**
     * Núcleo Solar com ANEL DE LUZ GROSSO E LIMPO amarelo-branco em volta da esfera solar quente
     * (equivalente solar ao anel de fótons do Buraco Negro!).
     */
    const desenharNucleoSolar = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      rn: number,
      alfa: number
    ) => {
      if (rn <= 1.8 || alfa <= 0.01) return;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = limitar(alfa, 0, 1);

      // Halo externo dourado-quente (equivalente ao anel lilás externo do Buraco Negro)
      ctx.fillStyle = COR_OURO;
      ctx.beginPath();
      ctx.arc(0, 0, rn * 1.48, 0, Math.PI * 2);
      ctx.fill();

      // ANEL DE LUZ GROSSO amarelo-branco (leitura imediata e limpa!)
      ctx.fillStyle = COR_DESTAQUE;
      ctx.beginPath();
      ctx.arc(0, 0, rn * 1.32, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, rn * 1.18, 0, Math.PI * 2);
      ctx.fill();

      // Esfera solar quente interna (dá contraste para o anel grosso branco-amarelo brilhar!)
      ctx.fillStyle = COR_SOLAR;
      ctx.beginPath();
      ctx.arc(0, 0, rn * 0.86, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = COR_OURO;
      ctx.beginPath();
      ctx.arc(-rn * 0.08, -rn * 0.08, rn * 0.72, 0, Math.PI * 2);
      ctx.fill();

      // Coração incandescente focado no centro da esfera
      ctx.fillStyle = COR_NUCLEO;
      ctx.beginPath();
      ctx.arc(-rn * 0.1, -rn * 0.1, rn * 0.42, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    /**
     * Divide uma fita solar espiral 3D em segmentos contínuos de trás (sin < 0) ou frente (sin >= 0),
     * com 42 passos para curva perfeitamente lisa.
     */
    const extrairSegmentosFitaSolar = (
      cx: number,
      cySol: number,
      fita: (typeof fitas)[number],
      tSeg: number,
      expF: number,
      encolhe: number,
      querFrente: boolean
    ): Ponto[][] => {
      const segs: Ponto[][] = [];
      let atual: Ponto[] = [];
      const passos = 42;
      const rIni = r * 0.2 * expF * encolhe;
      const rFim = r * 1.16 * expF;

      for (let s = 0; s <= passos; s++) {
        const f = s / passos;
        const a = fita.baseAng + tSeg * fita.vel - f * 3.55;
        const dist = lerp(rIni, rFim, Math.pow(f, 0.86));
        const sa = Math.sin(a);
        const ehFrente = sa >= 0;
        const px = cx + Math.cos(a) * dist;
        const py =
          cySol +
          sa * dist * fita.inclina +
          fita.altIni * (1 - f * 0.55) -
          Math.pow(f, 1.45) * fita.subida;

        if (ehFrente === querFrente) {
          atual.push({ x: px, y: py });
        } else {
          if (atual.length >= 3) segs.push(atual);
          atual = [];
        }
      }
      if (atual.length >= 3) segs.push(atual);
      return segs;
    };

    return iniciarLoopCanvas({
      canvas,
      largura: caixa,
      altura: caixa,
      duracaoMs: 2800,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt, largura, altura }) => {
        const cx = largura / 2;
        const cy = altura / 2 + 14;
        const cyChao = cy + r * 0.14;
        const cySol = cy - r * 0.08;
        const tSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);

        atualizarFragmentosCel(fragmentos, dt);

        // Curvas temporais:
        // Carga (0..0.30) | Disparo (0.30..0.46) | Clímax (0.46..0.76) | Colapso & Dissipação luminosa (0.76..1.0)
        const fSelo =
          p < 0.12 ? easeOutCubic(p / 0.12) : p < 0.78 ? 1 : Math.max(0, 1 - (p - 0.78) / 0.22);
        const rSelo = r * 1.05 * easeOutCubic(limitar(p / 0.18, 0, 1));
        const erSelo = p < 0.74 ? 0 : limitar((p - 0.74) / 0.25, 0, 1);
        // Sombra do solo SOME rápido na dissipação (ZERO mancha marrom em t2300/t2650!)
        const alfaSombraChao =
          p < 0.12
            ? easeOutCubic(p / 0.12) * 0.9
            : p < 0.72
              ? 0.9
              : Math.max(0, 1 - (p - 0.72) / 0.12) * 0.9;
        const alfaMioloCarga = p < 0.28 ? 1 : Math.max(0, 1 - (p - 0.28) / 0.1);

        // Coluna celestial fecha em luz até p = 0.35 (ZERO fios marrons fantasmas em t1100!)
        const pCarga = limitar(p / 0.3, 0, 1);
        const yQueda = lerp(Math.max(24, cySol - r * 1.38), cySol, Math.pow(pCarga, 1.25));
        const colAtiva = p < 0.35;
        const erCol = p < 0.3 ? 0 : limitar((p - 0.3) / 0.05, 0, 1);
        const alfaCol = p < 0.06 ? p / 0.06 : p < 0.3 ? 1 : Math.max(0, 1 - (p - 0.3) / 0.05);

        // Redemoinho solar (p = 0.30..0.85) + Colapso luminoso (p = 0.80..1.0)
        const pd = limitar((p - 0.3) / 0.7, 0, 1);
        const expSol = easeOutCubic(limitar(pd / 0.18, 0, 1));
        const expFitas = easeOutCubic(limitar(pd / 0.34, 0, 1));
        const expPerif = easeOutCubic(limitar((pd - 0.06) / 0.3, 0, 1));
        const erVortice = p < 0.72 ? 0 : limitar((p - 0.72) / 0.15, 0, 1);
        const encolheNuc = p < 0.74 ? 1 : Math.max(0, 1 - (p - 0.74) / 0.1);
        const alfaVortice =
          pd < 0.04 ? pd / 0.04 : p < 0.76 ? 1 : Math.max(0, 1 - (p - 0.76) / 0.11);
        const alfaNuvens =
          expPerif * (p < 0.72 ? 1 : Math.max(0, 1 - (p - 0.72) / 0.1));
        const rNucleo = r * 0.215 * expSol * encolheNuc;

        // Colapso solar luminoso (estilo Buraco Negro: p = 0.80..1.0, sem lama marrom!)
        const pColapso = p >= 0.8 ? limitar((p - 0.8) / 0.2, 0, 1) : 0;

        // Órbita das lascas e gotas mantidas na periferia
        if (p >= 0.3 && alfaVortice > 0.02) {
          for (const o of orbitas) {
            o.ang += o.velAng * dt * (0.9 + r / Math.max(36, o.dist));
            o.dist += r * o.velExp * dt * (p > 0.72 ? 1.5 : 0.6);
            o.alt -= r * (p > 0.72 ? 0.32 : 0.1) * dt;
            if (o.dist > r * 1.26) {
              o.dist = r * lerp(0.76, 0.92, Math.random());
              o.ang = Math.random() * Math.PI * 2;
              o.alt = lerp(-r * 0.18, r * 0.14, Math.random());
            }
          }
        }

        // Partículas da carga convergindo das bordas do selo
        if (p < 0.3) {
          acumPart += dt;
          if (acumPart > (cfgCel.nivel === 'baixa' ? 0.09 : 0.036)) {
            acumPart = 0;
            const a = Math.random() * Math.PI * 2;
            const d0 = r * lerp(0.72, 1.04, Math.random());
            const sx = cx + Math.cos(a) * d0;
            const sy = cyChao + Math.sin(a) * d0 * escalaY;
            fragmentos.push({
              x: sx,
              y: sy,
              vx: (cx - sx) * 1.8 - Math.sin(a) * 50,
              vy: (yQueda - sy) * 1.5 - 38,
              atrito: 0.96,
              vida: 0,
              vidaMax: 0.36,
              tamanho: lerp(2.0, 3.8, Math.random()),
              rot: a,
              pose: flip.quadro % 4,
              paleta: palSolCel,
              tipo: 'fagulha-cel',
              corOverride: Math.random() > 0.4 ? COR_DESTAQUE : COR_OURO,
              aditivo: true
            });
          }
        }

        // Explosão do disparo (p = 0.30): enxuta e na borda externa (t1100 limpo!)
        if (p >= 0.3 && !detonou) {
          detonou = true;
          const qEst = escalarQtdCel(8, cfgCel, 4);
          for (let i = 0; i < qEst; i++) {
            const a = (i * Math.PI * 2) / qEst + (Math.random() - 0.5) * 0.2;
            const d0 = r * lerp(0.68, 0.86, Math.random());
            const v = lerp(110, 220, Math.random());
            fragmentos.push({
              x: cx + Math.cos(a) * d0,
              y: cySol + Math.sin(a) * d0 * escalaY,
              vx: Math.cos(a) * v - Math.sin(a) * 65,
              vy: Math.sin(a) * v * 0.62 - lerp(20, 60, Math.random()),
              atrito: 0.91,
              vida: 0,
              vidaMax: lerp(0.24, 0.44, Math.random()),
              tamanho: lerp(4.2, 8.0, Math.random()),
              rot: a,
              vRot: (Math.random() - 0.5) * 5,
              pose: i % 4,
              paleta: palSolCel,
              tipo: 'estilhaco-cel',
              corOverride: COR_OURO,
              aditivo: false
            });
          }
          const qFag = escalarQtdCel(10, cfgCel, 4);
          for (let i = 0; i < qFag; i++) {
            const a = (i * Math.PI * 2) / qFag + Math.random() * 0.25;
            const d0 = r * lerp(0.66, 0.88, Math.random());
            const v = lerp(120, 250, Math.random());
            fragmentos.push({
              x: cx + Math.cos(a) * d0,
              y: cySol + Math.sin(a) * d0 * escalaY,
              vx: Math.cos(a) * v - Math.sin(a) * 75,
              vy: Math.sin(a) * v * 0.62 - lerp(24, 70, Math.random()),
              atrito: 0.91,
              vida: 0,
              vidaMax: lerp(0.24, 0.44, Math.random()),
              tamanho: lerp(2.0, 4.0, Math.random()),
              rot: a,
              pose: i % 4,
              paleta: palSolCel,
              tipo: 'fagulha-cel',
              corOverride: COR_DESTAQUE,
              aditivo: true
            });
          }
        }

        // Brasas luminosas subindo em espiral nas bordas (clímax + dissipação limpa)
        if (p >= 0.36 && p < 0.94) {
          acumPart += dt;
          const cad = p > 0.76 ? (cfgCel.nivel === 'baixa' ? 0.065 : 0.022) : cfgCel.nivel === 'baixa' ? 0.095 : 0.04;
          if (acumPart > cad) {
            acumPart = 0;
            const a = Math.random() * Math.PI * 2;
            const d0 = r * lerp(p > 0.76 ? 0.28 : 0.74, 1.08, Math.random());
            const sx = cx + Math.cos(a) * d0;
            const sy = cyChao + Math.sin(a) * d0 * escalaY;
            fragmentos.push({
              x: sx,
              y: sy,
              vx: -Math.sin(a) * lerp(65, 140, Math.random()) + Math.cos(a) * 28,
              vy: -lerp(75, 165, Math.random()),
              ay: -35,
              atrito: 0.96,
              vida: 0,
              vidaMax: lerp(0.36, 0.68, Math.random()),
              tamanho: lerp(2.2, 4.4, Math.random()),
              rot: a,
              pose: flip.quadro % 4,
              paleta: palSolCel,
              tipo: Math.random() > 0.4 ? 'fagulha-cel' : 'brasa-cel',
              corOverride: Math.random() > 0.3 ? COR_DESTAQUE : COR_NUCLEO,
              aditivo: true
            });
          }
        }

        // Colapso solar luminoso (p = 0.80, estilo Buraco Negro: explosão de brasas/fagulhas douradas!)
        if (p >= 0.8 && !colapsou) {
          colapsou = true;
          emitirFragmentosErosao(
            fragmentos,
            cx,
            cySol,
            escalarQtdCel(14, cfgCel, 5),
            'estilhaco-cel',
            palSolCel,
            {
              velMin: 115,
              velMax: 290,
              raioSpawn: r * 0.14,
              tamMin: 4.5,
              tamMax: 9.5,
              vidaMin: 0.28,
              vidaMax: 0.52,
              ay: -45,
              atrito: 0.92,
              corOverride: COR_DESTAQUE,
              aditivo: false
            }
          );
          emitirFragmentosErosao(
            fragmentos,
            cx,
            cySol,
            escalarQtdCel(20, cfgCel, 6),
            'fagulha-cel',
            palSolCel,
            {
              velMin: 120,
              velMax: 330,
              raioSpawn: r * 0.18,
              tamMin: 2.5,
              tamMax: 5.2,
              vidaMin: 0.3,
              vidaMax: 0.56,
              ay: -55,
              atrito: 0.92,
              corOverride: COR_NUCLEO,
              aditivo: true
            }
          );
        }

        const sh =
          p >= 0.3 && p < 0.44
            ? Math.sin(((p - 0.3) / 0.14) * Math.PI) * (cfgCel.nivel === 'baixa' ? 2.8 : 5.4)
            : 0;
        const sx = sh ? Math.sin(tempoMs * 0.17) * sh : 0;
        const sy = sh ? Math.cos(tempoMs * 0.21) * sh : 0;

        // Pré-calcula segmentos frontais das fitas (usados na sombra projetada sobre o núcleo + desenho frontal!)
        const segsFrontaisPorFita: Array<{ fita: (typeof fitas)[number]; segs: Ponto[][] }> = [];
        if (p >= 0.3 && alfaVortice > 0.01) {
          for (const fita of fitas) {
            segsFrontaisPorFita.push({
              fita,
              segs: extrairSegmentosFitaSolar(cx, cySol, fita, tSeg, expFitas, Math.max(0.45, encolheNuc), true)
            });
          }
        }

        ctx.save();
        ctx.translate(sx, sy);

        executarPipelineCel(ctx, {
          // =====================================================================
          // CAMADA 1: Sombra quente 3 tons + selo limpo (trás) + hélice/fitas/anéis ATRÁS
          // =====================================================================
          fundoEscuro: () => {
            if (fSelo > 0.01) {
              desenharSeloSolarLimpo(
                ctx,
                cx,
                cyChao,
                rSelo,
                tSeg,
                fSelo,
                alfaSombraChao,
                alfaMioloCarga,
                erSelo,
                'tras',
                flip.quadro
              );
            }

            // Carga: 2 fitas longas em hélice fluida ATRÁS da coluna curva
            if (colAtiva && alfaCol > 0.02) {
              const rHel = lerp(22, 42, pCarga);
              for (let h = 0; h < 2; h++) {
                const segs = extrairHeliceColuna(
                  cx,
                  -8,
                  yQueda,
                  rHel,
                  h * Math.PI,
                  tSeg,
                  erCol,
                  false
                );
                for (const pts of segs) {
                  desenharFitaVariavelCel(ctx, pts, {
                    larguraMax: lerp(10, 15, pCarga) * (1 - erCol * 0.7),
                    perfil: (f) => Math.sin(Math.pow(f, 0.65) * Math.PI),
                    corCorpo: erCol > 0.25 ? COR_OURO : h === 0 ? COR_BRASA : COR_SOLAR,
                    corContorno: erCol > 0.25 ? undefined : COR_CONTORNO,
                    corRim: cfgCel.rimLight ? COR_DESTAQUE : undefined,
                    ladoRim: -1,
                    alfa: alfaCol * 0.92,
                    erosao: 0
                  });
                }
              }
              if (p < 0.31) {
                desenharAnelSolarSuave(ctx, cx, yQueda, lerp(24, 46, pCarga), {
                  escalaY: 0.42,
                  espessura: 6.4,
                  metade: 'tras',
                  corExterna: COR_CONTORNO,
                  corPrincipal: COR_SOLAR,
                  corBrilho: COR_DESTAQUE,
                  alfa: alfaCol * 0.92,
                  pose: flip.quadro
                });
              }
            }

            // Redemoinho solar: elementos passando ATRÁS do disco solar
            if (p >= 0.3 && alfaVortice > 0.01) {
              // Onda de choque solar lisa (trás)
              if (pd < 0.52) {
                const po = pd / 0.52;
                desenharAnelSolarSuave(ctx, cx, cyChao, r * lerp(0.32, 1.32, easeOutCubic(po)), {
                  escalaY,
                  espessura: lerp(11.5, 2.2, po),
                  metade: 'tras',
                  corExterna: COR_CONTORNO,
                  corPrincipal: COR_SOLAR,
                  corBrilho: COR_DESTAQUE,
                  alfa: Math.max(0, 1 - po * 0.86) * alfaVortice,
                  erosao: Math.max(0, (po - 0.34) / 0.66),
                  pose: flip.quadro
                });
              }

              // Anel orbital solar liso (espessura contínua com a frente!)
              desenharAnelSolarSuave(
                ctx,
                cx,
                cySol + r * 0.05,
                r * 0.82 * expFitas * (0.48 + 0.52 * encolheNuc),
                {
                  escalaY,
                  espessura: 9.8,
                  metade: 'tras',
                  corExterna: erVortice < 0.4 ? COR_CONTORNO : undefined,
                  corPrincipal: erVortice < 0.4 ? COR_SOLAR : COR_OURO,
                  corBrilho: COR_DESTAQUE,
                  alfa: 0.94 * alfaVortice,
                  erosao: erVortice,
                  pose: flip.quadro
                }
              );

              // Labaredas curvas em S na borda traseira
              if (expPerif > 0.04 && alfaNuvens > 0.02) {
                for (const lb of labaredas) {
                  const a = lb.angBase + tSeg * 1.05;
                  if (Math.sin(a) >= 0) continue;
                  const d = r * lb.distF * expFitas;
                  desenharChamaOrganica(
                    ctx,
                    cx + Math.cos(a) * d,
                    cyChao + Math.sin(a) * d * escalaY,
                    r * lb.largF * expPerif,
                    r * lb.altF * expPerif,
                    palSolar,
                    {
                      angulo: -Math.PI / 2 - Math.cos(a) * 0.36,
                      tempoSeg: tSeg,
                      semente: lb.semente,
                      alfa: alfaNuvens * 0.92,
                      erosao: erVortice,
                      gotas: 1,
                      brilho: false,
                      ondulacao: 1.08,
                      cfg: cfgFogo
                    }
                  );
                }
              }

              // 5 Fitas solares GRANDES em espiral passando ATRÁS do núcleo solar
              for (const fita of fitas) {
                const segsTras = extrairSegmentosFitaSolar(
                  cx,
                  cySol,
                  fita,
                  tSeg,
                  expFitas,
                  Math.max(0.45, encolheNuc),
                  false
                );
                for (const pts of segsTras) {
                  desenharFitaVariavelCel(ctx, pts, {
                    larguraMax: fita.larg * 0.92,
                    perfil: (f) => Math.sin(Math.pow(f, 0.56) * Math.PI) * lerp(1.15, 0.52, f),
                    corCorpo: erVortice > 0.4 ? COR_OURO : fita.tomCorpo,
                    corContorno: erVortice > 0.5 ? undefined : COR_CONTORNO,
                    corRim: cfgCel.rimLight ? fita.corRim : undefined,
                    ladoRim: -1,
                    alfa: 0.96 * alfaVortice,
                    erosao: erVortice
                  });
                }
              }

              // Lascas e gotas na periferia traseira
              for (const o of orbitas) {
                if (Math.sin(o.ang) >= 0) continue;
                const ox = cx + Math.cos(o.ang) * o.dist * expFitas;
                const oy = cySol + Math.sin(o.ang) * o.dist * expFitas * escalaY + o.alt;
                if (o.ehGota) {
                  desenharGotaChama(
                    ctx,
                    ox,
                    oy,
                    o.tam * 0.44,
                    o.tam * 1.45,
                    o.ang + Math.PI * 0.45,
                    0.46,
                    palSolar,
                    { alfa: 0.88 * alfaVortice, comMiolo: false }
                  );
                } else {
                  desenharEstilhacoCel(ctx, ox, oy, o.tam * 0.85, o.ang + Math.PI * 0.5, palSolCel, {
                    pose: o.pose,
                    alfa: 0.88 * alfaVortice,
                    corPrincipal: COR_OURO,
                    corSombra: COR_CONTORNO
                  });
                }
              }
            }
          },

          // =====================================================================
          // CAMADA 2a: Coluna (carga) + Coroa curta + Núcleo com ANEL DE LUZ GROSSO + Colapso luminoso
          // =====================================================================
          corpoCel: () => {
            if (colAtiva && alfaCol > 0.02) {
              desenharColunaSolarBezier(
                ctx,
                cx,
                yQueda,
                lerp(18, 36, pCarga),
                tSeg,
                alfaCol,
                erCol
              );

              if (p < 0.31) {
                const rDesc = lerp(14, 24, easeOutCubic(pCarga)) * (1 + flip.tremor(3) * 0.035);
                desenharCoroaRaiosCurvos(
                  ctx,
                  cx,
                  yQueda,
                  rDesc,
                  rDesc * 0.9,
                  tSeg * 1.4,
                  alfaCol * 0.95,
                  0,
                  cfgCel.nivel === 'baixa' ? 6 : 8
                );
                desenharNucleoSolar(ctx, cx, yQueda, rDesc, alfaCol);
              }
            }

            if (p >= 0.3) {
              // Breve clarão pontiagudo na ignição (0.30..0.34)
              if (p < 0.34) {
                const pi = (p - 0.3) / 0.04;
                desenharImpactoPontiagudoCel(
                  ctx,
                  cx,
                  cySol,
                  r * lerp(0.5, 1.15, easeOutCubic(pi)),
                  palSolCel,
                  {
                    pose: flip.pose(4, 1),
                    rotacao: flip.tempoPose * 2.4,
                    escalaY: 0.82,
                    alfa: Math.max(0, 1 - pi * 1.05),
                    corExterna: COR_CONTORNO
                  }
                );
              }

              // Núcleo Solar com anel de luz grosso + coroa curva curta
              if (alfaVortice > 0.02 && rNucleo > 2) {
                const rn = rNucleo * (1 + flip.tremor(11) * 0.035);
                desenharCoroaRaiosCurvos(
                  ctx,
                  cx,
                  cySol,
                  rn,
                  r * 0.34 * expSol * (0.35 + 0.65 * encolheNuc),
                  tSeg,
                  alfaVortice,
                  erVortice,
                  cfgCel.nivel === 'baixa' ? 6 : 8
                );
                desenharNucleoSolar(ctx, cx, cySol, rn, alfaVortice);
              }

              // Colapso solar luminoso (p = 0.80..1.0 · estilo Buraco Negro, ZERO lama marrom!)
              if (p >= 0.8) {
                const fadeC = Math.pow(1 - pColapso, 1.25);
                // Estrela/clarão solar pontiagudo expandindo e se apagando limpo
                desenharImpactoPontiagudoCel(
                  ctx,
                  cx,
                  cySol,
                  r * lerp(0.24, 1.08, easeOutCubic(pColapso)),
                  palSolCel,
                  {
                    pose: flip.pose(4, 2),
                    rotacao: pColapso * 1.35,
                    escalaY: 0.78,
                    alfa: fadeC,
                    corExterna: COR_SOLAR
                  }
                );
                // Anel fino luminoso dourado-branco expandindo e quebrando em arcos finos
                desenharAnelSolarSuave(ctx, cx, cyChao, r * lerp(0.22, 1.36, easeOutCubic(pColapso)), {
                  escalaY,
                  espessura: lerp(10.5, 2.0, pColapso),
                  metade: 'completo',
                  corExterna: undefined,
                  corPrincipal: COR_OURO,
                  corBrilho: COR_NUCLEO,
                  alfa: fadeC * 0.95,
                  erosao: pColapso * 0.82,
                  pose: flip.quadro
                });
              }
            }

            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          // =====================================================================
          // CAMADA 2b: OCLUSÃO FRONTAL — sombra projetada no núcleo + fitas grandes NA FRENTE!
          // =====================================================================
          oclusaoFrontal: () => {
            if (fSelo > 0.01) {
              desenharSeloSolarLimpo(
                ctx,
                cx,
                cyChao,
                rSelo,
                tSeg,
                fSelo,
                0,
                alfaMioloCarga,
                erSelo,
                'frente',
                flip.quadro
              );
            }

            // Carga: 2 fitas em hélice fluida NA FRENTE da coluna
            if (colAtiva && alfaCol > 0.02) {
              const rHel = lerp(22, 42, pCarga);
              for (let h = 0; h < 2; h++) {
                const segs = extrairHeliceColuna(
                  cx,
                  -8,
                  yQueda,
                  rHel,
                  h * Math.PI,
                  tSeg,
                  erCol,
                  true
                );
                for (const pts of segs) {
                  desenharFitaVariavelCel(ctx, pts, {
                    larguraMax: lerp(12, 18, pCarga) * (1 - erCol * 0.7),
                    perfil: (f) => Math.sin(Math.pow(f, 0.65) * Math.PI),
                    corCorpo: erCol > 0.25 ? COR_DESTAQUE : h === 0 ? COR_BRASA : COR_SOLAR,
                    corContorno: erCol > 0.25 ? undefined : COR_CONTORNO,
                    corRim: cfgCel.rimLight ? COR_NUCLEO : undefined,
                    ladoRim: 1,
                    alfa: alfaCol,
                    erosao: 0
                  });
                }
              }
              if (p < 0.31) {
                desenharAnelSolarSuave(ctx, cx, yQueda, lerp(24, 46, pCarga), {
                  escalaY: 0.42,
                  espessura: 6.4,
                  metade: 'frente',
                  corExterna: COR_CONTORNO,
                  corPrincipal: COR_OURO,
                  corBrilho: COR_NUCLEO,
                  alfa: alfaCol,
                  pose: flip.quadro
                });
              }
            }

            if (p < 0.3 || alfaVortice <= 0.01) return;

            // Sombra própria projetada pelas fitas frontais DIRETAMENTE sobre o disco solar luminoso!
            if (rNucleo > 3 && erVortice < 0.55) {
              const rn = rNucleo * (1 + flip.tremor(11) * 0.035);
              ctx.save();
              ctx.beginPath();
              ctx.arc(cx, cySol, rn * 1.44, 0, Math.PI * 2);
              ctx.clip();
              for (const item of segsFrontaisPorFita) {
                for (const pts of item.segs) {
                  const ptsSombra = pts.map((pt) => ({ x: pt.x + 2, y: pt.y + 7 }));
                  desenharFitaVariavelCel(ctx, ptsSombra, {
                    larguraMax: item.fita.larg * 1.12,
                    perfil: (f) => Math.sin(Math.pow(f, 0.54) * Math.PI) * lerp(1.16, 0.52, f),
                    corCorpo: '#521704',
                    alfa: 0.46 * alfaVortice * (1 - erVortice / 0.55),
                    erosao: erVortice
                  });
                }
              }
              ctx.restore();
            }

            // 5 Fitas solares GRANDES cruzando NA FRENTE do disco solar
            for (const item of segsFrontaisPorFita) {
              const { fita, segs } = item;
              for (const pts of segs) {
                desenharFitaVariavelCel(ctx, pts, {
                  larguraMax: fita.larg * 1.15,
                  perfil: (f) => Math.sin(Math.pow(f, 0.54) * Math.PI) * lerp(1.18, 0.52, f),
                  corCorpo: erVortice > 0.4 ? COR_OURO : fita.tomCorpo,
                  corContorno: erVortice > 0.5 ? undefined : COR_CONTORNO,
                  corRim: cfgCel.rimLight ? fita.corRim : undefined,
                  ladoRim: 1,
                  alfa: alfaVortice,
                  erosao: erVortice
                });
                if (fita.comFluxo && cfgCel.nivel !== 'baixa' && erVortice < 0.58 && pts.length >= 6) {
                  desenharLinhaFluxoFogo(
                    ctx,
                    pts,
                    fita.larg * 0.22 * (1 - erVortice * 0.65),
                    COR_DESTAQUE,
                    alfaVortice * 0.88,
                    0.32
                  );
                }
              }
            }

            // Metade frontal do anel orbital solar (mesma espessura base 9.8 → junção sem degrau!)
            desenharAnelSolarSuave(
              ctx,
              cx,
              cySol + r * 0.05,
              r * 0.82 * expFitas * (0.48 + 0.52 * encolheNuc),
              {
                escalaY,
                espessura: 9.8,
                metade: 'frente',
                corExterna: erVortice < 0.4 ? COR_CONTORNO : undefined,
                corPrincipal: COR_OURO,
                corBrilho: COR_NUCLEO,
                alfa: alfaVortice,
                erosao: erVortice,
                pose: flip.quadro
              }
            );

            // Onda de choque frontal (mesma espessura base da traseira → sem degrau!)
            if (pd < 0.52) {
              const po = pd / 0.52;
              desenharAnelSolarSuave(ctx, cx, cyChao, r * lerp(0.32, 1.32, easeOutCubic(po)), {
                escalaY,
                espessura: lerp(11.5, 2.2, po),
                metade: 'frente',
                corExterna: COR_CONTORNO,
                corPrincipal: COR_OURO,
                corBrilho: COR_NUCLEO,
                alfa: Math.max(0, 1 - po * 0.84) * alfaVortice,
                erosao: Math.max(0, (po - 0.34) / 0.66),
                pose: flip.quadro
              });
            }

            // Labaredas curvas em S e nuvens abrasadas (somem antes do colapso para ZERO lama marrom!)
            if (alfaNuvens > 0.02) {
              for (const lb of labaredas) {
                const a = lb.angBase + tSeg * 1.05;
                const sa = Math.sin(a);
                if (sa < 0) continue;
                const d = r * lb.distF * expFitas;
                const escFlanco = lerp(0.55, 0.95, Math.abs(Math.cos(a)));
                desenharChamaOrganica(
                  ctx,
                  cx + Math.cos(a) * d,
                  cyChao + sa * d * escalaY,
                  r * lb.largF * escFlanco * expPerif,
                  r * lb.altF * escFlanco * expPerif,
                  palSolar,
                  {
                    angulo: -Math.PI / 2 - Math.cos(a) * 0.38,
                    tempoSeg: tSeg,
                    semente: lb.semente + 0.5,
                    alfa: alfaNuvens * 0.94,
                    erosao: erVortice,
                    gotas: 1,
                    brilho: false,
                    ondulacao: 1.08,
                    cfg: cfgFogo
                  }
                );
              }

              const qtdNuv = cfgCel.nivel === 'baixa' ? 3 : 4;
              for (let k = 0; k < qtdNuv; k++) {
                const a =
                  lerp(0.32, Math.PI - 0.32, (k + 0.5) / qtdNuv) + Math.sin(tSeg * 1.6 + k * 1.3) * 0.14;
                const d = r * lerp(0.76, 0.98, (k % 2) * 0.72) * expFitas;
                const tamN = r * lerp(0.14, 0.19, (k * 0.63) % 1) * expPerif;
                desenharNuvemCel(
                  ctx,
                  cx + Math.cos(a) * d,
                  cyChao + Math.sin(a) * d * escalaY + 4,
                  tamN,
                  palSolCel,
                  {
                    pose: (k + Math.floor(flip.quadro / 3)) % 4,
                    rotacao: a * 0.45,
                    luzX: cx,
                    luzY: cySol,
                    forcaRim: 1.0,
                    alfa: 0.94 * alfaNuvens,
                    erosao: erVortice,
                    cfgCel
                  }
                );
              }

              if (cfgCel.camadasExtras) {
                for (let v = 0; v < 3; v++) {
                  const av = tSeg * 2.3 + (v * Math.PI * 2) / 3;
                  if (Math.sin(av) < -0.05) continue;
                  const d = r * lerp(0.62, 0.82, (v % 2) * 0.6) * expFitas;
                  desenharVolutaCel(
                    ctx,
                    cx + Math.cos(av) * d,
                    cySol + Math.sin(av) * d * escalaY + 6,
                    r * 0.16 * expPerif,
                    av + Math.PI * 0.5,
                    COR_CONTORNO,
                    COR_OURO,
                    { pose: flip.pose(3, v), alfa: 0.94 * alfaNuvens }
                  );
                }
              }
            }

            // Lascas e gotas frontais (periferia)
            for (const o of orbitas) {
              if (Math.sin(o.ang) < 0) continue;
              const ox = cx + Math.cos(o.ang) * o.dist * expFitas;
              const oy = cySol + Math.sin(o.ang) * o.dist * expFitas * escalaY + o.alt;
              if (o.ehGota) {
                desenharGotaChama(
                  ctx,
                  ox,
                  oy,
                  o.tam * 0.5,
                  o.tam * 1.6,
                  o.ang + Math.PI * 0.45,
                  0.48,
                  palSolar,
                  { alfa: alfaVortice, comMiolo: true }
                );
              } else {
                desenharEstilhacoCel(ctx, ox, oy, o.tam, o.ang + Math.PI * 0.5, palSolCel, {
                  pose: o.pose,
                  alfa: alfaVortice,
                  corPrincipal: COR_DESTAQUE,
                  corSombra: COR_CONTORNO
                });
              }
            }
          },

          // =====================================================================
          // CAMADA 3: Topo 'lighter' CONTIDO — núcleo solar, colapso luminoso e brasas!
          // =====================================================================
          topoLighter: () => {
            if (p < 0.34 && alfaCol > 0.02) {
              desenharSpriteBrilho(
                ctx,
                cx,
                yQueda,
                lerp(32, 68, pCarga),
                COR_OURO,
                0.7 * alfaCol,
                COR_NUCLEO,
                cfgCel
              );
            }
            if (p >= 0.3 && alfaVortice > 0.02 && rNucleo > 2) {
              desenharBrilhoFogoSuave(
                ctx,
                cx,
                cySol,
                rNucleo * 2.5,
                rNucleo * 2.15,
                0.48 * alfaVortice,
                palSolar,
                cfgFogo
              );
              desenharSpriteBrilho(
                ctx,
                cx,
                cySol,
                rNucleo * 2.45,
                COR_DESTAQUE,
                0.68 * alfaVortice,
                '#ffffff',
                cfgCel
              );
            }
            // Brilho limpo do colapso solar (p = 0.80..1.0)
            if (p >= 0.8) {
              desenharSpriteBrilho(
                ctx,
                cx,
                cySol,
                r * lerp(0.45, 1.25, easeOutCubic(pColapso)),
                COR_OURO,
                Math.pow(1 - pColapso, 1.3) * 0.82,
                '#ffffff',
                cfgCel
              );
            }
            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, true);
          }
        });

        ctx.restore();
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
