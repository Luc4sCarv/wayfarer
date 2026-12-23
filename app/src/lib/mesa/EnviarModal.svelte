<script lang="ts">
  // Mestre: escolher a quem mandar um arquivo da galeria. Só quem for marcado recebe (e vê o nome dele).
  let { arquivo, jogadores, marcados, onenviar, onfechar }: {
    arquivo: string;
    jogadores: { id: string; nome: string }[];
    /** já receberam este arquivo */
    marcados: string[];
    onenviar: (para: { id: string; nome: string }[]) => void;
    onfechar: () => void;
  } = $props();
  // svelte-ignore state_referenced_locally
  let escolhidos = $state<string[]>(marcados.filter((i) => jogadores.some((j) => j.id === i)));
  const todos = $derived(jogadores.length > 0 && escolhidos.length === jogadores.length);
</script>

<svelte:window onkeydowncapture={(e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onfechar(); } }} />

<div class="ev-fundo" role="presentation" onmousedown={(e) => e.target === e.currentTarget && onfechar()}>
  <div class="ev-janela" role="dialog" aria-modal="true" aria-label="Enviar aos jogadores">
    <h3>Enviar aos jogadores</h3>
    <p class="ev-arq" title={arquivo}>{arquivo}</p>
    {#if jogadores.length}
      <label class="ev-linha ev-todos"><input type="checkbox" checked={todos} onchange={() => (escolhidos = todos ? [] : jogadores.map((j) => j.id))} /> Todos</label>
      <ul>
        {#each jogadores as j (j.id)}
          <li><label class="ev-linha" title={j.nome}><input type="checkbox" value={j.id} bind:group={escolhidos} /> <span>{j.nome}</span></label></li>
        {/each}
      </ul>
    {:else}
      <p class="ev-vazio">Nenhum jogador conectado agora.</p>
    {/if}
    <div class="ev-botoes">
      <button type="button" class="ev-sec" onclick={onfechar}>Cancelar</button>
      <button type="button" class="ev-pri" disabled={!escolhidos.length} onclick={() => onenviar(jogadores.filter((j) => escolhidos.includes(j.id)))}>Enviar</button>
    </div>
  </div>
</div>

<style>
  .ev-fundo { position: fixed; inset: 0; z-index: 80; display: grid; place-items: center; background: rgba(0, 0, 0, 0.6); }
  .ev-janela { width: min(360px, 92vw); max-height: 80vh; display: flex; flex-direction: column; gap: 8px; padding: 16px; background: var(--painel); color: var(--texto); border: 1px solid var(--borda); border-radius: var(--raio-g); box-shadow: var(--elev-3); font-size: 13px; }
  h3 { margin: 0; font-family: var(--serif); font-weight: 400; font-size: 19px; }
  .ev-arq { margin: 0; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  ul { list-style: none; margin: 0; padding: 0; overflow-y: auto; min-height: 0; }
  .ev-linha { display: flex; align-items: center; gap: 8px; padding: 4px 0; min-width: 0; }
  .ev-linha span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
  .ev-todos { border-bottom: 1px solid var(--borda); }
  .ev-vazio { margin: 0; color: var(--muted); }
  .ev-botoes { display: flex; justify-content: flex-end; gap: 8px; }
  .ev-sec, .ev-pri { padding: 7px 14px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); color: var(--texto); cursor: pointer; font: inherit; }
  .ev-pri { border-color: var(--sage); background: var(--sage); color: var(--sobre-sage); font-weight: 600; }
  .ev-pri:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
