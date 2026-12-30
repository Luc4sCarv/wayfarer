<script lang="ts">
  // A imagem escolhida no texto: moldura com alças (mover, tamanho, giro). Enquanto se arrasta só a tela muda; ao soltar,
  // o editor guarda (um passo de desfazer).
  import { onMount } from 'svelte';
  import { faixa, type ImagemTexto, type Modo } from './formato';
  import { ehImagem, imagemDe, vestirImagem } from './vestir';

  let { p, corpo, rolagem, arrasto, onmudar, onlugar, ontirar, onsair, ondesfazer }: {
    p: HTMLElement;
    corpo: HTMLElement;
    rolagem: HTMLElement;
    /** o toque que escolheu a imagem já pode arrastar */
    arrasto: PointerEvent | null;
    onmudar: (img: ImagemTexto) => void;
    /** antes de que parágrafo ela passa a ficar */
    onlugar: (antes: Element | null, img: ImagemTexto) => void;
    ontirar: () => void;
    onsair: () => void;
    ondesfazer: (refazer: boolean) => void;
  } = $props();

  let quadro = $state({ x: 0, y: 0, w: 0, h: 0 });
  let destino = $state<{ y: number; x: number; w: number; m: Modo } | null>(null);
  let moldura = $state<HTMLElement>();
  const solta = (m: Modo) => m === 'atras' || m === 'frente';
  function medir() {
    if (!p?.isConnected) return;
    const r = p.firstElementChild!.getBoundingClientRect();
    const b = rolagem.getBoundingClientRect();
    const n = { x: r.x - b.x + rolagem.scrollLeft, y: r.y - b.y + rolagem.scrollTop, w: r.width, h: r.height };
    if (n.x !== quadro.x || n.y !== quadro.y || n.w !== quadro.w || n.h !== quadro.h) quadro = n;
  }

  let soltar: (() => void) | null = null;
  /** segue o ponteiro até soltar; `mexeu` recebe o quanto andou */
  function seguir(ev: PointerEvent, mexeu: (dx: number, dy: number, e: PointerEvent) => void, fim: (andou: boolean) => void) {
    soltar?.();
    // o preventDefault do toque também impede o foco
    moldura?.focus({ preventScroll: true });
    let andou = false;
    const mover = (e: PointerEvent) => {
      if (!andou && Math.hypot(e.clientX - ev.clientX, e.clientY - ev.clientY) < 4) return;
      andou = true;
      mexeu(e.clientX - ev.clientX, e.clientY - ev.clientY, e);
      medir();
    };
    const acabar = (e?: PointerEvent) => {
      removeEventListener('pointermove', mover);
      removeEventListener('pointerup', acabar);
      removeEventListener('pointercancel', cancelar);
      soltar = null;
      fim(!!e && andou);
      medir();
    };
    const cancelar = () => acabar();
    soltar = cancelar;
    addEventListener('pointermove', mover);
    addEventListener('pointerup', acabar);
    addEventListener('pointercancel', cancelar);
  }

  function mover(ev: PointerEvent) {
    if (ev.button !== 0) return;
    ev.preventDefault();
    const img = imagemDe(p);
    const col = p.parentElement === corpo ? colunaDe() : { x: 0, w: 1, k: 1 };
    if (solta(img.m)) {
      let novo = img;
      return seguir(ev, (dx, dy) => {
        novo = { ...img, x: faixa('x', (img.x ?? 0) + (dx / col.w) * 100), y: faixa('y', (img.y ?? 0) + (dy / col.w) * 100) };
        vestirImagem(p, novo);
      }, (andou) => (andou ? onmudar(novo) : vestirImagem(p)));
    }
    let antes: Element | null | undefined;
    let m = img.m;
    const meio0 = p.firstElementChild!.getBoundingClientRect();
    seguir(ev, (dx, dy, e) => {
      p.style.translate = `${dx / col.k}px ${dy / col.k}px`;
      p.style.opacity = '0.55';
      const meio = (meio0.x + meio0.width / 2 + dx - col.x) / col.w;
      m = meio < 0.38 ? 'esq' : meio > 0.62 ? 'dir' : 'meio';
      // o parágrafo de texto mais perto do ponteiro
      let y = 0;
      antes = null;
      const b = rolagem.getBoundingClientRect();
      for (const q of corpo.children) {
        if (ehImagem(q)) continue;
        const r = q.getBoundingClientRect();
        y = r.bottom;
        if (e.clientY < r.top + r.height / 2) {
          antes = q;
          y = r.top;
          break;
        }
      }
      destino = { y: y - b.y + rolagem.scrollTop, x: col.x - b.x + rolagem.scrollLeft, w: col.w, m };
      // perto da borda, a página anda junto
      if (e.clientY < b.top + 40) rolagem.scrollTop -= 14;
      else if (e.clientY > b.bottom - 40) rolagem.scrollTop += 14;
    }, (andou) => {
      destino = null;
      p.style.removeProperty('translate');
      p.style.removeProperty('opacity');
      if (andou && antes !== undefined) onlugar(antes, { ...img, m });
    });
  }
  /** a coluna em que a imagem está, em pontos da tela (a folha de um documento aparece ampliada: `k`) */
  function colunaDe() {
    const c = getComputedStyle(corpo);
    const r = corpo.getBoundingClientRect();
    const k = r.width / corpo.offsetWidth;
    const dentro = corpo.offsetWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight);
    const n = parseInt(c.columnCount) || 1;
    const vao = n > 1 ? parseFloat(c.columnGap) || 0 : 0;
    const w = (dentro - vao * (n - 1)) / n;
    const x0 = r.x + parseFloat(c.paddingLeft) * k;
    const i = Math.min(n - 1, Math.max(0, Math.floor((p.getBoundingClientRect().x + 1 - x0) / ((w + vao) * k))));
    return { x: x0 + i * (w + vao) * k, w: w * k, k };
  }
  function tamanho(ev: PointerEvent, lado: 1 | -1) {
    ev.preventDefault();
    ev.stopPropagation();
    const img = imagemDe(p);
    const col = colunaDe();
    let novo = img;
    seguir(ev, (dx) => {
      novo = { ...img, l: faixa('l', img.l + ((dx * lado * (img.m === 'meio' ? 2 : 1)) / col.w) * 100) };
      vestirImagem(p, novo);
    }, (andou) => (andou ? onmudar(novo) : vestirImagem(p)));
  }
  function girar(ev: PointerEvent) {
    ev.preventDefault();
    ev.stopPropagation();
    const img = imagemDe(p);
    let novo = img;
    seguir(ev, (_dx, _dy, e) => {
      const r = p.firstElementChild!.getBoundingClientRect();
      let g = (Math.atan2(e.clientX - (r.x + r.width / 2), -(e.clientY - (r.y + r.height / 2))) * 180) / Math.PI;
      // perto de reto, fica reto
      const reto = Math.round(g / 45) * 45;
      if (Math.abs(g - reto) < 4) g = reto;
      novo = { ...img, g: faixa('g', g) || undefined };
      vestirImagem(p, novo);
    }, (andou) => (andou ? onmudar(novo) : vestirImagem(p)));
  }

  function tecla(ev: KeyboardEvent) {
    const k = ev.key;
    const passo = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[k];
    if (k === 'Delete' || k === 'Backspace') ontirar();
    else if (k === 'Escape' || k === 'Enter') onsair();
    else if ((ev.ctrlKey || ev.metaKey) && /^[zy]$/i.test(k)) ondesfazer(k.toLowerCase() === 'y' || ev.shiftKey);
    else if (passo) {
      const img = imagemDe(p);
      if (solta(img.m)) onmudar({ ...img, x: faixa('x', (img.x ?? 0) + passo[0]), y: faixa('y', (img.y ?? 0) + passo[1]) });
      else if (passo[0]) onmudar({ ...img, m: passo[0] < 0 ? 'esq' : 'dir' });
      else {
        // sobe ou desce um parágrafo de texto
        let q: Element | null = passo[1] < 0 ? p.previousElementSibling : p.nextElementSibling;
        while (q && ehImagem(q)) q = passo[1] < 0 ? q.previousElementSibling : q.nextElementSibling;
        if (q && (passo[1] < 0 || q.nextElementSibling)) onlugar(passo[1] < 0 ? q : q.nextElementSibling, img);
      }
    } else return;
    ev.preventDefault();
    ev.stopPropagation();
  }

  onMount(() => {
    medir();
    moldura!.focus({ preventScroll: true });
    if (arrasto) mover(arrasto);
    const o = new ResizeObserver(medir);
    o.observe(corpo);
    o.observe(p.firstElementChild!);
    const m = new MutationObserver(medir);
    m.observe(corpo, { childList: true, attributes: true, subtree: true, attributeFilter: ['style'] });
    return () => {
      soltar?.();
      o.disconnect();
      m.disconnect();
    };
  });
