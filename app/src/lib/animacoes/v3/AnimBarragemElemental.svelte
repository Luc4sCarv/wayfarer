<script lang="ts">
  /**
   * Barragem Elemental de Vectorius (épica v3 · 2,75 s).
   * Círculo arcano rico → 4 esferas (ácido, eletricidade, fogo, frio) orbitam e voam em arco →
   * 4 detonações distintas → pulso final das 4 cores → resíduos próprios, fumaça cel e círculo apagando runa a runa.
   * Tudo em Canvas 2D, cel-shading (2–3 tons + contorno escuro), sem shadowBlur e sem ctx.filter.
   *
   * Props: de {x,y} conjurador · para {x,y} alvo · alvos? (até 4 pontos) · qualidade · animar · onfim
   */
  import { onMount } from 'svelte';
  import { cadenciaFlipbook, desenharSpriteBrilho, executarPipelineCel, obterConfigCel } from '../formas-cel';
  import { criarRng, easeOutCubic, iniciarLoopCanvas, lerp, limitar } from '../motor-canvas';

  let { de, para, alvos = undefined, qualidade = 'alta', animar = true, onfim = undefined }: {
    de: { x: number; y: number };
    para: { x: number; y: number };
    alvos?: { x: number; y: number }[];
    qualidade?: 'alta' | 'media' | 'baixa';
    animar?: boolean;
    onfim?: () => void;
  } = $props();

  const pontosAlvo = $derived.by(() => {
    const offs = [
      { dx: -60, dy: -34 },
      { dx: 62, dy: -30 },
      { dx: -48, dy: 42 },
      { dx: 52, dy: 40 }
    ];
    return offs.map((off, i) => {
      if (alvos && alvos.length > 0) {
        const base = alvos[i % alvos.length];
        return alvos.length >= 4 ? base : { x: base.x + off.dx * 0.7, y: base.y + off.dy * 0.7 };
      }
      return { x: para.x + off.dx, y: para.y + off.dy };
    });
  });

  const margem = 150;
  const caixa = $derived.by(() => {
    const pts = [de, ...pontosAlvo];
    const minX = Math.min(...pts.map((p) => p.x)) - margem;
    const minY = Math.min(...pts.map((p) => p.y)) - margem;
    const maxX = Math.max(...pts.map((p) => p.x)) + margem;
    const maxY = Math.max(...pts.map((p) => p.y)) + margem;
    return { x: minX, y: minY, w: Math.max(300, maxX - minX), h: Math.max(300, maxY - minY) };
  });

  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  /* ==========================================================================
     KIT DA BARRAGEM (mesmo código usado em demo.html)
     ========================================================================== */
  function criarBarragem(o: any): { quadro: (c: any, tMs: number, p: number, dt: number, cf: any) => void } {
    const { ox, oy, W, H, pipeline, brilho, flipbook, limitar, lerp, easeOutCubic, criarRng } = o;
    const TAU = Math.PI * 2, ESC = 0.56, D = 2750, RC = 78, R = 46;
    let cfg = o.cfg, baixa = false;
    const eb = (t) => { const x = limitar(t, 0, 1); return 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2); };
    const cX = (x) => limitar(x, 22, W - 22), cY = (y) => limitar(y, 28, H - 18);
    const EL = ['acido', 'eletricidade', 'fogo', 'frio'];
    const PAL = {
      acido: { b: '#0d3004', e: '#2f7d10', m: '#7fd11b', c: '#c6f545', n: '#f6ffc4' },
      eletricidade: { b: '#0a1650', e: '#2748c8', m: '#4a8cff', c: '#ffe85a', n: '#ffffff' },
      fogo: { b: '#2d0b05', e: '#d8400f', m: '#ff8a1c', c: '#ffdc4a', n: '#fff8d0' },
      frio: { b: '#0b2744', e: '#2a73b8', m: '#6ec6ee', c: '#c4f1ff', n: '#ffffff' },
      arc: { b: '#0c0522', e: '#2b1668', m: '#5b34b0', c: '#9a78ee', n: '#e4d8ff' }
    };
    const FUM = {
      acido: ['#173a0d', '#499124', '#b8f054'],
      eletricidade: ['#141b3c', '#3c5094', '#9ec5ff'],
      fogo: ['#1e1313', '#5c423d', '#e89b66'],
      frio: ['#163858', '#5298c8', '#d4f6ff']
    };
    const rnd = Math.random;

    /* ---------- primitivas ---------- */
    const ell = (c, x, y, rx, ry) => { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU); c.fill(); };
    const dsc = (c, x, y, r, cor) => { c.fillStyle = cor; c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, TAU); c.fill(); };
    const suave = (c, pts, ten = 0.22) => {
      const n = pts.length;
      c.moveTo(pts[0].x, pts[0].y);
      for (let i = 0; i < n; i++) {
        const a = pts[(i - 1 + n) % n], b = pts[i], d = pts[(i + 1) % n], e = pts[(i + 2) % n], t1 = b.p ? 0.05 : ten, t2 = d.p ? 0.05 : ten;
        c.bezierCurveTo(b.x + (d.x - a.x) * t1, b.y + (d.y - a.y) * t1, d.x - (e.x - b.x) * t2, d.y - (e.y - b.y) * t2, d.x, d.y);
      }
      c.closePath();
    };
    const blob = (cx, cy, rx, ry, n, amp, t, sd) => {
      const out = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU, k = 1 + amp * (Math.sin(a * 3 + t * 2.6 + sd) * 0.6 + Math.sin(a * 5 - t * 3.4 + sd * 1.7) * 0.4);
        out.push({ x: cx + Math.cos(a) * rx * k, y: cy + Math.sin(a) * ry * k });
      }
      return out;
    };
    const preencher = (c, pts, cor, cx, cy, s, dx, dy) => {
      c.fillStyle = cor; c.beginPath();
      suave(c, pts.map((q) => ({ x: cx + (q.x - cx) * s + dx, y: cy + (q.y - cy) * s + dy, p: q.p })));
      c.fill();
    };
    const rama = (c, a, mover) => {
      if (mover) c.moveTo(a[0].x, a[0].y); else c.lineTo(a[0].x, a[0].y);
      for (let i = 1; i < a.length - 1; i++) c.quadraticCurveTo(a[i].x, a[i].y, (a[i].x + a[i + 1].x) / 2, (a[i].y + a[i + 1].y) / 2);
      c.lineTo(a[a.length - 1].x, a[a.length - 1].y);
    };
    /** Fita de espessura variável (perfil f→0..1) com deslocamento lateral `off` e acréscimo `ext` (contorno). */
    const fitaP = (c, pts, lg, pf, off, ext) => {
      const n = pts.length, L = [], Rr = [];
      for (let i = 0; i < n; i++) {
        const f = i / (n - 1), a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, pv = pf(f), w = (lg * pv + ext * Math.min(1, pv * 6)) * 0.5, cx = pts[i].x + nx * off * pv, cy = pts[i].y + ny * off * pv;
        L.push({ x: cx + nx * w, y: cy + ny * w }); Rr.push({ x: cx - nx * w, y: cy - ny * w });
      }
      c.beginPath(); rama(c, L, true); rama(c, Rr.reverse(), false); c.closePath();
    };
    const FW = [1, 0.6, 0.3, 0.14], FO = [0, -0.22, -0.3, -0.35];
    /** Fita cel: tn[0] contorno escuro, tn[1..] tons internos cada vez mais estreitos e deslocados (luz de um lado). */
    const fita3 = (c, pts, lg, pf, tn, al = 1) => {
      if (pts.length < 3 || lg < 0.6 || al <= 0.01) return;
      c.save(); c.globalAlpha *= al;
      c.fillStyle = tn[0]; fitaP(c, pts, lg, pf, 0, 3.4); c.fill();
      for (let j = 1; j < tn.length; j++) { c.fillStyle = tn[j]; fitaP(c, pts, lg * FW[j - 1], pf, FO[j - 1] * lg, 0); c.fill(); }
      c.restore();
    };
    const PC = (f) => Math.pow(f, 0.85), PR = (f) => 1 - f * 0.88, PF = (f) => Math.pow(Math.max(0, Math.sin(Math.PI * f)), 0.7);

    /** Árvore de raios hierárquica: tronco grosso que afina + ramos filhos mais finos. */
    const raioHier = (x0, y0, x1, y1, sd, pr, lg, bow = 0) => {
      const rg = criarRng(Math.floor(sd) + 11), out = [], dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, n = Math.max(4, Math.round(L / 15));
      const pts = [{ x: x0, y: y0 }];
      for (let i = 1; i < n; i++) {
        const f = i / n, s = Math.sin(f * Math.PI), off = (rg() - 0.5) * 2 * L * 0.1 * (0.3 + 0.7 * s) + s * bow;
        pts.push({ x: x0 + dx * f + nx * off, y: y0 + dy * f + ny * off });
      }
      pts.push({ x: x1, y: y1 });
      out.push({ pts, lg });
      if (pr > 0) {
        const nb = pr > 1 ? 3 : 2;
        for (let k = 0; k < nb; k++) {
          const i = 1 + Math.floor(rg() * (n - 2)), q = pts[i], ang = Math.atan2(dy, dx) + (rg() > 0.5 ? 1 : -1) * lerp(0.4, 0.9, rg()), bl = L * lerp(0.28, 0.45, rg());
          out.push(...raioHier(q.x, q.y, q.x + Math.cos(ang) * bl, q.y + Math.sin(ang) * bl, sd * 7 + k * 13 + i, pr - 1, lg * 0.55, 0));
        }
      }
      return out;
    };
    const desRaio = (c, segs, tn, al) => { for (const s of segs) fita3(c, s.pts, s.lg, PR, tn, al); };

    /** Arco elíptico de espessura variável (3 tons), com peças erodidas (gap) para dissolver. */
    const aroX = (c, cx, cy, r, esp, a0, a1, tn, pcs, gap, sd) => {
      const span = (a1 - a0) / pcs, rg = criarRng(Math.floor(sd) + 5);
      for (let k = 0; k < pcs; k++) {
        const g = gap * (0.6 + 0.8 * rg()), s0 = a0 + k * span + span * g * 0.5, s1 = a0 + (k + 1) * span - span * g * 0.5;
        if (s1 - s0 < 0.05) continue;
        const n = Math.max(6, Math.ceil(((s1 - s0) * r) / 8));
        [[tn[0], esp + 3.4, 0], [tn[1], esp, 0], [tn[2], esp * 0.36, -esp * 0.2]].forEach(([cor, w0, ro]) => {
          c.fillStyle = cor; c.beginPath();
          for (let pass = 0; pass < 2; pass++) {
            for (let i = 0; i <= n; i++) {
              const f = pass === 0 ? i / n : 1 - i / n, a = s0 + (s1 - s0) * f, tp = pcs > 1 || gap > 0 ? Math.pow(Math.sin(Math.PI * f), 0.55) : 1, w = w0 * (0.62 + 0.38 * (Math.sin(a) + 1) * 0.5) * (0.25 + 0.75 * tp), rr = r + ro + (pass === 0 ? 1 : -1) * w * 0.5, x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * ESC;
              if (pass === 0 && i === 0) c.moveTo(x, y); else c.lineTo(x, y);
            }
          }
          c.closePath(); c.fill();
        });
      }
    };
    const anelP = (c, cx, cy, r, esp, metade, tn, al, er, sd) => {
      if (al <= 0.01 || r < 3) return;
      const back = metade === 'tras';
      c.save(); c.globalAlpha *= al;
      aroX(c, cx, cy, r, esp, back ? Math.PI : 0, back ? TAU : Math.PI, tn, 1, 0, sd);
      c.restore();
    };

    /** Gema facetada 3D (bipirâmide pentagonal): faces em 3 tons pela luz, contorno escuro e reflexo. */
    const gema = (c, x, y, r, rot, tilt, pal, al = 1, h = 1.32) => {
      if (r < 1 || al <= 0.01) return;
      const ct = Math.cos(tilt), st = Math.sin(tilt);
      const pr = (px, py, pz) => ({ mx: px, my: py * ct - pz * st, mz: py * st + pz * ct });
      const top = pr(0, -h, 0), bot = pr(0, h * 0.95, 0), V = [];
      for (let k = 0; k < 5; k++) { const a = rot + (k * TAU) / 5; V.push(pr(Math.cos(a) * 0.8, ((k % 2) - 0.5) * 0.12, Math.sin(a) * 0.8)); }
      const faces = [];
      for (let k = 0; k < 5; k++) { faces.push([top, V[k], V[(k + 1) % 5]]); faces.push([bot, V[(k + 1) % 5], V[k]]); }
      const vis = [];
      for (const f of faces) {
        const [a, b, d] = f, ux = b.mx - a.mx, uy = b.my - a.my, uz = b.mz - a.mz, vx = d.mx - a.mx, vy = d.my - a.my, vz = d.mz - a.mz;
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        const cxm = (a.mx + b.mx + d.mx) / 3, cym = (a.my + b.my + d.my) / 3, czm = (a.mz + b.mz + d.mz) / 3;
        if (nx * cxm + ny * cym + nz * czm < 0) { nx = -nx; ny = -ny; nz = -nz; }
        if (nz <= 0.02) continue;
        vis.push({ f, s: nx * -0.45 + ny * -0.62 + nz * 0.64, cx: cxm, cy: cym });
      }
      c.save(); c.globalAlpha *= al; c.lineJoin = 'round'; c.strokeStyle = pal.b; c.lineWidth = Math.max(1.3, r * 0.11);
      let best = null;
      for (const v of vis) {
        c.fillStyle = v.s > 0.6 ? pal.c : v.s > 0.15 ? pal.m : pal.e;
        c.beginPath(); v.f.forEach((q, i) => (i ? c.lineTo(x + q.mx * r, y + q.my * r) : c.moveTo(x + q.mx * r, y + q.my * r))); c.closePath(); c.fill(); c.stroke();
        if (!best || v.s > best.s) best = v;
      }
      if (best && r > 4) {
        c.fillStyle = pal.n; c.globalAlpha *= 0.82; c.beginPath();
        best.f.forEach((q, i) => { const sx = x + (best.cx + (q.mx - best.cx) * 0.46) * r, sy = y + (best.cy + (q.my - best.cy) * 0.46) * r; i ? c.lineTo(sx, sy) : c.moveTo(sx, sy); });
        c.closePath(); c.fill();
      }
      c.restore();
    };
    /** Espinho/cristal de gelo que brota do chão (prisma com ponta, 3 tons). */
    const espinho = (c, x, y, w, h, inc, pal, al) => {
      if (h < 2 || al <= 0.01) return;
      const tx = x + inc * h, ty = y - h, sy = y - h * 0.7, sx = inc * h * 0.7;
      const P = { bl: [x - w, y], bm: [x + w * 0.15, y + 3.5], br: [x + w, y], sl: [x - w * 0.8 + sx, sy], sm: [x + w * 0.1 + sx, sy + 3], sr: [x + w * 0.8 + sx, sy], t: [tx, ty] };
      c.save(); c.globalAlpha *= al; c.lineJoin = 'round'; c.strokeStyle = pal.b; c.lineWidth = 2.4;
      const poly = (pts, cor) => { c.fillStyle = cor; c.beginPath(); pts.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.closePath(); c.fill(); c.stroke(); };
      poly([P.bl, P.sl, P.sm, P.bm], pal.e); poly([P.bm, P.sm, P.sr, P.br], pal.m); poly([P.sl, P.t, P.sm], pal.m); poly([P.sm, P.t, P.sr], pal.c);
      c.fillStyle = pal.n; c.globalAlpha *= 0.85; c.beginPath();
      c.moveTo(x + w * 0.4 + inc * h * 0.05, y - h * 0.1); c.lineTo(x + w * 0.5 + sx * 0.97, sy + h * 0.06); c.lineTo(x + w * 0.64 + sx * 0.97, sy + h * 0.06); c.lineTo(x + w * 0.55 + inc * h * 0.05, y - h * 0.1); c.closePath(); c.fill();
      c.restore();
    };
    /** Gota horizontal (cabeça redonda, cauda afilada) orientada pela velocidade. */
    const gotaH = (c, x, y, s, a, pal) => {
      c.save(); c.translate(x, y); c.rotate(a);
      const f = (k, cor) => { c.fillStyle = cor; c.beginPath(); c.arc(0, 0, s * k, 0, TAU); c.fill(); c.beginPath(); c.moveTo(0, -s * k * 0.96); c.lineTo(-s * 3.2 * k, 0); c.lineTo(0, s * k * 0.96); c.closePath(); c.fill(); };
      f(1.3, pal.b); f(1, pal.m);
      c.fillStyle = pal.c; c.beginPath(); c.ellipse(s * 0.25, -s * 0.3, s * 0.45, s * 0.2, -0.3, 0, TAU); c.fill();
      c.restore();
    };
    /** Gota pendurada (pescoço fino, bulbo embaixo). */
    const gotaV = (c, x, y, w, len, cor) => {
      c.fillStyle = cor; c.beginPath(); c.moveTo(x - w * 0.4, y);
      c.bezierCurveTo(x - w * 0.3, y + len * 0.4, x - w, y + len - w * 1.8, x - w, y + len - w);
      c.arc(x, y + len - w, w, Math.PI, 0, true);
      c.bezierCurveTo(x + w, y + len - w * 1.8, x + w * 0.3, y + len * 0.4, x + w * 0.4, y); c.closePath(); c.fill();
    };
    const bolha = (c, x, y, r, pal) => {
      c.save(); c.fillStyle = pal.c; c.globalAlpha *= 0.5; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      c.globalAlpha *= 2; c.strokeStyle = pal.b; c.lineWidth = Math.max(1.4, r * 0.2); c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
      dsc(c, x - r * 0.32, y - r * 0.34, r * 0.26, pal.n); c.restore();
    };
    const puff = (c, x, y, r, t3, al, sd) => {
      if (r < 1.5 || al <= 0.01) return;
      const rg = criarRng(Math.floor(sd * 97) + 13), rot = (rg() - 0.5) * 0.9;
      const lobos = [[0, 0.04, 0.58], [-0.46, 0.14, 0.42], [0.46, 0.1, 0.4], [-0.14, -0.32, 0.44], [0.24, -0.26, 0.36]];
      const montar = (sc = 1) => { c.beginPath(); for (const [lx, ly, lr] of lobos) { c.moveTo(lx + lr * sc, ly); c.arc(lx, ly, lr * sc, 0, TAU); } };
      c.save(); c.translate(x, y); c.rotate(rot); c.scale(r * 1.16, r * 0.98); c.globalAlpha *= al;
      montar(1.1); c.fillStyle = t3[0]; c.fill();
      c.save(); montar(1.0); c.fillStyle = t3[0]; c.fill(); c.clip();
      c.save(); c.translate(-0.16, -0.18); montar(1.0); c.fillStyle = t3[1]; c.fill(); c.restore();
      c.save(); c.translate(-0.34, -0.34); montar(0.84); c.fillStyle = t3[2]; c.fill(); c.restore();
      c.restore(); c.restore();
    };
    const vaporAcido = (c, x, y, r, al, sd) => {
      if (r < 1 || al <= 0.01) return;
      c.save(); c.globalAlpha *= al;
      const pts = blob(x, y, r * 1.15, r * 0.72, 8, 0.16, 0, sd);
      preencher(c, pts, PAL.acido.m, x, y, 1, 0, 0);
      preencher(c, pts, PAL.acido.c, x, y, 0.58, -r * 0.18, -r * 0.12);
      c.restore();
    };
    /** Recorte orgânico em gota para fill/clip('evenodd') dentro da massa de fogo. */
    const recorteGota = (c, cx, cy, rx, ry, ang, curv = 0.28) => {
      if (rx <= 0.6 || ry <= 0.6) return;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const rot = (lx, ly) => ({ x: cx + lx * ca - ly * sa, y: cy + lx * sa + ly * ca });
      suave(c, [
        { ...rot(0, -ry * 1.15), p: true },
        rot(rx * 0.92 + curv * rx, -ry * 0.15),
        rot(rx * 0.6, ry * 0.86),
        rot(-curv * rx * 0.35, ry * 0.96),
        rot(-rx * 0.8 + curv * rx * 0.5, ry * 0.2),
        rot(-rx * 0.55 + curv * rx, -ry * 0.46)
      ]);
    };
    /** Faixa de fluxo afilada nas duas pontas para destaque amarelo dentro da chama. */
    const linhaFluxo = (c, pts, lg, cor, al = 1, pico = 0.34) => {
      const n = pts.length;
      if (n < 2 || lg <= 0.4 || al <= 0.01) return;
      const L = [], Rr = [];
      for (let i = 0; i < n; i++) {
        const f = i / (n - 1), a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
        const env = f < pico ? Math.sin((f / Math.max(0.05, pico)) * Math.PI * 0.5) : Math.pow(Math.max(0, 1 - (f - pico) / Math.max(0.05, 1 - pico)), 1.35);
        const w = lg * env * 0.5;
        L.push({ x: pts[i].x + nx * w, y: pts[i].y + ny * w }); Rr.push({ x: pts[i].x - nx * w, y: pts[i].y - ny * w });
      }
      c.save(); c.globalAlpha *= al; c.fillStyle = cor; c.beginPath(); c.moveTo(L[0].x, L[0].y);
      for (let i = 1; i < n; i++) c.lineTo(L[i].x, L[i].y);
      for (let i = n - 1; i >= 0; i--) c.lineTo(Rr[i].x, Rr[i].y);
      c.closePath(); c.fill(); c.restore();
    };
    /** Gota curva de chama desprendida (3 tons cel). */
    const gotaChama = (c, x, y, w, len, ang, curv, al) => {
      if (w <= 0.6 || len <= 1.2 || al <= 0.01) return;
      const p = PAL.fogo, cv = limitar(curv, -1.1, 1.1);
      const tr = (sx, sy, ox = 0, oy = 0) => {
        const ww = w * sx, ll = len * sy, cc2 = cv * ww * 1.1;
        c.beginPath(); c.moveTo(ox + ll * 0.62, oy + cc2 * 0.2);
        c.bezierCurveTo(ox + ll * 0.22, oy - ww * 0.85 + cc2 * 0.5, ox - ll * 0.28, oy - ww * 0.58 + cc2 * 0.9, ox - ll * 0.62, oy + cc2 * 1.1);
        c.bezierCurveTo(ox - ll * 0.2, oy + ww * 0.22 + cc2 * 0.5, ox + ll * 0.26, oy + ww * 0.72, ox + ll * 0.62, oy + cc2 * 0.2);
        c.closePath(); c.fill();
      };
      c.save(); c.translate(x, y); c.rotate(ang); c.globalAlpha *= al;
      c.fillStyle = p.b; tr(1.15, 1.08); c.fillStyle = p.e; tr(1, 1); c.fillStyle = p.c; tr(0.56, 0.72, len * 0.08, -w * 0.06);
      if (w >= 3) { c.fillStyle = p.n; tr(0.28, 0.42, len * 0.14, -w * 0.08); }
      c.restore();
    };
    /** Polilinha quebrada em zigue-zague afiado + fita angular centrada (estilo AnimRelampago). */
    const raioPts = (x0, y0, x1, y1, segs, desl, sd, bow = 0) => {
      const rg = criarRng(Math.floor(sd) + 17), dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      const pts = [{ x: x0, y: y0 }];
      for (let i = 1; i < segs; i++) {
        const f = i / segs, env = Math.sin(f * Math.PI), sn = i % 2 === 0 ? 1 : -1;
        const off = (sn * lerp(0.36, 1, rg()) + (rg() - 0.5) * 0.44) * desl * (0.28 + 0.72 * env) + env * bow;
        pts.push({ x: x0 + dx * f + nx * off, y: y0 + dy * f + ny * off });
      }
      pts.push({ x: x1, y: y1 });
      return pts;
    };
    const raioFita = (c, pts, w0, w1, cor) => {
      const n = pts.length;
      if (n < 2 || (w0 < 0.22 && w1 < 0.22)) return;
      const L = [], Rr = [];
      for (let i = 0; i < n; i++) {
        const f = i / (n - 1), a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
        const w = lerp(w0, w1, Math.pow(f, 0.78)) * 0.5;
        L.push({ x: pts[i].x + nx * w, y: pts[i].y + ny * w }); Rr.push({ x: pts[i].x - nx * w, y: pts[i].y - ny * w });
      }
      c.fillStyle = cor; c.beginPath(); c.moveTo(L[0].x, L[0].y);
      for (let i = 1; i < n; i++) c.lineTo(L[i].x, L[i].y);
      if (w1 <= 0.8) c.lineTo(pts[n - 1].x, pts[n - 1].y);
      for (let i = n - 1; i >= 0; i--) c.lineTo(Rr[i].x, Rr[i].y);
      c.closePath(); c.fill();
    };
    const raioArcoFita = (c, pts, lg, cor) => {
      const n = pts.length;
      if (n < 2 || lg < 0.25) return;
      const L = [], Rr = [];
      for (let i = 0; i < n; i++) {
        const f = i / (n - 1), a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
        const w = lg * Math.pow(Math.max(0, Math.sin(Math.PI * f)), 0.62) * 0.5;
        L.push({ x: pts[i].x + nx * w, y: pts[i].y + ny * w }); Rr.push({ x: pts[i].x - nx * w, y: pts[i].y - ny * w });
      }
      c.fillStyle = cor; c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < n - 1; i++) c.lineTo(L[i].x, L[i].y);
      c.lineTo(pts[n - 1].x, pts[n - 1].y);
      for (let i = n - 2; i >= 1; i--) c.lineTo(Rr[i].x, Rr[i].y);
      c.closePath(); c.fill();
    };
    const tracarRamo = (c, pts, w0, w1, nv, al, er = 0) => {
      if (pts.length < 2 || al <= 0.01 || er >= 0.96) return;
      const lim = er > 0.14 ? Math.max(2, Math.ceil(pts.length * (1 - (er - 0.14) * 0.45))) : pts.length;
      const sub = pts.slice(0, lim), sc = 1 - er * 0.5, p = PAL.eletricidade;
      const wb = w0 * sc, wp = w1 * sc, ext = nv === 0 ? 5.8 : nv === 1 ? 4.0 : 2.8;
      c.save(); c.globalAlpha *= al;
      raioFita(c, sub, wb + ext, wp + ext * 0.3, p.b);
      raioFita(c, sub, wb, wp, nv === 0 ? p.m : p.e);
      raioFita(c, sub, wb * (nv === 0 ? 0.68 : 0.64), wp * 0.54, nv === 2 ? '#8ce8ff' : p.c);
      if (nv <= 1 && er < 0.82) raioFita(c, sub, wb * (nv === 0 ? 0.38 : 0.32), Math.max(0.45, wp * 0.3), p.n);
      c.restore();
    };
    const tracarArcoEl = (c, pts, lg, al) => {
      if (pts.length < 3 || lg < 0.5 || al <= 0.01) return;
      const p = PAL.eletricidade;
      c.save(); c.globalAlpha *= al;
      raioArcoFita(c, pts, lg + 4.4, p.b);
      raioArcoFita(c, pts, lg, p.m);
      raioArcoFita(c, pts, lg * 0.64, p.c);
      raioArcoFita(c, pts, lg * 0.34, p.n);
      c.restore();
    };
    const arcoElPts = (x0, y0, x1, y1, bow, kink, sd) => {
      const rg = criarRng(Math.floor(sd) + 23), dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      const pts = [{ x: x0, y: y0 }], n = 5;
      let drift = 0;
      for (let i = 1; i < n; i++) {
        const f = i / n, env = Math.sin(f * Math.PI);
        drift = drift * 0.4 + (rg() - 0.5) * 2 * kink;
        const off = env * bow + drift * env;
        pts.push({ x: x0 + dx * f + nx * off, y: y0 + dy * f + ny * off - env * Math.abs(bow) * 0.35 });
      }
      pts.push({ x: x1, y: y1 });
      return pts;
    };
    const arvoreRaio = (x0, y0, x1, y1, w0, w1, sd, qSec, qTerc) => {
      const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx);
      const segs = Math.max(5, Math.round(L / 13));
      const tronco = raioPts(x0, y0, x1, y1, segs, Math.min(14, L * 0.15), sd);
      const ramos = [{ pts: tronco, w0, w1, nv: 0 }];
      const rg = criarRng(Math.floor(sd) + 73);
      for (let k = 0; k < qSec; k++) {
        const idx = limitar(Math.round(lerp(0.16, 0.76, (k + 0.5) / qSec) * (tronco.length - 1)), 1, tronco.length - 2);
        const q = tronco[idx], lado = k % 2 === 0 ? 1 : -1;
        const aS = ang + lado * lerp(0.42, 0.92, rg()), lenS = L * lerp(0.38, 0.62, rg());
        const xS = cX(q.x + Math.cos(aS) * lenS), yS = cY(q.y + Math.sin(aS) * lenS);
        const ptsS = raioPts(q.x, q.y, xS, yS, 4, Math.min(8, lenS * 0.16), sd + k * 41 + 19);
        const wS = lerp(w0, w1, idx / (tronco.length - 1)) * lerp(0.56, 0.68, rg());
        ramos.push({ pts: ptsS, w0: wS, w1: 1.0, nv: 1 });
        for (let t = 0; t < qTerc; t++) {
          if (ptsS.length < 4) continue;
          const qt = ptsS[t === 0 ? 1 : 2], lT = (k + t) % 2 === 0 ? -1 : 1;
          const aT = aS + lT * lerp(0.36, 0.76, rg()), lenT = lenS * lerp(0.46, 0.66, rg());
          const ptsT = raioPts(qt.x, qt.y, cX(qt.x + Math.cos(aT) * lenT), cY(qt.y + Math.sin(aT) * lenT), 3, Math.min(5, lenT * 0.18), sd + k * 97 + t * 29);
          ramos.push({ pts: ptsT, w0: Math.max(3.2, wS * 0.54), w1: 0.45, nv: 2 });
        }
      }
      return ramos;
    };
    const desArvore = (c, ramos, al, er = 0) => {
      for (let i = ramos.length - 1; i >= 0; i--) tracarRamo(c, ramos[i].pts, ramos[i].w0, ramos[i].w1, ramos[i].nv, al, er);
    };
    /** Nuvem/selo elétrico no ponto de origem do raio (sempre dentro do palco). */
    const seloNuvemRaio = (c, x, y, r, al, fq) => {
      if (r < 3 || al <= 0.01) return;
      const p = PAL.eletricidade, pts = blob(x, y, r * 1.25, r * 0.56, 10, 0.18, 0, fq * 0.2);
      c.save(); c.globalAlpha *= al;
      preencher(c, pts, p.b, x, y, 1.14, 0, 1);
      preencher(c, pts, '#162768', x, y, 1.0, 0, 0);
      preencher(c, pts, p.e, x, y, 0.78, 0, 1.5);
      c.fillStyle = p.m; ell(c, x, y + r * 0.16, r * 0.64, r * 0.24);
      c.fillStyle = p.c; ell(c, x, y + r * 0.2, r * 0.42, r * 0.16);
      c.fillStyle = p.n; ell(c, x, y + r * 0.22, r * 0.22, r * 0.09);
      c.restore();
    };
    /** Bola de plasma e clarão pontiagudo no impacto elétrico (sem disco azul liso). */
    const plasmaImpacto = (c, gx, gy, rMax, k, fq) => {
      if (k <= 0.02) return;
      const p = PAL.eletricidade, rg = criarRng(fq * 29 + 13), nSp = 10, pts = [];
      for (let i = 0; i < nSp * 2; i++) {
        const a = (i * Math.PI) / nSp + (fq % 4) * 0.22;
        const rr = rMax * k * (i % 2 === 0 ? lerp(0.8, 1.32, rg()) : lerp(0.32, 0.48, rg()));
        pts.push({ x: gx + Math.cos(a) * rr, y: gy - 3 + Math.sin(a) * rr * 0.66 });
      }
      const poly = (sc, cor) => {
        c.fillStyle = cor; c.beginPath();
        pts.forEach((q, idx) => {
          const px = gx + (q.x - gx) * sc, py = gy - 3 + (q.y - (gy - 3)) * sc;
          idx ? c.lineTo(px, py) : c.moveTo(px, py);
        });
        c.closePath(); c.fill();
      };
      c.save(); c.globalAlpha *= Math.min(1, k * 1.35);
      poly(1.14, p.b); poly(1.0, p.m); poly(0.7, p.c); poly(0.42, p.n);
      dsc(c, gx, gy - 3, rMax * 0.34 * k, p.c); dsc(c, gx, gy - 3, rMax * 0.2 * k, p.n);
      c.restore();
    };

    /* ---------- estado ---------- */
    const ts = o.alvos.map((a) => ({ x: cX(a.x), y: cY(a.y) }));
    const pc = { x: ts.reduce((s, a) => s + a.x, 0) / 4, y: ts.reduce((s, a) => s + a.y, 0) / 4 + 8 };
    const cc = { x: ox, y: oy + 10 };
    const ocy = oy - 28, tilt = -0.3;
    const orb = (i, tS) => {
      const a = (i * Math.PI) / 2 + tS * 4.3, lx = Math.cos(a) * 60, ly = Math.sin(a) * 21;
      return { x: ox + lx * Math.cos(tilt) - ly * Math.sin(tilt), y: ocy + lx * Math.sin(tilt) + ly * Math.cos(tilt), fr: Math.sin(a) >= 0, k: 1 + 0.12 * Math.sin(a), a, dir: Math.atan2(Math.cos(a) * 21, -Math.sin(a) * 60) + tilt };
    };
    const starRot = (tS) => tS * 0.45;
    const nodeLit = (p, i) => limitar((p - i * 0.026) / 0.04, 0, 1);
    const nodePos = (i, tS, rC) => { const a = starRot(tS) + (i * Math.PI) / 2; return { x: cc.x + Math.cos(a) * rC * 0.78, y: cc.y + Math.sin(a) * rC * 0.78 * ESC }; };

    const es = EL.map((el, i) => {
      const e = { el, i, pal: PAL[el], tx: ts[i].x, ty: ts[i].y, bn: i * 0.026, tL: 0.3 + i * 0.08, dv: 0.16, det: false, acum: 0, ac2: 0 };
      e.tI = e.tL + e.dv;
      e.S = orb(i, (e.tL * D) / 1000);
      const dx = e.tx - e.S.x, dy = e.ty - e.S.y, d = Math.hypot(dx, dy) || 1;
      e.nx = -dy / d; e.ny = dx / d;
      e.alt = Math.min([34, 56, 44, 50][i] * (0.5 + 0.5 * Math.min(1, d / 230)), Math.max(8, Math.min(e.S.y, e.ty) - 36));
      const rg = criarRng(700 + i * 31);
      e.crk = Array.from({ length: 7 }, (_, k) => {
        const a = (k * TAU) / 7 + rg() * 0.4, L = lerp(0.7, 1.25, rg()), pts = [];
        for (let j = 0; j <= 4; j++) { const f = j / 4, aa = a + (rg() - 0.5) * 0.35; pts.push({ x: Math.cos(aa) * L * f, y: Math.sin(aa) * L * f * ESC }); }
        return pts;
      });
      e.bol = Array.from({ length: 4 }, (_, k) => {
        const r2 = criarRng(300 + i * 13 + k), a = (k * TAU) / 4 + 0.45 + (r2() - 0.5) * 0.35, dd = lerp(0.36, 0.72, r2());
        return { ax: Math.cos(a) * dd, ay: Math.sin(a) * dd, ph: k * 0.26 + r2() * 0.14, rm: lerp(8.5, 12.5, r2()) };
      });
      const r3 = criarRng(900 + i);
      e.sp = Array.from({ length: 9 }, (_, k) => { const a = (k * TAU) / 9 + 0.25 + r3() * 0.15; return { a, rr: 0.62 + r3() * 0.3, w: lerp(6, 10, r3()), h: lerp(34, 62, r3()), inc: Math.cos(a) * 0.2 + (r3() - 0.5) * 0.3, ts: 0.5 + r3() * 0.2, q: false, cap: Math.sin(a) < 0 ? 0 : 2 }; });
      e.sp.push({ a: 0, rr: 0, w: 11, h: 74, inc: -0.1, ts: 0.66, q: false, cap: 1 }, { a: 1, rr: 0.12, w: 8, h: 52, inc: 0.18, ts: 0.72, q: false, cap: 1 });
      e.sp.sort((p1, p2) => Math.sin(p1.a) * p1.rr - Math.sin(p2.a) * p2.rr);
      return e;
    });
    const OND = [(u) => Math.sin(u * TAU * 1.5 + 0.8) * 9, (u) => Math.sin(u * TAU * 3.5) * 5, (u) => Math.sin(u * TAU) * 12, (u) => Math.sin(u * TAU * 2.5 + 1) * 7];
    const voo = (e, u) => {
      const uu = Math.pow(limitar(u, 0, 1), 0.9), s = Math.sin(Math.PI * uu), od = OND[e.i](uu) * Math.pow(s, 0.7);
      const gx = e.S.x + (e.tx - e.S.x) * uu + e.nx * od, gy = e.S.y + (e.ty - e.S.y) * uu + e.ny * od;
      return { x: cX(gx), y: cY(gy - s * e.alt), sy: lerp(oy + 12, e.ty + 8, uu) + e.ny * od, sx: cX(gx) };
    };

    /* ---------- partículas ---------- */
    const fr = [];
    const emit = (q) => { if (fr.length < 360) fr.push({ vida: 0, g: 0, dm: 1, rot: 0, vr: 0, vx: 0, vy: 0, ch: null, sd: rnd() * 9, ...q }); };
    const atualizarFrags = (dt) => {
      for (let i = fr.length - 1; i >= 0; i--) {
        const f = fr[i];
        f.vida += dt;
        if (f.vida >= f.vidaMax) { fr.splice(i, 1); continue; }
        if (f.esp) { f.ang += f.w * dt; f.rad += f.rv * dt; f.cy -= f.sobe * dt; f.x = f.cx + Math.cos(f.ang) * f.rad; f.y = f.cy + Math.sin(f.ang) * f.rad * ESC; continue; }
        f.vy += f.g * dt; const dm = Math.pow(f.dm, dt * 60); f.vx *= dm; f.vy *= dm; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt;
        if (f.t === 'gota' && f.ch !== null && f.y >= f.ch && f.vy > 0) { f.t = 'mancha'; f.vida = 0; f.vidaMax = 1.1; f.vx = f.vy = f.g = 0; f.y = f.ch; }
      }
    };
    const desenharFrags = (c, luz) => {
      for (const f of fr) {
        const isL = f.t === 'brasa' || f.t === 'fagulha';
        if (isL !== luz) continue;
        const u = f.vida / f.vidaMax, al = u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3, pal = PAL[f.el];
        c.save(); c.globalAlpha = al;
        if (f.t === 'gota') gotaH(c, f.x, f.y, f.tam * (1 - u * 0.2), Math.atan2(f.vy, f.vx), pal);
        else if (f.t === 'mancha') { c.globalAlpha = al * 0.85 * (1 - u * 0.5); c.fillStyle = pal.b; ell(c, f.x, f.y, f.tam * 1.9, f.tam * 0.9); c.fillStyle = pal.m; ell(c, f.x, f.y - 0.5, f.tam * 1.45, f.tam * 0.65); }
        else if (f.t === 'cristal') gema(c, f.x, f.y, f.tam * (1 - u * 0.35), f.rot, 0.5, pal, 1, 1.1);
        else if (f.t === 'bolha') bolha(c, f.x + Math.sin(f.vida * 6 + f.sd) * 3, f.y, f.tam * (1 - u * 0.2), pal);
        else if (f.t === 'fumaca') puff(c, f.x, f.y, f.tam * (0.68 + u * 0.78), FUM[f.el], (f.alM || 0.78) * (u < 0.18 ? u / 0.18 : 1), f.sd);
        else if (f.t === 'vapor') vaporAcido(c, f.x + Math.sin(f.vida * 5 + f.sd) * 4, f.y, f.tam * (0.72 + u * 0.6), 0.44 * (1 - u), f.sd);
        else if (f.t === 'brasa') {
          const a = f.esp ? f.ang + Math.PI / 2 : Math.atan2(f.vy, f.vx);
          c.translate(f.x, f.y); c.rotate(a); c.fillStyle = pal.m; c.beginPath(); c.ellipse(0, 0, f.tam * 2, f.tam * 0.8, 0, 0, TAU); c.fill(); c.fillStyle = pal.n; c.beginPath(); c.ellipse(0, 0, f.tam * 1.1, f.tam * 0.38, 0, 0, TAU); c.fill();
        } else if (f.t === 'fagulha') {
          const a = Math.atan2(f.vy, f.vx), l = f.tam * 3.2;
          c.strokeStyle = pal.c; c.lineCap = 'round'; c.lineWidth = f.tam * 0.9; c.beginPath(); c.moveTo(f.x - Math.cos(a) * l, f.y - Math.sin(a) * l); c.lineTo(f.x, f.y); c.stroke();
          c.strokeStyle = '#ffffff'; c.lineWidth = f.tam * 0.38; c.stroke();
        }
        c.restore();
      }
    };

    /* ---------- círculo arcano de Vectorius ---------- */
    const glifo = (c, t, s) => {
      c.beginPath();
      switch (t % 6) {
        case 0: c.moveTo(0, -s); c.lineTo(s * 0.6, 0); c.lineTo(0, s); c.lineTo(-s * 0.6, 0); c.closePath(); c.moveTo(0, -s * 0.5); c.lineTo(0, s * 0.5); break;
        case 1: c.moveTo(-s * 0.6, -s); c.lineTo(s * 0.5, -s * 0.2); c.lineTo(-s * 0.5, s * 0.2); c.lineTo(s * 0.6, s); break;
        case 2: c.moveTo(-s * 0.7, s * 0.8); c.lineTo(0, -s); c.lineTo(s * 0.7, s * 0.8); c.moveTo(-s * 0.4, s * 0.1); c.lineTo(s * 0.4, s * 0.1); break;
        case 3: c.moveTo(0, -s); c.lineTo(0, s); c.moveTo(-s * 0.6, -s * 0.3); c.lineTo(s * 0.6, s * 0.3); c.moveTo(s * 0.6, -s * 0.3); c.lineTo(-s * 0.6, s * 0.3); break;
        case 4: c.arc(0, -s * 0.2, s * 0.55, Math.PI * 0.9, Math.PI * 2.1); c.moveTo(0, s * 0.35); c.lineTo(0, s); break;
        default: c.moveTo(-s * 0.6, -s * 0.8); c.lineTo(-s * 0.6, s * 0.8); c.lineTo(s * 0.6, s * 0.8); c.moveTo(0, -s * 0.8); c.lineTo(0, s * 0.2);
      }
      c.stroke();
    };
    const noGema = (c, x, y, i, lit, escala) => {
      const ar = PAL.arc;
      dsc(c, x, y, 10.5 * escala, ar.b);
      if (lit < 0.05) { c.fillStyle = '#1a1040'; ell(c, x, y, 8 * escala, 6.6 * escala); c.strokeStyle = ar.m; c.lineWidth = 1.4; c.beginPath(); c.ellipse(x, y, 8 * escala, 6.6 * escala, 0, 0, TAU); c.stroke(); return; }
      const pe = PAL[EL[i]], k = 0.8 + 0.2 * lit;
      c.fillStyle = pe.e; ell(c, x, y, 8.6 * k * escala, 7.1 * k * escala); c.fillStyle = pe.m; ell(c, x, y, 6.3 * k * escala, 5.2 * k * escala); c.fillStyle = pe.c; ell(c, x, y, 3.7 * k * escala, 3 * k * escala); c.fillStyle = pe.n; ell(c, x, y, 1.6 * k * escala, 1.3 * k * escala);
    };
    const circulo = (c, p, tS, al, er, metade, rC) => {
      if (rC < 6 || al < 0.01) return;
      const back = metade === 'tras', a0 = back ? Math.PI : 0, a1 = back ? TAU : Math.PI, pcs = er > 0.04 ? 5 : 1, gap = er * 0.75, ar = PAL.arc;
      const tn = back ? [ar.b, ar.e, ar.m] : [ar.b, ar.m, ar.c];
      c.save(); c.globalAlpha = al;
      if (back) {
        c.fillStyle = '#0a0320'; c.globalAlpha = al * 0.66; ell(c, cc.x, cc.y, rC * 1.05, rC * 1.05 * ESC);
        c.fillStyle = '#220f56'; c.globalAlpha = al * 0.5; ell(c, cc.x, cc.y, rC * 0.82, rC * 0.82 * ESC);
        c.globalAlpha = al * (1 - er * 0.85);
        c.save(); c.translate(cc.x, cc.y); c.scale(1, ESC); c.rotate(starRot(tS)); c.lineJoin = 'round';
        const sq = (kk = 1) => { for (let s = 0; s < 2; s++) { c.beginPath(); for (let j = 0; j < 4; j++) { const a = (s * Math.PI) / 4 + (j * Math.PI) / 2, x = Math.cos(a) * rC * 0.78 * kk, y = Math.sin(a) * rC * 0.78 * kk; j ? c.lineTo(x, y) : c.moveTo(x, y); } c.closePath(); c.stroke(); } };
        c.strokeStyle = ar.b; c.lineWidth = 6.4; sq(); c.strokeStyle = ar.m; c.lineWidth = 3.6; sq(); c.strokeStyle = ar.c; c.lineWidth = 1.5; sq();
        for (let j = 0; j < 4; j++) { const l = nodeLit(p, j) * (1 - er), pe = PAL[EL[j]], an = (j * Math.PI) / 2; c.strokeStyle = ar.b; c.lineWidth = 4; c.beginPath(); c.moveTo(Math.cos(an) * rC * 0.2, Math.sin(an) * rC * 0.2); c.lineTo(Math.cos(an) * rC * 0.78, Math.sin(an) * rC * 0.78); c.stroke(); c.strokeStyle = l > 0.3 ? pe.m : ar.m; c.lineWidth = 1.8; c.stroke(); c.strokeStyle = ar.b; c.lineWidth = 6; c.beginPath(); c.arc(0, 0, rC * 0.2, an + 0.25, an + Math.PI / 2 - 0.25); c.stroke(); c.strokeStyle = l > 0.3 ? pe.c : ar.c; c.lineWidth = 3; c.stroke(); }
        c.rotate(-starRot(tS) * 2.6); c.strokeStyle = ar.b; c.lineWidth = 4.4; sq(0.5); c.strokeStyle = ar.m; c.lineWidth = 2.2; sq(0.5); c.strokeStyle = ar.n; c.lineWidth = 0.9; sq(0.5);
        c.restore();
        for (let j = 0; j < 4; j++) {
          const a = starRot(tS) + Math.PI / 4 + (j * Math.PI) / 2;
          dsc(c, cc.x + Math.cos(a) * rC * 0.78, cc.y + Math.sin(a) * rC * 0.78 * ESC, 4.2, ar.b); dsc(c, cc.x + Math.cos(a) * rC * 0.78, cc.y + Math.sin(a) * rC * 0.78 * ESC, 2.4, ar.c);
        }
        for (let j = 0; j < 4; j++) { const q = nodePos(j, tS, rC); noGema(c, q.x, q.y, j, nodeLit(p, j) * (1 - er), 1); }
        c.globalAlpha = al;
      }
      aroX(c, cc.x, cc.y, rC, 9, a0, a1, tn, pcs, gap, 1);
      aroX(c, cc.x, cc.y, rC * 0.86, 3.2, a0, a1, tn, pcs, gap, 2);
      aroX(c, cc.x, cc.y, rC * 0.6, 5.5, a0, a1, tn, pcs, gap, 3);
      aroX(c, cc.x, cc.y, rC * 0.5, 2.2, a0, a1, tn, pcs, gap, 4);
      const N = 12, lim = er * 1.1 - 0.05;
      c.lineCap = 'round'; c.lineJoin = 'round';
      for (let i = 0; i < N; i++) {
        const a = (i * TAU) / N - tS * 0.35;
        if (Math.sin(a) < 0 !== back || i / N < lim) continue;
        const lit = nodeLit(p, i % 4), pe = PAL[EL[i % 4]], col = lit > 0.5 ? (back ? pe.m : pe.c) : back ? ar.m : ar.c;
        c.save(); c.translate(cc.x + Math.cos(a) * rC * 0.93, cc.y + Math.sin(a) * rC * 0.93 * ESC); c.scale(1, ESC); c.rotate(a + Math.PI / 2);
        c.strokeStyle = ar.b; c.lineWidth = 3.6; glifo(c, i, rC * 0.074); c.strokeStyle = col; c.lineWidth = 1.7; glifo(c, i, rC * 0.074);
        c.restore();
      }
      c.restore();
    };

    /* ---------- esferas ---------- */
    const esfAcido = (c, x, y, r, t) => {
      const p = PAL.acido, pts = blob(x, y, r, r * 0.95, 11, 0.1, t, 3);
      for (let k = 0; k < 3; k++) {
        const dx = (k - 1) * r * 0.42, len = r * (0.4 + 0.32 * (0.5 + 0.5 * Math.sin(t * 4 + k * 2.1))), wy = y + r * 0.78;
        gotaV(c, x + dx, wy, r * 0.2 + 1.8, len + 2.5, p.b); gotaV(c, x + dx, wy, r * 0.2, len, p.m);
      }
      preencher(c, pts, p.b, x, y, 1.14, 0, 0); preencher(c, pts, p.e, x, y, 1, 0, 0); preencher(c, pts, p.m, x, y, 0.9, -r * 0.05, -r * 0.05);
      c.save(); c.globalAlpha = 0.5; preencher(c, blob(x + r * 0.2, y + r * 0.2, r * 0.5, r * 0.46, 8, 0.15, t * 1.3, 9), p.e, x, y, 1, 0, 0); c.restore();
      preencher(c, blob(x - r * 0.24, y - r * 0.28, r * 0.46, r * 0.4, 8, 0.18, t * 1.6, 5), p.c, x, y, 1, 0, 0);
      c.fillStyle = p.n; ell(c, x - r * 0.34, y - r * 0.4, r * 0.2, r * 0.13);
      c.strokeStyle = p.c; c.lineWidth = 1.5;
      for (let k = 0; k < 3; k++) { const a = t * 0.9 + k * 2.1, bx = x + Math.cos(a) * r * 0.42, by = y + Math.sin(a) * r * 0.3 + r * 0.1; c.beginPath(); c.arc(bx, by, r * (0.12 + 0.04 * k), 0, TAU); c.stroke(); }
      c.strokeStyle = p.n; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r * 0.82, Math.PI * 1.08, Math.PI * 1.55); c.stroke();
    };
    const esfEletrica = (c, x, y, r, t, fq) => {
      const p = PAL.eletricidade;
      c.save(); c.globalAlpha = 0.42; dsc(c, x, y, r * 1.32, p.e); c.globalAlpha = 0.7; c.strokeStyle = p.b; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r * 1.32, 0, TAU); c.stroke(); c.restore();
      gema(c, x, y, r * 0.95, t * 2.2, 0.35, p, 1, 1.2);
      c.save(); c.globalAlpha = 0.85; dsc(c, x, y, r * 0.3, p.c); dsc(c, x, y, r * 0.16, p.n); c.restore();
      const K = baixa ? 2 : 4, rg = criarRng(fq * 13 + 5);
      for (let k = 0; k < K; k++) {
        const a = (k * TAU) / K + fq * 0.9, L = r * (1.8 + 0.5 * rg());
        desRaio(c, raioHier(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, x + Math.cos(a) * L, y + Math.sin(a) * L, fq * 31 + k * 7, 1, 4.6, (k % 2 ? 1 : -1) * r * 0.5), [p.b, p.m, p.c, p.n], 1);
      }
    };
    const silFogo = (r, L, wm, ns, t, ph) => {
      const sp = (f, f2) => Math.sin(f * 5.5 - t * 14 + f2) * r * 0.22 * f, n = 6, pts = [{ x: r * 1.05 + ns, y: Math.sin(t * 8 + ph) * r * 0.04 }, { x: r * 0.7 + ns, y: -r * 0.8 * wm }];
      for (let i = 1; i < n; i++) { const f = i / n, w = Math.max(r * 0.1 * wm, r * 0.95 * wm * Math.pow(1 - f, 0.75)); pts.push({ x: lerp(r * 0.3 + ns, -L, f), y: sp(f, ph) - w }); }
      pts.push({ x: -L * 1.05, y: sp(1, ph), p: true });
      for (let i = n - 1; i >= 1; i--) { const f = i / n, w = Math.max(r * 0.1 * wm, r * 0.95 * wm * Math.pow(1 - f, 0.75)); pts.push({ x: lerp(r * 0.3 + ns, -L, f), y: sp(f, ph + 0.6) + w }); }
      pts.push({ x: r * 0.7 + ns, y: r * 0.8 * wm });
      return pts;
    };
    const esfFogo = (c, x, y, r, ang, t) => {
      const p = PAL.fogo, L = r * 3.4;
      c.save(); c.translate(x, y); c.rotate(ang);
      [[p.b, 1.08, 1.12, 0, 0], [p.e, 1, 1, 0, 0.5], [p.m, 0.74, 0.74, r * 0.1, 1], [p.c, 0.46, 0.46, r * 0.2, 1.7], [p.n, 0.2, 0.22, r * 0.3, 2.3]].forEach(([cor, lm, wm, ns, ph]) => { c.fillStyle = cor; c.beginPath(); suave(c, silFogo(r, L * lm, wm, ns, t, ph)); c.fill(); });
      const fl = []; for (let i = 0; i <= 7; i++) { const f = i / 7; fl.push({ x: lerp(r * 0.5, -L * 0.7, f), y: -r * 0.32 * (1 - f * 0.6) + Math.sin(f * 5 - t * 14) * r * 0.08 }); }
      c.fillStyle = p.c; fitaP(c, fl, r * 0.34, (f) => Math.sin(Math.min(1, f * 3) * Math.PI * 0.5) * Math.pow(1 - f, 1.2), 0, 0); c.fill();
      c.restore();
    };
    const esfFrio = (c, x, y, r, t) => {
      const p = PAL.frio;
      c.save(); c.globalAlpha = 0.22; for (let k = 0; k < 3; k++) { const a = t * 1.3 + k * 2.1; puff(c, x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.5, r * 0.6, ['#0b2744', '#2a73b8', '#c4f1ff'], 1, k); } c.restore();
      gema(c, x, y, r, t * 1.6, 0.35, p, 1, 1.4);
      for (let k = 0; k < 3; k++) { const a = -t * 3.2 + (k * TAU) / 3; gema(c, x + Math.cos(a) * r * 1.8, y + Math.sin(a) * r * 1.1, r * 0.3, t * 4 + k, 0.5, p, 1, 1.1); }
    };
    const desEsfera = (c, e, x, y, r, ang, tS, fq) => {
      if (r < 1.5) return;
      if (e.el === 'acido') esfAcido(c, x, y, r, tS); else if (e.el === 'eletricidade') esfEletrica(c, x, y, r, tS, fq); else if (e.el === 'fogo') esfFogo(c, x, y, r, ang, tS); else esfFrio(c, x, y, r, tS);
    };
    const estOrb = (e, p, tS) => {
      if (p < e.bn || p >= e.tL) return null;
      const pb = limitar((p - e.bn) / 0.06, 0, 1), ob = orb(e.i, tS), nd = nodePos(e.i, tS, RC), k = easeOutCubic(pb);
      return { x: lerp(nd.x, ob.x, k), y: lerp(nd.y, ob.y, k), fr: pb < 1 || ob.fr, r: 15 * ob.k * (0.2 + 0.8 * eb(pb)), dir: ob.dir, nd };
    };
    const trilha = (c, e, u, fq) => {
      const p = e.pal, pts = [], u0 = Math.max(0, u - 0.55);
      for (let k = 0; k <= 14; k++) pts.push(voo(e, lerp(u0, u, k / 14)));
      if (pts.length < 4) return;
      if (e.el === 'acido') { fita3(c, pts, 15, PC, [p.b, p.m, p.c]); fita3(c, pts.map((q, k) => ({ x: q.x, y: q.y + 4 + Math.sin(k * 0.9) * 3 + k * 0.4 })), 7, PC, [p.b, p.e], 0.7); }
      else if (e.el === 'eletricidade') { const rg = criarRng(fq * 9 + 3); fita3(c, pts.map((q, k) => ({ x: q.x + (rg() - 0.5) * 7 * (1 - k / 14), y: q.y + (rg() - 0.5) * 7 * (1 - k / 14) })), 10, PC, [p.b, p.m, p.c, p.n]); }
      else if (e.el === 'fogo') fita3(c, pts, 13, PC, [p.b, p.e, p.m, p.c]);
      else { fita3(c, pts, 12, PC, [p.b, p.e, p.m], 0.6); for (let k = 3; k < 14; k += 6) { const q = pts[k]; gema(c, q.x, q.y + Math.sin(k * 3) * 3, 3.4 + k * 0.4, k * 1.7 + fq * 0.4, 0.4, p, 0.55 + 0.45 * Math.abs(Math.sin(fq * 1.3 + k)), 1.1); } }
    };

    /* ---------- detonações ---------- */
    const elecAnel = (c, e, pd, fq, metade) => {
      if (pd > 0.62) return;
      const K = baixa ? 4 : 5, rg = criarRng(fq * 13 + e.i * 5), rr = R * lerp(0.36, 1.28, easeOutCubic(limitar(pd / 0.48, 0, 1))), gy = e.ty + 8, al = pd < 0.14 ? 1 : 1 - (pd - 0.14) / 0.48;
      const back = metade === 'tras';
      for (let k = 0; k < K; k++) {
        const a = (k * TAU) / K + (fq % 5) * 0.12 + e.i, span = 0.92, mid = a + span * 0.5;
        if (Math.sin(mid) < 0 !== back) continue;
        const pts = [], kIdx = 2 + (k % 2);
        for (let j = 0; j <= 6; j++) {
          const f = j / 6, an = a + span * f;
          const kink = j === kIdx ? (rg() > 0.5 ? 1 : -1) * 0.11 : j === kIdx + 1 ? (rg() - 0.5) * 0.07 : 0;
          const r2 = rr * (1 + kink), elev = Math.sin(f * Math.PI) * 9;
          pts.push({ x: e.tx + Math.cos(an) * r2, y: gy + Math.sin(an) * r2 * ESC - 2 - elev });
        }
        tracarArcoEl(c, pts, lerp(11.8, 5.8, pd / 0.62), al);
      }
    };
    /** Explosão de fogo em silhueta única fortemente inclinada e assimétrica (fluxo para a direita, estilo formas-fogo.ts). */
    const massaFogo = (c, e, pd, tS, fq) => {
      const p = e.pal, gx = e.tx, gy = e.ty + 8;
      const exp = easeOutCubic(limitar(pd / 0.16, 0, 1));
      const er = pd < 0.34 ? 0 : limitar((pd - 0.34) / 0.52, 0, 1);
      if (er >= 0.96 || exp < 0.04) return;
      const al = pd < 0.06 ? pd / 0.06 : er < 0.72 ? 1 : Math.max(0, 1 - (er - 0.72) / 0.28);
      const W = R * lerp(0.5, 1.06, exp) * (1 - er * 0.32);
      const H = R * lerp(0.56, 1.54, exp) * (1 - er * 0.18);
      const sub = er * R * 0.32;
      const montar = (escW, escH, ph, dx = 0, dy = 0) => {
        const w = W * escW, h = H * escH;
        const sw1 = Math.sin(tS * 6.4 + ph) * w * 0.09, sw2 = Math.cos(tS * 5.2 + ph * 1.3) * w * 0.11, sw3 = Math.sin(tS * 7.6 + ph * 0.7) * w * 0.1;
        const s1 = Math.sin(tS * 6.8 + ph), s2 = Math.cos(tS * 5.6 + ph), s3 = Math.sin(tS * 7.8 + ph + 1.2);
        return [
          { x: dx - w * 0.06, y: gy - sub + dy + w * 0.22 },
          { x: dx - w * 0.58, y: gy - sub + dy + w * 0.14 },
          { x: dx - w * 0.88, y: gy - sub + dy - h * 0.06 },
          { x: dx - w * 0.72 + sw1 * 0.4, y: gy - sub + dy - h * (0.4 + 0.05 * s1), p: true },
          { x: dx - w * 0.52 + sw1 * 0.2, y: gy - sub + dy - h * 0.28 },
          { x: dx - w * 0.48 + sw2 * 0.35, y: gy - sub + dy - h * 0.56 },
          { x: dx - w * 0.16 + sw2 * 0.8, y: gy - sub + dy - h * (0.82 + 0.06 * s2), p: true },
          { x: dx - w * 0.06 + sw2 * 0.3, y: gy - sub + dy - h * 0.52 },
          { x: dx + w * 0.12 + sw3 * 0.5, y: gy - sub + dy - h * 0.92 },
          { x: dx + w * 0.58 + sw3 * 1.15, y: gy - sub + dy - h * (1.32 + 0.07 * s3), p: true },
          { x: dx + w * 0.56 + sw3 * 0.55, y: gy - sub + dy - h * 0.82 },
          { x: dx + w * 0.52 + sw1 * 0.25, y: gy - sub + dy - h * 0.6 },
          { x: dx + w * 1.16 + sw1 * 0.85, y: gy - sub + dy - h * (0.72 + 0.06 * s1), p: true },
          { x: dx + w * 0.86 + sw2 * 0.25, y: gy - sub + dy - h * 0.34 },
          { x: dx + w * 1.24 + sw2 * 0.5, y: gy - sub + dy - h * (0.24 + 0.04 * s2), p: true },
          { x: dx + w * 0.64, y: gy - sub + dy + w * 0.14 }
        ].map((q) => ({ x: gx + q.x, y: q.y, p: q.p }));
      };
      c.save(); c.globalAlpha *= al;
      if (pd < 0.13) {
        const kf = 1 - pd / 0.13, rg = criarRng(fq * 19 + 7), fl = [];
        for (let k = 0; k < 14; k++) {
          const a = (k * Math.PI) / 7 + 0.2, rr = R * lerp(0.45, 1.32, kf) * (k % 2 === 0 ? lerp(0.85, 1.25, rg()) : 0.42);
          fl.push({ x: gx + Math.cos(a) * rr, y: gy - 14 + Math.sin(a) * rr * 0.74 });
        }
        const pf = (sc, cor) => { c.fillStyle = cor; c.beginPath(); fl.forEach((q, idx) => { const px = gx + (q.x - gx) * sc, py = gy - 14 + (q.y - (gy - 14)) * sc; idx ? c.lineTo(px, py) : c.moveTo(px, py); }); c.closePath(); c.fill(); };
        c.save(); c.globalAlpha *= kf; pf(1.12, p.b); pf(1, p.m); pf(0.68, p.c); pf(0.38, p.n); c.restore();
      }
      c.fillStyle = p.b; c.beginPath(); suave(c, montar(1.06, 1.04, 0, 0, 1.5)); c.fill();
      c.save(); c.beginPath(); suave(c, montar(1.0, 1.0, 0, 0, 0));
      if (!baixa && pd > 0.12) {
        for (let k = 0; k < 2; k++) {
          const fb = (tS * 1.15 + k * 0.52) % 1, vb = Math.sin(fb * Math.PI), escB = (0.48 + er * 1.1) * vb;
          if (escB > 0.2) recorteGota(c, gx + W * lerp(-0.1, 0.56, fb) + (k === 0 ? -W * 0.12 : W * 0.16), gy - sub - H * lerp(0.28, 0.88, fb), W * 0.11 * escB, H * 0.12 * escB, 0.45, 0.34);
        }
      }
      c.fillStyle = p.e; c.fill('evenodd'); c.clip('evenodd');
      c.fillStyle = p.m; c.beginPath(); suave(c, montar(0.84, 0.86, 0.75, W * 0.06, H * 0.04)); c.fill();
      c.fillStyle = p.c; c.beginPath(); suave(c, montar(0.56, 0.6, 1.45, -W * 0.04, H * 0.07)); c.fill();
      const guias = [
        [[-0.36, 0.08], [-0.36, -0.34], [-0.14, -0.72]],
        [[-0.12, 0.1], [0.08, -0.48], [0.5, -1.14]],
        [[0.16, 0.06], [0.56, -0.28], [1.02, -0.62]]
      ];
      for (let g = 0; g < (baixa ? 2 : 3); g++) {
        const [p0, p1, p2] = guias[g], ptsF = [];
        for (let s = 0; s <= 7; s++) {
          const u = s / 7, iu = 1 - u;
          const fx = iu * iu * p0[0] + 2 * iu * u * p1[0] + u * u * p2[0] + Math.sin(u * 4.5 - tS * 7 + g * 1.4) * 0.06 * u;
          const fy = iu * iu * p0[1] + 2 * iu * u * p1[1] + u * u * p2[1];
          ptsF.push({ x: gx + fx * W, y: gy - sub + fy * H });
        }
        linhaFluxo(c, ptsF, W * (g === 1 ? 0.24 : 0.16), p.c, 0.96, 0.3);
      }
      if (!baixa) {
        c.fillStyle = p.e;
        const fm2 = (tS * 0.95 + 0.2) % 1, vm2 = Math.sin(fm2 * Math.PI);
        if (vm2 > 0.2) { c.beginPath(); recorteGota(c, gx + W * lerp(0.24, 0.62, fm2), gy - sub - H * lerp(0.16, 0.62, fm2), W * 0.13 * vm2, H * 0.12 * vm2, 0.55, 0.36); c.fill(); }
      }
      if (er < 0.56) {
        const fm = 1 - er / 0.56;
        c.fillStyle = p.n; c.beginPath(); suave(c, montar(0.3 * fm, 0.32 * fm, 2.1, -W * 0.08, H * 0.08)); c.fill();
      }
      c.restore();
      const qG = baixa ? 3 : 6;
      for (let k = 0; k < qG; k++) {
        const fg = (tS * (1.2 + (k % 3) * 0.2) + k * 0.19) % 1, vg = Math.sin(fg * Math.PI);
        if (vg <= 0.12) continue;
        const xOff = lerp(-0.1, 1.52, fg) * W + (k % 2 ? 8 : -6);
        const yOff = -H * lerp(0.26, 1.38, fg) + (k % 3 - 1) * 10;
        gotaChama(c, gx + xOff, gy - sub + yOff, W * 0.12 * vg, H * 0.22 * vg, -0.72 + (k % 3) * 0.16, 0.48, vg);
      }
      c.restore();
    };
    const espinhoK = (c, e, S, pd) => {
      const g = eb(limitar((pd - 0.02 - e.sp.indexOf(S) * 0.011) / 0.15, 0, 1));
      let hf = g;
      if (pd >= S.ts) hf = 0.2 * Math.max(0, 1 - (pd - S.ts) / (0.92 - S.ts));
      if (hf < 0.02) return;
      const bx = e.tx + Math.cos(S.a) * R * S.rr, by = e.ty + 8 + Math.sin(S.a) * R * S.rr * ESC + 3, al = pd > 0.85 ? Math.max(0, (1 - pd) / 0.15) : 1;
      espinho(c, bx, by, S.w, S.h * hf, S.inc, e.pal, al);
      if (pd > S.ts - 0.07 && pd < S.ts) {
        const h = S.h * hf, rg = criarRng(Math.floor(S.a * 100));
        c.save(); c.strokeStyle = '#ffffff'; c.lineWidth = 1.6; c.lineJoin = 'miter'; c.beginPath(); c.moveTo(bx + S.inc * h, by - h);
        for (let j = 1; j <= 4; j++) c.lineTo(bx + S.inc * h * (1 - j / 4) + (j % 2 ? 1 : -1) * S.w * 0.55 * rg(), by - h * (1 - j / 4));
        c.stroke(); c.restore();
      }
    };
    const det = (c, e, capa, p, tS, fq) => {
      if (p < e.tI) return;
      const pd = limitar((p - e.tI) / (1 - e.tI), 0, 1), pal = e.pal, gx = e.tx, gy = e.ty + 8, ex = easeOutCubic(limitar(pd / 0.24, 0, 1)), fm = pd < 0.78 ? 1 : Math.max(0, 1 - (pd - 0.78) / 0.22), i = e.i;
      if (pd < 0.4 && (capa === 0 || capa === 2) && e.el !== 'fogo' && e.el !== 'eletricidade') { const po = pd / 0.4; anelP(c, gx, gy, R * lerp(0.24, 1.4, easeOutCubic(po)), lerp(11, 2, po), capa === 0 ? 'tras' : 'frente', [pal.b, pal.m, pal.c], 1 - po * 0.85, Math.max(0, (po - 0.3) / 0.7), i * 17 + 3); }
      if (e.el === 'acido') {
        const sh = 1 - Math.max(0, (pd - 0.6) / 0.4) * 0.55, rx = R * 0.98 * ex * sh, ry = R * 0.52 * ex * sh;
        if (capa === 0) {
          c.save(); c.globalAlpha = fm * 0.6; c.fillStyle = '#10200a'; c.beginPath(); suave(c, blob(gx, gy + 2, rx * 1.28, ry * 1.3, 14, 0.2, tS * 0.5, i)); c.fill(); c.restore();
          c.save(); c.globalAlpha = Math.min(1, fm * 1.3);
          const pb = blob(gx, gy, rx, ry, 16, 0.09, tS, 5 + i);
          preencher(c, pb, pal.b, gx, gy, 1.1, 0, 1); preencher(c, pb, pal.m, gx, gy, 1, 0, 0); preencher(c, pb, pal.c, gx, gy, 0.93, 0, -1.2); preencher(c, pb, pal.m, gx, gy, 0.84, 0, 0.4); preencher(c, pb, pal.e, gx, gy, 0.62, 0, 2); preencher(c, pb, pal.m, gx, gy, 0.36, 0, 2.6);
          c.restore();
        } else if (capa === 1) {
          if (pd < 0.36) {
            const u = pd / 0.36, h = R * 0.98 * Math.sin(Math.PI * Math.pow(u, 0.65)), rr = R * 0.48 * (1 - u * 0.35) + 4;
            if (h > 2) {
              const cy = gy - h * 0.5, pts = blob(gx, cy, rr, h * 0.6 + 3, 12, 0.12, tS * 1.3, i + 9);
              for (let k = 0; k < 3; k++) { const dx = (k - 1) * rr * 0.48, len = 7 + 10 * (0.5 + 0.5 * Math.sin(tS * 6 + k)); gotaV(c, gx + dx, cy + h * 0.46, 4.6, len + 2.2, pal.b); gotaV(c, gx + dx, cy + h * 0.46, 3.2, len, pal.m); }
              preencher(c, pts, pal.b, gx, cy, 1.12, 0, 0); preencher(c, pts, pal.e, gx, cy, 1, 0, 0); preencher(c, pts, pal.m, gx, cy, 0.84, -rr * 0.08, 0); preencher(c, pts, pal.c, gx, cy, 0.46, -rr * 0.24, -h * 0.18);
              c.fillStyle = pal.n; ell(c, gx - rr * 0.28, cy - h * 0.26, rr * 0.16, h * 0.08);
            }
          }
          const nb = baixa ? 2 : 4;
          for (let k = 0; k < nb; k++) {
            const b = e.bol[k], ph = (tS * 1.1 + b.ph) % 1;
            if (pd < 0.14) continue;
            const bx = gx + b.ax * rx * 0.88, by = gy + b.ay * ry * 0.78;
            c.save(); c.globalAlpha = fm;
            if (ph < 0.82) bolha(c, bx, by - 2, b.rm * Math.sin((ph / 0.82) * Math.PI * 0.5) * ex * sh, pal);
            else { const q = (ph - 0.82) / 0.18; c.globalAlpha = fm * (1 - q); c.strokeStyle = pal.c; c.lineWidth = 2; c.beginPath(); c.ellipse(bx, by - 2, b.rm * (1 + q * 0.85) * sh, b.rm * (1 + q * 0.85) * 0.68 * sh, 0, 0, TAU); c.stroke(); }
            c.restore();
          }
        } else if (capa === 3 && pd < 0.35) brilho(c, gx, gy - 10, R * 1.1, pal.c, (1 - pd / 0.35) * 0.7, '#ffffff', cfg);
      } else if (e.el === 'eletricidade') {
        if (capa === 0) {
          c.save(); c.globalAlpha = fm * 0.45; c.fillStyle = '#080c1e'; c.beginPath(); suave(c, blob(gx + 2, gy + 1, R * 1.12 * ex, R * 0.6 * ex, 11, 0.34, 0, i + 2)); c.fill();
          c.globalAlpha = fm * 0.36; c.fillStyle = '#14204c'; c.beginPath(); suave(c, blob(gx - 2, gy, R * 0.68 * ex, R * 0.36 * ex, 9, 0.3, 0, i + 6)); c.fill(); c.restore();
          e.crk.forEach((cr) => {
            const wp = cr.map((q) => ({ x: gx + q.x * R * ex, y: gy + q.y * R * ex }));
            c.save(); c.globalAlpha = fm * 0.8; c.fillStyle = '#040718'; fitaP(c, wp, R * 0.095, PR, 0, 0); c.fill();
            if (pd < 0.9) {
              const kg = (1 - pd / 0.9) * (0.76 + 0.24 * Math.sin(tS * 15 + cr[1].x * 7));
              c.globalAlpha = kg * 0.95; c.fillStyle = pal.m; fitaP(c, wp, R * 0.056, PR, 0, 0); c.fill();
              if (pd < 0.65) { c.globalAlpha = (1 - pd / 0.65) * 0.95; c.fillStyle = pal.c; fitaP(c, wp, R * 0.028, PR, 0, 0); c.fill(); }
            }
            c.restore();
          });
          if (pd < 0.48) {
            const aG = 1 - pd / 0.48, qG = baixa ? 2 : 3;
            for (let k = 0; k < qG; k++) {
              const an = (k * TAU) / qG + 0.45 + (fq % 3) * 0.16, rr = R * lerp(0.55, 1.18, easeOutCubic(limitar(pd / 0.28, 0, 1)));
              const tx = gx + Math.cos(an) * rr, ty = gy - 2 + Math.sin(an) * rr * ESC;
              desArvore(c, arvoreRaio(gx, gy - 2, tx, ty, 9.2, 1.2, fq * 17 + k * 31, baixa ? 0 : 1, 0), aG);
            }
          }
          elecAnel(c, e, pd, fq, 'tras');
        } else if (capa === 1) {
          if (pd < 0.42) {
            const a = pd < 0.12 ? 1 : 1 - (pd - 0.12) / 0.3, erR = pd < 0.18 ? 0 : (pd - 0.18) / 0.24;
            const topY = Math.max(46, Math.min(gy - 58, gy - 88)), topX = cX(gx - 22);
            seloNuvemRaio(c, topX, topY, 18 * (0.75 + 0.25 * (1 - erR)), a, fq);
            desArvore(c, arvoreRaio(topX, topY + 2, gx, gy - 3, lerp(15.2, 10.5, pd / 0.42), 4.6, fq * 31 + i * 7, baixa ? 2 : 4, baixa ? 0 : 2), a, erR);
            if (!baixa && pd < 0.3) tracarRamo(c, raioPts(topX + 4, topY + 4, gx, gy - 3, 5, 11, fq * 43 + 9, 10), 6.2, 1.8, 1, a * 0.9, erR);
            if (pd < 0.26) plasmaImpacto(c, gx, gy, 32, 1 - pd / 0.26, fq);
          }
          if (pd > 0.22 && pd < 0.97) {
            const rg = criarRng(fq * 11 + i * 5), alRes = pd < 0.78 ? 0.96 : Math.max(0, 1 - (pd - 0.78) / 0.19), qArc = baixa ? 2 : 4;
            for (let k = 0; k < qArc; k++) {
              const a1 = (k * TAU) / qArc + (fq % 7) * 0.28 + rg() * 0.4, a2 = a1 + lerp(1.0, 2.0, rg());
              const r1 = R * lerp(0.18, 0.72, rg()), r2 = R * lerp(0.45, 1.02, rg());
              const x1 = gx + Math.cos(a1) * r1, y1 = gy - 2 + Math.sin(a1) * r1 * ESC, x2 = gx + Math.cos(a2) * r2, y2 = gy - 2 + Math.sin(a2) * r2 * ESC;
              tracarArcoEl(c, arcoElPts(x1, y1, x2, y2, (k % 2 ? 1 : -1) * lerp(9, 16, rg()), 4.5, fq * 29 + k * 17), lerp(7.6, 4.8, (pd - 0.22) / 0.75), alRes);
            }
            if (!baixa) {
              const aS = (fq % 6) * 1.05 + 0.3, sx = gx + Math.cos(aS) * R * 0.42, sy = gy - 2 + Math.sin(aS) * R * 0.42 * ESC;
              desArvore(c, arvoreRaio(sx, sy, cX(sx + (rg() - 0.5) * 34), cY(sy - lerp(22, 36, rg())), 6.4, 0.8, fq * 37 + 19, 1, 0), alRes * 0.92);
            }
          }
        } else if (capa === 2) elecAnel(c, e, pd, fq, 'frente');
        else if (pd < 0.32) {
          const topY = Math.max(46, Math.min(gy - 58, gy - 88)), topX = cX(gx - 22), fB = 1 - pd / 0.32;
          brilho(c, gx, gy - 6, R * 1.15, pal.c, fB * 0.72, '#ffffff', cfg);
          brilho(c, topX, topY, 34, pal.m, fB * 0.55, '#ffffff', cfg);
        }
      } else if (e.el === 'fogo') {
        const dec = pd < 0.36 ? 1 : Math.max(0, 1 - (pd - 0.36) / 0.44);
        if (capa === 0) {
          // Queimado irregular no chão com brasas e rachaduras (sem anel dourado de borda)
          c.save(); c.globalAlpha = fm * 0.68; c.fillStyle = '#140705'; c.beginPath(); suave(c, blob(gx + 6, gy + 2, R * 1.32 * ex, R * 0.68 * ex, 13, 0.36, 0, i + 8)); c.fill();
          c.globalAlpha = fm * 0.56; c.fillStyle = '#3f1508'; c.beginPath(); suave(c, blob(gx + 2, gy + 1, R * 0.86 * ex, R * 0.44 * ex, 10, 0.32, 0, i + 3)); c.fill(); c.restore();
          e.crk.forEach((cr) => {
            const wp = cr.map((q) => ({ x: gx + 4 + q.x * R * ex * 1.02, y: gy + q.y * R * ex * 0.96 }));
            c.save(); c.globalAlpha = fm * Math.max(0, 1 - pd * 0.95) * 0.95; c.fillStyle = pd < 0.38 ? pal.c : pal.m; fitaP(c, wp, R * 0.075, PR, 0, 0); c.fill(); c.restore();
          });
        } else if (capa === 1) {
          massaFogo(c, e, pd, tS, fq);
        } else if (capa === 3) {
          if (pd < 0.14) brilho(c, gx, gy - 14, R * 1.5, pal.c, (1 - pd / 0.14) * 0.86, pal.n, cfg);
          if (pd < 0.56) brilho(c, gx + 8, gy - 22, R * 1.1, pal.m, 0.42 * dec, '#ffffff', cfg);
        }
      } else {
        if (capa === 0) {
          c.save(); c.globalAlpha = fm * 0.9;
          const gb = blob(gx, gy, R * 1.3 * ex, R * 0.7 * ex, 16, 0.1, 0, i);
          preencher(c, gb, '#0a2a44', gx, gy, 1.06, 0, 1.5); preencher(c, gb, pal.e, gx, gy, 1, 0, 0); c.globalAlpha = fm * 0.8; preencher(c, gb, pal.m, gx, gy, 0.8, 0, -1); preencher(c, gb, pal.c, gx, gy, 0.5, -3, -2);
          c.globalAlpha = fm; c.lineCap = 'round';
          for (let k = 0; k < 10; k++) {
            const a = (k * TAU) / 10 + 0.1, Lk = R * 1.18 * ex * (0.75 + 0.25 * Math.sin(k * 2.3)), dx = Math.cos(a), dy = Math.sin(a) * ESC;
            const ln = (w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx + dx * Lk, gy + dy * Lk); for (const f of [0.35, 0.6, 0.82]) { const bx = gx + dx * Lk * f, by = gy + dy * Lk * f, bl = Lk * 0.26 * (1 - f * 0.6); [-1, 1].forEach((s) => { const ba = a + s * 0.8; c.moveTo(bx, by); c.lineTo(bx + Math.cos(ba) * bl, by + Math.sin(ba) * bl * ESC); }); } c.stroke(); };
            ln(3.4, pal.b); ln(1.5, pal.c);
          }
          c.restore();
        }
        if (capa <= 2) for (const S of e.sp) { if (S.cap !== capa) continue; if (baixa && S.cap !== 1 && e.sp.indexOf(S) % 2) continue; espinhoK(c, e, S, pd); }
        if (capa === 3 && pd < 0.3) brilho(c, gx, gy - 24, R * 1.2, pal.c, (1 - pd / 0.3) * 0.7, '#ffffff', cfg);
      }
    };

    /* ---------- eventos ---------- */
    const emitTrilha = (e, ps) => {
      const k = cfg.fatorParticulas || 1;
      if (e.el === 'acido') emit({ t: 'gota', el: 'acido', x: ps.x, y: ps.y + 6, vx: (rnd() - 0.5) * 40, vy: 10 + rnd() * 20, g: 520, ch: ps.sy + 6, tam: lerp(2.6, 4.4, rnd()), vidaMax: 1.6 });
      else if (e.el === 'eletricidade') emit({ t: 'fagulha', el: 'eletricidade', x: ps.x, y: ps.y, vx: (rnd() - 0.5) * 300, vy: (rnd() - 0.5) * 300, tam: lerp(1.8, 3, rnd()), vidaMax: 0.22 });
      else if (e.el === 'fogo') emit({ t: 'brasa', el: 'fogo', x: ps.x, y: ps.y, vx: (rnd() - 0.5) * 50, vy: -lerp(10, 50, rnd()), tam: lerp(2.2, 3.4, rnd()), vidaMax: 0.5 });
      else { if (rnd() < 0.2) emit({ t: 'cristal', el: 'frio', x: ps.x, y: ps.y, vx: (rnd() - 0.5) * 40, vy: 30, g: 140, vr: 4, tam: lerp(3, 4.6, rnd()), vidaMax: 0.6 }); if (rnd() < 0.4 * k) emit({ t: 'fumaca', el: 'frio', x: ps.x, y: ps.y, vx: 0, vy: -10, tam: 7, vidaMax: 0.6 }); }
    };
    const emitDet = (e) => {
      const k = cfg.fatorParticulas || 1, gx = e.tx, gy = e.ty + 8, n = (v) => Math.max(3, Math.round(v * k));
      if (e.el === 'acido') for (let j = 0; j < n(12); j++) { const a = -Math.PI * (0.05 + 0.9 * rnd()), v = lerp(110, 240, rnd()); emit({ t: 'gota', el: 'acido', x: gx, y: gy - 8, vx: Math.cos(a) * v * 1.1, vy: Math.sin(a) * v, g: 520, ch: gy + (rnd() - 0.3) * 12, tam: lerp(3, j < 4 ? 7.5 : 5.5, rnd()), vidaMax: 1.8 }); }
      else if (e.el === 'eletricidade') {
        for (let j = 0; j < n(18); j++) { const a = rnd() * TAU, v = lerp(100, 280, rnd()); emit({ t: 'fagulha', el: 'eletricidade', x: gx, y: gy - 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.72 - 30, g: 120, tam: lerp(2.2, 3.8, rnd()), vidaMax: lerp(0.24, 0.46, rnd()) }); }
        for (let j = 0; j < 2; j++) emit({ t: 'fumaca', el: 'eletricidade', x: gx + (rnd() - 0.5) * 28, y: gy - 22, vx: lerp(8, 22, rnd()), vy: -lerp(42, 64, rnd()), dm: 0.985, tam: lerp(12, 16, rnd()), vidaMax: lerp(0.95, 1.25, rnd()), alM: 0.62 });
      } else if (e.el === 'fogo') {
        for (let j = 0; j < 4; j++) emit({ t: 'fumaca', el: 'fogo', x: gx + lerp(-8, 30, rnd()), y: gy - 26 - rnd() * 18, vx: lerp(14, 34, rnd()), vy: -lerp(42, 70, rnd()), dm: 0.985, tam: lerp(15, 22, rnd()), vidaMax: lerp(1.05, 1.4, rnd()), alM: 0.84 });
        for (let j = 0; j < n(16); j++) { const a = -Math.PI * (0.08 + 0.66 * rnd()), v = lerp(120, 265, rnd()); emit({ t: 'brasa', el: 'fogo', x: gx + lerp(-6, 18, rnd()), y: gy - 14, vx: Math.cos(a) * v * 0.95 + 22, vy: Math.sin(a) * v, g: 280, dm: 0.988, tam: lerp(2.4, 4.0, rnd()), vidaMax: lerp(0.55, 0.98, rnd()) }); }
        for (let j = 0; j < 3; j++) emit({ t: 'gota', el: 'fogo', x: gx + lerp(-4, 24, rnd()), y: gy - 14, vx: lerp(25, 85, rnd()), vy: -lerp(90, 160, rnd()), g: 160, tam: lerp(3.6, 5.4, rnd()), vidaMax: 0.68 });
      } else {
        for (let j = 0; j < 4; j++) emit({ t: 'fumaca', el: 'frio', x: gx + (rnd() - 0.5) * 44, y: gy - 12 - rnd() * 10, vx: (rnd() - 0.5) * 34, vy: -lerp(22, 42, rnd()), dm: 0.985, tam: lerp(14, 20, rnd()), vidaMax: lerp(1.0, 1.35, rnd()), alM: 0.72 });
        for (let j = 0; j < n(6); j++) { const a = rnd() * TAU, v = lerp(50, 135, rnd()); emit({ t: 'cristal', el: 'frio', x: gx, y: gy - 12, vx: Math.cos(a) * v, vy: -lerp(60, 150, rnd()), g: 420, vr: lerp(-8, 8, rnd()), tam: lerp(4, 7, rnd()), vidaMax: lerp(0.8, 1.2, rnd()) }); }
      }
    };
    const atualizar = (p, dt, tS) => {
      atualizarFrags(dt);
      es.forEach((e) => {
        if (p >= e.tL && p < e.tI) { e.acum += dt; if (e.acum > (baixa ? 0.07 : 0.035)) { e.acum = 0; emitTrilha(e, voo(e, (p - e.tL) / e.dv)); } }
        if (p >= e.tI && !e.det) { e.det = true; emitDet(e); }
        if (!e.det) return;
        const pd = limitar((p - e.tI) / (1 - e.tI), 0, 1), gx = e.tx, gy = e.ty + 8;
        e.ac2 += dt;
        if (e.el === 'frio') {
          for (const S of e.sp) if (pd >= S.ts && !S.q) {
            S.q = true;
            const bx = gx + Math.cos(S.a) * R * S.rr, by = gy + Math.sin(S.a) * R * S.rr * ESC;
            for (let j = 0; j < (baixa ? 1 : 2); j++) emit({ t: 'cristal', el: 'frio', x: bx + S.inc * S.h * 0.5, y: by - S.h * 0.5, vx: (rnd() - 0.5) * 140, vy: -lerp(30, 110, rnd()), g: 420, vr: lerp(-9, 9, rnd()), tam: lerp(3.4, 6, rnd()), vidaMax: lerp(0.7, 1.1, rnd()) });
            emit({ t: 'fumaca', el: 'frio', x: bx, y: by - 10, vx: (rnd() - 0.5) * 24, vy: -lerp(20, 38, rnd()), dm: 0.985, tam: lerp(13, 18, rnd()), vidaMax: lerp(0.95, 1.25, rnd()), alM: 0.68 });
          }
        }
        if (e.ac2 < (baixa ? 0.18 : 0.1)) return;
        e.ac2 = 0;
        if (e.el === 'acido' && pd > 0.28 && pd < 0.92) {
          if (rnd() < 0.52) emit({ t: 'fumaca', el: 'acido', x: gx + (rnd() - 0.5) * 44, y: gy - 20 - rnd() * 10, vx: (rnd() - 0.5) * 20, vy: -lerp(46, 72, rnd()), dm: 0.985, tam: lerp(11, 16, rnd()), vidaMax: lerp(0.9, 1.2, rnd()), alM: 0.64 });
          if (rnd() < 0.45) emit({ t: 'vapor', el: 'acido', x: gx + (rnd() - 0.5) * 48, y: gy - 14, vx: (rnd() - 0.5) * 14, vy: -lerp(36, 56, rnd()), tam: lerp(7, 11, rnd()), vidaMax: 0.85 });
        } else if (e.el === 'eletricidade' && pd > 0.14 && pd < 0.92) {
          const a = rnd() * TAU, v = lerp(70, 210, rnd()); emit({ t: 'fagulha', el: 'eletricidade', x: gx + (rnd() - 0.5) * 38, y: gy - 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 58, g: 180, tam: lerp(2.0, 3.2, rnd()), vidaMax: lerp(0.24, 0.42, rnd()) });
          if (pd > 0.34 && rnd() < 0.48) emit({ t: 'fumaca', el: 'eletricidade', x: gx + (rnd() - 0.5) * 34, y: gy - 18 - rnd() * 10, vx: lerp(8, 24, rnd()), vy: -lerp(44, 68, rnd()), dm: 0.985, tam: lerp(12, 17, rnd()), vidaMax: lerp(0.95, 1.25, rnd()), alM: 0.6 });
        } else if (e.el === 'fogo' && pd > 0.14 && pd < 0.94) {
          if (rnd() < 0.82) emit({ t: 'fumaca', el: 'fogo', x: gx + lerp(-8, 34, rnd()), y: gy - 24 - rnd() * 16, vx: lerp(14, 34, rnd()), vy: -lerp(46, 74, rnd()), dm: 0.985, tam: lerp(15, 23, rnd()), vidaMax: lerp(1.0, 1.38, rnd()), alM: 0.82 });
          const a0 = rnd() * TAU; emit({ t: 'brasa', el: 'fogo', esp: true, cx: gx + 10, cy: gy - 10, ang: a0, rad: 10, w: lerp(4, 7, rnd()), rv: lerp(18, 30, rnd()), sobe: lerp(52, 82, rnd()), x: gx, y: gy, tam: lerp(2.2, 3.4, rnd()), vidaMax: 0.92 });
        } else if (e.el === 'frio' && pd > 0.26 && pd < 0.98) {
          if (rnd() < 0.65) emit({ t: 'fumaca', el: 'frio', x: gx + (rnd() - 0.5) * 64, y: gy - 10 - rnd() * 12, vx: (rnd() - 0.5) * 32, vy: -lerp(24, 46, rnd()), dm: 0.985, tam: lerp(15, 22, rnd()), vidaMax: lerp(1.05, 1.4, rnd()), alM: 0.72 });
          if (pd > 0.45 && rnd() < 0.6) emit({ t: 'gota', el: 'frio', x: gx + (rnd() - 0.5) * 60, y: gy - 14, vx: 0, vy: 0, g: 320, ch: gy + 4, tam: lerp(2.4, 3.6, rnd()), vidaMax: 1.0 });
        }
      });
    };

    const pulso = (c, p) => {
      const u = (p - 0.79) / 0.15;
      if (u < 0 || u > 1) return;
      const hd = easeOutCubic(limitar(u / 0.55, 0, 1)), al = (u < 0.22 ? u / 0.22 : u < 0.74 ? 1 : (1 - u) / 0.26) * 0.52, tt = (p * D) / 1000;
      for (let k = 0; k < 4; k++) {
        const nPt = 10, pe = PAL[EL[k]], pts = [];
        for (let j = 0; j <= nPt; j++) { const s = (j / nPt) * hd, rad = lerp(46, 5, Math.pow(s, 0.82)), an = (k * Math.PI) / 2 + s * 2.4 + u * 0.85; pts.push({ x: pc.x + Math.cos(an) * rad, y: pc.y - 6 + Math.sin(an) * rad * ESC }); }
        fita3(c, pts, 7.2, (f) => Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + f * 0.88)), 0.72), [pe.b, pe.e, pe.m, pe.c], al);
      }
      if (u > 0.3) {
        const cr = lerp(3, 12, easeOutCubic(limitar((u - 0.3) / 0.42, 0, 1))) * (u < 0.76 ? 1 : (1 - u) / 0.24);
        c.save(); c.globalAlpha = al * 0.85;
        const bb = blob(pc.x, pc.y - 6, cr * 1.1, cr * 0.82, 8, 0.16, tt, 3);
        preencher(c, bb, '#1a0c30', pc.x, pc.y - 6, 1.12, 0, 0);
        preencher(c, bb, '#ffe89a', pc.x, pc.y - 6, 0.62, 0, 0);
        preencher(c, bb, '#ffffff', pc.x, pc.y - 6, 0.3, 0, 0);
        c.restore();
      }
    };

    /* ---------- quadro ---------- */
    const quadro = (c, tMs, p, dt, cf) => {
      cfg = cf; baixa = cf.nivel === 'baixa';
      const tS = tMs / 1000, fq = flipbook(tMs, cf.fpsFlipbook).quadro;
      atualizar(p, dt, tS);
      let sh = 0;
      es.forEach((e) => { if (p >= e.tI && p < e.tI + 0.055) sh += (1 - (p - e.tI) / 0.055) * (baixa ? 2 : 3.6); });
      const aC = easeOutCubic(limitar(p / 0.06, 0, 1)) * (p < 0.94 ? 1 : Math.max(0, 1 - (p - 0.94) / 0.05)), rC = RC * easeOutCubic(limitar(p / 0.075, 0, 1)), erC = limitar((p - 0.6) / 0.34, 0, 1);
      c.save();
      if (sh) c.translate(Math.sin(tMs * 0.17) * sh, Math.cos(tMs * 0.21) * sh);
      pipeline(c, {
        fundoEscuro: () => {
          circulo(c, p, tS, aC, erC, 'tras', rC);
          pulso(c, p);
          for (const e of es) {
            const so = estOrb(e, p, tS);
            if (so) {
              const pe = PAL[EL[e.i]];
              fita3(c, (() => { const a = []; for (let j = 0; j <= 8; j++) { const f = j / 8; a.push({ x: lerp(so.nd.x, so.x, f) + Math.sin(f * 6 + tS * 7 + e.i) * 4 * Math.sin(f * Math.PI), y: lerp(so.nd.y, so.y, f) - Math.sin(f * Math.PI) * 24 }); } return a; })(), 3.6, (f) => 0.3 + 0.7 * Math.sin(f * Math.PI), [pe.b, pe.m, pe.c], 0.85 * aC);
              for (let k = 0; k < 6 && p < 0.5; k++) { const ph = (tS * 0.55 + k * 0.25 + e.i * 0.13) % 1; c.save(); c.globalAlpha = (1 - ph) * 0.95; c.fillStyle = pe.b; const mx = so.nd.x + Math.sin(k * 3 + tS * 2) * 9, my = so.nd.y - ph * 55, s = 5.8 * (1 - ph * 0.5); c.beginPath(); c.moveTo(mx, my - s); c.lineTo(mx + s * 0.7, my); c.lineTo(mx, my + s); c.lineTo(mx - s * 0.7, my); c.closePath(); c.fill(); c.fillStyle = pe.c; c.beginPath(); c.moveTo(mx, my - s * 0.7); c.lineTo(mx + s * 0.45, my); c.lineTo(mx, my + s * 0.7); c.lineTo(mx - s * 0.45, my); c.closePath(); c.fill(); c.restore(); }
              if (!so.fr) { c.fillStyle = 'rgba(8,4,24,0.35)'; ell(c, so.x, oy + 12, 14, 5.5); desEsfera(c, e, so.x, so.y, so.r, so.dir, tS, fq); }
            } else if (p >= e.tL && p < e.tI) { const q = voo(e, (p - e.tL) / e.dv); c.fillStyle = 'rgba(8,4,24,0.38)'; ell(c, q.sx, q.sy, 15, 6); }
            det(c, e, 0, p, tS, fq);
          }
        },
        corpoCel: () => {
          for (const e of es) {
            if (p >= e.tL && p < e.tI) {
              const u = (p - e.tL) / e.dv, q = voo(e, u), q2 = voo(e, u - 0.03), ang = Math.atan2(q.y - q2.y, q.x - q2.x);
              trilha(c, e, u, fq);
              desEsfera(c, e, q.x, q.y, 17 * (0.95 + 0.05 * Math.sin(Math.PI * u)), ang, tS, fq);
            }
            det(c, e, 1, p, tS, fq);
          }
          desenharFrags(c, false);
        },
        oclusaoFrontal: () => {
          circulo(c, p, tS, aC, erC, 'frente', rC);
          for (const e of es) {
            const so = estOrb(e, p, tS);
            if (so && so.fr) { c.fillStyle = 'rgba(8,4,24,0.35)'; ell(c, so.x, oy + 12, 14, 5.5); desEsfera(c, e, so.x, so.y, so.r, so.dir, tS, fq); }
            det(c, e, 2, p, tS, fq);
          }
        },
        topoLighter: () => {
          if (aC > 0.02) {
            c.save(); c.translate(cc.x, cc.y); c.scale(1, ESC); brilho(c, 0, 0, rC * 1.2, PAL.arc.m, 0.5 * aC * (1 - erC * 0.7), PAL.arc.n, cf); c.restore();
            for (let j = 0; j < 4; j++) { const l = nodeLit(p, j) * (1 - erC); if (l > 0.05) { const q = nodePos(j, tS, rC); brilho(c, q.x, q.y, 22, PAL[EL[j]].m, 0.65 * l * aC, '#ffffff', cf); } }
          }
          for (const e of es) {
            const so = estOrb(e, p, tS);
            if (so) brilho(c, so.x, so.y, 26, e.pal.m, 0.5, '#ffffff', cf);
            else if (p >= e.tL && p < e.tI) { const q = voo(e, (p - e.tL) / e.dv); brilho(c, q.x, q.y, 32, e.pal.m, 0.55, '#ffffff', cf); }
            det(c, e, 3, p, tS, fq);
          }
          const u = (p - 0.79) / 0.15;
          if (u > 0 && u < 1) { const a = 1 - Math.abs(u - 0.35) / 0.65; EL.forEach((el, k) => brilho(c, pc.x + Math.cos((k * Math.PI) / 2 + 0.7) * 10, pc.y - 6 + Math.sin((k * Math.PI) / 2 + 0.7) * 6, 30, PAL[el].m, 0.22 * Math.max(0, a), PAL[el].c, cf)); }
          desenharFrags(c, true);
        }
      });
      c.restore();
    };
    return { quadro };
  }

  onMount(() => {
    const cfgCel = obterConfigCel(qualidade);
    const kit = criarBarragem({
      ox: de.x - caixa.x,
      oy: de.y - caixa.y,
      W: caixa.w,
      H: caixa.h,
      alvos: pontosAlvo.map((a) => ({ x: a.x - caixa.x, y: a.y - caixa.y })),
      cfg: cfgCel,
      pipeline: executarPipelineCel,
      brilho: desenharSpriteBrilho,
      flipbook: cadenciaFlipbook,
      limitar,
      lerp,
      easeOutCubic,
      criarRng
    });
    return iniciarLoopCanvas({
      canvas,
      largura: caixa.w,
      altura: caixa.h,
      duracaoMs: 2750,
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
