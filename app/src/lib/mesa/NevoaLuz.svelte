<script lang="ts">
  // Névoa da iluminação dinâmica (Fase 9): um canvas por cima do mapa. Preto onde o jogador nunca viu, escurecido onde já viu
  // e transparente onde enxerga agora (união dos polígonos de visão dos tokens dele). Não recebe cliques.
  import type { Pt } from './geometria';
  import type { VistaMapa } from './mapa';
  import type { CenaLuz, Explorado } from './visaoMesa';
  import { configMesa } from '../configMesa';
  import { pedirQuadro } from './desempenho';

  let { vista, largura, altura, poligonos, cena = null, explorado = null, versaoExplorado = 0 }: {
    vista: VistaMapa;
    largura: number;
    altura: number;
    /** o que se enxerga agora, em px do mundo */
    poligonos: readonly Pt[][];
    explorado?: Explorado | null;
    /** Parte B: luz ambiente, fontes e visão no escuro/penumbra (null ou ambiente claro = só o campo de visão) */
    cena?: CenaLuz | null;
    /** muda quando o explorado ganha área (força o redesenho) */
    versaoExplorado?: number;
  } = $props();

  /** quanto do preto some onde já foi explorado (0 = nada, 1 = tudo) */
  const ABERTURA_EXPLORADO = 0.62;
  /** preto sobre o que se vê escurecido (escuridão leve sem visão na penumbra, ou escuridão total com visão no escuro) */
  const ESCURECIDO = 0.35;

  let cv: HTMLCanvasElement | undefined = $state();
  const quadro = { ultimo: 0, id: 0 };

  function desenhar() {
    const c = cv;
    if (!c || largura <= 0 || altura <= 0) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(largura * dpr);
    const H = Math.round(altura * dpr);
    if (c.width !== W) c.width = W;
    if (c.height !== H) c.height = H;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, largura, altura);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, largura, altura);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.save();
    ctx.translate(vista.x, vista.y);
    ctx.scale(vista.zoom, vista.zoom);
    if (explorado) {
      ctx.globalAlpha = ABERTURA_EXPLORADO;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(explorado.canvas, 0, 0, explorado.largura, explorado.altura);
      ctx.globalAlpha = 1;
    }
    if (!cena || cena.ambiente === 'claro') {
      ctx.fillStyle = '#000';
      ctx.beginPath();
      for (const poli of poligonos) {
        poli.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
        ctx.closePath();
      }
      ctx.fill();
      ctx.restore();
      ctx.globalCompositeOperation = 'source-over';
      return;
    }
    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
    desenharComLuz(ctx, c, cena, dpr);
  }

  // ---------- luz ambiente, fontes e visão no escuro/penumbra ----------
  // Três camadas temporárias (campo de visão, A, B) em coordenadas de tela; cada região é (A [∩ B]) ∩ campo de visão e abre o preto
  // (destination-out) com o alfa do nível: 1 = vê normal, 0,5 = vê escurecido. Só roda com ambiente penumbra/escuro.
  type Forma = { polis?: readonly (readonly Pt[])[]; discos?: { x: number; y: number; r: number }[]; tudo?: boolean };
  const temp: HTMLCanvasElement[] = [];
  const tela = (i: number, W: number, H: number) => {
    const t = (temp[i] ??= document.createElement('canvas'));
    if (t.width !== W) t.width = W;
    if (t.height !== H) t.height = H;
    const x = t.getContext('2d')!;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = 'source-over';
    x.clearRect(0, 0, W, H);
    return { c: t, x };
  };
  function preencher(x: CanvasRenderingContext2D, f: Forma, dpr: number, W: number, H: number) {
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.fillStyle = '#000';
    if (f.tudo) {
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.fillRect(0, 0, W, H);
      return;
    }
    x.translate(vista.x, vista.y);
    x.scale(vista.zoom, vista.zoom);
    for (const poli of f.polis ?? []) {
      x.beginPath();
      poli.forEach((q, i) => (i ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y)));
      x.closePath();
      x.fill();
    }
    for (const d of f.discos ?? []) {
      x.beginPath();
      x.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      x.fill();
    }
  }
  function desenharComLuz(ctx: CanvasRenderingContext2D, c: HTMLCanvasElement, cn: CenaLuz, dpr: number) {
    const W = c.width;
    const H = c.height;
    const los = tela(0, W, H);
    preencher(los.x, { polis: cn.los }, dpr, W, H);
    const discos = (k: 'penumbraPx' | 'escuroPx') => cn.espectadores.filter((e) => e[k] > 0).map((e) => ({ x: e.x, y: e.y, r: e[k] }));
    const dPen = discos('penumbraPx');
    const dEsc = discos('escuroPx');
    const leve: Forma = cn.ambiente === 'penumbra' ? { tudo: true } : { polis: cn.penumbra };
    // dim: a região é limpa e repintada com um preto fixo (não importa o quanto já estava explorado), para ficar sempre "meia-luz"
    const camadas: { alfa: number; dim?: boolean; a: Forma; b?: Forma }[] = [
      { alfa: ESCURECIDO, dim: true, a: cn.ambiente === 'penumbra' ? { tudo: true } : { polis: cn.penumbra, discos: dEsc } },
      { alfa: 1, a: { polis: cn.plena } },
      { alfa: 1, a: leve, b: { discos: [...dPen, ...dEsc] } },
    ];
    for (const l of camadas) {
      if (!l.a.tudo && !l.a.polis?.length && !l.a.discos?.length) continue;
      if (l.b && !l.b.discos?.length) continue;
      const A = tela(1, W, H);
      preencher(A.x, l.a, dpr, W, H);
      if (l.b) {
        const B = tela(2, W, H);
        preencher(B.x, l.b, dpr, W, H);
        A.x.setTransform(1, 0, 0, 1, 0, 0);
        A.x.globalCompositeOperation = 'destination-in';
        A.x.drawImage(B.c, 0, 0);
      }
      A.x.setTransform(1, 0, 0, 1, 0, 0);
      A.x.globalCompositeOperation = 'destination-in';
      A.x.drawImage(los.c, 0, 0);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.drawImage(A.c, 0, 0);
      if (l.dim) {
        ctx.globalCompositeOperation = 'source-over';
        const P = tela(3, W, H);
        P.x.drawImage(A.c, 0, 0);
        P.x.globalCompositeOperation = 'source-in';
        P.x.fillStyle = '#000';
        P.x.globalAlpha = l.alfa;
        P.x.fillRect(0, 0, W, H);
        ctx.drawImage(P.c, 0, 0);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  $effect(() => {
    void [vista.x, vista.y, vista.zoom, largura, altura, poligonos, explorado, versaoExplorado, cena, $configMesa.fps];
    if (!quadro.id) pedirQuadro(desenhar, quadro, $configMesa.fps);
  });
  $effect(() => () => {
    if (quadro.id) cancelAnimationFrame(quadro.id);
  });
</script>

<canvas bind:this={cv} class="nevoa-luz" style="width:{largura}px; height:{altura}px" aria-hidden="true"></canvas>

<style>
  canvas { position: absolute; inset: 0; pointer-events: none; display: block; }
</style>
