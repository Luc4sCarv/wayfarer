<script lang="ts">
  import type { Snippet } from 'svelte';
  import { X } from 'lucide-svelte';
  import Recolhivel from './Recolhivel.svelte';
  import { getContext } from 'svelte';
  import { janelasAbertas } from './janelasAbertas.svelte';
  import Ponte from './Ponte.svelte';
  import { idDoPainel, paiDoMenu } from './menus';
  import { CTX_ORIGEM, pontePainel, RECUO_PONTE, LADO_MAIS, LARG_PONTE, type OrigemPainel, type Posicao } from './mapa';

  let { titulo = '', pos, largura = 270, compacto = false, onfechar, largReal = $bindable(0), altReal = $bindable(0), children }: {
    titulo?: string;
    pos: Posicao;
    largura?: number;
    /** barra horizontal sem cabeçalho (opções de texto) */
    compacto?: boolean;
    onfechar: () => void;
    largReal?: number;
    altReal?: number;
    children: Snippet;
  } = $props();

  const id = $derived(idDoPainel(titulo || 'opcoes'));
  // de onde o painel veio (menu de camadas ou barra de ferramentas): a ponte liga o painel ao botão que o abriu
  const origemDe = getContext<((pai: string) => OrigemPainel | null) | undefined>(CTX_ORIGEM);
  const pai = $derived(paiDoMenu(id));
  // o menu do token desvia do painel, como desvia das janelas: ficando por cima, ele esconderia os botões
  $effect(() => {
    const chave = `painel:${id}`;
    if (!largReal || !altReal) return;
    janelasAbertas.set(chave, { x0: pos.x, y0: pos.y, x1: pos.x + largReal, y1: pos.y + altReal });
    return () => void janelasAbertas.delete(chave);
  });
  const ponte = $derived.by(() => {
    const o = pai ? origemDe?.(pai) : null;
    return o ? pontePainel(o, pos, largReal, altReal) : null;
  });
</script>

<Recolhivel {id} recuo={pai ? RECUO_PONTE + (LARG_PONTE - LADO_MAIS) / 2 : 0} rotulo={titulo || 'Opções'} estilo="left:{pos.x}px; top:{pos.y}px; z-index:3" papel="dialog" bind:largReal bind:altReal>
  {#if ponte}<Ponte x={ponte.x} y={ponte.y} largura={ponte.w} altura={ponte.h} />{/if}
  <div class="painel" class:compacto style={compacto ? '' : `width:${largura}px`}>
    {#if !compacto}
      <header>
        <h3>{titulo}</h3>
        <button class="x" title="Fechar (Esc)" aria-label="Fechar" onclick={onfechar}><X size={16} /></button>
      </header>
      <div class="corpo">{@render children()}</div>
    {:else}
      {@render children()}
      <button class="x" title="Fechar (Esc)" aria-label="Fechar" onclick={onfechar}><X size={15} /></button>
    {/if}
  </div>
</Recolhivel>

<style>
  .painel { box-sizing: border-box; max-width: 100%; background: color-mix(in srgb, var(--painel) 98%, transparent); border: 1px solid var(--borda); border-radius: var(--raio); box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5); cursor: default; }
  .painel.compacto { display: flex; align-items: center; gap: 8px; padding: 6px 8px; }
  header { display: flex; align-items: center; justify-content: space-between; padding: 10px 10px 8px 14px; border-bottom: 1px solid var(--borda); }
  h3 { margin: 0; font-family: var(--serif); font-weight: 500; font-size: 15px; }
  .x { display: grid; place-items: center; width: 26px; height: 26px; border: 0; border-radius: var(--raio-p); background: none; color: var(--muted); cursor: pointer; padding: 0; }
  .x:hover { background: var(--hover); color: var(--texto-forte); }
  .corpo { padding: 12px 14px 14px; display: flex; flex-direction: column; gap: 12px; }
</style>
