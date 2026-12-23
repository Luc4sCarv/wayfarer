<script lang="ts">
  import { ArrowLeft } from 'lucide-svelte';
  import { textoSessao, type Campanha } from '../campanhas';
  let { campanha, onvoltar }: { campanha: Campanha | null; onvoltar: () => void } = $props();
</script>

<div class="v">
  <button class="voltar" onclick={onvoltar}><ArrowLeft size={14} /> Voltar</button>
  <h1>{campanha ? 'Mesa do mestre' : 'Campanha não encontrada'}</h1>
  {#if campanha}
    <p class="nome">{campanha.nome}</p>
    <p>{textoSessao(campanha)}</p>
  {/if}
</div>

<style>
  .v { padding-top: 10px; }
  .voltar { display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); color: var(--texto); cursor: pointer; font-size: 12.5px; }
  .voltar:hover { background: var(--hover); }
  h1 { font-family: var(--serif); font-weight: 400; font-size: 34px; margin: 28px 0 8px; }
  p { color: var(--muted); margin: 0 0 4px; }
  .nome { color: var(--texto); font-family: var(--serif); font-size: 20px; }
</style>
