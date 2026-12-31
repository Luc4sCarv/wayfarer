<script lang="ts">
  import { confirmar } from '../ui/confirmar';
  import { onMount, untrack } from 'svelte';
  import '../ficha/ficha.css';
  import './assistente.css';
  import { catalogo, carregarMagias } from '../conteudo';
  import { registrarLivros, semFantasmas } from '../livros/origem';
  import { infoDoLivro } from '../livros/instalados';
  import { arquivosDisponivel, iniciarUrls, removerRetrato, salvarRetrato, urlArquivo } from '../arquivos';
  import { ErroRetrato, prepararRetrato } from '../retrato';
  import { guardarPrefs, temaEfetivo } from '../fichaUi';
  import { criarFichaSalva, novoId, type FichaSalva } from '../fichas';
  import { apagarRascunho, carregarRascunho, salvarRascunho } from '../assistente';
  import { PASSOS_TODOS, analisar, fichaFinal, passosDe, rascunhoNovo, reconciliar, validarPasso, validarTudo, type PassoId, type Rascunho } from '../regras/criacao';
  import { fornecerAssist } from './contexto';
  import PassoRaca from './PassoRaca.svelte';
  import PassoClasse from './PassoClasse.svelte';
  import PassoAtributos from './PassoAtributos.svelte';
  import PassoOrigem from './PassoOrigem.svelte';
  import PassoPericias from './PassoPericias.svelte';
  import PassoDivindade from './PassoDivindade.svelte';
  import PassoEquip from './PassoEquip.svelte';
  import PassoMagias from './PassoMagias.svelte';
  import PassoDetalhes from './PassoDetalhes.svelte';
  import PassoResumo from './PassoResumo.svelte';
  import { observarApp, temaDoApp } from '../temaApp';
  import CriacaoRapida from '../ui/CriacaoRapida.svelte';
  import LivroARisca from '../ficha/blocos/LivroARisca.svelte';
  import { fichaRapidaDe, type PedidoRapido } from '../regras/criacaoRapida';
  import SubirNivel from '../nivel/SubirNivel.svelte';
  import { apagarRascunhoNivel } from '../nivel/rascunho';
  import { finalizarNivel, subirAte } from '../regras/niveisCriacao';
  import { desfazerUltimoNivel } from '../regras/subirNivel';
  import { nivelTotal } from '../regras/niveis';
  import { irParaFalta } from './falta';
  import { pedeMagias } from '../regras/escolhasDePoder';
  import type { Ficha } from '../regras/tipos';

  let temaApp = $state(temaDoApp());
  $effect(() => observarApp(() => (temaApp = temaDoApp())));

  let {
    modo = 'continuar',
    sistema,
    onconcluir,
    oncancelar,
  }: {
    /** novo: rascunho vazio; continuar: o rascunho salvo (ou vazio); aleatoria: gera um personagem e já cria a ficha */
    modo?: 'novo' | 'continuar' | 'aleatoria';
    sistema?: string;
    onconcluir: (s: FichaSalva) => void;
    oncancelar: () => void;
  } = $props();

  // o que falta por livro desligado (de alguma ficha aberta antes) não entra na criação
  const cat = semFantasmas(catalogo);
  let magiasCarregadas = $state(false);
  let baseOk = $state(false);
  let pronto = $state(false);
  let r: Rascunho = $state(rascunhoNovo(novoId()));
  let avisos: string[] = $state([]);
  let retratoErro = $state('');

  const rng = () => Math.random();
  const temProgresso = (q: Rascunho) => q.alcancado > 0 || !!q.racaId || !!q.classeId || !!q.nome.trim();

  async function garantirMagias() {
    if (magiasCarregadas) return;
    await carregarMagias();
    magiasCarregadas = true;
  }
  let pedindoRapida = $state(false);
  let area = $state<HTMLElement>();

  onMount(() => {
    if (arquivosDisponivel()) iniciarUrls().then(() => (baseOk = true), () => {});
    (async () => {
      if (modo === 'aleatoria') {
        pedindoRapida = true; // "Criar rápido" (pronto fica falso: não mexe no rascunho salvo)
        return;
      }
      {
        const salvo = modo === 'continuar' ? carregarRascunho() : null;
        if (salvo) {
          r = salvo;
          // rascunho antigo pode ter escolhas sobrando (e a tela delas nem aparece): limpa e avisa
          await garantirMagias();
          avisos = reconciliar(r, null, cat);
        } else {
          if (modo === 'novo') {
            const velho = carregarRascunho();
            if (velho) void removerRetrato(velho.fichaId);
          }
          r = rascunhoNovo(novoId());
        }
      }
      if (r.passo === 'magias' || r.classeId) void garantirMagias();
      pronto = true;
    })();
  });

  const passos = $derived(passosDe(r, cat));
  // as listas de magias só existem depois de carregadas: a análise é refeita
  const an = $derived((void magiasCarregadas, analisar(r, cat)));
  const total = $derived(validarTudo(r, cat, an));
  const val = $derived(validarPasso(r.passo, r, cat, an));
  const indice = $derived(Math.max(0, passos.findIndex((p) => p.id === r.passo)));
  const idxTodos = (id: PassoId) => PASSOS_TODOS.findIndex((p) => p.id === id);

  // rascunho salvo a cada mudança (depois de pronto, para não gravar o vazio por cima do rascunho existente)
  $effect(() => {
    const snap = $state.snapshot(r) as Rascunho;
    if (pronto) salvarRascunho(snap);
  });
  // o passo aberto pode sumir (trocou para uma classe sem magias)
  $effect(() => {
    if (pronto && !passos.some((p) => p.id === r.passo)) r.passo = 'classe';
  });
  $effect(() => {
    if (r.passo === 'magias' || an.d.poderes.escolhas.some(pedeMagias)) void garantirMagias();
  });

  function alterar(fn: (q: Rascunho) => void) {
    const ant = $state.snapshot(r) as Rascunho;
    fn(r);
    const novos = reconciliar(r, ant, cat);
    if (novos.length) avisos = novos;
  }
  function ir(passo: PassoId) {
    if (idxTodos(passo) > r.alcancado) return;
    r.passo = passo;
  }
  function avancar() {
    if (!val.ok) return;
    const prox = passos[indice + 1];
    if (!prox) return;
    r.passo = prox.id;
    r.alcancado = Math.max(r.alcancado, idxTodos(prox.id));
  }
  function voltar() {
    const ant = passos[indice - 1];
    if (ant) r.passo = ant.id;
  }

  /** criar rápido: sorteia o que ficou em branco e já abre a ficha (sem passar pelo Resumo) */
  async function rapido(pedido: PedidoRapido) {
    pedindoRapida = false;
    await garantirMagias();
    pronto = false;
    const id = novoId();
    void removerRetrato(untrack(() => r.fichaId)); // a imagem do rascunho anterior não vale mais
    const ficha = fichaRapidaDe(cat, id, pedido, rng);
    guardarSalva(ficha, id);
  }
  function cancelarRapida() {
    pedindoRapida = false;
    if (modo === 'aleatoria') oncancelar();
  }
  async function descartar() {
    if (temProgresso(r) && !(await confirmar({ titulo: 'Descartar o rascunho', texto: 'Descartar o rascunho e recomeçar? O que você já escolheu será perdido.', confirmar: 'Descartar', perigo: true }))) return;
    await removerRetrato(r.fichaId);
    apagarRascunho();
    apagarRascunhoNivel(r.fichaId);
    r = rascunhoNovo(novoId());
    avisos = [];
  }
  function sair() {
    oncancelar();
  }

  const retratoUrl = $derived.by(() => {
    const v = r.retrato;
    if (!v) return '';
    if (/^data:/i.test(v)) return v;
    return baseOk ? urlArquivo(v) : '';
  });
  async function enviarRetrato(arq: File) {
    retratoErro = '';
    try {
      const { bytes, ext } = await prepararRetrato(arq);
      r.retrato = await salvarRetrato(r.fichaId, ext, bytes);
    } catch (e) {
      retratoErro = e instanceof ErroRetrato ? e.message : 'Não foi possível salvar a imagem.';
    }
  }
  async function tirarRetrato() {
    retratoErro = '';
    delete r.retrato;
    await removerRetrato(r.fichaId);
  }

  fornecerAssist({
    get r() { return r; },
    get an() { return an; },
    get cat() { return cat; },
    get val() { return val; },
    get total() { return total; },
    get magiasCarregadas() { return magiasCarregadas; },
    alterar,
    ir,
    get retratoPode() { return arquivosDisponivel(); },
    get retratoUrl() { return retratoUrl; },
    get retratoErro() { return retratoErro; },
    enviarRetrato,
    removerRetrato: tirarRetrato,
    rolar: rng,
  });

  function guardarSalva(ficha: Ficha, id: string) {
    const deLivros = registrarLivros(ficha, cat, (livro) => infoDoLivro(livro)?.nome);
    if (deLivros) ficha = { ...ficha, deLivros };
    const s = criarFichaSalva(ficha, new Date(), sistema, id);
    guardarPrefs(s.id, { modo: 'jogar', tema: r.tema });
    apagarRascunho();
    apagarRascunhoNivel(id);
    onconcluir(s);
  }
  function criar() {
    if (!total.ok) return;
    const ficha = fichaFinal($state.snapshot(r) as Rascunho, cat);
    if (r.nivel > 1) {
      r.evolucao = ficha; // falta subir os níveis: a mesma tela do "Subir de nível", um por vez
      return;
    }
    guardarSalva(ficha, r.fichaId);
  }

  // ----- níveis 2..N da criação guiada -----
  const nivelEvolucao = $derived(r.evolucao ? nivelTotal(r.evolucao, cat.xpPorNivel) : 0);
  function subiu(g: Ficha) {
    apagarRascunhoNivel(r.fichaId);
    if (nivelTotal(g, cat.xpPorNivel) >= r.nivel) {
      pronto = false;
      guardarSalva(finalizarNivel(g, cat), r.fichaId);
    } else r.evolucao = g;
  }
  async function ateOFim() {
    await garantirMagias();
    subiu(subirAte($state.snapshot(r.evolucao!) as Ficha, r.nivel, cat, rng));
  }
  function voltarNivel() {
    apagarRascunhoNivel(r.fichaId);
    const antes = desfazerUltimoNivel($state.snapshot(r.evolucao!) as Ficha, cat);
    if (antes) r.evolucao = antes;
    else delete r.evolucao; // voltou ao 1º nível: reabre o resumo da criação
  }
  function mudarLivro(v: boolean) {
    alterar((q) => {
      if (v) delete q.livroARisca;
      else q.livroARisca = false;
      if (q.evolucao) {
        if (v) delete q.evolucao.livroARisca;
        else q.evolucao.livroARisca = false;
      }
    });
  }
  function escolherNivel(n: number) {
    alterar((q) => (q.nivel = n));
  }

  const estado = (id: PassoId) => {
    if (id === r.passo) return 'on';
    if (id === 'resumo') return '';
    if (idxTodos(id) > r.alcancado) return '';
    return validarPasso(id, r, cat, an).ok ? 'ok' : 'pend';
  };
  const d = $derived(an.d);
