<script lang="ts">
  import { onMount } from 'svelte';
  import { PALETAS_CEL, type PaletaCel4, type QualidadeAnimacao } from '../elementos';
  import {
    cadenciaFlipbook,
    desenharEstilhacoCel,
    desenharFitaVariavelCel,
    desenharImpactoPontiagudoCel,
    desenharSpriteBrilho,
    desenharSpriteFumaca,
    desenharVolutaCel,
    escalarQtdCel,
    executarPipelineCel,
    obterConfigCel,
    type ConfigCel
  } from '../formas-cel';
  import {
    criarRng,
    easeInOutQuad,
    easeOutCubic,
    iniciarLoopCanvas,
    lerp,
    limitar,
    type Ponto
  } from '../motor-canvas';

  interface Props {
    /** Ponto de origem (conjurador) em pixels. */
    de: Ponto;
    /** Direção central do cone colossal em graus (0 = direita). */
    angulo?: number;
    /** Alcance do cone em pixels (padrão: 320). */
    comprimento?: number;
    /** Abertura do cone em graus (padrão: 72). */
    abertura?: number;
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
    comprimento = 320,
    abertura = 72,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const compSeguro = $derived(Math.max(140, comprimento));
  const caixa = $derived(Math.max(600, (compSeguro + 200) * 2));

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
    vermelho: boolean;
  }

  interface FitaConeDef {
    fase: number;
    ampFator: number;
    voltas: number;
    larg: number;
    vel: number;
    vermelha: boolean;
    escura: boolean;
  }

  interface ExplosaoCadeiaDef {
    dFrac: number;
    latFrac: number;
    tIni: number;
    dur: number;
    raio: number;
    sem: number;
    vermelha: boolean;
    grande: boolean;
    detonou: boolean;
    fissuras: Ponto[][];
    chamuscado: VerticeOrganico[];
  }

  interface RochaParticula {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    tam: number;
    rot: number;
    vRot: number;
    vida: number;
    vidaMax: number;
    assentada: boolean;
    tomIdx: number;
    vermelha: boolean;
    pts: Ponto[];
  }

  interface NuvemParticula {
    x: number;
    y: number;
    vx: number;
    vy: number;
    subida: number;
    rIni: number;
    rFim: number;
    vida: number;
    vidaMax: number;
    luzX: number;
    luzY: number;
    rot: number;
    pose: number;
    frente: boolean;
    rimVermelho: boolean;
  }

  interface BrasaParticula {
    xBase: number;
    y: number;
    vx: number;
    vy: number;
    ampEsp: number;
    freqEsp: number;
    faseEsp: number;
    tam: number;
    vida: number;
    vidaMax: number;
    espiral: boolean;
    tipo: 'brasa' | 'fagulha' | 'lasca' | 'gota';
    vermelha: boolean;
    branca: boolean;
    aditivo: boolean;
    rot: number;
    vRot: number;
    curv: number;
    pose: number;
  }

  onMount(() => {
    const cfgCel: ConfigCel = obterConfigCel(qualidade);
    const baixa = cfgCel.nivel === 'baixa';
    const media = cfgCel.nivel === 'media';
    const radCentro = (angulo * Math.PI) / 180;
    const meiaAb = ((limitar(abertura, 28, 96) / 2) * Math.PI) / 180;
    const ux = Math.cos(radCentro);
    const uy = Math.sin(radCentro);
    const nx = -uy;
    const ny = ux;
    const escalaY = 0.56;
    const TAU = Math.PI * 2;
    const DURACAO_MS = 3450;

    // Paleta vitrine Mata-Dragão: Roxo arcano vibrante + Vermelho carmesim/laranja-brasa · Branco só no núcleo
    const C_OUT_R = '#120422';
    const C_OUT_V = '#26040b';
    const C_RX_ESC = '#3a0e7a';
    const C_RX_MED = '#7626e6';
    const C_RX_MAG = '#c83cff';
    const C_RX_LIL = '#e8c2ff';

    const C_VM_SANG = '#9c0c27';
    const C_VM_CARM = '#e81e42';
    const C_VM_BRASA = '#ff6226';
    const C_VM_QUENTE = '#ffba66';

    const C_NUC_LIL = '#faf0ff';
    const C_NUC = '#ffffff';

    const C_ROC_0 = '#1d1226';
    const C_ROC_1 = '#4a3454';
    const C_ROC_2 = '#7e6087';

    const palRoxoCel: PaletaCel4 = {
      ...PALETAS_CEL.essencia,
      nucleo: C_NUC,
      claro: C_RX_LIL,
      medio: C_RX_MED,
      escuro: C_OUT_R,
      fumacaEscura: '#160d24',
      fumacaMedia: '#3a2457',
      fumacaLuz: '#df9eff'
    };

    const palVermCel: PaletaCel4 = {
      ...PALETAS_CEL.fogo,
      nucleo: C_NUC,
      claro: C_VM_BRASA,
      medio: C_VM_CARM,
      escuro: C_OUT_V,
      fumacaEscura: '#1f0d16',
      fumacaMedia: '#4f2233',
      fumacaLuz: '#ff6e4a'
    };

    const rochas: RochaParticula[] = [];
    const nuvens: NuvemParticula[] = [];
    const brasas: BrasaParticula[] = [];

    const rngInit = criarRng(50520);

    const gerarPoliRocha = (rng: () => number, ehLasca: boolean): Ponto[] => {
      const n = ehLasca ? 5 : 6 + Math.floor(rng() * 2);
      const pts: Ponto[] = [];
      for (let i = 0; i < n; i++) {
        const a = (i * TAU) / n + (rng() - 0.5) * (ehLasca ? 0.4 : 0.3);
        const rx = ehLasca
          ? i === 0
            ? lerp(1.3, 1.65, rng())
            : lerp(0.5, 1.0, rng())
          : lerp(0.72, 1.15, rng());
        const ry = ehLasca ? lerp(0.42, 0.72, rng()) : lerp(0.68, 1.06, rng());
        pts.push({ x: Math.cos(a) * rx, y: Math.sin(a) * ry });
      }
      return pts;
    };

    // 4 Fitas helicoidais curvas e visíveis (espessura variável, maioria vermelha carmesim/brasa envolvendo o cone frente/trás)
    const qtdFitas = baixa ? 2 : media ? 3 : 4;
    const fitasCone: FitaConeDef[] = Array.from({ length: qtdFitas }, (_, i) => ({
      fase: (i * TAU) / qtdFitas + 0.35,
      ampFator: lerp(0.82, 1.04, (i * 0.43) % 1),
      voltas: i % 2 === 0 ? 0.88 : 0.78,
      larg: lerp(8.8, 12.6, i % 2 === 0 ? 0.85 : 0.35),
      vel: i % 2 === 0 ? 6.4 : 7.6,
      vermelha: i !== 1,
      escura: i === 3
    }));

    // Filetes curvos sugados na Carga (Ato 1 — mantido forte e rico)
    const qtdFiletesCarga = baixa ? 6 : media ? 10 : 14;
    const filetesCarga = Array.from({ length: qtdFiletesCarga }, (_, i) => {
      const a = (i * TAU) / qtdFiletesCarga + (rngInit() - 0.5) * 0.2;
      return {
        ang: a,
        frente: Math.sin(a) >= 0,
        distMax: lerp(84, 134, rngInit()),
        curv: (i % 2 === 0 ? 1 : -1) * lerp(0.48, 0.92, rngInit()),
        vel: lerp(1.25, 1.95, rngInit()),
        fase: rngInit(),
        larg: lerp(4.2, 8.0, rngInit()),
        vermelho: i % 2 === 1
      };
    });

    // Rachaduras no solo sob o conjurador (surgem na Carga e esfriam lentamente no Ato 4)
    const rachadurasOrigem = Array.from({ length: 7 }, (_, i) => {
      const a0 = (i * TAU) / 7 + (rngInit() - 0.5) * 0.28;
      const compR = lerp(52, 92, rngInit());
      const pts: Ponto[] = [{ x: 0, y: 0 }];
      let a = a0;
      for (let s = 1; s <= 5; s++) {
        a += (rngInit() - 0.5) * 0.34;
        const d = (compR * s) / 5;
        pts.push({ x: Math.cos(a) * d, y: Math.sin(a) * d * escalaY });
      }
      return { pts, larg: lerp(3.4, 5.4, rngInit()), vermelha: i % 2 === 0 };
    });

    const ordemRunas = [0, 7, 3, 10, 5, 1, 8, 11, 4, 2, 9, 6];
    const runaApagou = Array.from({ length: 12 }, () => false);

    // Cadeia de 4 explosões intermediárias visíveis (~300ms+ cada) avançando sobre o cone + EXPLOSÃO FINAL MONUMENTAL!
    const defsExplosoes = [
      { dFrac: 0.3, latFrac: -0.16, tIni: 0.295, dur: 0.28, raio: 48, sem: 109, vermelha: false, grande: false },
      { dFrac: 0.5, latFrac: 0.18, tIni: 0.355, dur: 0.29, raio: 58, sem: 223, vermelha: true, grande: false },
      { dFrac: 0.69, latFrac: -0.15, tIni: 0.405, dur: 0.29, raio: 64, sem: 337, vermelha: false, grande: false },
      { dFrac: 0.85, latFrac: 0.14, tIni: 0.465, dur: 0.29, raio: 68, sem: 449, vermelha: true, grande: false },
      { dFrac: 0.96, latFrac: 0.0, tIni: 0.555, dur: 0.35, raio: 108, sem: 773, vermelha: true, grande: true }
    ];

    const explosoes: ExplosaoCadeiaDef[] = defsExplosoes.map((d) => {
      const rg = criarRng(d.sem);
      const qF = d.grande ? 9 : 5;
      const fissuras: Ponto[][] = Array.from({ length: qF }, (_, k) => {
        const a0 = (k * TAU) / qF + (rg() - 0.5) * 0.34;
        const compF = d.raio * lerp(0.88, d.grande ? 1.48 : 1.24, rg());
        const pts: Ponto[] = [{ x: 0, y: 0 }];
        let a = a0;
        for (let s = 1; s <= 5; s++) {
          a += (rg() - 0.5) * 0.28;
          const distF = (compF * s) / 5;
          pts.push({ x: Math.cos(a) * distF, y: Math.sin(a) * distF * escalaY });
        }
        return pts;
      });
      const chamuscado: VerticeOrganico[] = [];
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12;
        const rr = d.raio * lerp(0.88, 1.18, rg());
        chamuscado.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr * escalaY });
      }
      return { ...d, detonou: false, fissuras, chamuscado };
    });

    const fissurasCone = Array.from({ length: 8 }, (_, i) => {
      const fDist = lerp(0.18, 0.88, i / 7);
      const lado = i % 2 === 0 ? 1 : -1;
      const angR = radCentro + lado * lerp(0.35, 0.82, rngInit());
      const compF = lerp(34, 68, rngInit());
      return { fDist, latF: lado * lerp(0.1, 0.42, rngInit()), angR, compF, vermelha: i % 2 === 0, sem: 900 + i * 37 };
    });

    let disparou = false;
    let erodiuCone = false;
    let acumCarga = 0;
    let acumCone = 0;
    let acumDissip = 0;
    let acumFumaca = 0;

    /* ========================================================================
       Helpers geométricos suaves (Catmull-Rom, recortes em gota, fissuras,
       fluxos, anéis 3/4, nuvem cel-shaded 3 tons com rim vivo)
       ======================================================================== */

    const adicionarContornoSuave = (ctx: CanvasRenderingContext2D, pts: VerticeOrganico[], ten = 0.22) => {
      const n = pts.length;
      if (n < 3) return;
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 0; i < n; i++) {
        const p0 = pts[(i - 1 + n) % n];
        const p1 = pts[i];
        const p2 = pts[(i + 1) % n];
        const p3 = pts[(i + 2) % n];
        const t1 = p1.ponta ? 0.04 : ten;
        const t2 = p2.ponta ? 0.04 : ten;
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
      curv = 0.26
    ) => {
      if (rx <= 0.6 || ry <= 0.6) return;
      const ca = Math.cos(rotA);
      const sa = Math.sin(rotA);
      const rot = (lx: number, ly: number): VerticeOrganico => ({
        x: cx + lx * ca - ly * sa,
        y: cy + lx * sa + ly * ca
      });
      adicionarContornoSuave(ctx, [
        { ...rot(0, -ry * 1.15), ponta: true },
        rot(rx * 0.92 + curv * rx, -ry * 0.14),
        rot(rx * 0.6, ry * 0.86),
        rot(-curv * rx * 0.36, ry * 0.96),
        rot(-rx * 0.82 + curv * rx * 0.48, ry * 0.2),
        rot(-rx * 0.56 + curv * rx, -ry * 0.46)
      ]);
    };

    const trazarPoli = (ctx: CanvasRenderingContext2D, pts: Ponto[], esc = 1) => {
      if (pts.length < 3) return;
      ctx.beginPath();
      ctx.moveTo(pts[0].x * esc, pts[0].y * esc);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x * esc, pts[i].y * esc);
      ctx.closePath();
    };

    const desenharFissuraAfilada = (ctx: CanvasRenderingContext2D, pts: Ponto[], largIni: number, cor: string) => {
      const n = pts.length;
      if (n < 2 || largIni <= 0.25) return;
      const esq: Ponto[] = [];
      const dir: Ponto[] = [];
      for (let i = 0; i < n; i++) {
        const f = i / (n - 1);
        const pv = pts[Math.max(0, i - 1)];
        const nxP = pts[Math.min(n - 1, i + 1)];
        const dx = nxP.x - pv.x;
        const dy = nxP.y - pv.y;
        const d = Math.hypot(dx, dy) || 1;
        const pnx = -dy / d;
        const pny = dx / d;
        const w = largIni * Math.pow(1 - f, 0.82) * 0.5;
        esq.push({ x: pts[i].x + pnx * w, y: pts[i].y + pny * w });
        dir.push({ x: pts[i].x - pnx * w, y: pts[i].y - pny * w });
      }
      ctx.fillStyle = cor;
      ctx.beginPath();
      ctx.moveTo(esq[0].x, esq[0].y);
      for (let i = 1; i < n; i++) ctx.lineTo(esq[i].x, esq[i].y);
      ctx.lineTo(pts[n - 1].x, pts[n - 1].y);
      for (let i = n - 1; i >= 0; i--) ctx.lineTo(dir[i].x, dir[i].y);
      ctx.closePath();
      ctx.fill();
    };

    const desenharLinhaFluxo = (
      ctx: CanvasRenderingContext2D,
      pts: Ponto[],
      largMax: number,
      cor: string,
      alfa = 1,
      pico = 0.36
    ) => {
      const n = pts.length;
      if (n < 2 || largMax <= 0.35 || alfa <= 0.01) return;
      const esq: Ponto[] = [];
      const dir: Ponto[] = [];
      for (let i = 0; i < n; i++) {
        const f = i / (n - 1);
        const pv = pts[Math.max(0, i - 1)];
        const nxP = pts[Math.min(n - 1, i + 1)];
        const dx = nxP.x - pv.x;
        const dy = nxP.y - pv.y;
        const d = Math.hypot(dx, dy) || 1;
        const pnx = -dy / d;
        const pny = dx / d;
        const env =
          f < pico
            ? Math.sin((f / Math.max(0.05, pico)) * (Math.PI / 2))
            : Math.pow(Math.max(0, 1 - (f - pico) / Math.max(0.05, 1 - pico)), 1.32);
        const w = largMax * env * 0.5;
        esq.push({ x: pts[i].x + pnx * w, y: pts[i].y + pny * w });
        dir.push({ x: pts[i].x - pnx * w, y: pts[i].y - pny * w });
      }
      ctx.save();
      ctx.globalAlpha *= limitar(alfa, 0, 1);
      ctx.fillStyle = cor;
      ctx.beginPath();
      ctx.moveTo(esq[0].x, esq[0].y);
      for (let i = 1; i < n; i++) ctx.lineTo(esq[i].x, esq[i].y);
      for (let i = n - 1; i >= 0; i--) ctx.lineTo(dir[i].x, dir[i].y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    /** Fumaça cel-shaded verdadeira: nuvem cúmulos irregular (base achatada, lóbulos de tamanhos variados,
     *  topo desfiado), mais translúcida, em 3 tons com rim roxo/vermelho. ZERO formato de estrela! */
    const desenharFumacaCel3Tons = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      raio: number,
      rot: number,
      pose: number,
      luzX: number,
      luzY: number,
      rimVermelho: boolean,
      forcaRim: number,
      alfa: number,
      erosao: number
    ) => {
      const er = limitar(erosao, 0, 1);
      const rEf = raio * (1 - er * 0.44);
      if (rEf <= 3 || alfa <= 0.02 || er >= 0.96) return;

      const v = Math.abs(Math.floor(pose)) % 4;
      // Lóbulos cúmulos assimétricos (base larga/achatada, meio encorpado, topo desfiado com tufos menores)
      const lobos: Array<[number, number, number]> =
        v === 0
          ? [
              [-0.64, 0.24, 0.34],
              [-0.08, 0.25, 0.44],
              [0.54, 0.22, 0.32],
              [-0.36, -0.04, 0.46],
              [0.24, -0.02, 0.42],
              [-0.12, -0.4, 0.36],
              [0.26, -0.34, 0.24],
              [0.58, -0.16, 0.18]
            ]
          : v === 1
            ? [
                [-0.58, 0.24, 0.32],
                [0.06, 0.24, 0.46],
                [0.64, 0.22, 0.3],
                [-0.28, -0.02, 0.42],
                [0.34, -0.06, 0.44],
                [0.14, -0.42, 0.34],
                [-0.24, -0.34, 0.24],
                [-0.62, -0.14, 0.18]
              ]
            : v === 2
              ? [
                  [-0.68, 0.22, 0.3],
                  [-0.14, 0.24, 0.42],
                  [0.44, 0.24, 0.38],
                  [-0.4, -0.06, 0.4],
                  [0.14, -0.08, 0.46],
                  [-0.04, -0.44, 0.32],
                  [0.42, -0.28, 0.26],
                  [-0.48, -0.32, 0.17]
                ]
              : [
                  [-0.54, 0.24, 0.36],
                  [0.12, 0.24, 0.42],
                  [0.62, 0.2, 0.28],
                  [-0.22, -0.06, 0.48],
                  [0.36, 0.0, 0.38],
                  [-0.32, -0.42, 0.3],
                  [0.12, -0.36, 0.28],
                  [0.48, -0.34, 0.16]
                ];

      const montar = (sc = 1) => {
        ctx.beginPath();
        for (const [lx, ly, lr] of lobos) {
          ctx.moveTo(lx + lr * sc, ly);
          ctx.arc(lx, ly, lr * sc, 0, TAU);
        }
      };

      // Inclinação suave mantendo a base achatada orientada para baixo (sem girar de ponta-cabeça!)
      const tilt = Math.sin(rot) * 0.22;
      const angL = Math.atan2(luzY - y, luzX - x) - tilt;
      const lx = Math.cos(angL);
      const ly = Math.sin(angL);

      const cOut = rimVermelho ? '#1c0912' : '#120821';
      const cEsc = rimVermelho ? '#2c1522' : '#201336';
      const cMed = rimVermelho ? '#5b2a40' : '#472c6e';
      const cRim = rimVermelho ? '#ff7048' : '#e09eff';

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt);
      ctx.scale(rEf * 1.12, rEf * 0.94);
      ctx.globalAlpha *= limitar(alfa * 0.78, 0, 1);

      // Contorno sutil (leve, nunca ficha opaca)
      montar(1.045);
      ctx.fillStyle = cOut;
      ctx.fill();

      // Tom 1: Sombra translúcida + clip na união dos lóbulos
      ctx.save();
      montar(1.0);
      ctx.fillStyle = cEsc;
      ctx.fill();
      ctx.clip();

      // Tom 2: Meio-tom volumétrico voltado para a luz/topo
      ctx.save();
      ctx.translate(lx * 0.16, Math.min(-0.08, ly * 0.16));
      montar(0.95);
      ctx.fillStyle = cMed;
      ctx.fill();
      ctx.restore();

      // Tom 3: Rim light recortado em crescente na borda iluminada
      if (cfgCel.tonsFumaca >= 3 && cfgCel.rimLight && forcaRim > 0.08) {
        ctx.save();
        ctx.globalAlpha *= limitar(forcaRim * 0.92, 0, 1);
        montar(1.0);
        ctx.fillStyle = cRim;
        ctx.fill();
        ctx.translate(-lx * 0.2, -ly * 0.2);
        montar(0.96);
        ctx.fillStyle = cMed;
        ctx.fill();
        ctx.translate(-lx * 0.18, -ly * 0.18);
        montar(0.94);
        ctx.fillStyle = cEsc;
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // Tufos desfiados subindo do topo ao se desfazer
      if (er > 0.25 && !baixa) {
        const fD = (er - 0.25) / 0.75;
        ctx.save();
        ctx.globalAlpha *= (1 - fD) * 0.72;
        for (let w = 0; w < 2; w++) {
          const wx = (w === 0 ? -0.34 : 0.36) + (v - 1.5) * 0.08;
          const wy = -0.58 - fD * (0.48 + w * 0.18);
          const wr = (0.16 - w * 0.03) * (1 - fD * 0.45);
          ctx.fillStyle = cMed;
          ctx.beginPath();
          ctx.arc(wx, wy, wr, 0, TAU);
          ctx.fill();
          if (cfgCel.rimLight) {
            ctx.fillStyle = cRim;
            ctx.beginPath();
            ctx.arc(wx + lx * wr * 0.28, wy + ly * wr * 0.28, wr * 0.52, 0, TAU);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      ctx.restore();
    };

    const desenharAnelSuave = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      rAnel: number,
      op: {
        ey?: number;
        rot?: number;
        esp: number;
        metade: 'tras' | 'frente' | 'completo';
        corContorno?: string;
        corCorpo: string;
        corBrilho?: string;
        alfa: number;
        erosao: number;
        pose: number;
        pedacos?: number;
      }
    ) => {
      const { ey = escalaY, rot = 0, esp, metade, corContorno, corCorpo, corBrilho, alfa, erosao, pose, pedacos = 4 } = op;
      const er = limitar(erosao, 0, 1);
      if (rAnel <= 3 || esp <= 0.4 || alfa <= 0.01 || er >= 0.97) return;

      const aIni = metade === 'tras' ? Math.PI : 0;
      const aFim = metade === 'frente' ? Math.PI : TAU;
      const segsT = baixa ? 26 : 44;

      const trazarArco = (a0: number, a1: number, espB: number, cor: string, offR = 0) => {
        const passos = Math.max(8, Math.round(((a1 - a0) / Math.PI) * segsT));
        const ext: Ponto[] = [];
        const inn: Ponto[] = [];
        for (let i = 0; i <= passos; i++) {
          const f = i / passos;
          const a = lerp(a0, a1, f);
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          const prof = 0.6 + 0.54 * ((sa + 1) * 0.5);
          const ponta = er > 0.06 ? Math.sin(f * Math.PI) : 1;
          const w = espB * prof * (0.16 + 0.84 * ponta);
          const rE = rAnel + offR + w * 0.5;
          const rI = Math.max(0.5, rAnel + offR - w * 0.5);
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
      if (rot) ctx.rotate(rot);
      ctx.globalAlpha *= limitar(alfa, 0, 1);

      const trechos: Array<[number, number]> = [];
      if (er <= 0.08) {
        trechos.push([aIni, aFim]);
      } else {
        const peds = metade === 'completo' ? pedacos * 2 : pedacos;
        const passo = (aFim - aIni) / peds;
        const gap = passo * limitar((er - 0.08) * 0.88, 0.06, 0.8);
        const shift = ((pose % 7) - 3) * 0.04;
        for (let k = 0; k < peds; k++) {
          const t0 = aIni + k * passo + gap * 0.5 + shift;
          const t1 = aIni + (k + 1) * passo - gap * 0.5 + shift;
          if (t1 - t0 > 0.05) trechos.push([limitar(t0, aIni, aFim), limitar(t1, aIni, aFim)]);
        }
      }

      for (const [t0, t1] of trechos) {
        if (t1 - t0 <= 0.04) continue;
        if (corContorno) trazarArco(t0, t1, esp * (1 - er * 0.42) + 3.4, corContorno, 0);
        trazarArco(t0, t1, esp * (1 - er * 0.48), corCorpo, 0);
        if (corBrilho) trazarArco(t0, t1, Math.max(1.1, esp * 0.36 * (1 - er * 0.5)), corBrilho, -esp * 0.13);
      }
      ctx.restore();
    };

    /* ========================================================================
       Sistema de Raios Orgânicos & Hierárquicos (deslocamento de ponto médio
       recursivo com desvios irregulares de médio e curto alcance, variação de
       espessura e ramos laterais curtos afinando — ZERO bastões retos!)
       ======================================================================== */

    const gerarPolilinhaRaio = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      niveis: number,
      desloc: number,
      sem: number,
      arco = 0
    ): Ponto[] => {
      const rng = criarRng(sem);
      const dx = x2 - x1;
      const dy = y2 - y1;
      const dist = Math.hypot(dx, dy) || 1;
      const pnx = -dy / dist;
      const pny = dx / dist;
      let pts: Ponto[] = [
        { x: x1, y: y1 },
        { x: x2, y: y2 }
      ];
      let amp = desloc;
      const maxNiv = limitar(Math.round(niveis), 2, 4);
      for (let n = 0; n < maxNiv; n++) {
        const prox: Ponto[] = [pts[0]];
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i];
          const b = pts[i + 1];
          const fMid = (i + 0.5) / (pts.length - 1);
          const mx = (a.x + b.x) * 0.5;
          const my = (a.y + b.y) * 0.5;
          const sinal = rng() > 0.48 ? 1 : -1;
          const mag = lerp(0.34, 1.0, rng());
          const jitter = sinal * mag * amp * (0.48 + 0.52 * Math.sin(fMid * Math.PI));
          const drift = n === 0 ? arco * Math.sin(fMid * Math.PI) : 0;
          const sdx = b.x - a.x;
          const sdy = b.y - a.y;
          const sd = Math.hypot(sdx, sdy) || 1;
          const snx = n === 0 ? pnx : -sdy / sd;
          const sny = n === 0 ? pny : sdx / sd;
          prox.push({ x: mx + snx * jitter + pnx * drift, y: my + sny * jitter + pny * drift });
          prox.push(b);
        }
        pts = prox;
        amp *= 0.58;
      }
      return pts;
    };

    const gerarArvoreRaio = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      largBase: number,
      largPonta: number,
      qtdSec: number,
      desloc: number,
      sem: number,
      vermelho: boolean,
      arco = 0
    ): RamoRaio[] => {
      const dist = Math.max(24, Math.hypot(x2 - x1, y2 - y1));
      const angR = Math.atan2(y2 - y1, x2 - x1);
      const nivTronco = dist > 140 ? 4 : dist > 75 ? 3 : 2;
      const tronco = gerarPolilinhaRaio(x1, y1, x2, y2, nivTronco, desloc, sem, arco);
      const ramos: RamoRaio[] = [{ pts: tronco, largBase, largPonta, nivel: 1, vermelho }];
      if (tronco.length < 4 || qtdSec <= 0) return ramos;

      const rng = criarRng(sem + 313);
      const qTerc = baixa ? 0 : 1;
      for (let r = 0; r < qtdSec; r++) {
        const fIdx = lerp(0.18, 0.82, (r + 0.35 + rng() * 0.3) / qtdSec);
        const idx = limitar(Math.round(fIdx * (tronco.length - 1)), 1, tronco.length - 2);
        const p0 = tronco[idx];
        const lado = r % 2 === 0 ? 1 : -1;
        const aSec = angR + lado * lerp(0.32, 0.78, rng());
        const compSec = dist * lerp(0.14, 0.28, rng()) * lerp(1.06, 0.68, fIdx);
        const ptsSec = gerarPolilinhaRaio(
          p0.x,
          p0.y,
          p0.x + Math.cos(aSec) * compSec,
          p0.y + Math.sin(aSec) * compSec,
          2,
          compSec * 0.2,
          sem + r * 53 + 17
        );
        const wSec = lerp(largBase, largPonta, fIdx) * lerp(0.42, 0.56, rng());
        ramos.push({ pts: ptsSec, largBase: wSec, largPonta: 0.4, nivel: 2, vermelho });

        for (let t = 0; t < qTerc; t++) {
          if (ptsSec.length < 4 || rng() < 0.35) continue;
          const pt0 = ptsSec[Math.min(ptsSec.length - 2, 2)];
          const ladoT = (r + t) % 2 === 0 ? -1 : 1;
          const aT = aSec + ladoT * lerp(0.28, 0.65, rng());
          const compT = compSec * lerp(0.36, 0.55, rng());
          const ptsT = gerarPolilinhaRaio(
            pt0.x,
            pt0.y,
            pt0.x + Math.cos(aT) * compT,
            pt0.y + Math.sin(aT) * compT,
            2,
            compT * 0.18,
            sem + r * 97 + t * 29
          );
          ramos.push({
            pts: ptsT,
            largBase: Math.max(1.8, wSec * 0.45),
            largPonta: 0.18,
            nivel: 3,
            vermelho
          });
        }
      }
      return ramos;
    };

    const desenharRamoRaio = (ctx: CanvasRenderingContext2D, ramo: RamoRaio, alfa: number, erosao = 0) => {
      const { pts, largBase, largPonta, nivel, vermelho } = ramo;
      const er = limitar(erosao, 0, 1);
      if (pts.length < 2 || alfa <= 0.01 || er >= 0.96) return;
      const lim = er > 0.15 ? Math.max(2, Math.ceil(pts.length * (1 - (er - 0.15) * 0.5))) : pts.length;
      const sub = pts.slice(0, lim);
      const n = sub.length;
      if (n < 2) return;
      const escW = 1 - er * 0.52;

      const preencher = (wIni: number, wFim: number, cor: string) => {
        if (wIni <= 0.2 && wFim <= 0.2) return;
        const esq: Ponto[] = [];
        const dir: Ponto[] = [];
        for (let i = 0; i < n; i++) {
          const f = i / (n - 1);
          const pv = sub[Math.max(0, i - 1)];
          const nxP = sub[Math.min(n - 1, i + 1)];
          const dx = nxP.x - pv.x;
          const dy = nxP.y - pv.y;
          const d = Math.hypot(dx, dy) || 1;
          const pnx = -dy / d;
          const pny = dx / d;
          const pulsoW = 0.72 + 0.42 * Math.sin(f * 13.5 + nivel * 2.1) * (1 - f * 0.35);
          const w = lerp(wIni, wFim, Math.pow(f, 0.72)) * pulsoW * escW * 0.5;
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

      const cOut = vermelho ? C_OUT_V : C_OUT_R;
      const cMed = vermelho ? C_VM_CARM : C_RX_MED;
      const cCla = vermelho ? C_VM_BRASA : C_RX_LIL;
      const cNuc = vermelho ? '#fff0e6' : C_NUC;

      ctx.save();
      ctx.globalAlpha *= limitar(alfa, 0, 1);
      if (er < 0.85) {
        const extra = nivel === 1 ? 4.4 : nivel === 2 ? 2.6 : 1.6;
        preencher(largBase + extra, largPonta + extra * 0.24, cOut);
      }
      preencher(largBase, largPonta, cMed);
      preencher(largBase * (nivel === 1 ? 0.68 : 0.58), largPonta * 0.5, cCla);
      if (nivel === 1 && er < 0.8) {
        preencher(largBase * 0.36, Math.max(0.7, largPonta * 0.28), C_NUC);
      } else if (nivel === 2 && er < 0.62) {
        preencher(largBase * 0.28, 0.22, cNuc);
      }
      ctx.restore();
    };

    const desenharArvoreRaio = (ctx: CanvasRenderingContext2D, ramos: RamoRaio[], alfa: number, erosao = 0) => {
      for (let i = ramos.length - 1; i >= 0; i--) {
        desenharRamoRaio(ctx, ramos[i], alfa, erosao);
      }
    };

    /* ========================================================================
       ATO 1: Grande Círculo Arcano Triplo Dracônico (mantido impecável +
       erosão gradual estendida até o fim do Ato 4)
       ======================================================================== */

    const desenharRunaDraconica = (ctx: CanvasRenderingContext2D, tipo: number, s: number) => {
      ctx.beginPath();
      switch (tipo % 6) {
        case 0:
          ctx.moveTo(-s * 0.68, s * 0.66);
          ctx.lineTo(0, -s);
          ctx.lineTo(s * 0.68, s * 0.66);
          ctx.moveTo(0, -s * 0.52);
          ctx.lineTo(0, s * 0.82);
          break;
        case 1:
          ctx.moveTo(0, -s);
          ctx.lineTo(s * 0.64, 0);
          ctx.lineTo(0, s);
          ctx.lineTo(-s * 0.64, 0);
          ctx.closePath();
          ctx.moveTo(-s * 0.4, 0);
          ctx.lineTo(s * 0.4, 0);
          break;
        case 2:
          ctx.arc(0, 0, s * 0.46, 0, TAU);
          ctx.moveTo(-s * 0.96, 0);
          ctx.lineTo(s * 0.96, 0);
          ctx.moveTo(0, -s * 0.72);
          ctx.lineTo(0, s * 0.72);
          break;
        case 3:
          ctx.moveTo(-s * 0.72, -s * 0.56);
          ctx.lineTo(0, s * 0.84);
          ctx.lineTo(s * 0.72, -s * 0.56);
          ctx.moveTo(-s * 0.48, -s * 0.1);
          ctx.lineTo(s * 0.48, -s * 0.1);
          break;
        case 4:
          ctx.moveTo(-s * 0.52, -s * 0.9);
          ctx.lineTo(s * 0.48, -s * 0.12);
          ctx.lineTo(-s * 0.46, s * 0.16);
          ctx.lineTo(s * 0.54, s * 0.9);
          break;
        default:
          ctx.moveTo(-s * 0.74, s * 0.62);
          ctx.lineTo(-s * 0.54, -s * 0.64);
          ctx.lineTo(0, s * 0.08);
          ctx.lineTo(s * 0.54, -s * 0.64);
          ctx.lineTo(s * 0.74, s * 0.62);
          break;
      }
      ctx.stroke();
    };

    const desenharCirculoMataDragao = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      rBase: number,
      tSeg: number,
      p: number,
      alfa: number,
      erosao: number,
      metade: 'tras' | 'frente',
      pose: number
    ) => {
      const er = limitar(erosao, 0, 1);
      if (rBase <= 6 || alfa <= 0.01 || er >= 0.98) return;

      ctx.save();
      ctx.globalAlpha *= limitar(alfa, 0, 1);

      if (metade === 'tras') {
        const alfaBase = 1 - er * 0.72;
        desenharSpriteFumaca(ctx, cx, cy, rBase * 1.28, rBase * escalaY * 1.28, '#12031f', 0.66 * alfaBase);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.globalAlpha *= alfaBase;
        ctx.fillStyle = '#18052e';
        ctx.beginPath();
        ctx.ellipse(0, 0, rBase * 1.0, rBase * escalaY * 1.0, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#3a0924';
        ctx.beginPath();
        ctx.ellipse(0, 0, rBase * 0.74, rBase * escalaY * 0.74, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#571248';
        ctx.beginPath();
        ctx.ellipse(0, 0, rBase * 0.44, rBase * escalaY * 0.44, 0, 0, TAU);
        ctx.fill();

        if (er < 0.9) {
          ctx.save();
          ctx.scale(1, escalaY);
          ctx.globalAlpha *= 1 - er * 0.8;
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';

          ctx.save();
          ctx.rotate(tSeg * 1.15);
          const rH = rBase * 0.75;
          const tr12 = () => {
            for (let g = 0; g < 4; g++) {
              ctx.beginPath();
              for (let i = 0; i < 3; i++) {
                const a = (i * TAU) / 3 + (g * Math.PI) / 6;
                if (i === 0) ctx.moveTo(Math.cos(a) * rH, Math.sin(a) * rH);
                else ctx.lineTo(Math.cos(a) * rH, Math.sin(a) * rH);
              }
              ctx.closePath();
              ctx.stroke();
            }
          };
          ctx.strokeStyle = C_OUT_R;
          ctx.lineWidth = 5.4;
          tr12();
          ctx.strokeStyle = C_RX_MAG;
          ctx.lineWidth = 2.6;
          tr12();
          if (!baixa) {
            ctx.strokeStyle = C_RX_LIL;
            ctx.lineWidth = 1.1;
            tr12();
          }
          ctx.restore();

          ctx.save();
          ctx.rotate(-tSeg * 1.75);
          const rInt = rBase * 0.48;
          const tr6 = () => {
            for (let g = 0; g < 2; g++) {
              ctx.beginPath();
              for (let i = 0; i < 3; i++) {
                const a = (i * TAU) / 3 + (g * Math.PI) / 3;
                if (i === 0) ctx.moveTo(Math.cos(a) * rInt, Math.sin(a) * rInt);
                else ctx.lineTo(Math.cos(a) * rInt, Math.sin(a) * rInt);
              }
              ctx.closePath();
              ctx.stroke();
            }
          };
          ctx.strokeStyle = C_OUT_V;
          ctx.lineWidth = 4.4;
          tr6();
          ctx.strokeStyle = C_VM_CARM;
          ctx.lineWidth = 2.2;
          tr6();
          ctx.strokeStyle = C_VM_BRASA;
          ctx.lineWidth = 1.0;
          tr6();
          ctx.restore();

          ctx.restore();
        }
        ctx.restore();
      }

      desenharAnelSuave(ctx, cx, cy, rBase, {
        esp: 8.4,
        metade,
        corContorno: C_OUT_R,
        corCorpo: metade === 'frente' ? C_RX_MAG : C_RX_MED,
        corBrilho: C_RX_LIL,
        alfa: 1,
        erosao: er,
        pose,
        pedacos: 4
      });
      desenharAnelSuave(ctx, cx, cy, rBase * 0.77, {
        esp: 5.6,
        metade,
        corContorno: C_OUT_V,
        corCorpo: metade === 'frente' ? C_VM_CARM : C_VM_SANG,
        corBrilho: C_VM_BRASA,
        alfa: 0.98,
        erosao: er * 1.05,
        pose: pose + 2,
        pedacos: 4
      });
      if (!baixa) {
        desenharAnelSuave(ctx, cx, cy, rBase * 0.51, {
          esp: 3.6,
          metade,
          corContorno: C_OUT_R,
          corCorpo: C_RX_LIL,
          corBrilho: C_NUC,
          alfa: 0.94,
          erosao: er * 1.12,
          pose: pose + 4,
          pedacos: 3
        });
      }

      const qR = baixa ? 6 : 12;
      const rRuna = rBase * 0.89;
      const tamR = limitar(rBase * 0.088, 4.4, 8.0);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 0; i < qR; i++) {
        const a = (i * TAU) / qR - tSeg * 1.35;
        const sa = Math.sin(a);
        if (metade === 'tras' && sa >= 0) continue;
        if (metade === 'frente' && sa < 0) continue;
        const ord = ordemRunas[i % 12];
        const tApaga = 0.7 + (ord / 12) * 0.28;
        if (p >= tApaga) continue;
        const perto = p > tApaga - 0.04 ? (p - (tApaga - 0.04)) / 0.04 : 0;
        const alR = perto > 0.7 ? 1 - (perto - 0.7) / 0.3 : 1;
        const ehVerm = i % 2 === 1;
        const rx = cx + Math.cos(a) * rRuna;
        const ry = cy + sa * rRuna * escalaY - perto * 10;

        ctx.save();
        ctx.translate(rx, ry);
        ctx.scale(1, Math.max(0.62, escalaY + 0.14));
        ctx.rotate(a + Math.PI * 0.5);
        ctx.globalAlpha *= limitar(alR, 0, 1);
        ctx.strokeStyle = ehVerm ? C_OUT_V : C_OUT_R;
        ctx.lineWidth = Math.max(2.8, tamR * 0.48);
        desenharRunaDraconica(ctx, i, tamR);
        ctx.strokeStyle = perto > 0.15 ? C_NUC : ehVerm ? C_VM_BRASA : C_RX_LIL;
        ctx.lineWidth = Math.max(1.5, tamR * 0.24);
        desenharRunaDraconica(ctx, i, tamR);
        ctx.restore();
      }
      ctx.restore();
    };

    /* ========================================================================
       ATO 2: Torrente de Cone em Silhueta Única Contínua (roxo + ~40% vermelho
       carmesim/brasa fluindo, contorno fino + rim luminoso roxo/vermelho,
       ponta arredondada/ondulada apontando para o alvo — ZERO chifres/caudas!)
       ======================================================================== */

    const desenharTorrenteCone = (
      ctx: CanvasRenderingContext2D,
      ox: number,
      oy: number,
      alcance: number,
      tSeg: number,
      alfa: number,
      erosao: number
    ) => {
      const er = limitar(erosao, 0, 1);
      if (alcance < 20 || alfa <= 0.01 || er >= 0.95) return;

      const rIni = 14 + alcance * er * 0.34;
      const abEf = meiaAb * (1 - er * 0.22);
      const subLado = baixa ? 5 : 7;
      const subFrente = baixa ? 10 : 14;

      // Silhueta afunilada de CONE verdadeiro: estreita junto ao conjurador, abre progressivamente
      // até 3 línguas onduladas suaves na ponta (sem virar "ovo" nem ter chifres/caudas!)
      const montarConeUnificado = (
        escComp: number,
        escAb: number,
        fase: number,
        forcaOnd = 1
      ): VerticeOrganico[] => {
        const comp = alcance * escComp;
        const ab = abEf * escAb;
        const pts: VerticeOrganico[] = [{ x: rIni, y: 0, ponta: true }];

        // Flanco superior afunilado (começa estreito perto do conjurador e abre até o ombro!)
        for (let i = 1; i <= subLado; i++) {
          const f = i / subLado;
          const d = lerp(rIni + 8, comp * 0.86, f);
          const a = -ab * (0.36 + 0.64 * Math.pow(f, 0.72));
          const envOnd = Math.sin(f * Math.PI);
          const ond = Math.sin(f * 5.6 - tSeg * 13.0 + fase) * ab * 0.08 * envOnd * forcaOnd;
          const mord = Math.exp(-Math.pow((f - ((tSeg * 1.15 + 0.22) % 1)) / 0.16, 2)) * ab * 0.085 * envOnd * forcaOnd;
          const af = a + ond + mord;
          pts.push({ x: Math.cos(af) * d, y: Math.sin(af) * d });
        }

        // Ponta do cone: 3 línguas onduladas suaves (superior, central longa pro alvo, inferior) — 0 nos ombros!
        const abFrente = ab * 0.98;
        for (let i = 1; i < subFrente; i++) {
          const f = i / subFrente;
          const a = lerp(-abFrente, abFrente, f);
          const arco = 0.86 + 0.14 * Math.sin(f * Math.PI);
          const ling = Math.pow(Math.sin(f * Math.PI * 3), 2) * (0.095 + 0.035 * Math.sin(tSeg * 8.5 + f * 6.0 + fase)) * forcaOnd;
          const rF = comp * (arco + ling);
          pts.push({ x: Math.cos(a) * rF, y: Math.sin(a) * rF });
        }

        // Flanco inferior afunilado retornando ao conjurador
        for (let i = subLado; i >= 1; i--) {
          const f = i / subLado;
          const d = lerp(rIni + 8, comp * 0.86, f);
          const a = ab * (0.36 + 0.64 * Math.pow(f, 0.72));
          const envOnd = Math.sin(f * Math.PI);
          const ond = Math.sin(f * 5.6 - tSeg * 13.0 + fase + 1.45) * ab * 0.08 * envOnd * forcaOnd;
          const mord = Math.exp(-Math.pow((f - ((tSeg * 1.15 + 0.7) % 1)) / 0.16, 2)) * ab * 0.085 * envOnd * forcaOnd;
          const af = a + ond - mord;
          pts.push({ x: Math.cos(af) * d, y: Math.sin(af) * d });
        }

        return pts;
      };

      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(radCentro);
      ctx.globalAlpha *= limitar(alfa, 0, 1);

      // 0. Contorno fino e limpo
      ctx.fillStyle = C_OUT_R;
      ctx.beginPath();
      adicionarContornoSuave(ctx, montarConeUnificado(1.01, 1.016, 0, 0.96), 0.24);
      ctx.fill();

      // 1. Silhueta principal com rim luminoso na borda + recortes orgânicos + CLIP
      ctx.save();
      ctx.beginPath();
      adicionarContornoSuave(ctx, montarConeUnificado(1.0, 1.0, 0, 1.0), 0.24);
      if (!baixa) {
        const qRec = media ? 2 : 3;
        for (let r = 0; r < qRec; r++) {
          const fR = (tSeg * 1.35 + r / qRec) % 1;
          const vR = Math.sin(fR * Math.PI);
          if (vR <= 0.24) continue;
          const dR = lerp(rIni + alcance * 0.28, alcance * 0.84, fR);
          const aR = lerp(-abEf * 0.56, abEf * 0.56, (r * 0.61 + 0.18) % 1);
          const tamR = alcance * (0.036 + er * 0.032) * vR;
          adicionarRecorteGota(
            ctx,
            Math.cos(aR) * dR,
            Math.sin(aR) * dR,
            tamR * 0.62,
            tamR * 1.4,
            aR + Math.PI / 2,
            r % 2 === 0 ? 0.28 : -0.28
          );
        }
      }
      ctx.fillStyle = cfgCel.rimLight ? C_VM_CARM : C_RX_ESC;
      ctx.fill('evenodd');
      ctx.clip('evenodd');

      // Rim luminoso na borda (lilás no flanco superior, carmesim-brasa no inferior/frente)
      if (cfgCel.rimLight) {
        ctx.fillStyle = C_RX_LIL;
        ctx.beginPath();
        ctx.ellipse(alcance * 0.58, -alcance * Math.sin(abEf) * 0.72, alcance * 0.6, alcance * Math.sin(abEf) * 0.62, -0.14, 0, TAU);
        ctx.fill();
        ctx.fillStyle = C_VM_BRASA;
        ctx.beginPath();
        ctx.ellipse(alcance * 0.64, alcance * Math.sin(abEf) * 0.66, alcance * 0.56, alcance * Math.sin(abEf) * 0.58, 0.14, 0, TAU);
        ctx.fill();
      }

      // 2. Fundo interno VIOLETA PROFUNDO para dar contraste às correntes de fluxo (elimina o "ovo lilás liso"!)
      ctx.fillStyle = C_RX_ESC;
      ctx.beginPath();
      adicionarContornoSuave(ctx, montarConeUnificado(0.975, 0.94, 0.35, 0.96), 0.24);
      ctx.fill();

      // 3. Correntes internas curvas paralelas ao eixo em 4 tons (violeta profundo, roxo/magenta, carmesim/brasa, lilás claro)
      // Estreitas perto do conjurador, abrindo e variando de largura até as 3 línguas da ponta!
      const correntesFluxo: Array<{
        fracA: number;
        largF: number;
        cor: string;
        alcF: number;
        fase: number;
        pico: number;
      }> = [
        // Camada base larga de correntes roxo vibrante + carmesim (~40% vermelho)
        { fracA: -0.76, largF: 0.13, cor: C_RX_MED, alcF: 1.0, fase: 0.2, pico: 0.62 },
        { fracA: -0.5, largF: 0.15, cor: C_VM_CARM, alcF: 1.04, fase: 1.1, pico: 0.6 },
        { fracA: -0.22, largF: 0.16, cor: C_RX_MAG, alcF: 1.08, fase: 2.0, pico: 0.62 },
        { fracA: 0.04, largF: 0.17, cor: C_RX_MED, alcF: 1.12, fase: 0.6, pico: 0.58 },
        { fracA: 0.3, largF: 0.16, cor: C_VM_CARM, alcF: 1.06, fase: 2.8, pico: 0.62 },
        { fracA: 0.58, largF: 0.15, cor: C_VM_SANG, alcF: 1.02, fase: 1.6, pico: 0.64 },
        { fracA: 0.78, largF: 0.12, cor: C_VM_CARM, alcF: 0.98, fase: 3.4, pico: 0.62 },
        // Vales escuros violeta profundo esculpindo separação entre as correntes (sensação de torrente veloz!)
        { fracA: -0.36, largF: 0.065, cor: '#280759', alcF: 0.96, fase: 0.9, pico: 0.56 },
        { fracA: 0.18, largF: 0.07, cor: '#280759', alcF: 0.98, fase: 2.4, pico: 0.58 },
        { fracA: 0.46, largF: 0.065, cor: '#280759', alcF: 0.94, fase: 3.1, pico: 0.56 },
        // Destaques finos curvos em laranja-brasa, magenta vivo e lilás claro correndo até as línguas!
        { fracA: -0.62, largF: 0.068, cor: C_RX_LIL, alcF: 1.02, fase: 0.5, pico: 0.52 },
        { fracA: -0.44, largF: 0.062, cor: C_VM_BRASA, alcF: 1.02, fase: 1.5, pico: 0.54 },
        { fracA: -0.14, largF: 0.072, cor: C_RX_LIL, alcF: 1.09, fase: 2.2, pico: 0.48 },
        { fracA: 0.24, largF: 0.068, cor: C_VM_BRASA, alcF: 1.05, fase: 3.0, pico: 0.52 },
        { fracA: 0.64, largF: 0.06, cor: C_VM_QUENTE, alcF: 1.0, fase: 3.8, pico: 0.54 }
      ];

      const totalCor = baixa ? 7 : media ? 11 : correntesFluxo.length;
      for (let i = 0; i < totalCor; i++) {
        const cf = correntesFluxo[i];
        const ptsC: Ponto[] = [];
        const compL = alcance * cf.alcF;
        for (let s = 0; s <= 11; s++) {
          const u = s / 11;
          const d = lerp(rIni + 4, compL, u);
          const ond = Math.sin(u * 6.2 - tSeg * 16.5 + cf.fase) * (0.048 + 0.055 * u) * abEf;
          const af = cf.fracA * abEf * (0.38 + 0.62 * Math.pow(u, 0.78)) + ond;
          ptsC.push({ x: Math.cos(af) * d, y: Math.sin(af) * d });
        }
        desenharLinhaFluxo(
          ctx,
          ptsC,
          Math.max(5, alcance * cf.largF) * (1 - er * 0.36),
          cf.cor,
          0.96,
          cf.pico
        );
      }

      // 4. Fluxo central claro apontando direto para a língua central do alvo!
      if (er < 0.74) {
        const fN = 1 - er / 0.74;
        const ptsEixo: Ponto[] = [];
        for (let s = 0; s <= 11; s++) {
          const u = s / 11;
          const d = lerp(rIni + 2, alcance * 1.1, u);
          ptsEixo.push({ x: d, y: Math.sin(u * 6.0 - tSeg * 19) * 6 * Math.sin(u * Math.PI) });
        }
        desenharLinhaFluxo(ctx, ptsEixo, 28 * fN, C_NUC_LIL, 0.96, 0.34);
        desenharLinhaFluxo(ctx, ptsEixo.slice(0, 10), 15 * fN, C_NUC, 1.0, 0.24);
      }

      ctx.restore();

      // Gotas curvas soltas se desprendendo das bordas onduladas do cone
      if (!baixa) {
        const qGot = media ? 2 : 4;
        for (let i = 0; i < qGot; i++) {
          const f = (tSeg * 1.4 + i / qGot) % 1;
          const vida = Math.sin(f * Math.PI);
          if (vida <= 0.16) continue;
          const lado = i % 2 === 0 ? 1 : -1;
          const a = lado * abEf * lerp(0.76, 1.02, (i * 0.41) % 1);
          const d = alcance * lerp(0.38, 0.96, f);
          desenharGotaEnergia(
            ctx,
            Math.cos(a) * d,
            Math.sin(a) * d,
            Math.max(3.0, alcance * 0.022) * vida,
            Math.max(8, alcance * 0.068) * vida,
            a + lado * 0.14,
            lado * 0.44,
            i % 2 === 0,
            vida * 0.92
          );
        }
      }

      ctx.restore();
    };

    const extrairFitaCone = (
      ox: number,
      oy: number,
      fita: FitaConeDef,
      alcance: number,
      tSeg: number,
      querFrente: boolean
    ): Ponto[][] => {
      const segs: Ponto[][] = [];
      let atual: Ponto[] = [];
      const passos = baixa ? 22 : 34;
      for (let s = 0; s <= passos; s++) {
        const f = s / passos;
        const d = lerp(24, alcance * 0.96, f);
        const meiaLarg = Math.max(12, Math.tan(meiaAb) * d * 0.84) * fita.ampFator;
        const th = f * TAU * fita.voltas - tSeg * fita.vel + fita.fase;
        const z = Math.cos(th);
        const lat = Math.sin(th) * meiaLarg;
        const pt = { x: ox + ux * d + nx * lat, y: oy + uy * d + ny * lat };
        if ((z >= 0) === querFrente) {
          atual.push(pt);
        } else if (atual.length >= 3) {
          segs.push(atual);
          atual = [];
        } else {
          atual = [];
        }
      }
      if (atual.length >= 3) segs.push(atual);
      return segs;
    };

    /* ========================================================================
       ATO 3: Explosões Ricas em Línguas Curvas Assimétricas (5-6 pontas curvas,
       roxo + carmesim + laranja-brasa + núcleo claro quente persistente!)
       ======================================================================== */

    const desenharMassaExplosao = (
      ctx: CanvasRenderingContext2D,
      ex: number,
      ey: number,
      rMax: number,
      pe: number,
      tSeg: number,
      sem: number,
      vermelha: boolean,
      grande: boolean
    ) => {
      const exp = easeOutCubic(limitar(pe / 0.11, 0, 1));
      const er = pe < 0.48 ? 0 : limitar((pe - 0.48) / 0.5, 0, 1);
      const alfa = pe < 0.05 ? pe / 0.05 : pe < 0.78 ? 1 : Math.max(0, 1 - (pe - 0.78) / 0.22);
      if (rMax < 6 || alfa <= 0.01 || er >= 0.94) return;

      const W = rMax * lerp(0.5, grande ? 1.24 : 1.08, exp) * (1 - er * 0.26);
      const H = rMax * lerp(0.52, grande ? 1.28 : 1.12, exp) * (1 - er * 0.16);
      const sub = er * rMax * 0.2;
      const lean = ux >= 0 ? 1 : -1;

      // 5 línguas curvas assimétricas fechando em BASE CURVA ELÍPTICA IRREGULAR (ZERO corte reto horizontal!)
      const montarExplosaoOrganica = (escW: number, escH: number, fase: number, offX = 0, offY = 0): VerticeOrganico[] => {
        const w = W * escW;
        const h = H * escH;
        const s1 = Math.sin(tSeg * 5.8 + sem + fase) * w * 0.07;
        const s2 = Math.cos(tSeg * 4.9 + sem * 1.4 + fase) * w * 0.08;
        const s3 = Math.sin(tSeg * 6.5 + sem * 0.7 + fase) * w * 0.07;
        const sb = Math.sin(tSeg * 4.6 + sem + fase) * w * 0.04;

        return [
          // Base curva elíptica irregular em perspectiva 3/4 com ondulação orgânica
          { x: offX + sb, y: offY + w * 0.48 },
          { x: offX - w * 0.42, y: offY + w * 0.44 + sb * 0.5 },
          { x: offX - w * 0.82, y: offY + w * 0.28 },
          { x: offX - w * 1.06, y: offY + w * 0.06 },
          // Língua lateral esquerda curvando para fora
          { x: offX - w * 1.12 + s1 * 0.5, y: offY - h * 0.34, ponta: true },
          { x: offX - w * 0.72, y: offY - h * 0.26 },
          // Língua médio-esquerda subindo em S
          { x: offX - w * 0.6 + lean * w * 0.14 + s1, y: offY - h * 0.84, ponta: true },
          { x: offX - w * 0.32 + lean * w * 0.06, y: offY - h * 0.46 },
          // Língua central alta e curva no sentido do cone
          { x: offX - w * 0.14 + lean * w * 0.16 + s2 * 0.5, y: offY - h * 0.76 },
          { x: offX + lean * w * 0.26 + s2, y: offY - h * 1.06, ponta: true },
          { x: offX + w * 0.28 + lean * w * 0.18 + s2 * 0.4, y: offY - h * 0.64 },
          { x: offX + w * 0.38 + lean * w * 0.1, y: offY - h * 0.38 },
          // Língua médio-direita inclinada para frente
          { x: offX + w * 0.82 + lean * w * 0.26 + s3, y: offY - h * 0.78, ponta: true },
          { x: offX + w * 0.76 + lean * w * 0.1, y: offY - h * 0.28 },
          // Língua lateral direita rasteira
          { x: offX + w * 1.16 + lean * w * 0.12 + s3 * 0.4, y: offY - h * 0.22, ponta: true },
          { x: offX + w * 1.02, y: offY + w * 0.1 },
          { x: offX + w * 0.78, y: offY + w * 0.31 - sb * 0.4 },
          { x: offX + w * 0.4, y: offY + w * 0.45 }
        ];
      };

      const montarCamadaQuente = (): VerticeOrganico[] => {
        const sw = Math.sin(tSeg * 6.0 + sem + 1.2) * W * 0.07;
        return [
          { x: lean * W * 0.04, y: W * 0.38 },
          { x: -W * 0.48, y: W * 0.3 },
          { x: -W * 0.78, y: W * 0.08 },
          { x: -W * 0.82, y: -H * 0.12 },
          { x: -W * 0.48 + lean * W * 0.12 + sw, y: -H * 0.68, ponta: true },
          { x: -W * 0.2, y: -H * 0.36 },
          { x: lean * W * 0.22 + sw * 0.8, y: -H * 0.92, ponta: true },
          { x: W * 0.28 + lean * W * 0.14, y: -H * 0.44 },
          { x: W * 0.68 + lean * W * 0.22, y: -H * 0.64, ponta: true },
          { x: W * 0.8, y: -H * 0.1 },
          { x: W * 0.72, y: W * 0.14 },
          { x: W * 0.44, y: W * 0.32 }
        ];
      };

      // Paleta explosiva rica: borda fina -> corpo carmesim/roxo -> línguas laranja-brasa + magenta -> coração claro quente!
      const cOut = vermelha ? C_OUT_V : C_OUT_R;
      const cExt = C_RX_ESC;
      const cMed = vermelha ? C_VM_CARM : C_RX_MED;
      const cQuente = vermelha ? C_VM_BRASA : C_RX_MAG;
      const cContr = vermelha ? C_RX_MAG : C_VM_BRASA;
      const cDest = vermelha ? C_VM_QUENTE : C_RX_LIL;

      ctx.save();
      ctx.translate(ex, ey - sub);
      ctx.globalAlpha *= limitar(alfa, 0, 1);

      // Respingo elíptico irregular de contato sob a base curva (integra no chão sem linha reta!)
      ctx.save();
      ctx.globalAlpha *= 0.56 * (1 - er * 0.5);
      ctx.fillStyle = vermelha ? C_VM_SANG : C_RX_ESC;
      ctx.beginPath();
      ctx.ellipse(0, W * 0.3, W * 1.06, W * 0.34, 0, 0, TAU);
      ctx.fill();
      ctx.restore();

      // Contorno fino e elegante (sem deslocamento inferior que criava faixa reta escura!)
      ctx.fillStyle = cOut;
      ctx.beginPath();
      adicionarContornoSuave(ctx, montarExplosaoOrganica(1.032, 1.028, 0, 0, 0), 0.24);
      ctx.fill();

      // Tom 1 (Externo): Roxo profundo/carmesim com recortes internos orgânicos (evenodd)
      ctx.save();
      ctx.beginPath();
      adicionarContornoSuave(ctx, montarExplosaoOrganica(1.0, 1.0, 0), 0.22);
      if (!baixa) {
        const cortes: Array<[number, number, number, number, number]> = [
          [-W * 0.34 + lean * W * 0.08, -H * 0.46, 0.1, 0.18, 0.28],
          [W * 0.38 + lean * W * 0.14, -H * 0.38, 0.1, 0.17, -0.34],
          [lean * W * 0.14, -H * 0.68, 0.09, 0.15, lean * 0.22]
        ];
        for (let k = 0; k < (grande ? 3 : 2); k++) {
          const [bx, by, rxF, ryF, rot] = cortes[k];
          const fR = (tSeg * 0.9 + k * 0.35 + sem * 0.1) % 1;
          const escR = (0.3 + er * 1.25) * Math.sin(fR * Math.PI);
          if (escR > 0.16) {
            adicionarRecorteGota(ctx, bx, by - fR * H * 0.12, W * rxF * escR, H * ryF * escR, rot, k % 2 === 0 ? 0.34 : -0.34);
          }
        }
      }
      ctx.fillStyle = cExt;
      ctx.fill('evenodd');
      ctx.clip('evenodd');

      // Tom 2: Massa vibrante carmesim ou roxo-médio (sem deslocar para cima, mantendo base curva luminosa)
      ctx.fillStyle = cMed;
      ctx.beginPath();
      adicionarContornoSuave(ctx, montarExplosaoOrganica(0.94, 0.95, 0.8, 0, 0), 0.24);
      ctx.fill();

      // Tom 3: Camada quente assimétrica (laranja-brasa / magenta)
      ctx.fillStyle = cQuente;
      ctx.beginPath();
      adicionarContornoSuave(ctx, montarCamadaQuente(), 0.24);
      ctx.fill();

      // Fluxos internos curvos (contraste forte roxo × vermelho-brasa acompanhando as línguas!)
      const fluxos = [
        { x0: -lean * W * 0.06, y0: W * 0.16, cx1: -lean * W * 0.14, cy1: -H * 0.48, x1: lean * W * 0.24, y1: -H * 0.94, lg: W * 0.32, cor: cDest },
        { x0: -W * 0.34, y0: W * 0.12, cx1: -W * 0.7, cy1: -H * 0.26, x1: -W * 0.56 + lean * W * 0.14, y1: -H * 0.72, lg: W * 0.24, cor: cContr },
        { x0: W * 0.3, y0: W * 0.12, cx1: W * 0.68, cy1: -H * 0.24, x1: W * 0.76 + lean * W * 0.22, y1: -H * 0.66, lg: W * 0.24, cor: cContr },
        { x0: lean * W * 0.06, y0: W * 0.14, cx1: lean * W * 0.3, cy1: -H * 0.32, x1: lean * W * 0.2, y1: -H * 0.76, lg: W * 0.18, cor: C_RX_LIL }
      ];
      for (let k = 0; k < (baixa ? 2 : grande ? 4 : 3); k++) {
        const fl = fluxos[k];
        const ptsFl: Ponto[] = [];
        for (let s = 0; s <= 8; s++) {
          const u = s / 8;
          const inv = 1 - u;
          ptsFl.push({
            x: inv * inv * fl.x0 + 2 * inv * u * fl.cx1 + u * u * fl.x1,
            y: inv * inv * fl.y0 + 2 * inv * u * fl.cy1 + u * u * fl.y1
          });
        }
        desenharLinhaFluxo(ctx, ptsFl, fl.lg * (1 - er * 0.42), fl.cor, 0.96, 0.28);
      }

      // Núcleo claro quente grande e persistente (visível durante todo o clímax!)
      if (er < 0.72) {
        const fM = 1 - er / 0.72;
        const rCor = W * lerp(0.36, 0.46, fM) * (0.95 + 0.06 * Math.sin(tSeg * 24 + sem));
        ctx.fillStyle = vermelha ? C_VM_QUENTE : C_RX_LIL;
        ctx.beginPath();
        ctx.ellipse(lean * W * 0.04, -H * 0.14, rCor * 1.18, rCor * 0.96, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = C_NUC_LIL;
        ctx.beginPath();
        ctx.ellipse(lean * W * 0.04, -H * 0.16, rCor * 0.86, rCor * 0.72, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = C_NUC;
        ctx.beginPath();
        ctx.ellipse(lean * W * 0.04, -H * 0.18, rCor * 0.56, rCor * 0.48, 0, 0, TAU);
        ctx.fill();
      }

      ctx.restore();
      ctx.restore();
    };

    const desenharRochaCel = (
      ctx: CanvasRenderingContext2D,
      rx: number,
      ry: number,
      tam: number,
      rot: number,
      pts: Ponto[],
      tom: number,
      rimForca: number,
      vermelha: boolean,
      alfa: number
    ) => {
      if (tam < 1.2 || alfa <= 0.02) return;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(rot);
      ctx.globalAlpha *= limitar(alfa, 0, 1);
      ctx.fillStyle = C_OUT_R;
      trazarPoli(ctx, pts, tam * 1.2);
      ctx.fill();
      ctx.save();
      trazarPoli(ctx, pts, tam);
      ctx.fillStyle = C_ROC_0;
      ctx.fill();
      ctx.clip();
      ctx.save();
      ctx.translate(-tam * 0.14, -tam * 0.22);
      trazarPoli(ctx, pts, tam * 0.92);
      ctx.fillStyle = tom === 0 ? C_ROC_1 : C_ROC_2;
      ctx.fill();
      ctx.restore();
      if (rimForca > 0.1 && cfgCel.rimLight) {
        ctx.globalAlpha *= limitar(rimForca, 0, 1);
        ctx.fillStyle = vermelha ? C_VM_BRASA : C_RX_LIL;
        ctx.beginPath();
        ctx.arc(-tam * 0.32, -tam * 0.32, tam * 0.54, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();
    };

    const desenharGotaEnergia = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      w: number,
      len: number,
      angG: number,
      curv: number,
      vermelha: boolean,
      alfa: number
    ) => {
      if (w <= 0.6 || len <= 1.2 || alfa <= 0.01) return;
      const cv = limitar(curv, -1.1, 1.1);
      const tr = (sx: number, sy: number, ox = 0, oy = 0) => {
        const ww = w * sx;
        const ll = len * sy;
        const c2 = cv * ww * 1.1;
        ctx.beginPath();
        ctx.moveTo(ox + ll * 0.62, oy + c2 * 0.2);
        ctx.bezierCurveTo(ox + ll * 0.22, oy - ww * 0.85 + c2 * 0.5, ox - ll * 0.28, oy - ww * 0.58 + c2 * 0.9, ox - ll * 0.62, oy + c2 * 1.1);
        ctx.bezierCurveTo(ox - ll * 0.2, oy + ww * 0.22 + c2 * 0.5, ox + ll * 0.26, oy + ww * 0.72, ox + ll * 0.62, oy + c2 * 0.2);
        ctx.closePath();
        ctx.fill();
      };
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angG);
      ctx.globalAlpha *= limitar(alfa, 0, 1);
      ctx.fillStyle = vermelha ? C_OUT_V : C_OUT_R;
      tr(1.16, 1.08);
      ctx.fillStyle = vermelha ? C_VM_CARM : C_RX_MED;
      tr(1.0, 1.0);
      ctx.fillStyle = vermelha ? C_VM_BRASA : C_RX_LIL;
      tr(0.56, 0.72, len * 0.08, -w * 0.06);
      if (w >= 3) {
        ctx.fillStyle = C_NUC;
        tr(0.26, 0.4, len * 0.14, -w * 0.08);
      }
      ctx.restore();
    };

    const emitirFumaca = (
      x0: number,
      y0: number,
      raioBase: number,
      qtd: number,
      luzX: number,
      luzY: number,
      periferica = true
    ) => {
      for (let i = 0; i < qtd; i++) {
        const a = Math.random() * TAU;
        const d = raioBase * (periferica ? lerp(0.56, 1.08, Math.random()) : lerp(0.14, 0.88, Math.random()));
        nuvens.push({
          x: x0 + Math.cos(a) * d,
          y: y0 + Math.sin(a) * d * escalaY,
          vx: Math.cos(a) * lerp(14, 48, Math.random()) + ux * lerp(10, 32, Math.random()),
          vy: Math.sin(a) * lerp(6, 22, Math.random()) - lerp(22, 52, Math.random()),
          subida: lerp(22, 48, Math.random()),
          rIni: raioBase * lerp(0.24, 0.4, Math.random()),
          rFim: raioBase * lerp(0.46, 0.74, Math.random()),
          vida: 0,
          vidaMax: lerp(0.85, 1.48, Math.random()),
          luzX,
          luzY,
          rot: a * 0.5,
          pose: Math.floor(Math.random() * 4),
          frente: Math.sin(a) >= 0.08,
          rimVermelho: i % 2 === 0
        });
      }
    };

    return iniciarLoopCanvas({
      canvas,
      largura: caixa,
      altura: caixa,
      duracaoMs: DURACAO_MS,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt, largura, altura }) => {
        const cx = largura / 2;
        const cy = altura / 2;
        const tSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        const semRaio = Math.floor(flip.quadro / 2) * 41 + 17;

        // Atualiza partículas (60 fps)
        for (let i = rochas.length - 1; i >= 0; i--) {
          const rc = rochas[i];
          rc.vida += dt;
          if (rc.vida >= rc.vidaMax) {
            rochas.splice(i, 1);
            continue;
          }
          rc.x += rc.vx * dt;
          rc.y += rc.vy * dt;
          if (!rc.assentada) {
            rc.vz -= 580 * dt;
            rc.z += rc.vz * dt;
            if (rc.z <= 0) {
              rc.z = 0;
              if (Math.abs(rc.vz) > 42) {
                rc.vz = -rc.vz * 0.34;
                rc.vx *= 0.64;
                rc.vy *= 0.64;
                rc.vRot *= 0.6;
              } else {
                rc.vz = 0;
                rc.assentada = true;
              }
            }
            rc.rot += rc.vRot * dt;
          } else {
            const atr = Math.pow(0.86, dt * 60);
            rc.vx *= atr;
            rc.vy *= atr;
            rc.vRot *= atr;
            rc.rot += rc.vRot * dt;
          }
        }

        for (let i = nuvens.length - 1; i >= 0; i--) {
          const n = nuvens[i];
          n.vida += dt;
          if (n.vida >= n.vidaMax) {
            nuvens.splice(i, 1);
            continue;
          }
          const atr = Math.pow(0.95, dt * 60);
          n.vx *= atr;
          n.vy = n.vy * atr - n.subida * dt * 0.48;
          n.x += n.vx * dt;
          n.y += n.vy * dt;
        }

        for (let i = brasas.length - 1; i >= 0; i--) {
          const b = brasas[i];
          b.vida += dt;
          if (b.vida >= b.vidaMax) {
            brasas.splice(i, 1);
            continue;
          }
          if (b.espiral) {
            b.xBase += b.vx * dt;
            b.y += b.vy * dt;
          } else {
            const atr = Math.pow(0.94, dt * 60);
            b.vx *= atr;
            b.vy *= atr;
            if (b.tipo === 'gota') b.vy += 150 * dt;
            b.xBase += b.vx * dt;
            b.y += b.vy * dt;
          }
          b.rot += b.vRot * dt;
        }

        const emCarga = p < 0.3;
        const pc = limitar(p / 0.295, 0, 1);

        const fadeGlobal = p < 0.89 ? 1 : Math.pow(Math.max(0, 1 - (p - 0.89) / 0.11), 0.85);
        // Círculo arcano fica visível e se desfazendo em lascas até o final (fade suave até ~3,4 s!)
        const fSelo = (p < 0.12 ? easeOutCubic(p / 0.12) : p < 0.8 ? 1 : Math.max(0.4, 1 - (p - 0.8) / 0.22)) * fadeGlobal;
        const rSelo = lerp(28, 84, easeOutCubic(limitar(p / 0.18, 0, 1)));
        const erSelo = p < 0.62 ? 0 : limitar((p - 0.62) / 0.38, 0, 0.88);

        const coneAtivo = p >= 0.29 && p <= 0.71;
        const pdCone = limitar((p - 0.29) / 0.42, 0, 1);
        const avCone = easeOutCubic(limitar((p - 0.29) / 0.08, 0, 1));
        const alcCone = compSeguro * avCone;
        const erCone = p < 0.55 ? 0 : limitar((p - 0.55) / 0.16, 0, 1);
        const alfaCone = p < 0.31 ? (p - 0.29) / 0.02 : p < 0.61 ? 1 : Math.max(0, 1 - (p - 0.61) / 0.1);

        const fxMao = cx + ux * 24;
        const fyMao = cy + uy * 24 - 4;
        const bocalX = cx + ux * 32;
        const bocalY = cy + uy * 32 - 2;
        const pontaX = cx + ux * (compSeguro * 0.96);
        const pontaY = cy + uy * (compSeguro * 0.96);

        // Emissão ATO 1
        if (emCarga) {
          acumCarga += dt;
          if (acumCarga > (baixa ? 0.06 : 0.018)) {
            acumCarga = 0;
            const a = Math.random() * TAU;
            const d0 = lerp(68, 130, Math.random());
            const sx = cx + Math.cos(a) * d0;
            const sy = cy + Math.sin(a) * d0 * escalaY;
            brasas.push({
              xBase: sx,
              y: sy,
              vx: (fxMao - sx) * 2.8,
              vy: (fyMao - sy) * 2.8,
              ampEsp: 0,
              freqEsp: 0,
              faseEsp: 0,
              tam: lerp(2.8, 5.4, Math.random()),
              vida: 0,
              vidaMax: 0.34,
              espiral: false,
              tipo: 'fagulha',
              vermelha: Math.random() > 0.48,
              branca: Math.random() > 0.68,
              aditivo: true,
              rot: a,
              vRot: 0,
              curv: 0,
              pose: flip.quadro % 4
            });
          }
        }

        // Evento de disparo (ATO 2)
        if (p >= 0.29 && !disparou) {
          disparou = true;
          const qDisp = escalarQtdCel(24, cfgCel, 8);
          for (let i = 0; i < qDisp; i++) {
            const a = lerp(radCentro - meiaAb * 0.88, radCentro + meiaAb * 0.88, Math.random());
            const v = lerp(compSeguro * 0.72, compSeguro * 1.85, Math.random());
            brasas.push({
              xBase: bocalX + (Math.random() - 0.5) * 10,
              y: bocalY + (Math.random() - 0.5) * 10,
              vx: Math.cos(a) * v,
              vy: Math.sin(a) * v,
              ampEsp: 0,
              freqEsp: 0,
              faseEsp: 0,
              tam: i % 3 === 0 ? lerp(5, 9.8, Math.random()) : lerp(2.8, 5.4, Math.random()),
              vida: 0,
              vidaMax: lerp(0.3, 0.64, Math.random()),
              espiral: false,
              tipo: i % 3 === 0 ? 'lasca' : 'fagulha',
              vermelha: i % 2 === 0,
              branca: i % 4 === 0,
              aditivo: i % 3 !== 0,
              rot: a,
              vRot: (Math.random() - 0.5) * 8,
              curv: 0,
              pose: i % 4
            });
          }
        }

        if (coneAtivo && erCone < 0.7) {
          acumCone += dt;
          if (acumCone > (baixa ? 0.07 : 0.022)) {
            acumCone = 0;
            const a = lerp(radCentro - meiaAb * 0.84, radCentro + meiaAb * 0.84, Math.random());
            const d = alcCone * lerp(0.18, 0.92, Math.random());
            brasas.push({
              xBase: cx + Math.cos(a) * d,
              y: cy + Math.sin(a) * d,
              vx: Math.cos(a) * lerp(130, 260, Math.random()),
              vy: Math.sin(a) * lerp(130, 260, Math.random()) - 12,
              ampEsp: 0,
              freqEsp: 0,
              faseEsp: 0,
              tam: lerp(2.6, 5.0, Math.random()),
              vida: 0,
              vidaMax: lerp(0.22, 0.44, Math.random()),
              espiral: false,
              tipo: Math.random() > 0.35 ? 'fagulha' : 'gota',
              vermelha: Math.random() > 0.45,
              branca: Math.random() > 0.65,
              aditivo: Math.random() > 0.35,
              rot: a,
              vRot: 0,
              curv: (Math.random() - 0.5) * 0.8,
              pose: flip.quadro % 4
            });
          }
        }

        // Detonações (ATO 3): nuvens SÓ na periferia para nunca tapar os núcleos das explosões!
        for (const expDef of explosoes) {
          if (p >= expDef.tIni && !expDef.detonou) {
            expDef.detonou = true;
            const distE = compSeguro * expDef.dFrac;
            const latE = Math.tan(meiaAb) * distE * expDef.latFrac;
            const ex = cx + ux * distE + nx * latE;
            const ey = cy + uy * distE + ny * latE;
            const rgD = criarRng(expDef.sem + 999);

            const qRoc = escalarQtdCel(expDef.grande ? 28 : 8, cfgCel, expDef.grande ? 10 : 3);
            for (let k = 0; k < qRoc; k++) {
              const a = (k * TAU) / qRoc + (rgD() - 0.5) * 0.36;
              const ehLasca = k % 3 !== 0;
              const ehGrandeRoc = expDef.grande && k % 4 === 0;
              const v = lerp(ehLasca ? 125 : 80, ehLasca ? 305 : 225, rgD()) * (expDef.grande ? 1.24 : 0.82);
              rochas.push({
                x: ex + Math.cos(a) * expDef.raio * 0.28,
                y: ey + 6 + Math.sin(a) * expDef.raio * 0.16,
                z: lerp(8, expDef.grande ? 26 : 18, rgD()),
                vx: Math.cos(a) * v + ux * 42,
                vy: Math.sin(a) * v * 0.58 + uy * 22,
                vz: lerp(175, expDef.grande ? 385 : 240, rgD()),
                tam: ehGrandeRoc
                  ? lerp(11.5, 16.5, rgD())
                  : ehLasca
                    ? lerp(4.0, expDef.grande ? 8.2 : 5.6, rgD())
                    : lerp(6.2, expDef.grande ? 12.2 : 8.0, rgD()),
                rot: rgD() * TAU,
                vRot: (rgD() - 0.5) * 14,
                vida: 0,
                vidaMax: lerp(1.0, 1.65, rgD()),
                assentada: false,
                tomIdx: k % 3,
                vermelha: k % 2 === 0,
                pts: gerarPoliRocha(rgD, ehLasca)
              });
            }

            if (expDef.grande) {
              emitirFumaca(ex, ey, expDef.raio * 0.85, escalarQtdCel(7, cfgCel, 3), ex, ey - 14, true);
            } else {
              emitirFumaca(ex, ey, expDef.raio * 0.72, escalarQtdCel(2, cfgCel, 1), ex, ey - 10, true);
            }

            const qPart = escalarQtdCel(expDef.grande ? 38 : 12, cfgCel, expDef.grande ? 12 : 4);
            for (let k = 0; k < qPart; k++) {
              const a = (k * TAU) / qPart + (rgD() - 0.5) * 0.3;
              const v = lerp(105, expDef.grande ? 345 : 210, rgD());
              const tipoP = k % 4 === 0 ? 'gota' : k % 3 === 0 ? 'lasca' : 'fagulha';
              brasas.push({
                xBase: ex + Math.cos(a) * 14,
                y: ey + Math.sin(a) * 8,
                vx: Math.cos(a) * v + ux * 36,
                vy: Math.sin(a) * v * 0.72 - lerp(30, expDef.grande ? 115 : 92, rgD()),
                ampEsp: 0,
                freqEsp: 0,
                faseEsp: 0,
                tam:
                  tipoP === 'gota'
                    ? lerp(4.8, 8.8, rgD())
                    : tipoP === 'lasca'
                      ? lerp(5.2, expDef.grande ? 12.5 : 7.0, rgD())
                      : lerp(3.0, 6.2, rgD()),
                vida: 0,
                vidaMax: lerp(0.42, 0.92, rgD()),
                espiral: false,
                tipo: tipoP,
                vermelha: k % 2 === 0,
                branca: k % 5 === 0,
                aditivo: tipoP === 'fagulha',
                rot: a,
                vRot: (rgD() - 0.5) * 10,
                curv: (k % 2 === 0 ? 1 : -1) * lerp(0.28, 0.62, rgD()),
                pose: k % 4
              });
            }
          }
        }

        if (p >= 0.63 && !erodiuCone) {
          erodiuCone = true;
          const qE = escalarQtdCel(20, cfgCel, 7);
          for (let i = 0; i < qE; i++) {
            const a = lerp(radCentro - meiaAb * 0.85, radCentro + meiaAb * 0.85, Math.random());
            const d = compSeguro * lerp(0.2, 0.94, Math.random());
            brasas.push({
              xBase: cx + Math.cos(a) * d,
              y: cy + Math.sin(a) * d,
              vx: Math.cos(a) * lerp(36, 115, Math.random()),
              vy: Math.sin(a) * lerp(36, 115, Math.random()) - 38,
              ampEsp: 0,
              freqEsp: 0,
              faseEsp: 0,
              tam: lerp(4.5, 9.2, Math.random()),
              vida: 0,
              vidaMax: lerp(0.42, 0.82, Math.random()),
              espiral: false,
              tipo: 'lasca',
              vermelha: i % 2 === 0,
              branca: false,
              aditivo: false,
              rot: a,
              vRot: (Math.random() - 0.5) * 10,
              curv: 0,
              pose: i % 4
            });
          }
        }

        if (p >= 0.7) {
          for (let i = 0; i < 12; i++) {
            const ord = ordemRunas[i];
            const tAp = 0.7 + (ord / 12) * 0.28;
            if (p >= tAp && !runaApagou[i]) {
              runaApagou[i] = true;
              const a = (i * TAU) / 12 - tSeg * 1.35;
              const rx = cx + Math.cos(a) * rSelo * 0.89;
              const ry = cy + 12 + Math.sin(a) * rSelo * 0.89 * escalaY;
              for (let q = 0; q < (baixa ? 1 : 2); q++) {
                brasas.push({
                  xBase: rx + (Math.random() - 0.5) * 8,
                  y: ry,
                  vx: (Math.random() - 0.5) * 16,
                  vy: -lerp(42, 86, Math.random()),
                  ampEsp: lerp(4, 10, Math.random()),
                  freqEsp: lerp(4.5, 7.5, Math.random()),
                  faseEsp: i + q,
                  tam: lerp(3.4, 6.2, Math.random()),
                  vida: 0,
                  vidaMax: lerp(0.48, 0.85, Math.random()),
                  espiral: true,
                  tipo: q === 0 ? 'lasca' : 'brasa',
                  vermelha: i % 2 === 1,
                  branca: q === 1,
                  aditivo: q === 1,
                  rot: -Math.PI / 2,
                  vRot: (Math.random() - 0.5) * 6,
                  curv: 0,
                  pose: i % 4
                });
              }
            }
          }
        }

        // ATO 4: emissão rica de fumaça cel 3 tons + brasas em espiral até p = 0.94 (visíveis em t3000 e t3300!)
        if (p >= 0.62 && p < 0.94) {
          acumFumaca += dt;
          if (acumFumaca > (baixa ? 0.22 : 0.095)) {
            acumFumaca = 0;
            const dF = compSeguro * lerp(0.32, 0.98, Math.random());
            const latF = (Math.random() - 0.5) * Math.tan(meiaAb) * dF * 0.72;
            emitirFumaca(cx + ux * dF + nx * latF, cy + uy * dF + ny * latF + 4, lerp(36, 72, Math.random()), 1, pontaX, pontaY - 6, false);
          }
          acumDissip += dt;
          if (acumDissip > (baixa ? 0.065 : 0.02)) {
            acumDissip = 0;
            const dB = compSeguro * lerp(0.14, 1.02, Math.random());
            const latB = (Math.random() - 0.5) * Math.tan(meiaAb) * dB * 1.05;
            brasas.push({
              xBase: cx + ux * dB + nx * latB,
              y: cy + uy * dB + ny * latB + 4,
              vx: ux * lerp(8, 24, Math.random()),
              vy: -lerp(42, 88, Math.random()),
              ampEsp: lerp(6, 16, Math.random()),
              freqEsp: lerp(4.0, 7.6, Math.random()) * (Math.random() > 0.5 ? 1 : -1),
              faseEsp: Math.random() * TAU,
              tam: lerp(2.4, 4.8, Math.random()),
              vida: 0,
              vidaMax: lerp(0.55, 1.08, Math.random()),
              espiral: true,
              tipo: 'brasa',
              vermelha: Math.random() > 0.45,
              branca: Math.random() > 0.72,
              aditivo: Math.random() > 0.22,
              rot: -Math.PI / 2,
              vRot: 0,
              curv: 0,
              pose: flip.quadro % 4
            });
          }
        }

        // Raios da Carga
        const arvoresCarga: RamoRaio[][] = [];
        if (emCarga && pc > 0.14) {
          const qArcC = baixa ? 2 : media ? 3 : 4;
          for (let k = 0; k < qArcC; k++) {
            const aN = (k * TAU) / qArcC + tSeg * 1.6;
            arvoresCarga.push(
              gerarArvoreRaio(
                cx + Math.cos(aN) * rSelo * 0.82,
                cy + 12 + Math.sin(aN) * rSelo * 0.82 * escalaY,
                fxMao,
                fyMao,
                lerp(5.5, 11.2, pc),
                2.4,
                baixa ? 1 : 2,
                14,
                semRaio + k * 79 + 11,
                k % 2 === 1,
                (k % 2 === 0 ? 1 : -1) * 18
              )
            );
          }
        }

        // 3 Troncos irregulares de Raios (alternando roxo + vermelho com desvios médios/curtos e 3-4 ramos curtos afinando!)
        const arvoresConeTras: RamoRaio[][] = [];
        const arvoresConeFrente: RamoRaio[][] = [];
        if (coneAtivo && alcCone > 26 && erCone < 0.92) {
          const defsRaios = [
            { fAng: -0.58, lg: 18.5, verm: false, bow: -18, qS: baixa ? 2 : 4, frente: true },
            { fAng: 0.06, lg: 19.0, verm: true, bow: 12, qS: baixa ? 2 : 4, frente: false },
            { fAng: 0.6, lg: 17.5, verm: true, bow: 18, qS: baixa ? 2 : 4, frente: true }
          ];
          for (let i = 0; i < (baixa ? 2 : defsRaios.length); i++) {
            const dr = defsRaios[i];
            const aR = radCentro + meiaAb * dr.fAng;
            const arv = gerarArvoreRaio(
              bocalX,
              bocalY,
              cx + Math.cos(aR) * alcCone * 0.97,
              cy + Math.sin(aR) * alcCone * 0.97,
              dr.lg,
              2.4,
              dr.qS,
              32,
              semRaio + 301 + i * 113,
              dr.verm,
              dr.bow
            );
            if (dr.frente) arvoresConeFrente.push(arv);
            else arvoresConeTras.push(arv);
          }
        }

        // 6 árvores de raios irradiando DA BORDA DO NÚCLEO da Explosão Final para fora (ZERO traço dentro do núcleo!)
        const arvoresExpFinalTras: RamoRaio[][] = [];
        const arvoresExpFinalFrente: RamoRaio[][] = [];
        const expFinal = explosoes[explosoes.length - 1];
        if (p >= expFinal.tIni && p <= expFinal.tIni + expFinal.dur) {
          const pf = (p - expFinal.tIni) / expFinal.dur;
          if (pf < 0.82) {
            const qRF = baixa ? 4 : 6;
            for (let k = 0; k < qRF; k++) {
              const a = (k * TAU) / qRF + 0.28 + (Math.floor(flip.quadro / 2) % 3) * 0.06;
              const rIniR = expFinal.raio * 0.46;
              const d = expFinal.raio * lerp(1.02, 1.52, easeOutCubic(limitar(pf / 0.22, 0, 1)));
              const sxR = pontaX + Math.cos(a) * rIniR;
              const syR = pontaY - 12 + Math.sin(a) * rIniR * 0.62;
              const arv = gerarArvoreRaio(
                sxR,
                syR,
                pontaX + Math.cos(a) * d,
                pontaY + 6 + Math.sin(a) * d * escalaY,
                lerp(15.5, 4.8, pf / 0.82),
                1.2,
                baixa ? 1 : 2,
                15,
                semRaio + 811 + k * 67,
                k % 2 === 0,
                (k % 2 === 0 ? 1 : -1) * 14
              );
              if (Math.sin(a) >= 0) arvoresExpFinalFrente.push(arv);
              else arvoresExpFinalTras.push(arv);
            }
          }
        }

        // Arcos residuais na trilha (enquanto núcleo final está aceso, ficam fora dele para nunca parecer ponteiro!)
        const arcosResiduais: RamoRaio[][] = [];
        if (p >= 0.66 && p < 0.975) {
          const qRes = baixa ? 2 : media ? 3 : 4;
          const rgRes = criarRng(semRaio + 1201);
          const nucleoFinalQuente = p < expFinal.tIni + expFinal.dur * 0.78;
          const dMaxRes = nucleoFinalQuente ? 0.72 : 0.96;
          for (let k = 0; k < qRes; k++) {
            const dF = compSeguro * lerp(0.22, dMaxRes, (k + 0.3 + rgRes() * 0.4) / qRes);
            const lat = (rgRes() - 0.5) * Math.tan(meiaAb) * dF * 0.92;
            const x0 = cx + ux * dF + nx * lat;
            const y0 = cy + uy * dF + ny * lat + 4;
            const aS = rgRes() * TAU;
            const lS = lerp(36, 76, rgRes());
            arcosResiduais.push(
              gerarArvoreRaio(
                x0,
                y0,
                x0 + Math.cos(aS) * lS,
                y0 + Math.sin(aS) * lS * 0.6 - lerp(8, 22, rgRes()),
                lerp(9.2, 4.6, (p - 0.66) / 0.32),
                0.8,
                1,
                11,
                semRaio + 1400 + k * 53,
                k % 2 === 0,
                (rgRes() - 0.5) * 16
              )
            );
          }
        }

        const shCarga = emCarga ? Math.pow(pc, 2.2) * 3.0 : 0;
        const shCone = coneAtivo ? Math.sin(pdCone * Math.PI) * 6.4 : 0;
        const shFinal =
          p >= expFinal.tIni && p < expFinal.tIni + 0.14
            ? Math.pow(1 - (p - expFinal.tIni) / 0.14, 1.3) * 12.0
            : 0;
        const sh = Math.max(shCarga, shCone, shFinal) * (baixa ? 0.5 : 1);
        const sx = sh ? Math.sin(tempoMs * 0.17) * sh : 0;
        const sy = sh ? Math.cos(tempoMs * 0.22) * sh * 0.85 : 0;

        const fitasConeFrente: Array<{ fita: FitaConeDef; segs: Ponto[][] }> = [];
        if (coneAtivo && alcCone > 24) {
          for (const fita of fitasCone) {
            fitasConeFrente.push({ fita, segs: extrairFitaCone(cx, cy, fita, alcCone, tSeg, true) });
          }
        }

        ctx.save();
        ctx.translate(sx, sy);

        executarPipelineCel(ctx, {
          /* CAMADA 1: chão chamuscado + fissuras, círculo (trás), fios/filetes traseiros,
             bocal (trás), 2 ondas traseiras, fitas traseiras, anéis traseiros das explosões, nuvens traseiras */
          fundoEscuro: () => {
            if (p > 0.06 && fadeGlobal > 0.02) {
              const extOrig = easeOutCubic(limitar((p - 0.06) / 0.26, 0, 1));
              const calorOrig = p < 0.55 ? lerp(0.4, 1, pc) : Math.max(0.22, 1 - (p - 0.55) / 0.45);
              ctx.save();
              ctx.translate(cx, cy + 12);
              ctx.globalAlpha = fadeGlobal * (p < 0.84 ? 0.92 : Math.max(0.18, 1 - (p - 0.84) / 0.16) * 0.92);
              for (const rc of rachadurasOrigem) {
                const ptsR = rc.pts.map((pt) => ({ x: pt.x * extOrig, y: pt.y * extOrig }));
                desenharFissuraAfilada(ctx, ptsR, rc.larg + 2.2, C_OUT_R);
                desenharFissuraAfilada(ctx, ptsR, rc.larg * 0.82, rc.vermelha ? C_VM_CARM : C_RX_MED);
                if (calorOrig > 0.25) {
                  desenharFissuraAfilada(ctx, ptsR.slice(0, 4), rc.larg * 0.42 * calorOrig, rc.vermelha ? C_VM_BRASA : C_RX_LIL);
                }
              }
              ctx.restore();
            }

            if (fSelo > 0.01) {
              desenharCirculoMataDragao(ctx, cx, cy + 12, rSelo, tSeg, p, fSelo, erSelo, 'tras', flip.quadro);
            }

            // Chão chamuscado + fissuras ao longo da trilha e explosões (visível até t=3300 ms esfriando!)
            if (p >= 0.32 && fadeGlobal > 0.02) {
              const avTrilha = easeOutCubic(limitar((p - 0.32) / 0.2, 0, 1));
              const alChao = (p < 0.39 ? (p - 0.32) / 0.07 : p < 0.86 ? 0.88 : Math.max(0.22, 1 - (p - 0.86) / 0.14) * 0.88) * fadeGlobal;
              const calorTrilha = p < 0.62 ? 1 : Math.max(0.24, 1 - (p - 0.62) / 0.38);

              if (alChao > 0.02) {
                for (const expDef of explosoes) {
                  if (p < expDef.tIni) continue;
                  const pe = (p - expDef.tIni) / expDef.dur;
                  const expC = easeOutCubic(limitar(pe / 0.16, 0, 1));
                  const distE = compSeguro * expDef.dFrac;
                  const latE = Math.tan(meiaAb) * distE * expDef.latFrac;
                  const ex = cx + ux * distE + nx * latE;
                  const ey = cy + uy * distE + ny * latE + 8;
                  const calorE = pe < 0.35 ? 1 : Math.max(0.22, 1 - (pe - 0.35) / 1.15);

                  ctx.save();
                  ctx.translate(ex, ey);
                  ctx.globalAlpha = alChao;
                  desenharSpriteFumaca(ctx, 0, 0, expDef.raio * 1.24 * expC, expDef.raio * escalaY * 1.24 * expC, '#0f0416', 0.66);
                  ctx.fillStyle = '#15061c';
                  ctx.beginPath();
                  adicionarContornoSuave(ctx, expDef.chamuscado.map((pt) => ({ x: pt.x * expC, y: pt.y * expC })));
                  ctx.fill();
                  ctx.fillStyle = expDef.vermelha ? '#3b0918' : '#290a4d';
                  ctx.beginPath();
                  adicionarContornoSuave(ctx, expDef.chamuscado.map((pt) => ({ x: pt.x * 0.64 * expC, y: pt.y * 0.64 * expC })));
                  ctx.fill();

                  for (let k = 0; k < expDef.fissuras.length; k++) {
                    if (baixa && k % 2 === 1) continue;
                    const ptsF = expDef.fissuras[k].map((pt) => ({ x: pt.x * expC, y: pt.y * expC }));
                    const wF = expDef.grande ? 5.6 : 4.0;
                    desenharFissuraAfilada(ctx, ptsF, wF + 2.0, C_OUT_R);
                    desenharFissuraAfilada(ctx, ptsF, wF * 0.85, k % 2 === 0 ? C_VM_CARM : C_RX_MED);
                    if (calorE > 0.2) {
                      desenharFissuraAfilada(ctx, ptsF.slice(0, 4), wF * 0.45 * calorE, k % 2 === 0 ? C_VM_BRASA : C_RX_LIL);
                    }
                  }
                  ctx.restore();
                }

                if (!baixa) {
                  ctx.save();
                  ctx.globalAlpha = alChao * 0.85;
                  for (const fc of fissurasCone) {
                    if (fc.fDist > avTrilha) continue;
                    const d = compSeguro * fc.fDist;
                    const lat = Math.tan(meiaAb) * d * fc.latF;
                    const fx0 = cx + ux * d + nx * lat;
                    const fy0 = cy + uy * d + ny * lat + 10;
                    const ptsF = gerarPolilinhaRaio(fx0, fy0, fx0 + Math.cos(fc.angR) * fc.compF, fy0 + Math.sin(fc.angR) * fc.compF * escalaY, 2, 6, fc.sem);
                    desenharFissuraAfilada(ctx, ptsF, 4.4, C_OUT_R);
                    desenharFissuraAfilada(ctx, ptsF, 2.8, fc.vermelha ? C_VM_CARM : C_RX_MED);
                    if (calorTrilha > 0.25) {
                      desenharFissuraAfilada(ctx, ptsF.slice(0, 3), 1.4 * calorTrilha, fc.vermelha ? C_VM_BRASA : C_RX_LIL);
                    }
                  }
                  ctx.restore();
                }
              }
            }

            // ATO 1 (trás): fios dos vértices + filetes sugados
            if (emCarga) {
              for (let j = 0; j < 6; j++) {
                if (baixa && j % 2 === 1) continue;
                const aN = tSeg * 1.15 + (j * TAU) / 6;
                const saN = Math.sin(aN);
                if (saN >= 0) continue;
                const x0 = cx + Math.cos(aN) * rSelo * 0.78;
                const y0 = cy + 12 + saN * rSelo * 0.78 * escalaY;
                const ptsFio: Ponto[] = [];
                for (let s = 0; s <= 7; s++) {
                  const u = s / 7;
                  const ond = Math.sin(u * Math.PI) * (j % 2 === 0 ? 1 : -1) * 12;
                  ptsFio.push({
                    x: lerp(x0, fxMao, Math.pow(u, 0.9)) + Math.sin(aN) * ond * 0.4,
                    y: lerp(y0, fyMao, Math.pow(u, 1.1)) - Math.sin(u * Math.PI) * 20
                  });
                }
                const verm = j % 2 === 1;
                desenharFitaVariavelCel(ctx, ptsFio, {
                  larguraMax: lerp(4.0, 7.2, pc),
                  perfil: (f) => Math.sin(f * Math.PI) * (0.4 + 0.6 * (1 - f)),
                  corCorpo: verm ? C_VM_CARM : C_RX_MED,
                  corContorno: verm ? C_OUT_V : C_OUT_R,
                  corRim: cfgCel.rimLight ? (verm ? C_VM_BRASA : C_RX_LIL) : undefined,
                  ladoRim: -1,
                  alfa: 0.9
                });
              }

              for (const fl of filetesCarga) {
                if (fl.frente) continue;
                const cyc = (tSeg * (fl.vel + pc * 0.7) + fl.fase) % 1;
                const vida = Math.sin(cyc * Math.PI);
                if (vida <= 0.08) continue;
                const dExt = fl.distMax * lerp(1.06, 0.38, cyc);
                const dInt = lerp(24, 8, cyc);
                const pts: Ponto[] = [];
                for (let s = 0; s <= 7; s++) {
                  const u = s / 7;
                  const aU = fl.ang + fl.curv * u;
                  const rd = lerp(dExt, dInt, Math.pow(u, 0.85));
                  pts.push({ x: fxMao + Math.cos(aU) * rd, y: fyMao + Math.sin(aU) * rd * 0.74 });
                }
                desenharFitaVariavelCel(ctx, pts, {
                  larguraMax: fl.larg * lerp(0.8, 1.3, pc) * vida,
                  perfil: (f) => Math.sin(f * Math.PI) * (0.35 + 0.65 * f),
                  corCorpo: fl.vermelho ? C_VM_CARM : C_RX_MED,
                  corContorno: fl.vermelho ? C_OUT_V : C_OUT_R,
                  corRim: cfgCel.rimLight ? (fl.vermelho ? C_VM_BRASA : C_RX_LIL) : undefined,
                  ladoRim: -1,
                  alfa: vida * 0.92
                });
              }
            }

            // Bocal arcano vertical (trás)
            if (p > 0.14 && p < 0.72) {
              const fb = p < 0.28 ? (p - 0.14) / 0.14 : p < 0.56 ? 1 : Math.max(0, 1 - (p - 0.56) / 0.16);
              const rBoc = p < 0.29 ? lerp(15, 42, easeOutCubic(pc)) : lerp(42, 54, easeOutCubic(limitar(pdCone * 3.5, 0, 1)));
              desenharAnelSuave(ctx, bocalX, bocalY, rBoc, {
                ey: 0.36,
                rot: radCentro + Math.PI / 2,
                esp: 7.4,
                metade: 'tras',
                corContorno: C_OUT_V,
                corCorpo: C_VM_CARM,
                corBrilho: C_VM_BRASA,
                alfa: fb * 0.92,
                erosao: p < 0.55 ? 0 : limitar((p - 0.55) / 0.17, 0, 1),
                pose: flip.quadro,
                pedacos: 3
              });
            }

            // ATO 2 (trás): 2 anéis leves de pressão + fitas longas passando ATRÁS da torrente
            if (coneAtivo && alcCone > 24) {
              for (let w = 0; w < 2; w++) {
                const fw = (pdCone * 1.6 + w * 0.5) % 1;
                const dW = alcCone * lerp(0.18, 0.92, fw);
                const rW = Math.max(14, Math.tan(meiaAb) * dW * 0.88);
                desenharAnelSuave(ctx, cx + ux * dW, cy + uy * dW, rW, {
                  ey: 0.34,
                  rot: radCentro + Math.PI / 2,
                  esp: lerp(7.2, 3.0, fw),
                  metade: 'tras',
                  corContorno: w === 0 ? C_OUT_R : C_OUT_V,
                  corCorpo: w === 0 ? C_RX_MAG : C_VM_CARM,
                  corBrilho: w === 0 ? C_RX_LIL : C_VM_BRASA,
                  alfa: Math.sin(fw * Math.PI) * alfaCone * (1 - erCone * 0.7) * 0.75,
                  erosao: erCone,
                  pose: flip.quadro + w,
                  pedacos: 3
                });
              }

              for (const fita of fitasCone) {
                for (const pts of extrairFitaCone(cx, cy, fita, alcCone, tSeg, false)) {
                  desenharFitaVariavelCel(ctx, pts, {
                    larguraMax: fita.larg * 0.88,
                    perfil: (f) => Math.sin(f * Math.PI),
                    corCorpo: fita.vermelha ? (fita.escura ? C_VM_SANG : C_VM_CARM) : fita.escura ? C_RX_ESC : C_RX_MED,
                    corContorno: fita.vermelha ? C_OUT_V : C_OUT_R,
                    corRim: cfgCel.rimLight ? (fita.vermelha ? C_VM_BRASA : C_RX_LIL) : undefined,
                    ladoRim: -1,
                    alfa: alfaCone * 0.9,
                    erosao: erCone
                  });
                }
              }
            }

            // ATO 3 (trás): anéis traseiros das explosões + raios traseiros da explosão final
            for (const expDef of explosoes) {
              if (p < expDef.tIni || p > expDef.tIni + expDef.dur) continue;
              const pe = (p - expDef.tIni) / expDef.dur;
              const distE = compSeguro * expDef.dFrac;
              const latE = Math.tan(meiaAb) * distE * expDef.latFrac;
              const ex = cx + ux * distE + nx * latE;
              const ey = cy + uy * distE + ny * latE + 8;

              if (pe < 0.78) {
                const po = pe / 0.78;
                desenharAnelSuave(ctx, ex, ey, expDef.raio * lerp(0.36, expDef.grande ? 1.88 : 1.42, easeOutCubic(po)), {
                  esp: lerp(expDef.grande ? 15.5 : 9.5, 2.4, po),
                  metade: 'tras',
                  corContorno: expDef.vermelha ? C_OUT_V : C_OUT_R,
                  corCorpo: expDef.vermelha ? C_VM_CARM : C_RX_MAG,
                  corBrilho: expDef.vermelha ? C_VM_BRASA : C_RX_LIL,
                  alfa: Math.max(0, 1 - po * 0.84),
                  erosao: Math.max(0, (po - 0.3) / 0.7),
                  pose: flip.quadro + expDef.sem,
                  pedacos: 3
                });
              }
              if (expDef.grande && pe > 0.04 && pe < 0.88) {
                const p2 = (pe - 0.04) / 0.84;
                desenharAnelSuave(ctx, ex, ey, expDef.raio * lerp(0.45, 2.02, easeOutCubic(p2)), {
                  esp: lerp(4.6, 1.4, p2),
                  metade: 'tras',
                  corContorno: C_OUT_R,
                  corCorpo: C_NUC_LIL,
                  corBrilho: C_NUC,
                  alfa: Math.max(0, 1 - p2 * 0.84),
                  erosao: Math.max(0, (p2 - 0.28) / 0.72),
                  pose: flip.quadro + 5,
                  pedacos: 4
                });
              }
            }

            if (arvoresExpFinalTras.length > 0) {
              const pf = (p - expFinal.tIni) / expFinal.dur;
              const alR = pf < 0.08 ? pf / 0.08 : Math.max(0, 1 - (pf - 0.08) / 0.76);
              const erR = pf < 0.38 ? 0 : limitar((pf - 0.38) / 0.46, 0, 1);
              for (const arv of arvoresExpFinalTras) desenharArvoreRaio(ctx, arv, alR * 0.94, erR);
            }

            for (const rc of rochas) {
              const t = limitar(rc.vida / rc.vidaMax, 0, 1);
              const al = (t < 0.78 ? 1 : Math.max(0, 1 - (t - 0.78) / 0.22)) * fadeGlobal;
              const altF = limitar(1 - rc.z / 170, 0.35, 1);
              const tm = rc.tam * altF;
              if (tm <= 1 || al <= 0.02) continue;
              ctx.save();
              ctx.globalAlpha = al * lerp(0.24, 0.5, altF);
              ctx.fillStyle = '#0c0314';
              ctx.beginPath();
              ctx.ellipse(rc.x, rc.y + 3, tm * 1.08, tm * 0.48, 0, 0, TAU);
              ctx.fill();
              ctx.restore();
            }

            // Nuvens cel-shaded 3 tons traseiras (rim light nítido mantido até o fim!)
            for (const n of nuvens) {
              if (n.frente) continue;
              const t = limitar(n.vida / n.vidaMax, 0, 1);
              const rAt = lerp(n.rIni, n.rFim, easeOutCubic(limitar(t * 1.35, 0, 1)));
              const alN = (t < 0.14 ? t / 0.14 : t < 0.72 ? 0.94 : Math.max(0, 1 - (t - 0.72) / 0.28) * 0.94) * fadeGlobal;
              desenharFumacaCel3Tons(
                ctx,
                n.x,
                n.y,
                rAt,
                n.rot,
                n.pose + Math.floor(flip.quadro / 3),
                n.luzX,
                n.luzY,
                n.rimVermelho,
                Math.max(0.55, 1 - t * 0.42),
                alN,
                Math.max(0, (t - 0.56) / 0.44)
              );
            }
          },

          /* CAMADA 2a: Orbe de carga -> Torrente do cone -> Explosões escalonadas + Final -> Rochas */
          corpoCel: () => {
            if (p < 0.31) {
              const aperta = p > 0.245 ? 1 - easeInOutQuad((p - 0.245) / 0.055) * 0.34 : 1;
              const rOrbe = lerp(11, 36, easeOutCubic(pc)) * aperta * (0.95 + 0.07 * Math.sin(tSeg * 32));
              const alO = p < 0.295 ? 1 : Math.max(0, 1 - (p - 0.295) / 0.015);

              for (let h = 0; h < 2; h++) {
                const cyc = (tSeg * 1.5 + h * 0.5) % 1;
                desenharAnelSuave(ctx, fxMao, fyMao, lerp(86, rOrbe * 1.15, easeOutCubic(cyc)), {
                  ey: 0.72,
                  esp: lerp(4.8, 1.8, cyc),
                  metade: 'completo',
                  corContorno: h === 0 ? C_OUT_R : C_OUT_V,
                  corCorpo: h === 0 ? C_RX_MAG : C_VM_CARM,
                  corBrilho: h === 0 ? C_RX_LIL : C_VM_BRASA,
                  alfa: Math.sin(cyc * Math.PI) * alO * 0.85,
                  erosao: 0.12,
                  pose: flip.quadro + h,
                  pedacos: 3
                });
              }

              const montarOrbe = (esc: number, fase: number): VerticeOrganico[] => {
                const pts: VerticeOrganico[] = [];
                const nP = baixa ? 14 : 20;
                for (let i = 0; i < nP; i++) {
                  const a = (i / nP) * TAU;
                  const rr = rOrbe * esc * (1 + 0.12 * Math.sin(a * 3 - tSeg * 12 + fase) + 0.07 * Math.cos(a * 5 + tSeg * 15));
                  pts.push({ x: fxMao + Math.cos(a) * rr, y: fyMao + Math.sin(a) * rr });
                }
                return pts;
              };

              ctx.save();
              ctx.globalAlpha *= alO;
              ctx.fillStyle = C_OUT_R;
              ctx.beginPath();
              adicionarContornoSuave(ctx, montarOrbe(1.16, 0));
              ctx.fill();
              ctx.save();
              ctx.beginPath();
              adicionarContornoSuave(ctx, montarOrbe(1.0, 0));
              ctx.fillStyle = C_RX_MED;
              ctx.fill();
              ctx.clip();
              ctx.fillStyle = C_VM_CARM;
              ctx.beginPath();
              adicionarContornoSuave(ctx, montarOrbe(0.8, 1.8));
              ctx.fill();
              for (let k = 0; k < 3; k++) {
                const ptsF: Ponto[] = [];
                const a0 = tSeg * 6.4 + (k * TAU) / 3;
                for (let s = 0; s <= 7; s++) {
                  const u = s / 7;
                  const a = a0 + u * Math.PI * 1.1;
                  const rd = rOrbe * lerp(0.92, 0.38, u);
                  ptsF.push({ x: fxMao + Math.cos(a) * rd, y: fyMao + Math.sin(a) * rd });
                }
                desenharLinhaFluxo(ctx, ptsF, rOrbe * 0.26, k % 2 === 0 ? C_RX_LIL : C_VM_BRASA, 0.96, 0.34);
              }
              ctx.restore();
              ctx.fillStyle = C_RX_LIL;
              ctx.beginPath();
              ctx.arc(fxMao, fyMao, rOrbe * 0.52, 0, TAU);
              ctx.fill();
              ctx.fillStyle = C_NUC;
              ctx.beginPath();
              ctx.arc(fxMao, fyMao, rOrbe * 0.34, 0, TAU);
              ctx.fill();
              ctx.restore();

              for (const arv of arvoresCarga) {
                desenharArvoreRaio(ctx, arv, alO * Math.min(1, pc * 1.6), 0);
              }
            }

            // Massa Principal do Cone (torrente contínua em silhueta única!)
            if (coneAtivo && alcCone > 20) {
              desenharTorrenteCone(ctx, cx, cy, alcCone, tSeg, alfaCone, erCone);
            }

            // Rochas irregulares 3D
            const rochasOrd = [...rochas].sort((a, b) => a.y - b.y);
            const rimExp = p < 0.86 ? Math.max(0.32, 1 - Math.max(0, p - 0.55) / 0.35) : 0.28;
            for (const rc of rochasOrd) {
              if (rc.z > 18) continue;
              const t = limitar(rc.vida / rc.vidaMax, 0, 1);
              const al = (t < 0.78 ? 1 : Math.max(0, 1 - (t - 0.78) / 0.22)) * fadeGlobal;
              desenharRochaCel(ctx, rc.x, rc.y - rc.z, rc.tam * (rc.assentada ? 1 : 1 - t * 0.14), rc.rot, rc.pts, rc.tomIdx, rimExp, rc.vermelha, al);
            }

            // Gotas, lascas e brasas com contorno
            for (const b of brasas) {
              if (b.aditivo) continue;
              const t = limitar(b.vida / b.vidaMax, 0, 1);
              const al = (t < 0.74 ? 1 : Math.max(0, 1 - (t - 0.74) / 0.26)) * fadeGlobal;
              const tm = b.tam * (1 - t * 0.42);
              if (tm <= 0.7 || al <= 0.02) continue;
              const bx = b.espiral ? b.xBase + Math.cos(b.vida * b.freqEsp + b.faseEsp) * b.ampEsp : b.xBase;

              if (b.tipo === 'gota') {
                desenharGotaEnergia(ctx, bx, b.y, tm * 0.56, tm * 1.9, Math.atan2(b.vy, b.vx), b.curv, b.vermelha, al);
              } else if (b.tipo === 'lasca') {
                desenharEstilhacoCel(ctx, bx, b.y, tm, b.rot, b.vermelha ? palVermCel : palRoxoCel, {
                  pose: b.pose,
                  alfa: al,
                  corPrincipal: b.vermelha ? C_VM_BRASA : C_RX_LIL,
                  corSombra: b.vermelha ? C_OUT_V : C_OUT_R
                });
              } else {
                ctx.save();
                ctx.translate(bx, b.y);
                ctx.rotate(Math.atan2(b.vy, b.vx));
                ctx.globalAlpha = al;
                ctx.fillStyle = b.vermelha ? C_OUT_V : C_OUT_R;
                ctx.beginPath();
                ctx.ellipse(0, 0, tm * 1.8, tm * 0.85, 0, 0, TAU);
                ctx.fill();
                ctx.fillStyle = b.vermelha ? C_VM_BRASA : C_RX_MAG;
                ctx.beginPath();
                ctx.ellipse(tm * 0.2, 0, tm * 1.15, tm * 0.48, 0, 0, TAU);
                ctx.fill();
                ctx.restore();
              }
            }
          },

          /* CAMADA 2b (oclusaoFrontal): círculo (frente), bocal (frente),
             RAIOS PRINCIPAIS GROSSOS em destaque, fitas longas na frente, anéis frontais,
             nuvens frontais com rim vivo, volutas e arcos residuais! */
          oclusaoFrontal: () => {
            if (fSelo > 0.01) {
              desenharCirculoMataDragao(ctx, cx, cy + 12, rSelo, tSeg, p, fSelo, erSelo, 'frente', flip.quadro);
            }

            if (emCarga) {
              for (let j = 0; j < 6; j++) {
                if (baixa && j % 2 === 1) continue;
                const aN = tSeg * 1.15 + (j * TAU) / 6;
                const saN = Math.sin(aN);
                if (saN < 0) continue;
                const x0 = cx + Math.cos(aN) * rSelo * 0.78;
                const y0 = cy + 12 + saN * rSelo * 0.78 * escalaY;
                const ptsFio: Ponto[] = [];
                for (let s = 0; s <= 7; s++) {
                  const u = s / 7;
                  const ond = Math.sin(u * Math.PI) * (j % 2 === 0 ? 1 : -1) * 12;
                  ptsFio.push({
                    x: lerp(x0, fxMao, Math.pow(u, 0.9)) + Math.sin(aN) * ond * 0.4,
                    y: lerp(y0, fyMao, Math.pow(u, 1.1)) - Math.sin(u * Math.PI) * 18
                  });
                }
                const verm = j % 2 === 1;
                desenharFitaVariavelCel(ctx, ptsFio, {
                  larguraMax: lerp(4.4, 7.8, pc),
                  perfil: (f) => Math.sin(f * Math.PI) * (0.4 + 0.6 * (1 - f)),
                  corCorpo: verm ? C_VM_CARM : C_RX_MAG,
                  corContorno: verm ? C_OUT_V : C_OUT_R,
                  corRim: cfgCel.rimLight ? (verm ? C_VM_QUENTE : C_NUC_LIL) : undefined,
                  ladoRim: 1,
                  alfa: 0.96
                });
              }

              for (const fl of filetesCarga) {
                if (!fl.frente) continue;
                const cyc = (tSeg * (fl.vel + pc * 0.7) + fl.fase) % 1;
                const vida = Math.sin(cyc * Math.PI);
                if (vida <= 0.08) continue;
                const dExt = fl.distMax * lerp(1.06, 0.38, cyc);
                const dInt = lerp(24, 8, cyc);
                const pts: Ponto[] = [];
                for (let s = 0; s <= 7; s++) {
                  const u = s / 7;
                  const aU = fl.ang + fl.curv * u;
                  const rd = lerp(dExt, dInt, Math.pow(u, 0.85));
                  pts.push({ x: fxMao + Math.cos(aU) * rd, y: fyMao + Math.sin(aU) * rd * 0.74 });
                }
                desenharFitaVariavelCel(ctx, pts, {
                  larguraMax: fl.larg * lerp(0.85, 1.38, pc) * vida,
                  perfil: (f) => Math.sin(f * Math.PI) * (0.35 + 0.65 * f),
                  corCorpo: fl.vermelho ? C_VM_CARM : C_RX_MAG,
                  corContorno: fl.vermelho ? C_OUT_V : C_OUT_R,
                  corRim: cfgCel.rimLight ? (fl.vermelho ? C_VM_QUENTE : C_NUC_LIL) : undefined,
                  ladoRim: 1,
                  alfa: vida
                });
              }
            }

            if (p > 0.14 && p < 0.72) {
              const fb = p < 0.28 ? (p - 0.14) / 0.14 : p < 0.56 ? 1 : Math.max(0, 1 - (p - 0.56) / 0.16);
              const rBoc = p < 0.29 ? lerp(15, 42, easeOutCubic(pc)) : lerp(42, 54, easeOutCubic(limitar(pdCone * 3.5, 0, 1)));
              desenharAnelSuave(ctx, bocalX, bocalY, rBoc, {
                ey: 0.36,
                rot: radCentro + Math.PI / 2,
                esp: 8.6,
                metade: 'frente',
                corContorno: C_OUT_V,
                corCorpo: C_VM_BRASA,
                corBrilho: C_NUC,
                alfa: fb,
                erosao: p < 0.55 ? 0 : limitar((p - 0.55) / 0.17, 0, 1),
                pose: flip.quadro,
                pedacos: 3
              });
            }

            // ATO 2 (frente): tronco central de raio + fitas vermelhas/roxas em S + 2 anéis leves
            if (coneAtivo && alcCone > 24) {
              for (const arv of arvoresConeTras) {
                desenharArvoreRaio(ctx, arv, alfaCone, erCone);
              }

              for (const item of fitasConeFrente) {
                const { fita, segs } = item;
                for (const pts of segs) {
                  desenharFitaVariavelCel(ctx, pts, {
                    larguraMax: fita.larg * 1.12,
                    perfil: (f) => Math.sin(f * Math.PI),
                    corCorpo: fita.vermelha ? (fita.escura ? C_VM_SANG : C_VM_CARM) : fita.escura ? C_RX_ESC : C_RX_MED,
                    corContorno: fita.vermelha ? C_OUT_V : C_OUT_R,
                    corRim: cfgCel.rimLight ? (fita.vermelha ? C_VM_QUENTE : C_RX_LIL) : undefined,
                    ladoRim: 1,
                    alfa: alfaCone * 0.98,
                    erosao: erCone
                  });
                }
              }

              for (let w = 0; w < 2; w++) {
                const fw = (pdCone * 1.6 + w * 0.5) % 1;
                const dW = alcCone * lerp(0.18, 0.92, fw);
                const rW = Math.max(14, Math.tan(meiaAb) * dW * 0.88);
                desenharAnelSuave(ctx, cx + ux * dW, cy + uy * dW, rW, {
                  ey: 0.34,
                  rot: radCentro + Math.PI / 2,
                  esp: lerp(8.4, 3.2, fw),
                  metade: 'frente',
                  corContorno: w === 0 ? C_OUT_R : C_OUT_V,
                  corCorpo: w === 0 ? C_RX_LIL : C_VM_BRASA,
                  corBrilho: C_NUC,
                  alfa: Math.sin(fw * Math.PI) * alfaCone * (1 - erCone * 0.7) * 0.88,
                  erosao: erCone,
                  pose: flip.quadro + w,
                  pedacos: 3
                });
              }

              if (p < 0.46) {
                const po = (p - 0.29) / 0.17;
                desenharAnelSuave(ctx, cx, cy + 12, lerp(36, 130, easeOutCubic(po)), {
                  esp: lerp(11.5, 2.2, po),
                  metade: 'frente',
                  corContorno: C_OUT_R,
                  corCorpo: C_RX_MAG,
                  corBrilho: C_NUC,
                  alfa: Math.max(0, 1 - po * 0.9),
                  erosao: Math.max(0, (po - 0.3) / 0.7),
                  pose: flip.quadro,
                  pedacos: 4
                });
              }
            }

            // ATO 3 (frente): Explosões escalonadas avançando SOBRE o cone + Explosão Final Monumental + anéis/fitas frontais!
            for (const expDef of explosoes) {
              if (p < expDef.tIni || p > expDef.tIni + expDef.dur) continue;
              const pe = (p - expDef.tIni) / expDef.dur;
              const distE = compSeguro * expDef.dFrac;
              const latE = Math.tan(meiaAb) * distE * expDef.latFrac;
              const ex = cx + ux * distE + nx * latE;
              const ey = cy + uy * distE + ny * latE;

              desenharMassaExplosao(ctx, ex, ey, expDef.raio, pe, tSeg, expDef.sem, expDef.vermelha, expDef.grande);

              const durClar = expDef.grande ? 0.14 : 0.14;
              if (pe < durClar) {
                const pi = pe / durClar;
                desenharImpactoPontiagudoCel(
                  ctx,
                  ex,
                  ey - 6,
                  expDef.raio * lerp(0.42, expDef.grande ? 1.08 : 0.94, easeOutCubic(pi)),
                  expDef.vermelha ? palVermCel : palRoxoCel,
                  {
                    pose: flip.pose(4, expDef.sem),
                    rotacao: radCentro + pi * 0.32,
                    escalaX: 1.15,
                    escalaY: 0.85,
                    alfa: Math.max(0, 1 - pi * 1.08),
                    corExterna: expDef.vermelha ? C_OUT_V : C_OUT_R
                  }
                );
              }

              const eyChao = ey + 8;
              if (pe < 0.78) {
                const po = pe / 0.78;
                desenharAnelSuave(ctx, ex, eyChao, expDef.raio * lerp(0.36, expDef.grande ? 1.88 : 1.42, easeOutCubic(po)), {
                  esp: lerp(expDef.grande ? 16.5 : 10.5, 2.6, po),
                  metade: 'frente',
                  corContorno: expDef.vermelha ? C_OUT_V : C_OUT_R,
                  corCorpo: expDef.vermelha ? C_VM_BRASA : C_RX_LIL,
                  corBrilho: C_NUC,
                  alfa: Math.max(0, 1 - po * 0.82),
                  erosao: Math.max(0, (po - 0.3) / 0.7),
                  pose: flip.quadro + expDef.sem,
                  pedacos: 3
                });
              }
              if (expDef.grande && pe > 0.04 && pe < 0.88) {
                const p2 = (pe - 0.04) / 0.84;
                desenharAnelSuave(ctx, ex, eyChao, expDef.raio * lerp(0.45, 2.02, easeOutCubic(p2)), {
                  esp: lerp(5.0, 1.5, p2),
                  metade: 'frente',
                  corContorno: C_OUT_R,
                  corCorpo: C_NUC_LIL,
                  corBrilho: C_NUC,
                  alfa: Math.max(0, 1 - p2 * 0.82),
                  erosao: Math.max(0, (p2 - 0.28) / 0.72),
                  pose: flip.quadro + 5,
                  pedacos: 4
                });
              }

              if (expDef.grande && pe < 0.8) {
                const alF = pe < 0.1 ? pe / 0.1 : Math.max(0, 1 - (pe - 0.1) / 0.7);
                const erF = pe < 0.45 ? 0 : (pe - 0.45) / 0.35;
                for (let k = 0; k < 2; k++) {
                  const ptsF: Ponto[] = [];
                  for (let s = 0; s <= 14; s++) {
                    const u = s / 14;
                    const a = lerp(0.16, Math.PI - 0.16, u) + (k === 0 ? 0.14 : -0.14) + Math.sin(tSeg * 4 + k) * 0.1;
                    const rad = expDef.raio * lerp(0.58, 1.18, easeOutCubic(limitar(pe * 2.2, 0, 1))) * (k === 0 ? 1.0 : 0.84);
                    ptsF.push({
                      x: ex + Math.cos(a) * rad,
                      y: eyChao - 16 - u * expDef.raio * 0.68 + Math.sin(a) * rad * 0.42
                    });
                  }
                  desenharFitaVariavelCel(ctx, ptsF, {
                    larguraMax: k === 0 ? 13 : 10.5,
                    perfil: (f) => Math.sin(f * Math.PI),
                    corCorpo: k === 0 ? C_VM_CARM : C_RX_MED,
                    corContorno: k === 0 ? C_OUT_V : C_OUT_R,
                    corRim: cfgCel.rimLight ? (k === 0 ? C_VM_QUENTE : C_RX_LIL) : undefined,
                    ladoRim: 1,
                    alfa: alF * 0.96,
                    erosao: erF
                  });
                }
              }
            }

            // 2 Troncos GROSSOS de raios nos flancos do cone desenhados SOBRE a cadeia (visíveis em todo o disparo t=1100..2100!)
            if (coneAtivo && alcCone > 24 && p < expFinal.tIni + 0.08) {
              const fTrans = p < expFinal.tIni ? 1 : Math.max(0, 1 - (p - expFinal.tIni) / 0.08);
              for (const arv of arvoresConeFrente) {
                desenharArvoreRaio(ctx, arv, alfaCone * fTrans, erCone);
              }
            }

            if (arvoresExpFinalFrente.length > 0) {
              const pf = (p - expFinal.tIni) / expFinal.dur;
              const alR = pf < 0.08 ? pf / 0.08 : Math.max(0, 1 - (pf - 0.08) / 0.76);
              const erR = pf < 0.38 ? 0 : limitar((pf - 0.38) / 0.46, 0, 1);
              for (const arv of arvoresExpFinalFrente) desenharArvoreRaio(ctx, arv, alR, erR);
            }

            // Rochas maiores voando em primeiro plano na explosão final (sensação de impacto!)
            const rimExpF = p < 0.86 ? Math.max(0.35, 1 - Math.max(0, p - 0.55) / 0.35) : 0.28;
            for (const rc of rochas) {
              if (rc.z <= 18) continue;
              const t = limitar(rc.vida / rc.vidaMax, 0, 1);
              const al = (t < 0.78 ? 1 : Math.max(0, 1 - (t - 0.78) / 0.22)) * fadeGlobal;
              desenharRochaCel(ctx, rc.x, rc.y - rc.z, rc.tam * (1 - t * 0.12), rc.rot, rc.pts, rc.tomIdx, rimExpF, rc.vermelha, al);
            }

            // Nuvens cel-shaded 3 tons frontais com rim light vivo roxo/vermelho!
            for (const n of nuvens) {
              if (!n.frente) continue;
              const t = limitar(n.vida / n.vidaMax, 0, 1);
              const rAt = lerp(n.rIni, n.rFim, easeOutCubic(limitar(t * 1.35, 0, 1)));
              const alN = (t < 0.14 ? t / 0.14 : t < 0.72 ? 0.96 : Math.max(0, 1 - (t - 0.72) / 0.28) * 0.96) * fadeGlobal;
              desenharFumacaCel3Tons(
                ctx,
                n.x,
                n.y + 4,
                rAt,
                n.rot,
                n.pose + Math.floor(flip.quadro / 3),
                n.luzX,
                n.luzY,
                n.rimVermelho,
                Math.max(0.58, 1 - t * 0.38),
                alN,
                Math.max(0, (t - 0.56) / 0.44)
              );
            }

            // Arcos elétricos residuais (ATO 4 — visíveis e nítidos sobre a fumaça e o chão!)
            if (arcosResiduais.length > 0) {
              const fRes = Math.max(0.34, 1 - (p - 0.66) / 0.36) * fadeGlobal;
              for (const arv of arcosResiduais) {
                desenharArvoreRaio(ctx, arv, Math.min(1, fRes * 1.1), 0.08);
              }
            }

            // Volutas estilizadas na dissipação
            if (cfgCel.camadasExtras && p >= 0.6 && p < 0.96) {
              const pv = (p - 0.6) / 0.36;
              const alV = Math.sin(pv * Math.PI) * fadeGlobal * 0.92;
              for (let v = 0; v < 3; v++) {
                const aV = lerp(0.32, Math.PI - 0.32, (v + 0.5) / 3) + Math.sin(tSeg * 2.4 + v) * 0.15;
                const dV = expFinal.raio * lerp(0.5, 1.24, easeOutCubic(pv));
                desenharVolutaCel(
                  ctx,
                  pontaX + Math.cos(aV) * dV,
                  pontaY - pv * 44 + Math.sin(aV) * dV * escalaY,
                  expFinal.raio * lerp(0.18, 0.28, pv) * (1 - pv * 0.32),
                  aV + Math.PI * 0.4,
                  v % 2 === 0 ? C_OUT_R : C_OUT_V,
                  v % 2 === 0 ? C_RX_LIL : C_VM_BRASA,
                  { pose: flip.pose(3, v), espelhar: v % 2 === 1, alfa: alV }
                );
              }
            }

            // Impact Frames curtos (ignição + detonação final)
            if (p >= 0.29 && p < 0.318) {
              const fi = 1 - (p - 0.29) / 0.028;
              desenharImpactoPontiagudoCel(ctx, bocalX, bocalY, 78 * (0.78 + 0.3 * (1 - fi)), palRoxoCel, {
                pose: flip.pose(4, 1),
                rotacao: radCentro,
                escalaX: 1.24,
                escalaY: 0.78,
                alfa: fi * 0.9,
                corExterna: C_OUT_R
              });
            }

            if (p >= expFinal.tIni && p < expFinal.tIni + 0.032) {
              const fi = 1 - (p - expFinal.tIni) / 0.032;
              desenharImpactoPontiagudoCel(ctx, pontaX, pontaY - 8, expFinal.raio * 1.15, palVermCel, {
                pose: flip.pose(4, 3),
                rotacao: radCentro + 0.2,
                escalaX: 1.16,
                escalaY: 0.88,
                alfa: fi * 0.92,
                corExterna: C_OUT_V
              });
            }
          },

          /* CAMADA 3: Sprites offscreen de brilho nos núcleos + fagulhas/brasas aditivas */
          topoLighter: () => {
            if (fSelo > 0.02) {
              ctx.save();
              ctx.translate(cx, cy + 12);
              ctx.scale(1, escalaY);
              desenharSpriteBrilho(ctx, 0, 0, rSelo * 1.12, C_RX_MAG, fSelo * (1 - erSelo * 0.65) * 0.44, C_VM_BRASA, cfgCel);
              ctx.restore();
            }

            if (p < 0.34) {
              const fC = p < 0.295 ? lerp(0.35, 0.85, pc) : Math.max(0, 1 - (p - 0.295) / 0.045) * 0.85;
              desenharSpriteBrilho(ctx, fxMao, fyMao, lerp(28, 76, pc), C_RX_MAG, fC * 0.72, C_NUC, cfgCel);
              desenharSpriteBrilho(ctx, fxMao, fyMao, lerp(18, 52, pc), C_VM_CARM, fC * 0.48, C_VM_QUENTE, cfgCel);
            }

            if (coneAtivo && erCone < 0.74 && alcCone > 24) {
              const fB = alfaCone * (1 - erCone / 0.74);
              desenharSpriteBrilho(ctx, bocalX, bocalY, 72, C_VM_BRASA, fB * 0.66, C_NUC, cfgCel);
              desenharSpriteBrilho(ctx, cx + ux * alcCone * 0.52, cy + uy * alcCone * 0.52, 90, C_RX_MAG, fB * 0.48, C_RX_LIL, cfgCel);
              // Halo roxo/vermelho sutil ao longo dos troncos de raio (sprites offscreen, zero shadowBlur!)
              if (p < expFinal.tIni + 0.06) {
                for (const arv of arvoresConeFrente) {
                  const ptsT = arv[0]?.pts;
                  if (!ptsT || ptsT.length < 4) continue;
                  const pm = ptsT[Math.floor(ptsT.length * 0.48)];
                  desenharSpriteBrilho(ctx, pm.x, pm.y, 44, arv[0].vermelho ? C_VM_BRASA : C_RX_MAG, fB * 0.38, C_NUC, cfgCel);
                }
              }
            }

            for (const expDef of explosoes) {
              if (p < expDef.tIni || p > expDef.tIni + expDef.dur) continue;
              const pe = (p - expDef.tIni) / expDef.dur;
              if (pe > 0.74) continue;
              const fb = pe < 0.1 ? pe / 0.1 : Math.pow(1 - (pe - 0.1) / 0.64, 1.3);
              const distE = compSeguro * expDef.dFrac;
              const latE = Math.tan(meiaAb) * distE * expDef.latFrac;
              desenharSpriteBrilho(
                ctx,
                cx + ux * distE + nx * latE,
                cy + uy * distE + ny * latE - 10,
                expDef.raio * (expDef.grande ? 1.24 : 1.05),
                expDef.vermelha ? C_VM_BRASA : C_RX_MAG,
                fb * (expDef.grande ? 0.78 : 0.62),
                C_NUC,
                cfgCel
              );
            }

            for (const b of brasas) {
              if (!b.aditivo) continue;
              const t = limitar(b.vida / b.vidaMax, 0, 1);
              const al = (t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88) * fadeGlobal;
              const tm = b.tam * (1 - t * 0.52);
              if (tm <= 0.5 || al <= 0.02) continue;
              const bx = b.espiral ? b.xBase + Math.cos(b.vida * b.freqEsp + b.faseEsp) * b.ampEsp : b.xBase;
              const vxAt = b.espiral ? -Math.sin(b.vida * b.freqEsp + b.faseEsp) * b.ampEsp * b.freqEsp + b.vx : b.vx;
              ctx.save();
              ctx.translate(bx, b.y);
              ctx.rotate(Math.atan2(b.vy, vxAt));
              ctx.globalAlpha = al;
              ctx.fillStyle = b.branca ? C_NUC_LIL : b.vermelha ? C_VM_BRASA : C_RX_LIL;
              ctx.beginPath();
              ctx.moveTo(tm * 2.4, 0);
              ctx.lineTo(0, -tm * 0.58);
              ctx.lineTo(-tm * 2.0, 0);
              ctx.lineTo(0, tm * 0.58);
              ctx.closePath();
              ctx.fill();
              ctx.fillStyle = C_NUC;
              ctx.beginPath();
              ctx.ellipse(tm * 0.25, 0, tm * 0.9, tm * 0.28, 0, 0, TAU);
              ctx.fill();
              ctx.restore();
            }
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
