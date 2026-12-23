<script lang="ts">
  import { onMount } from 'svelte';
  import { type QualidadeAnimacao } from '../elementos';
  import {
    cadenciaFlipbook,
    desenharSpriteBrilho,
    desenharSpriteFumaca,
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
    /** Coordenada X do centro da tempestade do Panteão, em pixels. */
    x: number;
    /** Coordenada Y do centro da tempestade do Panteão, em pixels. */
    y: number;
    /** Diâmetro da área da tempestade em pixels (padrão: 240). */
    tamanho?: number;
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
    tamanho = 240,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const caixa = $derived(Math.max(520, Math.round(tamanho * 2.25 + 160)));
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
    largMeio: number;
    largPonta: number;
    nivel: 1 | 2 | 3;
  }

  interface CumuloDef {
    ox: number;
    oy: number;
    raio: number;
    camada: 'tras' | 'frente';
    pose: number;
    dirAbertura: number;
    velDrift: number;
    fase: number;
    sem: number;
  }

  interface FissuraMarca {
    pts: Ponto[];
    larg: number;
  }

  interface QuedaRaioDef {
    ox: number;
    oy: number;
    topOx: number;
    topOy: number;
    tAviso: number;
    tQueda: number;
    dur: number;
    supremo: boolean;
    sem: number;
    disparou: boolean;
    fissuras: FissuraMarca[];
    mancha: VerticeOrganico[];
    cinzas: VerticeOrganico[];
  }

  interface FitaEspiralDef {
    lado: 'nevasca' | 'siroco';
    frente: boolean;
    yOff: number;
    amp: number;
    larg: number;
    vel: number;
    fase: number;
    subida: number;
    enrola: number;
  }

  interface FolhaVento {
    x: number;
    y: number;
    ang: number;
    dist: number;
    velAng: number;
    alt: number;
    velAlt: number;
    tam: number;
    rot: number;
    vRot: number;
    vida: number;
    vidaMax: number;
    tipo: 'folha' | 'poeira';
    corIdx: number;
  }

  interface EspiralGelo {
    fase: number;
    vel: number;
    raioOrb: number;
    yOff: number;
    tam: number;
    ehFloco: boolean;
    frente: boolean;
  }

  interface ParticulaClima {
    x: number;
    y: number;
    vx: number;
    vy: number;
    tam: number;
    rot: number;
    vRot: number;
    vida: number;
    vidaMax: number;
    tipo: 'floco' | 'cristal' | 'areia' | 'faisca';
    aditivo: boolean;
  }

  interface LascaRocha {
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
    ehGelo: boolean;
    pts: Ponto[];
  }

  interface FioVaporChoque {
    x: number;
    y: number;
    vx: number;
    vy: number;
    comp: number;
    larg: number;
    curv: number;
    rot: number;
    vRot: number;
    vida: number;
    vidaMax: number;
    tom: 'choque' | 'frio' | 'quente' | 'cinza';
    frente: boolean;
  }

  interface GotaChuvaGelo {
    x: number;
    y: number;
    yChao: number;
    vx: number;
    vy: number;
    comp: number;
    tam: number;
    ativa: boolean;
    splashVida: number;
    splashMax: number;
  }

  interface VolutaDissipacao {
    x: number;
    y: number;
    vx: number;
    vy: number;
    tamIni: number;
    tamFim: number;
    rot: number;
    vRot: number;
    espelhar: boolean;
    vida: number;
    vidaMax: number;
    tipo: 'nuvem' | 'vapor';
    frente: boolean;
  }

  onMount(() => {
    const cfgCel: ConfigCel = obterConfigCel(qualidade);
    const baixa = cfgCel.nivel === 'baixa';
    const media = cfgCel.nivel === 'media';
    const TAU = Math.PI * 2;
    const ESC_Y = 0.54;
    const DURACAO_MS = 2900;

    // Paleta Fúria do Panteão:
    // Nuvens cinza-ardósia | Nevasca azul-gelo e branco | Siroco laranja-areia | Raios violeta/branco elétrico
    const C_NUV_OUT = '#0c1019';
    const C_NUV_ESC = '#1a2232';
    const C_NUV_MED = '#384661';
    const C_NUV_CL = '#627496';
    const C_NUV_RIM = '#b9c9e8';

    const C_NEV_OUT = '#0a1c3f';
    const C_NEV_ESC = '#1658ab';
    const C_NEV_MED = '#339cf2';
    const C_NEV_CL = '#97e9ff';
    const C_NEV_NUC = '#f5fdff';

    const C_SIR_OUT = '#2e1104';
    const C_SIR_ESC = '#9e3e12';
    const C_SIR_MED = '#eb7d23';
    const C_SIR_CL = '#ffcb6e';
    const C_SIR_NUC = '#fff2cc';

    const C_EL_OUT = '#17063d';
    const C_EL_MED = '#7f35ff';
    const C_EL_CL = '#d8baff';
    const C_EL_NUC = '#ffffff';

    const C_ROC = ['#211e29', '#524b60', '#877f99'];
    const C_FOLHAS = ['#3a5940', '#708249', '#9c7140'];

    const rngInit = criarRng(74129);

    const gerarPoliIrregular = (rng: () => number, ehLasca: boolean): Ponto[] => {
      const n = ehLasca ? 5 : 6;
      const pts: Ponto[] = [];
      for (let i = 0; i < n; i++) {
        const a = (i * TAU) / n + (rng() - 0.5) * (ehLasca ? 0.42 : 0.3);
        const rx = ehLasca
          ? i === 0
            ? lerp(1.3, 1.65, rng())
            : lerp(0.55, 1.04, rng())
          : lerp(0.74, 1.15, rng());
        const ry = ehLasca ? lerp(0.42, 0.76, rng()) : lerp(0.68, 1.08, rng());
        pts.push({ x: Math.cos(a) * rx, y: Math.sin(a) * ry });
      }
      return pts;
    };

    // Dossel amplo de cumulonimbus no terço superior (2 profundidades, 3 tamanhos)
    const cumulosBase: Array<{
      ox: number;
      oy: number;
      raio: number;
      camada: 'tras' | 'frente';
      pose: number;
    }> = [
      { ox: -1.0, oy: -0.01, raio: 0.36, camada: 'tras', pose: 0 },
      { ox: -0.5, oy: -0.14, raio: 0.44, camada: 'tras', pose: 1 },
      { ox: 0.02, oy: -0.17, raio: 0.47, camada: 'tras', pose: 2 },
      { ox: 0.54, oy: -0.12, raio: 0.43, camada: 'tras', pose: 3 },
      { ox: 1.02, oy: -0.01, raio: 0.35, camada: 'tras', pose: 1 },
      { ox: -0.78, oy: 0.08, raio: 0.38, camada: 'frente', pose: 2 },
      { ox: -0.24, oy: 0.05, raio: 0.43, camada: 'frente', pose: 0 },
      { ox: 0.28, oy: 0.06, raio: 0.42, camada: 'frente', pose: 3 },
      { ox: 0.78, oy: 0.09, raio: 0.37, camada: 'frente', pose: 1 }
    ];

    const cumulos: CumuloDef[] = (baixa
      ? [cumulosBase[0], cumulosBase[2], cumulosBase[4], cumulosBase[6], cumulosBase[7]]
      : media
        ? cumulosBase.slice(0, 7)
        : cumulosBase
    ).map((c, i) => ({
      ...c,
      dirAbertura: c.ox === 0 ? (i % 2 === 0 ? -1 : 1) : Math.sign(c.ox),
      velDrift: lerp(0.18, 0.32, rngInit()),
      fase: rngInit() * TAU,
      sem: 200 + i * 37
    }));

    // 5 relâmpagos divinos grossos, bem separados lateralmente, acumulando 3-4 simultâneos em t=1100-1900ms!
    const quedasBase = [
      { ox: -0.86, oy: 0.14, topOx: -0.92, topOy: 0.14, tAviso: 0.16, tQueda: 0.215, dur: 0.42, supremo: false, sem: 107 },
      { ox: 0.84, oy: -0.08, topOx: 0.9, topOy: 0.12, tAviso: 0.23, tQueda: 0.28, dur: 0.42, supremo: false, sem: 211 },
      { ox: -0.42, oy: -0.2, topOx: -0.38, topOy: 0.11, tAviso: 0.30, tQueda: 0.35, dur: 0.4, supremo: false, sem: 317 },
      { ox: 0.44, oy: 0.28, topOx: 0.4, topOy: 0.14, tAviso: 0.39, tQueda: 0.44, dur: 0.36, supremo: false, sem: 431 },
      { ox: 0.0, oy: 0.06, topOx: 0.02, topOy: 0.12, tAviso: 0.48, tQueda: 0.54, dur: 0.34, supremo: true, sem: 577 }
    ];

    const quedas: QuedaRaioDef[] = quedasBase.map((q) => {
      const rg = criarRng(q.sem);
      const qF = q.supremo ? 8 : 6;
      const fissuras: FissuraMarca[] = Array.from({ length: qF }, (_, k) => {
        const a0 = (k * TAU) / qF + (rg() - 0.5) * 0.34;
        const comp = (q.supremo ? 0.52 : 0.34) * lerp(0.75, 1.28, rg());
        const pts: Ponto[] = [{ x: 0, y: 0 }];
        let a = a0;
        for (let s = 1; s <= 4; s++) {
          a += (rg() - 0.5) * 0.34;
          const d = (comp * s) / 4;
          pts.push({ x: Math.cos(a) * d, y: Math.sin(a) * d * ESC_Y });
        }
        return { pts, larg: lerp(3.4, q.supremo ? 6.4 : 4.8, rg()) };
      });
      const mancha: VerticeOrganico[] = [];
      const cinzas: VerticeOrganico[] = [];
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12;
        const rr = (q.supremo ? 0.4 : 0.27) * lerp(0.82, 1.24, rg());
        mancha.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr * ESC_Y });
        const rc = rr * lerp(1.24, 1.54, rg());
        cinzas.push({ x: Math.cos(a) * rc, y: Math.sin(a) * rc * ESC_Y });
      }
      return { ...q, disparou: false, fissuras, mancha, cinzas };
    });

    // Fitas espiraladas curvas (rajadas de nevasca azul-gelo e siroco de areia envolvendo o choque)
    const fitasFluxo: FitaEspiralDef[] = [
      { lado: 'nevasca', frente: false, yOff: -0.24, amp: 0.14, larg: 0.12, vel: 3.3, fase: 0.4, subida: 0.46, enrola: 1.0 },
      { lado: 'nevasca', frente: true, yOff: 0.18, amp: 0.16, larg: 0.14, vel: 3.8, fase: 2.1, subida: 0.58, enrola: 1.25 },
      { lado: 'nevasca', frente: true, yOff: -0.02, amp: 0.12, larg: 0.09, vel: 4.4, fase: 4.0, subida: 0.36, enrola: 0.85 },
      { lado: 'siroco', frente: false, yOff: -0.2, amp: 0.14, larg: 0.12, vel: 3.4, fase: 1.2, subida: 0.46, enrola: 1.0 },
      { lado: 'siroco', frente: true, yOff: 0.2, amp: 0.16, larg: 0.14, vel: 4.0, fase: 3.0, subida: 0.58, enrola: 1.25 },
      { lado: 'siroco', frente: true, yOff: 0.0, amp: 0.12, larg: 0.09, vel: 4.6, fase: 4.8, subida: 0.36, enrola: 0.85 }
    ];

    // Flocos e cristais de gelo girando em ESPIRAL verdadeira dentro/sobre a Nevasca (3 tamanhos!)
    const qtdEspGelo = baixa ? 10 : media ? 16 : 24;
    const espiraisGelo: EspiralGelo[] = Array.from({ length: qtdEspGelo }, (_, i) => ({
      fase: (i / qtdEspGelo) * TAU + (rngInit() - 0.5) * 0.25,
      vel: lerp(2.2, 3.8, rngInit()),
      raioOrb: lerp(0.18, 0.62, rngInit()),
      yOff: lerp(-0.34, 0.26, rngInit()),
      tam: i % 4 === 0 ? lerp(7.8, 10.6, rngInit()) : i % 2 === 0 ? lerp(5.0, 7.2, rngInit()) : lerp(3.0, 4.6, rngInit()),
      ehFloco: i % 2 === 0,
      frente: i % 3 !== 0
    }));

    // Ondas de trovão em perspectiva
    const ondasTrovao = [
      { ox: -0.86, oy: 0.14, t0: 0.22, dur: 0.3, rMax: 0.92, aerea: false, cor: C_EL_CL },
      { ox: 0.84, oy: -0.08, t0: 0.285, dur: 0.3, rMax: 0.94, aerea: false, cor: C_EL_CL },
      { ox: -0.42, oy: -0.2, t0: 0.355, dur: 0.28, rMax: 0.88, aerea: false, cor: C_EL_CL },
      { ox: 0.0, oy: 0.06, t0: 0.545, dur: 0.34, rMax: 1.48, aerea: false, cor: C_EL_CL },
      { ox: 0.0, oy: -0.3, t0: 0.575, dur: 0.3, rMax: 1.24, aerea: true, cor: C_NEV_CL }
    ];

    // Poças d'água / gelo derretendo na dissipação
    const pocasDissip = [
      { ox: -0.64, oy: 0.18, rx: 0.34, ry: 0.28, sem: 901 },
      { ox: -0.22, oy: 0.34, rx: 0.28, ry: 0.24, sem: 917 },
      { ox: -0.44, oy: -0.14, rx: 0.26, ry: 0.22, sem: 933 },
      { ox: 0.12, oy: 0.22, rx: 0.24, ry: 0.2, sem: 949 }
    ].map((pc) => {
      const rg = criarRng(pc.sem);
      const pts: VerticeOrganico[] = [];
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10;
        const m = lerp(0.76, 1.22, rg());
        pts.push({ x: Math.cos(a) * pc.rx * m, y: Math.sin(a) * pc.ry * m * ESC_Y });
      }
      return { ...pc, pts };
    });

    // Folhas e poeira em espiral desde o início da Carga
    const folhas: FolhaVento[] = Array.from({ length: baixa ? 8 : 16 }, (_, i) => ({
      x: 0,
      y: 0,
      ang: (i * TAU) / (baixa ? 8 : 16) + rngInit() * 0.4,
      dist: lerp(0.32, 1.08, (i * 0.41) % 1),
      velAng: lerp(2.2, 3.8, (i * 0.37) % 1),
      alt: lerp(4, 34, (i * 0.63) % 1),
      velAlt: lerp(28, 66, (i * 0.53) % 1),
      tam: i % 4 === 0 ? lerp(7.0, 9.8, rngInit()) : lerp(3.6, 6.6, rngInit()),
      rot: i * 1.1,
      vRot: (i % 2 === 0 ? 1 : -1) * lerp(6, 12, (i * 0.29) % 1),
      vida: lerp(0.0, 0.18, (i * 0.47) % 1),
      vidaMax: lerp(0.65, 1.05, (i * 0.59) % 1),
      tipo: i % 3 === 2 ? 'poeira' : 'folha',
      corIdx: i % 3
    }));

    const particulas: ParticulaClima[] = [];
    const lascas: LascaRocha[] = [];
    const fiosVapor: FioVaporChoque[] = [];
    const chuvas: GotaChuvaGelo[] = [];
    const volutas: VolutaDissipacao[] = [];

    let acumVento = 0;
    let acumClima = 0;
    let acumChoque = 0;
    let acumChuva = 0;
    let acumVoluta = 0;
    let emitiuVolutasIniciais = false;

    /* ========================================================================
       Helpers geométricos suaves (Catmull-Rom, recortes em gota, fitas cel,
       nuvens cumulonimbus, ondas espiraladas curvas, raios grossos por cima)
       ======================================================================== */

    const adicionarContornoSuave = (
      ctx: CanvasRenderingContext2D,
      pts: VerticeOrganico[],
      ten = 0.24
    ) => {
      const n = pts.length;
      if (n < 3) return;
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 0; i < n; i++) {
        const p0 = pts[(i - 1 + n) % n];
        const p1 = pts[i];
        const p2 = pts[(i + 1) % n];
        const p3 = pts[(i + 2) % n];
        const t1 = p1.ponta ? 0.06 : ten;
        const t2 = p2.ponta ? 0.06 : ten;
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
      gx: number,
      gy: number,
      rx: number,
      ry: number,
      rotA: number,
      curv = 0.3
    ) => {
      if (rx <= 0.8 || ry <= 0.8) return;
      const ca = Math.cos(rotA);
      const sa = Math.sin(rotA);
      const rot = (lx: number, ly: number): VerticeOrganico => ({
        x: gx + lx * ca - ly * sa,
        y: gy + lx * sa + ly * ca
      });
      adicionarContornoSuave(ctx, [
        { ...rot(0, -ry * 1.16), ponta: true },
        rot(rx * 0.92 + curv * rx, -ry * 0.14),
        rot(rx * 0.58, ry * 0.86),
        rot(-curv * rx * 0.35, ry * 0.95),
        rot(-rx * 0.8 + curv * rx * 0.45, ry * 0.2),
        rot(-rx * 0.54 + curv * rx, -ry * 0.46)
      ]);
    };

    const trazarCurvaAberta = (ctx: CanvasRenderingContext2D, pts: Ponto[], mover: boolean) => {
      if (pts.length < 2) return;
      if (mover) ctx.moveTo(pts[0].x, pts[0].y);
      else ctx.lineTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        ctx.quadraticCurveTo(
          pts[i].x,
          pts[i].y,
          (pts[i].x + pts[i + 1].x) * 0.5,
          (pts[i].y + pts[i + 1].y) * 0.5
        );
      }
      ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    };

    const desenharFitaCel = (
      ctx: CanvasRenderingContext2D,
      pts: Ponto[],
      largMax: number,
      perfil: (f: number) => number,
      tons: { out?: string; corpo: string; claro?: string; fluxo?: string },
      alfa: number,
      ladoRim = 1
    ) => {
      const n = pts.length;
      if (n < 3 || largMax <= 0.6 || alfa <= 0.01) return;

      const montarCamada = (escW: number, offN: number, extraPx: number) => {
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
          const pvF = Math.max(0, perfil(f));
          const w = (largMax * escW * pvF + extraPx * Math.min(1, pvF * 5)) * 0.5;
          const px = pts[i].x + pnx * offN * largMax * pvF * ladoRim;
          const py = pts[i].y + pny * offN * largMax * pvF * ladoRim;
          esq.push({ x: px + pnx * w, y: py + pny * w });
          dir.push({ x: px - pnx * w, y: py - pny * w });
        }
        ctx.beginPath();
        trazarCurvaAberta(ctx, esq, true);
        trazarCurvaAberta(ctx, dir.reverse(), false);
        ctx.closePath();
      };

      ctx.save();
      ctx.globalAlpha *= limitar(alfa, 0, 1);
      if (tons.out) {
        montarCamada(1.0, 0, 2.6);
        ctx.fillStyle = tons.out;
        ctx.fill();
      }
      montarCamada(1.0, 0, 0);
      ctx.fillStyle = tons.corpo;
      ctx.fill();
      if (tons.claro) {
        montarCamada(0.56, -0.18, 0);
        ctx.fillStyle = tons.claro;
        ctx.fill();
      }
      if (tons.fluxo && !baixa) {
        montarCamada(0.24, -0.26, 0);
        ctx.fillStyle = tons.fluxo;
        ctx.fill();
      }
      ctx.restore();
    };

    const desenharFissuraAfilada = (
      ctx: CanvasRenderingContext2D,
      pts: Ponto[],
      largIni: number,
      cor: string
    ) => {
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
        const w = largIni * Math.pow(1 - f, 0.85) * 0.5;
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

    const desenharCumuloTempestade = (
      ctx: CanvasRenderingContext2D,
      px: number,
      py: number,
      raio: number,
      pose: number,
      luzX: number,
      luzY: number,
      flashEl: number,
      alfa: number,
      escura: boolean
    ) => {
      if (raio <= 4 || alfa <= 0.02) return;
      const v = Math.abs(Math.floor(pose)) % 4;
      const lobos: Array<[number, number, number]> =
        v === 0
          ? [
              [-0.72, 0.22, 0.36],
              [-0.14, 0.24, 0.44],
              [0.52, 0.22, 0.38],
              [-0.44, -0.06, 0.46],
              [0.18, -0.08, 0.48],
              [-0.12, -0.38, 0.38],
              [0.44, -0.22, 0.28]
            ]
          : v === 1
            ? [
                [-0.66, 0.24, 0.34],
                [0.02, 0.24, 0.46],
                [0.68, 0.2, 0.34],
                [-0.32, -0.04, 0.46],
                [0.34, -0.08, 0.44],
                [0.08, -0.4, 0.36],
                [-0.48, -0.26, 0.24]
              ]
            : v === 2
              ? [
                  [-0.74, 0.2, 0.32],
                  [-0.18, 0.24, 0.45],
                  [0.44, 0.24, 0.4],
                  [-0.4, -0.08, 0.44],
                  [0.12, -0.1, 0.48],
                  [-0.08, -0.42, 0.34],
                  [0.54, -0.14, 0.26]
                ]
              : [
                  [-0.62, 0.24, 0.36],
                  [0.08, 0.24, 0.44],
                  [0.64, 0.2, 0.32],
                  [-0.24, -0.06, 0.48],
                  [0.36, -0.04, 0.42],
                  [-0.26, -0.38, 0.32],
                  [0.18, -0.34, 0.3]
                ];

      const montar = (sc = 1) => {
        ctx.beginPath();
        for (const [ox, oy, lr] of lobos) {
          ctx.moveTo(ox + lr * sc, oy);
          ctx.arc(ox, oy, lr * sc, 0, TAU);
        }
      };

      const dxL = luzX - px;
      const dyL = Math.max(raio * 0.45, luzY - py);
      const dL = Math.hypot(dxL, dyL) || 1;
      const lx = dxL / dL;
      const ly = dyL / dL;

      ctx.save();
      ctx.translate(px, py);
      ctx.scale(raio * 1.24, raio * 0.78);
      ctx.globalAlpha *= limitar(alfa, 0, 1);

      montar(1.06);
      ctx.fillStyle = C_NUV_OUT;
      ctx.fill();

      ctx.save();
      montar(1.0);
      ctx.fillStyle = escura ? '#131926' : C_NUV_ESC;
      ctx.fill();
      ctx.clip();

      ctx.save();
      ctx.translate(-0.04, -0.16);
      montar(0.95);
      ctx.fillStyle = escura ? '#29344a' : C_NUV_MED;
      ctx.fill();
      ctx.restore();

      if (cfgCel.tonsFumaca >= 3) {
        ctx.save();
        ctx.translate(-0.06, -0.34);
        montar(0.84);
        ctx.fillStyle = escura ? '#475775' : C_NUV_CL;
        ctx.fill();
        ctx.restore();
      }

      if (cfgCel.rimLight) {
        const forca = limitar(0.36 + flashEl * 0.64, 0, 1);
        ctx.save();
        ctx.globalAlpha *= forca;
        montar(1.0);
        ctx.fillStyle = flashEl > 0.32 ? C_EL_NUC : flashEl > 0.12 ? C_EL_CL : C_NUV_RIM;
        ctx.fill();
        ctx.translate(-lx * 0.14, -ly * 0.18);
        montar(0.98);
        ctx.fillStyle = escura ? '#29344a' : C_NUV_MED;
        ctx.fill();
        ctx.translate(-lx * 0.12, -ly * 0.16);
        montar(0.96);
        ctx.fillStyle = escura ? '#131926' : C_NUV_ESC;
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
      ctx.restore();
    };

    /**
     * MASSA CLIMÁTICA ORGÂNICA EM ONDA ESPIRALADA (Nevasca à esquerda | Siroco à direita)
     * Silhueta única contínua em arco crescente + 3 línguas curvas afinadas enrolando para o centro,
     * recortes internos em gota curva e camadas internas de fluxo (ZERO faces retas de caixa!).
     */
    const desenharMassaOndaClimatica = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cyChao: number,
      rEf: number,
      lado: 'nevasca' | 'siroco',
      tSeg: number,
      avanco: number,
      recuo: number,
      alfa: number
    ) => {
      const fAt = avanco * (1 - recuo * 0.72);
      if (fAt <= 0.04 || alfa <= 0.02) return;
      const dir = lado === 'nevasca' ? 1 : -1; // +1 esq -> dir | -1 dir -> esq
      const fase = lado === 'nevasca' ? 0 : 2.35;
      const W = rEf * lerp(0.58, 1.32, fAt);
      const H = rEf * lerp(0.36, 0.88, fAt);

      // Centro do redemoinho da frente climática (à esquerda para nevasca, à direita para siroco)
      const cxM = cx - dir * rEf * lerp(0.84, 0.56, fAt);
      const cyM = cyChao - H * 0.14;

      // Silhueta orgânica em vaga espiralada com 3 línguas recurvadas afinadas e gargantas côncavas
      const montarOnda = (escR: number, shiftX: number, shiftY: number, phaseOff: number): VerticeOrganico[] => {
        const s1 = Math.sin(tSeg * 5.8 + fase + phaseOff);
        const s2 = Math.cos(tSeg * 6.6 + fase * 1.3 + phaseOff);
        const s3 = Math.sin(tSeg * 4.9 + fase * 0.7 + phaseOff);
        const rx = W * 0.56 * escR;
        const ry = H * 0.58 * escR;
        const ox = cxM + shiftX;
        const oy = cyM + shiftY;
        const pt = (lx: number, ly: number, ponta = false): VerticeOrganico => ({
          x: ox + dir * lx * rx,
          y: oy + ly * ry,
          ponta
        });

        return [
          // Cauda externa alongada afinada serpenteando pela borda lateral
          pt(-1.32, 0.14 + 0.08 * s1, true),
          pt(-1.02, -0.26 + 0.06 * s2),
          // Dorso superior curvo em arco contínuo
          pt(-0.56, -0.56 + 0.07 * s3),
          // Língua superior enrolando-se para trás/cima como crista de tempestade!
          pt(-0.18 + 0.08 * s2, -1.04 + 0.08 * s1, true),
          pt(0.02, -0.66 + 0.05 * s3),
          // Garganta côncava antes da crista central
          pt(0.28, -0.58 + 0.06 * s2),
          // CRISTA PRINCIPAL curvando-se alto sobre o choque central!
          pt(0.96 + 0.08 * s1, -1.16 + 0.08 * s2, true),
          pt(0.84, -0.62 + 0.06 * s3),
          // Garganta curva intermediária (quebra qualquer aspecto reto!)
          pt(0.68, -0.34 + 0.05 * s1),
          // Língua média avançando em garra sobre o centro
          pt(1.16 + 0.07 * s2, -0.22 + 0.07 * s3, true),
          pt(0.82, 0.06 + 0.05 * s1),
          // Língua baixa rasante acompanhando o chão em 3/4
          pt(1.12 + 0.06 * s3, 0.42 + 0.06 * s2, true),
          // Barriga inferior redonda e contínua em perspectiva 3/4 (zero face reta!)
          pt(0.66, 0.7 + 0.05 * s1),
          pt(0.14, 0.78 + 0.04 * s2),
          pt(-0.44, 0.68 + 0.05 * s3),
          pt(-0.92, 0.46 + 0.06 * s1)
        ];
      };

      const cOut = lado === 'nevasca' ? C_NEV_OUT : C_SIR_OUT;
      const cEsc = lado === 'nevasca' ? C_NEV_ESC : C_SIR_ESC;
      const cMed = lado === 'nevasca' ? C_NEV_MED : C_SIR_MED;
      const cCl = lado === 'nevasca' ? C_NEV_CL : C_SIR_CL;
      const cNuc = lado === 'nevasca' ? C_NEV_NUC : C_SIR_NUC;

      ctx.save();
      ctx.globalAlpha *= limitar(alfa * 0.9, 0, 1);

      // 1. Contorno cel-shaded fino e curvo
      ctx.fillStyle = cOut;
      ctx.beginPath();
      adicionarContornoSuave(ctx, montarOnda(1.045, 0, 1.4, 0), 0.25);
      ctx.fill();

      // 2. Silhueta única com 2 recortes curvos em gota ('evenodd') + CLIP
      ctx.save();
      ctx.beginPath();
      adicionarContornoSuave(ctx, montarOnda(1.0, 0, 0, 0), 0.25);
      if (!baixa) {
        const qRec = media ? 1 : 2;
        for (let k = 0; k < qRec; k++) {
          const fr = (tSeg * 0.92 + k * 0.5 + fase * 0.2) % 1;
          const vr = Math.sin(fr * Math.PI);
          if (vr > 0.2) {
            const aR = lerp(-0.3, 2.2, fr);
            const rx = cxM + dir * Math.cos(aR) * W * 0.24;
            const ry = cyM + Math.sin(aR) * H * 0.2 - fr * H * 0.14;
            adicionarRecorteGota(
              ctx,
              rx,
              ry,
              rEf * 0.085 * vr * (0.76 + recuo * 0.65),
              rEf * 0.22 * vr * (0.76 + recuo * 0.65),
              dir * (0.65 + fr * 0.9),
              dir * 0.34
            );
          }
        }
      }
      ctx.fillStyle = cEsc;
      ctx.fill('evenodd');
      ctx.clip('evenodd');

      // 3. Faixa média em onda deslocada (assimétrica, nunca caixa escalada!)
      ctx.fillStyle = cMed;
      ctx.beginPath();
      adicionarContornoSuave(ctx, montarOnda(0.86, dir * W * 0.08, -H * 0.07, 1.05), 0.25);
      ctx.fill();

      // 4. Espirais internas claras e linhas de fluxo curvo dando sensação forte de redemoinho!
      const qEsp = baixa ? 2 : 4;
      for (let eIdx = 0; eIdx < qEsp; eIdx++) {
        const ptsE: Ponto[] = [];
        const baseA = (eIdx * Math.PI * 0.55) + tSeg * 2.2 + fase;
        for (let s = 0; s <= 12; s++) {
          const u = s / 12;
          const a = baseA + dir * u * 2.45;
          const radX = W * lerp(0.58, 0.14, Math.pow(u, 0.82));
          const radY = H * lerp(0.46, 0.14, Math.pow(u, 0.82));
          ptsE.push({
            x: cxM + Math.cos(a) * radX + dir * u * W * 0.14,
            y: cyM + Math.sin(a) * radY * 0.85 - Math.pow(u, 1.3) * H * 0.28
          });
        }
        desenharFitaCel(
          ctx,
          ptsE,
          rEf * (eIdx % 2 === 0 ? 0.115 : 0.078),
          (u) => Math.sin(Math.pow(u, 0.68) * Math.PI),
          { corpo: eIdx % 2 === 0 ? cCl : cNuc },
          0.92,
          dir
        );
      }

      // 5. Linhas de rajada varrendo da lateral para as pontas das cristas!
      for (let fIdx = 0; fIdx < (baixa ? 1 : 2); fIdx++) {
        const ptsR: Ponto[] = [];
        for (let s = 0; s <= 10; s++) {
          const u = s / 10;
          const choqueU = Math.pow(limitar((u - 0.48) / 0.52, 0, 1), 1.55);
          ptsR.push({
            x: cxM + dir * lerp(-W * 0.58, W * 0.56, u),
            y:
              cyM +
              lerp(H * (0.28 - fIdx * 0.24), -H * (0.26 + fIdx * 0.34), u) -
              choqueU * H * 0.26 +
              Math.sin(u * 5.2 - tSeg * 9.0 + fIdx * 1.8 + fase) * 6
          });
        }
        desenharFitaCel(
          ctx,
          ptsR,
          rEf * (fIdx === 0 ? 0.09 : 0.068),
          (u) => Math.sin(Math.pow(u, 0.72) * Math.PI),
          { corpo: fIdx === 0 ? cNuc : cCl },
          0.88,
          dir
        );
      }

      ctx.restore();
      ctx.restore();
    };

    /** Fio curvo e translúcido de vapor/poeira de choque (ZERO adesivo opaco!). */
    const desenharFioVaporTransl = (
      ctx: CanvasRenderingContext2D,
      fv: FioVaporChoque,
      fadeFinal: number
    ) => {
      const t = limitar(fv.vida / fv.vidaMax, 0, 1);
      const al =
        (t < 0.16 ? t / 0.16 : Math.pow(Math.max(0, 1 - (t - 0.16) / 0.84), 1.25)) *
        fadeFinal *
        0.54;
      if (al <= 0.02) return;
      const comp = fv.comp * lerp(0.55, 1.25, easeOutCubic(t));
      const larg = fv.larg * (1 - t * 0.42);
      const pts: Ponto[] = [];
      const ca = Math.cos(fv.rot);
      const sa = Math.sin(fv.rot);
      for (let s = 0; s <= 8; s++) {
        const u = s / 8;
        const lx = (u - 0.5) * comp;
        const ly = Math.sin(u * Math.PI * 1.25) * comp * fv.curv;
        pts.push({ x: fv.x + lx * ca - ly * sa, y: fv.y + lx * sa + ly * ca });
      }
      const cor =
        fv.tom === 'choque'
          ? '#dff5ff'
          : fv.tom === 'frio'
            ? C_NEV_CL
            : fv.tom === 'quente'
              ? C_SIR_CL
              : '#9aa8c4';
      const corClaro = fv.tom === 'quente' ? C_SIR_NUC : '#ffffff';
      desenharFitaCel(
        ctx,
        pts,
        larg,
        (u) => Math.sin(u * Math.PI),
        { corpo: cor, claro: corClaro },
        al,
        1
      );
    };

    const desenharVolutaTempestade = (
      ctx: CanvasRenderingContext2D,
      vx: number,
      vy: number,
      tam: number,
      rot: number,
      espelhar: boolean,
      tipo: 'nuvem' | 'vapor',
      alfa: number
    ) => {
      if (tam < 3 || alfa <= 0.02) return;
      const trazar = (s: number) => {
        ctx.beginPath();
        ctx.moveTo(-0.98 * s, 0.3 * s);
        ctx.bezierCurveTo(-0.42 * s, 0.54 * s, 0.44 * s, 0.48 * s, 0.74 * s, 0.04 * s);
        ctx.bezierCurveTo(0.96 * s, -0.32 * s, 0.58 * s, -0.76 * s, 0.1 * s, -0.62 * s);
        ctx.bezierCurveTo(-0.26 * s, -0.52 * s, -0.3 * s, -0.08 * s, 0.0 * s, -0.02 * s);
        ctx.bezierCurveTo(0.16 * s, 0.02 * s, 0.22 * s, -0.2 * s, 0.06 * s, -0.26 * s);
        ctx.bezierCurveTo(0.26 * s, -0.34 * s, 0.48 * s, -0.14 * s, 0.34 * s, 0.08 * s);
        ctx.bezierCurveTo(0.12 * s, 0.28 * s, -0.44 * s, 0.3 * s, -0.98 * s, 0.3 * s);
        ctx.closePath();
      };
      ctx.save();
      ctx.translate(vx, vy);
      ctx.rotate(rot);
      ctx.scale(espelhar ? -1 : 1, 1);
      ctx.globalAlpha *= limitar(alfa, 0, 1);
      ctx.fillStyle = tipo === 'nuvem' ? C_NUV_OUT : C_NEV_OUT;
      trazar(tam * 1.12);
      ctx.fill();
      ctx.fillStyle = tipo === 'nuvem' ? C_NUV_MED : C_NEV_CL;
      trazar(tam);
      ctx.fill();
      if (cfgCel.rimLight) {
        ctx.save();
        ctx.translate(-tam * 0.05, -tam * 0.07);
        ctx.fillStyle = tipo === 'nuvem' ? C_NUV_RIM : C_NEV_NUC;
        trazar(tam * 0.62);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    };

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
          const mag = lerp(0.36, 1.0, rng());
          const jitter = sinal * mag * amp * (0.42 + 0.58 * Math.sin(fMid * Math.PI));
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
        amp *= 0.56;
      }
      return pts;
    };

    const gerarArvoreRaio = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      largBase: number,
      largMeio: number,
      largPonta: number,
      qtdSec: number,
      desloc: number,
      sem: number,
      arco = 0
    ): RamoRaio[] => {
      const dist = Math.max(24, Math.hypot(x2 - x1, y2 - y1));
      const angR = Math.atan2(y2 - y1, x2 - x1);
      const nivTronco = dist > 105 ? 4 : dist > 58 ? 3 : 2;
      const tronco = gerarPolilinhaRaio(x1, y1, x2, y2, nivTronco, desloc, sem, arco);
      const ramos: RamoRaio[] = [{ pts: tronco, largBase, largMeio, largPonta, nivel: 1 }];
      if (tronco.length < 4 || qtdSec <= 0) return ramos;

      const rng = criarRng(sem + 313);
      const qTerc = baixa ? 0 : media ? 1 : 2;
      for (let r = 0; r < qtdSec; r++) {
        const fIdx = lerp(0.14, 0.78, (r + 0.25 + rng() * 0.36) / qtdSec);
        const idx = limitar(Math.round(fIdx * (tronco.length - 1)), 1, tronco.length - 2);
        const p0 = tronco[idx];
        const lado = r % 2 === 0 ? 1 : -1;
        const aSec = angR + lado * lerp(0.38, 0.86, rng());
        const compSec = dist * lerp(0.24, 0.44, rng()) * lerp(1.12, 0.65, fIdx);
        const ptsSec = gerarPolilinhaRaio(
          p0.x,
          p0.y,
          p0.x + Math.cos(aSec) * compSec,
          p0.y + Math.sin(aSec) * compSec,
          2,
          compSec * 0.22,
          sem + r * 53 + 17
        );
        const wNo = fIdx < 0.5 ? lerp(largBase, largMeio, fIdx * 2) : lerp(largMeio, largPonta, (fIdx - 0.5) * 2);
        const wSec = Math.max(5.5, wNo * lerp(0.46, 0.6, rng()));
        ramos.push({ pts: ptsSec, largBase: wSec, largMeio: wSec * 0.52, largPonta: 0.55, nivel: 2 });

        for (let t = 0; t < qTerc; t++) {
          if (ptsSec.length < 4 || (t === 1 && rng() < 0.4)) continue;
          const pt0 = ptsSec[Math.min(ptsSec.length - 2, 1 + t)];
          const ladoT = (r + t) % 2 === 0 ? -1 : 1;
          const aT = aSec + ladoT * lerp(0.34, 0.68, rng());
          const compT = compSec * lerp(0.42, 0.62, rng());
          const ptsT = gerarPolilinhaRaio(
            pt0.x,
            pt0.y,
            pt0.x + Math.cos(aT) * compT,
            pt0.y + Math.sin(aT) * compT,
            2,
            compT * 0.18,
            sem + r * 97 + t * 29
          );
          const wT = Math.max(3.0, wSec * 0.48);
          ramos.push({
            pts: ptsT,
            largBase: wT,
            largMeio: wT * 0.52,
            largPonta: 0.25,
            nivel: 3
          });
        }
      }
      return ramos;
    };

    /** Desenha ramo de relâmpago grosso com contorno violeta escuro forte e núcleo branco gordo (legível POR CIMA de qualquer massa!). */
    const desenharRamoRaio = (
      ctx: CanvasRenderingContext2D,
      ramo: RamoRaio,
      alfa: number,
      erosao = 0
    ) => {
      const { pts, largBase, largMeio, largPonta, nivel } = ramo;
      const er = limitar(erosao, 0, 1);
      if (pts.length < 2 || alfa <= 0.01 || er >= 0.96) return;
      const lim =
        er > 0.25 ? Math.max(2, Math.ceil(pts.length * (1 - (er - 0.25) * 0.5))) : pts.length;
      const sub = pts.slice(0, lim);
      const n = sub.length;
      if (n < 2) return;
      const escW = 1 - er * 0.48;

      const larguraEm = (wB: number, wM: number, wP: number, f: number): number =>
        f < 0.5 ? lerp(wB, wM, f * 2) : lerp(wM, wP, (f - 0.5) * 2);

      const preencher = (wB: number, wM: number, wP: number, cor: string) => {
        if (wB <= 0.2 && wM <= 0.2 && wP <= 0.2) return;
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
          const pulso = 0.88 + 0.2 * Math.sin(f * 11.5 + nivel * 2.1) * (1 - f * 0.25);
          const w = larguraEm(wB, wM, wP, f) * pulso * escW * 0.5;
          esq.push({ x: sub[i].x + pnx * w, y: sub[i].y + pny * w });
          dir.push({ x: sub[i].x - pnx * w, y: sub[i].y - pny * w });
        }
        ctx.beginPath();
        ctx.moveTo(esq[0].x, esq[0].y);
        for (let i = 1; i < n; i++) ctx.lineTo(esq[i].x, esq[i].y);
        if (wP <= 0.9) ctx.lineTo(sub[n - 1].x, sub[n - 1].y);
        for (let i = n - 1; i >= 0; i--) ctx.lineTo(dir[i].x, dir[i].y);
        ctx.closePath();
        ctx.fillStyle = cor;
        ctx.fill();
      };

      ctx.save();
      ctx.globalAlpha *= limitar(alfa, 0, 1);
      if (er < 0.88) {
        const extra = nivel === 1 ? 8.2 : nivel === 2 ? 4.4 : 2.6;
        preencher(largBase + extra, largMeio + extra * 0.88, largPonta + extra * 0.42, C_EL_OUT);
      }
      preencher(largBase, largMeio, largPonta, C_EL_MED);
      preencher(largBase * 0.74, largMeio * 0.74, largPonta * 0.62, C_EL_CL);
      if (nivel === 1 && er < 0.86) {
        preencher(largBase * 0.52, largMeio * 0.52, Math.max(1.8, largPonta * 0.42), C_EL_NUC);
      } else if (nivel === 2 && er < 0.74) {
        preencher(largBase * 0.42, largMeio * 0.38, 0.35, C_EL_NUC);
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

    const desenharAnelPerspectivaSuave = (
      ctx: CanvasRenderingContext2D,
      ax: number,
      ay: number,
      raioAnel: number,
      op: {
        esp: number;
        metade: 'tras' | 'frente';
        corOut?: string;
        corCorpo: string;
        corBrilho?: string;
        alfa: number;
        erosao: number;
        pose: number;
        ey?: number;
      }
    ) => {
      const { esp, metade, corOut, corCorpo, corBrilho, alfa, erosao, pose, ey = ESC_Y } = op;
      const er = limitar(erosao, 0, 1);
      if (raioAnel <= 3 || esp <= 0.4 || alfa <= 0.01 || er >= 0.97) return;

      const aIni = metade === 'tras' ? Math.PI : 0;
      const aFim = metade === 'frente' ? Math.PI : TAU;
      const segsT = baixa ? 22 : 36;

      const desenharArco = (a0: number, a1: number, espB: number, cor: string, offR = 0) => {
        const passos = Math.max(8, Math.round(((a1 - a0) / Math.PI) * segsT));
        const ext: Ponto[] = [];
        const inn: Ponto[] = [];
        for (let i = 0; i <= passos; i++) {
          const f = i / passos;
          const a = lerp(a0, a1, f);
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          const prof = 0.56 + 0.58 * ((sa + 1) * 0.5);
          const ponta = er > 0.06 ? Math.sin(f * Math.PI) : 1;
          const ond = 1 + 0.09 * Math.sin(a * 5 + pose * 0.55);
          const w = espB * prof * (0.14 + 0.86 * ponta) * ond;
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
      ctx.translate(ax, ay);
      ctx.globalAlpha *= limitar(alfa, 0, 1);
      const trechos: Array<[number, number]> = [];
      if (er <= 0.1) {
        trechos.push([aIni, aFim]);
      } else {
        const pedacos = 3;
        const passo = (aFim - aIni) / pedacos;
        const gap = passo * limitar((er - 0.1) * 0.86, 0.06, 0.8);
        const shift = ((pose % 7) - 3) * 0.05;
        for (let k = 0; k < pedacos; k++) {
          const t0 = aIni + k * passo + gap * 0.5 + shift;
          const t1 = aIni + (k + 1) * passo - gap * 0.5 + shift;
          if (t1 - t0 > 0.06) {
            trechos.push([limitar(t0, aIni, aFim), limitar(t1, aIni, aFim)]);
          }
        }
      }
      for (const [t0, t1] of trechos) {
        if (t1 - t0 <= 0.05) continue;
        if (corOut) desenharArco(t0, t1, esp * (1 - er * 0.44) + 3.0, corOut, 0);
        desenharArco(t0, t1, esp * (1 - er * 0.48), corCorpo, 0);
        if (corBrilho) {
          desenharArco(t0, t1, Math.max(1.1, esp * 0.38 * (1 - er * 0.5)), corBrilho, -esp * 0.12);
        }
      }
      ctx.restore();
    };

    const montarPtsFitaFluxo = (
      cx: number,
      cyChao: number,
      rEf: number,
      c: FitaEspiralDef,
      tSeg: number,
      avanco: number,
      recuo: number
    ): Ponto[] => {
      const pts: Ponto[] = [];
      const dir = c.lado === 'nevasca' ? 1 : -1;
      const passos = baixa ? 12 : 18;
      const fIni = recuo * 0.44;
      const fFim = Math.max(fIni + 0.16, avanco);
      for (let i = 0; i <= passos; i++) {
        const u = i / passos;
        const f = lerp(fIni, fFim, u);
        const xNorm = -dir * lerp(1.22, -0.1, Math.pow(f, 0.9));
        const onda =
          Math.sin(f * 5.6 - tSeg * c.vel + c.fase) * c.amp * (0.45 + 0.55 * Math.sin(f * Math.PI));
        const choque = Math.pow(limitar((f - 0.54) / 0.46, 0, 1), 1.55);
        // Curva-se para cima e enrola ligeiramente no ápice!
        const voltaX = -dir * Math.pow(choque, 1.8) * 0.2 * c.enrola;
        pts.push({
          x: cx + (xNorm + voltaX) * rEf,
          y: cyChao + (c.yOff + onda) * rEf * ESC_Y - choque * rEf * c.subida
        });
      }
      return pts;
    };

    const desenharFlocoOuCristal = (
      ctx: CanvasRenderingContext2D,
      gx: number,
      gy: number,
      s: number,
      rot: number,
      ehFloco: boolean,
      alfa: number
    ) => {
      if (s < 1 || alfa <= 0.02) return;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(rot);
      ctx.globalAlpha *= limitar(alfa, 0, 1);
      if (ehFloco) {
        ctx.lineCap = 'round';
        const trazar = () => {
          ctx.beginPath();
          for (let a = 0; a < 3; a++) {
            const ang = (a * Math.PI) / 3;
            const ca = Math.cos(ang);
            const sa = Math.sin(ang);
            ctx.moveTo(-ca * s, -sa * s);
            ctx.lineTo(ca * s, sa * s);
            if (s > 5.2) {
              const d = s * 0.56;
              const b = s * 0.34;
              ctx.moveTo(ca * d, sa * d);
              ctx.lineTo(ca * (d + b * 0.6) - sa * b * 0.65, sa * (d + b * 0.6) + ca * b * 0.65);
              ctx.moveTo(ca * d, sa * d);
              ctx.lineTo(ca * (d + b * 0.6) + sa * b * 0.65, sa * (d + b * 0.6) - ca * b * 0.65);
              ctx.moveTo(-ca * d, -sa * d);
              ctx.lineTo(-ca * (d + b * 0.6) - sa * b * 0.65, -sa * (d + b * 0.6) + ca * b * 0.65);
              ctx.moveTo(-ca * d, -sa * d);
              ctx.lineTo(-ca * (d + b * 0.6) + sa * b * 0.65, -sa * (d + b * 0.6) - ca * b * 0.65);
            }
          }
          ctx.stroke();
        };
        ctx.strokeStyle = C_NEV_OUT;
        ctx.lineWidth = Math.max(3.0, s * 0.44);
        trazar();
        ctx.strokeStyle = C_NEV_CL;
        ctx.lineWidth = Math.max(1.8, s * 0.26);
        trazar();
        ctx.strokeStyle = C_NEV_NUC;
        ctx.lineWidth = Math.max(1.0, s * 0.13);
        trazar();
      } else {
        ctx.fillStyle = C_NEV_OUT;
        ctx.beginPath();
        ctx.moveTo(s * 1.55, 0);
        ctx.lineTo(0, -s * 0.76);
        ctx.lineTo(-s * 1.25, 0);
        ctx.lineTo(0, s * 0.76);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = C_NEV_CL;
        ctx.beginPath();
        ctx.moveTo(s * 1.22, 0);
        ctx.lineTo(0, -s * 0.5);
        ctx.lineTo(-s * 0.92, 0);
        ctx.lineTo(0, s * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = C_NEV_NUC;
        ctx.beginPath();
        ctx.moveTo(s * 0.98, 0);
        ctx.lineTo(0, -s * 0.3);
        ctx.lineTo(-s * 0.32, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    };

    const desenharGeadaEsquerda = (
      ctx: CanvasRenderingContext2D,
      gx: number,
      gy: number,
      rGeada: number,
      prog: number,
      derrete: number,
      alfa: number
    ) => {
      const rr = rGeada * limitar(prog, 0, 1) * (1 - derrete * 0.25);
      if (rr < 5 || alfa <= 0.02 || derrete >= 0.96) return;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.scale(1, ESC_Y);
      const aEf = limitar(alfa * (1 - derrete * 0.72), 0, 1);
      const ptsPlaca: VerticeOrganico[] = [];
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12;
        const mod = 0.76 + 0.26 * Math.sin(i * 2.3 + 0.7);
        ptsPlaca.push({ x: Math.cos(a) * rr * mod, y: Math.sin(a) * rr * mod });
      }
      ctx.fillStyle = C_NEV_ESC;
      ctx.globalAlpha = aEf * 0.54;
      ctx.beginPath();
      adicionarContornoSuave(ctx, ptsPlaca);
      ctx.fill();

      ctx.globalAlpha = aEf;
      ctx.lineCap = 'round';
      const ramos = baixa ? 5 : 8;
      const trazar = () => {
        for (let i = 0; i < ramos; i++) {
          const a = (i * TAU) / ramos + 0.22;
          const comp = rr * (0.76 + 0.26 * Math.sin(i * 1.9));
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          const r0 = comp * derrete * 0.32;
          ctx.beginPath();
          ctx.moveTo(ca * r0, sa * r0);
          ctx.lineTo(ca * comp, sa * comp);
          for (let k = 1; k <= 2; k++) {
            const d = comp * (k * 0.34);
            const b = comp * (0.26 - k * 0.04);
            if (d < r0) continue;
            ctx.moveTo(ca * d, sa * d);
            ctx.lineTo(ca * (d + b * 0.65) - sa * b, sa * (d + b * 0.65) + ca * b);
            ctx.moveTo(ca * d, sa * d);
            ctx.lineTo(ca * (d + b * 0.65) + sa * b, sa * (d + b * 0.65) - ca * b);
          }
          ctx.stroke();
        }
      };
      ctx.strokeStyle = C_NEV_OUT;
      ctx.lineWidth = 4.4;
      trazar();
      ctx.strokeStyle = C_NEV_CL;
      ctx.lineWidth = 2.1;
      trazar();
      ctx.strokeStyle = C_NEV_NUC;
      ctx.lineWidth = 1.0;
      trazar();
      ctx.restore();
    };

    const desenharAreiaDireita = (
      ctx: CanvasRenderingContext2D,
      ax: number,
      ay: number,
      rAreia: number,
      prog: number,
      esfria: number,
      alfa: number
    ) => {
      const rr = rAreia * limitar(prog, 0, 1);
      if (rr < 5 || alfa <= 0.02 || esfria >= 0.96) return;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.scale(1, ESC_Y);
      const aEf = limitar(alfa * (1 - esfria * 0.72), 0, 1);
      const pts: VerticeOrganico[] = [];
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12;
        const mod = 0.78 + 0.24 * Math.cos(i * 2.1 - 0.5);
        pts.push({ x: Math.cos(a) * rr * mod, y: Math.sin(a) * rr * mod });
      }
      ctx.globalAlpha = aEf * 0.56;
      ctx.fillStyle = esfria > 0.5 ? '#592e18' : C_SIR_ESC;
      ctx.beginPath();
      adicionarContornoSuave(ctx, pts);
      ctx.fill();

      ctx.globalAlpha = aEf * 0.85;
      for (let k = 0; k < (baixa ? 3 : 5); k++) {
        const yy = lerp(-rr * 0.56, rr * 0.56, k / (baixa ? 2 : 4));
        const comp = rr * lerp(0.55, 0.95, 1 - Math.abs(yy / rr));
        desenharFitaCel(
          ctx,
          [
            { x: comp * 0.74, y: yy + 5 },
            { x: 0, y: yy - 7 },
            { x: -comp * 0.86, y: yy + 4 }
          ],
          6.0,
          (f) => Math.sin(f * Math.PI),
          { out: C_SIR_OUT, corpo: esfria > 0.6 ? '#874623' : C_SIR_MED, claro: esfria < 0.55 ? C_SIR_CL : undefined },
          0.9,
          1
        );
      }
      ctx.restore();
    };

    const desenharRochaCel = (
      ctx: CanvasRenderingContext2D,
      rx: number,
      ry: number,
      tam: number,
      rot: number,
      pts: Ponto[],
      tomIdx: number,
      ehGelo: boolean,
      rimEl: number,
      alfa: number
    ) => {
      if (tam < 1.2 || alfa <= 0.02) return;
      const trazar = (esc: number) => {
        ctx.beginPath();
        ctx.moveTo(pts[0].x * esc, pts[0].y * esc);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x * esc, pts[i].y * esc);
        ctx.closePath();
      };
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(rot);
      ctx.globalAlpha *= limitar(alfa, 0, 1);
      ctx.fillStyle = ehGelo ? C_NEV_OUT : C_NUV_OUT;
      trazar(tam * 1.18);
      ctx.fill();
      ctx.save();
      trazar(tam);
      ctx.fillStyle = ehGelo ? C_NEV_ESC : C_ROC[0];
      ctx.fill();
      ctx.clip();
      ctx.save();
      ctx.translate(-tam * 0.14, -tam * 0.2);
      trazar(tam * 0.9);
      ctx.fillStyle = ehGelo ? C_NEV_CL : tomIdx === 0 ? C_ROC[1] : C_ROC[2];
      ctx.fill();
      ctx.restore();
      if (rimEl > 0.12 && cfgCel.rimLight) {
        ctx.fillStyle = ehGelo ? C_NEV_NUC : C_EL_CL;
        ctx.globalAlpha *= limitar(rimEl, 0, 1);
        ctx.beginPath();
        ctx.arc(-tam * 0.25, -tam * 0.35, tam * 0.45, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();
    };

    const desenharClaraoImpactoContido = (
      ctx: CanvasRenderingContext2D,
      ix: number,
      iy: number,
      raio: number,
      alfa: number,
      sem: number
    ) => {
      if (raio <= 4 || alfa <= 0.02) return;
      const rg = criarRng(sem);
      const pts: Ponto[] = [];
      for (let i = 0; i < 16; i++) {
        const a = (i * TAU) / 16 + 0.15;
        const rr = i % 2 === 0 ? raio * lerp(0.76, 1.18, rg()) : raio * 0.3;
        pts.push({ x: ix + Math.cos(a) * rr, y: iy + Math.sin(a) * rr * 0.64 });
      }
      const trazar = (sc: number, cor: string) => {
        ctx.fillStyle = cor;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const px = ix + (pts[i].x - ix) * sc;
          const py = iy + (pts[i].y - iy) * sc;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      };
      ctx.save();
      ctx.globalAlpha *= limitar(alfa, 0, 1);
      trazar(1.16, C_EL_OUT);
      trazar(1.0, C_EL_MED);
      trazar(0.74, C_EL_CL);
      trazar(0.48, C_EL_NUC);
      ctx.restore();
    };

    return iniciarLoopCanvas({
      canvas,
      largura: caixa,
      altura: caixa,
      duracaoMs: DURACAO_MS,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt, largura, altura }) => {
        const cx = largura * 0.5;
        const rEf = Math.min(tamanho * 0.56, largura * 0.38, altura * 0.35);
        const cyChao = Math.min(altura - rEf * 0.68, altura * 0.68);
        const yNuvem = Math.max(rEf * 0.52, cyChao - rEf * 1.24);

        const tSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);

        const entNuvem = easeOutCubic(limitar(p / 0.15, 0, 1));
        const aberturaNuv = p < 0.72 ? 0 : easeInOutQuad(limitar((p - 0.72) / 0.26, 0, 1));
        const alfaNuvem = p < 0.92 ? 1 : Math.max(0, 1 - (p - 0.92) / 0.08);
        const fadeFinal = p < 0.94 ? 1 : Math.max(0, 1 - (p - 0.94) / 0.06);

        const avancoFrente = easeOutCubic(limitar((p - 0.1) / 0.2, 0, 1));
        const recuoFrente = p < 0.7 ? 0 : easeInOutQuad(limitar((p - 0.7) / 0.22, 0, 1));
        const alfaFrente =
          p < 0.1
            ? 0
            : p < 0.18
              ? (p - 0.1) / 0.08
              : p < 0.72
                ? 1
                : Math.max(0, 1 - (p - 0.72) / 0.2);

        let flashNuvem = 0;
        let focoFlashX = cx;
        let focoFlashY = yNuvem + rEf * 0.45;
        if (p >= 0.04 && p <= 0.22) {
          const fc = Math.sin(((p - 0.04) / 0.18) * Math.PI);
          const pulsoC = 0.74 + 0.26 * Math.sin(tSeg * 28);
          flashNuvem = Math.max(flashNuvem, fc * pulsoC * 0.96);
          focoFlashX = cx + Math.sin(tSeg * 5) * rEf * 0.35;
        }

        let shake = 0;

        for (let i = 0; i < quedas.length; i++) {
          const q = quedas[i];
          const rx = cx + q.ox * rEf;
          const ry = cyChao + q.oy * rEf * ESC_Y;
          if (p >= q.tQueda && p < q.tQueda + 0.16) {
            const k = 1 - (p - q.tQueda) / 0.16;
            shake += k * (q.supremo ? 10.2 : 4.8) * (baixa ? 0.55 : 1);
            if (k > flashNuvem) {
              flashNuvem = k;
              focoFlashX = cx + q.topOx * rEf;
              focoFlashY = yNuvem + rEf * 0.55;
            }
          }
          if (p >= q.tQueda && !q.disparou) {
            q.disparou = true;
            const rgI = criarRng(q.sem + 701);
            const qLasc = Math.max(4, Math.round((q.supremo ? 16 : 9) * cfgCel.fatorParticulas));
            for (let k = 0; k < qLasc; k++) {
              const a = (k * TAU) / qLasc + (rgI() - 0.5) * 0.42;
              const ehLasca = k % 3 !== 0;
              const v = lerp(ehLasca ? 80 : 48, q.supremo ? 220 : 162, rgI());
              lascas.push({
                x: rx + Math.cos(a) * 12,
                y: ry + Math.sin(a) * 7,
                z: lerp(5, 14, rgI()),
                vx: Math.cos(a) * v,
                vy: Math.sin(a) * v * ESC_Y,
                vz: lerp(145, q.supremo ? 295 : 228, rgI()),
                tam: ehLasca ? lerp(3.4, 6.4, rgI()) : lerp(5.4, 9.2, rgI()),
                rot: rgI() * TAU,
                vRot: (rgI() - 0.5) * 14,
                vida: 0,
                vidaMax: lerp(1.0, 1.65, rgI()),
                assentada: false,
                tomIdx: k % 3,
                ehGelo: q.ox < -0.2 && k % 3 === 0,
                pts: gerarPoliIrregular(rgI, ehLasca)
              });
            }
            const qF = Math.max(5, Math.round((q.supremo ? 20 : 11) * cfgCel.fatorParticulas));
            for (let k = 0; k < qF; k++) {
              const a = rgI() * TAU;
              const v = lerp(115, q.supremo ? 320 : 230, rgI());
              particulas.push({
                x: rx,
                y: ry - 4,
                vx: Math.cos(a) * v,
                vy: Math.sin(a) * v * 0.62 - lerp(30, 78, rgI()),
                tam: lerp(2.8, 5.8, rgI()),
                rot: a,
                vRot: 0,
                vida: 0,
                vidaMax: lerp(0.24, 0.48, rgI()),
                tipo: 'faisca',
                aditivo: true
              });
            }
            // Fios translúcidos de vapor/poeira subindo do impacto (zero adesivo!)
            for (let s = 0; s < (baixa ? 1 : 2); s++) {
              fiosVapor.push({
                x: rx + (rgI() - 0.5) * 20,
                y: ry - 6,
                vx: (rgI() - 0.5) * 32,
                vy: -lerp(30, 62, rgI()),
                comp: rEf * lerp(0.24, 0.42, rgI()),
                larg: lerp(6, 10, rgI()),
                curv: (s % 2 === 0 ? 1 : -1) * lerp(0.22, 0.38, rgI()),
                rot: -Math.PI * 0.5 + (rgI() - 0.5) * 0.6,
                vRot: (rgI() - 0.5) * 0.9,
                vida: 0,
                vidaMax: lerp(0.55, 0.95, rgI()),
                tom: 'cinza',
                frente: q.oy >= 0
              });
            }
          }
        }

        // Folhas e poeira em espiral na Carga (0..0.32)
        if (p < 0.32) {
          acumVento += dt;
          if (acumVento > (baixa ? 0.06 : 0.02)) {
            acumVento = 0;
            folhas.push({
              x: 0,
              y: 0,
              ang: Math.random() * TAU,
              dist: lerp(0.45, 1.16, Math.random()),
              velAng: lerp(2.4, 4.0, Math.random()),
              alt: lerp(2, 18, Math.random()),
              velAlt: lerp(34, 72, Math.random()),
              tam: lerp(3.6, 8.8, Math.random()),
              rot: Math.random() * TAU,
              vRot: (Math.random() - 0.5) * 14,
              vida: 0,
              vidaMax: lerp(0.55, 0.92, Math.random()),
              tipo: Math.random() < 0.62 ? 'folha' : 'poeira',
              corIdx: Math.floor(Math.random() * 3)
            });
          }
        }
        for (let i = folhas.length - 1; i >= 0; i--) {
          const f = folhas[i];
          f.vida += dt;
          if (f.vida >= f.vidaMax) {
            folhas.splice(i, 1);
            continue;
          }
          f.ang += f.velAng * dt;
          f.dist = Math.max(0.14, f.dist - 0.42 * dt);
          f.alt += f.velAlt * dt;
          f.x = cx + Math.cos(f.ang) * f.dist * rEf;
          f.y = cyChao + Math.sin(f.ang) * f.dist * rEf * ESC_Y - f.alt;
          f.rot += f.vRot * dt;
        }

        // Rajadas de areia (Siroco) + cristais extras (Nevasca) + fios curvos translúcidos de vapor no choque!
        if (p >= 0.14 && p <= 0.74) {
          acumClima += dt;
          if (acumClima > (baixa ? 0.042 : 0.012)) {
            acumClima = 0;
            if (Math.random() < 0.46) {
              particulas.push({
                x: cx - rEf * lerp(0.76, 1.24, Math.random()),
                y: cyChao + lerp(-0.6, 0.42, Math.random()) * rEf * ESC_Y - Math.random() * rEf * 0.42,
                vx: lerp(155, 290, Math.random()),
                vy: lerp(-62, 18, Math.random()),
                tam: lerp(4.0, 9.2, Math.random()),
                rot: Math.random() * TAU,
                vRot: (Math.random() - 0.5) * 11,
                vida: 0,
                vidaMax: lerp(0.42, 0.78, Math.random()),
                tipo: Math.random() < 0.45 ? 'floco' : 'cristal',
                aditivo: false
              });
            } else {
              particulas.push({
                x: cx + rEf * lerp(0.72, 1.24, Math.random()),
                y: cyChao + lerp(-0.56, 0.44, Math.random()) * rEf * ESC_Y - Math.random() * rEf * 0.38,
                vx: -lerp(165, 310, Math.random()),
                vy: lerp(-62, 16, Math.random()),
                tam: lerp(3.6, 8.6, Math.random()),
                rot: Math.PI,
                vRot: (Math.random() - 0.5) * 9,
                vida: 0,
                vidaMax: lerp(0.38, 0.74, Math.random()),
                tipo: 'areia',
                aditivo: Math.random() < 0.24
              });
            }
          }

          if (p >= 0.24) {
            acumChoque += dt;
            if (acumChoque > (baixa ? 0.14 : 0.055)) {
              acumChoque = 0;
              const ladoS = Math.random() < 0.5 ? -1 : 1;
              fiosVapor.push({
                x: cx + lerp(-0.18, 0.18, Math.random()) * rEf,
                y: cyChao - lerp(0.14, 0.52, Math.random()) * rEf,
                vx: ladoS * lerp(26, 68, Math.random()),
                vy: -lerp(46, 102, Math.random()),
                comp: rEf * lerp(0.28, 0.54, Math.random()),
                larg: lerp(6.5, 11.5, Math.random()),
                curv: ladoS * lerp(0.24, 0.44, Math.random()),
                rot: -Math.PI * 0.5 + ladoS * lerp(0.15, 0.55, Math.random()),
                vRot: ladoS * lerp(0.6, 1.4, Math.random()),
                vida: 0,
                vidaMax: lerp(0.38, 0.68, Math.random()),
                tom: Math.random() < 0.45 ? 'choque' : Math.random() < 0.5 ? 'frio' : 'quente',
                frente: Math.random() < 0.5
              });
            }
          }
        }

        for (let i = particulas.length - 1; i >= 0; i--) {
          const pt = particulas[i];
          pt.vida += dt;
          if (pt.vida >= pt.vidaMax) {
            particulas.splice(i, 1);
            continue;
          }
          if (pt.tipo !== 'faisca' && Math.abs(pt.x - cx) < rEf * 0.28) {
            pt.vy -= 175 * dt;
            pt.vx *= Math.pow(0.95, dt * 60);
          } else if (pt.tipo === 'faisca') {
            const atr = Math.pow(0.93, dt * 60);
            pt.vx *= atr;
            pt.vy *= atr;
          }
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.rot += pt.vRot * dt;
        }

        for (let i = lascas.length - 1; i >= 0; i--) {
          const rc = lascas[i];
          rc.vida += dt;
          if (rc.vida >= rc.vidaMax) {
            lascas.splice(i, 1);
            continue;
          }
          rc.x += rc.vx * dt;
          rc.y += rc.vy * dt;
          if (!rc.assentada) {
            rc.vz -= 590 * dt;
            rc.z += rc.vz * dt;
            if (rc.z <= 0) {
              rc.z = 0;
              if (Math.abs(rc.vz) > 34) {
                rc.vz = -rc.vz * 0.34;
                rc.vx *= 0.62;
                rc.vy *= 0.62;
                rc.vRot *= 0.55;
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

        for (let i = fiosVapor.length - 1; i >= 0; i--) {
          const fv = fiosVapor[i];
          fv.vida += dt;
          if (fv.vida >= fv.vidaMax) {
            fiosVapor.splice(i, 1);
            continue;
          }
          const atr = Math.pow(0.95, dt * 60);
          fv.vx *= atr;
          fv.vy *= atr;
          fv.x += fv.vx * dt;
          fv.y += fv.vy * dt;
          fv.rot += fv.vRot * dt;
        }

        // ATO 3 (Dissipação rica): volutas nas nuvens abrindo + fios translúcidos de vapor no chão + chuva de gelo!
        if (p >= 0.7 && !emitiuVolutasIniciais) {
          emitiuVolutasIniciais = true;
          const qV = baixa ? 4 : media ? 6 : 8;
          for (let k = 0; k < qV; k++) {
            const lado = k % 2 === 0 ? -1 : 1;
            volutas.push({
              x: cx + lado * rEf * lerp(0.16, 0.82, Math.random()),
              y: yNuvem + lerp(-0.08, 0.16, Math.random()) * rEf,
              vx: lado * lerp(36, 78, Math.random()),
              vy: -lerp(12, 34, Math.random()),
              tamIni: rEf * lerp(0.14, 0.22, Math.random()),
              tamFim: rEf * lerp(0.24, 0.36, Math.random()),
              rot: lado * lerp(0.15, 0.6, Math.random()),
              vRot: lado * lerp(0.45, 1.0, Math.random()),
              espelhar: lado < 0,
              vida: 0,
              vidaMax: lerp(0.58, 0.92, Math.random()),
              tipo: 'nuvem',
              frente: k % 3 !== 0
            });
          }
        }
        if (p >= 0.66 && p <= 0.95) {
          acumVoluta += dt;
          if (acumVoluta > (baixa ? 0.18 : 0.072)) {
            acumVoluta = 0;
            const ehVaporChao = Math.random() < 0.6;
            const lado = Math.random() < 0.5 ? -1 : 1;
            if (ehVaporChao) {
              const qAlvo = quedas[Math.floor(Math.random() * quedas.length)];
              fiosVapor.push({
                x: cx + qAlvo.ox * rEf + (Math.random() - 0.5) * 24,
                y: cyChao + qAlvo.oy * rEf * ESC_Y - 6,
                vx: lerp(-18, 18, Math.random()),
                vy: -lerp(32, 64, Math.random()),
                comp: rEf * lerp(0.26, 0.46, Math.random()),
                larg: lerp(6.0, 10.5, Math.random()),
                curv: lado * lerp(0.22, 0.38, Math.random()),
                rot: -Math.PI * 0.5 + (Math.random() - 0.5) * 0.4,
                vRot: lado * lerp(0.4, 0.9, Math.random()),
                vida: 0,
                vidaMax: lerp(0.52, 0.88, Math.random()),
                tom: Math.random() < 0.55 ? 'frio' : 'cinza',
                frente: true
              });
            } else {
              volutas.push({
                x: cx + lado * lerp(0.24, 0.94, Math.random()) * rEf,
                y: yNuvem + lerp(-0.06, 0.14, Math.random()) * rEf,
                vx: lado * lerp(32, 68, Math.random()),
                vy: -lerp(10, 26, Math.random()),
                tamIni: rEf * lerp(0.13, 0.2, Math.random()),
                tamFim: rEf * lerp(0.24, 0.34, Math.random()),
                rot: (Math.random() - 0.5) * 0.8,
                vRot: lado * lerp(0.4, 0.95, Math.random()),
                espelhar: lado < 0,
                vida: 0,
                vidaMax: lerp(0.5, 0.84, Math.random()),
                tipo: 'nuvem',
                frente: Math.random() < 0.6
              });
            }
          }

          acumChuva += dt;
          if (acumChuva > (baixa ? 0.055 : 0.017)) {
            acumChuva = 0;
            const gx = cx + lerp(-0.98, 0.92, Math.random()) * rEf;
            const yAlvo = cyChao + lerp(-0.42, 0.48, Math.random()) * rEf * ESC_Y;
            chuvas.push({
              x: gx - lerp(14, 28, Math.random()),
              y: yNuvem + lerp(0.1, 0.26, Math.random()) * rEf,
              yChao: yAlvo,
              vx: lerp(28, 54, Math.random()),
              vy: lerp(285, 420, Math.random()),
              comp: lerp(12, 22, Math.random()),
              tam: lerp(2.2, 3.8, Math.random()),
              ativa: true,
              splashVida: 0,
              splashMax: lerp(0.22, 0.36, Math.random())
            });
          }
        }

        for (let i = volutas.length - 1; i >= 0; i--) {
          const v = volutas[i];
          v.vida += dt;
          if (v.vida >= v.vidaMax) {
            volutas.splice(i, 1);
            continue;
          }
          v.x += v.vx * dt;
          v.y += v.vy * dt;
          v.rot += v.vRot * dt;
        }
        for (let i = chuvas.length - 1; i >= 0; i--) {
          const g = chuvas[i];
          if (g.ativa) {
            g.x += g.vx * dt;
            g.y += g.vy * dt;
            if (g.y >= g.yChao) {
              g.y = g.yChao;
              g.ativa = false;
            }
          } else {
            g.splashVida += dt;
            if (g.splashVida >= g.splashMax) chuvas.splice(i, 1);
          }
        }

        const sx = shake > 0 ? Math.sin(tempoMs * 0.17) * shake : 0;
        const sy = shake > 0 ? Math.cos(tempoMs * 0.21) * shake * 0.82 : 0;

        const posCumulo = (c: CumuloDef) => ({
          x: cx + c.ox * rEf + Math.sin(tSeg * c.velDrift + c.fase) * rEf * 0.05 + c.dirAbertura * aberturaNuv * rEf * 0.44,
          y: yNuvem + c.oy * rEf - aberturaNuv * rEf * 0.08,
          r: c.raio * rEf * entNuvem * (1 - aberturaNuv * 0.3)
        });

        ctx.save();
        ctx.translate(sx, sy);

        executarPipelineCel(ctx, {
          // ===================================================================
          // CAMADA 1: Sombra densa no chão + geada/areia/poças + 5 marcas de
          //           fulguração/cinzas + vento em espiral + anéis traseiros +
          //           nuvens traseiras + clarões intra-nuvem + fitas traseiras
          // ===================================================================
          fundoEscuro: () => {
            const aSombra = entNuvem * (1 - aberturaNuv * 0.72) * 0.86 * fadeFinal;
            if (aSombra > 0.02) {
              desenharSpriteFumaca(ctx, cx, cyChao + 4, rEf * 1.48, rEf * ESC_Y * 1.44, '#070a14', aSombra);
              desenharSpriteFumaca(ctx, cx, cyChao + 2, rEf * 1.04, rEf * ESC_Y * 1.02, '#04060d', aSombra * 0.78);
            }

            if (p >= 0.14) {
              const progSolo = easeOutCubic(limitar((p - 0.14) / 0.24, 0, 1));
              const esfriaSolo = p < 0.72 ? 0 : limitar((p - 0.72) / 0.28, 0, 1);
              desenharGeadaEsquerda(ctx, cx - rEf * 0.56, cyChao + rEf * 0.04, rEf * 0.78, progSolo, esfriaSolo, 0.94 * fadeFinal);
              desenharAreiaDireita(ctx, cx + rEf * 0.56, cyChao + rEf * 0.05, rEf * 0.78, progSolo, esfriaSolo, 0.94 * fadeFinal);
            }

            if (p >= 0.68) {
              const pPoca = easeOutCubic(limitar((p - 0.68) / 0.18, 0, 1));
              const aPoca = pPoca * fadeFinal * 0.88;
              for (const pc of pocasDissip) {
                const px = cx + pc.ox * rEf;
                const py = cyChao + pc.oy * rEf * ESC_Y;
                ctx.save();
                ctx.translate(px, py);
                ctx.globalAlpha = aPoca;
                ctx.fillStyle = C_NEV_OUT;
                ctx.beginPath();
                adicionarContornoSuave(ctx, pc.pts.map((pt) => ({ x: pt.x * rEf * 1.06 * pPoca, y: pt.y * rEf * 1.06 * pPoca })));
                ctx.fill();
                ctx.fillStyle = '#1b5085';
                ctx.beginPath();
                adicionarContornoSuave(ctx, pc.pts.map((pt) => ({ x: pt.x * rEf * pPoca, y: pt.y * rEf * pPoca })));
                ctx.fill();
                ctx.fillStyle = C_NEV_CL;
                ctx.globalAlpha = aPoca * 0.68;
                ctx.beginPath();
                ctx.ellipse(-pc.rx * rEf * 0.2, -pc.ry * rEf * ESC_Y * 0.18, pc.rx * rEf * 0.42 * pPoca, pc.ry * rEf * ESC_Y * 0.26 * pPoca, -0.2, 0, TAU);
                ctx.fill();
                ctx.restore();
              }
            }

            for (const q of quedas) {
              if (p < q.tQueda) continue;
              const pd = limitar((p - q.tQueda) / (1 - q.tQueda), 0, 1);
              const expM = easeOutCubic(limitar(pd / 0.14, 0, 1));
              const calor = pd < 0.24 ? 1 : Math.max(0.16, 1 - (pd - 0.24) / 0.76);
              ctx.save();
              ctx.translate(cx + q.ox * rEf, cyChao + q.oy * rEf * ESC_Y);
              ctx.globalAlpha = fadeFinal * (pd < 0.08 ? pd / 0.08 : 1 - Math.pow(pd, 2.2) * 0.34);
              ctx.fillStyle = '#1d1c26';
              ctx.beginPath();
              adicionarContornoSuave(ctx, q.cinzas.map((pt) => ({ x: pt.x * rEf * expM, y: pt.y * rEf * expM })));
              ctx.fill();
              ctx.fillStyle = '#090812';
              ctx.beginPath();
              adicionarContornoSuave(ctx, q.mancha.map((pt) => ({ x: pt.x * rEf * expM, y: pt.y * rEf * expM })));
              ctx.fill();
              for (const f of q.fissuras) {
                const ptsF = f.pts.map((pt) => ({ x: pt.x * rEf * expM, y: pt.y * rEf * expM }));
                desenharFissuraAfilada(ctx, ptsF, f.larg + 2.2, C_EL_OUT);
                desenharFissuraAfilada(ctx, ptsF, f.larg * lerp(0.62, 0.94, calor), calor > 0.42 ? C_EL_MED : calor > 0.24 ? '#6e4999' : '#4a4e61');
                if (calor > 0.22) {
                  desenharFissuraAfilada(ctx, ptsF.slice(0, Math.max(2, ptsF.length - 1)), f.larg * 0.48 * calor, calor > 0.65 ? C_EL_NUC : calor > 0.38 ? C_EL_CL : '#b894e8');
                }
              }
              ctx.restore();
            }

            if (p < 0.34) {
              const aV = p < 0.06 ? p / 0.06 : p < 0.22 ? 1 : Math.max(0, 1 - (p - 0.22) / 0.12);
              const qEsp = baixa ? 3 : 5;
              for (let k = 0; k < qEsp; k++) {
                const aBase = (k * TAU) / qEsp + tSeg * 3.1;
                const ptsW: Ponto[] = [];
                for (let s = 0; s <= 14; s++) {
                  const u = s / 14;
                  const a = aBase + u * 2.25;
                  const d = rEf * lerp(1.16, 0.24, Math.pow(u, 0.85));
                  ptsW.push({
                    x: cx + Math.cos(a) * d,
                    y: cyChao + Math.sin(a) * d * ESC_Y - Math.pow(u, 1.35) * rEf * 0.26
                  });
                }
                desenharFitaCel(ctx, ptsW, lerp(6.5, 10.5, (k * 0.43) % 1), (f) => Math.sin(f * Math.PI), { out: C_NUV_OUT, corpo: k % 2 === 0 ? C_NUV_CL : '#7f93b8', claro: C_NUV_RIM }, aV * 0.86, 1);
              }
            }

            for (const rc of lascas) {
              const t = limitar(rc.vida / rc.vidaMax, 0, 1);
              const al = (t < 0.78 ? 1 : 1 - (t - 0.78) / 0.22) * fadeFinal;
              const altF = limitar(1 - rc.z / 170, 0.35, 1);
              ctx.save();
              ctx.globalAlpha = al * lerp(0.24, 0.48, altF);
              ctx.fillStyle = '#090b14';
              ctx.beginPath();
              ctx.ellipse(rc.x, rc.y + 3, rc.tam * altF * 1.05, rc.tam * altF * 0.48, 0, 0, TAU);
              ctx.fill();
              ctx.restore();
            }

            for (let i = 0; i < quedas.length; i++) {
              const q = quedas[i];
              if (p < q.tQueda) continue;
              const durA = q.supremo ? 0.36 : 0.3;
              const pr = (p - q.tQueda) / durA;
              if (pr >= 1) continue;
              desenharAnelPerspectivaSuave(ctx, cx + q.ox * rEf, cyChao + q.oy * rEf * ESC_Y, rEf * lerp(0.16, q.supremo ? 1.24 : 0.74, easeOutCubic(pr)), {
                esp: lerp(q.supremo ? 13 : 9.5, 2.0, pr),
                metade: 'tras',
                corOut: pr < 0.55 ? C_EL_OUT : undefined,
                corCorpo: C_EL_MED,
                corBrilho: C_EL_CL,
                alfa: Math.max(0, 1 - pr * 0.86) * fadeFinal,
                erosao: Math.max(0, (pr - 0.28) / 0.72),
                pose: flip.quadro + i
              });
            }
            for (let w = 0; w < ondasTrovao.length; w++) {
              const ow = ondasTrovao[w];
              if (p < ow.t0 || p > ow.t0 + ow.dur) continue;
              const pw = (p - ow.t0) / ow.dur;
              desenharAnelPerspectivaSuave(ctx, cx + ow.ox * rEf, (ow.aerea ? yNuvem + rEf * 0.4 : cyChao) + ow.oy * rEf * ESC_Y, rEf * lerp(0.2, ow.rMax, easeOutCubic(pw)), {
                esp: lerp(11.5, 2.2, pw),
                metade: 'tras',
                corOut: pw < 0.5 ? C_NUV_OUT : undefined,
                corCorpo: ow.cor,
                corBrilho: C_EL_NUC,
                alfa: Math.max(0, 1 - pw * 0.86) * 0.84 * fadeFinal,
                erosao: Math.max(0, (pw - 0.24) / 0.76),
                pose: flip.quadro + w * 3
              });
            }

            for (const c of cumulos) {
              if (c.camada !== 'tras') continue;
              const ps = posCumulo(c);
              desenharCumuloTempestade(ctx, ps.x, ps.y, ps.r, c.pose, focoFlashX, focoFlashY, flashNuvem, 0.96 * alfaNuvem, true);
            }

            if ((p >= 0.04 && p <= 0.24) || flashNuvem > 0.22) {
              const aIntra = p < 0.24 ? Math.max(0.58, flashNuvem) : flashNuvem * 0.84;
              const qInt = baixa ? 1 : 3;
              for (let k = 0; k < qInt; k++) {
                const arvoreI = gerarArvoreRaio(
                  cx + (k === 0 ? -0.82 : k === 1 ? -0.18 : 0.2) * rEf,
                  yNuvem + (k === 1 ? -0.04 : 0.05) * rEf,
                  cx + (k === 0 ? -0.05 : k === 1 ? 0.56 : 0.88) * rEf,
                  yNuvem + (k === 0 ? 0.1 : 0.02) * rEf,
                  k === 1 ? 10.5 : 8.5,
                  k === 1 ? 6.5 : 5.2,
                  2.4,
                  baixa ? 1 : 3,
                  18,
                  flip.quadro * 31 + k * 79 + 11
                );
                desenharArvoreRaio(ctx, arvoreI, aIntra, 0);
              }
            }

            if (alfaFrente > 0.02) {
              for (const c of fitasFluxo) {
                if (c.frente) continue;
                const pts = montarPtsFitaFluxo(cx, cyChao, rEf, c, tSeg, avancoFrente, recuoFrente);
                const tons =
                  c.lado === 'nevasca'
                    ? { out: C_NEV_OUT, corpo: C_NEV_MED, claro: C_NEV_CL, fluxo: C_NEV_NUC }
                    : { out: C_SIR_OUT, corpo: C_SIR_ESC, claro: C_SIR_MED, fluxo: C_SIR_CL };
                desenharFitaCel(ctx, pts, rEf * c.larg * (1 - recuoFrente * 0.45), (f) => Math.sin(Math.pow(f, 0.72) * Math.PI), tons, alfaFrente * 0.88, c.lado === 'nevasca' ? -1 : 1);
              }
            }
            for (const fv of fiosVapor) {
              if (!fv.frente) desenharFioVaporTransl(ctx, fv, fadeFinal);
            }
            for (const v of volutas) {
              if (v.frente) continue;
              const t = limitar(v.vida / v.vidaMax, 0, 1);
              const al = (t < 0.16 ? t / 0.16 : Math.pow(1 - (t - 0.16) / 0.84, 1.15)) * fadeFinal;
              desenharVolutaTempestade(ctx, v.x, v.y, lerp(v.tamIni, v.tamFim, easeOutCubic(t)), v.rot, v.espelhar, v.tipo, al * 0.86);
            }
          },

          // ===================================================================
          // CAMADA 2a: MASSAS ORGÂNICAS CURVAS (Nevasca × Siroco) + FLOCOS EM
          //            ESPIRAL + RAJADAS DE AREIA + LASCAS + CHUVA DE GELO
          // ===================================================================
          corpoCel: () => {
            if (alfaFrente > 0.02) {
              desenharMassaOndaClimatica(ctx, cx, cyChao, rEf, 'nevasca', tSeg, avancoFrente, recuoFrente, alfaFrente);
              desenharMassaOndaClimatica(ctx, cx, cyChao, rEf, 'siroco', tSeg, avancoFrente, recuoFrente, alfaFrente);

              // Flocos/cristais em órbita espiral traseira na Nevasca
              const cxNev = cx - rEf * 0.56;
              const cyNev = cyChao - rEf * 0.18;
              for (const eg of espiraisGelo) {
                if (eg.frente) continue;
                const ang = eg.fase + tSeg * eg.vel;
                const rad = rEf * eg.raioOrb * (0.7 + 0.3 * Math.sin(tSeg * 1.8 + eg.fase));
                const gx = cxNev + Math.cos(ang) * rad;
                const gy = cyNev + Math.sin(ang) * rad * 0.62 + eg.yOff * rEf * 0.4;
                desenharFlocoOuCristal(ctx, gx, gy, eg.tam, ang * 1.4, eg.ehFloco, alfaFrente * 0.9);
              }
            }

            // Lascas de rocha/gelo irregulares ordenadas em Y
            const lascasOrd = [...lascas].sort((a, b) => a.y - b.y);
            for (const rc of lascasOrd) {
              const t = limitar(rc.vida / rc.vidaMax, 0, 1);
              const al = (t < 0.78 ? 1 : 1 - (t - 0.78) / 0.22) * fadeFinal;
              desenharRochaCel(ctx, rc.x, rc.y - rc.z, rc.tam * (rc.assentada ? 1 : 1 - t * 0.14), rc.rot, rc.pts, rc.tomIdx, rc.ehGelo, flashNuvem, al);
            }

            // Folhas e poeira em espiral da Carga
            for (const f of folhas) {
              const t = limitar(f.vida / f.vidaMax, 0, 1);
              const al = (t < 0.14 ? t / 0.14 : 1 - (t - 0.14) / 0.86) * fadeFinal;
              ctx.save();
              ctx.translate(f.x, f.y);
              ctx.rotate(f.rot);
              ctx.globalAlpha = al;
              if (f.tipo === 'folha') {
                const s = f.tam;
                ctx.fillStyle = C_NUV_OUT;
                ctx.beginPath();
                ctx.moveTo(s * 1.48, 0);
                ctx.quadraticCurveTo(0, -s * 0.9, -s * 1.28, 0);
                ctx.quadraticCurveTo(0, s * 0.9, s * 1.48, 0);
                ctx.fill();
                ctx.fillStyle = C_FOLHAS[f.corIdx];
                ctx.beginPath();
                ctx.moveTo(s * 1.16, 0);
                ctx.quadraticCurveTo(0, -s * 0.6, -s * 0.96, 0);
                ctx.quadraticCurveTo(0, s * 0.6, s * 1.16, 0);
                ctx.fill();
              } else {
                ctx.fillStyle = C_NUV_OUT;
                ctx.beginPath();
                ctx.ellipse(0, 0, f.tam * 1.24, f.tam * 0.68, 0, 0, TAU);
                ctx.fill();
                ctx.fillStyle = C_NUV_CL;
                ctx.beginPath();
                ctx.ellipse(-f.tam * 0.1, -f.tam * 0.1, f.tam * 0.95, f.tam * 0.48, 0, 0, TAU);
                ctx.fill();
              }
              ctx.restore();
            }

            // Partículas opacas: flocos, cristais e rajadas de areia
            for (const pt of particulas) {
              if (pt.aditivo) continue;
              const t = limitar(pt.vida / pt.vidaMax, 0, 1);
              const al = (t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88) * fadeFinal;
              const s = pt.tam * (1 - t * 0.36);
              if (s < 0.9 || al <= 0.02) continue;
              if (pt.tipo === 'floco' || pt.tipo === 'cristal') {
                desenharFlocoOuCristal(ctx, pt.x, pt.y, s, pt.rot, pt.tipo === 'floco', al);
              } else {
                ctx.save();
                ctx.translate(pt.x, pt.y);
                ctx.rotate(Math.atan2(pt.vy, pt.vx));
                ctx.globalAlpha = al;
                ctx.fillStyle = C_SIR_OUT;
                ctx.beginPath();
                ctx.moveTo(s * 1.7, 0);
                ctx.lineTo(-s * 0.3, -s * 0.64);
                ctx.lineTo(-s * 1.4, 0);
                ctx.lineTo(-s * 0.3, s * 0.64);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = C_SIR_MED;
                ctx.beginPath();
                ctx.moveTo(s * 1.32, 0);
                ctx.lineTo(-s * 0.2, -s * 0.4);
                ctx.lineTo(-s * 1.0, 0);
                ctx.lineTo(-s * 0.2, s * 0.4);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = C_SIR_CL;
                ctx.beginPath();
                ctx.ellipse(s * 0.26, 0, s * 0.54, s * 0.22, 0, 0, TAU);
                ctx.fill();
                ctx.restore();
              }
            }

            // Chuva de gelo derretendo + respingos elípticos no chão
            for (const g of chuvas) {
              ctx.save();
              ctx.globalAlpha = fadeFinal * 0.92;
              if (g.ativa) {
                const angG = Math.atan2(g.vy, g.vx);
                const tx = g.x - Math.cos(angG) * g.comp;
                const ty = g.y - Math.sin(angG) * g.comp;
                ctx.lineCap = 'round';
                ctx.strokeStyle = C_NEV_OUT;
                ctx.lineWidth = g.tam + 2.0;
                ctx.beginPath();
                ctx.moveTo(tx, ty);
                ctx.lineTo(g.x, g.y);
                ctx.stroke();
                ctx.strokeStyle = C_NEV_CL;
                ctx.lineWidth = g.tam;
                ctx.stroke();
                ctx.strokeStyle = C_NEV_NUC;
                ctx.lineWidth = g.tam * 0.46;
                ctx.stroke();
              } else {
                const ts = limitar(g.splashVida / g.splashMax, 0, 1);
                const rSp = lerp(3.2, 15.0, easeOutCubic(ts));
                ctx.globalAlpha *= 1 - ts;
                ctx.strokeStyle = C_NEV_OUT;
                ctx.lineWidth = lerp(3.4, 1.0, ts);
                ctx.beginPath();
                ctx.ellipse(g.x, g.yChao, rSp, rSp * ESC_Y, 0, 0, TAU);
                ctx.stroke();
                ctx.strokeStyle = C_NEV_NUC;
                ctx.lineWidth = lerp(1.8, 0.6, ts);
                ctx.stroke();
              }
              ctx.restore();
            }
          },

          // ===================================================================
          // CAMADA 2b: OCLUSÃO FRONTAL — fitas frontais + flocos frontais +
          //            vapor translúcido + nuvens frontais + OS 5 RELÂMPAGOS
          //            GROSSOS POR CIMA DAS MASSAS (nascendo da base das nuvens!)
          //            + impactos e ondas de trovão frontais
          // ===================================================================
          oclusaoFrontal: () => {
            if (alfaFrente > 0.02) {
              for (const c of fitasFluxo) {
                if (!c.frente) continue;
                const pts = montarPtsFitaFluxo(cx, cyChao, rEf, c, tSeg, avancoFrente, recuoFrente);
                const tons =
                  c.lado === 'nevasca'
                    ? { out: C_NEV_OUT, corpo: C_NEV_MED, claro: C_NEV_CL, fluxo: C_NEV_NUC }
                    : { out: C_SIR_OUT, corpo: C_SIR_MED, claro: C_SIR_CL, fluxo: C_SIR_NUC };
                desenharFitaCel(ctx, pts, rEf * c.larg * (1 - recuoFrente * 0.45), (f) => Math.sin(Math.pow(f, 0.72) * Math.PI), tons, alfaFrente * 0.94, c.lado === 'nevasca' ? 1 : -1);
              }

              const cxNev = cx - rEf * 0.56;
              const cyNev = cyChao - rEf * 0.18;
              for (const eg of espiraisGelo) {
                if (!eg.frente) continue;
                const ang = eg.fase + tSeg * eg.vel;
                const rad = rEf * eg.raioOrb * (0.72 + 0.28 * Math.cos(tSeg * 2.1 + eg.fase));
                const gx = cxNev + Math.cos(ang) * rad;
                const gy = cyNev + Math.sin(ang) * rad * 0.64 + eg.yOff * rEf * 0.4;
                desenharFlocoOuCristal(ctx, gx, gy, eg.tam, ang * 1.6, eg.ehFloco, alfaFrente);
              }
            }

            // Fios curvos translúcidos de vapor/poeira (sem adesivos!)
            for (const fv of fiosVapor) {
              if (fv.frente) desenharFioVaporTransl(ctx, fv, fadeFinal);
            }

            // Camada FRONTAL do dossel de nuvens
            for (const c of cumulos) {
              if (c.camada !== 'frente') continue;
              const ps = posCumulo(c);
              desenharCumuloTempestade(ctx, ps.x, ps.y, ps.r, c.pose, focoFlashX, focoFlashY, flashNuvem, 0.98 * alfaNuvem, false);
            }

            // OS 5 RELÂMPAGOS GROSSOS POR CIMA DAS MASSAS (nascendo da base das nuvens!)
            for (let i = 0; i < quedas.length; i++) {
              const q = quedas[i];
              const topX = cx + q.topOx * rEf;
              const topY = yNuvem + q.topOy * rEf;
              const rx = cx + q.ox * rEf;
              const ry = cyChao + q.oy * rEf * ESC_Y;

              if (p >= q.tAviso && p < q.tQueda) {
                const pa = (p - q.tAviso) / (q.tQueda - q.tAviso);
                const avP = easeOutCubic(pa);
                const ptsPre = gerarPolilinhaRaio(topX, topY, lerp(topX, rx, avP), lerp(topY, ry, avP), 3, 15, flip.quadro * 19 + q.sem);
                desenharRamoRaio(ctx, { pts: ptsPre, largBase: q.supremo ? 8.2 : 6.0, largMeio: 4.0, largPonta: 1.2, nivel: 2 }, pa * 0.94, 0);
                continue;
              }

              if (p < q.tQueda) continue;
              const pr = (p - q.tQueda) / q.dur;
              if (pr >= 1) continue;

              const flicker = pr > 0.25 && pr < 0.78 ? 0.88 + 0.12 * Math.sin(pr * Math.PI * 6) : 1;
              const fadeR = pr < 0.06 ? pr / 0.06 : pr < 0.76 ? flicker : Math.max(0, 1 - (pr - 0.76) / 0.24);
              const erR = pr < 0.72 ? 0 : (pr - 0.72) / 0.28;
              const sem = flip.quadro * 29 + q.sem;

              // Tronco bem grosso (min. ~15-17 px no meio nos 4 primeiros, ~23 px no 5º supremo!)
              const escPr = pr < 0.65 ? lerp(1.0, 0.88, pr / 0.65) : lerp(0.88, 0.56, (pr - 0.65) / 0.35);
              const largBase = (q.supremo ? 34 : 25) * escPr;
              const largMeio = (q.supremo ? 23 : 16.5) * escPr;
              const largPonta = (q.supremo ? 11 : 8.2) * escPr;

              // Nó elétrico brilhante na base da nuvem de onde o raio emerge!
              ctx.save();
              ctx.globalAlpha = fadeR * 0.94;
              ctx.fillStyle = C_EL_OUT;
              ctx.beginPath();
              ctx.ellipse(topX, topY, largBase * 0.82, largBase * 0.42, 0, 0, TAU);
              ctx.fill();
              ctx.fillStyle = C_EL_CL;
              ctx.beginPath();
              ctx.ellipse(topX, topY, largBase * 0.62, largBase * 0.3, 0, 0, TAU);
              ctx.fill();
              ctx.fillStyle = C_EL_NUC;
              ctx.beginPath();
              ctx.ellipse(topX, topY, largBase * 0.38, largBase * 0.18, 0, 0, TAU);
              ctx.fill();
              ctx.restore();

              const arvore = gerarArvoreRaio(
                topX,
                topY,
                rx,
                ry,
                largBase,
                largMeio,
                largPonta,
                baixa ? 3 : q.supremo ? 6 : 4,
                q.supremo ? 28 : 22,
                sem,
                (i % 2 === 0 ? 1 : -1) * 14
              );
              desenharArvoreRaio(ctx, arvore, fadeR, erR);

              // Raio Supremo (5º): 2 arcos laterais entrelaçados + descargas rasteiras no chão
              if (q.supremo && !baixa) {
                for (let s = 0; s < 2; s++) {
                  const lado = s === 0 ? -1 : 1;
                  const ptsL = gerarPolilinhaRaio(topX + lado * 26, topY + 2, rx + lado * 16, ry - 2, 3, 22, sem + 47 + s * 61, lado * 28);
                  desenharRamoRaio(ctx, { pts: ptsL, largBase: largBase * 0.42, largMeio: largMeio * 0.4, largPonta: 2.8, nivel: 2 }, fadeR * 0.94, erR);
                }
                if (pr < 0.72) {
                  const qRas = media ? 3 : 4;
                  for (let k = 0; k < qRas; k++) {
                    const aR = (k * TAU) / qRas + 0.35 + (flip.quadro % 3) * 0.14;
                    const compR = rEf * lerp(0.36, 0.82, easeOutCubic(limitar(pr / 0.3, 0, 1)));
                    const ptsRas = gerarPolilinhaRaio(rx, ry, rx + Math.cos(aR) * compR, ry + Math.sin(aR) * compR * ESC_Y, 2, 11, sem + 131 + k * 23);
                    desenharRamoRaio(ctx, { pts: ptsRas, largBase: 8.6, largMeio: 4.5, largPonta: 0.8, nivel: 2 }, fadeR * 0.94, erR);
                  }
                }
              }

              // Flash de impacto no chão (contido e nítido na base do raio!)
              if (pr < 0.34) {
                const fc = pr < 0.08 ? pr / 0.08 : 1 - (pr - 0.08) / 0.26;
                desenharClaraoImpactoContido(ctx, rx, ry - 2, rEf * (q.supremo ? 0.46 : 0.32) * (0.68 + 0.32 * fc), fc, sem + 9);
              }
            }

            // Arcos elétricos residuais na Dissipação (visíveis por cima do chão marcado!)
            if (p >= 0.72 && p <= 0.95) {
              const uD = (p - 0.72) / 0.23;
              const aRes = Math.sin((1 - uD) * Math.PI * 0.5) * fadeFinal;
              const qArc = baixa ? 2 : 3;
              for (let k = 0; k < qArc; k++) {
                const qOrig = quedas[(k + Math.floor(flip.quadro / 3)) % quedas.length];
                const ox = cx + qOrig.ox * rEf;
                const oy = cyChao + qOrig.oy * rEf * ESC_Y;
                const rgA = criarRng(flip.quadro * 17 + k * 53);
                const angA = rgA() * TAU;
                const compA = rEf * lerp(0.2, 0.42, rgA());
                const ptsA = gerarPolilinhaRaio(ox, oy, ox + Math.cos(angA) * compA, oy + Math.sin(angA) * compA * ESC_Y - lerp(8, 30, rgA()), 2, 11, flip.quadro * 23 + k * 37);
                desenharRamoRaio(ctx, { pts: ptsA, largBase: lerp(6.8, 3.2, uD), largMeio: lerp(3.8, 1.8, uD), largPonta: 0.6, nivel: 2 }, aRes * 0.94, 0);
              }
            }

            // Anéis de choque dos 5 impactos + Ondas de trovão (METADE FRONTAL)
            for (let i = 0; i < quedas.length; i++) {
              const q = quedas[i];
              if (p < q.tQueda) continue;
              const durA = q.supremo ? 0.36 : 0.3;
              const pr = (p - q.tQueda) / durA;
              if (pr >= 1) continue;
              desenharAnelPerspectivaSuave(ctx, cx + q.ox * rEf, cyChao + q.oy * rEf * ESC_Y, rEf * lerp(0.16, q.supremo ? 1.24 : 0.74, easeOutCubic(pr)), {
                esp: lerp(q.supremo ? 14.5 : 10.5, 2.2, pr),
                metade: 'frente',
                corOut: pr < 0.55 ? C_EL_OUT : undefined,
                corCorpo: C_EL_CL,
                corBrilho: C_EL_NUC,
                alfa: Math.max(0, 1 - pr * 0.82) * fadeFinal,
                erosao: Math.max(0, (pr - 0.28) / 0.72),
                pose: flip.quadro + i
              });
            }
            for (let w = 0; w < ondasTrovao.length; w++) {
              const ow = ondasTrovao[w];
              if (p < ow.t0 || p > ow.t0 + ow.dur) continue;
              const pw = (p - ow.t0) / ow.dur;
              desenharAnelPerspectivaSuave(ctx, cx + ow.ox * rEf, (ow.aerea ? yNuvem + rEf * 0.4 : cyChao) + ow.oy * rEf * ESC_Y, rEf * lerp(0.2, ow.rMax, easeOutCubic(pw)), {
                esp: lerp(13, 2.4, pw),
                metade: 'frente',
                corOut: pw < 0.5 ? C_NUV_OUT : undefined,
                corCorpo: ow.cor,
                corBrilho: C_EL_NUC,
                alfa: Math.max(0, 1 - pw * 0.82) * 0.9 * fadeFinal,
                erosao: Math.max(0, (pw - 0.24) / 0.76),
                pose: flip.quadro + w * 3
              });
            }

            // Volutas frontais abrindo nas nuvens durante a dissipação
            for (const v of volutas) {
              if (!v.frente) continue;
              const t = limitar(v.vida / v.vidaMax, 0, 1);
              const al = (t < 0.16 ? t / 0.16 : Math.pow(1 - (t - 0.16) / 0.84, 1.15)) * fadeFinal;
              desenharVolutaTempestade(ctx, v.x, v.y, lerp(v.tamIni, v.tamFim, easeOutCubic(t)), v.rot, v.espelhar, v.tipo, al * 0.94);
            }
          },

          // ===================================================================
          // CAMADA 3: TOPO 'lighter' — brilhos offscreen contidos + faíscas
          // ===================================================================
          topoLighter: () => {
            if (flashNuvem > 0.08) {
              desenharSpriteBrilho(ctx, focoFlashX, yNuvem + rEf * 0.14, rEf * 0.78, C_EL_MED, flashNuvem * 0.62 * alfaNuvem, C_EL_NUC, cfgCel);
            }

            for (const q of quedas) {
              if (p < q.tQueda) continue;
              const pr = (p - q.tQueda) / q.dur;
              if (pr < 0.62) {
                const fb = Math.pow(1 - pr / 0.62, 1.3);
                const rx = cx + q.ox * rEf;
                const ry = cyChao + q.oy * rEf * ESC_Y;
                desenharSpriteBrilho(ctx, rx, ry - 4, rEf * (q.supremo ? 0.86 : 0.56), C_EL_CL, fb * 0.68, C_EL_NUC, cfgCel);
              }
            }

            for (const pt of particulas) {
              if (!pt.aditivo) continue;
              const t = limitar(pt.vida / pt.vidaMax, 0, 1);
              const al = (1 - t) * fadeFinal;
              if (al <= 0.02) continue;
              const ang = Math.atan2(pt.vy, pt.vx);
              const comp = Math.max(pt.tam * 2.6, Math.hypot(pt.vx, pt.vy) * 0.048);
              ctx.save();
              ctx.translate(pt.x, pt.y);
              ctx.rotate(ang);
              ctx.globalAlpha = al;
              ctx.fillStyle = pt.tipo === 'areia' ? C_SIR_CL : C_EL_CL;
              ctx.beginPath();
              ctx.moveTo(pt.tam, 0);
              ctx.lineTo(-comp * 0.35, -pt.tam * 0.42);
              ctx.lineTo(-comp, 0);
              ctx.lineTo(-comp * 0.35, pt.tam * 0.42);
              ctx.closePath();
              ctx.fill();
              ctx.fillStyle = C_EL_NUC;
              ctx.fillRect(-comp * 0.4, -pt.tam * 0.16, comp * 0.5, pt.tam * 0.32);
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
