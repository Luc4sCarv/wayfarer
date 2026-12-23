<script lang="ts">
  // Biblioteca e editor de homebrew (A5). Montado uma vez em main.ts (abre por abrirHomebrew(), lib/homebrew/editor.ts) e, com
  // `pagina`, é a tela "Homebrew" do menu lateral: a mesma biblioteca, sem a janela por cima.
  import { onMount, tick } from 'svelte';
  import { fade, scale } from 'svelte/transition';
  import Plus from 'lucide-svelte/icons/plus';
  import Search from 'lucide-svelte/icons/search';
  import X from 'lucide-svelte/icons/x';
  import Pencil from 'lucide-svelte/icons/pencil';
  import Copy from 'lucide-svelte/icons/copy';
  import Trash2 from 'lucide-svelte/icons/trash-2';
  import Share2 from 'lucide-svelte/icons/share-2';
  import Upload from 'lucide-svelte/icons/upload';
  import Check from 'lucide-svelte/icons/check';
  import { dur } from '../anim';
  import CamposHb from './CamposHb.svelte';
  import { carregarPerfil } from '../perfil';
  import { confirmar } from './confirmar';
  import { registrarGuarda } from './guardaSaida';
  import { registrarHomebrew, type PedidoHomebrew } from '../homebrew/editor';
  import { duplicarHomebrew, empacotar, excluirHomebrew, importarEntradas, lerPacote, listarHomebrew, salvarHomebrew } from '../homebrew/biblioteca';
  import { TIPOS_HB, filtrarHomebrew, limparEntrada, novaEntrada, novoIdHb as novoIdHbDe, resumoHb, rotuloTipo, validarHomebrew, type EntradaHb, type TipoHb } from '../homebrew/modelo';

  let { pagina = false }: { pagina?: boolean } = $props();
  let pedido = $state<PedidoHomebrew | null>(null);
  let resolver: ((e: EntradaHb | null) => void) | null = null;
  let lista = $state<EntradaHb[]>([]);
  let busca = $state('');
  let filtroTipo = $state<TipoHb | ''>('');
  let ed = $state<EntradaHb | null>(null); // entrada em edição (null = mostrando a lista)
  let novaCriacao = $state(false);
  let erros = $state<string[]>([]);
  /** a entrada como estava ao abrir o editor, para saber se há o que perder */
  let original = '';
  const podeDescartar = async () =>
    !ed || JSON.stringify(ed) === original || (await confirmar({ titulo: 'Descartar a edição?', texto: 'O que você mudou neste item ainda não foi salvo.', confirmar: 'Descartar', perigo: true }));
  let aviso = $state('');
  let importando = $state(false);
  let textoImport = $state('');
  let caixa: HTMLDivElement | undefined = $state();

  const escolher = $derived(!!pedido?.escolher);
  const visiveis = $derived(filtrarHomebrew(lista, busca, filtroTipo));
  /** com "Todos", a lista sai separada por tipo */
  const grupos = $derived(
    filtroTipo
      ? [{ id: filtroTipo, plural: '', itens: visiveis }]
      : TIPOS_HB.map((t) => ({ id: t.id, plural: t.plural, itens: visiveis.filter((e) => e.tipo === t.id) })).filter((g) => g.itens.length),
  );
  const quantos = (t: TipoHb | '') => (t ? lista.filter((e) => e.tipo === t).length : lista.length);

  const recarregar = () => (lista = listarHomebrew());
  const autor = () => carregarPerfil()?.nome ?? '';

  onMount(() => {
    if (pagina) {
      pedido = {};
      recarregar();
      // o que o "+" da ficha ou outra janela gravar aparece aqui
      window.addEventListener('focus', recarregar);
      registrarGuarda(podeDescartar);
      return () => {
        window.removeEventListener('focus', recarregar);
        registrarGuarda(null);
      };
    }
    registrarHomebrew(async (p, r) => {
      pedido = p;
      resolver = r;
      filtroTipo = p.tipo ?? '';
      busca = '';
      aviso = '';
      importando = false;
      ed = null;
      recarregar();
      if (p.editarId) {
        const e = lista.find((x) => x.id === p.editarId);
        if (e) editar(e);
      } else if (p.novo && p.tipo) novo(p.tipo);
      await tick();
      caixa?.focus();
    });
    return () => registrarHomebrew(null);
  });

  function fechar(e: EntradaHb | null) {
    const r = resolver;
    pedido = null;
    resolver = null;
    ed = null;
    r?.(e);
  }

  function novo(tipo: TipoHb) {
    ed = novaEntrada(tipo, autor(), lista.map((x) => x.id));
    original = JSON.stringify(ed);
    novaCriacao = true;
    erros = [];
  }
  function editar(e: EntradaHb) {
    original = JSON.stringify(e);
    ed = JSON.parse(original);
    novaCriacao = false;
    erros = [];
  }

  /** Dá o id definitivo (a partir do nome) a uma entrada nova e salva. Devolve a entrada salva ou null. */
  function salvar(): EntradaHb | null {
    if (!ed) return null;
    let e = limparEntrada(ed);
    if (novaCriacao && e.nome) {
      const ids = lista.map((x) => x.id);
      const id = novoIdHbDe(e.nome, ids);
      e = { ...e, id, dados: { ...e.dados, id } };
    }
    erros = validarHomebrew(e);
    if (erros.length) return null;
    if (!salvarHomebrew(e)) {
      erros = ['Não foi possível salvar (armazenamento cheio?).'];
      return null;
    }
    recarregar();
    return lista.find((x) => x.id === e.id) ?? e;
  }

  function salvarEVoltar() {
    if (salvar()) ed = null;
  }
  function salvarEUsar() {
    const e = salvar();
    if (e) fechar(e);
  }

  async function excluir(e: EntradaHb) {
    if (!(await confirmar({ titulo: 'Excluir homebrew', texto: `Excluir "${e.nome}" da sua biblioteca? Fichas que já o usam mantêm a cópia.`, confirmar: 'Excluir', perigo: true }))) return;
    excluirHomebrew(e.id);
    recarregar();
  }
  function duplicar(e: EntradaHb) {
    duplicarHomebrew(e.id);
    recarregar();
  }
  function alternarCompartilhar(e: EntradaHb) {
    salvarHomebrew({ ...e, compartilhada: !e.compartilhada });
    recarregar();
    aviso = !e.compartilhada ? `"${e.nome}" marcado para a campanha: o mestre poderá vê-lo.` : `"${e.nome}" deixou de ser compartilhado.`;
  }
  async function copiarPacote() {
    const alvo = visiveis.length ? visiveis : lista;
    try {
      await navigator.clipboard.writeText(empacotar(alvo));
      aviso = `${alvo.length} item(ns) copiado(s). Cole em "Importar" na outra máquina.`;
    } catch {
      aviso = 'Não consegui copiar para a área de transferência.';
    }
  }
  function importar() {
    const { entradas, ignoradas } = lerPacote(textoImport);
    if (!entradas.length) {
      aviso = 'Nada para importar neste texto.';
      return;
    }
    const r = importarEntradas(entradas);
    recarregar();
    aviso = `${r.adicionadas} adicionado(s), ${r.repetidas} já existia(m)${ignoradas ? `, ${ignoradas} inválido(s)` : ''}.`;
    importando = false;
    textoImport = '';
  }

  function teclas(e: KeyboardEvent) {
    if (!pedido) return;
    // na tela, Esc só fecha o editor; com outra janela aberta (confirmação, homebrew da ficha) o Esc é dela
    if (pagina && (!ed || document.querySelector('[role=dialog], [role=alertdialog]'))) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (ed) void podeDescartar().then((ok) => ok && (ed = null));
      else fechar(null);
    }
  }
