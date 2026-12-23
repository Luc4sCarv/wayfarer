<script lang="ts">
  import { Play, Plug, LogOut } from 'lucide-svelte';
  import { confirmar } from '../ui/confirmar';
  import { textoJogado } from '../campanhas';
  import type { CampanhaDoJogador } from '../perfil';

  let { campanhas, onoffline, onreconectar, onsair }: {
    campanhas: CampanhaDoJogador[];
    onoffline: (c: CampanhaDoJogador) => void;
    onreconectar: (c: CampanhaDoJogador) => void;
    onsair: (c: CampanhaDoJogador) => void;
  } = $props();

  async function sair(c: CampanhaDoJogador) {
    const ok = await confirmar({ texto: `Sair de "${c.nome}"? O que está salvo dela neste computador será apagado. Sua ficha não é apagada.`, confirmar: 'Sair da campanha', perigo: true });
    if (ok) onsair(c);
  }
</script>

{#if campanhas.length}
  <section aria-labelledby="h-jogo">
    <h3 id="h-jogo">Campanhas em que jogo</h3>
    <ul>
      {#each campanhas as c (c.campanhaId)}
        <li>
          <div class="info">
            <strong>{c.nome}</strong>
            <span>{c.mestre ? `Mestre: ${c.mestre} · ` : ''}{c.ultimaSessao ? textoJogado(c.ultimaSessao, new Date(), false) : 'Sem sessões'}</span>
          </div>
          <div class="acoes">
            <button type="button" class="sec" onclick={() => onreconectar(c)}><Plug size={14} /> Reconectar</button>
            <button type="button" class="sec" disabled={!c.temSnapshot} title={c.temSnapshot ? 'Abrir sem o mestre, em modo de teste' : 'Ainda não há nada salvo desta campanha'} onclick={() => onoffline(c)}><Play size={14} /> Abrir offline</button>
            <button type="button" class="sec perigo" onclick={() => sair(c)}><LogOut size={14} /> Sair da campanha</button>
          </div>
        </li>
      {/each}
    </ul>
  </section>
{/if}

<style>
  section { margin-top: 36px; }
  h3 { font-family: var(--serif); font-weight: 500; font-size: 20px; margin: 0 0 12px; }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  li { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 12px 14px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); }
  .info { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
  .info span { color: var(--muted); font-size: 12.5px; }
  .acoes { display: flex; gap: 8px; flex-wrap: wrap; }
  .sec { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel); color: var(--texto); font-size: 12.5px; cursor: pointer; }
  .sec:hover:not(:disabled) { background: var(--hover); }
  .sec:disabled { opacity: 0.45; cursor: not-allowed; }
  .perigo { color: var(--erro); }
</style>
