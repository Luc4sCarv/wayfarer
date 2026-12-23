<script lang="ts">
  // Desenha o fundo, a cor da área e a grade da página num <canvas> 2D (sem elementos no DOM por célula).
  // Redesenha só quando algo muda (página, zoom/posição, tamanho, imagem), no máximo uma vez por quadro.
  import { segmentosGrade } from './geometria';
  import { corFundoEfetiva, type Pagina } from './paginas';
  import type { VistaMapa } from './mapa';
  import { configMesa } from '../configMesa';
  import { limiteDaImagem, pedirQuadro, reduzirImagem } from './desempenho';
  import { ehAnimavel } from './midia';
  import { abrirMidia, imagemDoCanvas, type Midia } from './midiaNavegador';
  import { quadroAnimacao } from './animacao';

  let { pagina, vista, largura, altura, imagemUrl = null, imagemMime = '', grade = true, onimagem }: {
    pagina: Pagina;
    vista: VistaMapa;
    largura: number;
    altura: number;
    /** URL da imagem de fundo (já resolvida pelo pai) */
    imagemUrl?: string | null;
    /** tipo da imagem de fundo: GIF/WebM/MP4 (Y7) são animados; `onimagem` recebe então o 1º quadro como imagem */
    imagemMime?: string;
    /** visibilidade local da grade (botão do olho); vale junto com a configuração da página */
    grade?: boolean;
    onimagem?: (img: HTMLImageElement | null) => void;
  } = $props();

  let cv: HTMLCanvasElement | undefined = $state();
  let img = $state.raw<HTMLImageElement | null>(null);
  /** fundo animado (GIF/WebM/MP4); `img` guarda então o 1º quadro, que serve a alinhar, separar etc. */
  let midia = $state.raw<Midia | null>(null);
  const quadro = { ultimo: 0, id: 0 };
  /** o que é desenhado: a imagem original ou uma cópia reduzida (Configurações → Resolução das imagens) */
  const fonte = $derived(img ? reduzirImagem(img, limiteDaImagem($configMesa.resolucao, 'mapa')) : null);

  // carrega a imagem quando a URL muda
  $effect(() => {
    const url = imagemUrl;
    const mime = imagemMime;
    midia = null;
    if (!url) {
      img = null;
      onimagem?.(null);
      return;
    }
    let vivo = true;
    if (ehAnimavel(mime)) {
      let aberta: Midia | null = null;
      void abrirMidia(url, mime, 'mapa')
        .then(async (m) => {
          if (!vivo) return m.liberar();
          aberta = m;
          const primeira = await imagemDoCanvas(m.primeiro);
          if (!vivo) return m.liberar();
          img = primeira;
          midia = m;
          onimagem?.(primeira);
        })
        .catch(() => {
          if (!vivo) return;
          img = null;
          onimagem?.(null);
        });
      return () => {
        vivo = false;
        aberta?.liberar();
      };
    }
    const el = new Image();
    el.decoding = 'async';
    el.onload = () => {
      if (!vivo) return;
      img = el;
      onimagem?.(el);
    };
    el.onerror = () => {
      if (!vivo) return;
      img = null;
      onimagem?.(null);
    };
    el.src = url;
    return () => {
      vivo = false;
    };
  });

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
    ctx.fillStyle = corFundoEfetiva(pagina);
    ctx.fillRect(0, 0, largura, altura);

    ctx.save();
    ctx.translate(vista.x, vista.y);
    ctx.scale(vista.zoom, vista.zoom);
    const cw = pagina.colunas * pagina.celulaPx;
    const ch = pagina.linhas * pagina.celulaPx;

    // camada Mapa: imagem de fundo
    const f = pagina.fundo;
    const origem = midia ? midia.fonte() : fonte;
    if (origem && f) {
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(origem, f.x, f.y, f.largura * f.escala, f.altura * f.escala);
    }
    // (camadas Tokens, Mestre e Frente: os objetos de cada uma serão desenhados aqui, na ordem Mapa, Mestre, Tokens, Frente)

    // limite do canvas da página
    ctx.lineWidth = 1 / vista.zoom;
    ctx.strokeStyle = 'rgba(128,128,128,0.55)';
    ctx.strokeRect(0, 0, cw, ch);

    // grade, só dentro do canvas e do que está visível
    const g = pagina.grade;
    if (grade && g.mostrar && g.opacidade > 0) {
      const z = vista.zoom;
      const area = {
        x0: Math.max(0, -vista.x / z),
        y0: Math.max(0, -vista.y / z),
        x1: Math.min(cw, (largura - vista.x) / z),
        y1: Math.min(ch, (altura - vista.y) / z),
      };
      if (area.x1 > area.x0 && area.y1 > area.y0) {
        const seg = segmentosGrade(g.tipo, pagina.celulaPx, g.dx, g.dy, area);
        if (seg) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, cw, ch);
          ctx.clip();
          ctx.globalAlpha = g.opacidade / 100;
          ctx.strokeStyle = g.cor;
          ctx.lineWidth = 1 / z;
          ctx.beginPath();
          for (let i = 0; i < seg.length; i += 4) {
            ctx.moveTo(seg[i], seg[i + 1]);
            ctx.lineTo(seg[i + 2], seg[i + 3]);
          }
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    ctx.restore();
  }

  // qualquer mudança nas entradas agenda um redesenho (um por quadro)
  $effect(() => {
    void [pagina, vista.x, vista.y, vista.zoom, largura, altura, fonte, grade, midia, midia ? $quadroAnimacao : 0];
    const fps = $configMesa.fps;
    if (!quadro.id) pedirQuadro(desenhar, quadro, fps);
    return () => {
      /* o quadro pendente já lê os valores mais novos */
    };
  });
  $effect(() => () => {
    if (quadro.id) cancelAnimationFrame(quadro.id);
  });
</script>

<canvas bind:this={cv} style="width:{largura}px; height:{altura}px" aria-hidden="true"></canvas>

<style>
  canvas { position: absolute; inset: 0; pointer-events: none; display: block; }
</style>
