<script lang="ts">
  // O quadro de um diário (mapa mental), no jeito do Canvas do Obsidian: cartões num fundo de pontos, setas curvas,
  // barra de criar embaixo, controles à direita e ações da seleção por cima dela.
  // A vista anda separada dos diários: arrastar e dar zoom mexem só no transform e na grade; o diário a recebe
  // quando o gesto acaba. Um desenho por quadro da tela.
  import { onDestroy, onMount, tick, type Snippet } from 'svelte';
  import { AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignHorizontalDistributeCenter, AlignStartHorizontal, AlignStartVertical, AlignVerticalDistributeCenter, ArrowLeft, BookUser, ChevronDown, ChevronUp, CircleQuestionMark, Copy, Download, ExternalLink, FileText, Group, Image as IconeImagem, Library, Lightbulb, Link2, Link2Off, MapPin, Maximize, Minus, Network, Plus, Redo2, RotateCcw, Search, Settings, Spline, StickyNote, Trash2, Type, Undo2, User } from 'lucide-svelte';
  import IconeTipo from '../mundo/IconeTipo.svelte';
  import FormRelacao from '../mundo/FormRelacao.svelte';
  import { paraCanvas } from './canvas';
  import { TAMANHO_DA_FORMA, arrumar, encaixar } from './fluxo';
  import { quadroEmImagem, type ConteudoDoCartao } from './imagem';
  import type { MundoDoQuadro } from './mundoDoQuadro';
  import { conector, ladosDaDecisao } from './rota';
  import { urlBiblioteca } from '../arquivos';
  import { salvarItem } from '../biblioteca';
  import { escolherImagem } from '../seletorImagem';
  import { doSistema } from '../sistemaAtivo';
  import {
    CATEGORIAS, FORMAS, MAX_LADO, MAX_PASSOS, ZOOM_MAX, ZOOM_MIN, agrupar, alinhar, apagar, buscarNos, categorizar, centrarEm,
    comOConteudo, deslocarLivre, distribuir, duplicar, enquadrar, ligar, maximoDe, mover, nomeDaSaida, nomearLigacao, novoNo,
    paraMundo, primeiraVista, tamanho, trocarNo, zoomEm,
    type Alinhamento, type Categoria, type CoisaNoQuadro, type Diario, type Forma, type Lado, type NoDiario, type Quadro, type Vinculo, type Vista,
  } from './modelo';
  import GradePontos from './GradePontos.svelte';
  import { LADOS, fatorDaRoda, inclinacao, ladoOposto, lerRoda, lugarDaBarra, meioDoLado, nosNaArea, pousarPeloLado, seta, setaSolta, type Aparelho, type Seta } from './quadro';

  type Nomeado = { id: string; nome: string };
  type Tipo = 'biblioteca' | 'texto' | 'nota' | 'imagem' | 'grupo' | 'entrada' | Forma;
  type Ponto = { x: number; y: number };

  let { d, diarios, personagens, campanhas, erroSalvar, voltaPara, gravar, salvar, arrastando = $bindable(false), onvoltar, onabrirnota, criarDiario, mundo, previa, recemCriado = false }: {
    /** o pedacinho de um mapa, texto, língua... dentro do cartão (largura e altura em unidades do quadro) */
    previa?: Snippet<[CoisaNoQuadro, number, number]>;
    d: Diario;
    diarios: Diario[];
    personagens: Nomeado[];
    campanhas: Nomeado[];
    erroSalvar: boolean;
    /** título do diário de onde se veio por um cartão de nota ('' = a lista) */
    voltaPara: string;
    gravar: (id: string, parte: Partial<Diario>, conteudo?: boolean) => void;
    /** grava no disco já (a tela está saindo) */
    salvar: () => void;
    arrastando?: boolean;
    onvoltar: () => void;
    onabrirnota: (id: string) => void;
    criarDiario: (titulo: string) => string;
    /** entradas e relações do mundo em volta (cartões que são entradas) */
    mundo?: MundoDoQuadro;
    /** chegou pronto (modelo ou Canvas): abre já enquadrado */
    recemCriado?: boolean;
  } = $props();

  // o componente é recriado a cada diário: estes valores valem para a vida dele
  // svelte-ignore state_referenced_locally
  const meuId = d.id;
  /** fluxograma: o mesmo quadro, com formas, conectores que contornam e encaixe */
  // svelte-ignore state_referenced_locally
  const fluxo = !!d.fluxo;
  const oQue = fluxo ? 'fluxograma' : 'mural';
  // svelte-ignore state_referenced_locally
  let vista = $state.raw<Vista>(d.vista);
  /** a vista que o diário já tem (para não gravar o que não mudou) */
  // svelte-ignore state_referenced_locally
  let vistaGuardada = d.vista;

  const porId = $derived(new Map(d.nos.map((n) => [n.id, n])));
  /** os grupos primeiro: ficam atrás de todos */
  const ordenados = $derived([...d.nos.filter((n) => n.tipo === 'grupo'), ...d.nos.filter((n) => n.tipo !== 'grupo')]);
  const semGrupos = () => d.nos.filter((n) => n.tipo !== 'grupo');
  const cartaoDe = (n: NoDiario) => (n.entrada ? (mundo?.entrada(n.entrada) ?? null) : null);
  /** o cartão que é a própria entrada (a forma do fluxo só aponta para uma) */
  const ehEntrada = (n: NoDiario) => !!n.entrada && !n.forma;
  const relacaoEntre = (a: NoDiario, b: NoDiario) => (mundo && ehEntrada(a) && ehEntrada(b) && a.entrada !== b.entrada ? mundo.relacoes(a.entrada!, b.entrada!).join(' · ') : '');

  // ---------- setas ----------
  interface SetaDoQuadro extends Seta {
    id: string;
    nome: string;
    /** veio das relações da Biblioteca */
    relacao: boolean;
    /** está gravada no quadro (dá para escolher, nomear e apagar) */
    guardada: boolean;
  }
  const par = (a: string, b: string) => (a < b ? `${a} ${b}` : `${b} ${a}`);
  const setas = $derived.by(() => {
    const r: SetaDoQuadro[] = [];
    const formas = fluxo ? semGrupos() : [];
    const geo = (a: NoDiario, b: NoDiario, la?: Lado, lb?: Lado) => (fluxo ? conector(a, b, formas.filter((n) => n !== a && n !== b), la, lb) : seta(a, b, la, lb));
    const feitas = new Set<string>();
    // as saídas de cada decisão por lados diferentes (quando ninguém escolheu o lado)
    const lados = new Map<string, [Lado, Lado]>();
    if (fluxo) for (const dec of formas) {
      if (dec.forma !== 'decisao') continue;
      const saidas = d.ligacoes.filter((l) => l.a === dec.id && !l.la && !l.lb && porId.has(l.b));
      ladosDaDecisao(dec, saidas.map((l) => porId.get(l.b)!)).forEach((par, k) => lados.set(saidas[k].id, par));
    }
    for (const l of d.ligacoes) {
      const a = porId.get(l.a);
      const b = porId.get(l.b);
      if (!a || !b) continue;
      feitas.add(par(a.id, b.id));
      const rel = l.nome ? '' : relacaoEntre(a, b);
      const [la, lb] = lados.get(l.id) ?? [l.la, l.lb];
      r.push({ ...geo(a, b, la, lb), id: l.id, nome: l.nome ?? rel, relacao: !!rel, guardada: true });
    }
    // relação da Biblioteca entre dois cartões que ninguém ligou: a seta aparece sozinha (um cartão por entrada)
    if (mundo && !fluxo) {
      const um = new Map<string, NoDiario>();
      for (const n of d.nos) if (ehEntrada(n) && !um.has(n.entrada!)) um.set(n.entrada!, n);
      const l = [...um.values()];
      for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
        const rel = relacaoEntre(l[i], l[j]);
        if (rel && !feitas.has(par(l[i].id, l[j].id))) r.push({ ...geo(l[i], l[j]), id: `rel:${l[i].id}:${l[j].id}`, nome: rel, relacao: true, guardada: false });
      }
    }
    return r;
  });
  let selecao = $state.raw<ReadonlySet<string>>(new Set<string>());
  let editando = $state<string | null>(null);
  let passado = $state.raw<Quadro[]>([]);
  let futuro = $state.raw<Quadro[]>([]);
  let erro = $state('');
  let areaEl = $state<HTMLDivElement>();
  let quadroEl = $state<HTMLDivElement>();
  let larguraArea = $state(0);
  let alturaArea = $state(0);
  let larguraAcoes = $state(0);
  /** há gesto de arrasto ou zoom em curso (a camada do quadro vira uma imagem até acabar) */
  let movendo = $state(false);
  let espaco = $state(false);
  /** o cartão sob o mouse: só ele ganha as alças */
  let sobre = $state<string | null>(null);
  let linha = $state.raw<{ de: string; lado: Lado; x: number; y: number } | null>(null);
  /** retângulo da seleção por área, em pixels do quadro */
  let areaSel = $state.raw<{ x: number; y: number; w: number; h: number } | null>(null);

  const ICONE: Record<Categoria, typeof User> = { pessoa: User, lugar: MapPin, pista: Lightbulb };
  const nomeCat = (c: Categoria) => CATEGORIAS.find((x) => x.id === c)!.nome;

  // ---------- opções do quadro (deste computador) ----------
  const CHAVE_OPCOES = doSistema('wayfarer-diario-opcoes-v1');
  interface Opcoes { pontos: boolean; roda: 'aproxima' | 'rola'; fundo: 'seleciona' | 'move' }
  function lerOpcoes(): Opcoes {
    let o: Partial<Opcoes> = {};
    try { o = JSON.parse(localStorage.getItem(CHAVE_OPCOES) ?? '{}') ?? {}; } catch { /* estragado: valem os padrões */ }
    return { pontos: o.pontos !== false, roda: o.roda === 'rola' ? 'rola' : 'aproxima', fundo: o.fundo === 'move' ? 'move' : 'seleciona' };
  }
  let opcoes = $state(lerOpcoes());
  $effect(() => {
    const texto = JSON.stringify(opcoes);
    try { localStorage.setItem(CHAVE_OPCOES, texto); } catch { /* sem espaço: só não lembra */ }
  });

  // ---------- vista ----------
  const nitido = (v: number) => Math.round(v * (window.devicePixelRatio || 1)) / (window.devicePixelRatio || 1);
  /** Entrega a vista ao diário; verdadeiro se havia o que entregar. */
  function confirmarVista(): boolean {
    if (vistaGuardada.x === vista.x && vistaGuardada.y === vista.y && vistaGuardada.z === vista.z) return false;
    vistaGuardada = vista;
    gravar(meuId, { vista }, false);
    return true;
  }
  function mudarVista(v: Vista) {
    pararZoom();
    vista = v;
    confirmarVista();
  }
  const medida = () => quadroEl!.getBoundingClientRect();
  const noQuadro = (x: number, y: number): Ponto => { const r = medida(); return paraMundo(vista, x - r.left, y - r.top); };
  const centroVisivel = () => paraMundo(vista, medida().width / 2, medida().height / 2);

  // ---------- busca ----------
  let busca = $state('');
  let vez = $state(0);
  const achados = $derived(buscarNos(d.nos.map((n) => (ehEntrada(n) ? { ...n, texto: cartaoDe(n)?.nome ?? n.texto } : n)), busca));
  const achadoIds = $derived(new Set(achados.map((n) => n.id)));
  const atual = $derived(achados.length ? achados[vez % achados.length] : null);
  /** o primeiro Enter vai ao primeiro achado; os seguintes andam */
  let buscou = false;
  function irAte(i: number) {
    if (!achados.length) return;
    vez = (i + achados.length) % achados.length;
    buscou = true;
    const { width, height } = medida();
    mudarVista(centrarEm(vista, achados[vez], width, height));
  }
  function teclaBusca(ev: KeyboardEvent) {
    if (ev.key === 'Enter') { ev.preventDefault(); irAte(ev.shiftKey ? vez - 1 : vez + (buscou ? 1 : 0)); }
    else if (ev.key === 'Escape') { ev.preventDefault(); busca = ''; quadroEl?.focus({ preventScroll: true }); }
  }

  // ---------- diário ----------
  const paraVinculo = (v: string): Vinculo => {
    const i = v.indexOf(':');
    return i < 0 ? { tipo: 'solto' } : { tipo: v.slice(0, i) as 'personagem' | 'campanha', id: v.slice(i + 1) };
  };
  const deVinculo = (v: Vinculo) => (v.tipo === 'solto' ? 'solto' : `${v.tipo}:${v.id}`);
  const faltaNaLista = $derived(d.vinculo.tipo !== 'solto' && !(d.vinculo.tipo === 'personagem' ? personagens : campanhas).some((x) => x.id === (d.vinculo as { id: string }).id));

  // ---------- mudanças e desfazer ----------
  const quadroAtual = (): Quadro => ({ nos: d.nos, ligacoes: d.ligacoes });
  function lembrar(antes: Quadro) {
    passado = [...passado.slice(-(MAX_PASSOS - 1)), antes];
    futuro = [];
  }
  function fazer(q: Quadro) {
    if (q.nos === d.nos && q.ligacoes === d.ligacoes) return;
    lembrar(quadroAtual());
    gravar(meuId, q);
  }
  function desfazer() {
    sairDaEdicao();
    const q = passado.at(-1);
    if (!q) return;
    futuro = [...futuro, quadroAtual()];
    passado = passado.slice(0, -1);
    gravar(meuId, q);
    selecao = new Set();
  }
  function refazer() {
    sairDaEdicao();
    const q = futuro.at(-1);
    if (!q) return;
    passado = [...passado, quadroAtual()];
    futuro = futuro.slice(0, -1);
    gravar(meuId, q);
    selecao = new Set();
  }

  // ---------- cartões ----------
  /** Põe o cartão no quadro. `exato` = no ponto que a pessoa escolheu (sem isso, procura um lugar livre). */
  function inserir(no: NoDiario, editar: boolean, exato = false): string {
    const n = exato ? no : deslocarLivre(semGrupos(), no);
    fazer({ nos: [...d.nos, n], ligacoes: d.ligacoes });
    selecao = new Set([n.id]);
    if (editar) void editarNo(n.id);
    else quadroEl?.focus({ preventScroll: true });
    return n.id;
  }
  const emForma = (forma: Forma, centro: Ponto, extra: Partial<NoDiario> = {}) => novoNo('texto', centro, { forma, ...TAMANHO_DA_FORMA[forma], ...extra });
  async function novaCaixa(centro = centroVisivel(), texto = '', exato = false) {
    // texto colado grande: cartão mais largo, e a altura cresce até caber (o que passar de MAX_LADO rola)
    const id = inserir(fluxo ? emForma('passo', centro, { texto }) : novoNo('texto', centro, { texto, ...(texto.length > 400 ? { w: 420 } : {}) }), !texto, exato);
    if (!texto) return;
    await tick();
    const el = quadroEl?.querySelector<HTMLElement>(`[data-no="${id}"] .dj-texto`);
    const n = porId.get(id);
    const falta = el && n ? el.scrollHeight - el.clientHeight : 0;
    if (n && falta > 0) gravar(meuId, trocarNo(quadroAtual(), id, { h: Math.min(MAX_LADO, Math.ceil(n.h + falta)) }));
  }
  async function cartaoDeImagem(caminhoImg: string, centro: Ponto): Promise<NoDiario> {
    const url = urlBiblioteca(caminhoImg);
    const dim = await new Promise<{ w: number; h: number }>((fim) => {
      const i = new Image();
      i.onload = () => fim({ w: i.naturalWidth, h: i.naturalHeight });
      i.onerror = () => fim({ w: 240, h: 180 });
      if (url) i.src = url;
      else fim({ w: 240, h: 180 });
    });
    const f = Math.min(1, 320 / Math.max(dim.w, dim.h, 1));
    return novoNo('imagem', centro, { ...tamanho(dim.w * f, dim.h * f), img: caminhoImg });
  }
  const cartaoDeNota = (ref: string, titulo: string, centro: Ponto) => novoNo('texto', centro, { ref, texto: titulo, w: 260, h: 140 });

  /** A seta solta no vazio pede um cartão ligado: ele nasce com o lado de frente no ponto, e tudo é um passo só. */
  type Ligado = { de: string; lado: Lado; ponto: Ponto };
  function inserirLigado(base: NoDiario, l: Ligado): string {
    const lb = ladoOposto(l.lado);
    const n = { ...base, ...pousarPeloLado(base, lb, l.ponto) };
    // no fluxo os lados não se gravam: o conector acompanha a forma quando ela anda
    fazer(ligar({ nos: [...d.nos, n], ligacoes: d.ligacoes }, l.de, n.id, fluxo ? undefined : l.lado, fluxo ? undefined : lb, fluxo ? nomeDaSaida(quadroAtual(), l.de) : undefined));
    selecao = new Set([n.id]);
    return n.id;
  }
  /** o "+" da beirada: o próximo passo, já ligado */
  function proximo(n: NoDiario, l: Lado) {
    sairDaEdicao();
    fecharMenus();
    const { w, h } = TAMANHO_DA_FORMA.passo;
    const p = meioDoLado(n, l);
    const centro = { x: p.x + (l === 'r' ? 60 + w / 2 : l === 'l' ? -60 - w / 2 : 0), y: p.y + (l === 'b' ? 60 + h / 2 : l === 't' ? -60 - h / 2 : 0) };
    const novo = deslocarLivre(semGrupos(), emForma('passo', centro));
    fazer(ligar({ nos: [...d.nos, novo], ligacoes: d.ligacoes }, n.id, novo.id, l === 't' ? 't' : undefined, l === 't' ? 'b' : undefined, nomeDaSaida(quadroAtual(), n.id)));
    void editarNo(novo.id);
  }

  /** Criar pela barra (no meio da tela ou onde soltou) ou pela seta solta no vazio. `tela` = onde abrir a escolha. */
  async function criar(tipo: Tipo, ponto?: Ponto, tela?: Ponto, ligado?: Ligado) {
    sairDaEdicao();
    fecharMenus();
    // só no fluxo: a forma "nota" tem o mesmo nome do cartão de outro mural
    const forma = fluxo ? FORMAS.find((f) => f.id === tipo)?.id : undefined;
    if (forma) {
      if (ligado) {
        linha = null;
        void editarNo(inserirLigado(emForma(forma, ligado.ponto), ligado));
      } else inserir(emForma(forma, ponto ?? centroVisivel()), true, !!ponto);
    } else if (tipo === 'biblioteca') {
      if (ligado) linha = { de: ligado.de, lado: ligado.lado, ...ligado.ponto };
      await daBiblioteca(ponto, ligado);
      linha = null;
    } else if (tipo === 'grupo') {
      inserir(novoNo('grupo', ponto ?? centroVisivel(), { w: 360, h: 260 }), true, true);
    } else if (tipo === 'entrada') {
      if (ligado) linha = { de: ligado.de, lado: ligado.lado, ...ligado.ponto };
      await escolher({ ponto, ligado, onde: tela ?? { x: larguraArea / 2 - 140, y: alturaArea / 2 - 160 } });
    } else if (tipo === 'texto') {
      if (ligado) void editarNo(inserirLigado(fluxo ? emForma('passo', ligado.ponto) : novoNo('texto', ligado.ponto), ligado));
      else await novaCaixa(ponto ?? centroVisivel(), '', !!ponto);
    } else if (tipo === 'imagem') {
      const c = await escolherImagem({ titulo: 'Imagem para o mural' });
      if (!c || !quadroEl) return void (linha = null);
      const n = await cartaoDeImagem(c, ponto ?? ligado?.ponto ?? centroVisivel());
      if (!quadroEl) return;
      if (ligado) inserirLigado(n, ligado);
      else inserir(n, false, !!ponto);
      linha = null;
    } else {
      // a seta continua desenhada enquanto a nota é escolhida
      if (ligado) linha = { de: ligado.de, lado: ligado.lado, ...ligado.ponto };
      nota = { ponto, ligado, onde: tela ?? { x: larguraArea / 2, y: alturaArea / 2 } };
      novoTitulo = '';
      await tick();
      areaEl?.querySelector<HTMLInputElement>('.dj-escolher-nota input')?.focus();
    }
  }
  function escolherNota(ref: string, titulo: string) {
    const n = nota;
    if (!n) return;
    nota = null;
    linha = null;
    if (n.ligado) inserirLigado(cartaoDeNota(ref, titulo, n.ligado.ponto), n.ligado);
    else inserir(cartaoDeNota(ref, titulo, n.ponto ?? centroVisivel()), false, !!n.ponto);
    quadroEl?.focus({ preventScroll: true });
  }
  function notaNova(ev: Event) {
    ev.preventDefault();
    const titulo = novoTitulo.trim() || 'Nota sem título';
    escolherNota(criarDiario(titulo), titulo);
  }
  const notaDe = (id: string) => diarios.find((x) => x.id === id);

  // ---------- buscar da biblioteca ----------
  const cartaoDaEntrada = (id: string, nome: string, centro: Ponto) => {
    const c = mundo?.entrada(id);
    return novoNo('texto', centro, { entrada: id, texto: nome, w: 250, h: c?.imagem ? 260 : c?.resumo || c?.etiquetas.length ? 150 : 96 });
  };
  /** põe no quadro tudo o que foi escolhido, um do lado do outro, num passo só de desfazer */
  async function daBiblioteca(ponto?: Ponto, ligado?: Ligado) {
    const achados = (await mundo?.buscar()) ?? [];
    if (!achados.length || !quadroEl) return;
    const centro = ligado?.ponto ?? ponto ?? centroVisivel();
    const novos: NoDiario[] = [];
    // em volta do lugar escolhido, em fileiras de até quatro
    const colunas = Math.min(4, achados.length);
    const fileiras = Math.ceil(achados.length / colunas);
    for (const [i, x] of achados.entries()) {
      const em = { x: centro.x + ((i % colunas) - (colunas - 1) / 2) * 280, y: centro.y + (Math.floor(i / colunas) - (fileiras - 1) / 2) * 240 };
      novos.push(
        x.tipo === 'imagem' ? await cartaoDeImagem(x.caminho, em)
        : x.tipo === 'entrada' ? cartaoDaEntrada(x.id, x.nome, em)
        : x.tipo === 'mural' ? cartaoDeNota(x.id, x.nome, em)
        : novoNo('texto', em, { coisa: { tipo: x.tipo, id: x.id }, texto: x.nome, w: 260, h: x.tipo === 'documento' ? 320 : 200 }),
      );
    }
    if (!quadroEl) return;
    if (ligado && novos.length === 1) return void inserirLigado(novos[0], ligado);
    const nos = [...d.nos];
    const postos = novos.map((n, i) => {
      const p = ponto && novos.length === 1 ? n : deslocarLivre(nos.filter((q) => q.tipo !== 'grupo'), n);
      nos.push(p);
      return p.id;
    });
    fazer({ nos, ligacoes: d.ligacoes });
    selecao = new Set(postos);
    quadroEl.focus({ preventScroll: true });
    // vários de uma vez podem não caber na tela
    const v = medida();
    if (postos.length > 1 && nos.filter((n) => selecao.has(n.id)).some((n) => { const x = n.x * d.vista.z + d.vista.x, y = n.y * d.vista.z + d.vista.y; return x < 0 || y < 0 || x + n.w * d.vista.z > v.width - 60 || y + n.h * d.vista.z > v.height - 60; })) verTudo();
  }

  // ---------- entradas ----------
  /** escolher uma entrada: para um cartão novo, ou (`apontar`) para uma forma que já existe */
  let escolha = $state.raw<{ ponto?: Ponto; ligado?: Ligado; apontar?: string; onde: Ponto } | null>(null);
  let procura = $state('');
  const semAcento = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
  const candidatas = $derived((mundo?.lista ?? []).filter((e) => semAcento(e.nome).includes(semAcento(procura))).slice(0, 60));
  async function escolher(onde: NonNullable<typeof escolha>) {
    escolha = onde;
    procura = '';
    await tick();
    areaEl?.querySelector<HTMLInputElement>('.dj-escolher-entrada input')?.focus();
  }
  function escolhida(id: string, nome: string) {
    const e = escolha;
    if (!e) return;
    escolha = null;
    linha = null;
    if (e.apontar) fazer(trocarNo(quadroAtual(), e.apontar, { entrada: id }));
    else {
      const centro = e.ligado?.ponto ?? e.ponto ?? centroVisivel();
      const no = fluxo ? emForma('passo', centro, { texto: nome, entrada: id }) : cartaoDaEntrada(id, nome, centro);
      if (e.ligado) inserirLigado(no, e.ligado);
      else inserir(no, false, !!e.ponto);
    }
    quadroEl?.focus({ preventScroll: true });
  }
  function entradaNova() {
    const nome = procura.trim();
    if (nome && mundo) escolhida(mundo.criar(nome), nome);
  }
  function tirarEntrada(n: NoDiario) {
    const { entrada: _fora, ...resto } = n;
    fazer({ nos: d.nos.map((x) => (x.id === n.id ? resto : x)), ligacoes: d.ligacoes });
  }

  // ---------- relação entre dois cartões de entrada ----------
  let perguntar = $state.raw<{ a: NoDiario; b: NoDiario; onde: Ponto } | null>(null);
  /** acabou de ligar duas entradas sem relação: oferece gravá-la na Biblioteca */
  function ligou(a: string, b: string, onde?: Ponto) {
    const x = porId.get(a);
    const y = porId.get(b);
    if (!mundo || fluxo || !x || !y || !ehEntrada(x) || !ehEntrada(y) || x.entrada === y.entrada || !cartaoDe(x) || !cartaoDe(y) || relacaoEntre(x, y)) return;
    perguntar = { a: x, b: y, onde: onde ?? { x: larguraArea / 2 - 150, y: alturaArea / 2 - 90 } };
  }

  // ---------- nome da seta ----------
  let nomeando = $state<{ id: string; valor: string; onde: Ponto } | null>(null);
  async function nomear(id: string) {
    const s = setas.find((x) => x.id === id);
    if (!s?.guardada) return;
    fecharMenus();
    selecao = new Set([id]);
    nomeando = { id, valor: d.ligacoes.find((l) => l.id === id)?.nome ?? '', onde: { x: s.meio.x * vista.z + vista.x - 110, y: s.meio.y * vista.z + vista.y - 18 } };
    await tick();
    areaEl?.querySelector<HTMLInputElement>('.dj-nomear input')?.select();
  }
  function fecharNome(guardar: boolean) {
    const n = nomeando;
    if (!n) return;
    nomeando = null;
    if (guardar) fazer(nomearLigacao(quadroAtual(), n.id, n.valor.trim()));
    quadroEl?.focus({ preventScroll: true });
  }

  // ---------- alinhar, agrupar, arrumar ----------
  let alinhando = $state(false);
  const ALINHAR: [Alinhamento, string, typeof User][] = [
    ['esquerda', 'Alinhar à esquerda', AlignStartVertical], ['centro', 'Centralizar na vertical', AlignCenterVertical], ['direita', 'Alinhar à direita', AlignEndVertical],
    ['topo', 'Alinhar em cima', AlignStartHorizontal], ['meio', 'Centralizar na horizontal', AlignCenterHorizontal], ['base', 'Alinhar embaixo', AlignEndHorizontal],
  ];
  function agruparEscolhidos() {
    const r = agrupar(quadroAtual(), comOConteudo(quadroAtual(), selecao));
    if (!r) return;
    fazer(r.q);
    void editarNo(r.id);
  }
  async function arrumarTudo() {
    sairDaEdicao();
    fecharMenus();
    fazer(arrumar(quadroAtual()));
    await tick();
    ajustar();
  }
  /** linhas de guia do encaixe, durante o arrasto */
  let guias = $state.raw<{ x: number | null; y: number | null } | null>(null);

  // ---------- exportar ----------
  function conteudoDe(n: NoDiario): ConteudoDoCartao {
    if (n.tipo === 'grupo') return { texto: n.texto };
    if (ehEntrada(n)) {
      const c = cartaoDe(n);
      return c
        ? { titulo: c.nome, sub: [c.tipoNome, ...c.etiquetas.map((e) => e.nome)].join(' · '), texto: c.resumo, imagem: c.imagem ? urlBiblioteca(c.imagem) || undefined : undefined }
        : { titulo: n.texto, sub: 'Entrada que não existe mais', texto: '' };
    }
    if (n.ref) {
      const x = notaDe(n.ref);
      return { titulo: x?.titulo ?? 'Nota que não existe mais', texto: x ? resumoDaNota(x) : '' };
    }
    if (n.coisa) {
      const c = mundo?.coisa(n.coisa);
      return { titulo: c?.nome ?? n.texto, sub: c?.sub ?? 'Não existe mais', texto: '' };
    }
    if (n.forma) return { texto: n.texto, sub: cartaoDe(n)?.nome };
    return { texto: n.texto, imagem: n.img ? urlBiblioteca(n.img) || undefined : undefined };
  }
  const nomeDeArquivo = (ext: string) => `${d.titulo.replace(/[<>:"/\\|?*]/g, ' ').trim() || oQue}.${ext}`;
  function baixar(blob: Blob, nome: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nome;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  let aviso = $state('');
  async function exportarImagem() {
    fecharMenus();
    sairDaEdicao();
    erro = '';
    const css = getComputedStyle(quadroEl!);
    const v = (n: string, padrao: string) => css.getPropertyValue(n).trim() || padrao;
    try {
      const b = await quadroEmImagem(d.nos, setas, conteudoDe, { fundo: v('--campo', '#fff'), cartao: v('--painel', '#f4f4f4'), texto: v('--texto', '#222'), fraco: v('--muted', '#777'), borda: v('--borda-forte', '#999'), acento: v('--sage', '#2f7d5a'), fonte: css.fontFamily });
      baixar(b, nomeDeArquivo('png'));
      aviso = 'Imagem salva na pasta de downloads.';
    } catch (e) {
      erro = e instanceof Error ? e.message : 'Não deu para gerar a imagem.';
    }
  }
  function exportarCanvas() {
    fecharMenus();
    sairDaEdicao();
    const texto = (n: NoDiario) => {
      const c = conteudoDe(n);
      return c.titulo !== undefined ? `## ${c.titulo}\n\n${c.texto}` : c.texto;
    };
    baixar(new Blob([paraCanvas(quadroAtual(), texto)], { type: 'application/json' }), nomeDeArquivo('canvas'));
    aviso = 'Canvas salvo na pasta de downloads.';
  }
  $effect(() => {
    if (!aviso) return;
    const t = setTimeout(() => (aviso = ''), 5000);
    return () => clearTimeout(t);
  });
  const resumoDaNota = (x: Diario) => x.nos.filter((n) => n.texto && !n.ref).slice(0, 6).map((n) => n.texto.slice(0, 200)).join('\n') || 'Sem texto ainda.';

  function apagarSelecao() {
    if (!selecao.size) return;
    fazer(apagar(quadroAtual(), selecao));
    selecao = new Set();
    quadroEl?.focus({ preventScroll: true });
  }
  function duplicarSelecao() {
    const r = duplicar(quadroAtual(), comOConteudo(quadroAtual(), selecao));
    if (!r.ids.size) return;
    fazer(r.q);
    selecao = r.ids;
    quadroEl?.focus({ preventScroll: true });
  }
  const escolhidos = $derived(d.nos.filter((n) => selecao.has(n.id)));
  function ligarEscolhidas() {
    const ids = [...selecao].filter((i) => porId.has(i));
    if (ids.length !== 2) return;
    const q = ligar(quadroAtual(), ids[0], ids[1], undefined, undefined, fluxo ? nomeDaSaida(quadroAtual(), ids[0]) : undefined);
    const nova = q.ligacoes !== d.ligacoes;
    fazer(q);
    if (nova) ligou(ids[0], ids[1]);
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
    // um passo de desfazer por vez que o cartão é escrito, e só se o texto mudou
    if (antes && antes.nos.find((n) => n.id === id)?.texto !== porId.get(id)?.texto) lembrar(antes);
  }
  function digitou(ev: Event, n: NoDiario) {
    const t = ev.currentTarget as HTMLTextAreaElement;
    // o cartão cresce com o texto: nada fica cortado
    const falta = n.tipo === 'texto' ? t.scrollHeight - t.clientHeight : 0;
    gravar(meuId, trocarNo(quadroAtual(), n.id, { texto: t.value, ...(falta > 0 ? { h: tamanho(n.w, n.h + falta).h } : {}) }));
  }
  /** clique duplo ou Enter: escreve no cartão; no de nota, abre a nota */
  function abrirNo(id: string) {
    const n = porId.get(id);
    if (n?.ref) { if (notaDe(n.ref)) onabrirnota(n.ref); }
    else if (n && ehEntrada(n)) { if (cartaoDe(n)) mundo!.abrir(n.entrada!); }
    else if (n?.coisa) { if (mundo?.coisa(n.coisa)) mundo.abrirCoisa(n.coisa); }
    else void editarNo(id);
  }

  // ---------- menus flutuantes ----------
  let painel = $state<'config' | 'ajuda' | 'exportar' | null>(null);
  let nota = $state.raw<{ ponto?: Ponto; ligado?: Ligado; onde: Ponto } | null>(null);
  let oferta = $state.raw<(Ligado & { onde: Ponto }) | null>(null);
  let novoTitulo = $state('');
  const aberto = () => !!(painel || nota || oferta || escolha || perguntar || alinhando);
  function fecharMenus() {
    painel = null;
    if (nota || oferta || escolha) linha = null;
    nota = null;
    oferta = null;
    escolha = null;
    perguntar = null;
    alinhando = false;
  }
  function apertouFora(ev: PointerEvent) {
    if (aberto() && !(ev.target as Element).closest?.('.dj-flutua, [data-abre-painel]')) fecharMenus();
  }
  /** dentro do quadro: o menu abre onde pediram, sem sair pelas bordas */
  const preso = (p: Ponto, w: number, h: number) => `left:${Math.max(8, Math.min(p.x, larguraArea - w - 8))}px;top:${Math.max(8, Math.min(p.y, alturaArea - h - 8))}px`;

  // ---------- criar arrastando da barra ----------
  const barraDeCriar: [Tipo, string][] = $derived([
    ...(mundo && !fluxo ? [['biblioteca', 'Buscar da biblioteca'] as [Tipo, string]] : []),
    ...(fluxo ? FORMAS.map((f): [Tipo, string] => [f.id, f.nome]) : [['texto', 'Novo cartão'] as [Tipo, string]]),
    ...(mundo ? [['entrada', 'Entrada'] as [Tipo, string]] : []),
    ...(fluxo ? [] : [['nota', 'Outro mural'] as [Tipo, string], ['imagem', 'Imagem'] as [Tipo, string]]),
    ['grupo', 'Grupo'],
  ]);
  let pegando: { tipo: Tipo; x: number; y: number; andou: boolean } | null = null;
  let fantasma = $state.raw<{ tipo: Tipo; x: number; y: number } | null>(null);
  function pegarNovo(ev: PointerEvent, tipo: Tipo) {
    if (ev.button !== 0) return;
    pegando = { tipo, x: ev.clientX, y: ev.clientY, andou: false };
    try { (ev.currentTarget as Element).setPointerCapture(ev.pointerId); } catch { /* ponteiro sintético */ }
  }
  function levarNovo(ev: PointerEvent) {
    const p = pegando;
    if (!p) return;
    if (ev.buttons === 0) { pegando = null; fantasma = null; return; }
    if (!p.andou && Math.hypot(ev.clientX - p.x, ev.clientY - p.y) < 5) return;
    p.andou = true;
    const r = areaEl!.getBoundingClientRect();
    fantasma = { tipo: p.tipo, x: ev.clientX - r.left, y: ev.clientY - r.top };
  }
  function soltarNovo(ev: PointerEvent) {
    const p = pegando;
    pegando = null;
    fantasma = null;
    if (!p) return;
    if (!p.andou) return void criar(p.tipo);
    // soltar fora do quadro (em cima de um controle, fora da janela) desiste
    if (!quadroEl!.contains(document.elementFromPoint(ev.clientX, ev.clientY))) return;
    const r = areaEl!.getBoundingClientRect();
    void criar(p.tipo, noQuadro(ev.clientX, ev.clientY), { x: ev.clientX - r.left, y: ev.clientY - r.top });
  }

  // ---------- mouse no quadro ----------
  type Gesto = {
    tipo: 'tela' | 'mover' | 'tamanho' | 'ligar' | 'area' | 'nada'; px: number; py: number; vx: number; vy: number;
    /** o quadro como estava antes (o que o desfazer guarda) */
    antes: Quadro;
    /** de onde o movimento parte (com Alt, já com as cópias) */
    base: Quadro;
    id: string; lado: Lado; ids: ReadonlySet<string>; copiar: boolean; andou: boolean;
  };
  let gesto: Gesto | null = null;
  /** o último movimento do mouse, aplicado uma vez por quadro (mouse de 1000 Hz não vira 1000 desenhos) */
  let ponto: Ponto | null = null;
  let quadroPedido = 0;

  function apertou(ev: PointerEvent) {
    if (ev.button !== 0 && ev.button !== 1) return;
    const alvo = ev.target as Element;
    const arrastaTela = ev.button === 1 || espaco;
    if (alvo.closest('textarea, button') && !arrastaTela) return;
    ev.preventDefault(); // sem seleção de texto nem arrasto nativo da imagem
    // apertar o botão encerra o gesto da roda onde ele está
    pararZoom();
    movendo = false;
    confirmarVista();
    sairDaEdicao();
    fecharMenus();
    quadroEl!.focus({ preventScroll: true });
    const id = alvo.closest<HTMLElement>('[data-no]')?.dataset.no ?? '';
    const lig = alvo.closest<SVGElement>('[data-lig]')?.dataset.lig ?? '';
    const lado = (alvo.closest<HTMLElement>('[data-porta]')?.dataset.porta ?? 'r') as Lado;
    const mais = ev.shiftKey || ev.ctrlKey || ev.metaKey;
    const alternar = (x: string) => {
      const s = new Set(selecao);
      if (s.has(x)) s.delete(x);
      else s.add(x);
      return s;
    };
    let tipo: Gesto['tipo'] = 'tela';
    if (!arrastaTela) {
      if (id) {
        tipo = alvo.closest('[data-porta]') ? 'ligar' : alvo.closest('[data-alca]') ? 'tamanho' : 'mover';
        if (mais && tipo === 'mover') selecao = alternar(id);
        else if (!selecao.has(id)) selecao = new Set([id]);
      } else if (lig) {
        tipo = 'nada';
        selecao = mais ? alternar(lig) : new Set([lig]);
      } else {
        tipo = opcoes.fundo === 'seleciona' ? 'area' : 'tela';
        if (!mais) selecao = new Set();
      }
    }
    ponto = null;
    const q = quadroAtual();
    // arrastar um grupo leva o que está dentro dele
    gesto = { tipo, px: ev.clientX, py: ev.clientY, vx: vista.x, vy: vista.y, antes: q, base: q, id, lado, ids: tipo === 'mover' ? comOConteudo(q, selecao) : selecao, copiar: ev.altKey, andou: false };
  }
  function moveu(ev: PointerEvent) {
    const g = gesto;
    if (!g || g.tipo === 'nada') return;
    // o botão foi solto sem o quadro saber (em cima de outra coisa, fora da janela): o gesto acaba aqui
    if (ev.buttons === 0) { if (g.tipo === 'ligar') acabarGesto(); else soltou(ev); return; }
    if (!g.andou) {
      if (Math.abs(ev.clientX - g.px) < 3 && Math.abs(ev.clientY - g.py) < 3) return;
      g.andou = true;
      arrastando = true;
      if (g.tipo === 'tela') movendo = true;
      // Alt + arrastar leva uma cópia e deixa o original
      if (g.tipo === 'mover' && g.copiar) {
        const r = duplicar(g.base, g.ids, 0, 0);
        g.base = r.q;
        g.ids = r.ids;
        selecao = r.ids;
      }
      // só depois de andar: capturar no clique roubaria o duplo clique dos cartões
      try { quadroEl!.setPointerCapture(ev.pointerId); } catch { /* ponteiro sintético */ }
    }
    ponto = { x: ev.clientX, y: ev.clientY };
    if (!quadroPedido) quadroPedido = requestAnimationFrame(aplicarGesto);
  }
  function aplicarGesto() {
    cancelAnimationFrame(quadroPedido);
    quadroPedido = 0;
    const g = gesto;
    if (!g?.andou || !ponto) return;
    const dx = ponto.x - g.px;
    const dy = ponto.y - g.py;
    const z = vista.z;
    if (g.tipo === 'tela') vista = { z, x: g.vx + dx, y: g.vy + dy };
    else if (g.tipo === 'mover') {
      let mx = dx / z, my = dy / z;
      if (fluxo) {
        const levados = g.base.nos.filter((n) => g.ids.has(n.id)).map((n) => ({ x: n.x + mx, y: n.y + my, w: n.w, h: n.h }));
        const e = encaixar(levados, g.base.nos.filter((n) => !g.ids.has(n.id) && n.tipo !== 'grupo'), 6 / z);
        mx += e.dx;
        my += e.dy;
        guias = { x: e.x, y: e.y };
      }
      gravar(meuId, mover(g.base, g.ids, mx, my));
    } else if (g.tipo === 'tamanho') {
      const n = g.base.nos.find((x) => x.id === g.id)!;
      gravar(meuId, trocarNo(g.base, g.id, tamanho(n.w + dx / z, n.h + dy / z, maximoDe(n))));
    } else if (g.tipo === 'ligar') linha = { de: g.id, lado: g.lado, ...noQuadro(ponto.x, ponto.y) };
    else if (g.tipo === 'area') {
      const r = medida();
      areaSel = { x: Math.min(g.px, ponto.x) - r.left, y: Math.min(g.py, ponto.y) - r.top, w: Math.abs(dx), h: Math.abs(dy) };
      selecao = new Set([...g.ids, ...nosNaArea(d.nos, noQuadro(g.px, g.py), noQuadro(ponto.x, ponto.y))]);
    }
  }
  function acabarGesto() {
    gesto = null;
    ponto = null;
    linha = null;
    areaSel = null;
    guias = null;
    arrastando = false;
    movendo = false;
    cancelAnimationFrame(quadroPedido);
    quadroPedido = 0;
  }
  function soltou(ev: PointerEvent) {
    const g = gesto;
    if (!g) return acabarGesto();
    if (g.andou) { ponto = { x: ev.clientX, y: ev.clientY }; aplicarGesto(); }
    acabarGesto();
    if (!g.andou) return;
    if (g.tipo === 'ligar') soltouSeta(ev, g);
    else if (g.tipo === 'tela') confirmarVista();
    else if (g.tipo === 'mover' || g.tipo === 'tamanho') { if (d.nos !== g.antes.nos) lembrar(g.antes); }
  }
  function soltouSeta(ev: PointerEvent, g: Gesto) {
    const em = document.elementFromPoint(ev.clientX, ev.clientY);
    const alvo = em?.closest<HTMLElement>('[data-no]')?.dataset.no;
    const onde = noQuadro(ev.clientX, ev.clientY);
    if (alvo) {
      const n = porId.get(alvo);
      // solta perto de um lado, a seta entra por ele; no meio do cartão, o app escolhe
      const lb = n && LADOS.find((l) => Math.hypot(meioDoLado(n, l).x - onde.x, meioDoLado(n, l).y - onde.y) * vista.z < 18);
      const q = fluxo ? ligar(quadroAtual(), g.id, alvo, undefined, undefined, nomeDaSaida(quadroAtual(), g.id)) : ligar(quadroAtual(), g.id, alvo, g.lado, lb);
      const nova = q.ligacoes !== d.ligacoes;
      fazer(q);
      const r = areaEl!.getBoundingClientRect();
      if (nova) ligou(g.id, alvo, { x: ev.clientX - r.left - 150, y: ev.clientY - r.top + 16 });
    } else if (em && quadroEl!.contains(em) && porId.has(g.id)) {
      // no vazio: oferece criar um cartão ligado ali
      const r = areaEl!.getBoundingClientRect();
      linha = { de: g.id, lado: g.lado, ...onde };
      oferta = { de: g.id, lado: g.lado, ponto: onde, onde: { x: ev.clientX - r.left, y: ev.clientY - r.top } };
    }
  }
  function passou(ev: PointerEvent) {
    if (!gesto) sobre = (ev.target as Element).closest<HTMLElement>('[data-no]')?.dataset.no ?? null;
  }
  function duplo(ev: MouseEvent) {
    const alvo = ev.target as Element;
    if (espaco || alvo.closest('textarea, button, [data-alca], [data-porta]')) return;
    const lig = alvo.closest<SVGElement>('[data-lig]')?.dataset.lig;
    if (lig) return void nomear(lig);
    const id = alvo.closest<HTMLElement>('[data-no]')?.dataset.no;
    if (id) return abrirNo(id);
    void novaCaixa(noQuadro(ev.clientX, ev.clientY), '', true);
  }
  // o botão do meio não pode ligar a rolagem automática do Windows
  const semRolagemAutomatica = (ev: MouseEvent) => { if (ev.button === 1) ev.preventDefault(); };

  // ---------- roda, pinça e touchpad ----------
  let aparelho: Aparelho | undefined;
  let fimDaRoda: ReturnType<typeof setTimeout> | undefined;
  /** zoom suave: a roda do mouse anda em degraus, e a tela chega neles em ~120 ms, com o mesmo ponto sob o ponteiro */
  let rumo: { z: number; px: number; py: number; de: number; t0: number; dura: number } | null = null;
  let zoomPedido = 0;
  const semMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.animacoes === 'off';
  function passoDoZoom(agora: number) {
    zoomPedido = 0;
    const r = rumo;
    if (!r) return;
    const t = r.dura ? Math.min(1, Math.max(0, (agora - r.t0) / r.dura)) : 1;
    vista = zoomEm(vista, r.de * (r.z / r.de) ** (1 - (1 - t) ** 3), r.px, r.py);
    if (t < 1) zoomPedido = requestAnimationFrame(passoDoZoom);
    else {
      rumo = null;
      // um degrau da roda acabou: a vista já pode ser guardada
      if (r.dura) confirmarVista();
      adiarFimDaRoda();
    }
  }
  function pararZoom() {
    cancelAnimationFrame(zoomPedido);
    zoomPedido = 0;
    rumo = null;
  }
  function zoomPara(z: number, px: number, py: number, suave: boolean) {
    movendo = true;
    rumo = { z: Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z)), px, py, de: vista.z, t0: performance.now(), dura: suave && !semMovimento() ? 120 : 0 };
    if (!zoomPedido) zoomPedido = requestAnimationFrame(passoDoZoom);
  }
  function adiarFimDaRoda() {
    clearTimeout(fimDaRoda);
    fimDaRoda = setTimeout(() => {
      if (rumo || gesto) return;
      aparelho = undefined;
      movendo = false;
      confirmarVista();
    }, 180);
  }
  const zoomAlvo = () => rumo?.z ?? vista.z;
  function rolou(ev: WheelEvent) {
    // texto que não coube num cartão diminuído: a roda rola o texto
    const rolavel = (ev.target as Element).closest<HTMLElement>('.dj-texto, textarea, .dj-nota-corpo');
    if (rolavel && rolavel.scrollHeight > rolavel.clientHeight + 1 && !ev.ctrlKey) return;
    ev.preventDefault();
    fecharMenus();
    const r = medida();
    const lido = lerRoda(ev as WheelEvent & { wheelDeltaY?: number }, opcoes.roda, aparelho);
    aparelho = lido.aparelho;
    const linhas = ev.deltaMode === 1 ? 16 : 1;
    if (lido.acao === 'zoom') {
      const pinca = ev.ctrlKey || ev.metaKey;
      // vários passos seguidos se somam ao rumo, não ao ponto em que a animação está
      zoomPara(zoomAlvo() * fatorDaRoda(ev.deltaY * linhas, pinca), ev.clientX - r.left, ev.clientY - r.top, !pinca);
    } else {
      pararZoom();
      movendo = true;
      // quem rola com a roda do mouse anda de lado com Shift
      const deLado = ev.shiftKey && !ev.deltaX;
      vista = { z: vista.z, x: vista.x - (deLado ? ev.deltaY : ev.deltaX) * linhas, y: vista.y - (deLado ? 0 : ev.deltaY) * linhas };
    }
    adiarFimDaRoda();
  }
  const zoomCentro = (z: number) => { zoomPara(z, medida().width / 2, medida().height / 2, true); adiarFimDaRoda(); };
  // a folga deixa os cartões fora de baixo da barra de criar
  const verTudo = () => mudarVista(enquadrar(d.nos, medida().width - 100, medida().height, 150));
  // (no fluxo, a barra de formas é a mesma de baixo)
  function ajustar() {
    const { width } = medida();
    verTudo();
    // o enquadramento foi feito numa faixa mais estreita (os controles da direita): volta ao meio da área livre
    if (d.nos.length) mudarVista({ ...vista, x: vista.x + Math.min(50, width / 20), y: vista.y - 20 });
  }
  const comRoda = (el: HTMLElement) => {
    el.addEventListener('wheel', rolou, { passive: false });
    return { destroy: () => el.removeEventListener('wheel', rolou) };
  };
  // Tab até um cartão fora da tela: o quadro anda até ele (o foco tem que continuar à vista)
  function focouPeloTeclado(n: NoDiario) {
    selecao = new Set([n.id]);
    const { width, height } = medida();
    const x = n.x * vista.z + vista.x;
    const y = n.y * vista.z + vista.y;
    if (x < 0 || y < 0 || x + n.w * vista.z > width || y + n.h * vista.z > height) mudarVista(centrarEm(vista, n, width, height));
  }

  onMount(() => {
    if (recemCriado && d.nos.length) mudarVista(primeiraVista(d.nos, medida().width, medida().height));
  });

  /** A tela está saindo: só grava se havia algo ainda não entregue (vista de um gesto, arrasto no meio). */
  function guardarOQueFalta() {
    if (confirmarVista() || arrastando) salvar();
  }
  onDestroy(() => {
    clearTimeout(fimDaRoda);
    pararZoom();
    cancelAnimationFrame(quadroPedido);
    guardarOQueFalta();
    arrastando = false;
  });

  // ---------- teclado e colar ----------
  const emCampo = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest('input, textarea, select, [contenteditable="true"]');
  const dialogoAberto = () => !!document.querySelector('[role="dialog"], [role="alertdialog"]');

  function soltouTecla(ev: KeyboardEvent) {
    if (ev.key === ' ') espaco = false;
  }
  function tecla(ev: KeyboardEvent) {
    if (dialogoAberto()) return;
    if (ev.key === 'Escape') {
      // Esc nunca sai do diário: fecha o menu, depois a edição, depois limpa a seleção
      if (nomeando) fecharNome(false);
      else if (aberto()) { fecharMenus(); quadroEl?.focus({ preventScroll: true }); }
      else if (editando) { sairDaEdicao(); quadroEl?.focus({ preventScroll: true }); }
      else if (!emCampo(ev.target)) selecao = new Set();
      return;
    }
    if (emCampo(ev.target)) return;
    // espaço segurado: o botão esquerdo arrasta o quadro, por cima de qualquer cartão (num botão com o foco, e o
    // mouse fora do quadro, o espaço continua apertando o botão)
    if (ev.key === ' ' && (!(ev.target instanceof HTMLButtonElement) || quadroEl?.matches(':hover'))) { ev.preventDefault(); espaco = true; return; }
    const k = ev.key.toLowerCase();
    const ctrl = ev.ctrlKey || ev.metaKey;
    if (ctrl && k === 'z') { ev.preventDefault(); if (ev.shiftKey) refazer(); else desfazer(); }
    else if (ctrl && k === 'y') { ev.preventDefault(); refazer(); }
    else if (ctrl && k === 'a') { ev.preventDefault(); selecao = new Set(d.nos.map((n) => n.id)); }
    else if (ctrl && k === 'd') { ev.preventDefault(); duplicarSelecao(); }
    else if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); apagarSelecao(); }
    else if (ev.target instanceof HTMLButtonElement) return;
    else if (ev.key === 'Enter' && escolhidos.length === 1) { ev.preventDefault(); abrirNo(escolhidos[0].id); }
    else if (ev.key.startsWith('Arrow') && escolhidos.length) {
      ev.preventDefault();
      const p = ev.shiftKey ? 50 : 10;
      fazer(mover(quadroAtual(), comOConteudo(quadroAtual(), selecao), ev.key === 'ArrowLeft' ? -p : ev.key === 'ArrowRight' ? p : 0, ev.key === 'ArrowUp' ? -p : ev.key === 'ArrowDown' ? p : 0));
    }
  }

  const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };
  async function colou(ev: ClipboardEvent) {
    if (dialogoAberto() || emCampo(ev.target)) return;
    const arq = [...(ev.clipboardData?.files ?? [])].find((f) => f.type in EXT);
    const texto = ev.clipboardData?.getData('text/plain')?.trim() ?? '';
    if (!arq && !texto) return;
    ev.preventDefault();
    erro = '';
    fecharMenus();
    if (!arq) return void novaCaixa(centroVisivel(), texto);
    try {
      if (arq.size > 20 * 1024 * 1024) throw new Error('Imagem grande demais (mais de 20 MB).');
      const item = await salvarItem('Diário', `colada.${EXT[arq.type]}`, new Uint8Array(await arq.arrayBuffer()));
      if (!quadroEl) return;
      const n = await cartaoDeImagem(item.caminho, centroVisivel());
      if (quadroEl) inserir(n, false);
    } catch (e) {
      erro = e instanceof Error ? e.message : 'Não foi possível guardar a imagem colada.';
    }
  }

  // ---------- ações da seleção ----------
  /** onde a barrinha fica: por cima dos cartões (ou da seta) escolhidos; some enquanto algo se mexe */
  const lugarDasAcoes = $derived.by(() => {
    if (!selecao.size || movendo || arrastando || editando || nota || oferta || escolha || perguntar || nomeando) return null;
    let caixas: { x: number; y: number; w: number; h: number }[] = escolhidos;
    if (!caixas.length) {
      const l = d.ligacoes.find((x) => selecao.has(x.id));
      const a = l && porId.get(l.a);
      const b = l && porId.get(l.b);
      if (!a || !b) return null;
      caixas = [{ x: (a.x + a.w / 2 + b.x + b.w / 2) / 2, y: (a.y + a.h / 2 + b.y + b.h / 2) / 2, w: 0, h: 0 }];
    }
    const na = (v: number, o: number) => v * vista.z + o;
    // a marca de categoria sobe um pouco acima do cartão
    const sel = {
      x0: na(Math.min(...caixas.map((c) => c.x)), vista.x), y0: na(Math.min(...caixas.map((c) => c.y)), vista.y) - 8,
      x1: na(Math.max(...caixas.map((c) => c.x + c.w)), vista.x), y1: na(Math.max(...caixas.map((c) => c.y + c.h)), vista.y),
    };
    // no fluxo, o "+" sai pela beirada da forma escolhida: a barra fica além dele
    if (fluxo && escolhidos.length === 1 && escolhidos[0].tipo !== 'grupo') { sel.y0 -= 24; sel.y1 += 24; }
    return lugarDaBarra(sel, { w: larguraAcoes || 240, h: 40 }, { w: larguraArea, h: alturaArea });
  });
  const comAlcas = (n: NoDiario) => (sobre === n.id || (n.tipo === 'grupo' && selecao.has(n.id))) && !movendo && !espaco && editando !== n.id && n.w * vista.z >= 48 && n.h * vista.z >= 30;
  // o clique nos controles não leva o foco: espaço e atalhos continuam valendo no quadro
  const semFoco = (ev: MouseEvent) => ev.preventDefault();
  const NOME_LADO: Record<Lado, string> = { t: 'de cima', r: 'da direita', b: 'de baixo', l: 'da esquerda' };
