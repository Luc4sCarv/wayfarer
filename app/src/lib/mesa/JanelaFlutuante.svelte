<script lang="ts">
  // Janela flutuante sobre o mapa (Combate, Chat flutuante): arrasta pelo título, redimensiona pelo canto, fecha no ×.
  // Posição e tamanho ficam guardados por usuário (janelasMesa.ts). Fica sempre dentro da área da mesa.
  import type { Snippet } from 'svelte';
  import { Minus, X } from 'lucide-svelte';
  import { janelasAbertas } from './janelasAbertas.svelte';
  import { carregarJanela, limitarJanela, salvarJanela, type RetJanela } from './janelasMesa';

  let { id, titulo, usuario, areaL, areaA, largPadrao = 320, altPadrao = 380, canto = 'direita', yPadrao = 12, redimensionavel = true, z, esmaecida = false, onminimizar, onuso, onfechar, children }: {
    id: string;
    titulo: string;
    usuario: string;
    /** tamanho da área da mesa (mapa), em px */
    areaL: number;
    areaA: number;
    largPadrao?: number;
    altPadrao?: number;
    /** onde nasce na primeira vez */
    canto?: 'direita' | 'esquerda';
    /** altura em que nasce na primeira vez */
    yPadrao?: number;
    redimensionavel?: boolean;
    /** ordem entre janelas do mesmo grupo (a maior fica na frente) */
    z?: number;
    /** Y8b: janela transparente (sem uso); volta ao normal quando o mouse entra */
    esmaecida?: boolean;
    /** Y8b: mostra o botão minimizar */
    onminimizar?: () => void;
    /** Y8b: avisa o uso (mouse dentro/fora, clique, tecla, rolagem, foco) */
    onuso?: (tipo: "dentro" | "fora" | "uso") => void;
    onfechar: () => void;
    children: Snippet;
  } = $props();

  // svelte-ignore state_referenced_locally
  let guardada = $state<RetJanela | null>(carregarJanela(usuario, id));
  const inicial = $derived<RetJanela>(
    guardada ?? { l: largPadrao, a: altPadrao, x: canto === 'direita' ? areaL - largPadrao - 12 : 12, y: yPadrao },
  );
  const r = $derived(limitarJanela(inicial, areaL, areaA));
  // o submenu do token desvia das janelas abertas
  $effect(() => {
    const chave = id;
    janelasAbertas.set(chave, { x0: r.x, y0: r.y, x1: r.x + r.l, y1: r.y + r.a });
    return () => void janelasAbertas.delete(chave);
  });

  function arrastar(e: PointerEvent) {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    const alvo = e.currentTarget as HTMLElement;
    alvo.setPointerCapture(e.pointerId);
    const dx = e.clientX - r.x;
    const dy = e.clientY - r.y;
    const base = r;
    let ultima = base;
    const mexer = (ev: PointerEvent) => {
      ultima = limitarJanela({ ...base, x: ev.clientX - dx, y: ev.clientY - dy }, areaL, areaA);
      guardada = ultima;
    };
    const soltar = () => {
      alvo.removeEventListener('pointermove', mexer);
      alvo.removeEventListener('pointerup', soltar);
      alvo.removeEventListener('pointercancel', soltar);
      salvarJanela(usuario, id, ultima);
    };
    alvo.addEventListener('pointermove', mexer);
    alvo.addEventListener('pointerup', soltar);
    alvo.addEventListener('pointercancel', soltar);
  }

  function redimensionar(e: PointerEvent) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const alvo = e.currentTarget as HTMLElement;
    alvo.setPointerCapture(e.pointerId);
    const x0 = e.clientX;
    const y0 = e.clientY;
    const base = r;
    let ultima = base;
    const mexer = (ev: PointerEvent) => {
      ultima = limitarJanela({ ...base, l: base.l + ev.clientX - x0, a: base.a + ev.clientY - y0 }, areaL, areaA);
      guardada = ultima;
    };
    const soltar = () => {
      alvo.removeEventListener('pointermove', mexer);
      alvo.removeEventListener('pointerup', soltar);
      alvo.removeEventListener('pointercancel', soltar);
      salvarJanela(usuario, id, ultima);
    };
    alvo.addEventListener('pointermove', mexer);
    alvo.addEventListener('pointerup', soltar);
    alvo.addEventListener('pointercancel', soltar);
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_to_interactive_role -->
<section class="janela flutua" class:esmaecida data-janela={id} role="dialog" aria-label={titulo}
  onpointerenter={() => onuso?.("dentro")} onpointerleave={() => onuso?.("fora")} onpointerdown={() => onuso?.("uso")} onkeydown={() => onuso?.("uso")} onwheel={() => onuso?.("uso")} onfocusin={() => onuso?.("dentro")} onfocusout={() => onuso?.("fora")}
  style="left:{r.x}px; top:{r.y}px; width:{r.l}px; height:{r.a}px{z === undefined ? '' : `; z-index:${z}`}">
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <header onpointerdown={arrastar} title="Arraste para mover">
    <h3>{titulo}</h3>
    <div class="acoes">
      {#if onminimizar}<button class="x" title="Minimizar (vira um ícone na barra superior)" aria-label="Minimizar {titulo}" onclick={onminimizar}><Minus size={16} /></button>{/if}
    <button class="x" title="Fechar" aria-label="Fechar {titulo}" onclick={onfechar}><X size={16} /></button>
    </div>
  </header>
  <div class="corpo">{@render children()}</div>
  {#if redimensionavel}
    <div class="canto" role="separator" aria-label="Redimensionar {titulo}" title="Arraste para redimensionar" onpointerdown={redimensionar}></div>
  {/if}
</section>

<style>
  .janela { position: absolute; z-index: 4; border: 1px solid var(--borda); border-radius: var(--raio); cursor: default; display: flex; flex-direction: column; box-sizing: border-box; overflow: hidden; background: var(--painel); box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5); }
  header { display: flex; align-items: center; justify-content: space-between; flex: none; padding: 6px 6px 6px 14px; border-bottom: 1px solid var(--borda); cursor: move; touch-action: none; user-select: none; }
  .acoes { display: flex; gap: 2px; }
  .janela.esmaecida { opacity: 0.35; }
  .janela { transition: opacity 0.25s; }
  h3 { margin: 0; font-family: var(--serif); font-weight: 500; font-size: 15px; }
  .x { display: grid; place-items: center; width: 26px; height: 26px; border: 0; border-radius: var(--raio-p); background: none; color: var(--muted); cursor: pointer; padding: 0; }
  .x:hover { background: var(--hover); color: var(--texto-forte); }
  .corpo { flex: 1; min-height: 0; overflow: hidden; background: var(--painel-2); }
  .canto { position: absolute; right: 0; bottom: 0; width: 16px; height: 16px; cursor: nwse-resize; touch-action: none; background: linear-gradient(135deg, transparent 55%, var(--borda-forte) 55%, var(--borda-forte) 62%, transparent 62%, transparent 75%, var(--borda-forte) 75%, var(--borda-forte) 82%, transparent 82%); }
</style>
