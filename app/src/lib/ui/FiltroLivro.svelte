<script lang="ts">
  // Filtro por livro das listas (nada quando só há um livro valendo).
  import { livrosValendo, variosLivros } from '../livros/mostrar';

  let { valor = $bindable(''), rotulo = 'Filtrar por livro' }: { valor?: string; rotulo?: string } = $props();
  const livros = $derived(variosLivros() ? livrosValendo() : []);
  // o livro filtrado foi desligado: volta a todos
  $effect(() => {
    if (valor && !livros.some((l) => l.id === valor)) valor = '';
  });
</script>

{#if livros.length}
  <select class="filtro-livro" aria-label={rotulo} bind:value={valor}>
    <option value="">Todos os livros</option>
    {#each livros as l (l.id)}<option value={l.id}>{l.nome}</option>{/each}
  </select>
{/if}
