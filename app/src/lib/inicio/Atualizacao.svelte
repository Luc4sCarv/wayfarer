<script lang="ts">
  // "Há uma versão nova": aparece por cima do app, nunca com uma mesa aberta (`adiar`).
  import { onMount } from 'svelte';
  import { atualizacao, deixarParaDepois, instalar, procurar, procuraAoAbrir } from '../atualizacao.svelte';
  import { podeSair } from '../ui/guardaSaida';
  import { lerNotas } from '../novidades';
  import NotasVersao from './NotasVersao.svelte';

  let { adiar = false }: { adiar?: boolean } = $props();
  const aberta = $derived(!!atualizacao.nova && (!adiar || atualizacao.instalando));
  let caixa: HTMLDialogElement | undefined = $state();

  onMount(() => {
    if (!procuraAoAbrir()) return;
    const t = setTimeout(() => void procurar(), 3000);
    return () => clearTimeout(t);
  });
  $effect(() => {
    if (aberta) caixa?.showModal();
  });
  async function atualizar() {
    if (await podeSair()) await instalar();
  }
</script>

{#if aberta && atualizacao.nova}
  <dialog bind:this={caixa} aria-labelledby="atualizacao-t" oncancel={(e) => { e.preventDefault(); if (!atualizacao.instalando) deixarParaDepois(); }}>
    <h2 id="atualizacao-t">Versão {atualizacao.nova.versao} disponível</h2>
    {#if atualizacao.nova.notas}<div class="notas"><NotasVersao notas={lerNotas(atualizacao.nova.versao, atualizacao.nova.notas)} titulo={false} /></div>{/if}
    <p>O Wayfarer fecha, atualiza e abre de novo. Suas fichas e campanhas continuam. Todos na mesa precisam da mesma versão.</p>
    {#if atualizacao.instalando}
      <p role="status">{atualizacao.progresso === null ? 'Baixando...' : atualizacao.progresso < 100 ? `Baixando: ${atualizacao.progresso}%` : 'Instalando...'}</p>
      <progress max="100" value={atualizacao.progresso ?? undefined}></progress>
    {:else}
      {#if atualizacao.erro}<p class="erro" role="alert">{atualizacao.erro}</p>{/if}
      <div class="acoes">
        <button type="button" onclick={deixarParaDepois}>Agora não</button>
        <button type="button" class="pri" onclick={atualizar}>{atualizacao.erro ? 'Tentar de novo' : 'Atualizar'}</button>
      </div>
    {/if}
  </dialog>
{/if}

<style>
  dialog { width: 500px; max-width: 92vw; box-sizing: border-box; padding: 24px; border: 1px solid var(--borda); border-radius: var(--raio-g); background: var(--painel); color: var(--texto); box-shadow: var(--elev-3); }
  dialog::backdrop { background: rgba(0, 0, 0, 0.6); }
  h2 { margin: 0 0 12px; font-family: var(--serif); font-weight: 400; font-size: 24px; }
  p { margin: 0 0 14px; font-size: 13px; line-height: 1.5; color: var(--texto-2); }
  .notas { max-height: 40vh; overflow-y: auto; margin-bottom: 14px; padding: 12px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel-2); overflow-wrap: anywhere; }
  .erro { color: var(--erro); }
  progress { width: 100%; accent-color: var(--sage); }
  .acoes { display: flex; justify-content: flex-end; gap: 10px; }
  button { padding: 9px 14px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--menu); color: var(--texto); font: inherit; font-size: 13px; cursor: pointer; }
  button:hover { background: var(--hover); }
  .pri { background: var(--sage); border-color: var(--sage); color: var(--sobre-sage); font-weight: 600; }
  button:focus-visible { outline: 2px solid var(--sage); outline-offset: 2px; }
</style>
