<script lang="ts">
  import { escolheEscolas } from '../regras/classes';
  import { escolasDeMagia, magiasPermitidas } from '../regras/criacao';
  import { casa } from '../ficha/util';
  import { NOME_ATRIBUTO } from '../regras/tipos';
  import { alternar, usarAssist } from './contexto';

  import { passaNoFiltro } from '../livros/mostrar';
  import Sigla from '../ui/Sigla.svelte';
  import FiltroLivro from '../ui/FiltroLivro.svelte';
  const c = usarAssist();
  const cat = c.cat;
  const r = $derived(c.r);
  const classe = $derived(cat.classes[r.classeId]);
  const info = $derived(c.an.d.magiasInfo);
  const conhecidas = $derived(info.conhecidas ?? 0);
  const comEscolas = $derived(escolheEscolas(cat.classes[r.classeId]));
  const escolas = $derived(c.magiasCarregadas ? escolasDeMagia(cat) : []);
  let busca = $state('');
  let filtroLivro = $state('');
  const livro = $derived(r.livroARisca !== false);
  const lista = $derived(c.magiasCarregadas ? magiasPermitidas(r.classeId, livro ? r.escolasMagia : null, cat, 1, c.an.ficha).filter((m) => casa(m.nome, busca)) : []);
  const cheio = $derived(livro && r.magiasIds.length >= conhecidas);
  const semEscolas = $derived(livro && comEscolas && r.escolasMagia.length !== 3);
</script>

<section class="passo">
  <h2>Magias</h2>
  {#if !classe?.magias}
    <p class="mut">A classe escolhida não conjura magias.</p>
  {:else if !c.magiasCarregadas}
    <p class="mut" role="status">Carregando o catálogo de magias...</p>
  {:else}
    <p class="mut">
      Tradição {classe.magias.tradicao}; atributo-chave {info.atributo ? NOME_ATRIBUTO[info.atributo] : '—'}; no 1º nível você conhece <b>{conhecidas}</b> magia(s) de 1º círculo.
      {#if c.an.d.cdMagia}<b>CD {c.an.d.cdMagia.total}</b>.{/if}
    </p>
    {#if comEscolas}
      <h3>Escolas de magia: escolha 3 ({r.escolasMagia.length}/3). A escolha não muda depois.</h3>
      <div class="checks">
        {#each escolas as e (e)}
          {@const marcado = r.escolasMagia.includes(e)}
          <label><input type="checkbox" checked={marcado} disabled={livro && !marcado && r.escolasMagia.length >= 3} onchange={() => c.alterar((q) => alternar(q.escolasMagia, e))} /> {e}</label>
        {/each}
      </div>
    {/if}
    {#if conhecidas === 0 && livro}
      {#if classe.magias.magias_conhecidas}<p class="mut">{classe.magias.magias_conhecidas}</p>{/if}
    {:else if semEscolas}
      <p class="alerta">Escolha as 3 escolas para ver as magias disponíveis.</p>
    {:else}
      <h3>Magias de 1º círculo: {r.magiasIds.length}/{conhecidas}</h3>
      <div class="filtros"><input type="search" placeholder="Buscar magia" aria-label="Buscar magia" bind:value={busca} /><FiltroLivro bind:valor={filtroLivro} rotulo="Filtrar magias por livro" /><span class="mut peq">{lista.length} disponíveis</span></div>
      <div class="lista-rolagem">
        {#each lista.filter((x) => passaNoFiltro(x, filtroLivro)) as m (m.id)}
          {@const marcado = r.magiasIds.includes(m.id)}
          <div class="linha-item magia">
            <label class="nome-item"><input type="checkbox" checked={marcado} disabled={!marcado && cheio} onchange={() => c.alterar((q) => alternar(q.magiasIds, m.id))} /> <b>{m.nome}</b><Sigla de={m} /> <small class="mut">{m.escola} · {m.pm} PM · {m.alcance}</small></label>
            <details class="mini-det"><summary>detalhes</summary><p>{m.descricao}</p></details>
          </div>
        {:else}
          <p class="mut">Nenhuma magia encontrada.</p>
        {/each}
      </div>
    {/if}
  {/if}
</section>
