<script lang="ts">
  // O mestre aplica à mão o que a magia faz (as manuais, a parte manual das parciais e a habilidade fora do livro):
  // o texto, os dados dele para rolar, o que aplicar (dano, cura, PV temporários ou condição), em quem e o Aplicar.
  // Cada aplicação vira um cartão com Desfazer; desfazer a magia desfaz as aplicações junto.
  import { X, Dices, Check, Hand } from 'lucide-svelte';
  import { catalogo } from '../conteudo';
  import { NOME_TIPO_DANO, TIPOS_DANO, type TipoDano } from '../regras/defesas';
  import type { DadoNoTexto } from '../regras/magias/ameaca';
  import { paraResolver } from '../regras/magias/resolverAMao';
  import { NOME_RESISTENCIA } from '../regras/magias/lancamento';
  import { rolarValor } from '../regras/magias/resolver';
  import type { MagiaComCombate, PericiaResistencia } from '../regras/magias/tipos';
  import type { AcaoMagia, AplicacaoManual, TesteAMao } from './combateMagia';
  import type { ControleCombate } from './combateControle.svelte';
  import { untrack } from 'svelte';

  let { ctrl, acao }: { ctrl: ControleCombate; acao: AcaoMagia } = $props();

  type Tipo = AplicacaoManual['tipo'];
  const TIPOS: { id: Tipo; rotulo: string }[] = [
    { id: 'dano', rotulo: 'Dano' },
    { id: 'cura', rotulo: 'Cura' },
    { id: 'pv_temp', rotulo: 'PV temp.' },
    { id: 'condicao', rotulo: 'Condição' },
  ];
  const nomeCondicao = (id: string) => catalogo.condicoes[id]?.nome ?? id;
  const condicoes = Object.values(catalogo.condicoes).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));

  // o painel é montado de novo a cada magia: os valores iniciais são os dela
  const inicio = untrack(() => {
    const { dados, pericia } = paraResolver({ bloco: acao.ameaca?.texto, descricao: acao.descricao, manuais: acao.manuais.map((m) => m.texto), magia: catalogo.magias[acao.pedido.magia] as MagiaComCombate | undefined });
    const primeiro = dados.find((d) => d.natureza !== 'outro');
    const condicao = acao.efeito.condicoes?.[0]?.id;
    return {
      dados,
      tipo: (primeiro?.natureza ?? (condicao ? 'condicao' : 'dano')) as Tipo,
      tipoDano: primeiro?.tipo ?? dados.find((d) => d.tipo)?.tipo ?? 'essencia',
      condicao: condicao ?? 'abalado',
      pericia: acao.efeito.resistencia?.pericia ?? pericia ?? 'vontade',
      cd: acao.cd,
    };
  });
  let tipo = $state<Tipo>(inicio.tipo);
  let tipoDano = $state<TipoDano>(inicio.tipoDano);
  let condicao = $state(inicio.condicao);
  let pericia = $state<PericiaResistencia>(inicio.pericia);
  let cd = $state(inicio.cd);
  let valor = $state<number | null>(null);
  let rotuloDoDado = $state('');
  let testes = $state<Record<string, TesteAMao>>({});
  let partes = $state<Record<string, 'total' | 'metade' | 'anula'>>({});
  let aplicado = $state('');
  let todos = $state(false);

  const alvos = $derived(ctrl.alvosDoResolver(acao));
  /** o que o mestre marcou ou desmarcou; o resto segue a mira (ou a seleção do mapa) */
  let escolha = $state<Record<string, boolean>>({});
  const marcado = (a: (typeof alvos)[number]) => escolha[a.token] ?? a.marcado;
  const marcados = $derived(alvos.filter(marcado));
  const visiveis = $derived(todos ? alvos : alvos.filter((a) => a.sugerido || a.selecionado || escolha[a.token] !== undefined));

  function rolar(d: DadoNoTexto) {
    const v = rolarValor(d.expr, Math.random);
    if (d.natureza !== 'outro') tipo = d.natureza;
    else if (tipo === 'condicao') tipo = 'dano';
    if (d.tipo) tipoDano = d.tipo;
    valor = v;
    rotuloDoDado = `${d.expr}: ${v}`;
    aplicado = '';
  }
  // o dado clicado no cartão (também com o painel já aberto)
  $effect(() => {
    const d = ctrl.resolvendo?.dado;
    if (d) untrack(() => rolar(d));
  });

  function rolarTestes() {
    const novos: Record<string, TesteAMao> = {};
    const p: typeof partes = {};
    const metade = !acao.efeito.resistencia || acao.efeito.resistencia.efeito === 'metade';
    for (const a of marcados) {
      const t = ctrl.testarAMao(a.token, pericia, cd);
      if (!t) continue;
      novos[a.token] = t;
      p[a.token] = t.passou ? (metade ? 'metade' : 'anula') : 'total';
    }
    testes = novos;
    partes = p;
    aplicado = '';
  }

  const valorOk = $derived(tipo === 'condicao' || (valor !== null && Number.isFinite(valor) && valor > 0));
  /** condição: quem passou no teste não a recebe */
  const recebem = $derived(tipo === 'condicao' ? marcados.filter((a) => !testes[a.token]?.passou) : tipo === 'pv_temp' ? marcados.filter((a) => a.jogador) : marcados);
  /** PV temporários: a ameaça não tem onde guardar */
  const semLugar = $derived(tipo === 'pv_temp' ? marcados.filter((a) => !a.jogador) : []);

  function aplicar() {
    if (!valorOk || !recebem.length) return;
    const v = Math.trunc(valor ?? 0);
    const numero = rotuloDoDado.endsWith(`: ${v}`) ? rotuloDoDado : String(v);
    const rotulo =
      tipo === 'dano' ? `dano de ${NOME_TIPO_DANO[tipoDano].toLowerCase()} ${numero}` : tipo === 'cura' ? `cura ${numero}` : tipo === 'pv_temp' ? `PV temporários ${numero}` : nomeCondicao(condicao);
    const comTeste = tipo === 'dano' || tipo === 'condicao';
    ctrl.aplicarAMao({
      tipo,
      tokens: recebem.map((a) => a.token),
      rotulo,
      ...(tipo === 'condicao' ? { condicao } : { valor: v }),
      ...(tipo === 'dano' ? { tipoDano, partes: $state.snapshot(partes) } : {}),
      ...(comTeste && Object.keys(testes).length ? { testes: $state.snapshot(testes) } : {}),
    });
    aplicado = `Aplicado em ${recebem.length === 1 ? recebem[0].nome : `${recebem.length} alvos`}. O Desfazer está no cartão, no chat.`;
    testes = {};
    partes = {};
    // o valor sai (um segundo clique não aplica de novo); os alvos ficam, mesmo que a seleção do mapa mude
    escolha = { ...escolha, ...Object.fromEntries(marcados.map((a) => [a.token, true])) };
    valor = null;
    rotuloDoDado = '';
  }
