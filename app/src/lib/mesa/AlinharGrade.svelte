<script lang="ts">
  // Alinhar o mapa à grade em 3 passos, como no Roll20:
  //   1. Âncora: lupa com mira; põe a interseção sobre um canto de célula do desenho do mapa.
  //   2. Escala: amostra 3x3 redimensionável para casar com a grade do desenho.
  //   3. Ajuste fino: a grade inteira sobreposta; arrastar linha/interseção, X/Y +/-, Reset.
  // O resultado (escala e posição da imagem) só é aplicado ao concluir; o passo 3 mostra a prévia ao vivo.
  import { movel } from '../ui/mover';
  import { onMount } from 'svelte';
  import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from 'lucide-svelte';
  import {
    AMOSTRA, ajustarCelula, celulaDaEscala, celulaPorArrasto, deslocar, eixoAgarrado, escalaDaCelula, fmt2, imagemParaMundo, mundoParaImagem,
    moverAncora, passoDe, reiniciarAjuste, resultadoAlinhamento, type EixoArrasto, type Imagem, type Resultado,
  } from './alinhar';
  import { segmentosGrade } from './geometria';
  import type { Fundo } from './paginas';
  import type { VistaMapa } from './mapa';

  let { fundo, grade, img, vista, largura, altura, onprevia, oncancelar, onconcluir }: {
    fundo: Fundo;
    /** a grade da página (a imagem é alinhada à grade quadrada de `tam`, com este deslocamento) */
    grade: { tam: number; dx: number; dy: number };
    img: HTMLImageElement;
    vista: VistaMapa;
    largura: number;
    altura: number;
    /** prévia da imagem no passo 3 (null = sem prévia) */
    onprevia: (r: Resultado | null) => void;
    oncancelar: () => void;
    onconcluir: (r: Resultado) => void;
  } = $props();

  const LUPA = 210;
  const AUMENTO = 3;
  const imInicial = (): Imagem => ({ x: fundo.x, y: fundo.y, escala: fundo.escala, largura: fundo.largura, altura: fundo.altura });
  // svelte-ignore state_referenced_locally
  const im0 = imInicial();

  let passo = $state<1 | 2 | 3>(1);
  let cor = $state('#d83fb2');
  // ponto-âncora em px da imagem: começa no centro do que está na tela (ou no centro da imagem)
  // svelte-ignore state_referenced_locally
  let ancora = $state(inicialAncora());
  // célula do desenho em px da imagem (a amostra 3x3 tem 3x isso)
  // svelte-ignore state_referenced_locally
  let celulaImg = $state(celulaDaEscala(im0.escala, grade.tam));
  let res = $state<Resultado>({ x: im0.x, y: im0.y, escala: im0.escala });
  let base = $state<Resultado>({ x: im0.x, y: im0.y, escala: im0.escala });
  let overlay: HTMLCanvasElement | undefined = $state();
  let lupa: HTMLCanvasElement | undefined = $state();
  let cursor = $state('default');

  function inicialAncora() {
    const w = { x: (largura / 2 - vista.x) / vista.zoom, y: (altura / 2 - vista.y) / vista.zoom };
    const p = mundoParaImagem(im0, w);
    const dentro = p.x >= 0 && p.y >= 0 && p.x <= im0.largura && p.y <= im0.altura;
    return dentro ? { x: Math.round(p.x), y: Math.round(p.y) } : { x: Math.round(im0.largura / 2), y: Math.round(im0.altura / 2) };
  }

  const aMundo = $derived(imagemParaMundo(im0, ancora));
  const aTela = $derived({ x: vista.x + aMundo.x * vista.zoom, y: vista.y + aMundo.y * vista.zoom });
  const escalaPct = $derived(escalaDaCelula(celulaImg, grade.tam) * 100);

  // ---------- navegação entre passos ----------
  function irPara(p: 1 | 2 | 3) {
    if (p === 3) {
      base = resultadoAlinhamento(im0, ancora, celulaImg, grade);
      res = { ...base };
      onprevia(res);
    } else {
      onprevia(null);
    }
    passo = p;
  }
  const voltar = () => irPara((passo - 1) as 1 | 2);
  const proximo = () => irPara((passo + 1) as 2 | 3);
  const concluir = () => onconcluir({ ...res });
  const cancelar = () => {
    onprevia(null);
    oncancelar();
  };

  // ---------- teclado ----------
  function tecla(e: KeyboardEvent) {
    const alvo = e.target as HTMLElement | null;
    if (alvo && /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName) && (alvo as HTMLInputElement).type !== 'color') return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      cancelar();
      return;
    }
    const setas: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const s = setas[e.key];
    if (!s) return;
    e.preventDefault();
    if (passo === 1) ancora = moverAncora(im0, ancora, s[0], s[1], e.shiftKey);
    else if (passo === 2) {
      if (s[1] !== 0) celulaImg = ajustarCelula(celulaImg, s[1] < 0 ? 1 : -1, e.shiftKey);
    } else mexer(s[0] * passoDe(e.shiftKey), s[1] * passoDe(e.shiftKey));
  }
  onMount(() => {
    window.addEventListener('keydown', tecla, true);
    return () => window.removeEventListener('keydown', tecla, true);
  });

  function mexer(dx: number, dy: number) {
    res = deslocar(res, dx, dy);
    onprevia(res);
  }

  // ---------- ponteiro ----------
  const mundoDe = (e: { clientX: number; clientY: number }) => {
    const r = overlay!.getBoundingClientRect();
    return { x: (e.clientX - r.left - vista.x) / vista.zoom, y: (e.clientY - r.top - vista.y) / vista.zoom };
  };
  const alcaMundo = $derived({
    x: aMundo.x + AMOSTRA * celulaImg * im0.escala,
    y: aMundo.y + AMOSTRA * celulaImg * im0.escala,
  });

  function descer(e: PointerEvent) {
    if (e.button !== 0) return;
    const p = mundoDe(e);
    const el = e.currentTarget as HTMLElement;
    if (passo === 2) {
      const dist = Math.hypot((p.x - alcaMundo.x) * vista.zoom, (p.y - alcaMundo.y) * vista.zoom);
      if (dist > 16) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      const mover = (ev: PointerEvent) => (celulaImg = celulaPorArrasto(aMundo, mundoDe(ev), im0.escala));
      arrastarCom(el, mover);
    } else if (passo === 3) {
      const eixo = eixoAgarrado(p, grade, 9 / vista.zoom);
      if (!eixo) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      let ult = p;
      const mover = (ev: PointerEvent) => {
        const q = mundoDe(ev);
        mexer(eixo === 'y' ? 0 : q.x - ult.x, eixo === 'x' ? 0 : q.y - ult.y);
        ult = q;
      };
      arrastarCom(el, mover);
    }
  }
  function arrastarCom(el: HTMLElement, mover: (e: PointerEvent) => void) {
    const fim = () => {
      el.removeEventListener('pointermove', mover);
      el.removeEventListener('pointerup', fim);
      el.removeEventListener('pointercancel', fim);
    };
    el.addEventListener('pointermove', mover);
    el.addEventListener('pointerup', fim);
    el.addEventListener('pointercancel', fim);
  }
  function passarMouse(e: PointerEvent) {
    if (e.buttons) return;
    const p = mundoDe(e);
    let c = 'default';
    if (passo === 2) c = Math.hypot((p.x - alcaMundo.x) * vista.zoom, (p.y - alcaMundo.y) * vista.zoom) <= 16 ? 'nwse-resize' : 'default';
    else if (passo === 3) {
      const eixo: EixoArrasto | null = eixoAgarrado(p, grade, 9 / vista.zoom);
      c = eixo === 'xy' ? 'move' : eixo === 'x' ? 'ew-resize' : eixo === 'y' ? 'ns-resize' : 'default';
    }
    cursor = c;
  }
  // arrastar a lupa (passo 1)
  function descerLupa(e: PointerEvent) {
    if (e.button !== 0) return;
    e.preventDefault();
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    let ux = e.clientX;
    let uy = e.clientY;
    const k = vista.zoom * im0.escala;
    arrastarCom(el, (ev) => {
      ancora = moverAncora(im0, ancora, (ev.clientX - ux) / k, (ev.clientY - uy) / k);
      ux = ev.clientX;
      uy = ev.clientY;
    });
  }

  // ---------- desenho ----------
  let quadro = 0;
  function desenharOverlay() {
    quadro = 0;
    const c = overlay;
    if (!c || largura <= 0 || altura <= 0) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== Math.round(largura * dpr)) c.width = Math.round(largura * dpr);
    if (c.height !== Math.round(altura * dpr)) c.height = Math.round(altura * dpr);
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, largura, altura);
    const z = vista.zoom;
    ctx.save();
    ctx.translate(vista.x, vista.y);
    ctx.scale(z, z);
    ctx.strokeStyle = cor;
    ctx.fillStyle = cor;
    ctx.lineWidth = 1.5 / z;
    if (passo === 2) {
      const cel = celulaImg * im0.escala;
      // pontos da malha do desenho em toda a tela (ajuda a ver se a escala casa longe da âncora)
      const k0x = Math.ceil((-vista.x / z - aMundo.x) / cel);
      const k1x = Math.floor(((largura - vista.x) / z - aMundo.x) / cel);
      const k0y = Math.ceil((-vista.y / z - aMundo.y) / cel);
      const k1y = Math.floor(((altura - vista.y) / z - aMundo.y) / cel);
      if ((k1x - k0x + 1) * (k1y - k0y + 1) <= 9000) {
        ctx.globalAlpha = 0.55;
        const r = 2 / z;
        for (let i = k0x; i <= k1x; i++) for (let j = k0y; j <= k1y; j++) ctx.fillRect(aMundo.x + i * cel - r, aMundo.y + j * cel - r, 2 * r, 2 * r);
        ctx.globalAlpha = 1;
      }
      // amostra 3x3
      ctx.globalAlpha = 0.28;
      ctx.fillRect(aMundo.x, aMundo.y, AMOSTRA * cel, AMOSTRA * cel);
      ctx.globalAlpha = 1;
      ctx.beginPath();
      for (let i = 0; i <= AMOSTRA; i++) {
        ctx.moveTo(aMundo.x + i * cel, aMundo.y);
        ctx.lineTo(aMundo.x + i * cel, aMundo.y + AMOSTRA * cel);
        ctx.moveTo(aMundo.x, aMundo.y + i * cel);
        ctx.lineTo(aMundo.x + AMOSTRA * cel, aMundo.y + i * cel);
      }
      ctx.stroke();
      // alça
      ctx.beginPath();
      ctx.arc(alcaMundo.x, alcaMundo.y, 8 / z, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = cor;
      ctx.stroke();
    } else if (passo === 3) {
      const area = { x0: -vista.x / z, y0: -vista.y / z, x1: (largura - vista.x) / z, y1: (altura - vista.y) / z };
      const seg = segmentosGrade('quadrado', grade.tam, grade.dx, grade.dy, area, 8000);
      if (seg) {
        ctx.beginPath();
        for (let i = 0; i < seg.length; i += 4) {
          ctx.moveTo(seg[i], seg[i + 1]);
          ctx.lineTo(seg[i + 2], seg[i + 3]);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  function desenharLupa() {
    const c = lupa;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== LUPA * dpr) {
      c.width = LUPA * dpr;
      c.height = LUPA * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, LUPA, LUPA);
    // região da imagem que cabe na lupa com aumento: a tela mostra 1 px de imagem como (zoom*escala) px; a lupa, AUMENTO vezes isso
    const lado = LUPA / (vista.zoom * im0.escala * AUMENTO);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, ancora.x - lado / 2, ancora.y - lado / 2, lado, lado, 0, 0, LUPA, LUPA);
    ctx.strokeStyle = cor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(LUPA / 2, 0);
    ctx.lineTo(LUPA / 2, LUPA);
    ctx.moveTo(0, LUPA / 2);
    ctx.lineTo(LUPA, LUPA / 2);
    ctx.stroke();
  }
  $effect(() => {
    void [passo, cor, celulaImg, ancora.x, ancora.y, res.x, res.y, res.escala, vista.x, vista.y, vista.zoom, largura, altura];
    if (!quadro) quadro = requestAnimationFrame(() => { desenharOverlay(); if (passo === 1) desenharLupa(); });
  });
  $effect(() => () => {
    if (quadro) cancelAnimationFrame(quadro);
  });

  const lupaPos = $derived({
    x: Math.min(Math.max(LUPA / 2 + 22, aTela.x), Math.max(LUPA / 2 + 22, largura - LUPA / 2 - 22)),
    y: Math.min(Math.max(LUPA / 2 + 22, aTela.y), Math.max(LUPA / 2 + 22, altura - LUPA / 2 - 22)),
  });
  const titulos = ['Marque um canto', 'Ajuste o tamanho', 'Confira'];
  const instrucoes = [
    'Arraste a lupa redonda até a cruz ficar em cima de um canto de um quadrado desenhado no seu mapa.',
    'Puxe a bolinha branca até os 9 quadrados coloridos cobrirem exatamente 9 quadrados do desenho (3 de lado).',
    'A grade inteira está sobre o mapa. Olhe longe do canto marcado: se as linhas não baterem, arraste uma delas. Depois clique em Concluir.',
  ];
</script>

<canvas class="sobre" bind:this={overlay} style="width:{largura}px; height:{altura}px; cursor:{cursor}" onpointerdown={descer} onpointermove={passarMouse} aria-label="Sobreposição do alinhamento"></canvas>

{#if passo === 1}
  <div class="lupa" style="left:{lupaPos.x}px; top:{lupaPos.y}px; width:{LUPA}px; height:{LUPA}px">
    <canvas bind:this={lupa} style="width:{LUPA}px; height:{LUPA}px" onpointerdown={descerLupa} aria-label="Lupa com mira (arraste para mover)"></canvas>
    <button class="seta esq" aria-label="Mover a âncora para a esquerda" title="Esquerda (Shift: 10 px)" onclick={(e) => (ancora = moverAncora(im0, ancora, -1, 0, e.shiftKey))}><ArrowLeft size={14} /></button>
    <button class="seta dir" aria-label="Mover a âncora para a direita" title="Direita (Shift: 10 px)" onclick={(e) => (ancora = moverAncora(im0, ancora, 1, 0, e.shiftKey))}><ArrowRight size={14} /></button>
    <button class="seta cima" aria-label="Mover a âncora para cima" title="Cima (Shift: 10 px)" onclick={(e) => (ancora = moverAncora(im0, ancora, 0, -1, e.shiftKey))}><ArrowUp size={14} /></button>
    <button class="seta baixo" aria-label="Mover a âncora para baixo" title="Baixo (Shift: 10 px)" onclick={(e) => (ancora = moverAncora(im0, ancora, 0, 1, e.shiftKey))}><ArrowDown size={14} /></button>
  </div>
{/if}

<div class="passo flutua" role="group" aria-label={`Passo ${passo} de 3`} use:movel={{ id: 'alinhar' }}>
  <ol class="trilha">
    {#each titulos as t, i (t)}
      <li class:atual={passo === i + 1} class:feito={passo > i + 1} aria-current={passo === i + 1 ? 'step' : undefined}><b>{i + 1}</b> {t}</li>
    {/each}
  </ol>
  <div class="topo">
    <svg class="desenho" viewBox="0 0 48 48" width="56" height="56" aria-hidden="true">
      {#if passo === 1}
        <path class="mapa" d="M4 16h40M4 32h40M16 4v40M32 4v40" />
        <circle cx="16" cy="16" r="9" /><path d="M16 5v22M5 16h22" />
      {:else if passo === 2}
        <path class="mapa" d="M6 6h36v36H6zM6 18h36M6 30h36M18 6v36M30 6v36" />
        <path d="M6 6h36v36H6z" /><circle class="cheio" cx="42" cy="42" r="4.5" />
      {:else}
        <path class="mapa" d="M2 12h44M2 24h44M2 36h44M12 2v44M24 2v44M36 2v44" />
        <path d="m14 26 7 7 14-16" />
      {/if}
    </svg>
    <div class="texto">
      <strong>Passo {passo} de 3: {titulos[passo - 1]}</strong>
      <span>{instrucoes[passo - 1]}</span>
      <small>
        {#if passo === 1}As setas do teclado movem 1 px (com Shift, 10).
        {:else if passo === 2}Tamanho da imagem: {fmt2(escalaPct)}%. Setas ↑ ↓ ajustam (com Shift, 10×).
        {:else}Setas do teclado movem a imagem 1 px (com Shift, 10). <button class="reset" onclick={() => { res = reiniciarAjuste(base); onprevia(res); }}>Voltar ao calculado</button>{/if}
      </small>
    </div>
  </div>
  <div class="rodape">
    <label class="cor">Cor das linhas <input type="color" bind:value={cor} aria-label="Cor da sobreposição" /></label>
    {#if passo === 3}
      <div class="xy" role="group" aria-label="Ajuste por botões">
        <button aria-label="Mover a imagem 1 px para a esquerda" title="Esquerda (Shift: 10)" onclick={(e) => mexer(-passoDe(e.shiftKey), 0)}><ArrowLeft size={14} /></button>
        <button aria-label="Mover a imagem 1 px para cima" title="Cima (Shift: 10)" onclick={(e) => mexer(0, -passoDe(e.shiftKey))}><ArrowUp size={14} /></button>
        <button aria-label="Mover a imagem 1 px para baixo" title="Baixo (Shift: 10)" onclick={(e) => mexer(0, passoDe(e.shiftKey))}><ArrowDown size={14} /></button>
        <button aria-label="Mover a imagem 1 px para a direita" title="Direita (Shift: 10)" onclick={(e) => mexer(passoDe(e.shiftKey), 0)}><ArrowRight size={14} /></button>
      </div>
    {/if}
    <span class="espaco"></span>
    <button class="nav" title="Cancelar o alinhamento (Esc)" aria-label="Cancelar o alinhamento" onclick={cancelar}>Cancelar</button>
    {#if passo > 1}<button class="nav" onclick={voltar}>Voltar</button>{/if}
    {#if passo < 3}<button class="nav forte" onclick={proximo}>Próximo →</button>{:else}<button class="nav forte" onclick={concluir}>Concluir</button>{/if}
  </div>
</div>

<style>
  .sobre { position: absolute; inset: 0; z-index: 3; touch-action: none; }
  .flutua { position: absolute; z-index: 5; background: color-mix(in srgb, var(--painel) 96%, transparent); border: 1px solid var(--borda); border-radius: var(--raio); box-shadow: 0 4px 16px rgba(0, 0, 0, 0.45); }
  .lupa { position: absolute; z-index: 4; transform: translate(-50%, -50%); border-radius: var(--raio-circ); border: 2px solid var(--borda-forte); box-shadow: 0 6px 24px rgba(0, 0, 0, 0.55); }
  .lupa canvas { display: block; border-radius: var(--raio-circ); cursor: grab; touch-action: none; }
  .seta { position: absolute; display: grid; place-items: center; width: 24px; height: 24px; padding: 0; border: 0; border-radius: var(--raio-circ); background: #1c1c1c; color: #fff; cursor: pointer; }
  .seta:hover { background: #3a3a3a; }
  .esq { left: -12px; top: calc(50% - 12px); }
  .dir { right: -12px; top: calc(50% - 12px); }
  .cima { top: -12px; left: calc(50% - 12px); }
  .baixo { bottom: -12px; left: calc(50% - 12px); }
  .passo { left: 50%; bottom: 14px; transform: translateX(-50%); width: min(580px, calc(100% - 24px)); padding: 10px 12px; }
  .trilha { display: flex; gap: 6px; margin: 0 0 8px; padding: 0; list-style: none; font-size: 12px; color: var(--muted); }
  .trilha li { flex: 1; display: flex; align-items: center; justify-content: center; gap: 5px; padding: 4px 6px; border-radius: var(--raio-p); background: var(--superf-2); white-space: nowrap; overflow: hidden; }
  .trilha li.atual { background: var(--sage-escuro); color: var(--sage); font-weight: 600; }
  .trilha li.feito { color: var(--texto-2); }
  .topo { display: flex; align-items: center; gap: 12px; }
  .desenho { flex: none; fill: none; stroke: var(--sage); stroke-width: 2.2; stroke-linecap: round; }
  .desenho .mapa { stroke: var(--muted); stroke-width: 1; }
  .desenho .cheio { fill: var(--texto-forte); }
  .texto { flex: 1; display: flex; flex-direction: column; gap: 3px; min-width: 0; }
  .texto strong { font-size: 13.5px; color: var(--sage); }
  .texto span { font-size: 13px; color: var(--texto); line-height: 1.4; }
  .texto small { font-size: 11.5px; color: var(--muted); font-variant-numeric: tabular-nums; }
  .rodape { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--borda); }
  .espaco { flex: 1; }
  .cor { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--texto-2); }
  .cor input { width: 28px; height: 22px; padding: 0; border: 1px solid var(--borda-forte); background: none; cursor: pointer; }
  .xy { display: flex; gap: 3px; }
  .xy button { display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); background: var(--superf-2); color: var(--texto); cursor: pointer; }
  .xy button:hover { background: var(--hover); }
  .nav { height: 32px; padding: 0 14px; border: 1px solid var(--borda-forte); border-radius: var(--raio); background: var(--superf-2); color: var(--texto); font-size: 13px; cursor: pointer; }
  .nav:hover { background: var(--hover); }
  .nav.forte { background: var(--sage); border-color: var(--sage); color: var(--sobre-sage); font-weight: 600; }
  .reset { border: 0; background: none; color: var(--sage); font-size: 11.5px; cursor: pointer; padding: 0 4px; text-decoration: underline; }
</style>
