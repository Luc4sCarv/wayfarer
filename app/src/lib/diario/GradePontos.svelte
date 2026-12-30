<script lang="ts">
  // Grade de pontos do fundo, desenhada num canvas do tamanho do quadro (em pixels da tela, para ficar nítida em
  // 125% e 150%). Um desenho por quadro: uma fileira montada uma vez e carimbada para baixo.
  import { onMount } from 'svelte';
  import { observarApp } from '../temaApp';
  import { grade } from './quadro';

  let { x, y, z, visivel = true }: { x: number; y: number; z: number; visivel?: boolean } = $props();

  let tela = $state<HTMLCanvasElement>();
  let largura = 0;
  let altura = 0;
  let razao = 1;
  let pedido = 0;
  let pronta = false;
  /** o ponto e as duas fileiras (linhas pares e ímpares), refeitos só quando o zoom, a cor ou o tamanho mudam */
  const ponto = document.createElement('canvas');
  const fileiraCheia = document.createElement('canvas');
  const fileiraMeia = document.createElement('canvas');
  let cor = '';
  let feitas = '';

  function prepararFileiras(s: number, forca: number) {
    const chave = `${s}|${forca}|${cor}|${razao}|${tela!.width}`;
    if (chave === feitas) return;
    feitas = chave;
    const lado = Math.max(2, Math.round(2 * razao));
    ponto.width = ponto.height = lado;
    const p = ponto.getContext('2d')!;
    p.fillStyle = cor;
    p.beginPath();
    p.arc(lado / 2, lado / 2, lado / 2, 0, Math.PI * 2);
    p.fill();
    // um período a mais de cada lado: a fileira pronta é só deslocada ao arrastar
    const sobra = Math.ceil(2 * s) + lado;
    for (const [f, par] of [[fileiraCheia, true], [fileiraMeia, false]] as const) {
      f.width = tela!.width + 2 * sobra;
      f.height = lado;
      const g = f.getContext('2d')!;
      for (let i = 0; i * s < f.width; i++) {
        const forte = par && (i & 1) === 0;
        if (!forte && forca < 0.01) continue;
        g.globalAlpha = forte ? 1 : forca;
        g.drawImage(ponto, Math.round(i * s), 0);
      }
    }
  }

  function desenhar() {
    pedido = 0;
    const c = tela?.getContext('2d');
    if (!c || !tela) return;
    c.clearRect(0, 0, tela.width, tela.height);
    if (!visivel || !largura || !altura) return;
    const { passo, forca } = grade(z);
    const s = passo * razao;
    prepararFileiras(s, forca);
    const meio = ponto.width / 2;
    // origem do quadro em pixels da tela, já inteira: ao arrastar, a grade anda junto com os cartões, sem tremer
    const ox = Math.round(x * razao);
    const oy = Math.round(y * razao);
    const periodo = 2 * s;
    const dx = Math.round((((ox % periodo) + periodo) % periodo) - periodo - meio);
    for (let j = Math.ceil((-oy - meio) / s); oy + j * s - meio < tela.height; j++) {
      const par = (j & 1) === 0;
      if (!par && forca < 0.01) continue;
      c.drawImage(par ? fileiraCheia : fileiraMeia, dx, Math.round(oy + j * s - meio));
    }
  }
  function agendar() {
    if (!pedido && pronta) pedido = requestAnimationFrame(desenhar);
  }
  /** a cor vem do tema: lida ao abrir e quando ele muda, nunca a cada quadro */
  function lerCor() {
    cor = getComputedStyle(tela!).color;
    agendar();
  }

  $effect(() => {
    void [x, y, z, visivel];
    agendar();
  });

  onMount(() => {
    const el = tela!;
    const medir = () => {
      const r = el.getBoundingClientRect();
      razao = window.devicePixelRatio || 1;
      largura = r.width;
      altura = r.height;
      el.width = Math.max(1, Math.round(r.width * razao));
      el.height = Math.max(1, Math.round(r.height * razao));
      feitas = '';
      // trocar o tamanho apaga o canvas: desenha já, para não piscar
      desenhar();
    };
    pronta = true;
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    // zoom do Windows mudado com o app aberto (janela levada a outro monitor)
    let midia: MediaQueryList | null = null;
    const trocouRazao = () => { medir(); ouvirRazao(); };
    const ouvirRazao = () => {
      midia?.removeEventListener('change', trocouRazao);
      midia = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
      midia.addEventListener('change', trocouRazao);
    };
    ouvirRazao();
    // o tema troca atributos do <html>; a cor só vale depois de o estilo novo entrar
    const parar = observarApp(() => requestAnimationFrame(lerCor));
    lerCor();
    medir();
    return () => {
      pronta = false;
      cancelAnimationFrame(pedido);
      ro.disconnect();
      midia?.removeEventListener('change', trocouRazao);
      parar();
    };
  });
</script>

<canvas bind:this={tela} class="dj-grade" aria-hidden="true"></canvas>

<style>
  .dj-grade { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; color: color-mix(in srgb, var(--muted) 45%, transparent); }
</style>
