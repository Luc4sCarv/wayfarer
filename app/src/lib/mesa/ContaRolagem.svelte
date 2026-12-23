<script lang="ts">
  // A conta de uma rolagem escrita por extenso ("= [20] + 5"), nos cartões grandes (20 e 1 naturais).
  import { partesDetalhe, type Rolagem } from '../dados';

  let { rolagem }: { rolagem: Rolagem } = $props();
  const texto = $derived(
    partesDetalhe(rolagem)
      .map((p) => (p.t === 'dado' ? `[${p.valor}]` : p.texto.replace('(', '').replace(')', '').replace(/^([+-])/, ' $1 ')))
      .join(''),
  );
</script>

{#if rolagem.termos.length > 1 || rolagem.termos[0]?.tipo === 'dados'}<span class="conta">= {texto}</span>{/if}

<style>
  .conta { font-family: var(--sans); font-size: clamp(11px, 2.4cqi, 12px); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; text-align: center; }
</style>
