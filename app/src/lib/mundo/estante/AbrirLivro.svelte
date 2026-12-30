<script lang="ts">
  // O livro sai da estante, cresce até a metade direita do meio da tela, abre e vira a tela do mundo. Um clique ou uma tecla
  // pula. Só é montado com as animações ligadas (Mundos.svelte).
  import { onMount, tick } from 'svelte';
  import type { LivroDoMundo } from '../modelo';
  import CapaDeLivro from './CapaDeLivro.svelte';
  import { CORES_DE_CAPA } from './capas';

  let { nome, livro, capa, de, carregado, onaberto, onfim }: {
    nome: string;
    livro: LivroDoMundo;
    capa?: string;
    /** onde o livro estava na tela */
    de: { x: number; y: number; width: number; height: number };
    /** o mundo já foi lido do disco */
    carregado: boolean;
    /** o livro está aberto: hora de montar a tela do mundo por baixo */
    onaberto: () => void;
    onfim: () => void;
  } = $props();

  const [vw, vh] = [innerWidth, innerHeight];
  const h = Math.round(Math.min(vh * 0.8, vw * 0.4 * 1.5));
  const w = Math.round((h * 2) / 3);
  const [x, y] = [Math.round(vw / 2), Math.round((vh - h) / 2)];
  let fundo: HTMLDivElement, voo: HTMLDivElement, frente: HTMLDivElement;
  let folhas = $state<HTMLDivElement[]>([]);
  let saindo = $state(false);
  let pular = false;
  let animacoes: Animation[] = [];
  const mover = (el: Element, k: Keyframe[], o: KeyframeAnimationOptions) => {
    const a = el.animate(k, { fill: 'both', easing: 'cubic-bezier(.35,.05,.2,1)', ...o });
    animacoes.push(a);
    if (pular) a.finish();
    return a.finished;
  };
  function pulou() {
    pular = true;
    for (const a of animacoes) a.finish();
  }
  let ficou: (() => void) | undefined;
  $effect(() => { if (carregado) ficou?.(); });

  onMount(() => {
    let vivo = true;
    void (async () => {
      const s = de.width / w;
      void mover(fundo, [{ opacity: 0 }, { opacity: 1 }], { duration: 320 });
      void mover(voo, [{ transform: `translate(${de.x - x}px, ${de.y - y}px) scale(${s})` }, { transform: 'none' }], { duration: 460 });
      const giro = (graus: number) => [{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${graus}deg)` }];
      const abre = [mover(frente, giro(-180), { duration: 620, delay: 380 }), ...folhas.map((f, i) => mover(f, giro(-179 + i), { duration: 520, delay: 600 + i * 90 }))];
      await Promise.all(abre);
      if (!carregado) await new Promise<void>((ok) => (ficou = ok));
      if (!vivo) return;
      onaberto();
      await tick();
      // a tela do mundo já desenhou por baixo do livro: agora ele pode sair sem engasgo
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      if (!vivo) return;
      saindo = true;
      void mover(fundo, [{ opacity: 1 }, { opacity: 0 }], { duration: 340 });
      await mover(voo, [{ transform: 'none', opacity: 1 }, { transform: `scale(${Math.max(vw / (2 * w), vh / h) * 1.05})`, opacity: 0 }], { duration: 360, easing: 'cubic-bezier(.5,0,.8,.6)' });
      if (vivo) onfim();
    })().catch(() => vivo && onfim());
    return () => {
      vivo = false;
      for (const a of animacoes) a.cancel();
    };
  });
</script>

<svelte:window onkeydown={(e) => { if (!saindo && ['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); pulou(); } }} />

<div class="cena" class:saindo onclick={pulou} role="presentation">
  <div class="fundo" bind:this={fundo}></div>
  <div class="voo" bind:this={voo} style="left:{x}px; top:{y}px; width:{w}px; height:{h}px; --couro:{CORES_DE_CAPA[livro.cor]?.couro ?? '#444'}">
    <div class="verso"></div>
    <div class="pagina titulo"><span>{nome}</span><i></i></div>
    {#each [0, 1, 2] as i (i)}<div class="folha" bind:this={folhas[i]}><div class="pagina"></div><div class="pagina costas"></div></div>{/each}
    <div class="folha frente" bind:this={frente}>
      <div class="lado"><CapaDeLivro {nome} {livro} {capa} /></div>
      <div class="lado costas guarda"></div>
    </div>
  </div>
</div>

<style>
  .cena { position: fixed; inset: 0; z-index: 3000; overflow: hidden; perspective: 2200px; perspective-origin: 50% 45%; cursor: pointer; }
  .cena.saindo { pointer-events: none; }
  .fundo { position: absolute; inset: 0; background: color-mix(in srgb, var(--janela) 88%, transparent); }
  .voo { position: absolute; transform-origin: 0 0; transform-style: preserve-3d; will-change: transform; }
  .saindo .voo { transform-origin: 0 50%; }
  .verso { position: absolute; inset: -1.2% -1.6% -1.2% 0; border-radius: 0 6px 6px 0; background: var(--couro); box-shadow: 0 18px 50px rgba(0, 0, 0, 0.45); }
  .folha { position: absolute; inset: 0; transform-origin: 0 50%; transform-style: preserve-3d; }
  .frente { inset: -1.2% -1.6% -1.2% 0; }
  .lado, .pagina { position: absolute; inset: 0; backface-visibility: hidden; }
  .pagina { border-radius: 0 3px 3px 0; background: linear-gradient(90deg, #cdbd97, #efe4c8 9%, #f4ebd3 60%, #e9dcb9); }
  .costas { transform: rotateY(180deg); }
  .pagina.costas { background: linear-gradient(270deg, #cdbd97, #efe4c8 9%, #f4ebd3 60%, #e9dcb9); border-radius: 3px 0 0 3px; }
  .guarda { border-radius: 6px 0 0 6px; background: repeating-linear-gradient(45deg, rgba(255, 255, 255, 0.06) 0 6px, transparent 6px 14px), color-mix(in srgb, var(--couro) 80%, #fff); }
  .titulo { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; padding: 10%; box-sizing: border-box; color: #3b2a14; font-family: var(--serif); font-size: clamp(22px, 3.4vw, 46px); line-height: 1.15; text-align: center; overflow-wrap: anywhere; }
  .titulo i { width: 38%; height: 1px; background: currentColor; opacity: 0.5; }
</style>
