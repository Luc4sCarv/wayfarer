<script lang="ts">
  import { confirmar } from '../ui/confirmar';
  // Menu de páginas (Page Menu): faixa no topo do mapa com a grade de miniaturas. Só o mestre.
  import { Bookmark, Search, Plus, Settings, X, Ellipsis, Image as ImagemIcone, FolderPlus } from 'lucide-svelte';
  import { buscarPaginas, type EstadoPaginas } from './paginas';
  import MenuContexto from './MenuContexto.svelte';
  import { aoContexto } from './contextoAcao';
  import { itensDaPagina } from './menuContexto';

  let {
    estado, nomeMesa, aoAbrir, aoCriar, aoRenomear, aoDuplicar, aoApagar, aoReordenar, aoMoverJogadores, aoConfigurar, aoFechar,
  }: {
    estado: EstadoPaginas;
    nomeMesa: string;
    aoAbrir: (id: string) => void;
    aoCriar: () => void;
    aoRenomear: (id: string, nome: string) => void;
    aoDuplicar: (id: string) => void;
    aoApagar: (id: string) => void;
    aoReordenar: (id: string, para: number) => void;
    aoMoverJogadores: (id: string) => void;
    aoConfigurar: () => void;
    aoFechar: () => void;
  } = $props();

  let busca = $state('');
  const lista = $derived(buscarPaginas(estado.paginas, busca));
  const atual = $derived(estado.paginas.find((p) => p.id === estado.atualId) ?? estado.paginas[0]);
  let menuDe = $state<string | null>(null);
  let menuPos = $state({ x: 0, y: 0 });
  /** abre o menu da página no botão "..." (embaixo dele) ou onde o botão direito clicou */
  function abrirMenu(e: MouseEvent, id: string) {
    if (e.type !== 'click') {
      e.preventDefault();
      menuPos = { x: e.clientX, y: e.clientY };
    } else {
      if (menuDe === id) {
        menuDe = null;
        return;
      }
      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
      menuPos = { x: r.left, y: r.bottom + 4 };
    }
    menuDe = id;
  }
  const itensMenu = $derived.by(() => {
    const p = estado.paginas.find((x) => x.id === menuDe);
    if (!p) return [];
    const i = estado.paginas.findIndex((x) => x.id === p.id);
    return itensDaPagina({ ehMestre: true, ehAtual: p.id === estado.atualId, ehDosJogadores: p.id === estado.jogadoresId, primeira: i === 0, ultima: i === estado.paginas.length - 1, total: estado.paginas.length, filtrada: !reordenavel });
  });
  function escolherItem(item: string) {
    const id = menuDe;
    menuDe = null;
    if (!id) return;
    const i = estado.paginas.findIndex((x) => x.id === id);
    if (item === 'pagina:abrir') aoAbrir(id);
    else if (item === 'pagina:jogadores') aoMoverJogadores(id);
    else if (item === 'pagina:renomear') iniciarRenome(id);
    else if (item === 'pagina:duplicar') aoDuplicar(id);
    else if (item === 'pagina:antes') aoReordenar(id, i - 1);
    else if (item === 'pagina:depois') aoReordenar(id, i + 1);
    else if (item === 'pagina:apagar') apagar(id);
  }
  let renomeando = $state<string | null>(null);
  let nomeTmp = $state('');
  let arrastando = $state<string | null>(null);
  let sobre = $state<string | null>(null);

  function iniciarRenome(id: string) {
    menuDe = null;
    renomeando = id;
    nomeTmp = estado.paginas.find((p) => p.id === id)?.nome ?? '';
  }
  function confirmarRenome() {
    const id = renomeando;
    renomeando = null;
    if (id && nomeTmp.trim()) aoRenomear(id, nomeTmp);
  }
  async function apagar(id: string) {
    menuDe = null;
    const p = estado.paginas.find((x) => x.id === id);
    if (!p || estado.paginas.length <= 1) return;
    const aviso = id === estado.jogadoresId ? ' Os jogadores estão nela e serão levados para outra página.' : '';
    if (await confirmar({ titulo: 'Apagar página', texto: `Apagar a página "${p.nome}"?${aviso} Isso não pode ser desfeito.`, confirmar: 'Apagar', perigo: true })) aoApagar(id);
  }
  const foco = (n: HTMLInputElement) => {
    n.focus();
    n.select();
  };
  const reordenavel = $derived(!busca.trim());
  // Reordenar por arrasto com eventos de ponteiro (o arrastar-e-soltar nativo do HTML não chega à página no WebView2 do Tauri,
  // que reserva o arrasto para soltar arquivos do sistema). Passa de LIM px => começa a arrastar; solta sobre outro card => move.
  const LIM = 6;
  let houveArrasto = false;
  const acabouDeArrastar = () => {
    const r = houveArrasto;
    houveArrasto = false;
    return r;
  };
  function cardSob(x: number, y: number): string | null {
    const el = document.elementFromPoint(x, y)?.closest?.('[data-pagina]') as HTMLElement | null | undefined;
    return el?.dataset.pagina ?? null;
  }
  function apertou(e: PointerEvent, id: string) {
    if (e.button !== 0 || !reordenavel || renomeando === id) return;
    if ((e.target as HTMLElement).closest('.mais, input')) return;
    const x0 = e.clientX;
    const y0 = e.clientY;
    houveArrasto = false;
    let ativo = false;
    const mexer = (ev: PointerEvent) => {
      if (!ativo && Math.hypot(ev.clientX - x0, ev.clientY - y0) < LIM) return;
      ativo = true;
      arrastando = id;
      sobre = cardSob(ev.clientX, ev.clientY);
    };
    const fim = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', mexer);
      window.removeEventListener('pointerup', fim);
      window.removeEventListener('pointercancel', fim);
      if (!ativo) return;
      houveArrasto = true;
      setTimeout(() => (houveArrasto = false), 0);
      const alvo = ev.type === 'pointerup' ? cardSob(ev.clientX, ev.clientY) : null;
      if (alvo) soltar(alvo);
      else {
        arrastando = null;
        sobre = null;
      }
    };
    window.addEventListener('pointermove', mexer);
    window.addEventListener('pointerup', fim);
    window.addEventListener('pointercancel', fim);
  }
  function soltar(destino: string) {
    const id = arrastando;
    arrastando = null;
    sobre = null;
    if (!id || id === destino || !reordenavel) return;
    aoReordenar(id, estado.paginas.findIndex((p) => p.id === destino));
  }
