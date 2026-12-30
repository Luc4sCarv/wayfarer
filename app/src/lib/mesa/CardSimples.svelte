<script lang="ts">
  import MolduraCard from './MolduraCard.svelte';
  import CaixaNumero from './CaixaNumero.svelte';
  import ContaRolagem from './ContaRolagem.svelte';
  import ParesDados from './ParesDados.svelte';
  import type { Rolagem } from '../dados';

  let { autor, rolagem, rotulo, etiqueta = '' }: { autor: string; rolagem: Rolagem; rotulo: string; etiqueta?: string } = $props();
</script>

<MolduraCard>
  <div class="c">
    <div class="autor">{autor}</div>
    {#if etiqueta}<div class="etq">{etiqueta}</div>{/if}
    <CaixaNumero {rolagem} />
    <ContaRolagem {rolagem} />
    <ParesDados {rolagem} />
    <div class="rot">{rotulo}</div>
  </div>
</MolduraCard>

<style>
  .c { display: flex; flex-direction: column; align-items: center; gap: clamp(4px, 1.4cqi, 7px); padding: clamp(0px, 0.6cqi, 3px) 0 clamp(1px, 0.8cqi, 4px); min-width: 0; }
  .autor { font-family: var(--sans); font-weight: 700; font-size: clamp(11px, 2.4cqi, 12.5px); text-transform: uppercase; text-align: center; overflow-wrap: anywhere; max-width: 100%; }
  .rot { font-family: var(--sans); font-size: clamp(11px, 2.4cqi, 12.5px); text-align: center; overflow-wrap: anywhere; max-width: 100%; }
  .etq { font-family: var(--sans); font-size: clamp(9.5px, 2cqi, 11px); font-style: italic; opacity: 0.8; margin-top: -3px; }
</style>
