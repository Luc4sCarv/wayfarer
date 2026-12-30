<script lang="ts">
  import Cartao from '../Cartao.svelte';
  import BotaoHomebrew from '../../ui/BotaoHomebrew.svelte';
  import EditorLinhaHb from './EditorLinhaHb.svelte';
  import { ehIdHomebrew } from '../../homebrew/modelo';
  import { catalogo } from '../../conteudo';
  import { NOME_ATRIBUTO } from '../../regras/tipos';
  import { usarFicha } from '../contexto';
  import { casa } from '../util';
  import ComponentesMagia from './ComponentesMagia.svelte';
  import { textoMagia } from '../../textoChat';
  import { passaNoFiltro, siglaDe } from '../../livros/mostrar';
  import FiltroLivro from '../../ui/FiltroLivro.svelte';
  import { magiaDoCatalogo, podeLancar } from '../../regras/magias/lancamento';

  const c = usarFicha();
  const ficha = $derived(c.ficha);
  const d = $derived(c.d);
  const contas = $derived(c.contas);
  let buscaMagiaJ = $state('');
  let livroJ = $state('');
  let circuloJ = $state(0);
  // cartões abertos por id (a magia muda de lugar ao editar nome/círculo; sem isso o cartão fecharia)
  let abertas = $state<Record<string, boolean>>({});
  /** o PM do botão "Lançar" do cartão aberto (esotérico e catalisador mudam): o cartão mostra o mesmo */
  let custos = $state<Record<string, number | undefined>>({});
  $effect(() => {
    if (c.novoHb?.tipo === 'magia') {
      abertas[c.novoHb.id] = true;
      buscaMagiaJ = '';
      circuloJ = 0;
      livroJ = '';
    }
  });
  const circulosJogo = $derived([...new Set(d.magias.map((m) => m.circulo))].sort((a, b) => a - b));
  const magiasPorCirculo = $derived.by(() => {
    const m = new Map<number, typeof d.magias>();
    const vis = d.magias.filter((x) => casa(x.nome, buscaMagiaJ) && (!circuloJ || x.circulo === circuloJ) && passaNoFiltro(catalogo.magias[x.id], livroJ));
    for (const x of [...vis].sort((a, b) => a.circulo - b.circulo || a.nome.localeCompare(b.nome))) m.set(x.circulo, [...(m.get(x.circulo) ?? []), x]);
    return [...m.entries()];
  });
</script>

{#snippet corpo()}
  {#if !d.conjuradores.length && d.magias.length === 0}
    <p class="vazio">A classe escolhida não conjura magias. <BotaoHomebrew tipo="magia" rotulo="Adicionar magia nova" aoCriar={c.criarHomebrew} aoUsar={c.adicionarHomebrew} /></p>
  {:else}
    <div class="filtros">
      <input type="search" placeholder="Buscar magia" aria-label="Buscar magia" bind:value={buscaMagiaJ} />
      <BotaoHomebrew tipo="magia" rotulo="Adicionar magia nova" aoCriar={c.criarHomebrew} aoUsar={c.adicionarHomebrew} />
      <select aria-label="Filtrar por círculo" bind:value={circuloJ}>
        <option value={0}>Todos os círculos</option>
        {#each circulosJogo as k}<option value={k}>{k}º círculo</option>{/each}
      </select>
      <FiltroLivro bind:valor={livroJ} rotulo="Filtrar magias por livro" />
    </div>
    <p class="info">
      {#each d.conjuradores as cj, i}
        {#if i > 0}<br />{/if}
        {#if d.conjuradores.length > 1}<b>{catalogo.classes[cj.classe]?.nome}</b> · {/if}Tradição {cj.tradicao} · atributo-chave {cj.atributo ? NOME_ATRIBUTO[cj.atributo] : '—'} · círculo máximo {cj.circuloMax}º{#if d.conjuradores.length > 1} · CD {cj.cd}{/if}
      {/each}
      {#if d.conjuradores.length}<br />conhecidas {ficha.magiasIds.length} / {d.magiasInfo.conhecidas ?? '—'}{/if}
      {#if d.cdMagia}<span class="cd" data-conta={d.cdMagia.texto}>CD {d.cdMagia.total}</span>{/if}
    </p>
    {#if contas && d.cdMagia}<p class="conta">{d.cdMagia.texto}</p>{/if}
    {#if d.poderes.aprimoramentos.length}
      <p class="info">Dos seus poderes, ao lançar qualquer magia: {d.poderes.aprimoramentos.map((a) => `+${a.custo_pm} PM, ${a.descricao}`).join(' ')}</p>
    {/if}
    {#each magiasPorCirculo as [circ, lista]}
      <h3>{circ}º círculo <span class="mut">({lista.length})</span></h3>
      <div class="cartoes magias">
        {#each lista as m (m.id)}
          {@const lancavel = c.temChat && podeLancar(magiaDoCatalogo(catalogo, m.id))}
          <!-- com o botão Lançar o cabeçalho fica curto: a escola desce para o corpo -->
          <Cartao titulo={m.nome} sigla={siglaDe(catalogo.magias[m.id])} etiqueta="{(abertas[m.id] ? custos[m.id] : undefined) ?? m.pm} PM" resumo={lancavel ? m.alcance : `${m.escola} · ${m.alcance}`} bind:aberto={abertas[m.id]} onchat={c.temChat ? () => c.emitir({ ...textoMagia(m), linhas: [] }) : undefined} onlancar={lancavel ? () => c.emitir({ titulo: m.nome, linhas: [], magia: m.id }) : undefined}>
            {#if ehIdHomebrew(m.id)}<EditorLinhaHb id={m.id} />{:else}
            <p class="mut">{lancavel ? `Escola: ${m.escola} · ` : ''}Execução: {m.execucao} · Alcance: {m.alcance} · Duração: {m.duracao}</p>
            {#if m.concedida}<p class="mut">Dada por {m.concedida.fonte}; atributo-chave {NOME_ATRIBUTO[m.concedida.atributo]}{m.concedida.truque ? '; só com o aprimoramento Truque' : ''}.</p>{/if}
            {#if abertas[m.id] && !lancavel}<ComponentesMagia magia={m.id} oncusto={(pm) => (custos[m.id] = pm)} />{/if}
            <p>{m.descricao}</p>
            {#if m.aprimoramentos.length}<ul>{#each m.aprimoramentos as ap}<li>{ap}</li>{/each}</ul>{/if}
            {/if}
          </Cartao>
        {/each}
      </div>
    {:else}
      <p class="vazio">{d.magias.length ? 'Nenhuma magia encontrada.' : 'Nenhuma magia conhecida. Marque-as em Editar › Magias.'}</p>
    {/each}
  {/if}
{/snippet}

<section class="bloco painel-w" aria-label="Magias">
  <h2>Magias</h2>
  {@render corpo()}
</section>
