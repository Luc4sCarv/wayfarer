<script lang="ts">
  // Camada SVG sobre a grade, em coordenadas do mapa (acompanha zoom e pan). Desenhos, textos e medidas
  // persistem por mesa; Ctrl+Z / Ctrl+Y desfazem e refazem. Só o elemento em desenho é atualizado a cada movimento.
  import { untrack } from 'svelte';
  import {
    anotacaoEm, aplicarEstilo, caixaComTraco, caminho, compartilhavel, criarDesenho, criarMedida, criarTexto, cssDaFonte, manterProporcao,
    moverAnotacao, pontaSeta, MAX_ANOTACOES, MAX_DESENHOS_POR_MENSAGEM, MAX_TEXTO_DESENHO, removerAnotacao, substituirAnotacao,
    type Anotacao, type AnotacaoTexto, type ConfigFerramentas, type Estilo, type EstiloTexto, type OpDesenho, type Pt,
  } from './anotacoes';
  import { desfazer, novoHistorico, refazer, registrar, substituir } from './historico';
  import { ajustarNaGrade, contextoPadrao, formatarCelulas, formatarDistancia, medirNaGrade, trianguloCone, type EventoMedicao, type FormaRegua } from './regua';
  import type { ContextoGrade } from './geometria';
  import { carregarAnotacoes, salvarAnotacoes } from '../armazenamentoApp';
  import type { VistaMapa } from './mapa';
  import { desenhosNaArea } from './selecaoArea';
  import type { Retangulo } from './tokens';

  type Ferr = 'selecionar' | 'mao' | 'desenhar' | 'borracha' | 'texto' | 'regua' | 'dados' | 'fx';
  let { mesaId, vista, ferr, config, grade = contextoPadrao(), onmedicao, onselecao, selIds = $bindable([]), meuId = '', ehMestre = false, compartilhados = [], autor = '', podeCompartilhar = false, onrede }: {
    mesaId: string;
    vista: VistaMapa;
    ferr: Ferr;
    config: ConfigFerramentas;
    /** grade e escala da página: a régua usa o encaixe, a regra de diagonal e a unidade dela */
    grade?: ContextoGrade;
    onmedicao?: (e: EventoMedicao) => void;
    onselecao?: (a: Anotacao | null) => void;
    /** ids dos desenhos/textos selecionados (vários, pela seleção em área) */
    selIds?: string[];
    /** quem sou eu nos desenhos compartilhados ('mestre' para o mestre; o id do perfil para o jogador) */
    meuId?: string;
    ehMestre?: boolean;
    /** os desenhos compartilhados da página (de todos; os meus também chegam por aqui, de volta do servidor) */
    compartilhados?: Anotacao[];
    /** meu nome, gravado nos desenhos que compartilho */
    autor?: string;
    /** dá para compartilhar agora (mestre, ou jogador conectado à mesa); com `config.paraTodos` ligado o desenho novo é compartilhado */
    podeCompartilhar?: boolean;
    /** o que mudou nos compartilhados: a mesa aplica na página do mestre e/ou manda ao servidor */
    onrede?: (op: OpDesenho) => void;
  } = $props();

  // ---------- estado ----------
  // svelte-ignore state_referenced_locally
  // O histórico guarda "o que é meu": os locais e os compartilhados que EU fiz (dono = eu). Os dos outros vêm de `compartilhados`.
  // Desfazer/refazer mexe nos meus; a diferença entre antes e depois dos compartilhados vai à mesa (`sincronizar`): Ctrl+Z vale para todos.
  // svelte-ignore state_referenced_locally
  let hist = $state.raw(novoHistorico<Anotacao[]>([...carregarAnotacoes(mesaId), ...compartilhados.filter((a) => a.dono === meuId)]));
  const lista = $derived(hist.atual);
  /** desenhos compartilhados de outras pessoas; o mestre (e só ele) mexe neles */
  const outros = $derived(compartilhados.filter((a) => a.dono !== meuId));
  /** arrasto em andamento de um desenho alheio (mestre) e os que a borracha já tocou: só na tela até soltar */
  let previas = $state.raw<Record<string, Anotacao>>({});
  let ocultos = $state.raw<Set<string>>(new Set());
  const outrosVisiveis = $derived(outros.filter((a) => !ocultos.has(a.id)).map((a) => previas[a.id] ?? a));
  /** tudo o que aparece */
  const visiveis = $derived([...outrosVisiveis, ...lista]);
  /** o que esta pessoa pode selecionar, mover e apagar: os meus, e (mestre) os de todos */
  const editaveis = $derived(ehMestre ? visiveis : lista);
  const meu = (a: Anotacao) => !a.dono || a.dono === meuId;
  /** a anotação selecionada quando há UMA só (os painéis de Texto/Desenho valem para ela) */
  const selecionada = $derived(selIds.length === 1 ? (editaveis.find((a) => a.id === selIds[0]) ?? null) : null);
  type Rasc =
    | { tipo: 'desenho'; forma: ConfigFerramentas['forma']; pontos: Pt[]; estilo: Estilo }
    | { tipo: 'regua'; forma: FormaRegua; a: Pt; b: Pt };
  let rasc = $state.raw<Rasc | null>(null);
  type Editor = { id: string | null; x: number; y: number; texto: string };
  let editor = $state<Editor | null>(null);
  let svg: SVGSVGElement | undefined = $state();
  let cancelarAtual: (() => void) | null = null;

  const z = $derived(vista.zoom);
  const ativa = $derived(ferr === 'selecionar' || ferr === 'desenhar' || ferr === 'borracha' || ferr === 'texto' || ferr === 'regua');
  const cursor = $derived(ferr === 'selecionar' ? 'default' : ferr === 'borracha' ? 'cell' : ferr === 'texto' ? 'text' : 'crosshair');

  const lotes = <T,>(l: T[]): T[][] => Array.from({ length: Math.ceil(l.length / MAX_DESENHOS_POR_MENSAGEM) }, (_, i) => l.slice(i * MAX_DESENHOS_POR_MENSAGEM, (i + 1) * MAX_DESENHOS_POR_MENSAGEM));
  /** os meus compartilhados que o servidor já confirmou (apareceram de volta na página) e a última versão que a mesa tinha de cada um */
  const confirmados = new Set<string>();
  const visto = new Map<string, string>();
  /** manda à mesa o que mudou nos MEUS compartilhados entre dois estados da lista */
  function sincronizar(antes: Anotacao[], depois: Anotacao[]) {
    if (!onrede) return;
    const A = new Map(antes.filter((x) => x.dono).map((x) => [x.id, x]));
    const D = new Map(depois.filter((x) => x.dono).map((x) => [x.id, x]));
    const novos: Anotacao[] = [];
    const mudados: Anotacao[] = [];
    const apagados: string[] = [];
    for (const [id, d] of D) {
      const a = A.get(id);
      if (!a) novos.push(d);
      else if (a !== d && JSON.stringify(a) !== JSON.stringify(d)) mudados.push(d);
    }
    for (const id of A.keys()) if (!D.has(id)) apagados.push(id);
    for (const x of novos) {
      confirmados.delete(x.id);
      visto.delete(x.id);
    }
    if (apagados.length) onrede({ tipo: 'apagar', ids: apagados });
    for (const l of lotes(novos)) onrede({ tipo: 'novo', desenhos: l });
    for (const l of lotes(mudados)) onrede({ tipo: 'mudar', desenhos: l });
  }
  const salvarLocais = () => salvarAnotacoes(mesaId, hist.atual.filter((a) => !a.dono));
  function confirmar(nova: Anotacao[]) {
    const antes = hist.atual;
    hist = registrar(hist, nova);
    salvarLocais();
    sincronizar(antes, hist.atual);
  }
  function aplicarHist(h: typeof hist) {
    const antes = hist.atual;
    hist = h;
    salvarLocais();
    sincronizar(antes, hist.atual);
  }
  /** desenhos de OUTRAS pessoas (só o mestre): vão direto à mesa, sem passar pelo histórico (Ctrl+Z desfaz o que é meu) */
  function mudarOutros(novos: Anotacao[]) {
    if (ehMestre && novos.length) for (const l of lotes(novos)) onrede?.({ tipo: 'mudar', desenhos: l });
  }
  function apagarOutros(ids: string[]) {
    if (ehMestre && ids.length) onrede?.({ tipo: 'apagar', ids });
  }
  /** deixa o desenho novo como compartilhado, se "Para todos" está ligado e dá para compartilhar */
  const comDono = <T extends Anotacao>(a: T): T => ({ ...a, dono: meuId, autor, ...(a.tipo === 'texto' ? { texto: a.texto.slice(0, MAX_TEXTO_DESENHO) } : {}) });
  const semDono = <T extends Anotacao>(a: T): T => {
    const { dono: _d, autor: _a, ...resto } = a;
    return resto as T;
  };
  const marcar = <T extends Anotacao>(a: T): T => (config.paraTodos && podeCompartilhar && compartilhavel(a) ? comDono(a) : a);

  // a mesa mexeu em algo meu (o mestre apagou ou moveu): acompanha, sem criar passo no histórico
  $effect(() => {
    const remotos = new Map(compartilhados.filter((a) => a.dono === meuId).map((a) => [a.id, a]));
    untrack(() => {
      const mudouNaMesa = new Set<string>();
      for (const [id, r] of remotos) {
        const j = JSON.stringify(r);
        if (visto.has(id) && visto.get(id) !== j) mudouNaMesa.add(id);
        visto.set(id, j);
        confirmados.add(id);
      }
      // sumiu da página depois de confirmado: o mestre apagou. (Os que ainda não voltaram do servidor não contam.)
      const sumiram = new Set(hist.atual.filter((a) => a.dono && confirmados.has(a.id) && !remotos.has(a.id)).map((a) => a.id));
      for (const id of sumiram) visto.delete(id);
      // mudou na mesa (o mestre moveu): adota. Se só o meu lado é diferente, é edição minha ainda a caminho.
      const mudaram = hist.atual.filter((a) => a.dono && mudouNaMesa.has(a.id) && JSON.stringify(a) !== JSON.stringify(remotos.get(a.id)));
      if (!sumiram.size && !mudaram.length) return;
      for (const id of sumiram) confirmados.delete(id);
      const por = new Map(mudaram.map((a) => [a.id, remotos.get(a.id)!]));
      const ajustar = (l: Anotacao[]) => l.filter((a) => !sumiram.has(a.id)).map((a) => por.get(a.id) ?? a);
      hist = { passado: hist.passado.map(ajustar), atual: ajustar(hist.atual), futuro: hist.futuro.map(ajustar) };
    });
  });

  // a seleção só existe com Selecionar/Texto; sai da lista ao ser removida (desfazer, excluir)
  $effect(() => {
    if (ferr !== 'selecionar' && ferr !== 'texto' && selIds.length) selIds = [];
  });
  $effect(() => {
    if (selIds.length && selIds.some((id) => !editaveis.some((a) => a.id === id))) selIds = selIds.filter((id) => editaveis.some((a) => a.id === id));
  });
  $effect(() => {
    onselecao?.(selecionada);
  });

  /** muda os desenhos de `ids`: os meus no histórico, os de outras pessoas (mestre) direto na mesa */
  function transformar(ids: readonly string[], f: (a: Anotacao) => Anotacao) {
    const alvo = new Set(ids);
    if (lista.some((a) => alvo.has(a.id))) confirmar(lista.map((a) => (alvo.has(a.id) ? f(a) : a)));
    mudarOutros(outros.filter((a) => alvo.has(a.id)).map(f));
  }
  export function aplicarEstiloSelecionado(patch: Partial<Estilo> & Partial<EstiloTexto>) {
    if (!selIds.length) return;
    transformar(selIds, (a) => aplicarEstilo(a, patch));
  }
  /** os desenhos que esta pessoa pode mexer (para copiar e para a seleção em grupo) */
  export const todas = () => editaveis;
  /** ids dos desenhos que encostam na área (px do mapa) */
  export const idsNaArea = (r: Retangulo) => desenhosNaArea(editaveis, r);
  /** move vários de uma vez, num único passo do histórico */
  export function moverIds(ids: readonly string[], dx: number, dy: number) {
    if (!ids.length || (dx === 0 && dy === 0)) return;
    transformar(ids, (a) => moverAnotacao(a, dx, dy));
  }
  export function apagarIds(ids: readonly string[]) {
    const alvo = new Set(ids);
    const minhas = lista.some((a) => alvo.has(a.id));
    const alheios = ehMestre ? outros.filter((a) => alvo.has(a.id)).map((a) => a.id) : [];
    if (!minhas && !alheios.length) return;
    if (minhas) confirmar(lista.filter((a) => !alvo.has(a.id)));
    apagarOutros(alheios);
    selIds = selIds.filter((id) => !alvo.has(id));
  }
  /** cola anotações já prontas (ids novos) e as deixa selecionadas; seguem o "Para todos" de agora */
  export function colarAnotacoes(novas: Anotacao[]) {
    if (!novas.length) return;
    const prontas = novas.map((a) => marcar(semDono(a)));
    confirmar([...lista, ...prontas].slice(-MAX_ANOTACOES));
    selIds = prontas.map((a) => a.id);
  }
  /** compartilha (ou deixa só para mim) os meus desenhos de `ids` */
  export function compartilharIds(ids: readonly string[], compartilhar: boolean) {
    if (compartilhar && !podeCompartilhar) return;
    const alvo = new Set(ids);
    const muda = (a: Anotacao) => alvo.has(a.id) && compartilhavel(a) && (compartilhar ? !a.dono : a.dono === meuId);
    if (!lista.some(muda)) return;
    confirmar(lista.map((a) => (muda(a) ? (compartilhar ? comDono(a) : semDono(a)) : a)));
  }
  /** o desenho de `id` (que esta pessoa pode mexer), para o menu de contexto */
  export const desenhoPorId = (id: string): Anotacao | null => editaveis.find((a) => a.id === id) ?? null;

  // ---------- coordenadas ----------
  function pontoMapa(e: { clientX: number; clientY: number }): Pt {
    const r = svg!.getBoundingClientRect();
    return { x: (e.clientX - r.left - vista.x) / z, y: (e.clientY - r.top - vista.y) / z };
  }
  const tol = () => 6 / z;

  // ---------- arrasto genérico (pointer capture) ----------
  function arrastar(e: PointerEvent, mover: (ev: PointerEvent) => void, soltar: (ev: PointerEvent) => void, cancelar: () => void) {
    const alvo = e.currentTarget as Element;
    alvo.setPointerCapture(e.pointerId);
    const fim = () => {
      alvo.removeEventListener('pointermove', onMove as EventListener);
      alvo.removeEventListener('pointerup', onUp as EventListener);
      alvo.removeEventListener('pointercancel', onCancel);
      cancelarAtual = null;
    };
    const onMove = (ev: PointerEvent) => mover(ev);
    const onUp = (ev: PointerEvent) => {
      fim();
      soltar(ev);
    };
    const onCancel = () => {
      fim();
      cancelar();
    };
    cancelarAtual = () => {
      fim();
      cancelar();
    };
    alvo.addEventListener('pointermove', onMove as EventListener);
    alvo.addEventListener('pointerup', onUp as EventListener);
    alvo.addEventListener('pointercancel', onCancel);
  }

  // ---------- ponteiro ----------
  function descer(e: PointerEvent) {
    if (e.button !== 0) return; // botão do meio: o mapa trata (pan)
    if (editor) {
      fecharEditor(true);
      return;
    }
    const p = pontoMapa(e);
    if (ferr === 'selecionar') selecionarEArrastar(e, p);
    else if (ferr === 'desenhar') desenhar(e, p);
    else if (ferr === 'borracha') apagarArrastando(e, p);
    else if (ferr === 'texto') textoClique(e, p);
    else if (ferr === 'regua') medirArrastando(e, p);
  }

  function selecionarEArrastar(e: PointerEvent, p: Pt) {
    const alvo = anotacaoEm(editaveis, p, tol());
    selIds = alvo ? [alvo.id] : [];
    if (!alvo) return;
    e.preventDefault();
    const inicial = hist.atual;
    const original = alvo;
    const alheio = !meu(alvo); // desenho de outra pessoa (só o mestre chega aqui): anda só na tela até soltar
    let moveu = false;
    arrastar(
      e,
      (ev) => {
        const q = pontoMapa(ev);
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        if (!moveu && Math.hypot(dx, dy) * z < 3) return; // evita mover num clique
        moveu = true;
        if (alheio) previas = { [original.id]: moverAnotacao(original, dx, dy) };
        else hist = substituir(hist, substituirAnotacao(inicial, moverAnotacao(original, dx, dy)));
      },
      () => {
        if (alheio) {
          const nova = previas[original.id];
          previas = {};
          if (moveu && nova) mudarOutros([nova]);
          return;
        }
        // um único passo no histórico, mesmo com muitos movimentos
        hist = moveu ? registrarDesde(inicial, hist.atual) : substituir(hist, inicial);
      },
      () => {
        previas = {};
        hist = substituir(hist, inicial);
      },
    );
  }
  /** Registra `final` tendo `inicial` como passado (o arrasto já trocou o atual sem criar entrada). */
  function registrarDesde(inicial: Anotacao[], final: Anotacao[]) {
    const h = registrar({ ...hist, atual: inicial }, final);
    salvarAnotacoes(mesaId, h.atual.filter((a) => !a.dono));
    sincronizar(inicial, h.atual);
    return h;
  }

  // ---------- borracha e apagar ----------
  /** id do desenho/texto/medida sob o ponto (coordenadas do mapa), para o menu de contexto */
  export function idNoPonto(p: Pt): string | null {
    return anotacaoEm(editaveis, p, tol())?.id ?? null;
  }
  export function apagarPorId(id: string) {
    apagarIds([id]);
  }
  /** apaga tudo que esta pessoa desenhou nesta mesa, inclusive o que compartilhou (Ctrl+Z desfaz) */
  export function apagarTudo() {
    if (!lista.length) return;
    confirmar([]);
    selIds = [];
  }
  /** só o mestre: apaga todos os desenhos compartilhados da página, de qualquer pessoa (os dele voltam com Ctrl+Z) */
  export function apagarCompartilhadosDeTodos() {
    if (!ehMestre) return;
    if (lista.some((a) => a.dono)) confirmar(lista.filter((a) => !a.dono));
    apagarOutros(outros.map((a) => a.id));
    selIds = [];
  }
  /** quantos desenhos compartilhados de outras pessoas há na página */
  export const totalDeOutros = () => outros.length;
  /** clique apaga o traço inteiro sob o ponteiro; arrastar apaga todos os que o ponteiro tocar (um só passo no histórico) */
  function apagarArrastando(e: PointerEvent, p: Pt) {
    e.preventDefault();
    const inicial = hist.atual;
    let atual = inicial;
    const tocados: string[] = []; // desenhos de outras pessoas (mestre) que a borracha pegou
    const tocar = (q: Pt) => {
      const alvo = anotacaoEm(ehMestre ? [...outrosVisiveis, ...atual] : atual, q, tol());
      if (!alvo) return;
      if (meu(alvo)) {
        atual = removerAnotacao(atual, alvo.id);
        hist = substituir(hist, atual);
      } else {
        tocados.push(alvo.id);
        ocultos = new Set([...ocultos, alvo.id]);
      }
    };
    tocar(p);
    arrastar(
      e,
      (ev) => tocar(pontoMapa(ev)),
      () => {
        hist = atual === inicial ? hist : registrarDesde(inicial, atual);
        apagarOutros(tocados);
        ocultos = new Set();
      },
      () => {
        ocultos = new Set();
        hist = substituir(hist, inicial);
      },
    );
  }

  function desenhar(e: PointerEvent, p: Pt) {
    e.preventDefault();
    const forma = config.forma;
    const estilo = { ...config.estilo };
    let pontos: Pt[] = [p];
    rasc = { tipo: 'desenho', forma, pontos, estilo };
    arrastar(
      e,
      (ev) => {
        const q = pontoMapa(ev);
        if (forma === 'livre') {
          const u = pontos[pontos.length - 1];
          if (Math.hypot(q.x - u.x, q.y - u.y) * z < 1.5) return;
          pontos = [...pontos, q];
        } else {
          pontos = [p, ev.shiftKey ? manterProporcao(forma, p, q) : q];
        }
        rasc = { tipo: 'desenho', forma, pontos, estilo };
      },
      () => {
        const an = criarDesenho(forma, pontos, estilo);
        rasc = null;
        if (an) confirmar([...lista, marcar(an)]);
      },
      () => (rasc = null),
    );
  }

  function medirArrastando(e: PointerEvent, p: Pt) {
    e.preventDefault();
    const { forma, ajuste, exibicao, mostrarParaOutros } = config.regua;
    const a = ajustarNaGrade(p, ajuste, grade);
    let b = a;
    rasc = { tipo: 'regua', forma, a, b };
    arrastar(
      e,
      (ev) => {
        b = ajustarNaGrade(pontoMapa(ev), ajuste, grade);
        rasc = { tipo: 'regua', forma, a, b };
      },
      () => {
        rasc = null; // instantâneo: some ao soltar
        const m = medirNaGrade(forma, a, b, grade);
        if (Math.hypot(b.x - a.x, b.y - a.y) < 2) return;
        onmedicao?.({ forma, a, b, metros: m.valor, unidade: grade.escala.unidade, celulas: m.celulas, permanente: exibicao === 'permanente', mostrarParaOutros });
        if (exibicao === 'permanente') {
          const an = criarMedida(forma, a, b);
          if (an) confirmar([...lista, an]);
        }
      },
      () => (rasc = null),
    );
  }

  // ---------- texto ----------
  function textoClique(e: PointerEvent, p: Pt) {
    const alvo = anotacaoEm(editaveis, p, tol());
    if (alvo?.tipo === 'texto') {
      selIds = [alvo.id]; // seleciona: o painel de texto passa a valer para ele
      return;
    }
    selIds = [];
    e.preventDefault();
    // adiado: o foco padrão do mousedown (logo após o pointerdown) tiraria o foco do campo recém-criado
    setTimeout(() => (editor = { id: null, x: p.x, y: p.y, texto: '' }), 0);
  }
  function duploClique(e: MouseEvent) {
    if (ferr === 'mao' || ferr === 'fx' || ferr === 'dados' || ferr === 'regua' || ferr === 'desenhar') return;
    const alvo = anotacaoEm(editaveis, pontoMapa(e), tol());
    if (alvo?.tipo !== 'texto') return;
    selIds = [alvo.id];
    editor = { id: alvo.id, x: alvo.x, y: alvo.y, texto: alvo.texto };
  }
  function fecharEditor(confirmarTexto: boolean) {
    const ed = editor;
    if (!ed) return;
    editor = null;
    if (!confirmarTexto) return;
    if (ed.id === null) {
      const novo = criarTexto(ed.x, ed.y, ed.texto, config.texto);
      if (novo) {
        const pronto = marcar(novo);
        confirmar([...lista, pronto]);
        selIds = [pronto.id];
      }
    } else {
      const atual = editaveis.find((a) => a.id === ed.id);
      if (atual?.tipo !== 'texto') return;
      if (!ed.texto.trim()) apagarIds([atual.id]);
      else if (ed.texto !== atual.texto) transformar([atual.id], (a) => ({ ...a, texto: atual.dono ? ed.texto.slice(0, MAX_TEXTO_DESENHO) : ed.texto }) as Anotacao);
    }
  }
  const estiloEditor = $derived.by(() => {
    if (!editor) return config.texto;
    const a = editor.id ? visiveis.find((x) => x.id === editor!.id) : null;
    return a?.tipo === 'texto' ? a : config.texto;
  });
  function focar(no: HTMLTextAreaElement) {
    no.focus();
    no.setSelectionRange(no.value.length, no.value.length);
  }
  function tecladoEditor(e: KeyboardEvent) {
    e.stopPropagation(); // não fecha painéis nem dispara atalhos da mesa
    if (e.key === 'Escape') {
      e.preventDefault();
      fecharEditor(false);
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      fecharEditor(true);
    }
  }

  // ---------- teclado ----------
  const emCampo = (t: EventTarget | null) => {
    const el = t as HTMLElement | null;
    return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
  };
  function teclado(e: KeyboardEvent) {
    if (emCampo(e.target)) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (k === 'z' || k === 'y')) {
      e.preventDefault();
      cancelarAtual?.();
      aplicarHist(k === 'y' || e.shiftKey ? refazer(hist) : desfazer(hist));
    } else if ((k === 'delete' || k === 'backspace') && selIds.length) {
      e.preventDefault();
      apagarIds(selIds);
    } else if (k === 'escape') {
      if (cancelarAtual) cancelarAtual();
      else if (selIds.length) selIds = [];
    }
  }

  // ---------- desenho dos elementos ----------
  const linhasDe = (t: AnotacaoTexto) => t.texto.split('\n');
  const rascAn = $derived.by((): Anotacao | null => {
    const r = rasc;
    if (!r || r.tipo !== 'desenho') return null;
    if (r.forma === 'livre') return { id: '__r', tipo: 'livre', pontos: r.pontos, estilo: r.estilo };
    if (r.pontos.length < 2) return null;
    return { id: '__r', tipo: r.forma, a: r.pontos[0], b: r.pontos[1], estilo: r.estilo };
  });
  /** selecionado e compartilhado: uma etiqueta discreta diz de quem é */
  const etiquetasSel = $derived(selIds.map((id) => visiveis.find((a) => a.id === id)).filter((a): a is Anotacao => !!a && !!a.dono).map((a) => ({ c: caixaComTraco(a), texto: `Compartilhado${a.autor ? ` · ${a.autor}` : ''}` })));
  const caixasSel = $derived(selIds.map((id) => visiveis.find((a) => a.id === id)).filter((a): a is Anotacao => !!a).map((a) => caixaComTraco(a)));
