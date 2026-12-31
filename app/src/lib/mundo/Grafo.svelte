<script lang="ts">
  // O grafo do mundo: pontos e linhas num canvas. Passar o mouse destaca os vizinhos, um clique resume, dois abrem,
  // puxar o "+" de um ponto a outro cria a relação. A mesma informação está na vista "Lista", para o teclado.
  import { onMount, tick, untrack } from 'svelte';
  import { Focus, Library, List, Maximize, Minus, Play, Plus, Search, SlidersHorizontal, Square, Waypoints, X } from 'lucide-svelte';
  import { dur } from '../anim';
  import { urlBiblioteca } from '../arquivos';
  import { observarApp } from '../temaApp';
  import { confirmar } from '../ui/confirmar';
  import BuscarDaBiblioteca from './BuscarDaBiblioteca.svelte';
  import { chaveDaCoisa, juntarCoisas, type Achado, type Coisa, type TipoCoisa } from './coisas';
  import { TIPOS_DE_COISA, coisasNoGrafo, ehDeCoisa, umaCoisa } from './coisasNoGrafo';
  import Escolher from './Escolher.svelte';
  import FormRelacao from './FormRelacao.svelte';
  import IconeTipo from './IconeTipo.svelte';
  import { SEM_FILTRO, acharNos, filtrarGrafo, montarGrafo, ordemDeNascimento, temFiltro, type Filtro, type Grafo } from './grafo';
  import { novaEntrada, tipoPorId, tiposDoMundo } from './modelo';
  import { citacoesDe } from './nomes';
  import type { Oficina } from './oficina.svelte';
  import { Pintor, type Camera, type Cena } from './pintor';
  import { ligarEntradas, type Pedido } from './relacoes';
  import { Simulacao, posicoesIniciais, type Posicao } from './simulacao';

  let { oficina, foco = null, onfocado, onabrir, onaviso, oncriarentrada }: {
    oficina: Oficina;
    /** abrir já mostrando só o que está perto desta entrada */
    foco?: string | null;
    onfocado?: () => void;
    /** o id de uma entrada, ou "mapa:<id>", "texto:<id>"... */
    onabrir: (id: string) => void;
    onaviso: (texto: string, desfaz?: boolean) => void;
    oncriarentrada: () => void;
  } = $props();

  interface Memoria {
    lugares: Map<string, Posicao>;
    camera: Camera | null;
    filtro: Filtro;
    mencoes: boolean;
    /** citações escritas em "Só do mestre" também viram linha (desligado ao abrir o mundo) */
    segredos: boolean;
    lista: boolean;
  }
  const memoria = untrack(() => (oficina.naMemoria as Memoria | null) ?? { lugares: new Map(), camera: null, filtro: SEM_FILTRO, mencoes: true, segredos: false, lista: false });

  let filtro = $state.raw<Filtro>(memoria.filtro);
  let mencoes = $state(memoria.mencoes);
  let segredos = $state(memoria.segredos);
  let lista = $state(memoria.lista);
  let escolhido = $state<string | null>(null);
  let painel = $state(false);
  let busca = $state('');
  let vezBusca = 0;
  let ligando = $state.raw<{ de: string; para: string; x: number; y: number } | null>(null);
  let ligandoDoResumo = $state(false);
  /** o resumo abre do lado oposto ao ponto clicado, para não cobrir o segundo clique */
  let resumoNaEsquerda = $state(false);
  let nascendo = $state.raw<{ quantos: number; total: number; nome: string } | null>(null);
  let arrumando = $state(false);

  // ---------- o que se desenha ----------
  const rec = $derived(oficina.reconhecedor);
  const inteiro = $derived.by(() => {
    const r = rec;
    const quais = segredos ? 'todas' : 'publicas';
    return montarGrafo(oficina.vivas, oficina.relacoes, mencoes ? (e) => citacoesDe(e, r)[quais] : undefined, coisasNoGrafo(oficina, mencoes, segredos));
  });
  const g = $derived(filtrarGrafo(inteiro, filtro));
  const achados = $derived(busca.trim() ? acharNos(g, busca) : null);
  const conjuntoAchados = $derived(achados ? new Set(achados) : null);
  const no = $derived(escolhido ? (inteiro.nos[inteiro.indice.get(escolhido) ?? -1] ?? null) : null);
  const ligacoes = $derived.by(() => {
    if (!no) return [];
    const i = inteiro.indice.get(no.id)!;
    return inteiro.ligadas[i]
      .map((k) => {
        const l = inteiro.arestas[k];
        const o = inteiro.nos[l.a === i ? l.b : l.a];
        return { id: o.id, nome: o.nome, tipo: o.tipo, rotulo: l.a === i ? l.deA : l.deB, relacao: l.relacao };
      })
      .sort((a, b) => Number(b.relacao) - Number(a.relacao) || a.nome.localeCompare(b.nome, 'pt'));
  });
  const nFiltros = $derived(Number(filtro.semTipos.size > 0) + Number(filtro.etiquetas.size > 0) + Number(filtro.soltas) + Number(!mencoes) + Number(mencoes && segredos));
  const porTipo = $derived.by(() => {
    const c = new Map<string, number>();
    for (const n of inteiro.nos) c.set(n.tipo, (c.get(n.tipo) ?? 0) + 1);
    return [...tiposDoMundo(oficina.meta), ...TIPOS_DE_COISA].filter((t) => c.has(t.id)).map((t) => ({ id: t.id, nome: t.nome, quantos: c.get(t.id)! }));
  });
  const perto = $derived(filtro.perto ? (inteiro.nos[inteiro.indice.get(filtro.perto.id) ?? -1] ?? null) : null);
  const linhas = $derived.by(() => {
    if (!lista) return [];
    return g.nos
      .map((n, i) => ({
        n,
        ligadas: g.ligadas[i].map((k) => {
          const l = g.arestas[k];
          const o = g.nos[l.a === i ? l.b : l.a];
          return { id: o.id, nome: o.nome, rotulo: l.a === i ? l.deA : l.deB };
        }),
      }))
      .filter((x) => !conjuntoAchados || conjuntoAchados.has(g.indice.get(x.n.id)!))
      .sort((a, b) => a.n.nome.localeCompare(b.n.nome, 'pt', { numeric: true }));
  });

  // ---------- câmera, simulação e laço ----------
  let tela = $state<HTMLCanvasElement>();
  let pintor: Pintor | null = null;
  let sim: Simulacao | null = null;
  let desenhado: Grafo | null = null;
  const lugares: Map<string, Posicao> = memoria.lugares;
  let camera: Camera = memoria.camera ?? { x: 0, y: 0, z: 1 };
  /** enquanto a pessoa não mexe, a câmera acompanha o desenho se arrumando */
  let automatica = !memoria.camera;
  let voo: { de: Camera; para: Camera; t0: number; ms: number } | null = null;
  let quadro = 0;
  let sobre: number | null = null;
  let puxando: Cena['puxando'] = null;
  let presenca: Float32Array | null = null;
  let nascimento: { ordem: number[]; t0: number; cada: number } | null = null;
  let quadros = 0;
  const parado = () => !sim || sim.parada;
  const menos = () => dur(1) === 0;

  const indiceEscolhido = () => (escolhido ? (desenhado?.indice.get(escolhido) ?? null) : null);
  function cena(): Cena {
    const s = sim!;
    const esc = indiceEscolhido();
    const destaque = sobre ?? puxando?.de ?? esc;
    return { g: desenhado!, x: s.x, y: s.y, raio: s.raio, camera, destaque, escolhido: esc, achados: conjuntoAchados, presenca, alca: nascimento || puxando ? (puxando?.de ?? null) : destaque, puxando };
  }
  function pintar() {
    if (!pintor || !sim || !desenhado || !pintor.largura) return;
    // com "menos animação", nada aparece enquanto se arruma
    if (arrumando) return;
    pintor.desenhar(cena());
    quadros++;
  }
  function pedir() {
    if (!quadro && !document.hidden) quadro = requestAnimationFrame(rodar);
  }
  function rodar(t: number) {
    quadro = 0;
    if (!sim || !pintor) return;
    let mais = false;
    if (!sim.parada) {
      // arrumar não se vê: o desenho aparece pronto e fica parado (só quem é puxado pela mão se mexe na tela)
      if (arrumando) {
        const fim = performance.now() + 30;
        while (!sim.parada && performance.now() < fim) sim.passo();
      } else sim.passo();
      if (automatica) enquadrar(false);
      if (sim.parada) {
        if (arrumando) soltarOsPresos();
        arrumando = false;
        guardarLugares();
        gravarSoltos();
        if (automatica) enquadrar(false);
      }
      mais = !sim.parada;
    }
    if (voo) {
      const p = Math.min(1, (t - voo.t0) / voo.ms);
      const s = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
      camera = { x: voo.de.x + (voo.para.x - voo.de.x) * s, y: voo.de.y + (voo.para.y - voo.de.y) * s, z: voo.de.z * (voo.para.z / voo.de.z) ** s };
      if (p >= 1) voo = null;
      else mais = true;
    }
    if (nascimento && presenca) mais = crescer(performance.now()) || mais;
    pintar();
    if (mais) pedir();
  }

  function guardarLugares() {
    if (!sim || !desenhado) return;
    const s = sim;
    desenhado.nos.forEach((n, i) => lugares.set(n.id, [s.x[i], s.y[i]]));
  }
  /** o lugar de quem ninguém arrastou também fica guardado: o grafo abre como foi visto, mesmo com gente nova */
  function gravarSoltos() {
    if (sim && desenhado) oficina.guardarSoltos(desenhado.nos.map((n, i) => [n.id, [sim!.x[i], sim!.y[i]]]));
  }
  /** quem está preso só enquanto os outros se arrumam */
  let presos: number[] = [];
  function prender(quem: (i: number) => boolean) {
    soltarOsPresos();
    sim!.x.forEach((_, i) => {
      if (sim!.fixo[i] || !quem(i)) return;
      sim!.fixo[i] = 1;
      presos.push(i);
    });
  }
  function soltarOsPresos() {
    for (const i of presos) if (sim) sim.fixo[i] = 0;
    presos = [];
  }
  function reconstruir(novo: Grafo) {
    if (!pintor) return;
    guardarLugares();
    pararNascimento();
    const conhecidas = new Map<string, Posicao>([...oficina.soltos, ...lugares]);
    for (const [id, p] of oficina.fixos) conhecidas.set(id, p);
    const { x, y, novos } = posicoesIniciais(novo, conhecidas);
    sim = new Simulacao(novo, x, y);
    novo.nos.forEach((n, i) => (sim!.fixo[i] = oficina.fixos.has(n.id) ? 1 : 0));
    desenhado = novo;
    sobre = null;
    puxando = null;
    presos = [];
    if (!novos) sim.parar();
    else {
      // entrou gente nova: ela acha o lugar dela, e quem já estava não sai de onde está
      if (novos < novo.nos.length) prender((i) => conhecidas.has(novo.nos[i].id));
      const fim = performance.now() + 45;
      while (!sim.parada && performance.now() < fim) sim.passo();
      if (sim.parada) {
        soltarOsPresos();
        guardarLugares();
        gravarSoltos();
      }
    }
    arrumando = !sim.parada;
    if (automatica) enquadrar(false);
    pintar();
    pedir();
  }
  $effect(() => {
    const novo = g;
    if (!tela || lista) return;
    untrack(() => {
      if (novo !== desenhado) reconstruir(novo);
    });
  });
  // o que só muda o desenho
  $effect(() => {
    void escolhido;
    void conjuntoAchados;
    pintar();
  });

  function limites(indices?: Iterable<number>) {
    const s = sim!;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const i of indices ?? s.x.keys()) {
      const r = s.raio[i];
      x0 = Math.min(x0, s.x[i] - r);
      y0 = Math.min(y0, s.y[i] - r);
      x1 = Math.max(x1, s.x[i] + r);
      y1 = Math.max(y1, s.y[i] + r);
    }
    return x0 === Infinity ? null : { x0, y0, x1, y1 };
  }
  function irPara(c: Camera, animar = true) {
    if (animar && dur(1)) voo = { de: { ...camera }, para: c, t0: performance.now(), ms: 320 };
    else {
      voo = null;
      camera = c;
    }
    pintar();
    pedir();
  }
  function enquadrar(animar = true) {
    if (!sim || !pintor?.largura) return;
    const l = limites();
    if (!l) return;
    // folga para a barra em cima e os botões embaixo; poucos pontos não viram bolhas enormes
    const z = Math.max(0.06, Math.min(1.5, (pintor.largura - 90) / Math.max(1, l.x1 - l.x0), (pintor.altura - 150) / Math.max(1, l.y1 - l.y0)));
    const c = { x: (l.x0 + l.x1) / 2, y: (l.y0 + l.y1) / 2, z };
    if (animar) {
      automatica = false;
      irPara(c);
    } else camera = c;
  }
  function centrar(i: number) {
    if (!sim) return;
    automatica = false;
    irPara({ x: sim.x[i], y: sim.y[i], z: Math.max(1, Math.min(1.6, camera.z)) });
  }
  function zoom(fator: number, sx?: number, sy?: number) {
    if (!pintor) return;
    automatica = false;
    voo = null;
    const px = sx ?? pintor.largura / 2;
    const py = sy ?? pintor.altura / 2;
    const [wx, wy] = pintor.paraGrafo(camera, px, py);
    const z = Math.max(0.06, Math.min(4, camera.z * fator));
    camera = { z, x: wx - (px - pintor.largura / 2) / z, y: wy - (py - pintor.altura / 2) / z };
    pedir();
  }

  // ---------- mouse ----------
  type Gesto = { tipo: 'no' | 'tela' | 'linha'; i: number; px: number; py: number; cx: number; cy: number; andou: boolean };
  let gesto: Gesto | null = null;
  let arrastando = false;
  let cursor = $state('grab');
  const local = (ev: { clientX: number; clientY: number }): [number, number] => {
    const r = tela!.getBoundingClientRect();
    return [ev.clientX - r.left, ev.clientY - r.top];
  };
  function apertou(ev: PointerEvent) {
    if (!pintor || !sim || ev.button > 1) return;
    ev.preventDefault();
    // a pessoa assumiu a câmera
    automatica = false;
    tela!.focus({ preventScroll: true });
    painel = false;
    ligando = null;
    const [sx, sy] = local(ev);
    pararNascimento();
    const c = cena();
    const alca = ev.button === 0 ? pintor.alcaEm(c, sx, sy) : null;
    const i = alca ?? (ev.button === 0 ? pintor.noEm(c, sx, sy) : null);
    // Shift + arrastar um ponto também puxa a ligação
    const tipo = alca !== null || (i !== null && ev.shiftKey) ? 'linha' : i !== null ? 'no' : 'tela';
    gesto = { tipo, i: i ?? -1, px: sx, py: sy, cx: camera.x, cy: camera.y, andou: false };
    try {
      tela!.setPointerCapture(ev.pointerId);
    } catch {
      /* ponteiro sintético */
    }
  }
  function moveu(ev: PointerEvent) {
    if (!pintor || !sim || !desenhado) return;
    const [sx, sy] = local(ev);
    const gs = gesto;
    if (gs && ev.buttons === 0) return soltou(ev);
    if (!gs) {
      const c = cena();
      const i = pintor.alcaEm(c, sx, sy) !== null ? sobre ?? indiceEscolhido() : pintor.noEm(c, sx, sy);
      cursor = pintor.alcaEm(c, sx, sy) !== null ? 'crosshair' : i !== null ? 'pointer' : 'grab';
      if (i !== sobre) {
        sobre = i;
        pedir();
      }
      return;
    }
    if (!gs.andou && Math.hypot(sx - gs.px, sy - gs.py) < 4) return;
    gs.andou = true;
    automatica = false;
    voo = null;
    if (gs.tipo === 'tela') {
      cursor = 'grabbing';
      camera = { z: camera.z, x: gs.cx - (sx - gs.px) / camera.z, y: gs.cy - (sy - gs.py) / camera.z };
    } else if (gs.tipo === 'no') {
      cursor = 'grabbing';
      if (!arrastando) {
        arrastando = true;
        arrumando = false;
        // só os vizinhos diretos acompanham a mão; o resto do mundo não sai do lugar
        const perto = new Set(desenhado.ligadas[gs.i].flatMap((k) => [desenhado!.arestas[k].a, desenhado!.arestas[k].b]));
        prender((i) => i !== gs.i && !perto.has(i));
      }
      const [wx, wy] = pintor.paraGrafo(camera, sx, sy);
      sim.fixo[gs.i] = 1;
      sim.x[gs.i] = wx;
      sim.y[gs.i] = wy;
      sobre = gs.i;
      if (!menos()) {
        sim.aquecer(0.12);
        pedir();
        return;
      }
    } else {
      cursor = 'crosshair';
      const alvo = pintor.noEm(cena(), sx, sy);
      puxando = { de: gs.i, x: sx, y: sy, alvo: alvo === gs.i ? null : alvo };
    }
    pedir();
  }
  function soltou(ev: PointerEvent) {
    const gs = gesto;
    gesto = null;
    if (arrastando) {
      // soltou: tudo para na hora
      sim?.parar();
      soltarOsPresos();
      guardarLugares();
      gravarSoltos();
    }
    arrastando = false;
    cursor = 'grab';
    if (!gs || !sim || !desenhado) return;
    if (gs.tipo === 'linha') {
      const alvo = puxando?.alvo ?? null;
      puxando = null;
      if (alvo !== null) {
        const [sx, sy] = local(ev);
        pedirRelacao(desenhado.nos[gs.i].id, desenhado.nos[alvo].id, sx, sy);
      }
      pintar();
    } else if (gs.tipo === 'no') {
      const id = desenhado.nos[gs.i].id;
      if (gs.andou) {
        oficina.fixar([[id, [sim.x[gs.i], sim.y[gs.i]]]]);
        lugares.set(id, [sim.x[gs.i], sim.y[gs.i]]);
      } else escolher(id, local(ev)[0] > (pintor?.largura ?? 0) / 2);
    } else if (!gs.andou && ev.button === 0) escolher(null);
  }
  function duploClique(ev: MouseEvent) {
    if (!pintor || !desenhado || !sim) return;
    const [sx, sy] = local(ev);
    const i = pintor.noEm(cena(), sx, sy);
    if (i !== null) abrir(desenhado.nos[i].id);
  }
  function saiu() {
    if (!gesto && sobre !== null) {
      sobre = null;
      pintar();
    }
  }
  function roda(el: HTMLCanvasElement) {
    const f = (ev: WheelEvent) => {
      ev.preventDefault();
      const [sx, sy] = local(ev);
      zoom(Math.exp(-ev.deltaY * (ev.deltaMode ? 0.05 : ev.ctrlKey ? 0.01 : 0.0015)), sx, sy);
    };
    el.addEventListener('wheel', f, { passive: false });
    return { destroy: () => el.removeEventListener('wheel', f) };
  }
  /** Esc fecha o que estiver aberto, de onde quer que venha (menos de dentro de um campo ou janela) */
  function escape(ev: KeyboardEvent) {
    if (ev.key !== 'Escape' || ev.defaultPrevented || (ev.target as Element).closest?.('input:not([type="search"]), select, textarea, [role="dialog"], [role="alertdialog"]')) return;
    if (ligando) ligando = null;
    else if (painel) painel = false;
    else if (escolhido) escolher(null);
  }
  function teclado(ev: KeyboardEvent) {
    const passo = 60 / camera.z;
    if (ev.ctrlKey || ev.metaKey) return;
    if (ev.key.startsWith('Arrow')) {
      ev.preventDefault();
      automatica = false;
      camera = { z: camera.z, x: camera.x + (ev.key === 'ArrowLeft' ? -passo : ev.key === 'ArrowRight' ? passo : 0), y: camera.y + (ev.key === 'ArrowUp' ? -passo : ev.key === 'ArrowDown' ? passo : 0) };
      pedir();
    } else if (ev.key === '+' || ev.key === '=') zoom(1.25);
    else if (ev.key === '-') zoom(0.8);
    else if (ev.key === '0') enquadrar();
    else if (ev.key === 'Enter' && escolhido) abrir(escolhido);
  }

  // ---------- escolher, buscar, ligar ----------
  function escolher(id: string | null, naEsquerda = false) {
    escolhido = id;
    resumoNaEsquerda = naEsquerda;
    ligandoDoResumo = false;
  }
  function mostrar(id: string) {
    escolher(id);
    const i = desenhado?.indice.get(id);
    if (i !== undefined) centrar(i);
  }
  function teclaBusca(ev: KeyboardEvent) {
    if (ev.key === 'Enter' && achados?.length) {
      ev.preventDefault();
      const i = achados[vezBusca++ % achados.length];
      if (lista) return abrir(g.nos[i].id);
      mostrar(g.nos[i].id);
    } else if (ev.key === 'Escape' && busca) {
      ev.preventDefault();
      ev.stopPropagation();
      busca = '';
    }
  }
  function pedirRelacao(de: string, para: string, x: number, y: number) {
    // mapa, mural, texto...: não há parentesco a escolher, ele fica junto da entrada
    const a = coisaDo(de), b = coisaDo(para);
    if (a.tipo !== 'entrada' || b.tipo !== 'entrada') {
      ligandoDoResumo = false;
      const [e, c] = a.tipo === 'entrada' ? [a, b] : [b, a];
      if (e.tipo !== 'entrada') return onaviso('Para ligar esses dois, abra um deles e use “Buscar da biblioteca”.', false);
      const ja = oficina.entradas.get(e.id)?.coisas;
      const coisas = juntarCoisas(ja, [c]);
      if (coisas.length === (ja?.length ?? 0)) return onaviso('Os dois já estão juntos.', false);
      oficina.mudarEntrada(e.id, { coisas });
      return onaviso('Ligação criada.');
    }
    const L = pintor?.largura ?? 800;
    const A = pintor?.altura ?? 500;
    ligando = { de, para, x: Math.max(8, Math.min(x + 8, L - 276)), y: Math.max(8, Math.min(y + 8, A - 230)) };
  }
  const xDoResumo = () => (resumoNaEsquerda ? 300 : (pintor?.largura ?? 800) - 580);
  const tipoNome = (t: string) => (ehDeCoisa(t) ? umaCoisa(t) : tipoPorId(oficina.meta, t).nome);
  /** o que é este ponto: uma entrada, um mapa, um texto... */
  const coisaDo = (id: string): Pick<Coisa, 'tipo' | 'id'> => {
    const t = inteiro.nos[inteiro.indice.get(id) ?? -1]?.tipo ?? '';
    return { tipo: ehDeCoisa(t) ? (t.slice(1) as TipoCoisa) : 'entrada', id };
  };
  const abrir = (id: string) => onabrir(chaveDaCoisa(coisaDo(id)));
  /** a janela "Buscar da biblioteca": achar um ponto, ou ligar o escolhido */
  let buscando = $state<'mostrar' | 'ligar' | null>(null);
  function achou(l: Achado[]) {
    const para = buscando;
    buscando = null;
    const a = l[0];
    if (!a || a.tipo === 'imagem') return;
    if (para === 'ligar') return void (no && pedirRelacao(no.id, a.id, xDoResumo(), 80));
    // um filtro pode estar escondendo o que se escolheu
    if (!g.indice.has(a.id)) mudarFiltro({ semTipos: new Set([...filtro.semTipos].filter((t) => t !== inteiro.nos[inteiro.indice.get(a.id) ?? -1]?.tipo)), etiquetas: new Set(), soltas: false, perto: null });
    lista = false;
    void tick().then(() => mostrar(a.id));
  }
  function ligar(p: Pedido) {
    const l = ligando;
    ligando = null;
    ligandoDoResumo = false;
    if (!l) return;
    const m = ligarEntradas(oficina.entradas, l.de, l.para, p);
    if (!m.length) return onaviso('Essas duas já estão ligadas assim.', false);
    oficina.fazer({ entradas: m });
    onaviso('Ligação criada.');
  }
  function criarCom(nome: string): string {
    const e = novaEntrada(nome, 'outro', null);
    oficina.fazer({ entradas: [e] });
    return e.id;
  }
  const nomeDe = (id: string) => oficina.entradas.get(id)?.nome ?? '';

  // ---------- filtros ----------
  function mudarFiltro(parte: Partial<Filtro>) {
    filtro = { ...filtro, ...parte };
    automatica = true;
  }
  function alternar(conjunto: ReadonlySet<string>, x: string) {
    const s = new Set(conjunto);
    if (!s.delete(x)) s.add(x);
    return s;
  }
  function limpar() {
    mencoes = true;
    segredos = false;
    mudarFiltro(SEM_FILTRO);
  }
  function sóPerto(id: string, nivel: 1 | 2 = 1) {
    mudarFiltro({ perto: { id, nivel } });
    escolher(id);
  }
  async function reorganizar() {
    painel = false;
    if (oficina.fixos.size && !(await confirmar({ titulo: 'Reorganizar o grafo', texto: 'Os pontos que você arrastou voltam a se arrumar sozinhos.', confirmar: 'Reorganizar' }))) return;
    oficina.fixar([...oficina.fixos.keys()].map((id) => [id, null]));
    lugares.clear();
    oficina.guardarSoltos(null);
    desenhado = null;
    sim = null;
    automatica = true;
    reconstruir(g);
  }
  function soltarPosicao(id: string) {
    oficina.fixar([[id, null]]);
    const i = desenhado?.indice.get(id);
    if (sim && i !== undefined) {
      sim.fixo[i] = 0;
      prender((k) => k !== i);
      sim.aquecer(0.4);
      arrumando = true;
      pedir();
    }
  }

  // ---------- ver o mundo nascer ----------
  function nascer() {
    if (!sim || !desenhado) return;
    painel = false;
    escolher(null);
    busca = '';
    const n = desenhado.nos.length;
    presenca = new Float32Array(n);
    // entre 2 e 14 segundos, conforme o tamanho do mundo
    nascimento = { ordem: ordemDeNascimento(desenhado), t0: performance.now(), cada: Math.min(14000, Math.max(2000, n * 220)) / n };
    nascendo = { quantos: 0, total: n, nome: '' };
    automatica = false;
    enquadrar(true);
    automatica = false;
    pedir();
  }
  function crescer(agora: number): boolean {
    const b = nascimento!;
    const p = presenca!;
    const t = agora - b.t0;
    const quantos = Math.min(b.ordem.length, Math.floor(t / b.cada) + 1);
    let crescendo = false;
    for (let k = 0; k < quantos; k++) {
      const i = b.ordem[k];
      if (p[i] >= 1) continue;
      const q = menos() ? 1 : Math.min(1, (t - k * b.cada) / 320);
      // passa um pouco do tamanho e volta
      p[i] = q >= 1 ? 1 : Math.max(0.01, 1 + 2.2 * (q - 1) ** 3 + 1.2 * (q - 1) ** 2);
      crescendo ||= q < 1;
    }
    if (nascendo?.quantos !== quantos) nascendo = { quantos, total: b.ordem.length, nome: desenhado!.nos[b.ordem[quantos - 1]].nome };
    if (quantos === b.ordem.length && !crescendo) {
      pararNascimento();
      return false;
    }
    return true;
  }
  function pararNascimento() {
    nascimento = null;
    presenca = null;
    nascendo = null;
  }

  onMount(() => {
    const visivel = () => {
      if (!document.hidden) pedir();
      else if (quadro) {
        cancelAnimationFrame(quadro);
        quadro = 0;
      }
    };
    document.addEventListener('visibilitychange', visivel);
    const parar = observarApp(() => {
      pintor?.lerTema();
      pintar();
    });
    return () => {
      document.removeEventListener('visibilitychange', visivel);
      parar();
      if (quadro) cancelAnimationFrame(quadro);
      quadro = 0;
      guardarLugares();
      oficina.naMemoria = { lugares, camera: automatica ? null : camera, filtro, mencoes, segredos, lista } satisfies Memoria;
    };
  });
  /** liga o pintor ao canvas e acompanha o tamanho dele */
  function montar(el: HTMLCanvasElement) {
    pintor = new Pintor(el, urlBiblioteca, () => pintar());
    const medir = () => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      pintor!.redimensionar(r.width, r.height, window.devicePixelRatio || 1);
      if (automatica && sim) enquadrar(false);
      pintar();
    };
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    medir();
    // o primeiro desenho (e o de quando se volta da Lista)
    untrack(() => reconstruir(g));
    // para os testes: onde está cada ponto na tela e se o desenho parou
    (el as HTMLCanvasElement & { grafo?: unknown }).grafo = {
      tela: (id: string) => {
        const i = desenhado?.indice.get(id);
        if (i === undefined || !sim || !pintor) return null;
        const r = el.getBoundingClientRect();
        const [x, y] = pintor.paraTela(camera, sim.x[i], sim.y[i]);
        return [r.left + x, r.top + y, pintor.raioNaTela(camera, sim.raio[i])];
      },
      alca: (id: string) => {
        const i = desenhado?.indice.get(id);
        if (i === undefined || !sim || !pintor) return null;
        const r = el.getBoundingClientRect();
        const [x, y] = pintor.lugarDaAlca(cena(), i);
        return [r.left + x, r.top + y];
      },
      parado: () => parado() && !voo && !nascimento,
      quadros: () => quadros,
      camera: () => ({ ...camera }),
      nos: () => desenhado?.nos.map((n) => n.id) ?? [],
      linhas: () => desenhado?.arestas.map((l) => [desenhado!.nos[l.a].id, desenhado!.nos[l.b].id, l.relacao]) ?? [],
    };
    return {
      destroy() {
        ro.disconnect();
        guardarLugares();
        pintor = null;
        desenhado = null;
      },
    };
  }

  // veio de uma entrada: mostra só o que está perto dela
  $effect(() => {
    const f = foco;
    if (!f) return;
    untrack(() => {
      lista = false;
      sóPerto(f);
      onfocado?.();
    });
  });
  // a entrada escolhida pode ter ido para a lixeira
  $effect(() => {
    if (escolhido && !inteiro.indice.has(escolhido)) untrack(() => escolher(null));
    if (filtro.perto && !inteiro.indice.has(filtro.perto.id)) untrack(() => mudarFiltro({ perto: null }));
  });
