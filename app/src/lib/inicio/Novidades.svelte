<script lang="ts">
  // "O que há de novo": abre sozinha uma vez depois de o app se atualizar (nunca com uma mesa aberta, `adiar`),
  // e pelo botão "Todas as versões" em Configurações > Atualizações.
  import { onMount } from 'svelte';
  import { TODAS, VERSAO_APP, marcarVista, novidadesAoAbrir, type Notas } from '../novidades';
  import NotasVersao from './NotasVersao.svelte';

  let { adiar = false }: { adiar?: boolean } = $props();
  let lista = $state<Notas[]>([]);
  let todas = $state(false);
  let caixa: HTMLDialogElement | undefined = $state();
  const mostradas = $derived(todas ? TODAS : lista);
  // espera o aviso legal e outras janelas da abertura saírem da frente
  let livre = $state(false);
  const aberta = $derived(mostradas.length > 0 && (todas || (!adiar && livre)));

  onMount(() => {
    // sozinha só no app instalado: as suítes no navegador recriam o perfil a toda hora
    lista = '__TAURI_INTERNALS__' in window ? novidadesAoAbrir() : [];
    if (!lista.length) marcarVista();
    const t = setInterval(() => {
      livre = ![...document.querySelectorAll('dialog[open]')].some((d) => d !== caixa);
      if (livre || !lista.length) clearInterval(t);
    }, 600);
    const f = () => (todas = true);
    window.addEventListener('wayfarer-novidades', f);
    return () => {
      clearInterval(t);
      window.removeEventListener('wayfarer-novidades', f);
    };
  });
  $effect(() => {
    if (aberta && caixa && !caixa.open) caixa.showModal();
  });
  function fechar() {
    caixa?.close();
    marcarVista();
    lista = [];
    todas = false;
  }
</script>

{#if aberta}
  <dialog bind:this={caixa} class="novidades" aria-labelledby="novidades-t" oncancel={(e) => { e.preventDefault(); fechar(); }}>
    <header>
      <h2 id="novidades-t">{todas ? 'Novidades de todas as versões' : lista.length > 1 ? 'O que há de novo' : `O que há de novo na ${VERSAO_APP}`}</h2>
      {#if !todas}<p class="sub">O Wayfarer foi atualizado. Suas fichas, campanhas e mundos continuam.</p>{/if}
    </header>
    <div class="corpo">
      {#each mostradas as n (n.versao)}
        <NotasVersao notas={n} titulo={todas || mostradas.length > 1} />
      {/each}
    </div>
    <div class="acoes">
      {#if !todas}<button type="button" onclick={() => (todas = true)}>Todas as versões</button>{:else if lista.length}<button type="button" onclick={() => (todas = false)}>Só as novas</button>{/if}
      <button type="button" class="pri" onclick={fechar}>Entendi</button>
    </div>
  </dialog>
{/if}

<style>
  dialog { width: 560px; max-width: 92vw; max-height: 86vh; box-sizing: border-box; padding: 0; border: 1px solid var(--borda); border-radius: var(--raio-g); background: var(--painel); color: var(--texto); box-shadow: var(--elev-3); }
  dialog[open] { display: flex; flex-direction: column; }
  dialog::backdrop { background: rgba(0, 0, 0, 0.6); }
  header { padding: 22px 24px 10px; }
  h2 { margin: 0; font-family: var(--serif); font-weight: 400; font-size: 26px; }
  .sub { margin: 6px 0 0; font-size: 13px; color: var(--muted); }
  .corpo { flex: 1; min-height: 0; overflow-y: auto; padding: 6px 24px 10px; display: flex; flex-direction: column; gap: 22px; }
  .corpo > :global(* + *) { padding-top: 18px; border-top: 1px solid var(--borda); }
  .acoes { display: flex; justify-content: flex-end; gap: 10px; padding: 14px 24px 20px; border-top: 1px solid var(--borda); }
  button { padding: 9px 14px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--menu); color: var(--texto); font: inherit; font-size: 13px; cursor: pointer; }
  button:hover { background: var(--hover); }
  .pri { background: var(--sage); border-color: var(--sage); color: var(--sobre-sage); font-weight: 600; }
  button:focus-visible { outline: 2px solid var(--sage); outline-offset: 2px; }
</style>
