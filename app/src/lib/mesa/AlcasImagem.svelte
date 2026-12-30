<script lang="ts">
  // Alças da imagem selecionada (só o mestre, uma imagem por vez): os quatro cantos mudam o tamanho (mantém a proporção;
  // Shift deixa livre) e a de cima gira (Shift = de 15 em 15 graus). Esc cancela o arrasto. A conta está em imagens.ts.
  // São botões com a classe "flutua": os ouvintes do mapa (seleção, tokens, luz, névoa, mover o mapa) deixam o clique passar.
  import { onDestroy } from 'svelte';
  import { CANTOS, cantoNoMundo, giroPara, paraMundo, redimensionar, type Canto } from './imagens';
  import type { Pt } from './geometria';
  import type { VistaMapa } from './mapa';
  import type { Recorte } from './recortes';

  let { mapaEl, vista, imagem, onprevia, onfim }: {
    mapaEl: HTMLElement | undefined;
    vista: VistaMapa;
    /** a imagem como está agora na tela (já com a prévia do arrasto) */
    imagem: Recorte;
    onprevia: (r: Recorte | null) => void;
    onfim: (r: Recorte, o: 'tamanho' | 'giro') => void;
  } = $props();

  const NOME: Record<Canto, string> = { no: 'superior esquerdo', ne: 'superior direito', se: 'inferior direito', so: 'inferior esquerdo' };
  /** distância da alça de girar acima da imagem, em px da tela */
  const HASTE = 28;

  const tela = (p: Pt) => ({ x: p.x * vista.zoom + vista.x, y: p.y * vista.zoom + vista.y });
  const cantos = $derived(CANTOS.map((c) => ({ c, ...tela(cantoNoMundo(imagem, c)) })));
  const topo = $derived(tela(paraMundo(imagem, 0, -imagem.altura / 2)));
  const giro = $derived(tela(paraMundo(imagem, 0, -imagem.altura / 2 - HASTE / vista.zoom)));

  const mundo = (e: PointerEvent): Pt => {
    const r = mapaEl!.getBoundingClientRect();
    return { x: (e.clientX - r.left - vista.x) / vista.zoom, y: (e.clientY - r.top - vista.y) / vista.zoom };
  };

  let soltarOuvintes: (() => void) | null = null;
  function apertar(e: PointerEvent, alca: Canto | 'giro') {
    if (e.button !== 0 || !mapaEl) return;
    e.preventDefault();
    e.stopPropagation();
    soltarOuvintes?.();
    const antes = imagem;
    let agora = antes;
    const mexer = (ev: PointerEvent) => {
      const p = mundo(ev);
      agora = alca === 'giro' ? { ...antes, rot: giroPara(antes, p, ev.shiftKey) } : { ...antes, ...redimensionar(antes, alca, p, ev.shiftKey) };
      onprevia(agora);
    };
    const fim = (ev: PointerEvent) => {
      const mudou = agora !== antes;
      largar();
      if (mudou && ev.type === 'pointerup') onfim(agora, alca === 'giro' ? 'giro' : 'tamanho');
    };
    const tecla = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') largar();
    };
    const largar = () => {
      window.removeEventListener('pointermove', mexer);
      window.removeEventListener('pointerup', fim);
      window.removeEventListener('pointercancel', fim);
      window.removeEventListener('keydown', tecla, true);
      soltarOuvintes = null;
      onprevia(null);
    };
    soltarOuvintes = largar;
    window.addEventListener('pointermove', mexer);
    window.addEventListener('pointerup', fim);
    window.addEventListener('pointercancel', fim);
    window.addEventListener('keydown', tecla, true);
  }
  onDestroy(() => soltarOuvintes?.());
</script>

<div class="alcas flutua">
  <svg aria-hidden="true">
    <polygon points={cantos.map((c) => `${c.x},${c.y}`).join(' ')} />
    <line x1={topo.x} y1={topo.y} x2={giro.x} y2={giro.y} />
  </svg>
  {#each cantos as c (c.c)}
    <button type="button" class="canto {c.c}" style="left:{c.x}px; top:{c.y}px" data-canto={c.c} aria-label={`Mudar o tamanho (canto ${NOME[c.c]})`} title="Arraste para mudar o tamanho (Shift: sem manter a proporção)" onpointerdown={(e) => apertar(e, c.c)}></button>
  {/each}
  <button type="button" class="giro" style="left:{giro.x}px; top:{giro.y}px" aria-label="Girar a imagem" title="Arraste para girar (Shift: de 15 em 15 graus)" onpointerdown={(e) => apertar(e, 'giro')}></button>
</div>

<style>
  .alcas { position: absolute; inset: 0; overflow: hidden; pointer-events: none; z-index: 1; }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  polygon { fill: none; stroke: var(--sage); stroke-width: 1.5; }
  line { stroke: var(--sage); stroke-width: 1.5; }
  button { position: absolute; width: 14px; height: 14px; margin: -7px 0 0 -7px; padding: 0; box-sizing: border-box; border: 2px solid var(--sage); border-radius: 3px; background: var(--painel); pointer-events: auto; touch-action: none; }
  .no, .se { cursor: nwse-resize; }
  .ne, .so { cursor: nesw-resize; }
  .giro { border-radius: 50%; cursor: grab; }
  button:hover, button:focus-visible { background: var(--sage); }
</style>