</script>

<svelte:window onkeydown={tecla} onkeyup={soltouTecla} onblur={() => (espaco = false)} onpaste={colou} onpagehide={guardarOQueFalta} onpointerdown={apertouFora} />

{#snippet icone(tipo: Tipo, t: number)}
  {#if tipo === 'biblioteca'}<Library size={t} />
  {:else if tipo === 'texto'}<StickyNote size={t} />
  {:else if tipo === 'nota'}<FileText size={t} />
  {:else if tipo === 'imagem'}<IconeImagem size={t} />
  {:else if tipo === 'entrada'}<BookUser size={t} />
  {:else if tipo === 'grupo'}<Group size={t} />
  {:else}
    <svg width={t} height={t} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">
      {#if tipo === 'inicio'}<rect x="2" y="7" width="20" height="10" rx="5" />
      {:else if tipo === 'passo'}<rect x="3" y="6" width="18" height="12" rx="2" />
      {:else if tipo === 'decisao'}<path d="M12 3l9 9-9 9-9-9z" />
      {:else if tipo === 'dado'}<path d="M7 6h15l-5 12H2z" />
      {:else}<path d="M5 3h10l4 4v14H5zM15 3v4h4" />{/if}
    </svg>
  {/if}
{/snippet}

<div class="dj">
  <div class="dj-barra" role="toolbar" aria-label={`Ferramentas do ${oQue}`}>
    <button type="button" class="dj-ico" aria-label="Voltar para a lista" title={voltaPara ? `Voltar para "${voltaPara}"` : 'Voltar para a lista'} onclick={() => { sairDaEdicao(); onvoltar(); }}><ArrowLeft size={16} /></button>
    <input class="dj-titulo" type="text" maxlength="120" aria-label={`Título do ${oQue}`} value={d.titulo}
      oninput={(e) => gravar(meuId, { titulo: e.currentTarget.value })} onblur={(e) => { if (!e.currentTarget.value.trim()) gravar(meuId, { titulo: fluxo ? 'Fluxograma sem título' : 'Mural sem título' }); }} />
    <select aria-label="Ligado a" value={deVinculo(d.vinculo)} onchange={(e) => gravar(meuId, { vinculo: paraVinculo(e.currentTarget.value) })}>
      <option value="solto">Solto</option>
      {#if faltaNaLista}<option value={deVinculo(d.vinculo)}>{d.vinculo.tipo === 'personagem' ? 'Personagem' : 'Campanha'} que não existe mais</option>{/if}
      {#if personagens.length}<optgroup label="Personagem">{#each personagens as p (p.id)}<option value={`personagem:${p.id}`}>{p.nome}</option>{/each}</optgroup>{/if}
      {#if campanhas.length}<optgroup label="Campanha">{#each campanhas as c (c.id)}<option value={`campanha:${c.id}`}>{c.nome}</option>{/each}</optgroup>{/if}
    </select>
    <div class="dj-procura" role="search">
      <label class="dj-busca"><Search size={14} /><input type="search" aria-label="Buscar nos cartões" placeholder="Buscar nos cartões..." bind:value={busca} oninput={() => { vez = 0; buscou = false; }} onkeydown={teclaBusca} /></label>
      {#if busca.trim()}
        <span class="dj-quantos" role="status">{achados.length ? `${(vez % achados.length) + 1} de ${achados.length}` : 'nada'}</span>
        <button type="button" class="dj-ico" aria-label="Achado anterior" title="Anterior (Shift+Enter)" disabled={!achados.length} onclick={() => irAte(vez - 1)}><ChevronUp size={15} /></button>
        <button type="button" class="dj-ico" aria-label="Próximo achado" title="Próximo (Enter)" disabled={!achados.length} onclick={() => irAte(vez + (buscou ? 1 : 0))}><ChevronDown size={15} /></button>
      {/if}
    </div>
  </div>
  {#if erroSalvar || erro}<p class="dj-erro" role="alert">{erro || 'Não foi possível salvar neste computador: o espaço pode ter acabado.'}</p>{/if}

  <div class="dj-area" bind:this={areaEl} bind:clientWidth={larguraArea} bind:clientHeight={alturaArea}>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions, a11y_mouse_events_have_key_events -->
    <div class="dj-quadro" bind:this={quadroEl} tabindex="0" role="application" aria-label={`Quadro do ${oQue}`} use:comRoda
      style:--z={d.vista.z} class:pegando={espaco}
      onpointerdown={apertou} onpointermove={moveu} onpointerup={soltou} onpointercancel={soltou} onpointerover={passou} onpointerleave={() => (sobre = null)} ondblclick={duplo} onmousedown={semRolagemAutomatica}>
      <GradePontos x={vista.x} y={vista.y} z={vista.z} visivel={opcoes.pontos} />
      <div class="dj-mundo" class:movendo style:transform={`translate(${nitido(vista.x)}px, ${nitido(vista.y)}px) scale(${vista.z})`}>
        <svg class="dj-linhas" width="1" height="1" aria-hidden="true">
          {#each setas as s (s.id)}
            <g data-lig={s.guardada ? s.id : undefined} class:sel={selecao.has(s.id)} class:relacao={s.relacao} class:solta={!s.guardada}>
              {#if s.guardada}<path class="toque" d={s.d} />{/if}
              <path class="traco" d={s.d} />
              <polygon class="ponta" points={s.ponta} />
            </g>
          {/each}
          {#if guias?.x != null}<line class="guia" x1={guias.x} x2={guias.x} y1="-100000" y2="100000" />{/if}
          {#if guias?.y != null}<line class="guia" y1={guias.y} y2={guias.y} x1="-100000" x2="100000" />{/if}
          {#if linha}
            {@const de = porId.get(linha.de)}
            {#if de}<path class="traco previa" d={setaSolta(de, linha.lado, linha)} />{/if}
          {/if}
        </svg>
        {#each ordenados as n (n.id)}
          <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_static_element_interactions -->
          <div class="dj-no {n.forma ? `forma f-${n.forma}` : n.entrada ? 'entrada' : n.ref || n.coisa ? 'nota' : n.tipo}{n.cat ? ` cat-${n.cat}` : ''}" class:sel={selecao.has(n.id)} class:achado={achadoIds.has(n.id)} class:atual={atual?.id === n.id} class:apagada={achados.length > 0 && !achadoIds.has(n.id)} data-no={n.id} tabindex="0" role="group"
            aria-label={(n.cat ? `${nomeCat(n.cat)}: ` : '') + (n.tipo === 'grupo' ? `Grupo ${n.texto}` : n.ref ? `Nota ${notaDe(n.ref)?.titulo ?? 'que não existe mais'}` : (ehEntrada(n) ? (cartaoDe(n)?.nome ?? n.texto) : n.texto.slice(0, 60)) || (n.forma ? FORMAS.find((f) => f.id === n.forma)!.nome : n.tipo === 'imagem' ? 'Imagem' : 'Cartão vazio'))}
            onfocus={(e) => { if (e.currentTarget.matches(':focus-visible')) focouPeloTeclado(n); }}
            style:left={`${n.x}px`} style:top={`${n.y}px`} style:width={`${n.w}px`} style:height={`${n.h}px`}>
            {#if n.cat}
              {@const Icone = ICONE[n.cat]}
              <span class="dj-marca"><Icone size={11} /> {nomeCat(n.cat)}</span>
            {/if}
            {#if n.tipo === 'grupo'}
              {#each LADOS as l (l)}<span class="dj-borda {l}"></span>{/each}
              <div class="dj-grupo-nome">
                {#if editando === n.id}
                  <textarea aria-label="Nome do grupo" rows="1" maxlength="120" placeholder="Nome do grupo" value={n.texto} oninput={(e) => gravar(meuId, trocarNo(quadroAtual(), n.id, { texto: e.currentTarget.value.replace(/\n/g, ' ') }))} onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); sairDaEdicao(); quadroEl?.focus({ preventScroll: true }); } }} onblur={sairDaEdicao}></textarea>
                {:else}
                  <span>{n.texto || 'Grupo'}</span>
                {/if}
              </div>
            {:else if ehEntrada(n)}
              {@const c = cartaoDe(n)}
              <div class="dj-nota-cab">
                {#if c}<IconeTipo tipo={c.tipo} tamanho={14} />{/if}<strong>{c?.nome ?? n.texto}</strong>
                {#if c}<button type="button" class="dj-nota-abrir" aria-label={`Abrir ${c.nome}`} title="Abrir na Biblioteca (duplo clique)" onclick={() => mundo?.abrir(c.id)}><ExternalLink size={13} /></button>{/if}
              </div>
              <div class="dj-ent-corpo dj-nota-corpo">
                {#if c}
                  <small>{c.tipoNome}</small>
                  {#if c.imagem && urlBiblioteca(c.imagem)}<img src={urlBiblioteca(c.imagem)} alt="" draggable="false" decoding="async" />{/if}
                  {#if c.resumo}<p>{c.resumo}</p>{/if}
                  {#if c.etiquetas.length}<span class="dj-etiquetas">{#each c.etiquetas as e (e.nome)}<span style:border-color={e.cor}>{e.nome}</span>{/each}</span>{/if}
                {:else}
                  <small>Esta entrada não existe mais (ou está na lixeira).</small>
                {/if}
              </div>
            {:else if n.forma}
              {#if n.forma === 'decisao' || n.forma === 'dado'}
                {@const s = (inclinacao(n) / n.w) * 100}
                <svg class="dj-desenho" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points={n.forma === 'decisao' ? '50,0 100,50 50,100 0,50' : `${s},0 100,0 ${100 - s},100 0,100`} /></svg>
              {/if}
              <div class="dj-miolo">
                {#if editando === n.id}
                  <textarea aria-label="Texto da forma" placeholder="Escreva aqui" value={n.texto} oninput={(e) => digitou(e, n)} onblur={sairDaEdicao}></textarea>
                {:else}
                  <div class="dj-texto" class:vazio={!n.texto}>{n.texto || FORMAS.find((f) => f.id === n.forma)!.nome}</div>
                {/if}
                {#if n.entrada}
                  {@const c = cartaoDe(n)}
                  <button type="button" class="dj-aponta" disabled={!c} title={c ? `Abrir ${c.nome}` : 'Entrada que não existe mais'} onclick={() => c && mundo?.abrir(c.id)}>{#if c}<IconeTipo tipo={c.tipo} tamanho={11} />{/if}<span>{c?.nome ?? 'não existe mais'}</span></button>
                {/if}
              </div>
            {:else if n.ref}
              {@const x = notaDe(n.ref)}
              <div class="dj-nota-cab"><FileText size={14} /><strong>{x?.titulo ?? 'Nota que não existe mais'}</strong>
                {#if x}<button type="button" class="dj-nota-abrir" aria-label={`Abrir a nota ${x.titulo}`} title="Abrir a nota (duplo clique)" onclick={() => onabrirnota(x.id)}><ExternalLink size={13} /></button>{/if}
              </div>
              {#if x}<div class="dj-nota-corpo">{resumoDaNota(x)}</div>{/if}
            {:else if n.coisa}
              {@const x = mundo?.coisa(n.coisa)}
              <div class="dj-nota-cab"><Library size={14} /><strong>{x?.nome ?? n.texto}</strong>
                {#if x}<button type="button" class="dj-nota-abrir" aria-label={`Abrir ${x.nome}`} title={`${x.sub} (duplo clique abre)`} onclick={() => mundo?.abrirCoisa(n.coisa!)}><ExternalLink size={13} /></button>{/if}
              </div>
              {#if x}<div class="dj-coisa">{@render previa?.(n.coisa, n.w - 2, Math.max(20, n.h - 40))}</div>
              {:else}<div class="dj-nota-corpo">Não existe mais (ou está na lixeira).</div>{/if}
            {:else}
              {#if n.tipo === 'imagem'}
                {@const url = n.img ? urlBiblioteca(n.img) : ''}
                {#if url}<img src={url} alt="" draggable="false" decoding="async" />{:else}<div class="dj-sem-img">Imagem não encontrada na galeria</div>{/if}
              {/if}
              {#if editando === n.id}
                <textarea aria-label={n.tipo === 'imagem' ? 'Legenda' : 'Texto do cartão'} placeholder={n.tipo === 'imagem' ? 'Legenda' : 'Escreva aqui'}
                  value={n.texto} oninput={(e) => digitou(e, n)} onblur={sairDaEdicao}></textarea>
              {:else if n.tipo === 'texto' || n.texto}
                <div class="dj-texto" class:vazio={!n.texto}>{n.texto || 'Duplo clique para escrever'}</div>
              {/if}
            {/if}
            {#if comAlcas(n)}
              {#if n.tipo !== 'grupo'}
                {#if fluxo}{#each LADOS as l (l)}<button type="button" class="dj-mais {l}" aria-label={`Criar o próximo ${NOME_LADO[l]}`} title="Criar o próximo passo, já ligado" onclick={() => proximo(n, l)}><span><Plus size={11} /></span></button>{/each}{/if}
                {#each LADOS as l (l)}<span class="dj-porta {l}" data-porta={l} title={`Puxe a seta ${NOME_LADO[l]}`}></span>{/each}
              {/if}
              <span class="dj-alca" data-alca title="Arraste para mudar o tamanho"></span>
            {/if}
          </div>
        {/each}
        {#each setas as s (s.id)}
          {#if s.nome}<span class="dj-rotulo" class:relacao={s.relacao} class:sel={selecao.has(s.id)} data-lig={s.guardada ? s.id : undefined} title={s.relacao ? 'Relação da Biblioteca' : undefined} style:left={`${s.meio.x}px`} style:top={`${s.meio.y}px`}>{s.nome}</span>{/if}
        {/each}
      </div>
      {#if areaSel}<div class="dj-selecao" style={`left:${areaSel.x}px;top:${areaSel.y}px;width:${areaSel.w}px;height:${areaSel.h}px`}></div>{/if}
      {#if !d.nos.length}<p class="dj-dica">{fluxo ? 'Escolha uma forma embaixo (clique ou arraste), ou dê um duplo clique. Passe o mouse numa forma e use o “+” para criar a próxima, já ligada.' : 'Duplo clique cria um cartão, e os botões de baixo também: clique ou arraste. Ctrl+V cola imagem ou texto. Segure espaço (ou o botão do meio) para mover o quadro; a roda aproxima.'}</p>{/if}
    </div>

    <div class="dj-lateral" role="toolbar" tabindex="-1" aria-label="Controles do quadro" aria-orientation="vertical" onmousedown={semFoco}>
      <div class="dj-pilha">
        <button type="button" data-abre-painel aria-label="Configurar o quadro" title="Configurar o quadro" aria-expanded={painel === 'config'} onclick={() => { const era = painel; fecharMenus(); painel = era === 'config' ? null : 'config'; }}><Settings size={15} /></button>
      </div>
      <div class="dj-pilha">
        <button type="button" aria-label="Aumentar zoom" title="Aproximar" onclick={() => zoomCentro(zoomAlvo() * 1.25)}><Plus size={15} /></button>
        <button type="button" class="dj-zoom" aria-label="Voltar a 100%" title={`Voltar a 100% (agora ${Math.round(vista.z * 100)}%)`} onclick={() => zoomCentro(1)}><RotateCcw size={15} /></button>
        <button type="button" aria-label="Ajustar à tela" title="Ajustar à tela: mostrar todos os cartões" onclick={ajustar}><Maximize size={15} /></button>
        <button type="button" aria-label="Diminuir zoom" title="Afastar" onclick={() => zoomCentro(zoomAlvo() / 1.25)}><Minus size={15} /></button>
      </div>
      <div class="dj-pilha">
        <button type="button" aria-label="Desfazer" title="Desfazer (Ctrl+Z)" disabled={!passado.length} onclick={desfazer}><Undo2 size={15} /></button>
        <button type="button" aria-label="Refazer" title="Refazer (Ctrl+Y)" disabled={!futuro.length} onclick={refazer}><Redo2 size={15} /></button>
      </div>
      <div class="dj-pilha">
        {#if fluxo}<button type="button" aria-label="Arrumar sozinho" title="Arrumar sozinho: de cima para baixo" disabled={d.nos.length < 2} onclick={arrumarTudo}><Network size={15} /></button>{/if}
        <button type="button" data-abre-painel aria-label="Exportar" title="Exportar (imagem ou Canvas do Obsidian)" disabled={!d.nos.length} aria-expanded={painel === 'exportar'} onclick={() => { const era = painel; fecharMenus(); painel = era === 'exportar' ? null : 'exportar'; }}><Download size={15} /></button>
      </div>
      <div class="dj-pilha">
        <button type="button" data-abre-painel aria-label="Ajuda do quadro" title="Ajuda" aria-expanded={painel === 'ajuda'} onclick={() => { const era = painel; fecharMenus(); painel = era === 'ajuda' ? null : 'ajuda'; }}><CircleQuestionMark size={15} /></button>
      </div>
    </div>

    <div class="dj-criar" role="toolbar" tabindex="-1" aria-label="Criar no quadro" onmousedown={semFoco}>
      {#each barraDeCriar as [tipo, rotulo] (tipo)}
        <button type="button" aria-label={rotulo} title={`${rotulo}: clique, ou arraste até o quadro`}
          onpointerdown={(e) => pegarNovo(e, tipo)} onpointermove={levarNovo} onpointerup={soltarNovo} onpointercancel={() => { pegando = null; fantasma = null; }}
          onclick={(e) => { if (e.detail === 0) void criar(tipo); }}>
          {@render icone(tipo, 22)}
        </button>
      {/each}
    </div>

    {#if lugarDasAcoes}
      <div class="dj-acoes" role="toolbar" tabindex="-1" aria-label="Ações da seleção" onmousedown={semFoco} style={`left:${lugarDasAcoes.x}px;top:${lugarDasAcoes.y}px`} bind:offsetWidth={larguraAcoes}>
        {#if escolhidos.length}
          <span class="dj-cores" role="group" aria-label="Cor do cartão">
            {#each CATEGORIAS as c (c.id)}
              {@const Icone = ICONE[c.id]}
              {@const marcado = escolhidos.every((n) => n.cat === c.id)}
              <button type="button" class="cat-{c.id}" aria-label={`Marcar como ${c.nome}`} aria-pressed={marcado} title={marcado ? `Tirar a marca de ${c.nome}` : `Marcar como ${c.nome}`} onclick={() => fazer(categorizar(quadroAtual(), selecao, marcado ? null : c.id))}><Icone size={15} /></button>
            {/each}
          </span>
          {#if escolhidos.length === 2}<button type="button" aria-label="Ligar" title="Ligar os dois com uma seta" onclick={ligarEscolhidas}><Spline size={15} /></button>{/if}
          {#if escolhidos.length >= 2}<button type="button" data-abre-painel aria-label="Alinhar e distribuir" title="Alinhar e distribuir" aria-expanded={alinhando} onclick={() => (alinhando = !alinhando)}><AlignStartVertical size={15} /></button>{/if}
          {#if escolhidos.some((n) => n.tipo !== 'grupo')}<button type="button" aria-label="Agrupar" title="Pôr num grupo" onclick={agruparEscolhidos}><Group size={15} /></button>{/if}
          {#if mundo && escolhidos.length === 1 && escolhidos[0].forma}
            {@const n = escolhidos[0]}
            {#if n.entrada}<button type="button" aria-label="Tirar a ligação com a entrada" title="Tirar a ligação com a entrada" onclick={() => tirarEntrada(n)}><Link2Off size={15} /></button>
            {:else}<button type="button" aria-label="Apontar para uma entrada" title="Apontar para uma entrada" onclick={() => void escolher({ apontar: n.id, onde: { x: larguraArea / 2 - 140, y: 60 } })}><Link2 size={15} /></button>{/if}
          {/if}
          <button type="button" aria-label="Duplicar" title="Duplicar (Ctrl+D)" onclick={duplicarSelecao}><Copy size={15} /></button>
        {/if}
        {#if !escolhidos.length && selecao.size === 1}<button type="button" aria-label="Nome da seta" title="Nome da seta (duplo clique nela)" onclick={() => void nomear([...selecao][0])}><Type size={15} /></button>{/if}
        <button type="button" aria-label="Apagar" title="Apagar (Delete)" onclick={apagarSelecao}><Trash2 size={15} /></button>
      </div>
      {#if alinhando && escolhidos.length >= 2}
        <div class="dj-flutua dj-alinhar" role="toolbar" tabindex="-1" aria-label="Alinhar e distribuir" onmousedown={semFoco} style={preso({ x: lugarDasAcoes.x, y: lugarDasAcoes.y + 42 }, 220, 84)}>
          {#each ALINHAR as [como, nome, Icone] (como)}<button type="button" aria-label={nome} title={nome} onclick={() => fazer(alinhar(quadroAtual(), selecao, como))}><Icone size={15} /></button>{/each}
          <button type="button" aria-label="Distribuir na horizontal" title="Espaços iguais na horizontal (3 ou mais)" disabled={escolhidos.length < 3} onclick={() => fazer(distribuir(quadroAtual(), selecao, 'x'))}><AlignHorizontalDistributeCenter size={15} /></button>
          <button type="button" aria-label="Distribuir na vertical" title="Espaços iguais na vertical (3 ou mais)" disabled={escolhidos.length < 3} onclick={() => fazer(distribuir(quadroAtual(), selecao, 'y'))}><AlignVerticalDistributeCenter size={15} /></button>
        </div>
      {/if}
    {/if}

    {#if painel === 'config'}
      <div class="dj-flutua dj-painel" role="group" aria-label="Configurar o quadro">
        <label class="linha"><input type="checkbox" bind:checked={opcoes.pontos} /> Pontos no fundo</label>
        <label>A roda do mouse
          <select bind:value={opcoes.roda}><option value="aproxima">aproxima e afasta</option><option value="rola">rola o quadro (Ctrl aproxima)</option></select>
        </label>
        <label>Arrastar o fundo
          <select bind:value={opcoes.fundo}><option value="seleciona">seleciona cartões</option><option value="move">move o quadro</option></select>
        </label>
      </div>
    {:else if painel === 'exportar'}
      <div class="dj-flutua dj-painel" role="group" aria-label="Exportar o quadro">
        <button type="button" onclick={exportarImagem}><IconeImagem size={15} /> Imagem (PNG)</button>
        <button type="button" onclick={exportarCanvas}><Download size={15} /> Canvas do Obsidian</button>
      </div>
    {:else if painel === 'ajuda'}
      <div class="dj-flutua dj-painel dj-ajuda" role="group" aria-label="Ajuda do quadro">
        <dl>
          <dt>Criar</dt><dd>Duplo clique no fundo, ou os botões de baixo (clique ou arraste). Ctrl+V cola imagem ou texto.</dd>
          <dt>Ligar</dt><dd>Passe o mouse no cartão e puxe uma bolinha até outro; solte no vazio para criar um cartão ligado.</dd>
          <dt>Selecionar</dt><dd>Clique; Shift ou Ctrl somam; arraste o fundo para marcar uma área; Ctrl+A marca tudo.</dd>
          <dt>Mover o quadro</dt><dd>Espaço + arrastar, botão do meio ou dois dedos no touchpad.</dd>
          <dt>Zoom</dt><dd>Roda do mouse ou pinça, no ponto do ponteiro.</dd>
          <dt>Atalhos</dt><dd>Ctrl+Z e Ctrl+Y, Ctrl+D duplica (Alt + arrastar também), Delete apaga, setas movem, Enter escreve.</dd>
          <dt>Nomear a seta</dt><dd>Duplo clique na seta.</dd>
          <dt>Grupos</dt><dd>Escolha cartões e use “Agrupar”. Arrastar o nome ou a borda do grupo leva o que está dentro.</dd>
        </dl>
      </div>
    {/if}
    {#if oferta}
      <div class="dj-flutua dj-menu" role="group" aria-label="Criar cartão ligado" style={preso(oferta.onde, 190, 180)}>
        {#if fluxo}
          {#each FORMAS.filter((f) => f.id !== 'nota') as f (f.id)}<button type="button" onclick={() => void criar(f.id, undefined, undefined, oferta!)}>{@render icone(f.id, 15)} {f.nome}</button>{/each}
        {:else}
          <button type="button" onclick={() => void criar('texto', undefined, undefined, oferta!)}><StickyNote size={15} /> Cartão</button>
          <button type="button" onclick={() => void criar('nota', undefined, oferta!.onde, oferta!)}><FileText size={15} /> Outro mural</button>
          <button type="button" onclick={() => void criar('imagem', undefined, undefined, oferta!)}><IconeImagem size={15} /> Imagem</button>
        {/if}
        {#if mundo}<button type="button" onclick={() => void criar('entrada', undefined, oferta!.onde, oferta!)}><BookUser size={15} /> Entrada</button>{/if}
        {#if mundo && !fluxo}<button type="button" onclick={() => void criar('biblioteca', undefined, undefined, oferta!)}><Library size={15} /> Da biblioteca…</button>{/if}
      </div>
    {/if}
    {#if escolha}
      <div class="dj-flutua dj-painel dj-escolher-nota dj-escolher-entrada" role="group" aria-label="Escolher a entrada" style={preso(escolha.onde, 280, 320)}>
        <form onsubmit={(e) => { e.preventDefault(); if (candidatas.length) escolhida(candidatas[0].id, candidatas[0].nome); else entradaNova(); }}>
          <input type="search" maxlength="120" aria-label="Procurar entrada" placeholder="Procurar ou criar…" bind:value={procura} />
        </form>
        <ul>
          {#each candidatas as e (e.id)}
            <li><button type="button" onclick={() => escolhida(e.id, e.nome)}><IconeTipo tipo={e.tipo} tamanho={13} /> <span>{e.nome}</span> <small>{e.tipoNome}</small></button></li>
          {:else}
            <li class="vazio">{procura.trim() ? '' : 'O mundo ainda não tem entradas. Escreva um nome.'}</li>
          {/each}
        </ul>
        {#if procura.trim() && !candidatas.some((e) => semAcento(e.nome) === semAcento(procura))}<button type="button" onclick={entradaNova}><Plus size={14} /> Criar “{procura.trim()}”</button>{/if}
      </div>
    {/if}
    {#if perguntar}
      {@const p = perguntar}
      <div class="dj-flutua dj-painel dj-escolher-nota dj-relacao" role="group" aria-label="Gravar a relação" style={preso(p.onde, 300, 230)}>
        <p>Gravar isto como relação na Biblioteca?</p>
        <FormRelacao de={cartaoDe(p.a)?.nome ?? p.a.texto} para={cartaoDe(p.b)?.nome ?? p.b.texto} meus={mundo?.relacoesSalvas} onguardar={mundo?.guardarRelacao} confirmar="Gravar relação" cancelar="Só a seta"
          onligar={(x) => { if (!mundo!.relacionar(p.a.entrada!, p.b.entrada!, x)) erro = 'As duas já têm essa relação.'; perguntar = null; quadroEl?.focus({ preventScroll: true }); }}
          oncancelar={() => { perguntar = null; quadroEl?.focus({ preventScroll: true }); }} />
      </div>
    {/if}
    {#if nomeando}
      <div class="dj-flutua dj-nomear" role="group" aria-label="Nome da seta" style={preso(nomeando.onde, 230, 44)}>
        <input type="text" maxlength="80" aria-label="Nome da seta" placeholder="Nome da seta" bind:value={nomeando.valor}
          onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); fecharNome(true); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fecharNome(false); } }}
          onblur={() => fecharNome(true)} />
      </div>
    {/if}
    {#if aviso}<p class="dj-aviso" role="status">{aviso}</p>{/if}
    {#if nota}
      <div class="dj-flutua dj-painel dj-escolher-nota" role="group" aria-label="Escolher a nota" style={preso(nota.onde, 280, 300)}>
        <form onsubmit={notaNova}>
          <input type="text" maxlength="120" aria-label="Título da nota nova" placeholder="Título de uma nota nova" bind:value={novoTitulo} />
          <button type="submit">Criar</button>
        </form>
        <p>ou mostre um mural que já existe:</p>
        <ul>
          {#each diarios.filter((x) => x.id !== meuId) as x (x.id)}
            <li><button type="button" onclick={() => escolherNota(x.id, x.titulo)}><FileText size={13} /> <span>{x.titulo}</span></button></li>
          {:else}
            <li class="vazio">Não há outros murais.</li>
          {/each}
        </ul>
      </div>
    {/if}
    {#if fantasma}
      <div class="dj-fantasma" style={`left:${fantasma.x}px;top:${fantasma.y}px`} aria-hidden="true">
        {@render icone(fantasma.tipo, 20)}
      </div>
    {/if}
  </div>
</div>

<style>
  input, select { min-width: 0; height: 34px; box-sizing: border-box; padding: 0 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 13px; }
  input[type='checkbox'] { height: auto; accent-color: var(--sage); }
  button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 34px; padding: 0 12px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; white-space: nowrap; }
  button:hover:not(:disabled) { background: var(--hover); }
  button:disabled { opacity: 0.45; cursor: default; }
  .dj-ico { width: 34px; padding: 0; flex: none; }
  .dj-erro { margin: 0; padding: 6px 12px; color: var(--erro); }

  .dj { display: flex; flex-direction: column; height: 100%; min-height: 0; }
  .dj-barra { display: flex; flex-wrap: nowrap; align-items: center; gap: 6px; padding: 8px 12px; border-bottom: 1px solid var(--borda); }
  .dj-titulo { flex: 1 1 120px; font-weight: 600; }
  .dj-barra > select { flex: 0 1 180px; }
  .dj-procura { display: flex; flex: 0 1 auto; align-items: center; gap: 4px; min-width: 0; }
  .dj-busca { display: flex; align-items: center; gap: 6px; min-width: 0; color: var(--muted); }
  .dj-busca input { width: 170px; }
  .dj-quantos { min-width: 44px; text-align: center; font-size: 12px; color: var(--muted); white-space: nowrap; }
  .dj-area { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: clip; }

  .dj-quadro { position: relative; flex: 1; min-height: 0; overflow: clip; cursor: default; touch-action: none; user-select: none; background-color: var(--campo); }
  .dj-quadro.pegando, .dj-quadro.pegando * { cursor: grab; }
  .dj-quadro:focus-visible { outline: 2px solid var(--texto); outline-offset: -2px; }
  .dj-mundo { position: absolute; left: 0; top: 0; transform-origin: 0 0; --acento: color-mix(in srgb, var(--sage) 65%, var(--texto)); }
  .dj-mundo.movendo { will-change: transform; }

  .dj-linhas { position: absolute; left: 0; top: 0; overflow: visible; pointer-events: none; }
  .dj-linhas g { pointer-events: visiblePainted; cursor: pointer; }
  .dj-linhas .toque { fill: none; stroke: transparent; stroke-width: calc(14px / var(--z)); pointer-events: stroke; }
  .dj-linhas .traco { fill: none; stroke: var(--muted); stroke-width: max(2px, calc(1.4px / var(--z))); }
  .dj-linhas .ponta { fill: var(--muted); }
  .dj-linhas g:hover .traco { stroke: var(--texto-2); }
  .dj-linhas g:hover .ponta { fill: var(--texto-2); }
  .dj-linhas g.sel .traco { stroke: var(--acento); stroke-width: max(3px, calc(2.4px / var(--z))); }
  .dj-linhas g.sel .ponta { fill: var(--acento); }
  .dj-linhas .previa { stroke: var(--acento); stroke-dasharray: 6 4; }

  .dj-no { position: absolute; box-sizing: border-box; display: flex; flex-direction: column; border: 1px solid var(--borda-forte); border-radius: var(--raio); background: var(--painel); color: var(--texto); cursor: move; contain: layout style; }
  .dj-no:hover { border-color: var(--muted); }
  .cat-pessoa { --cat: #3d86d6; }
  .cat-lugar { --cat: #3a9e5c; }
  .cat-pista { --cat: #d28a1c; }
  .dj-no[class*='cat-'] { border: 2px solid var(--cat); }
  .dj-no.cat-lugar { border-style: double; border-width: 4px; }
  .dj-no.cat-pista { border-style: dashed; }
  .dj-marca { position: absolute; left: 8px; bottom: 100%; margin-bottom: -7px; display: inline-flex; align-items: center; gap: 4px; padding: 0 6px; border: 1px solid var(--cat); border-radius: var(--raio-p); background: var(--painel); color: var(--texto); font-size: 11px; line-height: 15px; font-weight: 600; white-space: nowrap; pointer-events: none; }
  .dj-marca :global(svg) { color: var(--cat); }
  .dj-no.achado { box-shadow: 0 0 0 calc(3px / var(--z)) var(--sage); }
  .dj-no.atual { box-shadow: 0 0 0 calc(6px / var(--z)) var(--sage); }
  .dj-no.apagada { opacity: 0.4; }
  .dj-no.sel, .dj-no:focus-visible { outline: calc(2px / var(--z)) solid var(--acento); outline-offset: calc(1px / var(--z)); }
  .dj-no img { flex: 1; min-height: 0; width: 100%; object-fit: contain; border-radius: var(--raio); pointer-events: none; }
  .dj-sem-img { flex: 1; min-height: 0; display: grid; place-items: center; padding: 6px; text-align: center; color: var(--muted); font-size: 12px; overflow: hidden; }
  .dj-texto, textarea { box-sizing: border-box; width: 100%; padding: 8px 10px; font: inherit; font-size: 14px; line-height: 1.4; white-space: pre-wrap; overflow-wrap: anywhere; overflow-y: auto; }
  .dj-no.texto .dj-texto, .dj-no.texto textarea { flex: 1; min-height: 0; }
  .dj-no.imagem .dj-texto, .dj-no.imagem textarea { flex: none; max-height: 45%; text-align: center; font-size: 13px; }
  .dj-no.imagem textarea { height: 2.8em; }
  .dj-texto.vazio { color: var(--muted); }
  textarea { border: 0; outline: none; resize: none; background: transparent; color: inherit; cursor: text; user-select: text; }
  .dj-nota-cab { display: flex; flex: none; align-items: center; gap: 6px; padding: 5px 8px; border-bottom: 1px solid var(--borda); font-size: 13px; min-width: 0; }
  .dj-nota-cab :global(svg) { flex: none; }
  .dj-nota-cab strong { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dj-nota-abrir { flex: none; width: 24px; height: 22px; padding: 0; border: 0; background: none; }
  .dj-nota-corpo { flex: 1; min-height: 0; overflow-y: auto; padding: 6px 10px; font-size: 12.5px; line-height: 1.45; color: var(--texto-2); white-space: pre-wrap; overflow-wrap: anywhere; }
  .dj-coisa { flex: 1; min-height: 0; overflow: hidden; }

  /* alças: área de pegar maior que o desenho, sempre do mesmo tamanho na tela */
  .dj-porta { position: absolute; width: calc(18px / var(--z)); height: calc(18px / var(--z)); cursor: crosshair; }
  .dj-porta::after { content: ''; position: absolute; inset: calc(4px / var(--z)); border: calc(2px / var(--z)) solid var(--acento); border-radius: 50%; background: var(--painel); }
  .dj-porta:hover::after { background: var(--acento); }
  .dj-porta.t { left: calc(50% - 9px / var(--z)); top: calc(-9px / var(--z)); }
  .dj-porta.b { left: calc(50% - 9px / var(--z)); bottom: calc(-9px / var(--z)); }
  .dj-porta.l { left: calc(-9px / var(--z)); top: calc(50% - 9px / var(--z)); }
  .dj-porta.r { right: calc(-9px / var(--z)); top: calc(50% - 9px / var(--z)); }
  .dj-alca { position: absolute; right: calc(-6px / var(--z)); bottom: calc(-6px / var(--z)); width: calc(14px / var(--z)); height: calc(14px / var(--z)); cursor: nwse-resize; }
  .dj-alca::after { content: ''; position: absolute; inset: calc(3px / var(--z)); border-right: calc(2px / var(--z)) solid var(--acento); border-bottom: calc(2px / var(--z)) solid var(--acento); }

  .dj-selecao { position: absolute; border: 1px solid var(--sage); background: color-mix(in srgb, var(--sage) 14%, transparent); pointer-events: none; }
  .dj-dica { position: absolute; left: 50%; top: 45%; transform: translate(-50%, -50%); width: min(440px, 80%); margin: 0; text-align: center; color: var(--muted); pointer-events: none; line-height: 1.6; }

  .dj-lateral { position: absolute; z-index: 1; top: 10px; right: 10px; display: flex; flex-direction: column; gap: 8px; }
  .dj-pilha { display: flex; flex-direction: column; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--painel); box-shadow: var(--elev-3); overflow: hidden; }
  .dj-pilha button { width: 32px; height: 31px; padding: 0; border: 0; border-radius: 0; background: none; }
  .dj-pilha button + button { border-top: 1px solid var(--borda); }
  .dj-pilha button[aria-expanded='true'] { background: var(--sel); }
  .dj-criar { position: absolute; z-index: 1; left: 50%; bottom: 14px; transform: translateX(-50%); display: flex; gap: 2px; padding: 4px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel); box-shadow: var(--elev-3); }
  .dj-criar button { width: 46px; height: 42px; padding: 0; border: 0; background: none; cursor: grab; touch-action: none; }
  .dj-acoes { position: absolute; z-index: 2; display: flex; align-items: center; gap: 2px; padding: 3px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel); box-shadow: var(--elev-3); }
  .dj-acoes button { width: 32px; height: 30px; padding: 0; border: 0; background: none; }
  .dj-cores { display: flex; gap: 2px; padding-right: 3px; margin-right: 1px; border-right: 1px solid var(--borda); }
  .dj-cores button :global(svg) { color: var(--cat); }
  .dj-cores button[aria-pressed='true'] { background: var(--sel); outline: 2px solid var(--cat); outline-offset: -2px; }
  .dj-flutua { position: absolute; z-index: 3; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel); box-shadow: var(--elev-3); }
  .dj-painel { display: flex; flex-direction: column; gap: 10px; width: 260px; max-width: calc(100% - 66px); max-height: calc(100% - 20px); box-sizing: border-box; padding: 12px; font-size: 12.5px; overflow-y: auto; }
  .dj-painel:not(.dj-escolher-nota) { top: 10px; right: 52px; }
  .dj-painel label { display: flex; flex-direction: column; gap: 4px; color: var(--muted); }
  .dj-painel label.linha { flex-direction: row; align-items: center; gap: 8px; color: var(--texto); }
  .dj-ajuda { width: 320px; }
  dl { margin: 0; line-height: 1.5; }
  dt { font-weight: 600; }
  dd { margin: 0 0 8px; color: var(--texto-2); }
  .dj-menu { display: flex; flex-direction: column; gap: 2px; width: 190px; padding: 4px; }
  .dj-menu button { justify-content: flex-start; border: 0; background: none; }
  .dj-escolher-nota { width: 280px; max-height: min(300px, calc(100% - 20px)); }
  .dj-escolher-nota form { display: flex; gap: 6px; }
  .dj-escolher-nota form input { flex: 1; }
  .dj-escolher-nota p { margin: 0; color: var(--muted); }
  .dj-escolher-nota ul { list-style: none; margin: 0; padding: 0; min-height: 0; overflow-y: auto; }
  .dj-escolher-nota li button { width: 100%; justify-content: flex-start; border: 0; background: none; }
  .dj-escolher-nota li button span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .dj-escolher-nota .vazio { color: var(--muted); }
  .dj-linhas g.relacao .traco { stroke: var(--sage); stroke-dasharray: 7 5; }
  .dj-linhas g.relacao .ponta { fill: var(--sage); }
  .dj-linhas g.solta { pointer-events: none; }
  .dj-linhas .guia { stroke: var(--sage); stroke-width: calc(1px / var(--z)); stroke-dasharray: 4 3; }
  .dj-rotulo { position: absolute; transform: translate(-50%, -50%); max-width: 220px; padding: 1px 7px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font-size: 12px; line-height: 1.35; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: pointer; }
  .dj-rotulo.relacao { color: var(--sage); border-color: color-mix(in srgb, var(--sage) 45%, var(--borda)); }
  .dj-rotulo:not([data-lig]) { cursor: default; }
  .dj-rotulo.sel { outline: calc(2px / var(--z)) solid var(--acento); }

  /* grupo: só a borda e o nome pegam o mouse; o miolo é fundo do quadro */
  .dj-no.grupo { pointer-events: none; cursor: default; background: color-mix(in srgb, var(--painel) 45%, transparent); border: 1px solid var(--borda-forte); contain: none; }
  .dj-borda { position: absolute; pointer-events: auto; cursor: move; }
  .dj-borda.t, .dj-borda.b { left: 0; right: 0; height: calc(12px / var(--z)); }
  .dj-borda.l, .dj-borda.r { top: 0; bottom: 0; width: calc(12px / var(--z)); }
  .dj-borda.t { top: calc(-6px / var(--z)); }
  .dj-borda.b { bottom: calc(-6px / var(--z)); }
  .dj-borda.l { left: calc(-6px / var(--z)); }
  .dj-borda.r { right: calc(-6px / var(--z)); }
  .dj-grupo-nome { display: flex; align-items: center; min-height: 30px; padding: 0 12px; pointer-events: auto; cursor: move; font-weight: 700; font-size: 13px; color: var(--texto-2); }
  .dj-grupo-nome span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dj-grupo-nome textarea { height: 28px; padding: 4px 0; font-weight: 700; font-size: 13px; overflow: hidden; }
  .dj-no.grupo .dj-alca { pointer-events: auto; }

  /* cartão de entrada */
  .dj-ent-corpo { display: flex; flex-direction: column; gap: 5px; white-space: normal; }
  .dj-ent-corpo small { color: var(--muted); font-size: 11.5px; }
  .dj-ent-corpo p { margin: 0; white-space: pre-wrap; }
  .dj-no .dj-ent-corpo img { flex: none; width: 100%; height: 45%; min-height: 50px; object-fit: contain; }
  .dj-etiquetas { display: flex; flex-wrap: wrap; gap: 4px; }
  .dj-etiquetas span { padding: 0 6px; border: 1.5px solid; border-radius: 999px; font-size: 11px; }

  /* formas do fluxograma */
  .dj-no.forma { align-items: stretch; contain: none; }
  .dj-no.f-inicio { border-radius: 999px; }
  .dj-no.f-nota { border-style: dashed; border-radius: var(--raio-p); }
  .dj-no.f-decisao, .dj-no.f-dado { border-color: transparent; background: transparent; }
  .dj-no.f-decisao:hover, .dj-no.f-dado:hover { border-color: transparent; }
  .dj-desenho { position: absolute; inset: -1px; width: calc(100% + 2px); height: calc(100% + 2px); overflow: visible; pointer-events: none; }
  .dj-desenho polygon { fill: var(--painel); stroke: var(--borda-forte); stroke-width: 1.5px; vector-effect: non-scaling-stroke; }
  .dj-no.sel .dj-desenho polygon { stroke: var(--acento); stroke-width: 2.5px; }
  .dj-no[class*='cat-'] .dj-desenho polygon { stroke: var(--cat); stroke-width: 2.5px; }
  .dj-no.f-decisao[class*='cat-'], .dj-no.f-dado[class*='cat-'] { border-color: transparent; }
  .dj-miolo { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; }
  .f-decisao .dj-miolo { padding: 0 20%; }
  .f-dado .dj-miolo { padding: 0 7%; }
  .dj-no.forma .dj-texto { flex: 0 1 auto; min-height: 0; padding: 4px 8px; }
  .dj-no.forma textarea { flex: 1; min-height: 0; padding: 8px; text-align: center; }
  .dj-no .dj-aponta { flex: none; max-width: 100%; height: 18px; margin-bottom: 3px; padding: 0 6px; gap: 4px; font-size: 10.5px; font-weight: 600; border-radius: 999px; pointer-events: auto; }
  .dj-aponta span { overflow: hidden; text-overflow: ellipsis; }

  /* o "+" começa na beirada, para o mouse chegar nele sem passar pelo fundo */
  .dj-no .dj-mais { position: absolute; width: calc(30px / var(--z)); height: calc(30px / var(--z)); padding: 0; border: 0; background: none; cursor: pointer; }
  .dj-mais span { position: absolute; display: grid; place-items: center; width: 18px; height: 18px; border: 2px solid var(--acento); border-radius: 50%; background: var(--painel); color: var(--texto); transform: scale(calc(1 / var(--z))); }
  .dj-mais.t { left: calc(50% - 15px / var(--z)); bottom: 100%; }
  .dj-mais.b { left: calc(50% - 15px / var(--z)); top: 100%; }
  .dj-mais.l { top: calc(50% - 15px / var(--z)); right: 100%; }
  .dj-mais.r { top: calc(50% - 15px / var(--z)); left: 100%; }
  .dj-mais.t span { left: calc(15px / var(--z) - 9px); top: calc(9px / var(--z) - 9px); }
  .dj-mais.b span { left: calc(15px / var(--z) - 9px); top: calc(21px / var(--z) - 9px); }
  .dj-mais.l span { top: calc(15px / var(--z) - 9px); left: calc(9px / var(--z) - 9px); }
  .dj-mais.r span { top: calc(15px / var(--z) - 9px); left: calc(21px / var(--z) - 9px); }

  .dj-alinhar { display: grid; grid-template-columns: repeat(4, 32px); gap: 2px; padding: 4px; z-index: 4; }
  .dj-alinhar button { width: 32px; height: 30px; padding: 0; border: 0; background: none; }
  .dj-escolher-nota.dj-escolher-entrada { max-height: min(340px, calc(100% - 20px)); }
  .dj-escolher-entrada small { margin-left: auto; color: var(--muted); font-weight: 400; }
  .dj-relacao.dj-escolher-nota { width: 300px; max-height: calc(100% - 20px); overflow-y: auto; }
  .dj-nomear { padding: 4px; }
  .dj-nomear input { width: 220px; }
  .dj-aviso { position: absolute; z-index: 3; left: 50%; top: 10px; transform: translateX(-50%); margin: 0; padding: 6px 12px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel); font-size: 12.5px; box-shadow: var(--elev-3); pointer-events: none; }

  .dj-fantasma { position: absolute; z-index: 4; transform: translate(-50%, -50%); display: grid; place-items: center; width: 120px; height: 66px; border: 2px dashed var(--sage); border-radius: var(--raio); background: color-mix(in srgb, var(--painel) 80%, transparent); color: var(--texto); pointer-events: none; }
</style>
