<script lang="ts">
  // "Separar camada" (Fase 8.1): recorta uma peça da imagem de fundo (ponte, telhado, árvore) e a manda para uma camada
  // de cima. Ferramentas: varinha mágica (cor + bordas, com tolerância e suavização ajustáveis e PRÉVIA da seleção),
  // pincel somar/subtrair e laço poligonal. Desfazer passo a passo (Ctrl+Z). A seleção roda numa cópia REDUZIDA da imagem
  // (até 1400 px) para não pesar em PC fraco; o recorte final usa a imagem inteira com a máscara ampliada (borda suave).
  // A conversão da peça (PNG) e o salvamento ficam com quem chamou (`onrecortar`); aqui só se escolhe a área.
  import { onMount, untrack } from 'svelte';
  import { WandSparkles, Brush, Lasso, Undo2, Scissors, X, Trash2, Sparkles } from 'lucide-svelte';
  import type { CamadaToken } from './tokens';
  import {
    HistoricoMascara, LADO_TRABALHO, VARINHA_PADRAO, caixaDaMascara, combinar, contar, contorno, gradiente, lacoPoligonal, mascaraVazia, suavizar, tamanhoDeTrabalho, tracoPincel, varinha,
    type Mascara, type ModoSelecao,
  } from './varinha';

  export interface PecaRecortada {
    png: Blob;
    /** caixa da peça em px da imagem ORIGINAL do fundo */
    x: number;
    y: number;
    largura: number;
    altura: number;
    nome: string;
    grupo: string;
    camada: CamadaToken;
  }

  let { img, grupos = [], inicio = null, onrecortar, onfechar }: {
    img: HTMLImageElement;
    /** nomes de grupos que já existem (sugestões) */
    grupos?: string[];
    /** ponto da imagem (px da imagem original) onde o usuário clicou com o botão direito: já começa com a varinha ali */
    inicio?: { x: number; y: number } | null;
    /** salva a peça e a põe no mapa; deve rejeitar com Error para mostrar a mensagem */
    onrecortar: (p: PecaRecortada) => Promise<void>;
    onfechar: () => void;
  } = $props();

  type Ferramenta = 'varinha' | 'pincel' | 'laco';
  const LADO_PNG_MAX = 4096;

  // ---------- imagem de trabalho (reduzida) ----------
  // svelte-ignore state_referenced_locally
  const W = img.naturalWidth;
  // svelte-ignore state_referenced_locally
  const H = img.naturalHeight;
  const tam = tamanhoDeTrabalho(W, H, LADO_TRABALHO);
  const wl = tam.largura;
  const wh = tam.altura;
  const trab = document.createElement('canvas');
  trab.width = wl;
  trab.height = wh;
  const tctx = trab.getContext('2d', { willReadFrequently: true })!;
  tctx.imageSmoothingQuality = 'high';
  tctx.drawImage(img, 0, 0, wl, wh);
  const dadosImg = tctx.getImageData(0, 0, wl, wh);
  const pixels = { data: dadosImg.data, largura: wl, altura: wh };
  let grad: Uint8Array | null = null;
  const gradiente_ = () => (grad ??= gradiente(pixels));

  // ---------- estado ----------
  let ferramenta = $state<Ferramenta>('varinha');
  let modo = $state<ModoSelecao>('somar');
  let tolerancia = $state(VARINHA_PADRAO.tolerancia);
  let bordas = $state(VARINHA_PADRAO.bordas);
  let suavizacao = $state(2);
  let raioPincel = $state(12);
  let nome = $state('');
  let grupo = $state('');
  let camada = $state<CamadaToken>('frente');
  let ocupado = $state(false);
  let erro = $state('');
  let feitas = $state(0);
  let versao = $state(0); // sobe a cada mudança: o desenho reage
  let selecionados = $state(0);
  let pendAtivo = $state(false);

  let hist = new HistoricoMascara(mascaraVazia(wl, wh));
  let jaRecortado: Mascara = mascaraVazia(wl, wh);
  /** varinha pendente (prévia): ponto, modo do clique e a região calculada; vira parte da seleção ao clicar de novo ou Enter */
  let pend: { x: number; y: number; modo: ModoSelecao; regiao: Mascara } | null = null;
  let laco: { x: number; y: number }[] = [];
  let pincelAtivo: { m: Mascara; ultimo: { x: number; y: number } } | null = null;
  let mouse: { x: number; y: number } | null = null;

  const mostrada = (): Mascara => (pend ? combinar(hist.atual, pend.regiao, pend.modo) : pincelAtivo ? pincelAtivo.m : hist.atual);

  // ---------- vista (zoom e arrasto da imagem de trabalho) ----------
  let cv: HTMLCanvasElement | undefined = $state();
  let raiz: HTMLDivElement | undefined = $state();
  let larg = $state(0);
  let alt = $state(0);
  let vx = 0;
  let vy = 0;
  let zoom = 1;
  let ajustou = false;
  function ajustar() {
    zoom = Math.min(larg / wl, alt / wh) * 0.94;
    vx = (larg - wl * zoom) / 2;
    vy = (alt - wh * zoom) / 2;
    ajustou = true;
    versao++;
  }
  $effect(() => {
    if (larg > 0 && alt > 0 && !ajustou) untrack(ajustar);
  });
  const paraTrab = (cx: number, cy: number) => {
    const r = cv!.getBoundingClientRect();
    return { x: (cx - r.left - vx) / zoom, y: (cy - r.top - vy) / zoom };
  };

  // ---------- camadas de desenho ----------
  const ovSel = document.createElement('canvas');
  ovSel.width = wl;
  ovSel.height = wh;
  const ovFeitas = document.createElement('canvas');
  ovFeitas.width = wl;
  ovFeitas.height = wh;
  function pintarMascara(c: HTMLCanvasElement, m: Mascara, cor: [number, number, number, number], borda: [number, number, number] | null) {
    const ctx = c.getContext('2d')!;
    const id = ctx.createImageData(wl, wh);
    const d = id.data;
    const cont = borda ? contorno(m, wl, wh) : null;
    for (let k = 0, i = 0; k < m.length; k++, i += 4) {
      if (!m[k]) continue;
      if (cont && cont[k]) {
        // contorno tracejado (a "formiguinha"): alterna claro/escuro a cada 3 px
        const claro = ((k % wl) + Math.floor(k / wl)) % 6 < 3;
        d[i] = claro ? 255 : borda![0];
        d[i + 1] = claro ? 255 : borda![1];
        d[i + 2] = claro ? 255 : borda![2];
        d[i + 3] = 255;
      } else {
        d[i] = cor[0]; d[i + 1] = cor[1]; d[i + 2] = cor[2]; d[i + 3] = cor[3];
      }
    }
    ctx.putImageData(id, 0, 0);
  }
  function atualizarSelecao() {
    const m = mostrada();
    selecionados = contar(m);
    pendAtivo = !!pend;
    const pendente = pend ? (pend.modo === 'subtrair' ? ([230, 80, 80, 110] as [number, number, number, number]) : ([240, 200, 60, 120] as [number, number, number, number])) : ([60, 190, 120, 105] as [number, number, number, number]);
    pintarMascara(ovSel, m, pendente, [20, 20, 20]);
    versao++;
  }
  function atualizarFeitas() {
    pintarMascara(ovFeitas, jaRecortado, [90, 150, 255, 70], null);
    versao++;
  }

  // ---------- varinha: prévia que acompanha os controles ----------
  function calcularPend() {
    if (!pend) return;
    let r = varinha(pixels, pend.x, pend.y, { tolerancia, bordas }, bordas > 0 ? gradiente_() : undefined);
    r = suavizar(r, wl, wh, suavizacao);
    pend = { ...pend, regiao: r };
    atualizarSelecao();
  }
  let tPend = 0;
  $effect(() => {
    void [tolerancia, bordas, suavizacao];
    if (!pend) return;
    clearTimeout(tPend);
    tPend = window.setTimeout(calcularPend, 50);
    return () => clearTimeout(tPend);
  });
  function confirmarPend() {
    if (!pend) return;
    hist.empurrar(combinar(hist.atual, pend.regiao, pend.modo));
    pend = null;
    atualizarSelecao();
  }

  // ---------- ações ----------
  const modoDe = (e: { altKey: boolean }): ModoSelecao => (e.altKey ? (modo === 'somar' ? 'subtrair' : 'somar') : modo);
  function desfazer() {
    erro = '';
    if (pend) pend = null;
    else if (laco.length) laco = laco.slice(0, -1);
    else hist.desfazer();
    atualizarSelecao();
  }
  function limpar() {
    pend = null;
    laco = [];
    if (contar(hist.atual) > 0) hist.empurrar(mascaraVazia(wl, wh));
    atualizarSelecao();
  }
  function suavizarTudo() {
    confirmarPend();
    hist.empurrar(suavizar(hist.atual, wl, wh, Math.max(1, suavizacao)));
    atualizarSelecao();
  }
  function fecharLaco(e?: { altKey: boolean }) {
    if (laco.length >= 3) {
      confirmarPend();
      hist.empurrar(combinar(hist.atual, lacoPoligonal(laco, wl, wh), e ? modoDe(e) : modo));
    }
    laco = [];
    atualizarSelecao();
  }

  // ---------- ponteiro ----------
  let pan: { x: number; y: number; vx: number; vy: number } | null = null;
  let espaco = false;
  function aoApertar(e: PointerEvent) {
    e.stopPropagation();
    if (!cv) return;
    cv.setPointerCapture(e.pointerId);
    erro = '';
    if (e.button === 1 || e.button === 2 || espaco) {
      e.preventDefault();
      pan = { x: e.clientX, y: e.clientY, vx, vy };
      return;
    }
    if (e.button !== 0) return;
    const p = paraTrab(e.clientX, e.clientY);
    if (ferramenta === 'varinha') {
      if (p.x < 0 || p.y < 0 || p.x >= wl || p.y >= wh) return;
      confirmarPend();
      pend = { x: p.x, y: p.y, modo: modoDe(e), regiao: mascaraVazia(wl, wh) };
      calcularPend();
    } else if (ferramenta === 'pincel') {
      confirmarPend();
      const m = new Uint8Array(hist.atual);
      pincelAtivo = { m, ultimo: p };
      tracoPincel(m, wl, wh, p, p, raioPincel, modoDe(e));
      atualizarSelecao();
    } else {
      // laço: cada clique é um vértice; clicar perto do primeiro (ou duplo clique / Enter) fecha
      if (laco.length >= 3 && Math.hypot(p.x - laco[0].x, p.y - laco[0].y) * zoom < 9) return fecharLaco(e);
      laco = [...laco, p];
      versao++;
    }
  }
  function aoMover(e: PointerEvent) {
    mouse = paraTrab(e.clientX, e.clientY);
    if (pan) {
      vx = pan.vx + (e.clientX - pan.x);
      vy = pan.vy + (e.clientY - pan.y);
    } else if (pincelAtivo) {
      tracoPincel(pincelAtivo.m, wl, wh, pincelAtivo.ultimo, mouse, raioPincel, modoDe(e));
      pincelAtivo.ultimo = mouse;
      atualizarSelecao();
      return;
    }
    versao++;
  }
  function aoSoltar() {
    pan = null;
    if (pincelAtivo) {
      hist.empurrar(pincelAtivo.m);
      pincelAtivo = null;
      atualizarSelecao();
    }
  }
  function aoRodar(e: WheelEvent) {
    e.preventDefault();
    e.stopPropagation();
    const r = cv!.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    const novo = Math.min(40, Math.max(0.1, zoom * Math.exp(-e.deltaY * 0.0015)));
    vx = px - ((px - vx) / zoom) * novo;
    vy = py - ((py - vy) / zoom) * novo;
    zoom = novo;
    versao++;
  }

  // ---------- teclado ----------
  function tecla(e: KeyboardEvent) {
    const alvo = e.target as HTMLElement | null;
    const emCampo = !!alvo && /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName) && (alvo as HTMLInputElement).type !== 'range' && (alvo as HTMLInputElement).type !== 'radio';
    if (e.key === ' ' && !emCampo) {
      espaco = e.type === 'keydown';
      e.preventDefault();
      return;
    }
    if (e.type !== 'keydown') return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (emCampo) return void alvo!.blur();
      if (pend || laco.length) {
        pend = null;
        laco = [];
        atualizarSelecao();
      } else onfechar();
      return;
    }
    if (emCampo) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      return desfazer();
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (ferramenta === 'laco' && laco.length) fecharLaco(e);
      else confirmarPend();
      return;
    }
    const k = e.key.toLowerCase();
    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      if (k === 'w') ferramenta = 'varinha';
      else if (k === 'b') ferramenta = 'pincel';
      else if (k === 'l') ferramenta = 'laco';
    }
  }

  // ---------- desenho ----------
  let quadro = 0;
  $effect(() => {
    void [versao, larg, alt];
    if (quadro) return;
    quadro = requestAnimationFrame(() => {
      quadro = 0;
      desenhar();
    });
  });
  function desenhar() {
    const c = cv;
    if (!c || larg <= 0) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== Math.round(larg * dpr)) c.width = Math.round(larg * dpr);
    if (c.height !== Math.round(alt * dpr)) c.height = Math.round(alt * dpr);
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#1b1b1b';
    ctx.fillRect(0, 0, larg, alt);
    ctx.imageSmoothingEnabled = zoom < 1;
    ctx.save();
    ctx.translate(vx, vy);
    ctx.scale(zoom, zoom);
    ctx.drawImage(trab, 0, 0);
    ctx.drawImage(ovFeitas, 0, 0);
    ctx.drawImage(ovSel, 0, 0);
    if (laco.length) {
      ctx.beginPath();
      ctx.moveTo(laco[0].x, laco[0].y);
      for (const p of laco.slice(1)) ctx.lineTo(p.x, p.y);
      if (mouse && ferramenta === 'laco') ctx.lineTo(mouse.x, mouse.y);
      ctx.lineWidth = 2 / zoom;
      ctx.strokeStyle = '#ffd24a';
      ctx.setLineDash([6 / zoom, 4 / zoom]);
      ctx.stroke();
      ctx.setLineDash([]);
      for (const p of laco) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.5 / zoom, 0, Math.PI * 2);
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.stroke();
      }
    }
    if (ferramenta === 'pincel' && mouse) {
      ctx.beginPath();
      ctx.arc(mouse.x, mouse.y, raioPincel, 0, Math.PI * 2);
      ctx.lineWidth = 1.5 / zoom;
      ctx.strokeStyle = modo === 'somar' ? '#ffffff' : '#ff8a8a';
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- recortar ----------
  /** PNG da peça: pixels da imagem original dentro da caixa, com a máscara (ampliada e suavizada) como transparência. */
  async function gerarPeca(m: Mascara): Promise<Omit<PecaRecortada, 'nome' | 'grupo' | 'camada'>> {
    const cx = caixaDaMascara(m, wl, wh);
    if (!cx) throw new Error('Selecione uma área antes de recortar.');
    const margem = 2;
    const bx0 = Math.max(0, cx.x - margem);
    const by0 = Math.max(0, cx.y - margem);
    const bx1 = Math.min(wl, cx.x + cx.largura + margem);
    const by1 = Math.min(wh, cx.y + cx.altura + margem);
    const ox0 = Math.max(0, Math.floor(bx0 / tam.k));
    const oy0 = Math.max(0, Math.floor(by0 / tam.k));
    const ox1 = Math.min(W, Math.ceil(bx1 / tam.k));
    const oy1 = Math.min(H, Math.ceil(by1 / tam.k));
    const cw = ox1 - ox0;
    const ch = oy1 - oy0;
    const s = Math.min(1, LADO_PNG_MAX / Math.max(cw, ch));
    const sw = Math.max(1, Math.round(cw * s));
    const sh = Math.max(1, Math.round(ch * s));
    const out = document.createElement('canvas');
    out.width = sw;
    out.height = sh;
    const o = out.getContext('2d')!;
    o.imageSmoothingQuality = 'high';
    o.drawImage(img, ox0, oy0, cw, ch, 0, 0, sw, sh);
    // máscara só da caixa, em tamanho de trabalho
    const mc = document.createElement('canvas');
    mc.width = bx1 - bx0;
    mc.height = by1 - by0;
    const mx = mc.getContext('2d')!;
    const id = mx.createImageData(mc.width, mc.height);
    for (let y = 0; y < mc.height; y++) {
      for (let x = 0; x < mc.width; x++) {
        if (!m[(by0 + y) * wl + bx0 + x]) continue;
        const i = (y * mc.width + x) * 4;
        id.data[i] = id.data[i + 1] = id.data[i + 2] = 255;
        id.data[i + 3] = 255;
      }
    }
    mx.putImageData(id, 0, 0);
    // a ampliação suave dá a borda macia (anti-serrilhado); o desfoque de 0,7 px completa quando a imagem não foi reduzida
    o.globalCompositeOperation = 'destination-in';
    o.imageSmoothingEnabled = true;
    o.imageSmoothingQuality = 'high';
    try { o.filter = `blur(${Math.max(0.5, 0.7 * s)}px)`; } catch { /* sem suporte: fica só a ampliação suave */ }
    o.drawImage(mc, (bx0 / tam.k - ox0) * s, (by0 / tam.k - oy0) * s, ((bx1 - bx0) / tam.k) * s, ((by1 - by0) / tam.k) * s);
    o.filter = 'none';
    const png = await new Promise<Blob | null>((ok) => out.toBlob(ok, 'image/png'));
    if (!png) throw new Error('Não foi possível gerar a imagem da peça.');
    return { png, x: ox0, y: oy0, largura: cw, altura: ch };
  }

  async function recortar() {
    if (ocupado) return;
    confirmarPend();
    if (laco.length >= 3) fecharLaco();
    const m = hist.atual;
    if (contar(m) < 4) {
      erro = 'Selecione uma área antes de recortar (clique com a varinha, pinte com o pincel ou desenhe um laço).';
      return;
    }
    ocupado = true;
    erro = '';
    try {
      const peca = await gerarPeca(m);
      await onrecortar({ ...peca, nome: nome.trim() || `Peça ${feitas + 1}`, grupo: grupo.trim(), camada });
      feitas++;
      jaRecortado = combinar(jaRecortado, m, 'somar');
      atualizarFeitas();
      hist = new HistoricoMascara(mascaraVazia(wl, wh));
      nome = '';
      atualizarSelecao();
    } catch (e) {
      erro = e instanceof Error ? e.message : 'Não foi possível recortar.';
    } finally {
      ocupado = false;
    }
  }

  onMount(() => {
    const c = cv!;
    c.addEventListener('wheel', aoRodar, { passive: false });
    window.addEventListener('keydown', tecla, true);
    window.addEventListener('keyup', tecla, true);
    atualizarFeitas();
    if (inicio && inicio.x >= 0 && inicio.y >= 0 && inicio.x < W && inicio.y < H) {
      pend = { x: inicio.x * tam.k, y: inicio.y * tam.k, modo: 'somar', regiao: mascaraVazia(wl, wh) };
      calcularPend();
    } else atualizarSelecao();
    const ro = new ResizeObserver(() => {
      if (!raiz) return;
      larg = raiz.clientWidth;
      alt = raiz.clientHeight;
    });
    ro.observe(raiz!);
    larg = raiz!.clientWidth;
    alt = raiz!.clientHeight;
    return () => {
      c.removeEventListener('wheel', aoRodar);
      window.removeEventListener('keydown', tecla, true);
      window.removeEventListener('keyup', tecla, true);
      cancelAnimationFrame(quadro);
      ro.disconnect();
    };
  });
  let posPainel = $state<{ x: number; y: number } | null>(null);
  function arrastarPainel(e: PointerEvent) {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
    const topo = e.currentTarget as HTMLElement;
    const painel = topo.parentElement!;
    const r = painel.getBoundingClientRect();
    const base = painel.parentElement!.getBoundingClientRect();
    const dx = e.clientX - r.left;
    const dy = e.clientY - r.top;
    topo.setPointerCapture(e.pointerId);
    const mexer = (ev: PointerEvent) => {
      posPainel = {
        x: Math.round(Math.max(0, Math.min(base.width - r.width, ev.clientX - base.left - dx))),
        y: Math.round(Math.max(0, Math.min(base.height - 60, ev.clientY - base.top - dy))),
      };
    };
    const soltar = () => {
      topo.removeEventListener('pointermove', mexer);
      topo.removeEventListener('pointerup', soltar);
      topo.removeEventListener('pointercancel', soltar);
    };
    topo.addEventListener('pointermove', mexer);
    topo.addEventListener('pointerup', soltar);
    topo.addEventListener('pointercancel', soltar);
  }
</script>

<div
  class="separar"
  bind:this={raiz}
  role="application"
  aria-label="Separar camada: escolha a área da imagem a recortar"
  onpointerdown={(e) => e.stopPropagation()}
  oncontextmenu={(e) => { e.preventDefault(); e.stopPropagation(); }}
>
  <canvas
    bind:this={cv}
    style="width:{larg}px; height:{alt}px; cursor:{ferramenta === 'varinha' ? 'crosshair' : ferramenta === 'laco' ? 'crosshair' : 'none'}"
    aria-label="Imagem do mapa: clique para selecionar"
    onpointerdown={aoApertar}
    onpointermove={aoMover}
    onpointerup={aoSoltar}
    onpointercancel={aoSoltar}
    onpointerleave={() => { mouse = null; versao++; }}
    ondblclick={() => { if (ferramenta === 'laco') fecharLaco(); }}
  ></canvas>

  <div class="painel flutua" role="group" aria-label="Ferramentas de recorte" style={posPainel ? `left:${posPainel.x}px; top:${posPainel.y}px; max-height: calc(100% - ${posPainel.y}px - 12px)` : ''}>
    <!-- o painel cobre parte da imagem: dá para arrastá-lo pelo título -->
    <div class="topo" role="presentation" title="Arraste para mover o painel" onpointerdown={arrastarPainel}>
      <strong>Separar camada</strong>
      <button class="x" title="Terminar (Esc)" aria-label="Terminar o recorte" onclick={onfechar}><X size={16} /></button>
    </div>
    <div class="linha" role="radiogroup" aria-label="Ferramenta">
      <button class="fer" role="radio" aria-checked={ferramenta === 'varinha'} class:ativo={ferramenta === 'varinha'} title="Varinha mágica (W): clique numa área; ela vai até onde a cor muda" onclick={() => { confirmarPend(); ferramenta = 'varinha'; }}><WandSparkles size={16} /> Varinha</button>
      <button class="fer" role="radio" aria-checked={ferramenta === 'pincel'} class:ativo={ferramenta === 'pincel'} title="Pincel (B): pinte para somar ou subtrair" onclick={() => { confirmarPend(); ferramenta = 'pincel'; }}><Brush size={16} /> Pincel</button>
      <button class="fer" role="radio" aria-checked={ferramenta === 'laco'} class:ativo={ferramenta === 'laco'} title="Laço poligonal (L): clique nos cantos; Enter ou duplo clique fecha" onclick={() => { confirmarPend(); ferramenta = 'laco'; }}><Lasso size={16} /> Laço</button>
    </div>
    <div class="linha" role="radiogroup" aria-label="Modo da seleção">
      <label class="op"><input type="radio" name="modo-sel" value="somar" bind:group={modo} /> Somar</label>
      <label class="op"><input type="radio" name="modo-sel" value="subtrair" bind:group={modo} /> Subtrair</label>
      <span class="dica">(Alt inverte)</span>
    </div>
    {#if ferramenta === 'varinha'}
      <label class="ctl">Tolerância de cor <output>{tolerancia}</output><input type="range" min="0" max="100" bind:value={tolerancia} aria-label="Tolerância de cor da varinha" /></label>
      <label class="ctl">Respeitar bordas <output>{bordas}</output><input type="range" min="0" max="100" bind:value={bordas} aria-label="Quanto as bordas seguram a varinha" /></label>
      <label class="ctl">Suavizar a borda <output>{suavizacao}</output><input type="range" min="0" max="10" bind:value={suavizacao} aria-label="Suavização da borda da seleção" /></label>
    {:else if ferramenta === 'pincel'}
      <label class="ctl">Tamanho do pincel <output>{raioPincel}</output><input type="range" min="2" max="80" bind:value={raioPincel} aria-label="Tamanho do pincel" /></label>
    {:else}
      <p class="dica">Clique nos cantos da peça. Clique no primeiro ponto, dê duplo clique ou aperte Enter para fechar. Esc cancela o laço.</p>
    {/if}
    <div class="linha">
      <button class="sec" onclick={desfazer} title="Desfazer o último passo (Ctrl+Z)"><Undo2 size={14} /> Desfazer</button>
      <button class="sec" onclick={suavizarTudo} title="Fecha frestas e arredonda a borda de toda a seleção"><Sparkles size={14} /> Suavizar tudo</button>
      <button class="sec" onclick={limpar} title="Limpar a seleção"><Trash2 size={14} /> Limpar</button>
    </div>
    <div class="destino">
      <label>Nome <input type="text" maxlength="60" bind:value={nome} placeholder={`Peça ${feitas + 1}`} aria-label="Nome da peça" /></label>
      <label>Grupo <input type="text" maxlength="40" bind:value={grupo} placeholder="Ponte, Telhado..." list="grupos-sep" aria-label="Grupo da peça" /></label>
      <datalist id="grupos-sep">{#each grupos as g (g)}<option value={g}></option>{/each}</datalist>
      <label>Camada de destino
        <select bind:value={camada} aria-label="Camada de destino da peça">
          <option value="frente">Frente (por cima dos tokens)</option>
          <option value="tokens">Tokens (na pilha dos tokens)</option>
          <option value="mestre">Mestre (só você vê)</option>
        </select>
      </label>
    </div>
    <button class="recortar" disabled={ocupado || selecionados < 4} onclick={recortar}><Scissors size={15} /> {ocupado ? 'Recortando...' : 'Recortar e mandar para a camada'}</button>
    <p class="status" role="status">
      {selecionados > 0 ? `${selecionados.toLocaleString('pt-BR')} px selecionados` : 'Nada selecionado'}{pendAtivo ? ' (prévia: clique em outro lugar ou Enter para manter)' : ''} · {feitas} {feitas === 1 ? 'peça recortada' : 'peças recortadas'}
    </p>
    {#if erro}<p class="erro" role="alert">{erro}</p>{/if}
    <p class="dica">Roda do mouse = zoom. Botão do meio, botão direito ou Espaço + arrastar = mover a imagem. O fundo original não muda; a azul fica o que já foi recortado.</p>
  </div>
</div>

<style>
  .separar { position: absolute; inset: 0; z-index: 9; background: #1b1b1b; touch-action: none; overflow: hidden; }
  canvas { display: block; touch-action: none; }
  .flutua { position: absolute; z-index: 2; background: color-mix(in srgb, var(--painel) 97%, transparent); border: 1px solid var(--borda); border-radius: var(--raio); box-shadow: 0 4px 16px rgba(0, 0, 0, 0.45); }
  .painel { left: 12px; top: 12px; width: 280px; max-height: calc(100% - 24px); overflow-y: auto; box-sizing: border-box; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; font-size: 12.5px; color: var(--texto); }
  .topo { display: flex; align-items: center; justify-content: space-between; cursor: move; user-select: none; }
  .topo strong { font-family: var(--serif); font-weight: 500; font-size: 15px; }
  .x { display: grid; place-items: center; width: 26px; height: 26px; border: 0; border-radius: var(--raio-p); background: none; color: var(--muted); cursor: pointer; padding: 0; }
  .x:hover { background: var(--hover); color: var(--texto-forte); }
  .linha { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
  .fer, .sec { display: inline-flex; align-items: center; gap: 5px; padding: 5px 9px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--texto); font-size: 12px; cursor: pointer; }
  .fer:hover, .sec:hover { background: var(--hover); }
  .fer.ativo { background: var(--sage); border-color: var(--sage); color: var(--sobre-sage); font-weight: 600; }
  .op { display: inline-flex; align-items: center; gap: 4px; cursor: pointer; }
  .ctl { display: grid; grid-template-columns: 1fr auto; gap: 2px 8px; color: var(--muted); font-size: 11.5px; }
  .ctl input { grid-column: 1 / -1; width: 100%; }
  .ctl output { color: var(--texto); font-variant-numeric: tabular-nums; }
  .destino { display: flex; flex-direction: column; gap: 5px; }
  .destino label { display: flex; flex-direction: column; gap: 2px; color: var(--muted); font-size: 11.5px; }
  .destino input, .destino select { min-width: 0; padding: 5px 7px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 12.5px; }
  .recortar { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 8px 10px; border: 1px solid var(--sage); border-radius: var(--raio); background: var(--sage); color: var(--sobre-sage); font-weight: 600; font-size: 13px; cursor: pointer; }
  .recortar:disabled { opacity: 0.45; cursor: not-allowed; }
  .status { margin: 0; color: var(--texto); font-size: 11.5px; }
  .erro { margin: 0; color: var(--perigo, #e07070); font-size: 12px; }
  .dica { margin: 0; color: var(--muted); font-size: 11.5px; line-height: 1.45; }
</style>
