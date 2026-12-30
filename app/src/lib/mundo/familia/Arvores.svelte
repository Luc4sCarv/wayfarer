<script lang="ts" module>
  export type QualArvore = 'familia' | 'relacoes';
</script>

<script lang="ts">
  // A aba "Árvore": a família (genealógica) e as relações de qualquer coisa do mundo.
  import { untrack } from 'svelte';
  import type { Oficina } from '../oficina.svelte';
  import ArvoreDeRelacoes from './ArvoreDeRelacoes.svelte';
  import Genealogia from './Genealogia.svelte';

  let { oficina, onabrirentrada, onaviso }: {
    oficina: Oficina;
    onabrirentrada: (id: string) => void;
    onaviso: (texto: string, desfaz?: boolean) => void;
  } = $props();
  let qual = $state<QualArvore>(untrack(() => oficina.qualArvore));
  function ver(q: QualArvore) {
    qual = oficina.qualArvore = q;
  }
</script>

{#snippet vistas()}
  <div class="vistas" role="group" aria-label="Qual árvore" data-abas>
    <button type="button" class="mu-b" aria-pressed={qual === 'familia'} aria-current={qual === 'familia'} title="Pais, filhos, casamentos" onclick={() => ver('familia')}>Família</button>
    <button type="button" class="mu-b" aria-pressed={qual === 'relacoes'} aria-current={qual === 'relacoes'} title="Amigos, inimigos, facções, lugares... e as relações que você criar" onclick={() => ver('relacoes')}>Relações</button>
  </div>
{/snippet}

{#if qual === 'familia'}<Genealogia {oficina} {vistas} {onabrirentrada} {onaviso} />
{:else}<ArvoreDeRelacoes {oficina} {vistas} {onabrirentrada} {onaviso} />{/if}

<style>
  .vistas { display: flex; margin-right: 4px; }
  .vistas .mu-b { border-radius: 0; }
  .vistas .mu-b:first-child { border-radius: var(--raio-p) 0 0 var(--raio-p); }
  .vistas .mu-b:last-child { border-left: 0; border-radius: 0 var(--raio-p) var(--raio-p) 0; }
  .vistas .mu-b[aria-pressed='true'] { background: var(--sel); color: var(--sage); }
</style>
