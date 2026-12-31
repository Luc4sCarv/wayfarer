<script lang="ts">
  // Dentro de um mundo: a barra única de ferramentas, o começo, a Biblioteca, os murais e a lixeira.
  import { onDestroy, tick } from 'svelte';
  import { ArrowLeft, BookOpen, ChevronDown, Clock, Ellipsis, FileText, Home, Languages, LayoutDashboard, Map as IconeMapa, MapPin, Network, Redo2, Search, Trash2, Undo2, User, Waypoints, Workflow } from 'lucide-svelte';
  import { confirmar } from '../ui/confirmar';
  import Arvore from './Arvore.svelte';
  import Busca from './Busca.svelte';
  import { daChave, nomeDaCoisa, type Coisa } from './coisas';
  import FichaEntrada from './FichaEntrada.svelte';
  import EscolherCapa from './estante/EscolherCapa.svelte';
  import { livroDe as livroDoMundo } from './estante/capas';
  import Arvores from './familia/Arvores.svelte';
  import type { VistaArvore } from './familia/Genealogia.svelte';
  import Grafo from './Grafo.svelte';
  import IconeTipo from './IconeTipo.svelte';
  import MapasDoMundo from './MapasDoMundo.svelte';
  import Linguas from './linguas/Linguas.svelte';
  import Livros from './livros/Livros.svelte';
  import { arrumarPaginas, capitulosVivos } from './livro';
  import Murais from './Murais.svelte';
  import Prateleira from './Prateleira.svelte';
  import Tempo, { type QualTempo, type VistaTempo } from './tempo/Tempo.svelte';
  import Tipos from './Tipos.svelte';
  import { agoraIso, tipoPorId, type LivroDoMundo, type Mundo } from './modelo';
  import type { Resultado } from './nomes';
  import type { Oficina } from './oficina.svelte';

  type Nomeado = { id: string; nome: string };
  type Aba = 'inicio' | 'biblioteca' | 'grafo' | 'mapas' | 'mural' | 'textos' | 'fluxo' | 'linguas' | 'tempo' | 'genealogia' | 'lixeira';
  let { oficina, personagens, campanhas, erroSalvar, onvoltar, onexportar, onapagar, onabrirficha }: {
    oficina: Oficina;
    personagens: Nomeado[];
    campanhas: Nomeado[];
    erroSalvar: boolean;
    onvoltar: () => void;
    onexportar: (semMestre: boolean) => void;
    onapagar: () => void;
    onabrirficha?: (id: string) => void;
  } = $props();

  let aba = $state<Aba>('inicio');
  let entrada = $state<string | null>(null);
  /** a pasta pronta aberta na Biblioteca ('mapa', 'e:personagem'...) */
  let pasta = $state<string | null>(null);
  let mural = $state<string | null>(null);
  let mapa = $state<string | null>(null);
  let lingua = $state<string | null>(null);
  /** o livro aberto e o capítulo dele */
  let escrito = $state<{ livro: string; capitulo: string | null } | null>(null);
  /** marcador a mostrar ao abrir o mapa ("Ver no mapa") */
  let focoMapa = $state<string | null>(null);
  let buscando = $state(false);
  let tipos = $state(false);
  let menu = $state(false);
  let exportando = $state(false);
  let renomeando = $state<string | null>(null);
  let arvore = $state<ReturnType<typeof Arvore>>();

  const viva = $derived(entrada ? oficina.entradas.get(entrada) : undefined);
  const aberta = $derived(viva && !viva.apagadaEm ? viva : null);
  const nLixeira = $derived(oficina.apagadas.length + oficina.muraisApagados.length + oficina.mapasApagados.length + oficina.linguasApagadas.length + oficina.livrosApagados.length + oficina.capitulosApagados.length);
  const emUso = $derived(oficina.vivas.length > 0 || oficina.murais.length > 0 || oficina.mapas.length > 0 || oficina.linguas.length > 0 || oficina.livros.length > 0);
  const recentes = $derived([...oficina.vivas].sort((a, b) => b.editadaEm.localeCompare(a.editadaEm)).slice(0, 6));
  const ultimo = $derived.by(() => {
    const u = oficina.meta.ultimo;
    if (u?.tipo === 'entrada') {
      const e = oficina.entradas.get(u.id);
      if (e && !e.apagadaEm) return { ...u, nome: e.nome };
    } else if (u?.tipo === 'mural') {
      const m = oficina.murais.find((x) => x.id === u.id);
      if (m) return { ...u, nome: m.titulo };
    } else if (u?.tipo === 'mapa') {
      const m = oficina.mapas.find((x) => x.id === u.id);
      if (m) return { ...u, nome: m.nome };
    } else if (u?.tipo === 'lingua') {
      const m = oficina.linguas.find((x) => x.id === u.id);
      if (m) return { ...u, nome: m.nome };
    } else if (u?.tipo === 'tempo') {
      return { ...u, nome: u.id === 'calendario' ? 'Calendário' : 'Linha do tempo' };
    } else if (u?.tipo === 'genealogia') {
      return { ...u, nome: 'Árvore genealógica' };
    } else if (u?.tipo === 'capitulo') {
      const l = livroDe(u.id);
      if (l) return { ...u, nome: l.folha ? l.titulo : `${l.titulo}: ${capitulosVivos(l).find((c) => c.id === u.id)!.titulo}` };
    }
    return recentes[0] ? { tipo: 'entrada' as const, id: recentes[0].id, nome: recentes[0].nome } : oficina.murais[0] ? { tipo: 'mural' as const, id: oficina.murais[0].id, nome: oficina.murais[0].titulo } : null;
  });

  // ---------- navegar ----------
  function lembrar(u: NonNullable<Mundo['ultimo']>) {
    const atual = oficina.meta.ultimo;
    if (atual?.tipo !== u.tipo || atual.id !== u.id) oficina.anotar({ meta: { ...oficina.meta, ultimo: u } });
  }
  /** `id` de uma entrada, ou o que um texto e um marcador citam ("mapa:<id>") */
  function abrirEntrada(id: string | null) {
    if (id?.includes(':')) {
      const c = daChave(id);
      return nomeDaCoisa(oficina, c) === null ? avisar('Isso foi para a lixeira ou não existe mais.', false) : abrirCoisa(c);
    }
    aba = 'biblioteca';
    entrada = id;
    if (id) lembrar({ tipo: 'entrada', id });
  }
  function abrirMural(id: string | null) {
    // o fluxograma é um quadro como o mural, numa aba própria
    aba = id && oficina.estado.murais.get(id)?.fluxo ? 'fluxo' : 'mural';
    mural = id;
    if (id) lembrar({ tipo: 'mural', id });
  }
  function abrirMapa(id: string | null, marcador: string | null = null) {
    aba = 'mapas';
    mapa = id;
    focoMapa = marcador;
    if (id) lembrar({ tipo: 'mapa', id });
  }
  function abrirCoisa(c: Pick<Coisa, 'tipo' | 'id'>) {
    if (c.tipo === 'entrada') abrirEntrada(c.id);
    else if (c.tipo === 'mural' || c.tipo === 'fluxo') abrirMural(c.id);
    else if (c.tipo === 'mapa') abrirMapa(c.id);
    else if (c.tipo === 'lingua') abrirLingua(c.id);
    else if (c.tipo === 'texto' || c.tipo === 'documento') abrirTexto(c.id);
    else if (c.id === 'grafo') aba = 'grafo';
    else if (c.id === 'genealogia') abrirGenealogia();
    else abrirTempo(c.id as QualTempo);
  }
  /** "Criar" numa pasta pronta leva à aba que cria aquilo */
  function criarNaPasta(p: string) {
    if (p.startsWith('e:')) void arvore?.nova(null, p.slice(2) || undefined);
    else if (p === 'mapa') abrirMapa(null);
    else if (p === 'lingua') abrirLingua(null);
    else if (p === 'texto' || p === 'documento') abrirTexto(null);
    else irPara(p === 'fluxo' ? 'fluxo' : 'mural');
  }
  function escolher(r: Resultado) {
    buscando = false;
    if (r.tipo === 'entrada') abrirEntrada(r.id);
    else if (r.tipo === 'mural') abrirMural(r.id);
    else if (r.tipo === 'lingua') abrirLingua(r.id);
    else if (r.tipo === 'capitulo') abrirCapitulo(r.id);
    else abrirMapa(r.id);
  }
  function abrirLingua(id: string | null) {
    aba = 'linguas';
    lingua = id;
    if (id) lembrar({ tipo: 'lingua', id });
  }
  const livroDe = (capitulo: string) => oficina.livros.find((l) => l.capitulos.some((c) => c.id === capitulo && !c.apagadoEm));
  function abrirTexto(livro: string | null, capitulo: string | null = null) {
    aba = 'textos';
    const l = livro ? oficina.estado.livros.get(livro) : null;
    const c = capitulo ?? (l ? (capitulosVivos(l)[0]?.id ?? null) : null);
    escrito = livro ? { livro, capitulo: c } : null;
    if (c) lembrar({ tipo: 'capitulo', id: c });
  }
  function abrirCapitulo(id: string) {
    const l = livroDe(id);
    if (l) abrirTexto(l.id, id);
  }
  function abrirGenealogia(id?: string) {
    if (id) {
      oficina.vistaArvore = { foco: id, soPerto: false, recolhidos: [], camera: null, sel: id } satisfies VistaArvore;
      oficina.qualArvore = 'familia';
    }
    aba = 'genealogia';
    lembrar({ tipo: 'genealogia', id: 'todas' });
  }
  const continuar = (u: NonNullable<Mundo['ultimo']>) => (u.tipo === 'genealogia' ? abrirGenealogia() : u.tipo === 'tempo' ? abrirTempo(u.id === 'calendario' || u.id === 'linha' ? u.id : 'cartoes') : u.tipo === 'entrada' ? abrirEntrada(u.id) : u.tipo === 'mural' ? abrirMural(u.id) : u.tipo === 'lingua' ? abrirLingua(u.id) : u.tipo === 'capitulo' ? abrirCapitulo(u.id) : abrirMapa(u.id));
  function abrirTempo(vista?: QualTempo) {
    const v = oficina.vistaTempo as VistaTempo | null;
    if (vista) oficina.vistaTempo = { linha: v?.linha ?? null, mes: v?.mes ?? null, fotos: v?.fotos, qual: vista } satisfies VistaTempo;
    aba = 'tempo';
    lembrar({ tipo: 'tempo', id: vista ?? v?.qual ?? 'cartoes' });
  }
  async function comecar(tipo?: 'personagem' | 'lugar') {
    aba = 'biblioteca';
    await tick();
    await arvore?.nova(null, tipo);
  }
  /** o "Ver no grafo" de uma entrada */
  let focoGrafo = $state<string | null>(null);
  function verNoGrafo(id: string) {
    focoGrafo = id;
    aba = 'grafo';
  }

  // ---------- aviso com desfazer ----------
  let aviso = $state('');
  /** o aviso acompanha uma mudança que dá para desfazer? (senão o botão desfaria outra coisa) */
  let avisoDesfaz = $state(true);
  let tempo: ReturnType<typeof setTimeout> | undefined;
  function avisar(texto: string, desfaz = true) {
    aviso = texto;
    avisoDesfaz = desfaz;
    clearTimeout(tempo);
    tempo = setTimeout(() => (aviso = ''), 8000);
  }
  onDestroy(() => clearTimeout(tempo));

  // ---------- lixeira ----------
  function restaurar(id: string) {
    const e = oficina.entradas.get(id);
    if (!e) return;
    const { apagadaEm: _, ...volta } = e;
    oficina.fazer({ entradas: [{ ...volta, editadaEm: agoraIso() }] });
  }
  function restaurarLingua(id: string) {
    const l = oficina.estado.linguas.get(id);
    if (!l) return;
    const { apagadaEm: _, ...volta } = l;
    oficina.fazer({ linguas: [volta] });
  }
  function restaurarMapa(id: string) {
    const m = oficina.estado.mapas.get(id);
    if (!m) return;
    const { apagadoEm: _, ...volta } = m;
    oficina.fazer({ mapas: [volta] });
  }
  function restaurarMural(id: string) {
    const m = oficina.estado.murais.get(id);
    if (!m) return;
    const { apagadoEm: _, ...volta } = m;
    oficina.fazer({ murais: [volta] });
  }
  function restaurarLivro(id: string) {
    const l = oficina.estado.livros.get(id);
    if (!l) return;
    const { apagadoEm: _, ...volta } = l;
    oficina.fazer({ livros: [volta] });
  }
  function restaurarCapitulo(livro: string, id: string) {
    const l = oficina.estado.livros.get(livro);
    if (!l) return;
    oficina.fazer({ livros: [arrumarPaginas({ ...l, capitulos: l.capitulos.map((c) => (c.id === id ? (({ apagadoEm: _, ...volta }) => volta)(c) : c)) })] });
  }
  async function apagarDeVez(entradas: string[], murais: string[], oQue: string, mapas: string[] = [], linguas: string[] = [], livros: string[] = [], capitulos: { livro: string; id: string }[] = []) {
    if (await confirmar({ titulo: 'Apagar de vez', texto: `Apagar ${oQue} de vez? Não dá para desfazer.`, confirmar: 'Apagar de vez', perigo: true })) oficina.apagarDeVez(entradas, murais, mapas, linguas, livros, capitulos);
  }

  // ---------- mais opções ----------
  let capaDoLivro = $state<{ livro: LivroDoMundo; capa: string } | null>(null);
  function abrirCapa() {
    menu = false;
    capaDoLivro = { livro: livroDoMundo(oficina.meta), capa: oficina.meta.capa ?? '' };
  }
  function guardarCapa(ev: Event) {
    ev.preventDefault();
    if (!capaDoLivro) return;
    const { capa: _, ...meta } = oficina.meta;
    oficina.fazer({ meta: { ...meta, livro: capaDoLivro.livro, ...(capaDoLivro.capa ? { capa: capaDoLivro.capa } : {}) } });
    capaDoLivro = null;
  }
  function renomear(ev: Event) {
    ev.preventDefault();
    const n = renomeando?.trim();
    renomeando = null;
    if (n && n !== oficina.meta.nome) oficina.mudarMeta({ nome: n });
  }
  const foco = (el: HTMLInputElement) => {
    el.focus();
    el.select();
  };

  // ---------- teclado ----------
  const emCampo = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])');
  const noQuadro = $derived((aba === 'mural' || aba === 'fluxo') && !!mural && oficina.murais.some((x) => x.id === mural));
  /** num livro aberto, os botões de desfazer são os do texto */
  /** num documento, o Ctrl+Z é o da folha */
  const documento = $derived(aba === 'textos' && !!escrito && oficina.livros.some((l) => l.id === escrito!.livro && l.folha));
  const escrevendo = $derived(aba === 'textos' && !!escrito && oficina.livros.some((l) => l.id === escrito!.livro));
  const nFluxos = $derived(oficina.murais.filter((m) => m.fluxo).length);
  function tecla(ev: KeyboardEvent) {
    const k = ev.key.toLowerCase();
    const ctrl = ev.ctrlKey || ev.metaKey;
    const dialogo = !!document.querySelector('[role="dialog"], [role="alertdialog"]');
    if (ev.key === 'Escape' && (menu || outras)) { menu = false; outras = false; return; }
    if (ctrl && k === 'k') {
      ev.preventDefault();
      if (!dialogo) buscando = true;
      return;
    }
    // no quadro aberto, o desfazer é o dele
    if (!ctrl || dialogo || emCampo(ev.target) || noQuadro || documento) return;
    if (k === 'z' && !ev.shiftKey) { ev.preventDefault(); oficina.desfazer(); }
    else if (k === 'y' || k === 'z') { ev.preventDefault(); oficina.refazer(); }
  }
  // As principais ficam sempre à vista; as outras entram em "Mais" quando a barra é estreita (com janela larga, todas aparecem).
  const ABAS: { id: Aba; nome: string; icone: typeof Home; principal?: true }[] = [
    { id: 'inicio', nome: 'Começo', icone: Home },
    { id: 'biblioteca', nome: 'Biblioteca', icone: BookOpen, principal: true },
    { id: 'grafo', nome: 'Grafo', icone: Waypoints, principal: true },
    { id: 'mapas', nome: 'Mapas', icone: IconeMapa, principal: true },
    { id: 'mural', nome: 'Mural', icone: LayoutDashboard, principal: true },
    { id: 'textos', nome: 'Textos', icone: FileText, principal: true },
    { id: 'fluxo', nome: 'Fluxograma', icone: Workflow },
    { id: 'linguas', nome: 'Línguas', icone: Languages },
    { id: 'tempo', nome: 'Linha do tempo', icone: Clock },
    { id: 'genealogia', nome: 'Árvore', icone: Network },
  ];
  const EXTRAS = ABAS.filter((a) => !a.principal);
  /** a aba aberta, quando ela é das que ficam em "Mais" */
  const escondida = $derived(EXTRAS.find((a) => a.id === aba));
  let outras = $state(false);
  function irPara(id: Aba) {
    outras = false;
    if (id === 'mural' || id === 'fluxo') mural = null;
    if (id === 'mapas' && aba === 'mapas') mapa = null;
    if (id === 'linguas') lingua = null;
    if (id === 'textos' && aba === 'textos') escrito = null;
    if (id === 'tempo') return abrirTempo();
    if (id === 'genealogia') return abrirGenealogia();
    aba = id;
  }
