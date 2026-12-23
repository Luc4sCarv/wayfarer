<script lang="ts">
  import { nomeTamanho } from '../fichaUi';
  import { escolhasRaca } from '../regras/calculos';
  import { efeitoAtributoEscolha, escolhasDaRaca, resumoAtributosRaca } from '../regras/criacao';
  import { ATRIBUTOS, NOME_ATRIBUTO, type AtributoId } from '../regras/tipos';
  import { sa } from '../ficha/util';
  import { capitalizar } from '../regras/criacao';
  import Cartoes from '../ui/Cartoes.svelte';
  import { alternar, definirPosicao, marcarEscolha, usarAssist } from './contexto';

  const c = usarAssist();
  const cat = c.cat;
  const r = $derived(c.r);
  const racas = Object.values(cat.racas);
  const raca = $derived(cat.racas[r.racaId]);
  const escAttr = $derived(efeitoAtributoEscolha(raca));
  const qtdAttr = $derived((escAttr?.quantidade as number | undefined) ?? 0);
  const excluir = $derived((escAttr?.excluir as string[] | undefined) ?? []);
  const escolhas = $derived(escolhasDaRaca(raca));
  const versatil = $derived(raca?.habilidades.find((h) => h.id === 'versatil'));
  const esc = $derived(escolhasRaca(c.an.ficha, cat));
  const poderesGerais = Object.values(cat.poderes).filter((p) => p.categoria !== 'concedido');
  const opcoesDe = (e: unknown) => ((e as { opcoes?: { rotulo: string }[] }).opcoes) ?? [];
  const cartoes = racas.map((x) => ({ id: x.id, nome: x.nome, resumo: resumoAtributosRaca(x) || 'sem modificadores fixos', detalhes: `Habilidades: ${x.habilidades.map((h) => h.nome).join(', ')}.` }));
  const falta = (id: string) => c.an.d.faltaPrereq(id);
  const livro = $derived(r.livroARisca !== false);
  const daRaca = (a: AtributoId) => c.an.d.atributos[a].parcelas.find((p) => p.rotulo === 'raça')?.valor ?? 0;
  const podeEscolher = (a: AtributoId) => !!escAttr && !excluir.includes(a);
</script>

