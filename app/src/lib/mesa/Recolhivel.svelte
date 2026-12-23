<script lang="ts">
  // Envoltório dos menus flutuantes do mapa: dá a eles um botão discreto "−" no canto. Clicar recolhe o menu com uma animação
  // curta (ele encolhe para o canto) e o traço gira 90° e vira "+"; clicar de novo traz o menu de volta.
  // O estado (recolhido ou não) é guardado por usuário (menus.ts). Quem usa só põe o conteúdo (já com o visual de caixa).
  import type { Snippet } from 'svelte';
  import { onDestroy } from 'svelte';
  import { menusRecolhidos, criarDestaque, escondidoPeloPai, passouLimiar } from './menus';

  let { id, rotulo, estilo = '', papel, onarrastar, recuo = 0, largReal = $bindable(0), altReal = $bindable(0), children }: {
    /** id do menu no estado salvo (ver menus.ts) */
    id: string;
    /** nome do menu, para a dica e a acessibilidade */
    rotulo: string;
    /** posição e largura, como CSS inline (left, top...) */
    estilo?: string;
    papel?: string;
    /** se dado, arrastar o botão (além de poucos px) move o menu: recebe o evento de ponteiro, como a alça */
    onarrastar?: (e: PointerEvent) => void;
    /** recolhido, o "+" fica a tantos px da esquerda (painéis ancorados num botão) */
    recuo?: number;
    largReal?: number;
    altReal?: number;
    children: Snippet;
  } = $props();

  const recolhido = $derived($menusRecolhidos[id] === true);
  // se o menu que abriu este (ex.: as camadas) está recolhido, este some junto; o estado próprio fica guardado
  const escondido = $derived(escondidoPeloPai($menusRecolhidos, id));

  // botão em destaque (opaco) com o mouse em cima ou logo após interagir; após 4 s sem interação volta ao discreto
  let destaque = $state(false);
  const temporizador = criarDestaque((v) => (destaque = v));
  onDestroy(() => temporizador.parar());

  // arrastar o botão move o menu; um clique sem arrastar recolhe/expande
  let arrastou = false;
  function apertou(e: PointerEvent) {
    if (!onarrastar || e.button !== 0) return;
    const alvo = e.currentTarget as HTMLElement;
    const { clientX: x0, clientY: y0 } = e;
    arrastou = false;
    const mexer = (ev: PointerEvent) => {
      if (arrastou || !passouLimiar(x0, y0, ev.clientX, ev.clientY)) return;
      arrastou = true;
      onarrastar(ev);
    };
    const soltar = () => {
      alvo.removeEventListener('pointermove', mexer);
      alvo.removeEventListener('pointerup', soltar);
      alvo.removeEventListener('pointercancel', soltar);
    };
    alvo.setPointerCapture(e.pointerId);
    alvo.addEventListener('pointermove', mexer);
    alvo.addEventListener('pointerup', soltar);
    alvo.addEventListener('pointercancel', soltar);
  }
  function clicou() {
    if (arrastou) { arrastou = false; return; }
    menusRecolhidos.alternar(id);
    temporizador.acionar();
    temporizador.soltar();
  }

  /** o menu encolhe em direção ao canto onde fica o botão */
  function encolher(_: Element, { duracao = 170 }: { duracao?: number } = {}) {
    return { duration: duracao, css: (t: number) => `opacity:${t};transform:scale(${0.2 + 0.8 * t});transform-origin:0 0;` };
  }
</script>

<div class="rec flutua" class:recolhido class:destaque class:escondido class:recuado={recuo > 0} style={recuo > 0 ? `${estilo};--recuo:${recuo}px` : estilo} inert={escondido} onpointerenter={() => temporizador.acionar()} onpointerleave={() => temporizador.soltar()} onfocusin={() => temporizador.acionar()} onfocusout={() => temporizador.soltar()} bind:clientWidth={largReal} bind:clientHeight={altReal} role={papel} aria-label={rotulo}>
  {#if !recolhido}
    <div class="miolo" transition:encolher>{@render children()}</div>
  {/if}
  <button
    type="button"
    class="botao-recolher"
    title={recolhido ? `Mostrar o menu: ${rotulo}` : `Recolher o menu: ${rotulo}`}
    aria-label={recolhido ? `Mostrar o menu: ${rotulo}` : `Recolher o menu: ${rotulo}`}
    aria-expanded={!recolhido}
    onpointerdown={apertou}
    onclick={clicou}
  ><span class="h"></span><span class="v"></span></button>
</div>

<style>
  .rec { position: absolute; z-index: 2; max-width: calc(100% - 8px); }
  .rec.recolhido { width: 20px; height: 20px; }
  /* painel ancorado: recolhido, a caixa ocupa o recuo e só o "+" recebe cliques */
  .rec.recolhido.recuado { width: calc(var(--recuo) + 20px); pointer-events: none; }
  .rec.recolhido.recuado .botao-recolher { pointer-events: auto; }
  /* o menu pai está recolhido: some (sem perder a medida nem o estado próprio) */
  .rec.escondido { visibility: hidden; pointer-events: none; }
  .miolo { display: block; }
  /* "−" pequeno e discreto sobre o canto do menu; recolhido, ocupa o lugar dele e o traço vertical gira 90° para formar o "+" */
  .botao-recolher { position: absolute; z-index: 5; top: -8px; left: -8px; width: 16px; height: 16px; padding: 0; border: 1px solid var(--borda); border-radius: 50%; background: var(--painel); color: var(--muted, var(--texto-2)); cursor: pointer; touch-action: none; opacity: 0.5; transition: top 0.17s ease, left 0.17s ease, width 0.17s ease, height 0.17s ease, opacity 0.4s ease, color 0.4s ease; }
  .rec.destaque .botao-recolher { opacity: 1; color: var(--texto-forte); transition-duration: 0.17s, 0.17s, 0.17s, 0.17s, 0.1s, 0.1s; }
  .botao-recolher:hover, .botao-recolher:focus-visible { opacity: 1; color: var(--texto-forte); }
  .botao-recolher span { position: absolute; top: 6px; left: 3px; width: 8px; height: 2px; border-radius: 1px; background: currentColor; }
  .botao-recolher .v { transform: rotate(0deg); transition: transform 0.2s ease; }
  .rec.recolhido .botao-recolher { top: 0; left: var(--recuo, 0px); opacity: 0.8; width: 20px; height: 20px; }
  .rec.recolhido.destaque .botao-recolher { opacity: 1; }
  .rec.recolhido .botao-recolher span { top: 8px; left: 4px; width: 10px; }
  .rec.recolhido .botao-recolher .v { transform: rotate(90deg); }
</style>
