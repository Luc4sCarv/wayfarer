<script lang="ts">
  import { classeBaseId } from '../regras/classes';
  import { confirmar as perguntar } from '../ui/confirmar';
  import { onMount, untrack } from 'svelte';
  import '../ficha/ficha.css';
  import '../criacao/assistente.css';
  import './nivel.css';
  import { catalogo as cat, carregarMagias } from '../conteudo';
  import { alternar } from '../criacao/contexto';
  import { casa } from '../ficha/util';
  import { capitalizar, nomeProf } from '../regras/criacao';
  import { oferendaKally } from '../regras/restricoesDeus';
  import { nivelTotal } from '../regras/niveis';
  import {
    PASSOS_NIVEL, aplicarNivel, analisarNivel, atributosBloqueadosNoPatamar, classesDisponiveis, historicoDoNivel, idxPassoNivel, magiasParaAprender,
    opcoesDePoder, rascunhoNivelNovo, trocarClasseDoNivel, validarNivel, type PassoNivel, type RascunhoNivel,
  } from '../regras/subirNivel';
  import { ATRIBUTOS, NOME_ATRIBUTO, type AtributoId, type Ficha } from '../regras/tipos';
  import { apagarRascunhoNivel, carregarRascunhoNivel, salvarRascunhoNivel } from './rascunho';
  import Cartoes from '../ui/Cartoes.svelte';
  import { passaNoFiltro, sufixoLivro } from '../livros/mostrar';
  import FiltroLivro from '../ui/FiltroLivro.svelte';
  import Sigla from '../ui/Sigla.svelte';
  import { escolherPorMim } from '../regras/niveisCriacao';
  import { irParaFalta } from '../criacao/falta';
  import EscolhasPoder from '../ficha/blocos/EscolhasPoder.svelte';

  let { ficha, uiId, onconfirmar, onsair, criacao }: {
    ficha: Ficha;
    uiId?: string;
    /** recebe a ficha com o nível aplicado */
    onconfirmar: (g: Ficha) => void;
    /** fecha o assistente (o rascunho fica salvo) */
    onsair: () => void;
    /** dentro do assistente de criação: níveis seguintes até `alvo` */
    criacao?: { alvo: number; onate: () => void; onvoltar: () => void };
  } = $props();
  let area = $state<HTMLElement>();

  const f = $derived($state.snapshot(ficha) as Ficha);
  /** "Seguir o livro à risca" da ficha: desligado, nada fica travado (a validação só avisa) */
  const livro = $derived(ficha.livroARisca !== false);
  const novo = () => rascunhoNivelNovo($state.snapshot(ficha) as Ficha, cat);
  // svelte-ignore state_referenced_locally
  const inicial = untrack(() => {
    const salvo = carregarRascunhoNivel(uiId, nivelTotal(f, cat.xpPorNivel));
    return salvo && cat.classes[salvo.classe] ? salvo : novo();
  });
  let r: RascunhoNivel = $state(inicial);
  const vazio = untrack(() => JSON.stringify(novo()));
  let magiasOk = $state(Object.keys(cat.magias).length > 0);
  let erro = $state('');
  let buscaPoder = $state('');
  let grupoPoder = $state('');
  let mostrarIndisp = $state(false);
  let buscaMagia = $state('');
  let circuloMagia = $state(0);

  onMount(() => {
    void carregarMagias().then(() => (magiasOk = true));
  });

  const an = $derived((void magiasOk, analisarNivel(f, r, cat)));
  // Kallyadranoch cobra uma oferenda em tesouro por nível: o app lembra, não desconta
  const oferenda = $derived(f.poderesNaConta === true && (f.divindadeId || r.divindadeId) === 'kallyadranoch' ? oferendaKally(an.nivelDepois) : null);
  const val = $derived(validarNivel(r.passo, an, r, f, cat));
  const total = $derived(validarNivel('resumo', an, r, f, cat));
  const indice = $derived(idxPassoNivel(r.passo));
  const classes = $derived(classesDisponiveis(f, cat));
  const tem = $derived(an.dAntes.niveisClasse);

  // rascunho salvo a cada mudança (rascunho idêntico ao inicial = nada a guardar)
  $effect(() => {
    const snap = $state.snapshot(r) as RascunhoNivel;
    const semMudanca = snap.alcancado === 0 && JSON.stringify({ ...snap, passo: 'classe' }) === vazio;
    if (semMudanca) apagarRascunhoNivel(uiId);
    else salvarRascunhoNivel(uiId, snap);
  });

  function ir(p: PassoNivel) {
    if (idxPassoNivel(p) <= r.alcancado) r.passo = p;
  }
  function avancar() {
    if (!val.ok) return;
    const prox = PASSOS_NIVEL[indice + 1];
    if (!prox) return;
    r.passo = prox.id;
    r.alcancado = Math.max(r.alcancado, idxPassoNivel(prox.id));
  }
  function voltar() {
    const ant = PASSOS_NIVEL[indice - 1];
    if (ant) r.passo = ant.id;
  }
  function escolherClasse(id: string) {
    if (id === r.classe) return;
    trocarClasseDoNivel(f, r, id);
    r.alcancado = Math.min(r.alcancado, 0);
  }
  function confirmar() {
    erro = '';
    try {
      onconfirmar(aplicarNivel(f, $state.snapshot(r) as RascunhoNivel, cat));
    } catch (e) {
      erro = (e as Error).message;
    }
  }
  /** o rascunho guarda só as listas mexidas aqui; a base é a da ficha */
  function responder(fn: (alvo: { escolhasPoder?: Record<string, string[]> }) => void) {
    const antes = $state.snapshot(an.final.escolhasPoder) ?? {};
    const alvo: { escolhasPoder?: Record<string, string[]> } = { escolhasPoder: { ...antes } };
    fn(alvo);
    const chaves = new Set(an.escolhas.map((e) => e.chave));
    r.escolhasPoder = Object.fromEntries([...chaves].map((k) => [k, alvo.escolhasPoder?.[k] ?? []]));
  }
  /** preenche o que falta neste nível e mostra o resumo */
  function porMim() {
    const s = $state.snapshot(r) as RascunhoNivel;
    escolherPorMim(f, s, cat);
    r = { ...s, passo: 'resumo', alcancado: PASSOS_NIVEL.length - 1 };
  }
  async function descartar() {
    if (!(await perguntar({ titulo: 'Descartar o rascunho', texto: 'Descartar o rascunho deste nível e recomeçar?', confirmar: 'Descartar', perigo: true }))) return;
    apagarRascunhoNivel(uiId);
    r = novo();
  }

  const estado = (p: PassoNivel) => {
    if (p === r.passo) return 'on';
    if (idxPassoNivel(p) > r.alcancado) return '';
    return validarNivel(p, an, r, f, cat).ok ? 'ok' : 'pend';
  };

  // ----- escolhas -----
  let filtroLivroPoder = $state('');
  let filtroLivroMagia = $state('');
  const opcoes = $derived(r.passo === 'escolhas' && an.ganhaPoder ? opcoesDePoder(an, cat) : []);
  const opcoesVisiveis = $derived(opcoes.filter((o) => !o.possui && (mostrarIndisp || !livro || o.falta.length === 0 || r.poder?.id === o.poder.id) && (!grupoPoder || o.grupo === grupoPoder) && casa(o.poder.nome, buscaPoder) && passaNoFiltro(o.poder, filtroLivroPoder)));
  const ocultas = $derived(opcoes.filter((o) => !o.possui && o.falta.length > 0).length);
  const bloqueados = $derived(r.passo === 'escolhas' && an.ganhaPoder ? atributosBloqueadosNoPatamar(an, cat) : []);
  const listaMagias = $derived(r.passo === 'escolhas' && magiasOk && an.magiasNovas > 0 && (!an.precisaEscolas || r.escolas.length === 3) ? magiasParaAprender(an, r, f, cat).filter((m) => casa(m.nome, buscaMagia) && (!circuloMagia || m.circulo === circuloMagia) && passaNoFiltro(m, filtroLivroMagia)) : []);
  const escolasTodas = $derived(magiasOk ? [...new Set(Object.values(cat.magias).filter((m) => !m.faltando).map((m) => capitalizar(m.escola)))].sort((a, b) => a.localeCompare(b)) : []);
  const treinadas = $derived(new Set(an.dAntes.pericias.filter((p) => p.treinada).map((p) => p.id)));
  const nomePericia = (id: string) => cat.pericias.find((p) => p.id === id)?.nome ?? id;
  const nomePoder = (id: string) => cat.poderes[id]?.nome ?? an.classe?.poderes.find((p) => p.id === id)?.nome ?? id;
  const semEscolhas = $derived(!an.ganhaPoder && an.magiasNovas === 0 && !an.precisaEscolas && !an.precisaCaminho && an.periciasNovas === 0 && !an.deus.precisa && !an.escolhas.length && !an.habilidades.some((h) => h.pedeEscolha));
  const concedidosDoDeus = $derived((cat.deuses[r.divindadeId]?.poderes_concedidos ?? []).map((id) => cat.poderes[id]).filter(Boolean));
  const historico = $derived(historicoDoNivel(an, r, cat));
  // de raça e de grupo vêm de outros livros: a aba só aparece se houver
  const daCategoria = (c: string) => Object.values(cat.poderes).some((p) => p.categoria === c && !p.faltando);
  const grupos = [['', 'Todos'], ['classe', 'Da classe'], ['combate', 'Combate'], ['destino', 'Destino'], ['magia', 'Magia'], ['tormenta', 'Tormenta'], ...[['raca', 'De raça'], ['grupo', 'De grupo'], ['distincao', 'Distinção']].filter(([c]) => daCategoria(c))];
  const nomeGrupo = (g: string) => (g === 'raca' ? 'de raça' : g === 'grupo' ? 'de grupo' : g);
  const sa = (n: number) => (n > 0 ? `+${n}` : String(n));
