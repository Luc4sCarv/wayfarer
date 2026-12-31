<script lang="ts">
  import { armasParaItemOrigem, itensDaOrigem, rolarNd6 } from '../regras/criacao';
  import { semOrigem } from '../regras/calculos';
  import { beneficiosDaOrigem, beneficiosOrigem, naCategoria, periciasRepetidas, poderDeOrigem } from '../regras/origem';
  import Cartoes from '../ui/Cartoes.svelte';
  import { alternar, usarAssist } from './contexto';
  import EscolhasDoPasso from './EscolhasDoPasso.svelte';

  import { sufixoLivro } from '../livros/mostrar';
  const c = usarAssist();
  const cat = c.cat;
  const r = $derived(c.r);
  const todas = Object.values(cat.origens);
  const origem = $derived(cat.origens[r.origemId]);
  const beneficios = $derived(origem ? beneficiosOrigem(origem) : []);
  const itens = $derived(itensDaOrigem(origem, cat));
  const nomePericia = (id: string) => cat.pericias.find((p) => p.id === id)?.nome ?? id;
  const nomePoder = (id: string) => poderDeOrigem(id, origem, cat)?.nome ?? id;
  const descPoder = (id: string) => poderDeOrigem(id, origem, cat)?.descricao ?? '';
  const fixa = $derived(origem?.beneficio_fixo === true);
  const repetidas = $derived(periciasRepetidas(r, origem, cat));
  const falta = (id: string) => c.an.d.faltaPrereq(id);
  const livro = $derived(r.livroARisca !== false);
  const quantos = $derived(beneficiosDaOrigem(origem));
  const cheio = $derived(livro && r.origemBeneficios.length >= quantos);
  const poderesDaCategoria = (cat_: string | undefined) => Object.values(cat.poderes).filter((p) => naCategoria(p, cat_));
  const golem = $derived(semOrigem(c.an.ficha, cat));
</script>