</script>

<svelte:window onkeydown={escape} />

<div class="grafo">
  {#if !inteiro.nos.length}
    <div class="vazio">
      <Waypoints size={44} />
      <p>O grafo mostra como as coisas do seu mundo se ligam.<br />Comece criando uma entrada.</p>
      <button type="button" class="mu-b pri" onclick={oncriarentrada}><Plus size={14} /> Criar uma entrada</button>
    </div>
  {:else}
    {#if !lista}
      <canvas
        bind:this={tela}
        use:montar
        use:roda
        tabindex="0"
        aria-label={`Grafo do mundo: ${g.nos.length} pontos e ${g.arestas.length} ligações. Setas movem, mais e menos aproximam; a vista Lista mostra o mesmo em texto.`}
        style:cursor={cursor}
        onpointerdown={apertou}
        onpointermove={moveu}
        onpointerup={soltou}
        onpointercancel={soltou}
        onpointerleave={saiu}
        ondblclick={duploClique}
        onkeydown={teclado}
        onmousedown={(e) => e.button === 1 && e.preventDefault()}
      ></canvas>
    {/if}

    <div class="topo">
      <label class="busca"><Search size={14} /><input type="search" aria-label="Achar no grafo" placeholder="Achar no grafo…" bind:value={busca} oninput={() => (vezBusca = 0)} onkeydown={teclaBusca} />
        {#if achados}<span class="quantos" role="status">{achados.length || 'nada'}</span>{/if}
      </label>
      <button type="button" class="mu-b" title="Achar no grafo qualquer coisa do mundo" onclick={() => (buscando = 'mostrar')}><Library size={14} /> Buscar da biblioteca</button>
      <button type="button" class="mu-b" aria-expanded={painel} onclick={() => (painel = !painel)}><SlidersHorizontal size={14} /> Filtros{nFiltros ? ` (${nFiltros})` : ''}</button>
      <span class="folga"></span>
      {#if perto}
        <div class="perto" role="status">
          <Focus size={14} /> <span class="quem">Perto de {perto.nome}</span>
          <select aria-label="Até onde" value={String(filtro.perto!.nivel)} onchange={(e) => mudarFiltro({ perto: { id: perto!.id, nivel: e.currentTarget.value === '2' ? 2 : 1 } })}>
            <option value="1">Só os vizinhos</option>
            <option value="2">E os vizinhos deles</option>
          </select>
          <button type="button" class="mu-b ico mini solto" aria-label="Ver o mundo todo" title="Ver o mundo todo" onclick={() => mudarFiltro({ perto: null })}><X size={14} /></button>
        </div>
        <span class="folga"></span>
      {/if}
      <div class="vistas" role="group" aria-label="Como ver">
        <button type="button" class="mu-b" class:ativa={!lista} aria-pressed={!lista} onclick={() => (lista = false)}><Waypoints size={14} /> Desenho</button>
        <button type="button" class="mu-b" class:ativa={lista} aria-pressed={lista} onclick={() => (lista = true)}><List size={14} /> Lista</button>
      </div>
    </div>

    {#if painel}
      <div class="painel filtros" role="group" aria-label="Filtros">
        <strong>Tipos</strong>
        {#each porTipo as t (t.id)}
          <label><input type="checkbox" checked={!filtro.semTipos.has(t.id)} onchange={() => mudarFiltro({ semTipos: alternar(filtro.semTipos, t.id) })} /> <IconeTipo tipo={t.id} /> <span>{t.nome}</span> <small>{t.quantos}</small></label>
        {/each}
        {#if oficina.meta.etiquetas.length}
          <strong>Etiquetas</strong>
          <div class="etiquetas">
            {#each oficina.meta.etiquetas as e (e.nome)}
              <button type="button" class="mu-b mini" class:ativa={filtro.etiquetas.has(e.nome)} aria-pressed={filtro.etiquetas.has(e.nome)} onclick={() => mudarFiltro({ etiquetas: alternar(filtro.etiquetas, e.nome) })}>{e.nome}</button>
            {/each}
          </div>
        {/if}
        <label><input type="checkbox" checked={filtro.soltas} onchange={() => mudarFiltro({ soltas: !filtro.soltas })} /> <span>Só o que está sem ligação</span></label>
        <label><input type="checkbox" bind:checked={mencoes} /> <span>Linhas das citações no texto</span></label>
        <label class="recuo"><input type="checkbox" bind:checked={segredos} disabled={!mencoes} /> <span>Citações de “Só do mestre”</span></label>
        <div class="pe">
          <button type="button" class="mu-b mini" disabled={!temFiltro(filtro) && mencoes && !segredos} onclick={limpar}>Limpar filtros</button>
          <button type="button" class="mu-b mini" onclick={reorganizar}>Reorganizar</button>
        </div>
      </div>
    {/if}

    {#if lista}
      <div class="lista">
        <ul>
          {#each linhas as x (x.n.id)}
            <li>
              <button type="button" class="abre" onclick={() => abrir(x.n.id)}><IconeTipo tipo={x.n.tipo} /> <strong>{x.n.nome}</strong> <small>{tipoNome(x.n.tipo)}</small></button>
              {#if x.ligadas.length}
                <ul class="com">
                  {#each x.ligadas as l (l.id)}<li><span>{l.rotulo}</span> <button type="button" class="mu-link" onclick={() => abrir(l.id)}>{l.nome}</button></li>{/each}
                </ul>
              {:else}<p class="mu-vazio">Sem ligação.</p>{/if}
            </li>
          {:else}
            <li class="mu-vazio">Nada encontrado.</li>
          {/each}
        </ul>
      </div>
    {:else}
      {#if !g.nos.length}
        <div class="vazio por-cima"><p>Nada com esses filtros.</p><button type="button" class="mu-b" onclick={limpar}>Limpar filtros</button></div>
      {/if}
      {#if arrumando}<p class="arrumando" role="status">Arrumando o desenho…</p>{/if}

      {#if nascendo}
        <p class="dica nasce" role="status">{nascendo.nome} <small>{nascendo.quantos} de {nascendo.total}</small></p>
      {:else if inteiro.nos.length === 1}
        <div class="dica"><span>Crie outra entrada para ligar as duas.</span> <button type="button" class="mu-b mini" onclick={oncriarentrada}>Criar outra</button></div>
      {:else if !inteiro.arestas.length}
        <p class="dica"><span>Passe o mouse num ponto e puxe o <b>+</b> até outro para criar uma relação.</span></p>
      {/if}

      <div class="nascer">
        {#if nascendo}
          <button type="button" class="mu-b" onclick={() => { pararNascimento(); pintar(); }}><Square size={13} /> Parar</button>
        {:else if inteiro.nos.length > 1}
          <button type="button" class="mu-b" title="Tudo aparece na ordem em que foi criado" onclick={nascer}><Play size={14} /> Ver o mundo nascer</button>
        {/if}
      </div>
      <div class="zoom" role="group" aria-label="Aproximar">
        <button type="button" class="mu-b ico" aria-label="Aproximar mais" title="Aproximar (+)" onclick={() => zoom(1.25)}><Plus size={15} /></button>
        <button type="button" class="mu-b ico" aria-label="Afastar" title="Afastar (-)" onclick={() => zoom(0.8)}><Minus size={15} /></button>
        <button type="button" class="mu-b ico" aria-label="Enquadrar tudo" title="Enquadrar tudo (0)" onclick={() => enquadrar()}><Maximize size={15} /></button>
      </div>

      {#if no}
        <aside class="painel resumo" class:esquerda={resumoNaEsquerda} aria-label={`Resumo de ${no.nome}`}>
          <header>
            <span class="retrato">{#if no.imagem && urlBiblioteca(no.imagem)}<img src={urlBiblioteca(no.imagem)} alt="" />{:else}<IconeTipo tipo={no.tipo} tamanho={24} />{/if}</span>
            <div><strong>{no.nome}</strong><small><IconeTipo tipo={no.tipo} tamanho={12} /> {tipoNome(no.tipo)}</small></div>
            <button type="button" class="mu-b ico mini solto" aria-label="Fechar o resumo" onclick={() => escolher(null)}><X size={14} /></button>
          </header>
          {#if no.etiquetas.length}<p class="chips">{#each no.etiquetas as t (t)}<span class="mu-chip">{t}</span>{/each}</p>{/if}
          {#if ligacoes.length}
            <ul class="liga">
              {#each ligacoes as l (l.id)}
                <li><span>{l.rotulo}</span> <button type="button" class="mu-link" onclick={() => mostrar(l.id)}>{l.nome}</button></li>
              {/each}
            </ul>
          {:else}<p class="mu-vazio">Ainda sem ligação.</p>{/if}
          {#if ligandoDoResumo}
            <Escolher entradas={oficina.vivas} fora={new Set([no.id])} rotulo="Com quem" dica="Com quem? Digite um nome" {tipoNome} onescolher={(id) => pedirRelacao(no!.id, id, xDoResumo(), 80)} oncriar={(nome) => pedirRelacao(no!.id, criarCom(nome), xDoResumo(), 80)} />
            <button type="button" class="mu-b mini" onclick={() => (buscando = 'ligar')}><Library size={13} /> Buscar da biblioteca</button>
          {/if}
          <div class="acoes">
            <button type="button" class="mu-b pri mini" onclick={() => abrir(no!.id)}>Abrir</button>
            <button type="button" class="mu-b mini" onclick={() => (ligandoDoResumo = !ligandoDoResumo)}>Ligar a…</button>
            {#if filtro.perto?.id !== no.id}<button type="button" class="mu-b mini" onclick={() => sóPerto(no!.id)}>Só o que está perto</button>{/if}
            {#if oficina.fixos.has(no.id)}<button type="button" class="mu-b mini" title="Este ponto volta a se arrumar sozinho" onclick={() => soltarPosicao(no!.id)}>Soltar posição</button>{/if}
          </div>
        </aside>
      {/if}

      {#if ligando}
        <div class="painel ligar" role="dialog" aria-label="Criar relação" tabindex="-1" style:left={`${ligando.x}px`} style:top={`${ligando.y}px`} onkeydown={(e) => { if (e.key === 'Escape') { e.preventDefault(); ligando = null; } }}>
          <FormRelacao de={nomeDe(ligando.de)} para={nomeDe(ligando.para)} meus={oficina.meta.relacoes} onguardar={(r) => oficina.guardarRelacao(r)} onligar={ligar} oncancelar={() => (ligando = null)} />
        </div>
      {/if}
    {/if}
  {/if}
</div>

{#if buscando}<BuscarDaBiblioteca {oficina} imagens={false} aceita={['entrada', 'mapa', 'mural', 'fluxo', 'texto', 'documento', 'lingua']} confirmar={buscando === 'ligar' ? 'Ligar' : 'Mostrar no grafo'} fora={new Set(buscando === 'ligar' && no ? [`${coisaDo(no.id).tipo}:${no.id}`] : [])} onescolher={achou} onfechar={() => (buscando = null)} />{/if}

<style>
  .grafo { position: relative; height: 100%; overflow: hidden; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; user-select: none; }
  canvas:focus-visible { outline-offset: -3px; }
  .vazio { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; padding: 24px; box-sizing: border-box; text-align: center; color: var(--muted); }
  .vazio p { margin: 0; color: var(--texto); line-height: 1.6; }
  .por-cima { position: absolute; inset: 0; pointer-events: none; }
  .por-cima button { pointer-events: auto; }
  .topo { position: absolute; z-index: 3; top: 10px; left: 12px; right: 12px; display: flex; align-items: center; gap: 8px; pointer-events: none; }
  .topo > * { pointer-events: auto; }
  .topo > .folga { flex: 1; pointer-events: none; }
  .busca { display: flex; align-items: center; gap: 6px; padding-left: 9px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--painel); color: var(--muted); }
  .busca input { width: 180px; border: 0 !important; background: transparent !important; }
  .busca:focus-within { border-color: var(--sage); }
  .busca input:focus-visible { outline: 0; }
  .quantos { padding-right: 9px; font-size: 12px; white-space: nowrap; }
  .vistas { display: flex; }
  .vistas button { border-radius: 0; background: var(--painel); }
  .vistas button:first-child { border-radius: var(--raio-p) 0 0 var(--raio-p); }
  .vistas button:last-child { border-radius: 0 var(--raio-p) var(--raio-p) 0; border-left: 0; }
  .vistas .ativa, .filtros .ativa { background: var(--sel); color: var(--sage); border-color: var(--sage); }
  .perto { display: flex; align-items: center; gap: 6px; min-width: 0; padding: 0 4px 0 10px; border: 1px solid var(--sage); border-radius: var(--raio-p); background: var(--painel); font-size: 12.5px; }
  .perto select { height: 26px; border: 0; }
  .quem { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 180px; }
  .painel { position: absolute; z-index: 4; box-sizing: border-box; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--menu); box-shadow: var(--elev-2), 0 10px 30px rgba(0, 0, 0, 0.25); }
  .filtros { top: 52px; left: 12px; width: 250px; max-height: calc(100% - 66px); overflow-y: auto; padding: 12px; display: flex; flex-direction: column; gap: 7px; font-size: 13px; }
  .filtros strong { font-size: 12px; color: var(--muted); }
  .filtros label { display: flex; align-items: center; gap: 7px; cursor: pointer; }
  .filtros label span { flex: 1; }
  .filtros small { color: var(--muted); }
  .filtros .recuo { padding-left: 20px; }
  .etiquetas { display: flex; flex-wrap: wrap; gap: 4px; }
  .pe { display: flex; gap: 6px; padding-top: 6px; border-top: 1px solid var(--borda); }
  .resumo { top: 52px; right: 12px; width: 280px; max-height: calc(100% - 108px); overflow-y: auto; padding: 12px; display: flex; flex-direction: column; gap: 10px; font-size: 13px; }
  .resumo header { display: flex; gap: 10px; align-items: center; }
  .resumo header div { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .resumo header strong { font-family: var(--serif); font-weight: 600; font-size: 16px; overflow-wrap: anywhere; }
  .resumo small { display: flex; align-items: center; gap: 4px; color: var(--muted); }
  .retrato { width: 52px; height: 52px; flex: none; display: grid; place-items: center; overflow: hidden; border-radius: var(--raio-circ); background: var(--campo); border: 1px solid var(--borda); }
  .retrato img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 10%; }
  .chips { margin: 0; display: flex; flex-wrap: wrap; gap: 4px; }
  .chips .mu-chip { padding-right: 9px; }
  .liga { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 5px; overflow-wrap: anywhere; }
  .liga span, .com span { color: var(--muted); }
  .mu-link { padding: 0; border: 0; background: none; color: var(--sage); font: inherit; font-weight: 600; cursor: pointer; text-align: left; }
  .mu-link:hover { text-decoration: underline; }
  .resumo p { margin: 0; }
  .acoes { display: flex; flex-wrap: wrap; gap: 6px; }
  .resumo.esquerda { right: auto; left: 12px; }
  .ligar { width: 268px; padding: 12px; }
  .zoom { position: absolute; z-index: 2; right: 12px; bottom: 12px; display: flex; gap: 4px; }
  .zoom button, .nascer button { background: var(--painel); }
  .nascer { position: absolute; z-index: 2; left: 12px; bottom: 12px; }
  .dica { position: absolute; z-index: 1; left: 50%; bottom: 58px; transform: translateX(-50%); display: flex; align-items: center; gap: 10px; max-width: calc(100% - 40px); margin: 0; padding: 7px 14px; border: 1px solid var(--borda); border-radius: var(--raio-pilula); background: var(--painel); font-size: 12.5px; white-space: nowrap; pointer-events: none; }
  .dica button { pointer-events: auto; }
  .nasce { font-family: var(--serif); font-size: 16px; }
  .nasce small { color: var(--muted); font-family: var(--sans); font-size: 12px; }
  .arrumando { position: absolute; top: 50%; left: 0; right: 0; margin: 0; text-align: center; color: var(--muted); pointer-events: none; }
  /* começa abaixo da barra: o que rola não passa por trás da busca */
  .lista { position: absolute; inset: 54px 0 0; overflow-y: auto; padding: 4px 24px 24px; box-sizing: border-box; }
  .lista > ul { list-style: none; margin: 0 auto; padding: 0; max-width: 720px; display: flex; flex-direction: column; gap: 10px; }
  .lista > ul > li { border: 1px solid var(--borda); border-radius: var(--raio-p); padding: 8px 12px; content-visibility: auto; contain-intrinsic-size: auto 70px; }
  .abre { display: flex; align-items: center; gap: 8px; padding: 0; border: 0; background: none; color: var(--texto); font: inherit; font-size: 14px; cursor: pointer; text-align: left; }
  .abre small { color: var(--muted); }
  .com { list-style: none; margin: 6px 0 0; padding: 0 0 0 22px; display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 12.5px; }
  .lista p { margin: 4px 0 0 22px; font-size: 12.5px; }
</style>
