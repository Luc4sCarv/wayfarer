<script lang="ts">
  import { onMount } from 'svelte';
  import { PALETAS_CEL, type PaletaCel4, type QualidadeAnimacao } from '../elementos';
  import {
    cadenciaFlipbook,
    desenharImpactoPontiagudoCel,
    desenharSpriteBrilho,
    desenharSpriteFumaca,
    escalarQtdCel,
    executarPipelineCel,
    obterConfigCel
  } from '../formas-cel';
  import {
    desenharBrilhoFogoSuave,
    desenharChamaOrganica,
    desenharGotaChama,
    desenharLinhaFluxoFogo,
    obterConfigFogo,
    PALETA_FOGO_MAGMA,
    type PaletaFogoContinuo
  } from '../formas-fogo';
  import {
    comAlfa,
    criarRng,
    easeOutCubic,
    iniciarLoopCanvas,
    lerp,
    limitar,
    type Ponto
  } from '../motor-canvas';

  interface Props {
    /** Coordenada X do centro da chuva de meteoros, em pixels. */
    x: number;
    /** Coordenada Y do centro da chuva de meteoros, em pixels. */
    y: number;
    /** Lado da área devastada em pixels (padrão: 240). */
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

  const caixa = $derived(Math.max(540, Math.round(tamanho * 2.15 + 160)));
  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  interface VerticeOrganico {
    x: number;
    y: number;
    ponta?: boolean;
  }

  interface RochaDetrito {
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
    incandescente: boolean;
    assentada: boolean;
    tomIdx: number;
    pts: Ponto[];
  }

  interface NuvemPoeira {
    x: number;
    y: number;
    vx: number;
    vy: number;
    subida: number;
    raioIni: number;
    raioFim: number;
    alfaMax: number;
    vida: number;
    vidaMax: number;
    luzX: number;
    luzY: number;
    calorIni: number;
    frente: boolean;
    rot: number;
    pose: number;
  }

  interface BrasaEspiral {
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
    aditivo: boolean;
  }

  interface GotaFogoSolta {
    x: number;
    y: number;
    vx: number;
    vy: number;
    larg: number;
    comp: number;
    curv: number;
    vida: number;
    vidaMax: number;
  }

  onMount(() => {
    const cfgCel = obterConfigCel(qualidade);
    const cfgFogo = obterConfigFogo(qualidade);
    const meiaX = tamanho * 0.72;
    const meiaY = tamanho * 0.44;
    const escalaY = 0.56;

    // Paleta contida: rocha marrom-escura/cinza + laranja-brasa/amarelo vivo para fogo e magma
    const COR_CONTORNO = '#180a08';
    const COR_FOGO_BORDA = '#2d0b05';
    const COR_ROCHA_SOMBRA = '#2b1c17';
    const COR_ROCHA_MED = '#544038';
    const COR_ROCHA_CINZA = '#65534a';
    const COR_ROCHA_LUZ = '#917b6d';
    const COR_ROCHA_RIM = '#b8a290';
    const COR_BRASA = '#b82809';
    const COR_FOGO_EXT = '#eb4c10';
    const COR_FOGO_MED = '#ff8c1a';
    const COR_FOGO_DESTAQUE = '#ffe24d';
    const COR_FOGO_MIOLO = '#fff9d6';
    const COR_POEIRA_ESCURA = '#271c19';
    const COR_POEIRA_MEDIA = '#5e4b42';
    const COR_POEIRA_FRIA = '#a89484';

    const palFogo: PaletaFogoContinuo = {
      ...PALETA_FOGO_MAGMA,
      borda: COR_FOGO_BORDA,
      externo: COR_FOGO_EXT,
      medio: COR_FOGO_MED,
      destaque: COR_FOGO_DESTAQUE,
      miolo: COR_FOGO_MIOLO,
      brilho: '#ff7218',
      fumacaEscura: COR_POEIRA_ESCURA,
      fumacaMedia: COR_POEIRA_MEDIA,
      fumacaLuz: '#ffa44a'
    };

    const palCelImpacto: PaletaCel4 = {
      ...PALETAS_CEL.fogo,
      nucleo: COR_FOGO_MIOLO,
      claro: COR_FOGO_DESTAQUE,
      medio: COR_FOGO_EXT,
      escuro: COR_FOGO_BORDA,
      fumacaEscura: COR_POEIRA_ESCURA,
      fumacaMedia: COR_POEIRA_MEDIA,
      fumacaLuz: '#ffa44a'
    };

    const rochas: RochaDetrito[] = [];
    const nuvens: NuvemPoeira[] = [];
    const brasas: BrasaEspiral[] = [];
    const gotas: GotaFogoSolta[] = [];

    // Gera silhueta poligonal irregular única de rocha ou lasca (ZERO quadrado!)
    const gerarPoligonoRocha = (rng: () => number, ehLasca: boolean): Ponto[] => {
      const n = ehLasca ? 5 : 6 + Math.floor(rng() * 2);
      const pts: Ponto[] = [];
      for (let i = 0; i < n; i++) {
        const a = (i * Math.PI * 2) / n + (rng() - 0.5) * (ehLasca ? 0.42 : 0.32);
        const rx = ehLasca
          ? i === 0
            ? lerp(1.25, 1.55, rng())
            : lerp(0.55, 1.05, rng())
          : lerp(0.72, 1.16, rng());
        const ry = ehLasca ? lerp(0.45, 0.78, rng()) : lerp(0.68, 1.08, rng());
        pts.push({ x: Math.cos(a) * rx, y: Math.sin(a) * ry });
      }
      return pts;
    };

    // 6 meteoros bem espalhados com escalas variadas (nenhuma cratera fundida em bloco;
    // 2+ meteoros inteiros com rocha+cauda visíveis já em t=300 e t=700; 6º colosso em t=1500/1900)
    const meteoros = [
      { ox: -0.82, oy: -0.44, tIni: -0.01, tImp: 0.21, raio: 40, sem: 103, gigante: false },
      { ox: 0.78, oy: -0.34, tIni: 0.0, tImp: 0.265, raio: 36, sem: 211, gigante: false },
      { ox: -0.64, oy: 0.68, tIni: 0.1, tImp: 0.37, raio: 48, sem: 307, gigante: false },
      { ox: 0.84, oy: 0.56, tIni: 0.16, tImp: 0.45, raio: 34, sem: 419, gigante: false },
      { ox: 0.05, oy: -0.78, tIni: 0.26, tImp: 0.52, raio: 32, sem: 523, gigante: false },
      { ox: 0.02, oy: 0.14, tIni: 0.37, tImp: 0.64, raio: 66, sem: 647, gigante: true }
    ].map((m, idx) => {
      const rng = criarRng(m.sem);
      const rotCratera = lerp(-0.24, 0.24, rng());
      const escX = lerp(0.92, 1.14, rng());
      const escY = lerp(0.9, 1.08, rng());

      // Silhueta irregular única do corpo rochoso do meteoro (+x aponta para o nariz)
      const nVerts = 8;
      const vertsRocha: Ponto[] = [];
      for (let i = 0; i < nVerts; i++) {
        const a = (i * Math.PI * 2) / nVerts + (rng() - 0.5) * 0.24;
        const frente = Math.cos(a) > 0.35 ? 1.15 : 1.0;
        const rr = lerp(0.76, 1.14, rng()) * frente;
        vertsRocha.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr * 0.88 });
      }

      // 3 rachaduras incandescentes na rocha do meteoro
      const veiosRocha = Array.from({ length: 3 }, (_, k) => {
        const y0 = (k - 1) * 0.26;
        return [
          { x: lerp(0.72, 0.94, rng()), y: y0 * 0.65 },
          { x: lerp(0.05, 0.32, rng()), y: y0 + (rng() - 0.5) * 0.34 },
          { x: lerp(-0.62, -0.25, rng()), y: y0 * 1.1 + (rng() - 0.5) * 0.36 }
        ];
      });

      // Chamuscado irregular próprio no chão (contido para não sujar crateras vizinhas)
      const chamuscadoPts: VerticeOrganico[] = [];
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI * 2) / 12;
        const rr = lerp(1.06, 1.32, rng());
        chamuscadoPts.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr * escalaY });
      }

      // Perfil orgânico da borda erguida da cratera (24 pontos ao redor da elipse)
      const bordaMod = Array.from({ length: 24 }, (_, k) => ({
        rExt: lerp(0.92, 1.1, rng()) + 0.035 * Math.sin(k * 1.4),
        rInt: lerp(0.6, 0.7, rng()),
        alt: lerp(0.08, 0.16, rng())
      }));

      // Poucos torrões menores encrostados na borda (mantém a borda limpa e legível!)
      const qtdTorroes = m.gigante ? 6 : 4;
      const torroes = Array.from({ length: qtdTorroes }, (_, k) => {
        const a = (k * Math.PI * 2) / qtdTorroes + (rng() - 0.5) * 0.42;
        return {
          a,
          frente: Math.sin(a) >= 0.05,
          rDist: lerp(0.84, 1.0, rng()),
          tam: lerp(0.09, 0.14, rng()),
          rot: rng() * Math.PI * 2,
          pts: gerarPoligonoRocha(rng, false)
        };
      });

      // Rachaduras radiais de magma (nascem DENTRO da caldeira, rasgam a borda e vão ao solo!)
      const qtdRach = m.gigante ? 8 : 6;
      const rachaduras = Array.from({ length: qtdRach }, (_, k) => {
        const a0 = (k * Math.PI * 2) / qtdRach + (rng() - 0.5) * 0.32;
        const comp = lerp(1.08, m.gigante ? 1.56 : 1.4, rng());
        const pts: Ponto[] = [];
        const passos = 6;
        let aAt = a0;
        for (let s = 0; s <= passos; s++) {
          const f = s / passos;
          const dist = lerp(0.12, comp, f);
          aAt += (rng() - 0.5) * 0.16;
          pts.push({ x: Math.cos(aAt) * dist, y: Math.sin(aAt) * dist * escalaY });
        }
        const ramo: Ponto[] = [];
        if (k % 2 === 0) {
          const baseR = pts[3];
          const aR = a0 + (k % 4 === 0 ? 1 : -1) * lerp(0.36, 0.68, rng());
          const compR = comp * lerp(0.24, 0.38, rng());
          ramo.push(baseR);
          ramo.push({
            x: baseR.x + Math.cos(aR) * compR * 0.55,
            y: baseR.y + Math.sin(aR) * compR * 0.55 * escalaY
          });
          ramo.push({
            x: baseR.x + Math.cos(aR + 0.14) * compR,
            y: baseR.y + Math.sin(aR + 0.14) * compR * escalaY
          });
        }
        return { pts, ramo, larg: lerp(3.4, m.gigante ? 6.4 : 5.0, rng()) };
      });

      // Veios/poças irregulares de magma vivo no interior escuro da caldeira
      const magmaFundo = Array.from({ length: m.gigante ? 5 : 3 }, (_, k) => {
        const a = (k * Math.PI * 2) / (m.gigante ? 5 : 3) + rng() * 0.7;
        const d = k === 0 ? 0.04 : lerp(0.14, 0.36, rng());
        return {
          x: Math.cos(a) * d,
          y: Math.sin(a) * d * escalaY,
          rx: lerp(0.22, 0.36, rng()),
          ry: lerp(0.16, 0.28, rng()) * escalaY,
          rot: rng() * Math.PI,
          fase: rng() * Math.PI * 2
        };
      });

      // Línguas curtas e curvas de fogo saindo de dentro da cratera (ZERO cúpula!)
      const qtdLing = m.gigante ? 5 : 3;
      const linguas = Array.from({ length: qtdLing }, (_, k) => {
        const frac = qtdLing === 1 ? 0 : (k / (qtdLing - 1)) * 2 - 1;
        return {
          oxL: frac * lerp(0.22, 0.42, rng()),
          oyL: lerp(-0.14, 0.12, rng()) * escalaY,
          largF: lerp(0.36, 0.5, rng()) * (k === Math.floor(qtdLing / 2) ? 1.16 : 0.92),
          altF: lerp(0.68, m.gigante ? 1.18 : 0.98, rng()),
          ang: -Math.PI / 2 + frac * lerp(0.28, 0.48, rng()) + 0.12,
          atraso: lerp(0, 0.05, rng()),
          semente: m.sem * 0.03 + k * 2.17 + idx
        };
      });

      return {
        ...m,
        idx,
        rotCratera,
        escX,
        escY,
        vertsRocha,
        veiosRocha,
        chamuscadoPts,
        bordaMod,
        torroes,
        rachaduras,
        magmaFundo,
        linguas,
        impactou: false,
        acumQueda: 0,
        acumFumaca: 0,
        acumBrasa: 0
      };
    });

    /* ------------------------------------------------------------------------
       Helpers geométricos suaves (Bézier Catmull-Rom + recortes em gota)
       ------------------------------------------------------------------------ */

    const adicionarContornoSuave = (
      ctx: CanvasRenderingContext2D,
      pts: VerticeOrganico[]
    ) => {
      const n = pts.length;
      if (n < 3) return;
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 0; i < n; i++) {
        const p0 = pts[(i - 1 + n) % n];
        const p1 = pts[i];
        const p2 = pts[(i + 1) % n];
        const p3 = pts[(i + 2) % n];
        const t1 = p1.ponta ? 0.05 : 0.23;
        const t2 = p2.ponta ? 0.05 : 0.23;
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
      ang: number,
      curv = 0.26
    ) => {
      if (rx <= 0.6 || ry <= 0.6) return;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const rot = (lx: number, ly: number): VerticeOrganico => ({
        x: cx + lx * ca - ly * sa,
        y: cy + lx * sa + ly * ca
      });
      adicionarContornoSuave(ctx, [
        { ...rot(0, -ry * 1.15), ponta: true },
        rot(rx * 0.9 + curv * rx, -ry * 0.14),
        rot(rx * 0.6, ry * 0.85),
        rot(-curv * rx * 0.35, ry * 0.95),
        rot(-rx * 0.8 + curv * rx * 0.45, ry * 0.2),
        rot(-rx * 0.54 + curv * rx, -ry * 0.45)
      ]);
    };

    const trazarPoligono = (ctx: CanvasRenderingContext2D, pts: Ponto[], esc = 1) => {
      if (pts.length < 3) return;
      ctx.beginPath();
      ctx.moveTo(pts[0].x * esc, pts[0].y * esc);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x * esc, pts[i].y * esc);
      }
      ctx.closePath();
    };

    /** Fita afilada de fissura (grossa na caldeira, ponta afiada no final). */
    const desenharFissuraAfilada = (
      ctx: CanvasRenderingContext2D,
      pts: Ponto[],
      largIni: number,
      cor: string
    ) => {
      const n = pts.length;
      if (n < 2 || largIni <= 0.3) return;
      const esq: Ponto[] = [];
      const dir: Ponto[] = [];
      for (let i = 0; i < n; i++) {
        const f = i / (n - 1);
        const pv = pts[Math.max(0, i - 1)];
        const nx = pts[Math.min(n - 1, i + 1)];
        const dx = nx.x - pv.x;
        const dy = nx.y - pv.y;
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

    /**
     * Onda de choque elíptica suave em perspectiva 3/4 (espessura variável,
     * erodindo em arcos com pontas afinadas, dividida em trás e frente).
     */
    const desenharOndaChoqueElipse = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      raioAnel: number,
      opcoes: {
        espessura: number;
        metade: 'tras' | 'frente';
        corContorno?: string;
        corCorpo: string;
        corBrilho?: string;
        alfa: number;
        erosao: number;
        rotacao?: number;
        pose: number;
      }
    ) => {
      const {
        espessura,
        metade,
        corContorno,
        corCorpo,
        corBrilho,
        alfa,
        erosao,
        rotacao = 0,
        pose
      } = opcoes;
      const er = limitar(erosao, 0, 1);
      if (raioAnel <= 3 || espessura <= 0.4 || alfa <= 0.01 || er >= 0.97) return;

      const aIni = metade === 'tras' ? Math.PI : 0;
      const aFim = metade === 'frente' ? Math.PI : Math.PI * 2;
      const segsTotais = cfgCel.nivel === 'baixa' ? 24 : 36;

      const desenharArco = (a0: number, a1: number, espB: number, cor: string, offR = 0) => {
        const passos = Math.max(8, Math.round(((a1 - a0) / Math.PI) * segsTotais));
        const ext: Ponto[] = [];
        const inn: Ponto[] = [];
        for (let i = 0; i <= passos; i++) {
          const f = i / passos;
          const a = lerp(a0, a1, f);
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          const prof = 0.58 + 0.56 * ((sa + 1) * 0.5);
          const ponta = er > 0.06 ? Math.sin(f * Math.PI) : 1;
          const ond = 1 + 0.1 * Math.sin(a * 5 + pose * 0.6);
          const w = espB * prof * (0.14 + 0.86 * ponta) * ond;
          const rE = raioAnel + offR + w * 0.5;
          const rI = Math.max(0.5, raioAnel + offR - w * 0.5);
          ext.push({ x: ca * rE, y: sa * rE * escalaY });
          inn.push({ x: ca * rI, y: sa * rI * escalaY });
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
      ctx.rotate(rotacao);
      ctx.globalAlpha = limitar(alfa, 0, 1);

      const trechos: Array<[number, number]> = [];
      if (er <= 0.1) {
        trechos.push([aIni, aFim]);
      } else {
        const pedacos = 3;
        const passo = (aFim - aIni) / pedacos;
        const gap = passo * limitar((er - 0.1) * 0.85, 0.06, 0.78);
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
        if (corContorno) desenharArco(t0, t1, espessura * (1 - er * 0.45) + 3.0, corContorno, 0);
        desenharArco(t0, t1, espessura * (1 - er * 0.5), corCorpo, 0);
        if (corBrilho) {
          desenharArco(
            t0,
            t1,
            Math.max(1.1, espessura * 0.38 * (1 - er * 0.52)),
            corBrilho,
            -espessura * 0.12
          );
        }
      }
      ctx.restore();
    };

    /* ------------------------------------------------------------------------
       1. Sombra suave crescendo no chão antes de cada impacto (ZERO contorno UI!)
       ------------------------------------------------------------------------ */

    const desenharSombraQueda = (
      ctx: CanvasRenderingContext2D,
      tx: number,
      ty: number,
      m: (typeof meteoros)[number],
      tv: number
    ) => {
      const e = easeOutCubic(tv);
      const rS = m.raio * lerp(0.22, 0.98, e);
      if (rS < 2) return;

      ctx.save();
      ctx.translate(tx, ty + 5);
      ctx.rotate(m.rotCratera * 0.4);

      desenharSpriteFumaca(
        ctx,
        0,
        0,
        rS * m.escX * 1.35,
        rS * m.escY * escalaY * 1.35,
        '#0c0504',
        lerp(0.2, 0.84, Math.pow(tv, 0.85))
      );
      desenharSpriteFumaca(
        ctx,
        0,
        0,
        rS * m.escX * 0.8,
        rS * m.escY * escalaY * 0.8,
        '#080303',
        lerp(0.16, 0.78, tv * tv)
      );

      if (tv > 0.72 && cfgFogo.brilhoSuave) {
        const fCalor = (tv - 0.72) / 0.28;
        desenharBrilhoFogoSuave(
          ctx,
          0,
          0,
          rS * 0.78,
          rS * escalaY * 0.78,
          fCalor * 0.3,
          palFogo,
          cfgFogo
        );
      }
      ctx.restore();
    };

    /* ------------------------------------------------------------------------
       2. Meteoro em queda: cauda de fogo CONTÍNUA em Bézier + rocha irregular cel
       ------------------------------------------------------------------------ */

    const desenharMeteoroEmQueda = (
      ctx: CanvasRenderingContext2D,
      mx: number,
      my: number,
      ang: number,
      m: (typeof meteoros)[number],
      tSeg: number
    ) => {
      const rCorpo = m.raio * (m.gigante ? 0.4 : 0.37);
      const compCauda = rCorpo * (m.gigante ? 5.2 : 4.6);

      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(ang);

      desenharBrilhoFogoSuave(
        ctx,
        -rCorpo * 0.3,
        0,
        rCorpo * 2.8,
        rCorpo * 1.85,
        0.54,
        palFogo,
        cfgFogo
      );

      const caudaY = (f: number, fase = 0): number =>
        Math.sin(f * 5.2 - tSeg * 14.5 + m.sem + fase) * rCorpo * 0.24 * Math.pow(f, 1.1) +
        Math.cos(f * 8.8 - tSeg * 19 + m.sem + fase) * rCorpo * 0.08 * f * f;

      const montarCauda = (escR: number, escC: number, fase: number, deslocY = 0): VerticeOrganico[] => {
        const R = rCorpo * escR;
        const C = compCauda * escC;
        const segs = cfgFogo.nivel === 'baixa' ? 7 : 12;
        const sup: VerticeOrganico[] = [];
        const inf: VerticeOrganico[] = [];

        for (let i = 1; i < segs; i++) {
          const f = i / segs;
          const px = lerp(R * 0.44, -C, f);
          const env = Math.pow(1 - f, 0.72) * (1 + 0.16 * Math.sin(f * Math.PI));
          const cy = caudaY(f, fase) + deslocY * (1 - f * 0.5);
          const mordS =
            Math.exp(-Math.pow((f - ((tSeg * 1.45 + m.sem * 0.13) % 0.9)) / 0.11, 2)) *
            R *
            0.24;
          const mordI =
            Math.exp(-Math.pow((f - ((tSeg * 1.45 + m.sem * 0.13 + 0.46) % 0.9)) / 0.11, 2)) *
            R *
            0.24;
          sup.push({ x: px, y: cy - Math.max(R * 0.07, R * 1.06 * env - mordS) });
          inf.push({ x: px, y: cy + Math.max(R * 0.07, R * 1.06 * env - mordI) });
        }

        return [
          { x: R * 1.32, y: deslocY * 0.4 },
          { x: R * 0.84, y: -R * 0.92 + deslocY * 0.5 },
          ...sup,
          { x: -C * 1.06, y: caudaY(1, fase), ponta: true },
          ...inf.reverse(),
          { x: R * 0.84, y: R * 0.92 + deslocY * 0.5 }
        ];
      };

      ctx.fillStyle = COR_FOGO_BORDA;
      ctx.beginPath();
      adicionarContornoSuave(ctx, montarCauda(1.11, 1.03, 0));
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      adicionarContornoSuave(ctx, montarCauda(1.0, 1.0, 0));
      if (cfgFogo.recortesInternos) {
        const qRec = cfgFogo.nivel === 'alta' ? 2 : 1;
        for (let b = 0; b < qRec; b++) {
          const fb = (tSeg * 1.55 + b * 0.52 + m.sem * 0.09) % 1;
          const v = Math.sin(fb * Math.PI);
          if (v > 0.22) {
            const bx = lerp(-rCorpo * 0.45, -compCauda * 0.78, fb);
            const by = caudaY(fb) + (b === 0 ? -1 : 1) * rCorpo * 0.34 * (1 - fb * 0.45);
            adicionarRecorteGota(
              ctx,
              bx,
              by,
              rCorpo * 0.18 * v,
              rCorpo * 0.38 * v,
              Math.PI / 2,
              b === 0 ? 0.28 : -0.28
            );
          }
        }
      }
      ctx.fillStyle = COR_FOGO_EXT;
      ctx.fill('evenodd');
      ctx.clip('evenodd');

      ctx.fillStyle = COR_FOGO_MED;
      ctx.beginPath();
      adicionarContornoSuave(
        ctx,
        montarCauda(0.78, 0.84, 0.42, Math.sin(tSeg * 9 + m.sem) * rCorpo * 0.1)
      );
      ctx.fill();

      const faixas = cfgFogo.nivel === 'baixa' ? 2 : 3;
      for (let fIdx = 0; fIdx < faixas; fIdx++) {
        const frac = faixas === 2 ? (fIdx === 0 ? -0.34 : 0.34) : (fIdx - 1) * 0.44;
        const ptsF: Ponto[] = [];
        for (let k = 0; k <= 9; k++) {
          const u = k / 9;
          ptsF.push({
            x: lerp(rCorpo * (1.06 - Math.abs(frac) * 0.22), -compCauda * lerp(0.88, 0.62, Math.abs(frac)), u),
            y: caudaY(u, fIdx * 0.35) + frac * rCorpo * 0.66 * Math.pow(1 - u, 0.65)
          });
        }
        const ehCentro = Math.abs(frac) < 0.2;
        desenharLinhaFluxoFogo(
          ctx,
          ptsF,
          rCorpo * (ehCentro ? 0.46 : 0.24),
          ehCentro ? COR_FOGO_MIOLO : COR_FOGO_DESTAQUE,
          0.96,
          0.2
        );
      }
      ctx.restore();

      if (cfgFogo.nivel !== 'baixa') {
        for (let g = 0; g < 2; g++) {
          const fg = (tSeg * 1.9 + g * 0.5 + m.sem * 0.07) % 1;
          const v = Math.sin(fg * Math.PI);
          if (v <= 0.14) continue;
          const ld = g === 0 ? 1 : -1;
          desenharGotaChama(
            ctx,
            lerp(-rCorpo * 0.3, -compCauda * 0.96, fg),
            caudaY(fg) + ld * rCorpo * lerp(0.82, 1.32, fg),
            rCorpo * 0.16 * v,
            rCorpo * 0.46 * v,
            Math.PI + ld * 0.18,
            ld * 0.36,
            palFogo,
            { alfa: v * 0.94, comMiolo: false }
          );
        }
      }

      const rR = rCorpo * 0.78;
      ctx.save();
      ctx.translate(rCorpo * 0.14, 0);

      ctx.fillStyle = COR_CONTORNO;
      trazarPoligono(ctx, m.vertsRocha, rR * 1.18);
      ctx.fill();

      ctx.save();
      trazarPoligono(ctx, m.vertsRocha, rR);
      ctx.fillStyle = cfgCel.rimLight ? COR_FOGO_DESTAQUE : COR_ROCHA_SOMBRA;
      ctx.fill();
      ctx.clip();

      if (cfgCel.rimLight) {
        ctx.save();
        ctx.translate(-rR * 0.1, 0);
        trazarPoligono(ctx, m.vertsRocha, rR * 0.99);
        ctx.fillStyle = COR_FOGO_MED;
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.translate(-rR * 0.24, rR * 0.02);
        trazarPoligono(ctx, m.vertsRocha, rR * 0.98);
        ctx.fillStyle = COR_ROCHA_MED;
        ctx.fill();
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(rR * 0.18, -rR * 0.12);
        trazarPoligono(ctx, m.vertsRocha, rR * 0.92);
        ctx.fillStyle = COR_ROCHA_MED;
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(-rR * 0.1, -rR * 0.34);
      trazarPoligono(ctx, m.vertsRocha, rR * 0.66);
      ctx.fillStyle = COR_ROCHA_LUZ;
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(-rR * 0.56, rR * 0.16);
      trazarPoligono(ctx, m.vertsRocha, rR * 0.96);
      ctx.fillStyle = COR_ROCHA_SOMBRA;
      ctx.fill();
      ctx.restore();

      for (const veio of m.veiosRocha) {
        const ptsV = veio.map((pt) => ({ x: pt.x * rR, y: pt.y * rR }));
        desenharFissuraAfilada(ctx, ptsV, Math.max(2.4, rR * 0.26), COR_BRASA);
        desenharFissuraAfilada(ctx, ptsV, Math.max(1.3, rR * 0.13), COR_FOGO_DESTAQUE);
      }
      ctx.restore();

      const ptsBow: Ponto[] = [];
      for (let s = 0; s <= 10; s++) {
        const u = (s / 10) * 2 - 1;
        ptsBow.push({ x: rR * (1.28 - u * u * 1.18), y: u * rR * 1.24 });
      }
      desenharLinhaFluxoFogo(ctx, ptsBow, Math.max(2.2, rR * 0.22), COR_FOGO_DESTAQUE, 0.94, 0.5);
      desenharLinhaFluxoFogo(ctx, ptsBow, Math.max(1.1, rR * 0.1), COR_FOGO_MIOLO, 0.96, 0.5);

      ctx.restore();
      ctx.restore();
    };

    /* ------------------------------------------------------------------------
       3. Cratera 3D legível com alto contraste de magma (caldeira + rachaduras
          quebrando a borda erguida + lábio frontal fino ocluindo as línguas!)
       ------------------------------------------------------------------------ */

    const pontoBordaCratera = (
      m: (typeof meteoros)[number],
      i: number,
      rC: number,
      tipo: 'ext' | 'crista' | 'int'
    ): Ponto => {
      const n = m.bordaMod.length;
      const idx = ((i % n) + n) % n;
      const a = (idx * Math.PI * 2) / n;
      const bm = m.bordaMod[idx];
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      if (tipo === 'ext') {
        return { x: ca * rC * bm.rExt, y: sa * rC * bm.rExt * escalaY };
      }
      if (tipo === 'int') {
        return { x: ca * rC * bm.rInt, y: sa * rC * bm.rInt * escalaY + rC * 0.02 };
      }
      const rMid = lerp(bm.rInt, bm.rExt, 0.45);
      return {
        x: ca * rC * rMid,
        y: sa * rC * rMid * escalaY - rC * bm.alt
      };
    };

    const desenharTorraoBorda = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      tam: number,
      rot: number,
      pts: Ponto[],
      calor: number,
      angCentro: number
    ) => {
      if (tam < 1.4) return;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);

      ctx.fillStyle = COR_CONTORNO;
      trazarPoligono(ctx, pts, tam * 1.18);
      ctx.fill();

      ctx.save();
      trazarPoligono(ctx, pts, tam);
      ctx.fillStyle = COR_ROCHA_SOMBRA;
      ctx.fill();
      ctx.clip();

      ctx.save();
      ctx.translate(-tam * 0.14, -tam * 0.24);
      trazarPoligono(ctx, pts, tam * 0.9);
      ctx.fillStyle = COR_ROCHA_MED;
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(-tam * 0.24, -tam * 0.42);
      trazarPoligono(ctx, pts, tam * 0.62);
      ctx.fillStyle = COR_ROCHA_LUZ;
      ctx.fill();
      ctx.restore();

      if (calor > 0.12 && cfgCel.rimLight) {
        const lx = Math.cos(angCentro - rot);
        const ly = Math.sin(angCentro - rot);
        ctx.globalAlpha = limitar(calor * 0.9, 0, 1);
        ctx.fillStyle = calor > 0.42 ? COR_FOGO_MED : COR_BRASA;
        ctx.beginPath();
        ctx.arc(lx * tam * 0.72, ly * tam * 0.72, tam * 0.54, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      ctx.restore();
    };

    /** Calcula calor do magma: vivo em laranja-amarelo durante quase toda a vida, esfriando para brasa escura no final. */
    const calcularCalorCratera = (pd: number, pGlobal: number, tSeg: number, sem: number): number => {
      const esfriamento = 1 - Math.pow(limitar(pd, 0, 1), 1.65) * 0.72;
      const esfriaFinal = pGlobal < 0.78 ? 1 : lerp(1, 0.36, (pGlobal - 0.78) / 0.22);
      const pulso = 0.88 + 0.12 * Math.sin(tSeg * 7.2 + sem);
      return limitar(esfriamento * esfriaFinal * pulso, 0.1, 1);
    };

    const desenharCrateraFundo = (
      ctx: CanvasRenderingContext2D,
      tx: number,
      ty: number,
      m: (typeof meteoros)[number],
      pd: number,
      pGlobal: number,
      tSeg: number,
      fadeGlobal: number
    ) => {
      const exp = easeOutCubic(limitar(pd / 0.15, 0, 1));
      const rC = m.raio * 0.98 * exp;
      if (rC <= 3 || fadeGlobal <= 0.01) return;

      const calorP = calcularCalorCratera(pd, pGlobal, tSeg, m.sem);

      ctx.save();
      ctx.translate(tx, ty + 6);
      ctx.rotate(m.rotCratera);
      ctx.scale(m.escX, m.escY);
      ctx.globalAlpha = limitar(fadeGlobal, 0, 1);

      // 1. Queimado / chamuscado irregular contido no solo
      desenharSpriteFumaca(ctx, 0, 2, rC * 1.38, rC * escalaY * 1.38, '#100605', 0.56);
      ctx.fillStyle = comAlfa('#160907', 0.68);
      ctx.beginPath();
      adicionarContornoSuave(
        ctx,
        m.chamuscadoPts.map((pt) => ({ x: pt.x * rC, y: pt.y * rC }))
      );
      ctx.fill();

      // 2. Pontos da borda erguida
      const n = m.bordaMod.length;
      const extPts: VerticeOrganico[] = [];
      const cristaPts: VerticeOrganico[] = [];
      const intPts: VerticeOrganico[] = [];
      for (let i = 0; i < n; i++) {
        extPts.push(pontoBordaCratera(m, i, rC, 'ext'));
        cristaPts.push(pontoBordaCratera(m, i, rC, 'crista'));
        intPts.push(pontoBordaCratera(m, i, rC, 'int'));
      }

      // Sombra externa sob o anel erguido
      ctx.fillStyle = comAlfa('#0c0403', 0.68);
      ctx.beginPath();
      adicionarContornoSuave(
        ctx,
        extPts.map((pt) => ({ x: pt.x * 1.07, y: pt.y * 1.07 + 4.2 }))
      );
      ctx.fill();

      // Borda erguida (contorno escuro + parede externa + crista em 2 tons de rocha)
      ctx.fillStyle = COR_CONTORNO;
      ctx.beginPath();
      adicionarContornoSuave(
        ctx,
        extPts.map((pt) => ({ x: pt.x * 1.045, y: pt.y * 1.045 }))
      );
      ctx.fill();

      ctx.fillStyle = COR_ROCHA_SOMBRA;
      ctx.beginPath();
      adicionarContornoSuave(ctx, extPts);
      ctx.fill();

      ctx.fillStyle = COR_ROCHA_MED;
      ctx.beginPath();
      adicionarContornoSuave(ctx, cristaPts);
      ctx.fill();

      ctx.fillStyle = COR_ROCHA_LUZ;
      ctx.beginPath();
      adicionarContornoSuave(
        ctx,
        cristaPts.map((pt) => ({ x: pt.x * 0.94, y: pt.y * 0.92 - 1.0 }))
      );
      ctx.fill();

      // 3. Interior escuro profundo da cratera (parede traseira visível + fundo escuro)
      ctx.fillStyle = COR_CONTORNO;
      ctx.beginPath();
      adicionarContornoSuave(ctx, intPts);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      adicionarContornoSuave(ctx, intPts);
      ctx.clip();

      ctx.fillStyle = '#33170e';
      ctx.beginPath();
      adicionarContornoSuave(
        ctx,
        intPts.map((pt) => ({ x: pt.x, y: pt.y + rC * 0.1 }))
      );
      ctx.fill();

      ctx.fillStyle = '#140705';
      ctx.beginPath();
      adicionarContornoSuave(
        ctx,
        intPts.map((pt) => ({ x: pt.x * 0.9, y: pt.y * 0.9 + rC * 0.12 }))
      );
      ctx.fill();

      // 4. Magma vivo pulsando em veios/poças orgânicas no fundo escuro (alto contraste!)
      for (const mf of m.magmaFundo) {
        const mx = mf.x * rC;
        const my = mf.y * rC + rC * 0.04;
        const rx = mf.rx * rC * lerp(0.76, 1.14, calorP);
        const ry = mf.ry * rC * lerp(0.76, 1.14, calorP);
        const pulL = 0.88 + 0.12 * Math.sin(tSeg * 7.8 + mf.fase);

        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(mf.rot);

        ctx.fillStyle = COR_BRASA;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx * 1.18 * pulL, ry * 1.18 * pulL, 0, 0, Math.PI * 2);
        ctx.fill();

        if (calorP > 0.18) {
          ctx.fillStyle = COR_FOGO_EXT;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx * 0.86 * pulL, ry * 0.86 * pulL, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        if (calorP > 0.34) {
          ctx.fillStyle = COR_FOGO_MED;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx * 0.58 * pulL, ry * 0.58 * pulL, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        if (calorP > 0.54) {
          ctx.fillStyle = COR_FOGO_DESTAQUE;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx * 0.32 * pulL, ry * 0.32 * pulL, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        if (calorP > 0.78) {
          ctx.fillStyle = COR_FOGO_MIOLO;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx * 0.14 * pulL, ry * 0.14 * pulL, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();

      // 5. Rachaduras radiais de magma rasgando a borda erguida e saindo pelo chão!
      //    Desenhadas POR CIMA da borda para máximo contraste laranja-amarelo!
      for (const rc of m.rachaduras) {
        const ptsEsc = rc.pts.map((pt) => ({ x: pt.x * rC, y: pt.y * rC }));
        desenharFissuraAfilada(ctx, ptsEsc, rc.larg + 2.6, COR_CONTORNO);
        desenharFissuraAfilada(
          ctx,
          ptsEsc,
          rc.larg * lerp(0.56, 0.88, calorP),
          calorP > 0.34 ? COR_FOGO_EXT : COR_BRASA
        );
        if (calorP > 0.24) {
          desenharFissuraAfilada(
            ctx,
            ptsEsc.slice(0, Math.max(2, ptsEsc.length - 1)),
            rc.larg * lerp(0.28, 0.54, calorP),
            calorP > 0.46 ? COR_FOGO_MED : COR_FOGO_EXT
          );
        }
        if (calorP > 0.44) {
          desenharFissuraAfilada(
            ctx,
            ptsEsc.slice(0, Math.max(2, ptsEsc.length - 2)),
            rc.larg * 0.28 * calorP,
            COR_FOGO_DESTAQUE
          );
        }
        if (rc.ramo.length >= 2 && cfgCel.nivel !== 'baixa') {
          const ptsR = rc.ramo.map((pt) => ({ x: pt.x * rC, y: pt.y * rC }));
          desenharFissuraAfilada(ctx, ptsR, rc.larg * 0.66 + 1.6, COR_CONTORNO);
          desenharFissuraAfilada(
            ctx,
            ptsR,
            rc.larg * 0.44 * Math.max(0.45, calorP),
            calorP > 0.4 ? COR_FOGO_MED : COR_BRASA
          );
          if (calorP > 0.52) {
            desenharFissuraAfilada(ctx, ptsR.slice(0, 2), rc.larg * 0.2 * calorP, COR_FOGO_DESTAQUE);
          }
        }
      }

      // Torrões traseiros menores na borda
      for (const tr of m.torroes) {
        if (tr.frente) continue;
        const px = Math.cos(tr.a) * rC * tr.rDist;
        const py = Math.sin(tr.a) * rC * tr.rDist * escalaY - rC * 0.08;
        desenharTorraoBorda(
          ctx,
          px,
          py,
          rC * tr.tam,
          tr.rot,
          tr.pts,
          calorP,
          tr.a + Math.PI
        );
      }

      ctx.restore();
    };

    /**
     * Lábio FRONTAL da borda erguida da cratera (oclusaoFrontal):
     * faixa rochosa curva e limpa com rim quente na quina interna, ocluindo a base das línguas!
     */
    const desenharCrateraLabioFrontal = (
      ctx: CanvasRenderingContext2D,
      tx: number,
      ty: number,
      m: (typeof meteoros)[number],
      pd: number,
      pGlobal: number,
      tSeg: number,
      fadeGlobal: number
    ) => {
      const exp = easeOutCubic(limitar(pd / 0.15, 0, 1));
      const rC = m.raio * 0.98 * exp;
      if (rC <= 3 || fadeGlobal <= 0.01) return;

      const calorP = calcularCalorCratera(pd, pGlobal, tSeg, m.sem);
      const half = Math.floor(m.bordaMod.length / 2);

      ctx.save();
      ctx.translate(tx, ty + 6);
      ctx.rotate(m.rotCratera);
      ctx.scale(m.escX, m.escY);
      ctx.globalAlpha = limitar(fadeGlobal, 0, 1);

      const extF: Ponto[] = [];
      const cristaF: Ponto[] = [];
      const intF: Ponto[] = [];
      for (let i = 0; i <= half; i++) {
        extF.push(pontoBordaCratera(m, i, rC, 'ext'));
        cristaF.push(pontoBordaCratera(m, i, rC, 'crista'));
        intF.push(pontoBordaCratera(m, i, rC, 'int'));
      }

      const preencherFaixa = (a: Ponto[], b: Ponto[], cor: string) => {
        ctx.beginPath();
        ctx.moveTo(a[0].x, a[0].y);
        for (let i = 1; i < a.length; i++) ctx.lineTo(a[i].x, a[i].y);
        for (let i = b.length - 1; i >= 0; i--) ctx.lineTo(b[i].x, b[i].y);
        ctx.closePath();
        ctx.fillStyle = cor;
        ctx.fill();
      };

      // Contorno escuro + parede externa do lábio frontal
      preencherFaixa(
        extF.map((pt) => ({ x: pt.x * 1.03, y: pt.y * 1.035 + 1.5 })),
        cristaF.map((pt) => ({ x: pt.x * 0.99, y: pt.y - 1.2 })),
        COR_CONTORNO
      );
      preencherFaixa(extF, cristaF, COR_ROCHA_SOMBRA);

      // Crista fina iluminada
      preencherFaixa(
        cristaF.map((pt) => ({ x: pt.x, y: pt.y + rC * 0.06 })),
        cristaF,
        COR_ROCHA_MED
      );

      // Rim quente nítido na quina interna voltada ao magma da caldeira
      if (calorP > 0.14 && cfgCel.rimLight) {
        ctx.save();
        ctx.globalAlpha = limitar(fadeGlobal * calorP * 0.95, 0, 1);
        preencherFaixa(
          cristaF,
          intF.map((pt, i) => ({
            x: lerp(cristaF[i].x, pt.x, 0.34),
            y: lerp(cristaF[i].y, pt.y, 0.34)
          })),
          calorP > 0.45 ? COR_FOGO_MED : COR_BRASA
        );
        if (calorP > 0.56) {
          preencherFaixa(
            cristaF,
            intF.map((pt, i) => ({
              x: lerp(cristaF[i].x, pt.x, 0.14),
              y: lerp(cristaF[i].y, pt.y, 0.14)
            })),
            COR_FOGO_DESTAQUE
          );
        }
        ctx.restore();
      }

      // Torrões frontais menores
      for (const tr of m.torroes) {
        if (!tr.frente) continue;
        const px = Math.cos(tr.a) * rC * tr.rDist;
        const py = Math.sin(tr.a) * rC * tr.rDist * escalaY - rC * 0.05;
        desenharTorraoBorda(
          ctx,
          px,
          py,
          rC * tr.tam * 1.05,
          tr.rot,
          tr.pts,
          calorP,
          tr.a + Math.PI
        );
      }

      ctx.restore();
    };

    /* ------------------------------------------------------------------------
       4. Poeira / Fumaça cel 3 tons FINA e translúcida (sobe e abre para os lados,
          mantendo todas as crateras e o magma 100% legíveis!)
       ------------------------------------------------------------------------ */

    const desenharNuvemPoeira = (
      ctx: CanvasRenderingContext2D,
      n: NuvemPoeira,
      fadeFinal: number
    ) => {
      const t = limitar(n.vida / n.vidaMax, 0, 1);
      const rAt =
        lerp(n.raioIni, n.raioFim, easeOutCubic(limitar(t * 1.2, 0, 1))) *
        (t > 0.62 ? 1 - ((t - 0.62) / 0.38) * 0.35 : 1);
      const alfa =
        (t < 0.12
          ? t / 0.12
          : t < 0.52
            ? 1
            : Math.max(0, Math.pow(1 - (t - 0.52) / 0.48, 1.25))) *
        n.alfaMax *
        fadeFinal;
      if (rAt <= 2 || alfa <= 0.02) return;

      const angL = Math.atan2(n.luzY - n.y, n.luzX - n.x) - n.rot;
      const lx = Math.cos(angL);
      const ly = Math.sin(angL);

      const variantes: Array<Array<[number, number, number]>> = [
        [
          [0, 0.02, 0.56],
          [-0.44, 0.12, 0.4],
          [0.44, 0.1, 0.38],
          [-0.18, -0.32, 0.42],
          [0.24, -0.26, 0.36]
        ],
        [
          [0.02, 0.04, 0.54],
          [-0.46, -0.02, 0.4],
          [0.44, 0.08, 0.42],
          [-0.1, -0.36, 0.4],
          [0.22, -0.3, 0.34]
        ],
        [
          [-0.04, 0.06, 0.56],
          [-0.42, 0.14, 0.38],
          [0.42, -0.08, 0.4],
          [0.14, -0.36, 0.42],
          [-0.22, -0.26, 0.36]
        ]
      ];
      const lobos = variantes[n.pose % variantes.length];
      const montar = () => {
        ctx.beginPath();
        for (const [ox, oy, lr] of lobos) {
          ctx.moveTo(ox + lr, oy);
          ctx.arc(ox, oy, lr, 0, Math.PI * 2);
        }
      };

      const calorRim = limitar(n.calorIni * (1 - t * 1.1), 0, 1);

      ctx.save();
      ctx.translate(n.x, n.y);
      ctx.rotate(n.rot);
      ctx.scale(rAt, rAt);
      ctx.globalAlpha = alfa;

      // Tom 1: sombra base (contorno discreto para não pesar)
      montar();
      ctx.fillStyle = COR_POEIRA_ESCURA;
      ctx.fill();

      ctx.save();
      montar();
      ctx.clip();

      // Tom 2: meio-tom poeira voltado à luz
      ctx.save();
      ctx.translate(lx * 0.26, ly * 0.26);
      montar();
      ctx.fillStyle = COR_POEIRA_MEDIA;
      ctx.fill();
      ctx.restore();

      // Tom 3: rim light recortado (laranja quente no impacto -> poeira clara na dissipação)
      if (cfgCel.tonsFumaca >= 3 && cfgCel.rimLight) {
        const corRim = calorRim > 0.28 ? '#ffa24a' : COR_POEIRA_FRIA;
        ctx.save();
        ctx.globalAlpha = alfa * lerp(0.65, 0.96, calorRim);
        montar();
        ctx.fillStyle = corRim;
        ctx.fill();
        ctx.translate(-lx * 0.22, -ly * 0.22);
        montar();
        ctx.fillStyle = COR_POEIRA_MEDIA;
        ctx.fill();
        ctx.translate(-lx * 0.24, -ly * 0.24);
        montar();
        ctx.fillStyle = COR_POEIRA_ESCURA;
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      ctx.restore();
    };

    /* ------------------------------------------------------------------------
       5. Rochas e Lascas IRREGULARES em 3 tons cel + sombra no chão (ZERO quadrado!)
       ------------------------------------------------------------------------ */

    const desenharSombraRocha = (ctx: CanvasRenderingContext2D, r: RochaDetrito, fadeGlobal: number) => {
      const t = limitar(r.vida / r.vidaMax, 0, 1);
      const alfa = (t < 0.78 ? 1 : Math.max(0, 1 - (t - 0.78) / 0.22)) * fadeGlobal;
      const altF = limitar(1 - r.z / 180, 0.35, 1);
      const tam = r.tam * altF;
      if (tam <= 1 || alfa <= 0.02) return;

      ctx.save();
      ctx.globalAlpha = alfa * lerp(0.24, 0.5, altF);
      ctx.fillStyle = '#0e0605';
      ctx.beginPath();
      ctx.ellipse(r.x, r.y + 3, tam * 1.06, tam * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const desenharRochaDetrito = (ctx: CanvasRenderingContext2D, r: RochaDetrito, fadeGlobal: number) => {
      const t = limitar(r.vida / r.vidaMax, 0, 1);
      const alfa = (t < 0.78 ? 1 : Math.max(0, 1 - (t - 0.78) / 0.22)) * fadeGlobal;
      const tam = r.tam * (r.assentada ? 1 : 1 - t * 0.14);
      if (tam <= 1 || alfa <= 0.02) return;

      const calor = r.incandescente ? Math.max(0, 1 - t * 1.35) : 0;

      ctx.save();
      ctx.translate(r.x, r.y - r.z);
      ctx.rotate(r.rot);
      ctx.globalAlpha = alfa;

      ctx.fillStyle = COR_CONTORNO;
      trazarPoligono(ctx, r.pts, tam * 1.2);
      ctx.fill();

      ctx.save();
      trazarPoligono(ctx, r.pts, tam);
      ctx.fillStyle = COR_ROCHA_SOMBRA;
      ctx.fill();
      ctx.clip();

      ctx.save();
      ctx.translate(-tam * 0.14, -tam * 0.22);
      trazarPoligono(ctx, r.pts, tam * 0.92);
      ctx.fillStyle = r.tomIdx === 0 ? COR_ROCHA_MED : COR_ROCHA_CINZA;
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(-tam * 0.28, -tam * 0.42);
      trazarPoligono(ctx, r.pts, tam * 0.62);
      ctx.fillStyle = r.tomIdx === 2 ? COR_ROCHA_RIM : COR_ROCHA_LUZ;
      ctx.fill();
      ctx.restore();

      if (calor > 0.12) {
        ctx.fillStyle = calor > 0.5 ? COR_FOGO_DESTAQUE : COR_FOGO_EXT;
        ctx.beginPath();
        ctx.arc(tam * 0.35, tam * 0.24, tam * 0.42 * calor, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      ctx.restore();
    };

    const emitirFumacaCratera = (
      tx: number,
      ty: number,
      rBase: number,
      calor: number,
      ehExplosao: boolean,
      qtd: number
    ) => {
      for (let k = 0; k < qtd; k++) {
        // Na explosão, sai da BORDA EXTERNA para fora e para cima — nunca tampa o interior da cratera!
        const a = ehExplosao
          ? (k * Math.PI * 2) / qtd + (Math.random() - 0.5) * 0.45
          : lerp(-Math.PI * 0.88, -Math.PI * 0.12, Math.random());
        const d = rBase * (ehExplosao ? lerp(0.84, 1.12, Math.random()) : lerp(0.28, 0.72, Math.random()));
        const vRad = ehExplosao ? lerp(58, 122, Math.random()) : lerp(18, 42, Math.random());
        nuvens.push({
          x: tx + Math.cos(a) * d,
          y: ty + 4 + Math.sin(a) * d * escalaY - (ehExplosao ? 4 : 12),
          vx: Math.cos(a) * vRad + lerp(12, 34, Math.random()),
          vy: Math.sin(a) * vRad * 0.45 - (ehExplosao ? lerp(28, 56, Math.random()) : lerp(36, 68, Math.random())),
          subida: ehExplosao ? lerp(26, 48, Math.random()) : lerp(38, 66, Math.random()),
          raioIni: rBase * (ehExplosao ? lerp(0.14, 0.21, Math.random()) : lerp(0.11, 0.16, Math.random())),
          raioFim: rBase * (ehExplosao ? lerp(0.26, 0.38, Math.random()) : lerp(0.24, 0.36, Math.random())),
          alfaMax: ehExplosao ? 0.58 : 0.42,
          vida: 0,
          vidaMax: ehExplosao ? lerp(0.55, 0.92, Math.random()) : lerp(0.65, 1.05, Math.random()),
          luzX: tx,
          luzY: ty + 4,
          calorIni: calor,
          frente: ehExplosao ? Math.sin(a) >= 0.25 : false,
          rot: (Math.random() - 0.5) * 1.2,
          pose: Math.floor(Math.random() * 3)
        });
      }
    };

    const dxQueda = -128;
    const dyQueda = -152;

    return iniciarLoopCanvas({
      canvas,
      largura: caixa,
      altura: caixa,
      duracaoMs: 2850,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt, largura, altura }) => {
        const cx = largura / 2;
        const cy = altura / 2 + 16;
        const tSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);
        const fadeGlobal = p < 0.85 ? 1 : Math.max(0, 1 - (p - 0.85) / 0.15);
        const fadeNuvemFinal = p < 0.88 ? 1 : Math.max(0, 1 - (p - 0.88) / 0.12);
        const fadeBrasaFinal = p < 0.9 ? 1 : Math.max(0, 1 - (p - 0.9) / 0.1);

        // Física das rochas/lascas com quique, rolamento e assentamento no solo
        for (let i = rochas.length - 1; i >= 0; i--) {
          const r = rochas[i];
          r.vida += dt;
          if (r.vida >= r.vidaMax) {
            rochas.splice(i, 1);
            continue;
          }
          r.x += r.vx * dt;
          r.y += r.vy * dt;
          if (!r.assentada) {
            r.vz -= 610 * dt;
            r.z += r.vz * dt;
            if (r.z <= 0) {
              r.z = 0;
              if (Math.abs(r.vz) > 36) {
                r.vz = -r.vz * 0.34;
                r.vx *= 0.6;
                r.vy *= 0.6;
                r.vRot *= 0.58;
              } else {
                r.vz = 0;
                r.assentada = true;
              }
            }
            r.rot += r.vRot * dt;
          } else {
            const atr = Math.pow(0.86, dt * 60);
            r.vx *= atr;
            r.vy *= atr;
            r.vRot *= atr;
            r.rot += r.vRot * dt;
          }
        }

        // Física das nuvens finas de poeira subindo e dispersando para os lados
        for (let i = nuvens.length - 1; i >= 0; i--) {
          const n = nuvens[i];
          n.vida += dt;
          if (n.vida >= n.vidaMax) {
            nuvens.splice(i, 1);
            continue;
          }
          const atr = Math.pow(0.955, dt * 60);
          n.vx *= atr;
          n.vy = n.vy * atr - n.subida * dt * 0.65;
          n.x += n.vx * dt;
          n.y += n.vy * dt;
        }

        // Física das gotas de fogo desprendidas
        for (let i = gotas.length - 1; i >= 0; i--) {
          const g = gotas[i];
          g.vida += dt;
          if (g.vida >= g.vidaMax) {
            gotas.splice(i, 1);
            continue;
          }
          g.vy -= 55 * dt;
          const atr = Math.pow(0.94, dt * 60);
          g.vx *= atr;
          g.vy *= atr;
          g.x += g.vx * dt;
          g.y += g.vy * dt;
        }

        // Física das brasas (explosão + espiral ascendente no final!)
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
            b.vy -= 22 * dt;
          } else {
            b.vy -= 65 * dt;
            const atr = Math.pow(0.94, dt * 60);
            b.vx *= atr;
            b.vy *= atr;
            b.xBase += b.vx * dt;
            b.y += b.vy * dt;
          }
        }

        let shake = 0;

        for (const m of meteoros) {
          const tx = cx + m.ox * meiaX;
          const ty = cy + m.oy * meiaY;

          if (p >= m.tImp && p < m.tImp + 0.11) {
            shake +=
              (1 - (p - m.tImp) / 0.11) *
              (m.gigante ? 11.5 : 5.4) *
              (cfgCel.nivel === 'baixa' ? 0.55 : 1);
          }

          if (p >= m.tIni && p < m.tImp) {
            const tv = limitar((p - m.tIni) / (m.tImp - m.tIni), 0, 1);
            const mx = tx + dxQueda * (1 - tv);
            const my = ty + dyQueda * (1 - tv);
            m.acumQueda += dt;
            if (m.acumQueda > (cfgFogo.nivel === 'baixa' ? 0.085 : 0.036)) {
              m.acumQueda = 0;
              brasas.push({
                xBase: mx + (Math.random() - 0.5) * 10,
                y: my + (Math.random() - 0.5) * 10,
                vx: -lerp(35, 85, Math.random()),
                vy: -lerp(45, 110, Math.random()),
                ampEsp: 0,
                freqEsp: 0,
                faseEsp: 0,
                tam: lerp(2.2, 4.6, Math.random()),
                vida: 0,
                vidaMax: lerp(0.18, 0.36, Math.random()),
                espiral: false,
                aditivo: true
              });
            }
          }

          if (p >= m.tImp && !m.impactou) {
            m.impactou = true;
            const esc = m.raio / 44;
            const rngImp = criarRng(m.sem + 991);

            // 1. Chuva de rochas médias e lascas pequenas IRREGULARES em arco
            const qtdPedras = escalarQtdCel(Math.round((m.gigante ? 15 : 8) * esc), cfgCel, 4);
            for (let k = 0; k < qtdPedras; k++) {
              const a = (k * Math.PI * 2) / qtdPedras + (rngImp() - 0.5) * 0.44;
              const ehLasca = k % 3 !== 0;
              const vel = lerp(ehLasca ? 80 : 40, (ehLasca ? 215 : 130) * esc, rngImp());
              rochas.push({
                x: tx + Math.cos(a) * m.raio * 0.3,
                y: ty + 4 + Math.sin(a) * m.raio * 0.16,
                z: lerp(5, 14, rngImp()),
                vx: Math.cos(a) * vel + 16,
                vy: Math.sin(a) * vel * 0.56,
                vz: lerp(ehLasca ? 170 : 130, (ehLasca ? 305 : 240) * esc, rngImp()),
                tam: ehLasca ? lerp(2.6, 5.0, rngImp()) : lerp(5.4, 9.6 * Math.min(1.2, esc), rngImp()),
                rot: rngImp() * Math.PI * 2,
                vRot: (rngImp() - 0.5) * 14,
                vida: 0,
                vidaMax: lerp(1.2, 2.0, rngImp()),
                incandescente: k % 2 === 0,
                assentada: false,
                tomIdx: k % 3,
                pts: gerarPoligonoRocha(rngImp, ehLasca)
              });
            }

            // 2. Poucas nuvens finas saindo pela borda externa (ZERO massa marrom tampando crateras!)
            const qtdNuv = escalarQtdCel(m.gigante ? 5 : 3, cfgCel, 2);
            emitirFumacaCratera(tx, ty, m.raio, 1.0, true, qtdNuv);

            // 3. Gotas curvas de fogo saltando do impacto
            const qtdGotas = escalarQtdCel(m.gigante ? 8 : 4, cfgCel, 2);
            for (let k = 0; k < qtdGotas; k++) {
              const a = lerp(-Math.PI * 0.92, -Math.PI * 0.06, (k + 0.5) / qtdGotas) + 0.14;
              const v = lerp(90, 210 * esc, rngImp());
              gotas.push({
                x: tx + Math.cos(a) * m.raio * 0.28,
                y: ty + Math.sin(a) * m.raio * 0.16,
                vx: Math.cos(a) * v + 20,
                vy: Math.sin(a) * v * 0.86 - 24,
                larg: lerp(4.0, 7.6 * Math.min(1.2, esc), rngImp()),
                comp: lerp(11, 23 * Math.min(1.2, esc), rngImp()),
                curv: (k % 2 === 0 ? 1 : -1) * lerp(0.32, 0.64, rngImp()),
                vida: 0,
                vidaMax: lerp(0.24, 0.46, rngImp())
              });
            }

            // 4. Brasas rápidas do impacto
            const qtdBr = escalarQtdCel(Math.round((m.gigante ? 18 : 10) * esc), cfgCel, 4);
            for (let k = 0; k < qtdBr; k++) {
              const a = rngImp() * Math.PI * 2;
              const v = lerp(80, 240 * esc, rngImp());
              brasas.push({
                xBase: tx + Math.cos(a) * m.raio * 0.26,
                y: ty - 2,
                vx: Math.cos(a) * v + 14,
                vy: Math.sin(a) * v * 0.54 - lerp(55, 130, rngImp()),
                ampEsp: 0,
                freqEsp: 0,
                faseEsp: 0,
                tam: lerp(2.2, 4.8, rngImp()),
                vida: 0,
                vidaMax: lerp(0.28, 0.62, rngImp()),
                espiral: false,
                aditivo: k % 3 !== 0
              });
            }
          }

          // Rescaldo LIMPO: plumas raras e finas de poeira subindo + brasas em espiral
          if (p >= m.tImp && p < 0.93) {
            const pd = limitar((p - m.tImp) / (1 - m.tImp), 0, 1);
            const calorAt = Math.max(0.14, 1 - pd * 0.95);

            m.acumFumaca += dt;
            const cadFum = cfgCel.nivel === 'baixa' ? 0.85 : m.gigante ? 0.34 : 0.58;
            if (pd > 0.2 && m.acumFumaca >= cadFum) {
              m.acumFumaca = 0;
              emitirFumacaCratera(tx, ty, m.raio * 0.9, calorAt * 0.68, false, 1);
            }

            m.acumBrasa += dt;
            const cadBr = cfgCel.nivel === 'baixa' ? 0.24 : m.gigante ? 0.06 : 0.12;
            if (m.acumBrasa >= cadBr) {
              m.acumBrasa = 0;
              const offX = (Math.random() - 0.5) * m.raio * 0.95;
              const offY = (Math.random() - 0.5) * m.raio * escalaY * 0.7;
              brasas.push({
                xBase: tx + offX,
                y: ty + 2 + offY,
                vx: lerp(-8, 26, Math.random()),
                vy: -lerp(42, 92, Math.random()),
                ampEsp: lerp(8, 20, Math.random()),
                freqEsp: lerp(4.2, 7.6, Math.random()) * (Math.random() > 0.5 ? 1 : -1),
                faseEsp: Math.random() * Math.PI * 2,
                tam: lerp(2.4, 4.6, Math.random()),
                vida: 0,
                vidaMax: lerp(0.65, 1.18, Math.random()),
                espiral: true,
                aditivo: Math.random() > 0.24
              });
            }
          }
        }

        const ordemCrateras = [...meteoros].sort((a, b) => a.oy - b.oy);
        const sx = shake > 0 ? Math.sin(tempoMs * 0.14) * shake : 0;
        const sy = shake > 0 ? Math.cos(tempoMs * 0.17) * shake * 0.82 : 0;

        ctx.save();
        ctx.translate(sx, sy);

        executarPipelineCel(ctx, {
          // CAMADA 1: Sombras crescendo + crateras bem espalhadas (borda erguida + interior escuro +
          //           magma vivo nas rachaduras) + ondas traseiras + sombras das pedras + poeira traseira
          fundoEscuro: () => {
            for (const m of ordemCrateras) {
              const tx = cx + m.ox * meiaX;
              const ty = cy + m.oy * meiaY;
              if (p >= m.tIni && p < m.tImp) {
                const tv = limitar((p - m.tIni) / (m.tImp - m.tIni), 0, 1);
                desenharSombraQueda(ctx, tx, ty, m, tv);
              }
            }

            for (const m of ordemCrateras) {
              if (p < m.tImp) continue;
              const tx = cx + m.ox * meiaX;
              const ty = cy + m.oy * meiaY;
              const pd = limitar((p - m.tImp) / (1 - m.tImp), 0, 1);

              desenharCrateraFundo(ctx, tx, ty, m, pd, p, tSeg, fadeGlobal);

              const durOnda = m.gigante ? 0.52 : 0.42;
              if (pd < durOnda) {
                const po = pd / durOnda;
                desenharOndaChoqueElipse(ctx, tx, ty + 6, m.raio * lerp(0.36, 1.56, easeOutCubic(po)), {
                  espessura: lerp(m.gigante ? 13 : 9.5, 2.0, po),
                  metade: 'tras',
                  corContorno: po < 0.55 ? COR_FOGO_BORDA : undefined,
                  corCorpo: COR_FOGO_EXT,
                  corBrilho: COR_FOGO_DESTAQUE,
                  alfa: Math.max(0, 1 - po * 0.9) * fadeGlobal,
                  erosao: Math.max(0, (po - 0.24) / 0.76),
                  rotacao: m.rotCratera * 0.4,
                  pose: flip.quadro + m.idx
                });
              }

              if (m.gigante && pd > 0.05 && pd < 0.64) {
                const pp = (pd - 0.05) / 0.59;
                desenharOndaChoqueElipse(ctx, tx, ty + 6, m.raio * lerp(0.42, 1.78, easeOutCubic(pp)), {
                  espessura: lerp(9.5, 2.0, pp),
                  metade: 'tras',
                  corContorno: pp < 0.45 ? COR_CONTORNO : undefined,
                  corCorpo: COR_POEIRA_MEDIA,
                  corBrilho: COR_POEIRA_FRIA,
                  alfa: Math.max(0, 1 - pp * 0.92) * 0.72 * fadeGlobal,
                  erosao: Math.max(0, (pp - 0.2) / 0.8),
                  pose: flip.quadro + 3
                });
              }
            }

            for (const r of rochas) {
              desenharSombraRocha(ctx, r, fadeGlobal);
            }

            for (const n of nuvens) {
              if (!n.frente) desenharNuvemPoeira(ctx, n, fadeNuvemFinal);
            }
          },

          // CAMADA 2a: Línguas curtas e curvas de fogo (destaque amarelo!) + clarão forte curto +
          //            meteoros em queda + rochas/lascas irregulares + gotas de fogo
          corpoCel: () => {
            for (const m of ordemCrateras) {
              if (p < m.tImp) continue;
              const tx = cx + m.ox * meiaX;
              const ty = cy + m.oy * meiaY;
              const pd = limitar((p - m.tImp) / (1 - m.tImp), 0, 1);

              const durLing = m.gigante ? 0.7 : 0.6;
              if (pd < durLing) {
                const pl = pd / durLing;
                const cresc = easeOutCubic(limitar(pl / 0.14, 0, 1));
                const erLing = pl < 0.46 ? 0 : limitar((pl - 0.46) / 0.54, 0, 1);
                const alfaLing =
                  (pl < 0.07 ? pl / 0.07 : pl < 0.8 ? 1 : Math.max(0, 1 - (pl - 0.8) / 0.2)) *
                  fadeGlobal;

                const limLing =
                  cfgFogo.nivel === 'baixa' ? Math.max(2, m.linguas.length - 2) : m.linguas.length;
                for (let k = 0; k < limLing; k++) {
                  const lb = m.linguas[k];
                  const lx = tx + lb.oxL * m.raio * m.escX;
                  const ly = ty + 6 + lb.oyL * m.raio * m.escY;
                  desenharChamaOrganica(
                    ctx,
                    lx,
                    ly,
                    m.raio * lb.largF * cresc,
                    m.raio * lb.altF * cresc,
                    palFogo,
                    {
                      angulo: lb.ang,
                      tempoSeg: tSeg + lb.atraso,
                      semente: lb.semente,
                      alfa: alfaLing * 0.98,
                      erosao: erLing,
                      gotas: m.gigante ? 2 : 1,
                      brilho: false,
                      ondulacao: 1.16,
                      cfg: cfgFogo
                    }
                  );
                }
              }

              // Clarão forte e curto no impacto (~100 ms, destacando o choque!)
              const durClarao = m.gigante ? 0.11 : 0.082;
              if (pd < durClarao) {
                const pc = pd / durClarao;
                desenharImpactoPontiagudoCel(
                  ctx,
                  tx,
                  ty + 2,
                  m.raio * lerp(0.66, 1.56, easeOutCubic(pc)),
                  palCelImpacto,
                  {
                    pose: flip.pose(4, m.idx),
                    rotacao: m.rotCratera + pc * 0.42,
                    escalaX: 1.22,
                    escalaY: 0.82,
                    alfa: Math.max(0, 1 - pc * 1.02),
                    corExterna: COR_FOGO_BORDA
                  }
                );
              }
            }

            // Meteoros em queda diagonal
            for (const m of ordemCrateras) {
              if (p < m.tIni || p >= m.tImp) continue;
              const tx = cx + m.ox * meiaX;
              const ty = cy + m.oy * meiaY;
              const tv = limitar((p - m.tIni) / (m.tImp - m.tIni), 0, 1);
              const mx = tx + dxQueda * (1 - tv);
              const my = ty + dyQueda * (1 - tv);
              const ang = Math.atan2(ty - my, tx - mx);
              desenharMeteoroEmQueda(ctx, mx, my, ang, m, tSeg);
            }

            const rochasOrd = [...rochas].sort((a, b) => a.y - b.y);
            for (const r of rochasOrd) {
              desenharRochaDetrito(ctx, r, fadeGlobal);
            }

            for (const g of gotas) {
              const t = limitar(g.vida / g.vidaMax, 0, 1);
              const esc = t < 0.14 ? lerp(0.5, 1, t / 0.14) : Math.pow(1 - (t - 0.14) / 0.86, 1.2);
              const alfa = t < 0.72 ? 1 : Math.max(0, 1 - (t - 0.72) / 0.28);
              desenharGotaChama(
                ctx,
                g.x,
                g.y,
                g.larg * esc,
                g.comp * esc,
                Math.atan2(g.vy, g.vx),
                g.curv,
                palFogo,
                { alfa: alfa * fadeGlobal, comMiolo: esc > 0.45 }
              );
            }

            for (const b of brasas) {
              if (b.aditivo) continue;
              const t = limitar(b.vida / b.vidaMax, 0, 1);
              const tam = b.tam * (1 - t * 0.62);
              if (tam <= 0.6) continue;
              const bx = b.espiral ? b.xBase + Math.cos(b.vida * b.freqEsp + b.faseEsp) * b.ampEsp : b.xBase;
              const ang = b.espiral
                ? Math.atan2(b.vy, -Math.sin(b.vida * b.freqEsp + b.faseEsp) * b.ampEsp * b.freqEsp + b.vx)
                : Math.atan2(b.vy, b.vx);
              ctx.save();
              ctx.translate(bx, b.y);
              ctx.rotate(ang);
              ctx.globalAlpha = (1 - t) * fadeBrasaFinal;
              ctx.fillStyle = COR_FOGO_BORDA;
              ctx.beginPath();
              ctx.ellipse(0, 0, tam * 1.8, tam * 0.85, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = COR_FOGO_MED;
              ctx.beginPath();
              ctx.ellipse(tam * 0.2, 0, tam * 1.1, tam * 0.48, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          },

          // CAMADA 2b: OCLUSÃO FRONTAL — lábio frontal das crateras + ondas frontais + poeira fina frontal
          oclusaoFrontal: () => {
            for (const m of ordemCrateras) {
              if (p < m.tImp) continue;
              const tx = cx + m.ox * meiaX;
              const ty = cy + m.oy * meiaY;
              const pd = limitar((p - m.tImp) / (1 - m.tImp), 0, 1);

              desenharCrateraLabioFrontal(ctx, tx, ty, m, pd, p, tSeg, fadeGlobal);

              const durOnda = m.gigante ? 0.52 : 0.42;
              if (pd < durOnda) {
                const po = pd / durOnda;
                desenharOndaChoqueElipse(ctx, tx, ty + 6, m.raio * lerp(0.36, 1.56, easeOutCubic(po)), {
                  espessura: lerp(m.gigante ? 14.5 : 10.5, 2.2, po),
                  metade: 'frente',
                  corContorno: po < 0.55 ? COR_FOGO_BORDA : undefined,
                  corCorpo: COR_FOGO_MED,
                  corBrilho: COR_FOGO_DESTAQUE,
                  alfa: Math.max(0, 1 - po * 0.86) * fadeGlobal,
                  erosao: Math.max(0, (po - 0.24) / 0.76),
                  rotacao: m.rotCratera * 0.4,
                  pose: flip.quadro + m.idx
                });
              }

              if (m.gigante && pd > 0.05 && pd < 0.64) {
                const pp = (pd - 0.05) / 0.59;
                desenharOndaChoqueElipse(ctx, tx, ty + 6, m.raio * lerp(0.42, 1.78, easeOutCubic(pp)), {
                  espessura: lerp(11, 2.2, pp),
                  metade: 'frente',
                  corContorno: pp < 0.45 ? COR_CONTORNO : undefined,
                  corCorpo: COR_POEIRA_MEDIA,
                  corBrilho: COR_POEIRA_FRIA,
                  alfa: Math.max(0, 1 - pp * 0.88) * 0.78 * fadeGlobal,
                  erosao: Math.max(0, (pp - 0.2) / 0.8),
                  pose: flip.quadro + 3
                });
              }
            }

            for (const n of nuvens) {
              if (n.frente) desenharNuvemPoeira(ctx, n, fadeNuvemFinal);
            }
          },

          // CAMADA 3: Topo 'lighter' — clarões mais fortes + brilho quente do magma + brasas espirais
          topoLighter: () => {
            for (const m of meteoros) {
              if (p < m.tImp) continue;
              const tx = cx + m.ox * meiaX;
              const ty = cy + m.oy * meiaY;
              const pd = limitar((p - m.tImp) / (1 - m.tImp), 0, 1);

              if (pd < 0.16) {
                const fC = Math.pow(1 - pd / 0.16, 1.3);
                desenharSpriteBrilho(
                  ctx,
                  tx,
                  ty + 2,
                  m.raio * lerp(0.88, 1.56, pd / 0.16),
                  COR_FOGO_DESTAQUE,
                  fC * 0.92,
                  COR_FOGO_MIOLO,
                  cfgCel
                );
              }

              const calorB = calcularCalorCratera(pd, p, tSeg, m.sem) * fadeGlobal;
              if (calorB > 0.1) {
                desenharBrilhoFogoSuave(
                  ctx,
                  tx,
                  ty + 6,
                  m.raio * 1.04,
                  m.raio * escalaY * 1.04,
                  calorB * 0.48,
                  palFogo,
                  cfgFogo
                );
              }
            }

            for (const b of brasas) {
              if (!b.aditivo) continue;
              const t = limitar(b.vida / b.vidaMax, 0, 1);
              const tam = b.tam * (1 - t * 0.58);
              if (tam <= 0.5) continue;
              const bx = b.espiral ? b.xBase + Math.cos(b.vida * b.freqEsp + b.faseEsp) * b.ampEsp : b.xBase;
              const vxAt = b.espiral
                ? -Math.sin(b.vida * b.freqEsp + b.faseEsp) * b.ampEsp * b.freqEsp + b.vx
                : b.vx;
              const ang = Math.atan2(b.vy, vxAt);
              const alfa = (t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88) * fadeBrasaFinal;
              if (alfa <= 0.02) continue;

              ctx.save();
              ctx.translate(bx, b.y);
              ctx.rotate(ang);
              ctx.globalAlpha = alfa;
              ctx.fillStyle = COR_FOGO_DESTAQUE;
              ctx.beginPath();
              ctx.moveTo(tam * 2.3, 0);
              ctx.lineTo(0, -tam * 0.58);
              ctx.lineTo(-tam * 1.9, 0);
              ctx.lineTo(0, tam * 0.58);
              ctx.closePath();
              ctx.fill();

              ctx.fillStyle = COR_FOGO_MIOLO;
              ctx.beginPath();
              ctx.ellipse(tam * 0.25, 0, tam * 0.88, tam * 0.3, 0, 0, Math.PI * 2);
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
