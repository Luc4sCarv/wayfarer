<script lang="ts">
  import { ATRIBUTOS } from '../../regras/tipos';
  import AtributoBotao from './AtributoBotao.svelte';
</script>

<section class="bloco attrs-bloco">
  <h2>Atributos</h2>
  <div class="attrs">
    {#each ATRIBUTOS as a}<AtributoBotao {a} />{/each}
  </div>
</section>
