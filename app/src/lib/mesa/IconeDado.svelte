<script lang="ts">
  /** Ícones de dado desenhados aqui (poliedros em traço): silhueta + arestas. `contorno` deixa só a silhueta, para pôr um número dentro. */
  let { tipo, size = 16, contorno = false }: { tipo: 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20' | 'd100' | 'fudge'; size?: number; contorno?: boolean } = $props();

  const FORMAS: Record<typeof tipo, { fora: string; arestas: string }> = {
    d4: { fora: 'M12 2.5 22.5 20.5H1.5Z', arestas: 'M12 2.5V14M1.5 20.5 12 14l10.5 6.5' },
    d6: { fora: 'M12 2 20.7 7v10L12 22l-8.7-5V7Z', arestas: 'M3.3 7 12 12l8.7-5M12 12v10' },
    d8: { fora: 'M12 1.5 21.5 12 12 22.5 2.5 12Z', arestas: 'M2.5 12 12 15.5l9.5-3.5M12 1.5v14M12 15.5v7' },
    d10: { fora: 'M12 1.5 22 11v2.5L12 22.5 2 13.5V11Z', arestas: 'M12 1.5 7 13l5 3 5-3L12 1.5M2 13.5 7 13M22 13.5 17 13M12 16v6.5' },
    d12: { fora: 'M12 1.5 18.5 3.6 22.5 9v6l-4 5.400L12 22.5l-6.5-2.1-4-5.400V9l4-5.400Z', arestas: 'M12 6.5 17 10.2l-1.9 6H8.9L7 10.2ZM12 6.5v-5M17 10.2 22.5 9M15.1 16.2l3.4 4.200M8.9 16.2l-3.4 4.200M7 10.2 1.5 9' },
    d20: { fora: 'M12 1.5 21.100 6.75v10.500L12 22.5l-9.100-5.250V6.75Z', arestas: 'M12 6.5 17.3 15.5H6.7ZM12 1.5v5M12 6.5 2.9 6.75M12 6.5l9.100.25M6.7 15.5 2.9 6.75M17.3 15.5l3.800-8.750M6.7 15.5l-3.800 1.750M17.3 15.5l3.800 1.750M6.7 15.5 12 22.5l5.3-7' },
    d100: { fora: 'M12 1.5 22 11v2.5L12 22.5 2 13.5V11Z', arestas: 'M15 9 9 15.5M9.3 9.5h.1M14.7 15h.1' },
    fudge: { fora: 'M12 2 20.7 7v10L12 22l-8.7-5V7Z', arestas: 'M9 9.5h6M12 6.500v6M9 16h6' },
  };
  const f = $derived(FORMAS[tipo]);
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={contorno ? 1 : 1.5} stroke-linejoin="round" stroke-linecap="round" aria-hidden="true" data-dado={tipo}>
  <path class="fora" d={f.fora} />
  {#if !contorno}<path d={f.arestas} />{/if}
</svg>
