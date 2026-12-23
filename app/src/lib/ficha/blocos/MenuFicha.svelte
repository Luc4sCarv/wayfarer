<script lang="ts">
  // Engrenagem da ficha: tema, aparência, editar widgets, contas, janela, arquivo e "Ver como ameaça".
  import Palette from 'lucide-svelte/icons/palette';
  import Settings2 from 'lucide-svelte/icons/settings-2';
  import { TEMAS, type TemaEscolha } from '../../fichaUi';
  import { usarFicha } from '../contexto';
  import Aparencia from './Aparencia.svelte';

  const c = usarFicha();
  let pop = $state<'cfg' | 'apar' | null>(null);
  const classica = $derived(c.temaAtivo === 'classica');
  function abrir(e: Event) {
    e.stopPropagation();
    pop = pop ? null : 'cfg';
  }
</script>

<svelte:window onclick={() => (pop = null)} onkeydown={(e) => e.key === 'Escape' && (pop = null)} />

<div class="pop-wrap">
  <button type="button" class="icone" aria-label="Configurações da ficha" aria-haspopup="true" aria-expanded={pop !== null} onclick={abrir}><Settings2 size={16} /></button>
  {#if pop === 'apar'}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="pop dir" onclick={(e) => e.stopPropagation()}>
      <button type="button" class="item" onclick={() => (pop = 'cfg')}>← Configurações</button>
      <Aparencia />
    </div>
  {:else if pop === 'cfg'}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="pop dir" onclick={(e) => e.stopPropagation()}>
      <label class="item">Tema
        <select aria-label="Tema da ficha" value={c.tema} onchange={(e) => c.setTema(e.currentTarget.value as TemaEscolha)}>
          {#each TEMAS as t}<option value={t.id}>{t.rotulo}</option>{/each}
        </select>
      </label>
      <button type="button" class="item" onclick={() => (pop = 'apar')}><Palette size={14} /> Aparência…</button>
      <button
        type="button"
        class="item"
        disabled={classica}
        title={classica ? 'A Ficha clássica tem o arranjo fixo da ficha original; troque de tema para editar os widgets' : 'Reordenar, redimensionar e ocultar os blocos da ficha (cada tema tem o seu arranjo)'}
        onclick={() => { pop = null; c.setEditandoLayout(true); }}>Editar widgets</button>
      <label class="item"><input type="checkbox" checked={c.contas} onchange={c.alternarContas} /> Mostrar contas na ficha</label>
      <button type="button" class="item" title="Bloco de estatísticas de ameaça gerado desta ficha" onclick={() => { pop = null; c.verAmeaca(); }}>Ver como ameaça</button>
      {#if c.podeJanela}
        <button type="button" class="item" onclick={c.abrirJanela}>Abrir em janela separada</button>
      {/if}
      <button type="button" class="item" onclick={c.exportar}>Exportar JSON</button>
      <label class="item">Importar JSON <input type="file" accept="application/json,.json" onchange={c.importar} /></label>
      <button type="button" class="item" onclick={c.nova}>Nova ficha (descarta esta)</button>
      <small class="mut">Salvamento automático.</small>
    </div>
  {/if}
</div>