<section class="passo">
  <h2>Origem</h2>
  {#if golem}
    <p class="mut">{cat.racas[r.racaId]?.nome ?? 'Esta raça'} não tem origem: foi construído pronto para um propósito (o poder geral a mais está no passo Raça).</p>
  {:else}
  <p class="mut">O que o personagem fazia antes de ser aventureiro. {#if fixa}Nesta origem você recebe todos os itens e <b>o benefício inteiro</b>.{:else}Você recebe todos os itens da origem e escolhe <b>{quantos} benefícios</b>: duas perícias, dois poderes ou uma perícia e um poder.{/if}</p>
  <Cartoes
    rotulo="Origens"
    marcados={[r.origemId]}
    itens={todas.map((o) => ({ id: o.id, nome: o.nome, livro: o.fonte?.livro, resumo: (o as { descricao?: string }).descricao ?? o.poder_unico?.nome ?? '', detalhes: o.itens?.length ? `Itens: ${o.itens.map((i) => i.texto).join('; ')}.` : undefined }))}
    onescolher={(id) => c.alterar((q) => (q.origemId = id))}
  />

  {#if origem}
    <div class="detalhe">
      <p><b>{origem.nome}</b>{#if (origem as { descricao?: string }).descricao}: {(origem as { descricao?: string }).descricao}{/if}</p>
      {#if origem.poder_unico}<p><b>Poder exclusivo: {origem.poder_unico.nome}.</b> {origem.poder_unico.descricao}</p>{/if}
    </div>

    <h3>{fixa ? 'Benefício' : `Benefícios: escolha ${quantos} (${r.origemBeneficios.length}/${quantos})`}</h3>
    {#if cheio && !fixa}<p class="mut peq">Limite de {quantos} atingido: desmarque um para trocar.</p>{/if}
    <ul class="sem-marcador">
      {#each beneficios as b (b.chave)}
        {@const marcado = fixa || r.origemBeneficios.includes(b.chave)}
        <li>
          <label>
            {#if !fixa}<input type="checkbox" checked={marcado} disabled={!marcado && cheio} onchange={() => c.alterar((q) => alternar(q.origemBeneficios, b.chave))} />{/if}
            {#if b.tipo === 'pericia'}perícia {nomePericia(b.id ?? '')}{b.especializacao ? ` (${b.especializacao})` : ''}
            {:else if b.tipo === 'poder'}poder <span title={descPoder(b.id ?? '')}>{nomePoder(b.id ?? '')}</span>{#if b.id === origem.poder_unico?.id} <small class="mut">(poder único)</small>{/if}{#if b.chave.endsWith('#2')} <small class="mut">(segunda vez: ocupa os dois benefícios)</small>{/if}
            {:else if b.tipo === 'escolhaPericia'}uma perícia à escolha
            {:else}um poder à escolha ({b.categoria}){/if}
          </label>
          {#if b.tipo === 'poder' && b.id && falta(b.id).length}<small class="alerta"> pré-requisito: {falta(b.id).join('; ')}</small>{/if}
          {#if b.tipo === 'escolhaPericia' && marcado}
            <select aria-label="Perícia à escolha" value={r.origemEscolhas[b.chave] ?? ''} onchange={(ev) => c.alterar((q) => (q.origemEscolhas[b.chave] = ev.currentTarget.value))}>
              <option value="">(escolher)</option>
              {#each cat.pericias.filter((p) => !b.opcoes || b.opcoes.includes(p.id)) as p (p.id)}<option value={p.id}>{p.nome}</option>{/each}
            </select>
          {/if}
          {#if b.tipo === 'escolhaPoder' && marcado}
            <select aria-label="Poder à escolha" value={r.origemEscolhas[b.chave] ?? ''} onchange={(ev) => c.alterar((q) => (q.origemEscolhas[b.chave] = ev.currentTarget.value))}>
              <option value="">(escolher)</option>
              {#each poderesDaCategoria(b.categoria) as p (p.id)}<option value={p.id}>{p.nome}{sufixoLivro(p)}{falta(p.id).length ? ' (pré-requisito)' : ''}</option>{/each}
            </select>
            {#if r.origemEscolhas[b.chave] && falta(r.origemEscolhas[b.chave]).length}<small class="alerta"> pré-requisito: {falta(r.origemEscolhas[b.chave]).join('; ')}</small>{/if}
          {/if}
        </li>
      {/each}
    </ul>

    {#each repetidas as t (t.chave)}
      {#if t.opcoes.length}
        <p><label>Você já é treinado em {nomePericia(t.pericia)}. No lugar, uma perícia da classe:
          <select aria-label="Perícia no lugar de {nomePericia(t.pericia)}" value={r.origemEscolhas[t.chave] ?? ''} onchange={(ev) => c.alterar((q) => (q.origemEscolhas[t.chave] = ev.currentTarget.value))}>
            <option value="">(escolher)</option>
            {#each t.opcoes as id (id)}<option value={id}>{nomePericia(id)}</option>{/each}
          </select>
        </label></p>
      {/if}
    {/each}

    <EscolhasDoPasso passo="origem" titulo="Escolhas do poder da origem" />

    <h3>Itens da origem (sem custo)</h3>
    {#if itens.length === 0}<p class="mut">Nenhum.</p>{/if}
    <ul class="sem-marcador">
      {#each itens as it (it.indice)}
        {#if it.tipo === 'catalogo'}
          <li>{it.quantidade > 1 ? `${it.quantidade}× ` : ''}{cat[it.colecao][it.id]?.nome ?? it.texto} <small class="mut">(do catálogo)</small></li>
        {:else if it.tipo === 'arma'}
          <li>
            <label>{it.texto}:
              <select aria-label={it.texto} value={r.origemArmas[String(it.indice)] ?? ''} onchange={(ev) => c.alterar((q) => (q.origemArmas[String(it.indice)] = ev.currentTarget.value))}>
                <option value="">(escolher a arma)</option>
                {#each armasParaItemOrigem(it, cat) as a (a.id)}<option value={a.id}>{a.nome}{sufixoLivro(a)} ({a.dano})</option>{/each}
              </select>
            </label>
          </li>
        {:else if it.tipo === 'dinheiro'}
          <li>
            {it.texto}:
            <b>{r.dinheiroOrigem === null ? 'não rolado' : `T$ ${r.dinheiroOrigem}`}</b>
            <button type="button" class="mini" onclick={() => c.alterar((q) => (q.dinheiroOrigem = rolarNd6(it.dados, c.rolar)))}>{r.dinheiroOrigem === null ? `Rolar ${it.dados}d${it.faces}` : 'Rolar de novo'}</button>
          </li>
        {/if}
      {/each}
    </ul>
    {#if r.origemItens.length}
      <p class="mut peq">Itens sem equivalente no catálogo: edite o texto (por exemplo, para resolver um "ou"), a quantidade e os espaços.</p>
      {#each r.origemItens as it, i (i)}
        <div class="linha-item">
          <input class="nome-item" type="text" aria-label="Nome do item {i + 1}" value={it.nome} oninput={(ev) => c.alterar((q) => (q.origemItens[i].nome = ev.currentTarget.value))} />
          <label>Qtd. <input type="number" min="1" style="width:4em" value={it.quantidade} oninput={(ev) => c.alterar((q) => (q.origemItens[i].quantidade = Math.max(1, Number(ev.currentTarget.value) || 1)))} /></label>
          <label>Espaços <input type="number" min="0" step="0.5" style="width:4.5em" value={it.espacos} oninput={(ev) => c.alterar((q) => (q.origemItens[i].espacos = Math.max(0, Number(ev.currentTarget.value) || 0)))} /></label>
          <button type="button" class="mini" onclick={() => c.alterar((q) => q.origemItens.splice(i, 1))}>remover</button>
        </div>
      {/each}
    {/if}
  {/if}
  {/if}
</section>
