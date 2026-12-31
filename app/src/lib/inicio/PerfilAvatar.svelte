<script lang="ts">
  import { iniciaisDe } from '../perfil';
  let { nome, avatar = '', urlArte, tamanho = 40 }: { nome: string; avatar?: string; urlArte: (rel: string) => string; tamanho?: number } = $props();
  const src = $derived(avatar ? urlArte(avatar) : '');
</script>

<span class="av" style="width:{tamanho}px;height:{tamanho}px;font-size:{Math.round(tamanho * 0.38)}px" aria-hidden="true">
  {#if src}<img {src} alt="" />{:else}{iniciaisDe(nome)}{/if}
</span>

<style>
  .av { flex: none; display: inline-grid; place-items: center; border-radius: 50%; overflow: hidden; background: var(--sel); color: var(--sage); border: 1px solid var(--borda); font-weight: 600; font-family: var(--serif); }
  img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 10%; display: block; }
</style>