</script>

<svelte:window onkeydown={tecla} onpointerdown={(ev) => { if (menu && !(ev.target as Element).closest?.('.mais')) menu = false; if (outras && !(ev.target as Element).closest?.('.outras')) outras = false; }} />

<div class="tela">
  <div class="cabeca-mundo">
  <div class="barra" role="toolbar" aria-label="Ferramentas do mundo" data-corpo=".tela > .corpo">
    <button type="button" class="mu-b ico" aria-label="Voltar para os mundos" title="Voltar para os mundos" onclick={onvoltar}><ArrowLeft size={16} /></button>
    <button type="button" class="nome" title={`Começo de ${oficina.meta.nome}`} onclick={() => irPara('inicio')}>{oficina.meta.nome}</button>
    {#each ABAS as a (a.id)}
      <button type="button" class="mu-b aba" class:extra={!a.principal} class:ativa={aba === a.id} title={a.nome} aria-label={a.nome} aria-current={aba === a.id ? 'page' : undefined} onclick={() => irPara(a.id)}><a.icone size={15} /> <span>{a.nome}</span></button>
    {/each}
    <div class="outras">
      <button type="button" class="mu-b" class:ativa={!!escondida} aria-label="Mais abas" aria-haspopup="menu" aria-expanded={outras} title={escondida ? `${escondida.nome} (mais abas)` : 'Mais abas'} onclick={() => (outras = !outras)}>
        {#if escondida}<escondida.icone size={15} /> <span>{escondida.nome}</span>{:else}<span>Mais</span>{/if}<ChevronDown size={13} />
      </button>
      {#if outras}
        <div class="menu" role="menu">
          {#each EXTRAS as a (a.id)}<button type="button" role="menuitem" aria-current={aba === a.id ? 'page' : undefined} onclick={() => irPara(a.id)}><a.icone size={15} /> {a.nome}</button>{/each}
        </div>
      {/if}
    </div>
    <span class="folga"></span>
    <button type="button" class="mu-b" title="Buscar no mundo (Ctrl+K)" onclick={() => (buscando = true)}><Search size={15} /> <span>Buscar</span> <kbd>Ctrl+K</kbd></button>
    <!-- com um mural ou um livro aberto, o desfazer é o de lá: dois botões iguais desfariam coisas diferentes -->
    {#if !noQuadro && !escrevendo}
      <button type="button" class="mu-b ico" aria-label="Desfazer" title="Desfazer (Ctrl+Z)" disabled={!oficina.passado.length} onclick={() => oficina.desfazer()}><Undo2 size={15} /></button>
      <button type="button" class="mu-b ico" aria-label="Refazer" title="Refazer (Ctrl+Y)" disabled={!oficina.futuro.length} onclick={() => oficina.refazer()}><Redo2 size={15} /></button>
    {/if}
    <button type="button" class="mu-b" class:ativa={aba === 'lixeira'} title="Lixeira do mundo" onclick={() => (aba = 'lixeira')}><Trash2 size={15} /> <span>Lixeira{nLixeira ? ` (${nLixeira})` : ''}</span></button>
    <div class="mais">
      <button type="button" class="mu-b ico" aria-label="Mais opções do mundo" title="Mais opções" aria-haspopup="menu" aria-expanded={menu} onclick={() => (menu = !menu)}><Ellipsis size={16} /></button>
      {#if menu}
        <div class="menu" role="menu">
          <button type="button" role="menuitem" onclick={() => { menu = false; renomeando = oficina.meta.nome; }}>Renomear o mundo</button>
          <button type="button" role="menuitem" onclick={abrirCapa}>Capa do livro</button>
          <button type="button" role="menuitem" onclick={() => { menu = false; tipos = true; }}>Tipos de entrada</button>
          <button type="button" role="menuitem" onclick={() => { menu = false; exportando = true; }}>Exportar o mundo</button>
          <button type="button" role="menuitem" class="perigo" onclick={() => { menu = false; onapagar(); }}>Apagar o mundo</button>
        </div>
      {/if}
    </div>
  </div>
  </div>

  <div class="corpo">
    {#if aba === 'inicio'}
      <div class="rolar">
        <div class="comeco">
          {#if oficina.naoAbriram.length}
            <div class="estragados" role="alert">
              <strong>{oficina.naoAbriram.length === 1 ? 'Um arquivo não abriu' : `${oficina.naoAbriram.length} arquivos não abriram`}</strong>
              <p>Ficaram como estavam, sem serem alterados. O resto do mundo funciona.</p>
              <ul>{#each oficina.naoAbriram as n (n.arquivo)}<li><code>{n.arquivo}</code>: não abriu ({n.motivo})</li>{/each}</ul>
            </div>
          {/if}
          {#if !emUso}
            <h2>Por onde começar?</h2>
            <p class="mu-vazio">Crie a primeira coisa do seu mundo. Dá para mudar tudo depois.</p>
            <div class="tres">
              <button type="button" onclick={() => comecar('personagem')}><User size={22} /><strong>Um personagem</strong><span>Um rei, uma taverneira, um vilão.</span></button>
              <button type="button" onclick={() => comecar('lugar')}><MapPin size={22} /><strong>Um lugar</strong><span>Uma cidade, um reino, uma masmorra.</span></button>
              <button type="button" onclick={() => abrirMural(null)}><LayoutDashboard size={22} /><strong>Um mural</strong><span>Um quadro para pensar solto.</span></button>
            </div>
          {:else}
            {#if ultimo}
              <button type="button" class="continuar" onclick={() => continuar(ultimo)}>
                <strong>Continuar</strong><span>{ultimo.nome}</span>
              </button>
            {/if}
            <p class="mu-vazio">{oficina.vivas.length} {oficina.vivas.length === 1 ? 'entrada' : 'entradas'}, {oficina.mapas.length} {oficina.mapas.length === 1 ? 'mapa' : 'mapas'}{oficina.linguas.length ? `, ${oficina.linguas.length} ${oficina.linguas.length === 1 ? 'língua' : 'línguas'}` : ''}{oficina.livros.length ? `, ${oficina.livros.length} ${oficina.livros.length === 1 ? 'livro' : 'livros'}` : ''}{nFluxos ? `, ${nFluxos} ${nFluxos === 1 ? 'fluxograma' : 'fluxogramas'}` : ''} e {oficina.murais.length - nFluxos} {oficina.murais.length - nFluxos === 1 ? 'mural' : 'murais'} neste mundo.</p>
            {#if recentes.length}
              <h3>Mexidas há pouco</h3>
              <ul class="recentes">
                {#each recentes as e (e.id)}<li><button type="button" class="mu-b" onclick={() => abrirEntrada(e.id)}><IconeTipo tipo={e.tipo} tamanho={13} /> {e.nome} <small>{tipoPorId(oficina.meta, e.tipo).nome}</small></button></li>{/each}
              </ul>
            {/if}
          {/if}
        </div>
      </div>
    {:else if aba === 'biblioteca'}
      <div class="bib">
        <div class="lado"><Arvore bind:this={arvore} {oficina} atual={entrada} pasta={aberta ? null : pasta} onpasta={(p) => { entrada = null; pasta = p; }} onabrircoisa={abrirCoisa} onabrir={abrirEntrada} onaviso={avisar} /></div>
        <div class="rolar">
          {#if aberta}
            {#key aberta.id}
              <FichaEntrada {oficina} id={aberta.id} {personagens} onabrir={abrirEntrada} onabrircoisa={abrirCoisa} onabrirmural={abrirMural} {onabrirficha} onnovotipo={() => (tipos = true)} onvernografo={verNoGrafo} onvernaarvore={abrirGenealogia} onvernomapa={abrirMapa} onabrircapitulo={abrirCapitulo}
                onexcluida={(n) => { entrada = null; avisar(`“${n}” foi para a lixeira.`); }} />
            {/key}
          {:else}
            <Prateleira {oficina} {pasta} onpasta={(p) => (pasta = p)} onabrir={abrirCoisa} oncriar={criarNaPasta} />
          {/if}
        </div>
      </div>
    {:else if aba === 'grafo'}
      <Grafo {oficina} foco={focoGrafo} onfocado={() => (focoGrafo = null)} onabrir={abrirEntrada} onaviso={avisar} oncriarentrada={() => comecar()} />
    {:else if aba === 'mapas'}
      <MapasDoMundo {oficina} aberto={mapa} foco={focoMapa} onfocado={() => (focoMapa = null)} onabrir={abrirMapa} onabrirentrada={abrirEntrada} onaviso={avisar} />
    {:else if aba === 'textos'}
      <Livros {oficina} aberto={escrito} onabrir={abrirTexto} onaviso={avisar} onabrirentrada={abrirEntrada} />
    {:else if aba === 'genealogia'}
      <Arvores {oficina} onabrirentrada={abrirEntrada} onaviso={avisar} />
    {:else if aba === 'tempo'}
      <Tempo {oficina} onabrirentrada={abrirEntrada} onabrircoisa={abrirCoisa} onaviso={avisar} onvista={(v) => lembrar({ tipo: 'tempo', id: v })} />
    {:else if aba === 'linguas'}
      <Linguas {oficina} aberta={lingua} onabrir={(id) => (id ? abrirLingua(id) : (lingua = null))} onaviso={avisar} />
    {:else if aba === 'mural' || aba === 'fluxo'}
      {#key aba}
        <Murais {oficina} fluxo={aba === 'fluxo'} {personagens} {campanhas} {erroSalvar} aberto={mural} onabrir={(id) => (id ? abrirMural(id) : (mural = null))} onaviso={avisar} onabrirentrada={abrirEntrada} onabrircoisa={abrirCoisa} />
      {/key}
    {:else}
      <div class="rolar">
        <div class="comeco">
          <h2>Lixeira</h2>
          {#if nLixeira}
            <p class="mu-vazio">Restaurar traz de volta com as ligações.</p>
            <ul class="lixo">
              {#each oficina.apagadas as e (e.id)}
                <li><IconeTipo tipo={e.tipo} tamanho={15} /><span>{e.nome}</span><small>{tipoPorId(oficina.meta, e.tipo).nome}</small>
                  <button type="button" class="mu-b mini" aria-label={`Restaurar ${e.nome}`} onclick={() => restaurar(e.id)}>Restaurar</button>
                  <button type="button" class="mu-b mini perigo" aria-label={`Apagar de vez ${e.nome}`} onclick={() => apagarDeVez([e.id], [], `“${e.nome}”`)}>Apagar de vez</button></li>
              {/each}
              {#each oficina.mapasApagados as m (m.id)}
                <li><IconeMapa size={15} /><span>{m.nome}</span><small>Mapa</small>
                  <button type="button" class="mu-b mini" aria-label={`Restaurar ${m.nome}`} onclick={() => restaurarMapa(m.id)}>Restaurar</button>
                  <button type="button" class="mu-b mini perigo" aria-label={`Apagar de vez ${m.nome}`} onclick={() => apagarDeVez([], [], `o mapa “${m.nome}”`, [m.id])}>Apagar de vez</button></li>
              {/each}
              {#each oficina.livrosApagados as l (l.id)}
                <li><FileText size={15} /><span>{l.titulo}</span><small>{l.folha ? 'Documento' : 'Livro'}</small>
                  <button type="button" class="mu-b mini" aria-label={`Restaurar ${l.titulo}`} onclick={() => restaurarLivro(l.id)}>Restaurar</button>
                  <button type="button" class="mu-b mini perigo" aria-label={`Apagar de vez ${l.titulo}`} onclick={() => apagarDeVez([], [], l.folha ? `o documento “${l.titulo}”` : `o livro “${l.titulo}” com os capítulos`, [], [], [l.id])}>Apagar de vez</button></li>
              {/each}
              {#each oficina.capitulosApagados as x (x.capitulo.id)}
                <li><FileText size={15} /><span>{x.capitulo.titulo || 'Sem título'}</span><small>{x.livro.folha ? "Página" : "Capítulo"} de {x.livro.titulo}</small>
                  <button type="button" class="mu-b mini" aria-label={`Restaurar ${x.capitulo.titulo}`} onclick={() => restaurarCapitulo(x.livro.id, x.capitulo.id)}>Restaurar</button>
                  <button type="button" class="mu-b mini perigo" aria-label={`Apagar de vez ${x.capitulo.titulo}`} onclick={() => apagarDeVez([], [], `${x.livro.folha ? "a página" : "o capítulo"} “${x.capitulo.titulo}”`, [], [], [], [{ livro: x.livro.id, id: x.capitulo.id }])}>Apagar de vez</button></li>
              {/each}
              {#each oficina.linguasApagadas as l (l.id)}
                <li><Languages size={15} /><span>{l.nome}</span><small>Língua</small>
                  <button type="button" class="mu-b mini" aria-label={`Restaurar ${l.nome}`} onclick={() => restaurarLingua(l.id)}>Restaurar</button>
                  <button type="button" class="mu-b mini perigo" aria-label={`Apagar de vez ${l.nome}`} onclick={() => apagarDeVez([], [], `a língua “${l.nome}”`, [], [l.id])}>Apagar de vez</button></li>
              {/each}
              {#each oficina.muraisApagados as m (m.id)}
                <li>{#if m.fluxo}<Workflow size={15} />{:else}<LayoutDashboard size={15} />{/if}<span>{m.titulo}</span><small>{m.fluxo ? 'Fluxograma' : 'Mural'}</small>
                  <button type="button" class="mu-b mini" aria-label={`Restaurar ${m.titulo}`} onclick={() => restaurarMural(m.id)}>Restaurar</button>
                  <button type="button" class="mu-b mini perigo" aria-label={`Apagar de vez ${m.titulo}`} onclick={() => apagarDeVez([], [m.id], `o ${m.fluxo ? 'fluxograma' : 'mural'} “${m.titulo}”`)}>Apagar de vez</button></li>
              {/each}
            </ul>
            <button type="button" class="mu-b perigo esvaziar" onclick={() => apagarDeVez(oficina.apagadas.map((e) => e.id), oficina.muraisApagados.map((m) => m.id), 'tudo o que está na lixeira', oficina.mapasApagados.map((m) => m.id), oficina.linguasApagadas.map((l) => l.id), oficina.livrosApagados.map((l) => l.id), oficina.capitulosApagados.map((x) => ({ livro: x.livro.id, id: x.capitulo.id })))}>Esvaziar a lixeira</button>
          {:else}
            <p class="mu-vazio">A lixeira está vazia.</p>
          {/if}
        </div>
      </div>
    {/if}

    {#if aviso}
      <div class="aviso" class:alto={noQuadro} role="status">{aviso} {#if avisoDesfaz}<button type="button" class="mu-b mini" onclick={() => { oficina.desfazer(); aviso = ''; }}>Desfazer</button>{/if}</div>
    {/if}
  </div>
</div>

{#if buscando}<Busca {oficina} onescolher={escolher} onfechar={() => (buscando = false)} />{/if}
{#if tipos}<Tipos {oficina} onfechar={() => (tipos = false)} />{/if}
{#if capaDoLivro}
  <div class="mu"><div class="mu-fundo" role="presentation">
    <div class="mu-modal largo" role="dialog" aria-modal="true" aria-label="Capa do livro" tabindex="-1" onkeydown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); capaDoLivro = null; } }}>
      <h2>Capa do livro</h2>
      <form onsubmit={guardarCapa}>
        <EscolherCapa nome={oficina.meta.nome} bind:livro={capaDoLivro.livro} bind:capa={capaDoLivro.capa} />
        <div class="mu-botoes"><button type="button" class="mu-b" onclick={() => (capaDoLivro = null)}>Cancelar</button><button type="submit" class="mu-b pri">Guardar a capa</button></div>
      </form>
    </div>
  </div></div>
{/if}
{#if renomeando !== null}
  <div class="mu-fundo" role="presentation">
    <div class="mu-modal" role="dialog" aria-modal="true" aria-label="Renomear o mundo">
    <form onsubmit={renomear}>
      <h2>Renomear o mundo</h2>
      <input type="text" maxlength="80" aria-label="Nome do mundo" bind:value={renomeando} use:foco onkeydown={(e) => { if (e.key === 'Escape') { e.preventDefault(); renomeando = null; } }} />
      <div class="mu-botoes"><button type="button" class="mu-b" onclick={() => (renomeando = null)}>Cancelar</button><button type="submit" class="mu-b pri">Salvar</button></div>
    </form>
    </div>
  </div>
{/if}
{#if exportando}
  <div class="mu-fundo" role="presentation">
    <div class="mu-modal" role="dialog" aria-modal="true" aria-label="Exportar o mundo" tabindex="-1" onkeydown={(e) => { if (e.key === 'Escape') { e.preventDefault(); exportando = false; } }}>
      <h2>Exportar o mundo</h2>
      <p>Vai num arquivo só, com as imagens. A lixeira não vai.</p>
      <p class="mu-rotulo">Sem o que é só do mestre: nomes que você escreveu à mão em textos públicos continuam lá.</p>
      <button type="button" class="mu-b pri" onclick={() => { exportando = false; onexportar(false); }}>Tudo (é a sua cópia)</button>
      <button type="button" class="mu-b" onclick={() => { exportando = false; onexportar(true); }}>Sem o que é só do mestre (para dar a um amigo)</button>
      <div class="mu-botoes"><button type="button" class="mu-b solto" onclick={() => (exportando = false)}>Cancelar</button></div>
    </div>
  </div>
{/if}

<style>
  form { display: flex; flex-direction: column; gap: 12px; }
  .tela { display: flex; flex-direction: column; height: 100%; min-height: 0; overflow-x: clip; } /* o conteúdo entra pelo lado ao trocar de aba */
  .barra { display: flex; align-items: center; gap: 6px; padding: 7px 12px; border-bottom: 1px solid var(--borda); background: var(--superf); min-width: 0; }
  .nome { flex: 0 1 auto; max-width: 180px; min-width: 40px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: var(--serif); font-weight: 600; font-size: 16px; margin-right: 6px; padding: 0; border: 0; background: none; cursor: pointer; color: var(--texto-forte); }
  .outras { position: relative; }
  .outras .menu { left: 0; right: auto; min-width: 190px; }
  .outras .menu button { display: flex; align-items: center; gap: 8px; }
  .outras .menu button[aria-current] { color: var(--sage); background: var(--sel); }
  .barra .extra { display: none; }
  /* janela larga: cabem as dez abas, e o "Mais" some */
  @container (min-width: 1500px) {
    .barra .extra { display: inline-flex; }
    .outras { display: none; }
  }
  .folga { flex: 1; }
  .barra :global(.mu-b) { flex: none; }
  .barra .aba { border-color: transparent; background: none; }
  .barra .ativa { background: var(--sel); color: var(--sage); }
  kbd { font: inherit; font-size: 10.5px; font-weight: 500; color: var(--muted); border: 1px solid var(--borda); border-radius: var(--raio-xs); padding: 0 4px; }
  .mais { position: relative; }
  .menu { position: absolute; z-index: 40; right: 0; top: calc(100% + 4px); min-width: 220px; padding: 4px; display: flex; flex-direction: column; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--menu); box-shadow: var(--elev-2), 0 8px 24px rgba(0, 0, 0, 0.3); }
  .menu button { padding: 8px 10px; border: 0; border-radius: var(--raio-xs); background: none; color: var(--texto); font: inherit; font-size: 13px; text-align: left; cursor: pointer; }
  .menu button:hover { background: var(--menu-hover); }
  .menu .perigo { color: var(--erro); }
  .corpo { position: relative; flex: 1; min-height: 0; }
  .rolar { height: 100%; overflow-y: auto; min-width: 0; }
  .bib { display: grid; grid-template-columns: minmax(200px, 270px) minmax(0, 1fr); height: 100%; }
  .lado { min-height: 0; border-right: 1px solid var(--borda); background: var(--painel); }

  .comeco { max-width: 760px; margin: 0 auto; padding: 28px 28px 40px; display: flex; flex-direction: column; gap: 14px; }
  h2 { margin: 0; font-family: var(--serif); font-weight: 400; font-size: 24px; }
  h3 { margin: 6px 0 0; font-family: var(--serif); font-weight: 500; font-size: 15px; }
  .comeco p { margin: 0; }
  .tres { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; }
  .tres button, .continuar { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; padding: 16px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); color: var(--texto); font: inherit; text-align: left; cursor: pointer; box-shadow: var(--elev-1); }
  .tres button:hover, .continuar:hover { background: var(--hover); border-color: var(--sage); }
  .tres :global(svg) { color: var(--sage); }
  .tres span { color: var(--muted); font-size: 12.5px; }
  .continuar strong { color: var(--sage); }
  .continuar span { font-family: var(--serif); font-size: 19px; overflow-wrap: anywhere; }
  .recentes { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
  .recentes small { color: var(--muted); font-weight: 400; }
  .estragados { border: 1px solid var(--erro); border-radius: var(--raio); padding: 12px; font-size: 13px; }
  .estragados ul { margin: 6px 0 0; padding-left: 18px; }
  .estragados code { overflow-wrap: anywhere; }
  .lixo { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
  .lixo li { display: flex; align-items: center; gap: 8px; padding: 6px 10px; border: 1px solid var(--borda); border-radius: var(--raio-p); }
  .lixo span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lixo small { color: var(--muted); }
  .esvaziar { align-self: flex-start; }
  .aviso { position: absolute; z-index: 30; left: 50%; bottom: 16px; transform: translateX(-50%); display: flex; align-items: center; gap: 12px; max-width: calc(100% - 32px); padding: 8px 14px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--menu); font-size: 13px; box-shadow: var(--elev-2), 0 8px 24px rgba(0, 0, 0, 0.3); }
  /* no quadro, a barra de criar fica embaixo */
  .aviso.alto { bottom: 76px; }

  /* a 1280 de largura a barra aperta um pouco: sai a dica do atalho (fica no title) */
  @container (max-width: 1100px) {
    .barra { gap: 3px; padding-inline: 8px; }
    .barra :global(.mu-b:not(.ico)) { padding-inline: 8px; gap: 5px; }
    kbd { display: none; }
  }
  /* janela estreita: os botões da barra ficam só com o ícone */
  @container (max-width: 940px) {
    .barra span:not(.folga), kbd { display: none; }
  }
  /* o container é só a barra: o resto (o modo sem distração) pode cobrir a janela inteira */
  .cabeca-mundo { flex: none; container-type: inline-size; position: relative; z-index: 35; }
</style>
