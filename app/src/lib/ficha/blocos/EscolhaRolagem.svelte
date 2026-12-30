<script lang="ts">
  // Como as rolagens desta ficha saem: Normal, Vantagem ou Desvantagem e, na mesa, quem vê.
  import { ROTULO_MODO, type ModoRolagem } from '../../dados';
  import { escolhaRolagem } from '../../escolhaRolagem.svelte';
  import { ABAS_VISIBILIDADE } from '../../mesa/painelDados';

  let { comVisibilidade }: { comVisibilidade: boolean } = $props();
  const MODOS: { id: ModoRolagem | ''; nome: string; dica: string }[] = [
    { id: '', nome: 'Normal', dica: 'Cada dado é rolado uma vez' },
    { id: 'vantagem', nome: ROTULO_MODO.vantagem, dica: 'No teste, o d20 é rolado duas vezes e fica o maior' },
    { id: 'desvantagem', nome: ROTULO_MODO.desvantagem, dica: 'No teste, o d20 é rolado duas vezes e fica o menor' },
  ];
</script>

<div class="escolha-rolagem" aria-label="Como as rolagens saem" role="group">
  <div class="grupo" role="radiogroup" aria-label="Como rolar">
    {#each MODOS as m (m.nome)}
      <button type="button" role="radio" aria-checked={escolhaRolagem.modo === m.id} class:on={escolhaRolagem.modo === m.id} title={m.dica} onclick={() => (escolhaRolagem.modo = m.id)}>{m.nome}</button>
    {/each}
  </div>
  {#if comVisibilidade}
    <div class="grupo" role="radiogroup" aria-label="Quem vê a rolagem">
      {#each ABAS_VISIBILIDADE as a (a.id)}
        <button type="button" role="radio" aria-checked={escolhaRolagem.visibilidade === a.id} class:on={escolhaRolagem.visibilidade === a.id} title={a.dica} onclick={() => (escolhaRolagem.visibilidade = a.id)}>{a.nome}</button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .escolha-rolagem { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 4px 10px; margin: 0 0 4px; }
  .grupo { display: inline-flex; }
  button { font: inherit; font-size: 12px; min-height: 22px; padding: 1px 8px; color: var(--f-texto, var(--texto)); background: var(--f-botao, transparent); border: 1px solid var(--f-linha, var(--borda-forte)); border-radius: 0; cursor: pointer; }
  button:first-child { border-radius: var(--f-raio, 6px) 0 0 var(--f-raio, 6px); }
  button:last-child { border-radius: 0 var(--f-raio, 6px) var(--f-raio, 6px) 0; }
  button + button { border-left: 0; }
  button.on { background: var(--f-solido, var(--sage)); border-color: var(--f-solido, var(--sage)); color: var(--f-sobre-acento, var(--sobre-sage)); }
</style>
