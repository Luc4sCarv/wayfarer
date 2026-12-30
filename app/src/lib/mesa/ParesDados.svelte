<script lang="ts">
  // Vantagem/desvantagem: os dois dados de cada par, com o que não contou apagado. E, no dano, quanto veio do extra.
  import { ROTULO_MODO, totalDe, totalExtra, type Rolagem } from '../dados';

  let { rolagem }: { rolagem: Rolagem } = $props();
  const pares = $derived(
    rolagem.termos.flatMap((t) => {
      if (t.tipo !== 'dados' || !Array.isArray(t.descartados)) return [];
      const fora = t.descartados;
      // com explosão as cadeias têm tamanhos diferentes: vão as duas listas
      return t.resultados.length === fora.length
        ? t.resultados.map((v, i) => ({ fica: [v], sai: [fora[i]] }))
        : [{ fica: t.resultados, sai: fora }];
    }),
  );
  const extra = $derived(totalExtra(rolagem));
  // pelos termos, não pelo total: o total para em 0 quando o extra é mais negativo que o dano
  const base = $derived(totalDe(rolagem.termos.filter((t) => !t.extra)));
</script>

{#if rolagem.modo && pares.length}
  <span class="pares" aria-label="{ROTULO_MODO[rolagem.modo]}: valem {pares.flatMap((p) => p.fica).join(', ')}; descartados {pares.flatMap((p) => p.sai).join(', ')}">
    <span class="modo">{ROTULO_MODO[rolagem.modo]}</span>
    {#each pares as p, i (i)}
      <span class="par">{#each p.fica as v, j (j)}<b class="fica">{v}</b>{/each}{#each p.sai as v, j (j)}<s class="sai">{v}</s>{/each}</span>
    {/each}
  </span>
{/if}
{#if extra}<span class="parte-extra" title="Dano extra: não multiplica no crítico">{base} {extra < 0 ? '−' : '+'} {Math.abs(extra)} extra</span>{/if}

<style>
  .pares { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 2px 6px; max-width: 100%; font-size: 11.5px; font-variant-numeric: tabular-nums; }
  .modo { flex-basis: 100%; text-align: center; font-size: 10.5px; opacity: 0.75; }
  .par { display: inline-flex; gap: 3px; padding: 0 4px; border: 1px solid currentColor; border-radius: var(--raio-p); border-color: color-mix(in srgb, currentColor 30%, transparent); }
  .fica { font-weight: 700; }
  .sai { opacity: 0.4; }
  .parte-extra { font-size: 11px; opacity: 0.85; font-variant-numeric: tabular-nums; text-align: center; }
</style>
