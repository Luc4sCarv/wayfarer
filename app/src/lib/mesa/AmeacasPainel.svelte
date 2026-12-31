<script lang="ts">
  import { casa } from '../ficha/util';
  import { inicialDe } from '../fichaUi';
  import { confirmar } from '../ui/confirmar';
  // Aba "Ameaças" do mestre: lista de fichas de ameaça/NPC (criar, editar, duplicar, apagar), editor no formato do bloco 6.11,
  // rolagens (para o chat, abertas ou ocultas) e "colocar no mapa" / arrastar o cartão até o mapa.
  import { Plus, Copy, Trash2, MapPinPlus, ArrowLeft, Dices, GripVertical, BookMarked, Library, MessageSquare, ChevronRight, Swords, Wand2, PictureInPicture2, ExternalLink } from 'lucide-svelte';
  import Pastas from '../ui/Pastas.svelte';
  import { carregarMenu, carregarPastasMesa, salvarPastasMesa, trazerPastas, type Arvore } from '../pastas';
  import { catalogo, carregarMagias } from '../conteudo';
  import { textoPoder } from '../textoChat';
  import { NOME_TIPO_DANO, tiposDeTexto } from '../regras/defesas';
  import { TABELA_NPC } from '../regras/npc';
  import { textoExtraComTipo } from '../dados';
  import BlocoAmeaca from '../ameaca/BlocoAmeaca.svelte';
  import TemaAmeaca from '../ameaca/TemaAmeaca.svelte';
  import EditorAmeaca from '../ameaca/EditorAmeaca.svelte';
  import NovaAmeacaModal from '../ameaca/NovaAmeacaModal.svelte';
  import DaBiblioteca from '../ameaca/DaBiblioteca.svelte';
  import { acrescentarCopias, carregarBiblioteca, salvarBiblioteca, PASTA_IMAGENS_BIBLIOTECA } from '../bibliotecaAmeacas';
  import {
    apagarAmeaca, ataquesRolaveis, duplicarAmeaca, editarAmeaca, ehMagiaDaAmeaca, normalizarAmeaca, type AmeacaMestre, type MemoriaAmeacas,
  } from './ameacas';

  import LivroARisca from '../ficha/blocos/LivroARisca.svelte';
  import { magiasDaAmeaca, nomesDeMagia, type MagiaDeAmeaca } from '../regras/magias/ameaca';
  import { contaDaAmeaca } from './combateTela';
  import { NOME_ATRIBUTO, type AtributoId } from '../regras/tipos';
  import type { Token } from './tokens';

  let { abrirId = null, ameacas, urlImagem, onmudar, oncolocar, onarrastar, onrolarataque, onrolarteste, onimagem, mesaId, onmensagem, onrolardano, memoria: lembrado, tokens = () => [], tokenPadrao = () => null, onlancar, solta = '', onsoltar, onjanela }: {
    /** só a ficha desta ameaça, fora da lateral (janela sobre o mapa ou janela separada): sem a lista */
    solta?: string;
    /** tira a ficha da lateral para uma janela sobre o mapa; `ponto` = onde foi solta (coordenadas da tela) */
    onsoltar?: (id: string, ponto?: { x: number; y: number }) => void;
    /** abre a ficha numa janela do Windows (só no aplicativo) */
    onjanela?: (id: string) => void;
    /** lançar a magia do bloco na mesa (`chave` é a de `magiasDaAmeaca`) */
    onlancar?: (a: AmeacaMestre, chave: string, tokenId: string | null, oculto: boolean) => void;
    /** os tokens de uma ameaça na página (as condições são deles) */
    tokens?: (ameacaId: string) => Token[];
    tokenPadrao?: (ameacaId: string) => string | null;
    /** pedido para abrir uma ameaça (vem do submenu do token); `n` muda a cada pedido */
    abrirId?: { id: string; n: number } | null;
    ameacas: AmeacaMestre[];
    /** URL do retrato (arquivo do mestre) */
    urlImagem: (a: AmeacaMestre) => string | null;
    onmudar: (l: AmeacaMestre[]) => void;
    oncolocar: (a: AmeacaMestre) => void;
    /** começa o arrasto de um cartão até o mapa */
    onarrastar: (e: PointerEvent, a: AmeacaMestre) => void;
    onrolarataque: (a: AmeacaMestre, ataque: { nome: string; bonus: string; dano: string; critico: string; texto: string }, oculto: boolean, tokenId?: string) => void;
    onrolarteste: (a: AmeacaMestre, titulo: string, bonus: string, oculto: boolean, nota?: string) => void;
    onimagem: (a: AmeacaMestre) => void;
    /** a mesa (destino das imagens copiadas da biblioteca) */
    mesaId: string;
    /** habilidade ou magia da ameaça para o chat (oculto = só o mestre vê) */
    onmensagem: (a: AmeacaMestre, t: { titulo: string; texto: string }, oculto: boolean) => void;
    onrolardano: (a: AmeacaMestre, ataque: { nome: string; bonus: string; dano: string; critico: string; texto: string }, oculto: boolean) => void;
    /** qual ameaça e aba estavam abertas (a mesa guarda: a rolagem leva ao Chat e desmonta este painel) */
    memoria?: MemoriaAmeacas;
  } = $props();
  // svelte-ignore state_referenced_locally
  let propria = $state<MemoriaAmeacas>({ id: null, aba: 'ataques', pedido: 0 });
  const memoria = $derived(lembrado ?? propria);

  let criando = $state(false);
  let escolhendo = $state(false);
  let aviso = $state('');

  $effect(() => {
    const p = abrirId;
    if (!p || p.n === memoria.pedido) return;
    memoria.pedido = p.n;
    if (ameacas.some((x) => x.id === p.id)) memoria.id = p.id;
  });
  let oculto = $state(false);
  const editando = $derived(ameacas.find((a) => a.id === (solta || memoria.id)) ?? null);
  const abrirAmeaca = (id: string) => {
    memoria.id = id;
    memoria.aba = 'ataques';
  };
  const tipoDeDano = (t: string | undefined) => (t ? tiposDeTexto(t).map((x) => NOME_TIPO_DANO[x]).join(' ou ') : '');
  const temDado = (d: string) => /\d*d\d+/i.test(d);

  // arrastar o nome para fora da lateral solta a ficha sobre o mapa
  let arrasto = $state<{ x: number; y: number; fora: boolean } | null>(null);
  function arrastarFicha(e: PointerEvent, id: string) {
    if (e.button !== 0 || !onsoltar) return;
    e.preventDefault();
    const alvo = e.currentTarget as HTMLElement;
    const painel = alvo.closest('aside') ?? alvo.closest('.am')!;
    alvo.setPointerCapture(e.pointerId);
    const mexer = (ev: PointerEvent) => {
      if (!arrasto && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 6) return;
      const c = painel.getBoundingClientRect();
      arrasto = { x: ev.clientX, y: ev.clientY, fora: ev.clientX < c.left || ev.clientX > c.right };
    };
    const acabar = (ev: PointerEvent) => {
      alvo.removeEventListener('pointermove', mexer);
      alvo.removeEventListener('pointerup', acabar);
      alvo.removeEventListener('pointercancel', acabar);
      const a = arrasto;
      arrasto = null;
      if (ev.type === 'pointerup' && a?.fora) onsoltar!(id, { x: ev.clientX, y: ev.clientY });
    };
    alvo.addEventListener('pointermove', mexer);
    alvo.addEventListener('pointerup', acabar);
    alvo.addEventListener('pointercancel', acabar);
  }

  // ataques, habilidades e magias em abas, como na ficha
  type AbaAm = MemoriaAmeacas['aba'];
  let aberta = $state<number | null>(null);
  let nomesMagias = $state<ReadonlySet<string>>(new Set());
  const lerMagias = () => (nomesMagias = nomesDeMagia(catalogo.magias));
  lerMagias();
  void carregarMagias().then(lerMagias).catch(() => {});
  const habilidades = $derived(editando ? editando.dados.habilidades.filter((h) => !ehMagiaDaAmeaca(h, nomesMagias)) : []);
  const magias = $derived(editando ? editando.dados.habilidades.filter((h) => ehMagiaDaAmeaca(h, nomesMagias)) : []);
  // o que dá para lançar do bloco, por habilidade (a linha "Magias" traz várias)
  const lancaveis = $derived(editando && nomesMagias.size ? magiasDaAmeaca(editando.dados, catalogo.magias) : []);
  const daHabilidade = (i: number): { propria: MagiaDeAmeaca | undefined; lista: MagiaDeAmeaca[] } => ({
    propria: lancaveis.find((x) => x.chave === `h${i}`),
    lista: lancaveis.filter((x) => x.chave.startsWith(`l${i}-`)),
  });
  const ABAS = $derived<{ id: AbaAm; rotulo: string }[]>([
    { id: 'ataques', rotulo: 'Ataques' },
    { id: 'habilidades', rotulo: `Habilidades (${habilidades.length})` },
    { id: 'magias', rotulo: `Magias (${magias.length})` },
  ]);

  // pastas da mesa (por campanha); as cópias da biblioteca trazem a pasta que tinham no menu Fichas
  // svelte-ignore state_referenced_locally
  let arvore = $state<Arvore>(carregarPastasMesa(mesaId));
  function mudarArvore(a: Arvore) {
    arvore = a;
    salvarPastasMesa(mesaId, a);
  }
  const itensPasta = $derived(ameacas.map((a, i) => ({ id: a.id, nome: a.dados.nome, quando: i, nivel: TABELA_NPC.findIndex((l) => `ND ${l.nd}` === a.dados.nd) })));
  const porId = $derived(new Map(ameacas.map((a) => [a.id, a])));

  function criada(a: AmeacaMestre) {
    criando = false;
    onmudar([...ameacas, a]);
    abrirAmeaca(a.id);
  }
  async function daBiblioteca(escolhidas: AmeacaMestre[]) {
    escolhendo = false;
    const antes = ameacas.length;
    const l = await acrescentarCopias(ameacas, escolhidas, mesaId);
    onmudar(l);
    const pares = l.slice(antes).map((c, i) => [escolhidas[i].id, c.id] as [string, string]);
    mudarArvore(trazerPastas(arvore, carregarMenu().ameacas, pares));
  }
  async function paraBiblioteca(a: AmeacaMestre) {
    const l = await acrescentarCopias(carregarBiblioteca(), [a], PASTA_IMAGENS_BIBLIOTECA);
    aviso = salvarBiblioteca(l) ? `"${a.dados.nome}" salvo na biblioteca.` : 'Não foi possível salvar (armazenamento cheio).';
  }
  function duplicar(id: string) {
    const l = duplicarAmeaca(ameacas, id);
    onmudar(l);
  }
  async function apagar(a: AmeacaMestre) {
    if (!(await confirmar({ titulo: 'Apagar ameaça', texto: `Apagar a ameaça "${a.dados.nome}"? Os tokens já no mapa continuam.`, confirmar: 'Apagar', perigo: true }))) return;
    onmudar(apagarAmeaca(ameacas, a.id));
    if (memoria.id === a.id) memoria.id = null;
  }
  const salvar = (a: AmeacaMestre) => onmudar(editarAmeaca(ameacas, normalizarAmeaca(a)));

  // condições do token: o bloco guarda os números de base; a aba mostra e rola os do token escolhido
  let tokenEscolhido = $state('');
  const dela = $derived(editando ? tokens(editando.id) : []);
  const comCondicao = $derived(dela.some((t) => t.condicoes.length > 0));
  const tokenVisto = $derived(editando ? (dela.find((t) => t.id === tokenEscolhido) ?? dela.find((t) => t.id === tokenPadrao(editando.id)) ?? dela[0] ?? null) : null);
  const conta = $derived(editando ? contaDaAmeaca(editando, tokenVisto?.condicoes ?? [], catalogo) : null);
  const nomesCondicoes = $derived((tokenVisto?.condicoes ?? []).map((id) => catalogo.condicoes[id]?.nome ?? id).join(', '));
