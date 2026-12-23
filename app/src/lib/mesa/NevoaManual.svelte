<script lang="ts">
  // Névoa manual (Y10): um canvas por cima do mapa com o que o mestre cobriu. Preto sólido para o jogador (e para o mestre que
  // escolheu "ver como"); translúcido para o mestre, que precisa enxergar o que cobriu. Não recebe cliques.
  import type { VistaMapa } from './mapa';
  import { temNevoaManual, type NevoaManual, type TracoNevoa } from './nevoaManual';
  import { configMesa } from '../configMesa';
  import { pedirQuadro } from './desempenho';

  let { vista, largura, altura, nevoa, previa = null, opaca = true, forte = false }: {
    vista: VistaMapa;
    largura: number;
    altura: number;
    nevoa: NevoaManual;
    /** o traço que o mestre está desenhando (aparece já com o efeito que terá) */
    previa?: TracoNevoa | null;
    opaca?: boolean;
    /** o mestre está com a ferramenta de névoa: mostra mais forte */
    forte?: boolean;
  } = $props();

  const visivel = $derived(temNevoaManual(nevoa) || previa !== null);
  let cv: HTMLCanvasElement | undefined = $state();
  const quadro = { ultimo: 0, id: 0 };

  function traco(ctx: CanvasRenderingContext2D, t: TracoNevoa) {
    ctx.globalCompositeOperation = t.modo === 'cobrir' ? 'source-over' : 'destination-out';
    ctx.fillStyle = '#000';
    ctx.strokeStyle = '#000';
    const p = t.pontos;
    if (t.forma === 'retangulo') {
      const [a, b] = p;
      ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    } else if (t.forma === 'poligono') {
      ctx.beginPath();
      p.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
      ctx.closePath();
      ctx.fill();
    } else {
      const r = t.raio ?? 10;
      if (p.length === 1) {
        ctx.beginPath();
        ctx.arc(p[0].x, p[0].y, r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = r * 2;
        ctx.beginPath();
        p.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
        ctx.stroke();
      }
    }
  }

  function desenhar() {
    const c = cv;
    if (!c || largura <= 0 || altura <= 0) return;
    // sem névoa: canvas de 1 px (não guarda um bitmap do tamanho da mesa à toa)
    if (!visivel) {
      if (c.width !== 1 || c.height !== 1) {
        c.width = 1;
        c.height = 1;
      }
      return;
    }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(largura * dpr);
    const H = Math.round(altura * dpr);
    if (c.width !== W) c.width = W;
    if (c.height !== H) c.height = H;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, W, H);
    if (nevoa.cobertaTudo) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
    }
    ctx.setTransform(dpr * vista.zoom, 0, 0, dpr * vista.zoom, dpr * vista.x, dpr * vista.y);
    for (const t of nevoa.tracos) traco(ctx, t);
    if (previa) traco(ctx, previa);
    ctx.globalCompositeOperation = 'source-over';
  }

  $effect(() => {
    void [vista.x, vista.y, vista.zoom, largura, altura, nevoa, previa, visivel, $configMesa.fps];
    if (!quadro.id) pedirQuadro(desenhar, quadro, $configMesa.fps);
  });
  $effect(() => () => {
    if (quadro.id) cancelAnimationFrame(quadro.id);
  });
</script>

<canvas bind:this={cv} class="nevoa-manual" class:vazia={!visivel} style="width:{largura}px; height:{altura}px; opacity:{opaca ? 1 : forte ? 0.6 : 0.42}" data-opaca={opaca} aria-hidden="true"></canvas>

<style>
  canvas { position: absolute; inset: 0; pointer-events: none; display: block; }
</style>
