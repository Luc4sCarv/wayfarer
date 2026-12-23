<script lang="ts">
  // Playlist liberada pelo mestre: o jogador escolhe o que toca e junta músicas. Tudo vai como pedido ao computador do
  // mestre, que executa e salva; a lista na tela é a que ele publica de volta.
  import { Pause, Play, Plus, SkipBack, SkipForward, Square } from 'lucide-svelte';
  import type { ComandoPlaylist, EstadoAudio, ListaRede } from '../rede/protocolo';
  import { extrairVideoYoutube } from './playlist';

  let { listas, audio, oncomando }: { listas: ListaRede[]; audio: EstadoAudio | null; oncomando: (c: ComandoPlaylist) => void } = $props();

  let escolhida = $state('');
  const lista = $derived(listas.find((l) => l.id === escolhida) ?? listas[0]);
  let link = $state('');
  let msg = $state('');
  function adicionar(e: Event) {
    e.preventDefault();
    if (!lista) return;
    const video = extrairVideoYoutube(link);
    if (!video) return void (msg = 'Não reconheci esse link do YouTube.');
    if (lista.faixas.some((f) => f.video === video)) return void (msg = 'Esse vídeo já está na lista.');
    oncomando({ acao: 'adicionar', lista: lista.id, video });
    msg = 'Enviado: aparece na lista quando o computador do mestre salvar.';
    link = '';
  }
</script>

<section class="pj" aria-label="Controle da playlist">
  <p class="pj-nota">O mestre liberou a playlist para você.</p>
  <div class="pj-controles">
    <button title="Faixa anterior" aria-label="Faixa anterior" disabled={!audio} onclick={() => oncomando({ acao: 'anterior' })}><SkipBack size={16} /></button>
    {#if audio?.tocando}
      <button title="Pausar" aria-label="Pausar" onclick={() => oncomando({ acao: 'pausar' })}><Pause size={18} /></button>
    {:else}
      <button title="Tocar" aria-label="Tocar" disabled={!audio} onclick={() => oncomando({ acao: 'retomar' })}><Play size={18} /></button>
    {/if}
    <button title="Próxima faixa" aria-label="Próxima faixa" disabled={!audio} onclick={() => oncomando({ acao: 'proxima' })}><SkipForward size={16} /></button>
    <button title="Parar (tira a faixa para todos)" aria-label="Parar" disabled={!audio} onclick={() => oncomando({ acao: 'parar' })}><Square size={15} /></button>
  </div>
  <div class="pj-linha">
    <select aria-label="Playlist" value={lista?.id} onchange={(e) => (escolhida = e.currentTarget.value)}>
      {#each listas as l (l.id)}<option value={l.id}>{l.nome} ({l.faixas.length})</option>{/each}
    </select>
    <button class="pj-txt" onclick={() => oncomando({ acao: 'criarLista', nome: '' })}><Plus size={14} /> Nova</button>
    <button class="pj-txt" disabled={!lista?.faixas.length} onclick={() => lista && oncomando({ acao: 'tocarLista', lista: lista.id })}><Play size={14} /> Tocar</button>
  </div>
  <form class="pj-linha" onsubmit={adicionar}>
    <input type="text" placeholder="Link do YouTube..." aria-label="Link do YouTube" bind:value={link} />
    <button class="pj-txt" type="submit" disabled={!link.trim() || !lista}><Plus size={14} /> Adicionar</button>
  </form>
  {#if msg}<p class="pj-nota" role="status">{msg}</p>{/if}
  <ul aria-label="Faixas">
    {#each lista?.faixas ?? [] as f (f.id)}
      <li class:atual={audio?.faixa.id === f.id}>
        <button title={`Tocar ${f.nome}`} aria-label={`Tocar ${f.nome}`} onclick={() => oncomando({ acao: 'tocar', faixa: f.id })}><Play size={13} /><span>{f.nome}</span></button>
      </li>
    {:else}
      <li class="pj-nota">Esta playlist está vazia.</li>
    {/each}
  </ul>
</section>

<style>
  .pj { display: flex; flex-direction: column; gap: 8px; }
  .pj-nota { margin: 0; color: var(--muted); font-size: 11.5px; line-height: 1.5; }
  .pj-controles, .pj-linha { display: flex; gap: 6px; align-items: center; }
  button { display: inline-flex; align-items: center; justify-content: center; gap: 4px; min-width: 30px; height: 30px; padding: 0 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); cursor: pointer; font: inherit; font-size: 12px; }
  button:hover:not(:disabled) { background: var(--hover); }
  button:disabled { opacity: 0.4; cursor: default; }
  .pj-txt { flex: none; }
  select, input { flex: 1; min-width: 0; height: 30px; padding: 0 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 12.5px; }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
  li button { width: 100%; justify-content: flex-start; min-width: 0; }
  li button span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
  li.atual button { border-color: var(--sage); color: var(--sage); }
</style>
