<script lang="ts">
  import type { FichaSalva } from '../fichas';

  let { fichas, onescolher, oncriar, onfechar }: {
    fichas: FichaSalva[];
    onescolher: (id: string) => void;
    /** guiada = assistente passo a passo; aleatoria = Criar rápido */
    oncriar?: (modo: 'novo' | 'aleatoria') => void;
    onfechar: () => void;
  } = $props();

  let escolha = $state('');
  const nome = (s: FichaSalva) => s.ficha.nome.trim() || 'Sem nome';
</script>

<div class="sem-ficha" role="region" aria-label="Você está sem ficha">
  <strong>Você está sem ficha nesta mesa.</strong>
  {#if fichas.length}
    <label>Usar uma ficha sua
      <select bind:value={escolha}>
        <option value="">— escolha —</option>
        {#each fichas as s (s.id)}<option value={s.id}>{nome(s)}</option>{/each}
      </select>
    </label>
    <button class="usar" disabled={!escolha} onclick={() => onescolher(escolha)}>Usar esta ficha</button>
  {/if}
  {#if oncriar}
    <button class="criar-guiada" onclick={() => oncriar('novo')}>Criar ficha</button>
    <button class="criar-rapido" onclick={() => oncriar('aleatoria')}>Criar rápido</button>
  {/if}
  <button class="agora-nao" onclick={onfechar}>Agora não</button>
</div>

<style>
  .sem-ficha { position: absolute; z-index: 7; left: 50%; top: 52px; transform: translateX(-50%); display: flex; flex-wrap: wrap; align-items: center; gap: 8px; max-width: 90%; padding: 8px 12px; background: var(--painel); color: var(--texto); border: 1px solid var(--borda-forte); border-radius: var(--raio); font-size: 13px; }
  label { display: flex; align-items: center; gap: 6px; }
</style>
