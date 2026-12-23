<script lang="ts">
  import { onMount } from 'svelte';
  import { PALETAS_CEL, type QualidadeAnimacao } from '../elementos';
  import {
    cadenciaFlipbook,
    desenharSpriteBrilho,
    desenharSpriteFumaca,
    escalarQtdCel,
    executarPipelineCel,
    obterConfigCel
  } from '../formas-cel';
  import {
    comAlfa,
    easeOutBack,
    easeOutCubic,
    iniciarLoopCanvas,
    lerp,
    limitar,
    type Ponto
  } from '../motor-canvas';

  interface Props {
    /** Coordenada X do alvo em pixels. */
    x: number;
    /** Coordenada Y do alvo em pixels. */
    y: number;
    /** Diâmetro da marca da morte em pixels (padrão: 148). */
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
    tamanho = 148,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const caixa = $derived(Math.max(300, tamanho * 2.5));
  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  interface AlmaParticula {
    x: number;
    y: number;
    vx: number;
    vy: number;
    tam: number;
    rot: number;
    vida: number;
    vidaMax: number;
    tipo: 'alma' | 'sombra' | 'lasca';
  }

  onMount(() => {
    const pal = PALETAS_CEL.trevas;
    const cfgCel = obterConfigCel(qualidade);
    const r = tamanho * 0.5;
    const escalaY = 0.56;

    const particulas: AlmaParticula[] = [];
    let ceifou = false;
    let acum = 0;

    // 6 garras/tentáculos fúnebres emergindo da borda do selo (3 atrás, 3 na frente)
    const qtdGarras = cfgCel.nivel === 'baixa' ? 4 : 6;
    const garras = Array.from({ length: qtdGarras }, (_, i) => {
      const a = (i * Math.PI * 2) / qtdGarras + 0.28;
      return {
        angBase: a,
        frente: Math.sin(a) >= 0,
        fase: i * 1.35,
        larg: lerp(10, 15, i % 2 === 0 ? 0.85 : 0.25)
      };
    });

    /** Círculo necromântico fúnebre cel-shaded (perspectiva 3/4, anéis contra-rotativos, estrela 8 pontas com 2 quadrados girados, 8 runas fúnebres, frente/trás e erosão em lascas). */
    const desenharCirculoFunebre = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      rSelo: number,
      tSeg: number,
      alfa: number,
      erosao: number,
      metade: 'tras' | 'frente'
    ) => {
      const er = limitar(erosao, 0, 1);
      if (rSelo <= 6 || alfa <= 0.01 || er >= 0.98) return;
      const aIni = metade === 'tras' ? Math.PI : 0;
      const aFim = metade === 'frente' ? Math.PI : Math.PI * 2;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = limitar(alfa, 0, 1);

      const desenharAro = (rA: number, esp: number, corMeio: string, corClaro: string, pedacos: number) => {
        const passo = (aFim - aIni) / pedacos;
        const gap = er <= 0.08 ? 0 : passo * limitar((er - 0.08) * 0.88, 0.06, 0.8);
        for (let k = 0; k < pedacos; k++) {
          const t0 = aIni + k * passo + gap * 0.5;
          const t1 = aIni + (k + 1) * passo - gap * 0.5;
          if (t1 - t0 <= 0.05) continue;
          const n = 10;
          const trazar = (w: number, offR = 0) => {
            ctx.beginPath();
            for (let i = 0; i <= n; i++) {
              const f = i / n;
              const a = lerp(t0, t1, f);
              const prof = 0.62 + 0.54 * ((Math.sin(a) + 1) * 0.5);
              const ponta = er > 0.08 ? Math.sin(f * Math.PI) : 1;
              const rr = rA + offR + w * 0.5 * prof * (0.28 + 0.72 * ponta);
              if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr * escalaY);
              else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * escalaY);
            }
            for (let i = n; i >= 0; i--) {
              const f = i / n;
              const a = lerp(t0, t1, f);
              const prof = 0.62 + 0.54 * ((Math.sin(a) + 1) * 0.5);
              const ponta = er > 0.08 ? Math.sin(f * Math.PI) : 1;
              const rr = Math.max(1, rA + offR - w * 0.5 * prof * (0.28 + 0.72 * ponta));
              ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * escalaY);
            }
            ctx.closePath();
            ctx.fill();
          };
          const espAt = esp * (1 - er * 0.45);
          ctx.fillStyle = '#07010d';
          trazar(espAt + 3.8);
          ctx.fillStyle = corMeio;
          trazar(espAt);
          ctx.fillStyle = corClaro;
          trazar(Math.max(1.2, espAt * 0.36), -espAt * 0.14);

          if (er > 0.22 && cfgCel.nivel !== 'baixa') {
            const aL = (t0 + t1) * 0.5;
            const rL = rA + er * 20;
            const lx = Math.cos(aL) * rL;
            const ly = Math.sin(aL) * rL * escalaY - er * 18;
            ctx.fillStyle = '#07010d';
            ctx.beginPath();
            ctx.moveTo(lx, ly - 5 * (1 - er));
            ctx.lineTo(lx + 4.5 * (1 - er), ly);
            ctx.lineTo(lx, ly + 5 * (1 - er));
            ctx.lineTo(lx - 4.5 * (1 - er), ly);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = pal.claro;
            ctx.fillRect(lx - 2 * (1 - er), ly - 2 * (1 - er), 4 * (1 - er), 4 * (1 - er));
          }
        }
      };

      desenharAro(rSelo, 7.6, metade === 'frente' ? pal.claro : pal.medio, pal.nucleo, 4);
      desenharAro(rSelo * 0.72, 4.4, pal.medio, pal.claro, 3);

      // Geometria interior 3/4: estrela de 8 pontas (2 quadrados girados) + 8 runas fúnebres contra-rotativas
      if (metade === 'tras' && er < 0.88) {
        ctx.save();
        ctx.scale(1, escalaY);
        ctx.globalAlpha = limitar(alfa * (1 - er * 0.9), 0, 1);

        // Estrela de 8 pontas (2 quadrados girados dentro do selo) no sentido anti-horário
        ctx.save();
        ctx.rotate(-tSeg * 1.25);
        const rQ = rSelo * 0.71;
        const trazarEstrela = () => {
          for (let g = 0; g < 2; g++) {
            ctx.beginPath();
            for (let i = 0; i < 4; i++) {
              const a = (i * Math.PI) / 2 + (g * Math.PI) / 4;
              if (i === 0) ctx.moveTo(Math.cos(a) * rQ, Math.sin(a) * rQ);
              else ctx.lineTo(Math.cos(a) * rQ, Math.sin(a) * rQ);
            }
            ctx.closePath();
            ctx.stroke();
          }
        };
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#07010d';
        ctx.lineWidth = 5;
        trazarEstrela();
        ctx.strokeStyle = pal.medio;
        ctx.lineWidth = 2.4;
        trazarEstrela();
        ctx.strokeStyle = pal.nucleo;
        ctx.lineWidth = 1.0;
        trazarEstrela();
        ctx.restore();

        // 8 runas fúnebres girando no sentido horário entre os dois anéis
        const qtdR = cfgCel.nivel === 'baixa' ? 4 : 8;
        ctx.save();
        ctx.rotate(tSeg * 1.75);
        const rRuna = rSelo * 0.87;
        const tamR = Math.max(4, rSelo * 0.11);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 0; i < qtdR; i++) {
          const a = (i * Math.PI * 2) / qtdR;
          ctx.save();
          ctx.translate(Math.cos(a) * rRuna, Math.sin(a) * rRuna);
          ctx.rotate(a + Math.PI / 2);
          const trazar = () => {
            ctx.beginPath();
            if (i % 3 === 0) {
              // Ampulheta da morte
              ctx.moveTo(-tamR * 0.65, -tamR * 0.85);
              ctx.lineTo(tamR * 0.65, -tamR * 0.85);
              ctx.lineTo(-tamR * 0.65, tamR * 0.85);
              ctx.lineTo(tamR * 0.65, tamR * 0.85);
              ctx.closePath();
            } else if (i % 3 === 1) {
              // Foice crescente
              ctx.arc(0, 0, tamR * 0.72, -Math.PI * 0.75, Math.PI * 0.55);
              ctx.moveTo(0, -tamR * 0.85);
              ctx.lineTo(0, tamR * 0.9);
            } else {
              // Cruz invertida rúnica
              ctx.moveTo(0, -tamR * 0.9);
              ctx.lineTo(0, tamR * 0.9);
              ctx.moveTo(-tamR * 0.68, tamR * 0.3);
              ctx.lineTo(tamR * 0.68, tamR * 0.3);
            }
            ctx.stroke();
          };
          ctx.strokeStyle = '#07010d';
          ctx.lineWidth = 3.8;
          trazar();
          ctx.strokeStyle = i % 2 === 0 ? pal.claro : pal.nucleo;
          ctx.lineWidth = 1.6;
          trazar();
          ctx.restore();
        }
        ctx.restore();

        ctx.restore();
      }
      ctx.restore();
    };

    /** Desenha uma garra/tentáculo sombrio cel-shaded erguendo-se da borda do selo para agarrar o alvo. */
    const desenharGarraSombra = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      g: (typeof garras)[number],
      tSeg: number,
      extensao: number,
      alfa: number
    ) => {
      if (extensao <= 0.04 || alfa <= 0.02) return;
      const a = g.angBase + tSeg * 0.42;
      const x0 = cx + Math.cos(a) * r * 1.04;
      const y0 = cy + 10 + Math.sin(a) * r * 1.04 * escalaY;
      const xAlvo = cx + Math.cos(a) * r * 0.14;
      const yAlvo = cy - r * 0.36;

      const segs = 12;
      const esq: Ponto[] = [];
      const dir: Ponto[] = [];
      const rimE: Ponto[] = [];
      const rimD: Ponto[] = [];

      for (let i = 0; i <= segs; i++) {
        const f = (i / segs) * extensao;
        const u = i / segs;
        const bx = lerp(x0, xAlvo, f);
        const by = lerp(y0, yAlvo, Math.pow(f, 0.85)) - Math.sin(f * Math.PI) * r * 0.34;
        const onda = Math.sin(f * 5.2 - tSeg * 6.5 + g.fase) * 10 * f;
        const px = bx + Math.sin(a) * onda;
        const py = by - Math.cos(a) * onda * 0.45;
        const angT = Math.atan2(yAlvo - y0, xAlvo - x0);
        const pnx = -Math.sin(angT);
        const pny = Math.cos(angT);
        const w = g.larg * Math.pow(1 - u, 0.82) * 0.5;
        esq.push({ x: px + pnx * w, y: py + pny * w });
        dir.push({ x: px - pnx * w, y: py - pny * w });
        rimE.push({ x: px + pnx * w, y: py + pny * w });
        rimD.push({ x: px + pnx * w * 0.42, y: py + pny * w * 0.42 });
      }

      ctx.save();
      ctx.globalAlpha = limitar(alfa, 0, 1);
      ctx.beginPath();
      ctx.moveTo(esq[0].x, esq[0].y);
      for (let i = 1; i < esq.length; i++) ctx.lineTo(esq[i].x, esq[i].y);
      for (let i = dir.length - 1; i >= 0; i--) ctx.lineTo(dir[i].x, dir[i].y);
      ctx.closePath();
      ctx.fillStyle = pal.escuro;
      ctx.fill();
      ctx.strokeStyle = '#05000a';
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      ctx.stroke();

      if (cfgCel.rimLight) {
        ctx.beginPath();
        ctx.moveTo(rimE[0].x, rimE[0].y);
        for (let i = 1; i < rimE.length; i++) ctx.lineTo(rimE[i].x, rimE[i].y);
        for (let i = rimD.length - 1; i >= 0; i--) ctx.lineTo(rimD[i].x, rimD[i].y);
        ctx.closePath();
        ctx.fillStyle = pal.claro;
        ctx.fill();
      }
      ctx.restore();
    };

    /** Desenha a lâmina crescente ceifadora em cel-shading 4 tons varrendo o alvo. */
    const desenharFoiceCeifadora = (ctx: CanvasRenderingContext2D, cx: number, cy: number, pf: number) => {
      if (pf <= 0 || pf >= 1) return;
      const aFim = lerp(-2.45, 1.45, easeOutCubic(pf));
      const aIni = aFim - lerp(1.55, 0.55, pf);
      const alfa = pf < 0.14 ? pf / 0.14 : Math.max(0, 1 - (pf - 0.14) / 0.86);
      const rF = r * 1.05;
      const passos = 18;

      const desenharCrescente = (espMax: number, cor: string, rOff = 0) => {
        const ext: Ponto[] = [];
        const inn: Ponto[] = [];
        for (let i = 0; i <= passos; i++) {
          const f = i / passos;
          const a = lerp(aIni, aFim, f);
          const w = espMax * Math.sin(Math.pow(f, 0.65) * Math.PI);
          ext.push({ x: cx + Math.cos(a) * (rF + rOff + w * 0.5), y: cy - 6 + Math.sin(a) * (rF + rOff + w * 0.5) * 0.78 });
          inn.push({ x: cx + Math.cos(a) * (rF + rOff - w * 0.5), y: cy - 6 + Math.sin(a) * (rF + rOff - w * 0.5) * 0.78 });
        }
        ctx.fillStyle = cor;
        ctx.beginPath();
        ctx.moveTo(ext[0].x, ext[0].y);
        for (let i = 1; i < ext.length; i++) ctx.lineTo(ext[i].x, ext[i].y);
        for (let i = inn.length - 1; i >= 0; i--) ctx.lineTo(inn[i].x, inn[i].y);
        ctx.closePath();
        ctx.fill();
      };

      ctx.save();
      ctx.globalAlpha = alfa;
      desenharCrescente(lerp(32, 8, pf), '#07010d', 0);
      desenharCrescente(lerp(24, 5.5, pf), pal.medio, 1);
      desenharCrescente(lerp(14, 3.2, pf), pal.claro, 3);
      desenharCrescente(lerp(6.5, 1.4, pf), '#ffffff', 5);
      ctx.restore();
    };

    /** Desenha o crânio espectral cel-shaded subindo com mandíbula, órbitas flamejantes e fumaça necrótica. */
    const desenharCranioEspectral = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      pm: number,
      tSeg: number
    ) => {
      const fC = pm < 0.14 ? pm / 0.14 : Math.pow(1 - (pm - 0.14) / 0.86, 1.25);
      if (fC <= 0.02) return;
      const sy = cy - 6 - easeOutCubic(pm) * r * 0.92;
      const esc = lerp(0.58, 1.28, easeOutBack(limitar(pm * 2.2, 0, 1))) * (1 + pm * 0.1);

      ctx.save();
      ctx.translate(cx, sy);
      ctx.scale(esc, esc);
      ctx.globalAlpha = fC;

      // Cauda espectral escura descendo sob a mandíbula
      ctx.fillStyle = pal.escuro;
      ctx.beginPath();
      ctx.moveTo(-16, 10);
      ctx.quadraticCurveTo(-18 + Math.sin(tSeg * 9) * 5, 34, -4, 50);
      ctx.quadraticCurveTo(4 + Math.cos(tSeg * 8) * 5, 34, 16, 10);
      ctx.closePath();
      ctx.fill();

      // Contorno escuro forte da calota craniana e zigomas
      const trazarCranio = (s: number) => {
        ctx.beginPath();
        ctx.arc(0, -8 * s, 22 * s, Math.PI * 1.05, -0.05 * Math.PI);
        ctx.lineTo(22 * s, 2 * s);
        ctx.lineTo(15 * s, 10 * s);
        ctx.lineTo(12 * s, 23 * s);
        ctx.lineTo(-12 * s, 23 * s);
        ctx.lineTo(-15 * s, 10 * s);
        ctx.lineTo(-22 * s, 2 * s);
        ctx.closePath();
      };

      ctx.fillStyle = '#07010d';
      trazarCranio(1.12);
      ctx.fill();

      ctx.fillStyle = pal.medio;
      trazarCranio(1.0);
      ctx.fill();

      // Destaque cel-shaded superior e frontal em lilás espectral
      ctx.fillStyle = pal.claro;
      ctx.beginPath();
      ctx.arc(-2, -10, 18, Math.PI * 1.1, -0.1 * Math.PI);
      ctx.lineTo(14, 4);
      ctx.lineTo(9, 18);
      ctx.lineTo(-11, 18);
      ctx.lineTo(-16, 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = pal.nucleo;
      ctx.beginPath();
      ctx.ellipse(-5, -18, 10, 5.5, -0.25, 0, Math.PI * 2);
      ctx.fill();

      // Dentes marcados na mandíbula
      ctx.strokeStyle = '#07010d';
      ctx.lineWidth = 2.0;
      for (const dx of [-6, 0, 6]) {
        ctx.beginPath();
        ctx.moveTo(dx, 14);
        ctx.lineTo(dx, 23);
        ctx.stroke();
      }

      // Órbitas oculares profundas + chamas espectrais pálidas
      for (const ld of [-1, 1]) {
        ctx.fillStyle = '#05000a';
        ctx.beginPath();
        ctx.ellipse(ld * 8.5, -2, 5.6, 6.8, ld * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ld * 8.5, -2.5, 2.3, 0, Math.PI * 2);
        ctx.fill();
        // Fio de fogo espectral escapando do olho
        ctx.strokeStyle = pal.nucleo;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(ld * 8.5, -3);
        ctx.quadraticCurveTo(ld * 13, -12, ld * (11 + Math.sin(tSeg * 14 + ld) * 3), -19);
        ctx.stroke();
      }

      // Cavidade nasal invertida
      ctx.fillStyle = '#05000a';
      ctx.beginPath();
      ctx.moveTo(0, 3);
      ctx.lineTo(3.2, 10);
      ctx.lineTo(-3.2, 10);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    };

    return iniciarLoopCanvas({
      canvas,
      largura: caixa,
      altura: caixa,
      duracaoMs: 2600,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt, largura, altura }) => {
        const cx = largura / 2;
        const cy = altura / 2 + 12;
        const tSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);

        for (let i = particulas.length - 1; i >= 0; i--) {
          const pt = particulas[i];
          pt.vida += dt;
          if (pt.vida >= pt.vidaMax) {
            particulas.splice(i, 1);
            continue;
          }
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vx *= Math.pow(0.95, dt * 60);
          pt.vy *= Math.pow(0.96, dt * 60);
          pt.rot += 5 * dt;
        }

        const entrada = easeOutCubic(limitar(p / 0.24, 0, 1));
        const saida = p < 0.76 ? 1 : Math.max(0, (1 - p) / 0.24);
        const erSelo = p < 0.7 ? 0 : limitar((p - 0.7) / 0.28, 0, 1);
        const pm = limitar((p - 0.3) / 0.7, 0, 1);
        const emImpactFrame = p >= 0.3 && p < 0.335;

        if (p >= 0.3 && !ceifou) {
          ceifou = true;
          const qtdA = escalarQtdCel(22, cfgCel, 7);
          for (let i = 0; i < qtdA; i++) {
            particulas.push({
              x: cx + (Math.random() - 0.5) * r * 0.9,
              y: cy + (Math.random() - 0.5) * r * 0.45,
              vx: (Math.random() - 0.5) * 44,
              vy: -lerp(65, 165, Math.random()),
              tam: lerp(3.5, 7.5, Math.random()),
              rot: Math.random() * Math.PI,
              vida: 0,
              vidaMax: lerp(0.55, 1.15, Math.random()),
              tipo: i % 2 === 0 ? 'alma' : 'lasca'
            });
          }
          const qtdS = escalarQtdCel(14, cfgCel, 5);
          for (let i = 0; i < qtdS; i++) {
            const a = Math.random() * Math.PI * 2;
            const v = lerp(60, 195, Math.random());
            particulas.push({
              x: cx,
              y: cy,
              vx: Math.cos(a) * v,
              vy: Math.sin(a) * v * 0.65 - 24,
              tam: lerp(12, 22, Math.random()),
              rot: a,
              vida: 0,
              vidaMax: lerp(0.5, 0.95, Math.random()),
              tipo: 'sombra'
            });
          }
        }

        if (p < 0.82) {
          acum += dt;
          if (acum > (cfgCel.nivel === 'baixa' ? 0.095 : 0.036)) {
            acum = 0;
            const a = Math.random() * Math.PI * 2;
            particulas.push({
              x: cx + Math.cos(a) * r * 0.75,
              y: cy + 8 + Math.sin(a) * r * 0.75 * escalaY,
              vx: -Math.cos(a) * 28,
              vy: -lerp(28, 70, Math.random()),
              tam: lerp(4, 9, Math.random()),
              rot: a,
              vida: 0,
              vidaMax: lerp(0.35, 0.7, Math.random()),
              tipo: Math.random() > 0.45 ? 'alma' : 'sombra'
            });
          }
        }

        const sh = p >= 0.3 && p < 0.48 ? (1 - (p - 0.3) / 0.18) * (cfgCel.nivel === 'baixa' ? 3.5 : 7.8) : 0;
        const sx = sh ? Math.sin(tempoMs * 0.18) * sh : 0;
        const sy = sh ? Math.cos(tempoMs * 0.22) * sh : 0;
        const extGarra = p < 0.28 ? easeOutCubic(p / 0.28) : p < 0.72 ? 1 : Math.max(0, 1 - (p - 0.72) / 0.24);

        ctx.save();
        ctx.translate(sx, sy);

        executarPipelineCel(ctx, {
          // CAMADA 1: Poça de trevas + círculo fúnebre (trás) + garras traseiras + ondas traseiras
          fundoEscuro: () => {
            desenharSpriteFumaca(ctx, cx, cy + 10, r * 1.3 * entrada, r * escalaY * 1.3 * entrada, '#06000c', 0.86 * saida);
            desenharCirculoFunebre(ctx, cx, cy + 10, r * 1.06 * entrada, tSeg, saida * 0.96, erSelo, 'tras');

            for (const g of garras) {
              if (!g.frente) desenharGarraSombra(ctx, cx, cy, g, tSeg, extGarra, saida);
            }

            if (p >= 0.3 && pm < 0.7) {
              const po = pm / 0.7;
              const rO = r * lerp(0.2, 1.36, easeOutCubic(po));
              ctx.save();
              ctx.translate(cx, cy + 10);
              ctx.globalAlpha = Math.max(0, 1 - po * 0.9);
              ctx.beginPath();
              ctx.ellipse(0, 0, rO, rO * escalaY, 0, Math.PI, Math.PI * 2);
              ctx.strokeStyle = '#07010d';
              ctx.lineWidth = lerp(12, 2.4, po);
              ctx.stroke();
              ctx.strokeStyle = pal.medio;
              ctx.lineWidth = lerp(6.5, 1.2, po);
              ctx.stroke();
              ctx.restore();
            }
          },

          // CAMADA 2a: Foice ceifadora + crânio espectral subindo + nuvens sombrias + lascas
          corpoCel: () => {
            for (const pt of particulas) {
              if (pt.tipo !== 'sombra') continue;
              const t = limitar(pt.vida / pt.vidaMax, 0, 1);
              const tam = pt.tam * lerp(0.7, 1.3, t) * (t > 0.6 ? 1 - (t - 0.6) / 0.4 : 1);
              ctx.save();
              ctx.translate(pt.x, pt.y);
              ctx.globalAlpha = (1 - t) * 0.85;
              ctx.fillStyle = '#090212';
              ctx.beginPath();
              ctx.arc(0, 0, tam, 0, Math.PI * 2);
              ctx.arc(-tam * 0.45, tam * 0.15, tam * 0.68, 0, Math.PI * 2);
              ctx.arc(tam * 0.48, tam * 0.12, tam * 0.64, 0, Math.PI * 2);
              ctx.fill();
              if (cfgCel.rimLight) {
                ctx.strokeStyle = pal.claro;
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.arc(0, 0, tam * 0.92, -Math.PI * 0.8, -Math.PI * 0.2);
                ctx.stroke();
              }
              ctx.restore();
            }

            if (p >= 0.3) {
              if (pm < 0.38) {
                desenharFoiceCeifadora(ctx, cx, cy, pm / 0.38);
              }
              desenharCranioEspectral(ctx, cx, cy, pm, tSeg);
            }

            for (const pt of particulas) {
              if (pt.tipo !== 'lasca') continue;
              const t = limitar(pt.vida / pt.vidaMax, 0, 1);
              const tam = pt.tam * (1 - t * 0.55);
              ctx.save();
              ctx.translate(pt.x, pt.y);
              ctx.rotate(pt.rot);
              ctx.globalAlpha = 1 - t;
              ctx.beginPath();
              ctx.moveTo(tam * 1.4, 0);
              ctx.lineTo(0, -tam * 0.55);
              ctx.lineTo(-tam * 1.1, 0);
              ctx.lineTo(0, tam * 0.55);
              ctx.closePath();
              ctx.fillStyle = pal.claro;
              ctx.fill();
              ctx.strokeStyle = '#07010d';
              ctx.lineWidth = 1.6;
              ctx.stroke();
              ctx.restore();
            }
          },

          // CAMADA 2b: Oclusão frontal — frente do círculo fúnebre + garras frontais + ondas frontais + impact frame
          oclusaoFrontal: () => {
            desenharCirculoFunebre(ctx, cx, cy + 10, r * 1.06 * entrada, tSeg, saida, erSelo, 'frente');

            for (const g of garras) {
              if (g.frente) desenharGarraSombra(ctx, cx, cy, g, tSeg, extGarra, saida);
            }

            if (p >= 0.3 && pm < 0.7) {
              const po = pm / 0.7;
              const rO = r * lerp(0.2, 1.36, easeOutCubic(po));
              ctx.save();
              ctx.translate(cx, cy + 10);
              ctx.globalAlpha = Math.max(0, 1 - po * 0.86);
              ctx.beginPath();
              ctx.ellipse(0, 0, rO, rO * escalaY, 0, 0, Math.PI);
              ctx.strokeStyle = '#07010d';
              ctx.lineWidth = lerp(14, 2.6, po);
              ctx.stroke();
              ctx.strokeStyle = pal.claro;
              ctx.lineWidth = lerp(7.5, 1.4, po);
              ctx.stroke();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = lerp(2.8, 0.7, po);
              ctx.stroke();
              ctx.restore();
            }

            // Impact frame cortante da foice
            if (emImpactFrame) {
              ctx.save();
              ctx.translate(cx, cy - 8);
              ctx.rotate(-0.45);
              ctx.fillStyle = '#07010d';
              ctx.beginPath();
              ctx.moveTo(-r * 1.45, 0);
              ctx.quadraticCurveTo(0, -24, r * 1.45, 0);
              ctx.quadraticCurveTo(0, 24, -r * 1.45, 0);
              ctx.closePath();
              ctx.fill();
              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.moveTo(-r * 1.3, 0);
              ctx.quadraticCurveTo(0, -10, r * 1.3, 0);
              ctx.quadraticCurveTo(0, 10, -r * 1.3, 0);
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }
          },

          // CAMADA 3: Topo 'lighter' — brilho espectral + motas de alma drenada subindo
          topoLighter: () => {
            if (p >= 0.3 && pm < 0.65) {
              const fb = pm < 0.14 ? 1 : Math.pow(1 - (pm - 0.14) / 0.51, 1.3);
              desenharSpriteBrilho(ctx, cx, cy - 10, r * 1.12, pal.claro, fb * 0.72, '#ffffff', cfgCel);
            }
            for (const pt of particulas) {
              if (pt.tipo !== 'alma') continue;
              const t = limitar(pt.vida / pt.vidaMax, 0, 1);
              const tam = pt.tam * (1 - t * 0.5);
              ctx.save();
              ctx.translate(pt.x, pt.y);
              ctx.globalAlpha = 1 - t;
              ctx.fillStyle = pal.claro;
              ctx.beginPath();
              for (let i = 0; i < 8; i++) {
                const a = (i * Math.PI) / 4;
                const rr = i % 2 === 0 ? tam * 1.5 : tam * 0.36;
                if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
                else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
              }
              ctx.closePath();
              ctx.fill();
              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.arc(0, 0, tam * 0.38, 0, Math.PI * 2);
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
