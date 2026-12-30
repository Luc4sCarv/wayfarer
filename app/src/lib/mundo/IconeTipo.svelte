<script lang="ts">
  // O ícone do tipo, na cor do tipo.
  import { visualDoTipo } from './icones';

  let { tipo, tamanho = 14 }: { tipo: string; tamanho?: number } = $props();
  const v = $derived(visualDoTipo(tipo));
</script>

<svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke={v.cor} stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-tipo={tipo}>
  <path d={v.d} />
</svg>

<style>
  svg { flex: none; }
</style>
