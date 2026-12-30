<script lang="ts">
  import MolduraCard from './MolduraCard.svelte';
  import CaixaNumero from './CaixaNumero.svelte';
  import ContaRolagem from './ContaRolagem.svelte';
  import ParesDados from './ParesDados.svelte';
  import type { RolagemAtaque } from '../rolagens';

  let { autor, arma, ataque, tipoDano = '', descricao = '', etiqueta = '' }: { autor: string; arma: string; ataque: RolagemAtaque; tipoDano?: string; descricao?: string; etiqueta?: string } = $props();
  const estado = $derived(ataque.critico ? 'critico' : ataque.d20 === 1 ? 'falha' : 'normal');
</script>

<MolduraCard>
  <div class="c">
    <div class="autor">{autor}</div>
    <div class="arma">{arma}{#if etiqueta} · <em>{etiqueta}</em>{/if}</div>
    <div class="par">
      <div class="col">
        <CaixaNumero rolagem={ataque.teste} {estado} />
        <ContaRolagem rolagem={ataque.teste} />
        <ParesDados rolagem={ataque.teste} />
        <span class="rot">Ataque</span>
      </div>
      <div class="traco"></div>
      <div class="col">
        {#if ataque.dano}<CaixaNumero rolagem={ataque.dano} /><ParesDados rolagem={ataque.dano} />{:else}<span class="vazio">—</span>{/if}
        <span class="rot">Dano{#if ataque.critico} <span class="crit">(Crítico)</span>{/if}</span>
      </div>
    </div>
    {#if tipoDano}<div class="arma">{tipoDano}</div>{/if}
    {#if descricao}<div class="desc">{descricao}</div>{/if}
  </div>
</MolduraCard>

<style>
  .c { display: flex; flex-direction: column; align-items: center; gap: clamp(4px, 1.4cqi, 7px); padding: clamp(0px, 0.6cqi, 3px) 0 clamp(1px, 0.8cqi, 4px); min-width: 0; }
  .autor { font-family: var(--sans); font-weight: 700; font-size: clamp(11px, 2.4cqi, 12.5px); text-transform: uppercase; text-align: center; overflow-wrap: anywhere; max-width: 100%; }
  .arma { font-style: italic; font-size: clamp(11px, 2.5cqi, 13px); text-align: center; overflow-wrap: anywhere; max-width: 100%; }
  .par { display: flex; flex-wrap: nowrap; align-items: stretch; justify-content: center; gap: clamp(8px, 3cqi, 14px); max-width: 100%; }
  .col { display: flex; flex-direction: column; align-items: center; gap: clamp(3px, 1cqi, 5px); min-width: 0; }
  .traco { width: 1px; background: #2a1e14; align-self: stretch; margin: 2px 0 clamp(12px, 3.4cqi, 18px); }
  .rot { font-family: var(--sans); font-size: clamp(11px, 2.4cqi, 12px); text-align: center; }
  .crit { color: #2e6a3e; font-weight: 600; }
  .vazio { display: grid; place-items: center; height: clamp(34px, 10cqi, 50px); font-size: 20px; }
  .desc { align-self: stretch; box-sizing: border-box; padding: 5px 7px; background: rgba(255, 238, 140, 0.35); font-family: var(--sans); font-size: clamp(11px, 2.4cqi, 12px); line-height: 1.35; overflow-wrap: anywhere; }
</style>
