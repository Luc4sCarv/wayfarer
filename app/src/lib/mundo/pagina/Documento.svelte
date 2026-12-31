<script lang="ts">
  // Um documento aberto: a folha no meio, com o editor de texto dentro dela, e o painel do papel e dos enfeites.
  import { tick, untrack } from 'svelte';
  import { ArrowLeft, Copy, Download, Minus, PanelRight, Plus, Redo2, Trash2, Undo2 } from 'lucide-svelte';
  import BuscarDaBiblioteca from '../BuscarDaBiblioteca.svelte';
  import { paraTexto } from '../coisas';
  import { escolherImagem } from '../../seletorImagem';
  import { gravador } from '../disco';
  import { LIMITES_LIVRO, arrumarPaginas, novoCapitulo, paginasDe, semMestreNoTexto, type Livro } from '../livro';
  import Editor from '../livros/Editor.svelte';
  import { agoraIso, novoId } from '../modelo';
  import { caminhos } from '../mundos';
  import { montarReconhecedor } from '../nomes';
  import type { Oficina } from '../oficina.svelte';
  import type { Passo } from '../historico';
  import { doAcervo } from './acervo';
  import { LIMITE_PECAS, PX, lerPapel, lerPeca, semPecasDoMestre, type Caixa, type Folha, type Peca } from './folha';
  import { caixaDaMoldura } from './papel';
  import Paginas from './Paginas.svelte';
  import FolhaVisual from './FolhaVisual.svelte';
  import PainelFolha from './PainelFolha.svelte';

  let { oficina, livro, pagina, onpagina, onvoltar, onexcluir, onduplicar, onaviso, onabrirentrada }: {
    oficina: Oficina;
    livro: Livro & { folha: Folha };
    /** a página aberta (sem ela, a primeira) */
    pagina: string | null;
    onpagina: (id: string) => void;
    onvoltar: () => void;
    onexcluir: () => void;
    onduplicar: () => void;
    onaviso: (texto: string, desfaz?: boolean) => void;
    onabrirentrada: (id: string) => void;
  } = $props();

  const NENHUM: never[] = [];
  // numa carta, os nomes não viram ligação
  const semNomes = montarReconhecedor([]);
  const paginas = $derived(paginasDe(livro));
  const aqui = $derived(paginas.find((p) => p.c.id === pagina) ?? paginas[0] ?? null);
  const capitulo = $derived(aqui?.c ?? null);
  /** a folha desta página, como está guardada */
  const daqui0 = $derived<Folha>(aqui?.folha ?? livro.folha);
  const letradas = $derived(oficina.linguas.filter((l) => Object.keys(l.letras).length));
  const quebrado = $derived(!!capitulo && oficina.naoAbriu(caminhos.texto(oficina.id, capitulo.id)));
  let editor = $state<ReturnType<typeof Editor>>();
  let el = $state<HTMLDivElement>();
  let mesa = $state<HTMLDivElement>();
  let painel = $state(true);
  let aba = $state<'papel' | 'enfeites' | 'peca'>('papel');
  let menu = $state(false);
  let ocupado = $state(false);

  // ---------- mudar a folha ----------
  const mudarLivro = (parte: Partial<Livro>, chave?: string) => oficina.fazer({ livros: [{ ...livro, ...parte, editadoEm: agoraIso() }] }, chave && `${chave}:${livro.id}`);
  const mudarFolha = (folha: Folha, chave?: string) => {
    if (!capitulo) return;
    const { capitulos, folha: primeira } = arrumarPaginas({ ...livro, ...(paginas.length > 1 || livro.capitulos.length > 1 ? { capitulos: livro.capitulos.map((c) => (c.id === capitulo.id ? { ...c, folha } : c)) } : { folha }) });
    mudarLivro({ capitulos, folha: primeira }, chave && `folha-${capitulo.id}-${chave}`);
  };
  /** só os passos deste documento, nunca os de outra parte do mundo */
  const daqui = (p: Passo | undefined, lado: 'antes' | 'depois') => {
    const m = p?.[lado];
    return !!m && !m.meta && !m.calendario && !m.entradas?.length && !m.murais?.length && !m.mapas?.length && !m.linguas?.length && m.livros?.length === 1 && m.livros[0].id === livro.id && !m.livros[0].apagadoEm;
  };
  /** o texto não entra neste desfazer: voltar para antes de uma página que já foi escrita sumiria com ele */
  const semPerder = (p: Passo | undefined) => {
    const antes = new Set(p?.antes.livros?.[0]?.capitulos.filter((c) => !c.apagadoEm).map((c) => c.id));
    return paginas.every((x) => antes.has(x.c.id) || !(oficina.textos.get(x.c.id)?.texto ?? '').trim());
  };
  const podeVoltar = $derived(daqui(oficina.passado.at(-1), 'antes') && semPerder(oficina.passado.at(-1)));
  const podeRefazer = $derived(daqui(oficina.futuro.at(-1), 'depois'));
  const desfazer = () => { if (podeVoltar) oficina.desfazer(); };
  const refazer = () => { if (podeRefazer) oficina.refazer(); };

  let buscando = $state(false);

  // ---------- páginas ----------
  const textoDaPagina = (id: string) => oficina.textos.get(id)?.texto ?? '';
  function abrirPagina(id: string) {
    if (id === capitulo?.id) return;
    editor?.salvar();
    escolher(null);
    mexendo = false;
    onpagina(id);
  }
  /** põe uma página depois desta; as mudanças ainda não gravadas do texto vão junto */
  function porPagina(folha: Folha, texto: string, depoisDe = capitulo?.id): string | null {
    if (livro.capitulos.length >= LIMITES_LIVRO.capitulos) {
      onaviso('O documento chegou ao limite de páginas.', false);
      return null;
    }
    const nova = { ...novoCapitulo(`Página ${paginas.length + 1}`), folha };
    const todas = livro.capitulos.map((c) => ({ ...c, folha: c.folha ?? livro.folha, ...(c.titulo === 'Texto' ? { titulo: 'Página 1' } : {}) }));
    todas.splice(todas.findIndex((c) => c.id === depoisDe) + 1, 0, nova);
    const { capitulos, folha: primeira } = arrumarPaginas({ ...livro, capitulos: todas });
    // o texto antes: o passo de desfazer olha para ele
    if (texto) oficina.guardarTexto(nova.id, texto);
    mudarLivro({ capitulos, folha: primeira });
    return nova.id;
  }
  /** o mesmo papel, sem os enfeites */
  function novaPagina() {
    const id = porPagina({ papel: daqui0.papel, pecas: [] }, '');
    if (id) abrirPagina(id);
  }
  function duplicarPagina(id: string) {
    editor?.salvar();
    const p = paginas.find((x) => x.c.id === id);
    const nova = p && porPagina(p.folha, textoDaPagina(id), id);
    if (nova) abrirPagina(nova);
  }
  function tirarPagina(id: string) {
    if (paginas.length < 2) return;
    editor?.salvar();
    const i = paginas.findIndex((x) => x.c.id === id);
    const vizinha = paginas[i + 1] ?? paginas[i - 1];
    if (id === capitulo?.id) abrirPagina(vizinha.c.id);
    const { capitulos, folha } = arrumarPaginas({ ...livro, capitulos: livro.capitulos.map((c) => (c.id === id ? { ...c, folha: c.folha ?? livro.folha, apagadoEm: agoraIso() } : c)) });
    mudarLivro({ capitulos, folha });
    onaviso(`A página ${i + 1} foi para a lixeira.`);
  }
  function ordenar(ids: string[]) {
    if (ids.join() === paginas.map((p) => p.c.id).join()) return;
    const por = new Map(livro.capitulos.map((c) => [c.id, { ...c, folha: c.folha ?? livro.folha }]));
    const { capitulos, folha } = arrumarPaginas({ ...livro, capitulos: [...ids.map((i) => por.get(i)!), ...[...por.values()].filter((c) => c.apagadoEm)] });
    mudarLivro({ capitulos, folha });
  }
  let passando = $state(false);
  /** o que passa da folha vai para a próxima página (e o que passar dela, para a outra), até tudo caber */
  async function continuar() {
    if (passando) return;
    passando = true;
    try {
      for (let v = 0; v < 80 && medirSobra(); v++) {
        const resto = editor?.tirarDoFim(() => !medirSobra());
        if (!resto) {
          onaviso('Há algo aqui maior que a folha. Diminua a imagem ou aumente a folha.', false);
          break;
        }
        const i = paginas.findIndex((p) => p.c.id === capitulo?.id);
        const proxima = paginas[i + 1]?.c.id;
        const antes = proxima ? textoDaPagina(proxima) : '';
        const id = proxima ?? porPagina({ papel: daqui0.papel, pecas: [] }, resto);
        if (!id) break;
        if (proxima) oficina.guardarTexto(proxima, antes.trim() ? `${resto}\n${antes}` : resto);
        onpagina(id);
        await tick();
        await tick();
        await document.fonts.ready;
      }
    } finally {
      passando = false;
      medirSobra();
    }
  }

  // ---------- a moldura do papel: mover e esticar ----------
  let mexendo = $state(false);
  let vivaMold = $state.raw<Caixa | null>(null);
  let guia = $state<HTMLDivElement>();
  const LADOS_MOLD = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]] as const;
  function mexerNaMoldura(sim = true) {
    if (!daqui0.papel.mold) return;
    escolher(null);
    mexendo = sim;
    if (sim) void tick().then(() => guia?.focus({ preventScroll: true }));
  }
  const porMoldura = (c: Caixa | undefined, chave?: string) => mudarFolha({ ...daqui0, papel: lerPapel({ ...daqui0.papel, moldC: c }) }, chave);
  function puxarMoldura(ev: PointerEvent, ex: number, ey: number) {
    if (ev.button !== 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    parar?.();
    guia?.focus({ preventScroll: true });
    const [x, y, w, h] = caixaDaMoldura(daqui0.papel);
    const mover = (e: PointerEvent) => {
      let dx = (e.clientX - ev.clientX) / esc / PX;
      let dy = (e.clientY - ev.clientY) / esc / PX;
      if (!ex && !ey) return void (vivaMold = lerPapel({ moldC: [x + dx, y + dy, w, h] }).moldC!);
      // Shift: sem deformar
      if (e.shiftKey && ex && ey) {
        const k = Math.max((w + dx * ex) / w, (h + dy * ey) / h);
        dx = (w * k - w) * ex;
        dy = (h * k - h) * ey;
      }
      const nw = Math.max(8, w + dx * ex), nh = Math.max(8, h + dy * ey);
      // Alt: cresce dos dois lados
      const dois = e.altKey ? 2 : 1;
      const lw = w + (nw - w) * dois, lh = h + (nh - h) * dois;
      vivaMold = lerPapel({ moldC: [dois === 2 ? x - (nw - w) : ex < 0 ? x + w - nw : x, dois === 2 ? y - (nh - h) : ey < 0 ? y + h - nh : y, Math.max(8, lw), Math.max(8, lh)] }).moldC!;
    };
    const fim = (guardar: boolean) => {
      removeEventListener('pointermove', mover);
      removeEventListener('pointerup', soltar);
      removeEventListener('pointercancel', cancelar);
      parar = null;
      const v = vivaMold;
      void semAndar(() => {
        if (v && guardar) porMoldura(v);
        vivaMold = null;
      });
    };
    const soltar = () => fim(true);
    const cancelar = () => fim(false);
    parar = cancelar;
    addEventListener('pointermove', mover);
    addEventListener('pointerup', soltar);
    addEventListener('pointercancel', cancelar);
  }
  function teclaMoldura(ev: KeyboardEvent) {
    const passo = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[ev.key];
    const k = ev.shiftKey ? 10 : 1;
    if (ev.key === 'Escape' || ev.key === 'Enter') mexendo = false;
    else if (passo) {
      const [x, y, w, h] = caixaDaMoldura(daqui0.papel);
      porMoldura([x + passo[0] * k, y + passo[1] * k, w, h], 'moldura');
    } else return;
    ev.preventDefault();
    ev.stopPropagation();
  }
  /** clicar em cima do desenho da moldura, na margem da folha, pega nela */
  function naMoldura(ev: PointerEvent): boolean {
    if (!daqui0.papel.mold || !el) return false;
    const f = el.getBoundingClientRect();
    const px = (ev.clientX - f.x) / esc / PX, py = (ev.clientY - f.y) / esc / PX;
    const p = daqui0.papel;
    const m = p.margem;
    if (px > m && px < p.w - m && py > m && py < p.h - m) return false;
    const [x, y, w, h] = caixaDaMoldura(p);
    const faixa = Math.min(p.w, p.h) * 0.05;
    if (px < x - 2 || py < y - 2 || px > x + w + 2 || py > y + h + 2) return false;
    return px < x + faixa || py < y + faixa || px > x + w - faixa || py > y + h - faixa;
  }

  // ---------- peças ----------
  let escolhida = $state<string | null>(null);
  let editando = $state<string | null>(null);
  /** enquanto se arrasta, só a tela muda; ao soltar, grava */
  let viva = $state.raw<Peca | null>(null);
  const folha = $derived<Folha>(vivaMold ? { ...daqui0, papel: { ...daqui0.papel, moldC: vivaMold } } : viva ? { ...daqui0, pecas: daqui0.pecas.map((p) => (p.id === viva!.id ? viva! : p)) } : daqui0);
  const mold = $derived(caixaDaMoldura(folha.papel));
  /** quanto a moldura passa da folha, para dar para rolar até ela */
  // igual dos dois lados (a folha fica no meio) e pela moldura já solta: durante o arrasto a folha não pode andar
  const beira = $derived.by(() => {
    const p = daqui0.papel;
    if (!p.mold) return { l: 0, c: 0, b: 0 };
    const [x, y, w, h] = caixaDaMoldura(p);
    return { l: Math.max(0, -x, x + w - p.w), c: Math.max(0, -y), b: Math.max(0, y + h - p.h) };
  });
  /** Muda a moldura sem a folha sair do lugar na tela. */
  async function semAndar(mudar: () => void) {
    const antes = el?.getBoundingClientRect();
    mudar();
    await tick();
    const rola = mesa?.closest('.rolagem'), depois = el?.getBoundingClientRect();
    if (rola && antes && depois) rola.scrollBy(depois.x - antes.x, depois.y - antes.y);
  }
  const peca = $derived(folha.pecas.find((p) => p.id === escolhida) ?? null);
  const trocar = (p: Peca, chave?: string) => {
    const nova = lerPeca(p);
    if (nova) mudarFolha({ ...daqui0, pecas: daqui0.pecas.map((x) => (x.id === nova.id ? nova : x)) }, chave && `${nova.id}-${chave}`);
  };
  function escolher(id: string | null, foco = true) {
    escolhida = id;
    if (id) {
      aba = 'peca';
      if (foco) void tick().then(() => moldura?.focus({ preventScroll: true }));
    } else if (aba === 'peca') aba = 'enfeites';
  }
  /** no meio do pedaço da folha que está à vista */
  function centro(): [number, number] {
    const f = el?.getBoundingClientRect();
    const r = mesa?.closest('.rolagem')?.getBoundingClientRect();
    if (!f || !r) return [folha.papel.w / 2, folha.papel.h / 2];
    const v = (a: number, b: number, c: number, d: number, tam: number) => Math.min(tam * 0.9, Math.max(tam * 0.1, ((Math.max(a, c) + Math.min(b, d)) / 2 - a) / esc / PX));
    return [v(f.left, f.right, r.left, r.right, folha.papel.w), v(f.top, f.bottom, r.top, r.bottom, folha.papel.h)];
  }
  function por(parte: Partial<Peca>) {
    if (daqui0.pecas.length >= LIMITE_PECAS) return onaviso(`A folha já tem ${LIMITE_PECAS} peças.`, false);
    const [x, y] = centro();
    const nova = lerPeca({ id: novoId(), x, y, ...parte });
    if (!nova) return;
    mudarFolha({ ...daqui0, pecas: [...daqui0.pecas, nova] });
    escolher(nova.id);
    return nova;
  }
  function porArte(src: string) {
    const menor = Math.min(folha.papel.w, folha.papel.h);
    const tipo = src.startsWith('acervo:') ? doAcervo(src.slice(7))?.tipo : '';
    por({ src, w: menor * (tipo === 'lacre' ? 0.2 : tipo === 'enfeite' ? 0.5 : 0.35) });
  }
  async function porTexto() {
    const nova = por({ txt: 'Escreva aqui', w: folha.papel.w * 0.4, tam: Math.round(folha.papel.letra * 1.4) });
    if (nova) editando = nova.id;
  }
  async function porDaGaleria() {
    const c = await escolherImagem({ titulo: 'Imagem na folha' });
    if (c) por({ src: c, w: Math.min(folha.papel.w, folha.papel.h) * 0.45 });
  }
  function tirar() {
    if (!escolhida) return;
    const id = escolhida;
    escolher(null);
    mudarFolha({ ...daqui0, pecas: daqui0.pecas.filter((p) => p.id !== id) });
  }
  function duplicar() {
    if (peca) por({ ...peca, id: novoId(), x: peca.x + 6, y: peca.y + 6 });
  }
  function ordem(frente: boolean) {
    if (!peca) return;
    const resto = daqui0.pecas.filter((p) => p.id !== peca.id);
    mudarFolha({ ...daqui0, pecas: frente ? [...resto, peca] : [peca, ...resto] });
  }
  function noTexto() {
    const src = peca?.src;
    if (!src) return;
    tirar();
    editor?.porImagemNoTexto(src);
  }
  function escrito(id: string, t: string) {
    editando = null;
    const p = daqui0.pecas.find((x) => x.id === id);
    if (!p || p.txt === t) return;
    if (t.trim()) trocar({ ...p, txt: t });
    else mudarFolha({ ...daqui0, pecas: daqui0.pecas.filter((x) => x.id !== id) });
  }

  // ---------- arrastar, tamanho e giro ----------
  let moldura = $state<HTMLDivElement>();
  let parar: (() => void) | null = null;
  function seguir(ev: PointerEvent, p: Peca, conta: (dx: number, dy: number, e: PointerEvent) => Partial<Peca>) {
    ev.preventDefault();
    ev.stopPropagation();
    parar?.();
    const mover = (e: PointerEvent) => {
      if (!viva && Math.hypot(e.clientX - ev.clientX, e.clientY - ev.clientY) < 3) return;
      viva = lerPeca({ ...p, ...conta((e.clientX - ev.clientX) / esc / PX, (e.clientY - ev.clientY) / esc / PX, e) });
    };
    const fim = (guardar: boolean) => {
      removeEventListener('pointermove', mover);
      removeEventListener('pointerup', soltar);
      removeEventListener('pointercancel', cancelar);
      parar = null;
      const v = viva;
      if (v && guardar) trocar(v);
      viva = null;
    };
    const soltar = () => fim(true);
    const cancelar = () => fim(false);
    parar = cancelar;
    addEventListener('pointermove', mover);
    addEventListener('pointerup', soltar);
    addEventListener('pointercancel', cancelar);
  }
  $effect(() => () => parar?.());
  const levar = (ev: PointerEvent, p: Peca) => seguir(ev, p, (dx, dy) => ({ x: p.x + dx, y: p.y + dy }));
  function tamanho(ev: PointerEvent, p: Peca, lado: 1 | -1) {
    const r = ((p.g ?? 0) * Math.PI) / 180;
    // o lado oposto fica no lugar
    seguir(ev, p, (dx, dy) => {
      const d = Math.max(2 - p.w, (dx * Math.cos(r) + dy * Math.sin(r)) * lado);
      const w = p.w + d;
      return { w, x: p.x + (d / 2) * lado * Math.cos(r), y: p.y + (d / 2) * lado * Math.sin(r), ...(p.txt !== undefined && ev.shiftKey ? { tam: ((p.tam ?? 17) * w) / p.w } : {}) };
    });
  }
  function girar(ev: PointerEvent, p: Peca) {
    const f = el!.getBoundingClientRect();
    const cx = f.x + p.x * PX * esc;
    const cy = f.y + p.y * PX * esc;
    seguir(ev, p, (_x, _y, e) => {
      let g = (Math.atan2(e.clientX - cx, cy - e.clientY) * 180) / Math.PI;
      const reto = Math.round(g / 45) * 45;
      if (Math.abs(g - reto) < 4) g = reto;
      return { g };
    });
  }
  function pegar(ev: PointerEvent) {
    const alvo = ev.target as Element;
    if (alvo.closest('.alca, .moldura-peca, .guia-moldura')) return;
    if (mexendo) mexendo = false;
    else if (!editando && ev.button === 0 && !alvo.closest('[data-peca], .pino-peca') && naMoldura(ev)) {
      mexerNaMoldura();
      return puxarMoldura(ev, 0, 0);
    }
    const id = alvo.closest<HTMLElement>('[data-peca]')?.dataset.peca;
    if (editando) {
      if (id === editando) return;
      (document.activeElement as HTMLElement | null)?.blur();
    }
    if (!id || ev.button !== 0) return escolher(null);
    const p = daqui0.pecas.find((x) => x.id === id);
    if (!p) return;
    escolher(id);
    levar(ev, p);
  }
  function tecla(ev: KeyboardEvent) {
    if (!peca) return;
    const passo = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[ev.key];
    const k = ev.shiftKey ? 10 : 1;
    if (ev.key === 'Delete' || ev.key === 'Backspace') tirar();
    else if (ev.key === 'Escape') escolher(null);
    else if (ev.key === 'Enter' && peca.txt !== undefined) editando = peca.id;
    else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'd') duplicar();
    else if (passo) trocar({ ...peca, x: peca.x + passo[0] * k, y: peca.y + passo[1] * k }, 'lugar');
    else return;
    ev.preventDefault();
    ev.stopPropagation();
  }

  // ---------- tamanho na tela ----------
  let largura = $state(800);
  let altura = $state(600);
  let zoom = $state<number | null>(null);
  const justo = $derived.by(() => {
    const l = (largura - 82) / (folha.papel.w * PX);
    const a = (altura - 130) / (folha.papel.h * PX);
    return Math.max(0.2, Math.min(2, l, Math.max(1, a)));
  });
  const esc = $derived(zoom ?? justo);
  const passos = [0.25, 0.33, 0.5, 0.67, 0.8, 1, 1.25, 1.5, 2, 2.5, 3];
  const mudarZoom = (d: 1 | -1) => (zoom = (d > 0 ? passos.find((x) => x > esc + 0.01) : passos.filter((x) => x < esc - 0.01).at(-1)) ?? esc);

  // ---------- o texto passou da folha? ----------
  let passou = $state(0);
  const corpoDoTexto = () => el?.querySelector<HTMLElement>('.mu-corpo') ?? null;
  /** quantos mm de texto ficam de fora (parte da margem de baixo ainda serve) */
  function medirSobra() {
    const c = corpoDoTexto();
    if (!c) return (passou = 0);
    const sobra = c.offsetHeight / PX - daqui0.papel.h - daqui0.papel.margem * 0.5;
    return (passou = sobra > 0.5 ? sobra : 0);
  }
  $effect(() => {
    const c = el && capitulo ? corpoDoTexto() : null;
    if (!c) return;
    const o = new ResizeObserver(() => medirSobra());
    o.observe(c);
    return () => o.disconnect();
  });
  $effect(() => {
    void daqui0.papel;
    untrack(medirSobra);
  });
  function aumentar() {
    const p = daqui0.papel;
    mudarFolha({ ...daqui0, papel: lerPapel({ ...p, h: Math.ceil(p.h + passou + p.margem * 0.5) }) });
  }
  async function diminuir() {
    for (let i = 0; i < 12 && medirSobra(); i++) {
      const p = daqui0.papel;
      if (p.letra <= 5) break;
      mudarFolha({ ...daqui0, papel: lerPapel({ ...p, letra: Math.max(5, p.letra * Math.max(0.75, Math.min(0.97, Math.sqrt(p.h / (p.h + passou))))) }) }, 'caber');
      await tick();
    }
    if (medirSobra()) onaviso('Mesmo com a letra no mínimo o texto não cabe. Aumente a folha.', false);
  }

  // ---------- baixar ----------
  async function baixar(tipo: 'png' | 'pdf') {
    menu = false;
    if (ocupado || !el) return;
    ocupado = true;
    try {
      escolher(null);
      editor?.salvar();
      await gravador.descarregar();
      await tick();
      const x = await import('./exportar');
      const nome = livro.titulo.replace(/[<>:"/\\|?*]/g, ' ').trim() || 'documento';
      const entregar = (b: Blob, arquivo: string) => {
        const url = URL.createObjectURL(b);
        const a = document.createElement('a');
        a.href = url;
        a.download = arquivo;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      };
      const prontas: { c: HTMLCanvasElement; folha: Folha }[] = [];
      for (const [i, p] of paginas.entries()) {
        const folha = semPecasDoMestre(p.folha);
        // a que está aberta sai como está na tela
        const c = p.c.id === capitulo?.id ? await x.desenharFolha(el, p.folha, letradas) : await x.desenharPagina({ folha, texto: semMestreNoTexto(textoDaPagina(p.c.id)) }, oficina.meta.estilos ?? NENHUM, letradas);
        if (tipo === 'png') entregar(await x.emPng(c), `${nome}${paginas.length > 1 ? ` (página ${i + 1})` : ''}.png`);
        else prontas.push({ c, folha });
      }
      if (tipo === 'pdf') entregar(await x.emPdf(prontas), `${nome}.pdf`);
      onaviso(`${tipo.toUpperCase()} na pasta de downloads, sem o que é só do mestre.${passou ? ' O texto que passa da folha ficou cortado.' : ''}`, false);
    } catch (e) {
      onaviso(`Não deu para montar o arquivo: ${e instanceof Error ? e.message : e}`, false);
    } finally {
      ocupado = false;
    }
  }
  function atalho(ev: KeyboardEvent) {
    if (ev.defaultPrevented || document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
    if (ev.key === 'Escape' && menu) return void (menu = false);
    if (!(ev.ctrlKey || ev.metaKey) || (ev.target as Element).closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
    const k = ev.key.toLowerCase();
    if (k !== 'z' && k !== 'y') return;
    ev.preventDefault();
    if (k === 'y' || ev.shiftKey) refazer();
    else desfazer();
  }
</script>

<svelte:window onkeydown={atalho} onpointerdown={(ev) => { if (menu && !(ev.target as Element).closest?.('.exporta')) menu = false; }} />

<div class="doc" class:sem-painel={!painel} class:varias={paginas.length > 1 && capitulo}>
  <header class="topo">
    <button type="button" class="mu-b ico" aria-label="Voltar para os textos" title="Voltar para os textos" onclick={onvoltar}><ArrowLeft size={16} /></button>
    <input type="text" class="titulo" maxlength={LIMITES_LIVRO.titulo} aria-label="Nome do documento" value={livro.titulo}
      oninput={(e) => mudarLivro({ titulo: e.currentTarget.value }, 'titulo')} onblur={(e) => { if (!e.currentTarget.value.trim()) mudarLivro({ titulo: 'Sem título' }, 'titulo'); }} />
    <span class="grupo" role="group" aria-label="Folha">
      <span class="rotulo">Folha</span>
      <button type="button" class="mu-b ico mini solto" aria-label="Desfazer na folha" title="Desfazer papel e enfeites" disabled={!podeVoltar} onclick={desfazer}><Undo2 size={14} /></button>
      <button type="button" class="mu-b ico mini solto" aria-label="Refazer na folha" title="Refazer papel e enfeites" disabled={!podeRefazer} onclick={refazer}><Redo2 size={14} /></button>
    </span>
    <span class="grupo" role="group" aria-label="Zoom">
      <button type="button" class="mu-b ico mini solto" aria-label="Diminuir na tela" onclick={() => mudarZoom(-1)}><Minus size={14} /></button>
      <button type="button" class="mu-b mini solto" aria-label="Ajustar à tela" title="Ajustar à tela" onclick={() => (zoom = null)}>{Math.round(esc * 100)}%</button>
      <button type="button" class="mu-b ico mini solto" aria-label="Aumentar na tela" onclick={() => mudarZoom(1)}><Plus size={14} /></button>
    </span>
    {#if paginas.length < 2 && capitulo}<button type="button" class="mu-b mini" title="Pôr outra página depois desta" onclick={novaPagina}><Plus size={13} /> Página</button>{/if}
    <span class="folga"></span>
    <div class="exporta">
      <button type="button" class="mu-b" aria-haspopup="menu" aria-expanded={menu} disabled={ocupado} onclick={() => (menu = !menu)}><Download size={14} /> {ocupado ? 'Montando…' : 'Baixar'}</button>
      {#if menu}
        <div class="menu" role="group" aria-label="Baixar o documento">
          <button type="button" class="mu-b" onclick={() => baixar('png')}>Imagem (PNG)</button>
          <button type="button" class="mu-b" onclick={() => baixar('pdf')}>PDF</button>
          <small>O que é só do mestre fica de fora. Para entregar aos jogadores: na mesa, aba Artes, "Entregar um documento".</small>
        </div>
      {/if}
    </div>
    <button type="button" class="mu-b ico" aria-label="Papel e enfeites" title={painel ? 'Esconder o painel' : 'Mostrar o painel'} aria-pressed={painel} onclick={() => (painel = !painel)}><PanelRight size={16} /></button>
    <button type="button" class="mu-b ico" aria-label="Duplicar o documento" title="Duplicar o documento" onclick={() => { editor?.salvar(); onduplicar(); }}><Copy size={15} /></button>
    <button type="button" class="mu-b ico" aria-label="Mandar o documento para a lixeira" title="Mandar o documento para a lixeira" onclick={onexcluir}><Trash2 size={15} /></button>
  </header>

  {#if paginas.length > 1 && capitulo}
    <Paginas {paginas} atual={capitulo.id} textoDe={textoDaPagina} estilos={oficina.meta.estilos ?? NENHUM} onescolher={abrirPagina} onordem={ordenar} onduplicar={duplicarPagina} ontirar={tirarPagina} onnova={novaPagina} />
  {/if}

  <div class="meio" bind:clientWidth={largura} bind:clientHeight={altura}>
    {#if passou}
      <div class="passou" role="status">O texto passa da folha.
        <button type="button" class="mu-b mini pri" disabled={passando} onclick={continuar}>{paginas.at(-1)?.c.id === capitulo?.id ? 'Continuar noutra página' : 'Continuar na próxima página'}</button>
        <button type="button" class="mu-b mini" onclick={aumentar}>Aumentar a folha</button>
        <button type="button" class="mu-b mini" onclick={diminuir}>Diminuir a letra</button>
      </div>
    {/if}
    {#if quebrado || !capitulo}
      <p class="mu-erro" role="alert">O texto deste documento não abriu. O arquivo ficou como estava no disco, e nada é escrito por cima.</p>
    {:else}
      {#key capitulo.id}
        <Editor bind:this={editor} rotulo="Texto do documento" capitulo={capitulo.id} texto={untrack(() => oficina.textos.get(capitulo.id)?.texto ?? '')} reconhecedor={semNomes} linguas={letradas} estilos={oficina.meta.estilos ?? NENHUM} onestilos={(e) => oficina.mudarMeta({ estilos: e }, 'estilos')} {onaviso}
          onsalvar={(id, t) => oficina.guardarTexto(id, t)} onlinhas={() => {}} {onabrirentrada} onbiblioteca={() => (buscando = true)}>
          {#snippet cercar(corpo)}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div class="mesa" bind:this={mesa} style="padding:{34 + beira.c * PX * esc}px {30 + beira.l * PX * esc}px {60 + beira.b * PX * esc}px {30 + beira.l * PX * esc}px" onpointerdown={pegar} ondblclick={(ev) => { const id = (ev.target as Element).closest<HTMLElement>('[data-peca]')?.dataset.peca ?? ((ev.target as Element).closest('.moldura-peca') ? escolhida : null); if (id && folha.pecas.find((p) => p.id === id)?.txt !== undefined) { escolher(id, false); editando = id; } }}
              onfocusin={(ev) => { if ((ev.target as Element).closest('.mu-corpo') && escolhida) escolher(null); }}>
              <div class="tamanho" style="width:{folha.papel.w * PX * esc}px;height:{(folha.papel.h + passou) * PX * esc}px">
                <FolhaVisual {folha} {esc} bind:el {corpo} {editando} onescrito={escrito} />
                {#if mexendo && folha.papel.mold}
                  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
                  <div class="guia-moldura" bind:this={guia} role="group" tabindex="0" aria-label="Moldura: arraste para mover, puxe as bolinhas para esticar, setas mudam o lugar, Esc termina"
                    style="left:{mold[0] * PX * esc}px;top:{mold[1] * PX * esc}px;width:{mold[2] * PX * esc}px;height:{mold[3] * PX * esc}px" onpointerdown={(ev) => puxarMoldura(ev, 0, 0)} onkeydown={teclaMoldura}>
                    {#each LADOS_MOLD as [ex, ey] (`${ex}${ey}`)}<span class="alca" role="presentation" title="Esticar (Shift não deforma, Alt dos dois lados)" data-lado={`${ex},${ey}`} style="left:{(ex + 1) * 50}%;top:{(ey + 1) * 50}%;margin:-7px;cursor:{ex && ey ? (ex === ey ? 'nwse' : 'nesw') : ex ? 'ew' : 'ns'}-resize" onpointerdown={(ev) => puxarMoldura(ev, ex, ey)}></span>{/each}
                  </div>
                {/if}
                {#each folha.pecas.filter((p) => p.atras && p.id !== escolhida) as p (p.id)}
                  <button type="button" class="pino-peca" aria-label="Escolher a peça que está atrás do texto" title="Peça atrás do texto" style="left:{p.x * PX * esc}px;top:{p.y * PX * esc}px" onpointerdown={(ev) => { if (ev.button === 0) { escolher(p.id); levar(ev, p); } }} onclick={() => escolher(p.id)}></button>
                {/each}
                {#if peca && !editando}
                  {#key peca.id}
                    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
                    <div class="moldura-peca" bind:this={moldura} role="group" tabindex="0" aria-label="Peça escolhida: arraste para mover, setas mudam o lugar, Delete tira"
                      style="left:{peca.x * PX * esc}px;top:{peca.y * PX * esc}px;width:{peca.w * PX * esc}px;rotate:{peca.g ?? 0}deg" onpointerdown={(ev) => { if (ev.button === 0) { moldura?.focus({ preventScroll: true }); levar(ev, peca); } }} onkeydown={tecla}>
                      <span class="molde" {@attach (no) => {
                        // a altura vem da própria peça (texto e imagem têm a que precisam)
                        const alvo = el?.querySelector<HTMLElement>(`[data-peca="${peca.id}"]`);
                        if (!alvo) return;
                        const e = esc;
                        const o = new ResizeObserver(() => (no.style.height = `${alvo.offsetHeight * e}px`));
                        o.observe(alvo);
                        return () => o.disconnect();
                      }}></span>
                      <span class="alca giro" role="presentation" title="Girar" onpointerdown={(ev) => girar(ev, peca)}></span>
                      {#each ['cima', 'baixo'] as v (v)}
                        <span class="alca e {v}" role="presentation" title="Tamanho" onpointerdown={(ev) => tamanho(ev, peca, -1)}></span>
                        <span class="alca d {v}" role="presentation" title="Tamanho" onpointerdown={(ev) => tamanho(ev, peca, 1)}></span>
                      {/each}
                    </div>
                  {/key}
                {/if}
              </div>
            </div>
          {/snippet}
        </Editor>
      {/key}
    {/if}
  </div>

  {#if painel}
    <PainelFolha folha={daqui0} {mexendo} onmoldura={mexerNaMoldura} onmoldurapadrao={() => porMoldura(undefined)} {peca} bind:aba linguas={letradas} onfolha={mudarFolha} onpeca={trocar} onarte={porArte} ontexto={porTexto} ongaleria={porDaGaleria} ontirar={tirar} onduplicar={duplicar} onordem={ordem} onescrever={() => (editando = escolhida)} onnotexto={noTexto} />
  {/if}
</div>

{#if buscando}<BuscarDaBiblioteca {oficina} varios confirmar="Pôr no texto" onescolher={(l) => { buscando = false; const x = paraTexto(oficina, l); editor?.porDaBiblioteca(x.nomes, x.imagens); }} onfechar={() => (buscando = false)} />{/if}

<style>
  .doc { display: grid; grid-template-columns: minmax(0, 1fr) 290px; grid-template-rows: auto minmax(0, 1fr); height: 100%; min-height: 0; }
  .doc.sem-painel { grid-template-columns: minmax(0, 1fr); }
  .doc.varias { grid-template-columns: 122px minmax(0, 1fr) 290px; }
  .doc.varias.sem-painel { grid-template-columns: 122px minmax(0, 1fr); }
  .guia-moldura { position: absolute; z-index: 5; box-sizing: border-box; outline: 2px dashed var(--sage) !important; outline-offset: 1px; cursor: move; touch-action: none; }
  .topo { grid-column: 1 / -1; display: flex; align-items: center; gap: 6px; padding: 8px 12px; border-bottom: 1px solid var(--borda); }
  .titulo { width: min(260px, 100%); min-width: 60px; font-family: var(--serif); font-size: 17px !important; }
  .grupo { display: inline-flex; align-items: center; gap: 1px; margin-left: 6px; }
  .rotulo { font-size: 12px; color: var(--muted); }
  .folga { flex: 1; }
  .topo [aria-pressed='true'] { color: var(--sage); }
  .exporta { position: relative; }
  .menu { position: absolute; z-index: 40; right: 0; top: calc(100% + 4px); width: 190px; padding: 8px; display: flex; flex-direction: column; gap: 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--menu); box-shadow: var(--elev-2), 0 8px 24px rgba(0, 0, 0, 0.3); }
  .menu small { font-size: 12px; color: var(--muted); }
  .meio { position: relative; display: flex; flex-direction: column; min-width: 0; min-height: 0; }
  .meio :global(.ferramentas), .meio :global(.barra-img) { padding-left: 12px; padding-right: 12px; }
  .meio :global(.rolagem) { background: color-mix(in srgb, var(--texto) 9%, var(--bg)); }
  .passou { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 6px 12px; border-bottom: 1px solid var(--borda); font-size: 12.5px; color: var(--aviso); order: 2; }
  .mesa { box-sizing: border-box; min-width: 100%; width: max-content; min-height: 100%; padding: 34px 30px 60px; }
  .tamanho { position: relative; margin: 0 auto; }
  .mesa :global(.wf-papel > svg) { filter: drop-shadow(0 3px 9px rgba(0, 0, 0, 0.35)); }
  .mesa :global(.wf-peca) { cursor: move; touch-action: none; }
  .mesa :global(.wf-peca:has([contenteditable])) { cursor: text; }
  .mesa :global(.wf-peca[data-so-mestre]) { outline: 2px dashed #a8641b; outline-offset: 2px; }
  .mesa :global(.wf-solto[contenteditable]) { outline: 2px solid var(--sage) !important; outline-offset: 2px; }
  .pino-peca { position: absolute; z-index: 4; width: 15px; height: 15px; padding: 0; translate: -50% -50%; border: 2px solid var(--sage); border-radius: 50%; background: var(--bg); opacity: 0.45; cursor: move; touch-action: none; }
  .pino-peca:hover, .pino-peca:focus-visible { opacity: 1; }
  .moldura-peca { position: absolute; z-index: 5; translate: -50% -50%; outline: 2px solid var(--sage) !important; outline-offset: 1px; cursor: move; touch-action: none; }
  .molde { display: block; }
  .alca { position: absolute; width: 14px; height: 14px; box-sizing: border-box; border: 2px solid var(--sage); border-radius: 50%; background: var(--bg); touch-action: none; }
  .giro { left: calc(50% - 7px); top: -28px; cursor: grab; }
  .e { left: -8px; cursor: ew-resize; }
  .d { right: -8px; cursor: ew-resize; }
  .cima { top: -8px; }
  .baixo { bottom: -8px; }
</style>