</script>

{#if pedindoRapida}<CriacaoRapida oncriar={rapido} oncancelar={cancelarRapida} />{/if}

<div class="raiz" data-tema={temaEfetivo(r.tema, temaApp)}>
  <div class="ficha">
    <div class="folha">
      <div class="assist">
        {#if !r.evolucao}
          <div class="cab">
            <h1>Criação de personagem</h1>
            <div class="acoes-cab">
              <button type="button" onclick={descartar}>Descartar rascunho</button>
              <span class="espaco" aria-hidden="true"></span>
              <button type="button" onclick={sair}>Sair (o rascunho fica salvo)</button>
            </div>
          </div>
          <LivroARisca ligado={r.livroARisca !== false} onmudar={mudarLivro} />
        {/if}

        {#if r.evolucao}
          <LivroARisca ligado={r.evolucao.livroARisca !== false} onmudar={mudarLivro} />
          {#key nivelEvolucao}
            <SubirNivel
              ficha={r.evolucao}
              uiId={r.fichaId}
              onconfirmar={subiu}
              onsair={sair}
              criacao={{ alvo: r.nivel, onate: ateOFim, onvoltar: voltarNivel }}
            />
          {/key}
        {:else}
        {#if pronto && !temProgresso(r)}
          <div class="rapido">
            <button type="button" class="secundario" onclick={() => (pedindoRapida = true)}>Criar rápido</button>
            <span class="mut">Sem tempo? Nome, nível, papel e tamanho; o que ficar em branco é sorteado.</span>
          </div>
        {/if}
        {#if pronto && r.passo === 'raca'}
          <label class="nivel-escolha">Nível do personagem
            <select data-testid="nivel-guiada" value={r.nivel} onchange={(e) => escolherNivel(Number(e.currentTarget.value))}>
              {#each Array.from({ length: 20 }, (_, i) => i + 1) as n (n)}<option value={n}>{n}º</option>{/each}
            </select>
            <span class="mut">{r.nivel === 1 ? 'O normal para começar uma campanha.' : `Primeiro monta o 1º nível; depois os níveis 2 a ${r.nivel}, um por tela (dá para deixar o app escolher).`}</span>
          </label>
        {/if}

        <ol class="passos" aria-label="Passos da criação">
          {#each passos as p, i (p.id)}
            <li>
              <button
                type="button"
                class="passo-bt {estado(p.id)}"
                aria-current={p.id === r.passo ? 'step' : undefined}
                disabled={idxTodos(p.id) > r.alcancado}
                onclick={() => ir(p.id)}
              ><span class="pn">{i + 1}</span><span class="rot-p">{p.rotulo}</span></button>
            </li>
          {/each}
        </ol>

        <p class="onde" role="status">Passo <b>{indice + 1}</b> de {passos.length}: {passos[indice]?.rotulo}. <span class="mut">{indice + 1 === passos.length ? 'É o último.' : `Faltam ${passos.length - indice - 1}.`}{r.nivel > 1 ? ` Depois, os níveis 2 a ${r.nivel}.` : ''}</span></p>

        {#if avisos.length}
          <div class="banner" role="status">
            <ul>{#each avisos as a, i (i)}<li>{a}</li>{/each}</ul>
            <button type="button" class="mini" onclick={() => (avisos = [])}>fechar</button>
          </div>
        {/if}

        <div class="meio">
        <div class="corpo" bind:this={area}>
          {#if !pronto}
            <p class="mut">Carregando...</p>
          {:else if r.passo === 'raca'}<PassoRaca />
          {:else if r.passo === 'classe'}<PassoClasse />
          {:else if r.passo === 'atributos'}<PassoAtributos />
          {:else if r.passo === 'origem'}<PassoOrigem />
          {:else if r.passo === 'pericias'}<PassoPericias />
          {:else if r.passo === 'divindade'}<PassoDivindade />
          {:else if r.passo === 'equipamento'}<PassoEquip />
          {:else if r.passo === 'magias'}<PassoMagias />
          {:else if r.passo === 'detalhes'}<PassoDetalhes />
          {:else}<PassoResumo />
          {/if}
        </div>
        <aside class="previa" aria-label="Prévia">
          <span title="Pontos de vida: quanto dano o personagem aguenta">PV <b>{d.pvMax.total}</b> <small>vida</small></span>
          <span title="Pontos de mana: energia para habilidades e magias">PM <b>{d.pmMax.total}</b> <small>energia</small></span>
          <span title="Defesa: dificuldade para te acertarem">Defesa <b>{d.defesa.total}</b> <small>para te acertarem</small></span>
          <span>Deslocamento <b>{d.deslocamento.total}m</b></span>
          {#if r.racaId}<span>{cat.racas[r.racaId]?.nome}</span>{/if}
          {#if r.classeId}<span>{cat.classes[r.classeId]?.nome}{r.nivel > 1 ? ` ${r.nivel}º` : ''}</span>{/if}
          <div class="escolhas-feitas">
            {#if r.origemId}<p><span class="mut">Origem:</span> {cat.origens[r.origemId]?.nome}</p>{/if}
            {#if r.divindadeId}<p><span class="mut">Divindade:</span> {cat.deuses[r.divindadeId]?.nome}</p>{/if}
            <p><span class="mut">Perícias treinadas:</span> {d.pericias.filter((p) => p.treinada).map((p) => p.nome).join(', ') || 'nenhuma ainda'}</p>
            {#if r.magiasIds.length}<p><span class="mut">Magias:</span> {r.magiasIds.map((id) => cat.magias[id]?.nome ?? id).join(', ')}</p>{/if}
          </div>
        </aside>
        </div>

        <div class="rodape">
          <button type="button" onclick={voltar} disabled={indice === 0}>Voltar</button>
          <div class="motivo" aria-live="polite">
            {#if r.passo === 'resumo'}
              {#if !total.ok}<span class="alerta">Resolva as pendências do resumo para criar a ficha.</span>{:else}<span class="mut">Tudo certo: pode criar a ficha.</span>{/if}
            {:else if !val.ok}
              <span class="alerta">Para avançar, falta:</span>
              <ul class="alerta">{#each val.motivos as m, i (i)}<li><button type="button" class="falta-link" onclick={() => irParaFalta(area, m)}>{m}</button></li>{/each}</ul>
            {/if}
          </div>
          {#if r.passo === 'resumo'}
            <button type="button" class="pri" onclick={criar} disabled={!total.ok}>{r.nivel > 1 ? `Continuar: nível 2 de ${r.nivel}` : 'Criar ficha'}</button>
          {:else}
            <button type="button" class="pri" onclick={avancar} disabled={!val.ok}>Avançar</button>
          {/if}
        </div>
        {/if}
      </div>
    </div>
  </div>
</div>
