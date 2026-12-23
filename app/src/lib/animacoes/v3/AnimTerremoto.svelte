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
    criarRng,
    easeInOutQuad,
    easeOutBack,
    easeOutCubic,
    iniciarLoopCanvas,
    lerp,
    limitar,
    type Ponto
  } from '../motor-canvas';

  interface Props {
    /** Coordenada X do epicentro do terremoto em pixels. */
    x: number;
    /** Coordenada Y do epicentro do terremoto em pixels. */
    y: number;
    /** Raio da área sísmica em pixels (padrão: 165). */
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
    raio = 165,
    qualidade = 'alta',
    animar = true,
    onfim = undefined
  }: Props = $props();

  const caixa = $derived(Math.max(440, raio * 2 + 190));
  let visivel = $state(true);
  let canvas: HTMLCanvasElement | undefined = $state();

  interface PlacaTectonica {
    verts: Ponto[];
    cx: number;
    cy: number;
    ang: number;
    atraso: number;
    elevacaoMax: number;
    inclinacao: number;
    espessura: number;
    tom: 0 | 1 | 2;
    frente: boolean;
  }

  interface EstacaRocha {
    x: number;
    y: number;
    ang: number;
    altura: number;
    largura: number;
    atraso: number;
    inclinacao: number;
    frente: boolean;
    semente: number;
  }

  interface PedregulhoArco {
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
    tom: 0 | 1 | 2;
    quiques: number;
    assentado: boolean;
  }

  interface NuvemPoeira {
    x: number;
    y: number;
    vx: number;
    vy: number;
    raio: number;
    raioMax: number;
    vida: number;
    vidaMax: number;
    rot: number;
    vRot: number;
    frente: boolean;
    semente: number;
  }

  interface LascaCascalho {
    x: number;
    y: number;
    vx: number;
    vy: number;
    tam: number;
    rot: number;
    vRot: number;
    vida: number;
    vidaMax: number;
    cor: string;
  }

  onMount(() => {
    const cfgCel = obterConfigCel(qualidade);
    const r = raio;
    const escalaY = 0.58;
    const rng = criarRng(91273);

    // Paleta 100% terra / rocha / arenito / poeira (ZERO fogo)
    const pal = {
      contorno: '#17110d',
      abismo: '#0c0806',
      paredeEscura: '#2b211a',
      paredeMedia: '#47372b',
      rochaEscura: '#544336',
      rochaMedia: '#7d6754',
      rochaClara: '#b89f84',
      rochaTopo: '#dfcca9',
      poeiraSombra: '#3b2f26',
      poeiraMedia: '#85705c',
      poeiraLuz: '#e6d5bc',
      impactoClaro: '#fff6e0'
    };

    // 1. 9 fendas profundas rasgando o solo em 3/4 com ramificações secundárias
    const qtdFendas = 9;
    const angulosFendas: number[] = [];
    const fendas = Array.from({ length: qtdFendas }, (_, i) => {
      const aBase = (i * Math.PI * 2) / qtdFendas + (rng() - 0.5) * 0.24;
      angulosFendas.push(aBase);
      const comp = r * lerp(0.76, 1.08, rng());
      const segs = 7;
      const pts: Ponto[] = [{ x: 0, y: 0 }];
      let a = aBase;
      let px = 0;
      let py = 0;
      for (let s = 1; s <= segs; s++) {
        a += (rng() - 0.5) * 0.44;
        const passo = (comp / segs) * lerp(0.84, 1.16, rng());
        px += Math.cos(a) * passo;
        py += Math.sin(a) * passo * escalaY;
        pts.push({ x: px, y: py });
      }
      const noRamo = pts[3];
      const ramo: Ponto[] = [noRamo];
      let ra = aBase + (i % 2 === 0 ? 0.68 : -0.68);
      let rx = noRamo.x;
      let ry = noRamo.y;
      for (let s = 1; s <= 4; s++) {
        ra += (rng() - 0.5) * 0.42;
        rx += Math.cos(ra) * (comp * 0.11);
        ry += Math.sin(ra) * (comp * 0.11) * escalaY;
        ramo.push({ x: rx, y: ry });
      }
      return {
        pts,
        ramo,
        ang: aBase,
        largura: lerp(11, 18, rng()),
        atraso: 0.1 + i * 0.018
      };
    });

    // 2. 9 placas tectônicas poligonais entre as fendas que se erguem, inclinam e depois assentam
    const placas: PlacaTectonica[] = [];
    for (let i = 0; i < qtdFendas; i++) {
      const a0 = angulosFendas[i];
      const a1 = i + 1 < qtdFendas ? angulosFendas[i + 1] : angulosFendas[0] + Math.PI * 2;
      const aMid = (a0 + a1) * 0.5;
      const rIn = r * lerp(0.14, 0.24, rng());
      const rOut = r * lerp(0.68, 0.94, rng());
      const rMid = lerp(rIn, rOut, 0.58);
      const gap = 0.07;

      const verts: Ponto[] = [
        { x: Math.cos(a0 + gap) * rIn, y: Math.sin(a0 + gap) * rIn * escalaY },
        { x: Math.cos(a0 + gap * 0.8) * rMid, y: Math.sin(a0 + gap * 0.8) * rMid * escalaY },
        { x: Math.cos(a0 + gap * 1.1) * rOut * 0.92, y: Math.sin(a0 + gap * 1.1) * rOut * 0.92 * escalaY },
        { x: Math.cos(aMid) * rOut * 1.04, y: Math.sin(aMid) * rOut * 1.04 * escalaY },
        { x: Math.cos(a1 - gap * 1.1) * rOut * 0.9, y: Math.sin(a1 - gap * 1.1) * rOut * 0.9 * escalaY },
        { x: Math.cos(a1 - gap * 0.8) * rMid, y: Math.sin(a1 - gap * 0.8) * rMid * escalaY },
        { x: Math.cos(a1 - gap) * rIn, y: Math.sin(a1 - gap) * rIn * escalaY }
      ];
      const cxP = verts.reduce((acc, v) => acc + v.x, 0) / verts.length;
      const cyP = verts.reduce((acc, v) => acc + v.y, 0) / verts.length;
      placas.push({
        verts,
        cx: cxP,
        cy: cyP,
        ang: aMid,
        atraso: 0.13 + (i % 4) * 0.035,
        elevacaoMax: lerp(14, 30, rng()),
        inclinacao: (rng() - 0.5) * 0.18,
        espessura: lerp(12, 22, rng()),
        tom: (i % 3) as 0 | 1 | 2,
        frente: cyP >= 0
      });
    }
    placas.sort((a, b) => a.cy - b.cy);

    // 3. Estacas e monólitos de rocha irrompendo das falhas (ordenados por Y para oclusão real)
    const qtdEstacas = cfgCel.nivel === 'baixa' ? 7 : cfgCel.nivel === 'media' ? 11 : 15;
    const estacas: EstacaRocha[] = Array.from({ length: qtdEstacas }, (_, i) => {
      const ehAnelInterno = i < Math.ceil(qtdEstacas * 0.45);
      const a = (i * Math.PI * 2) / (ehAnelInterno ? Math.ceil(qtdEstacas * 0.45) : qtdEstacas) + (rng() - 0.5) * 0.32;
      const dist = r * (ehAnelInterno ? lerp(0.18, 0.44, rng()) : lerp(0.48, 0.86, rng()));
      const ex = Math.cos(a) * dist;
      const ey = Math.sin(a) * dist * escalaY;
      return {
        x: ex,
        y: ey,
        ang: a,
        altura: r * (ehAnelInterno ? lerp(0.32, 0.54, rng()) : lerp(0.2, 0.38, rng())),
        largura: r * (ehAnelInterno ? lerp(0.12, 0.2, rng()) : lerp(0.09, 0.15, rng())),
        atraso: ehAnelInterno ? 0.16 + rng() * 0.1 : 0.26 + rng() * 0.16,
        inclinacao: Math.cos(a) * lerp(0.18, 0.42, rng()),
        frente: ey >= 0,
        semente: 300 + i * 37
      };
    }).sort((a, b) => a.y - b.y);

    // 4. Seixos de antecipação vibrando no chão antes da ruptura
    const seixosAntecipacao = Array.from({ length: cfgCel.nivel === 'baixa' ? 8 : 16 }, (_, i) => {
      const a = rng() * Math.PI * 2;
      const d = r * lerp(0.12, 0.92, rng());
      return {
        x: Math.cos(a) * d,
        y: Math.sin(a) * d * escalaY,
        tam: lerp(2.6, 5.8, rng()),
        fase: i * 1.73
      };
    });

    const pedregulhos: PedregulhoArco[] = [];
    const nuvens: NuvemPoeira[] = [];
    const lascas: LascaCascalho[] = [];

    let onda1 = false;
    let onda2 = false;
    let onda3 = false;
    let acumPoeira = 0;

    const emitirPedregulhos = (cx: number, cy: number, qtd: number, forca = 1) => {
      for (let i = 0; i < qtd; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = Math.random() * r * 0.72;
        const vel = lerp(55, 195 * forca, Math.random());
        pedregulhos.push({
          x: cx + Math.cos(a) * d,
          y: cy + Math.sin(a) * d * escalaY,
          z: lerp(6, 18, Math.random()),
          vx: Math.cos(a) * vel * 0.72,
          vy: Math.sin(a) * vel * 0.44,
          vz: lerp(220, 410 * forca, Math.random()),
          tam: lerp(5.2, 12.5, Math.random()),
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 14,
          vida: 0,
          vidaMax: lerp(0.95, 1.55, Math.random()),
          tom: (i % 3) as 0 | 1 | 2,
          quiques: 0,
          assentado: false
        });
      }
    };

    const emitirNuvensPoeira = (cx: number, cy: number, qtd: number, distMin: number, distMax: number) => {
      for (let i = 0; i < qtd; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = lerp(distMin, distMax, Math.random());
        const vx = Math.cos(a) * lerp(36, 118, Math.random());
        const vy = Math.sin(a) * lerp(20, 66, Math.random()) - lerp(8, 26, Math.random());
        const ny = cy + Math.sin(a) * d * escalaY;
        nuvens.push({
          x: cx + Math.cos(a) * d,
          y: ny,
          vx,
          vy,
          raio: lerp(14, 24, Math.random()),
          raioMax: lerp(28, 52, Math.random()),
          vida: 0,
          vidaMax: lerp(0.62, 1.12, Math.random()),
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 1.4,
          frente: ny >= cy - 4,
          semente: Math.floor(Math.random() * 999)
        });
      }
    };

    const emitirCascalho = (px: number, py: number, qtd: number) => {
      for (let i = 0; i < qtd; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = lerp(55, 220, Math.random());
        lascas.push({
          x: px,
          y: py,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v * 0.65 - lerp(30, 110, Math.random()),
          tam: lerp(2.2, 5.2, Math.random()),
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 16,
          vida: 0,
          vidaMax: lerp(0.28, 0.6, Math.random()),
          cor: i % 3 === 0 ? pal.rochaTopo : i % 3 === 1 ? pal.rochaClara : pal.rochaMedia
        });
      }
    };

    /** Extrai fração de uma polilinha de fissura. */
    const extrairParcial = (pts: Ponto[], prog: number): Ponto[] => {
      if (pts.length < 2 || prog <= 0) return [];
      const tot = pts.length - 1;
      const alvo = limitar(prog, 0, 1) * tot;
      const idx = Math.floor(alvo);
      const frac = alvo - idx;
      const out = pts.slice(0, Math.min(idx + 1, pts.length));
      if (idx < tot && frac > 0.001) {
        out.push({
          x: lerp(pts[idx].x, pts[idx + 1].x, frac),
          y: lerp(pts[idx].y, pts[idx + 1].y, frac)
        });
      }
      return out;
    };

    /** Desenha uma fenda com profundidade real: lábio claro -> parede interna sombreada -> abismo escuro. */
    const desenharFendaProfunda = (
      ctx: CanvasRenderingContext2D,
      pts: Ponto[],
      largMax: number,
      alfa: number,
      profundidade: number
    ) => {
      if (pts.length < 2 || alfa <= 0.01) return;
      const trazarCunha = (larg: number, offY: number, cor: string) => {
        const esq: Ponto[] = [];
        const dir: Ponto[] = [];
        for (let i = 0; i < pts.length; i++) {
          const f = i / (pts.length - 1);
          const prev = pts[Math.max(0, i - 1)];
          const next = pts[Math.min(pts.length - 1, i + 1)];
          const dx = next.x - prev.x;
          const dy = next.y - prev.y;
          const d = Math.hypot(dx, dy) || 1;
          const nx = -dy / d;
          const ny = dx / d;
          const w = Math.max(0.4, larg * (1 - Math.pow(f, 0.85) * 0.9) * 0.5);
          esq.push({ x: pts[i].x + nx * w, y: pts[i].y + ny * w + offY });
          dir.push({ x: pts[i].x - nx * w, y: pts[i].y - ny * w + offY });
        }
        ctx.fillStyle = cor;
        ctx.beginPath();
        ctx.moveTo(esq[0].x, esq[0].y);
        for (let i = 1; i < esq.length; i++) ctx.lineTo(esq[i].x, esq[i].y);
        for (let i = dir.length - 1; i >= 0; i--) ctx.lineTo(dir[i].x, dir[i].y);
        ctx.closePath();
        ctx.fill();
      };

      ctx.save();
      ctx.globalAlpha = limitar(alfa, 0, 1);
      // 1. Lábio erguido de terra clara (lê em mapa escuro)
      trazarCunha(largMax + 8, 0, pal.rochaClara);
      // 2. Contorno de borda rachada (lê em mapa claro)
      trazarCunha(largMax + 3.4, 0, pal.contorno);
      // 3. Parede interna exposta do fosso (profundidade 3/4 deslocada para baixo)
      trazarCunha(largMax, 0, pal.paredeMedia);
      // 4. Abismo profundo sombreado abaixo da parede superior
      trazarCunha(largMax * 0.78, profundidade * 0.45, pal.paredeEscura);
      trazarCunha(largMax * 0.54, profundidade * 0.9, pal.abismo);
      ctx.restore();
    };

    /** Desenha uma placa tectônica poligonal em 3/4 com extrusão lateral e sombreamento cel-shaded. */
    const desenharPlacaTectonica = (
      ctx: CanvasRenderingContext2D,
      pl: PlacaTectonica,
      elev: number,
      alfa: number
    ) => {
      if (elev <= 0.02 || alfa <= 0.01) return;
      const dy = -pl.elevacaoMax * elev;
      const esp = pl.espessura * (0.45 + 0.55 * elev);
      const tilt = pl.inclinacao * elev;
      const cT = Math.cos(tilt);
      const sT = Math.sin(tilt);

      const topo: Ponto[] = pl.verts.map((v) => {
        const lx = v.x - pl.cx;
        const ly = v.y - pl.cy;
        return {
          x: pl.cx + lx * cT - ly * sT,
          y: pl.cy + lx * sT + ly * cT + dy
        };
      });
      const base: Ponto[] = topo.map((v) => ({ x: v.x, y: v.y + esp }));

      ctx.save();
      ctx.globalAlpha = limitar(alfa, 0, 1);

      // Sombra projetada da placa erguida sobre o solo rachado
      ctx.fillStyle = comAlfa(pal.abismo, 0.55 * elev);
      ctx.beginPath();
      ctx.moveTo(pl.verts[0].x, pl.verts[0].y + 4);
      for (let i = 1; i < pl.verts.length; i++) ctx.lineTo(pl.verts[i].x, pl.verts[i].y + 4);
      ctx.closePath();
      ctx.fill();

      // Paredes laterais extrudadas (dão volume 3D pesado à placa de pedra!)
      for (let i = 0; i < topo.length; i++) {
        const j = (i + 1) % topo.length;
        // Só desenha faces voltadas para frente (y médio maior ou aresta visível)
        const dx = topo[j].x - topo[i].x;
        if (dx < 0) continue;
        ctx.fillStyle = i % 2 === 0 ? pal.paredeEscura : pal.paredeMedia;
        ctx.beginPath();
        ctx.moveTo(topo[i].x, topo[i].y);
        ctx.lineTo(topo[j].x, topo[j].y);
        ctx.lineTo(base[j].x, base[j].y);
        ctx.lineTo(base[i].x, base[i].y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = pal.contorno;
        ctx.lineWidth = 2.0;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }

      // Face superior da placa (cel-shaded 2 tons + contorno escuro)
      const corFace = pl.tom === 0 ? pal.rochaMedia : pl.tom === 1 ? pal.rochaClara : pal.rochaEscura;
      const corBordaLuz = pl.tom === 2 ? pal.rochaClara : pal.rochaTopo;
      ctx.fillStyle = corFace;
      ctx.beginPath();
      ctx.moveTo(topo[0].x, topo[0].y);
      for (let i = 1; i < topo.length; i++) ctx.lineTo(topo[i].x, topo[i].y);
      ctx.closePath();
      ctx.fill();

      // Chanfro iluminado na borda superior da placa
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = corBordaLuz;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(topo[0].x, topo[0].y + 2);
      for (let i = 1; i < Math.min(4, topo.length); i++) ctx.lineTo(topo[i].x, topo[i].y + 2);
      ctx.stroke();
      ctx.restore();

      // Contorno externo escuro da placa
      ctx.strokeStyle = pal.contorno;
      ctx.lineWidth = 2.6;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(topo[0].x, topo[0].y);
      for (let i = 1; i < topo.length; i++) ctx.lineTo(topo[i].x, topo[i].y);
      ctx.closePath();
      ctx.stroke();

      ctx.restore();
    };

    /** Desenha uma estaca/monólito de rocha facetado irrompendo do chão em cel-shading 3 tons. */
    const desenharEstacaRocha = (
      ctx: CanvasRenderingContext2D,
      es: EstacaRocha,
      surg: number,
      erosao: number,
      alfa: number
    ) => {
      if (surg <= 0.02 || erosao >= 0.98 || alfa <= 0.01) return;
      const alt = es.altura * surg * (1 - erosao * 0.72);
      const larg = es.largura * (1 - erosao * 0.35);
      const incl = es.inclinacao * alt;

      ctx.save();
      ctx.translate(es.x, es.y);
      ctx.globalAlpha = limitar(alfa, 0, 1);

      // Base de terra rompida / sombra ao pé da estaca
      ctx.fillStyle = comAlfa(pal.abismo, 0.65);
      ctx.beginPath();
      ctx.ellipse(0, 3, larg * 1.15, larg * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();

      // Pontos da silhueta da estaca angular (3 facetas: luz esquerda, meio centro, sombra direita)
      const pBaseE: Ponto = { x: -larg * 0.88, y: 2 };
      const pBaseM: Ponto = { x: -larg * 0.08, y: 6 };
      const pBaseD: Ponto = { x: larg * 0.92, y: 1 };
      const pOmbroE: Ponto = { x: -larg * 0.62 + incl * 0.45, y: -alt * 0.56 };
      const pOmbroD: Ponto = { x: larg * 0.56 + incl * 0.55, y: -alt * 0.48 };
      const pPonta: Ponto = { x: incl, y: -alt };
      const pAresta: Ponto = { x: incl * 0.48 - larg * 0.06, y: -alt * 0.44 };

      // Silhueta externa + contorno escuro grosso
      ctx.beginPath();
      ctx.moveTo(pBaseE.x, pBaseE.y);
      ctx.lineTo(pOmbroE.x, pOmbroE.y);
      ctx.lineTo(pPonta.x, pPonta.y);
      ctx.lineTo(pOmbroD.x, pOmbroD.y);
      ctx.lineTo(pBaseD.x, pBaseD.y);
      ctx.lineTo(pBaseM.x, pBaseM.y);
      ctx.closePath();
      ctx.fillStyle = pal.rochaMedia;
      ctx.fill();

      // Faceta iluminada (esquerda)
      ctx.beginPath();
      ctx.moveTo(pBaseE.x, pBaseE.y);
      ctx.lineTo(pOmbroE.x, pOmbroE.y);
      ctx.lineTo(pPonta.x, pPonta.y);
      ctx.lineTo(pAresta.x, pAresta.y);
      ctx.lineTo(pBaseM.x, pBaseM.y);
      ctx.closePath();
      ctx.fillStyle = pal.rochaClara;
      ctx.fill();

      // Brilho de aresta no topo (só média/alta)
      if (cfgCel.rimLight) {
        ctx.beginPath();
        ctx.moveTo(pOmbroE.x, pOmbroE.y);
        ctx.lineTo(pPonta.x, pPonta.y);
        ctx.lineTo(pAresta.x, pAresta.y);
        ctx.closePath();
        ctx.fillStyle = pal.rochaTopo;
        ctx.fill();
      }

      // Faceta sombreada (direita)
      ctx.beginPath();
      ctx.moveTo(pAresta.x, pAresta.y);
      ctx.lineTo(pPonta.x, pPonta.y);
      ctx.lineTo(pOmbroD.x, pOmbroD.y);
      ctx.lineTo(pBaseD.x, pBaseD.y);
      ctx.lineTo(pBaseM.x, pBaseM.y);
      ctx.closePath();
      ctx.fillStyle = pal.rochaEscura;
      ctx.fill();

      // Linha de crista interna + contorno escuro externo
      ctx.strokeStyle = pal.contorno;
      ctx.lineWidth = 2.8;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pBaseE.x, pBaseE.y);
      ctx.lineTo(pOmbroE.x, pOmbroE.y);
      ctx.lineTo(pPonta.x, pPonta.y);
      ctx.lineTo(pOmbroD.x, pOmbroD.y);
      ctx.lineTo(pBaseD.x, pBaseD.y);
      ctx.lineTo(pBaseM.x, pBaseM.y);
      ctx.closePath();
      ctx.stroke();

      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(pPonta.x, pPonta.y);
      ctx.lineTo(pAresta.x, pAresta.y);
      ctx.lineTo(pBaseM.x, pBaseM.y);
      ctx.stroke();

      // Rachaduras de colapso durante a erosão
      if (erosao > 0.25) {
        ctx.strokeStyle = pal.abismo;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(pOmbroE.x, pOmbroE.y);
        ctx.lineTo(pAresta.x + larg * 0.2, pAresta.y + alt * 0.12);
        ctx.lineTo(pOmbroD.x, pOmbroD.y);
        ctx.stroke();
      }

      ctx.restore();
    };

    /** Desenha uma onda sísmica serrilhada de terra revirada percorrendo o solo em 3/4. */
    const desenharOndaSismicaSolo = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      raioOnda: number,
      progresso: number,
      metade: 'tras' | 'frente',
      semente: number
    ) => {
      if (progresso <= 0 || progresso >= 1 || raioOnda <= 4) return;
      const alfa = progresso < 0.14 ? progresso / 0.14 : Math.pow(1 - (progresso - 0.14) / 0.86, 1.25);
      const aIni = metade === 'tras' ? Math.PI : 0;
      const aFim = metade === 'frente' ? Math.PI : Math.PI * 2;
      const segs = cfgCel.nivel === 'baixa' ? 14 : 24;
      const espBase = lerp(18, 4.5, progresso);

      const ext: Ponto[] = [];
      const inn: Ponto[] = [];
      const crista: Ponto[] = [];

      for (let i = 0; i <= segs; i++) {
        const f = i / segs;
        const a = lerp(aIni, aFim, f);
        const dente = Math.sin(i * 2.7 + semente) * espBase * 0.42;
        const prof = 0.68 + 0.48 * ((Math.sin(a) + 1) * 0.5);
        const w = espBase * prof;
        const rE = raioOnda + w * 0.55 + dente;
        const rI = Math.max(2, raioOnda - w * 0.45);
        const rC = raioOnda + w * 0.18 + dente * 0.6;
        const elev = (w * 0.35 + Math.max(0, dente)) * (1 - progresso * 0.5);
        ext.push({ x: cx + Math.cos(a) * rE, y: cy + Math.sin(a) * rE * escalaY - elev });
        inn.push({ x: cx + Math.cos(a) * rI, y: cy + Math.sin(a) * rI * escalaY });
        crista.push({ x: cx + Math.cos(a) * rC, y: cy + Math.sin(a) * rC * escalaY - elev * 0.72 });
      }

      ctx.save();
      ctx.globalAlpha = limitar(alfa, 0, 1);

      // Corpo sombreado da crista de terra levantada
      ctx.beginPath();
      ctx.moveTo(ext[0].x, ext[0].y);
      for (let i = 1; i < ext.length; i++) ctx.lineTo(ext[i].x, ext[i].y);
      for (let i = inn.length - 1; i >= 0; i--) ctx.lineTo(inn[i].x, inn[i].y);
      ctx.closePath();
      ctx.fillStyle = pal.rochaEscura;
      ctx.fill();
      ctx.strokeStyle = pal.contorno;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Faixa clara na crista da onda (cel-shaded)
      ctx.beginPath();
      ctx.moveTo(ext[0].x, ext[0].y);
      for (let i = 1; i < ext.length; i++) ctx.lineTo(ext[i].x, ext[i].y);
      for (let i = crista.length - 1; i >= 0; i--) ctx.lineTo(crista[i].x, crista[i].y);
      ctx.closePath();
      ctx.fillStyle = pal.rochaTopo;
      ctx.fill();

      ctx.restore();
    };

    /** Desenha uma nuvem de poeira cel-shaded própria em 3 tons rolando rente ao chão. */
    const desenharNuvemPoeiraCel = (ctx: CanvasRenderingContext2D, n: NuvemPoeira, cx: number, cy: number) => {
      const t = limitar(n.vida / n.vidaMax, 0, 1);
      const rAt = lerp(n.raio, n.raioMax, easeOutCubic(limitar(t * 1.35, 0, 1))) * (t > 0.6 ? 1 - ((t - 0.6) / 0.4) * 0.55 : 1);
      const alfa = t < 0.14 ? t / 0.14 : t < 0.66 ? 0.94 : Math.max(0, 0.94 * (1 - (t - 0.66) / 0.34));
      if (rAt <= 2 || alfa <= 0.02) return;

      const angLuz = Math.atan2(cy - 40 - n.y, cx - n.x);
      const lx = Math.cos(angLuz);
      const ly = Math.sin(angLuz);
      const lobos: Array<[number, number, number]> = [
        [0, 0.06, 0.58],
        [-0.48, 0.12, 0.42],
        [0.48, 0.1, 0.44],
        [-0.18, -0.34, 0.42],
        [0.24, -0.28, 0.38]
      ];

      ctx.save();
      ctx.translate(n.x, n.y);
      ctx.scale(rAt * 1.15, rAt * 0.86);
      ctx.globalAlpha = alfa;

      const montarSilhueta = () => {
        ctx.beginPath();
        for (const [ox, oy, lr] of lobos) {
          ctx.moveTo(ox + lr, oy);
          ctx.arc(ox, oy, lr, 0, Math.PI * 2);
        }
      };

      // Sombra no chão sob a nuvem de poeira
      ctx.fillStyle = comAlfa(pal.contorno, 0.28);
      ctx.beginPath();
      ctx.ellipse(0, 0.48, 0.95, 0.3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tom 1: Sombra terrosa densa + contorno escuro sutil
      montarSilhueta();
      ctx.fillStyle = pal.poeiraSombra;
      ctx.fill();
      ctx.strokeStyle = pal.contorno;
      ctx.lineWidth = 2.2 / rAt;
      ctx.stroke();

      // Recorte para os tons 2 e 3 cel-shaded
      ctx.save();
      montarSilhueta();
      ctx.clip();

      // Tom 2: Meio-tom arenito
      ctx.save();
      ctx.translate(lx * 0.18, ly * 0.18 - 0.14);
      montarSilhueta();
      ctx.fillStyle = pal.poeiraMedia;
      ctx.fill();
      ctx.restore();

      // Tom 3: Topo iluminado (rim light cel-shaded em média/alta)
      if (cfgCel.tonsFumaca >= 3 && cfgCel.rimLight) {
        ctx.save();
        ctx.translate(lx * 0.28, -0.32);
        ctx.scale(0.86, 0.82);
        montarSilhueta();
        ctx.fillStyle = pal.poeiraLuz;
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      ctx.restore();
    };

    /** Desenha um pedregulho lançado em arco parabólico com sombra no chão. */
    const desenharPedregulho = (ctx: CanvasRenderingContext2D, rc: PedregulhoArco) => {
      const t = limitar(rc.vida / rc.vidaMax, 0, 1);
      const alfa = t < 0.78 ? 1 : Math.max(0, 1 - (t - 0.78) / 0.22);
      const tam = rc.tam * (rc.assentado ? 0.92 : 1);
      if (tam <= 1 || alfa <= 0.02) return;

      // Sombra de contato no chão (encolhe e suaviza com a altura Z)
      const fAlt = limitar(1 - rc.z / 260, 0.35, 1);
      ctx.save();
      ctx.globalAlpha = alfa * 0.45 * fAlt;
      ctx.fillStyle = pal.abismo;
      ctx.beginPath();
      ctx.ellipse(rc.x, rc.y + 4, tam * 1.1 * fAlt, tam * 0.56 * fAlt, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(rc.x, rc.y - rc.z);
      ctx.rotate(rc.rot);
      ctx.globalAlpha = alfa;

      const corBase = rc.tom === 0 ? pal.rochaMedia : rc.tom === 1 ? pal.rochaEscura : pal.paredeMedia;
      const corLuz = rc.tom === 0 ? pal.rochaTopo : rc.tom === 1 ? pal.rochaClara : pal.rochaMedia;

      ctx.beginPath();
      ctx.moveTo(tam * 1.15, -tam * 0.16);
      ctx.lineTo(tam * 0.22, -tam * 0.96);
      ctx.lineTo(-tam * 0.94, -tam * 0.46);
      ctx.lineTo(-tam * 0.78, tam * 0.74);
      ctx.lineTo(tam * 0.58, tam * 0.84);
      ctx.closePath();
      ctx.fillStyle = corBase;
      ctx.fill();

      // Faceta iluminada superior
      ctx.beginPath();
      ctx.moveTo(tam * 1.05, -tam * 0.16);
      ctx.lineTo(tam * 0.2, -tam * 0.9);
      ctx.lineTo(-tam * 0.8, -tam * 0.4);
      ctx.lineTo(0, tam * 0.08);
      ctx.closePath();
      ctx.fillStyle = corLuz;
      ctx.fill();

      ctx.strokeStyle = pal.contorno;
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(tam * 1.15, -tam * 0.16);
      ctx.lineTo(tam * 0.22, -tam * 0.96);
      ctx.lineTo(-tam * 0.94, -tam * 0.46);
      ctx.lineTo(-tam * 0.78, tam * 0.74);
      ctx.lineTo(tam * 0.58, tam * 0.84);
      ctx.closePath();
      ctx.stroke();

      ctx.restore();
    };

    return iniciarLoopCanvas({
      canvas,
      largura: caixa,
      altura: caixa,
      duracaoMs: 2750,
      qualidade,
      animar,
      onQuadro: ({ ctx, tempoMs, p, dt, largura, altura }) => {
        const cx = largura / 2;
        const cy = altura / 2 + 10;
        const flip = cadenciaFlipbook(tempoMs, cfgCel.fpsFlipbook);

        // Atualiza física dos pedregulhos (com 2 quiques realistas e poeira ao tocar o solo)
        for (let i = pedregulhos.length - 1; i >= 0; i--) {
          const rc = pedregulhos[i];
          rc.vida += dt;
          if (rc.vida >= rc.vidaMax) {
            pedregulhos.splice(i, 1);
            continue;
          }
          if (!rc.assentado) {
            rc.x += rc.vx * dt;
            rc.y += rc.vy * dt;
            rc.vz -= 780 * dt;
            rc.z += rc.vz * dt;
            rc.rot += rc.vRot * dt;
            if (rc.z <= 0) {
              rc.z = 0;
              rc.quiques++;
              if (rc.quiques === 1 && cfgCel.nivel !== 'baixa') {
                emitirCascalho(rc.x, rc.y, 2);
              }
              if (rc.quiques >= 2 || Math.abs(rc.vz) < 70) {
                rc.assentado = true;
                rc.vx = 0;
                rc.vy = 0;
                rc.vz = 0;
                rc.vRot = 0;
              } else {
                rc.vz = -rc.vz * 0.36;
                rc.vx *= 0.58;
                rc.vy *= 0.58;
                rc.vRot *= 0.5;
              }
            }
          }
        }

        // Atualiza nuvens de poeira rolando rente ao chão
        for (let i = nuvens.length - 1; i >= 0; i--) {
          const n = nuvens[i];
          n.vida += dt;
          if (n.vida >= n.vidaMax) {
            nuvens.splice(i, 1);
            continue;
          }
          n.x += n.vx * dt;
          n.y += n.vy * dt;
          n.vx *= Math.pow(0.92, dt * 60);
          n.vy *= Math.pow(0.93, dt * 60);
          n.rot += n.vRot * dt;
        }

        // Atualiza cascalho fino
        for (let i = lascas.length - 1; i >= 0; i--) {
          const l = lascas[i];
          l.vida += dt;
          if (l.vida >= l.vidaMax) {
            lascas.splice(i, 1);
            continue;
          }
          l.vy += 420 * dt;
          l.x += l.vx * dt;
          l.y += l.vy * dt;
          l.rot += l.vRot * dt;
        }

        // Eventos sísmicos em 3 grandes abalos
        if (!onda1 && p >= 0.13) {
          onda1 = true;
          emitirPedregulhos(cx, cy, escalarQtdCel(22, cfgCel, 7), 1.05);
          emitirNuvensPoeira(cx, cy, escalarQtdCel(14, cfgCel, 5), r * 0.12, r * 0.52);
          emitirCascalho(cx, cy, escalarQtdCel(24, cfgCel, 8));
        }
        if (!onda2 && p >= 0.38) {
          onda2 = true;
          emitirPedregulhos(cx, cy, escalarQtdCel(18, cfgCel, 6), 1.15);
          emitirNuvensPoeira(cx, cy, escalarQtdCel(14, cfgCel, 5), r * 0.28, r * 0.85);
          emitirCascalho(cx, cy, escalarQtdCel(20, cfgCel, 6));
        }
        if (!onda3 && p >= 0.62) {
          onda3 = true;
          emitirPedregulhos(cx, cy, escalarQtdCel(12, cfgCel, 4), 0.78);
          emitirNuvensPoeira(cx, cy, escalarQtdCel(10, cfgCel, 4), r * 0.45, r * 1.02);
        }

        if (p > 0.14 && p < 0.74) {
          acumPoeira += dt;
          if (acumPoeira > (cfgCel.nivel === 'baixa' ? 0.12 : 0.048)) {
            acumPoeira = 0;
            emitirNuvensPoeira(cx, cy, 1, r * 0.18, r * 0.9);
          }
        }

        // Tremor forte do próprio palco (cresce na antecipação, picos nos 3 abalos, assenta no final)
        const pico1 = p >= 0.13 && p < 0.25 ? 1 - (p - 0.13) / 0.12 : 0;
        const pico2 = p >= 0.38 && p < 0.50 ? 1 - (p - 0.38) / 0.12 : 0;
        const pico3 = p >= 0.62 && p < 0.74 ? (1 - (p - 0.62) / 0.12) * 0.75 : 0;
        const baseTremor = p < 0.13 ? (p / 0.13) * 0.32 : p < 0.74 ? 0.42 : Math.max(0, 0.42 * (1 - (p - 0.74) / 0.2));
        const ampShake = (baseTremor + Math.max(pico1, pico2, pico3) * 0.95) * (cfgCel.nivel === 'baixa' ? 5.2 : 11.2);
        const shakeX = Math.sin(tempoMs * 0.15) * ampShake + Math.cos(tempoMs * 0.29) * ampShake * 0.35;
        const shakeY = Math.cos(tempoMs * 0.19) * ampShake * 0.85;

        // Impact frame curto na ruptura principal (0.13..0.165) e segundo abalo (0.38..0.41)
        const emImpactFrame = (p >= 0.13 && p < 0.165) || (p >= 0.38 && p < 0.405);

        const fadeGeral = p < 0.78 ? 1 : Math.max(0, 1 - (p - 0.78) / 0.22);
        const erosaoFinal = p < 0.7 ? 0 : limitar((p - 0.7) / 0.28, 0, 1);

        ctx.save();
        ctx.translate(shakeX, shakeY);

        executarPipelineCel(ctx, {
          // CAMADA 1: Sombra sísmica no solo + fendas profundas + placas traseiras + ondas sísmicas traseiras + poeira traseira
          fundoEscuro: () => {
            // Sombra terrosa de área perturbada (sem quadrado!)
            const rBase = r * 1.06 * easeOutCubic(limitar(p / 0.22, 0, 1));
            desenharSpriteFumaca(ctx, cx, cy + 4, rBase * 1.08, rBase * escalaY * 1.08, pal.abismo, 0.44 * fadeGeral);

            // Antecipação (0..0.16): anéis de vibração sutis + seixos saltitando no solo
            if (p < 0.2) {
              const pa = limitar(p / 0.14, 0, 1);
              const fa = p < 0.13 ? pa : Math.max(0, 1 - (p - 0.13) / 0.07);
              ctx.save();
              ctx.globalAlpha = fa * 0.78;
              ctx.strokeStyle = pal.contorno;
              ctx.lineWidth = 3.2;
              for (let k = 0; k < 2; k++) {
                const rr = r * ((pa * 1.4 + k * 0.45) % 1);
                ctx.beginPath();
                ctx.ellipse(cx, cy, rr, rr * escalaY, 0, 0, Math.PI * 2);
                ctx.stroke();
              }
              // Seixos quicando freneticamente no chão anunciando o abalo
              for (const s of seixosAntecipacao) {
                const salto = Math.abs(Math.sin(tempoMs * 0.032 + s.fase)) * lerp(3, 14, pa);
                ctx.fillStyle = pal.contorno;
                ctx.beginPath();
                ctx.ellipse(cx + s.x, cy + s.y + 2, s.tam, s.tam * 0.5, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = pal.rochaClara;
                ctx.beginPath();
                ctx.arc(cx + s.x, cy + s.y - salto, s.tam * 0.75, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = pal.contorno;
                ctx.lineWidth = 1.4;
                ctx.stroke();
              }
              ctx.restore();
            }

            // Fendas tectônicas profundas com paredes internas escuras (9 fendas principais + ramificações)
            ctx.save();
            ctx.translate(cx, cy);
            for (const f of fendas) {
              const lp = limitar((p - f.atraso) / 0.24, 0, 1);
              if (lp <= 0) continue;
              const prog = easeOutCubic(lp);
              const larguraAt = f.largura * prog * (1 - erosaoFinal * 0.45);
              desenharFendaProfunda(ctx, extrairParcial(f.pts, prog), larguraAt, fadeGeral, 10 * prog);
              if (cfgCel.nivel !== 'baixa' && prog > 0.36) {
                const pr = limitar((prog - 0.36) / 0.64, 0, 1);
                desenharFendaProfunda(ctx, extrairParcial(f.ramo, pr), larguraAt * 0.52 * pr, fadeGeral * 0.92, 6 * pr);
              }
            }

            // Fosso central aberto em profundidade 3/4
            if (p >= 0.11) {
              const rCen = r * 0.22 * easeOutCubic(limitar((p - 0.11) / 0.16, 0, 1)) * (1 - erosaoFinal * 0.35);
              ctx.globalAlpha = fadeGeral;
              ctx.fillStyle = pal.rochaClara;
              ctx.beginPath();
              ctx.ellipse(0, 0, rCen * 1.24, rCen * escalaY * 1.24, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = pal.contorno;
              ctx.beginPath();
              ctx.ellipse(0, 0, rCen * 1.06, rCen * escalaY * 1.06, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = pal.paredeMedia;
              ctx.beginPath();
              ctx.ellipse(0, 0, rCen, rCen * escalaY, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = pal.abismo;
              ctx.beginPath();
              ctx.ellipse(0, rCen * 0.14, rCen * 0.84, rCen * escalaY * 0.72, 0, 0, Math.PI * 2);
              ctx.fill();
            }

            // Placas tectônicas da metade TRASEIRA se erguendo e inclinando
            for (const pl of placas) {
              if (pl.frente) continue;
              const tSub = limitar((p - pl.atraso) / 0.18, 0, 1);
              const tAssenta = p < 0.68 ? 1 : Math.max(0, 1 - (p - 0.68) / 0.26);
              const pulso = 1 + Math.sin(tempoMs * 0.02 + pl.ang * 3) * 0.08 * tAssenta;
              const elev = easeOutBack(tSub) * easeInOutQuad(tAssenta) * pulso;
              desenharPlacaTectonica(ctx, pl, limitar(elev, 0, 1.15), fadeGeral);
            }
            ctx.restore();

            // 3 ondas sísmicas serrilhadas percorrendo o solo (METADE TRASEIRA)
            for (let w = 0; w < 3; w++) {
              const t0 = 0.13 + w * 0.24;
              if (p < t0 || p > t0 + 0.44) continue;
              const pw = (p - t0) / 0.44;
              desenharOndaSismicaSolo(ctx, cx, cy, r * lerp(0.14, 1.22, easeOutCubic(pw)), pw, 'tras', w * 7 + flip.quadro * 0.2);
            }

            // Nuvens de poeira traseiras
            for (const n of nuvens) {
              if (!n.frente) desenharNuvemPoeiraCel(ctx, n, cx, cy);
            }
          },

          // CAMADA 2a: Placas frontais + estacas/monólitos de rocha irrompendo + pedregulhos em arco + cascalho
          corpoCel: () => {
            ctx.save();
            ctx.translate(cx, cy);

            // Estacas de rocha da metade TRASEIRA
            for (const es of estacas) {
              if (es.frente) continue;
              const tSub = limitar((p - es.atraso) / 0.14, 0, 1);
              const surg = easeOutBack(tSub);
              desenharEstacaRocha(ctx, es, limitar(surg, 0, 1.12), erosaoFinal, fadeGeral);
            }

            // Placas tectônicas da metade FRONTAL (passam na frente do fosso e estacas traseiras!)
            for (const pl of placas) {
              if (!pl.frente) continue;
              const tSub = limitar((p - pl.atraso) / 0.18, 0, 1);
              const tAssenta = p < 0.68 ? 1 : Math.max(0, 1 - (p - 0.68) / 0.26);
              const pulso = 1 + Math.sin(tempoMs * 0.02 + pl.ang * 3) * 0.08 * tAssenta;
              const elev = easeOutBack(tSub) * easeInOutQuad(tAssenta) * pulso;
              desenharPlacaTectonica(ctx, pl, limitar(elev, 0, 1.15), fadeGeral);
            }

            // Estacas de rocha da metade FRONTAL (irrompem na frente das placas!)
            for (const es of estacas) {
              if (!es.frente) continue;
              const tSub = limitar((p - es.atraso) / 0.14, 0, 1);
              const surg = easeOutBack(tSub);
              desenharEstacaRocha(ctx, es, limitar(surg, 0, 1.12), erosaoFinal, fadeGeral);
            }

            ctx.restore();

            // Pedregulhos lançados em arco parabólico (ordenados por Y para profundidade)
            const pedOrdenados = [...pedregulhos].sort((a, b) => a.y - b.y);
            for (const rc of pedOrdenados) desenharPedregulho(ctx, rc);

            // Cascalho fino cel-shaded
            for (const l of lascas) {
              const t = limitar(l.vida / l.vidaMax, 0, 1);
              const aL = t < 0.75 ? 1 : 1 - (t - 0.75) / 0.25;
              const tam = l.tam * (1 - t * 0.35);
              ctx.save();
              ctx.translate(l.x, l.y);
              ctx.rotate(l.rot);
              ctx.globalAlpha = aL;
              ctx.fillStyle = pal.contorno;
              ctx.fillRect(-tam * 1.15, -tam * 0.85, tam * 2.3, tam * 1.7);
              ctx.fillStyle = l.cor;
              ctx.fillRect(-tam * 0.8, -tam * 0.55, tam * 1.6, tam * 1.1);
              ctx.restore();
            }
          },

          // CAMADA 2b: Oclusão frontal — ondas sísmicas frontais + nuvens de poeira rolando na frente + impact frame
          oclusaoFrontal: () => {
            for (let w = 0; w < 3; w++) {
              const t0 = 0.13 + w * 0.24;
              if (p < t0 || p > t0 + 0.44) continue;
              const pw = (p - t0) / 0.44;
              desenharOndaSismicaSolo(ctx, cx, cy, r * lerp(0.14, 1.22, easeOutCubic(pw)), pw, 'frente', w * 7 + flip.quadro * 0.2);
            }

            // Nuvens de poeira 3 tons rolando NA FRENTE das placas e estacas
            for (const n of nuvens) {
              if (n.frente) desenharNuvemPoeiraCel(ctx, n, cx, cy);
            }

            // Impact frame seco (linhas cinéticas radiais de impacto sísmico em alto contraste)
            if (emImpactFrame) {
              ctx.save();
              ctx.translate(cx, cy);
              ctx.strokeStyle = pal.impactoClaro;
              ctx.lineWidth = 3.2;
              const raios = 12;
              for (let i = 0; i < raios; i++) {
                const a = (i * Math.PI * 2) / raios + (p > 0.3 ? 0.18 : 0);
                const r0 = r * 0.32;
                const r1 = r * (i % 2 === 0 ? 1.18 : 0.86);
                ctx.beginPath();
                ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0 * escalaY);
                ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1 * escalaY);
                ctx.stroke();
              }
              ctx.restore();
            }
          },

          // CAMADA 3: Topo 'lighter' sutil só no flash seco de poeira iluminada do impact frame (sem brilho de fogo)
          topoLighter: () => {
            if (emImpactFrame) {
              desenharSpriteBrilho(ctx, cx, cy, r * 0.82, pal.rochaTopo, 0.52, pal.impactoClaro, cfgCel);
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
