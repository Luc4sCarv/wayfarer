<script lang="ts">
  import { confirmar, avisar } from './lib/ui/confirmar';
  import { onMount } from 'svelte';
  import Cartao from './lib/ficha/Cartao.svelte';
  import ItensEditor from './lib/ficha/blocos/ItensEditor.svelte';
  import LayoutGrade from './lib/ficha/layouts/LayoutGrade.svelte';
  import TopoClassico from './lib/ficha/layouts/TopoClassico.svelte';
  import LivroARisca from './lib/ficha/blocos/LivroARisca.svelte';
  import { fornecerFicha, type FichaCtx } from './lib/ficha/contexto';
  import './lib/ficha/ficha.css';
  import Toast from './lib/ficha/Toast.svelte';
  import { carregarItensMagicos, carregarMagias, catalogo } from './lib/conteudo';
  import { magiaDoCatalogo, podeLancar } from './lib/regras/magias/lancamento';
  import { calcular, DEUSES_CLASSE, efeitosRacaAtivos, escolhasRaca, MODS_EQUIP } from './lib/regras/calculos';
  import { BENEFICIOS_ORIGEM, ENCANTOS_POR_ITEM, ESCOLAS_MAGIA, MELHORIAS_POR_ITEM, limiteConcedidos, limiteMagias, limitePericiasExtras, limitePoderesGerais } from './lib/regras/limites';
  import { custoCompraPontos, fichaDeJson, fichaNova, semRetrato } from './lib/regras/ficha';
  import { trocarClasse as trocarClasseF, trocarDeus as trocarDeusF, trocarOrigem as trocarOrigemF, trocarRaca as trocarRacaF } from './lib/regras/trocas';
  import { beneficiosOrigem } from './lib/regras/origem';
  import SubirNivel from './lib/nivel/SubirNivel.svelte';
  import { apagarRascunhoNivel, existeRascunhoNivel } from './lib/nivel/rascunho';
  import { desfazerUltimoNivel, ultimoNivelDesfazivel, xpDoProximoNivel } from './lib/regras/subirNivel';
  import { definirAtributoSlot, definirSlotClasse, indicesDaClasse } from './lib/regras/niveis';
  import { reconciliarQueda } from './lib/regras/queda';
  import { mudarCondicoes } from './lib/regras/danoFicha';
  import { curaPv, danoPv, estadoPv, gastoPm, recuperaPm } from './lib/regras/pontos';
  import { ATRIBUTOS, NOME_ATRIBUTO, type AtributoId, type Ficha } from './lib/regras/tipos';
  import { baixarJson } from './lib/armazenamento';
  import { ehRascunho } from './lib/fichas';
  import { coresEfetivas, estiloCores, fundoPersonalizado, normalizarCores, semCores, type Cores } from './lib/fichaCores';
  import AmeacaPainel from './lib/ameaca/AmeacaPainel.svelte';
  import JanelaPainel from './lib/ficha/paineis/JanelaPainel.svelte';
  import Historia from './lib/ficha/paineis/Historia.svelte';
  import Diario from './lib/mesa/Diario.svelte';
  import { rolarAtaqueFicha, rolarTeste } from './lib/rolagensFicha';
  import BarraClassica from './lib/ficha/blocos/BarraClassica.svelte';
  import Classica from './lib/ficha/classica/Classica.svelte';
  import { carregarUi, guardarContas, guardarPrefs, layoutPadrao, modoPadrao, nomeTamanho, normalizarLayout, prefsLayout, temaDe, temaEfetivo, espacamentoDe, type Espacamento, type ItemLayout, type ModoFicha, type TemaEscolha } from './lib/fichaUi';
  import { observarApp, temaDoApp, type TemaApp } from './lib/temaApp';
  import type { ResultadoFicha } from './lib/rolagensFicha';
  import { arquivosDisponivel, iniciarUrls, removerRetrato as apagarRetrato, salvarRetrato, urlArquivo } from './lib/arquivos';
  import { ErroRetrato, prepararRetrato } from './lib/retrato';
  import { num, casa } from './lib/ficha/util';
  import { aplicarHomebrewFicha } from './lib/homebrew/catalogo';
  import { adicionarHomebrewNaFicha, criarLinhaNaFicha, marcarEditado, paraBiblioteca, removerHomebrewDaFicha } from './lib/homebrew/ficha';
  import { listarHomebrew, salvarHomebrew } from './lib/homebrew/biblioteca';
  import { carregarPerfil } from './lib/perfil';
  import type { EntradaHb } from './lib/homebrew/modelo';

  let { inicial, onmudar, onvoltar, onimportar, rotuloVoltar = '← Voltar para Fichas', onjanela, uiId, modoInicial, onrolar }: {
    inicial: Ficha;
    onmudar: (f: Ficha) => void;
    onvoltar: () => void;
    onimportar: (f: Ficha) => void;
    rotuloVoltar?: string;
    onjanela?: () => void;
    /** id da ficha salva: guarda modo e aba escolhidos (sem id, nada é lembrado) */
    uiId?: string;
    modoInicial?: ModoFicha;
    /** Recebe o resultado de cada rolagem (ex.: para mandar ao chat de uma mesa). Sem ele, a ficha mostra um toast local. */
    onrolar?: (r: ResultadoFicha) => void;
  } = $props();
  // eslint-disable-next-line
  let ficha: Ficha = $state(structuredClone($state.snapshot(inicial)) as Ficha);
  // sobe quando os JSONs grandes (magias, itens mágicos) terminam de carregar
  let carregados = $state(0);
  let baseOk = $state(false); // base de arquivos (AppData) conhecida: já dá para montar a URL do retrato
  onMount(() => {
    if (arquivosDisponivel()) void iniciarUrls().then(() => (baseOk = true)).catch(() => {});
    carregarMagias().then(() => {
      aplicarHomebrewFicha(ficha, catalogo); // carregarMagias substitui catalogo.magias
      carregados++;
    });
    carregarItensMagicos().then(() => carregados++);
    temaApp = temaDoApp();
    return observarApp(() => (temaApp = temaDoApp()));
  });
  // tema do app (data-tema-app em <html>): a ficha sem tema próprio segue ele
  let temaApp = $state<TemaApp>(temaDoApp());

  // homebrew da ficha no catálogo global (nomes e listas da tela); os cálculos usam a própria cópia (calculos.ts)
  let hbV = $state(0);
  // svelte-ignore state_referenced_locally
  aplicarHomebrewFicha(ficha, catalogo);
  const d = $derived.by(() => {
    void carregados;
    void hbV; // recalcula quando magias/itens mágicos terminam de carregar
    return calcular(ficha, catalogo);
  });

  $effect(() => {
    onmudar($state.snapshot(ficha) as Ficha);
  });
  // 0 PV ou menos: marca (ou tira) inconsciente e sangrando
  $effect(() => {
    const max = d.pvMax.total;
    const atual = $state.snapshot(ficha) as Ficha;
    const n = reconciliarQueda(atual, max);
    if (n === atual) return;
    mudarCondicoes(ficha, atual, n.condicoes);
    if (n.queda) ficha.queda = n.queda;
    else delete ficha.queda;
  });

  const raca = $derived(catalogo.racas[ficha.racaId]);
  const origem = $derived(catalogo.origens[ficha.origemId]);
  const classe = $derived(catalogo.classes[ficha.classeId]);
  const deus = $derived(catalogo.deuses[ficha.divindadeId]);
  const escRaca = $derived(escolhasRaca(ficha, catalogo));
  const efRacaAtivos = $derived(efeitosRacaAtivos(ficha, catalogo));
  const escolhaAtributoRaca = $derived(efRacaAtivos.find((e) => e.tipo === 'atributo_escolha'));
  const excluirRaca = $derived(((escolhaAtributoRaca?.excluir as string[] | undefined) ?? []) as string[]);
  const ehHumano = $derived(!!raca?.habilidades.some((h) => h.id === 'versatil'));
  // escolhas ("escolha") da raça: [chave, efeito]
  const escolhasDaRaca = $derived(
    raca
      ? [...raca.efeitos.map((e) => ({ k: '_raca', e })), ...raca.habilidades.flatMap((h) => (h.efeitos ?? []).map((e) => ({ k: h.id, e })))].filter((x) => x.e.tipo === 'escolha')
      : [],
  );
  const ous = $derived((classe?.pericias.fixas ?? []).filter((x): x is { ou: string[] } => typeof x !== 'string'));
  const beneficios = $derived(origem ? beneficiosOrigem(origem) : []);
  const armaduras = Object.values(catalogo.armaduras).filter((a) => a.tipo !== 'escudo');
  const escudos = Object.values(catalogo.armaduras).filter((a) => a.tipo === 'escudo');
  const compra = $derived(custoCompraPontos(ficha.atributosBase));
  const nomePericia = (id: string) => catalogo.pericias.find((p) => p.id === id)?.nome ?? id;
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

  // listas de apoio
  const poderesGeraisLista = $derived((void hbV, Object.values(catalogo.poderes).filter((p) => p.categoria !== 'concedido')));
  const categoriasGerais = ['combate', 'destino', 'magia', 'tormenta'];
  const escolasTodas = $derived([...new Set(Object.values(catalogo.magias).map((m) => cap(m.escola)))].sort());
  let buscaMagia = $state('');
  let circuloFiltro = $state(0);
  let buscaPoder = $state('');
  const concedidosDeus = $derived(deus ? deus.poderes_concedidos.map((id) => catalogo.poderes[id]).filter(Boolean) : []);

  const magiasDisponiveis = $derived(
    Object.values(catalogo.magias)
      .filter((m) => {
        if (!d.conjuradores.some((c) => c.circuloMax >= m.circulo && (m.tradicao === c.tradicao || m.tradicao === 'universal'))) return false;
        if (circuloFiltro && m.circulo !== circuloFiltro) return false;
        if (!casa(m.nome, buscaMagia)) return false;
        return true;
      })
      .sort((a, b) => a.circulo - b.circulo || a.nome.localeCompare(b.nome)),
  );
  const comEscolas = $derived(d.conjuradores.some((c) => ['bardo', 'druida'].includes(c.classe)));
  const escolasPermitidas = $derived(comEscolas && ficha.escolasMagia.length === 3);

  function alternar(lista: string[], id: string) {
    const i = lista.indexOf(id);
    if (i >= 0) lista.splice(i, 1);
    else lista.push(id);
  }
  const trocarRaca = () => trocarRacaF(ficha);
  const trocarClasse = () => trocarClasseF(ficha);
  const trocarOrigem = () => trocarOrigemF(ficha);
  const trocarDeus = () => trocarDeusF(ficha);
  function marcarEscolha(chave: string, i: number) {
    const atual = ficha.racaEscolhas[chave] ?? [];
    ficha.racaEscolhas[chave] = atual.includes(i) ? atual.filter((x) => x !== i) : [...atual, i];
  }
  // ----- limites do livro: com "Seguir o livro à risca" trava o que passa; sem, só avisa. Nada é apagado. -----
  const livro = $derived(ficha.livroARisca !== false);
  /** caixa desmarcada que passaria do limite */
  const travado = (marcado: boolean, n: number, max: number | null) => livro && !marcado && max !== null && n >= max;
  let trocaGeral = $state<Record<string, boolean>>({});
  function setSlotClasse(classeId: string, k: number, id: string) {
    definirSlotClasse(ficha, classeId, k, id);
  }
  function setSlotAtributo(classeId: string, k: number, a: AtributoId) {
    definirAtributoSlot(ficha, classeId, k, a);
  }
  /** poder (de classe ou geral) do k-ésimo slot da classe */
  const slotDe = (classeId: string, k: number) => ficha.poderesClasse[indicesDaClasse(ficha, classeId)[k]];
  function setIdx(lista: string[], i: number, v: string) {
    lista[i] = v;
  }
  function alternarEquip(e: { mods: string[] }, id: string) {
    alternar(e.mods, id);
  }
  // encantos são itens mágicos; o resto é melhoria de item superior (cada um tem o seu limite por item)
  const nEncantos = (e: { mods: string[] }) => e.mods.filter((m) => catalogo.itensMagicos[m]).length;
  const nMelhorias = (e: { mods: string[] }) => e.mods.length - nEncantos(e);
  const modTravado = (e: { mods: string[] }, id: string) =>
    catalogo.itensMagicos[id] ? travado(e.mods.includes(id), nEncantos(e), ENCANTOS_POR_ITEM) : travado(e.mods.includes(id), nMelhorias(e), MELHORIAS_POR_ITEM);
  function addArma(e: Event) {
    const sel = e.currentTarget as HTMLSelectElement;
    if (sel.value) ficha.armas.push({ id: sel.value, mods: [] });
    sel.value = '';
  }
  function itensDaOrigem() {
    for (const i of origem?.itens ?? []) ficha.itensLivres.push({ nome: i.texto, quantidade: i.quantidade, espacos: 1 });
  }
  // mitral em arma (margem de ameaça) não é automático: só entra nas listas de armadura e escudo
  const melhoriasArma = Object.values(catalogo.melhorias).filter((m) => m.aplica_a.includes('arma') && MODS_EQUIP[m.id] && m.id !== 'mitral');
  const melhoriasArmadura = Object.values(catalogo.melhorias).filter((m) => (m.aplica_a.includes('armadura') || m.aplica_a.includes('escudo')) && MODS_EQUIP[m.id]);
  const encantosArma = $derived(Object.values(catalogo.itensMagicos).filter((i) => i.categoria === 'encanto_arma' && MODS_EQUIP[i.id]));
  const encantosArmadura = $derived(Object.values(catalogo.itensMagicos).filter((i) => i.categoria === 'encanto_armadura' && MODS_EQUIP[i.id]));
  const opcoesDe = (e: unknown) => ((e as { opcoes?: { rotulo: string }[] }).opcoes) ?? [];
  const prereqDe = (id: string) => d.prereq[id];


  // ---------- modo, aba, tema e preferências de interface ----------
  const ui0 = carregarUi();
  // svelte-ignore state_referenced_locally
  let modo = $state<ModoFicha>(modoInicial ?? modoPadrao(ehRascunho(ficha), uiId ? ui0.fichas[uiId]?.modo : undefined));
  // svelte-ignore state_referenced_locally
  let tema = $state<TemaEscolha>(temaDe(uiId ? ui0.fichas[uiId]?.tema : undefined));
  const temaAtivo = $derived(temaEfetivo(tema, temaApp));
  // svelte-ignore state_referenced_locally
  let layout = $state<ItemLayout[]>(normalizarLayout(uiId ? ui0.fichas[uiId]?.layout : undefined));
  // svelte-ignore state_referenced_locally
  let cores = $state<Cores>(normalizarCores(uiId ? ui0.fichas[uiId]?.cores : undefined));
  const estiloRaiz = $derived(estiloCores(temaAtivo, cores));
  function setCores(c: Cores) {
    cores = normalizarCores(c);
    if (uiId) guardarPrefs(uiId, { cores: semCores(cores) ? undefined : cores });
  }
  // svelte-ignore state_referenced_locally
  let semBordas = $state(uiId ? ui0.fichas[uiId]?.semBordas === true : false);
  function setSemBordas(v: boolean) {
    semBordas = v;
    if (uiId) guardarPrefs(uiId, { semBordas: v ? true : undefined });
  }
  // svelte-ignore state_referenced_locally
  let espacamento = $state<Espacamento>(espacamentoDe(uiId ? ui0.fichas[uiId]?.espacamento : undefined));
  function setEspacamento(v: Espacamento) {
    espacamento = v;
    if (uiId) guardarPrefs(uiId, { espacamento: v === 'normal' ? undefined : v });
  }
  /** + das abas (Y12): copia o homebrew para a ficha, usa-o e atualiza as listas */
  function adicionarHomebrew(e: EntradaHb) {
    const texto = adicionarHomebrewNaFicha(ficha, e);
    aplicarHomebrewFicha(ficha, catalogo);
    hbV++;
    avisoHb = texto;
  }
  /** + das abas (Y14): linha nova vazia na própria ficha; `novoHb` avisa o bloco para abri-la expandida */
  let novoHb = $state<{ id: string; tipo: EntradaHb['tipo']; chaveAtaque: string; n: number } | null>(null);
  function criarHomebrew(tipo: EntradaHb['tipo']) {
    const r = criarLinhaNaFicha(ficha, tipo, carregarPerfil()?.nome ?? '');
    aplicarHomebrewFicha(ficha, catalogo);
    hbV++;
    novoHb = { id: r.entrada.id, tipo, chaveAtaque: r.chaveAtaque, n: (novoHb?.n ?? 0) + 1 };
  }
  /** o painel da linha mexeu nos dados da entrada: recalcula (a edição volta a pendente na aprovação do mestre) */
  function homebrewMudou(id: string) {
    const e = ficha.homebrew?.find((x) => x.id === id);
    if (!e) return;
    marcarEditado(e);
    aplicarHomebrewFicha(ficha, catalogo);
    hbV++;
  }
  function removerHomebrew(id: string) {
    removerHomebrewDaFicha(ficha, id);
    hbV++;
  }
  function salvarHomebrewNaBiblioteca(id: string) {
    const e = ficha.homebrew?.find((x) => x.id === id);
    if (!e) return;
    const { entrada, erros } = paraBiblioteca($state.snapshot(e) as EntradaHb, listarHomebrew());
    if (erros.length) avisoHb = `Não salvei na biblioteca: ${erros.join(' ')}`;
    else avisoHb = salvarHomebrew(entrada) ? `"${entrada.nome}" salvo na biblioteca de homebrew.` : 'Não foi possível salvar (armazenamento cheio?).';
  }
  let avisoHb = $state('');
  let ameacaAberta = $state(false);
  // coluna da direita: outras vistas do mesmo personagem
  let painel = $state<'jogador' | 'historia' | null>(null);
  // menu Editar: índice das partes (cada uma é um cartão)
  const PARTES = ['Identidade', 'Atributos', 'Raça', 'Origem', 'Classe', 'Poderes de classe', 'Ajustes manuais e tamanho', 'Equipamento', 'Itens e inventário', 'Poderes gerais', 'Magias (escolher as conhecidas)'];
  let editarEl = $state<HTMLElement>();
  function irPara(titulo: string) {
    const cartao = [...(editarEl?.querySelectorAll<HTMLDetailsElement>(':scope > details.cartao') ?? [])].find((c) => c.querySelector('summary .t')?.textContent === titulo);
    if (!cartao) return;
    cartao.open = true;
    cartao.querySelector('summary')?.focus({ preventScroll: true });
    cartao.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  let editandoLayout = $state(false);
  function setLayout(l: ItemLayout[], salvar = true) {
    layout = l;
    if (uiId && salvar) guardarPrefs(uiId, prefsLayout(l));
  }
  function restaurarLayout() {
    layout = layoutPadrao();
    if (uiId) guardarPrefs(uiId, { layout: undefined, layoutV: undefined });
  }
  function setEditandoLayout(v: boolean) {
    if (v && temaAtivo === 'classica') return; // a Ficha clássica tem o arranjo fixo da ficha original
    if (v) {
      if (modo !== 'jogar') setModo('jogar');
    }
    editandoLayout = v;
  }
  let contas = $state(ui0.contas);
  function setModo(m: ModoFicha) {
    modo = m;
    if (m !== 'jogar') editandoLayout = false;
    if (uiId) guardarPrefs(uiId, { modo: m });
  }
  function setTema(t: TemaEscolha) {
    tema = temaDe(t);
    if (uiId) guardarPrefs(uiId, { tema: tema === 'auto' ? undefined : tema });
  }
  function alternarContas() {
    contas = !contas;
    guardarContas(contas);
  }

  // ---------- PV / PM ----------
  const pvMax = $derived(d.pvMax.total);
  const pmMax = $derived(d.pmMax.total);
  const pvAtualN = $derived(ficha.pvAtual ?? pvMax);
  const pmAtualN = $derived(ficha.pmAtual ?? pmMax);
  const pvTempN = $derived(ficha.pvTemp ?? 0);
  const pmTempN = $derived(ficha.pmTemp ?? 0);
  const estado = $derived(estadoPv(pvAtualN, pvMax));
  const pontos = $derived({
    pv: { nome: 'Pontos de vida', sigla: 'PV', atual: pvAtualN, max: pvMax, temp: pvTempN, conta: d.pvMax.texto },
    pm: { nome: 'Pontos de mana', sigla: 'PM', atual: pmAtualN, max: pmMax, temp: pmTempN, conta: d.pmMax.texto },
  });
  function passo(tipo: 'pv' | 'pm', sentido: 1 | -1, qtd: number) {
    if (tipo === 'pv') {
      const p = { atual: pvAtualN, temp: pvTempN };
      const r = sentido < 0 ? danoPv(p, pvMax, qtd) : curaPv(p, pvMax, qtd);
      ficha.pvAtual = sentido > 0 && r.atual >= pvMax ? null : r.atual;
      ficha.pvTemp = r.temp;
    } else {
      const p = { atual: pmAtualN, temp: pmTempN };
      const r = sentido < 0 ? gastoPm(p, qtd) : recuperaPm(p, pmMax, qtd);
      ficha.pmAtual = sentido > 0 && r.atual >= pmMax ? null : r.atual;
      ficha.pmTemp = r.temp;
    }
  }

  // ---------- rolagens (toast local ou onrolar) ----------
  let toasts = $state<(ResultadoFicha & { id: number })[]>([]);
  /** últimas rolagens (o toast some em 9 s e cobre a coluna de perícias; aqui dá para rever) */
  let historicoRolagens = $state<(ResultadoFicha & { id: number })[]>([]);
  let seqToast = 0;
  function emitir(r: ResultadoFicha | null) {
    if (!r) return;
    if (onrolar) return onrolar(r);
    const id = ++seqToast;
    toasts = [...toasts.slice(-2), { ...r, id }];
    historicoRolagens = [...historicoRolagens.slice(-14), { ...r, id }];
    setTimeout(() => dispensar(id), 9000);
  }
  function dispensar(id: number) {
    toasts = toasts.filter((t) => t.id !== id);
  }

  // ---------- tooltip das contas (um só, por delegação) ----------
  let dica = $state<{ texto: string; x: number; y: number; acima: boolean } | null>(null);
  function sobre(e: Event) {
    const alvo = e.target;
    const el = alvo instanceof Element ? (alvo.closest('[data-conta]') as HTMLElement | null) : null;
    const texto = el?.dataset.conta;
    if (!el || !texto) {
      dica = null;
      return;
    }
    const r = el.getBoundingClientRect();
    const x = Math.max(8, Math.min(r.left, window.innerWidth - 348));
    const acima = r.bottom + 90 > window.innerHeight && r.top > 100;
    dica = { texto, x, y: acima ? window.innerHeight - r.top + 6 : r.bottom + 6, acima };
  }

  // largura da própria ficha (a ficha vive em painel e em janela estreita): os layouts escolhem as colunas
  let larg = $state(1200);

  // ---------- imagem do personagem ----------
  let retratoErro = $state('');
  const retratoUrl = $derived.by(() => {
    const r = ficha.retrato;
    if (!r) return '';
    if (/^data:/i.test(r)) return r;
    return baseOk ? urlArquivo(r) : '';
  });
  const retratoPode = $derived(!!uiId && arquivosDisponivel());
  async function enviarRetrato(arq: File) {
    retratoErro = '';
    if (!uiId) return;
    try {
      const { bytes, ext } = await prepararRetrato(arq);
      ficha.retrato = await salvarRetrato(uiId, ext, bytes);
    } catch (e) {
      retratoErro = e instanceof ErroRetrato ? e.message : 'Não foi possível salvar a imagem.';
    }
  }
  async function removerRetrato() {
    retratoErro = '';
    delete ficha.retrato;
    if (uiId) await apagarRetrato(uiId);
  }

  // ---------- subir de nível ----------
  let subindo = $state(false);
  let rascunhoNivelTick = $state(0); // sobe quando o rascunho do assistente muda (o botão mostra "Continuar")
  const xpProximo = $derived(xpDoProximoNivel(ficha, catalogo));
  const ultimoNivel = $derived(ultimoNivelDesfazivel(ficha, catalogo));
  const temRascunhoNivel = $derived.by(() => {
    void rascunhoNivelTick;
    void subindo;
    return existeRascunhoNivel(uiId);
  });
  function subirNivel() {
    editandoLayout = false;
    subindo = true;
  }
  function confirmarNivel(g: Ficha) {
    ficha = g;
    apagarRascunhoNivel(uiId);
    subindo = false;
    rascunhoNivelTick++;
  }
  async function desfazerNivel() {
    const reg = ultimoNivel;
    if (!reg) return;
    const nome = catalogo.classes[reg.classe]?.nome ?? reg.classe;
    if (!(await confirmar({ titulo: 'Desfazer nível', texto: `Desfazer o nível ${reg.nivel} (${nome})? Os ganhos desse nível (poder, magias, PV e PM) são removidos.`, confirmar: 'Desfazer nível', perigo: true }))) return;
    const g = desfazerUltimoNivel($state.snapshot(ficha) as Ficha, catalogo);
    if (g) ficha = g;
  }

  // ---------- arquivo ----------
  async function importar(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const arq = input.files?.[0];
    if (!arq) return;
    try {
      onimportar(semRetrato(fichaDeJson(await arq.text()))); // a imagem é um arquivo local: não vem junto
    } catch (err) {
      void avisar({ titulo: 'Não foi possível importar', texto: (err as Error).message });
    }
    input.value = '';
  }
  async function nova() {
    if (!(await confirmar({ titulo: 'Nova ficha', texto: 'Descartar a ficha atual e começar uma nova?', confirmar: 'Descartar e começar nova', perigo: true }))) return;
    ficha = fichaNova();
    if (uiId) void apagarRetrato(uiId);
  }

  const ctx: FichaCtx = {
    get ficha() { return ficha; },
    get d() { return d; },
    get contas() { return contas; },
    alternarContas,
    get modo() { return modo; },
    setModo,
    get layout() { return layout; },
    setLayout,
    restaurarLayout,
    get editandoLayout() { return editandoLayout; },
    setEditandoLayout,
    get cores() { return cores; },
    setCores,
    restaurarCores: () => setCores({}),
    get tema() { return tema; },
    get temaAtivo() { return temaAtivo; },
    setTema,
    get semBordas() { return semBordas; },
    setSemBordas,
    adicionarHomebrew,
    criarHomebrew,
    homebrewMudou,
    removerHomebrew,
    salvarHomebrewNaBiblioteca,
    get novoHb() { return novoHb; },
    get espacamento() { return espacamento; },
    setEspacamento,
    verAmeaca: () => (ameacaAberta = true),
    get larg() { return larg; },
    emitir,
    get temChat() { return !!onrolar; },
    get pts() { return pontos; },
    get estadoPv() { return estado; },
    passo,
    get retratoUrl() { return retratoUrl; },
    get retratoErro() { return retratoErro; },
    get retratoPode() { return retratoPode; },
    enviarRetrato,
    removerRetrato,
    get rotuloVoltar() { return rotuloVoltar; },
    voltar: () => onvoltar(),
    get podeJanela() { return !!onjanela; },
    abrirJanela: () => onjanela?.(),
    subirNivel,
    get xpProximo() { return xpProximo; },
    get temRascunhoNivel() { return temRascunhoNivel; },
    get podeDesfazerNivel() { return !!ultimoNivel; },
    desfazerNivel,
    exportar: () => baixarJson(semRetrato($state.snapshot(ficha) as Ficha)),
    importar,
    nova,
  };
  fornecerFicha(ctx);
</script>

{#snippet conta(nome: string, n: number, max: number | null)}
  <span class="limite" data-conta-limite={nome} class:alerta={max !== null && n > max}>({n}/{max ?? 'sem limite'}){#if max !== null && n > max} acima do limite do livro{/if}</span>
{/snippet}

<div class="raiz" data-tema={temaAtivo} data-sem-bordas={semBordas ? '' : undefined} data-fundo={fundoPersonalizado(cores) ? "custom" : undefined} data-bloco={cores.bloco ? "custom" : undefined} data-cores-proprias={semCores(cores) ? undefined : ''} style={estiloRaiz || undefined} role="presentation" onpointerover={sobre} onfocusin={sobre} onpointerleave={() => (dica = null)} onfocusout={() => (dica = null)} onwheel={() => (dica = null)}>
<div class="lados">
<div class="lados-grade">
<div class="ficha limitada" class:contas class:larga={modo === 'editar' && !subindo} bind:clientWidth={larg}>
<div class="folha">
  <h1 class="so-leitor">Ficha de Tormenta20</h1>

  {#if !subindo}
    <LivroARisca ligado={ficha.livroARisca !== false} onmudar={(v) => { if (v) delete ficha.livroARisca; else ficha.livroARisca = false; }} />
  {/if}

  {#if subindo}
    <SubirNivel {ficha} {uiId} onconfirmar={confirmarNivel} onsair={() => { subindo = false; rascunhoNivelTick++; }} />
  {:else if modo === 'jogar' && temaAtivo === 'classica'}
    <BarraClassica />
    <Classica />
  {:else if modo === 'jogar'}
    <LayoutGrade />
  {:else}
    <TopoClassico />
    <div class="editar-grade">
    <nav class="indice" aria-label="Partes do menu Editar">
      {#each PARTES as p (p)}<button type="button" onclick={() => irPara(p)}>{p === 'Magias (escolher as conhecidas)' ? 'Magias' : p}</button>{/each}
    </nav>
    <div class="editar" bind:this={editarEl}>
      <p class="mut dica-modo">Modo Editar: criação e ajustes do personagem. Para jogar, volte para <b>Jogar</b>.</p>

      <Cartao titulo="Identidade" aberto>
        <p>
          <label>Jogador <input type="text" bind:value={ficha.jogador} /></label>
          Nível: <b>{d.nivel}</b>
          {#if ficha.nivelManual !== null}(XP indicaria {d.nivelPorXp}){/if}
          <label>
            <input type="checkbox" checked={ficha.nivelManual !== null} onchange={(e) => (ficha.nivelManual = e.currentTarget.checked ? d.nivel : null)} />
            nível manual
          </label>
          {#if ficha.nivelManual !== null}
            <input type="number" min="1" max="20" value={ficha.nivelManual} oninput={(e) => (ficha.nivelManual = Math.min(20, Math.max(1, num(e))))} />
          {/if}
        </p>
        {#if d.niveisClasse.length > 1}<p>Classes: <b>{d.niveisClasse.map((n) => `${catalogo.classes[n.classe]?.nome} ${n.nivel}`).join(' / ')}</b></p>{/if}
        <p class="mut">O nível manual não registra escolhas (poderes, magias, classe nova): para isso use o botão "Subir de nível" da ficha. Fichas antigas continuam valendo, com todos os níveis na classe principal.</p>
        <p>
          <label>
            Divindade
            <select bind:value={ficha.divindadeId} onchange={trocarDeus}>
              <option value="">(nenhuma)</option>
              {#each Object.values(catalogo.deuses) as x}<option value={x.id}>{x.nome}</option>{/each}
            </select>
          </label>
          {#if classe && DEUSES_CLASSE[classe.id]}<small class="mut">(permitidos para {classe.nome}: {DEUSES_CLASSE[classe.id].join(', ')})</small>{/if}
        </p>
        {#if deus}
          <p>Devotos: {deus.devotos?.texto}</p>
          <p>Arma preferida: {catalogo.armas[deus.arma_preferida ?? '']?.nome ?? deus.arma_preferida ?? '—'}. Energia: {deus.canalizar_energia ?? '—'}.</p>
          <p>Obrigações e restrições: {deus.obrigacoes_restricoes}</p>
          <p>Poderes concedidos {@render conta('concedidos', ficha.poderesConcedidos.length, limiteConcedidos(ficha, d, catalogo))}:</p>
          <div class="checks" data-limite="concedidos">
            {#each concedidosDeus as p}
              <label title={p.descricao}>
                <input type="checkbox" checked={ficha.poderesConcedidos.includes(p.id)} disabled={travado(ficha.poderesConcedidos.includes(p.id), ficha.poderesConcedidos.length, limiteConcedidos(ficha, d, catalogo))} onchange={() => alternar(ficha.poderesConcedidos, p.id)} />
                {p.nome}
              </label>
            {/each}
          </div>
        {/if}
      </Cartao>

      <Cartao titulo="Atributos" resumo="valores são modificadores, como no livro" aberto>
        <table class="tab">
          <thead><tr><th>Atributo</th><th>Base</th><th>Outros</th><th>Total</th><th>Conta</th></tr></thead>
          <tbody>
            {#each ATRIBUTOS as a}
              <tr>
                <td>{NOME_ATRIBUTO[a]}</td>
                <td><input type="number" min="-5" max="10" style="width:4em" value={ficha.atributosBase[a]} oninput={(e) => (ficha.atributosBase[a] = num(e))} /></td>
                <td><input type="number" style="width:4em" value={ficha.atributosOutros[a]} oninput={(e) => (ficha.atributosOutros[a] = num(e))} /></td>
                <td class="n"><b>{d.atributos[a].total}</b></td>
                <td class="mut">{d.atributos[a].texto}</td>
              </tr>
            {/each}
          </tbody>
        </table>
        <p>Compra de pontos (10 pontos): {compra === null ? 'valores fora da tabela (rolagem?)' : `${compra} gastos`}</p>
      </Cartao>

      <Cartao titulo="Raça" etiqueta={raca?.nome ?? ''} aberto>
        <p>
          <label>
            Raça
            <select bind:value={ficha.racaId} onchange={trocarRaca}>
              {#each Object.values(catalogo.racas) as x}<option value={x.id}>{x.nome}</option>{/each}
            </select>
          </label>
          Tamanho: {nomeTamanho(d.tamanho)}; deslocamento {d.deslocamento.total} m.
          {#if d.sentidos.length}Sentidos: {d.sentidos.join(', ')}.{/if}
        </p>
        {#if escolhaAtributoRaca}
          <p>Atributos da raça (escolha {escolhaAtributoRaca.quantidade}, +{escolhaAtributoRaca.valor} cada{excluirRaca.length ? `, exceto ${excluirRaca.join(', ')}` : ''}) {@render conta('raca-atributos', ficha.racaAtributos.length, escolhaAtributoRaca.quantidade as number)}:</p>
          <div class="checks" data-limite="raca-atributos">
            {#each ATRIBUTOS.filter((a) => !excluirRaca.includes(a)) as a}
              <label><input type="checkbox" checked={ficha.racaAtributos.includes(a)} disabled={travado(ficha.racaAtributos.includes(a), ficha.racaAtributos.length, escolhaAtributoRaca.quantidade as number)} onchange={() => alternar(ficha.racaAtributos, a)} /> {NOME_ATRIBUTO[a]}</label>
            {/each}
          </div>
        {/if}
        {#each escolhasDaRaca as { k, e }}
          <p>Escolha de {k === '_raca' ? raca.nome : k} {@render conta('raca-escolha', (ficha.racaEscolhas[k] ?? []).length, e.quantidade as number)}:</p>
          <div class="checks" data-limite="raca-escolha">
            {#each opcoesDe(e) as o, i}
              <label><input type="checkbox" checked={(ficha.racaEscolhas[k] ?? []).includes(i)} disabled={travado((ficha.racaEscolhas[k] ?? []).includes(i), (ficha.racaEscolhas[k] ?? []).length, e.quantidade as number)} onchange={() => marcarEscolha(k, i)} /> {o.rotulo}</label>
            {/each}
          </div>
        {/each}
        {#if ehHumano}
          <p><label><input type="checkbox" bind:checked={ficha.versatilTroca} /> Versátil: trocar uma das perícias por um poder geral</label></p>
        {/if}
        {#if escRaca.pericias > 0 || ficha.racaPericias.length}
          <p>
            Perícias da raça ({escRaca.pericias}):
            {#each Array(escRaca.pericias) as _, i}
              <select value={ficha.racaPericias[i] ?? ''} onchange={(e) => setIdx(ficha.racaPericias, i, e.currentTarget.value)}>
                <option value="">(escolher)</option>
                {#each catalogo.pericias as p}<option value={p.id}>{p.nome}</option>{/each}
              </select>
            {/each}
          </p>
        {/if}
        {#if escRaca.poderes > 0 || ficha.racaPoderes.length}
          <p>
            Poderes gerais da raça ({escRaca.poderes}):
            {#each Array(escRaca.poderes) as _, i}
              <select value={ficha.racaPoderes[i] ?? ''} onchange={(e) => setIdx(ficha.racaPoderes, i, e.currentTarget.value)}>
                <option value="">(escolher)</option>
                {#each poderesGeraisLista as p}<option value={p.id}>{p.nome}</option>{/each}
              </select>
            {/each}
          </p>
        {/if}
        {#if d.notasRaca.length}<p class="mut">Bônus condicionais e outros efeitos raciais: {d.notasRaca.join('; ')}</p>{/if}
      </Cartao>

      <Cartao titulo="Origem" etiqueta={origem?.nome ?? ''} aberto>
        <p>
          <label>
            Origem
            <select bind:value={ficha.origemId} onchange={trocarOrigem}>
              {#each Object.values(catalogo.origens) as x}<option value={x.id}>{x.nome}</option>{/each}
            </select>
          </label>
        </p>
        {#if origem}
          <p>Benefícios {@render conta('origem', ficha.origemBeneficios.length, BENEFICIOS_ORIGEM)}:</p>
          <ul class="sem-marcador" data-limite="origem">
            {#each beneficios as b}
              <li>
                <label>
                  <input type="checkbox" checked={ficha.origemBeneficios.includes(b.chave)} disabled={travado(ficha.origemBeneficios.includes(b.chave), ficha.origemBeneficios.length, BENEFICIOS_ORIGEM)} onchange={() => alternar(ficha.origemBeneficios, b.chave)} />
                  {#if b.tipo === 'pericia'}perícia {nomePericia(b.id ?? '')}{b.especializacao ? ` (${b.especializacao})` : ''}
                  {:else if b.tipo === 'poder'}poder {catalogo.poderes[b.id ?? '']?.nome ?? origem.poder_unico?.nome ?? b.id}
                  {:else if b.tipo === 'escolhaPericia'}uma perícia à escolha
                  {:else}um poder à escolha ({b.categoria}){/if}
                </label>
                {#if b.tipo === 'escolhaPericia' && ficha.origemBeneficios.includes('ep')}
                  <select bind:value={ficha.origemEscolhas.ep}>
                    <option value="">(escolher)</option>
                    {#each catalogo.pericias as p}<option value={p.id}>{p.nome}</option>{/each}
                  </select>
                {/if}
                {#if b.tipo === 'escolhaPoder' && ficha.origemBeneficios.includes(b.chave)}
                  <select bind:value={ficha.origemEscolhas[b.chave]}>
                    <option value="">(escolher)</option>
                    {#each poderesGeraisLista.filter((p) => p.categoria === b.categoria) as p}<option value={p.id}>{p.nome}</option>{/each}
                  </select>
                {/if}
              </li>
            {/each}
          </ul>
          {#if origem.poder_unico}<p>Poder exclusivo da origem: <b>{origem.poder_unico.nome}</b> — {origem.poder_unico.descricao}</p>{/if}
          {#if origem.itens?.length}
            <p>Itens da origem: {origem.itens.map((i) => i.texto).join('; ')} <button type="button" onclick={itensDaOrigem}>adicionar ao inventário</button></p>
          {/if}
        {/if}
      </Cartao>

      <Cartao titulo="Classe" etiqueta={classe?.nome ?? ''} aberto>
        <p>
          <label>
            Classe
            <select bind:value={ficha.classeId} onchange={trocarClasse}>
              {#each Object.values(catalogo.classes) as x}<option value={x.id}>{x.nome}</option>{/each}
            </select>
          </label>
          {#if classe}<small class="mut">PV: {classe.pv.inicial} (+Con) no 1º nível, +{classe.pv.por_nivel} (+Con) por nível; PM: {classe.pm_por_nivel} por nível. Atributo-chave: {classe.atributo_chave}.</small>{/if}
        </p>
        {#if classe}
          {#each ous as ou, i}
            <p>
              Perícia de classe ({ou.ou.map(nomePericia).join(' ou ')}):
              {#each ou.ou as id}
                <label><input type="radio" name={'ou' + i} checked={ficha.classePericiaOu.includes(id)} onchange={() => (ficha.classePericiaOu = [...ficha.classePericiaOu.filter((x) => !ou.ou.includes(x)), id])} /> {nomePericia(id)}</label>
              {/each}
            </p>
          {/each}
          <p>
            Perícias fixas: {classe.pericias.fixas.filter((x) => typeof x === 'string').map((x) => nomePericia(x as string)).join(', ')}.
            Escolha {@render conta('classe', ficha.classePericias.length, classe.pericias.escolha.quantidade)}:
          </p>
          <div class="checks" data-limite="classe">
            {#each classe.pericias.escolha.opcoes as id}
              <label><input type="checkbox" checked={ficha.classePericias.includes(id)} disabled={travado(ficha.classePericias.includes(id), ficha.classePericias.length, classe.pericias.escolha.quantidade)} onchange={() => alternar(ficha.classePericias, id)} /> {nomePericia(id)}</label>
            {/each}
          </div>
          {#if ficha.classeId === 'arcanista'}
            <p>
              Caminho do arcanista:
              {#each ['mago', 'bruxo', 'feiticeiro'] as c}
                <label><input type="radio" name="caminho" checked={ficha.caminhoArcanista === c} onchange={() => (ficha.caminhoArcanista = c as typeof ficha.caminhoArcanista)} /> {cap(c)}</label>
              {/each}
              (atributo-chave: {c_attr(ficha.caminhoArcanista)})
            </p>
          {/if}
          <p>Proficiências: {d.proficiencias.join('; ') || '—'}</p>
        {/if}
        <p>
          <label>Especialização de Ofício <input type="text" bind:value={ficha.oficioEspecializacao} /></label>
        </p>
        <Cartao titulo="Perícias treinadas extras" resumo="{ficha.periciasExtras.length}/{limitePericiasExtras(ficha, d)} marcadas (Inteligência positiva, poderes...)">
          <p>Perícias extras {@render conta('extras', ficha.periciasExtras.length, limitePericiasExtras(ficha, d))}</p>
          <div class="checks" data-limite="extras">
            {#each catalogo.pericias as p}
              <label><input type="checkbox" checked={ficha.periciasExtras.includes(p.id)} disabled={travado(ficha.periciasExtras.includes(p.id), ficha.periciasExtras.length, limitePericiasExtras(ficha, d))} onchange={() => alternar(ficha.periciasExtras, p.id)} /> {p.nome}</label>
            {/each}
          </div>
        </Cartao>
      </Cartao>

      <Cartao titulo="Poderes de classe" resumo="{d.slotsPoderClasse} no nível {d.nivel}" aberto>
        {#if d.slotsPoderClasse === 0}<p>Nenhum poder de classe neste nível.</p>{/if}
        <p class="mut">Cada poder de classe pode ser trocado por um poder geral. Para subir de nível com as escolhas registradas, use "Subir de nível" na ficha.</p>
        {#each d.niveisClasse.filter((n) => n.slots > 0) as n}
          {#if d.niveisClasse.length > 1}<h4>{catalogo.classes[n.classe]?.nome} (nível {n.nivel})</h4>{/if}
          {#each Array(n.slots) as _, i}
            {@const slot = slotDe(n.classe, i)}
            {@const chave = n.classe + ':' + i}
            {@const ehGeral = !!slot?.id && !catalogo.classes[n.classe]?.poderes.some((p) => p.id === slot.id)}
            {@const geral = trocaGeral[chave] ?? ehGeral}
            <p>
              Poder {i + 1}:
              <label><input type="checkbox" checked={geral} onchange={(e) => { trocaGeral[chave] = e.currentTarget.checked; if (!e.currentTarget.checked && ehGeral) setSlotClasse(n.classe, i, ''); }} /> poder geral</label>
              {#if geral}
                <select value={slot?.id ?? ''} aria-label="Poder geral no lugar do de classe" onchange={(e) => setSlotClasse(n.classe, i, e.currentTarget.value)}>
                  <option value="">(escolher)</option>
                  {#each categoriasGerais as cg}
                    <optgroup label={cap(cg)}>
                      {#each poderesGeraisLista.filter((p) => p.categoria === cg) as p}<option value={p.id}>{p.nome}</option>{/each}
                    </optgroup>
                  {/each}
                </select>
              {:else}
                <select value={slot?.id ?? ''} aria-label="Poder de classe" onchange={(e) => setSlotClasse(n.classe, i, e.currentTarget.value)}>
                  <option value="">(escolher)</option>
                  {#each catalogo.classes[n.classe]?.poderes ?? [] as p}<option value={p.id}>{p.nome}</option>{/each}
                </select>
              {/if}
              {#if slot?.id === 'aumento-de-atributo'}
                +1 em
                <select value={slot.atributo ?? 'for'} onchange={(e) => setSlotAtributo(n.classe, i, e.currentTarget.value as AtributoId)}>
                  {#each ATRIBUTOS as a}<option value={a}>{NOME_ATRIBUTO[a]}</option>{/each}
                </select>
              {/if}
              {#if slot?.id && prereqDe(slot.id)}<b class="alerta">(pré-requisito não cumprido: {prereqDe(slot.id).join('; ')})</b>{/if}
            </p>
          {/each}
        {/each}
      </Cartao>

      <Cartao titulo="Ajustes manuais e tamanho">
        <p>Tamanho: <b>{nomeTamanho(d.tamanho)}</b></p>
        <p class="mut">Somados ao valor calculado (PV, PM e Defesa).</p>
        <p>
          <label>PV <input type="number" style="width:5em" value={ficha.outrosPv} oninput={(e) => (ficha.outrosPv = num(e))} /></label>
          <label>PM <input type="number" style="width:5em" value={ficha.outrosPm} oninput={(e) => (ficha.outrosPm = num(e))} /></label>
          <label>Defesa <input type="number" style="width:5em" value={ficha.outrosDefesa} oninput={(e) => (ficha.outrosDefesa = num(e))} /></label>
        </p>
      </Cartao>

      <Cartao titulo="Equipamento" resumo="{ficha.armas.length} armas">
        <p>
          <label>
            Armadura
            <select value={ficha.armadura?.id ?? ''} onchange={(e) => (ficha.armadura = e.currentTarget.value ? { id: e.currentTarget.value, mods: [] } : null)}>
              <option value="">(nenhuma)</option>
              {#each armaduras as a}<option value={a.id}>{a.nome} ({a.tipo}, Def +{a.defesa}, pen. {a.penalidade}, {a.espacos} esp.)</option>{/each}
            </select>
          </label>
          <label>
            Escudo
            <select value={ficha.escudo?.id ?? ''} onchange={(e) => (ficha.escudo = e.currentTarget.value ? { id: e.currentTarget.value, mods: [] } : null)}>
              <option value="">(nenhum)</option>
              {#each escudos as a}<option value={a.id}>{a.nome} (Def +{a.defesa}, pen. {a.penalidade})</option>{/each}
            </select>
          </label>
        </p>
        {#if ficha.armadura}
          <p>Melhorias {@render conta('melhorias-armadura', nMelhorias(ficha.armadura), MELHORIAS_POR_ITEM)} e encantos {@render conta('encantos-armadura', nEncantos(ficha.armadura), ENCANTOS_POR_ITEM)} da armadura:</p>
          <div class="checks" data-limite="melhorias-armadura">
            {#each [...melhoriasArmadura, ...encantosArmadura] as m}
              <label title={m.descricao}><input type="checkbox" checked={ficha.armadura.mods.includes(m.id)} disabled={modTravado(ficha.armadura, m.id)} onchange={() => alternarEquip(ficha.armadura!, m.id)} /> {m.nome}</label>
            {/each}
          </div>
        {/if}
        {#if ficha.escudo}
          <p>Melhorias do escudo {@render conta('melhorias-escudo', nMelhorias(ficha.escudo), MELHORIAS_POR_ITEM)}:</p>
          <div class="checks" data-limite="melhorias-escudo">
            {#each melhoriasArmadura as m}
              <label title={m.descricao}><input type="checkbox" checked={ficha.escudo.mods.includes(m.id)} disabled={modTravado(ficha.escudo, m.id)} onchange={() => alternarEquip(ficha.escudo!, m.id)} /> {m.nome}</label>
            {/each}
          </div>
        {/if}
        <p>
          Armadura: {d.armaduraEscudo.armadura}{d.armaduraEscudo.proficienteArmadura ? '' : ' (SEM proficiência)'}; escudo: {d.armaduraEscudo.escudo}{d.armaduraEscudo.proficienteEscudo ? '' : ' (SEM proficiência)'}; penalidade total {d.armaduraEscudo.penalidade}.
        </p>
        <p>
          <label>Adicionar arma
            <select onchange={addArma}>
              <option value="">(escolher)</option>
              {#each Object.values(catalogo.armas) as a}<option value={a.id}>{a.nome} ({a.proficiencia}, {a.dano})</option>{/each}
            </select>
          </label>
        </p>
        {#each ficha.armas as arma, i}
          <div class="arma-ed">
            <b>{catalogo.armas[arma.id]?.nome}</b>
            <button type="button" onclick={() => ficha.armas.splice(i, 1)}>remover</button>
            <p>Melhorias {@render conta(`melhorias-arma-${i}`, nMelhorias(arma), MELHORIAS_POR_ITEM)} e encantos {@render conta(`encantos-arma-${i}`, nEncantos(arma), ENCANTOS_POR_ITEM)}:</p>
            <div class="checks" data-limite="melhorias-arma-{i}">
              {#each [...melhoriasArma, ...encantosArma] as m}
                <label title={m.descricao}><input type="checkbox" checked={arma.mods.includes(m.id)} disabled={modTravado(arma, m.id)} onchange={() => alternarEquip(arma, m.id)} /> {m.nome}</label>
              {/each}
            </div>
          </div>
        {/each}
      </Cartao>

      <Cartao titulo="Itens e inventário" resumo="carga {d.carga.usados} / {d.carga.limite}">
        <ItensEditor />
      </Cartao>

      <Cartao titulo="Poderes gerais" resumo="{ficha.poderesGerais.length} marcados">
        <p>Poderes gerais avulsos {@render conta('gerais', ficha.poderesGerais.length, limitePoderesGerais(ficha, d))} <span class="mut">(só no lugar de um poder de classe ainda não escolhido; os da raça e da origem ficam nos campos deles)</span></p>
        <p><label>Buscar <input type="text" bind:value={buscaPoder} /></label></p>
        {#each categoriasGerais as cat}
          <Cartao titulo={cap(cat)} resumo={String(poderesGeraisLista.filter((p) => p.categoria === cat).length)}>
            <ul class="sem-marcador">
              {#each poderesGeraisLista.filter((p) => p.categoria === cat && casa(p.nome, buscaPoder)) as p}
                <li>
                  <label>
                    <input type="checkbox" checked={ficha.poderesGerais.includes(p.id)} disabled={travado(ficha.poderesGerais.includes(p.id), ficha.poderesGerais.length, limitePoderesGerais(ficha, d))} onchange={() => alternar(ficha.poderesGerais, p.id)} />
                    <b>{p.nome}</b>
                  </label>
                  {#if prereqDe(p.id) && ficha.poderesGerais.includes(p.id)}<b class="alerta">(pré-requisito não cumprido: {prereqDe(p.id).join('; ')})</b>{/if}
                  <span class="mut">— {p.descricao}</span>
                </li>
              {/each}
            </ul>
          </Cartao>
        {/each}
      </Cartao>

      <Cartao titulo="Magias (escolher as conhecidas)" resumo={d.conjuradores.length ? `${ficha.magiasIds.length} conhecidas` : 'a classe não conjura'}>
        {#if !d.conjuradores.length}
          <p>A classe escolhida não conjura magias.</p>
        {:else}
          {#each d.conjuradores as cj}
            <p>
              <b>{catalogo.classes[cj.classe]?.nome}</b> {cj.nivelClasse}: tradição {cj.tradicao}; atributo-chave {cj.atributo ? NOME_ATRIBUTO[cj.atributo] : '—'}; círculo máximo {cj.circuloMax}º;
              conhece {cj.conhecidas ?? '—'} magia(s); CD {cj.cd ?? '—'}.
            </p>
            <p class="mut">{catalogo.classes[cj.classe]?.magias?.magias_conhecidas}</p>
          {/each}
          <p>Magias marcadas {@render conta('magias', ficha.magiasIds.length, limiteMagias(ficha, d))}</p>
          {#if comEscolas}
            <p>Escolas {@render conta('escolas', ficha.escolasMagia.length, ESCOLAS_MAGIA)}:</p>
            <div class="checks" data-limite="escolas">
              {#each escolasTodas as e}
                <label><input type="checkbox" checked={ficha.escolasMagia.includes(e)} disabled={travado(ficha.escolasMagia.includes(e), ficha.escolasMagia.length, ESCOLAS_MAGIA)} onchange={() => alternar(ficha.escolasMagia, e)} /> {e}</label>
              {/each}
            </div>
          {/if}
          <p>
            <label>Buscar <input type="text" bind:value={buscaMagia} /></label>
            <label>Círculo
              <select bind:value={circuloFiltro}>
                <option value={0}>todos</option>
                {#each [1, 2, 3, 4, 5] as c}<option value={c}>{c}º</option>{/each}
              </select>
            </label>
            <small class="mut">({magiasDisponiveis.length} magias{Object.keys(catalogo.magias).length ? '' : ' - carregando...'})</small>
          </p>
          <div class="checks col1" data-limite="magias">
            {#each magiasDisponiveis as m}
              <label title={m.descricao}>
                <input type="checkbox" checked={ficha.magiasIds.includes(m.id)} disabled={travado(ficha.magiasIds.includes(m.id), ficha.magiasIds.length, limiteMagias(ficha, d))} onchange={() => alternar(ficha.magiasIds, m.id)} />
                {m.circulo}º {m.nome} <span class="mut">({m.escola}, {m.pm} PM)</span>
                {#if escolasPermitidas && !ficha.escolasMagia.includes(cap(m.escola))}<b class="alerta">[fora das escolas escolhidas]</b>{/if}
              </label>
            {/each}
          </div>
        {/if}
      </Cartao>
    </div>
    </div>
  {/if}
</div>
</div>
  {#if !subindo}
    <aside class="lateral" aria-label="Outras vistas do personagem">
      <button type="button" onclick={() => (painel = 'jogador')}>Ver como jogador</button>
      <button type="button" onclick={() => (ameacaAberta = true)}>Ver como ameaça</button>
      <button type="button" onclick={() => (painel = 'historia')}>Anotações e história</button>
    </aside>
  {/if}
</div>
</div>

{#if painel === 'jogador'}
  <JanelaPainel titulo="Ver como jogador" onfechar={() => (painel = null)}>
    <Diario
      fichas={[]}
      vinculada={{ id: uiId ?? '', ficha } as never}
      soResumo
      lancaveis={new Set(d.magias.filter((m) => podeLancar(magiaDoCatalogo(catalogo, m.id))).map((m) => m.id))}
      onlancar={onrolar ? (id) => emitir({ titulo: catalogo.magias[id]?.nome as string, linhas: [], magia: id }) : undefined}
      onvincular={() => {}}
      onpericia={(p) => emitir(rolarTeste(p.nome, p.calculo.total))}
      onataque={(a) => emitir(rolarAtaqueFicha(a))}
      onatributo={(nome, total) => emitir(rolarTeste(nome, total))}
      onalterar={(n) => (ficha = $state.snapshot(n) as Ficha)}
      onmensagem={(t) => emitir({ ...t, linhas: [] })}
    />
  </JanelaPainel>
{:else if painel === 'historia'}
  <JanelaPainel titulo="Anotações e história" larga onfechar={() => (painel = null)}>
    <Historia {ficha} retrato={retratoUrl} />
  </JanelaPainel>
{/if}

{#if dica}
  <div class="dica" role="tooltip" style="left:{dica.x}px; {dica.acima ? `bottom:${dica.y}px` : `top:${dica.y}px`}">{dica.texto}</div>
{/if}
<Toast itens={toasts} ondispensar={dispensar} historico={historicoRolagens} />
{#if avisoHb}<p class="hb-aviso" role="status" data-testid="hb-aviso">{avisoHb} <button type="button" onclick={() => (avisoHb = '')}>OK</button></p>{/if}
{#if ameacaAberta}
  <AmeacaPainel {ficha} {d} acento={coresEfetivas(temaAtivo, cores).acento} onfechar={() => (ameacaAberta = false)} />
{/if}
</div>

<script lang="ts" module>
  function c_attr(c: string) {
    return c === 'feiticeiro' ? 'Carisma' : 'Inteligência';
  }
</script>