</script>

<svelte:window onkeydown={teclado} />

<svg
  bind:this={svg}
  class="camada"
  style="pointer-events:{ativa ? 'auto' : 'none'}; cursor:{cursor}"
  role="application"
  aria-label="Anotações do mapa"
  onpointerdown={descer}
  ondblclick={duploClique}
>
  <g transform="translate({vista.x} {vista.y}) scale({z})">
    {#each visiveis as an (an.id)}
      {#if !(editor && editor.id === an.id)}
        {@render desenho(an)}
      {/if}
    {/each}
    {#if rascAn}{@render desenho(rascAn)}{/if}
    {#if rasc?.tipo === 'regua'}{@render regua(rasc.forma, rasc.a, rasc.b)}{/if}
    {#if !editor}
      {#each etiquetasSel as et, i (i)}
        <text class="etiqueta" x={et.c.x - 4 / z} y={et.c.y - 8 / z} font-size={11 / z}>{et.texto}</text>
      {/each}
      {#each caixasSel as c, i (i)}
        <rect class="sel" x={c.x - 4 / z} y={c.y - 4 / z} width={c.l + 8 / z} height={c.a + 8 / z} fill="none" vector-effect="non-scaling-stroke" />
      {/each}
    {/if}
  </g>
</svg>

{#if editor}
  <textarea
    class="editor"
    use:focar
    bind:value={editor.texto}
    onkeydown={tecladoEditor}
    onblur={() => fecharEditor(true)}
    aria-label="Texto"
    rows="1"
    spellcheck="false"
    style="left:{editor.x * z + vista.x}px; top:{editor.y * z + vista.y}px; font-size:{estiloEditor.tamanho * z}px; padding:{estiloEditor.tamanho * 0.25 * z}px; font-family:{cssDaFonte(estiloEditor.fonte)}; color:{estiloEditor.cor}; background:{estiloEditor.fundo ?? 'rgba(0,0,0,0.35)'}; font-weight:{estiloEditor.negrito ? 700 : 400}; font-style:{estiloEditor.italico ? 'italic' : 'normal'}"
  ></textarea>
{/if}

{#snippet desenho(an: Anotacao)}
  {#if an.tipo === 'livre'}
    {#if an.pontos.length === 1}
      <circle cx={an.pontos[0].x} cy={an.pontos[0].y} r={an.estilo.espessura / 2} fill={an.estilo.traco} />
    {:else}
      <path d={caminho(an.pontos)} fill="none" stroke={an.estilo.traco} stroke-width={an.estilo.espessura} stroke-linecap="round" stroke-linejoin="round" />
    {/if}
  {:else if an.tipo === 'linha'}
    <line x1={an.a.x} y1={an.a.y} x2={an.b.x} y2={an.b.y} stroke={an.estilo.traco} stroke-width={an.estilo.espessura} stroke-linecap="round" />
  {:else if an.tipo === 'seta'}
    {@const ponta = pontaSeta(an.a, an.b, an.estilo.espessura)}
    <line x1={an.a.x} y1={an.a.y} x2={(ponta[1].x + ponta[2].x) / 2} y2={(ponta[1].y + ponta[2].y) / 2} stroke={an.estilo.traco} stroke-width={an.estilo.espessura} stroke-linecap="round" />
    <polygon points={ponta.map((q) => `${q.x},${q.y}`).join(' ')} fill={an.estilo.traco} stroke={an.estilo.traco} stroke-width="1" stroke-linejoin="round" />
  {:else if an.tipo === 'retangulo'}
    <rect x={Math.min(an.a.x, an.b.x)} y={Math.min(an.a.y, an.b.y)} width={Math.abs(an.b.x - an.a.x)} height={Math.abs(an.b.y - an.a.y)} fill={an.estilo.preenchimento ?? 'none'} stroke={an.estilo.traco} stroke-width={an.estilo.espessura} stroke-linejoin="round" />
  {:else if an.tipo === 'elipse'}
    <ellipse cx={(an.a.x + an.b.x) / 2} cy={(an.a.y + an.b.y) / 2} rx={Math.abs(an.b.x - an.a.x) / 2} ry={Math.abs(an.b.y - an.a.y) / 2} fill={an.estilo.preenchimento ?? 'none'} stroke={an.estilo.traco} stroke-width={an.estilo.espessura} />
  {:else if an.tipo === 'texto'}
    {@const pad = an.tamanho * 0.25}
    {@const cx = caixaComTraco(an)}
    {#if an.fundo}<rect x={an.x} y={an.y} width={cx.l} height={cx.a} rx={an.tamanho * 0.15} fill={an.fundo} />{/if}
    <text x={an.x + pad} y={an.y + pad} font-size={an.tamanho} font-family={cssDaFonte(an.fonte)} font-weight={an.negrito ? 700 : 400} font-style={an.italico ? 'italic' : 'normal'} fill={an.cor} style="white-space:pre">
      {#each linhasDe(an) as l, i (i)}<tspan x={an.x + pad} dy={i === 0 ? an.tamanho : an.tamanho * 1.25}>{l || ' '}</tspan>{/each}
    </text>
  {:else if an.tipo === 'medida'}
    {@render regua(an.forma, an.a, an.b)}
  {/if}
{/snippet}

{#snippet regua(forma: FormaRegua, a: Pt, b: Pt)}
  {@const m = medirNaGrade(forma, a, b, grade)}
  {@const fs = 13 / z}
  {@const rotulo = `${formatarDistancia(m.valor, grade)} · ${formatarCelulas(m.celulas)}`}
  {@const lw = (rotulo.length * 0.58 + 1.2) * fs}
  {#if forma === 'circulo'}
    <circle class="reg-area" cx={a.x} cy={a.y} r={Math.hypot(b.x - a.x, b.y - a.y)} vector-effect="non-scaling-stroke" />
  {:else if forma === 'cone'}
    <polygon class="reg-area" points={trianguloCone(a, b).map((q) => `${q.x},${q.y}`).join(' ')} vector-effect="non-scaling-stroke" />
  {/if}
  <line class="reg-linha" x1={a.x} y1={a.y} x2={b.x} y2={b.y} vector-effect="non-scaling-stroke" />
  <circle class="reg-ponto" cx={a.x} cy={a.y} r={4 / z} />
  <circle class="reg-ponto" cx={b.x} cy={b.y} r={4 / z} />
  <g transform="translate({b.x + 10 / z} {b.y - 10 / z - 22 / z})">
    <rect class="reg-fundo" width={lw} height={22 / z} rx={5 / z} />
    <text class="reg-texto" x={0.6 * fs} y={15 / z} font-size={fs}>{rotulo}</text>
  </g>
{/snippet}

<style>
  .camada { position: absolute; inset: 0; width: 100%; height: 100%; overflow: hidden; user-select: none; touch-action: none; }
  .etiqueta { fill: var(--sage); font-family: var(--sans); font-weight: 600; pointer-events: none; }
  .sel { stroke: var(--sage); stroke-width: 1.5; stroke-dasharray: 5 4; }
  .reg-linha { stroke: var(--sage); stroke-width: 2; stroke-linecap: round; }
  .reg-area { fill: rgba(169, 205, 176, 0.18); stroke: var(--sage); stroke-width: 1.5; stroke-dasharray: 5 4; }
  .reg-ponto { fill: var(--sage); }
  .reg-fundo { fill: rgba(17, 17, 17, 0.92); stroke: #3a3a3a; stroke-width: 1; vector-effect: non-scaling-stroke; }
  .reg-texto { fill: #ececec; font-family: var(--sans); font-weight: 600; }
  .editor { position: absolute; z-index: 2; min-width: 60px; margin: 0; border: 1px dashed var(--sage); border-radius: 4px; resize: none; overflow: hidden; line-height: 1.25; outline: none; white-space: pre; field-sizing: content; }
</style>
