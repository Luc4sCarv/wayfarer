<script lang="ts">
  import { nomeTamanho } from '../fichaUi';
  import { escolhasRaca } from '../regras/calculos';
  import { atributoNaOpcao, efeitoAtributoEscolha, escolhasDaRaca, resumoAtributosRaca } from '../regras/criacao';
  import { habilidadeDeSorteio, sortearRaca } from '../regras/criacaoAleatoria';
  import { escolhasDePoderDaRaca, habilidadesVisiveis } from '../regras/poderesConta';
  import { ATRIBUTOS, NOME_ATRIBUTO, type AtributoId, type OpcaoDeRaca } from '../regras/tipos';
  import { sa } from '../ficha/util';
  import { capitalizar } from '../regras/criacao';
  import Cartoes from '../ui/Cartoes.svelte';
  import { alternar, definirPosicao, marcarEscolha, usarAssist } from './contexto';
  import EscolhasDoPasso from './EscolhasDoPasso.svelte';
  import { opcoesDaEscolha } from '../regras/escolhasDePoder';

  import { sufixoLivro } from '../livros/mostrar';
  const c = usarAssist();
  const cat = c.cat;
  const r = $derived(c.r);
  const racas = Object.values(cat.racas);
  const raca = $derived(cat.racas[r.racaId]);
  const escAttr = $derived(efeitoAtributoEscolha(raca, r.racaEscolhas));
  const qtdAttr = $derived((escAttr?.quantidade as number | undefined) ?? 0);
  const excluir = $derived((escAttr?.excluir as string[] | undefined) ?? []);
  const escolhas = $derived(escolhasDaRaca(raca));
  const versatil = $derived(raca?.habilidades.find((h) => h.id === 'versatil'));
  const deformidade = $derived(raca?.habilidades.find((h) => h.id === 'deformidade'));
  const esc = $derived(escolhasRaca(c.an.ficha, cat));
  const poderesGerais = Object.values(cat.poderes).filter((p) => p.categoria !== 'concedido');
  const opcoesDe = (e: unknown) => ((e as { opcoes?: OpcaoDeRaca[] }).opcoes) ?? [];
  /** o que uma opção traz: o texto dela e as habilidades que só existem com ela (heranças do moreau) */
  const textoDaOpcao = (k: string, o: OpcaoDeRaca, i: number) =>
    [o.descricao, ...(raca?.habilidades ?? []).filter((h) => h.se_escolha?.[0] === k && h.se_escolha[1] === i).map((h) => `${h.nome}. ${h.descricao}`)].filter(Boolean).join(' • ');
  /** opção que outra já marcada não aceita (golem de gelo e a fonte de fogo) */
  const impedida = (k: string, i: number) => escolhas.some((x) => (r.racaEscolhas[x.k] ?? []).some((j) => opcoesDe(x.e)[j]?.impede?.[k]?.includes(i)));
  const cartoes = racas.map((x) => ({ id: x.id, nome: x.nome, livro: x.fonte?.livro, resumo: resumoAtributosRaca(x) || 'sem modificadores fixos', detalhes: `Habilidades: ${habilidadesVisiveis(x, {}).map((h) => h.nome).join(', ')}.` }));
  const falta = (id: string) => c.an.d.faltaPrereq(id);
  const livro = $derived(r.livroARisca !== false);
  // a Deformidade só troca o bônus por um poder da Tormenta
  const poderesDaRaca = $derived(deformidade && livro ? poderesGerais.filter((p) => p.categoria === 'tormenta') : poderesGerais);
  const daRaca = (a: AtributoId) => c.an.d.atributos[a].parcelas.find((p) => p.rotulo === 'raça')?.valor ?? 0;
  const podeEscolher = (a: AtributoId) => !!escAttr && !excluir.includes(a);
  // presentes do duende e o que cada um pede; a raça que tem criação aleatória ganha o botão de sortear
  const dePoder = $derived(escolhasDePoderDaRaca(c.an.ficha, cat, c.an.d.poderes.escolhas));
  const marca = $derived(habilidadeDeSorteio(raca));
  const sorteado = $derived(!!marca && (r.racaEscolhas[marca]?.length ?? 0) > 0);
  const listaDePoderes = $derived([...new Set((raca?.habilidades ?? []).flatMap((h) => h.efeitos ?? []).flatMap((e) => (e.tipo === 'poder_escolhido' ? (e.escolher as { entre?: string[] }).entre ?? [] : [])))].map((id) => cat.poderes[id]).filter(Boolean));
  const descricaoDe = (chave: string, valor: string) => (dePoder.find((e) => e.chave === chave)?.de === 'poder' ? cat.poderes[valor]?.descricao : '');

  function escolherDePoder(chave: string, indice: number, de: string, valor: string) {
    c.alterar((q) => {
      const valores = [...(q.escolhasPoder?.[chave] ?? [])];
      for (let i = 0; i < indice; i++) valores[i] ??= '';
      valores[indice] = valor;
      q.escolhasPoder = { ...q.escolhasPoder, [chave]: valores };
      // escolher um presente à mão desfaz o sorteio (e os +2 PM); o que o presente pede continua do jogador
      if (marca && de === 'poder') delete q.racaEscolhas[marca];
    });
  }
</script>

