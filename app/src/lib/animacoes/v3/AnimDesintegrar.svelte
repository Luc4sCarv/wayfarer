<script lang="ts">
  import { onMount } from 'svelte';
  import type { QualidadeAnimacao } from '../elementos';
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
    easeOutCubic,
    iniciarLoopCanvas,
    lerp,
    limitar,
    type Ponto
  } from '../motor-canvas';

  interface Props {
    /** Ponto de origem (conjurador) em pixels. */
    de: Ponto;
    /** Ponto do alvo a ser reduzido a pó, em pixels. */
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

  const margem = 148;
  const caixa = $derived.by(() => {
    const minX = Math.min(de.x, para.x) - margem;
    const minY = Math.min(de.y, para.y) - margem;
    const maxX = Math.max(de.x, para.x) + margem;
    const maxY = Math.max(de.y, para.y) + margem;
    return { x: minX, y: minY, w: Math.max(250, maxX - minX), h: Math.max(250, maxY - minY) };
  });

  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  interface ParticulaPo {
    x: number;
    y: number;
    vx: number;
    vy: number;
    tam: number;
    rot: number;
    vRot: number;
    vida: number;
    vidaMax: number;
    tipo: 'cinza' | 'cubo-verde' | 'fagulha';
  }

  onMount(() => {
    // Paleta fiel ao Livro Básico + ref 06 (esmeralda-menta brilhante contra verde-obsidiana escuro)
    const pal = {
      contorno: '#051f11',
      escuro: '#0a4a2a',
      medio: '#13b868',
      claro: '#4cff8a',
      nucleo: '#eefff4',
      cinzaEscuro: '#3d4540',
      cinzaClaro: '#9aa89e'
    };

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

    const particulas: ParticulaPo[] = [];
    let desintegrou = false;
    let acumPo = 0;

    // 4 anéis moleculares octogonais ao longo do feixe
    const qtdAneis = cfgCel.nivel === 'baixa' ? 2 : 4;
    const aneisFeixe = Array.from({ length: qtdAneis }, (_, i) => ({
      posBase: lerp(0.16, 0.84, i / Math.max(1, qtdAneis - 1)),
      raio: lerp(18, 32, i % 2 === 0 ? 0.85 : 0.25)
    }));

    /** Círculo arcano de Transmutação cel-shaded (3/4 no conjurador, anéis contra-rotativos, hexagrama + 6 glifos alquímicos, frente/trás e erosão em lascas). */
    const desenharCirculoTransmutacao = (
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
      if (rSelo <= 5 || alfa <= 0.01 || er >= 0.98) return;
      const aIni = metade === 'tras' ? Math.PI : 0;
      const aFim = metade === 'frente' ? Math.PI : Math.PI * 2;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = limitar(alfa, 0, 1);

      const desenharAro = (rA: number, esp: number, corMeio: string, corClaro: string, pedacos: number) => {
        const passo = (aFim - aIni) / pedacos;
        const gap = er <= 0.08 ? 0 : passo * limitar((er - 0.08) * 0.86, 0.06, 0.8);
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
              const prof = 0.64 + 0.52 * ((Math.sin(a) + 1) * 0.5);
              const ponta = er > 0.08 ? Math.sin(f * Math.PI) : 1;
              const rr = rA + offR + w * 0.5 * prof * (0.28 + 0.72 * ponta);
              if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr * escalaY);
              else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * escalaY);
            }
            for (let i = n; i >= 0; i--) {
              const f = i / n;
              const a = lerp(t0, t1, f);
              const prof = 0.64 + 0.52 * ((Math.sin(a) + 1) * 0.5);
              const ponta = er > 0.08 ? Math.sin(f * Math.PI) : 1;
              const rr = Math.max(1, rA + offR - w * 0.5 * prof * (0.28 + 0.72 * ponta));
              ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * escalaY);
            }
            ctx.closePath();
            ctx.fill();
          };
          const espAt = esp * (1 - er * 0.45);
          ctx.fillStyle = pal.contorno;
          trazar(espAt + 3.6);
          ctx.fillStyle = corMeio;
          trazar(espAt);
          ctx.fillStyle = corClaro;
          trazar(Math.max(1.1, espAt * 0.36), -espAt * 0.14);

          if (er > 0.22 && cfgCel.nivel !== 'baixa') {
            const aL = (t0 + t1) * 0.5;
            const rL = rA + er * 18;
            const lx = Math.cos(aL) * rL;
            const ly = Math.sin(aL) * rL * escalaY - er * 14;
            ctx.fillStyle = pal.contorno;
            ctx.fillRect(lx - 4 * (1 - er), ly - 4 * (1 - er), 8 * (1 - er), 8 * (1 - er));
            ctx.fillStyle = pal.claro;
            ctx.fillRect(lx - 2 * (1 - er), ly - 2 * (1 - er), 4 * (1 - er), 4 * (1 - er));
          }
        }
      };

      desenharAro(rSelo, 7.2, metade === 'frente' ? pal.claro : pal.medio, pal.nucleo, 4);
      desenharAro(rSelo * 0.72, 4.2, pal.medio, pal.claro, 3);

      // Plano interno: hexagrama alquímico + 6 runas de transmutação contra-rotativas
      if (metade === 'tras' && er < 0.88) {
        ctx.save();
        ctx.scale(1, escalaY);
        ctx.globalAlpha = limitar(alfa * (1 - er * 0.9), 0, 1);

        ctx.save();
        ctx.rotate(tSeg * 3.1);
        const rH = rSelo * 0.7;
        const trazarHex = () => {
          for (let g = 0; g < 2; g++) {
            ctx.beginPath();
            for (let i = 0; i < 3; i++) {
              const a = (i * Math.PI * 2) / 3 + (g * Math.PI) / 3;
              if (i === 0) ctx.moveTo(Math.cos(a) * rH, Math.sin(a) * rH);
              else ctx.lineTo(Math.cos(a) * rH, Math.sin(a) * rH);
            }
            ctx.closePath();
            ctx.stroke();
          }
        };
        ctx.lineJoin = 'round';
        ctx.strokeStyle = pal.contorno;
        ctx.lineWidth = 4.8;
        trazarHex();
        ctx.strokeStyle = pal.medio;
        ctx.lineWidth = 2.4;
        trazarHex();
        ctx.strokeStyle = pal.nucleo;
        ctx.lineWidth = 1.0;
        trazarHex();
        ctx.restore();

        const qtdR = cfgCel.nivel === 'baixa' ? 4 : 6;
        ctx.save();
        ctx.rotate(-tSeg * 3.8);
        const rRuna = rSelo * 0.87;
        const tamR = Math.max(3.8, rSelo * 0.115);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 0; i < qtdR; i++) {
          const a = (i * Math.PI * 2) / qtdR;
          ctx.save();
          ctx.translate(Math.cos(a) * rRuna, Math.sin(a) * rRuna);
          ctx.rotate(a + Math.PI / 2);
          const trazar = () => {
            ctx.beginPath();
            if (i % 2 === 0) {
              // Triângulo alquímico cortado por linha
              ctx.moveTo(0, -tamR);
              ctx.lineTo(tamR * 0.75, tamR * 0.7);
              ctx.lineTo(-tamR * 0.75, tamR * 0.7);
              ctx.closePath();
              ctx.moveTo(-tamR * 0.85, 0);
              ctx.lineTo(tamR * 0.85, 0);
            } else {
              // Losango molecular com eixo
              ctx.moveTo(0, -tamR);
              ctx.lineTo(tamR * 0.65, 0);
              ctx.lineTo(0, tamR);
              ctx.lineTo(-tamR * 0.65, 0);
              ctx.closePath();
              ctx.moveTo(-tamR * 0.9, 0);
              ctx.lineTo(tamR * 0.9, 0);
            }
            ctx.stroke();
          };
          ctx.strokeStyle = pal.contorno;
          ctx.lineWidth = 3.6;
          trazar();
          ctx.strokeStyle = pal.claro;
          ctx.lineWidth = 1.6;
          trazar();
          ctx.restore();
        }
        ctx.restore();

        ctx.restore();
      }
      ctx.restore();
    };

    /** Fita própria de espessura variável para o feixe, dupla hélice e vórtice de corrosão. */
    const desenharFita = (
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

    const extrairHelice = (compAt: number, tSeg: number, fase: number, amp: number, querFrente: boolean): Ponto[][] => {
      const segs: Ponto[][] = [];
      let atual: Ponto[] = [];
      const passos = 30;
      const voltas = Math.max(2.6, dist / 82);
      for (let i = 0; i <= passos; i++) {
        const f = i / passos;
        const th = f * Math.PI * 2 * voltas - tSeg * 20 + fase;
        const z = Math.cos(th);
        const lat = Math.sin(th) * amp * (0.28 + 0.72 * Math.sin(f * Math.PI));
        const pt = { x: ox + ux * f * compAt + nx * lat, y: oy + uy * f * compAt + ny * lat };
        if ((z >= 0) === querFrente) atual.push(pt);
        else if (atual.length >= 2) {
          segs.push(atual);
          atual = [];
        } else {
          atual = [];
        }
      }
      if (atual.length >= 2) segs.push(atual);
      return segs;
    };

    /** Fitas escuras e menta do vórtice de corrosão no alvo (ref 06 — redemoinho verde cel!). */
    const extrairVorticeAlvo = (
      idx: number,
      tSeg: number,
      raioV: number,
      querFrente: boolean
    ): Ponto[][] => {
      const segs: Ponto[][] = [];
      let atual: Ponto[] = [];
      const passos = 18;
      for (let s = 0; s <= passos; s++) {
        const f = s / passos;
        const a = (idx * Math.PI * 2) / 3 + tSeg * 5.6 + f * 3.0;
        const sa = Math.sin(a);
        const rr = raioV * (0.35 + 0.65 * Math.sin(f * Math.PI));
        const pt = {
          x: tx + Math.cos(a) * rr,
          y: ty + 14 - f * 64 + sa * rr * 0.42
        };
        if ((sa >= 0) === querFrente) atual.push(pt);
        else if (atual.length >= 2) {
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
      duracaoMs: 2450,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt }) => {
        const tSeg = tempoMs / 1000;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);

        for (let i = particulas.length - 1; i >= 0; i--) {
          const pt = particulas[i];
          pt.vida += dt;
          if (pt.vida >= pt.vidaMax) {
            particulas.splice(i, 1);
            continue;
          }
          // Pó cinzento levado pelo vento na direção do disparo e subindo suavemente
          if (pt.tipo === 'cinza') {
            pt.vx += ux * 42 * dt;
            pt.vy -= 26 * dt;
          }
          pt.vx *= Math.pow(0.96, dt * 60);
          pt.vy *= Math.pow(0.96, dt * 60);
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.rot += pt.vRot * dt;
        }

        const fSelo = p < 0.15 ? p / 0.15 : p < 0.54 ? 1 : Math.max(0, 1 - (p - 0.54) / 0.22);
        const rSelo = 48 * easeOutCubic(limitar(p / 0.18, 0, 1));
        const erSelo = p < 0.5 ? 0 : limitar((p - 0.5) / 0.26, 0, 1);

        const ativoFeixe = p >= 0.2 && p <= 0.7;
        const pr = limitar((p - 0.2) / 0.5, 0, 1);
        const avanco = easeOutCubic(limitar(pr / 0.2, 0, 1));
        const compAt = dist * avanco;
        const alfaFeixe = pr < 0.08 ? pr / 0.08 : pr < 0.66 ? 1 : Math.max(0, 1 - (pr - 0.66) / 0.34);

        const pd = limitar((p - 0.31) / 0.69, 0, 1);
        const fadeAlvo = pd < 0.1 ? pd / 0.1 : Math.pow(1 - (pd - 0.1) / 0.9, 1.25);
        const emImpactFrame = p >= 0.31 && p < 0.345;

        // Evento de desintegração em pó fino + cubos moleculares verdes
        if (p >= 0.31 && !desintegrou) {
          desintegrou = true;
          const qtdPo = escalarQtdCel(46, cfgCel, 14);
          for (let i = 0; i < qtdPo; i++) {
            const a = Math.random() * Math.PI * 2;
            const d = Math.random() * 26;
            const tipo: ParticulaPo['tipo'] = i % 3 === 0 ? 'cubo-verde' : i % 4 === 1 ? 'fagulha' : 'cinza';
            particulas.push({
              x: tx + Math.cos(a) * d,
              y: ty + Math.sin(a) * d - 6,
              vx: ux * lerp(40, 180, Math.random()) + (Math.random() - 0.5) * 90,
              vy: uy * lerp(30, 120, Math.random()) - lerp(28, 105, Math.random()),
              tam: tipo === 'cinza' ? lerp(2.8, 6.2, Math.random()) : lerp(3, 6.5, Math.random()),
              rot: Math.random() * Math.PI * 2,
              vRot: (Math.random() - 0.5) * 12,
              vida: 0,
              vidaMax: lerp(0.65, 1.35, Math.random()),
              tipo
            });
          }
        }

        if (p >= 0.32 && pd < 0.66) {
          acumPo += dt;
          if (acumPo > (cfgCel.nivel === 'baixa' ? 0.08 : 0.024)) {
            acumPo = 0;
            particulas.push({
              x: tx + (Math.random() - 0.5) * 38,
              y: ty + (Math.random() - 0.5) * 38,
              vx: ux * lerp(35, 110, Math.random()) + (Math.random() - 0.5) * 45,
              vy: -lerp(30, 88, Math.random()),
              tam: lerp(2.6, 5.8, Math.random()),
              rot: Math.random() * Math.PI,
              vRot: (Math.random() - 0.5) * 8,
              vida: 0,
              vidaMax: lerp(0.45, 0.9, Math.random()),
              tipo: Math.random() > 0.35 ? 'cinza' : 'cubo-verde'
            });
          }
        }

        const sh = p >= 0.31 && p < 0.48 ? (1 - (p - 0.31) / 0.17) * (cfgCel.nivel === 'baixa' ? 3 : 6.4) : 0;
        const sx = sh ? Math.sin(tempoMs * 0.19) * sh : 0;
        const sy = sh ? Math.cos(tempoMs * 0.23) * sh : 0;

        // Pontos do tronco do raio esverdeado
        const ptsFeixe: Ponto[] = [];
        if (ativoFeixe && compAt > 4) {
          const passos = 14;
          for (let i = 0; i <= passos; i++) {
            const f = i / passos;
            const trem = i === 0 || i === passos ? 0 : flip.tremor(i * 13 + 7) * 2.2;
            ptsFeixe.push({
              x: ox + ux * compAt * f + nx * trem,
              y: oy + uy * compAt * f + ny * trem
            });
          }
        }

        ctx.save();
        ctx.translate(sx, sy);

        executarPipelineCel(ctx, {
          // CAMADA 1: Círculo de transmutação (trás) + anéis/hélice traseiros + vórtice de corrosão traseiro
          fundoEscuro: () => {
            if (fSelo > 0.01) {
              desenharSpriteFumaca(ctx, ox, oy + 8, rSelo * 1.2, rSelo * escalaY * 1.2, pal.contorno, fSelo * 0.55);
              desenharCirculoTransmutacao(ctx, ox, oy + 8, rSelo, tSeg, fSelo * 0.96, erSelo, 'tras');
            }

            if (ativoFeixe && compAt > 18) {
              // Metade traseira dos anéis moleculares
              for (const aF of aneisFeixe) {
                const fPos = (aF.posBase + pr * 0.42) % 0.94;
                if (fPos * dist > compAt) continue;
                ctx.save();
                ctx.translate(ox + ux * fPos * dist, oy + uy * fPos * dist);
                ctx.rotate(ang + Math.PI / 2);
                ctx.globalAlpha = alfaFeixe * 0.92;
                ctx.beginPath();
                ctx.ellipse(0, 0, aF.raio, aF.raio * 0.34, 0, Math.PI, Math.PI * 2);
                ctx.strokeStyle = pal.contorno;
                ctx.lineWidth = 8.5;
                ctx.stroke();
                ctx.strokeStyle = pal.medio;
                ctx.lineWidth = 4.4;
                ctx.stroke();
                ctx.restore();
              }

              // Dupla hélice traseira
              for (const pts of extrairHelice(compAt, tSeg, 0, 16, false)) {
                desenharFita(ctx, pts, 5.4, pal.escuro, pal.contorno, alfaFeixe * 0.92);
              }
              if (cfgCel.nivel !== 'baixa') {
                for (const pts of extrairHelice(compAt, tSeg, Math.PI, 13, false)) {
                  desenharFita(ctx, pts, 4.0, pal.medio, pal.contorno, alfaFeixe * 0.88);
                }
              }
            }

            // Solo corroído e vórtice traseiro no alvo (ref 06!)
            if (p >= 0.31) {
              const exp = easeOutCubic(limitar(pd / 0.25, 0, 1));
              desenharSpriteFumaca(ctx, tx, ty + 12, 76 * exp, 44 * exp, pal.contorno, fadeAlvo * 0.72);
              if (pd < 0.75) {
                for (let v = 0; v < (cfgCel.nivel === 'baixa' ? 2 : 3); v++) {
                  for (const pts of extrairVorticeAlvo(v, tSeg, 48 * exp, false)) {
                    desenharFita(ctx, pts, 11, pal.escuro, pal.contorno, fadeAlvo * 0.92);
                  }
                }
              }
            }
          },

          // CAMADA 2a: Foco na origem + raio fino esverdeado cortante 4 tons + corrosão e pó
          corpoCel: () => {
            // Foco transmutador girando na mão do conjurador
            if (p < 0.68) {
              const fc = p < 0.16 ? p / 0.16 : Math.max(0, 1 - (p - 0.16) / 0.52);
              const rf = lerp(6, 20, easeOutCubic(limitar(p / 0.18, 0, 1)));
              ctx.save();
              ctx.translate(ox, oy);
              ctx.rotate(tSeg * 6);
              ctx.globalAlpha = fc;
              ctx.fillStyle = pal.contorno;
              ctx.fillRect(-rf * 0.8, -rf * 0.8, rf * 1.6, rf * 1.6);
              ctx.fillStyle = pal.claro;
              ctx.fillRect(-rf * 0.56, -rf * 0.56, rf * 1.12, rf * 1.12);
              ctx.fillStyle = pal.nucleo;
              ctx.fillRect(-rf * 0.28, -rf * 0.28, rf * 0.56, rf * 0.56);
              ctx.restore();
            }

            // Feixe fino esverdeado cortante (4 tons cel-shaded)
            if (ativoFeixe && ptsFeixe.length >= 2) {
              const larg = 13.5 * (0.94 + 0.08 * flip.tremor(9));
              const perf = (f: number) => 0.78 + 0.22 * Math.sin(f * Math.PI);
              desenharFita(ctx, ptsFeixe, larg + 6.5, pal.contorno, undefined, alfaFeixe, perf);
              desenharFita(ctx, ptsFeixe, larg + 1, pal.medio, undefined, alfaFeixe, perf);
              desenharFita(ctx, ptsFeixe, larg * 0.62, pal.claro, undefined, alfaFeixe, perf);
              desenharFita(ctx, ptsFeixe, larg * 0.28, pal.nucleo, undefined, alfaFeixe, perf);
            }

            // Núcleo de desintegração no alvo + anel implodindo
            if (p >= 0.31) {
              const exp = easeOutCubic(limitar(pd / 0.24, 0, 1));
              if (pd < 0.45) {
                const pi = pd / 0.45;
                ctx.save();
                ctx.translate(tx, ty);
                ctx.rotate(ang);
                ctx.globalAlpha = 1 - pi;
                ctx.beginPath();
                for (let i = 0; i < 20; i++) {
                  const a = (i * Math.PI) / 10;
                  const rr = i % 2 === 0 ? lerp(20, 68, easeOutCubic(pi)) * (i % 4 === 0 ? 1.25 : 0.78) : 14;
                  if (i === 0) ctx.moveTo(Math.cos(a) * rr * 1.25, Math.sin(a) * rr * 0.72);
                  else ctx.lineTo(Math.cos(a) * rr * 1.25, Math.sin(a) * rr * 0.72);
                }
                ctx.closePath();
                ctx.fillStyle = pal.contorno;
                ctx.fill();
                ctx.scale(0.82, 0.82);
                ctx.fillStyle = pal.claro;
                ctx.fill();
                ctx.scale(0.54, 0.54);
                ctx.fillStyle = pal.nucleo;
                ctx.fill();
                ctx.restore();
              }

              // Anel atômico implodindo sobre o alvo (p = 0.31..0.64)
              if (pd < 0.48) {
                const pim = pd / 0.48;
                const rIm = lerp(66, 8, easeOutCubic(pim));
                ctx.save();
                ctx.translate(tx, ty);
                ctx.globalAlpha = 1 - pim;
                ctx.strokeStyle = pal.contorno;
                ctx.lineWidth = 6.5;
                ctx.beginPath();
                ctx.arc(0, 0, rIm, 0, Math.PI * 2);
                ctx.stroke();
                ctx.strokeStyle = pal.claro;
                ctx.lineWidth = 3.0;
                ctx.stroke();
                ctx.restore();
              }
            }

            // Partículas de pó cinza + cubos moleculares verde-neon se desprendendo do alvo!
            for (const pt of particulas) {
              if (pt.tipo === 'fagulha') continue;
              const t = limitar(pt.vida / pt.vidaMax, 0, 1);
              const tam = pt.tam * (1 - t * 0.48);
              ctx.save();
              ctx.translate(pt.x, pt.y);
              ctx.rotate(pt.rot);
              ctx.globalAlpha = t < 0.78 ? 1 : 1 - (t - 0.78) / 0.22;
              if (pt.tipo === 'cinza') {
                ctx.fillStyle = pal.cinzaEscuro;
                ctx.fillRect(-tam * 1.15, -tam * 0.85, tam * 2.3, tam * 1.7);
                ctx.fillStyle = pal.cinzaClaro;
                ctx.fillRect(-tam * 0.75, -tam * 0.55, tam * 1.4, tam * 1.0);
              } else {
                ctx.fillStyle = pal.contorno;
                ctx.fillRect(-tam * 1.1, -tam * 1.1, tam * 2.2, tam * 2.2);
                ctx.fillStyle = pal.claro;
                ctx.fillRect(-tam * 0.72, -tam * 0.72, tam * 1.44, tam * 1.44);
                ctx.fillStyle = pal.nucleo;
                ctx.fillRect(-tam * 0.32, -tam * 0.32, tam * 0.64, tam * 0.64);
              }
              ctx.restore();
            }
          },

          // CAMADA 2b: Oclusão frontal — frente do círculo de transmutação + dupla hélice frontal + vórtice verde-escuro frontal + impact frame
          oclusaoFrontal: () => {
            if (fSelo > 0.01) {
              desenharCirculoTransmutacao(ctx, ox, oy + 8, rSelo, tSeg, fSelo, erSelo, 'frente');
            }

            if (ativoFeixe && compAt > 18) {
              for (const pts of extrairHelice(compAt, tSeg, 0, 16, true)) {
                desenharFita(ctx, pts, 6.4, pal.claro, pal.contorno, alfaFeixe);
              }
              if (cfgCel.nivel !== 'baixa') {
                for (const pts of extrairHelice(compAt, tSeg, Math.PI, 13, true)) {
                  desenharFita(ctx, pts, 4.6, pal.nucleo, pal.contorno, alfaFeixe * 0.94);
                }
              }
              for (const aF of aneisFeixe) {
                const fPos = (aF.posBase + pr * 0.42) % 0.94;
                if (fPos * dist > compAt) continue;
                ctx.save();
                ctx.translate(ox + ux * fPos * dist, oy + uy * fPos * dist);
                ctx.rotate(ang + Math.PI / 2);
                ctx.globalAlpha = alfaFeixe;
                ctx.beginPath();
                ctx.ellipse(0, 0, aF.raio, aF.raio * 0.34, 0, 0, Math.PI);
                ctx.strokeStyle = pal.contorno;
                ctx.lineWidth = 9.5;
                ctx.stroke();
                ctx.strokeStyle = pal.claro;
                ctx.lineWidth = 5.2;
                ctx.stroke();
                ctx.strokeStyle = pal.nucleo;
                ctx.lineWidth = 2.0;
                ctx.stroke();
                ctx.restore();
              }
            }

            // Vórtice de corrosão esmeralda-negro passando NA FRENTE do alvo (ref 06!)
            if (p >= 0.31 && pd < 0.78) {
              const exp = easeOutCubic(limitar(pd / 0.25, 0, 1));
              for (let v = 0; v < (cfgCel.nivel === 'baixa' ? 2 : 3); v++) {
                for (const pts of extrairVorticeAlvo(v, tSeg, 50 * exp, true)) {
                  desenharFita(ctx, pts, 13, pal.contorno, undefined, fadeAlvo * 0.96);
                  desenharFita(ctx, pts, 5.2, pal.claro, undefined, fadeAlvo);
                }
              }
            }

            if (emImpactFrame) {
              ctx.save();
              ctx.translate(tx, ty);
              ctx.rotate(ang);
              ctx.beginPath();
              for (let i = 0; i < 20; i++) {
                const a = (i * Math.PI) / 10;
                const rr = i % 2 === 0 ? 78 * (i % 4 === 0 ? 1.25 : 0.8) : 16;
                if (i === 0) ctx.moveTo(Math.cos(a) * rr * 1.25, Math.sin(a) * rr * 0.75);
                else ctx.lineTo(Math.cos(a) * rr * 1.25, Math.sin(a) * rr * 0.75);
              }
              ctx.closePath();
              ctx.fillStyle = pal.contorno;
              ctx.fill();
              ctx.scale(0.84, 0.84);
              ctx.fillStyle = '#ffffff';
              ctx.fill();
              ctx.restore();
            }
          },

          // CAMADA 3: Topo 'lighter' — brilhos verdes offscreen + fagulhas moleculares
          topoLighter: () => {
            if (p < 0.62) {
              const fc = p < 0.16 ? p / 0.16 : Math.max(0, 1 - (p - 0.16) / 0.46);
              desenharSpriteBrilho(ctx, ox, oy, 38, pal.claro, fc * 0.65, '#ffffff', cfgCel);
            }
            if (p >= 0.31 && pd < 0.7) {
              const fb = pd < 0.14 ? 1 : Math.pow(1 - (pd - 0.14) / 0.56, 1.35);
              desenharSpriteBrilho(ctx, tx, ty - 4, 82, pal.claro, fb * 0.82, '#ffffff', cfgCel);
            }
            for (const pt of particulas) {
              if (pt.tipo !== 'fagulha') continue;
              const t = limitar(pt.vida / pt.vidaMax, 0, 1);
              ctx.save();
              ctx.translate(pt.x, pt.y);
              ctx.rotate(Math.atan2(pt.vy, pt.vx));
              ctx.globalAlpha = 1 - t;
              ctx.fillStyle = pal.claro;
              ctx.fillRect(-pt.tam * 2.2, -pt.tam * 0.32, pt.tam * 3.2, pt.tam * 0.64);
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(-pt.tam, -pt.tam * 0.16, pt.tam * 1.8, pt.tam * 0.32);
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
