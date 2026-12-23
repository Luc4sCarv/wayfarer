<script lang="ts">
  // Seleção em área (Rodada 3, Y1e). Com a ferramenta Selecionar: arrastar no vazio desenha um retângulo azul e, ao soltar,
  // seleciona o que cai dentro (tokens, peças de mapa, fontes de luz, paredes, desenhos e textos); Shift/Ctrl+clique soma ou
  // tira um item; clicar no vazio limpa. Com vários itens selecionados, arrastar um deles move o grupo todo. Também cuida de
  // Delete, Ctrl+C / X / V / D e das ações do menu de botão direito sobre a seleção (copiar, recortar, colar, duplicar, apagar).
  // Os ouvintes ficam na janela, na fase de captura, para chegar antes dos de cada camada (que continuam tratando o clique
  // simples num item só). A lógica pura está em selecaoArea.ts.
  import { confirmar } from '../ui/confirmar';
  import type { ContextoGrade, Pt } from './geometria';
  import type { Pagina } from './paginas';
  import type { VistaMapa } from './mapa';
  import { adicionarFonte, adicionarParede, fonteNoPonto, paredeNoPonto, type ConfigLuz, type FonteLuz } from './luz';
  import { adicionarRecortes, removerObjetosPorId, todosObjetos } from './recortes';
  import { caminhoCruza, type Seg } from './visibilidade';
  import { destinosDoArrasto, encaixaNaGrade, encaixarToken, tokenNoPonto, type AcaoToken, type CamadaToken, type Movimento, type Retangulo } from './tokens';
  import type { Anotacao } from './anotacoes';
  import {
    alternarItem, caixaDoItem, caixaDosItens, centroDaCaixa, desenhosNaArea, fontesNaArea, guardarTransferencia, itensDaSelecao, lerTransferencia, moverNaLuz, moverPecas,
    paredesNaArea, pecaNoPonto, pecasEditaveis, pecasNaArea, planejarColagem, removerDaLuz, selecaoDe, selecaoIgual, selecaoVazia, soDoTipo, tokensEditaveis, tokensNaArea,
    totalColagem, totalSelecao, unirSelecoes, type CaixaMundo, type SelecaoMista, type TipoSel,
  } from './selecaoArea';

  /** o que a camada de desenhos oferece (os desenhos são locais e vivem lá) */
  export interface ApiDesenhos {
    todas: () => Anotacao[];
    idsNaArea: (r: Retangulo) => string[];
    idNoPonto: (p: Pt) => string | null;
    moverIds: (ids: readonly string[], dx: number, dy: number) => void;
    apagarIds: (ids: readonly string[]) => void;
    colarAnotacoes: (novas: Anotacao[]) => void;
  }

  let {
    mapaEl, pagina, vista, largura, altura, ehMestre, camadaAtiva, ferr, ferramentaLuz, ocupado = false, grade, bloqueios = [], atalhosAvancados = true,
    tokens = $bindable([]), pecas = $bindable([]), fontes = $bindable([]), paredes = $bindable([]), desenhos = $bindable([]),
    desenhosApi, posicaoFonte, onmovertokens, aoEditar, aoMudarLuz, aoAcaoToken, aviso,
  }: {
    mapaEl: HTMLElement | undefined;
    /** a página como quem olha a vê (a mesma que as camadas recebem) */
    pagina: Pagina;
    vista: VistaMapa;
    largura: number;
    altura: number;
    ehMestre: boolean;
    camadaAtiva: string;
    ferr: string;
    ferramentaLuz: string;
    /** algo no meio (traço de parede, alinhar/separar camada): a seleção em área fica quieta */
    ocupado?: boolean;
    grade: ContextoGrade;
    bloqueios?: readonly Seg[];
    atalhosAvancados?: boolean;
    tokens?: string[];
    pecas?: string[];
    fontes?: string[];
    paredes?: string[];
    desenhos?: string[];
    desenhosApi: () => ApiDesenhos | undefined;
    posicaoFonte: (f: FonteLuz) => Pt;
    onmovertokens: (movs: Movimento[]) => void;
    aoEditar: (f: (p: Pagina) => Pagina) => void;
    aoMudarLuz: (f: (l: ConfigLuz) => ConfigLuz) => void;
    aoAcaoToken: (a: AcaoToken) => void;
    aviso: (texto: string) => void;
  } = $props();

  const MOVE_MIN = 5;
  const MUITOS = 10;

  const ativo = $derived(ferr === 'selecionar' && !ocupado);
  const editandoLuz = $derived(ehMestre && camadaAtiva === 'luz' && ferramentaLuz === 'editar');
  const tokensE = $derived(tokensEditaveis(pagina, ehMestre, camadaAtiva));
  const pecasE = $derived(pecasEditaveis(pagina, ehMestre, camadaAtiva));

  const sel = (): SelecaoMista => ({ tokens: [...tokens], pecas: [...pecas], fontes: [...fontes], paredes: [...paredes], desenhos: [...desenhos] });
  function definir(s: SelecaoMista) {
    if (selecaoIgual(s, sel())) return;
    tokens = s.tokens;
    pecas = s.pecas;
    fontes = s.fontes;
    paredes = s.paredes;
    desenhos = s.desenhos;
  }
  const limpar = () => definir(selecaoVazia());
  const total = $derived(tokens.length + pecas.length + fontes.length + paredes.length + desenhos.length);

  // o que sumiu da página (apagado, outra página) sai da seleção
  $effect(() => {
    const ok = new Set(pecasE.map((r) => r.id));
    if (pecas.some((id) => !ok.has(id))) pecas = pecas.filter((id) => ok.has(id));
  });

  // ---------- coordenadas ----------
  const local = (e: { clientX: number; clientY: number }) => {
    const r = mapaEl!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const mundo = (e: { clientX: number; clientY: number }): Pt => {
    const p = local(e);
    return { x: (p.x - vista.x) / vista.zoom, y: (p.y - vista.y) / vista.zoom };
  };
  /** o ponteiro, em px do mundo (para colar perto dele); null = nunca esteve sobre o mapa */
  let ponteiro: Pt | null = null;
  $effect(() => {
    const el = mapaEl;
    if (!el) return;
    const mexer = (e: PointerEvent) => (ponteiro = mundo(e));
    const sair = () => (ponteiro = null);
    el.addEventListener('pointermove', mexer);
    el.addEventListener('pointerleave', sair);
    return () => {
      el.removeEventListener('pointermove', mexer);
      el.removeEventListener('pointerleave', sair);
    };
  });
  const centroDaVista = (): Pt => ({ x: (largura / 2 - vista.x) / vista.zoom, y: (altura / 2 - vista.y) / vista.zoom });

  // ---------- o que há sob o ponteiro ----------
  type Alvo = { tipo: TipoSel; id: string };
  /** o item mais por cima sob o ponto; `so` restringe a quem já está na seleção */
  function acharNoPonto(p: Pt, so?: SelecaoMista): Alvo | null {
    const ok = (t: TipoSel, id: string) => !so || so[t].includes(id);
    const tk = tokenNoPonto(tokensE.filter((t) => ok('tokens', t.id)), p, pagina.celulaPx);
    if (tk) return { tipo: 'tokens', id: tk.id };
    if (editandoLuz) {
      const f = fonteNoPonto({ ...pagina.luz, fontes: pagina.luz.fontes.filter((x) => ok('fontes', x.id)) }, p, 12 / vista.zoom, posicaoFonte);
      if (f) return { tipo: 'fontes', id: f.id };
      const w = paredeNoPonto({ ...pagina.luz, paredes: pagina.luz.paredes.filter((x) => ok('paredes', x.id)) }, p, 8 / vista.zoom);
      if (w) return { tipo: 'paredes', id: w.parede.id };
    }
    const d = desenhosApi()?.idNoPonto(p);
    if (d && ok('desenhos', d)) return { tipo: 'desenhos', id: d };
    const pc = pecaNoPonto(pecasE.filter((r) => ok('pecas', r.id)), p);
    return pc ? { tipo: 'pecas', id: pc.id } : null;
  }
  /** botão direito: o item (já selecionado ou não) sob o ponto que a seleção pode ter */
  export function itemNoPonto(p: Pt): Alvo | null {
    return acharNoPonto(p);
  }
  export function estaSelecionado(a: Alvo) {
    return sel()[a.tipo].includes(a.id);
  }
  /** botão direito num item solto: ele passa a ser a seleção (como no Windows) */
  export function selecionarSo(a: Alvo) {
    definir(selecaoDe(a.tipo, [a.id]));
  }

  // ---------- o retângulo ----------
  let retangulo = $state.raw<Retangulo | null>(null);
  /** o que o retângulo pega agora (os tipos que estão editáveis) */
  function dentroDoRetangulo(r: Retangulo): SelecaoMista {
    return {
      tokens: tokensNaArea(tokensE, r, pagina.celulaPx),
      pecas: pecasNaArea(pecasE, r),
      fontes: editandoLuz ? fontesNaArea(pagina.luz.fontes, r, posicaoFonte) : [],
      paredes: editandoLuz ? paredesNaArea(pagina.luz.paredes, r) : [],
      desenhos: desenhosApi()?.idsNaArea(r) ?? [],
    };
  }

  function iniciarArea(e: PointerEvent, p0: Pt, aditivo: boolean, clicaPeca: string | null) {
    const base = sel(); // o soma (Shift/Ctrl) guarda o que já estava selecionado
    const inicio = { x: e.clientX, y: e.clientY };
    let moveu = false;
    const mexer = (ev: PointerEvent) => {
      if (!moveu && Math.hypot(ev.clientX - inicio.x, ev.clientY - inicio.y) < MOVE_MIN) return;
      moveu = true;
      const q = mundo(ev);
      retangulo = { x0: p0.x, y0: p0.y, x1: q.x, y1: q.y };
    };
    const fim = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', mexer);
      window.removeEventListener('pointerup', fim);
      window.removeEventListener('pointercancel', fim);
      window.removeEventListener('keydown', tecla, true);
      const r = retangulo;
      retangulo = null;
      if (ev.type !== 'pointerup') return definir(aditivo ? base : selecaoVazia());
      if (moveu && r) {
        const dentro = dentroDoRetangulo(r);
        definir(aditivo ? unirSelecoes(base, dentro) : dentro);
      } else if (clicaPeca) definir(aditivo ? alternarItem(base, 'pecas', clicaPeca) : selecaoDe('pecas', [clicaPeca]));
      else definir(aditivo ? base : selecaoVazia()); // clique no vazio limpa
    };
    const tecla = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      moveu = false;
      retangulo = null;
    };
    window.addEventListener('pointermove', mexer);
    window.addEventListener('pointerup', fim);
    window.addEventListener('pointercancel', fim);
    window.addEventListener('keydown', tecla, true);
  }

  // ---------- mover o grupo ----------
  /** o fantasma do grupo enquanto arrasta (deslocamento já com o encaixe da grade) */
  let fantasma = $state.raw<{ dx: number; dy: number; bloqueado: boolean } | null>(null);
  function arrastarGrupo(e: PointerEvent, p0: Pt, lider: Alvo) {
    const s = sel();
    const tks = tokensE.filter((t) => s.tokens.includes(t.id));
    const lid = lider.tipo === 'tokens' ? tks.find((t) => t.id === lider.id) : tks[0];
    const limite = { largura: pagina.colunas * pagina.celulaPx, altura: pagina.linhas * pagina.celulaPx };
    const inicio = { x: e.clientX, y: e.clientY };
    let moveu = false;
    let cancelado = false;
    let movs: Movimento[] = [];
    let d = { dx: 0, dy: 0, bloqueado: false };
    const mexer = (ev: PointerEvent) => {
      if (!moveu && Math.hypot(ev.clientX - inicio.x, ev.clientY - inicio.y) < MOVE_MIN) return;
      moveu = true;
      const q = mundo(ev);
      const bruto = { x: q.x - p0.x, y: q.y - p0.y };
      if (lid) {
        // o token líder encaixa na grade e o resto do grupo acompanha o mesmo deslocamento
        movs = destinosDoArrasto(tks, lid.id, bruto, grade, limite, encaixaNaGrade(pagina.grade.encaixar, lid, ev.altKey));
        const m = movs.find((x) => x.id === lid.id);
        d = { dx: m ? m.x - lid.x : bruto.x, dy: m ? m.y - lid.y : bruto.y, bloqueado: false };
        d.bloqueado = bloqueios.length > 0 && !ehMestre && tks.some((t) => movs.some((m2) => m2.id === t.id && caminhoCruza({ x: t.x, y: t.y }, m2, bloqueios)));
      } else d = { dx: bruto.x, dy: bruto.y, bloqueado: false };
      fantasma = d;
    };
    const fim = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', mexer);
      window.removeEventListener('pointerup', fim);
      window.removeEventListener('pointercancel', fim);
      window.removeEventListener('keydown', tecla, true);
      fantasma = null;
      if (ev.type !== 'pointerup' || cancelado) return;
      // clique sem arrastar num item do grupo: fica só ele selecionado
      if (!moveu) return definir(selecaoDe(lider.tipo, [lider.id]));
      if (d.bloqueado) return;
      confirmarMover(s, movs, d.dx, d.dy);
    };
    const tecla = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      cancelado = true;
      fantasma = null;
    };
    window.addEventListener('pointermove', mexer);
    window.addEventListener('pointerup', fim);
    window.addEventListener('pointercancel', fim);
    window.addEventListener('keydown', tecla, true);
  }
  function confirmarMover(s: SelecaoMista, movsTokens: Movimento[], dx: number, dy: number) {
    const mudou = movsTokens.filter((m) => tokensE.some((t) => t.id === m.id && (t.x !== m.x || t.y !== m.y)));
    if (mudou.length) onmovertokens(mudou);
    if (ehMestre && s.pecas.length) {
      const movs = pecasE.filter((r) => s.pecas.includes(r.id)).map((r) => ({ id: r.id, x: r.x + dx, y: r.y + dy }));
      aoEditar((p) => moverPecas(p, movs));
    }
    if (ehMestre && (s.fontes.length || s.paredes.length)) aoMudarLuz((l) => moverNaLuz(l, s.fontes, s.paredes, dx, dy));
    if (s.desenhos.length) desenhosApi()?.moverIds(s.desenhos, dx, dy);
  }

  // ---------- o ponteiro desce ----------
  function aoApertar(e: PointerEvent) {
    if (!ativo || e.button !== 0 || !mapaEl || !(e.target instanceof Node) || !mapaEl.contains(e.target)) return;
    if ((e.target as HTMLElement).closest?.('.flutua, .mira-camada, .menu-contexto, button, input, select, textarea, a')) return;
    const p0 = mundo(e);
    const hit = acharNoPonto(p0);
    const s = sel();
    const soma = e.shiftKey || e.ctrlKey || e.metaKey;
    if (soma) {
      if (hit) {
        // Shift/Ctrl+clique: soma ou tira do grupo (nenhuma camada trata este clique)
        e.stopImmediatePropagation();
        e.preventDefault();
        definir(alternarItem(s, hit.tipo, hit.id));
        return;
      }
      iniciarArea(e, p0, true, null);
      return;
    }
    if (hit) {
      const jaEra = s[hit.tipo].includes(hit.id);
      if (jaEra && (totalSelecao(s) >= 2 || (hit.tipo === 'pecas' && soDoTipo(s, 'pecas')))) {
        // item de um grupo (ou uma peça): arrastar move todos
        e.stopImmediatePropagation();
        e.preventDefault();
        arrastarGrupo(e, p0, hit);
        return;
      }
      if (hit.tipo === 'pecas') {
        // peça (pode ser grande, como um piso): arrastar aqui ainda desenha o retângulo; só o clique seleciona
        iniciarArea(e, p0, false, hit.id);
        return;
      }
      // token, fonte, parede ou desenho sozinho: a camada dele cuida do clique e do arrasto; aqui só some o resto da seleção
      if (!jaEra || totalSelecao(s) > 1) definir(selecaoDe(hit.tipo, [hit.id]));
      return;
    }
    iniciarArea(e, p0, false, null);
  }
  $effect(() => {
    window.addEventListener('pointerdown', aoApertar, true);
    return () => window.removeEventListener('pointerdown', aoApertar, true);
  });

  // ---------- copiar, recortar, colar, duplicar, apagar ----------
  export const temCopia = () => lerTransferencia().length > 0;
  const luzDe = () => pagina.luz;
  function itensDaSelecaoAgora() {
    return itensDaSelecao(pagina, luzDe(), desenhosApi()?.todas() ?? [], sel());
  }
  export function copiar(): number {
    const itens = itensDaSelecaoAgora();
    if (!itens.length) return 0;
    guardarTransferencia(itens);
    aviso(`${itens.length} ${itens.length === 1 ? 'item copiado' : 'itens copiados'}. Ctrl+V cola perto do ponteiro.`);
    return itens.length;
  }
  export function recortar() {
    if (!copiar()) return;
    void apagar(false);
  }
  /** cola as cópias com o centro delas em `alvo` (padrão: o ponteiro; sem ele, o centro da tela) */
  export function colar(alvo?: Pt) {
    colarItens(lerTransferencia(), alvo ?? ponteiro ?? centroDaVista(), false);
  }
  export function duplicar() {
    const itens = itensDaSelecaoAgora();
    if (!itens.length) return;
    colarItens(itens, null, true);
  }
  function colarItens(itens: ReturnType<typeof lerTransferencia>, alvo: Pt | null, deslocarUmaCasa: boolean) {
    if (!itens.length) return void aviso('Nada copiado ainda: selecione e use Ctrl+C.');
    const caixa = caixaDosItens(itens, pagina.celulaPx);
    if (!caixa) return;
    const c = centroDaCaixa(caixa);
    let d = alvo ? { x: alvo.x - c.x, y: alvo.y - c.y } : { x: pagina.celulaPx, y: pagina.celulaPx };
    // os tokens encaixam na grade (o primeiro manda e o resto mantém a formação)
    const t1 = itens.find((i) => i.k === 'token');
    if (t1 && t1.k === 'token' && pagina.grade.encaixar && t1.token.livre !== true) {
      const a = encaixarToken({ x: t1.token.x + d.x, y: t1.token.y + d.y }, t1.token.celulas, grade);
      d = { x: a.x - t1.token.x, y: a.y - t1.token.y };
    }
    // colou no mesmo lugar: desce uma casa, em vez de empilhar
    if (Math.hypot(d.x, d.y) < 4) d = { x: pagina.celulaPx, y: pagina.celulaPx };
    const travadas = (['tokens', 'mestre', 'frente'] as CamadaToken[]).filter((c2) => pagina.camadas[c2].travada === true);
    const plano = planejarColagem(itens, d, {
      ehMestre,
      travadas,
      idsObjetos: todosObjetos(pagina).map((x) => x.objeto.id),
      idsFontes: pagina.luz.fontes.map((f) => f.id),
      idsParedes: pagina.luz.paredes.map((w) => w.id),
    });
    if (!totalColagem(plano)) return void aviso(ehMestre ? 'Nada para colar: a camada está travada.' : 'Só dá para colar desenhos e textos.');
    for (const { token, camada } of plano.tokens) aoAcaoToken({ t: 'adicionar', token, camada, numerar: true });
    for (const camada of ['mestre', 'tokens', 'frente'] as CamadaToken[]) {
      const rs = plano.pecas.filter((x) => x.camada === camada).map((x) => x.recorte);
      if (rs.length) aoEditar((p) => adicionarRecortes(p, rs, camada));
    }
    if (plano.fontes.length || plano.paredes.length) {
      aoMudarLuz((l) => {
        let r = l;
        for (const f of plano.fontes) r = adicionarFonte(r, f);
        for (const w of plano.paredes) r = adicionarParede(r, w);
        return r;
      });
    }
    desenhosApi()?.colarAnotacoes(plano.desenhos);
    // a cópia fica selecionada (os tipos que não estão visíveis agora entram assim mesmo)
    definir({
      tokens: plano.tokens.map((x) => x.token.id),
      pecas: plano.pecas.map((x) => x.recorte.id),
      fontes: plano.fontes.map((f) => f.id),
      paredes: plano.paredes.map((w) => w.id),
      desenhos: plano.desenhos.map((a) => a.id),
    });
  }
  /** Delete / Apagar: com muitos itens pergunta antes */
  export async function apagar(perguntar = true) {
    const s = sel();
    const n = totalSelecao(s);
    if (!n) return;
    if (perguntar && n >= MUITOS && !(await confirmar({ titulo: 'Apagar a seleção', texto: `Apagar os ${n} itens selecionados?`, confirmar: 'Apagar', perigo: true }))) return;
    if (ehMestre) {
      if (s.tokens.length) aoAcaoToken({ t: 'remover', ids: s.tokens });
      if (s.pecas.length) aoEditar((p) => removerObjetosPorId(p, s.pecas));
      if (s.fontes.length || s.paredes.length) aoMudarLuz((l) => removerDaLuz(l, s.fontes, s.paredes));
    }
    if (s.desenhos.length) desenhosApi()?.apagarIds(s.desenhos);
    limpar();
  }

  // ---------- teclado ----------
  const emCampo = (t: EventTarget | null) => !!(t as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"]');
  function aoTecla(e: KeyboardEvent) {
    if (!ativo || e.defaultPrevented || emCampo(e.target)) return;
    const s = sel();
    const n = totalSelecao(s);
    const k = e.key.toLowerCase();
    const ctrl = e.ctrlKey || e.metaKey;
    const tomar = () => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    if (e.key === 'Escape') {
      // sem tomar o evento: o Esc também fecha painéis; com um menu aberto, o Esc é só do menu
      if (n && !document.querySelector('.menu-contexto')) limpar();
      return;
    }
    if (!ctrl && (k === 'delete' || k === 'backspace')) {
      // um item só (token, fonte, parede, desenho): a camada dele apaga; vários, ou uma peça, é aqui
      if (n >= 2 || (n === 1 && s.pecas.length === 1)) {
        tomar();
        void apagar();
      }
      return;
    }
    if (!ctrl || e.altKey || e.shiftKey || !n && k !== 'v') return;
    if (k === 'd' && n) {
      tomar();
      duplicar();
    } else if (k === 'c' && !window.getSelection()?.toString()) {
      tomar();
      copiar();
    } else if (k === 'x') {
      tomar();
      recortar();
    } else if (k === 'v' && lerTransferencia().length) {
      tomar();
      colar();
    }
  }

  // ---------- desenho: retângulo, contornos das peças e do fantasma ----------
  const caixasDaSelecao = $derived.by((): { caixa: CaixaMundo; tipo: TipoSel }[] => {
    if (!total) return [];
    const itens = itensDaSelecao(pagina, pagina.luz, desenhosApi()?.todas() ?? [], sel());
    const tipo: Record<string, TipoSel> = { token: 'tokens', peca: 'pecas', fonte: 'fontes', parede: 'paredes', desenho: 'desenhos' };
    return itens.map((i) => ({ caixa: caixaDoItem(i, pagina.celulaPx), tipo: tipo[i.k] }));
  });
  const ret = $derived(retangulo ? { x: Math.min(retangulo.x0, retangulo.x1) * vista.zoom + vista.x, y: Math.min(retangulo.y0, retangulo.y1) * vista.zoom + vista.y, l: Math.abs(retangulo.x1 - retangulo.x0) * vista.zoom, a: Math.abs(retangulo.y1 - retangulo.y0) * vista.zoom } : null);
</script>

<svelte:window onkeydowncapture={aoTecla} />

{#if ret}
  <div class="area" style="left:{ret.x}px; top:{ret.y}px; width:{ret.l}px; height:{ret.a}px" aria-hidden="true"></div>
{/if}
{#if ativo && (fantasma || caixasDaSelecao.some((c) => c.tipo === 'pecas'))}
  <svg class="contornos" aria-hidden="true">
    <g transform="translate({vista.x} {vista.y}) scale({vista.zoom})">
      {#each caixasDaSelecao as c, i (i)}
        {#if c.tipo === 'pecas'}
          <rect class="peca" x={c.caixa.x0} y={c.caixa.y0} width={c.caixa.x1 - c.caixa.x0} height={c.caixa.y1 - c.caixa.y0} fill="none" vector-effect="non-scaling-stroke" />
        {/if}
        {#if fantasma}
          <rect class="fantasma" class:bloqueado={fantasma.bloqueado} x={c.caixa.x0 + fantasma.dx - (c.caixa.x1 === c.caixa.x0 ? 8 / vista.zoom : 0)} y={c.caixa.y0 + fantasma.dy - (c.caixa.y1 === c.caixa.y0 ? 8 / vista.zoom : 0)} width={Math.max(c.caixa.x1 - c.caixa.x0, 16 / vista.zoom)} height={Math.max(c.caixa.y1 - c.caixa.y0, 16 / vista.zoom)} vector-effect="non-scaling-stroke" />
        {/if}
      {/each}
    </g>
  </svg>
{/if}
{#if total >= 2 && ativo}
  <div class="contador" role="status" aria-live="polite">{total} selecionados</div>
{/if}

<style>
  .area { position: absolute; z-index: 3; pointer-events: none; box-sizing: border-box; background: rgba(79, 143, 224, 0.18); border: 1px solid rgba(79, 143, 224, 0.95); }
  .contornos { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 3; pointer-events: none; overflow: hidden; }
  .peca { stroke: #4f8fe0; stroke-width: 2; stroke-dasharray: 6 4; }
  .fantasma { fill: rgba(79, 143, 224, 0.12); stroke: #4f8fe0; stroke-width: 1.5; stroke-dasharray: 4 3; }
  .fantasma.bloqueado { fill: rgba(192, 57, 43, 0.15); stroke: #c0392b; }
  .contador { position: absolute; z-index: 3; left: 10px; top: 10px; padding: 2px 8px; border-radius: var(--raio-p); background: color-mix(in srgb, var(--painel) 85%, transparent); border: 1px solid var(--borda); color: var(--texto-2); font-size: 11.5px; pointer-events: none; }
</style>
