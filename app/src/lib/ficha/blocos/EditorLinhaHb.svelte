<script module lang="ts">
  let ultimoFocado = 0;
</script>

<script lang="ts">
  // Painel de edição de uma linha criada na ficha (Y14): nome e todos os dados do ataque/poder/magia/item.
  // Edita a cópia que fica em ficha.homebrew; cada alteração recalcula a ficha.
  import { onMount } from 'svelte';
  import CamposHb from '../../ui/CamposHb.svelte';
  import { usarFicha } from '../contexto';

  let { id, foco = false }: { id: string; foco?: boolean } = $props();
  const c = usarFicha();
  const e = $derived(c.ficha.homebrew?.find((x) => x.id === id));
  let raiz: HTMLElement | undefined = $state();
  onMount(() => {
    const n = c.novoHb;
    if (!foco && !(n && n.id === id && n.n !== ultimoFocado)) return;
    if (n) ultimoFocado = n.n;
    const campo = raiz?.querySelector<HTMLInputElement>('input[type="text"]');
    campo?.focus();
    campo?.select();
  });
</script>

{#if e}
  <div class="hb-lin" bind:this={raiz} data-testid="hb-editor-{id}" role="group" aria-label="Editar {e.nome || 'linha'}">
    <CamposHb {e} naFicha prefixo="hbl-{id}" aoMudar={() => c.homebrewMudou(id)} />
    <div class="hb-bt">
      <button type="button" class="mini" onclick={() => c.salvarHomebrewNaBiblioteca(id)} title="Guarda uma cópia na biblioteca de homebrew (Configurações) para reutilizar ou enviar a outros">Salvar na biblioteca</button>
      <button type="button" class="mini" onclick={() => c.removerHomebrew(id)}>Remover da ficha</button>
    </div>
  </div>
{/if}

<style>
  .hb-lin { display: grid; gap: 6px; }
  .hb-bt { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
</style>
