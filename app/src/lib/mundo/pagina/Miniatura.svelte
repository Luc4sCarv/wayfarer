<script lang="ts">
  import type { Estilo } from './estilos';
  import { PX, areaDaFolha, type Folha } from './folha';
  import FolhaVisual from './FolhaVisual.svelte';
  let { folha, texto, estilos = [], l, a, paginas = 1 }: { folha: Folha; texto: string; estilos?: readonly Estilo[]; l: number; a: number; /** quantas o documento tem (esta é a primeira) */ paginas?: number } = $props();
  const area = $derived(areaDaFolha(folha));
  const esc = $derived(Math.min(l / (area.w * PX), a / (area.h * PX)));
</script>

<span class="mini" aria-hidden="true" inert style="width:{l}px;height:{a}px">
  <span style="width:{area.w * PX * esc}px;height:{area.h * PX * esc}px"><span class="no" style="left:{-area.x * PX * esc}px;top:{-area.y * PX * esc}px"><FolhaVisual {folha} {esc} conteudo={texto} {estilos} /></span></span>
  {#if paginas > 1}<b>{paginas} páginas</b>{/if}
</span>

<style>
  .mini { position: relative; flex: none; display: flex; align-items: center; justify-content: center; overflow: hidden; pointer-events: none; }
  .mini > span { display: block; position: relative; }
  .no { position: absolute; display: block; }
  b { position: absolute; z-index: 5; right: 4px; bottom: 4px; padding: 1px 7px; border-radius: 99px; background: rgba(0, 0, 0, 0.72); color: #fff; font: 600 10.5px var(--sans, 'Inter', sans-serif); }
</style>
