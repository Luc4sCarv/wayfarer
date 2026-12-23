<script lang="ts">
  // Diário de jogo: lista de diários (soltos, de personagem ou de campanha) e o quadro de mapa mental de cada um.
  // Salva a cada mudança terminada (não durante o arrasto). As imagens ficam na galeria (pasta Diário).
  import { tick } from 'svelte';
  import { ArrowLeft, ChevronDown, ChevronUp, ImagePlus, Lightbulb, MapPin, Maximize, Minus, NotebookPen, Plus, Redo2, Search, Spline, Trash2, Type, Undo2, User } from 'lucide-svelte';
  import { urlBiblioteca } from '../arquivos';
  import { salvarItem } from '../biblioteca';
  import { escolherImagem } from '../seletorImagem';
  import { confirmar } from '../ui/confirmar';
  import {
    CATEGORIAS, MAX_LADO, MAX_PASSOS, apagar, buscarDiarios, buscarNos, caminho, carregarDiarios, categorizar, centrarEm,
    deslocarLivre, enquadrar, ligar, mover, novoDiario, novoNo, paraMundo, salvarDiarios, tamanho, trocarNo, zoomEm, type Categoria, type Diario, type NoDiario, type Quadro, type Vinculo,
  } from './modelo';

  type Nomeado = { id: string; nome: string };
  let { personagens = [], campanhas = [] }: { personagens?: Nomeado[]; campanhas?: Nomeado[] } = $props();

  const inicial = carregarDiarios();
  let diarios = $state.raw<Diario[]>(inicial);
  let abertoId = $state<string | null>(null);
  const d = $derived(diarios.find((x) => x.id === abertoId) ?? null);
  const porId = $derived(new Map((d?.nos ?? []).map((n) => [n.id, n])));
  let selecao = $state.raw<ReadonlySet<string>>(new Set<string>());
  let editando = $state<string | null>(null);
  let passado = $state.raw<Quadro[]>([]);
  let futuro = $state.raw<Quadro[]>([]);
  let erro = $state('');
  let erroSalvar = $state(false);
  let quadroEl = $state<HTMLDivElement>();
  let arrastando = $state(false);
  let linha = $state<{ de: string; x: number; y: number } | null>(null);
  const ICONE: Record<Categoria, typeof User> = { pessoa: User, lugar: MapPin, pista: Lightbulb };
  const nomeCat = (c: Categoria) => CATEGORIAS.find((x) => x.id === c)!.nome;

  // ---------- busca ----------
  let buscaLista = $state('');
  const achadosLista = $derived(buscarDiarios(diarios, buscaLista));
  let busca = $state('');
  let vez = $state(0);
  const achados = $derived(d ? buscarNos(d.nos, busca) : []);
  const achadoIds = $derived(new Set(achados.map((n) => n.id)));
  const atual = $derived(achados.length ? achados[vez % achados.length] : null);
  function irAte(i: number) {
    if (!d || !achados.length) return;
    vez = (i + achados.length) % achados.length;
    buscou = true;
    const { width, height } = medida();
    gravar({ vista: centrarEm(d.vista, achados[vez], width, height) }, false);
  }
  function teclaBusca(ev: KeyboardEvent) {
    if (ev.key === 'Enter') { ev.preventDefault(); irAte(ev.shiftKey ? vez - 1 : vez + (buscou ? 1 : 0)); }
    else if (ev.key === 'Escape') { ev.preventDefault(); busca = ''; quadroEl?.focus({ preventScroll: true }); }
  }
  /** o primeiro Enter vai ao primeiro achado; os seguintes andam */
  let buscou = false;

  // nada é regravado só por abrir a tela; durante o arrasto espera soltar
  $effect(() => {
    if (arrastando || diarios === inicial) return;
    erroSalvar = !salvarDiarios(diarios);
  });

  // ---------- lista ----------
  let novoTitulo = $state('');
  let novoVinculo = $state('solto');
  const paraVinculo = (v: string): Vinculo => {
    const i = v.indexOf(':');
    return i < 0 ? { tipo: 'solto' } : { tipo: v.slice(0, i) as 'personagem' | 'campanha', id: v.slice(i + 1) };
  };
  const deVinculo = (v: Vinculo) => (v.tipo === 'solto' ? 'solto' : `${v.tipo}:${v.id}`);
  function rotulo(v: Vinculo): string {
    if (v.tipo === 'solto') return 'Solto';
    const item = (v.tipo === 'personagem' ? personagens : campanhas).find((x) => x.id === v.id);
    const tipo = v.tipo === 'personagem' ? 'Personagem' : 'Campanha';
    return item ? `${tipo}: ${item.nome}` : `${tipo} que não existe mais`;
  }
  const faltaNaLista = (v: Vinculo) => v.tipo !== 'solto' && !(v.tipo === 'personagem' ? personagens : campanhas).some((x) => x.id === v.id);

  function criar(ev: Event) {
    ev.preventDefault();
    const novo = novoDiario(novoTitulo, paraVinculo(novoVinculo));
    diarios = [novo, ...diarios];
    novoTitulo = '';
    novoVinculo = 'solto';
    abrir(novo.id);
  }
  function abrir(id: string) {
    abertoId = id;
    selecao = new Set();
    editando = null;
    passado = [];
    futuro = [];
    erro = '';
    busca = '';
  }
  async function excluir(x: Diario) {
    if (!(await confirmar({ titulo: 'Excluir diário', texto: `Excluir "${x.titulo}" e tudo o que está nele? As imagens continuam na galeria.`, confirmar: 'Excluir', perigo: true }))) return;
    diarios = diarios.filter((y) => y.id !== x.id);
  }

  // ---------- mudanças e desfazer ----------
  function gravar(parte: Partial<Diario>, conteudo = true) {
    const id = abertoId;
    diarios = diarios.map((x) => (x.id === id ? { ...x, ...parte, ...(conteudo ? { editadoEm: new Date().toISOString() } : {}) } : x));
  }
  const quadroAtual = (): Quadro => ({ nos: d!.nos, ligacoes: d!.ligacoes });
  function lembrar(antes: Quadro) {
    passado = [...passado.slice(-(MAX_PASSOS - 1)), antes];
    futuro = [];
  }
  function fazer(q: Quadro) {
    if (!d || (q.nos === d.nos && q.ligacoes === d.ligacoes)) return;
    lembrar(quadroAtual());
    gravar(q);
  }
  function desfazer() {
    sairDaEdicao();
    const q = passado.at(-1);
    if (!q || !d) return;
    futuro = [...futuro, quadroAtual()];
    passado = passado.slice(0, -1);
    gravar(q);
    selecao = new Set();
  }
  function refazer() {
    sairDaEdicao();
    const q = futuro.at(-1);
    if (!q || !d) return;
    passado = [...passado, quadroAtual()];
    futuro = futuro.slice(0, -1);
    gravar(q);
    selecao = new Set();
  }

  // ---------- caixas ----------
  const medida = () => quadroEl!.getBoundingClientRect();
  const centroVisivel = () => paraMundo(d!.vista, medida().width / 2, medida().height / 2);
  function inserir(no: NoDiario, editar: boolean): string {
    const n = deslocarLivre(d!.nos, no);
    fazer({ nos: [...d!.nos, n], ligacoes: d!.ligacoes });
    selecao = new Set([n.id]);
    if (editar) void editarNo(n.id);
    else quadroEl?.focus({ preventScroll: true });
    return n.id;
  }
  async function novaCaixa(centro = centroVisivel(), texto = '') {
    // texto colado grande: caixa mais larga, e a altura cresce até caber (o que passar de MAX_LADO rola)
    const id = inserir(novoNo('texto', centro, { texto, ...(texto.length > 400 ? { w: 420 } : {}) }), !texto);
    if (!texto) return;
    await tick();
    const el = quadroEl?.querySelector<HTMLElement>(`[data-no="${id}"] .dj-texto`);
    const n = porId.get(id);
    const falta = el && n ? el.scrollHeight - el.clientHeight : 0;
    if (n && falta > 0) gravar(trocarNo(quadroAtual(), id, { h: Math.min(MAX_LADO, Math.ceil(n.h + falta)) }));
  }
  async function novaImagem(caminhoImg: string) {
    const url = urlBiblioteca(caminhoImg);
    const dim = await new Promise<{ w: number; h: number }>((fim) => {
      const i = new Image();
      i.onload = () => fim({ w: i.naturalWidth, h: i.naturalHeight });
      i.onerror = () => fim({ w: 240, h: 180 });
      if (url) i.src = url;
      else fim({ w: 240, h: 180 });
    });
    if (!d) return;
    const f = Math.min(1, 320 / Math.max(dim.w, dim.h, 1));
    inserir(novoNo('imagem', centroVisivel(), { ...tamanho(dim.w * f, dim.h * f), img: caminhoImg }), false);
  }
  async function daGaleria() {
    const c = await escolherImagem({ titulo: 'Imagem para o diário' });
    if (c && d) await novaImagem(c);
  }
  function apagarSelecao() {
    if (!selecao.size) return;
    fazer(apagar(quadroAtual(), selecao));
    selecao = new Set();
    quadroEl?.focus({ preventScroll: true });
  }
  const escolhidos = $derived((d?.nos ?? []).filter((n) => selecao.has(n.id)));
  function ligarEscolhidas() {
    const ids = [...selecao].filter((i) => porId.has(i));
    if (ids.length === 2) fazer(ligar(quadroAtual(), ids[0], ids[1]));
  }

  // ---------- texto ----------
  let antesDaEdicao: Quadro | null = null;
  async function editarNo(id: string) {
    if (editando === id) return;
    sairDaEdicao();
    antesDaEdicao = quadroAtual();
    editando = id;
    selecao = new Set([id]);
    await tick();
    const t = quadroEl?.querySelector<HTMLTextAreaElement>('textarea');
    t?.focus({ preventScroll: true });
    t?.setSelectionRange(t.value.length, t.value.length);
  }
  function sairDaEdicao() {
    if (!editando) return;
    const id = editando;
    const antes = antesDaEdicao;
    editando = null;
    antesDaEdicao = null;
    // um passo de desfazer por vez que a caixa é escrita, e só se o texto mudou
    if (antes && antes.nos.find((n) => n.id === id)?.texto !== porId.get(id)?.texto) lembrar(antes);
  }
  function digitou(ev: Event, n: NoDiario) {
    const t = ev.currentTarget as HTMLTextAreaElement;
    // a caixa cresce com o texto: nada fica cortado
    const falta = n.tipo === 'texto' ? t.scrollHeight - t.clientHeight : 0;
    gravar(trocarNo(quadroAtual(), n.id, { texto: t.value, ...(falta > 0 ? { h: tamanho(n.w, n.h + falta).h } : {}) }));
  }

  // ---------- mouse: arrastar o quadro, caixas, tamanho e ligação ----------
  type Gesto = { tipo: 'tela' | 'mover' | 'tamanho' | 'ligar'; px: number; py: number; vx: number; vy: number; base: Quadro; id: string; ids: ReadonlySet<string>; andou: boolean };
  let gesto: Gesto | null = null;

  function apertou(ev: PointerEvent) {
    if (!d || (ev.button !== 0 && ev.button !== 1)) return;
    const alvo = ev.target as Element;
    if (alvo.closest('textarea')) return;
    ev.preventDefault(); // sem seleção de texto nem arrasto nativo da imagem
    sairDaEdicao();
    quadroEl!.focus({ preventScroll: true });
    const id = alvo.closest<HTMLElement>('[data-no]')?.dataset.no ?? '';
    const lig = alvo.closest<SVGElement>('[data-lig]')?.dataset.lig ?? '';
    let tipo: Gesto['tipo'] = 'tela';
    if (ev.button === 0 && id) {
      tipo = alvo.closest('[data-alca]') ? 'tamanho' : alvo.closest('[data-porta]') ? 'ligar' : 'mover';
      if (ev.shiftKey || ev.ctrlKey) {
        const s = new Set(selecao);
        if (s.has(id)) s.delete(id);
        else s.add(id);
        selecao = s;
      } else if (!selecao.has(id)) selecao = new Set([id]);
    } else if (ev.button === 0) selecao = new Set(lig ? [lig] : []);
    gesto = { tipo: lig && ev.button === 0 ? 'mover' : tipo, px: ev.clientX, py: ev.clientY, vx: d.vista.x, vy: d.vista.y, base: quadroAtual(), id, ids: selecao, andou: false };
  }
  function moveu(ev: PointerEvent) {
    const g = gesto;
    if (!g || !d) return;
    // o botão foi solto sem o quadro saber (em cima de outra coisa, fora da janela): o gesto acaba aqui
    if (ev.buttons === 0) { if (g.tipo === 'ligar') { gesto = null; linha = null; arrastando = false; } else soltou(ev); return; }
    const dx = ev.clientX - g.px;
    const dy = ev.clientY - g.py;
    if (!g.andou) {
      if (Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
      g.andou = true;
      arrastando = true;
      // só depois de andar: capturar no clique roubaria o duplo clique das caixas
      try { quadroEl!.setPointerCapture(ev.pointerId); } catch { /* ponteiro sintético */ }
    }
    const z = d.vista.z;
    if (g.tipo === 'tela') gravar({ vista: { z, x: g.vx + dx, y: g.vy + dy } }, false);
    else if (g.tipo === 'mover') gravar(mover(g.base, g.ids, dx / z, dy / z));
    else if (g.tipo === 'tamanho') {
      const n = g.base.nos.find((x) => x.id === g.id)!;
      gravar(trocarNo(g.base, g.id, tamanho(n.w + dx / z, n.h + dy / z)));
    } else {
      const r = medida();
      linha = { de: g.id, ...paraMundo(d.vista, ev.clientX - r.left, ev.clientY - r.top) };
    }
  }
  function soltou(ev: PointerEvent) {
    const g = gesto;
    gesto = null;
    linha = null;
    if (!g || !d) return;
    arrastando = false;
    if (!g.andou) return;
    if (g.tipo === 'ligar') {
      const alvo = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-no]')?.dataset.no;
      if (alvo) fazer(ligar(quadroAtual(), g.id, alvo));
    } else if (g.tipo !== 'tela' && d.nos !== g.base.nos) lembrar(g.base);
  }
  function duplo(ev: MouseEvent) {
    const alvo = ev.target as Element;
    if (alvo.closest('textarea, [data-alca], [data-porta], [data-lig]')) return;
    const id = alvo.closest<HTMLElement>('[data-no]')?.dataset.no;
    if (id) return void editarNo(id);
    const r = medida();
    void novaCaixa(paraMundo(d!.vista, ev.clientX - r.left, ev.clientY - r.top));
  }
  function rolou(ev: WheelEvent) {
    if (!d) return;
    // texto que não coube numa caixa diminuída: a roda rola o texto
    const rolavel = (ev.target as Element).closest<HTMLElement>('.dj-texto, textarea');
    if (rolavel && rolavel.scrollHeight > rolavel.clientHeight + 1 && !ev.ctrlKey) return;
    ev.preventDefault();
    const r = medida();
    gravar({ vista: zoomEm(d.vista, d.vista.z * Math.exp(-ev.deltaY / 500), ev.clientX - r.left, ev.clientY - r.top) }, false);
  }
  // Tab até uma caixa fora da tela: o quadro anda até ela (o foco tem que continuar à vista)
  function focouPeloTeclado(n: NoDiario) {
    selecao = new Set([n.id]);
    const { width, height } = medida();
    const v = d!.vista;
    const x = n.x * v.z + v.x;
    const y = n.y * v.z + v.y;
    if (x < 0 || y < 0 || x + n.w * v.z > width || y + n.h * v.z > height) gravar({ vista: { z: v.z, x: width / 2 - (n.x + n.w / 2) * v.z, y: height / 2 - (n.y + n.h / 2) * v.z } }, false);
  }
  const zoomCentro = (z: number) => gravar({ vista: zoomEm(d!.vista, z, medida().width / 2, medida().height / 2) }, false);
  // a folga deixa as caixas fora de baixo dos controles dos cantos
  const verTudo = () => gravar({ vista: enquadrar(d!.nos, medida().width, medida().height, 108) }, false);
  const comRoda = (el: HTMLElement) => {
    el.addEventListener('wheel', rolou, { passive: false });
    return { destroy: () => el.removeEventListener('wheel', rolou) };
  };

  // ---------- teclado e colar ----------
  const emCampo = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest('input, textarea, select, [contenteditable="true"]');
  const dialogoAberto = () => !!document.querySelector('[role="dialog"], [role="alertdialog"]');

  function tecla(ev: KeyboardEvent) {
    if (!d || dialogoAberto()) return;
    if (ev.key === 'Escape') {
      // Esc nunca sai do diário: fecha a edição, depois limpa a seleção
      if (editando) { sairDaEdicao(); quadroEl?.focus({ preventScroll: true }); }
      else if (!emCampo(ev.target)) selecao = new Set();
      return;
    }
    if (emCampo(ev.target)) return;
    const k = ev.key.toLowerCase();
    if ((ev.ctrlKey || ev.metaKey) && k === 'z') { ev.preventDefault(); if (ev.shiftKey) refazer(); else desfazer(); }
    else if ((ev.ctrlKey || ev.metaKey) && k === 'y') { ev.preventDefault(); refazer(); }
    else if ((ev.ctrlKey || ev.metaKey) && k === 'a') { ev.preventDefault(); selecao = new Set(d.nos.map((n) => n.id)); }
    else if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); apagarSelecao(); }
    else if (ev.target instanceof HTMLButtonElement) return;
    else if (ev.key === 'Enter' && escolhidos.length === 1) { ev.preventDefault(); void editarNo(escolhidos[0].id); }
    else if (ev.key.startsWith('Arrow') && escolhidos.length) {
      ev.preventDefault();
      const p = ev.shiftKey ? 50 : 10;
      fazer(mover(quadroAtual(), selecao, ev.key === 'ArrowLeft' ? -p : ev.key === 'ArrowRight' ? p : 0, ev.key === 'ArrowUp' ? -p : ev.key === 'ArrowDown' ? p : 0));
    }
  }

  const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };
  async function colou(ev: ClipboardEvent) {
    if (!d || dialogoAberto() || emCampo(ev.target)) return;
    const arq = [...(ev.clipboardData?.files ?? [])].find((f) => f.type in EXT);
    const texto = ev.clipboardData?.getData('text/plain')?.trim() ?? '';
    if (!arq && !texto) return;
    ev.preventDefault();
    erro = '';
    if (!arq) return void novaCaixa(centroVisivel(), texto);
    try {
      if (arq.size > 20 * 1024 * 1024) throw new Error('Imagem grande demais (mais de 20 MB).');
      const item = await salvarItem('Diário', `colada.${EXT[arq.type]}`, new Uint8Array(await arq.arrayBuffer()));
      if (d) await novaImagem(item.caminho);
    } catch (e) {
      erro = e instanceof Error ? e.message : 'Não foi possível guardar a imagem colada.';
    }
  }

  const quando = (iso: string) => {
    const t = new Date(iso);
    return Number.isNaN(t.getTime()) ? '' : t.toLocaleDateString('pt-BR');
  };