</script>

<section class="combate resolver" aria-label="Resolver magia">
  <header>
    <strong><Hand size={13} /> {acao.magiaNome}</strong>
    <button type="button" class="fechar" aria-label="Fechar o painel de resolver" title="Fechar" onclick={() => (ctrl.resolvendo = null)}><X size={13} /></button>
  </header>
  <div class="quem">{acao.pedido.nome}{acao.efeito.resistencia ? ` · ${NOME_RESISTENCIA[acao.efeito.resistencia.pericia]} CD ${acao.cd}` : ''}</div>
  {#if acao.ameaca?.texto || acao.descricao}
    <details open={!inicio.dados.length}>
      <summary>Texto</summary>
      {#if acao.ameaca?.texto}<p>{acao.ameaca.texto}</p>{/if}
      {#if acao.descricao}<p>{acao.descricao}</p>{/if}
    </details>
  {/if}
  {#each acao.manuais as m, i (i)}<div class="aviso">Aprimoramento: {m.vezes > 1 ? `${m.vezes}× ` : ''}{m.texto}</div>{/each}
  {#if inicio.dados.length}
    <div class="dados" role="group" aria-label="Dados do texto">
      {#each inicio.dados as d, i (i)}
        <button type="button" class="dado" onclick={() => rolar(d)}><Dices size={11} /> {d.extra ? '+' : ''}{d.expr}{d.natureza === 'cura' ? ' cura' : d.natureza === 'pv_temp' ? ' PV temp.' : d.tipo ? ` ${NOME_TIPO_DANO[d.tipo].toLowerCase()}` : ''}</button>
      {/each}
    </div>
  {/if}

  <div class="tipos" role="radiogroup" aria-label="O que aplicar">
    {#each TIPOS as t (t.id)}
      <button type="button" role="radio" aria-checked={tipo === t.id} class:on={tipo === t.id} onclick={() => { tipo = t.id; aplicado = ''; }}>{t.rotulo}</button>
    {/each}
  </div>
  <div class="linha">
    {#if tipo === 'condicao'}
      <select aria-label="Condição a aplicar" bind:value={condicao}>
        {#each condicoes as c (c.id)}<option value={c.id}>{c.nome}</option>{/each}
      </select>
    {:else}
      <input type="number" class="valor" min="0" max="100000" placeholder="valor" aria-label="Valor" bind:value={valor} oninput={() => (aplicado = '')} />
      {#if tipo === 'dano'}
        <select aria-label="Tipo de dano" bind:value={tipoDano}>
          {#each TIPOS_DANO as t (t)}<option value={t}>{NOME_TIPO_DANO[t]}</option>{/each}
        </select>
      {/if}
    {/if}
  </div>
  {#if tipo === 'dano' || tipo === 'condicao'}
    <div class="linha teste">
      <select aria-label="Teste de resistência" bind:value={pericia}>
        {#each Object.entries(NOME_RESISTENCIA) as [id, nome] (id)}<option value={id}>{nome}</option>{/each}
      </select>
      <label>CD <input type="number" class="cd" min="0" max="999" aria-label="CD do teste" bind:value={cd} /></label>
      <button type="button" class="sec" disabled={!marcados.length || !cd} onclick={rolarTestes}>Rolar testes</button>
    </div>
  {/if}

  <ul class="alvos" aria-label="Em quem aplicar">
    {#each visiveis as a (a.token)}
      {@const t = testes[a.token]}
      <li>
        <label><input type="checkbox" checked={marcado(a)} onchange={(e) => (escolha = { ...escolha, [a.token]: e.currentTarget.checked })} /> <span>{a.nome}{a.oculto ? ' (oculto)' : a.jogador ? ' (jogador)' : ''}</span></label>
        {#if t}<span class="resultado" class:sim={t.passou} class:nao={!t.passou} title="d20 {t.d20}">{t.total} {t.passou ? 'passou' : 'falhou'}</span>{/if}
        {#if tipo === 'dano' && marcado(a)}
          <select aria-label="Quanto {a.nome} leva" value={partes[a.token] ?? 'total'} onchange={(e) => (partes = { ...partes, [a.token]: e.currentTarget.value as 'total' | 'metade' | 'anula' })}>
            <option value="total">inteiro</option>
            <option value="metade">metade</option>
            <option value="anula">nada</option>
          </select>
        {/if}
      </li>
    {:else}
      <li class="vazio">Marque os alvos na lista abaixo, ou selecione os tokens no mapa.</li>
    {/each}
  </ul>
  {#if alvos.length > visiveis.length || todos}
    <button type="button" class="mais" onclick={() => (todos = !todos)}>{todos ? 'Só os marcados' : `Mostrar todos os tokens (${alvos.length})`}</button>
  {/if}
  {#if semLugar.length}<div class="aviso" role="note">Token sem ficha de jogador não guarda PV temporários: {semLugar.map((a) => a.nome).join(', ')} {semLugar.length === 1 ? 'fica' : 'ficam'} de fora. Some no PV dele, se quiser.</div>{/if}
  {#if aplicado}<div class="ok" role="status">{aplicado}</div>{/if}
  <div class="botoes">
    <button type="button" class="pri" disabled={!valorOk || !recebem.length} onclick={aplicar}><Check size={13} /> Aplicar{recebem.length ? ` (${recebem.length})` : ''}</button>
    <button type="button" class="sec" onclick={() => (ctrl.resolvendo = null)}>Fechar</button>
  </div>
</section>

<style>
  .resolver { flex: none; max-height: 56vh; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; padding: 9px 12px; border-bottom: 1px solid var(--borda-forte); background: var(--superf); color: var(--texto); font-size: 12.5px; }
  header { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 13px; }
  header strong { display: inline-flex; align-items: center; gap: 6px; }
  .quem { color: var(--muted); font-size: 11.5px; }
  details { font-size: 11.5px; color: var(--texto-2); }
  summary { cursor: pointer; color: var(--texto); }
  details p { margin: 3px 0 0; white-space: pre-wrap; max-height: 110px; overflow-y: auto; }
  .aviso { color: var(--aviso); font-size: 11.5px; }
  .dados { display: flex; flex-wrap: wrap; gap: 4px; }
  .dado { display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); background: none; color: var(--texto); font: inherit; font-size: 11.5px; cursor: pointer; }
  .dado:hover { border-color: var(--sage); background: var(--sel); }
  .tipos { display: flex; gap: 0; }
  .tipos button { flex: 1; padding: 4px 2px; border: 1px solid var(--borda); background: var(--painel); color: var(--texto); font: inherit; font-size: 11.5px; cursor: pointer; }
  .tipos button + button { border-left: 0; }
  .tipos button:first-child { border-radius: var(--raio-p) 0 0 var(--raio-p); }
  .tipos button:last-child { border-radius: 0 var(--raio-p) var(--raio-p) 0; }
  .tipos button.on { background: var(--sel); border-color: var(--sage); font-weight: 600; }
  .linha { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  input[type='number'], select { padding: 4px 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 12px; min-width: 0; }
  .valor { width: 76px; }
  .cd { width: 54px; }
  .teste label { display: inline-flex; align-items: center; gap: 4px; font-size: 11.5px; }
  .alvos { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 3px; max-height: 150px; overflow-y: auto; flex: none; }
  .alvos li { display: flex; align-items: center; gap: 6px; padding: 2px 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); }
  .alvos label { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; cursor: pointer; }
  .alvos label input { flex: none; margin: 0; }
  .alvos label span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .alvos select { padding: 1px 3px; font-size: 11.5px; }
  .alvos .vazio { border: 0; color: var(--muted); font-size: 11.5px; }
  .resultado { flex: none; font-size: 11.5px; font-weight: 600; white-space: nowrap; }
  .sim { color: var(--sage); }
  .nao { color: var(--aviso); }
  .mais { align-self: flex-start; padding: 0; border: 0; background: none; color: var(--texto-2); font: inherit; font-size: 11.5px; text-decoration: underline; cursor: pointer; }
  .ok { font-size: 11.5px; color: var(--sage); }
  .botoes { display: flex; gap: 8px; position: sticky; bottom: -9px; margin-bottom: -9px; padding: 6px 0 9px; background: var(--superf); }
  .pri, .sec { display: inline-flex; align-items: center; gap: 6px; padding: 5px 11px; border-radius: var(--raio); font-size: 12.5px; font-weight: 600; cursor: pointer; }
  .pri { background: var(--sage); border: 1px solid var(--sage); color: var(--sobre-sage); }
  .sec { background: none; border: 1px solid var(--borda-forte); color: var(--texto); }
  .sec:hover { background: var(--hover); }
  .pri:disabled, .sec:disabled { opacity: 0.45; cursor: default; }
  .fechar { display: grid; place-items: center; width: 22px; height: 22px; padding: 0; border: 0; border-radius: var(--raio-p); background: none; color: var(--texto); cursor: pointer; }
  .fechar:hover { background: var(--hover); }
</style>
