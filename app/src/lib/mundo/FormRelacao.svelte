<script lang="ts">
  // "A <qual relação> B": a pergunta que vem depois de puxar uma linha no grafo ou no mural.
  import EscolherRelacao from './EscolherRelacao.svelte';
  import type { RelacaoSalva } from './modelo';
  import type { Pedido } from './relacoes';

  let { de, para, meus, onguardar, onligar, oncancelar, confirmar = 'Ligar', cancelar = 'Cancelar' }: {
    de: string; para: string;
    meus?: readonly RelacaoSalva[];
    onguardar?: (r: Omit<RelacaoSalva, 'id'>) => RelacaoSalva;
    onligar: (p: Pedido) => void; oncancelar: () => void; confirmar?: string; cancelar?: string;
  } = $props();

  let escolher = $state<ReturnType<typeof EscolherRelacao>>();
  let pronto = $state(false);
  let frase = $state('…');
  function enviar(ev: Event) {
    ev.preventDefault();
    const p = pronto && escolher?.pedido();
    if (p) onligar(p);
  }
</script>

<form onsubmit={enviar}>
  <p class="frase"><strong>{de}</strong> <span>{frase}</span> <strong>{para}</strong></p>
  <EscolherRelacao bind:this={escolher} {meus} {onguardar} foco bind:pronto bind:frase />
  <div class="mu-botoes">
    <button type="button" class="mu-b mini" onclick={oncancelar}>{cancelar}</button>
    <button type="submit" class="mu-b pri mini" disabled={!pronto}>{confirmar}</button>
  </div>
</form>

<style>
  form { display: flex; flex-direction: column; gap: 8px; }
  .frase { margin: 0; font-size: 13px; line-height: 1.45; overflow-wrap: anywhere; }
  .frase span { color: var(--sage); }
  form > :global(select), form > :global(input[type='text']) { width: 100%; }
</style>
