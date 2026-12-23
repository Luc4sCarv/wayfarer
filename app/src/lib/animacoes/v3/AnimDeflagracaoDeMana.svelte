<script lang="ts">
  /**
   * Deflagração de Mana (épica v3 · 2,80 s).
   * Implosão radial de vácuo (20 filetes convergindo + 6 fios dos nós + 2 halos contraindo + núcleo
   * encolhendo/apertando + círculo estelar contraindo e chão trincando) → explosão "estrela em plena
   * terra" sem corte reto e sem cúpula sólida: círculo no plano do chão fundido à base por saia elíptica
   * e línguas rasteiras, pluma estelar alta ondulante em Bézier com contorno fino, transparência violeta,
   * tons internos esculpidos assimétricos, núcleo branco-ciano radiante em gradiente, coroa de raios
   * curvos, 14 jatos em S-curvas afinando (incluindo cima/diagonais) e 3 ondas elípticas luminosas
   * frente/trás como protagonistas do chão → final focado no centro com massa luminosa (fitas e volutas
   * subindo em coluna coesa, névoa translúcida violeta/ciano iluminada, círculo apagando runa a runa,
   * rachaduras brilhando/esfriando e motas grandes). Zero shadowBlur e zero ctx.filter no loop.
   */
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
    easeOutCubic,
    iniciarLoopCanvas,
    lerp,
    limitar,
    type Ponto
  } from '../motor-canvas';

  interface Props {
    /** Coordenada X do conjurador (centro da estrela de mana) em pixels. */
    x: number;
    /** Coordenada Y do conjurador em pixels. */
    y: number;
    /** Raio da deflagração em pixels (padrão: 155). */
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
    raio = 155,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const caixa = $derived(Math.max(460, Math.round(raio * 3.15 + 140)));
  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  /* ==========================================================================
     KIT DA DEFLAGRAÇÃO DE MANA (mesmo código usado em demo.html)
     ========================================================================== */
  function criarDeflagracaoDeMana(o: {
    cx: number;
    cy: number;
    raio: number;
    W: number;
    H: number;
    cfg: ConfigCel;
    pipeline: typeof executarPipelineCel;
    brilho: typeof desenharSpriteBrilho;
    fumacaSprite: typeof desenharSpriteFumaca;
    flipbook: typeof cadenciaFlipbook;
    limitar: typeof limitar;
    lerp: typeof lerp;
    easeOutCubic: typeof easeOutCubic;
    criarRng: typeof criarRng;
  }) {
    const {
      cx,
      cy,
      W,
      H,
      pipeline,
      brilho,
      fumacaSprite,
      flipbook,
      limitar: clamp,
      lerp: mix,
      easeOutCubic: eOut,
      criarRng: mkRng
    } = o;

    const TAU = Math.PI * 2;
    const ESC = 0.56;
    const T_DET = 0.36;

    // Encolhe automaticamente o raio se o conjurador estiver perto de qualquer borda do palco
    const rMaxX = Math.max(32, (Math.min(cx, W - cx) - 14) / 1.4);
    const rMaxTop = Math.max(32, (cy - 14) / 1.32);
    const rMaxBot = Math.max(32, (H - cy - 12) / 0.95);
    const r = Math.min(o.raio, rMaxX, rMaxTop, rMaxBot);

    const cyChao = cy + r * 0.14;
    const cyNuc = cy - r * 0.11;
    const cyExp = cyChao - r * 0.24;

    // Paleta contida: roxo (3 tons) + ciano + branco + contorno fino escuro + rocha neutra
    const C_OUT = '#0b031c';
    const C_LINHA_ENERGIA = '#1b0744';
    const C_RX_ESC = '#2e1068';
    const C_RX_MED = '#7230e8';
    const C_RX_CLA = '#be86ff';
    const C_CI_MED = '#32d0f0';
    const C_CI_CLA = '#9cf8ff';
    const C_BRA = '#f7f4ff';
    const C_PURO = '#ffffff';
    const C_NEV: [string, string, string] = ['#3b1b7c', '#7d4ae4', '#9cf8ff'];
    const C_ROC: [string, string, string] = ['#241b30', '#4a3d5c', '#7d6e94'];

    const eInOut = (t: number) => {
      const u = clamp(t, 0, 1);
      return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    };
    const eBack = (t: number) => {
      const u = clamp(t, 0, 1);
      const c1 = 1.32;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
    };

    let cfg = o.cfg;
    let baixa = cfg.nivel === 'baixa';

    interface Vert {
      x: number;
      y: number;
      p?: boolean;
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
      pts: Ponto[];
      ciano: boolean;
    }

    interface NevoaLuz {
      x: number;
      y: number;
      vx: number;
      vy: number;
      subida: number;
      rIni: number;
      rFim: number;
      alfaMax: number;
      vida: number;
      vidaMax: number;
      frente: boolean;
      rot: number;
      pose: number;
      ciano: boolean;
    }

    interface MotaMana {
      x: number;
      y: number;
      vx: number;
      vy: number;
      tam: number;
      vida: number;
      vidaMax: number;
      fase: number;
      amp: number;
      ciano: boolean;
      branca: boolean;
      flutua: boolean;
      aditivo: boolean;
    }

    /* ---------- primitivas geométricas suaves (ZERO polígono reto / ZERO blur) ---------- */

    const suave = (c: CanvasRenderingContext2D, pts: Vert[], ten = 0.24) => {
      const n = pts.length;
      if (n < 3) return;
      c.moveTo(pts[0].x, pts[0].y);
      for (let i = 0; i < n; i++) {
        const a = pts[(i - 1 + n) % n];
        const b = pts[i];
        const d = pts[(i + 1) % n];
        const e = pts[(i + 2) % n];
        const t1 = b.p ? 0.08 : ten;
        const t2 = d.p ? 0.08 : ten;
        c.bezierCurveTo(
          b.x + (d.x - a.x) * t1,
          b.y + (d.y - a.y) * t1,
          d.x - (e.x - b.x) * t2,
          d.y - (e.y - b.y) * t2,
          d.x,
          d.y
        );
      }
      c.closePath();
    };

    const recorteGota = (
      c: CanvasRenderingContext2D,
      gx: number,
      gy: number,
      rx: number,
      ry: number,
      ang: number,
      curv = 0.3
    ) => {
      if (rx <= 0.7 || ry <= 0.7) return;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const rot = (lx: number, ly: number): Vert => ({
        x: gx + lx * ca - ly * sa,
        y: gy + lx * sa + ly * ca
      });
      suave(c, [
        { ...rot(0, -ry * 1.15), p: true },
        rot(rx * 0.9 + curv * rx, -ry * 0.14),
        rot(rx * 0.58, ry * 0.86),
        rot(-curv * rx * 0.35, ry * 0.95),
        rot(-rx * 0.78 + curv * rx * 0.45, ry * 0.2),
        rot(-rx * 0.52 + curv * rx, -ry * 0.45)
      ]);
    };

    const rama = (c: CanvasRenderingContext2D, a: Ponto[], mover: boolean) => {
      if (mover) c.moveTo(a[0].x, a[0].y);
      else c.lineTo(a[0].x, a[0].y);
      for (let i = 1; i < a.length - 1; i++) {
        c.quadraticCurveTo(a[i].x, a[i].y, (a[i].x + a[i + 1].x) * 0.5, (a[i].y + a[i + 1].y) * 0.5);
      }
      c.lineTo(a[a.length - 1].x, a[a.length - 1].y);
    };

    const fitaPath = (
      c: CanvasRenderingContext2D,
      pts: Ponto[],
      lg: number,
      pf: (f: number) => number,
      off: number,
      ext: number
    ) => {
      const n = pts.length;
      const L: Ponto[] = [];
      const Rr: Ponto[] = [];
      for (let i = 0; i < n; i++) {
        const f = i / (n - 1);
        const a = pts[Math.max(0, i - 1)];
        const b = pts[Math.min(n - 1, i + 1)];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1;
        const nx = -dy / d;
        const ny = dx / d;
        const pv = Math.max(0, pf(f));
        const w = (lg * pv + ext * Math.min(1, pv * 6)) * 0.5;
        const px = pts[i].x + nx * off * pv;
        const py = pts[i].y + ny * off * pv;
        L.push({ x: px + nx * w, y: py + ny * w });
        Rr.push({ x: px - nx * w, y: py - ny * w });
      }
      c.beginPath();
      rama(c, L, true);
      rama(c, Rr.reverse(), false);
      c.closePath();
    };

    const FW = [1, 0.64, 0.36, 0.18];
    const FO = [0, -0.2, -0.26, -0.28];

    const fitaCel = (
      c: CanvasRenderingContext2D,
      pts: Ponto[],
      lg: number,
      pf: (f: number) => number,
      tn: string[],
      al = 1,
      lado = 1,
      contornoExtra = 2.0
    ) => {
      if (pts.length < 3 || lg < 0.45 || al <= 0.01) return;
      c.save();
      c.globalAlpha *= clamp(al, 0, 1);
      if (contornoExtra > 0) {
        c.fillStyle = tn[0];
        fitaPath(c, pts, lg, pf, 0, contornoExtra);
        c.fill();
      }
      for (let j = 1; j < tn.length; j++) {
        c.fillStyle = tn[j];
        fitaPath(c, pts, lg * FW[j - 1], pf, FO[j - 1] * lg * lado, 0);
        c.fill();
      }
      c.restore();
    };

    const fissuraAfilada = (
      c: CanvasRenderingContext2D,
      pts: Ponto[],
      w0: number,
      w1: number,
      cor: string
    ) => {
      const n = pts.length;
      if (n < 2 || (w0 < 0.2 && w1 < 0.2)) return;
      const L: Ponto[] = [];
      const Rr: Ponto[] = [];
      for (let i = 0; i < n; i++) {
        const f = i / (n - 1);
        const a = pts[Math.max(0, i - 1)];
        const b = pts[Math.min(n - 1, i + 1)];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1;
        const nx = -dy / d;
        const ny = dx / d;
        const w = mix(w0, w1, Math.pow(f, 0.8)) * 0.5;
        L.push({ x: pts[i].x + nx * w, y: pts[i].y + ny * w });
        Rr.push({ x: pts[i].x - nx * w, y: pts[i].y - ny * w });
      }
      c.fillStyle = cor;
      c.beginPath();
      c.moveTo(L[0].x, L[0].y);
      for (let i = 1; i < n; i++) c.lineTo(L[i].x, L[i].y);
      if (w1 <= 0.6) c.lineTo(pts[n - 1].x, pts[n - 1].y);
      for (let i = n - 1; i >= 0; i--) c.lineTo(Rr[i].x, Rr[i].y);
      c.closePath();
      c.fill();
    };

    /**
     * Arco elíptico de espessura variável em perspectiva.
     * `afinarPontas` zera a espessura nas extremidades do arco para eliminar qualquer corte reto
     * quando um arco frontal cruza na frente da explosão.
     */
    const aroVar = (
      c: CanvasRenderingContext2D,
      ax: number,
      ay: number,
      rA: number,
      esp: number,
      a0: number,
      a1: number,
      tn: [string | null, string, string | null],
      pcs: number,
      gap: number,
      sd: number,
      escY = ESC,
      afinarPontas = false
    ) => {
      if (rA < 3 || esp < 0.35) return;
      const span = (a1 - a0) / pcs;
      const rg = mkRng(Math.floor(sd) + 17);
      for (let k = 0; k < pcs; k++) {
        const g = gap * (0.62 + 0.72 * rg());
        const s0 = a0 + k * span + span * g * 0.5;
        const s1 = a0 + (k + 1) * span - span * g * 0.5;
        if (s1 - s0 < 0.045) continue;
        const n = Math.max(12, Math.ceil(((s1 - s0) * rA) / 5.5));
        const camadas: Array<[string | null, number, number]> = [
          [tn[0], esp + 3.0, 0],
          [tn[1], esp, 0],
          [tn[2], Math.max(1.3, esp * 0.44), -esp * 0.16]
        ];
        for (const [cor, w0, ro] of camadas) {
          if (!cor) continue;
          c.fillStyle = cor;
          c.beginPath();
          for (let pass = 0; pass < 2; pass++) {
            for (let i = 0; i <= n; i++) {
              const f = pass === 0 ? i / n : 1 - i / n;
              const a = s0 + (s1 - s0) * f;
              const tpEro = pcs > 1 || gap > 0.02 ? Math.pow(Math.sin(Math.PI * f), 0.55) : 1;
              const tpBorda = afinarPontas ? Math.pow(Math.sin(Math.PI * f), 0.36) : 1;
              const prof = 0.58 + 0.56 * ((Math.sin(a) + 1) * 0.5);
              const w = w0 * prof * (afinarPontas ? tpBorda * (0.18 + 0.82 * tpEro) : 0.18 + 0.82 * tpEro);
              const rr = Math.max(0.5, rA + ro + (pass === 0 ? 1 : -1) * w * 0.5);
              const px = ax + Math.cos(a) * rr;
              const py = ay + Math.sin(a) * rr * escY;
              if (pass === 0 && i === 0) c.moveTo(px, py);
              else c.lineTo(px, py);
            }
          }
          c.closePath();
          c.fill();
        }
      }
    };

    const trazarPoli = (c: CanvasRenderingContext2D, pts: Ponto[], esc: number) => {
      if (pts.length < 3) return;
      c.beginPath();
      c.moveTo(pts[0].x * esc, pts[0].y * esc);
      for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x * esc, pts[i].y * esc);
      c.closePath();
    };

    const gerarPoliRocha = (rg: () => number, lasca: boolean): Ponto[] => {
      const n = lasca ? 5 : 6;
      const pts: Ponto[] = [];
      for (let i = 0; i < n; i++) {
        const a = (i * TAU) / n + (rg() - 0.5) * (lasca ? 0.42 : 0.32);
        const rx = lasca ? (i === 0 ? mix(1.28, 1.58, rg()) : mix(0.55, 1.04, rg())) : mix(0.72, 1.15, rg());
        const ry = lasca ? mix(0.45, 0.78, rg()) : mix(0.65, 1.08, rg());
        pts.push({ x: Math.cos(a) * rx, y: Math.sin(a) * ry });
      }
      return pts;
    };

    /** Voluta luminosa de mana (encorpada, lilás/ciano/branco). */
    const desenharVolutaLuz = (
      c: CanvasRenderingContext2D,
      vx: number,
      vy: number,
      tam: number,
      ang: number,
      espelhar: boolean,
      ciano: boolean,
      al: number
    ) => {
      if (tam < 2 || al <= 0.01) return;
      const tr = (s: number) => {
        c.beginPath();
        c.moveTo(-0.96 * s, 0.32 * s);
        c.bezierCurveTo(-0.44 * s, 0.56 * s, 0.44 * s, 0.5 * s, 0.74 * s, 0.06 * s);
        c.bezierCurveTo(0.96 * s, -0.3 * s, 0.58 * s, -0.76 * s, 0.1 * s, -0.64 * s);
        c.bezierCurveTo(-0.26 * s, -0.54 * s, -0.32 * s, -0.1 * s, -0.02 * s, -0.04 * s);
        c.bezierCurveTo(0.16 * s, 0.02 * s, 0.22 * s, -0.2 * s, 0.06 * s, -0.26 * s);
        c.bezierCurveTo(0.26 * s, -0.36 * s, 0.48 * s, -0.16 * s, 0.34 * s, 0.06 * s);
        c.bezierCurveTo(0.12 * s, 0.28 * s, -0.44 * s, 0.32 * s, -0.96 * s, 0.32 * s);
        c.closePath();
      };
      c.save();
      c.translate(vx, vy);
      c.rotate(ang);
      c.scale(tam, espelhar ? -tam : tam);
      c.globalAlpha *= clamp(al, 0, 1);
      c.fillStyle = C_RX_ESC;
      tr(1.08);
      c.fill();
      c.fillStyle = ciano ? C_CI_MED : C_RX_CLA;
      tr(1.0);
      c.fill();
      c.translate(0.04, -0.06);
      c.fillStyle = ciano ? C_CI_CLA : C_BRA;
      tr(0.68);
      c.fill();
      c.restore();
    };

    /** Névoa energética translúcida e iluminada (violeta/ciano, leve e sem borda preta). */
    const desenharNevoaLuz = (c: CanvasRenderingContext2D, n: NevoaLuz, fadeFinal: number) => {
      const t = clamp(n.vida / n.vidaMax, 0, 1);
      const rAt =
        mix(n.rIni, n.rFim, eOut(clamp(t * 1.15, 0, 1))) *
        (t > 0.68 ? 1 - ((t - 0.68) / 0.32) * 0.24 : 1);
      const al =
        (t < 0.14 ? t / 0.14 : t < 0.58 ? 1 : Math.pow(Math.max(0, 1 - (t - 0.58) / 0.42), 1.05)) *
        n.alfaMax *
        fadeFinal;
      if (rAt <= 2 || al <= 0.02) return;
      const angL = Math.atan2(cyExp - n.y, cx - n.x) - n.rot;
      const lx = Math.cos(angL);
      const ly = Math.sin(angL);
      const vars: Array<Array<[number, number, number]>> = [
        [[0, 0.02, 0.58], [-0.44, 0.1, 0.42], [0.44, 0.08, 0.4], [-0.14, -0.3, 0.42]],
        [[0.02, 0.04, 0.56], [-0.46, -0.02, 0.4], [0.44, 0.08, 0.42], [0.16, -0.3, 0.4]],
        [[-0.04, 0.04, 0.58], [-0.4, 0.14, 0.4], [0.42, -0.06, 0.4], [0.06, -0.32, 0.42]]
      ];
      const lobos = vars[n.pose % 3];
      const montar = () => {
        c.beginPath();
        for (const [ox, oy, lr] of lobos) {
          c.moveTo(ox + lr, oy);
          c.arc(ox, oy, lr, 0, TAU);
        }
      };
      c.save();
      c.translate(n.x, n.y);
      c.rotate(n.rot);
      c.scale(rAt * 1.18, rAt * 0.86);
      c.globalAlpha *= al;
      montar();
      c.fillStyle = C_NEV[0];
      c.fill();
      c.clip();
      c.save();
      c.translate(lx * 0.2, ly * 0.2);
      montar();
      c.fillStyle = n.ciano ? C_CI_MED : C_NEV[1];
      c.fill();
      c.restore();
      if (cfg.tonsFumaca >= 3 && cfg.rimLight) {
        c.save();
        c.globalAlpha *= Math.max(0.36, 1 - t * 0.58);
        montar();
        c.fillStyle = n.ciano ? C_CI_CLA : C_RX_CLA;
        c.fill();
        c.translate(-lx * 0.22, -ly * 0.22);
        montar();
        c.fillStyle = n.ciano ? C_CI_MED : C_NEV[1];
        c.fill();
        c.translate(-lx * 0.22, -ly * 0.22);
        montar();
        c.fillStyle = C_NEV[0];
        c.fill();
        c.restore();
      }
      c.restore();
    };

    /* ---------- dados pré-gerados determinísticos ---------- */
    const rngInit = mkRng(4909);

    const chamuscadoPts: Vert[] = Array.from({ length: 14 }, (_, i) => {
      const a = (i * TAU) / 14;
      const rr = mix(0.95, 1.22, rngInit());
      return { x: Math.cos(a) * rr, y: Math.sin(a) * rr * ESC };
    });

    const rachaduras = Array.from({ length: 10 }, (_, k) => {
      const a0 = (k * TAU) / 10 + (rngInit() - 0.5) * 0.28;
      const comp = mix(0.88, 1.22, rngInit());
      const pts: Ponto[] = [];
      let aAt = a0;
      for (let s = 0; s <= 6; s++) {
        const f = s / 6;
        aAt += (rngInit() - 0.5) * 0.2;
        pts.push({ x: Math.cos(aAt) * mix(0.08, comp, f), y: Math.sin(aAt) * mix(0.08, comp, f) * ESC });
      }
      const ramo: Ponto[] = [];
      if (k % 2 === 0) {
        const bR = pts[3];
        const aR = a0 + (k % 4 === 0 ? 1 : -1) * mix(0.36, 0.72, rngInit());
        const cR = comp * mix(0.24, 0.4, rngInit());
        ramo.push(
          bR,
          { x: bR.x + Math.cos(aR) * cR * 0.55, y: bR.y + Math.sin(aR) * cR * 0.55 * ESC },
          { x: bR.x + Math.cos(aR + 0.14) * cR, y: bR.y + Math.sin(aR + 0.14) * cR * ESC }
        );
      }
      return { pts, ramo, larg: mix(4.2, 6.8, rngInit()), naCarga: k < 6, atrasoCarga: k * 0.08 };
    });

    const ordemRunas = [0, 3, 6, 9, 1, 4, 7, 10, 2, 5, 8, 11];
    const runaApagou = Array.from({ length: 12 }, () => false);

    // 20 filetes radiais de sucção (carga intacta, legível em 360° e dentro do palco)
    const raiosSuc = Array.from({ length: 20 }, (_, i) => {
      const a = (i * TAU) / 20 + (rngInit() - 0.5) * 0.14;
      const ehMedio = i % 3 === 0;
      return {
        ang: a,
        frente: Math.sin(a) >= 0,
        distMax: mix(0.98, 1.24, rngInit()),
        compF: ehMedio ? mix(0.46, 0.64, rngInit()) : mix(0.36, 0.54, rngInit()),
        larg: r * (ehMedio ? mix(0.044, 0.066, rngInit()) : mix(0.02, 0.034, rngInit())),
        bow: (i % 2 === 0 ? 1 : -1) * mix(0.04, 0.1, rngInit()),
        fase: (i * 0.31 + rngInit() * 0.35) % 1,
        vel: mix(1.35, 1.95, rngInit()),
        ciano: i % 2 === 0,
        branco: i % 4 === 0,
        escY: mix(0.66, 0.84, rngInit())
      };
    });

    const pedrinhasCarga = Array.from({ length: 14 }, (_, i) => ({
      ang: (i * TAU) / 14 + rngInit() * 0.35,
      distF: mix(0.54, 1.04, rngInit()),
      altMax: mix(0.18, 0.46, rngInit()),
      tam: mix(3.0, 5.8, rngInit()),
      rot: rngInit() * TAU,
      vRot: (rngInit() - 0.5) * 7,
      tom: i % 3,
      pts: gerarPoliRocha(rngInit, i % 2 === 0)
    }));

    // 14 jatos em S-curvas (6 frontais + 8 de fundo/diagonais, vários apontando pra cima e diagonais!)
    const angulosJatosPrinc = [
      -Math.PI * 0.52,
      -Math.PI * 0.28,
      -Math.PI * 0.74,
      -0.08,
      -Math.PI + 0.1,
      Math.PI * 0.18,
      Math.PI * 0.82,
      -Math.PI * 0.4
    ];
    const jatosExp = [
      ...angulosJatosPrinc.map((angBase, i) => ({
        ang: angBase + (rngInit() - 0.5) * 0.12,
        compF: i < 3 ? mix(1.06, 1.24, rngInit()) : mix(0.92, 1.14, rngInit()),
        largF: i < 5 ? mix(0.115, 0.155, rngInit()) : mix(0.092, 0.125, rngInit()),
        curv: (i % 2 === 0 ? 1 : -1) * mix(0.32, 0.5, rngInit()),
        sAmp: (i % 2 === 0 ? -1 : 1) * mix(0.18, 0.3, rngInit()),
        princ: true,
        frente: i < 5,
        atraso: mix(0, 0.025, rngInit()),
        ciano: i % 2 === 0
      })),
      ...Array.from({ length: 6 }, (_, i) => ({
        ang: -Math.PI * 0.88 + i * 0.54 + (rngInit() - 0.5) * 0.14,
        compF: mix(0.82, 1.04, rngInit()),
        largF: mix(0.056, 0.082, rngInit()),
        curv: (i % 2 === 0 ? -1 : 1) * mix(0.28, 0.48, rngInit()),
        sAmp: (i % 2 === 0 ? 1 : -1) * mix(0.16, 0.28, rngInit()),
        princ: false,
        frente: i % 2 === 0,
        atraso: mix(0.015, 0.045, rngInit()),
        ciano: i % 3 !== 0
      }))
    ];

    // 10 raios curvos luminosos formando a coroa estelar (finos, orgânicos, zero estrela poligonal)
    const raiosCoroa = Array.from({ length: 10 }, (_, i) => ({
      ang: (i * TAU) / 10 - Math.PI * 0.5 + (rngInit() - 0.5) * 0.16,
      compF: i % 2 === 0 ? mix(1.02, 1.22, rngInit()) : mix(0.76, 0.94, rngInit()),
      largF: i % 2 === 0 ? mix(0.048, 0.068, rngInit()) : mix(0.032, 0.048, rngInit()),
      curv: (i % 2 === 0 ? 1 : -1) * mix(0.16, 0.3, rngInit()),
      ciano: i % 2 === 0
    }));

    // 7 línguas rasteiras fundindo a base da explosão ao plano elíptico do chão (ZERO linha reta!)
    const linguasBase = Array.from({ length: 7 }, (_, i) => ({
      ang: (i * TAU) / 7 + 0.25 + (rngInit() - 0.5) * 0.18,
      compF: mix(0.62, 0.86, rngInit()),
      largF: mix(0.095, 0.135, rngInit()),
      curv: (i % 2 === 0 ? 1 : -1) * mix(0.22, 0.4, rngInit()),
      ciano: i % 2 === 0
    }));

    const arcosChao = Array.from({ length: 6 }, (_, i) => {
      const a = (i * TAU) / 6 + 0.28;
      return {
        ang: a,
        frente: Math.sin(a) >= 0,
        compF: mix(0.88, 1.18, rngInit()),
        curv: (i % 2 === 0 ? 1 : -1) * mix(0.26, 0.46, rngInit()),
        sem: 311 + i * 53,
        ciano: i % 2 === 0
      };
    });

    // 6 fitas luminosas + 5 volutas focadas no centro (coluna coesa de mana subindo até t2650!)
    const fitasFinais = Array.from({ length: 6 }, (_, i) => ({
      angBase: (i * TAU) / 6 + 0.2,
      rBaseF: mix(0.14, 0.44, (i * 0.47) % 1),
      velAng: mix(1.25, 1.9, (i * 0.37) % 1),
      velSub: mix(0.46, 0.78, (i * 0.61) % 1),
      larg: r * mix(0.105, 0.148, i % 2),
      ciano: i % 2 === 0,
      atraso: (i % 3) * 0.045
    }));

    /* ---------- partículas dinâmicas ---------- */
    const rochas: LascaRocha[] = [];
    const nevoas: NevoaLuz[] = [];
    const motas: MotaMana[] = [];

    let detonou = false;
    let onda2Emitiu = false;
    let onda3Emitiu = false;
    let acumCarga = 0;
    let acumNevoa = 0;
    let acumMotaFinal = 0;

    const emitirNevoa = (
      qtd: number,
      raioMinF: number,
      raioMaxF: number,
      alfaMax: number,
      tamEsc = 1,
      focadaCentro = false
    ) => {
      for (let k = 0; k < qtd; k++) {
        const a = (k * TAU) / Math.max(1, qtd) + (Math.random() - 0.5) * 0.65;
        const d = r * mix(raioMinF, raioMaxF, Math.random());
        const vRad = focadaCentro ? mix(4, 14, Math.random()) : mix(16, 44, Math.random());
        nevoas.push({
          x: cx + Math.cos(a) * d,
          y: (focadaCentro ? cyChao - r * 0.14 : cyChao) + Math.sin(a) * d * ESC - mix(4, 16, Math.random()),
          vx: Math.cos(a) * vRad,
          vy: Math.sin(a) * vRad * 0.3 - (focadaCentro ? mix(26, 48, Math.random()) : mix(20, 42, Math.random())),
          subida: focadaCentro ? mix(22, 40, Math.random()) : mix(16, 32, Math.random()),
          rIni: r * mix(0.1, 0.145, Math.random()) * tamEsc,
          rFim: r * mix(0.18, 0.27, Math.random()) * tamEsc,
          alfaMax,
          vida: 0,
          vidaMax: focadaCentro ? mix(0.85, 1.35, Math.random()) : mix(0.7, 1.1, Math.random()),
          frente: Math.sin(a) >= 0.05,
          rot: (Math.random() - 0.5) * 1.0,
          pose: Math.floor(Math.random() * 3),
          ciano: k % 2 === 0
        });
      }
    };

    /* ---------- 1. CÍRCULO ARCANO PRÓPRIO DA DEFLAGRAÇÃO DE MANA ---------- */
    const glifoMana = (c: CanvasRenderingContext2D, idx: number, s: number) => {
      c.beginPath();
      switch (idx % 6) {
        case 0:
          c.moveTo(0, -s);
          c.lineTo(s * 0.58, 0);
          c.lineTo(0, s);
          c.lineTo(-s * 0.58, 0);
          c.closePath();
          c.moveTo(0, -s * 1.18);
          c.lineTo(0, s * 1.18);
          break;
        case 1:
          c.arc(0, 0, s * 0.5, 0, TAU);
          c.moveTo(-s * 0.95, 0);
          c.lineTo(s * 0.95, 0);
          break;
        case 2:
          c.moveTo(-s * 0.65, -s * 0.85);
          c.lineTo(s * 0.65, -s * 0.85);
          c.lineTo(-s * 0.65, s * 0.85);
          c.lineTo(s * 0.65, s * 0.85);
          break;
        case 3:
          c.moveTo(0, -s);
          c.lineTo(0, s);
          c.moveTo(-s * 0.68, -s * 0.25);
          c.quadraticCurveTo(0, s * 0.45, s * 0.68, -s * 0.25);
          break;
        case 4:
          c.arc(0, 0, s * 0.65, -Math.PI * 0.75, Math.PI * 0.75);
          c.moveTo(-s * 0.15, -s * 0.38);
          c.lineTo(s * 0.45, 0);
          c.lineTo(-s * 0.15, s * 0.38);
          break;
        default:
          c.moveTo(-s * 0.64, -s * 0.3);
          c.lineTo(0, -s * 0.95);
          c.lineTo(s * 0.64, -s * 0.3);
          c.moveTo(-s * 0.64, s * 0.45);
          c.lineTo(0, -s * 0.15);
          c.lineTo(s * 0.64, s * 0.45);
          break;
      }
      c.stroke();
    };

    /**
     * Desenha o círculo arcano em perspectiva.
     * `metade = 'completo'` desenha todo o círculo no plano do chão durante a explosão (ZERO corte reto!).
     */
    const desenharCirculoMana = (
      c: CanvasRenderingContext2D,
      rC: number,
      p: number,
      pc: number,
      tSeg: number,
      al: number,
      metade: 'tras' | 'frente' | 'completo'
    ) => {
      if (rC < 8 || al <= 0.01) return;
      const ehCompleto = metade === 'completo';
      const back = metade === 'tras';
      const a0 = ehCompleto ? 0 : back ? Math.PI : 0;
      const a1 = ehCompleto ? TAU : back ? TAU : Math.PI;
      const erAnel = p < 0.76 ? 0 : clamp((p - 0.76) / 0.24, 0, 1);
      const pcs = erAnel > 0.04 ? (ehCompleto ? 10 : 5) : 1;
      const gap = erAnel * 0.58;
      const intensidade = p < T_DET ? mix(0.52, 1, pc) : p < 0.7 ? 1 : Math.max(0.42, 1 - (p - 0.7) / 0.36);
      const rotEstrela = p < T_DET ? tSeg * (0.9 + pc * 1.9) : -tSeg * 0.65;
      const rotRunas = p < T_DET ? -tSeg * (1.1 + pc * 2.1) : tSeg * 0.45;

      // No clímax (pd < 0.44), atenua levemente o círculo para que as 3 ondas elípticas dominem o chão
      const pdLoc = clamp((p - T_DET) / (1 - T_DET), 0, 1);
      const atenClimax = p >= T_DET && pdLoc < 0.48 ? mix(0.68, 1.0, clamp((pdLoc - 0.22) / 0.26, 0, 1)) : 1;

      const tnExt: [string | null, string, string | null] = [
        erAnel < 0.65 ? C_OUT : null,
        back ? C_RX_MED : intensidade > 0.68 ? C_CI_MED : C_RX_CLA,
        intensidade > 0.68 ? C_CI_CLA : C_BRA
      ];
      const tnInt: [string | null, string, string | null] = [
        erAnel < 0.55 ? C_OUT : null,
        back ? C_RX_ESC : C_RX_MED,
        C_CI_CLA
      ];

      c.save();
      c.globalAlpha *= clamp(al * atenClimax, 0, 1);

      if (back || ehCompleto) {
        const alfaBase = al * atenClimax * (1 - erAnel * 0.72);
        if (alfaBase > 0.02) {
          fumacaSprite(c, cx, cyChao, rC * 1.14, rC * 1.14 * ESC, '#090218', 0.55 * alfaBase);
          c.save();
          c.globalAlpha = 0.5 * alfaBase;
          c.fillStyle = '#0d0424';
          c.beginPath();
          c.ellipse(cx, cyChao, rC * 1.01, rC * 1.01 * ESC, 0, 0, TAU);
          c.fill();
          c.globalAlpha = 0.38 * alfaBase;
          c.fillStyle = '#200a4d';
          c.beginPath();
          c.ellipse(cx, cyChao, rC * 0.76, rC * 0.76 * ESC, 0, 0, TAU);
          c.fill();
          c.restore();
        }

        const alfaGeo = al * atenClimax * (1 - erAnel * 0.68);
        if (alfaGeo > 0.02) {
          c.save();
          c.translate(cx, cyChao);
          c.scale(1, ESC);
          c.globalAlpha = alfaGeo;
          c.lineCap = 'round';
          c.lineJoin = 'round';

          c.save();
          c.rotate(rotEstrela);
          const rStar = rC * 0.84;
          const trazarEstrelaCurva = () => {
            for (let g = 0; g < 2; g++) {
              c.beginPath();
              for (let i = 0; i < 3; i++) {
                const aA = (i * TAU) / 3 + (g * Math.PI) / 3;
                const aB = ((i + 1) * TAU) / 3 + (g * Math.PI) / 3;
                const aMid = (aA + aB) * 0.5;
                if (i === 0) c.moveTo(Math.cos(aA) * rStar, Math.sin(aA) * rStar);
                c.quadraticCurveTo(
                  Math.cos(aMid) * rStar * 0.34,
                  Math.sin(aMid) * rStar * 0.34,
                  Math.cos(aB) * rStar,
                  Math.sin(aB) * rStar
                );
              }
              c.closePath();
              c.stroke();
            }
            c.beginPath();
            for (let i = 0; i < 6; i++) {
              const a = (i * TAU) / 6;
              c.moveTo(Math.cos(a) * rC * 0.24, Math.sin(a) * rC * 0.24);
              c.lineTo(Math.cos(a) * rStar, Math.sin(a) * rStar);
            }
            c.stroke();
          };
          c.strokeStyle = C_OUT;
          c.lineWidth = Math.max(3.2, rC * 0.056);
          trazarEstrelaCurva();
          c.strokeStyle = intensidade > 0.65 ? C_RX_CLA : C_RX_MED;
          c.lineWidth = Math.max(1.8, rC * 0.032);
          trazarEstrelaCurva();
          c.strokeStyle = intensidade > 0.65 ? C_CI_CLA : C_BRA;
          c.lineWidth = Math.max(0.95, rC * 0.014);
          trazarEstrelaCurva();

          if (!baixa) {
            c.rotate(-rotEstrela * 2.1);
            const rMin = rC * 0.52;
            const trazarMiolo = () => {
              c.beginPath();
              for (let i = 0; i < 6; i++) {
                const aA = (i * TAU) / 6;
                const aB = ((i + 1) * TAU) / 6;
                const aM = (aA + aB) * 0.5;
                if (i === 0) c.moveTo(Math.cos(aA) * rMin, Math.sin(aA) * rMin);
                c.quadraticCurveTo(
                  Math.cos(aM) * rMin * 0.58,
                  Math.sin(aM) * rMin * 0.58,
                  Math.cos(aB) * rMin,
                  Math.sin(aB) * rMin
                );
              }
              c.closePath();
              c.stroke();
            };
            c.strokeStyle = C_OUT;
            c.lineWidth = 3.0;
            trazarMiolo();
            c.strokeStyle = C_CI_MED;
            c.lineWidth = 1.5;
            trazarMiolo();
          }
          c.restore();
          c.restore();

          const tamNo = clamp(rC * 0.066, 3.2, 7.8);
          for (let j = 0; j < 6; j++) {
            const a = rotEstrela + (j * TAU) / 6;
            const nx = cx + Math.cos(a) * rC * 0.84;
            const ny = cyChao + Math.sin(a) * rC * 0.84 * ESC;
            c.save();
            c.globalAlpha = alfaGeo;
            c.fillStyle = C_OUT;
            c.beginPath();
            c.ellipse(nx, ny, tamNo * 1.2, tamNo * 0.88, 0, 0, TAU);
            c.fill();
            c.fillStyle = j % 2 === 0 ? C_CI_MED : C_RX_MED;
            c.beginPath();
            c.ellipse(nx, ny, tamNo * 0.86, tamNo * 0.62, 0, 0, TAU);
            c.fill();
            c.fillStyle = intensidade > 0.6 ? C_PURO : C_CI_CLA;
            c.beginPath();
            c.ellipse(nx, ny, tamNo * 0.42, tamNo * 0.32, 0, 0, TAU);
            c.fill();
            c.restore();
          }
        }
      }

      aroVar(c, cx, cyChao, rC, mix(8.0, 4.4, erAnel), a0, a1, tnExt, pcs, gap, 11);
      aroVar(c, cx, cyChao, rC * 0.85, mix(3.0, 1.7, erAnel), a0, a1, tnExt, pcs, gap, 23);
      if (erAnel < 0.92) {
        aroVar(c, cx, cyChao, rC * 0.64, mix(4.6, 2.2, erAnel), a0, a1, tnInt, pcs, gap, 37);
        if (!baixa) {
          aroVar(c, cx, cyChao, rC * 0.54, mix(2.0, 1.1, erAnel), a0, a1, tnInt, pcs, gap, 51);
        }
      }

      // 12 runas esculpidas apagando uma a uma (4 ainda acesas/piscando branco em t2650!)
      const N = baixa ? 8 : 12;
      const rRuna = rC * 0.925;
      const sRuna = clamp(rC * 0.068, 3.6, 8.6);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      for (let i = 0; i < N; i++) {
        const a = (i * TAU) / N + rotRunas;
        const sa = Math.sin(a);
        if (!ehCompleto && (sa < 0) !== back) continue;
        const ord = ordemRunas[i % 12];
        const tApaga = 0.68 + (ord / 12) * 0.38;
        if (p >= tApaga) continue;
        const pertoApagar = p > tApaga - 0.045 ? (p - (tApaga - 0.045)) / 0.045 : 0;
        const alfaRuna = al * (pertoApagar > 0.72 ? 1 - (pertoApagar - 0.72) / 0.28 : 1);
        const corTraco =
          pertoApagar > 0.1
            ? C_PURO
            : p < T_DET
              ? pc > 0.5 || i % 2 === 0
                ? C_CI_CLA
                : C_RX_CLA
              : sa < 0
                ? C_RX_CLA
                : i % 2 === 0
                  ? C_CI_CLA
                  : C_BRA;

        c.save();
        c.translate(cx + Math.cos(a) * rRuna, cyChao + sa * rRuna * ESC);
        c.scale(1, Math.max(0.58, ESC + 0.1));
        c.rotate(a + Math.PI * 0.5);
        c.globalAlpha = clamp(alfaRuna, 0, 1);
        c.strokeStyle = C_OUT;
        c.lineWidth = Math.max(2.6, sRuna * 0.52);
        glifoMana(c, i, sRuna);
        c.strokeStyle = corTraco;
        c.lineWidth = Math.max(1.4, sRuna * 0.25);
        glifoMana(c, i, sRuna);
        c.restore();
      }

      c.restore();
    };

    /* ---------- 2. CHÃO TRINCADO + MARCA CHAMUSCADA ---------- */
    const desenharRachadurasChao = (
      c: CanvasRenderingContext2D,
      p: number,
      pc: number,
      pd: number,
      tSeg: number
    ) => {
      const fadeFinal = p < 0.94 ? 1 : Math.max(0, 1 - (p - 0.94) / 0.06);
      if (fadeFinal <= 0.01) return;

      c.save();
      c.translate(cx, cyChao);

      if (p >= T_DET) {
        const expCh = eOut(clamp(pd / 0.18, 0, 1));
        const alfaCh = (pd < 0.08 ? pd / 0.08 : 1 - Math.pow(pd, 1.7) * 0.52) * fadeFinal;
        if (alfaCh > 0.02) {
          c.save();
          c.globalAlpha = alfaCh * 0.54;
          c.fillStyle = '#090316';
          c.beginPath();
          suave(
            c,
            chamuscadoPts.map((pt) => ({ x: pt.x * r * 1.06 * expCh, y: pt.y * r * 1.06 * expCh }))
          );
          c.fill();
          c.globalAlpha = alfaCh * 0.46;
          c.fillStyle = '#2d0f68';
          c.beginPath();
          suave(
            c,
            chamuscadoPts.map((pt) => ({ x: pt.x * r * 0.68 * expCh, y: pt.y * r * 0.68 * expCh }))
          );
          c.fill();
          c.restore();
        }
      }

      // Rachaduras brilham forte no centro e esfriam de branco/ciano → lilás → roxo vivo até o final
      const calor =
        p < T_DET
          ? mix(0.35, 0.94, pc)
          : pd < 0.28
            ? 1
            : clamp(1 - Math.pow((pd - 0.28) / 0.72, 1.0) * 0.64, 0.36, 1);
      const calorP = clamp(calor * (0.9 + 0.1 * Math.sin(tSeg * 9.5)), 0.34, 1);

      const limRach = baixa ? 6 : rachaduras.length;
      for (let i = 0; i < limRach; i++) {
        const rc = rachaduras[i];
        let extF = 0;
        if (p < T_DET) {
          if (!rc.naCarga) continue;
          extF = eOut(clamp((pc - rc.atrasoCarga) / 0.52, 0, 1)) * 0.76;
        } else {
          extF = mix(rc.naCarga ? 0.76 : 0, 1.0, eOut(clamp(pd / 0.18, 0, 1)));
        }
        if (extF <= 0.04) continue;

        const ptsEsc = rc.pts.map((pt) => ({ x: pt.x * r * extF, y: pt.y * r * extF }));
        c.save();
        c.globalAlpha = fadeFinal * (p < T_DET ? 0.92 : 0.96);
        fissuraAfilada(c, ptsEsc, rc.larg + 2.4, 0.4, C_OUT);
        fissuraAfilada(c, ptsEsc, rc.larg * mix(0.65, 0.92, calorP), 0.35, C_RX_MED);
        fissuraAfilada(
          c,
          ptsEsc.slice(0, Math.max(2, ptsEsc.length - 1)),
          rc.larg * mix(0.38, 0.6, calorP),
          0.24,
          calorP > 0.5 ? C_CI_MED : C_RX_CLA
        );
        if (calorP > 0.35) {
          fissuraAfilada(
            c,
            ptsEsc.slice(0, Math.max(2, ptsEsc.length - 2)),
            rc.larg * 0.32 * calorP,
            0.16,
            calorP > 0.68 ? C_PURO : C_CI_CLA
          );
        }
        if (rc.ramo.length >= 2 && !baixa && extF > 0.55) {
          const ptsR = rc.ramo.map((pt) => ({ x: pt.x * r * extF, y: pt.y * r * extF }));
          fissuraAfilada(c, ptsR, rc.larg * 0.62 + 1.4, 0.3, C_OUT);
          fissuraAfilada(
            c,
            ptsR,
            rc.larg * 0.44 * Math.max(0.55, calorP),
            0.22,
            calorP > 0.46 ? C_CI_MED : C_RX_CLA
          );
        }
        c.restore();
      }

      c.restore();
    };

    /* ---------- 3. CARGA: IMPLOSÃO RADIAL DE VÁCUO (PRESERVADA) ---------- */
    const desenharRaiosSuccao = (
      c: CanvasRenderingContext2D,
      pc: number,
      tSeg: number,
      rNuc: number,
      querFrente: boolean
    ) => {
      const lim = baixa ? 10 : cfg.nivel === 'media' ? 14 : raiosSuc.length;
      for (let i = 0; i < lim; i++) {
        const rs = raiosSuc[i];
        if (rs.frente !== querFrente) continue;
        const ciclo = (tSeg * (rs.vel + pc * 0.85) + rs.fase) % 1;
        const distCauda = r * rs.distMax * mix(1.04, 0.34, ciclo);
        const distPonta = Math.max(rNuc * 0.72, distCauda - r * rs.compF * mix(0.88, 1.16, pc));
        if (distCauda - distPonta < 8) continue;

        const pts: Ponto[] = [];
        const segs = 7;
        for (let s = 0; s <= segs; s++) {
          const f = s / segs;
          const d = mix(distCauda, distPonta, f);
          const a = rs.ang + rs.bow * Math.sin(f * Math.PI);
          pts.push({
            x: cx + Math.cos(a) * d,
            y: cyNuc + Math.sin(a) * d * rs.escY
          });
        }

        const vida = Math.sin(ciclo * Math.PI);
        const al = clamp(0.56 + 0.44 * vida, 0, 1) * (querFrente ? 0.98 : 0.86);
        const lg = rs.larg * mix(0.88, 1.32, pc);
        const tons = rs.branco
          ? [C_OUT, C_CI_MED, C_CI_CLA, C_PURO]
          : rs.ciano
            ? [C_OUT, C_RX_MED, C_CI_CLA, C_PURO]
            : [C_OUT, C_RX_ESC, C_RX_CLA, C_BRA];

        fitaCel(
          c,
          pts,
          lg,
          (f) => Math.sin(Math.min(1, f * 3.8) * Math.PI * 0.5) * Math.pow(1 - f, 0.72),
          tons,
          al,
          rs.bow >= 0 ? 1 : -1,
          lg > 3.6 ? 2.2 : 1.5
        );
      }
    };

    const desenharFiosCirculo = (
      c: CanvasRenderingContext2D,
      rCirc: number,
      pc: number,
      tSeg: number,
      querFrente: boolean
    ) => {
      const rotEstrela = tSeg * (0.9 + pc * 1.9);
      for (let j = 0; j < 6; j++) {
        if (baixa && j % 2 === 1) continue;
        const a = rotEstrela + (j * TAU) / 6;
        const sa = Math.sin(a);
        if ((sa >= 0) !== querFrente) continue;
        const x0 = cx + Math.cos(a) * rCirc * 0.84;
        const y0 = cyChao + sa * rCirc * 0.84 * ESC;
        const pts: Ponto[] = [];
        for (let s = 0; s <= 8; s++) {
          const f = s / 8;
          const onda = Math.sin(f * Math.PI) * (j % 2 === 0 ? 1 : -1) * 7 * (1 - pc * 0.4);
          pts.push({
            x: mix(x0, cx, Math.pow(f, 0.92)) + Math.sin(a) * onda,
            y: mix(y0, cyNuc, Math.pow(f, 1.15)) - Math.sin(f * Math.PI) * r * 0.12
          });
        }
        fitaCel(
          c,
          pts,
          mix(3.2, 5.4, pc),
          (f) => Math.sin(f * Math.PI) * (0.45 + 0.55 * (1 - f)),
          j % 2 === 0 ? [C_OUT, C_CI_MED, C_PURO] : [C_OUT, C_RX_MED, C_CI_CLA],
          0.92,
          1,
          1.8
        );
      }
    };

    const desenharNucleoCompressao = (
      c: CanvasRenderingContext2D,
      rN: number,
      pc: number,
      tSeg: number,
      fase: 'tras' | 'corpo' | 'frente'
    ) => {
      if (rN < 2) return;

      if (fase !== 'corpo') {
        const back = fase === 'tras';
        const a0 = back ? Math.PI : 0;
        const a1 = back ? TAU : Math.PI;
        for (let h = 0; h < 2; h++) {
          const cyc = (tSeg * 1.45 + h * 0.5) % 1;
          const rH = mix(r * 0.9, rN * 1.18, eOut(cyc));
          const alH = Math.sin(cyc * Math.PI) * (0.58 + 0.38 * pc);
          c.save();
          c.globalAlpha *= alH;
          aroVar(
            c,
            cx,
            cyNuc,
            rH,
            mix(5.2, 2.2, cyc),
            a0,
            a1,
            [C_OUT, h === 0 ? C_CI_MED : C_RX_CLA, C_PURO],
            1,
            0,
            77 + h * 19,
            0.72
          );
          c.restore();
        }

        c.save();
        c.translate(cx, cyNuc);
        c.rotate(-0.18);
        aroVar(
          c,
          0,
          0,
          rN * mix(1.75, 1.24, pc),
          mix(3.6, 6.2, pc),
          a0,
          a1,
          [C_OUT, back ? C_RX_MED : C_CI_CLA, C_PURO],
          1,
          0,
          91,
          0.44
        );
        c.restore();
        return;
      }

      const nPts = 18;
      const ptsN: Vert[] = [];
      const amp = mix(0.03, 0.065, pc);
      for (let i = 0; i < nPts; i++) {
        const a = (i * TAU) / nPts;
        const k = 1 + amp * Math.sin(a * 3 + tSeg * 16) + amp * 0.45 * Math.cos(a * 5 - tSeg * 20);
        ptsN.push({ x: cx + Math.cos(a) * rN * k, y: cyNuc + Math.sin(a) * rN * k });
      }
      const desN = (esc: number, dx: number, dy: number, cor: string) => {
        c.fillStyle = cor;
        c.beginPath();
        suave(
          c,
          ptsN.map((q) => ({ x: cx + (q.x - cx) * esc + dx, y: cyNuc + (q.y - cyNuc) * esc + dy }))
        );
        c.fill();
      };

      desN(1.18, 0, 0, C_OUT);
      c.save();
      c.beginPath();
      suave(c, ptsN);
      c.fillStyle = cfg.rimLight ? C_CI_CLA : C_RX_MED;
      c.fill();
      c.clip();
      desN(0.96, rN * 0.08, rN * 0.08, pc > 0.52 ? C_RX_ESC : C_RX_MED);
      desN(0.88, rN * 0.22, rN * 0.22, '#17063a');
      desN(mix(0.76, 0.62, pc), -rN * 0.06, -rN * 0.06, pc > 0.58 ? C_RX_MED : C_RX_CLA);
      desN(mix(0.56, 0.46, pc), 0, 0, C_CI_MED);
      desN(mix(0.42, 0.38, pc), 0, 0, C_CI_CLA);
      desN(mix(0.28, 0.32, pc), 0, 0, C_PURO);
      c.restore();

      if (pc > 0.45 && !baixa) {
        const tens = (pc - 0.45) / 0.55;
        for (let k = 0; k < 6; k++) {
          const a = (k * TAU) / 6 + tSeg * 2.4;
          const comp = rN * mix(1.25, 1.95, tens);
          const ptsT: Ponto[] = [
            { x: cx + Math.cos(a) * rN * 0.72, y: cyNuc + Math.sin(a) * rN * 0.72 },
            { x: cx + Math.cos(a + 0.14) * mix(rN, comp, 0.5), y: cyNuc + Math.sin(a + 0.14) * mix(rN, comp, 0.5) },
            { x: cx + Math.cos(a) * comp, y: cyNuc + Math.sin(a) * comp }
          ];
          fitaCel(c, ptsT, mix(2.2, 4.4, tens), (f) => 1 - f, [C_OUT, C_CI_CLA, C_PURO], 0.9 * tens, 1, 1.4);
        }
      }
    };

    /* ---------- 4. EXPLOSÃO "ESTRELA EM PLENA TERRA" (ALTA, FLUIDA, SEM CORTE RETO E SEM CÚPULA) ---------- */
    /**
     * Silhueta vertical ondulante de energia estelar: mais alta que larga, línguas orgânicas
     * subindo no topo/diagonais e base curvada suavemente acompanhando a elipse do chão.
     */
    const montarPlumaEstelar = (
      rBase: number,
      tSeg: number,
      fase: number,
      ampOnd: number,
      escX: number,
      escY: number,
      offX = 0,
      offY = 0
    ): Vert[] => {
      const n = 28;
      const pts: Vert[] = [];
      for (let i = 0; i < n; i++) {
        const a = (i * TAU) / n;
        const sa = Math.sin(a);
        const ca = Math.cos(a);
        // Topo e diagonais superiores sobem em cristas ondulantes; base acompanha elipse suave do chão
        const topoF = Math.max(0, -sa);
        const baseF = Math.max(0, sa);
        const w1 = Math.sin(a * 5 - tSeg * 4.2 + fase) * 0.52;
        const w2 = Math.cos(a * 7 + tSeg * 5.6 - fase * 1.4) * 0.32;
        const w3 = Math.sin(a * 3 + tSeg * 2.5 + fase * 0.8) * 0.28;
        const onda = ampOnd * (1 + topoF * 0.55 - baseF * 0.32) * (w1 + w2 + w3);
        const perfilVert = 1 + topoF * 0.18 - baseF * 0.24;
        const rr = rBase * (perfilVert + onda);
        pts.push({
          x: cx + offX + ca * rr * escX,
          y: cyExp + offY + sa * rr * escY
        });
      }
      return pts;
    };

    /** Fita/língua interna assimétrica em S (esculpe energia sem anéis concêntricos). */
    const desenharLinguaInterna = (
      c: CanvasRenderingContext2D,
      ang: number,
      comp: number,
      larg: number,
      curv: number,
      cor: string,
      al: number
    ) => {
      const pts: Ponto[] = [];
      for (let s = 0; s <= 10; s++) {
        const u = s / 10;
        const aU = ang + curv * Math.sin(u * Math.PI * 1.15);
        const d = mix(comp * 0.08, comp, u);
        pts.push({
          x: cx + Math.cos(aU) * d * 0.86,
          y: cyExp + Math.sin(aU) * d * 1.08
        });
      }
      fitaCel(
        c,
        pts,
        larg,
        (f) => Math.sin(Math.min(1, f * 3.0) * Math.PI * 0.5) * Math.pow(1 - f, 0.72),
        [cor, cor],
        al,
        curv >= 0 ? 1 : -1,
        0
      );
    };

    const desenharJatosS = (
      c: CanvasRenderingContext2D,
      pd: number,
      tSeg: number,
      erM: number,
      querFrente: boolean
    ) => {
      const fadeJ =
        pd < 0.03 ? pd / 0.03 : pd < 0.36 ? 1 : Math.pow(Math.max(0, 1 - (pd - 0.36) / 0.38), 1.2);
      if (fadeJ <= 0.02) return;
      const limJ = baixa ? 8 : jatosExp.length;
      for (let i = 0; i < limJ; i++) {
        const j = jatosExp[i];
        if (j.frente !== querFrente) continue;
        if (baixa && !j.princ) continue;
        const pj = clamp((pd - j.atraso) / 0.66, 0, 1);
        if (pj <= 0.01) continue;
        const extJ = eOut(clamp(pj / 0.2, 0, 1)) * (1 - Math.max(0, pj - 0.56) * 0.8);
        const comp = r * j.compF * extJ;
        const rIni = r * (querFrente ? 0.14 : 0.2) + Math.max(0, pj - 0.46) * r * 0.34;
        if (comp <= rIni + 8) continue;

        const ptsJ: Ponto[] = [];
        const passos = j.princ ? 16 : 10;
        for (let s = 0; s <= passos; s++) {
          const u = s / passos;
          const sCurve = j.curv * Math.pow(u, 1.12) + j.sAmp * Math.sin(u * Math.PI * 1.45 - tSeg * 2.4);
          const aU = j.ang + tSeg * 0.2 + sCurve;
          const dist = mix(rIni, comp, u);
          ptsJ.push({
            x: cx + Math.cos(aU) * dist * 0.96,
            y: cyExp + Math.sin(aU) * dist * 0.92
          });
        }
        const lg = r * j.largF * (1 - Math.max(0, pj - 0.46) * 0.78);
        const tons = j.princ
          ? j.ciano
            ? [C_LINHA_ENERGIA, C_RX_MED, C_CI_MED, C_CI_CLA]
            : [C_LINHA_ENERGIA, C_RX_ESC, C_RX_MED, C_RX_CLA]
          : [C_LINHA_ENERGIA, C_RX_MED, j.ciano ? C_CI_CLA : C_RX_CLA];

        fitaCel(
          c,
          ptsJ,
          lg,
          (f) => Math.sin(Math.min(1, f * 3.4) * Math.PI * 0.5) * Math.pow(1 - f, 0.94),
          tons,
          fadeJ * (j.princ ? 0.96 : 0.88),
          j.curv >= 0 ? 1 : -1,
          erM < 0.6 ? (j.princ ? 1.8 : 1.3) : 0
        );

        if (j.princ && !baixa && erM < 0.65) {
          fitaCel(
            c,
            ptsJ.slice(0, Math.max(4, Math.floor(ptsJ.length * 0.78))),
            lg * 0.28,
            (f) => Math.sin(Math.min(1, f * 4) * Math.PI * 0.5) * Math.pow(1 - f, 1.1),
            [C_PURO, C_PURO],
            fadeJ * 0.94,
            j.curv >= 0 ? 1 : -1,
            0
          );
        }
      }
    };

    const desenharEstrelaExplosao = (
      c: CanvasRenderingContext2D,
      pd: number,
      exp: number,
      tSeg: number
    ) => {
      const fadeM =
        pd < 0.035 ? pd / 0.035 : pd < 0.38 ? 1 : Math.pow(Math.max(0, 1 - (pd - 0.38) / 0.34), 1.25);
      const erM = pd < 0.32 ? 0 : clamp((pd - 0.32) / 0.4, 0, 1);

      // 4a. Fusão orgânica da base no chão: saia elíptica luminosa + 7 línguas rasteiras (ZERO linha reta!)
      if (fadeM > 0.02) {
        const rBase = r * mix(0.36, 0.58, exp) * (1 - erM * 0.42);
        c.save();
        c.globalAlpha *= fadeM;
        c.save();
        c.translate(cx, cyChao);
        c.scale(1, ESC);
        const gSaia = c.createRadialGradient(0, 0, rBase * 0.1, 0, 0, rBase * 1.18);
        gSaia.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
        gSaia.addColorStop(0.45, 'rgba(156, 248, 255, 0.66)');
        gSaia.addColorStop(0.76, 'rgba(114, 48, 232, 0.42)');
        gSaia.addColorStop(1, 'rgba(46, 16, 104, 0)');
        c.fillStyle = gSaia;
        c.beginPath();
        c.arc(0, 0, rBase * 1.18, 0, TAU);
        c.fill();
        c.restore();

        const limL = baixa ? 4 : linguasBase.length;
        for (let i = 0; i < limL; i++) {
          const lb = linguasBase[i];
          const compL = r * lb.compF * exp * (1 - erM * 0.45);
          const ptsL: Ponto[] = [];
          for (let s = 0; s <= 8; s++) {
            const u = s / 8;
            const aU = lb.ang + tSeg * 0.25 + lb.curv * Math.pow(u, 1.15);
            const d = mix(r * 0.12, compL, u);
            ptsL.push({
              x: cx + Math.cos(aU) * d,
              y: cyChao + Math.sin(aU) * d * ESC - Math.sin(u * Math.PI) * r * 0.05
            });
          }
          fitaCel(
            c,
            ptsL,
            r * lb.largF * (1 - erM * 0.35),
            (f) => Math.sin(Math.min(1, f * 3.2) * Math.PI * 0.5) * Math.pow(1 - f, 0.85),
            lb.ciano ? [C_LINHA_ENERGIA, C_RX_MED, C_CI_MED, C_CI_CLA] : [C_LINHA_ENERGIA, C_RX_ESC, C_RX_CLA, C_BRA],
            0.84,
            lb.curv >= 0 ? 1 : -1,
            1.2
          );
        }
        c.restore();
      }

      // 4b. Jatos S-curvos de fundo (saem bem além da pluma em várias direções)
      desenharJatosS(c, pd, tSeg, erM, false);

      // 4c. Coroa de raios curvos luminosos (identidade "estrela em plena terra", ZERO triângulo reto)
      if (fadeM > 0.02 && !baixa) {
        c.save();
        c.globalAlpha *= fadeM * 0.92;
        for (let i = 0; i < raiosCoroa.length; i++) {
          const rc = raiosCoroa[i];
          const compR = r * rc.compF * exp * (1 - erM * 0.4);
          if (compR < 16) continue;
          const ptsR: Ponto[] = [];
          for (let s = 0; s <= 10; s++) {
            const u = s / 10;
            const aU = rc.ang + tSeg * 0.16 + rc.curv * Math.pow(u, 1.25);
            const d = mix(r * 0.1, compR, u);
            ptsR.push({
              x: cx + Math.cos(aU) * d * 0.94,
              y: cyExp + Math.sin(aU) * d * 0.98
            });
          }
          fitaCel(
            c,
            ptsR,
            r * rc.largF * (1 - erM * 0.3),
            (f) => Math.sin(Math.min(1, f * 4.5) * Math.PI * 0.5) * Math.pow(1 - f, 1.08),
            rc.ciano ? [C_CI_MED, C_CI_CLA, C_PURO] : [C_RX_CLA, C_BRA, C_PURO],
            0.9,
            rc.curv >= 0 ? 1 : -1,
            0
          );
        }
        c.restore();
      }

      if (fadeM <= 0.02) return;

      // 4d. Pluma estelar vertical (mais alta que larga, contorno fino, violeta translúcido, tons esculpidos!)
      const rEst = r * mix(0.42, 0.66, exp) * (1 - erM * 0.42);
      if (rEst < 4) return;

      c.save();
      c.globalAlpha *= fadeM;

      // Contorno fino energético (não contorno preto grosso de rocha!)
      if (erM < 0.58) {
        c.save();
        c.globalAlpha *= 0.72;
        c.fillStyle = C_LINHA_ENERGIA;
        c.beginPath();
        suave(c, montarPlumaEstelar(rEst * 1.028, tSeg, 0, 0.22, 0.8, 1.15), 0.23);
        c.fill();
        c.restore();
      }

      // Corpo externo violeta translúcido com recortes orgânicos (evenodd + clip)
      c.save();
      c.beginPath();
      suave(c, montarPlumaEstelar(rEst, tSeg, 0, 0.22, 0.78, 1.14), 0.23);
      if (!baixa && pd > 0.03) {
        const qRec = cfg.nivel === 'alta' ? 5 : 3;
        for (let k = 0; k < qRec; k++) {
          const fb = (tSeg * 0.85 + k * 0.21) % 1;
          const vb = Math.sin(fb * Math.PI);
          if (vb <= 0.2) continue;
          const aR = k * (TAU / qRec) - Math.PI * 0.5 + tSeg * 0.55;
          const dR = rEst * mix(0.46, 0.84, fb);
          recorteGota(
            c,
            cx + Math.cos(aR) * dR * 0.78,
            cyExp + Math.sin(aR) * dR * 1.06,
            rEst * 0.11 * vb * (0.72 + erM * 0.8),
            rEst * 0.22 * vb * (0.72 + erM * 0.8),
            aR + Math.PI * 0.45,
            0.34
          );
        }
      }
      c.save();
      c.globalAlpha *= 0.82;
      c.fillStyle = C_RX_MED;
      c.fill('evenodd');
      c.restore();
      c.clip('evenodd');

      // Tons internos ESCULPIDOS ASSIMÉTRICOS (línguas de plasma subindo — ZERO anéis concêntricos!)
      desenharLinguaInterna(c, -Math.PI * 0.55 + Math.sin(tSeg * 3) * 0.1, rEst * 1.12, rEst * 0.56, 0.36, C_RX_CLA, 0.86);
      desenharLinguaInterna(c, -Math.PI * 0.22, rEst * 0.96, rEst * 0.46, -0.4, C_RX_CLA, 0.82);
      desenharLinguaInterna(c, -Math.PI * 0.82, rEst * 0.94, rEst * 0.46, 0.42, C_RX_CLA, 0.82);
      desenharLinguaInterna(c, Math.PI * 0.24, rEst * 0.78, rEst * 0.42, -0.34, C_RX_CLA, 0.76);
      desenharLinguaInterna(c, Math.PI * 0.76, rEst * 0.78, rEst * 0.42, 0.34, C_RX_CLA, 0.76);

      // Línguas internas ciano saturado e ciano claro serpenteando para cima e lados
      desenharLinguaInterna(c, -Math.PI * 0.48 - Math.sin(tSeg * 3.8) * 0.08, rEst * 0.96, rEst * 0.44, -0.34, C_CI_MED, 0.9);
      desenharLinguaInterna(c, -Math.PI * 0.16, rEst * 0.76, rEst * 0.36, 0.38, C_CI_MED, 0.88);
      desenharLinguaInterna(c, -Math.PI * 0.84, rEst * 0.76, rEst * 0.36, -0.36, C_CI_MED, 0.88);
      desenharLinguaInterna(c, Math.PI * 0.42, rEst * 0.62, rEst * 0.36, 0.3, C_CI_MED, 0.82);
      desenharLinguaInterna(c, Math.PI * 0.6, rEst * 0.62, rEst * 0.36, -0.3, C_CI_MED, 0.82);

      // Núcleo interno ciano claro assimétrico com recortes de contraste
      c.save();
      c.beginPath();
      suave(c, montarPlumaEstelar(rEst * 0.64, -tSeg * 1.4, 2.4, 0.24, 0.82, 1.06, -rEst * 0.03, -rEst * 0.06), 0.24);
      if (!baixa) {
        for (let k = 0; k < 3; k++) {
          const aI = (k * TAU) / 3 - tSeg * 1.1;
          recorteGota(
            c,
            cx + Math.cos(aI) * rEst * 0.34,
            cyExp + Math.sin(aI) * rEst * 0.38,
            rEst * 0.075,
            rEst * 0.15,
            aI + 0.6,
            0.3
          );
        }
      }
      c.globalAlpha *= 0.92;
      c.fillStyle = C_CI_CLA;
      c.fill('evenodd');
      c.restore();

      c.restore();

      // 4e. Grande núcleo branco-ciano radiante com gradiente orgânico + labaredas brancas vivas
      const rCore = rEst * mix(0.82, 0.62, clamp(pd / 0.48, 0, 1)) * (0.95 + 0.05 * Math.sin(tSeg * 24));
      if (rCore > 3) {
        const gCore = c.createRadialGradient(cx, cyExp, 0, cx, cyExp, rCore);
        gCore.addColorStop(0, '#ffffff');
        gCore.addColorStop(0.36, 'rgba(246, 253, 255, 0.98)');
        gCore.addColorStop(0.66, 'rgba(148, 248, 255, 0.78)');
        gCore.addColorStop(1, 'rgba(114, 48, 232, 0)');
        c.fillStyle = gCore;
        c.beginPath();
        suave(c, montarPlumaEstelar(rCore, tSeg * 1.5, 0.9, 0.18, 0.86, 1.08), 0.24);
        c.fill();

        // 4 línguas branco-puras saindo do coração para cima e diagonais
        desenharLinguaInterna(c, -Math.PI * 0.52, rCore * 0.96, rCore * 0.34, 0.28, C_PURO, 0.92);
        desenharLinguaInterna(c, -Math.PI * 0.24, rCore * 0.82, rCore * 0.26, -0.32, C_PURO, 0.86);
        desenharLinguaInterna(c, -Math.PI * 0.78, rCore * 0.82, rCore * 0.26, 0.32, C_PURO, 0.86);
        desenharLinguaInterna(c, Math.PI * 0.46, rCore * 0.58, rCore * 0.28, -0.24, C_BRA, 0.78);
      }

      // 4f. Jatos S-curvos frontais varrendo por cima da aura violeta (curvas em S 100% visíveis!)
      desenharJatosS(c, pd, tSeg, erM, true);

      c.restore();
    };

    /* ---------- 5. FITAS E VOLUTAS LUMINOSAS ASCENDENTES (FINAL COESO FOCADO NO CENTRO) ---------- */
    const extrairFitaAscendente = (
      fita: (typeof fitasFinais)[number],
      u: number,
      tSeg: number,
      querFrente: boolean
    ): Ponto[][] => {
      const segs: Ponto[][] = [];
      let atual: Ponto[] = [];
      const passos = baixa ? 18 : 28;
      const altBase = u * r * fita.velSub * 0.4;
      const compAlt = r * mix(0.54, 0.72, Math.sin(u * Math.PI * 0.82));
      for (let s = 0; s <= passos; s++) {
        const f = s / passos;
        const a = fita.angBase + tSeg * fita.velAng + f * 2.25;
        // Converge suavemente para o centro ao subir (coluna focada, não dispersa!)
        const dist = r * fita.rBaseF * mix(1.0, 0.4, f) * mix(1.06, 0.78, u);
        const sa = Math.sin(a);
        const ehFrente = sa >= 0;
        const px = cx + Math.cos(a) * dist;
        const py = cyChao - r * 0.04 - altBase - f * compAlt + sa * dist * 0.44;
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

    /* ---------- 6. ARCOS DE MANA RASTEJANDO PELO CHÃO (HIERÁRQUICOS) ---------- */
    const desenharArcoChao = (
      c: CanvasRenderingContext2D,
      def: (typeof arcosChao)[number],
      pd: number,
      exp: number,
      fq: number
    ) => {
      if (pd > 0.64) return;
      const al = pd < 0.08 ? pd / 0.08 : Math.pow(Math.max(0, 1 - (pd - 0.08) / 0.56), 1.15);
      if (al <= 0.02) return;
      const rg = mkRng(fq * 23 + def.sem);
      const comp = r * def.compF * exp;
      const pts: Ponto[] = [];
      const segs = 7;
      for (let i = 0; i <= segs; i++) {
        const f = i / segs;
        const a = def.ang + def.curv * Math.pow(f, 1.15) + (rg() - 0.5) * 0.14 * Math.sin(f * Math.PI);
        const d = mix(r * 0.24, comp, f);
        pts.push({
          x: cx + Math.cos(a) * d,
          y: cyChao + Math.sin(a) * d * ESC - Math.sin(f * Math.PI) * 5
        });
      }
      const w0 = mix(8.0, 3.6, pd / 0.64);
      c.save();
      c.globalAlpha *= al;
      fissuraAfilada(c, pts, w0 + 2.8, 0.7, C_OUT);
      fissuraAfilada(c, pts, w0, 0.45, def.ciano ? C_CI_MED : C_RX_MED);
      fissuraAfilada(c, pts, w0 * 0.56, 0.28, def.ciano ? C_CI_CLA : C_RX_CLA);
      fissuraAfilada(c, pts, w0 * 0.28, 0.15, C_PURO);

      if (!baixa && pts.length >= 5) {
        const q = pts[3];
        const aR = def.ang + (def.curv >= 0 ? 1 : -1) * mix(0.45, 0.85, rg());
        const lR = comp * 0.36;
        const ptsR: Ponto[] = [
          q,
          {
            x: q.x + Math.cos(aR) * lR * 0.52 + (rg() - 0.5) * 8,
            y: q.y + Math.sin(aR) * lR * 0.52 * ESC
          },
          { x: q.x + Math.cos(aR + 0.15) * lR, y: q.y + Math.sin(aR + 0.15) * lR * ESC }
        ];
        fissuraAfilada(c, ptsR, w0 * 0.48 + 1.8, 0.35, C_OUT);
        fissuraAfilada(c, ptsR, w0 * 0.38, 0.22, C_CI_CLA);
      }
      c.restore();
    };

    /* ---------- 7. TRÊS ONDAS DE CHOQUE ELÍPTICAS PROTAGONISTAS DO CHÃO (ZERO CORTE RETO!) ---------- */
    const desenharOndasChoque = (
      c: CanvasRenderingContext2D,
      pd: number,
      metade: 'tras' | 'frente',
      fq: number
    ) => {
      const back = metade === 'tras';
      // Back sobrepõe levemente os flancos; front afina suavemente nas pontas → ZERO corte horizontal!
      const a0 = back ? Math.PI - 0.14 : 0.04;
      const a1 = back ? TAU + 0.14 : Math.PI - 0.04;
      // Calibradas para aparecerem super legíveis, separadas entre si e do círculo (1.02 r) em t1100, t1500 e t1900!
      const ondas = [
        { t0: 0.0, dur: 0.56, rIni: 0.46, rMax: 1.38, esp: 17.0, cor: C_CI_MED, br: C_PURO },
        { t0: 0.16, dur: 0.56, rIni: 0.4, rMax: 1.28, esp: 15.0, cor: C_RX_CLA, br: C_PURO },
        { t0: 0.22, dur: 0.56, rIni: 0.38, rMax: 1.22, esp: 13.0, cor: C_CI_CLA, br: C_PURO }
      ];
      for (let w = 0; w < ondas.length; w++) {
        if (baixa && w === 2) continue;
        const oW = ondas[w];
        if (pd < oW.t0 || pd > oW.t0 + oW.dur) continue;
        const pw = (pd - oW.t0) / oW.dur;
        const rO = r * mix(oW.rIni, oW.rMax, eOut(pw));
        const er = pw < 0.4 ? 0 : clamp((pw - 0.4) / 0.6, 0, 1);
        const al = pw < 0.05 ? pw / 0.05 : Math.pow(Math.max(0, 1 - (pw - 0.05) / 0.95), 0.78);
        c.save();
        c.globalAlpha *= al;
        aroVar(
          c,
          cx,
          cyChao,
          rO,
          mix(oW.esp, 4.2, pw) * (back ? 0.86 : 1.16),
          a0,
          a1,
          [er < 0.6 ? C_LINHA_ENERGIA : null, oW.cor, oW.br],
          er > 0.06 ? 4 : 1,
          er * 0.66,
          fq * 0.25 + w * 41,
          ESC,
          !back
        );
        c.restore();
      }
    };

    /* ---------- 8. LASCAS DE ROCHA IRREGULARES + MOTAS LUMINOSAS ---------- */
    const desenharRochaCel = (
      c: CanvasRenderingContext2D,
      rx: number,
      ry: number,
      tam: number,
      rot: number,
      pts: Ponto[],
      tom: number,
      rim: number,
      rimCiano: boolean,
      al: number
    ) => {
      if (tam < 1.2 || al <= 0.02) return;
      c.save();
      c.translate(rx, ry);
      c.rotate(rot);
      c.globalAlpha *= clamp(al, 0, 1);
      c.fillStyle = C_OUT;
      trazarPoli(c, pts, tam * 1.18);
      c.fill();
      c.save();
      trazarPoli(c, pts, tam);
      c.fillStyle = C_ROC[0];
      c.fill();
      c.clip();
      c.save();
      c.translate(-tam * 0.14, -tam * 0.22);
      trazarPoli(c, pts, tam * 0.9);
      c.fillStyle = tom === 0 ? C_ROC[1] : C_ROC[2];
      c.fill();
      c.restore();
      if (rim > 0.1 && cfg.rimLight) {
        c.globalAlpha *= clamp(rim, 0, 1);
        c.fillStyle = rimCiano ? C_CI_CLA : C_RX_CLA;
        c.beginPath();
        c.arc(-tam * 0.34, -tam * 0.34, tam * 0.52, 0, TAU);
        c.fill();
      }
      c.restore();
      c.restore();
    };

    const desenharMotas = (c: CanvasRenderingContext2D, aditivo: boolean, fadeFinal: number) => {
      for (const m of motas) {
        if (m.aditivo !== aditivo) continue;
        const t = clamp(m.vida / m.vidaMax, 0, 1);
        const al = (t < 0.12 ? t / 0.12 : Math.pow(Math.max(0, 1 - (t - 0.12) / 0.88), 1.04)) * fadeFinal;
        const tm = m.tam * (1 - t * 0.36);
        if (tm <= 0.5 || al <= 0.02) continue;
        const mx = m.flutua ? m.x + Math.sin(m.vida * 4.4 + m.fase) * m.amp : m.x;
        const ang = m.flutua ? -Math.PI * 0.5 : Math.atan2(m.vy, m.vx);
        c.save();
        c.translate(mx, m.y);
        c.rotate(ang);
        c.globalAlpha *= al;
        if (!aditivo) {
          c.fillStyle = C_OUT;
          c.beginPath();
          c.moveTo(tm * 1.8, 0);
          c.lineTo(0, -tm * 0.76);
          c.lineTo(-tm * 1.5, 0);
          c.lineTo(0, tm * 0.76);
          c.closePath();
          c.fill();
        }
        c.fillStyle = m.branca ? C_BRA : m.ciano ? C_CI_CLA : C_RX_CLA;
        c.beginPath();
        c.moveTo(tm * 1.55, 0);
        c.lineTo(0, -tm * 0.54);
        c.lineTo(-tm * 1.3, 0);
        c.lineTo(0, tm * 0.54);
        c.closePath();
        c.fill();
        c.fillStyle = C_PURO;
        c.beginPath();
        c.ellipse(tm * 0.14, 0, Math.max(0.4, tm * 0.58), Math.max(0.25, tm * 0.26), 0, 0, TAU);
        c.fill();
        c.restore();
      }
    };

    /* ---------- LOOP DE QUADRO ---------- */
    const quadro = (
      ctx: CanvasRenderingContext2D,
      tMs: number,
      p: number,
      dt: number,
      cf: ConfigCel
    ) => {
      cfg = cf;
      baixa = cf.nivel === 'baixa';

      const tSeg = tMs / 1000;
      const fq = flipbook(tMs, cf.fpsFlipbook).quadro;
      const emCarga = p < T_DET;
      const pc = clamp(p / T_DET, 0, 1);
      const pd = clamp((p - T_DET) / (1 - T_DET), 0, 1);
      const exp = eOut(clamp(pd / 0.2, 0, 1));
      const fadeFinal = p < 0.96 ? 1 : Math.max(0, 1 - (p - 0.96) / 0.04);
      const fadeGlobal = p < 0.96 ? 1 : Math.max(0, 1 - (p - 0.96) / 0.04);

      // Círculo arcano: contrai (0.94 → 0.34 r) → abre gigante (1.02 r) → encolhe suavemente (0.80 r)
      const rCirc = emCarga
        ? mix(r * 0.94, r * 0.34, eInOut(pc))
        : p < 0.5
          ? mix(r * 0.34, r * 1.02, eBack((p - T_DET) / 0.14))
          : p < 0.74
            ? r * 1.02
            : mix(r * 1.02, r * 0.8, eInOut((p - 0.74) / 0.26));

      const alfaCirc = p < 0.06 ? p / 0.06 : p < 0.95 ? 1 : Math.max(0, 1 - (p - 0.95) / 0.05);

      const rNucCarga =
        r *
        (pc < 0.18 ? mix(0.14, 0.26, eOut(pc / 0.18)) : mix(0.26, 0.11, eInOut((pc - 0.18) / 0.82))) *
        (0.96 + 0.04 * Math.sin(tSeg * 36));

      // Atualiza partículas físicas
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
          rc.vz -= 560 * dt;
          rc.z += rc.vz * dt;
          if (rc.z <= 0) {
            rc.z = 0;
            if (Math.abs(rc.vz) > 36) {
              rc.vz = -rc.vz * 0.32;
              rc.vx *= 0.62;
              rc.vy *= 0.62;
              rc.vRot *= 0.58;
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

      for (let i = nevoas.length - 1; i >= 0; i--) {
        const n = nevoas[i];
        n.vida += dt;
        if (n.vida >= n.vidaMax) {
          nevoas.splice(i, 1);
          continue;
        }
        const atr = Math.pow(0.95, dt * 60);
        n.vx *= atr;
        n.vy = n.vy * atr - n.subida * dt * 0.65;
        n.x += n.vx * dt;
        n.y += n.vy * dt;
      }

      for (let i = motas.length - 1; i >= 0; i--) {
        const m = motas[i];
        m.vida += dt;
        if (m.vida >= m.vidaMax) {
          motas.splice(i, 1);
          continue;
        }
        if (m.flutua) {
          m.x += m.vx * dt;
          m.y += m.vy * dt;
        } else {
          const atr = Math.pow(0.94, dt * 60);
          m.vx *= atr;
          m.vy *= atr;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
        }
      }

      // Emissão na implosão
      if (emCarga) {
        acumCarga += dt;
        if (acumCarga > (baixa ? 0.06 : 0.018)) {
          acumCarga = 0;
          const a = Math.random() * TAU;
          const d = r * mix(0.76, 1.2, Math.random());
          const sx = cx + Math.cos(a) * d;
          const sy = cyNuc + Math.sin(a) * d * 0.72;
          motas.push({
            x: sx,
            y: sy,
            vx: (cx - sx) * 2.8,
            vy: (cyNuc - sy) * 2.8,
            tam: mix(2.4, 4.8, Math.random()),
            vida: 0,
            vidaMax: 0.32,
            fase: a,
            amp: 0,
            ciano: Math.random() > 0.42,
            branca: Math.random() > 0.68,
            flutua: false,
            aditivo: true
          });
        }
      }

      // Detonação (p >= T_DET): lascas + névoa periférica levantada pela 1ª onda + motas
      if (!emCarga && !detonou) {
        detonou = true;
        const rgD = mkRng(7331);
        const qRochas = Math.max(6, Math.round(18 * cf.fatorParticulas));
        for (let k = 0; k < qRochas; k++) {
          const a = (k * TAU) / qRochas + (rgD() - 0.5) * 0.36;
          const ehLasca = k % 3 !== 0;
          const vel = mix(ehLasca ? 105 : 62, ehLasca ? 240 : 158, rgD());
          rochas.push({
            x: cx + Math.cos(a) * r * 0.28,
            y: cyChao + Math.sin(a) * r * 0.16,
            z: mix(6, 16, rgD()),
            vx: Math.cos(a) * vel,
            vy: Math.sin(a) * vel * 0.56,
            vz: mix(145, 290, rgD()),
            tam: ehLasca ? mix(2.8, 5.2, rgD()) : mix(4.8, 8.0, rgD()),
            rot: rgD() * TAU,
            vRot: (rgD() - 0.5) * 14,
            vida: 0,
            vidaMax: mix(1.0, 1.55, rgD()),
            assentada: false,
            tomIdx: k % 3,
            pts: gerarPoliRocha(rgD, ehLasca),
            ciano: k % 2 === 0
          });
        }
        emitirNevoa(Math.max(3, Math.round(5 * cf.fatorParticulas)), 0.88, 1.2, 0.36, 0.88, false);

        const qMot = Math.max(12, Math.round(32 * cf.fatorParticulas));
        for (let k = 0; k < qMot; k++) {
          const a = (k * TAU) / qMot + (rgD() - 0.5) * 0.26;
          const v = mix(125, 320, rgD());
          motas.push({
            x: cx + Math.cos(a) * 14,
            y: cyExp + Math.sin(a) * 10,
            vx: Math.cos(a) * v,
            vy: Math.sin(a) * v * 0.68 - mix(15, 55, rgD()),
            tam: mix(3.0, 6.2, rgD()),
            vida: 0,
            vidaMax: mix(0.4, 0.9, rgD()),
            fase: k,
            amp: 0,
            ciano: k % 2 === 0,
            branca: k % 3 === 0,
            flutua: false,
            aditivo: k % 4 !== 0
          });
        }
      }

      // 2ª onda levanta névoa na borda; transição (pd > 0.42) cria massa luminosa focada no centro!
      if (pd > 0.16 && !onda2Emitiu) {
        onda2Emitiu = true;
        emitirNevoa(Math.max(3, Math.round(4 * cf.fatorParticulas)), 0.82, 1.14, 0.38, 0.9, false);
      }
      if (pd > 0.42 && !onda3Emitiu) {
        onda3Emitiu = true;
        emitirNevoa(Math.max(4, Math.round(7 * cf.fatorParticulas)), 0.06, 0.44, 0.56, 1.24, true);
      }

      // Emissão contínua no final: massa luminosa concentrada no centro + motas grandes subindo!
      if (!emCarga && p < 0.96) {
        acumNevoa += dt;
        const cadNev = p > 0.62 ? (baixa ? 0.24 : 0.11) : (baixa ? 0.5 : 0.28);
        if (acumNevoa > cadNev) {
          acumNevoa = 0;
          if (p > 0.62) {
            emitirNevoa(1, 0.05, 0.44, 0.56, 1.24, true);
          } else {
            emitirNevoa(1, 0.54, 0.96, 0.34, 0.9, false);
          }
        }
        acumMotaFinal += dt;
        if (acumMotaFinal > (baixa ? 0.05 : 0.018)) {
          acumMotaFinal = 0;
          const a = Math.random() * TAU;
          const d = r * (p > 0.65 ? mix(0.04, 0.56, Math.random()) : mix(0.12, 0.88, Math.random()));
          motas.push({
            x: cx + Math.cos(a) * d,
            y: cyChao + Math.sin(a) * d * ESC - mix(2, 22, Math.random()),
            vx: (Math.random() - 0.5) * 10,
            vy: -mix(40, 88, Math.random()),
            tam: mix(3.6, 7.0, Math.random()),
            vida: 0,
            vidaMax: mix(0.7, 1.25, Math.random()),
            fase: Math.random() * TAU,
            amp: mix(4, 10, Math.random()),
            ciano: Math.random() > 0.38,
            branca: Math.random() > 0.6,
            flutua: true,
            aditivo: Math.random() > 0.22
          });
        }
      }

      // Cada runa solta partículas grandes de mana ao se apagar
      if (p >= 0.68) {
        const rotR = tSeg * 0.45;
        for (let i = 0; i < 12; i++) {
          const ord = ordemRunas[i];
          const tAp = 0.68 + (ord / 12) * 0.38;
          if (p >= tAp && !runaApagou[i]) {
            runaApagou[i] = true;
            const a = (i * TAU) / 12 + rotR;
            const rx = cx + Math.cos(a) * rCirc * 0.925;
            const ry = cyChao + Math.sin(a) * rCirc * 0.925 * ESC;
            for (let q = 0; q < (baixa ? 1 : 2); q++) {
              motas.push({
                x: rx + (Math.random() - 0.5) * 6,
                y: ry,
                vx: (Math.random() - 0.5) * 12,
                vy: -mix(48, 86, Math.random()),
                tam: mix(3.8, 6.2, Math.random()),
                vida: 0,
                vidaMax: mix(0.55, 0.9, Math.random()),
                fase: i,
                amp: mix(4, 9, Math.random()),
                ciano: q === 0,
                branca: q === 1,
                flutua: true,
                aditivo: true
              });
            }
          }
        }
      }

      const shCarga = emCarga ? Math.pow(pc, 2.5) * 2.8 : 0;
      const shDet = !emCarga && pd < 0.26 ? Math.pow(1 - pd / 0.26, 1.4) * 7.2 : 0;
      const sh = Math.max(shCarga, shDet) * (baixa ? 0.5 : 1);
      const sx = sh ? Math.sin(tMs * 0.16) * sh : 0;
      const sy = sh ? Math.cos(tMs * 0.21) * sh * 0.85 : 0;

      const uFinal = clamp((p - 0.58) / 0.42, 0, 1);

      ctx.save();
      ctx.translate(sx, sy);

      pipeline(ctx, {
        // CAMADA 1: Chão trincado + círculo (na carga: trás; na explosão: inteiro no plano do chão → ZERO corte reto!) + ondas (trás)
        fundoEscuro: () => {
          desenharRachadurasChao(ctx, p, pc, pd, tSeg);

          if (emCarga) {
            desenharCirculoMana(ctx, rCirc, p, pc, tSeg, alfaCirc, 'tras');

            const limP = baixa ? 6 : pedrinhasCarga.length;
            for (let i = 0; i < limP; i++) {
              const pdC = pedrinhasCarga[i];
              const a = pdC.ang + pc * 0.28;
              if (Math.sin(a) >= 0) continue;
              const d = r * pdC.distF * mix(1.04, 0.28, Math.pow(pc, 1.25));
              const alt = r * pdC.altMax * eOut(pc);
              desenharRochaCel(
                ctx,
                cx + Math.cos(a) * d,
                cyChao + Math.sin(a) * d * ESC - alt,
                pdC.tam * 0.88,
                pdC.rot + tSeg * pdC.vRot,
                pdC.pts,
                pdC.tom,
                pc * 0.85,
                i % 2 === 0,
                clamp(pc * 2.4, 0, 0.92)
              );
            }

            desenharFiosCirculo(ctx, rCirc, pc, tSeg, false);
            desenharRaiosSuccao(ctx, pc, tSeg, rNucCarga, false);
            desenharNucleoCompressao(ctx, rNucCarga, pc, tSeg, 'tras');
          } else {
            // Todo o círculo arcano fica no plano do chão (abaixo da explosão) — elimina o corte reto horizontal!
            desenharCirculoMana(ctx, rCirc, p, pc, tSeg, alfaCirc, 'completo');
            desenharOndasChoque(ctx, pd, 'tras', fq);
            for (const ac of arcosChao) {
              if (!ac.frente) desenharArcoChao(ctx, ac, pd, exp, fq);
            }

            for (const rc of rochas) {
              const t = clamp(rc.vida / rc.vidaMax, 0, 1);
              const al = (t < 0.78 ? 1 : Math.max(0, 1 - (t - 0.78) / 0.22)) * fadeGlobal;
              const altF = clamp(1 - rc.z / 160, 0.35, 1);
              const tm = rc.tam * altF;
              if (tm <= 1 || al <= 0.02) continue;
              ctx.save();
              ctx.globalAlpha = al * mix(0.22, 0.44, altF);
              ctx.fillStyle = '#090316';
              ctx.beginPath();
              ctx.ellipse(rc.x, rc.y + 3, tm * 1.05, tm * 0.48, 0, 0, TAU);
              ctx.fill();
              ctx.restore();
            }

            // Fitas luminosas ascendentes (trás) em coluna coesa no centro até t2650
            if (uFinal > 0.01) {
              const limA = baixa ? 3 : fitasFinais.length;
              for (let i = 0; i < limA; i++) {
                const ff = fitasFinais[i];
                const uf = clamp((uFinal - ff.atraso) / (1 - ff.atraso), 0, 1);
                if (uf <= 0.01) continue;
                const alF =
                  (uf < 0.14 ? uf / 0.14 : Math.pow(Math.max(0, 1 - (uf - 0.14) / 0.86), 0.34)) *
                  fadeFinal *
                  0.94;
                for (const pts of extrairFitaAscendente(ff, uf, tSeg, false)) {
                  fitaCel(
                    ctx,
                    pts,
                    ff.larg * mix(1.08, 0.8, uf),
                    (f) => Math.sin(f * Math.PI) * mix(1.08, 0.44, f),
                    ff.ciano ? [C_RX_ESC, C_CI_MED, C_CI_CLA, C_PURO] : [C_RX_ESC, C_RX_MED, C_RX_CLA, C_BRA],
                    alF,
                    -1,
                    1.2
                  );
                }
              }
            }

            for (const n of nevoas) {
              if (!n.frente) desenharNevoaLuz(ctx, n, fadeFinal);
            }
          }
        },

        // CAMADA 2a: Núcleo em compressão → Estrela vertical fluida + coroa + S-jatos + núcleo residual + lascas
        corpoCel: () => {
          if (emCarga) {
            desenharNucleoCompressao(ctx, rNucCarga, pc, tSeg, 'corpo');
          } else {
            desenharEstrelaExplosao(ctx, pd, exp, tSeg);

            // Núcleo residual luminoso no centro sustentando o foco até o final (t1900 → t2650)
            if (pd > 0.38) {
              const fRes =
                pd < 0.48 ? 1 : Math.pow(Math.max(0, 1 - (pd - 0.48) / 0.56), 0.85) * fadeFinal;
              const rRes = r * mix(0.24, 0.14, clamp((pd - 0.48) / 0.52, 0, 1)) * (0.94 + 0.06 * Math.sin(tSeg * 16));
              if (rRes > 2 && fRes > 0.03) {
                ctx.save();
                ctx.globalAlpha = fRes * 0.86;
                const gRes = ctx.createRadialGradient(cx, cyExp + r * 0.06, 0, cx, cyExp + r * 0.06, rRes * 1.6);
                gRes.addColorStop(0, '#ffffff');
                gRes.addColorStop(0.32, 'rgba(156, 248, 255, 0.88)');
                gRes.addColorStop(0.66, 'rgba(138, 72, 240, 0.44)');
                gRes.addColorStop(1, 'rgba(46, 16, 104, 0)');
                ctx.fillStyle = gRes;
                ctx.beginPath();
                ctx.arc(cx, cyExp + r * 0.06, rRes * 1.6, 0, TAU);
                ctx.fill();
                ctx.restore();
              }
            }

            const rochasOrd = [...rochas].sort((a, b) => a.y - b.y);
            const rimLuz = pd < 0.55 ? 1 - pd / 0.55 : 0;
            for (const rc of rochasOrd) {
              const t = clamp(rc.vida / rc.vidaMax, 0, 1);
              const al = (t < 0.78 ? 1 : Math.max(0, 1 - (t - 0.78) / 0.22)) * fadeGlobal;
              desenharRochaCel(
                ctx,
                rc.x,
                rc.y - rc.z,
                rc.tam * (rc.assentada ? 1 : 1 - t * 0.12),
                rc.rot,
                rc.pts,
                rc.tomIdx,
                rimLuz,
                rc.ciano,
                al
              );
            }
          }

          desenharMotas(ctx, false, fadeFinal);
        },

        // CAMADA 2b: Oclusão frontal — na carga: círculo/sucção (frente); na explosão: 3 ondas (frente) + arcos + coluna final
        oclusaoFrontal: () => {
          if (emCarga) {
            desenharNucleoCompressao(ctx, rNucCarga, pc, tSeg, 'frente');
            desenharFiosCirculo(ctx, rCirc, pc, tSeg, true);
            desenharRaiosSuccao(ctx, pc, tSeg, rNucCarga, true);

            const limP = baixa ? 6 : pedrinhasCarga.length;
            for (let i = 0; i < limP; i++) {
              const pdC = pedrinhasCarga[i];
              const a = pdC.ang + pc * 0.28;
              if (Math.sin(a) < 0) continue;
              const d = r * pdC.distF * mix(1.04, 0.28, Math.pow(pc, 1.25));
              const alt = r * pdC.altMax * eOut(pc);
              desenharRochaCel(
                ctx,
                cx + Math.cos(a) * d,
                cyChao + Math.sin(a) * d * ESC - alt,
                pdC.tam * 1.04,
                pdC.rot + tSeg * pdC.vRot,
                pdC.pts,
                pdC.tom,
                pc,
                i % 2 === 0,
                clamp(pc * 2.4, 0, 1)
              );
            }

            desenharCirculoMana(ctx, rCirc, p, pc, tSeg, alfaCirc, 'frente');
          } else {
            // 2 arcos luminosos ciano-branco abraçando a frente da estrela no clímax
            if (pd < 0.44) {
              const fArc = pd < 0.06 ? pd / 0.06 : Math.pow(Math.max(0, 1 - (pd - 0.06) / 0.38), 1.2);
              for (let k = 0; k < (baixa ? 1 : 2); k++) {
                const tiltA = k === 0 ? -0.22 : 0.24;
                const ct = Math.cos(tiltA);
                const st = Math.sin(tiltA);
                const ptsF: Ponto[] = [];
                for (let s = 0; s <= 12; s++) {
                  const u = s / 12;
                  const a = mix(0.24, Math.PI - 0.24, u) + Math.sin(tSeg * 3.2 + k * 2) * 0.08;
                  const rad = r * mix(0.46, 0.8, exp) * (k === 0 ? 1.0 : 0.78);
                  const lx = Math.cos(a) * rad;
                  const ly = Math.sin(a) * rad * 0.42;
                  ptsF.push({
                    x: cx + lx * ct - ly * st,
                    y: cyExp + lx * st + ly * ct + (k === 0 ? 10 : -4)
                  });
                }
                fitaCel(
                  ctx,
                  ptsF,
                  r * (k === 0 ? 0.072 : 0.054),
                  (f) => Math.sin(f * Math.PI),
                  k === 0 ? [C_LINHA_ENERGIA, C_CI_MED, C_CI_CLA, C_PURO] : [C_LINHA_ENERGIA, C_RX_MED, C_RX_CLA, C_PURO],
                  fArc * 0.92,
                  1,
                  1.4
                );
              }
            }

            for (const ac of arcosChao) {
              if (ac.frente) desenharArcoChao(ctx, ac, pd, exp, fq);
            }

            // 3 ondas de choque elípticas (metade frontal, pontas afinadas → ZERO corte reto!)
            desenharOndasChoque(ctx, pd, 'frente', fq);

            // Fitas e volutas LUMINOSAS focadas no centro subindo em t1900, t2300 e t2650!
            if (uFinal > 0.01) {
              const limA = baixa ? 3 : fitasFinais.length;
              for (let i = 0; i < limA; i++) {
                const ff = fitasFinais[i];
                const uf = clamp((uFinal - ff.atraso) / (1 - ff.atraso), 0, 1);
                if (uf <= 0.01) continue;
                const alF =
                  (uf < 0.14 ? uf / 0.14 : Math.pow(Math.max(0, 1 - (uf - 0.14) / 0.86), 0.3)) *
                  fadeFinal;
                for (const pts of extrairFitaAscendente(ff, uf, tSeg, true)) {
                  fitaCel(
                    ctx,
                    pts,
                    ff.larg * mix(1.12, 0.84, uf),
                    (f) => Math.sin(f * Math.PI) * mix(1.08, 0.46, f),
                    ff.ciano ? [C_RX_ESC, C_CI_MED, C_CI_CLA, C_PURO] : [C_RX_ESC, C_RX_MED, C_RX_CLA, C_BRA],
                    alF * 0.98,
                    1,
                    1.2
                  );
                }

                // 5 volutas luminosas focadas no centro acompanhando a subida
                if (i < (baixa ? 2 : 5) && uf > 0.08) {
                  const aV = ff.angBase + tSeg * (ff.velAng * 0.78) + 1.05;
                  const dV = r * ff.rBaseF * mix(0.86, 0.48, uf);
                  const vx = cx + Math.cos(aV) * dV;
                  const vy = cyChao - r * 0.14 - uf * r * ff.velSub * 0.74 + Math.sin(aV) * dV * 0.36;
                  desenharVolutaLuz(
                    ctx,
                    vx,
                    vy,
                    r * mix(0.125, 0.178, Math.sin(uf * Math.PI * 0.82)),
                    aV + Math.PI * 0.35,
                    i % 2 === 0,
                    ff.ciano,
                    alF * 0.96
                  );
                }
              }
            }

            for (const n of nevoas) {
              if (n.frente) desenharNevoaLuz(ctx, n, fadeFinal);
            }
          }
        },

        // CAMADA 3: Topo 'lighter' equilibrado (brilho estelar + foco central no final)
        topoLighter: () => {
          if (emCarga) {
            brilho(ctx, cx, cyNuc, mix(r * 0.48, r * 0.38, pc), C_CI_MED, mix(0.5, 0.78, pc), C_PURO, cf);
            ctx.save();
            ctx.translate(cx, cyChao);
            ctx.scale(1, ESC);
            brilho(ctx, 0, 0, rCirc * 0.96, C_RX_MED, 0.4 * (0.4 + 0.6 * pc), C_CI_CLA, cf);
            ctx.restore();
          } else {
            if (pd < 0.64) {
              const fb = pd < 0.06 ? pd / 0.06 : Math.pow(Math.max(0, 1 - (pd - 0.06) / 0.58), 1.35);
              brilho(ctx, cx, cyExp, r * 1.24 * exp, C_CI_MED, fb * 0.52, C_PURO, cf);
              brilho(ctx, cx, cyExp, r * 0.78 * exp, C_RX_CLA, fb * 0.38, C_CI_CLA, cf);
            } else {
              // Foco luminoso suave no centro sustentando o final rico até t2650
              const fFim = Math.max(0, 1 - (pd - 0.64) / 0.42) * fadeFinal;
              brilho(ctx, cx, cyExp + r * 0.06, r * 0.62, C_RX_CLA, 0.34 * fFim, C_CI_CLA, cf);
            }
            if (alfaCirc > 0.05) {
              ctx.save();
              ctx.translate(cx, cyChao);
              ctx.scale(1, ESC);
              brilho(ctx, 0, 0, rCirc * 1.04, C_RX_MED, 0.32 * alfaCirc * (1 - pd * 0.52), C_CI_CLA, cf);
              ctx.restore();
            }
          }
          desenharMotas(ctx, true, fadeFinal);
        }
      });

      ctx.restore();
    };

    return { quadro };
  }

  onMount(() => {
    const cfgCel = obterConfigCel(qualidade);
    const kit = criarDeflagracaoDeMana({
      cx: caixa / 2,
      cy: caixa / 2,
      raio,
      W: caixa,
      H: caixa,
      cfg: cfgCel,
      pipeline: executarPipelineCel,
      brilho: desenharSpriteBrilho,
      fumacaSprite: desenharSpriteFumaca,
      flipbook: cadenciaFlipbook,
      limitar,
      lerp,
      easeOutCubic,
      criarRng
    });

    return iniciarLoopCanvas({
      canvas,
      largura: caixa,
      altura: caixa,
      duracaoMs: 2800,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt }) => kit.quadro(ctx, tempoMs, p, dt, cfgCel),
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
