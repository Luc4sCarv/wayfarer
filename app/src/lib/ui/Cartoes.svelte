<script lang="ts" module>
  export interface Cartao {
    id: string;
    nome: string;
    /** uma linha */
    resumo?: string;
    detalhes?: string;
    /** por que não pode ser escolhido */
    motivo?: string;
    /** id do livro (sigla e filtro quando há mais de um) */
    livro?: string;
  }
</script>

<script lang="ts">
  // Opções como cartões (nome, resumo, detalhes ao abrir), com busca quando há mais de 12. Visual do assistente (.assist).
  import { casa } from '../ficha/util';
  import { passaNoFiltro } from '../livros/mostrar';
  import FiltroLivro from './FiltroLivro.svelte';
  import Sigla from './Sigla.svelte';
  let { itens, marcados, rotulo, max, onescolher, onfoco }: {
    itens: Cartao[];
    marcados: readonly string[];
    rotulo: string;
    /** várias escolhas: no máximo `max` (o resto fica desligado, com o motivo) */
    max?: number;
    onescolher: (id: string) => void;
    onfoco?: (id: string) => void;
  } = $props();
  let busca = $state('');
  let livro = $state('');
  const comFonte = (i: Cartao) => (i.livro ? { fonte: { livro: i.livro } } : null);
  const visiveis = $derived(itens.filter((i) => casa(i.nome, busca) && passaNoFiltro(comFonte(i), livro)));
  const cheio = $derived(max !== undefined && marcados.length >= max);
</script>

{#if itens.length > 12}
  <div class="filtros">
    <input type="search" placeholder="Buscar" aria-label="Buscar {rotulo.toLowerCase()}" bind:value={busca} />
    <span class="mut peq">{visiveis.length} de {itens.length}</span>
  </div>
{/if}
{#if itens.some((i) => i.livro)}<FiltroLivro bind:valor={livro} rotulo="Filtrar {rotulo.toLowerCase()} por livro" />{/if}
{#if cheio}<p class="mut peq">Limite de {max} atingido: desmarque uma opção para trocar.</p>{/if}
<div class="chips cartoes" role="group" aria-label={rotulo}>
  {#each visiveis as i (i.id)}
    {@const on = marcados.includes(i.id)}
    <div class="cartao-op" class:on class:fora={!!i.motivo}>
      <button type="button" class="chip" class:on aria-pressed={on} disabled={!on && (!!i.motivo || cheio)} onclick={() => onescolher(i.id)} onfocus={() => onfoco?.(i.id)}>
        <span class="c-nome">{i.nome}<Sigla de={comFonte(i)} /></span>
        {#if i.resumo}<span class="c-res">{i.resumo}</span>{/if}
      </button>
      {#if i.motivo}<p class="alerta peq motivo-op">{i.motivo}</p>{/if}
      {#if i.detalhes}<details><summary>detalhes</summary><p>{i.detalhes}</p></details>{/if}
    </div>
  {:else}
    <p class="mut">Nada encontrado.</p>
  {/each}
</div>
