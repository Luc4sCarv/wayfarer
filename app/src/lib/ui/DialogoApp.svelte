<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { registrarDialogo, type PedidoDialogo } from './confirmar';

  let atual = $state<{ pedido: PedidoDialogo; resolver: (ok: boolean) => void } | null>(null);
  let caixa: HTMLDivElement | undefined = $state();

  onMount(() => {
    registrarDialogo(async (a) => {
      atual = a;
      if (a) {
        await tick();
        const alvo = a.pedido.perigo && a.pedido.cancelar ? '.cancelar' : '.principal';
        caixa?.querySelector<HTMLButtonElement>(alvo)?.focus();
      }
    });
    return () => registrarDialogo(null);
  });

  function teclas(e: KeyboardEvent) {
    if (!atual) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      // o Esc é só do diálogo: os outros ouvintes da janela (Homebrew, mesa) rodariam com ele já fora da tela
      e.stopImmediatePropagation();
      atual.resolver(false);
    } else if (e.key === 'Tab' && caixa) {
      const bs = [...caixa.querySelectorAll<HTMLButtonElement>('button')];
      const i = bs.indexOf(document.activeElement as HTMLButtonElement);
      e.preventDefault();
      bs[(i + (e.shiftKey ? -1 : 1) + bs.length) % bs.length]?.focus();
    }
  }
</script>

<svelte:window onkeydowncapture={teclas} />

{#if atual}
  <div class="fundo" role="presentation">
    <div class="caixa" bind:this={caixa} role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-x">
      <h2 id="dlg-t">{atual.pedido.titulo}</h2>
      <p id="dlg-x">{atual.pedido.texto}</p>
      <div class="botoes">
        {#if atual.pedido.cancelar}<button class="cancelar" onclick={() => atual?.resolver(false)}>{atual.pedido.cancelar}</button>{/if}
        <button class="principal" class:perigo={atual.pedido.perigo} onclick={() => atual?.resolver(true)}>{atual.pedido.confirmar}</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .fundo { position: fixed; inset: 0; z-index: 100000; display: grid; place-items: center; background: rgba(0, 0, 0, 0.5); pointer-events: auto; }
  .caixa { width: min(420px, calc(100vw - 32px)); padding: 18px 20px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel); color: var(--texto); box-shadow: 0 12px 40px rgba(0, 0, 0, 0.45); box-shadow: var(--elev-3); }
  h2 { margin: 0 0 8px; font-family: var(--serif); font-weight: 400; font-size: 20px; }
  p { margin: 0 0 16px; font-size: 13.5px; line-height: 1.5; white-space: pre-line; overflow-wrap: anywhere; }
  .botoes { display: flex; justify-content: flex-end; gap: 8px; }
  button { padding: 7px 14px; border-radius: var(--raio); border: 1px solid var(--borda); background: none; color: var(--texto); font: inherit; font-size: 13px; cursor: pointer; }
  button:hover { background: var(--hover); }
  .principal { background: var(--sage); border-color: var(--sage); color: var(--sobre-sage); font-weight: 600; }
  .principal:hover { background: var(--sage); filter: brightness(1.08); }
  .principal.perigo { background: var(--erro); border-color: var(--erro); color: #fff; }
  button:focus-visible { outline: 2px solid var(--sage); outline-offset: 2px; }
</style>
