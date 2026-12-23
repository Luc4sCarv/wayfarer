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
    criarRng,
    easeOutBack,
    easeOutCubic,
    iniciarLoopCanvas,
    lerp,
    limitar,
    type Ponto
  } from '../motor-canvas';

  interface Props {
    /** Ponto de origem (conjurador) em pixels. */
    de: Ponto;
    /** Ponto do alvo em pixels. */
    para: Ponto;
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
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const margem = 156;
  const caixa = $derived.by(() => {
    const minX = Math.min(de.x, para.x) - margem;
    const minY = Math.min(de.y, para.y) - margem;
    const maxX = Math.max(de.x, para.x) + margem;
    const maxY = Math.max(de.y, para.y) + margem;
    return { x: minX, y: minY, w: Math.max(260, maxX - minX), h: Math.max(260, maxY - minY) };
  });

  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  interface EstilhacoGelo {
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
    brilhante: boolean;
  }

  interface NevoaGelida {
    x: number;
    y: number;
    vx: number;
    vy: number;
    raio: number;
    raioFim: number;
    vida: number;
    vidaMax: number;
    frente: boolean;
  }

  onMount(() => {
    const pal = PALETAS_CEL.frio;
    const cfgCel = obterConfigCel(qualidade);
    const ox = de.x - caixa.x;
    const oy = de.y - caixa.y;
    const tx = para.x - caixa.x;
    const ty = para.y - caixa.y;
    const dx = tx - ox;
    const dy = ty - oy;
    const dist = Math.max(40, Math.hypot(dx, dy));
    const ang = Math.atan2(dy, dx);
    const ux = dx / dist;
    const uy = dy / dist;
    const nx = -uy;
    const ny = ux;
    const escalaY = 0.56;
    const rng = criarRng(61421);

    const estilhacos: EstilhacoGelo[] = [];
    const nevoas: NevoaGelida[] = [];

    // Torres de cristal ao redor do bloco central (ordenadas por Y para oclusão traseira/frontal)
    const espinhosGlaciais = [
      { ox: -36, oy: -12, alt: 58, larg: 18, incl: -0.34, frente: false },
      { ox: 34, oy: -14, alt: 64, larg: 20, incl: 0.32, frente: false },
      { ox: -48, oy: 4, alt: 46, larg: 15, incl: -0.52, frente: false },
      { ox: 46, oy: 2, alt: 50, larg: 16, incl: 0.48, frente: false },
      { ox: -28, oy: 20, alt: 44, larg: 16, incl: -0.26, frente: true },
      { ox: 26, oy: 22, alt: 48, larg: 17, incl: 0.28, frente: true },
      { ox: 0, oy: 26, alt: 34, larg: 14, incl: 0.04, frente: true }
    ];

    // Anéis hexagonais de choque criogênico ao longo do feixe
    const qtdAneis = cfgCel.nivel === 'baixa' ? 3 : 5;
    const aneisHex = Array.from({ length: qtdAneis }, (_, i) => ({
      posBase: lerp(0.14, 0.86, i / Math.max(1, qtdAneis - 1)),
      raio: lerp(22, 38, i % 2 === 0 ? 0.85 : 0.25),
      rot: i * 0.45
    }));

    // 10 raios irregulares da crosta de permafrost no chão do alvo
    const permafrostPontas = Array.from({ length: 10 }, (_, i) => {
      const a = (i * Math.PI * 2) / 10 + (rng() - 0.5) * 0.16;
      return {
        a,
        fDist: lerp(0.76, 1.16, rng()),
        ramoOff: (i % 2 === 0 ? 1 : -1) * lerp(0.28, 0.48, rng())
      };
    });

    let congelou = false;
    let estalou = false;
    let acumFeixe = 0;

    /** Desenha um polígono de fita variável próprio (sem preset externo). */
    const desenharFitaPropria = (
      ctx: CanvasRenderingContext2D,
      pts: Ponto[],
      largMax: number,
      cor: string,
      corContorno?: string,
      alfa = 1,
      perfil: (f: number) => number = (f) => Math.sin(Math.pow(f, 0.72) * Math.PI)
    ) => {
      if (pts.length < 2 || largMax <= 0.4 || alfa <= 0.01) return;
      const esq: Ponto[] = [];
      const dir: Ponto[] = [];
      for (let i = 0; i < pts.length; i++) {
        const f = i / (pts.length - 1);
        const prev = pts[Math.max(0, i - 1)];
        const next = pts[Math.min(pts.length - 1, i + 1)];
        const pdx = next.x - prev.x;
        const pdy = next.y - prev.y;
        const d = Math.hypot(pdx, pdy) || 1;
        const pnx = -pdy / d;
        const pny = pdx / d;
        const w = Math.max(0.3, largMax * perfil(f) * 0.5);
        esq.push({ x: pts[i].x + pnx * w, y: pts[i].y + pny * w });
        dir.push({ x: pts[i].x - pnx * w, y: pts[i].y - pny * w });
      }
      ctx.save();
      ctx.globalAlpha = limitar(alfa, 0, 1);
      ctx.beginPath();
      ctx.moveTo(esq[0].x, esq[0].y);
      for (let i = 1; i < esq.length; i++) ctx.lineTo(esq[i].x, esq[i].y);
      for (let i = dir.length - 1; i >= 0; i--) ctx.lineTo(dir[i].x, dir[i].y);
      ctx.closePath();
      ctx.fillStyle = cor;
      ctx.fill();
      if (corContorno) {
        ctx.strokeStyle = corContorno;
        ctx.lineWidth = Math.max(1.5, largMax * 0.18);
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
      ctx.restore();
    };

    /** Desenha um anel criogênico HEXAGONAL em perspectiva ao redor do feixe (split trás/frente). */
    const desenharAnelHexagonal = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      raioH: number,
      rotEixo: number,
      giro: number,
      esp: number,
      metade: 'tras' | 'frente',
      alfa: number
    ) => {
      if (raioH <= 3 || alfa <= 0.01) return;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotEixo);
      ctx.globalAlpha = limitar(alfa, 0, 1);

      const segs = 6;
      const pts: Array<{ x: number; y: number; z: number }> = [];
      for (let i = 0; i <= segs; i++) {
        const a = (i * Math.PI * 2) / segs + giro;
        const sa = Math.sin(a);
        pts.push({
          x: Math.cos(a) * raioH,
          y: sa * raioH * 0.34,
          z: sa
        });
      }

      for (let i = 0; i < segs; i++) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        const ehFrente = (p0.z + p1.z) * 0.5 >= 0;
        if ((metade === 'frente') !== ehFrente) continue;

        ctx.lineCap = 'round';
        ctx.strokeStyle = pal.escuro;
        ctx.lineWidth = esp + 3.4;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();

        ctx.strokeStyle = metade === 'frente' ? pal.claro : pal.medio;
        ctx.lineWidth = esp;
        ctx.stroke();

        ctx.strokeStyle = pal.nucleo;
        ctx.lineWidth = Math.max(1.2, esp * 0.36);
        ctx.stroke();
      }

      ctx.restore();
    };

    /** Desenha uma mandala de geada cristalina ramificada no chão em perspectiva 3/4. */
    const desenharMandalaGeada = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      raioG: number,
      prog: number,
      ramos: number,
      alfa: number,
      rot: number
    ) => {
      const r = raioG * limitar(prog, 0, 1);
      if (r <= 3 || alfa <= 0.01) return;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, escalaY);
      ctx.rotate(rot);
      ctx.globalAlpha = limitar(alfa, 0, 1);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const trazar = () => {
        for (let i = 0; i < ramos; i++) {
          const a = (i * Math.PI * 2) / ramos;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          const pnx = -sa;
          const pny = ca;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(ca * r, sa * r);
          for (let k = 1; k <= 3; k++) {
            const d = r * (k * 0.27);
            const b = r * (0.24 - k * 0.042);
            const bx = ca * d;
            const by = sa * d;
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + ca * b * 0.65 + pnx * b, by + sa * b * 0.65 + pny * b);
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + ca * b * 0.65 - pnx * b, by + sa * b * 0.65 - pny * b);
          }
          ctx.stroke();
        }
        // Hexágono cristalino central
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI * 2) / 6;
          const px = Math.cos(a) * r * 0.42;
          const py = Math.sin(a) * r * 0.42;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      };

      ctx.strokeStyle = pal.escuro;
      ctx.lineWidth = 4.8;
      trazar();
      ctx.strokeStyle = pal.medio;
      ctx.lineWidth = 2.4;
      trazar();
      ctx.strokeStyle = pal.nucleo;
      ctx.lineWidth = 1.1;
      trazar();
      ctx.restore();
    };

    /** Desenha uma torre/espinho de cristal de gelo facetado em 3 tons cel-shaded. */
    const desenharEspinhoGelo = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      alt: number,
      larg: number,
      incl: number,
      alfa: number
    ) => {
      if (alt <= 2 || alfa <= 0.01) return;
      const tipX = incl * alt;
      const tipY = -alt;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = limitar(alfa, 0, 1);

      const pBaseE: Ponto = { x: -larg * 0.85, y: 2 };
      const pBaseM: Ponto = { x: 0, y: 6 };
      const pBaseD: Ponto = { x: larg * 0.85, y: 2 };
      const pMeioE: Ponto = { x: -larg * 0.56 + tipX * 0.48, y: -alt * 0.52 };
      const pMeioD: Ponto = { x: larg * 0.52 + tipX * 0.52, y: -alt * 0.46 };
      const pCrista: Ponto = { x: tipX * 0.45 - larg * 0.06, y: -alt * 0.42 };

      // Faceta esquerda clara
      ctx.beginPath();
      ctx.moveTo(pBaseE.x, pBaseE.y);
      ctx.lineTo(pMeioE.x, pMeioE.y);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(pCrista.x, pCrista.y);
      ctx.lineTo(pBaseM.x, pBaseM.y);
      ctx.closePath();
      ctx.fillStyle = pal.claro;
      ctx.fill();

      // Reflexo branco de aresta
      ctx.beginPath();
      ctx.moveTo(pMeioE.x, pMeioE.y);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(pCrista.x, pCrista.y);
      ctx.closePath();
      ctx.fillStyle = pal.nucleo;
      ctx.fill();

      // Faceta direita azul profundo
      ctx.beginPath();
      ctx.moveTo(pCrista.x, pCrista.y);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(pMeioD.x, pMeioD.y);
      ctx.lineTo(pBaseD.x, pBaseD.y);
      ctx.lineTo(pBaseM.x, pBaseM.y);
      ctx.closePath();
      ctx.fillStyle = pal.medio;
      ctx.fill();

      // Contorno escuro + crista interna
      ctx.strokeStyle = pal.escuro;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pBaseE.x, pBaseE.y);
      ctx.lineTo(pMeioE.x, pMeioE.y);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(pMeioD.x, pMeioD.y);
      ctx.lineTo(pBaseD.x, pBaseD.y);
      ctx.lineTo(pBaseM.x, pBaseM.y);
      ctx.closePath();
      ctx.stroke();

      ctx.strokeStyle = pal.nucleo;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(pCrista.x, pCrista.y);
      ctx.lineTo(pBaseM.x, pBaseM.y);
      ctx.stroke();

      ctx.restore();
    };

    /** Extrai trechos da dupla espiral gélida em volta do raio (trás vs frente). */
    const extrairEspiral = (compAt: number, tSeg: number, fase: number, amp: number, querFrente: boolean): Ponto[][] => {
      const segs: Ponto[][] = [];
      let atual: Ponto[] = [];
      const passos = 30;
      const voltas = Math.max(2.5, dist / 92);
      for (let i = 0; i <= passos; i++) {
        const f = i / passos;
        const th = f * Math.PI * 2 * voltas - tSeg * 15 + fase;
        const z = Math.cos(th);
        const lat = Math.sin(th) * amp * (0.3 + 0.7 * Math.sin(f * Math.PI));
        const al = f * compAt;
        const pt = { x: ox + ux * al + nx * lat, y: oy + uy * al + ny * lat };
        if ((z >= 0) === querFrente) {
          atual.push(pt);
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

    const desenharEstilhaco = (ctx: CanvasRenderingContext2D, e: EstilhacoGelo) => {
      const t = limitar(e.vida / e.vidaMax, 0, 1);
      const alfa = t < 0.76 ? 1 : 1 - (t - 0.76) / 0.24;
      const tam = e.tam * (1 - t * 0.28);
      if (tam <= 1 || alfa <= 0.02) return;

      if (e.z > 2) {
        ctx.save();
        ctx.globalAlpha = alfa * 0.34;
        ctx.fillStyle = pal.escuro;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 4, tam * 0.9, tam * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(e.x, e.y - e.z);
      ctx.rotate(e.rot);
      ctx.globalAlpha = alfa;
      ctx.beginPath();
      ctx.moveTo(tam * 1.45, 0);
      ctx.lineTo(tam * 0.15, -tam * 0.56);
      ctx.lineTo(-tam * 1.15, 0);
      ctx.lineTo(tam * 0.15, tam * 0.56);
      ctx.closePath();
      ctx.fillStyle = e.brilhante ? pal.claro : pal.medio;
      ctx.fill();
      ctx.strokeStyle = pal.escuro;
      ctx.lineWidth = 1.9;
      ctx.stroke();

      ctx.fillStyle = pal.nucleo;
      ctx.beginPath();
      ctx.moveTo(tam * 1.25, 0);
      ctx.lineTo(tam * 0.12, -tam * 0.44);
      ctx.lineTo(-tam * 0.3, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const desenharNevoa = (ctx: CanvasRenderingContext2D, n: NevoaGelida) => {
      const t = limitar(n.vida / n.vidaMax, 0, 1);
      const rAt = lerp(n.raio, n.raioFim, easeOutCubic(t));
      const alfa = t < 0.16 ? t / 0.16 : Math.max(0, 1 - (t - 0.16) / 0.84);
      if (rAt <= 2 || alfa <= 0.02) return;
      ctx.save();
      ctx.translate(n.x, n.y);
      ctx.scale(rAt * 1.18, rAt * 0.72);
      ctx.globalAlpha = alfa * 0.88;
      const lobos: Array<[number, number, number]> = [
        [0, 0, 0.56],
        [-0.45, 0.12, 0.42],
        [0.46, 0.1, 0.42],
        [-0.12, -0.3, 0.4]
      ];
      const trazar = () => {
        ctx.beginPath();
        for (const [lx, ly, lr] of lobos) {
          ctx.moveTo(lx + lr, ly);
          ctx.arc(lx, ly, lr, 0, Math.PI * 2);
        }
      };
      trazar();
      ctx.fillStyle = pal.fumacaEscura;
      ctx.fill();
      ctx.save();
      trazar();
      ctx.clip();
      ctx.translate(0, -0.2);
      trazar();
      ctx.fillStyle = pal.fumacaMedia;
      ctx.fill();
      if (cfgCel.rimLight) {
        ctx.translate(0, -0.22);
        trazar();
        ctx.fillStyle = pal.fumacaLuz;
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();
    };

    return iniciarLoopCanvas({
      canvas,
      largura: caixa.w,
      altura: caixa.h,
      duracaoMs: 2450,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt }) => {
        const tSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);

        // Atualiza estilhaços com quique no chão
        for (let i = estilhacos.length - 1; i >= 0; i--) {
          const e = estilhacos[i];
          e.vida += dt;
          if (e.vida >= e.vidaMax) {
            estilhacos.splice(i, 1);
            continue;
          }
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          e.vz -= 640 * dt;
          e.z += e.vz * dt;
          if (e.z < 0) {
            e.z = 0;
            e.vz = -e.vz * 0.34;
            e.vx *= 0.65;
            e.vy *= 0.65;
          }
          e.rot += e.vRot * dt;
        }

        // Atualiza névoas criogênicas
        for (let i = nevoas.length - 1; i >= 0; i--) {
          const n = nevoas[i];
          n.vida += dt;
          if (n.vida >= n.vidaMax) {
            nevoas.splice(i, 1);
            continue;
          }
          n.x += n.vx * dt;
          n.y += n.vy * dt;
          n.vx *= Math.pow(0.93, dt * 60);
          n.vy *= Math.pow(0.93, dt * 60);
        }

        const ativoRaio = p >= 0.16 && p <= 0.6;
        const pr = limitar((p - 0.16) / 0.44, 0, 1);
        const avanco = easeOutCubic(limitar(pr / 0.22, 0, 1));
        const compAt = dist * avanco;
        const alfaRaio = pr < 0.08 ? pr / 0.08 : pr < 0.68 ? 1 : Math.max(0, 1 - (pr - 0.68) / 0.32);

        const pd = limitar((p - 0.27) / 0.73, 0, 1);
        const emImpactoCongela = p >= 0.27 && p < 0.295;
        const emImpactoEstalo = p >= 0.77 && p < 0.8;

        // Tremor no impacto e no estalo cataclísmico
        const sh1 = p >= 0.27 && p < 0.37 ? (1 - (p - 0.27) / 0.1) * 5.2 : 0;
        const sh2 = p >= 0.77 && p < 0.89 ? (1 - (p - 0.77) / 0.12) * 8.5 : 0;
        const sh = Math.max(sh1, sh2) * (cfgCel.nivel === 'baixa' ? 0.55 : 1);
        const sx = sh ? Math.sin(tempoMs * 0.17) * sh : 0;
        const sy = sh ? Math.cos(tempoMs * 0.21) * sh : 0;

        // Emissão ao longo do raio
        if (ativoRaio && pr < 0.68) {
          acumFeixe += dt;
          if (acumFeixe > (cfgCel.nivel === 'baixa' ? 0.08 : 0.032)) {
            acumFeixe = 0;
            const f = Math.random() * avanco;
            estilhacos.push({
              x: lerp(ox, tx, f),
              y: lerp(oy, ty, f),
              z: lerp(6, 20, Math.random()),
              vx: ux * lerp(45, 130, Math.random()) + (Math.random() - 0.5) * 60,
              vy: uy * lerp(45, 130, Math.random()) + (Math.random() - 0.5) * 60,
              vz: lerp(35, 110, Math.random()),
              tam: lerp(4, 8, Math.random()),
              rot: ang + (Math.random() - 0.5) * 0.6,
              vRot: (Math.random() - 0.5) * 10,
              vida: 0,
              vidaMax: lerp(0.24, 0.52, Math.random()),
              brilhante: Math.random() > 0.4
            });
          }
        }

        // Evento de congelamento
        if (p >= 0.27 && !congelou) {
          congelou = true;
          const qtdE = escalarQtdCel(16, cfgCel, 5);
          for (let i = 0; i < qtdE; i++) {
            const a = (i * Math.PI * 2) / qtdE + (Math.random() - 0.5) * 0.35;
            const v = lerp(80, 220, Math.random());
            estilhacos.push({
              x: tx + Math.cos(a) * 14,
              y: ty + Math.sin(a) * 10,
              z: lerp(10, 28, Math.random()),
              vx: Math.cos(a) * v,
              vy: Math.sin(a) * v * 0.62,
              vz: lerp(140, 290, Math.random()),
              tam: lerp(5.5, 11.5, Math.random()),
              rot: a,
              vRot: (Math.random() - 0.5) * 14,
              vida: 0,
              vidaMax: lerp(0.45, 0.85, Math.random()),
              brilhante: i % 2 === 0
            });
          }
          const qtdN = escalarQtdCel(10, cfgCel, 4);
          for (let i = 0; i < qtdN; i++) {
            const a = (i * Math.PI * 2) / qtdN;
            nevoas.push({
              x: tx + Math.cos(a) * 24,
              y: ty + 14 + Math.sin(a) * 14,
              vx: Math.cos(a) * lerp(45, 115, Math.random()),
              vy: Math.sin(a) * lerp(22, 58, Math.random()) - 10,
              raio: 14,
              raioFim: lerp(26, 40, Math.random()),
              vida: 0,
              vidaMax: lerp(0.55, 0.95, Math.random()),
              frente: Math.sin(a) >= 0
            });
          }
        }

        // Evento de estalo cataclísmico do prisma glacial (p = 0.77)
        if (p >= 0.77 && !estalou) {
          estalou = true;
          const qtdS = escalarQtdCel(30, cfgCel, 10);
          for (let i = 0; i < qtdS; i++) {
            const a = (i * Math.PI * 2) / qtdS + (Math.random() - 0.5) * 0.28;
            const v = lerp(110, 320, Math.random());
            estilhacos.push({
              x: tx + Math.cos(a) * 22,
              y: ty + Math.sin(a) * 12,
              z: lerp(14, 48, Math.random()),
              vx: Math.cos(a) * v,
              vy: Math.sin(a) * v * 0.62,
              vz: lerp(160, 360, Math.random()),
              tam: lerp(6.5, 14.5, Math.random()),
              rot: a,
              vRot: (Math.random() - 0.5) * 18,
              vida: 0,
              vidaMax: lerp(0.42, 0.75, Math.random()),
              brilhante: i % 2 === 0
            });
          }
          const qtdN2 = escalarQtdCel(8, cfgCel, 3);
          for (let i = 0; i < qtdN2; i++) {
            const a = (i * Math.PI * 2) / qtdN2;
            nevoas.push({
              x: tx + Math.cos(a) * 18,
              y: ty + 12 + Math.sin(a) * 10,
              vx: Math.cos(a) * lerp(65, 150, Math.random()),
              vy: Math.sin(a) * lerp(30, 75, Math.random()) - 14,
              raio: 16,
              raioFim: lerp(32, 48, Math.random()),
              vida: 0,
              vidaMax: lerp(0.45, 0.72, Math.random()),
              frente: Math.sin(a) >= 0
            });
          }
        }

        // Pontos serrilhados da lança polar
        const ptsFeixe: Ponto[] = [];
        if (ativoRaio && compAt > 4) {
          const passos = 14;
          for (let i = 0; i <= passos; i++) {
            const f = i / passos;
            const trem = i === 0 || i === passos ? 0 : flip.tremor(i * 11 + 3) * 2.8;
            ptsFeixe.push({
              x: ox + ux * compAt * f + nx * trem,
              y: oy + uy * compAt * f + ny * trem
            });
          }
        }

        ctx.save();
        ctx.translate(sx, sy);

        executarPipelineCel(ctx, {
          // CAMADA 1: Mandalas de geada 3/4 + crosta de permafrost no chão + anéis e espirais traseiras + torres traseiras
          fundoEscuro: () => {
            // Mandala de antecipação no conjurador
            if (p < 0.56) {
              const fc = p < 0.15 ? p / 0.15 : Math.max(0, 1 - (p - 0.15) / 0.41);
              desenharSpriteFumaca(ctx, ox, oy + 8, 46, 28, pal.escuro, fc * 0.42);
              desenharMandalaGeada(ctx, ox, oy + 8, 48, easeOutCubic(limitar(p / 0.16, 0, 1)), 6, fc * 0.96, tSeg * 0.45);
            }

            // Crosta de permafrost 3/4 no alvo
            if (p >= 0.27) {
              const fa = pd < 0.1 ? pd / 0.1 : pd < 0.74 ? 1 : Math.max(0, 1 - (pd - 0.74) / 0.26);
              const expP = easeOutCubic(limitar(pd / 0.28, 0, 1));
              const rPF = 96 * expP;
              desenharSpriteFumaca(ctx, tx, ty + 14, rPF * 1.18, rPF * escalaY * 1.18, pal.escuro, fa * 0.52);

              // Placa poligonal congelada brilhante no chão
              ctx.save();
              ctx.translate(tx, ty + 14);
              ctx.globalAlpha = fa * 0.92;
              ctx.beginPath();
              for (let i = 0; i < permafrostPontas.length; i++) {
                const pt = permafrostPontas[i];
                const rr = rPF * pt.fDist;
                const px = Math.cos(pt.a) * rr;
                const py = Math.sin(pt.a) * rr * escalaY;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
              }
              ctx.closePath();
              ctx.fillStyle = comAlfa(pal.medio, 0.75);
              ctx.fill();
              ctx.strokeStyle = pal.escuro;
              ctx.lineWidth = 3.2;
              ctx.lineJoin = 'round';
              ctx.stroke();

              // Veios internos de gelo claro
              ctx.strokeStyle = pal.nucleo;
              ctx.lineWidth = 1.6;
              for (const pt of permafrostPontas) {
                const rr = rPF * pt.fDist * 0.85;
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(Math.cos(pt.a) * rr, Math.sin(pt.a) * rr * escalaY);
                ctx.stroke();
              }
              ctx.restore();

              desenharMandalaGeada(ctx, tx, ty + 14, 92, expP, cfgCel.nivel === 'baixa' ? 6 : 8, fa * 0.92, -tSeg * 0.18);

              // Espinhos glaciais TRASEIROS atrás do bloco principal
              if (p < 0.82) {
                const surg = easeOutBack(limitar(pd / 0.2, 0, 1));
                const alfaB = p < 0.77 ? 1 : Math.max(0, 1 - (p - 0.77) / 0.05);
                for (const esp of espinhosGlaciais) {
                  if (esp.frente) continue;
                  desenharEspinhoGelo(ctx, tx + esp.ox * surg, ty + 12 + esp.oy * surg, esp.alt * surg, esp.larg, esp.incl, alfaB);
                }
              }
            }

            // Metades traseiras dos anéis hexagonais e dupla espiral do feixe
            if (ativoRaio && compAt > 18) {
              for (const aH of aneisHex) {
                const fPos = (aH.posBase + pr * 0.36) % 0.95;
                if (fPos * dist > compAt) continue;
                desenharAnelHexagonal(
                  ctx,
                  ox + ux * fPos * dist,
                  oy + uy * fPos * dist,
                  aH.raio * (0.75 + 0.35 * avanco),
                  ang + Math.PI / 2,
                  tSeg * 2.4 + aH.rot,
                  6.2,
                  'tras',
                  alfaRaio * 0.94
                );
              }
              for (const pts of extrairEspiral(compAt, tSeg, 0, 22, false)) {
                desenharFitaPropria(ctx, pts, 7.2, pal.medio, pal.escuro, alfaRaio * 0.92);
              }
              if (cfgCel.nivel !== 'baixa') {
                for (const pts of extrairEspiral(compAt, tSeg, Math.PI, 17, false)) {
                  desenharFitaPropria(ctx, pts, 5.2, pal.claro, pal.escuro, alfaRaio * 0.86);
                }
              }
            }

            for (const n of nevoas) {
              if (!n.frente) desenharNevoa(ctx, n);
            }
          },

          // CAMADA 2a: Prisma de foco na origem + lança polar cel-shaded + bloco glacial monumental + estilhaços
          corpoCel: () => {
            // Foco criogênico girando no conjurador durante carga
            if (p < 0.36) {
              const fc = p < 0.14 ? p / 0.14 : Math.max(0, 1 - (p - 0.14) / 0.22);
              const rf = lerp(6, 22, easeOutCubic(limitar(p / 0.16, 0, 1)));
              ctx.save();
              ctx.translate(ox, oy);
              ctx.rotate(tSeg * 4.2);
              ctx.globalAlpha = fc;
              ctx.beginPath();
              for (let i = 0; i < 6; i++) {
                const a = (i * Math.PI * 2) / 6;
                const rr = i % 2 === 0 ? rf : rf * 0.56;
                if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
                else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
              }
              ctx.closePath();
              ctx.fillStyle = pal.claro;
              ctx.fill();
              ctx.strokeStyle = pal.escuro;
              ctx.lineWidth = 2.6;
              ctx.stroke();
              ctx.fillStyle = pal.nucleo;
              ctx.beginPath();
              ctx.arc(0, 0, rf * 0.34, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }

            // Raio Polar principal em 4 tons cel-shaded
            if (ativoRaio && ptsFeixe.length >= 2) {
              const larg = 20 * (0.92 + 0.1 * flip.tremor(7));
              const perf = (f: number) => 0.72 + 0.28 * Math.sin(f * Math.PI);
              desenharFitaPropria(ctx, ptsFeixe, larg + 7, pal.escuro, undefined, alfaRaio, perf);
              desenharFitaPropria(ctx, ptsFeixe, larg + 1, pal.medio, undefined, alfaRaio, perf);
              desenharFitaPropria(ctx, ptsFeixe, larg * 0.64, pal.claro, undefined, alfaRaio, perf);
              desenharFitaPropria(ctx, ptsFeixe, larg * 0.3, pal.nucleo, undefined, alfaRaio, perf);

              // Cristais serrilhados correndo sobre a espinha do raio
              const qtdC = cfgCel.nivel === 'baixa' ? 4 : 7;
              for (let i = 0; i < qtdC; i++) {
                const f = ((tSeg * 2.4 + i / qtdC) % 0.9) + 0.05;
                if (f * dist > compAt) continue;
                const lat = Math.sin(i * 2.9 + tSeg * 10) * 16;
                const px = ox + ux * f * dist + nx * lat;
                const py = oy + uy * f * dist + ny * lat;
                ctx.save();
                ctx.translate(px, py);
                ctx.rotate(ang);
                ctx.globalAlpha = alfaRaio;
                ctx.beginPath();
                ctx.moveTo(13, 0);
                ctx.lineTo(1, -5.5);
                ctx.lineTo(-10, 0);
                ctx.lineTo(1, 5.5);
                ctx.closePath();
                ctx.fillStyle = pal.claro;
                ctx.fill();
                ctx.strokeStyle = pal.escuro;
                ctx.lineWidth = 2;
                ctx.stroke();
                ctx.restore();
              }
            }

            // Monumento prismático de gelo aprisionando o alvo (até estalar em p = 0.77)
            if (p >= 0.27 && p < 0.82) {
              const surg = easeOutBack(limitar(pd / 0.18, 0, 1));
              const trem = p > 0.62 && p < 0.77 ? flip.tremor(19) * 3.2 : 0;
              const alfaB = p < 0.77 ? 1 : Math.max(0, 1 - (p - 0.77) / 0.05);

              ctx.save();
              ctx.translate(tx + trem, ty + 2);
              ctx.scale(surg, surg);
              ctx.globalAlpha = alfaB;

              const trazarBloco = (s: number) => {
                ctx.beginPath();
                ctx.moveTo(-4 * s, -68 * s);
                ctx.lineTo(36 * s, -36 * s);
                ctx.lineTo(42 * s, 16 * s);
                ctx.lineTo(8 * s, 44 * s);
                ctx.lineTo(-34 * s, 32 * s);
                ctx.lineTo(-40 * s, -22 * s);
                ctx.closePath();
              };

              // Contorno escuro forte
              ctx.fillStyle = pal.escuro;
              trazarBloco(1.09);
              ctx.fill();

              // Corpo base azul glacial
              ctx.fillStyle = pal.medio;
              trazarBloco(1.0);
              ctx.fill();

              // Faceta superior-esquerda iluminada
              ctx.fillStyle = pal.claro;
              ctx.beginPath();
              ctx.moveTo(-4, -68);
              ctx.lineTo(36, -36);
              ctx.lineTo(4, -2);
              ctx.lineTo(-40, -22);
              ctx.closePath();
              ctx.fill();

              // Faceta lateral intermediária
              ctx.fillStyle = '#47b2f5';
              ctx.beginPath();
              ctx.moveTo(-40, -22);
              ctx.lineTo(4, -2);
              ctx.lineTo(-34, 32);
              ctx.closePath();
              ctx.fill();

              // Reflexos diagonais especulares brancos recortados dentro do cristal
              ctx.save();
              trazarBloco(0.98);
              ctx.clip();
              ctx.fillStyle = pal.nucleo;
              ctx.beginPath();
              ctx.moveTo(-26, -54);
              ctx.lineTo(14, -62);
              ctx.lineTo(-14, 18);
              ctx.lineTo(-34, 8);
              ctx.closePath();
              ctx.fill();
              ctx.beginPath();
              ctx.moveTo(14, -24);
              ctx.lineTo(30, -28);
              ctx.lineTo(12, 34);
              ctx.lineTo(0, 28);
              ctx.closePath();
              ctx.fill();
              ctx.restore();

              // Arestas internas cristalinas
              ctx.strokeStyle = pal.nucleo;
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.moveTo(-4, -68);
              ctx.lineTo(4, -2);
              ctx.lineTo(8, 44);
              ctx.moveTo(4, -2);
              ctx.lineTo(36, -36);
              ctx.moveTo(4, -2);
              ctx.lineTo(-34, 32);
              ctx.stroke();

              // Trincas de pressão crescendo antes do estalo (p = 0.56..0.77)
              if (p > 0.56) {
                const pt = limitar((p - 0.56) / 0.21, 0, 1);
                ctx.strokeStyle = pal.escuro;
                ctx.lineWidth = 3.2;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(4, -2);
                ctx.lineTo(-20 * pt, -38 * pt);
                ctx.lineTo(-10 * pt, -60 * pt);
                ctx.moveTo(4, -2);
                ctx.lineTo(30 * pt, 6 * pt);
                ctx.lineTo(38 * pt, -10 * pt);
                ctx.moveTo(4, -2);
                ctx.lineTo(-16 * pt, 28 * pt);
                ctx.moveTo(4, -2);
                ctx.lineTo(18 * pt, -32 * pt);
                ctx.stroke();

                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1.4;
                ctx.stroke();
              }

              ctx.restore();

              // Espinhos glaciais FRONTAIS passando na frente da base do prisma!
              for (const esp of espinhosGlaciais) {
                if (!esp.frente) continue;
                desenharEspinhoGelo(ctx, tx + esp.ox * surg, ty + 14 + esp.oy * surg, esp.alt * surg, esp.larg, esp.incl, alfaB);
              }
            }

            // Estilhaços de gelo voando e quicando
            for (const e of estilhacos) desenharEstilhaco(ctx, e);
          },

          // CAMADA 2b: Oclusão frontal — espirais + anéis hexagonais frontais + onda hexagonal do estalo + névoa + impact frame
          oclusaoFrontal: () => {
            if (ativoRaio && compAt > 18) {
              for (const pts of extrairEspiral(compAt, tSeg, 0, 22, true)) {
                desenharFitaPropria(ctx, pts, 8.6, pal.claro, pal.escuro, alfaRaio);
              }
              if (cfgCel.nivel !== 'baixa') {
                for (const pts of extrairEspiral(compAt, tSeg, Math.PI, 17, true)) {
                  desenharFitaPropria(ctx, pts, 6.0, pal.nucleo, pal.escuro, alfaRaio * 0.94);
                }
              }
              for (const aH of aneisHex) {
                const fPos = (aH.posBase + pr * 0.36) % 0.95;
                if (fPos * dist > compAt) continue;
                desenharAnelHexagonal(
                  ctx,
                  ox + ux * fPos * dist,
                  oy + uy * fPos * dist,
                  aH.raio * (0.75 + 0.35 * avanco),
                  ang + Math.PI / 2,
                  tSeg * 2.4 + aH.rot,
                  7.4,
                  'frente',
                  alfaRaio
                );
              }
            }

            // Onda hexagonal cortante no estalo final (p >= 0.77)
            if (p >= 0.77) {
              const pe = (p - 0.77) / 0.23;
              const rEst = lerp(28, 128, easeOutCubic(pe));
              ctx.save();
              ctx.translate(tx, ty + 10);
              ctx.scale(1, escalaY);
              ctx.rotate(pe * 0.65);
              ctx.globalAlpha = Math.max(0, 1 - pe * 0.92);
              ctx.beginPath();
              for (let i = 0; i < 6; i++) {
                const a = (i * Math.PI * 2) / 6;
                const px = Math.cos(a) * rEst;
                const py = Math.sin(a) * rEst;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
              }
              ctx.closePath();
              ctx.strokeStyle = pal.escuro;
              ctx.lineWidth = lerp(14, 3, pe);
              ctx.stroke();
              ctx.strokeStyle = pal.claro;
              ctx.lineWidth = lerp(8, 1.8, pe);
              ctx.stroke();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = lerp(3.2, 0.8, pe);
              ctx.stroke();
              ctx.restore();
            }

            for (const n of nevoas) {
              if (n.frente) desenharNevoa(ctx, n);
            }

            // Impact frame pontiagudo seco no congelamento e no estalo
            if (emImpactoCongela || emImpactoEstalo) {
              const rImp = emImpactoEstalo ? 102 : 76;
              ctx.save();
              ctx.translate(tx, ty);
              ctx.beginPath();
              for (let i = 0; i < 24; i++) {
                const a = (i * Math.PI) / 12;
                const rr = i % 2 === 0 ? rImp * (i % 4 === 0 ? 1.18 : 0.82) : rImp * 0.22;
                const px = Math.cos(a) * rr;
                const py = Math.sin(a) * rr * 0.84;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
              }
              ctx.closePath();
              ctx.fillStyle = pal.escuro;
              ctx.fill();
              ctx.scale(0.84, 0.84);
              ctx.fillStyle = '#ffffff';
              ctx.fill();
              ctx.restore();
            }
          },

          // CAMADA 3: Topo 'lighter' — brilhos offscreen na origem, impacto e estalo
          topoLighter: () => {
            if (p < 0.45) {
              const fc = p < 0.14 ? p / 0.14 : Math.max(0, 1 - (p - 0.14) / 0.31);
              desenharSpriteBrilho(ctx, ox, oy, 42, pal.claro, fc * 0.65, '#ffffff', cfgCel);
            }
            if (p >= 0.27 && p < 0.77) {
              const fb = pd < 0.12 ? 1 : 0.42;
              desenharSpriteBrilho(ctx, tx, ty - 6, 76, pal.claro, fb * 0.65, '#ffffff', cfgCel);
            }
            if (p >= 0.77) {
              const pe = (p - 0.77) / 0.23;
              desenharSpriteBrilho(ctx, tx, ty, lerp(52, 108, easeOutCubic(pe)), pal.claro, (1 - pe) * 0.85, '#ffffff', cfgCel);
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
