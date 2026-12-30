<script lang="ts">
  import Cartao from '../Cartao.svelte';
  import ItensEditor from './ItensEditor.svelte';
  import EmUso from './EmUso.svelte';
  import BotaoHomebrew from '../../ui/BotaoHomebrew.svelte';
  import ChevronRight from 'lucide-svelte/icons/chevron-right';
  import EditorLinhaHb from './EditorLinhaHb.svelte';
  import { ehIdHomebrew } from '../../homebrew/modelo';
  import { usarFicha } from '../contexto';
  import { casa } from '../util';

  const c = usarFicha();
  const ficha = $derived(c.ficha);
  const d = $derived(c.d);
  let buscaInv = $state('');
  let abertosInv = $state<string[]>([]);
  const alternarInv = (id: string) => (abertosInv = abertosInv.includes(id) ? abertosInv.filter((k) => k !== id) : [...abertosInv, id]);
  // linha criada pelo "+": abre expandida e limpa a busca
  $effect(() => {
    const n = c.novoHb;
    if (n && n.tipo === 'item') {
      buscaInv = '';
      if (!abertosInv.includes(n.id)) abertosInv = [...abertosInv, n.id];
    }
  });
  const invVis = $derived(d.inventario.filter((i) => casa(i.nome, buscaInv)));
</script>

{#snippet corpo()}
  <div class="filtros"><input type="search" placeholder="Buscar item" aria-label="Buscar item" bind:value={buscaInv} /><BotaoHomebrew tipo="item" rotulo="Adicionar item novo" aoCriar={c.criarHomebrew} aoUsar={c.adicionarHomebrew} /></div>
  <p class="info" class:alerta={d.carga.sobrecarregado}>
    T$ <b>{ficha.dinheiro}</b> · Carga <b>{d.carga.usados} / {d.carga.limite}</b> espaços (máximo {d.carga.maximo}){d.carga.sobrecarregado ? ' · SOBRECARREGADO' : ''}<br />
    Armadura: {d.armaduraEscudo.armadura}{d.armaduraEscudo.proficienteArmadura ? '' : ' (SEM proficiência)'} · Escudo: {d.armaduraEscudo.escudo}{d.armaduraEscudo.proficienteEscudo ? '' : ' (SEM proficiência)'} · Penalidade total {d.armaduraEscudo.penalidade}
  </p>
  <EmUso />
  <h3>Mochila</h3>
  {#if d.inventario.length}
    <table class="tab inv">
      <thead><tr><th>Item</th><th class="n">Qtd.</th><th class="n">Espaços</th></tr></thead>
      <tbody>
        {#each invVis as i}
          {@const hbId = i.id && ehIdHomebrew(i.id) ? i.id : ''}
          {@const aberto = !!hbId && abertosInv.includes(hbId)}
          <tr>
            <td>
              {#if hbId}<button type="button" class="exp" aria-expanded={aberto} aria-label="Editar {i.nome}" title="Editar o item" onclick={() => alternarInv(hbId)}><ChevronRight size={14} /></button>{/if}
              {i.nome}{i.magico ? ' (mágico)' : ''}
            </td><td class="n">{i.qtd}</td><td class="n">{i.espacos * i.qtd}</td>
          </tr>
          {#if aberto}<tr><td colspan="3"><EditorLinhaHb id={hbId} /></td></tr>{/if}
        {:else}
          <tr><td colspan="3" class="vazio">Nenhum item encontrado.</td></tr>
        {/each}
      </tbody>
    </table>
  {:else}
    <p class="vazio">Inventário vazio.</p>
  {/if}
  <div class="cartoes sep">
    <Cartao titulo="Adicionar e editar itens" resumo="T$ e espaços">
      <ItensEditor />
      <p class="mut peq">Troque armas e armaduras em Editar › Equipamento; o que está em uso fica em Em uso, acima.</p>
    </Cartao>
  </div>
{/snippet}

<section class="bloco painel-w" aria-label="Equipamento">
  <h2>Equipamento</h2>
  {@render corpo()}
</section>
