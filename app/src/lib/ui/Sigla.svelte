<script lang="ts">
  // A sigla do livro ao lado de uma entrada (nada quando só há um livro valendo).
  import { nomeDoLivroDe, siglaDe } from '../livros/mostrar';

  let { de }: { de: object | null | undefined } = $props();
  const comFonte = $derived(de as { fonte?: { livro: string } } | null | undefined);
  const sigla = $derived(siglaDe(comFonte));
</script>

{#if sigla}<span class="sigla-livro" title={nomeDoLivroDe(comFonte)}>{sigla}</span>{/if}
