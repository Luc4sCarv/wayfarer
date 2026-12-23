<script lang="ts">
  // Menu de contexto (botão direito) da mesa. Só desenha a lista e posiciona; a lista vem de menuContexto.ts e a ação
  // de cada item é executada por quem abriu o menu. Fecha com Esc, clique fora, rolagem (menu comprido rola por
  // dentro em vez de fechar) ou ao escolher.
  import type { Snippet } from 'svelte';
  import { Check } from 'lucide-svelte';
  import { acionarItem, posicaoMenu, posicaoVertical, type ItemContexto } from './menuContexto';

  let { x, y, itens, topo = 0, rotulo = 'Menu de contexto', blocos, onescolher, onfechar }: {
    /** posição do clique, em px da janela */
    x: number;
    y: number;
    itens: ItemContexto[];
    /** o menu não sobe acima desta altura da janela (barra de turno) */
    topo?: number;
    rotulo?: string;
    /** conteúdo dos itens com `bloco` (mini-controles dentro do menu): recebe o nome do bloco */
    blocos?: Snippet<[string]>;
    onescolher: (id: string) => void;
    onfechar: () => void;
  } = $props();

  // logo depois de abrir, o WebView pode soltar blur/resize/pointerdown espúrios (foco indo para o menu): ignora
  const ABERTO_EM = performance.now();
  const GUARDA_MS = 350;
  const recemAberto = () => performance.now() - ABERTO_EM < GUARDA_MS;
  const fecharSeNaoRecente = () => { if (!recemAberto()) onfechar(); };

  let janelaL = $state(0);
  let janelaA = $state(0);
  let l = $state(0);
  let a = $state(0);
  let el = $state<HTMLElement>();
  // altura natural do menu (sem o limite de rolagem), para decidir o lado
  let aNatural = $state(0);
  $effect(() => {
    if (el && !vert.altMax) aNatural = a;
  });
  const vert = $derived(posicaoVertical(y, aNatural || a, janelaA, 6, topo));
  const pos = $derived({ x: posicaoMenu(x, y, l, a, janelaL, janelaA).x, y: vert.y });
  let abertos = $state<string[]>([]);

  // foco no primeiro item ativo, para operar só com o teclado
  $effect(() => {
    el?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true });
  });

  function aoTecla(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onfechar();
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !(e.target as HTMLElement).closest?.('input, select, textarea')) {
      e.preventDefault();
      const bs = [...(el?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])];
      if (!bs.length) return;
      const i = bs.indexOf(document.activeElement as HTMLButtonElement);
      bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length].focus();
    }
  }
  function aoApertarFora(e: PointerEvent) {
    if (!recemAberto() && !(e.target as HTMLElement).closest('.menu-contexto')) onfechar();
  }
</script>

<svelte:window bind:innerWidth={janelaL} bind:innerHeight={janelaA} onpointerdowncapture={aoApertarFora} onkeydowncapture={aoTecla} onblur={fecharSeNaoRecente} onresize={fecharSeNaoRecente} />

{#snippet linha(it: ItemContexto, filho: boolean)}
  {#if it.separador}
    <hr />
  {:else if it.bloco === 'pvpm'}
    {@render blocos?.('pvpm')}
  {:else if it.bloco === 'luz'}
    <button role="menuitem" aria-haspopup="true" aria-expanded={abertos.includes(it.id)} onclick={() => (abertos = abertos.includes(it.id) ? abertos.filter((x) => x !== it.id) : [...abertos, it.id])}>
      <span class="marca"></span>
      <span class="rot">{it.rotulo}</span>
      <span class="seta">{abertos.includes(it.id) ? '▾' : '▸'}</span>
    </button>
    {#if abertos.includes(it.id)}{@render blocos?.('luz')}{/if}
  {:else if it.filhos}
    <button role="menuitem" aria-haspopup="menu" aria-expanded={abertos.includes(it.id)} disabled={it.desabilitado} onclick={() => (abertos = abertos.includes(it.id) ? abertos.filter((x) => x !== it.id) : [...abertos, it.id])}>
      <span class="marca"></span>
      <span class="rot">{it.rotulo}</span>
      <span class="seta">{abertos.includes(it.id) ? '▾' : '▸'}</span>
    </button>
    {#if abertos.includes(it.id)}
      {#each it.filhos as f (f.id)}{@render linha(f, true)}{/each}
    {/if}
  {:else}
    <button
      role={it.marcado !== undefined ? 'menuitemcheckbox' : 'menuitem'}
      aria-checked={it.marcado !== undefined ? it.marcado : undefined}
      class:perigo={it.perigo}
      class:filho
      disabled={it.desabilitado}
      onclick={() => acionarItem(it.id, onescolher, onfechar)}
    >
      <span class="marca">{#if it.marcado}<Check size={13} />{/if}</span>
      <span>{it.rotulo}</span>
    </button>
  {/if}
{/snippet}

<div
  class="menu-contexto flutua"
  role="menu"
  aria-label={rotulo}
  tabindex="-1"
  bind:this={el}
  bind:offsetWidth={l}
  bind:offsetHeight={a}
  style="left:{pos.x}px; top:{pos.y}px{vert.altMax ? `; max-height:${vert.altMax}px; overflow-y:auto` : ''}"
  oncontextmenu={(e) => e.preventDefault()}
  onwheel={() => { if (!el || el.scrollHeight <= el.clientHeight) onfechar(); }}
>
  {#each itens as it (it.id)}
    {@render linha(it, false)}
  {/each}
</div>

<style>
  .menu-contexto { position: fixed; z-index: 60; min-width: 200px; max-width: 280px; padding: 4px; display: flex; flex-direction: column; background: var(--painel); border: 1px solid var(--borda); border-radius: var(--raio); box-shadow: 0 6px 18px rgba(0, 0, 0, 0.5); }
  .menu-contexto:focus { outline: none; }
  button { display: flex; align-items: center; gap: 6px; padding: 7px 10px 7px 6px; border: 0; border-radius: var(--raio-p); background: none; color: var(--texto); font-size: 12.5px; text-align: left; cursor: pointer; }
  button:hover:not(:disabled), button:focus-visible { background: var(--hover); outline: none; }
  button:disabled { opacity: 0.4; cursor: not-allowed; }
  button.perigo { color: var(--erro); }
  .marca { flex: none; width: 14px; display: inline-flex; color: var(--sage); }
  button.filho { padding-left: 22px; }
  .rot { flex: 1; }
  .seta { color: var(--muted); font-size: 11px; }
  hr { margin: 4px 2px; border: 0; border-top: 1px solid var(--borda); }
</style>
