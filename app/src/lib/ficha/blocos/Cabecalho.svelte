<script lang="ts">
  import ArrowLeft from 'lucide-svelte/icons/arrow-left';
  import TriangleAlert from 'lucide-svelte/icons/triangle-alert';
  import { catalogo } from '../../conteudo';
  import { rolarTeste } from '../../rolagensFicha';
  import { gastarNoTeste } from '../../regras/usosAtaque';
  import { usarFicha } from '../contexto';
  import { num, sa } from '../util';
  import MenuFicha from './MenuFicha.svelte';
  import Sigla from '../../ui/Sigla.svelte';
  
  const c = usarFicha();
  const ficha = $derived(c.ficha);
  const d = $derived(c.d);
  const modo = $derived(c.modo);
  const raca = $derived(catalogo.racas[ficha.racaId]);
  const origem = $derived(catalogo.origens[ficha.origemId]);
  const classe = $derived(catalogo.classes[ficha.classeId]);
  const deus = $derived(catalogo.deuses[ficha.divindadeId]);
  const iniciativa = $derived(d.pericias.find((p) => p.id === 'iniciativa'));
  const classesTexto = $derived(d.niveisClasse.length > 1 ? d.niveisClasse.map((n) => `${catalogo.classes[n.classe]?.nome ?? n.classe} ${n.nivel}`).join(' / ') : (classe?.nome ?? '—'));
  const dicaXp = $derived(c.xpProximo ? `XP ${ficha.xp} / ${c.xpProximo.xp} para o ${c.xpProximo.nivel}º nível${c.xpProximo.alcancou ? ' (alcançado)' : ''}` : 'Nível máximo');
  const rotulo = $derived(c.rotuloVoltar.replace(/^←\s*/, ''));
  let pop = $state<'avisos' | null>(null);
  function rolarIniciativa() {
    if (!iniciativa) return;
    const r = rolarTeste(iniciativa.nome, iniciativa.calculo.total);
    gastarNoTeste(ficha, d, 'iniciativa', iniciativa.nome);
    c.emitir(r);
  }
  function abrirPop(p: 'avisos', e: Event) {
    e.stopPropagation();
    pop = pop === p ? null : p;
  }
</script>

<svelte:window onclick={() => (pop = null)} onkeydown={(e) => e.key === 'Escape' && (pop = null)} />

{#snippet avisosBt()}
  {#if d.avisos.length}
    <div class="pop-wrap">
      <button type="button" class="chip-btn aviso-btn" aria-haspopup="true" aria-expanded={pop === 'avisos'} onclick={(e) => abrirPop('avisos', e)}><TriangleAlert size={13} /> {d.avisos.length}</button>
      {#if pop === 'avisos'}
        <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
        <div class="pop esq" onclick={(e) => e.stopPropagation()}>
          <b>Avisos ({d.avisos.length})</b>
          <ul class="notas">{#each d.avisos as a}<li>{a}</li>{/each}</ul>
        </div>
      {/if}
    </div>
  {/if}
{/snippet}

<section class="id-caixa" aria-label="Identificação">
  <div class="id-corpo">
    <div class="id-l1">
      <button type="button" class="icone" onclick={c.voltar} title={rotulo} aria-label={rotulo}><ArrowLeft size={16} /></button>
      <input class="nome" type="text" placeholder="Nome do personagem" aria-label="Nome do personagem" bind:value={ficha.nome} />
      <div class="seg" role="group" aria-label="Modo da ficha">
        <button type="button" aria-pressed={modo === 'jogar'} class:on={modo === 'jogar'} onclick={() => c.setModo('jogar')}>Jogar</button>
        <button type="button" aria-pressed={modo === 'editar'} class:on={modo === 'editar'} onclick={() => c.setModo('editar')}>Editar</button>
      </div>
      <MenuFicha />
    </div>
    <div class="id-campos">
      <label class="hc"><span class="rot">Jogador</span><input type="text" aria-label="Jogador" bind:value={ficha.jogador} /></label>
      <label class="hc"><span class="rot">XP</span><input type="number" min="0" aria-label="XP" value={ficha.xp} oninput={(e) => (ficha.xp = Math.max(0, num(e)))} /></label>
      <div class="hc"><span class="rot">Nível</span><span class="v" title={dicaXp}>{d.nivel}</span></div>
      <div class="hc">
        <span class="rot">Progressão</span>
        <div class="botoes-nivel">
          <button type="button" class="subir" class:destaque={c.xpProximo?.alcancou} disabled={!classe} title={classe ? dicaXp : "Escolha uma classe primeiro (modo Editar)"} onclick={c.subirNivel}>{c.temRascunhoNivel ? 'Continuar subida' : 'Subir de nível'}</button>
          {#if c.podeDesfazerNivel}<button type="button" class="mini" title="Remove o último nível ganho pelo assistente" onclick={c.desfazerNivel}>Desfazer nível</button>{/if}
        </div>
      </div>
      <div class="hc"><span class="rot">Raça<Sigla de={raca} /></span><span class="v" title={raca?.nome}>{raca?.nome ?? '—'}</span></div>
      <div class="hc"><span class="rot">Classe<Sigla de={classe} /></span><span class="v" title={classesTexto}>{classesTexto}</span></div>
      <div class="hc"><span class="rot">Origem<Sigla de={origem} /></span><span class="v" title={origem?.nome}>{origem?.nome ?? 'Sem origem'}</span></div>
      <div class="hc"><span class="rot">Divindade<Sigla de={deus} /></span><span class="v" title={deus?.nome}>{deus?.nome ?? 'Sem divindade'}</span></div>
    </div>
    <div class="id-l3">
      {#if iniciativa}
        <button type="button" class="inic" data-conta={iniciativa.calculo.texto} onclick={rolarIniciativa}>Iniciativa {sa(iniciativa.calculo.total)}</button>
      {/if}
      {@render avisosBt()}
    </div>
  </div>
</section>
