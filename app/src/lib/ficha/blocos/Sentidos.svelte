<script lang="ts">
  import { nomeSentido } from '../../fichaUi';
  import { usarFicha } from '../contexto';

  const c = usarFicha();
  const d = $derived(c.d);
</script>

<section class="bloco">
  <h2>Sentidos</h2>
  {#if d.sentidos.length}
    <ul class="auto">{#each d.sentidos as s}<li>{nomeSentido(s)}</li>{/each}</ul>
  {:else}
    <p class="vazio">Nenhum sentido especial.</p>
  {/if}
</section>
