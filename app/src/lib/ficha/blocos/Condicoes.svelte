<script lang="ts">
  import X from 'lucide-svelte/icons/x';
  import { catalogo } from '../../conteudo';
  import { mudarCondicoes } from '../../regras/danoFicha';
  import type { Ficha } from '../../regras/tipos';
  import { usarFicha } from '../contexto';

  const c = usarFicha();
  const ficha = $derived(c.ficha);
  const d = $derived(c.d);
  const condDisponiveis = $derived(Object.values(catalogo.condicoes).filter((x) => !x.faltando && !ficha.condicoes.includes(x.id)));
  const nomeCond = (id: string) => catalogo.condicoes[id]?.nome ?? id;
  /** quem sustenta cada condição (magias) acompanha na hora: tirar e pôr de novo é "à mão" */
  function mudar(condicoes: string[]) {
    mudarCondicoes(ficha, $state.snapshot(ficha) as Ficha, condicoes);
  }
  function addCondicao(e: Event) {
    const sel = e.currentTarget as HTMLSelectElement;
    if (sel.value && !ficha.condicoes.includes(sel.value)) mudar([...ficha.condicoes, sel.value]);
    sel.value = '';
  }
</script>

<section class="bloco">
  <h2>Condições</h2>
  <div class="chips">
    {#each ficha.condicoes as id}
      <span class="chip" title={catalogo.condicoes[id]?.descricao}>{nomeCond(id)}<button type="button" aria-label="Remover {nomeCond(id)}" onclick={() => mudar(ficha.condicoes.filter((x) => x !== id))}><X size={11} /></button></span>
    {:else}
      <span class="vazio">Nenhuma condição.</span>
    {/each}
  </div>
  <select class="add-cond" aria-label="Adicionar condição" onchange={addCondicao}>
    <option value="">Adicionar condição…</option>
    {#each condDisponiveis as c}<option value={c.id}>{c.nome}</option>{/each}
  </select>
  {#if d.notasCondicoes.length}<ul class="notas">{#each d.notasCondicoes as n}<li>{n}</li>{/each}</ul>{/if}
</section>
