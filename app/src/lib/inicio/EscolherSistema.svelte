<script lang="ts">
  // O sistema de jogo, escolhido ao criar uma ficha ou uma campanha. Os que ainda não têm regras aparecem travados.
  import { SISTEMAS } from '../sistemas';
  let { valor = $bindable() }: { valor: string } = $props();
</script>

<fieldset class="sistemas">
  <legend>Sistema</legend>
  <div class="lista">
    {#each SISTEMAS as s (s.id)}
      <label class:ativo={valor === s.nome} class:travado={!s.disponivel}>
        <input type="radio" name="sistema" value={s.nome} bind:group={valor} disabled={!s.disponivel} />
        <strong>{s.nome}</strong>
        {#if !s.disponivel}<small>Em preparação</small>{/if}
      </label>
    {/each}
  </div>
</fieldset>

<style>
  .sistemas { margin: 0; padding: 0; border: 0; min-width: 0; }
  legend { padding: 0; margin-bottom: 8px; font-size: 13px; color: var(--muted); }
  .lista { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 8px; }
  label { position: relative; display: flex; flex-direction: column; gap: 2px; padding: 9px 12px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel-2); color: var(--texto); font-size: 13px; cursor: pointer; }
  label:hover:not(.travado) { background: var(--hover); }
  label.ativo { border-color: var(--sage); }
  label.travado { color: var(--muted); cursor: default; }
  label:focus-within { outline: 2px solid var(--sage); outline-offset: 1px; }
  strong { font-weight: 600; }
  small { font-size: 10.5px; color: var(--muted); }
  input { position: absolute; opacity: 0; width: 1px; height: 1px; padding: 0; }
</style>
