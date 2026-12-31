<script lang="ts">
  // Seletor de imagem único do app (A1): a galeria (árvore de pastas, busca, miniaturas) num popup redimensionável.
  // Montado uma vez em main.ts; quem precisa de uma imagem chama `escolherImagem()` (lib/seletorImagem.ts).
  import { onMount, tick } from 'svelte';
  import { fade, scale } from 'svelte/transition';
  import { ChevronDown, ChevronRight, Crop, Folder, FolderOpen, ImagePlus, Monitor, Search, WandSparkles, X } from 'lucide-svelte';
  import { daParaFiltrar, filtrarImagem } from '../filtro/filtro';
  import { daParaRecortar, recortarImagem } from '../recorte/recorte';
  import { dur } from '../anim';
  import { arquivosDisponivel, urlBiblioteca } from '../arquivos';
  import { acharNo, buscarItens, lerTudo, nomeDaPasta, pastaPai, raizDe, separarCaminho, trilha, type Item, type NoPasta } from '../biblioteca';
  import {
    MINI_MAX, MINI_MIN, centralizar, enviarCaminhosDoPc, enviarDoPc, itensDeImagem, lerPrefsSeletor,
    limitarTamanho, redimensionar, registrarSeletorImagem, salvarPrefsSeletor, type Borda, type PedidoSeletor, type Retangulo,
  } from '../seletorImagem';


  const store = () => (typeof localStorage === 'undefined' ? null : localStorage);
  const tela = () => ({ l: window.innerWidth, a: window.innerHeight });

  let pedido: PedidoSeletor | null = $state(null);
  let rect: Retangulo = $state({ x: 0, y: 0, l: 880, a: 600 });
  let mini = $state(120);
  let atual = $state('');
  let raiz: NoPasta = $state.raw({ nome: 'Biblioteca', pasta: '', filhos: [], itens: 0, total: 0 });
  let todos: Item[] = $state.raw([]);
  let expandidas = $state<Record<string, boolean>>({ '': true });
  let busca = $state('');
  let selecionado = $state('');
  let carregando = $state(false);
  let erro = $state('');
  let aviso = $state('');
  let arrastandoSO = $state(false);
  let entrada: HTMLInputElement | undefined = $state();
  let caixa: HTMLDivElement | undefined = $state();

  const no = $derived(acharNo(raiz, atual) ?? raiz);
  const emBusca = $derived(busca.trim() !== '');
  const comVideo = $derived((pedido as PedidoSeletor | null)?.comVideo === true);
  const imagens = $derived(emBusca ? buscarItens(itensDeImagem(todos, comVideo), busca) : itensDeImagem(todos, comVideo).filter((i) => i.pasta === atual));
  const pastas = $derived(emBusca ? [] : no.filhos);
  const caminhoTrilha = $derived(trilha(atual));

  function salvarPrefs() {
    salvarPrefsSeletor(store(), { l: rect.l, a: rect.a, mini, pasta: atual });
  }

  async function recarregar() {
    carregando = true;
    erro = '';
    try {
      const t = await lerTudo();
      raiz = t.arvore;
      todos = t.itens;
      while (atual && !acharNo(raiz, atual)) atual = pastaPai(atual);
    } catch (e) {
      erro = e instanceof Error ? e.message : String(e);
    }
    carregando = false;
  }

  function irPara(pasta: string) {
    atual = pasta;
    busca = '';
    for (let p = pastaPai(pasta); p; p = pastaPai(p)) expandidas[p] = true;
    expandidas[pasta] = true;
  }

  async function abrirPedido(p: PedidoSeletor) {
    const prefs = lerPrefsSeletor(store());
    mini = prefs.mini;
    rect = centralizar({ l: prefs.l, a: prefs.a }, tela());
    atual = prefs.pasta;
    busca = '';
    aviso = '';
    selecionado = '';
    pedido = p;
    await recarregar();
    if (p.atual && todos.some((i) => i.caminho === p.atual)) {
      selecionado = p.atual;
      irPara(separarCaminho(p.atual).pasta);
    } else if (atual) irPara(atual);
    await tick();
    caixa?.focus();
  }

  function fechar(caminho: string | null) {
    const p = pedido;
    if (!p) return;
    salvarPrefs();
    pedido = null;
    arrastandoSO = false;
    p.resolver(caminho);
  }
  /** a imagem filtrada é um arquivo novo: aparece na pasta Filtros, já escolhida */
  const filtrar = () => trocarPor(filtrarImagem);
  /** o recorte também: pasta Recortes */
  const recortar = () => trocarPor(recortarImagem);
  async function trocarPor(como: (caminho: string) => Promise<string | null>) {
    const nova = await como(selecionado);
    if (!nova) return;
    // recortou e depois filtrou: continua sendo a já recortada
    if (como === recortarImagem || (recortada && selecionado === recortada)) recortada = nova;
    await recarregar();
    selecionado = nova;
    irPara(separarCaminho(nova).pasta);
    await tick();
    caixa?.focus();
  }
  /** a que acabou de ser recortada aqui não pergunta de novo */
  let recortada = '';
  async function salvar() {
    const p = pedido;
    if (!p || !selecionado) return;
    if (!p.recorte || selecionado === recortada || !daParaRecortar(selecionado)) return fechar(selecionado);
    const c = await recortarImagem(selecionado, { forma: p.recorte, inteira: true, titulo: p.titulo });
    if (c && pedido === p) fechar(c);
    else caixa?.focus();
  }

  onMount(() => {
    registrarSeletorImagem((p) => {
      if (p) void abrirPedido(p);
    });
    const aoRedimensionarJanela = () => {
      if (pedido) rect = centralizar({ l: rect.l, a: rect.a }, tela());
    };
    window.addEventListener('resize', aoRedimensionarJanela);
    return () => {
      registrarSeletorImagem(null);
      window.removeEventListener('resize', aoRedimensionarJanela);
    };
  });

  // soltar arquivos do Windows no app (Tauri entrega por evento da janela, com caminhos)
  $effect(() => {
    if (!pedido || !arquivosDisponivel()) return;
    let vivo = true;
    let parar: (() => void) | undefined;
    void import('@tauri-apps/api/webview').then(async ({ getCurrentWebview }) => {
      const un = await getCurrentWebview().onDragDropEvent((ev) => {
        const p = ev.payload;
        if (p.type === 'enter' || p.type === 'over') arrastandoSO = true;
        else if (p.type === 'leave') arrastandoSO = false;
        else if (p.type === 'drop') {
          arrastandoSO = false;
          if (p.paths.length) void receber(enviarCaminhosDoPc(atual, p.paths, comVideo));
        }
      });
      if (vivo) parar = un;
      else un();
    });
    return () => {
      vivo = false;
      parar?.();
    };
  });

  async function receber(trabalho: Promise<{ itens: Item[]; ignorados: number }>) {
    erro = '';
    try {
      const r = await trabalho;
      await recarregar();
      if (r.itens.length) {
        selecionado = r.itens[0].caminho;
        aviso = `${r.itens.length} ${r.itens.length === 1 ? 'imagem adicionada' : 'imagens adicionadas'} em "${atual ? nomeDaPasta(atual) : 'Biblioteca'}"${r.ignorados ? `; ${r.ignorados} ignorada(s) (use png, jpg, webp ou gif)` : ''}.`;
      } else if (r.ignorados) aviso = 'Use png, jpg, webp ou gif.';
    } catch (e) {
      erro = e instanceof Error ? e.message : String(e);
    }
  }
  function aoEscolherArquivo(e: Event) {
    const el = e.currentTarget as HTMLInputElement;
    const lista = [...(el.files ?? [])];
    el.value = '';
    if (lista.length) void receber(enviarDoPc(atual, lista, comVideo));
  }
  function aoSoltarHtml(e: DragEvent) {
    e.preventDefault();
    arrastandoSO = false;
    const lista = [...(e.dataTransfer?.files ?? [])];
    if (lista.length) void receber(enviarDoPc(atual, lista, comVideo));
  }

  // ---- redimensionar ----
  function comecarRedimensao(e: PointerEvent, borda: Borda) {
    if (e.button !== 0) return;
    e.preventDefault();
    const x0 = e.clientX;
    const y0 = e.clientY;
    const inicio = { ...rect };
    const mexer = (ev: PointerEvent) => {
      rect = redimensionar(inicio, borda, ev.clientX - x0, ev.clientY - y0, tela());
    };
    const fim = () => {
      window.removeEventListener('pointermove', mexer);
      window.removeEventListener('pointerup', fim);
      window.removeEventListener('pointercancel', fim);
      rect = { ...rect, ...limitarTamanho({ l: rect.l, a: rect.a }, tela()) };
      salvarPrefs();
    };
    window.addEventListener('pointermove', mexer);
    window.addEventListener('pointerup', fim);
    window.addEventListener('pointercancel', fim);
  }
  const BORDAS: Borda[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];

  function teclas(e: KeyboardEvent) {
    // com os filtros ou o recorte por cima, as teclas são deles
    if (!pedido || document.querySelector('.filtro, .recorte')) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      fechar(null);
    } else if (e.key === 'Enter' && selecionado && !(e.target as HTMLElement)?.closest?.('input, button')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      salvar();
    }
  }
