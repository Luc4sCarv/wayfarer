<script lang="ts">
  // Mini-menu de sussurros do chat: pílula "Para: Todos" com seta; a lista abre para cima. Escolher alguém põe o chat em modo sussurro.
  import { ChevronUp } from 'lucide-svelte';
  import type { AlvoSussurro } from './chat';
  import { totalNaoLidas, type NaoLidas } from './sussurros';

  let { alvos, destino, naoLidas, onescolher }: {
    alvos: AlvoSussurro[];
    destino: AlvoSussurro | null;
    naoLidas: NaoLidas;
    onescolher: (a: AlvoSussurro | null) => void;
  } = $props();

  let aberto = $state(false);
  let raiz: HTMLDivElement | undefined = $state();
  const total = $derived(totalNaoLidas(naoLidas));

  function escolher(a: AlvoSussurro | null) {
    aberto = false;
    onescolher(a);
  }
  $effect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (raiz && !raiz.contains(e.target as Node)) aberto = false;
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        aberto = false;
        e.stopPropagation();
      }
    };
    window.addEventListener('pointerdown', fora, true);
    window.addEventListener('keydown', tecla, true);
    return () => {
      window.removeEventListener('pointerdown', fora, true);
      window.removeEventListener('keydown', tecla, true);
    };
  });
</script>

<div class="sus" bind:this={raiz}>
  <button
    class="pilula"
    class:ativa={!!destino}
    aria-haspopup="menu"
    aria-expanded={aberto}
    title="Escolher para quem a mensagem vai (Todos ou um sussurro)"
    onclick={() => (aberto = !aberto)}
  >
    <span class="rot">Para: {destino ? destino.nome : 'Todos'}</span>
    {#if total > 0}<span class="selo" role="status" aria-label="{total} sussurro(s) não lido(s)">{total}</span>{/if}
    <ChevronUp size={13} />
  </button>
  {#if aberto}
    <ul class="lista" role="menu" aria-label="Enviar para">
      <li role="none">
        <button role="menuitemradio" aria-checked={!destino} class:atual={!destino} onclick={() => escolher(null)}>Todos</button>
      </li>
      {#each alvos as a (a.id)}
        <li role="none">
          <button role="menuitemradio" aria-checked={destino?.id === a.id} class:atual={destino?.id === a.id} onclick={() => escolher(a)}>
            <span class="nome">{a.nome}</span>
            {#if naoLidas[a.id]?.n}<span class="selo" aria-label="{naoLidas[a.id].n} não lido(s)">{naoLidas[a.id].n}</span>{/if}
          </button>
        </li>
      {:else}
        <li class="vazio">Ninguém conectado para sussurrar.</li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .sus { position: relative; flex: none; }
  .pilula { display: inline-flex; align-items: center; gap: 5px; max-width: 170px; padding: 5px 9px; border: 1px solid var(--borda); border-radius: 999px; background: var(--campo); color: var(--texto-2); font: inherit; font-size: 12px; cursor: pointer; }
  .pilula:hover { background: var(--hover); }
  .pilula.ativa { border-color: var(--aviso); color: var(--aviso); }
  .rot { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .selo { display: inline-grid; place-items: center; min-width: 16px; height: 16px; padding: 0 4px; border-radius: 999px; background: var(--aviso); color: var(--janela); font-size: 10.5px; font-weight: 700; }
  .lista { position: absolute; left: 0; bottom: calc(100% + 4px); z-index: 20; list-style: none; margin: 0; padding: 4px; min-width: 150px; max-height: 240px; overflow-y: auto; background: var(--painel); border: 1px solid var(--borda-forte); border-radius: var(--raio); box-shadow: 0 6px 20px rgba(0, 0, 0, 0.4); }
  .lista button { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; padding: 6px 8px; border: 0; border-radius: var(--raio-p); background: none; color: var(--texto); font: inherit; font-size: 12.5px; text-align: left; cursor: pointer; }
  .lista button:hover { background: var(--menu-hover); }
  .lista button.atual { color: var(--sage); font-weight: 600; }
  .nome { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .vazio { padding: 6px 8px; font-size: 12px; color: var(--muted); }
</style>
