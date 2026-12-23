<script lang="ts">
  // Aviso legal ao abrir o app. Montado uma vez em main.ts (só na janela principal): não volta ao trocar de tela.
  // Fecha só em "Entendi": Esc e clique fora não fecham.
  import { onMount } from 'svelte';
  import { avisoLegalOculto, salvarAvisoLegalOculto } from '../preferencias';
  import TextoLegal from './TextoLegal.svelte';

  let aberto = $state(!avisoLegalOculto());
  let naoMostrar = $state(false);
  let caixa: HTMLDivElement | undefined = $state();
  let botao: HTMLButtonElement | undefined = $state();
  let antes: Element | null = null;

  onMount(() => {
    antes = document.activeElement;
    botao?.focus();
  });
  function entendi() {
    if (naoMostrar) salvarAvisoLegalOculto(true);
    aberto = false;
    if (antes instanceof HTMLElement) antes.focus();
  }
  function teclas(e: KeyboardEvent) {
    if (!aberto || !caixa) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
    } else if (e.key === 'Tab') {
      const fs = [...caixa.querySelectorAll<HTMLElement>('input, button')];
      const i = fs.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      fs[i < 0 ? 0 : (i + (e.shiftKey ? -1 : 1) + fs.length) % fs.length]?.focus();
    }
  }
</script>

<svelte:window onkeydowncapture={teclas} />

{#if aberto}
  <!-- clique fora não fecha nem tira o foco do aviso -->
  <div class="fundo" role="presentation" onmousedown={(e) => e.target === e.currentTarget && e.preventDefault()}>
    <div class="caixa" bind:this={caixa} role="dialog" aria-modal="true" aria-labelledby="legal-t" aria-describedby="legal-x">
      <h2 id="legal-t">Antes de jogar</h2>
      <TextoLegal id="legal-x" />
      <div class="pe">
        <label><input type="checkbox" bind:checked={naoMostrar} /> Não mostrar de novo</label>
        <button type="button" bind:this={botao} onclick={entendi}>Entendi</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .fundo { position: fixed; inset: 0; z-index: 100000; display: grid; place-items: center; background: rgba(0, 0, 0, 0.5); }
  .caixa { box-sizing: border-box; width: min(460px, calc(100vw - 32px)); max-height: calc(100vh - 32px); overflow-y: auto; padding: 18px 20px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel); color: var(--texto); box-shadow: var(--elev-3); }
  h2 { margin: 0 0 12px; font-family: var(--serif); font-weight: 400; font-size: 22px; }
  .pe { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 18px; }
  label { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; color: var(--texto-2); cursor: pointer; }
  input { margin: 0; accent-color: var(--sage); }
  button { padding: 8px 18px; border: 1px solid var(--sage); border-radius: var(--raio); background: var(--sage); color: var(--sobre-sage); font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
  button:hover { filter: brightness(1.08); }
  button:focus-visible, input:focus-visible { outline: 2px solid var(--sage); outline-offset: 2px; }
</style>