</script>

<svelte:window onkeydown={tecla} onpaste={colou} />

{#if !d}
  <div class="dj-lista">
    <header>
      <h2><NotebookPen size={20} /> Diário de jogo</h2>
      <p>Mapas mentais com texto e imagens ligadas. Ficam guardados neste computador.</p>
    </header>
    <form class="dj-novo" onsubmit={criar}>
      <label>Título<input type="text" maxlength="120" bind:value={novoTitulo} placeholder="Ex.: Intrigas de Valkaria" /></label>
      <label>Ligado a
        <select bind:value={novoVinculo} aria-label="Ligado a">
          <option value="solto">Nada (solto)</option>
          {#if personagens.length}<optgroup label="Personagem">{#each personagens as p (p.id)}<option value={`personagem:${p.id}`}>{p.nome}</option>{/each}</optgroup>{/if}
          {#if campanhas.length}<optgroup label="Campanha">{#each campanhas as c (c.id)}<option value={`campanha:${c.id}`}>{c.nome}</option>{/each}</optgroup>{/if}
        </select>
      </label>
      <button type="submit" class="dj-pri"><Plus size={14} /> Novo diário</button>
    </form>
    {#if erroSalvar}<p class="dj-erro" role="alert">Não foi possível salvar neste computador.</p>{/if}
    {#if diarios.length}
      <label class="dj-busca"><Search size={14} /><input type="search" aria-label="Buscar nos diários" placeholder="Buscar no título ou nas caixas..." bind:value={buscaLista} /></label>
      <ul>
        {#each achadosLista as { diario: x, trecho } (x.id)}
          <li>
            <button type="button" class="dj-abrir" onclick={() => abrir(x.id)}>
              <strong>{x.titulo}</strong>
              <span>{rotulo(x.vinculo)}</span>
              {#if trecho}<span class="dj-trecho">{trecho}</span>{/if}
              <small>{x.nos.length} {x.nos.length === 1 ? 'caixa' : 'caixas'}{quando(x.editadoEm) ? ` · ${quando(x.editadoEm)}` : ''}</small>
            </button>
            <button type="button" class="dj-ico" aria-label={`Excluir ${x.titulo}`} title="Excluir" onclick={() => excluir(x)}><Trash2 size={15} /></button>
          </li>
        {:else}
          <li class="dj-vazio">Nada encontrado.</li>
        {/each}
      </ul>
    {:else}
      <p class="dj-vazio">Nenhum diário ainda.</p>
    {/if}
  </div>
{:else}
  <div class="dj">
    <div class="dj-barra" role="toolbar" aria-label="Ferramentas do diário">
      <button type="button" class="dj-ico" aria-label="Voltar para a lista" title="Voltar para a lista" onclick={() => { sairDaEdicao(); abertoId = null; }}><ArrowLeft size={16} /></button>
      <input class="dj-titulo" type="text" maxlength="120" aria-label="Título do diário" value={d.titulo}
        oninput={(e) => gravar({ titulo: e.currentTarget.value })} onblur={(e) => { if (!e.currentTarget.value.trim()) gravar({ titulo: 'Diário sem título' }); }} />
      <select aria-label="Ligado a" value={deVinculo(d.vinculo)} onchange={(e) => gravar({ vinculo: paraVinculo(e.currentTarget.value) })}>
        <option value="solto">Solto</option>
        {#if faltaNaLista(d.vinculo)}<option value={deVinculo(d.vinculo)}>{rotulo(d.vinculo)}</option>{/if}
        {#if personagens.length}<optgroup label="Personagem">{#each personagens as p (p.id)}<option value={`personagem:${p.id}`}>{p.nome}</option>{/each}</optgroup>{/if}
        {#if campanhas.length}<optgroup label="Campanha">{#each campanhas as c (c.id)}<option value={`campanha:${c.id}`}>{c.nome}</option>{/each}</optgroup>{/if}
      </select>
      <span class="dj-grupo">
        <button type="button" onclick={() => void novaCaixa()}><Type size={14} /> Texto</button>
        <button type="button" onclick={daGaleria}><ImagePlus size={14} /> Imagem</button>
        <button type="button" disabled={escolhidos.length !== 2} onclick={ligarEscolhidas} title="Selecione duas caixas (Shift + clique)"><Spline size={14} /> Ligar</button>
        <button type="button" disabled={!selecao.size} onclick={apagarSelecao} title="Delete"><Trash2 size={14} /> Apagar</button>
      </span>
    </div>
    {#if erroSalvar || erro}<p class="dj-erro" role="alert">{erro || 'Não foi possível salvar neste computador: o espaço pode ter acabado.'}</p>{/if}
    <!-- Fora do quadro e sempre presente: se surgisse sobre ele, cairia sob o ponteiro no meio do clique. -->
    <div class="dj-cores" role="group" aria-label="Cor da caixa">
      <span>Marcar como</span>
      {#each CATEGORIAS as c (c.id)}
        {@const Icone = ICONE[c.id]}
        {@const marcado = !!escolhidos.length && escolhidos.every((n) => n.cat === c.id)}
        <button type="button" class="cat-{c.id}" disabled={!escolhidos.length} aria-pressed={marcado} title={!escolhidos.length ? 'Selecione uma caixa' : marcado ? `Tirar a marca de ${c.nome}` : `Marcar como ${c.nome}`} onclick={() => fazer(categorizar(quadroAtual(), selecao, marcado ? null : c.id))}><span class="dj-icone-cat"><Icone size={14} /></span> {c.nome}</button>
      {/each}
    </div>
    <div class="dj-area">
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
    <div class="dj-quadro" bind:this={quadroEl} tabindex="0" role="application" aria-label="Quadro do diário" use:comRoda
      style:--z={d.vista.z} style:background-position={`${d.vista.x}px ${d.vista.y}px`} style:background-size={`${24 * d.vista.z}px ${24 * d.vista.z}px`}
      onpointerdown={apertou} onpointermove={moveu} onpointerup={soltou} onpointercancel={soltou} ondblclick={duplo}>
      <div class="dj-mundo" style:transform={`translate(${d.vista.x}px, ${d.vista.y}px) scale(${d.vista.z})`}>
        <svg class="dj-linhas" width="1" height="1" aria-hidden="true">
          {#each d.ligacoes as l (l.id)}
            {@const a = porId.get(l.a)}
            {@const b = porId.get(l.b)}
            {#if a && b}
              {@const c = caminho(a, b)}
              <g data-lig={l.id} class:sel={selecao.has(l.id)}>
                <line class="toque" x1={c.x1} y1={c.y1} x2={c.x2} y2={c.y2} />
                <line class="traco" x1={c.x1} y1={c.y1} x2={c.x2} y2={c.y2} />
              </g>
            {/if}
          {/each}
          {#if linha}
            {@const de = porId.get(linha.de)}
            {#if de}<line class="traco previa" x1={de.x + de.w / 2} y1={de.y + de.h / 2} x2={linha.x} y2={linha.y} />{/if}
          {/if}
        </svg>
        {#each d.nos as n (n.id)}
          <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_static_element_interactions -->
          <div class="dj-no {n.tipo}{n.cat ? ` cat-${n.cat}` : ''}" class:sel={selecao.has(n.id)} class:achado={achadoIds.has(n.id)} class:atual={atual?.id === n.id} class:apagada={achados.length > 0 && !achadoIds.has(n.id)} data-no={n.id} tabindex="0" role="group"
            aria-label={(n.cat ? `${nomeCat(n.cat)}: ` : '') + (n.texto.slice(0, 60) || (n.tipo === 'imagem' ? 'Imagem' : 'Caixa vazia'))}
            onfocus={(e) => { if (e.currentTarget.matches(':focus-visible')) focouPeloTeclado(n); }}
            style:left={`${n.x}px`} style:top={`${n.y}px`} style:width={`${n.w}px`} style:height={`${n.h}px`}>
            {#if n.cat}
              {@const Icone = ICONE[n.cat]}
              <span class="dj-marca"><Icone size={11} /> {nomeCat(n.cat)}</span>
            {/if}
            {#if n.tipo === 'imagem'}
              {@const url = n.img ? urlBiblioteca(n.img) : ''}
              {#if url}<img src={url} alt="" draggable="false" decoding="async" />{:else}<div class="dj-sem-img">Imagem não encontrada na galeria</div>{/if}
            {/if}
            {#if editando === n.id}
              <textarea aria-label={n.tipo === 'imagem' ? 'Legenda' : 'Texto da caixa'} placeholder={n.tipo === 'imagem' ? 'Legenda' : 'Escreva aqui'}
                value={n.texto} oninput={(e) => digitou(e, n)} onblur={sairDaEdicao}></textarea>
            {:else if n.tipo === 'texto' || n.texto}
              <div class="dj-texto" class:vazio={!n.texto}>{n.texto || 'Duplo clique para escrever'}</div>
            {/if}
            {#if selecao.has(n.id)}
              <span class="dj-porta" data-porta title="Arraste até outra caixa para ligar"></span>
              <span class="dj-alca" data-alca title="Arraste para mudar o tamanho"></span>
            {/if}
          </div>
        {/each}
      </div>
      {#if !d.nos.length}<p class="dj-dica">Duplo clique para criar uma caixa. Ctrl+V cola imagem ou texto. Arraste o fundo para andar e use a roda para o zoom.</p>{/if}
    </div>
    <div class="dj-canto dj-procura" role="search">
      <label class="dj-busca"><Search size={14} /><input type="search" aria-label="Buscar nas caixas" placeholder="Buscar nas caixas..." bind:value={busca} oninput={() => { vez = 0; buscou = false; }} onkeydown={teclaBusca} /></label>
      {#if busca.trim()}
        <span class="dj-quantos" role="status">{achados.length ? `${(vez % achados.length) + 1} de ${achados.length}` : 'nada'}</span>
        <button type="button" class="dj-ico" aria-label="Achado anterior" title="Anterior (Shift+Enter)" disabled={!achados.length} onclick={() => irAte(vez - 1)}><ChevronUp size={15} /></button>
        <button type="button" class="dj-ico" aria-label="Próximo achado" title="Próximo (Enter)" disabled={!achados.length} onclick={() => irAte(vez + (buscou ? 1 : 0))}><ChevronDown size={15} /></button>
      {/if}
    </div>
      <div class="dj-canto dj-baixo" role="toolbar" aria-label="Desfazer e zoom">
        <button type="button" class="dj-ico" aria-label="Desfazer" title="Desfazer (Ctrl+Z)" disabled={!passado.length} onclick={desfazer}><Undo2 size={15} /></button>
        <button type="button" class="dj-ico" aria-label="Refazer" title="Refazer (Ctrl+Y)" disabled={!futuro.length} onclick={refazer}><Redo2 size={15} /></button>
        <button type="button" class="dj-ico" aria-label="Diminuir zoom" title="Diminuir zoom" onclick={() => zoomCentro(d!.vista.z / 1.25)}><Minus size={15} /></button>
        <button type="button" class="dj-zoom" title="Voltar a 100%" onclick={() => zoomCentro(1)}>{Math.round(d.vista.z * 100)}%</button>
        <button type="button" class="dj-ico" aria-label="Aumentar zoom" title="Aumentar zoom" onclick={() => zoomCentro(d!.vista.z * 1.25)}><Plus size={15} /></button>
        <button type="button" onclick={verTudo}><Maximize size={14} /> Ver tudo</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .dj-lista { max-width: 860px; margin: 0 auto; padding: 30px 40px 24px; display: flex; flex-direction: column; gap: 16px; }
  .dj-lista h2 { display: flex; align-items: center; gap: 10px; margin: 0; font-family: var(--serif); font-weight: 400; font-size: 26px; }
  .dj-lista header p { margin: 4px 0 0; color: var(--muted); }
  .dj-novo { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 10px; }
  .dj-novo label { display: flex; flex-direction: column; gap: 3px; flex: 1 1 200px; min-width: 0; font-size: 12px; color: var(--muted); }
  input, select { min-width: 0; height: 34px; box-sizing: border-box; padding: 0 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 13px; }
  button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 34px; padding: 0 12px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); font-size: 12.5px; font-weight: 600; cursor: pointer; white-space: nowrap; }
  button:hover:not(:disabled) { background: var(--hover); }
  button:disabled { opacity: 0.45; cursor: default; }
  .dj-pri, .dj-pri:hover:not(:disabled) { border-color: var(--sage); background: var(--sage); color: var(--sobre-sage); }
  .dj-ico { width: 34px; padding: 0; flex: none; }
  .dj-lista ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  .dj-lista li { display: flex; align-items: center; gap: 8px; }
  .dj-abrir { flex: 1; min-width: 0; height: auto; display: flex; flex-direction: column; align-items: flex-start; gap: 3px; padding: 10px 14px; text-align: left; white-space: normal; }
  .dj-abrir strong { font-size: 14px; overflow-wrap: anywhere; }
  .dj-abrir span, .dj-abrir small { color: var(--muted); font-weight: 400; overflow-wrap: anywhere; }
  .dj-vazio { color: var(--muted); }
  .dj-erro { margin: 0; padding: 6px 12px; color: var(--erro); }

  .dj { display: flex; flex-direction: column; height: 100%; min-height: 0; }
  .dj-barra { display: flex; flex-wrap: nowrap; align-items: center; gap: 6px; padding: 8px 12px; border-bottom: 1px solid var(--borda); }
  .dj-titulo { flex: 1 1 120px; font-weight: 600; }
  .dj-barra select { flex: 0 1 200px; }
  .dj-barra button { padding: 0 9px; flex: none; }
  .dj-barra .dj-ico { padding: 0; }
  .dj-grupo { display: inline-flex; flex: none; gap: 4px; }
  .dj-area { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .dj-canto { position: absolute; z-index: 1; display: flex; flex-wrap: wrap; align-items: center; gap: 4px; padding: 4px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel); box-shadow: var(--elev-3); }
  .dj-baixo { right: 10px; bottom: 10px; }
  .dj-procura { right: 10px; top: 10px; }
  .dj-cores { display: flex; flex: none; align-items: center; gap: 4px; padding: 4px 12px; border-bottom: 1px solid var(--borda); font-size: 12px; color: var(--muted); }
  .dj-cores span:first-child { margin-right: 4px; }
  .dj-cores button { height: 28px; }
  .dj-cores button[aria-pressed='true'] { border-color: var(--cat); background: var(--sel); box-shadow: inset 0 -3px 0 var(--cat); }
  .dj-canto button, .dj-canto input { height: 30px; }
  .dj-canto .dj-ico { width: 30px; }
  .dj-busca { display: flex; align-items: center; gap: 6px; color: var(--muted); }
  .dj-busca input { width: 190px; }
  .dj-lista .dj-busca input { width: min(360px, 100%); }
  .dj-trecho { font-style: italic; }
  .dj-quantos { min-width: 44px; text-align: center; font-size: 12px; color: var(--muted); }
  .dj-zoom { min-width: 58px; padding: 0 6px; }
  .dj-quadro { position: relative; flex: 1; min-height: 0; overflow: clip; cursor: grab; touch-action: none; user-select: none; background-color: var(--campo); background-image: radial-gradient(var(--borda) 1px, transparent 1px); }
  .dj-quadro:focus-visible { outline: 2px solid var(--texto); outline-offset: -2px; }
  .dj-mundo { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
  .dj-linhas { position: absolute; left: 0; top: 0; overflow: visible; pointer-events: none; }
  .dj-linhas g { pointer-events: stroke; cursor: pointer; }
  .dj-linhas .toque { stroke: transparent; stroke-width: calc(14px / var(--z)); }
  .dj-linhas .traco { stroke: var(--muted); stroke-width: 2px; }
  .dj-linhas g.sel .traco { stroke: var(--texto); stroke-width: calc(3px / var(--z)); stroke-dasharray: calc(8px / var(--z)) calc(5px / var(--z)); }
  .dj-linhas .previa { stroke-dasharray: 6 4; }
  .dj-no { position: absolute; box-sizing: border-box; display: flex; flex-direction: column; border: 1px solid var(--muted); border-radius: var(--raio); background: var(--painel); color: var(--texto); cursor: move; contain: layout style; }
  .cat-pessoa { --cat: #3d86d6; }
  .cat-lugar { --cat: #3a9e5c; }
  .cat-pista { --cat: #d28a1c; }
  .dj-no[class*='cat-'] { border: 2px solid var(--cat); }
  .dj-no.cat-lugar { border-style: double; border-width: 4px; }
  .dj-no.cat-pista { border-style: dashed; }
  .dj-marca { position: absolute; left: 8px; bottom: 100%; margin-bottom: -7px; display: inline-flex; align-items: center; gap: 4px; padding: 0 6px; border: 1px solid var(--cat); border-radius: var(--raio-p); background: var(--painel); color: var(--texto); font-size: 11px; line-height: 15px; font-weight: 600; white-space: nowrap; pointer-events: none; }
  .dj-marca :global(svg), .dj-icone-cat { color: var(--cat); }
  .dj-icone-cat { display: inline-flex; }
  .dj-no.achado { box-shadow: 0 0 0 calc(3px / var(--z)) var(--sage); }
  .dj-no.atual { box-shadow: 0 0 0 calc(6px / var(--z)) var(--sage); }
  .dj-no.apagada { opacity: 0.4; }
  .dj-no.sel, .dj-no:focus-visible { outline: calc(2px / var(--z)) solid var(--texto); outline-offset: calc(1px / var(--z)); }
  .dj-no img { flex: 1; min-height: 0; width: 100%; object-fit: contain; border-radius: var(--raio); pointer-events: none; }
  .dj-sem-img { flex: 1; min-height: 0; display: grid; place-items: center; padding: 6px; text-align: center; color: var(--muted); font-size: 12px; overflow: hidden; }
  .dj-texto, textarea { box-sizing: border-box; width: 100%; padding: 8px 10px; font: inherit; font-size: 14px; line-height: 1.4; white-space: pre-wrap; overflow-wrap: anywhere; overflow-y: auto; }
  .dj-no.texto .dj-texto, .dj-no.texto textarea { flex: 1; min-height: 0; }
  .dj-no.imagem .dj-texto, .dj-no.imagem textarea { flex: none; max-height: 45%; text-align: center; font-size: 13px; }
  .dj-no.imagem textarea { height: 2.8em; }
  .dj-texto.vazio { color: var(--muted); }
  textarea { border: 0; outline: none; resize: none; background: transparent; color: inherit; cursor: text; user-select: text; }
  .dj-porta, .dj-alca { position: absolute; width: calc(12px / var(--z)); height: calc(12px / var(--z)); border: calc(2px / var(--z)) solid var(--painel); background: var(--texto); box-sizing: border-box; }
  .dj-porta { right: calc(-6px / var(--z)); top: calc(50% - 6px / var(--z)); border-radius: 50%; cursor: crosshair; }
  .dj-alca { right: calc(-6px / var(--z)); bottom: calc(-6px / var(--z)); cursor: nwse-resize; }
  .dj-dica { position: absolute; left: 50%; top: 45%; transform: translate(-50%, -50%); width: min(420px, 90%); margin: 0; text-align: center; color: var(--muted); pointer-events: none; line-height: 1.6; }
</style>
