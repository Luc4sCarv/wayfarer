<script lang="ts">
  import { Pencil, Slash, Square, Circle, MoveUpRight, Eraser } from 'lucide-svelte';
  import PainelFlutuante from './PainelFlutuante.svelte';
  import SeletorCor from './SeletorCor.svelte';
  import { ESPESSURAS, type Estilo, type FormaDesenho } from './anotacoes';
  import type { Posicao } from './mapa';

  let { pos, forma, estilo, onforma, onestilo, onfechar, borracha = false, onborracha, onlimpar, podeCompartilhar = false, paraTodos = false, onparatodos, ehMestre = false, onlimpartodos, largReal = $bindable(0), altReal = $bindable(0) }: {
    pos: Posicao;
    forma: FormaDesenho;
    estilo: Estilo;
    onforma: (f: FormaDesenho) => void;
    onestilo: (p: Partial<Estilo>) => void;
    onfechar: () => void;
    /** a borracha está ativa (no lugar do desenho) */
    borracha?: boolean;
    onborracha?: () => void;
    onlimpar?: () => void;
    /** dá para compartilhar (mestre, ou jogador conectado à mesa) */
    podeCompartilhar?: boolean;
    /** "Para todos": o desenho novo vai à mesa toda */
    paraTodos?: boolean;
    onparatodos?: () => void;
    ehMestre?: boolean;
    /** mestre: apaga os desenhos compartilhados de todos */
    onlimpartodos?: () => void;
    largReal?: number;
    altReal?: number;
  } = $props();

  const formas = [
    { id: 'livre', nome: 'Caneta livre', icone: Pencil },
    { id: 'linha', nome: 'Linha', icone: Slash },
    { id: 'seta', nome: 'Seta', icone: MoveUpRight },
    { id: 'retangulo', nome: 'Retângulo', icone: Square },
    { id: 'elipse', nome: 'Elipse', icone: Circle },
  ] as const;
</script>

<PainelFlutuante titulo="Desenhar" {pos} {onfechar} bind:largReal bind:altReal>
  <div class="grupo">
    <span class="rot">Forma</span>
    <div class="linha">
      {#each formas as f (f.id)}
        <button class="bt" class:ativo={forma === f.id} title={f.nome} aria-label={f.nome} aria-pressed={forma === f.id} onclick={() => onforma(f.id)}><f.icone size={17} /></button>
      {/each}
    </div>
    <span class="dica">Segure Shift para manter a proporção.</span>
  </div>
  {#if podeCompartilhar}
    <div class="grupo">
      <span class="rot">Quem vê</span>
      <label class="para-todos" title="Ligado: o desenho novo aparece para a mesa toda (e fica salvo na página). Desligado: só você vê.">
        <input type="checkbox" checked={paraTodos} onchange={() => onparatodos?.()} /> Para todos
      </label>
      <span class="dica">{paraTodos ? 'Os próximos desenhos e textos vão para a mesa toda.' : 'Só você vê o que desenhar.'} Botão direito num desenho: compartilhar ou deixar só para mim.</span>
    </div>
  {/if}
  <div class="grupo">
    <span class="rot">Apagar</span>
    <div class="linha">
      <button class="bt largo" class:ativo={borracha} title="Borracha: clique ou arraste sobre os desenhos para apagar o traço inteiro" aria-label="Borracha" aria-pressed={borracha} onclick={() => onborracha?.()}><Eraser size={17} /> Borracha</button>
      <button class="bt largo" title="Apagar todos os meus desenhos, textos e medidas desta mesa (Ctrl+Z desfaz)" aria-label="Apagar todos os desenhos" onclick={() => onlimpar?.()}>Apagar todos</button>
    </div>
    {#if ehMestre}
      <div class="linha">
        <button class="bt largo" title="Apagar os desenhos e textos compartilhados desta página, de todos os jogadores" aria-label="Apagar desenhos de todos" onclick={() => onlimpartodos?.()}>Apagar desenhos de todos</button>
      </div>
    {/if}
    <span class="dica">Delete apaga o selecionado; botão direito no desenho: Apagar.</span>
  </div>
  <div class="cores">
    <div class="grupo">
      <span class="rot">Traço</span>
      <SeletorCor titulo="Cor do traço" valor={estilo.traco} onmudar={(v) => v && onestilo({ traco: v })} />
    </div>
    <div class="grupo">
      <span class="rot">Preenchimento</span>
      <SeletorCor titulo="Cor de preenchimento" valor={estilo.preenchimento} nenhum rotuloNenhum="Sem preenchimento" onmudar={(v) => onestilo({ preenchimento: v })} />
    </div>
  </div>
  <div class="grupo">
    <span class="rot">Espessura</span>
    <div class="linha">
      {#each ESPESSURAS as e (e)}
        <button class="bt esp" class:ativo={estilo.espessura === e} title="{e} px" aria-label="Espessura {e}" aria-pressed={estilo.espessura === e} onclick={() => onestilo({ espessura: e })}>
          <span style="height:{Math.min(e, 12)}px"></span>
        </button>
      {/each}
    </div>
  </div>
</PainelFlutuante>

<style>
  .grupo { display: flex; flex-direction: column; gap: 6px; }
  .rot { font-size: 12px; font-weight: 600; color: var(--texto-2); }
  .dica { font-size: 11px; color: var(--muted); }
  .linha { display: flex; gap: 4px; }
  .cores { display: flex; gap: 22px; }
  .bt { display: grid; place-items: center; width: 38px; height: 34px; border: 1px solid var(--borda-forte); border-radius: var(--raio); background: var(--superf-2); color: var(--texto-2); cursor: pointer; padding: 0; }
  .bt:hover { background: var(--hover); color: var(--texto-forte); }
  .bt.ativo { background: var(--sage-escuro); color: var(--sage); border-color: var(--sage); }
  .para-todos { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--texto-2); cursor: pointer; }
  .bt.largo { display: flex; align-items: center; gap: 5px; width: auto; padding: 0 9px; font: inherit; font-size: 12px; }
  .esp span { display: block; width: 22px; background: currentColor; border-radius: var(--raio-pilula); }
</style>
