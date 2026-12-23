<script lang="ts">
  import { catalogo } from '../../conteudo';
  import { usarFicha } from '../contexto';
  import { setTxt } from '../util';
  import { MAX_HISTORIA_RESUMO } from '../../regras/molduras';

  const c = usarFicha();
  const ficha = $derived(c.ficha);
  const deus = $derived(catalogo.deuses[ficha.divindadeId]);
</script>

{#snippet corpo()}
  <label class="campo"><span class="rot">Jogador</span><input type="text" bind:value={ficha.jogador} /></label>
  <label class="campo"><span class="rot">Aparência</span><textarea rows="4" aria-label="Aparência" placeholder="Aparência do personagem" value={ficha.aparencia ?? ''} oninput={(e) => setTxt(ficha, 'aparencia', e)}></textarea></label>
  <label class="campo"><span class="rot">Resumo público da história</span><textarea rows="3" maxlength={MAX_HISTORIA_RESUMO} aria-label="Resumo público da história" placeholder="O que os outros jogadores podem saber" value={ficha.historiaResumo ?? ''} oninput={(e) => (ficha.historiaResumo = e.currentTarget.value)}></textarea></label>
  <label class="campo"><span class="rot">História completa (você e o mestre)</span><textarea rows="6" aria-label="História" placeholder="História do personagem" value={ficha.historia ?? ''} oninput={(e) => setTxt(ficha, 'historia', e)}></textarea></label>
  <h3>Divindade</h3>
  {#if deus}
    <p><b>{deus.nome}</b>{#if deus.arma_preferida} · arma preferida: {catalogo.armas[deus.arma_preferida]?.nome ?? deus.arma_preferida}{/if}</p>
    {#if deus.crencas_objetivos}<p><span class="mut">Crenças e objetivos:</span> {deus.crencas_objetivos}</p>{/if}
    <p><span class="mut">Obrigações e restrições:</span> {deus.obrigacoes_restricoes ?? '—'}</p>
  {:else}
    <p class="vazio">Sem divindade. Escolha em Editar › Identidade.</p>
  {/if}
  {#if ficha.historico?.length}
    <h3>Histórico de escolhas</h3>
    <ul class="historico">
      {#each ficha.historico as h, i (i)}<li><span class="mut">{h.fonte}</span> → {h.escolha}</li>{/each}
    </ul>
  {/if}
{/snippet}

<section class="bloco painel-w" aria-label="Sobre o personagem">
  <h2>Sobre o personagem</h2>
  {@render corpo()}
</section>