<section class="passo">
  <h2>Raça</h2>
  <p class="mut">A raça diz como o personagem nasceu: modifica atributos e dá habilidades. Clique de novo na raça escolhida para tirar a seleção.</p>
  <Cartoes itens={cartoes} rotulo="Raças" marcados={[r.racaId]} onescolher={(id) => c.alterar((q) => (q.racaId = q.racaId === id ? '' : id))} />

  {#if raca}
    <section class="attr-raca" aria-label="Atributos da raça">
      <h3>Atributos da raça{#if escAttr}: escolha {qtdAttr} (+{escAttr.valor as number} em cada{excluir.length ? `, exceto ${excluir.map((x) => NOME_ATRIBUTO[x as AtributoId]).join(', ')}` : ''}) <span class="conta">{r.racaAtributos.length}/{qtdAttr}</span>{/if}</h3>
      {#if !escAttr && atributoNaOpcao(raca)}<p class="mut peq">Os atributos aparecem aqui depois da escolha abaixo.</p>{/if}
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
      <ul class="habs">{#each habilidadesVisiveis(raca, r.racaEscolhas) as h (h.id)}<li><b>{h.nome}.</b> {h.descricao}</li>{/each}</ul>
    </div>

    {#if marca}
      <p>
        <button type="button" onclick={() => c.alterar((q) => sortearRaca(q, cat, c.rolar))}>Sortear {raca.nome.toLowerCase()}</button>
        <span class="mut peq">{sorteado ? 'Sorteado nos dados: +2 PM. Mexer nas escolhas à mão desfaz.' : 'Natureza, tamanho, atributos e poderes nos dados: quem sorteia começa com +2 PM.'}</span>
      </p>
    {/if}

    {#each escolhas as { k, e } (k)}
      {@const qtd = e.quantidade as number}
      <h3>Escolha de {k === '_raca' ? raca.nome : (raca.habilidades.find((h) => h.id === k)?.nome ?? k)}: marque {qtd}{e.opcional ? ' (opcional)' : ''}</h3>
      <div class="checks">
        {#each opcoesDe(e) as o, i (i)}
          {@const marcado = (r.racaEscolhas[k] ?? []).includes(i)}
          <label><input type="checkbox" checked={marcado} disabled={livro && !marcado && ((r.racaEscolhas[k] ?? []).length >= qtd || impedida(k, i))} onchange={() => c.alterar((q) => { marcarEscolha(q.racaEscolhas, k, i, livro ? qtd : 99); if (marca && !e.sem_sorteio) delete q.racaEscolhas[marca]; })} /> {o.rotulo}</label>
        {/each}
      </div>
      {#if opcoesDe(e).some((o, i) => textoDaOpcao(k, o, i))}
        <details>
          <summary>O que cada opção dá</summary>
          <ul class="habs">{#each opcoesDe(e) as o, i (i)}{@const t = textoDaOpcao(k, o, i)}{#if t}<li><b>{o.rotulo}.</b> {t}</li>{/if}{/each}</ul>
        </details>
      {/if}
    {/each}

    {#if dePoder.length}
      <h3>Poderes da raça a escolher</h3>
      {#each dePoder as x (`${x.chave}#${x.indice}`)}
        <p>
          <label>{x.rotulo}
            <select aria-label="{x.fonte}: {x.rotulo}" value={x.valor} onchange={(ev) => escolherDePoder(x.chave, x.indice, x.de, ev.currentTarget.value)}>
              <option value="">(escolher)</option>
              {#each (void c.magiasCarregadas, opcoesDaEscolha(x, c.an.ficha, c.an.d, cat)) as o (o.id)}<option value={o.id} disabled={o.travada}>{o.nome}</option>{/each}
            </select>
          </label>
        </p>
        {#if x.valor && descricaoDe(x.chave, x.valor)}<p class="mut peq">{descricaoDe(x.chave, x.valor)}</p>{/if}
      {/each}
      <details>
        <summary>Ler todos ({listaDePoderes.length})</summary>
        <ul class="habs">{#each listaDePoderes as x (x.id)}<li><b>{x.nome}.</b> {x.descricao}</li>{/each}</ul>
      </details>
    {/if}

    <EscolhasDoPasso passo="raca" titulo="Escolhas das habilidades da raça" exceto={dePoder.map((e) => e.chave)} />

    {#if versatil}
      <p><label><input type="checkbox" checked={r.versatilTroca} onchange={(ev) => c.alterar((q) => (q.versatilTroca = ev.currentTarget.checked))} /> {versatil.nome}: trocar uma das perícias por um poder geral</label></p>
    {/if}
    {#if deformidade}
      <p><label><input type="checkbox" checked={r.versatilTroca} onchange={(ev) => c.alterar((q) => (q.versatilTroca = ev.currentTarget.checked))} /> {deformidade.nome}: trocar um dos bônus por um poder da Tormenta</label></p>
    {/if}

    {#if esc.pericias > 0}
      <h3>{esc.bonus ? `Deformidade: +${esc.bonus} em ${esc.pericias} perícia(s)` : `Perícias da raça: ${esc.pericias}`}</h3>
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
      <h3>{deformidade && livro ? 'Poder da Tormenta (Deformidade)' : 'Poderes gerais da raça'}: {esc.poderes}</h3>
      <p>
        {#each Array.from({ length: esc.poderes }) as _, i (i)}
          <select aria-label="Poder da raça {i + 1}" value={r.racaPoderes[i] ?? ''} onchange={(ev) => c.alterar((q) => (q.racaPoderes = definirPosicao(q.racaPoderes, i, ev.currentTarget.value, esc.poderes)))}>
            <option value="">(escolher)</option>
            {#each poderesDaRaca as p (p.id)}
              <option value={p.id} disabled={r.racaPoderes.some((x, j) => j !== i && x === p.id)}>{p.nome}{sufixoLivro(p)}{falta(p.id).length ? ' (pré-requisito)' : ''}</option>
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
