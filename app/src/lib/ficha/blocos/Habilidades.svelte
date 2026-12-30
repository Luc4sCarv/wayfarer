<script lang="ts">
  import Cartao from '../Cartao.svelte';
  import BotaoHomebrew from '../../ui/BotaoHomebrew.svelte';
  import EditorLinhaHb from './EditorLinhaHb.svelte';
  import PoderesNaFicha from './PoderesNaFicha.svelte';
  import { ehIdHomebrew } from '../../homebrew/modelo';
  import { catalogo } from '../../conteudo';
  import { usarFicha } from '../contexto';
  import { casa } from '../util';
  import { textoPoder } from '../../textoChat';
  import { passaNoFiltro, siglaDe } from '../../livros/mostrar';
  import FiltroLivro from '../../ui/FiltroLivro.svelte';

  const c = usarFicha();
  const d = $derived(c.d);
  const prereqDe = (id: string) => d.prereq[id];
  const grupoDe = (origem: string) => origem.replace(/\s*nv\s*\d+.*$/i, '').trim() || 'Outros';
  let buscaHab = $state('');
  let origemHab = $state('');
  let livroHab = $state('');
  // linha criada pelo "+": limpa os filtros para ela aparecer
  $effect(() => {
    if (c.novoHb?.tipo === 'poder') {
      buscaHab = '';
      origemHab = '';
      livroHab = '';
    }
  });
  const habChaves = $derived([...new Set(d.habilidades.map((h) => grupoDe(h.origem)))]);
  const habGrupos = $derived.by(() => {
    const m = new Map<string, typeof d.habilidades>();
    for (const h of d.habilidades) {
      const k = grupoDe(h.origem);
      if (origemHab && k !== origemHab) continue;
      if (!casa(h.nome, buscaHab) || !passaNoFiltro(h, livroHab)) continue;
      m.set(k, [...(m.get(k) ?? []), h]);
    }
    return [...m.entries()];
  });
</script>

{#snippet corpo()}
  <div class="filtros">
    <input type="search" placeholder="Buscar habilidade ou poder" aria-label="Buscar habilidade ou poder" bind:value={buscaHab} />
    <BotaoHomebrew tipo="poder" rotulo="Adicionar habilidade nova" aoCriar={c.criarHomebrew} aoUsar={c.adicionarHomebrew} />
    <select aria-label="Filtrar por origem" bind:value={origemHab}>
      <option value="">Todas as origens</option>
      {#each habChaves as k}<option value={k}>{k}</option>{/each}
    </select>
    <FiltroLivro bind:valor={livroHab} />
  </div>
  <PoderesNaFicha />
  {#each habGrupos as [grupo, itens]}
    <h3>{grupo} <span class="mut">({itens.length})</span></h3>
    <div class="cartoes">
      {#each itens as h}
        <Cartao titulo={h.nome} sigla={siglaDe(h)} etiqueta={h.origem} aberto={c.novoHb?.id === h.id} onchat={c.temChat ? () => c.emitir({ ...textoPoder(h), linhas: [] }) : undefined}>
          {#if ehIdHomebrew(h.id)}<EditorLinhaHb id={h.id} />{:else}<p>{h.descricao}</p>{/if}
          {#if h.notas}<p class="notas"><b>{h.notas.join('; ')}</b></p>{/if}
          {#if prereqDe(h.id)}<p class="alerta"><b>Pré-requisito não cumprido: {prereqDe(h.id).join('; ')}</b></p>{/if}
        </Cartao>
      {/each}
    </div>
  {:else}
    <p class="vazio">{d.habilidades.length ? 'Nada encontrado.' : 'Nenhuma habilidade ou poder ainda.'}</p>
  {/each}
  {#if !buscaHab && !origemHab}
    <div class="cartoes sep">
      {#each d.niveisClasse as n (n.classe)}
        {@const classe = catalogo.classes[n.classe]}
        {#if classe}
          <Cartao titulo="Progressão da classe" etiqueta="{classe.nome} {n.nivel}">
            <ul>
              {#each classe.progressao.filter((l) => l.nivel <= n.nivel) as l}<li><b>{l.nivel}º:</b> {l.texto.replace(/\s*\d+\s*```.*/, '')}</li>{/each}
            </ul>
          </Cartao>
        {/if}
      {/each}
    </div>
  {/if}
{/snippet}

<section class="bloco painel-w" aria-label="Habilidades e poderes">
  <h2>Habilidades e poderes</h2>
  {@render corpo()}
</section>
