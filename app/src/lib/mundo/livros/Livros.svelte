<script lang="ts">
  // Os textos de um mundo: a lista de livros e, dentro de um, os capítulos, o editor e o painel dos nomes.
  import { tick, untrack } from 'svelte';
  import { ArrowLeft, Copy, Download, FileText, GripVertical, Maximize2, Minimize2, PanelRight, Plus, Trash2 } from 'lucide-svelte';
  import { gravador } from '../disco';
  import { LIMITES_LIVRO, arrumarPaginas, capitulosVivos, exportarLivro, novoCapitulo, novoLivro, paginasDe, palavrasNasLinhas, type Capitulo, type Livro } from '../livro';
  import { agoraIso } from '../modelo';
  import Documento from '../pagina/Documento.svelte';
  import type { Folha } from '../pagina/folha';
  import Miniatura from '../pagina/Miniatura.svelte';
  import Modelos from '../pagina/Modelos.svelte';
  import { caminhos } from '../mundos';
  import type { Oficina } from '../oficina.svelte';
  import Editor from './Editor.svelte';
  import BuscarDaBiblioteca from '../BuscarDaBiblioteca.svelte';
  import { paraTexto } from '../coisas';
  import Lateral from './Lateral.svelte';
  import Titulo from './Titulo.svelte';
  import type { FormaTitulo } from './titulo';

  let { oficina, aberto, onabrir, onaviso, onabrirentrada }: {
    oficina: Oficina;
    aberto: { livro: string; capitulo: string | null } | null;
    onabrir: (livro: string | null, capitulo?: string | null) => void;
    onaviso: (texto: string, desfaz?: boolean) => void;
    onabrirentrada: (id: string) => void;
  } = $props();

  const livro = $derived(oficina.livros.find((l) => l.id === aberto?.livro) ?? null);
  const capitulos = $derived(livro ? capitulosVivos(livro) : []);
  const capitulo = $derived(capitulos.find((c) => c.id === aberto?.capitulo) ?? capitulos[0] ?? null);
  const letradas = $derived(oficina.linguas.filter((l) => Object.keys(l.letras).length));
  const quebrado = $derived(!!capitulo && oficina.naoAbriu(caminhos.texto(oficina.id, capitulo.id)));

  const NENHUM: never[] = [];
  let buscando = $state(false);
  let editor = $state<ReturnType<typeof Editor>>();
  let linhas = $state.raw<string[]>([]);
  let foco = $state(false);
  // numa janela pequena o texto fica com o espaço; o botão mostra o painel
  let painel = $state(innerWidth >= 1100);
  let menu = $state(false);
  let completa = $state(false);

  // ---------- contagem ----------
  const contadas = new Map<string, { texto: string; n: number }>();
  function palavrasDe(id: string): number {
    const texto = oficina.textos.get(id)?.texto ?? '';
    let c = contadas.get(id);
    if (!c || c.texto !== texto) contadas.set(id, (c = { texto, n: palavrasNasLinhas(texto.split('\n')) }));
    return c.n;
  }
  const doLivro = (l: Livro) => capitulosVivos(l).reduce((s, c) => s + palavrasDe(c.id), 0);
  /** o capítulo aberto conta pelo que está na tela; o resto, pelo gravado */
  const noCapitulo = $derived(palavrasNasLinhas(linhas));
  const total = $derived(livro ? capitulos.reduce((s, c) => s + (c.id === capitulo?.id ? noCapitulo : palavrasDe(c.id)), 0) : 0);
  const n = (v: number) => `${v.toLocaleString('pt-BR')} ${v === 1 ? 'palavra' : 'palavras'}`;

  // ---------- livros ----------
  async function abrirEFocar(l: string, c: string) {
    onabrir(l, c);
    await tick();
    await tick();
    editor?.focar();
  }
  function criarLivro() {
    const l = novoLivro(`Livro ${oficina.livros.length + 1}`);
    oficina.fazer({ livros: [l] });
    void abrirEFocar(l.id, l.capitulos[0].id);
  }
  // ---------- documentos (um livro em que cada capítulo é uma página) ----------
  let modelos = $state(false);
  const livros = $derived(oficina.livros.filter((l) => !l.folha));
  const documentos = $derived(oficina.livros.filter((l): l is Livro & { folha: Folha } => !!l.folha));
  const textoDo = (l: Livro) => oficina.textos.get(capitulosVivos(l)[0]?.id ?? '')?.texto ?? '';
  function criarDocumento(titulo: string, paginas: { folha: Folha; texto: string }[]) {
    const nomes = new Set(documentos.map((d) => d.titulo));
    let nome = titulo;
    for (let i = 2; nomes.has(nome); i++) nome = `${titulo} ${i}`;
    const l = arrumarPaginas({ ...novoLivro(nome), folha: paginas[0].folha, capitulos: paginas.map((p, i) => ({ ...novoCapitulo(paginas.length > 1 ? `Página ${i + 1}` : 'Texto'), folha: p.folha })) });
    oficina.fazer({ livros: [l] });
    for (const [i, p] of paginas.entries()) oficina.guardarTexto(l.capitulos[i].id, p.texto);
    modelos = false;
    onabrir(l.id);
  }
  const duplicar = (l: Livro & { folha: Folha }) => criarDocumento(l.titulo, paginasDe(l).map(({ c, folha }) => ({ folha, texto: oficina.textos.get(c.id)?.texto ?? '' })));
  const mudarLivro = (l: Livro, chave?: string) => oficina.fazer({ livros: [{ ...l, editadoEm: agoraIso() }] }, chave && `${chave}:${l.id}`);
  function excluirLivro(l: Livro) {
    mudarLivro({ ...l, apagadoEm: agoraIso() });
    onabrir(null);
    onaviso(`${l.folha ? 'O documento' : 'O livro'} “${l.titulo}” foi para a lixeira.`);
  }

  // ---------- capítulos ----------
  function novo() {
    if (!livro || livro.capitulos.length >= LIMITES_LIVRO.capitulos) return;
    const c = novoCapitulo(`Capítulo ${capitulos.length + 1}`);
    mudarLivro({ ...livro, capitulos: [...livro.capitulos, c] });
    void abrirEFocar(livro.id, c.id);
  }
  const trocar = (c: Capitulo, parte: Partial<Capitulo>, chave?: string) => livro && mudarLivro({ ...livro, capitulos: livro.capitulos.map((x) => (x.id === c.id ? { ...x, ...parte } : x)) }, chave);
  function mudarForma(c: Capitulo, f: FormaTitulo, soAqui: boolean) {
    if (!livro) return;
    const { forma: _, ...sem } = c;
    mudarLivro({ ...livro, ...(soAqui ? {} : { titulos: f }), capitulos: livro.capitulos.map((x) => (x.id === c.id ? (soAqui ? { ...c, forma: f } : sem) : x)) }, 'forma');
  }
  function excluirCapitulo(c: Capitulo) {
    if (!livro) return;
    editor?.salvar();
    trocar(c, { apagadoEm: agoraIso() });
    onaviso(`“${c.titulo || 'Capítulo'}” foi para a lixeira.`);
  }
  /** a ordem nova, gravada de uma vez; os da lixeira ficam no fim */
  function ordenar(ids: string[]) {
    if (!livro || ids.join() === capitulos.map((c) => c.id).join()) return;
    const por = new Map(livro.capitulos.map((c) => [c.id, c]));
    mudarLivro({ ...livro, capitulos: [...ids.map((i) => por.get(i)!), ...livro.capitulos.filter((c) => c.apagadoEm)] });
  }
  function mover(c: Capitulo, d: number) {
    const ids = capitulos.map((x) => x.id);
    const i = ids.indexOf(c.id);
    if (i + d < 0 || i + d >= ids.length) return;
    ids.splice(i, 1);
    ids.splice(i + d, 0, c.id);
    ordenar(ids);
  }

  // arrastar: a lista mostra a ordem nova enquanto se move; grava ao soltar
  let lista = $state<HTMLOListElement>();
  let levando = $state<{ id: string; ordem: string[] } | null>(null);
  const naTela = $derived(levando ? levando.ordem.flatMap((i) => capitulos.find((c) => c.id === i) ?? []) : capitulos);
  function pegar(ev: PointerEvent, id: string) {
    if (ev.button !== 0) return;
    ev.preventDefault();
    levando = { id, ordem: capitulos.map((c) => c.id) };
    try { lista!.setPointerCapture(ev.pointerId); } catch { /* ponteiro sintético */ }
  }
  function arrastar(ev: PointerEvent) {
    if (!levando || !lista) return;
    const i = [...lista.children].findIndex((li) => {
      const r = li.getBoundingClientRect();
      return ev.clientY >= r.top && ev.clientY <= r.bottom;
    });
    if (i < 0 || levando.ordem[i] === levando.id) return;
    const ordem = levando.ordem.filter((x) => x !== levando!.id);
    ordem.splice(i, 0, levando.id);
    levando = { id: levando.id, ordem };
  }
  function soltar() {
    if (!levando) return;
    const ordem = levando.ordem;
    levando = null;
    ordenar(ordem);
  }

  // ---------- exportar ----------
  async function exportar(formato: 'md' | 'txt') {
    menu = false;
    const l = livro;
    if (!l) return;
    await gravador.descarregar();
    const texto = exportarLivro(l.titulo, capitulosVivos(l).map((c) => ({ titulo: (c.forma ?? l.titulos)?.fora ? '' : c.titulo, texto: oficina.textos.get(c.id)?.texto ?? '' })), formato, completa);
    const url = URL.createObjectURL(new Blob([texto], { type: formato === 'md' ? 'text/markdown' : 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${l.titulo.replace(/[<>:"/\\|?*]/g, ' ').trim() || 'livro'}${completa ? ' (completo)' : ''}.${formato}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    onaviso(completa ? 'Cópia completa, com o que é só do mestre, na pasta de downloads.' : 'Exportado para a pasta de downloads, sem o que é só do mestre.', false);
  }

  // trocar de capítulo começa a contagem e o painel do zero
  $effect(() => {
    void capitulo?.id;
    untrack(() => {
      const t = capitulo ? (oficina.textos.get(capitulo.id)?.texto ?? '') : '';
      linhas = t ? t.split('\n') : [];
    });
  });
  $effect(() => {
    if (!livro) foco = false;
  });
  function tecla(ev: KeyboardEvent) {
    if (livro?.folha) return;
    if (ev.key !== 'Escape' || ev.defaultPrevented || document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
    if (menu) menu = false;
    else if (foco) foco = false;
  }
</script>

<svelte:window onkeydown={tecla} onpointerdown={(ev) => { if (menu && !(ev.target as Element).closest?.('.exporta')) menu = false; }} />

{#snippet conta()}<span class="conta" aria-label="Palavras no capítulo">{n(noCapitulo)}</span>{/snippet}

{#if !livro}
  <div class="lista-livros">
    <header>
      <h2><FileText size={20} /> Textos</h2>
      <p class="mu-vazio">Escreva as histórias do mundo em livros com capítulos, ou faça documentos numa folha só: cartas, cartazes, jornais, mapas.</p>
    </header>
    <p><button type="button" class="mu-b pri" onclick={criarLivro}><Plus size={14} /> Novo livro</button> <button type="button" class="mu-b" onclick={() => (modelos = true)}><Plus size={14} /> Novo documento</button></p>
    <ul>
      {#each livros as l (l.id)}
        <li>
          <button type="button" class="abrir" onclick={() => onabrir(l.id)}><FileText size={20} /><span><strong>{l.titulo}</strong><small>{capitulosVivos(l).length} {capitulosVivos(l).length === 1 ? 'capítulo' : 'capítulos'} · {n(doLivro(l))}</small></span></button>
          <button type="button" class="mu-b ico" aria-label={`Excluir ${l.titulo}`} title="Mandar para a lixeira" onclick={() => excluirLivro(l)}><Trash2 size={15} /></button>
        </li>
      {/each}
    </ul>
    {#if documentos.length}
      <h3>Documentos</h3>
      <div class="documentos">
        {#each documentos as l (l.id)}
          <div class="documento">
            <button type="button" class="abrir-doc" onclick={() => onabrir(l.id)}><Miniatura folha={l.folha} texto={textoDo(l)} paginas={capitulosVivos(l).length} estilos={oficina.meta.estilos ?? NENHUM} l={150} a={170} /><strong>{l.titulo}</strong></button>
            <span><button type="button" class="mu-b ico mini solto" aria-label={`Duplicar ${l.titulo}`} title="Duplicar" onclick={() => duplicar(l)}><Copy size={13} /></button><button type="button" class="mu-b ico mini solto" aria-label={`Excluir ${l.titulo}`} title="Mandar para a lixeira" onclick={() => excluirLivro(l)}><Trash2 size={13} /></button></span>
          </div>
        {/each}
      </div>
    {/if}
  </div>
{:else if livro.folha}
  {#key livro.id}<Documento {oficina} livro={livro as Livro & { folha: Folha }} pagina={aberto?.capitulo ?? null} onpagina={(id) => onabrir(livro.id, id)} onvoltar={() => onabrir(null)} onexcluir={() => excluirLivro(livro)} onduplicar={() => duplicar(livro as Livro & { folha: Folha })} {onaviso} {onabrirentrada} />{/key}
{:else}
  <div class="livro" class:foco class:sem-painel={!painel}>
    <header class="topo-livro">
      <button type="button" class="mu-b ico" aria-label="Voltar para os livros" title="Voltar para os livros" onclick={() => onabrir(null)}><ArrowLeft size={16} /></button>
      <input type="text" class="titulo-livro" maxlength={LIMITES_LIVRO.titulo} aria-label="Título do livro" value={livro.titulo}
        oninput={(e) => mudarLivro({ ...livro, titulo: e.currentTarget.value }, 'titulo')} onblur={(e) => { if (!e.currentTarget.value.trim()) mudarLivro({ ...livro, titulo: 'Sem título' }, 'titulo'); }} />
      <span class="folga"></span>
      {#if capitulo && !foco}{@render conta()}{/if}
      <div class="exporta">
        <button type="button" class="mu-b" aria-haspopup="menu" aria-expanded={menu} onclick={() => { menu = !menu; completa = false; }}><Download size={14} /> Exportar</button>
        {#if menu}
          <div class="menu" role="group" aria-label="Exportar o livro">
            <button type="button" class="mu-b" onclick={() => exportar('md')}>Markdown (.md)</button>
            <button type="button" class="mu-b" onclick={() => exportar('txt')}>Texto puro (.txt)</button>
            <label><input type="checkbox" bind:checked={completa} /> Cópia completa, com o que é só do mestre</label>
          </div>
        {/if}
      </div>
      <button type="button" class="mu-b ico" aria-label="Painel dos nomes" title={painel ? 'Esconder o painel dos nomes' : 'Mostrar o painel dos nomes'} aria-pressed={painel} onclick={() => (painel = !painel)}><PanelRight size={16} /></button>
      <button type="button" class="mu-b" onclick={() => (foco = true)}><Maximize2 size={14} /> Sem distração</button>
      <button type="button" class="mu-b ico" aria-label="Mandar o livro para a lixeira" title="Mandar o livro para a lixeira" onclick={() => excluirLivro(livro)}><Trash2 size={15} /></button>
    </header>

    <nav class="capitulos" aria-label="Capítulos">
      <ol bind:this={lista} onpointermove={arrastar} onpointerup={soltar} onpointercancel={soltar}>
        {#each naTela as c (c.id)}
          <li class:atual={c.id === capitulo?.id} class:levando={levando?.id === c.id}>
            <span class="pega" role="presentation" title="Arraste para mudar a ordem" onpointerdown={(e) => pegar(e, c.id)}><GripVertical size={13} /></span>
            <button type="button" class="cap" aria-current={c.id === capitulo?.id ? 'true' : undefined} title={`${c.titulo} (Alt+seta muda a ordem)`} onclick={() => onabrir(livro.id, c.id)}
              onkeydown={(e) => { if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); mover(c, e.key === 'ArrowUp' ? -1 : 1); } }}>
              <span>{c.titulo || 'Sem título'}</span><small>{(c.id === capitulo?.id ? noCapitulo : palavrasDe(c.id)).toLocaleString('pt-BR')}</small>
            </button>
            <button type="button" class="mu-b ico mini solto apaga" aria-label={`Excluir o capítulo ${c.titulo}`} title="Mandar para a lixeira" onclick={() => excluirCapitulo(c)}><Trash2 size={12} /></button>
          </li>
        {/each}
      </ol>
      <button type="button" class="mu-b mini" onclick={novo}><Plus size={12} /> Novo capítulo</button>
      <p class="mu-vazio" aria-label="Palavras no livro">{n(total)} no livro</p>
    </nav>

    <div class="escrever">
      {#if capitulo}
        {#snippet titulo()}
          <Titulo titulo={capitulo!.titulo} doLivro={livro!.titulos} propria={capitulo!.forma} linguas={letradas} onnome={(t) => trocar(capitulo!, { titulo: t }, `capitulo:${capitulo!.id}`)} onforma={(f, s) => mudarForma(capitulo!, f, s)} onentrar={() => editor?.focar()} />
        {/snippet}
        {#if foco}<div class="cantinho">{@render conta()}<button type="button" class="mu-b mini" onclick={() => (foco = false)}><Minimize2 size={12} /> Sair (Esc)</button></div>{/if}
        {#if quebrado}
          {@render titulo()}
          <p class="mu-erro" role="alert">O arquivo deste capítulo não abriu. Ele ficou como estava no disco, e nada é escrito por cima.</p>
        {:else}
          {#key capitulo.id}
            <Editor bind:this={editor} topo={titulo} capitulo={capitulo.id} texto={untrack(() => oficina.textos.get(capitulo.id)?.texto ?? '')} reconhecedor={oficina.reconhecedor} linguas={letradas} estilos={oficina.meta.estilos ?? NENHUM} onestilos={(e) => oficina.mudarMeta({ estilos: e }, 'estilos')} {onaviso}
              onsalvar={(id, t) => oficina.guardarTexto(id, t)} onlinhas={(l) => (linhas = l)} {onabrirentrada} onbiblioteca={() => (buscando = true)} />
          {/key}
        {/if}
      {:else}
        <div class="nada"><p class="mu-vazio">Este livro está sem capítulos.</p><button type="button" class="mu-b pri" onclick={novo}>Criar um capítulo</button></div>
      {/if}
    </div>

    {#if painel && capitulo}<Lateral {oficina} {linhas} {onabrirentrada} {onaviso} />{/if}
  </div>
{/if}

{#if modelos}<Modelos onescolher={(m) => criarDocumento(m.nome, [{ folha: m.folha, texto: m.texto }])} onfechar={() => (modelos = false)} />{/if}

{#if buscando}<BuscarDaBiblioteca {oficina} varios confirmar="Pôr no texto" onescolher={(l) => { buscando = false; const x = paraTexto(oficina, l); editor?.porDaBiblioteca(x.nomes, x.imagens); }} onfechar={() => (buscando = false)} />{/if}

<style>
  .lista-livros { height: 100%; overflow-y: auto; box-sizing: border-box; width: 100%; max-width: 760px; margin: 0 auto; padding: 22px 32px; display: flex; flex-direction: column; gap: 14px; }
  h2 { display: flex; align-items: center; gap: 10px; margin: 0; font-family: var(--serif); font-weight: 400; font-size: 22px; }
  .lista-livros p { margin: 4px 0 0; }
  .lista-livros ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  .lista-livros li { display: flex; align-items: center; gap: 8px; }
  .abrir { flex: 1; min-width: 0; display: flex; align-items: center; gap: 14px; padding: 10px 14px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); font: inherit; text-align: left; cursor: pointer; }
  .abrir:hover { background: var(--hover); }
  .abrir :global(svg) { flex: none; color: var(--sage); }
  .abrir span { display: flex; flex-direction: column; min-width: 0; overflow-wrap: anywhere; }
  h3 { margin: 10px 0 0; font-size: 14px; font-weight: 600; }
  .documentos { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 12px; }
  .documento { display: flex; flex-direction: column; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); }
  .documento > span { display: flex; justify-content: flex-end; padding: 0 4px 4px; }
  .abrir-doc { display: flex; flex-direction: column; align-items: center; gap: 8px; min-width: 0; padding: 12px 6px 4px; border: 0; background: none; color: var(--texto); font: inherit; font-size: 13px; cursor: pointer; }
  .abrir-doc strong { max-width: 100%; overflow-wrap: anywhere; }
  small { color: var(--muted); font-size: 12px; }

  .livro { display: grid; grid-template-columns: 190px minmax(0, 1fr) 232px; grid-template-rows: auto minmax(0, 1fr); height: 100%; min-height: 0; }
  .livro.sem-painel { grid-template-columns: 190px minmax(0, 1fr); }
  .topo-livro { grid-column: 1 / -1; display: flex; align-items: center; gap: 6px; padding: 8px 12px; border-bottom: 1px solid var(--borda); }
  .titulo-livro { width: min(280px, 100%); min-width: 0; font-family: var(--serif); font-size: 17px; }
  .folga { flex: 1; }
  .topo-livro [aria-pressed='true'] { color: var(--sage); }
  .exporta { position: relative; }
  .menu { position: absolute; z-index: 40; right: 0; top: calc(100% + 4px); width: 250px; padding: 8px; display: flex; flex-direction: column; gap: 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--menu); box-shadow: var(--elev-2), 0 8px 24px rgba(0, 0, 0, 0.3); font-size: 12.5px; }
  .menu label { display: flex; gap: 6px; align-items: flex-start; color: var(--muted); }
  .capitulos { display: flex; flex-direction: column; gap: 8px; min-height: 0; overflow-y: auto; padding: 8px; border-right: 1px solid var(--borda); background: var(--painel); }
  .capitulos ol { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
  .capitulos li { display: flex; align-items: center; gap: 2px; border: 1px solid transparent; border-radius: var(--raio-p); }
  .capitulos li.atual { background: var(--sel); }
  .capitulos li.levando { border-color: var(--sage); }
  .pega { display: flex; padding: 6px 1px; color: var(--muted); cursor: grab; touch-action: none; }
  .cap { flex: 1; min-width: 0; display: flex; align-items: baseline; gap: 6px; padding: 5px 4px; border: 0; background: none; color: var(--texto); font: inherit; font-size: 13px; text-align: left; cursor: pointer; }
  .cap span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .apaga { visibility: hidden; }
  li:hover .apaga, li:focus-within .apaga, li.atual .apaga { visibility: visible; }
  .capitulos p { margin: 0; font-size: 12px; }
  .escrever { display: flex; flex-direction: column; min-width: 0; min-height: 0; padding: 6px 16px 0; }
  .cantinho { display: flex; align-items: center; justify-content: flex-end; gap: 10px; }
  .conta { font-size: 12px; color: var(--muted); white-space: nowrap; }
  .nada { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 60px 20px; }

  .livro.foco { position: fixed; inset: 0; z-index: 90; grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); background: var(--bg); }
  .livro.foco .topo-livro, .livro.foco .capitulos, .livro.foco :global(.lateral) { display: none; }
  .livro.foco .escrever { width: min(760px, 100%); margin: 0 auto; box-sizing: border-box; padding-top: 14px; }
</style>