</script>

{#snippet cartao(id: string)}
  {@const a = porId.get(id)}
  {#if a}
    {@const url = urlImagem(a)}
    <ul>
          <li class="cartao" title="Arraste o cartão até o mapa para criar o token (Shift = oculto, na camada do Mestre)" onpointerdown={(e) => { if (!(e.target as HTMLElement).closest('.ib')) onarrastar(e, a); }}>
            <div class="alca" role="button" tabindex="-1" aria-label="Arraste até o mapa para criar o token" title="Arraste até o mapa"><GripVertical size={14} /></div>
            <div class="ret" style="border-color:{a.cor}">{#if url}<img src={url} alt="" />{:else}{inicialDe(a.dados.nome)}{/if}</div>
            <button class="nome" onclick={() => abrirAmeaca(a.id)} title="{a.dados.nome} · {a.dados.nd} · {a.dados.tipoTamanho} (abrir a ficha)">
              <strong>{a.dados.nome}</strong>
              <span>{a.dados.nd} · {a.dados.tipoTamanho} · PV {a.dados.pv}</span>
            </button>
            <span class="acoes">
            <button class="ib" title="Colocar no mapa" aria-label="Colocar {a.dados.nome} no mapa" onclick={() => oncolocar(a)}><MapPinPlus size={14} /></button>
            <button class="ib" title="Salvar na biblioteca" aria-label="Salvar {a.dados.nome} na biblioteca" onclick={() => paraBiblioteca(a)}><BookMarked size={14} /></button>
            <button class="ib" title="Duplicar" aria-label="Duplicar {a.dados.nome}" onclick={() => duplicar(a.id)}><Copy size={14} /></button>
            <button class="ib" title="Apagar" aria-label="Apagar {a.dados.nome}" onclick={() => apagar(a)}><Trash2 size={14} /></button>
            </span>
          </li>
    </ul>
  {/if}
{/snippet}

<div class="am">
  {#if editando}
    {@const a = editando}
    <header>
      {#if !solta}<button class="vol" title="Voltar à lista" aria-label="Voltar à lista" onclick={() => (memoria.id = null)}><ArrowLeft size={15} /></button>{/if}
      {#if !solta}
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
      <h3 class="da-ameaca" class:solta-se={!!onsoltar} title={onsoltar ? 'Arraste para o mapa para tirar a ficha da lateral' : undefined} onpointerdown={(e) => arrastarFicha(e, a.id)}>{a.dados.nome}</h3>
      {/if}
      <span class="empurra"></span>
      {#if onsoltar}<button class="ib" title="Tirar da lateral: a ficha fica numa janela sobre o mapa" aria-label="Tirar a ficha da lateral" onclick={() => onsoltar(a.id)}><PictureInPicture2 size={15} /></button>{/if}
      {#if onjanela}<button class="ib" title="Abrir em janela separada (pode ir para outro monitor)" aria-label="Abrir em janela separada" onclick={() => onjanela(a.id)}><ExternalLink size={14} /></button>{/if}
      <button class="ib" title="Salvar na biblioteca" aria-label="Salvar na biblioteca" onclick={() => paraBiblioteca(a)}><BookMarked size={14} /></button>
      <button class="sec" title="Colocar no mapa" onclick={() => oncolocar(a)}><MapPinPlus size={14} /> No mapa</button>
    </header>

    {#if aviso}<p class="vazio" role="status">{aviso}</p>{/if}
    <LivroARisca ligado={a.livroARisca !== false} onmudar={(v) => salvar({ ...a, livroARisca: v ? undefined : false })} />

    <section class="rolagens">
      {#if comCondicao}
        <div class="cond-am" title={conta?.linhas.join('\n')}>
          {#if dela.length > 1}
            <label>Token <select aria-label="Condições de qual token" value={tokenVisto?.id ?? ''} onchange={(e) => (tokenEscolhido = e.currentTarget.value)}>{#each dela as t, i (t.id)}<option value={t.id}>{t.nome || `${a.dados.nome} ${i + 1}`}</option>{/each}</select></label>
          {/if}
          <span>{nomesCondicoes ? `Condições: ${nomesCondicoes}. ` : 'Sem condições. '}{conta?.mudou ? 'Os números abaixo já mudaram.' : nomesCondicoes && a.livroARisca === false ? 'Regra desligada: só lembrete.' : ''}</span>
        </div>
      {/if}
      <div class="abas-am" role="tablist" aria-label="Ataques, habilidades e magias da ameaça">
        {#each ABAS as t (t.id)}
          <button type="button" role="tab" aria-selected={memoria.aba === t.id} class:ativa={memoria.aba === t.id} onclick={() => { memoria.aba = t.id; aberta = null; }}>{t.rotulo}</button>
        {/each}
      </div>
      <label class="op"><input type="checkbox" bind:checked={oculto} /> Rolagem oculta (só o mestre vê)</label>
      {#if memoria.aba === 'ataques'}
        {@const ataques = ataquesRolaveis(a.dados)}
        {#if ataques.length}
          <table class="atq">
            <thead><tr><th>Ataque</th><th>Teste</th><th>Dano</th><th>Crítico</th><th><span class="so-leitor">Atacar</span></th></tr></thead>
            <tbody>
              {#each ataques as at, i (at.nome + i)}
                {@const atual = conta!.ataque(at, at.alcance === 'distancia')}
                <tr>
                  <td class="an">{at.nome}<small>{[tipoDeDano(at.tipoDano), at.alcance === 'corpo' ? 'corpo a corpo' : 'à distância', at.pericia].filter(Boolean).join(' · ')}</small></td>
                  <td><button type="button" class="num" title={atual.nota ? `Rolar o teste de ataque: ${at.bonus} no bloco, ${atual.nota}` : 'Rolar o teste de ataque'} aria-label="Rolar ataque de {at.nome}" onclick={() => onrolarteste(a, `${at.nome}: ataque`, atual.ataque.bonus, oculto, atual.nota)}>{atual.ataque.bonus}</button></td>
                  <td><button type="button" class="num" class:longo={at.dano.includes(' ')} title="Rolar o dano" aria-label="Rolar dano de {at.nome}" disabled={!temDado(at.dano)} onclick={() => onrolardano(a, at, oculto)}>{at.dano}</button>{#if at.extra}<small class="extra" title="Dano extra: não multiplica no crítico">extra {textoExtraComTipo(at.extra)}</small>{/if}</td>
                  <td class="crit">{at.critico || 'x2'}</td>
                  <td><button type="button" class="ib" title="Atacar: escolher o alvo" aria-label="Atacar com {at.nome}" onclick={() => onrolarataque(a, at, oculto, tokenVisto?.id)}><Swords size={15} /></button></td>
                </tr>
              {/each}
            </tbody>
          </table>
        {:else}
          <p class="vazio">Sem ataques. Crie no editor abaixo.</p>
        {/if}
      {:else}
        {@const lista = memoria.aba === 'magias' ? magias : habilidades}
        <ul class="habs">
          {#each lista as h, i (h.nome + i)}
            {@const m = daHabilidade(a.dados.habilidades.indexOf(h))}
            <li>
              <button type="button" class="abre" aria-expanded={aberta === i} onclick={() => (aberta = aberta === i ? null : i)}><ChevronRight size={12} /> <span>{h.nome}</span></button>
              {#if onlancar && m.propria}
                {@const x = m.propria}
                <button type="button" class="lancar" title={x.magia ? `Lançar na mesa (${x.pm} PM${x.cd ? `, CD ${x.cd}` : ''})` : 'Usar na mesa: o texto abre para você resolver'} aria-label="{x.magia ? 'Lançar' : 'Usar'} {x.nome}" onclick={() => onlancar(a, x.chave, tokenVisto?.id ?? null, oculto)}><Wand2 size={13} /> {x.magia ? 'Lançar' : 'Usar'}</button>
              {/if}
              <button type="button" class="ib" title="Mandar ao chat" aria-label="Mandar {h.nome} ao chat" onclick={() => onmensagem(a, textoPoder(h), oculto)}><MessageSquare size={14} /></button>
              {#if onlancar && m.lista.length}
                <div class="da-linha" role="group" aria-label="Magias de {h.nome}">
                  {#each m.lista as x (x.chave)}
                    <button type="button" class="lancar" title="Lançar na mesa ({x.pm} PM{x.cd ? `, CD ${x.cd}` : ''})" aria-label="Lançar {x.nome}" onclick={() => onlancar(a, x.chave, tokenVisto?.id ?? null, oculto)}><Wand2 size={11} /> {x.nome}</button>
                  {/each}
                </div>
              {/if}
              {#if aberta === i}<p class="desc">{h.descricao}</p>{/if}
            </li>
          {:else}
            <li class="vazio">{memoria.aba === 'magias' ? 'Sem magias.' : 'Sem habilidades.'}</li>
          {/each}
        </ul>
      {/if}
      <h4>Atributos</h4>
      <div class="atrs" role="group" aria-label="Atributos (clique para rolar)">
        {#each a.dados.atributos as at (at.sigla)}
          {@const id = at.sigla.toLowerCase() as AtributoId}
          {@const r = conta!.testeAtributo(id, at.valor)}
          <button type="button" title="Rolar teste de {NOME_ATRIBUTO[id]}{r.nota ? ` (${r.nota})` : ''}" aria-label="Rolar teste de {NOME_ATRIBUTO[id]}" onclick={() => onrolarteste(a, `Teste de ${NOME_ATRIBUTO[id]}`, r.bonus, oculto, r.nota)}><span>{at.sigla}</span><strong>{r.bonus}</strong></button>
        {/each}
      </div>
      <h4>Testes e perícias</h4>
      {#snippet teste(titulo: string, rotulo: string, base: string)}
        {@const r = conta!.teste(titulo, base)}
        <button class="sec" title={r.nota ? `${base} no bloco, ${r.nota}` : undefined} onclick={() => onrolarteste(a, titulo, r.bonus, oculto, r.nota)}><Dices size={13} /> {rotulo} {r.bonus}</button>
      {/snippet}
      <div class="bts">
        {@render teste('Iniciativa', 'Iniciativa', a.dados.iniciativa)}
        {@render teste('Percepção', 'Percepção', a.dados.percepcao)}
        {@render teste('Fortitude', 'Fort', a.dados.fortitude)}
        {@render teste('Reflexos', 'Ref', a.dados.reflexos)}
        {@render teste('Vontade', 'Von', a.dados.vontade)}
        {#each a.dados.pericias as p, i (p.nome + i)}
          {@render teste(p.nome, p.nome, p.bonus)}
        {/each}
      </div>
    </section>

    <!-- o bloco de texto fica abaixo das abas e recolhe; a mesa lembra se estava recolhido -->
    <details class="bloco-txt" open={!memoria.blocoFechado} ontoggle={(e) => (memoria.blocoFechado = !e.currentTarget.open)}>
      <summary>Bloco de estatísticas</summary>
      <TemaAmeaca />
      <div class="preview" title={conta?.linhas.join('\n') || undefined}><BlocoAmeaca dados={conta!.dados} acento={a.cor} parte="topo" /></div>
      <div class="resto"><BlocoAmeaca dados={conta!.dados} acento={a.cor} parte="resto" /></div>
    </details>

    <EditorAmeaca ameaca={a} onsalvar={salvar} {onimagem} />
  {:else}
    <header>
      <h3>Ameaças</h3>
      <button class="sec" onclick={() => (escolhendo = true)}><Library size={14} /> Da biblioteca</button>
      <button class="pri" onclick={() => (criando = true)}><Plus size={14} /> Nova</button>
    </header>
    {#if aviso}<p class="vazio" role="status">{aviso}</p>{/if}
    {#if ameacas.length === 0}
      <p class="vazio">Nenhuma ameaça ainda. Crie uma ficha de ameaça ou NPC e arraste o cartão até o mapa.</p>
    {/if}
    {#if ameacas.length || arvore.pastas.length}
      <div class="lista-pastas">
        <Pastas {arvore} onmudar={mudarArvore} itens={itensPasta} item={cartao} rotuloNivel="ND" moverCompacto />
      </div>
    {/if}
  {/if}
</div>

{#if arrasto}<div class="solte" style="left:{arrasto.x + 12}px; top:{arrasto.y + 8}px" aria-hidden="true">{arrasto.fora ? 'Solte para abrir aqui' : 'Arraste até o mapa'}</div>{/if}
{#if criando}<NovaAmeacaModal onfechar={() => (criando = false)} oncriar={criada} ids={ameacas.map((x) => x.id)} />{/if}
{#if escolhendo}<DaBiblioteca onfechar={() => (escolhendo = false)} onescolher={daBiblioteca} />{/if}

<style>
  .am { padding: 12px; overflow-y: auto; height: 100%; box-sizing: border-box; display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; color: var(--texto); }
  header { display: flex; align-items: center; gap: 8px; }
  h3 { margin: 0; flex: 1; font-family: var(--serif); font-weight: 400; font-size: 19px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .vazio { margin: 6px 2px; color: var(--muted); line-height: 1.5; }
  .pri, .sec { display: inline-flex; align-items: center; gap: 6px; padding: 6px 11px; border-radius: var(--raio); font-size: 12.5px; font-weight: 600; cursor: pointer; }
  .pri { background: var(--sage); border: 1px solid var(--sage); color: var(--sobre-sage); }
  .sec { background: none; border: 1px solid var(--borda); color: var(--texto); font-weight: 500; }
  .sec:hover { background: var(--menu); }
  .vol, .ib { display: grid; place-items: center; padding: 0; border: 0; border-radius: var(--raio-p); background: none; color: var(--muted); cursor: pointer; }
  .vol, .ib { width: 28px; height: 28px; }
  .vol:hover, .ib:hover { background: var(--hover); color: var(--texto-forte); }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
  li { display: flex; align-items: center; gap: 6px; padding: 5px 6px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel); }
  /* os quatro ícones vão para a linha de baixo: ao lado, cortavam o subtítulo */
  .cartao { flex-wrap: wrap; cursor: grab; touch-action: none; }
  .acoes { flex-basis: 100%; display: flex; justify-content: flex-end; gap: 2px; }
  .cartao .nome { cursor: grab; }
  .alca { display: grid; place-items: center; width: 16px; height: 34px; color: var(--muted); cursor: grab; touch-action: none; }
  .ret { flex: none; display: grid; place-items: center; width: 34px; height: 34px; overflow: hidden; border: 2px solid; border-radius: 50%; background: var(--superf-2); font-weight: 600; }
  .ret img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 10%; }
  .nome { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 1px; padding: 0; border: 0; background: none; color: inherit; text-align: left; cursor: pointer; }
  .nome strong { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .nome span { max-width: 100%; overflow-wrap: anywhere; color: var(--muted); font-size: 11.5px; }
  .bloco-txt { flex: none; }
  .bloco-txt summary { padding: 4px 0; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: var(--muted); cursor: pointer; }
  .bloco-txt summary ~ :global(*) { margin-top: 6px; }
  .resto { margin-top: 0 !important; }
  h4 { margin: 6px 0 2px; font-size: 12px; color: var(--muted); font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; }
  .lista-pastas { --col-pasta: 100%; }
  .lista-pastas :global(.grade) { grid-template-columns: 1fr; gap: 4px; }
  .lista-pastas :global(.dentro) { padding: 4px 6px 8px; }
  .abas-am { display: flex; border-bottom: 1px solid var(--borda); }
  .abas-am button { flex: 1; padding: 6px 4px; border: 0; border-bottom: 2px solid transparent; background: none; color: var(--muted); font: inherit; font-size: 12.5px; cursor: pointer; }
  .abas-am button.ativa { color: var(--texto); border-bottom-color: var(--sage); font-weight: 600; }
  .habs li { flex-wrap: wrap; }
  .habs li.vazio { border: 0; background: none; }
  .habs .abre { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; padding: 2px; border: 0; background: none; color: var(--texto); font: inherit; text-align: left; cursor: pointer; }
  .habs .abre :global(svg) { flex: none; }
  .habs .abre[aria-expanded='true'] :global(svg) { transform: rotate(90deg); }
  .desc { flex-basis: 100%; margin: 0; padding: 0 4px 2px; font-size: 12px; line-height: 1.45; color: var(--texto-2); white-space: pre-wrap; }
  header { flex-wrap: wrap; }
  .rolagens { display: flex; flex-direction: column; gap: 6px; }
  .cond-am { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; padding: 5px 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); font-size: 12px; color: var(--texto-2); }
  .cond-am label { display: inline-flex; align-items: center; gap: 5px; }
  .cond-am select { max-width: 130px; padding: 2px 4px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 12px; }
  .lancar { display: inline-flex; align-items: center; gap: 4px; flex: none; padding: 2px 8px; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); background: none; color: var(--texto); font: inherit; font-size: 11.5px; cursor: pointer; }
  .lancar:hover { border-color: var(--sage); background: var(--sel); }
  .da-linha { flex-basis: 100%; display: flex; flex-wrap: wrap; gap: 4px; padding-left: 16px; }
  .op { display: flex; flex-direction: row; align-items: center; gap: 6px; cursor: pointer; color: var(--texto); font-size: 12.5px; }
  /* o nome na primeira linha, os botões na de baixo: ao lado, cortavam o nome */
  h3.da-ameaca { flex: 1 1 calc(100% - 44px); }
  .empurra { flex: 1; }
  .solta-se { cursor: grab; touch-action: none; user-select: none; }
  .solte { position: fixed; z-index: 60; padding: 5px 10px; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); background: var(--painel); color: var(--texto); font-size: 12px; pointer-events: none; }
  .atrs { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 4px; }
  .atrs button { display: flex; flex-direction: column; align-items: center; gap: 1px; padding: 5px 2px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf-2); color: var(--texto); font: inherit; cursor: pointer; }
  .atrs button:hover { border-color: var(--sage); background: var(--hover); }
  .atrs span { font-size: 10.5px; text-transform: uppercase; color: var(--muted); }
  .atrs strong { font-size: 14px; font-variant-numeric: tabular-nums; }
  .bts { display: flex; flex-wrap: wrap; gap: 5px; }
  .atq { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  .atq th { padding: 2px 3px; text-align: left; font-size: 10.5px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: var(--muted); }
  .atq td { padding: 4px 3px; border-top: 1px solid var(--borda); vertical-align: middle; }
  .atq .an { width: 100%; min-width: 80px; font-weight: 600; overflow-wrap: anywhere; }
  .atq .an small, .atq .extra { display: block; font-weight: 400; color: var(--muted); font-size: 11px; }
  .atq .num { min-width: 34px; max-width: 108px; padding: 4px 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf-2); color: var(--sage); font: inherit; font-weight: 700; font-size: 12px; cursor: pointer; }
  .atq .num:hover:not(:disabled) { border-color: var(--sage); background: var(--hover); }
  .atq .num:disabled { color: var(--muted); cursor: default; }
  /* "+30" e "1d6+4" numa linha só; dano por extenso quebra entre as palavras */
  .atq .num:not(.longo) { white-space: nowrap; }
  .atq .crit { color: var(--muted); white-space: nowrap; }
  .so-leitor { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