</script>

<section class="faixa flutua" aria-label="Menu de páginas">
  <header>
    <span class="miniatura-atual">{#if atual.miniatura}<img src={atual.miniatura} alt="" />{:else}<ImagemIcone size={16} />{/if}</span>
    <strong class="nome-mesa" title={nomeMesa}>{nomeMesa}</strong>
    <button class="link" onclick={aoConfigurar}><Settings size={14} /> Configurações da página</button>
    <span class="esp"></span>
    <button class="x" title="Fechar o menu de páginas" aria-label="Fechar o menu de páginas" onclick={aoFechar}><X size={18} /></button>
  </header>
  <div class="barra">
    <label class="busca"><Search size={16} /><input type="search" placeholder="Buscar página..." aria-label="Buscar página" bind:value={busca} /></label>
    <button class="criar" onclick={aoCriar}><Plus size={16} /> Criar página</button>
  </div>
  <div class="titulo-grupo">Todas as páginas <span class="n">({estado.paginas.length})</span></div>
  <ul class="grade" aria-label="Páginas">
    {#each lista as p (p.id)}
      <li
        class="cartao"
        use:aoContexto={(e) => abrirMenu(e, p.id)}
        class:atual={p.id === estado.atualId}
        class:alvo={sobre === p.id && arrastando !== p.id}
        data-pagina={p.id}
        onpointerdown={(e) => apertou(e, p.id)}
      >
        <button class="abrir" onclick={() => { if (!acabouDeArrastar()) aoAbrir(p.id); }} ondblclick={() => iniciarRenome(p.id)} title={p.id === estado.atualId ? `${p.nome} (aberta)` : `Abrir ${p.nome}`} aria-current={p.id === estado.atualId ? 'page' : undefined}>
          <span class="mini">{#if p.miniatura}<img src={p.miniatura} alt="" draggable="false" />{:else}<ImagemIcone size={26} />{/if}</span>
        </button>
        {#if p.id === estado.jogadoresId}
          <span class="fita" title="Os jogadores estão nesta página" aria-label="Os jogadores estão nesta página"><Bookmark size={22} fill="currentColor" /></span>
        {/if}
        <div class="rodape">
          {#if renomeando === p.id}
            <input class="renomear" type="text" aria-label="Novo nome da página" maxlength="60" bind:value={nomeTmp} use:foco onblur={confirmarRenome} onkeydown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); else if (e.key === 'Escape') { renomeando = null; } }} />
          {:else}
            <span class="nome" title={p.nome}>{p.nome}</span>
          {/if}
          <button class="mais" title="Opções da página" aria-label={`Opções de ${p.nome}`} aria-haspopup="menu" aria-expanded={menuDe === p.id} onclick={(e) => abrirMenu(e, p.id)}><Ellipsis size={16} /></button>
        </div>
      </li>
    {/each}
    {#if !lista.length}
      <li class="vazio"><FolderPlus size={18} /> Nenhuma página com esse nome.</li>
    {/if}
  </ul>
  {#if menuDe && itensMenu.length}
    <MenuContexto x={menuPos.x} y={menuPos.y} itens={itensMenu} rotulo="Opções da página" onescolher={escolherItem} onfechar={() => (menuDe = null)} />
  {/if}
  {#if reordenavel && estado.paginas.length > 1}<p class="dica">Arraste uma página para mudar a ordem.</p>{/if}
</section>

<style>
  .faixa { position: absolute; left: 0; right: 0; top: 0; z-index: 4; max-height: 70%; overflow: auto; background: var(--painel); border: 0; border-bottom: 1px solid var(--borda); border-radius: 0; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45); padding: 0 12px 10px; animation: abre 0.14s ease-out; cursor: default; }
  header { display: flex; align-items: center; gap: 12px; padding: 8px 0; }
  .miniatura-atual { display: grid; place-items: center; width: 48px; height: 30px; overflow: hidden; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); background: var(--superf-2); color: var(--muted); }
  .miniatura-atual img { width: 100%; height: 100%; object-fit: cover; }
  .nome-mesa { font-family: var(--serif); font-weight: 500; font-size: 14px; max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .link { display: inline-flex; align-items: center; gap: 6px; border: 0; background: none; color: var(--sage); font-size: 12.5px; cursor: pointer; padding: 4px 6px; border-radius: var(--raio-p); }
  .link:hover { background: var(--hover); }
  .esp { flex: 1; }
  .x { display: grid; place-items: center; width: 30px; height: 30px; border: 0; border-radius: var(--raio-p); background: none; color: var(--muted); cursor: pointer; padding: 0; }
  .x:hover { background: var(--hover); color: var(--texto-forte); }
  .barra { display: flex; gap: 8px; }
  .busca { flex: 1; display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 10px; border: 1px solid var(--borda-forte); border-radius: var(--raio); background: var(--campo); color: var(--muted); }
  .busca:focus-within { border-color: var(--sage); }
  .busca input { flex: 1; min-width: 0; border: 0; background: none; color: var(--texto); font-size: 13px; }
  .busca input:focus { outline: none; }
  .criar { display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 14px; border: 0; border-radius: var(--raio); background: var(--sage); color: var(--sobre-sage); font-size: 13px; font-weight: 600; cursor: pointer; }
  .criar:hover { filter: brightness(1.08); }
  .titulo-grupo { margin: 12px 0 8px; font-size: 12px; font-weight: 600; color: var(--texto-2); }
  .n { color: var(--muted); font-weight: 400; }
  .grade { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
  .cartao { user-select: none; -webkit-user-select: none; position: relative; width: 124px; padding: 6px; background: var(--superf-2); border: 2px solid transparent; border-radius: var(--raio); }
  .cartao:hover { background: var(--hover); }
  .cartao.atual { border-color: var(--sage); }
  .cartao.alvo { border-color: var(--aviso); }
  .abrir { display: block; width: 100%; padding: 0; border: 0; background: none; cursor: pointer; }
  .mini { display: grid; place-items: center; width: 100%; height: 76px; overflow: hidden; border-radius: var(--raio-p); background: var(--janela); color: var(--muted); }
  .mini img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .fita { position: absolute; top: 0; left: 8px; color: #f0b429; filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.5)); pointer-events: none; }
  .rodape { display: flex; align-items: center; gap: 2px; margin-top: 6px; }
  .nome { flex: 1; min-width: 0; font-size: 12px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .renomear { flex: 1; min-width: 0; height: 24px; padding: 0 4px; border: 1px solid var(--sage); border-radius: var(--raio-xs); background: var(--campo); color: var(--texto); font-size: 12px; }
  .mais { display: grid; place-items: center; width: 24px; height: 24px; border: 0; border-radius: var(--raio-p); background: none; color: var(--muted); cursor: pointer; padding: 0; flex: none; }
  .mais:hover { background: var(--menu-hover); color: var(--texto-forte); }
  .vazio { display: flex; align-items: center; gap: 8px; padding: 14px 4px; color: var(--muted); font-size: 13px; }
  .dica { margin: 8px 0 0; font-size: 11px; color: var(--muted); }
  @keyframes abre { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
</style>
