<script lang="ts">
  // Mercado do equipamento inicial: só é montado quando a seção está aberta (catálogos grandes).
  import { dinheiroRestante, itensDoMercado, type ColecaoMercado } from '../regras/criacao';
  import { casa } from '../ficha/util';
  import { dinheiro } from './formato';
  import { usarAssist } from './contexto';
  import { danoExtra, textoExtra } from '../dados';

  import { passaNoFiltro } from '../livros/mostrar';
  import Sigla from '../ui/Sigla.svelte';
  import FiltroLivro from '../ui/FiltroLivro.svelte';
  const c = usarAssist();
  const cat = c.cat;
  const r = $derived(c.r);
  const restante = $derived(dinheiroRestante(r, cat));
  let aba = $state<ColecaoMercado>('itens');
  let busca = $state('');
  let categoria = $state('');
  let filtroLivro = $state('');
  let limite = $state(60);

  const tudo = $derived.by(() => {
    if (aba === 'itens') return itensDoMercado(cat).map((i) => ({ id: i.id, nome: i.nome, fonte: i.fonte, preco: i.preco_ts as number, espacos: i.espacos, categoria: i.categoria, descricao: i.descricao }));
    if (aba === 'armas') return Object.values(cat.armas).filter((a) => typeof a.preco_ts === 'number').map((a) => ({ id: a.id, nome: a.nome, fonte: a.fonte, preco: a.preco_ts as number, espacos: a.espacos, categoria: a.proficiencia, descricao: `${a.dano}${a.dano_extra || a.dados_extra ? `, extra ${textoExtra(danoExtra(a.dano_extra, a.dados_extra))}` : ''}, crítico ${a.critico ? (a.critico.margem === 20 ? '' : a.critico.margem + '/') + 'x' + a.critico.multiplicador : '—'}` }));
    return Object.values(cat.armaduras).filter((a) => typeof a.preco_ts === 'number').map((a) => ({ id: a.id, nome: a.nome, fonte: a.fonte, preco: a.preco_ts as number, espacos: a.espacos, categoria: a.tipo, descricao: `Defesa +${a.defesa}, penalidade ${a.penalidade}` }));
  });
  const categorias = $derived([...new Set(tudo.map((x) => x.categoria))].sort());
  const lista = $derived(tudo.filter((x) => (!categoria || x.categoria === categoria) && casa(x.nome, busca) && passaNoFiltro(x, filtroLivro)).sort((a, b) => a.nome.localeCompare(b.nome)));
  const qtd = (id: string) => r.compras[aba][id] ?? 0;
  const mudar = (id: string, delta: number) =>
    c.alterar((q) => {
      const v = Math.max(0, (q.compras[aba][id] ?? 0) + delta);
      if (v) q.compras[aba][id] = v;
      else delete q.compras[aba][id];
    });
  function trocarAba(a: ColecaoMercado) {
    aba = a;
    categoria = '';
    limite = 60;
  }
</script>

<div class="orcamento" class:estourou={restante < 0} aria-live="polite">Restante: {dinheiro(restante)}{restante < 0 ? ' (acima do orçamento)' : ''}</div>
<div class="filtros">
  <span class="seg" role="group" aria-label="Seção do mercado">
    <button type="button" class:on={aba === 'itens'} onclick={() => trocarAba('itens')}>Itens</button>
    <button type="button" class:on={aba === 'armas'} onclick={() => trocarAba('armas')}>Armas</button>
    <button type="button" class:on={aba === 'armaduras'} onclick={() => trocarAba('armaduras')}>Armaduras e escudos</button>
  </span>
  <input type="search" placeholder="Buscar" aria-label="Buscar no mercado" bind:value={busca} oninput={() => (limite = 60)} />
  <select aria-label="Filtrar por categoria" bind:value={categoria} onchange={() => (limite = 60)}>
    <option value="">Todas as categorias</option>
    {#each categorias as k (k)}<option value={k}>{k.replace(/_/g, ' ')}</option>{/each}
  </select>
  <FiltroLivro bind:valor={filtroLivro} rotulo="Filtrar o mercado por livro" />
  <span class="mut peq">{lista.length} à venda</span>
</div>
<div class="lista-rolagem">
  {#each lista.slice(0, limite) as x (x.id)}
    {@const q = qtd(x.id)}
    {@const sem = x.preco > restante}
    <div class="linha-item">
      <span class="nome-item" title={x.descricao}>{x.nome}<Sigla de={x} /> <small class="mut">{x.espacos ? `${x.espacos} esp.` : ''}</small></span>
      <span>{dinheiro(x.preco)}</span>
      <span class="qtd-ctl">
        <button type="button" class="icone" aria-label="Remover {x.nome}" disabled={q === 0} onclick={() => mudar(x.id, -1)}>−</button>
        <output>{q}</output>
        <button type="button" class="icone" aria-label="Comprar {x.nome}" disabled={sem} title={sem ? 'Excede o orçamento' : undefined} onclick={() => mudar(x.id, 1)}>+</button>
      </span>
    </div>
  {:else}
    <p class="mut">Nada encontrado.</p>
  {/each}
  {#if lista.length > limite}<p><button type="button" onclick={() => (limite += 60)}>Mostrar mais ({lista.length - limite})</button></p>{/if}
</div>