</script>

<svelte:window onkeydowncapture={teclas} />

{#if pedido}
  <div class={pagina ? 'hb-pagina' : 'fundo'} transition:fade={{ duration: pagina ? 0 : dur(140) }} role="presentation" onmousedown={(e) => !pagina && e.target === e.currentTarget && fechar(null)}>
    <div class="caixa" bind:this={caixa} tabindex="-1" role={pagina ? 'region' : 'dialog'} aria-modal={pagina ? undefined : 'true'} aria-label="Homebrew" transition:scale={{ duration: pagina ? 0 : dur(160), start: 0.97 }}>
      <header>
        <h2>{ed ? (novaCriacao ? `Novo: ${rotuloTipo(ed.tipo).toLowerCase()}` : `Editar: ${ed.nome || 'sem nome'}`) : 'Homebrew'}</h2>
        {#if !pagina}<button type="button" class="icone" aria-label="Fechar" onclick={() => fechar(null)}><X size={16} /></button>{/if}
      </header>
      {#if pagina && !ed}<p class="sobre">Ataques, poderes, magias e itens criados por você. Fica salvo neste computador; o + das abas da ficha usa esta mesma biblioteca.</p>{/if}

      {#if !ed}
        <div class="barra">
          <label class="busca"><Search size={14} /><input type="search" placeholder="Buscar na biblioteca" aria-label="Buscar homebrew" bind:value={busca} /></label>
          <div class="chips" role="group" aria-label="Filtrar por tipo">
            <button type="button" class="chip" class:on={filtroTipo === ''} aria-pressed={filtroTipo === ''} onclick={() => (filtroTipo = '')}>Todos <span class="n">{quantos('')}</span></button>
            {#each TIPOS_HB as t}<button type="button" class="chip" class:on={filtroTipo === t.id} aria-pressed={filtroTipo === t.id} onclick={() => (filtroTipo = t.id)}>{t.plural} <span class="n">{quantos(t.id)}</span></button>{/each}
          </div>
        </div>
        <div class="acoes">
          {#if filtroTipo}
            <button type="button" class="prim" onclick={() => novo(filtroTipo as TipoHb)}><Plus size={14} /> Novo: {rotuloTipo(filtroTipo).toLowerCase()}</button>
          {:else}
            <select aria-label="Criar novo" onchange={(e) => { if (e.currentTarget.value) novo(e.currentTarget.value as TipoHb); e.currentTarget.value = ''; }}>
              <option value="" hidden>+ Novo…</option>
              {#each TIPOS_HB as t}<option value={t.id}>{t.rotulo}</option>{/each}
            </select>
          {/if}
          <button type="button" onclick={() => (importando = !importando)}><Upload size={14} /> Importar</button>
          <button type="button" onclick={copiarPacote} disabled={!lista.length}><Copy size={14} /> Copiar para compartilhar</button>
        </div>
        {#if importando}
          <div class="importar">
            <textarea rows="4" placeholder="Cole aqui o texto copiado por outra pessoa" aria-label="Texto para importar" bind:value={textoImport}></textarea>
            <button type="button" class="prim" onclick={importar} disabled={!textoImport.trim()}>Importar</button>
          </div>
        {/if}
        {#if aviso}<p class="aviso" role="status">{aviso}</p>{/if}
        <ul class="lista">
          {#each grupos as g (g.id)}
          {#if g.plural}<li class="grupo"><h3>{g.plural}</h3></li>{/if}
          {#each g.itens as e (e.id)}
            <li class="linha">
              <div class="txt">
                <b>{e.nome}</b>
                {#if e.compartilhada}<em class="tag">na campanha</em>{/if}
                {#if e.status}<em class="tag st-{e.status}">{e.status}</em>{/if}
                <small>{resumoHb(e)}</small>
              </div>
              <div class="bt">
                {#if escolher && (!pedido.tipo || pedido.tipo === e.tipo)}<button type="button" class="prim" onclick={() => fechar(e)}><Check size={14} /> Usar</button>{/if}
                <button type="button" class="icone" aria-label="Editar {e.nome}" title="Editar" onclick={() => editar(e)}><Pencil size={14} /></button>
                <button type="button" class="icone" aria-label="Duplicar {e.nome}" title="Duplicar" onclick={() => duplicar(e)}><Copy size={14} /></button>
                <button type="button" class="icone" class:lig={e.compartilhada} aria-pressed={e.compartilhada} aria-label="Compartilhar {e.nome} com a campanha" title="Compartilhar com a campanha" onclick={() => alternarCompartilhar(e)}><Share2 size={14} /></button>
                <button type="button" class="icone perigo" aria-label="Excluir {e.nome}" title="Excluir" onclick={() => excluir(e)}><Trash2 size={14} /></button>
              </div>
            </li>
          {/each}
          {:else}
            <li class="vazio">{lista.length ? 'Nada encontrado.' : 'Sua biblioteca de homebrew está vazia. Crie o primeiro com "Novo".'}</li>
          {/each}
        </ul>
      {:else}
        <form class="form" onsubmit={(ev) => { ev.preventDefault(); salvarEVoltar(); }}>
          <CamposHb e={ed} />
          {#if erros.length}<ul class="erros" role="alert">{#each erros as x}<li>{x}</li>{/each}</ul>{/if}
          <footer>
            <button type="button" onclick={() => (ed = null)}>Cancelar</button>
            <button type="submit">Salvar</button>
            {#if escolher}<button type="button" class="prim" onclick={salvarEUsar}>Salvar e usar</button>{/if}
          </footer>
        </form>
      {/if}
    </div>
  </div>
{/if}

<style>
  .fundo { position: fixed; inset: 0; z-index: 99990; display: grid; place-items: center; background: rgba(0, 0, 0, 0.5); }
  .caixa { width: min(760px, calc(100vw - 24px)); max-height: calc(100vh - 24px); display: flex; flex-direction: column; gap: 10px; padding: 16px 18px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel); color: var(--texto); box-shadow: var(--elev-3); outline: none; overflow: auto; font-family: var(--sans); font-size: 13px; }
  header { display: flex; justify-content: space-between; align-items: center; }
  h2 { margin: 0; font-family: var(--serif); font-weight: 400; font-size: 20px; }
  button, select, input, textarea { font: inherit; color: var(--texto); }
  button { padding: 6px 12px; border-radius: var(--raio); border: 1px solid var(--borda); background: none; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; }
  button:hover:not(:disabled) { background: var(--hover); }
  button:disabled { opacity: 0.5; cursor: default; }
  button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible { outline: 2px solid var(--sage); outline-offset: 1px; }
  .prim { background: var(--sage); border-color: var(--sage); color: var(--sobre-sage); font-weight: 600; }
  .prim:hover:not(:disabled) { background: var(--sage); filter: brightness(1.08); }
  .icone { padding: 5px; border-color: transparent; }
  .icone.lig { color: var(--sage); }
  .icone.perigo:hover { color: var(--erro); }
  input[type='search'], select, textarea { background: var(--campo); border: 1px solid var(--borda); border-radius: var(--raio-p); padding: 6px 8px; min-width: 0; }
  textarea { width: 100%; resize: vertical; box-sizing: border-box; }
  .barra { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
  .busca { display: flex; align-items: center; gap: 6px; flex: 1; min-width: 180px; color: var(--muted); }
  .busca input { flex: 1; }
  .chips { display: flex; gap: 6px; flex-wrap: wrap; }
  .chip { border-radius: var(--raio-pilula); padding: 4px 10px; font-size: 12px; }
  .chip.on { background: var(--sel); border-color: var(--sage); color: var(--sage); }
  .acoes { display: flex; gap: 8px; flex-wrap: wrap; }
  .importar { display: grid; gap: 6px; justify-items: end; }
  .aviso { margin: 0; color: var(--sage); font-size: 12.5px; }
  .lista { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; overflow: auto; min-height: 120px; }
  .linha { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 8px 10px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel-2); }
  .txt { display: grid; gap: 2px; min-width: 0; overflow-wrap: anywhere; }
  .txt small { color: var(--muted); }
  .bt { display: flex; gap: 2px; align-items: center; flex-shrink: 0; }
  .tag { margin-left: 6px; font-style: normal; font-size: 11px; padding: 1px 7px; border-radius: var(--raio-pilula); background: var(--chip); color: var(--texto-2); }
  .st-aprovado { color: var(--ok); } .st-recusado { color: var(--ruim); } .st-pendente { color: var(--aviso); }
  .vazio { color: var(--muted); padding: 18px 4px; text-align: center; }
  .grupo h3 { margin: 6px 0 0; font-size: 12px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); }
  .chip .n { color: var(--muted); font-size: 11px; font-variant-numeric: tabular-nums; }
  .sobre { margin: 0; color: var(--muted); }
  /* tela do menu lateral: mesma biblioteca, ocupando a área de conteúdo */
  .hb-pagina .caixa { width: 100%; max-width: 900px; max-height: none; margin: 0 auto; padding: 0; border: 0; background: none; box-shadow: none; overflow: visible; font-size: 13.5px; }
  .hb-pagina h2 { font-size: 24px; }
  .hb-pagina .lista, .hb-pagina .form { overflow: visible; }
  .form { display: grid; gap: 10px; overflow: auto; }
  .grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 10px; }
  .campo { display: grid; gap: 4px; align-content: start; border: 0; padding: 0; margin: 0; min-width: 0; }
  .larga { grid-column: 1 / -1; }
  .linha-c { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .reg { margin-bottom: 4px; }
  .cresce { flex: 1; min-width: 160px; }
  .mini { display: inline-flex; align-items: center; gap: 4px; color: var(--texto-2); font-size: 12px; }
  .mini-bt { justify-self: start; font-size: 12px; padding: 3px 9px; }
  .chk { display: inline-flex; align-items: center; gap: 5px; }
  .erros { margin: 0; padding: 8px 10px 8px 26px; border: 1px solid var(--erro); border-radius: var(--raio); color: var(--erro); font-size: 12.5px; }
  footer { display: flex; justify-content: flex-end; gap: 8px; }
</style>
