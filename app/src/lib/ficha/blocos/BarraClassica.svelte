<script lang="ts">
  // Barra mínima acima da Ficha clássica (a ficha original não tem esses controles): voltar, Jogar/Editar, subir de nível, avisos e engrenagem.
  import ArrowLeft from 'lucide-svelte/icons/arrow-left';
  import TriangleAlert from 'lucide-svelte/icons/triangle-alert';
  import { usarFicha } from '../contexto';
  import MenuFicha from './MenuFicha.svelte';

  const c = usarFicha();
  const d = $derived(c.d);
  const rotulo = $derived(c.rotuloVoltar.replace(/^←\s*/, ''));
  const dicaXp = $derived(c.xpProximo ? `XP ${c.ficha.xp} / ${c.xpProximo.xp} para o ${c.xpProximo.nivel}º nível${c.xpProximo.alcancou ? ' (alcançado)' : ''}` : 'Nível máximo');
  let avisos = $state(false);
</script>

<svelte:window onclick={() => (avisos = false)} />

<div class="barra-classica">
  <button type="button" class="icone" onclick={c.voltar} title={rotulo} aria-label={rotulo}><ArrowLeft size={16} /></button>
  <div class="seg" role="group" aria-label="Modo da ficha">
    <button type="button" aria-pressed={c.modo === 'jogar'} class:on={c.modo === 'jogar'} onclick={() => c.setModo('jogar')}>Jogar</button>
    <button type="button" aria-pressed={c.modo === 'editar'} class:on={c.modo === 'editar'} onclick={() => c.setModo('editar')}>Editar</button>
  </div>
  <span class="sp"></span>
  <span class="mut peq" title={dicaXp}>Nível {d.nivel}</span>
  <button type="button" class="subir" class:destaque={c.xpProximo?.alcancou} disabled={!d.niveisClasse.length} title={dicaXp} onclick={c.subirNivel}>{c.temRascunhoNivel ? 'Continuar subida' : 'Subir de nível'}</button>
  {#if c.podeDesfazerNivel}<button type="button" class="mini" title="Remove o último nível ganho pelo assistente" onclick={c.desfazerNivel}>Desfazer nível</button>{/if}
  {#if d.avisos.length}
    <div class="pop-wrap">
      <button type="button" class="chip-btn aviso-btn" aria-haspopup="true" aria-expanded={avisos} onclick={(e) => { e.stopPropagation(); avisos = !avisos; }}><TriangleAlert size={13} /> {d.avisos.length}</button>
      {#if avisos}
        <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
        <div class="pop esq" onclick={(e) => e.stopPropagation()}>
          <b>Avisos ({d.avisos.length})</b>
          <ul class="notas">{#each d.avisos as a}<li>{a}</li>{/each}</ul>
        </div>
      {/if}
    </div>
  {/if}
  <MenuFicha />
</div>
