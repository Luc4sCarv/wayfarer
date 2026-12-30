<script lang="ts">
  import Miniatura from './Miniatura.svelte';
  import { MODELOS, type Modelo } from './modelos';
  let { onescolher, onfechar }: { onescolher: (m: Modelo) => void; onfechar: () => void } = $props();
  const focar = (e: HTMLElement) => e.focus();
</script>

<svelte:window onkeydown={(ev) => { if (ev.key === 'Escape') { ev.preventDefault(); onfechar(); } }} />
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="mu-fundo" onclick={(ev) => { if (ev.target === ev.currentTarget) onfechar(); }}>
  <div class="mu-modal largo" role="dialog" aria-modal="true" aria-label="Novo documento" tabindex="-1" use:focar>
    <h2>Novo documento</h2>
    <p class="mu-vazio">Escolha por onde começar. O papel, os enfeites e o texto podem ser trocados depois.</p>
    <div class="grade">
      {#each MODELOS as m (m.id)}<button type="button" onclick={() => onescolher(m)}><Miniatura folha={m.folha} texto={m.texto} l={150} a={180} /><span>{m.nome}</span></button>{/each}
    </div>
    <div class="mu-botoes"><button type="button" class="mu-b" onclick={onfechar}>Cancelar</button></div>
  </div>
</div>

<style>
  .largo { width: min(1000px, 100%) !important; max-height: 88vh !important; margin-top: -5vh; }
  .grade { flex: 1; min-height: 0; overflow-y: auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(168px, 1fr)); gap: 10px; }
  button:not(.mu-b) { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 12px 6px 10px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); font: inherit; font-size: 12.5px; cursor: pointer; }
  button:not(.mu-b):hover { background: var(--hover); border-color: var(--sage); }
</style>
