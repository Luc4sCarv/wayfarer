<script lang="ts">
  import { usarFicha } from '../contexto';

  const c = usarFicha();
  const ficha = $derived(c.ficha);
</script>

<section class="bloco notas-q">
  <h2>Anotações</h2>
  <textarea class="notas-txt" rows="8" aria-label="Anotações" placeholder="Anotações do personagem" bind:value={ficha.anotacoes}></textarea>
  <small class="mut">{ficha.anotacoes.length} caracteres · salvo ao digitar · só você lê</small>
</section>
