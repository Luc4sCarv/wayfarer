<script lang="ts">
  import { Bold, Italic } from 'lucide-svelte';
  import PainelFlutuante from './PainelFlutuante.svelte';
  import SeletorCor from './SeletorCor.svelte';
  import { FONTES, TAMANHOS_TEXTO, type EstiloTexto, type Fonte } from './anotacoes';
  import type { Posicao } from './mapa';

  let { pos, estilo, onestilo, onfechar, podeCompartilhar = false, paraTodos = false, onparatodos, largReal = $bindable(0), altReal = $bindable(0) }: {
    pos: Posicao;
    estilo: EstiloTexto;
    onestilo: (p: Partial<EstiloTexto>) => void;
    onfechar: () => void;
    podeCompartilhar?: boolean;
    /** "Para todos": o texto novo vai à mesa toda */
    paraTodos?: boolean;
    onparatodos?: () => void;
    largReal?: number;
    altReal?: number;
  } = $props();
  const tamanhos = $derived(TAMANHOS_TEXTO.includes(estilo.tamanho) ? TAMANHOS_TEXTO : [...TAMANHOS_TEXTO, estilo.tamanho].sort((a, b) => a - b));
</script>

<PainelFlutuante compacto {pos} {onfechar} bind:largReal bind:altReal>
  <SeletorCor titulo="Cor do texto" valor={estilo.cor} onmudar={(v) => v && onestilo({ cor: v })} />
  <SeletorCor titulo="Cor de fundo" valor={estilo.fundo} nenhum rotuloNenhum="Transparente" onmudar={(v) => onestilo({ fundo: v })} />
  <span class="sep"></span>
  <select class="fonte" title="Fonte" aria-label="Fonte" style="font-family:{FONTES.find((f) => f.id === estilo.fonte)?.css}" value={estilo.fonte} onchange={(e) => onestilo({ fonte: e.currentTarget.value as Fonte })}>
    {#each FONTES as f (f.id)}<option value={f.id} style="font-family:{f.css}">{f.nome}</option>{/each}
  </select>
  <select class="tam" title="Tamanho" aria-label="Tamanho" value={estilo.tamanho} onchange={(e) => onestilo({ tamanho: Number(e.currentTarget.value) })}>
    {#each tamanhos as t (t)}<option value={t}>{t}</option>{/each}
  </select>
  <span class="sep"></span>
  <button class="bt" class:ativo={estilo.negrito} title="Negrito" aria-label="Negrito" aria-pressed={estilo.negrito} onclick={() => onestilo({ negrito: !estilo.negrito })}><Bold size={16} /></button>
  <button class="bt" class:ativo={estilo.italico} title="Itálico" aria-label="Itálico" aria-pressed={estilo.italico} onclick={() => onestilo({ italico: !estilo.italico })}><Italic size={16} /></button>
  {#if podeCompartilhar}
    <span class="sep"></span>
    <label class="para-todos" title="Ligado: o texto novo aparece para a mesa toda (e fica salvo na página). Desligado: só você vê."><input type="checkbox" checked={paraTodos} onchange={() => onparatodos?.()} /> Para todos</label>
  {/if}
</PainelFlutuante>

<style>
  .para-todos { display: flex; align-items: center; gap: 5px; font-size: 13px; color: var(--texto-2); cursor: pointer; white-space: nowrap; }
  .sep { width: 1px; align-self: stretch; background: var(--borda-forte); }
  select { height: 30px; padding: 0 8px; border: 1px solid var(--borda-forte); border-radius: var(--raio); background: var(--menu); color: var(--texto); font-size: 13px; }
  select:focus-visible { outline: 1px solid var(--sage); }
  .fonte { width: 130px; }
  .tam { width: 64px; }
  .bt { display: grid; place-items: center; width: 30px; height: 30px; border: 1px solid transparent; border-radius: var(--raio); background: none; color: var(--texto-2); cursor: pointer; padding: 0; }
  .bt:hover { background: var(--hover); color: var(--texto-forte); }
  .bt.ativo { background: var(--sage-escuro); color: var(--sage); border-color: var(--sage); }
</style>
