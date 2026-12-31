<script lang="ts">
  // O que um poder ou habilidade pede para escolher (arma do Foco em Arma, magia, perícia do parceiro...).
  import { carregarMagias, catalogo } from '../../conteudo';
  import { guardarEscolha, opcoesDaEscolha, pedeMagias } from '../../regras/escolhasDePoder';
  import type { Escolha } from '../../regras/poderesConta';
  import { lerPoderEscolhido } from '../../regras/poderEscolhido';
  import type { Catalogo, Derivados, Ficha } from '../../regras/tipos';
  import { sufixoLivro } from '../../livros/mostrar';

  interface Props {
    ficha: Ficha;
    d: Derivados;
    /** recebe quem guarda as respostas (a ficha ou o rascunho da criação) */
    mudar: (fn: (alvo: { escolhasPoder?: Record<string, string[]> }) => void) => void;
    /** só estas; sem isto, todas as da ficha */
    lista?: Escolha[];
    legenda?: string;
    /** mostra o texto do poder ou da magia escolhida */
    comTexto?: boolean;
    cat?: Catalogo;
  }
  let { ficha, d, mudar, lista, legenda = 'Escolhas dos poderes', comTexto = false, cat = catalogo }: Props = $props();
  const escolhas = $derived(lista ?? d.poderes.escolhas);

  // as listas de magias e escolas só existem com o catálogo delas carregado
  let comMagias = $state(0);
  $effect(() => {
    if (!comMagias && escolhas.some(pedeMagias)) void carregarMagias().then(() => (comMagias = 1));
  });

  const opcoes = (e: Escolha, _carregadas: number) => opcoesDaEscolha(e, ficha, d, cat);
  const texto = (e: Escolha, _carregadas: number) =>
    !comTexto || !e.valor ? '' : e.de.startsWith('magia') ? (cat.magias[e.valor]?.descricao ?? '') : e.de.startsWith('poder') ? (lerPoderEscolhido(e.valor, cat)?.def.descricao ?? '') : '';
</script>

{#if escolhas.length}
  <fieldset class="escolhas-poder" data-testid="escolhas-poder">
    <legend>{legenda}</legend>
    {#each escolhas as e (`${e.chave}#${e.indice}`)}
      <label class:falta={!e.valor}>
        <span>{e.fonte}: {e.rotulo}</span>
        <select aria-label="{e.fonte}: {e.rotulo}" value={e.valor} onchange={(ev) => { const v = ev.currentTarget.value; mudar((f) => guardarEscolha(f, e, v)); }}>
          <option value="">(escolher)</option>
          {#each opcoes(e, comMagias) as o (o.id)}<option value={o.id} disabled={o.travada}>{o.nome}{sufixoLivro(o)}</option>{/each}
        </select>
      </label>
      {#if texto(e, comMagias)}<p class="texto">{texto(e, comMagias)}</p>{/if}
    {/each}
  </fieldset>
{/if}

<style>
  .escolhas-poder { display: flex; flex-direction: column; gap: 3px; margin: 0 0 6px; padding: 4px 8px 6px; border: 1px solid var(--f-linha); border-radius: var(--f-raio); min-width: 0; }
  legend { font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--f-muted); padding: 0 4px; }
  label { display: flex; flex-direction: row; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 2px 8px; font-size: 12.5px; margin: 0; }
  label.falta span { color: var(--f-aviso); }
  select { max-width: 100%; min-width: 0; }
  .texto { margin: 0 0 4px; font-size: 12px; color: var(--f-muted); }
</style>