<section class="passo">
  <h2>Raça</h2>
  <p class="mut">A raça diz como o personagem nasceu: modifica atributos e dá habilidades. Clique de novo na raça escolhida para tirar a seleção.</p>
  <Cartoes itens={cartoes} rotulo="Raças" marcados={[r.racaId]} onescolher={(id) => c.alterar((q) => (q.racaId = q.racaId === id ? '' : id))} />

  {#if raca}
    <section class="attr-raca" aria-label="Atributos da raça">
      <h3>Atributos da raça{#if escAttr}: escolha {qtdAttr} (+{escAttr.valor as number} em cada{excluir.length ? `, exceto ${excluir.map((x) => NOME_ATRIBUTO[x as AtributoId]).join(', ')}` : ''}) <span class="conta">{r.racaAtributos.length}/{qtdAttr}</span>{/if}</h3>
      <div class="attr-grade">
        {#each ATRIBUTOS as a (a)}
          {@const v = daRaca(a)}
          {#if podeEscolher(a)}
            {@const marcado = r.racaAtributos.includes(a)}
            <label class="attr-cx escolhivel" class:on={marcado}>
              <input type="checkbox" checked={marcado} disabled={livro && !marcado && r.racaAtributos.length >= qtdAttr} onchange={() => c.alterar((q) => alternar(q.racaAtributos, a))} />
              <span class="attr-nome">{NOME_ATRIBUTO[a]}</span>
              <b class:neg={v < 0}>{v ? sa(v) : marcado ? sa(escAttr!.valor as number) : '—'}</b>
            </label>
          {:else}
            <div class="attr-cx" class:on={v > 0} class:zero={!v}><span class="attr-nome">{NOME_ATRIBUTO[a]}</span><b class:neg={v < 0}>{v ? sa(v) : '—'}</b></div>
          {/if}
        {/each}
      </div>
    </section>

    <div class="detalhe">
      <p><b>{raca.nome}</b></p>
      <dl class="fatos">
        <div><dt>Tamanho</dt><dd>{nomeTamanho(c.an.d.tamanho)}</dd></div>
        <div><dt>Deslocamento</dt><dd>{c.an.d.deslocamento.total} m</dd></div>
        {#if c.an.d.sentidos.length}<div><dt>Sentidos</dt><dd>{c.an.d.sentidos.map(capitalizar).join(', ')}</dd></div>{/if}
      </dl>
      <h4>Habilidades da raça</h4>
      <ul class="habs">{#each raca.habilidades as h (h.id)}<li><b>{h.nome}.</b> {h.descricao}</li>{/each}</ul>
    </div>

    {#each escolhas as { k, e } (k)}
      {@const qtd = e.quantidade as number}
      <h3>Escolha de {k === '_raca' ? raca.nome : (raca.habilidades.find((h) => h.id === k)?.nome ?? k)}: marque {qtd}</h3>
      <div class="checks">
        {#each opcoesDe(e) as o, i (i)}
          {@const marcado = (r.racaEscolhas[k] ?? []).includes(i)}
          <label><input type="checkbox" checked={marcado} disabled={livro && !marcado && (r.racaEscolhas[k] ?? []).length >= qtd} onchange={() => c.alterar((q) => marcarEscolha(q.racaEscolhas, k, i, livro ? qtd : 99))} /> {o.rotulo}</label>
        {/each}
      </div>
    {/each}

    {#if versatil}
      <p><label><input type="checkbox" checked={r.versatilTroca} onchange={(ev) => c.alterar((q) => (q.versatilTroca = ev.currentTarget.checked))} /> {versatil.nome}: trocar uma das perícias por um poder geral</label></p>
    {/if}

    {#if esc.pericias > 0}
      <h3>Perícias da raça: {esc.pericias}</h3>
      <p>
        {#each Array.from({ length: esc.pericias }) as _, i (i)}
          <select aria-label="Perícia da raça {i + 1}" value={r.racaPericias[i] ?? ''} onchange={(ev) => c.alterar((q) => (q.racaPericias = definirPosicao(q.racaPericias, i, ev.currentTarget.value, esc.pericias)))}>
            <option value="">(escolher)</option>
            {#each cat.pericias as p (p.id)}<option value={p.id} disabled={r.racaPericias.some((x, j) => j !== i && x === p.id)}>{p.nome}</option>{/each}
          </select>
        {/each}
      </p>
    {/if}

    {#if esc.poderes > 0}
      <h3>Poderes gerais da raça: {esc.poderes}</h3>
      <p>
        {#each Array.from({ length: esc.poderes }) as _, i (i)}
          <select aria-label="Poder da raça {i + 1}" value={r.racaPoderes[i] ?? ''} onchange={(ev) => c.alterar((q) => (q.racaPoderes = definirPosicao(q.racaPoderes, i, ev.currentTarget.value, esc.poderes)))}>
            <option value="">(escolher)</option>
            {#each poderesGerais as p (p.id)}
              <option value={p.id} disabled={r.racaPoderes.some((x, j) => j !== i && x === p.id)}>{p.nome}{falta(p.id).length ? ' (pré-requisito)' : ''}</option>
            {/each}
          </select>
        {/each}
      </p>
      {#each r.racaPoderes.filter(Boolean) as id (id)}
        {#if falta(id).length}<p class="alerta">{cat.poderes[id]?.nome}: pré-requisito não cumprido ({falta(id).join('; ')}).</p>{/if}
      {/each}
    {/if}

    {#if c.an.d.notasRaca.length}<p class="mut peq">Bônus condicionais e outros efeitos: {c.an.d.notasRaca.join('; ')}</p>{/if}
  {/if}
</section>
