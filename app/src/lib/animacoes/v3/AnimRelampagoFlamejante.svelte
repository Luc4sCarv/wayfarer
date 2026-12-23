<script lang="ts">
  import { onMount } from 'svelte';
  import { PALETAS_CEL, type PaletaCel4, type QualidadeAnimacao } from '../elementos';
  import {
    atualizarFragmentosCel,
    cadenciaFlipbook,
    desenharAnelPerspectivaCel,
    desenharFitaVariavelCel,
    desenharFragmentosCel,
    desenharNuvemCel,
    desenharSpriteBrilho,
    desenharSpriteFumaca,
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
    PALETA_FOGO_PADRAO,
    type PaletaFogoContinuo
  } from '../formas-fogo';
  import {
    criarRng,
    easeOutCubic,
    iniciarLoopCanvas,
    lerp,
    limitar,
    type Ponto
  } from '../motor-canvas';

  interface Props {
    /** Ponto de origem (conjurador) em pixels. */
    de: Ponto;
    /** Ponto de detonação da rajada mista de Reynard, em pixels. */
    para: Ponto;
    /** Raio da explosão mista (fogo + relâmpago) em pixels (padrão: 118). */
    raio?: number;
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
    raio = 118,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const margem = $derived(raio + 175);
  const caixa = $derived.by(() => {
    const minX = Math.min(de.x, para.x) - margem;
    const minY = Math.min(de.y, para.y) - margem;
    const maxX = Math.max(de.x, para.x) + margem;
    const maxY = Math.max(de.y, para.y) + margem;
    return { x: minX, y: minY, w: Math.max(360, maxX - minX), h: Math.max(360, maxY - minY) };
  });

  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  interface VerticeOrganico {
    x: number;
    y: number;
    ponta?: boolean;
  }

  interface RamoRaio {
    pts: Ponto[];
    largBase: number;
    largPonta: number;
    nivel: 1 | 2 | 3;
  }

  interface ArcoChaoDef {
    angIni: number;
    curva: number;
    raioMaxF: number;
    elevF: number;
    semente: number;
    frente: boolean;
  }

  interface LinguaAuxDef {
    ang: number;
    distF: number;
    largF: number;
    altF: number;
    velSub: number;
    semente: number;
    frente: boolean;
  }

  interface NuvemSubidaDef {
    ang: number;
    distF: number;
    raioF: number;
    velSub: number;
    atraso: number;
    pose: number;
    frente: boolean;
    rimAzul: boolean;
  }

  onMount(() => {
    const cfgCel = obterConfigCel(qualidade);
    const cfgFogo = obterConfigFogo(qualidade);
    const escalaY = 0.56;

    // Paleta contida: fogo em vermelho-brasa/laranja/amarelo-fluxo + raio em azul-elétrico/ciano/branco
    const COR_FOGO_CONTORNO = '#3a0c05';
    const COR_FOGO_BRASA = '#b82809';
    const COR_FOGO_EXT = '#e84812';
    const COR_FOGO_MED = '#ff851b';
    const COR_FOGO_DESTAQUE = '#ffe354';
    const COR_FOGO_MIOLO = '#fff9d1';

    const COR_RAIO_CONTORNO = '#0b1844';
    const COR_RAIO_AZUL = '#1c8cff';
    const COR_RAIO_CIANO = '#8aefff';
    const COR_RAIO_NUCLEO = '#f8feff';

    const palFogo: PaletaFogoContinuo = {
      ...PALETA_FOGO_PADRAO,
      borda: COR_FOGO_CONTORNO,
      externo: COR_FOGO_EXT,
      medio: COR_FOGO_MED,
      destaque: COR_FOGO_DESTAQUE,
      miolo: COR_FOGO_MIOLO,
      brilho: '#ff6f1c',
      fumacaEscura: '#1d1218',
      fumacaMedia: '#472e34',
      fumacaLuz: '#ff9b4a'
    };

    const palFogoCel: PaletaCel4 = {
      ...PALETAS_CEL.fogo,
      nucleo: COR_FOGO_MIOLO,
      claro: COR_FOGO_DESTAQUE,
      medio: COR_FOGO_EXT,
      escuro: COR_FOGO_CONTORNO,
      fumacaEscura: '#1d1218',
      fumacaMedia: '#472e34',
      fumacaLuz: '#ff9b4a'
    };

    const palRaioCel: PaletaCel4 = {
      ...PALETAS_CEL.eletricidade,
      nucleo: COR_RAIO_NUCLEO,
      claro: COR_RAIO_CIANO,
      medio: COR_RAIO_AZUL,
      escuro: COR_RAIO_CONTORNO,
      fumacaEscura: '#141b30',
      fumacaMedia: '#33456b',
      fumacaLuz: '#8aefff'
    };

    const ox = de.x - caixa.x;
    const oy = de.y - caixa.y;
    const tx = para.x - caixa.x;
    const ty = para.y - caixa.y;
    const dx = tx - ox;
    const dy = ty - oy;
    const dist = Math.max(48, Math.hypot(dx, dy));
    const ang = Math.atan2(dy, dx);
    const ux = dx / dist;
    const uy = dy / dist;
    const nx = -uy;
    const ny = ux;
    const dirFluxo = ux >= 0 ? 1 : -1;

    const fragmentos: FragmentoCel[] = [];

    // Fios de energia puxados para o orbe na carga
    const qtdFiosCarga = cfgCel.nivel === 'baixa' ? 4 : cfgCel.nivel === 'media' ? 6 : 8;
    const fiosCarga = Array.from({ length: qtdFiosCarga }, (_, i) => ({
      angBase: (i * Math.PI * 2) / qtdFiosCarga + 0.25,
      distIni: lerp(78, 118, (i * 0.43) % 1),
      curv: (i % 2 === 0 ? 1 : -1) * lerp(0.55, 0.95, (i * 0.61) % 1),
      fase: i * 0.37,
      eletrico: i % 2 === 1
    }));

    // 5 arcos de raio curvos rastejando sobre a elipse 3/4 do chão (2 atrás, 3 na frente)
    const arcosChao: ArcoChaoDef[] = [
      { angIni: -2.42, curva: -0.62, raioMaxF: 1.26, elevF: 0.1, semente: 103, frente: false },
      { angIni: -0.68, curva: 0.58, raioMaxF: 1.28, elevF: 0.11, semente: 211, frente: false },
      { angIni: 0.22, curva: 0.68, raioMaxF: 1.34, elevF: 0.12, semente: 317, frente: true },
      { angIni: 1.48, curva: 0.52, raioMaxF: 1.22, elevF: 0.1, semente: 431, frente: true },
      { angIni: 2.52, curva: -0.66, raioMaxF: 1.32, elevF: 0.12, semente: 547, frente: true }
    ];

    // Línguas orgânicas volumosas ao redor do foco (trás + frente; se desfazem subindo na dissipação!)
    const qtdLing = cfgCel.nivel === 'baixa' ? 4 : cfgCel.nivel === 'media' ? 6 : 7;
    const linguasAux: LinguaAuxDef[] = Array.from({ length: qtdLing }, (_, i) => {
      const fr = i % 2 === 0;
      const idxLado = Math.floor(i / 2);
      const totLado = Math.max(1, Math.ceil(qtdLing / 2));
      return {
        ang: fr
          ? lerp(0.28, Math.PI - 0.28, (idxLado + 0.5) / totLado)
          : lerp(-Math.PI + 0.38, -0.38, (idxLado + 0.5) / totLado),
        distF: lerp(0.42, 0.82, (i * 0.43) % 1),
        largF: lerp(0.26, 0.38, (i * 0.61) % 1),
        altF: lerp(0.58, 0.88, (i * 0.37) % 1),
        velSub: lerp(0.32, 0.62, (i * 0.53) % 1),
        semente: i * 1.9 + 0.4,
        frente: fr
      };
    });

    // Nuvens cel-shaded 3 tons (volume no impacto + fumaça subindo rica na dissipação t2300/t2650!)
    const qtdNuvens = cfgCel.nivel === 'baixa' ? 5 : cfgCel.nivel === 'media' ? 7 : 9;
    const nuvensRim: NuvemSubidaDef[] = Array.from({ length: qtdNuvens }, (_, i) => {
      const a = (i * Math.PI * 2) / qtdNuvens + 0.26;
      return {
        ang: a,
        frente: Math.sin(a) >= 0.04,
        distF: lerp(0.68, 1.04, (i * 0.47) % 1),
        raioF: lerp(0.2, 0.28, (i * 0.63) % 1),
        velSub: lerp(0.38, 0.82, (i * 0.39) % 1),
        atraso: (i % 3) * 0.08,
        pose: i % 4,
        rimAzul: i % 2 === 1
      };
    });

    let disparou = false;
    let detonou = false;
    let acumCarga = 0;
    let acumFeixe = 0;
    let acumDissip = 0;

    /* ------------------------------------------------------------------------
       Helpers geométricos: Catmull-Rom suave + recortes orgânicos
       ------------------------------------------------------------------------ */

    const adicionarContornoSuave = (ctx: CanvasRenderingContext2D, pts: VerticeOrganico[]) => {
      const n = pts.length;
      if (n < 3) return;
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 0; i < n; i++) {
        const p0 = pts[(i - 1 + n) % n];
        const p1 = pts[i];
        const p2 = pts[(i + 1) % n];
        const p3 = pts[(i + 2) % n];
        const t1 = p1.ponta ? 0.05 : 0.24;
        const t2 = p2.ponta ? 0.05 : 0.24;
        ctx.bezierCurveTo(
          p1.x + (p2.x - p0.x) * t1,
          p1.y + (p2.y - p0.y) * t1,
          p2.x - (p3.x - p1.x) * t2,
          p2.y - (p3.y - p1.y) * t2,
          p2.x,
          p2.y
        );
      }
      ctx.closePath();
    };

    const adicionarRecorteGota = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      rotA: number,
      curv = 0.28
    ) => {
      if (rx <= 0.7 || ry <= 0.7) return;
      const ca = Math.cos(rotA);
      const sa = Math.sin(rotA);
      const rot = (lx: number, ly: number): VerticeOrganico => ({
        x: cx + lx * ca - ly * sa,
        y: cy + lx * sa + ly * ca
      });
      adicionarContornoSuave(ctx, [
        { ...rot(0, -ry * 1.15), ponta: true },
        rot(rx * 0.92 + curv * rx, -ry * 0.14),
        rot(rx * 0.62, ry * 0.86),
        rot(-curv * rx * 0.38, ry * 0.96),
        rot(-rx * 0.82 + curv * rx * 0.48, ry * 0.2),
        rot(-rx * 0.56 + curv * rx, -ry * 0.46)
      ]);
    };

    /* ------------------------------------------------------------------------
       Sistema de Raio Grosso & Hierárquico (modelo AnimRelampago, fluido!)
       Tronco principal GROSSO afinando + ramos secundários + forquilhas terciárias
       ------------------------------------------------------------------------ */

    /** Gera curva elétrica fluida: onda suave + desvios controlados (sem ângulos duros/serrote). */
    const gerarRaioSuave = (
      ptsGuia: Ponto[],
      deslocOnda: number,
      deslocQuebra: number,
      semente: number,
      escalaVert = 1
    ): Ponto[] => {
      const n = ptsGuia.length;
      if (n < 2) return ptsGuia;
      const rng = criarRng(semente);
      const fase1 = rng() * Math.PI * 2;
      const fase2 = rng() * Math.PI * 2;
      const res: Ponto[] = [ptsGuia[0]];
      let acum = 0;

      for (let i = 1; i < n - 1; i++) {
        const f = i / (n - 1);
        const pv = ptsGuia[i - 1];
        const nxP = ptsGuia[i + 1];
        const pdx = nxP.x - pv.x;
        const pdy = nxP.y - pv.y;
        const d = Math.hypot(pdx, pdy) || 1;
        const pnx = -pdy / d;
        const pny = pdx / d;
        const env = Math.sin(f * Math.PI);
        const onda =
          Math.sin(f * Math.PI * 1.9 + fase1) * deslocOnda * 0.72 +
          Math.cos(f * Math.PI * 3.1 + fase2) * deslocOnda * 0.28;
        acum = acum * 0.58 + (rng() - 0.5) * 2 * deslocQuebra;
        const off = (onda + acum) * (0.18 + 0.82 * env);
        res.push({
          x: ptsGuia[i].x + pnx * off,
          y: ptsGuia[i].y + pny * off * escalaVert
        });
      }
      res.push(ptsGuia[n - 1]);
      return res;
    };

    /** Gera árvore hierárquica: tronco grosso + ramos secundários em forquilha + terciários finos. */
    const gerarArvoreRaio = (
      tronco: Ponto[],
      largBase: number,
      largPonta: number,
      qtdSec: number,
      compBase: number,
      angDir: number | null,
      semente: number,
      escalaVert = 1
    ): RamoRaio[] => {
      const ramos: RamoRaio[] = [{ pts: tronco, largBase, largPonta, nivel: 1 }];
      if (tronco.length < 4 || qtdSec <= 0) return ramos;

      const rng = criarRng(semente);
      const qTerc = cfgCel.nivel === 'baixa' ? 0 : cfgCel.nivel === 'media' ? 1 : 2;

      for (let r = 0; r < qtdSec; r++) {
        const fracIdx = lerp(0.16, 0.78, (r + 0.5) / qtdSec) + (rng() - 0.5) * 0.06;
        const idx = limitar(Math.round(fracIdx * (tronco.length - 1)), 1, tronco.length - 2);
        const p0 = tronco[idx];
        const pv = tronco[Math.max(0, idx - 1)];
        const nxP = tronco[Math.min(tronco.length - 1, idx + 1)];
        const angLoc = angDir !== null ? angDir : Math.atan2(nxP.y - pv.y, nxP.x - pv.x);
        const lado = r % 2 === 0 ? 1 : -1;
        const aSec = angLoc + lado * lerp(0.36, 0.74, rng());
        const compSec = compBase * lerp(0.24, 0.4, rng()) * lerp(1.06, 0.65, idx / tronco.length);
        const guiaSec: Ponto[] = [];
        for (let s = 0; s <= 6; s++) {
          const u = s / 6;
          const curv = aSec + lado * 0.14 * u;
          guiaSec.push({
            x: p0.x + Math.cos(curv) * compSec * u,
            y: p0.y + Math.sin(curv) * compSec * u * escalaVert
          });
        }
        const ptsSec = gerarRaioSuave(guiaSec, compSec * 0.06, compSec * 0.032, semente + r * 47 + 11, escalaVert);
        const fTronco = idx / (tronco.length - 1);
        const wSec = lerp(largBase, largPonta, fTronco) * lerp(0.44, 0.54, rng());
        ramos.push({ pts: ptsSec, largBase: wSec, largPonta: 0.3, nivel: 2 });

        for (let t = 0; t < qTerc; t++) {
          if (ptsSec.length < 4 || (t === 1 && rng() < 0.45)) continue;
          const pt0 = ptsSec[t === 0 ? 2 : 3];
          const ladoT = (r + t) % 2 === 0 ? -1 : 1;
          const aTerc = aSec + ladoT * lerp(0.34, 0.66, rng());
          const compTerc = compSec * lerp(0.38, 0.55, rng());
          const guiaT: Ponto[] = [];
          for (let k = 0; k <= 4; k++) {
            const u = k / 4;
            guiaT.push({
              x: pt0.x + Math.cos(aTerc + ladoT * 0.12 * u) * compTerc * u,
              y: pt0.y + Math.sin(aTerc + ladoT * 0.12 * u) * compTerc * u * escalaVert
            });
          }
          const ptsTerc = gerarRaioSuave(guiaT, compTerc * 0.05, compTerc * 0.03, semente + r * 89 + t * 31 + 23, escalaVert);
          ramos.push({
            pts: ptsTerc,
            largBase: Math.max(2.2, wSec * 0.46),
            largPonta: 0.12,
            nivel: 3
          });
        }
      }
      return ramos;
    };

    /** Desenha raio cel-shaded: contorno escuro + azul-elétrico + ciano + centro branco no tronco. */
    const desenharRamoRaio = (
      ctx: CanvasRenderingContext2D,
      ramo: RamoRaio,
      alfa: number,
      erosao = 0
    ) => {
      const { pts, largBase, largPonta, nivel } = ramo;
      const er = limitar(erosao, 0, 1);
      if (pts.length < 2 || alfa <= 0.01 || er >= 0.96) return;

      const lim = er > 0.18 ? Math.max(2, Math.ceil(pts.length * (1 - (er - 0.18) * 0.52))) : pts.length;
      const sub = pts.slice(0, lim);
      const n = sub.length;
      if (n < 2) return;

      const escW = 1 - er * 0.56;

      const preencherFita = (wIni: number, wFim: number, cor: string) => {
        if (wIni <= 0.2 && wFim <= 0.2) return;
        const esq: Ponto[] = [];
        const dir: Ponto[] = [];
        for (let i = 0; i < n; i++) {
          const f = i / (n - 1);
          const pv = sub[Math.max(0, i - 1)];
          const nxP = sub[Math.min(n - 1, i + 1)];
          const pdx = nxP.x - pv.x;
          const pdy = nxP.y - pv.y;
          const d = Math.hypot(pdx, pdy) || 1;
          const pnx = -pdy / d;
          const pny = pdx / d;
          const w = lerp(wIni, wFim, Math.pow(f, 0.78)) * escW * 0.5;
          esq.push({ x: sub[i].x + pnx * w, y: sub[i].y + pny * w });
          dir.push({ x: sub[i].x - pnx * w, y: sub[i].y - pny * w });
        }
        ctx.beginPath();
        ctx.moveTo(esq[0].x, esq[0].y);
        for (let i = 1; i < n; i++) ctx.lineTo(esq[i].x, esq[i].y);
        if (wFim <= 0.9) ctx.lineTo(sub[n - 1].x, sub[n - 1].y);
        for (let i = n - 1; i >= 0; i--) ctx.lineTo(dir[i].x, dir[i].y);
        ctx.closePath();
        ctx.fillStyle = cor;
        ctx.fill();
      };

      ctx.save();
      ctx.globalAlpha = limitar(alfa, 0, 1);

      if (er < 0.82) {
        const extra = nivel === 1 ? 6.6 : nivel === 2 ? 3.8 : 2.2;
        preencherFita(largBase + extra, largPonta + extra * 0.24, COR_RAIO_CONTORNO);
      }
      preencherFita(largBase, largPonta, COR_RAIO_AZUL);
      preencherFita(largBase * (nivel === 1 ? 0.62 : 0.56), largPonta * 0.45, COR_RAIO_CIANO);
      if (nivel === 1 && er < 0.78) {
        preencherFita(largBase * 0.34, Math.max(0.5, largPonta * 0.26), COR_RAIO_NUCLEO);
      } else if (nivel === 2 && er < 0.55) {
        preencherFita(largBase * 0.24, 0.14, COR_RAIO_NUCLEO);
      }

      ctx.restore();
    };

    const desenharArvoreRaio = (
      ctx: CanvasRenderingContext2D,
      ramos: RamoRaio[],
      alfa: number,
      erosao = 0
    ) => {
      for (let i = ramos.length - 1; i >= 0; i--) {
        desenharRamoRaio(ctx, ramos[i], alfa, erosao);
      }
    };

    /* ------------------------------------------------------------------------
       Fase 1: Selo maior com luz no chão + Orbe Rico (fogo girando + fios puxados)
       ------------------------------------------------------------------------ */

    const desenharSeloMago = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      rSelo: number,
      tSeg: number,
      alfa: number,
      erosao: number,
      metade: 'tras' | 'frente',
      pose: number
    ) => {
      if (rSelo < 4 || alfa <= 0.01 || erosao >= 0.96) return;
      if (metade === 'tras') {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.globalAlpha = limitar(alfa * (1 - erosao), 0, 1);
        // Luz quente/elétrica projetada no chão ao redor do conjurador
        desenharSpriteFumaca(ctx, 0, 0, rSelo * 1.38, rSelo * escalaY * 1.38, '#1a0a18', 0.56);
        ctx.fillStyle = '#38150b';
        ctx.beginPath();
        ctx.ellipse(0, 0, rSelo * 0.88, rSelo * escalaY * 0.88, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.scale(1, escalaY);
        ctx.rotate(tSeg * 0.95);
        ctx.strokeStyle = COR_RAIO_AZUL;
        ctx.lineWidth = 1.9;
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * rSelo * 0.28, Math.sin(a) * rSelo * 0.28);
          ctx.lineTo(Math.cos(a) * rSelo * 0.86, Math.sin(a) * rSelo * 0.86);
          ctx.stroke();
        }
        ctx.restore();
      }
      desenharAnelPerspectivaCel(ctx, cx, cy, rSelo, {
        escalaY,
        espessura: lerp(6.2, 2.0, erosao),
        metade,
        corExterna: erosao < 0.5 ? COR_FOGO_CONTORNO : undefined,
        corPrincipal: COR_FOGO_EXT,
        corBrilho: COR_FOGO_DESTAQUE,
        alfa,
        erosao,
        pose
      });
      if (cfgCel.nivel !== 'baixa') {
        desenharAnelPerspectivaCel(ctx, cx, cy, rSelo * 0.68, {
          escalaY,
          espessura: lerp(3.6, 1.3, erosao),
          metade,
          corExterna: erosao < 0.45 ? COR_RAIO_CONTORNO : undefined,
          corPrincipal: COR_RAIO_AZUL,
          corBrilho: COR_RAIO_CIANO,
          alfa: alfa * 0.94,
          erosao,
          pose: pose + 2
        });
      }
    };

    const extrairFitaOrbe = (
      cx: number,
      cy: number,
      rOrbe: number,
      faseBase: number,
      tSeg: number,
      incl: number,
      querFrente: boolean
    ): Ponto[][] => {
      const segs: Ponto[][] = [];
      let atual: Ponto[] = [];
      const passos = 32;
      for (let s = 0; s <= passos; s++) {
        const f = s / passos;
        const th = faseBase + f * Math.PI * 2.05 + tSeg * 6.5;
        const sa = Math.sin(th);
        const rad = rOrbe * lerp(1.62, 0.66, Math.pow(f, 0.82));
        const pt = {
          x: cx + Math.cos(th) * rad,
          y: cy + sa * rad * incl - Math.sin(f * Math.PI) * rOrbe * 0.26
        };
        if ((sa >= 0) === querFrente) {
          atual.push(pt);
        } else {
          if (atual.length >= 3) segs.push(atual);
          atual = [];
        }
      }
      if (atual.length >= 3) segs.push(atual);
      return segs;
    };

    const desenharOrbeFogoContinuo = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      rOrbe: number,
      tSeg: number,
      pc: number,
      alfa: number
    ) => {
      if (rOrbe <= 2 || alfa <= 0.01) return;
      const montarOrbe = (esc: number, fase: number, puxaDir: number): VerticeOrganico[] => {
        const passos = cfgFogo.nivel === 'baixa' ? 16 : 24;
        const pts: VerticeOrganico[] = [];
        for (let i = 0; i < passos; i++) {
          const a = (i / passos) * Math.PI * 2;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          const alin = Math.max(0, ca * ux + sa * uy);
          const estira = Math.pow(alin, 2.1) * puxaDir;
          const onda =
            0.15 * Math.sin(a * 3 - tSeg * 9.0 + fase) +
            0.09 * Math.cos(a * 5 + tSeg * 11.8 + fase * 1.4);
          const rr = rOrbe * esc * (1 + onda + estira);
          pts.push({ x: cx + ca * rr, y: cy + sa * rr });
        }
        return pts;
      };

      const puxa = lerp(0.2, 0.56, Math.pow(pc, 1.35));
      ctx.save();
      ctx.globalAlpha = limitar(alfa, 0, 1);

      ctx.fillStyle = COR_FOGO_CONTORNO;
      ctx.beginPath();
      adicionarContornoSuave(ctx, montarOrbe(1.11, 0, puxa));
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      adicionarContornoSuave(ctx, montarOrbe(1.0, 0, puxa));
      ctx.fillStyle = COR_FOGO_EXT;
      ctx.fill();
      ctx.clip();

      ctx.fillStyle = COR_FOGO_MED;
      ctx.beginPath();
      adicionarContornoSuave(ctx, montarOrbe(0.8, 1.15, puxa * 0.84));
      ctx.fill();

      // 3 faixas amarelas girando em curva ao redor do núcleo elétrico
      for (let k = 0; k < 3; k++) {
        const ptsF: Ponto[] = [];
        const a0 = tSeg * 5.6 + (k * Math.PI * 2) / 3;
        for (let s = 0; s <= 8; s++) {
          const u = s / 8;
          const a = a0 + u * Math.PI * 1.05;
          const rd = rOrbe * lerp(0.92, 0.4, u);
          ptsF.push({ x: cx + Math.cos(a) * rd, y: cy + Math.sin(a) * rd });
        }
        desenharLinhaFluxoFogo(ctx, ptsF, rOrbe * 0.28, COR_FOGO_DESTAQUE, 0.96, 0.34);
      }
      ctx.restore();

      // Núcleo elétrico pulsante
      const rEl = rOrbe * lerp(0.42, 0.54, pc) * (0.94 + 0.08 * Math.sin(tSeg * 28));
      ctx.fillStyle = COR_RAIO_CONTORNO;
      ctx.beginPath();
      ctx.arc(cx, cy, rEl * 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COR_RAIO_AZUL;
      ctx.beginPath();
      ctx.arc(cx, cy, rEl, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COR_RAIO_CIANO;
      ctx.beginPath();
      ctx.arc(cx - rEl * 0.08, cy - rEl * 0.08, rEl * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COR_RAIO_NUCLEO;
      ctx.beginPath();
      ctx.arc(cx - rEl * 0.06, cy - rEl * 0.06, rEl * 0.46, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    /* ------------------------------------------------------------------------
       Fase 2: Disparo — Massa Fluida LISA de Fogo em Bézier (sem borda facetada!)
       ------------------------------------------------------------------------ */

    const desenharFeixeFogoFluido = (
      ctx: CanvasRenderingContext2D,
      x0: number,
      y0: number,
      compAt: number,
      largMax: number,
      tSeg: number,
      alfa: number,
      erosao: number
    ) => {
      const er = limitar(erosao, 0, 1);
      if (compAt < 18 || largMax <= 2 || alfa <= 0.01 || er >= 0.96) return;

      const rIni = compAt * er * 0.4;
      const compEf = Math.max(14, compAt - rIni);
      const segs = cfgFogo.nivel === 'baixa' ? 14 : 22;

      // Silhueta perfeitamente lisa: ponta apenas na cauda (f=0) e na cabeça (f=1);
      // flancos 100% contínuos em curvas suaves (zero facetas!).
      const montarCorpo = (escL: number, fase: number, forcaOnd = 1): VerticeOrganico[] => {
        const sup: VerticeOrganico[] = [];
        const inf: VerticeOrganico[] = [];
        const baseX = x0 + ux * rIni;
        const baseY = y0 + uy * rIni;

        for (let i = 1; i < segs; i++) {
          const f = i / segs;
          const d = compEf * f;
          const perfil = Math.pow(f, 0.5) * Math.pow(1 - f, 0.36) * 2.02;
          const sway = Math.sin(f * 4.4 - tSeg * 14 + fase) * largMax * 0.12 * Math.sin(f * Math.PI) * forcaOnd;
          const ondaS = Math.sin(f * 5.8 - tSeg * 18 + fase) * 0.16 * forcaOnd;
          const ondaI = Math.sin(f * 5.8 - tSeg * 18 + fase + 2.2) * 0.16 * forcaOnd;
          const wS = Math.max(2.0, largMax * escL * (1 - er * 0.42) * perfil * (1 + ondaS) * 0.5);
          const wI = Math.max(2.0, largMax * escL * (1 - er * 0.42) * perfil * (1 + ondaI) * 0.5);
          const bx = baseX + ux * d + nx * sway;
          const by = baseY + uy * d + ny * sway;
          sup.push({ x: bx + nx * wS, y: by + ny * wS });
          inf.push({ x: bx - nx * wI, y: by - ny * wI });
        }

        const pontaFrenteX = baseX + ux * (compEf + 18 * escL);
        const pontaFrenteY = baseY + uy * (compEf + 18 * escL);
        return [
          { x: baseX - ux * 8, y: baseY - uy * 8, ponta: true },
          ...sup,
          { x: pontaFrenteX, y: pontaFrenteY, ponta: true },
          ...inf.reverse()
        ];
      };

      ctx.save();
      ctx.globalAlpha = limitar(alfa, 0, 1);

      ctx.fillStyle = COR_FOGO_CONTORNO;
      ctx.beginPath();
      adicionarContornoSuave(ctx, montarCorpo(1.12, 0, 0.95));
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      adicionarContornoSuave(ctx, montarCorpo(1.0, 0, 1.0));
      if (cfgFogo.recortesInternos) {
        const qR = cfgFogo.nivel === 'alta' ? 2 : 1;
        for (let r = 0; r < qR; r++) {
          const fR = (tSeg * 1.8 + r * 0.5) % 1;
          const vR = Math.sin(fR * Math.PI);
          if (vR > 0.24) {
            const dR = rIni + compEf * lerp(0.24, 0.78, fR);
            const ld = r % 2 === 0 ? 1 : -1;
            const lat = ld * largMax * 0.24;
            adicionarRecorteGota(
              ctx,
              x0 + ux * dR + nx * lat,
              y0 + uy * dR + ny * lat,
              largMax * 0.08 * vR,
              largMax * 0.3 * vR,
              ang + Math.PI / 2,
              ld * 0.24
            );
          }
        }
      }
      ctx.fillStyle = COR_FOGO_EXT;
      ctx.fill('evenodd');
      ctx.clip('evenodd');

      ctx.fillStyle = COR_FOGO_MED;
      ctx.beginPath();
      adicionarContornoSuave(ctx, montarCorpo(0.76, 1.35, 0.88));
      ctx.fill();

      const qFl = cfgFogo.nivel === 'baixa' ? 2 : 3;
      for (let k = 0; k < qFl; k++) {
        const offN = qFl === 2 ? (k === 0 ? -0.22 : 0.22) : (k - 1) * 0.25;
        const ptsFl: Ponto[] = [];
        for (let s = 0; s <= 14; s++) {
          const u = s / 14;
          const d = rIni + compEf * lerp(0.05, 0.97, u);
          const env = Math.pow(u, 0.5) * Math.pow(1 - u, 0.35) * 1.95;
          const lat = offN * largMax * env * 0.5 + Math.sin(u * 5.0 - tSeg * 16 + k * 1.8) * largMax * 0.07;
          ptsFl.push({ x: x0 + ux * d + nx * lat, y: y0 + uy * d + ny * lat });
        }
        desenharLinhaFluxoFogo(ctx, ptsFl, largMax * 0.2 * (1 - er * 0.45), COR_FOGO_DESTAQUE, 0.96, 0.6);
      }

      ctx.restore();
      ctx.restore();
    };

    const extrairLinguaFrontalFeixe = (
      x0: number,
      y0: number,
      compAt: number,
      tSeg: number
    ): Ponto[] => {
      const pts: Ponto[] = [];
      const passos = 24;
      for (let s = 0; s <= passos; s++) {
        const f = s / passos;
        const d = lerp(compAt * 0.14, compAt * 0.93, f);
        const lat = Math.sin(f * Math.PI * 1.45 - tSeg * 7.2) * 21 * Math.sin(f * Math.PI);
        pts.push({ x: x0 + ux * d + nx * lat, y: y0 + uy * d + ny * lat });
      }
      return pts;
    };

    /* ------------------------------------------------------------------------
       Fase 3: Massa Volumosa de Chama em 3 Línguas Curvas + Nuvem/Foco no Topo
       (ZERO corte reto, ZERO topo chato; tudo dentro do canvas!)
       ------------------------------------------------------------------------ */

    const desenharMassaFogoImpacto = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      rMax: number,
      exp: number,
      er: number,
      tSeg: number,
      alfa: number
    ) => {
      if (rMax < 8 || alfa <= 0.01 || er >= 0.88) return;

      const W = rMax * lerp(0.46, 1.18, exp) * (1 - er * 0.3);
      const H = rMax * lerp(0.48, 1.32, exp) * (1 - er * 0.16);
      const sub = er * rMax * 0.22;
      const lean = dirFluxo;

      const montarChama3Linguas = (
        escW: number,
        escH: number,
        fase: number,
        offX = 0,
        offY = 0
      ): VerticeOrganico[] => {
        const w = W * escW;
        const h = H * escH;
        const sw1 = Math.sin(tSeg * 5.2 + fase) * w * 0.08;
        const sw2 = Math.cos(tSeg * 4.6 + fase * 1.3) * w * 0.09;
        const sw3 = Math.sin(tSeg * 6.1 + fase * 0.7) * w * 0.07;

        const pEsqX = -w * 0.6 + lean * w * 0.14 + sw1;
        const pEsqY = -h * (0.74 + 0.06 * Math.sin(tSeg * 5.8 + fase));

        const pCentX = lean * w * 0.24 + sw2;
        const pCentY = -h * (1.02 + 0.05 * Math.cos(tSeg * 5.1 + fase));

        const pDirX = w * 0.76 + lean * w * 0.22 + sw3;
        const pDirY = -h * (0.64 + 0.06 * Math.sin(tSeg * 6.4 + fase + 1.2));

        const raw: VerticeOrganico[] = [
          { x: 0, y: w * 0.32 },
          { x: -w * 0.6, y: w * 0.23 },
          { x: -w * 0.98, y: 0 },
          { x: -w * 0.9 + sw1 * 0.4, y: -h * 0.36 },
          { x: pEsqX, y: pEsqY, ponta: true },
          { x: -w * 0.38 + lean * w * 0.06, y: -h * 0.44 },
          { x: -w * 0.22 + lean * w * 0.14 + sw2 * 0.6, y: -h * 0.76 },
          { x: pCentX, y: pCentY, ponta: true },
          { x: w * 0.28 + lean * w * 0.16 + sw2 * 0.4, y: -h * 0.68 },
          { x: w * 0.36 + lean * w * 0.1, y: -h * 0.36 },
          { x: pDirX, y: pDirY, ponta: true },
          { x: w * 0.92 + sw3 * 0.3, y: -h * 0.2 },
          { x: w * 0.98, y: w * 0.06 },
          { x: w * 0.58, y: w * 0.24 }
        ];

        return raw.map((pt) => ({
          x: pt.x + offX,
          y: pt.y + offY,
          ponta: pt.ponta
        }));
      };

      const montarMeioTomIndependente = (): VerticeOrganico[] => {
        const sw = Math.sin(tSeg * 5.6 + 1.2) * W * 0.08;
        return [
          { x: lean * W * 0.04, y: W * 0.24 },
          { x: -W * 0.56, y: W * 0.15 },
          { x: -W * 0.76, y: -H * 0.18 },
          { x: -W * 0.42 + lean * W * 0.12 + sw, y: -H * 0.6, ponta: true },
          { x: -W * 0.18, y: -H * 0.34 },
          { x: lean * W * 0.22 + sw * 0.8, y: -H * 0.9, ponta: true },
          { x: W * 0.26 + lean * W * 0.14, y: -H * 0.44 },
          { x: W * 0.62 + lean * W * 0.16, y: -H * 0.54, ponta: true },
          { x: W * 0.7, y: -H * 0.08 },
          { x: W * 0.52, y: W * 0.19 }
        ];
      };

      ctx.save();
      ctx.translate(cx, cy - sub);
      ctx.globalAlpha = limitar(alfa, 0, 1);

      ctx.fillStyle = COR_FOGO_CONTORNO;
      ctx.beginPath();
      adicionarContornoSuave(ctx, montarChama3Linguas(1.06, 1.045, 0, 0, 2));
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      adicionarContornoSuave(ctx, montarChama3Linguas(1.0, 1.0, 0, 0, 0));

      if (cfgFogo.recortesInternos) {
        const cortes: Array<[number, number, number, number, number]> = [
          [-W * 0.28 + lean * W * 0.08, -H * 0.4, 0.11, 0.19, 0.25],
          [W * 0.34 + lean * W * 0.12, -H * 0.3, 0.1, 0.17, -0.35],
          [lean * W * 0.14, -H * 0.64, 0.09, 0.16, lean * 0.22]
        ];
        const qRec = cfgFogo.nivel === 'alta' ? 3 : 2;
        for (let k = 0; k < qRec; k++) {
          const [bx, by, rxF, ryF, rot] = cortes[k];
          const fR = (tSeg * 0.72 + k * 0.37) % 1;
          const vR = Math.sin(fR * Math.PI);
          const escR = (0.36 + er * 1.4) * vR;
          if (escR > 0.16) {
            adicionarRecorteGota(
              ctx,
              bx + Math.sin(fR * 4 + k) * W * 0.05,
              by - fR * H * 0.14,
              W * rxF * escR,
              H * ryF * escR,
              rot,
              k % 2 === 0 ? 0.35 : -0.35
            );
          }
        }
      }

      ctx.fillStyle = COR_FOGO_EXT;
      ctx.fill('evenodd');
      ctx.clip('evenodd');

      ctx.fillStyle = COR_FOGO_MED;
      ctx.beginPath();
      adicionarContornoSuave(ctx, montarMeioTomIndependente());
      ctx.fill();

      // 4 fluxos amarelos internos acompanhando a direção das línguas
      const fluxos: Array<{ x0: number; y0: number; cx1: number; cy1: number; x1: number; y1: number; larg: number }> = [
        {
          x0: -lean * W * 0.08,
          y0: W * 0.18,
          cx1: -lean * W * 0.2 + Math.sin(tSeg * 5.2) * W * 0.08,
          cy1: -H * 0.48,
          x1: lean * W * 0.22 + Math.cos(tSeg * 4.6) * W * 0.07,
          y1: -H * 0.94,
          larg: W * 0.34
        },
        {
          x0: -W * 0.3,
          y0: W * 0.14,
          cx1: -W * 0.68,
          cy1: -H * 0.28,
          x1: -W * 0.54 + lean * W * 0.14,
          y1: -H * 0.68,
          larg: W * 0.22
        },
        {
          x0: W * 0.26,
          y0: W * 0.14,
          cx1: W * 0.62,
          cy1: -H * 0.22,
          x1: W * 0.7 + lean * W * 0.2,
          y1: -H * 0.58,
          larg: W * 0.2
        },
        {
          x0: lean * W * 0.06,
          y0: W * 0.16,
          cx1: lean * W * 0.28,
          cy1: -H * 0.34,
          x1: lean * W * 0.18,
          y1: -H * 0.78,
          larg: W * 0.16
        }
      ];

      const limFlux = cfgFogo.nivel === 'baixa' ? 2 : cfgFogo.nivel === 'media' ? 3 : 4;
      for (let k = 0; k < limFlux; k++) {
        const fl = fluxos[k];
        const ptsFl: Ponto[] = [];
        for (let s = 0; s <= 9; s++) {
          const u = s / 9;
          const inv = 1 - u;
          ptsFl.push({
            x: inv * inv * fl.x0 + 2 * inv * u * fl.cx1 + u * u * fl.x1,
            y: inv * inv * fl.y0 + 2 * inv * u * fl.cy1 + u * u * fl.y1
          });
        }
        desenharLinhaFluxoFogo(ctx, ptsFl, fl.larg * (1 - er * 0.42), COR_FOGO_DESTAQUE, 0.98, 0.28);
      }

      if (cfgFogo.nivel !== 'baixa') {
        const fM = (tSeg * 0.6 + 0.2) % 1;
        const vM = Math.sin(fM * Math.PI);
        if (vM > 0.22) {
          ctx.fillStyle = COR_FOGO_BRASA;
          ctx.beginPath();
          adicionarRecorteGota(
            ctx,
            -lean * W * lerp(0.32, 0.14, fM),
            lerp(-H * 0.1, -H * 0.48, fM),
            W * 0.14 * vM,
            H * 0.16 * vM,
            -lean * 0.35,
            -lean * 0.42
          );
          ctx.fill();
        }
      }

      if (er < 0.45) {
        const fM = 1 - er / 0.45;
        const ptsMiolo: Ponto[] = [];
        for (let s = 0; s <= 6; s++) {
          const u = s / 6;
          ptsMiolo.push({
            x: lerp(0, lean * W * 0.1, u) + Math.sin(u * 3.2 - tSeg * 6) * W * 0.04,
            y: lerp(W * 0.12, -H * 0.44 * fM, u)
          });
        }
        desenharLinhaFluxoFogo(ctx, ptsMiolo, W * 0.28 * fM, COR_FOGO_MIOLO, 0.96, 0.28);
      }

      ctx.restore();
      ctx.restore();
    };

    /** Nuvem de tempestade + foco de luz cel-shaded no topo do raio descendente (dentro do canvas!). */
    const desenharFocoTempestadeTopo = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      rNuv: number,
      alfa: number,
      erosao: number,
      pose: number
    ) => {
      if (rNuv < 4 || alfa <= 0.01 || erosao >= 0.94) return;
      desenharNuvemCel(ctx, cx - rNuv * 0.65, cy - 2, rNuv * 0.85, palRaioCel, {
        pose: pose % 4,
        luzX: cx,
        luzY: cy + 16,
        forcaRim: 1,
        alfa: alfa * 0.94,
        erosao,
        cfgCel
      });
      desenharNuvemCel(ctx, cx + rNuv * 0.65, cy - 1, rNuv * 0.8, palRaioCel, {
        pose: (pose + 2) % 4,
        luzX: cx,
        luzY: cy + 16,
        forcaRim: 1,
        alfa: alfa * 0.94,
        erosao,
        cfgCel
      });
      desenharNuvemCel(ctx, cx, cy - 5, rNuv * 0.95, palRaioCel, {
        pose: (pose + 1) % 4,
        luzX: cx,
        luzY: cy + 18,
        forcaRim: 1,
        alfa,
        erosao,
        cfgCel
      });
      // Fenda elétrica brilhante de onde o raio irrompe
      const rF = rNuv * 0.62 * (1 - erosao * 0.6);
      if (rF > 2) {
        ctx.save();
        ctx.translate(cx, cy + 4);
        ctx.globalAlpha = limitar(alfa, 0, 1);
        ctx.fillStyle = COR_RAIO_CONTORNO;
        ctx.beginPath();
        ctx.ellipse(0, 0, rF * 1.45, rF * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = COR_RAIO_AZUL;
        ctx.beginPath();
        ctx.ellipse(0, 0, rF * 1.22, rF * 0.44, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = COR_RAIO_CIANO;
        ctx.beginPath();
        ctx.ellipse(0, 0, rF * 0.9, rF * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = COR_RAIO_NUCLEO;
        ctx.beginPath();
        ctx.ellipse(0, 0, rF * 0.55, rF * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    const gerarGuiaArcoChao = (
      cx: number,
      cy: number,
      def: ArcoChaoDef,
      rMax: number,
      exp: number,
      tSeg: number
    ): Ponto[] => {
      const passos = 8;
      const pts: Ponto[] = [];
      const rFim = rMax * def.raioMaxF * exp;
      const rIni = rMax * 0.12 * exp;
      for (let i = 0; i <= passos; i++) {
        const f = i / passos;
        const a = def.angIni + def.curva * Math.pow(f, 0.88) + Math.sin(tSeg * 3.5 + def.semente) * 0.06;
        const rd = lerp(rIni, rFim, f);
        const elev = Math.sin(f * Math.PI) * rMax * def.elevF * exp;
        pts.push({
          x: cx + Math.cos(a) * rd,
          y: cy + 8 + Math.sin(a) * rd * escalaY - elev
        });
      }
      return pts;
    };

    return iniciarLoopCanvas({
      canvas,
      largura: caixa.w,
      altura: caixa.h,
      duracaoMs: 2650,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt }) => {
        const tSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        const semRaio = Math.floor(flip.quadro / 2) * 37 + 13;

        atualizarFragmentosCel(fragmentos, dt);

        // Fase 1: Carga ampliada e rica (p = 0 .. 0.30 -> t300, t700)
        const pc = limitar(p / 0.29, 0, 1);
        const cargaAtiva = p < 0.34;
        const alfaCarga = p < 0.06 ? p / 0.06 : p < 0.28 ? 1 : Math.max(0, 1 - (p - 0.28) / 0.06);

        const seloAtivo = p < 0.44;
        const alfaSelo = p < 0.08 ? p / 0.08 : p < 0.3 ? 0.96 : Math.max(0, 1 - (p - 0.3) / 0.14) * 0.96;
        const erSelo = p < 0.28 ? 0 : limitar((p - 0.28) / 0.16, 0, 1);
        const rSelo = lerp(34, 62, easeOutCubic(limitar(p / 0.18, 0, 1)));

        const cxCarga = ox + ux * lerp(22, 34, easeOutCubic(pc));
        const cyCarga = oy + uy * lerp(22, 34, easeOutCubic(pc)) - 8;
        const rOrbe = lerp(24, 46, easeOutCubic(pc)) * (1 + 0.04 * Math.sin(tSeg * 24));

        // Fase 2: Feixe híbrido (p = 0.28 .. 0.555 -> t1100)
        const feixeAtivo = p >= 0.28 && p <= 0.555;
        const avFeixe = easeOutCubic(limitar((p - 0.28) / 0.145, 0, 1));
        const erFeixe = p < 0.44 ? 0 : limitar((p - 0.44) / 0.115, 0, 1);
        const alfaFeixe = p < 0.3 ? (p - 0.28) / 0.02 : p < 0.47 ? 1 : Math.max(0, 1 - (p - 0.47) / 0.085);
        const x0Feixe = ox + ux * 16;
        const y0Feixe = oy + uy * 16 - 4;
        const distFeixe = Math.max(36, Math.hypot(tx - x0Feixe, ty - y0Feixe));
        const compFeixe = distFeixe * avFeixe;
        const pxFeixe = x0Feixe + ux * compFeixe;
        const pyFeixe = y0Feixe + uy * compFeixe;

        // Fase 3 & 4: Impacto volumoso + Dissipação rica (p = 0.425 .. 1.0 -> t1500, t1900, t2300, t2650)
        const impactoAtivo = p >= 0.425;
        const pd = limitar((p - 0.425) / 0.575, 0, 1);
        const expImp = easeOutCubic(limitar(pd / 0.22, 0, 1));
        const erMassa = pd < 0.44 ? 0 : limitar((pd - 0.44) / 0.36, 0, 1);
        const alfaMassa = pd < 0.05 ? pd / 0.05 : pd < 0.66 ? 1 : Math.max(0, 1 - (pd - 0.66) / 0.16);
        // Chão chamuscado some gradualmente até o fim (t2300 suave, t2650 quase sumindo!)
        const alfaChaoChamuscado =
          pd < 0.08 ? (pd / 0.08) * 0.84 : Math.max(0, 1 - (pd - 0.08) / 0.94) * 0.84;
        const alfaNuvens =
          expImp * (pd < 0.68 ? 0.94 : Math.max(0, 1 - (pd - 0.68) / 0.35) * 0.94);
        const erRaiosChao = pd < 0.48 ? 0 : limitar((pd - 0.48) / 0.5, 0, 1);
        const alfaRaiosChao = pd < 0.04 ? pd / 0.04 : pd < 0.78 ? 1 : Math.max(0, 1 - (pd - 0.78) / 0.24);
        const erTroncoAlto = pd < 0.36 ? 0 : limitar((pd - 0.36) / 0.38, 0, 1);
        const alfaTroncoAlto = pd < 0.04 ? pd / 0.04 : pd < 0.62 ? 1 : Math.max(0, 1 - (pd - 0.62) / 0.16);
        const alfaLinguas = pd < 0.1 ? pd / 0.1 : pd < 0.82 ? 1 : Math.max(0, 1 - (pd - 0.82) / 0.2);

        // Posição do foco/nuvem de tempestade acima do alvo, SEMPRE dentro do canvas!
        const topoX = tx - dirFluxo * raio * 0.2;
        const topoY = Math.max(36, ty - Math.min(raio * 1.12, ty - 36));

        // Emissão de partículas na carga (puxadas para o orbe)
        if (cargaAtiva && p < 0.28) {
          acumCarga += dt;
          if (acumCarga > (cfgCel.nivel === 'baixa' ? 0.065 : 0.022)) {
            acumCarga = 0;
            const a = Math.random() * Math.PI * 2;
            const d0 = lerp(52, 96, Math.random());
            const sx = cxCarga + Math.cos(a) * d0;
            const sy = cyCarga + Math.sin(a) * d0 * 0.74;
            const ehElet = Math.random() > 0.48;
            fragmentos.push({
              x: sx,
              y: sy,
              vx: (cxCarga - sx) * 2.6 - Math.sin(a) * 65,
              vy: (cyCarga - sy) * 2.6 + Math.cos(a) * 48,
              atrito: 0.96,
              vida: 0,
              vidaMax: 0.3,
              tamanho: lerp(2.4, 4.4, Math.random()),
              rot: a,
              pose: flip.quadro % 4,
              paleta: ehElet ? palRaioCel : palFogoCel,
              tipo: ehElet ? 'fagulha-cel' : 'brasa-cel',
              corOverride: ehElet ? COR_RAIO_CIANO : COR_FOGO_DESTAQUE,
              aditivo: true
            });
          }
        }

        if (p >= 0.28 && !disparou) {
          disparou = true;
          emitirFragmentosErosao(fragmentos, x0Feixe, y0Feixe, escalarQtdCel(11, cfgCel, 4), 'fagulha-cel', palRaioCel, {
            velMin: 115,
            velMax: 280,
            angMin: ang - 0.72,
            angMax: ang + 0.72,
            tamMin: 2.4,
            tamMax: 4.8,
            vidaMin: 0.16,
            vidaMax: 0.34,
            corOverride: COR_RAIO_CIANO,
            aditivo: true
          });
          emitirFragmentosErosao(fragmentos, x0Feixe, y0Feixe, escalarQtdCel(9, cfgCel, 4), 'brasa-cel', palFogoCel, {
            velMin: 85,
            velMax: 230,
            angMin: ang - 0.82,
            angMax: ang + 0.82,
            tamMin: 2.6,
            tamMax: 5.0,
            vidaMin: 0.18,
            vidaMax: 0.38,
            ay: -45,
            corOverride: COR_FOGO_DESTAQUE,
            aditivo: true
          });
        }

        if (feixeAtivo && erFeixe < 0.6) {
          acumFeixe += dt;
          if (acumFeixe > (cfgCel.nivel === 'baixa' ? 0.055 : 0.02)) {
            acumFeixe = 0;
            const fPos = Math.random() * avFeixe;
            const fx = x0Feixe + ux * distFeixe * fPos;
            const fy = y0Feixe + uy * distFeixe * fPos;
            const ehElet = Math.random() > 0.5;
            fragmentos.push({
              x: fx + (Math.random() - 0.5) * 18,
              y: fy + (Math.random() - 0.5) * 18,
              vx: ux * lerp(60, 145, Math.random()) + (Math.random() - 0.5) * 95,
              vy: uy * lerp(60, 145, Math.random()) + (Math.random() - 0.5) * 95 - (ehElet ? 0 : 35),
              ay: ehElet ? 0 : -55,
              atrito: 0.93,
              vida: 0,
              vidaMax: lerp(0.18, 0.36, Math.random()),
              tamanho: lerp(2.4, 4.6, Math.random()),
              rot: ang,
              pose: flip.quadro % 4,
              paleta: ehElet ? palRaioCel : palFogoCel,
              tipo: ehElet ? 'fagulha-cel' : 'brasa-cel',
              corOverride: ehElet ? COR_RAIO_CIANO : COR_FOGO_DESTAQUE,
              aditivo: true
            });
          }
        }

        if (p >= 0.425 && !detonou) {
          detonou = true;
          emitirFragmentosErosao(fragmentos, tx, ty - 4, escalarQtdCel(14, cfgCel, 5), 'estilhaco-cel', palRaioCel, {
            velMin: 115,
            velMax: 295,
            raioSpawn: 16,
            tamMin: 4.5,
            tamMax: 9.5,
            vidaMin: 0.24,
            vidaMax: 0.56,
            ay: 140,
            atrito: 0.92,
            corOverride: COR_RAIO_CIANO,
            aditivo: false
          });
          emitirFragmentosErosao(fragmentos, tx, ty - 6, escalarQtdCel(22, cfgCel, 7), 'brasa-cel', palFogoCel, {
            velMin: 85,
            velMax: 255,
            angMin: -Math.PI * 0.95,
            angMax: -Math.PI * 0.05,
            raioSpawn: raio * 0.32,
            tamMin: 2.8,
            tamMax: 5.6,
            vidaMin: 0.42,
            vidaMax: 0.92,
            ay: -65,
            atrito: 0.95,
            corOverride: COR_FOGO_DESTAQUE,
            aditivo: true
          });
          emitirFragmentosErosao(fragmentos, tx, ty - 4, escalarQtdCel(16, cfgCel, 6), 'fagulha-cel', palRaioCel, {
            velMin: 125,
            velMax: 320,
            raioSpawn: 18,
            tamMin: 2.5,
            tamMax: 5.0,
            vidaMin: 0.24,
            vidaMax: 0.54,
            atrito: 0.91,
            corOverride: COR_RAIO_CIANO,
            aditivo: true
          });
        }

        if (impactoAtivo && pd > 0.14 && pd < 0.96) {
          acumDissip += dt;
          const cad = pd > 0.52 ? (cfgCel.nivel === 'baixa' ? 0.055 : 0.022) : cfgCel.nivel === 'baixa' ? 0.075 : 0.032;
          if (acumDissip > cad) {
            acumDissip = 0;
            const a = Math.random() * Math.PI * 2;
            const d0 = raio * lerp(0.16, 0.92, Math.random());
            const ehElet = Math.random() > 0.7;
            fragmentos.push({
              x: tx + Math.cos(a) * d0,
              y: ty + Math.sin(a) * d0 * escalaY - lerp(4, 28, Math.random()),
              vx: Math.cos(a) * lerp(24, 92, Math.random()) + dirFluxo * 22,
              vy: ehElet ? -lerp(45, 120, Math.random()) : -lerp(72, 168, Math.random()),
              ay: ehElet ? 0 : -45,
              atrito: 0.96,
              vida: 0,
              vidaMax: lerp(0.36, 0.68, Math.random()),
              tamanho: lerp(2.4, 4.8, Math.random()),
              rot: a,
              pose: flip.quadro % 4,
              paleta: ehElet ? palRaioCel : palFogoCel,
              tipo: ehElet ? 'fagulha-cel' : 'brasa-cel',
              corOverride: ehElet ? COR_RAIO_CIANO : COR_FOGO_DESTAQUE,
              aditivo: true
            });
          }
        }

        // Tronco principal GROSSO do feixe (grosso na base afinando até a ponta, fluido e hierárquico!)
        let arvoreFeixe: RamoRaio[] = [];
        if (feixeAtivo && compFeixe > 14) {
          const segsT = Math.max(12, Math.round(compFeixe / 18));
          const guiaT: Ponto[] = [];
          for (let i = 0; i <= segsT; i++) {
            const f = i / segsT;
            guiaT.push({ x: x0Feixe + ux * compFeixe * f, y: y0Feixe + uy * compFeixe * f });
          }
          const ptsTronco = gerarRaioSuave(guiaT, 11, 4.8, semRaio + 19, 1);
          const qSec = cfgCel.nivel === 'baixa' ? 2 : cfgCel.nivel === 'media' ? 3 : 4;
          arvoreFeixe = gerarArvoreRaio(ptsTronco, 28, 5.2, qSec, compFeixe, ang, semRaio + 73, 1);
        }

        // 1 tronco principal GROSSO descendo da nuvem/foco acima do alvo (DENTRO do canvas!) + 5 arcos no chão
        let arvoreAlto: RamoRaio[] = [];
        const arvoresChaoTras: RamoRaio[][] = [];
        const arvoresChaoFrente: RamoRaio[][] = [];

        if (impactoAtivo && erRaiosChao < 0.96 && alfaRaiosChao > 0.02) {
          if (alfaTroncoAlto > 0.02 && erTroncoAlto < 0.94) {
            const guiaAlto: Ponto[] = [];
            for (let i = 0; i <= 12; i++) {
              const f = i / 12;
              const arcoX = Math.sin(f * Math.PI) * dirFluxo * raio * 0.12;
              guiaAlto.push({
                x: lerp(topoX, tx, f) + arcoX,
                y: lerp(topoY + 4, ty - 4, f)
              });
            }
            const compAlto = Math.max(48, Math.hypot(tx - topoX, ty - topoY));
            const ptsAlto = gerarRaioSuave(guiaAlto, raio * 0.08, raio * 0.042, semRaio + 701, 1);
            const qSecA = cfgCel.nivel === 'baixa' ? 2 : 3;
            arvoreAlto = gerarArvoreRaio(
              ptsAlto,
              lerp(26, 9.5, erTroncoAlto),
              lerp(11, 3.8, erTroncoAlto),
              qSecA,
              compAlto * 0.95,
              Math.atan2(ty - topoY, tx - topoX),
              semRaio + 757,
              1
            );
          }

          const limArcos = cfgCel.nivel === 'baixa' ? 4 : arcosChao.length;
          for (let i = 0; i < limArcos; i++) {
            const def = arcosChao[i];
            const guia = gerarGuiaArcoChao(tx, ty, def, raio, expImp, tSeg);
            const pts = gerarRaioSuave(guia, raio * 0.07, raio * 0.036, semRaio + def.semente, 0.58);
            const arvore = gerarArvoreRaio(
              pts,
              lerp(14.5, 4.8, erRaiosChao),
              0.4,
              1,
              raio * 0.9,
              null,
              semRaio + def.semente * 3,
              0.62
            );
            if (def.frente) arvoresChaoFrente.push(arvore);
            else arvoresChaoTras.push(arvore);
          }
        }

        const sh =
          p >= 0.425 && p < 0.56
            ? Math.sin(((p - 0.425) / 0.135) * Math.PI) * (cfgCel.nivel === 'baixa' ? 2.4 : 5.2)
            : 0;
        const sx = sh ? Math.sin(tempoMs * 0.16) * sh : 0;
        const sy = sh ? Math.cos(tempoMs * 0.2) * sh : 0;

        ctx.save();
        ctx.translate(sx, sy);

        executarPipelineCel(ctx, {
          /* ==================================================================
             CAMADA 1 (fundoEscuro): selo/luz no chão, fios puxados na carga,
             manto liso de fogo do feixe, chão chamuscado, chamas/nuvens/raios traseiros
             ================================================================== */
          fundoEscuro: () => {
            if (seloAtivo && alfaSelo > 0.01) {
              desenharSeloMago(ctx, ox, oy + 12, rSelo, tSeg, alfaSelo, erSelo, 'tras', flip.quadro);
            }

            // Carga: fios curvos de energia puxados para o orbe + fitas de fogo traseiras
            if (cargaAtiva && alfaCarga > 0.01) {
              desenharSpriteFumaca(ctx, cxCarga, cyCarga + 28, rOrbe * 1.35, rOrbe * 0.62, '#140814', alfaCarga * 0.55);

              for (const fio of fiosCarga) {
                const fase = (tSeg * 1.45 + fio.fase) % 1;
                const vida = Math.sin(fase * Math.PI);
                if (vida <= 0.08) continue;
                const dExt = fio.distIni * lerp(1.08, 0.55, fase);
                const dInt = rOrbe * lerp(0.95, 0.35, fase);
                const ptsFio: Ponto[] = [];
                for (let s = 0; s <= 7; s++) {
                  const u = s / 7;
                  const aU = fio.angBase + fio.curv * u + tSeg * 1.4;
                  const rd = lerp(dExt, dInt, Math.pow(u, 0.85));
                  ptsFio.push({
                    x: cxCarga + Math.cos(aU) * rd,
                    y: cyCarga + Math.sin(aU) * rd * 0.78
                  });
                }
                desenharFitaVariavelCel(ctx, ptsFio, {
                  larguraMax: lerp(4.2, 7.6, pc) * vida,
                  perfil: (f) => Math.sin(f * Math.PI) * (0.4 + 0.6 * f),
                  corCorpo: fio.eletrico ? COR_RAIO_AZUL : COR_FOGO_EXT,
                  corContorno: fio.eletrico ? COR_RAIO_CONTORNO : COR_FOGO_CONTORNO,
                  corRim: cfgCel.rimLight ? (fio.eletrico ? COR_RAIO_CIANO : COR_FOGO_DESTAQUE) : undefined,
                  ladoRim: -1,
                  alfa: alfaCarga * vida * 0.94
                });
              }

              const qFitasO = cfgCel.nivel === 'baixa' ? 2 : 3;
              for (let h = 0; h < qFitasO; h++) {
                for (const pts of extrairFitaOrbe(cxCarga, cyCarga, rOrbe, (h * Math.PI * 2) / qFitasO, tSeg, 0.58, false)) {
                  desenharFitaVariavelCel(ctx, pts, {
                    larguraMax: lerp(11, 17, pc),
                    perfil: (f) => Math.sin(Math.pow(f, 0.6) * Math.PI),
                    corCorpo: h % 2 === 0 ? COR_FOGO_EXT : COR_FOGO_BRASA,
                    corContorno: COR_FOGO_CONTORNO,
                    corRim: cfgCel.rimLight ? COR_FOGO_DESTAQUE : undefined,
                    ladoRim: -1,
                    alfa: alfaCarga * 0.95
                  });
                }
              }
            }

            // Disparo: sombra suave no solo + massa fluida LISA de fogo em Bézier
            if (feixeAtivo && compFeixe > 14 && alfaFeixe > 0.01) {
              desenharFitaVariavelCel(
                ctx,
                [
                  { x: x0Feixe, y: y0Feixe + 20 },
                  { x: lerp(x0Feixe, pxFeixe, 0.5), y: lerp(y0Feixe, pyFeixe, 0.5) + 20 },
                  { x: pxFeixe, y: pyFeixe + 20 }
                ],
                {
                  larguraMax: 34,
                  perfil: (f) => 0.5 + 0.5 * Math.sin(f * Math.PI),
                  corCorpo: '#120912',
                  alfa: alfaFeixe * 0.42,
                  erosao: erFeixe
                }
              );
              desenharFeixeFogoFluido(ctx, x0Feixe, y0Feixe, compFeixe, 54, tSeg, alfaFeixe * 0.98, erFeixe);
            }

            // Impacto & Dissipação: chão chamuscado sumindo aos poucos + anel traseiro + nuvens subindo + chamas e raios traseiros
            if (impactoAtivo) {
              if (alfaChaoChamuscado > 0.02) {
                ctx.save();
                ctx.translate(tx, ty + 8);
                ctx.globalAlpha = alfaChaoChamuscado;
                desenharSpriteFumaca(ctx, 0, 0, raio * 1.26 * expImp, raio * escalaY * 1.26 * expImp, '#12080d', 0.6);
                ctx.fillStyle = '#180b0b';
                ctx.beginPath();
                ctx.ellipse(0, 0, raio * 0.96 * expImp, raio * escalaY * 0.96 * expImp, 0, 0, Math.PI * 2);
                ctx.fill();
                // Veios de brasa quente no chão chamuscado que esfriam aos poucos
                if (pd < 0.88) {
                  const fBrasa = Math.max(0, 1 - pd / 0.88);
                  ctx.fillStyle = '#3b150c';
                  ctx.beginPath();
                  ctx.ellipse(0, 0, raio * 0.62 * expImp, raio * escalaY * 0.62 * expImp, 0, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.strokeStyle = COR_FOGO_EXT;
                  ctx.globalAlpha = alfaChaoChamuscado * fBrasa * 0.72;
                  ctx.lineWidth = 2.0;
                  for (let k = 0; k < 5; k++) {
                    const a = (k * Math.PI * 2) / 5 + 0.35;
                    ctx.beginPath();
                    ctx.moveTo(Math.cos(a) * raio * 0.16, Math.sin(a) * raio * 0.16 * escalaY);
                    ctx.lineTo(Math.cos(a + 0.12) * raio * 0.76 * expImp, Math.sin(a + 0.12) * raio * 0.76 * expImp * escalaY);
                    ctx.stroke();
                  }
                }
                ctx.restore();
              }

              // Anéis 3/4 com espessura variável e erosão (metade TRASEIRA)
              if (pd < 0.7) {
                const po = pd / 0.7;
                desenharAnelPerspectivaCel(ctx, tx, ty + 8, raio * lerp(0.38, 1.4, easeOutCubic(po)), {
                  escalaY,
                  espessura: lerp(9.0, 2.0, po),
                  metade: 'tras',
                  corExterna: po < 0.45 ? COR_FOGO_CONTORNO : undefined,
                  corPrincipal: COR_FOGO_EXT,
                  corBrilho: COR_FOGO_DESTAQUE,
                  alfa: Math.max(0, 1 - po * 0.88),
                  erosao: limitar(0.16 + po * 0.82, 0, 0.96),
                  pose: flip.quadro
                });
              }
              if (pd > 0.05 && pd < 0.86) {
                const pe = (pd - 0.05) / 0.81;
                desenharAnelPerspectivaCel(ctx, tx, ty + 8, raio * lerp(0.32, 1.46, easeOutCubic(pe)), {
                  escalaY,
                  espessura: lerp(7.6, 1.8, pe),
                  metade: 'tras',
                  corExterna: pe < 0.42 ? COR_RAIO_CONTORNO : undefined,
                  corPrincipal: COR_RAIO_AZUL,
                  corBrilho: COR_RAIO_CIANO,
                  alfa: Math.max(0, 1 - pe * 0.88),
                  erosao: limitar(0.2 + pe * 0.78, 0, 0.96),
                  pose: flip.quadro + 2
                });
              }

              // Nuvens cel-shaded 3 tons traseiras subindo (volume no impacto + fumaça rica na dissipação!)
              if (alfaNuvens > 0.02) {
                for (const n of nuvensRim) {
                  if (n.frente) continue;
                  const pn = limitar((pd - n.atraso) / (1 - n.atraso), 0, 1);
                  if (pn <= 0.01) continue;
                  const erNuv = pn < 0.56 ? 0 : limitar((pn - 0.56) / 0.46, 0, 1);
                  const d = raio * n.distF * lerp(0.56, 1.18, easeOutCubic(limitar(pn * 1.4, 0, 1)));
                  const subN = Math.pow(pn, 1.15) * raio * n.velSub;
                  desenharNuvemCel(
                    ctx,
                    tx + Math.cos(n.ang) * d + dirFluxo * pn * raio * 0.14,
                    ty + 6 + Math.sin(n.ang) * d * escalaY - subN,
                    raio * n.raioF * lerp(0.62, 1.24, easeOutCubic(limitar(pn * 1.6, 0, 1))),
                    n.rimAzul ? palRaioCel : palFogoCel,
                    {
                      pose: n.pose + Math.floor(flip.quadro / 3),
                      rotacao: n.ang * 0.4,
                      luzX: tx,
                      luzY: ty - 8,
                      forcaRim: Math.max(0.18, 1 - pn * 0.9),
                      alfa: alfaNuvens,
                      erosao: erNuv,
                      cfgCel
                    }
                  );
                }
              }

              for (const arv of arvoresChaoTras) {
                desenharArvoreRaio(ctx, arv, alfaRaiosChao * 0.94, erRaiosChao);
              }

              // Volumes/línguas de fogo traseiras (dão largura e camadas atrás do raio!)
              if (alfaLinguas > 0.02) {
                const erL = pd < 0.58 ? 0 : limitar((pd - 0.58) / 0.44, 0, 1);
                for (const lb of linguasAux) {
                  if (lb.frente) continue;
                  const d = raio * lb.distF * expImp * (1 + pd * 0.15);
                  const subL = Math.max(0, pd - 0.16) * raio * lb.velSub;
                  desenharChamaOrganica(
                    ctx,
                    tx + Math.cos(lb.ang) * d,
                    ty + 4 + Math.sin(lb.ang) * d * escalaY - subL,
                    raio * lb.largF * expImp,
                    raio * lb.altF * expImp,
                    palFogo,
                    {
                      angulo: -Math.PI / 2 + dirFluxo * 0.24 + Math.cos(lb.ang) * 0.2,
                      tempoSeg: tSeg,
                      semente: lb.semente,
                      alfa: alfaLinguas * 0.94,
                      erosao: erL,
                      gotas: 1,
                      brilho: false,
                      ondulacao: 1.1,
                      cfg: cfgFogo
                    }
                  );
                }
              }
            }
          },

          /* ==================================================================
             CAMADA 2a (corpoCel): Orbe grande, tronco grosso do feixe, massa de
             fogo volumosa em 3 línguas + foco de tempestade no topo + tronco grosso
             ================================================================== */
          corpoCel: () => {
            if (cargaAtiva && alfaCarga > 0.01) {
              desenharOrbeFogoContinuo(ctx, cxCarga, cyCarga, rOrbe, tSeg, pc, alfaCarga);
              if (pc > 0.45) {
                const fAnt = (pc - 0.45) / 0.55;
                const compL = lerp(24, 68, easeOutCubic(fAnt));
                const guiaL: Ponto[] = [];
                for (let i = 0; i <= 7; i++) {
                  const f = i / 7;
                  guiaL.push({ x: cxCarga + ux * compL * f, y: cyCarga + uy * compL * f });
                }
                const ptsL = gerarRaioSuave(guiaL, 6.0, 3.2, semRaio + 401, 1);
                const arvL = gerarArvoreRaio(ptsL, lerp(7.5, 13, fAnt), 0.6, 2, compL, ang, semRaio + 433, 1);
                desenharArvoreRaio(ctx, arvL, alfaCarga * fAnt, 0);
              }
            }

            // Disparo: tronco principal GROSSO afinando + ramos secundários/terciários + cabeça pontuda
            if (feixeAtivo && arvoreFeixe.length > 0 && alfaFeixe > 0.01) {
              desenharArvoreRaio(ctx, arvoreFeixe, alfaFeixe, erFeixe);

              if (erFeixe < 0.65) {
                const fP = 1 - erFeixe / 0.65;
                ctx.save();
                ctx.translate(pxFeixe, pyFeixe);
                ctx.rotate(ang);
                ctx.globalAlpha = alfaFeixe * fP;
                ctx.fillStyle = COR_RAIO_CONTORNO;
                ctx.beginPath();
                ctx.moveTo(26, 0);
                ctx.quadraticCurveTo(4, -12, -16, -6);
                ctx.quadraticCurveTo(-5, 0, -16, 6);
                ctx.quadraticCurveTo(4, 12, 26, 0);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = COR_RAIO_CIANO;
                ctx.beginPath();
                ctx.moveTo(21, 0);
                ctx.quadraticCurveTo(4, -7.8, -10, -3.5);
                ctx.quadraticCurveTo(-2, 0, -10, 3.5);
                ctx.quadraticCurveTo(4, 7.8, 21, 0);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = COR_RAIO_NUCLEO;
                ctx.beginPath();
                ctx.ellipse(5, 0, 11, 4.0, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              }
            }

            // Impacto: clarão curto + massa volumosa de chama + foco de tempestade dentro do canvas + tronco grosso
            if (impactoAtivo) {
              if (pd < 0.06) {
                const fc = 1 - pd / 0.06;
                ctx.save();
                ctx.translate(tx, ty - 4);
                ctx.globalAlpha = fc * 0.9;
                ctx.fillStyle = COR_RAIO_CIANO;
                ctx.beginPath();
                ctx.ellipse(0, 0, raio * 0.58 * fc, raio * 0.4 * fc, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = COR_RAIO_NUCLEO;
                ctx.beginPath();
                ctx.ellipse(0, 0, raio * 0.34 * fc, raio * 0.24 * fc, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              }

              if (alfaMassa > 0.02 && erMassa < 0.88) {
                desenharMassaFogoImpacto(ctx, tx, ty + 6, raio * 0.96, expImp, erMassa, tSeg, alfaMassa);
              }

              // Tronco principal GROSSO descendo do foco de tempestade (dentro do canvas!) até o alvo
              if (arvoreAlto.length > 0 && alfaTroncoAlto > 0.02) {
                desenharArvoreRaio(ctx, arvoreAlto, alfaTroncoAlto, erTroncoAlto);
                desenharFocoTempestadeTopo(ctx, topoX, topoY, raio * 0.24 * expImp, alfaTroncoAlto, erTroncoAlto, flip.quadro);
              }

              // Núcleo elétrico compacto no contato
              if (pd < 0.56) {
                const fNuc = pd < 0.09 ? pd / 0.09 : Math.pow(1 - (pd - 0.09) / 0.47, 1.3);
                const rN = raio * 0.22 * expImp * (0.88 + 0.12 * Math.sin(tSeg * 30)) * fNuc;
                if (rN > 2) {
                  ctx.save();
                  ctx.translate(tx, ty - 4);
                  ctx.globalAlpha = limitar(fNuc, 0, 1);
                  ctx.fillStyle = COR_RAIO_CONTORNO;
                  ctx.beginPath();
                  ctx.ellipse(0, 0, rN * 1.24, rN * 0.92, 0, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.fillStyle = COR_RAIO_AZUL;
                  ctx.beginPath();
                  ctx.ellipse(0, 0, rN, rN * 0.74, 0, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.fillStyle = COR_RAIO_CIANO;
                  ctx.beginPath();
                  ctx.ellipse(0, 0, rN * 0.68, rN * 0.52, 0, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.fillStyle = COR_RAIO_NUCLEO;
                  ctx.beginPath();
                  ctx.ellipse(0, 0, rN * 0.4, rN * 0.32, 0, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.restore();
                }
              }
            }

            desenharFragmentosCel(ctx, fragmentos, flip, cfgCel, false);
          },

          /* ==================================================================
             CAMADA 2b (oclusaoFrontal): Selo frontal, fitas/arcos saltando na
             carga, língua frontal lisa no feixe, chamas/nuvens/raios/anel na frente
             ================================================================== */
          oclusaoFrontal: () => {
            if (seloAtivo && alfaSelo > 0.01) {
              desenharSeloMago(ctx, ox, oy + 12, rSelo, tSeg, alfaSelo, erSelo, 'frente', flip.quadro);
            }

            // Carga: 3 fitas de fogo espessas + arcos elétricos saltando NA FRENTE do orbe (e para o chão!)
            if (cargaAtiva && alfaCarga > 0.01) {
              const qFitasO = cfgCel.nivel === 'baixa' ? 2 : 3;
              for (let h = 0; h < qFitasO; h++) {
                for (const pts of extrairFitaOrbe(cxCarga, cyCarga, rOrbe, (h * Math.PI * 2) / qFitasO, tSeg, 0.58, true)) {
                  const ptsS = pts.map((pt) => ({ x: pt.x + 2, y: pt.y + 4.5 }));
                  desenharFitaVariavelCel(ctx, ptsS, {
                    larguraMax: lerp(12, 18, pc),
                    perfil: (f) => Math.sin(Math.pow(f, 0.58) * Math.PI),
                    corCorpo: '#2b0804',
                    alfa: alfaCarga * 0.36
                  });
                  desenharFitaVariavelCel(ctx, pts, {
                    larguraMax: lerp(12, 18, pc),
                    perfil: (f) => Math.sin(Math.pow(f, 0.58) * Math.PI),
                    corCorpo: h % 2 === 0 ? COR_FOGO_EXT : COR_FOGO_MED,
                    corContorno: COR_FOGO_CONTORNO,
                    corRim: cfgCel.rimLight ? COR_FOGO_DESTAQUE : undefined,
                    ladoRim: 1,
                    alfa: alfaCarga
                  });
                }
              }

              // 3–4 arcos elétricos saltando em volta do orbe com forquilhas
              const qArc = cfgCel.nivel === 'baixa' ? 2 : cfgCel.nivel === 'media' ? 3 : 4;
              for (let k = 0; k < qArc; k++) {
                const a0 = tSeg * 5.2 + (k * Math.PI * 2) / qArc;
                const guiaC: Ponto[] = [];
                for (let s = 0; s <= 7; s++) {
                  const u = s / 7;
                  const aU = a0 + u * 1.55;
                  const rad = rOrbe * lerp(0.5, 1.52, Math.sin(u * Math.PI * 0.78));
                  guiaC.push({ x: cxCarga + Math.cos(aU) * rad, y: cyCarga + Math.sin(aU) * rad * 0.82 });
                }
                const ptsC = gerarRaioSuave(guiaC, 5.2, 2.8, semRaio + 601 + k * 29, 1);
                const arvC = gerarArvoreRaio(ptsC, lerp(6.8, 10.2, pc), 0.4, 1, rOrbe * 1.3, null, semRaio + 641 + k * 31, 1);
                desenharArvoreRaio(ctx, arvC, alfaCarga, 0);
              }
            }

            // Disparo: língua frontal longa e lisa cruzando uma vez sobre o tronco
            if (feixeAtivo && compFeixe > 24 && alfaFeixe > 0.01) {
              const ptsLing = extrairLinguaFrontalFeixe(x0Feixe, y0Feixe, compFeixe, tSeg);
              const ptsS = ptsLing.map((pt) => ({ x: pt.x + 1.5, y: pt.y + 4.5 }));
              desenharFitaVariavelCel(ctx, ptsS, {
                larguraMax: 16.5,
                perfil: (f) => Math.sin(Math.pow(f, 0.65) * Math.PI),
                corCorpo: '#260805',
                alfa: alfaFeixe * 0.34,
                erosao: erFeixe
              });
              desenharFitaVariavelCel(ctx, ptsLing, {
                larguraMax: 16.5,
                perfil: (f) => Math.sin(Math.pow(f, 0.65) * Math.PI),
                corCorpo: COR_FOGO_EXT,
                corContorno: COR_FOGO_CONTORNO,
                corRim: cfgCel.rimLight ? COR_FOGO_DESTAQUE : undefined,
                ladoRim: 1,
                alfa: alfaFeixe * 0.96,
                erosao: erFeixe
              });
              if (cfgCel.nivel !== 'baixa' && erFeixe < 0.55) {
                desenharLinhaFluxoFogo(ctx, ptsLing, 4.6, COR_FOGO_DESTAQUE, alfaFeixe * 0.92, 0.45);
              }
            }

            // Impacto & Dissipação: volumes frontais de chama + 3 arcos de raio frontais + nuvens subindo + anel erodido + gotas
            if (impactoAtivo) {
              if (alfaLinguas > 0.02) {
                const erL = pd < 0.58 ? 0 : limitar((pd - 0.58) / 0.44, 0, 1);
                for (const lb of linguasAux) {
                  if (!lb.frente) continue;
                  const d = raio * lb.distF * expImp * (1 + pd * 0.14);
                  const subL = Math.max(0, pd - 0.16) * raio * lb.velSub;
                  desenharChamaOrganica(
                    ctx,
                    tx + Math.cos(lb.ang) * d,
                    ty + 6 + Math.sin(lb.ang) * d * escalaY - subL,
                    raio * lb.largF * 0.92 * expImp,
                    raio * lb.altF * 0.92 * expImp,
                    palFogo,
                    {
                      angulo: -Math.PI / 2 + dirFluxo * 0.22 + Math.cos(lb.ang) * 0.2,
                      tempoSeg: tSeg,
                      semente: lb.semente + 0.7,
                      alfa: alfaLinguas * 0.95,
                      erosao: erL,
                      gotas: 1,
                      brilho: false,
                      ondulacao: 1.1,
                      cfg: cfgFogo
                    }
                  );
                }
              }

              for (const arv of arvoresChaoFrente) {
                desenharArvoreRaio(ctx, arv, alfaRaiosChao, erRaiosChao);
              }

              // Nuvens cel-shaded 3 tons frontais subindo (ricas em t1500, t1900, t2300 e final t2650!)
              if (alfaNuvens > 0.02) {
                for (const n of nuvensRim) {
                  if (!n.frente) continue;
                  const pn = limitar((pd - n.atraso) / (1 - n.atraso), 0, 1);
                  if (pn <= 0.01) continue;
                  const erNuv = pn < 0.56 ? 0 : limitar((pn - 0.56) / 0.46, 0, 1);
                  const d = raio * n.distF * lerp(0.58, 1.2, easeOutCubic(limitar(pn * 1.4, 0, 1)));
                  const subN = Math.pow(pn, 1.15) * raio * n.velSub;
                  desenharNuvemCel(
                    ctx,
                    tx + Math.cos(n.ang) * d + dirFluxo * pn * raio * 0.14,
                    ty + 8 + Math.sin(n.ang) * d * escalaY - subN,
                    raio * n.raioF * lerp(0.65, 1.26, easeOutCubic(limitar(pn * 1.6, 0, 1))),
                    n.rimAzul ? palRaioCel : palFogoCel,
                    {
                      pose: n.pose + Math.floor(flip.quadro / 3),
                      rotacao: n.ang * 0.4,
                      luzX: tx,
                      luzY: ty - 8,
                      forcaRim: Math.max(0.2, 1 - pn * 0.88),
                      alfa: alfaNuvens,
                      erosao: erNuv,
                      cfgCel
                    }
                  );
                }
              }

              if (pd < 0.7) {
                const po = pd / 0.7;
                desenharAnelPerspectivaCel(ctx, tx, ty + 8, raio * lerp(0.38, 1.4, easeOutCubic(po)), {
                  escalaY,
                  espessura: lerp(9.6, 2.2, po),
                  metade: 'frente',
                  corExterna: po < 0.45 ? COR_FOGO_CONTORNO : undefined,
                  corPrincipal: COR_FOGO_MED,
                  corBrilho: COR_FOGO_DESTAQUE,
                  alfa: Math.max(0, 1 - po * 0.85),
                  erosao: limitar(0.16 + po * 0.82, 0, 0.96),
                  pose: flip.quadro
                });
              }
              if (pd > 0.05 && pd < 0.86) {
                const pe = (pd - 0.05) / 0.81;
                desenharAnelPerspectivaCel(ctx, tx, ty + 8, raio * lerp(0.32, 1.46, easeOutCubic(pe)), {
                  escalaY,
                  espessura: lerp(8.2, 1.8, pe),
                  metade: 'frente',
                  corExterna: pe < 0.4 ? COR_RAIO_CONTORNO : undefined,
                  corPrincipal: COR_RAIO_CIANO,
                  corBrilho: COR_RAIO_NUCLEO,
                  alfa: Math.max(0, 1 - pe * 0.86),
                  erosao: limitar(0.2 + pe * 0.78, 0, 0.96),
                  pose: flip.quadro + 2
                });
              }

              // Gotas/lascas curvas de chama desprendendo e subindo até o fim da dissipação
              if (pd > 0.08 && pd < 0.99) {
                const qG = cfgFogo.nivel === 'baixa' ? 4 : cfgFogo.nivel === 'media' ? 7 : 9;
                const fDisp = pd < 0.8 ? 1 : Math.max(0, 1 - (pd - 0.8) / 0.21);
                for (let i = 0; i < qG; i++) {
                  const fase = (tSeg * (0.95 + (i % 3) * 0.18) + i * (1 / qG)) % 1;
                  const vida = Math.sin(fase * Math.PI);
                  if (vida <= 0.12) continue;
                  const aG = lerp(-Math.PI * 0.88, -Math.PI * 0.12, (i + 0.5) / qG);
                  const dG = raio * lerp(0.46, 1.3, fase) * expImp;
                  const gx = tx + Math.cos(aG) * dG + dirFluxo * fase * raio * 0.26;
                  const gy = ty + Math.sin(aG) * dG * 1.0 - fase * raio * 0.52;
                  desenharGotaChama(
                    ctx,
                    gx,
                    gy,
                    raio * 0.076 * vida,
                    raio * 0.2 * vida,
                    -Math.PI / 2 + dirFluxo * 0.22 + Math.cos(aG) * 0.24,
                    dirFluxo * 0.46,
                    palFogo,
                    { alfa: vida * fDisp * 0.96, comMiolo: i % 2 === 0 }
                  );
                }
              }
            }
          },

          /* ==================================================================
             CAMADA 3 (topoLighter): Brilhos no núcleo/troncos/chão + brasas e fagulhas
             ================================================================== */
          topoLighter: () => {
            if (cargaAtiva && alfaCarga > 0.02) {
              desenharBrilhoFogoSuave(ctx, ox, oy + 12, rSelo * 1.15, rSelo * 0.65, alfaCarga * 0.42, palFogo, cfgFogo);
              desenharBrilhoFogoSuave(ctx, cxCarga, cyCarga, rOrbe * 2.1, rOrbe * 1.85, alfaCarga * 0.54, palFogo, cfgFogo);
              desenharSpriteBrilho(ctx, cxCarga, cyCarga, rOrbe * 1.75, COR_RAIO_AZUL, alfaCarga * 0.66, COR_RAIO_NUCLEO, cfgCel);
            }

            if (feixeAtivo && alfaFeixe > 0.02 && erFeixe < 0.72) {
              const fB = alfaFeixe * (1 - erFeixe * 0.7);
              desenharSpriteBrilho(ctx, x0Feixe, y0Feixe, 46, COR_RAIO_AZUL, fB * 0.62, COR_RAIO_NUCLEO, cfgCel);
              desenharSpriteBrilho(ctx, lerp(x0Feixe, pxFeixe, 0.5), lerp(y0Feixe, pyFeixe, 0.5), 52, COR_RAIO_CIANO, fB * 0.42, COR_RAIO_NUCLEO, cfgCel);
              desenharBrilhoFogoSuave(ctx, pxFeixe, pyFeixe, 48, 36, fB * 0.56, palFogo, cfgFogo, ang);
              desenharSpriteBrilho(ctx, pxFeixe, pyFeixe, 46, COR_RAIO_CIANO, fB * 0.64, COR_RAIO_NUCLEO, cfgCel);
            }

            if (impactoAtivo && pd < 0.64) {
              const fb = pd < 0.1 ? pd / 0.1 : Math.pow(1 - (pd - 0.1) / 0.54, 1.35);
              desenharBrilhoFogoSuave(ctx, tx, ty - 8, raio * 1.28 * expImp, raio * 1.04 * expImp, fb * 0.54, palFogo, cfgFogo);
              desenharSpriteBrilho(ctx, tx, ty - 4, raio * 0.96 * expImp, COR_RAIO_AZUL, fb * 0.62, COR_RAIO_NUCLEO, cfgCel);
              if (alfaTroncoAlto > 0.05) {
                desenharSpriteBrilho(ctx, topoX, topoY + 4, raio * 0.54, COR_RAIO_CIANO, alfaTroncoAlto * 0.62, COR_RAIO_NUCLEO, cfgCel);
              }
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