</script>

<svelte:window onkeydowncapture={teclas} />

{#snippet arvoreNo(n: NoPasta, nivel: number, separado = false)}
  <li role="none" class:principal={separado}>
    <div class="linha" class:ativa={n.pasta === atual && !emBusca} style="padding-left:{4 + nivel * 12}px" role="treeitem" aria-selected={n.pasta === atual} aria-expanded={n.filhos.length ? !!expandidas[n.pasta] : undefined}>
      {#if n.filhos.length}
        <button type="button" class="seta-no" aria-label="{expandidas[n.pasta] ? 'Recolher' : 'Expandir'} {n.nome}" onclick={() => (expandidas[n.pasta] = !expandidas[n.pasta])}>
          {#if expandidas[n.pasta]}<ChevronDown size={13} />{:else}<ChevronRight size={13} />{/if}
        </button>
      {:else}<span class="seta-no"></span>{/if}
      <button type="button" class="no-nome" onclick={() => irPara(n.pasta)} title={n.nome}>
        {#if n.pasta === atual && !emBusca}<FolderOpen size={14} />{:else}<Folder size={14} />{/if}
        <span class="nome">{n.nome}</span><span class="qtd">{n.total}</span>
      </button>
    </div>
    {#if n.filhos.length && expandidas[n.pasta]}
      <ul role="group">{#each n.filhos as f (f.pasta)}{@render arvoreNo(f, nivel + 1)}{/each}</ul>
    {/if}
  </li>
{/snippet}

{#if pedido}
  <div class="fundo" transition:fade|global={{ duration: dur(140) }} role="presentation" onmousedown={(e) => e.target === e.currentTarget && fechar(null)}>
    <div
      bind:this={caixa}
      class="janela"
      class:soltando={arrastandoSO}
      style="left:{rect.x}px; top:{rect.y}px; width:{rect.l}px; height:{rect.a}px; --mini:{mini}px"
      transition:scale|global={{ duration: dur(160), start: 0.97 }}
      role="dialog"
      aria-modal="true"
      aria-label={pedido.titulo ?? 'Escolher imagem'}
      tabindex="-1"
      ondragover={(e) => { e.preventDefault(); if (!arquivosDisponivel()) arrastandoSO = true; }}
      ondragleave={(e) => { if (e.target === e.currentTarget) arrastandoSO = false; }}
      ondrop={aoSoltarHtml}
    >
      <header>
        <h2>{pedido.titulo ?? 'Escolher imagem'}</h2>
        <button type="button" class="x" aria-label="Fechar" onclick={() => fechar(null)}><X size={16} /></button>
      </header>

      <div class="barra">
        <nav class="trilha" aria-label="Caminho">
          {#if raizDe(atual) === ''}<button type="button" class="mig" onclick={() => irPara('')}>Biblioteca</button>{/if}
          {#each caminhoTrilha as t, i (t.pasta)}
            {#if i > 0 || raizDe(atual) === ""}<ChevronRight size={12} />{/if}
            <button type="button" class="mig" aria-current={t.pasta === atual ? 'page' : undefined} onclick={() => irPara(t.pasta)}>{t.nome}</button>
          {/each}
        </nav>
        <label class="busca"><Search size={13} /><input type="search" placeholder="Buscar..." aria-label="Buscar imagem" bind:value={busca} /></label>
        <label class="tam" title="Tamanho das miniaturas"><ImagePlus size={13} /><input type="range" min={MINI_MIN} max={MINI_MAX} step="4" bind:value={mini} onchange={salvarPrefs} aria-label="Tamanho das miniaturas" /></label>
        <button type="button" class="pc" onclick={() => entrada?.click()}><Monitor size={14} /> Meu PC</button>
        <input bind:this={entrada} type="file" multiple accept={comVideo ? 'image/png,image/jpeg,image/webp,image/gif,video/webm,video/mp4,.webm,.mp4' : 'image/png,image/jpeg,image/webp,image/gif'} hidden aria-label="Escolher imagem do computador" onchange={aoEscolherArquivo} />
      </div>

      <div class="corpo">
        <aside class="arvore" aria-label="Pastas"><ul role="tree" class="arv">{@render arvoreNo(raiz, 0)}{#each raiz.extras ?? [] as ex (ex.pasta)}{@render arvoreNo(ex, 0, true)}{/each}</ul></aside>
        <section class="conteudo" aria-label="Imagens">
          {#if erro}<p class="erro" role="alert">{erro}</p>{/if}
          {#if aviso}<p class="aviso" role="status">{aviso}</p>{/if}
          {#if carregando && !todos.length}
            <p class="vazio">Carregando...</p>
          {:else if pastas.length === 0 && imagens.length === 0}
            <div class="vazio">
              {#if emBusca}Nada encontrado para "{busca}".{:else}Nenhuma imagem nesta pasta. Use "Meu PC" ou solte um arquivo aqui.{/if}
            </div>
          {:else}
            <div class="grade">
              {#each pastas as p (p.pasta)}
                <button type="button" class="card pasta" aria-label="Abrir pasta {p.nome}" onclick={() => irPara(p.pasta)}>
                  <span class="pasta-ico"><Folder size={Math.round(mini / 3)} strokeWidth={1.4} /></span>
                  <span class="leg">{p.nome}</span>
                </button>
              {/each}
              {#each imagens as im (im.caminho)}
                <button type="button" class="card img" class:sel={im.caminho === selecionado} data-nome={im.nome} aria-pressed={im.caminho === selecionado} title={im.nome} onclick={() => (selecionado = im.caminho)} ondblclick={() => { selecionado = im.caminho; salvar(); }}>
                  {#if im.tipo === 'video'}<video src={urlBiblioteca(im.caminho)} muted preload="metadata" playsinline aria-hidden="true" draggable="false"></video>{:else}<img src={urlBiblioteca(im.caminho)} alt="" loading="lazy" decoding="async" draggable="false" />{/if}
                  <span class="leg">{im.nome}</span>
                </button>
              {/each}
            </div>
          {/if}
          {#if arrastandoSO}<div class="soltar">Solte para adicionar em "{atual ? nomeDaPasta(atual) : 'Biblioteca'}"</div>{/if}
        </section>
      </div>

      <footer>
        <span class="escolha" title={selecionado}>{selecionado ? separarCaminho(selecionado).nome : 'Nenhuma imagem escolhida'}</span>
        {#if selecionado && daParaFiltrar(selecionado)}<button type="button" class="sec filtrar" onclick={() => void filtrar()}><WandSparkles size={14} /> Filtros</button><button type="button" class="sec recortar" onclick={() => void recortar()}><Crop size={14} /> Recortar</button>{/if}
        <button type="button" class="sec cancelar" onclick={() => fechar(null)}>Cancelar</button>
        <button type="button" class="pri salvar" disabled={!selecionado} onclick={salvar}>Salvar</button>
      </footer>

      {#each BORDAS as b (b)}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="alca alca-{b}" data-borda={b} onpointerdown={(e) => comecarRedimensao(e, b)}></div>
      {/each}
    </div>
  </div>
{/if}

<style>
  li.principal { margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--borda); }
  /* por cima de qualquer janela do app que peça uma imagem (as do Mundos ficam em 2000), abaixo dos avisos (100000) */
  .fundo { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.65); z-index: 90000; }
  .janela { position: absolute; display: flex; flex-direction: column; gap: 10px; padding: 16px; box-sizing: border-box; background: var(--painel); border: 1px solid var(--borda); border-radius: var(--raio-g); box-shadow: var(--elev-3); outline: none; overflow: hidden; }
  .janela.soltando { border-color: var(--sage); }
  header { display: flex; align-items: center; justify-content: space-between; }
  h2 { font-family: var(--serif); font-weight: 400; font-size: 22px; margin: 0; }
  .x { display: grid; place-items: center; width: 28px; height: 28px; border: 0; border-radius: var(--raio-p); background: none; color: var(--muted); cursor: pointer; }
  .x:hover { background: var(--hover); color: var(--texto); }

  .barra { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .trilha { display: flex; align-items: center; gap: 2px; flex: 1; min-width: 140px; overflow: hidden; color: var(--muted); }
  .mig { border: 0; background: none; color: var(--texto-2); font-size: 12.5px; padding: 3px 5px; border-radius: var(--raio-p); cursor: pointer; white-space: nowrap; }
  .mig:hover { background: var(--hover); }
  .mig[aria-current='page'] { color: var(--sage); }
  .busca, .tam { display: flex; align-items: center; gap: 6px; color: var(--muted); }
  .busca input { width: 150px; padding: 6px 8px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--campo); color: var(--texto); font: inherit; font-size: 12.5px; }
  .busca input:focus { outline: 1px solid var(--sage); }
  .tam input { width: 90px; accent-color: var(--sage); }
  .pc, .sec, .pri { display: inline-flex; align-items: center; gap: 6px; padding: 7px 14px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); color: var(--texto); font-size: 12.5px; cursor: pointer; }
  .pc:hover, .sec:hover { background: var(--hover); }
  .pri { background: var(--sage); border-color: var(--sage); color: var(--sobre-sage, #111); font-weight: 600; }
  .pri:disabled { opacity: 0.4; cursor: default; }

  .corpo { flex: 1; min-height: 0; display: grid; grid-template-columns: 190px 1fr; gap: 12px; }
  .arvore { overflow: auto; border-right: 1px solid var(--borda); padding-right: 6px; }
  .arv, .arv ul { list-style: none; margin: 0; padding: 0; }
  .linha { display: flex; align-items: center; border-radius: var(--raio); }
  .linha:hover { background: var(--hover); }
  .linha.ativa { background: var(--sel); }
  .seta-no { width: 18px; height: 24px; display: grid; place-items: center; border: 0; background: none; color: var(--muted); padding: 0; flex: none; cursor: pointer; }
  .no-nome { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; padding: 5px 6px 5px 0; border: 0; background: none; color: var(--texto-2); font-size: 12.5px; text-align: left; cursor: pointer; }
  .linha.ativa .no-nome { color: var(--sage); }
  .nome { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .qtd { font-size: 10.5px; color: var(--muted); }

  .conteudo { position: relative; overflow: auto; min-height: 0; }
  .grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(var(--mini), 1fr)); gap: 8px; align-content: start; }
  .card { display: flex; flex-direction: column; gap: 4px; padding: 0; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); color: var(--texto); font-size: 11px; cursor: pointer; overflow: hidden; text-align: left; }
  .card:hover { border-color: var(--sage); }
  .card.sel { border-color: var(--sage); outline: 2px solid var(--sage); outline-offset: -2px; background: var(--sel); }
  .card img, .card video { width: 100%; height: var(--mini); object-fit: cover; display: block; pointer-events: none; }
  .pasta-ico { height: var(--mini); display: grid; place-items: center; color: var(--muted); }
  .leg { padding: 0 7px 6px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .vazio { color: var(--muted); font-size: 13px; padding: 24px; text-align: center; }
  .erro { color: var(--erro); font-size: 12.5px; margin: 0 0 8px; }
  .aviso { color: var(--sage); font-size: 12.5px; margin: 0 0 8px; }
  .soltar { position: absolute; inset: 0; display: grid; place-items: center; background: color-mix(in srgb, var(--painel) 85%, transparent); border: 2px dashed var(--sage); border-radius: var(--raio); color: var(--sage); font-size: 14px; pointer-events: none; }

  footer { display: flex; align-items: center; gap: 8px; }
  .escolha { flex: 1; min-width: 0; color: var(--muted); font-size: 12.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  .alca { position: absolute; z-index: 2; touch-action: none; }
  .alca-n, .alca-s { left: 10px; right: 10px; height: 8px; cursor: ns-resize; }
  .alca-n { top: 0; }
  .alca-s { bottom: 0; }
  .alca-e, .alca-w { top: 10px; bottom: 10px; width: 8px; cursor: ew-resize; }
  .alca-e { right: 0; }
  .alca-w { left: 0; }
  .alca-ne, .alca-nw, .alca-se, .alca-sw { width: 16px; height: 16px; }
  .alca-ne { top: 0; right: 0; cursor: nesw-resize; }
  .alca-sw { bottom: 0; left: 0; cursor: nesw-resize; }
  .alca-nw { top: 0; left: 0; cursor: nwse-resize; }
  .alca-se { bottom: 0; right: 0; cursor: nwse-resize; }
  .alca-se::after { content: ''; position: absolute; right: 3px; bottom: 3px; width: 8px; height: 8px; border-right: 2px solid var(--muted); border-bottom: 2px solid var(--muted); opacity: 0.6; }
</style>