</script>

<div class="assist nivel">
  <div class="cab">
    <h1>{criacao ? `Criação: nível ${an.nivelDepois} de ${criacao.alvo}` : `Subir de nível: ${an.nivelAntes} → ${an.nivelDepois}`}</h1>
    <div class="acoes-cab">
      <button type="button" onclick={descartar}>{criacao ? 'Recomeçar este nível' : 'Descartar rascunho'}</button>
      <span class="espaco" aria-hidden="true"></span>
      <button type="button" onclick={onsair}>Sair (o rascunho fica salvo)</button>
    </div>
  </div>

  {#if criacao}
    <div class="barra-niveis">
      <b>Nível {an.nivelDepois} de {criacao.alvo}{criacao.alvo > an.nivelDepois ? `: depois deste faltam ${criacao.alvo - an.nivelDepois}` : ': é o último'}</b>
      <button type="button" onclick={criacao.onvoltar}>Voltar um nível</button>
      <button type="button" onclick={porMim} disabled={!magiasOk}>Escolher por mim</button>
      {#if criacao.alvo > an.nivelDepois}<button type="button" onclick={criacao.onate} disabled={!magiasOk}>Escolher por mim até o nível {criacao.alvo}</button>{/if}
    </div>
  {/if}

  <ol class="passos" aria-label="Passos da subida de nível">
    {#each PASSOS_NIVEL as p, i (p.id)}
      <li>
        <button type="button" class="passo-bt {estado(p.id)}" aria-current={p.id === r.passo ? 'step' : undefined} disabled={idxPassoNivel(p.id) > r.alcancado} onclick={() => ir(p.id)}><span class="pn">{i + 1}</span><span class="rot-p">{p.rotulo}</span></button>
      </li>
    {/each}
  </ol>

  <p class="onde" role="status">Passo <b>{indice + 1}</b> de {PASSOS_NIVEL.length}: {PASSOS_NIVEL[indice]?.rotulo}. <span class="mut">{indice + 1 === PASSOS_NIVEL.length ? 'É o último.' : `Faltam ${PASSOS_NIVEL.length - indice - 1}.`}</span></p>

  <div class="meio">
  <div class="corpo" bind:this={area}>
    {#if r.passo === 'classe'}
      <section class="passo">
        <h2>Classe deste nível</h2>
        <p class="mut">Continue na mesma classe ou escolha outra (multiclasse: mais versatilidade, em troca de poder bruto). Seu nível de personagem é a soma dos níveis de todas as classes.</p>
        <Cartoes
          rotulo="Classes"
          marcados={[r.classe]}
          itens={classes.map((x) => ({ id: x.id, nome: x.nivel ? `${x.nome} (nv ${x.nivel})` : x.nome, resumo: cat.classes[x.id].descricao, livro: cat.classes[x.id].fonte?.livro, motivo: livro || x.mesmaClasse ? (x.bloqueio ?? undefined) : undefined }))}
          onescolher={escolherClasse}
        />
        {#if an.classe}
          <div class="detalhe">
            <p><b>{an.classe.nome}</b>{#if an.classe.variante_de} · Variante de {cat.classes[classeBaseId(an.classe)]?.nome}{/if}: {an.novaClasse ? 'nova classe (1º nível)' : `${an.ncAntes}º → ${an.ncDepois}º nível`} · atributo-chave: {an.classe.atributo_chave}</p>
            {#if oferenda}<p class="alerta" role="status">Devoto de Kallyadranoch: para chegar ao {an.nivelDepois}º nível, faça uma oferenda em tesouro {an.nivelDepois === 2 ? '' : 'de '}{oferenda} (o app não desconta).</p>{/if}
            <p><b>PV:</b> {an.classe.pv.por_nivel} + Constituição por nível (mín. 1). <b>PM:</b> {an.classe.pm_por_nivel} por nível{an.classe.magias && !an.classe.magias.simuladas ? ' + atributo-chave de magia ao entrar na classe' : ''}.</p>
            {#if an.novaClasse}
              <ul class="regras">
                <li><b>PV:</b> o 1º nível numa nova classe dá os PV de um nível subsequente ({an.classe.pv.por_nivel} + Con), não os iniciais ({an.classe.pv.inicial}).</li>
                <li><b>PM:</b> os PM de cada classe se somam.</li>
                <li><b>Perícias e proficiências:</b> ao entrar numa nova classe você não ganha as perícias treinadas nem as proficiências dela (ficam as da sua primeira classe: {an.dAntes.proficiencias.join(', ') || 'nenhuma'}).</li>
                <li><b>Divindade:</b> se as classes têm listas de divindades, a classe com menos opções determina a divindade (dá para trocar); sem divindade compatível, a multiclasse não pode ser feita.</li>
              </ul>
            {/if}
          </div>
        {/if}
      </section>

    {:else if r.passo === 'ganhos'}
      <section class="passo">
        <h2>Ganhos automáticos do nível {an.nivelDepois}</h2>
        <table class="tab">
          <thead><tr><th>O que muda</th><th class="n">Antes</th><th class="n">Depois</th></tr></thead>
          <tbody>
            {#each an.linhas as l (l.rotulo)}
              <tr><td>{l.rotulo}</td><td class="n">{l.antes}</td><td class="n"><b>{l.depois}</b></td></tr>
            {/each}
          </tbody>
        </table>
        <p><b>PV {sa(an.ganhoPv)}</b> — classe: {an.textoPv}.</p>
        <p><b>PM {sa(an.ganhoPm)}</b> — {an.textoPm}.</p>
        <p class="mut">Seu bônus em perícias passa a metade do nível ({Math.floor(an.dDepois.nivel / 2)}).</p>
        <h3>Habilidades de classe: {an.classe?.nome} {an.ncDepois}º nível</h3>
        <p class="mut">Tabela da classe: {an.textoTabela || '—'}</p>
        {#each an.habilidades as h (h.id)}
          <details class="mini-det" open={!h.melhora}>
            <summary><b>{h.nome}</b> {h.melhora ? '(melhora)' : '(nova)'}</summary>
            <p>{h.descricao}</p>
          </details>
        {:else}
          <p class="mut">Nenhuma habilidade nova com nome neste nível{an.ganhaPoder ? ' (só o poder de classe)' : ''}.</p>
        {/each}
        {#if an.ganhaPoder}<p>Este nível dá <b>um poder de classe</b> (pode ser trocado por um poder geral): você escolhe no próximo passo.</p>{/if}
        {#if an.magiasNovas > 0}<p>Você aprende <b>{an.magiasNovas}</b> magia(s) nova(s) (até o {an.circuloMax}º círculo).</p>{/if}
        {#if an.novaClasse}<p class="mut">Perícias treinadas e proficiências da nova classe <b>não</b> são ganhas.</p>{/if}
      </section>

    {:else if r.passo === 'escolhas'}
      <section class="passo">
        <h2>Escolhas do nível {an.nivelDepois}</h2>
        {#if semEscolhas}<p class="mut">Este nível não pede nenhuma escolha. Avance para o resumo.</p>{/if}

        {#if an.precisaCaminho}
          <h3>Caminho do arcanista</h3>
          <div class="checks">
            {#each ['mago', 'bruxo', 'feiticeiro'] as cm (cm)}
              <label><input type="radio" name="caminho-n" checked={r.caminho === cm} onchange={() => { r.caminho = cm as typeof r.caminho; r.magias = []; }} /> {capitalizar(cm)} ({cm === 'feiticeiro' ? 'Carisma' : 'Inteligência'})</label>
            {/each}
          </div>
        {/if}

        {#if an.ganhaPoder}
          <h3>Poder do nível (de {an.classe?.nome} ou geral no lugar dele)</h3>
          <p class="mut">Selecionado: <b>{r.poder ? nomePoder(r.poder.id) : 'nenhum'}</b>. Poderes com pré-requisito não cumprido ficam ocultos{ocultas ? ` (${ocultas})` : ''}.</p>
          <div class="filtros">
            <input type="search" placeholder="Buscar poder" aria-label="Buscar poder" bind:value={buscaPoder} />
            <select aria-label="Grupo de poderes" bind:value={grupoPoder}>
              {#each grupos as [v, rot] (v)}<option value={v}>{rot}</option>{/each}
            </select>
            <label><input type="checkbox" bind:checked={mostrarIndisp} /> mostrar também os sem pré-requisito</label>
            <FiltroLivro bind:valor={filtroLivroPoder} rotulo="Filtrar poderes por livro" />
            <span class="mut peq">{opcoesVisiveis.length} poderes</span>
          </div>
          <div class="lista-rolagem">
            {#each opcoesVisiveis as o (o.poder.id)}
              {@const sel = r.poder?.id === o.poder.id}
              <div class="linha-item" class:indisp={o.falta.length > 0}>
                <label class="nome-item">
                  <input type="radio" name="poder-n" checked={sel} disabled={livro && o.falta.length > 0} onchange={() => (r.poder = { id: o.poder.id, atributo: o.poder.id === 'aumento-de-atributo' ? (r.poder?.atributo ?? undefined) : undefined })} />
                  <b>{o.poder.nome}</b><Sigla de={o.poder} />
                  <small class="mut">{o.grupo === 'classe' ? `poder de ${an.classe?.nome.toLowerCase()}` : `geral · ${nomeGrupo(o.grupo)}`}</small>
                  {#if o.falta.length}<small class="alerta"> falta: {o.falta.join('; ')}</small>{/if}
                </label>
                <details class="mini-det"><summary>detalhes</summary><p>{o.poder.descricao}</p></details>
              </div>
            {:else}
              <p class="mut">Nenhum poder encontrado.</p>
            {/each}
          </div>
          {#if r.poder?.id === 'aumento-de-atributo'}
            <p>
              <label>+1 em
                <select aria-label="Atributo do aumento" value={r.poder.atributo ?? ''} onchange={(e) => (r.poder = { id: 'aumento-de-atributo', atributo: (e.currentTarget.value || undefined) as AtributoId | undefined })}>
                  <option value="">(escolher)</option>
                  {#each ATRIBUTOS as a (a)}<option value={a} disabled={livro && bloqueados.includes(a)}>{NOME_ATRIBUTO[a]}{bloqueados.includes(a) ? ' (já neste patamar)' : ''}</option>{/each}
                </select>
              </label>
              <small class="mut">Uma vez por patamar para o mesmo atributo.</small>
            </p>
          {/if}
        {/if}

        {#if an.escolhas.length}
          <h3>Escolhas dos poderes e habilidades</h3>
          <EscolhasPoder ficha={an.final} d={an.dDepois} {cat} lista={an.escolhas} legenda="Escolha" comTexto mudar={responder} />
        {/if}

        {#if an.periciasNovas > 0}
          <h3>Perícias treinadas novas: escolha {an.periciasNovas} ({r.pericias.length}/{an.periciasNovas})</h3>
          <div class="checks">
            {#each cat.pericias.filter((p) => !treinadas.has(p.id) && (!an.periciasPermitidas || an.periciasPermitidas.includes(p.id))) as p (p.id)}
              {@const m = r.pericias.includes(p.id)}
              <label><input type="checkbox" checked={m} disabled={livro && !m && r.pericias.length >= an.periciasNovas} onchange={() => alternar(r.pericias, p.id)} /> {p.nome}</label>
            {/each}
          </div>
        {/if}

        {#if an.precisaEscolas}
          <h3>Escolas de magia: escolha 3 ({r.escolas.length}/3). A escolha não muda depois.</h3>
          {#if !magiasOk}<p class="mut" role="status">Carregando o catálogo de magias...</p>{/if}
          <div class="checks">
            {#each escolasTodas as e (e)}
              {@const m = r.escolas.includes(e)}
              <label><input type="checkbox" checked={m} disabled={livro && !m && r.escolas.length >= 3} onchange={() => { alternar(r.escolas, e); r.magias = []; }} /> {e}</label>
            {/each}
          </div>
        {/if}

        {#if an.magiasNovas > 0}
          <h3>Magias novas: escolha {an.magiasNovas} ({r.magias.length}/{an.magiasNovas}) até o {an.circuloMax}º círculo</h3>
          {#if !magiasOk}
            <p class="mut" role="status">Carregando o catálogo de magias...</p>
          {:else if an.precisaEscolas && r.escolas.length !== 3}
            <p class="alerta">Escolha as 3 escolas para ver as magias.</p>
          {:else}
            <div class="filtros">
              <input type="search" placeholder="Buscar magia" aria-label="Buscar magia" bind:value={buscaMagia} />
              <select aria-label="Círculo" bind:value={circuloMagia}>
                <option value={0}>Todos os círculos</option>
                {#each Array(an.circuloMax) as _, i}<option value={i + 1}>{i + 1}º círculo</option>{/each}
              </select>
              <FiltroLivro bind:valor={filtroLivroMagia} rotulo="Filtrar magias por livro" />
              <span class="mut peq">{listaMagias.length} disponíveis</span>
            </div>
            <div class="lista-rolagem">
              {#each listaMagias as m (m.id)}
                {@const marcado = r.magias.includes(m.id)}
                <div class="linha-item">
                  <label class="nome-item"><input type="checkbox" checked={marcado} disabled={livro && !marcado && r.magias.length >= an.magiasNovas} onchange={() => alternar(r.magias, m.id)} /> <b>{m.nome}</b><Sigla de={m} /> <small class="mut">{m.circulo}º · {m.escola} · {m.pm} PM · {m.alcance}</small></label>
                  <details class="mini-det"><summary>detalhes</summary><p>{m.descricao}</p></details>
                </div>
              {:else}
                <p class="mut">Nenhuma magia encontrada.</p>
              {/each}
            </div>
          {/if}
        {/if}

        {#if an.deus.precisa}
          <h3>Divindade</h3>
          <p class="alerta">{an.deus.motivo}</p>
          <label>Divindade
            <select value={r.divindadeId} onchange={(e) => { r.divindadeId = e.currentTarget.value; r.concedidos = []; }}>
              <option value="">(escolher)</option>
              {#each livro ? an.deus.compativeis : Object.values(cat.deuses).filter((x) => !x.faltando) as dd (dd.id)}<option value={dd.id}>{dd.nome}{sufixoLivro(dd)}</option>{/each}
            </select>
          </label>
          {#if r.divindadeId && concedidosDoDeus.length}
            <p>Poderes concedidos: escolha {an.deus.qtd} ({r.concedidos.length}/{an.deus.qtd})</p>
            <div class="checks">
              {#each concedidosDoDeus as p (p.id)}
                {@const m = r.concedidos.includes(p.id)}
                <label title={p.descricao}><input type="checkbox" checked={m} disabled={livro && !m && r.concedidos.length >= an.deus.qtd} onchange={() => alternar(r.concedidos, p.id)} /> {p.nome} <Sigla de={p} /></label>
              {/each}
            </div>
          {/if}
        {/if}

        {#if an.habilidades.some((h) => h.pedeEscolha)}
          <h3>Habilidades que pedem uma escolha</h3>
          <p class="mut">Estas não mudam números na ficha: anote o que escolheu (vai para o histórico).</p>
          {#each an.habilidades.filter((h) => h.pedeEscolha) as h (h.id)}
            <label class="campo"><span>{h.nome}</span><input type="text" placeholder="Sua escolha (opcional)" value={r.notas[h.id] ?? ''} oninput={(e) => (r.notas[h.id] = e.currentTarget.value)} /></label>
            <details class="mini-det"><summary>descrição</summary><p>{h.descricao}</p></details>
          {/each}
        {/if}
      </section>

    {:else}
      <section class="passo">
        <h2>Resumo do nível {an.nivelDepois}</h2>
        <div class="grade-resumo">
          <div class="resumo-bloco">
            <h3>O que muda</h3>
            <table class="tab">
              <thead><tr><th>Item</th><th class="n">Antes</th><th class="n">Depois</th></tr></thead>
              <tbody>{#each an.linhas as l (l.rotulo)}<tr><td>{l.rotulo}</td><td class="n">{l.antes}</td><td class="n"><b>{l.depois}</b></td></tr>{/each}</tbody>
            </table>
          </div>
          <div class="resumo-bloco">
            <h3>Será gravado no histórico</h3>
            <ul>{#each historico as h, i (i)}<li><span class="mut">{h.fonte}</span> → {h.escolha}</li>{/each}</ul>
          </div>
        </div>
        {#if !total.ok}<ul class="alerta">{#each total.motivos as m, i (i)}<li>{m}</li>{/each}</ul>{/if}
        {#if total.avisos?.length}<p class="mut">Fora das regras do livro (liberado):</p><ul class="alerta">{#each total.avisos as m, i (i)}<li>{m}</li>{/each}</ul>{/if}
        {#if erro}<p class="erro" role="alert">{erro}</p>{/if}
        <p class="mut">Confirmar aplica o nível na ficha. O botão "Desfazer nível" (na ficha) remove este nível depois, usando o histórico.</p>
      </section>
    {/if}
  </div>

  <aside class="previa" aria-label="Prévia">
    <span>Nível <b>{an.dAntes.nivel} → {an.dDepois.nivel}</b></span>
    <span title="Pontos de vida: quanto dano o personagem aguenta">PV <b>{an.dAntes.pvMax.total} → {an.dDepois.pvMax.total}</b></span>
    <span title="Pontos de mana: energia para habilidades e magias">PM <b>{an.dAntes.pmMax.total} → {an.dDepois.pmMax.total}</b></span>
    <span title="Defesa: dificuldade para te acertarem">Defesa <b>{an.dAntes.defesa.total} → {an.dDepois.defesa.total}</b></span>
    {#if an.classe}<span>{an.classe.nome} <b>{an.ncAntes} → {an.ncDepois}</b></span>{/if}
    <div class="escolhas-feitas">
      {#if r.poder}<p><span class="mut">Poder:</span> {nomePoder(r.poder.id)}</p>{/if}
      {#if r.magias.length}<p><span class="mut">Magias:</span> {r.magias.map((id) => cat.magias[id]?.nome ?? id).join(', ')}</p>{/if}
      <p><span class="mut">Perícias treinadas:</span> {an.dDepois.pericias.filter((p) => p.treinada).map((p) => p.nome).join(', ') || 'nenhuma'}</p>
    </div>
  </aside>
  </div>

  <div class="rodape">
    <button type="button" onclick={voltar} disabled={indice === 0}>Voltar</button>
    <div class="motivo" aria-live="polite">
      {#if r.passo === 'resumo'}
        {#if !total.ok}<span class="alerta">Resolva as pendências para confirmar.</span>{:else}<span class="mut">Tudo certo: pode confirmar.</span>{/if}
      {:else if !val.ok}
        <span class="alerta">Para avançar, falta:</span>
        <ul class="alerta">{#each val.motivos as m, i (i)}<li><button type="button" class="falta-link" onclick={() => irParaFalta(area, m)}>{m}</button></li>{/each}</ul>
      {/if}
    </div>
    {#if r.passo === 'resumo'}
      <button type="button" class="pri" onclick={confirmar} disabled={!total.ok}>Confirmar nível {an.nivelDepois}</button>
    {:else}
      <button type="button" class="pri" onclick={avancar} disabled={!val.ok}>Avançar</button>
    {/if}
  </div>
</div>