</script>

{#if destino}<div class="destino {destino.m}" style="top:{destino.y}px; left:{destino.x}px; width:{destino.w}px"><i></i></div>{/if}
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div class="moldura" bind:this={moldura} role="group" tabindex="0" aria-label="Imagem escolhida: arraste para mover, setas mudam o lugar, Delete tira"
  style="left:{quadro.x}px; top:{quadro.y}px; width:{quadro.w}px; height:{quadro.h}px" onpointerdown={mover} onkeydown={tecla}>
  <span class="alca giro" role="presentation" title="Girar" onpointerdown={girar}></span>
  {#each ['cima', 'baixo'] as v (v)}
    <span class="alca e {v}" role="presentation" title="Tamanho" onpointerdown={(ev) => tamanho(ev, -1)}></span>
    <span class="alca d {v}" role="presentation" title="Tamanho" onpointerdown={(ev) => tamanho(ev, 1)}></span>
  {/each}
</div>

<style>
  .moldura { position: absolute; z-index: 5; box-sizing: border-box; outline: 2px solid var(--sage) !important; outline-offset: 1px; cursor: move; touch-action: none; }
  .alca { position: absolute; width: 14px; height: 14px; box-sizing: border-box; border: 2px solid var(--sage); border-radius: 50%; background: var(--bg); touch-action: none; }
  .giro { left: calc(50% - 7px); top: -26px; cursor: grab; }
  .e { left: -8px; cursor: nesw-resize; }
  .d { right: -8px; cursor: nwse-resize; }
  .cima { top: -8px; }
  .baixo { bottom: -8px; }
  .e.cima { cursor: nwse-resize; }
  .d.cima { cursor: nesw-resize; }
  .destino { position: absolute; z-index: 5; height: 0; pointer-events: none; }
  .destino i { display: block; width: 40%; height: 3px; margin-top: -2px; border-radius: 2px; background: var(--sage); }
  .destino.dir i { margin-left: 60%; }
  .destino.meio i { width: 100%; }
</style>
