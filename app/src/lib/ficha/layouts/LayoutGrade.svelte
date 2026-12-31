<script lang="ts">
  // Grade de widgets (os blocos de ../blocos/). Ordem, largura (1 a 12 colunas), altura (automática ou fixa, em px), visibilidade e
  // pilhas (widgets agrupados em abas) vêm de ctx.layout (salvo por ficha).
  // Sem vãos: cada widget é medido (ResizeObserver) e o empacotamento denso (empacotar.ts) põe cada um no lugar mais alto onde cabe;
  // o resultado vira grid-column/grid-row explícitos numa grade de linhas de 2 px.
  // Pilha: só a aba ativa entra no DOM. No modo de edição: alças de mover (arrastar sobre a barra de outro widget empilha),
  // redimensionar pelas bordas e abas arrastáveis (reordenar, mover para outra pilha, soltar fora para desfazer).
  import Grip from 'lucide-svelte/icons/grip';
  import Layers from 'lucide-svelte/icons/layers';
  import { onMount, tick } from 'svelte';
  import Atributos from '../blocos/Atributos.svelte';
  import Ataques from '../blocos/Ataques.svelte';
  import Cabecalho from '../blocos/Cabecalho.svelte';
  import Condicoes from '../blocos/Condicoes.svelte';
  import DefesaBox from '../blocos/DefesaBox.svelte';
  import Defesas from '../blocos/Defesas.svelte';
  import Deslocamento from '../blocos/Deslocamento.svelte';
  import Equipamento from '../blocos/Equipamento.svelte';
  import Globais from '../blocos/Globais.svelte';
  import Habilidades from '../blocos/Habilidades.svelte';
  import ImagemPersonagem from '../blocos/ImagemPersonagem.svelte';
  import Magias from '../blocos/Magias.svelte';
  import Notas from '../blocos/Notas.svelte';
  import Pericias from '../blocos/Pericias.svelte';
  import PontoCard from '../blocos/PontoCard.svelte';
  import Proficiencias from '../blocos/Proficiencias.svelte';
  import Recursos from '../blocos/Recursos.svelte';
  import Sentidos from '../blocos/Sentidos.svelte';
  import Sobre from '../blocos/Sobre.svelte';
  import { ESPACO_WIDGETS, ALTURA_MAX, ALTURA_MIN, ALTURA_PASSO, abaAtiva, colunasEfetivas, COLUNAS_GRADE, definirAltura, definirAtiva, definirColunas, definirVisivel, empilhar, LARG_GRADE_MIN, membrosDe, moverAba, moverWidget, moverWidgetPasso, PRESETS_LARGURA, rotuloItem, tirarDaPilha, WIDGETS, type ItemLayout, type WidgetId } from '../../fichaUi';
  import { empacotar } from '../empacotar';
  import { usarFicha } from '../contexto';

  const c = usarFicha();
  const catalogo = WIDGETS;
  const colunas = $derived(c.larg >= LARG_GRADE_MIN ? COLUNAS_GRADE : 1);
  const efetiva = (it: ItemLayout) => colunasEfetivas(it.colunas, c.larg, catalogo.find((w) => w.id === it.id)?.larguraMin);
  const editando = $derived(c.editandoLayout);
  const visiveis = $derived(c.layout.filter((i) => i.visivel));
  const ocultos = $derived(c.layout.filter((i) => !i.visivel));
  const def = (id: WidgetId) => catalogo.find((w) => w.id === id)!;
  const ativaDe = (it: ItemLayout) => abaAtiva(it);

  // ---------- posição de cada widget (empacotamento denso por alturas medidas) ----------
  const LINHA = 2;
  const ESPACO = $derived(ESPACO_WIDGETS[c.espacamento]);
  const ALTURA_ESTIMADA = 120; // antes da primeira medição (e no servidor)
  let alturas = $state<Record<string, number>>({});
  let ro: ResizeObserver | undefined;
  function medir(caixa: HTMLElement) {
    if (typeof ResizeObserver === 'undefined') return;
    ro ??= new ResizeObserver((es) => {
      let novo: Record<string, number> | null = null;
      for (const e of es) {
        const el = e.target as HTMLElement;
        const id = el.parentElement?.dataset.w;
        const h = Math.ceil((e.borderBoxSize?.[0]?.blockSize ?? el.offsetHeight) / LINHA) * LINHA;
        if (id && Math.abs((novo?.[id] ?? alturas[id] ?? -9) - h) >= 1) (novo ??= {})[id] = h;
      }
      if (novo) alturas = { ...alturas, ...novo };
    });
    ro.observe(caixa);
    return { destroy: () => ro?.unobserve(caixa) };
  }
  // Colunas travadas: quando só o conteúdo cresce (abrir um cartão, adicionar um item), os widgets descem, sem pular para o
  // lado. Mudou o arranjo (ordem, largura, altura fixa, nº de colunas), o empacotamento denso recomeça.
  // (Memória comum, não reativa: só guarda o resultado da conta anterior.)
  let arranjo = '';
  const travadas = new Map<string, number>();
  const empacotado = $derived.by(() => {
    const itens = visiveis.map((it) => ({ id: it.id as string, colunas: colunas === 1 ? 1 : efetiva(it), altura: alturas[it.id] ?? ALTURA_ESTIMADA }));
    const agora = `${colunas}|${visiveis.map((it, i) => `${it.id}:${itens[i].colunas}:${it.altura}`).join()}`;
    if (agora !== arranjo) travadas.clear();
    arranjo = agora;
    const r = empacotar(itens.map((i) => ({ ...i, x: travadas.get(i.id) })), colunas, ESPACO);
    // só trava depois de todos medidos (antes, as alturas são chute)
    if (visiveis.every((it) => it.id in alturas)) for (const p of r.posicoes) travadas.set(p.id, p.x);
    return r;
  });
  const posDe = $derived(new Map(empacotado.posicoes.map((p) => [p.id, p])));
  const estiloItem = (id: string) => {
    const p = posDe.get(id);
    if (!p) return '';
    return `grid-column: ${p.x + 1} / span ${p.colunas}; grid-row: ${Math.round(p.y / LINHA) + 1} / span ${Math.max(1, Math.ceil((p.altura + ESPACO) / LINHA))}`;
  };

  // ---------- edição: arrasto (pointer events), teclado e FLIP ----------
  let grade = $state<HTMLElement>();
  let marca = $state<HTMLElement>();
  let arr = $state<WidgetId | null>(null);
  /** item sobre cujo cabeçalho o ponteiro está durante o arrasto (soltar ali = empilhar) */
  let alvoPilha = $state<WidgetId | null>(null);
  interface Arrasto {
    id: WidgetId;
    el: HTMLElement;
    gx: number;
    gy: number;
    tx: number;
    ty: number;
    px: number;
    py: number;
    troca: number;
    inicio: ItemLayout[];
    rolagem: HTMLElement | null;
  }
  let drag: Arrasto | null = null;
  let quadro = 0;

  const reduzir = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const itens = () => (grade ? Array.from(grade.querySelectorAll<HTMLElement>(':scope > .widget')) : []);

  /** Executa `mudar` e anima os widgets (menos `fora`) da posição antiga para a nova (FLIP, 140 ms). */
  async function comFlip(mudar: () => void, fora?: WidgetId) {
    const antes = new Map<string, DOMRect>();
    for (const el of itens()) if (el.dataset.w !== fora) antes.set(el.dataset.w!, el.getBoundingClientRect());
    mudar();
    await tick();
    if (reduzir()) return;
    for (const el of itens()) {
      const a = antes.get(el.dataset.w!);
      if (!a) continue;
      const b = el.getBoundingClientRect();
      const dx = a.left - b.left;
      const dy = a.top - b.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 140, easing: 'ease-out' });
    }
  }

  function rolavel(el: HTMLElement | null): HTMLElement | null {
    for (let p = el?.parentElement ?? null; p; p = p.parentElement) {
      const o = getComputedStyle(p).overflowY;
      if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return p;
    }
    return null;
  }

  function aplicar() {
    if (!drag || !grade) return;
    const { el } = drag;
    const r = el.getBoundingClientRect();
    const sx = r.left - drag.tx;
    const sy = r.top - drag.ty;
    drag.tx = drag.px - drag.gx - sx;
    drag.ty = drag.py - drag.gy - sy;
    el.style.transform = `translate(${drag.tx}px, ${drag.ty}px)`;
    if (marca) {
      const g = grade.getBoundingClientRect();
      marca.style.width = `${r.width}px`;
      marca.style.height = `${r.height - ESPACO}px`;
      marca.style.transform = `translate(${sx - g.left}px, ${sy - g.top}px)`;
    }
  }

  /** Item (que não seja o arrastado nem fixo) cuja barra de edição está sob o ponteiro; solta ali = empilha. */
  function barraSob(): WidgetId | null {
    if (!drag || def(drag.id).fixo) return null;
    for (const w of itens()) {
      const id = w.dataset.w as WidgetId;
      if (id === drag.id || membrosDe(c.layout.find((i) => i.id === id)!).some((m) => def(m).fixo)) continue;
      const barra = w.querySelector<HTMLElement>('.w-alca');
      if (!barra) continue;
      const b = barra.getBoundingClientRect();
      if (drag.px >= b.left && drag.px <= b.right && drag.py >= b.top && drag.py <= b.bottom) return id;
    }
    return null;
  }

  async function passo() {
    quadro = 0;
    if (!drag || !grade) return;
    alvoPilha = barraSob();
    // rolagem automática perto das bordas
    const caixa = drag.rolagem ? drag.rolagem.getBoundingClientRect() : { top: 0, bottom: innerHeight };
    const dy = drag.py < caixa.top + 40 ? -12 : drag.py > caixa.bottom - 40 ? 12 : 0;
    if (dy) {
      if (drag.rolagem) drag.rolagem.scrollTop += dy;
      else scrollBy(0, dy);
      agendar();
    }
    if (!alvoPilha && performance.now() - drag.troca > 160) {
      const alvo = itens().find((w) => {
        if (w.dataset.w === drag!.id) return false;
        const b = w.getBoundingClientRect();
        return drag!.px >= b.left && drag!.px <= b.right && drag!.py >= b.top && drag!.py <= b.bottom - ESPACO;
      });
      if (alvo) {
        drag.troca = performance.now();
        const { id } = drag;
        await comFlip(() => c.setLayout(moverWidget(c.layout, id, alvo.dataset.w as WidgetId), false), id);
      }
    }
    aplicar();
  }
  function agendar() {
    if (!quadro) quadro = requestAnimationFrame(() => void passo());
  }

  function iniciar(e: PointerEvent, id: WidgetId) {
    if (e.button !== 0 || drag) return;
    const el = (e.currentTarget as HTMLElement).closest('.widget') as HTMLElement;
    const r = el.getBoundingClientRect();
    drag = { id, el, gx: e.clientX - r.left, gy: e.clientY - r.top, tx: 0, ty: 0, px: e.clientX, py: e.clientY, troca: 0, inicio: c.layout, rolagem: rolavel(el) };
    // ouvintes na janela (e não captura no botão): o botão é movido no DOM quando a ordem muda e perderia a captura
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', cancelar);
    e.preventDefault();
    arr = id;
    void tick().then(aplicar);
  }
  function mover(e: PointerEvent) {
    if (!drag) return;
    drag.px = e.clientX;
    drag.py = e.clientY;
    agendar();
  }
  const soltar = () => terminar(false);
  const cancelar = () => terminar(true);
  function terminar(abortar: boolean) {
    if (!drag) return;
    const d = drag;
    const empilharEm = abortar ? null : barraSob();
    drag = null;
    alvoPilha = null;
    window.removeEventListener('pointermove', mover);
    window.removeEventListener('pointerup', soltar);
    window.removeEventListener('pointercancel', cancelar);
    if (quadro) cancelAnimationFrame(quadro);
    quadro = 0;
    const de = d.el.style.transform;
    d.el.style.transform = '';
    if (abortar) c.setLayout(d.inicio, false);
    arr = null;
    if (!reduzir() && de) d.el.animate([{ transform: de }, { transform: 'none' }], { duration: 120, easing: 'ease-out' });
    c.setLayout(abortar ? d.inicio : empilharEm ? empilhar(c.layout, d.id, empilharEm, catalogo) : c.layout); // grava uma vez, ao soltar
  }

  // ---------- edição: redimensionar pelas alças (borda direita, borda de baixo e canto) ----------
  type ModoRedim = 'x' | 'y' | 'xy';
  interface Redim {
    id: WidgetId;
    modo: ModoRedim;
    px: number;
    py: number;
    px0: number;
    py0: number;
    col0: number;
    h0: number;
    unidade: number;
    inicio: ItemLayout[];
    ocupado: boolean;
  }
  let red: Redim | null = null;
  let redId = $state<WidgetId | null>(null);
  let quadroRed = 0;

  const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  const conteudoDe = (id: WidgetId) => grade?.querySelector<HTMLElement>(`:scope > [data-w="${id}"] .w-conteudo`) ?? null;

  function iniciarRedim(e: PointerEvent, id: WidgetId, modo: ModoRedim) {
    if (e.button !== 0 || drag || red || !grade) return;
    const it = c.layout.find((i) => i.id === id);
    const cont = conteudoDe(id);
    if (!it || !cont) return;
    const g = grade.getBoundingClientRect();
    const espaco = parseFloat(getComputedStyle(grade).columnGap) || 6;
    red = {
      id,
      modo,
      px: e.clientX,
      py: e.clientY,
      px0: e.clientX,
      py0: e.clientY,
      col0: efetiva(it),
      h0: it.altura ?? Math.round(cont.getBoundingClientRect().height),
      unidade: (g.width + espaco) / COLUNAS_GRADE,
      inicio: c.layout,
      ocupado: false,
    };
    window.addEventListener('pointermove', moverRedim);
    window.addEventListener('pointerup', soltarRedim);
    window.addEventListener('pointercancel', cancelarRedim);
    window.addEventListener('keydown', teclaRedim);
    e.preventDefault();
    redId = id;
  }
  function moverRedim(e: PointerEvent) {
    if (!red) return;
    red.px = e.clientX;
    red.py = e.clientY;
    if (!quadroRed) quadroRed = requestAnimationFrame(() => void passoRedim());
  }
  async function passoRedim() {
    quadroRed = 0;
    const r = red;
    if (!r || r.ocupado) return;
    const atual = c.layout.find((i) => i.id === r.id);
    if (!atual) return;
    let lista = c.layout;
    let mudouColunas = false;
    if (r.modo !== 'y') {
      const n = limitar(Math.round(r.col0 + (r.px - r.px0) / r.unidade), 1, COLUNAS_GRADE);
      if (n !== atual.colunas) {
        lista = definirColunas(lista, r.id, n);
        mudouColunas = true;
      }
    }
    if (r.modo !== 'x') {
      const h = limitar(Math.round((r.h0 + r.py - r.py0) / ALTURA_PASSO) * ALTURA_PASSO, ALTURA_MIN, ALTURA_MAX);
      if (h !== atual.altura) lista = definirAltura(lista, r.id, h);
    }
    if (lista === c.layout) return;
    const nova = lista;
    if (mudouColunas) {
      r.ocupado = true;
      await comFlip(() => c.setLayout(nova, false), r.id);
      r.ocupado = false;
      if (red && (red.px !== r.px || red.py !== r.py)) moverRedim(new PointerEvent('pointermove', { clientX: red.px, clientY: red.py }));
    } else c.setLayout(nova, false);
  }
  const soltarRedim = () => fimRedim(false);
  const cancelarRedim = () => fimRedim(true);
  const teclaRedim = (e: KeyboardEvent) => e.key === 'Escape' && fimRedim(true);
  function fimRedim(abortar: boolean) {
    if (!red) return;
    const r = red;
    red = null;
    window.removeEventListener('pointermove', moverRedim);
    window.removeEventListener('pointerup', soltarRedim);
    window.removeEventListener('pointercancel', cancelarRedim);
    window.removeEventListener('keydown', teclaRedim);
    if (quadroRed) cancelAnimationFrame(quadroRed);
    quadroRed = 0;
    redId = null;
    c.setLayout(abortar ? r.inicio : c.layout); // grava uma vez, ao soltar
  }
  // teclado nas alças: setas mudam 1 coluna / 8 px; Delete/Backspace na alça de baixo volta a altura para automática
  function teclaLargura(e: KeyboardEvent, it: ItemLayout) {
    const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (!d) return;
    e.preventDefault();
    void comFlip(() => c.setLayout(definirColunas(c.layout, it.id, efetiva(it) + d)), it.id);
  }
  function teclaAltura(e: KeyboardEvent, it: ItemLayout) {
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      return autoAltura(it.id);
    }
    const d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (!d) return;
    e.preventDefault();
    const h = it.altura ?? Math.round(conteudoDe(it.id)?.getBoundingClientRect().height ?? ALTURA_MIN);
    c.setLayout(definirAltura(c.layout, it.id, h + d * ALTURA_PASSO * 2));
  }
  const autoAltura = (id: WidgetId) => c.setLayout(definirAltura(c.layout, id, null));
  const colunasDo = (id: WidgetId, n: number) => void comFlip(() => c.setLayout(definirColunas(c.layout, id, n)), id);

  // ---------- pilhas: escolher aba, arrastar aba (reordenar, mudar de pilha, soltar fora para desfazer) ----------
  const selecionar = (itemId: WidgetId, w: WidgetId) => c.setLayout(definirAtiva(c.layout, itemId, w));
  function teclaAbas(e: KeyboardEvent, it: ItemLayout) {
    const lista = it.pilha ?? [];
    const k = lista.indexOf(ativaDe(it));
    const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (!d) return;
    e.preventDefault();
    const w = lista[(k + d + lista.length) % lista.length];
    selecionar(it.id, w);
    void tick().then(() => grade?.querySelector<HTMLElement>(`[data-w="${it.id}"] [data-aba="${w}"]`)?.focus());
  }
  /** Destino de uma aba arrastada: posição numa barra de abas, pilha de outro widget (pela barra) ou lugar solto (perto de um widget). */
  type AlvoAba = { tipo: 'aba'; item: WidgetId; indice: number } | { tipo: 'pilha'; item: WidgetId } | { tipo: 'solto'; perto?: WidgetId; depois: boolean } | null;
  interface ArrAba {
    w: WidgetId;
    item: WidgetId;
    x0: number;
    y0: number;
    ativo: boolean;
    fantasma: HTMLElement | null;
  }
  let arrAba: ArrAba | null = null;
  let alvoAba = $state<AlvoAba>(null);
  let abaEmArrasto = $state<WidgetId | null>(null);
  let cliqueAba = false; // o clique que vem depois de um arrasto não escolhe aba

  function alvoDaAba(x: number, y: number): AlvoAba {
    if (!arrAba) return null;
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const faixa = el?.closest<HTMLElement>('[data-tabs]');
    if (faixa) {
      const item = faixa.dataset.tabs as WidgetId;
      const abas = Array.from(faixa.querySelectorAll<HTMLElement>('[data-aba]')).filter((b) => b.dataset.aba !== arrAba!.w);
      const indice = abas.filter((b) => {
        const r = b.getBoundingClientRect();
        return x > r.left + r.width / 2;
      }).length;
      return { tipo: 'aba', item, indice };
    }
    const widget = el?.closest<HTMLElement>('.widget');
    const item = widget?.dataset.w as WidgetId | undefined;
    if (!widget || !item) return { tipo: 'solto', depois: true };
    if (item === arrAba.item) return null; // soltar sobre a própria pilha, fora das abas: não faz nada
    const alvo = c.layout.find((i) => i.id === item);
    if (alvo && membrosDe(alvo).some((m) => def(m).fixo)) return null;
    if (el!.closest('.w-alca')) return { tipo: 'pilha', item };
    const r = widget.getBoundingClientRect();
    return { tipo: 'solto', perto: item, depois: y > r.top + r.height / 2 };
  }
  function iniciarAba(e: PointerEvent, w: WidgetId, item: WidgetId) {
    if (!editando || e.button !== 0 || arrAba || drag || red) return;
    arrAba = { w, item, x0: e.clientX, y0: e.clientY, ativo: false, fantasma: null };
    window.addEventListener('pointermove', moverAba_);
    window.addEventListener('pointerup', soltarAba);
    window.addEventListener('pointercancel', cancelarAba);
    window.addEventListener('keydown', teclaAba);
  }
  function moverAba_(e: PointerEvent) {
    const a = arrAba;
    if (!a) return;
    if (!a.ativo) {
      if (Math.hypot(e.clientX - a.x0, e.clientY - a.y0) < 5) return;
      a.ativo = true;
      abaEmArrasto = a.w;
      const f = document.createElement('div');
      f.className = 'w-fantasma-aba';
      f.textContent = def(a.w).rotulo;
      (grade?.closest('.raiz') ?? document.body).appendChild(f);
      a.fantasma = f;
    }
    if (a.fantasma) a.fantasma.style.transform = `translate(${e.clientX + 10}px, ${e.clientY + 10}px)`;
    alvoAba = alvoDaAba(e.clientX, e.clientY);
  }
  const soltarAba = (e: PointerEvent) => fimAba(false, e);
  const cancelarAba = () => fimAba(true);
  const teclaAba = (ev: KeyboardEvent) => ev.key === 'Escape' && fimAba(true);
  function fimAba(abortar: boolean, e?: PointerEvent) {
    const a = arrAba;
    if (!a) return;
    const alvo = !abortar && a.ativo && e ? alvoDaAba(e.clientX, e.clientY) : null;
    arrAba = null;
    window.removeEventListener('pointermove', moverAba_);
    window.removeEventListener('pointerup', soltarAba);
    window.removeEventListener('pointercancel', cancelarAba);
    window.removeEventListener('keydown', teclaAba);
    a.fantasma?.remove();
    alvoAba = null;
    abaEmArrasto = null;
    if (a.ativo) {
      cliqueAba = true;
      setTimeout(() => (cliqueAba = false), 0);
    }
    if (!alvo) return;
    let nova = c.layout;
    if (alvo.tipo === 'aba') nova = moverAba(c.layout, a.w, alvo.item, alvo.indice, catalogo);
    else if (alvo.tipo === 'pilha') nova = moverAba(c.layout, a.w, alvo.item, 99, catalogo);
    else nova = tirarDaPilha(c.layout, a.w, alvo.perto, alvo.depois, catalogo);
    if (nova !== c.layout) void comFlip(() => c.setLayout(nova));
  }
  function cliqueNaAba(itemId: WidgetId, w: WidgetId) {
    if (cliqueAba) return;
    selecionar(itemId, w);
  }
  /** Desfaz a pilha inteira (equivalente a arrastar todas as abas para fora; alternativa sem mouse). */
  function desfazerPilha(it: ItemLayout) {
    let nova = c.layout;
    for (const m of (it.pilha ?? []).slice(1)) nova = tirarDaPilha(nova, m, undefined, true, catalogo);
    void comFlip(() => c.setLayout(nova));
  }
  const marcadorAntes = (it: ItemLayout, m: WidgetId): boolean => {
    const al = alvoAba;
    if (!al || al.tipo !== 'aba' || al.item !== it.id) return false;
    const sem = (it.pilha ?? []).filter((x) => x !== abaEmArrasto);
    return m !== abaEmArrasto && sem[al.indice] === m;
  };
  const marcadorFim = (it: ItemLayout): boolean => {
    const al = alvoAba;
    if (!al || al.tipo !== 'aba' || al.item !== it.id) return false;
    return al.indice >= (it.pilha ?? []).filter((x) => x !== abaEmArrasto).length;
  };

  onMount(() => () => {
    window.removeEventListener('pointermove', mover);
    window.removeEventListener('pointerup', soltar);
    window.removeEventListener('pointercancel', cancelar);
    if (quadro) cancelAnimationFrame(quadro);
    fimRedim(true);
    fimAba(true);
    ro?.disconnect();
  });

  async function tecla(e: KeyboardEvent, id: WidgetId) {
    const passo = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : 0;
    if (e.key === 'Escape' && drag) return terminar(true);
    if (!passo || drag) return;
    e.preventDefault();
    await comFlip(() => c.setLayout(moverWidgetPasso(c.layout, id, passo)));
    (grade?.querySelector(`[data-w="${id}"] .w-grip`) as HTMLElement | null)?.focus();
  }
  let menuAberto = $state<WidgetId | null>(null);
  const fecharMenu = (e: MouseEvent) => {
    if (menuAberto && !(e.target as HTMLElement).closest?.('.w-menu')) menuAberto = null;
  };
  const ocultar = (id: WidgetId) => c.setLayout(definirVisivel(c.layout, id, false, catalogo));
  const mostrar = (id: WidgetId) => c.setLayout(definirVisivel(c.layout, id, true, catalogo));
</script>

{#snippet corpo(id: WidgetId)}
  {#if id === 'cabecalho'}<Cabecalho />
  {:else if id === 'retrato'}<ImagemPersonagem />
  {:else if id === 'atributos'}<Atributos />
  {:else if id === 'pv'}<PontoCard tipo="pv" />
  {:else if id === 'pm'}<PontoCard tipo="pm" />
  {:else if id === 'ataques'}<Ataques />
  {:else if id === 'defesa'}<DefesaBox />
  {:else if id === 'deslocamento'}<Deslocamento />
  {:else if id === 'proficiencias'}<Proficiencias />
  {:else if id === 'habilidades'}<Habilidades />
  {:else if id === 'magias'}<Magias />
  {:else if id === 'sobre'}<Sobre />
  {:else if id === 'pericias'}<Pericias />
  {:else if id === 'equipamento'}<Equipamento />
  {:else if id === 'notas'}<Notas />
  {:else if id === 'condicoes'}<Condicoes />
  {:else if id === 'recursos'}<Recursos />
  {:else if id === 'defesas'}<Defesas />
  {:else if id === 'sentidos'}<Sentidos />
  {:else if id === 'globais'}<Globais />
  {/if}
{/snippet}

{#snippet barra(it: ItemLayout, n: number)}
  <!-- Sobreposta (position: absolute, altura 0 no fluxo): não muda a medida do widget, então o modo de edição é WYSIWYG. -->
  <div class="w-alca-pos">
    <div class="w-alca" title="{rotuloItem(it, catalogo)}: {colunas === 1 ? 'coluna única' : `${n}/${COLUNAS_GRADE} colunas`}{it.altura ? `, ${it.altura} px` : ', altura automática'}">
      <button
        type="button"
        class="w-grip"
        aria-label="Mover {rotuloItem(it, catalogo)}: arraste, ou use as setas"
        onpointerdown={(e) => iniciar(e, it.id)}
        onkeydown={(e) => tecla(e, it.id)}
      >
        {#if it.pilha}<Layers size={13} aria-hidden="true" />{:else}<Grip size={13} aria-hidden="true" />{/if}<span class="w-nome">{it.pilha ? 'Pilha' : rotuloItem(it, catalogo)}</span>
      </button>
      {#if redId === it.id}<span class="w-medida peq">{colunas === 1 ? '' : `${n}/${COLUNAS_GRADE}`}{it.altura ? ` · ${it.altura} px` : ' · auto'}</span>{/if}
      {#if colunas > 1}
        <span class="w-larg" role="group" aria-label="Tamanho do widget">
          {#each PRESETS_LARGURA as p}
            <button type="button" class="mini" aria-pressed={n === p.colunas} class:on={n === p.colunas} onclick={() => colunasDo(it.id, p.colunas)} title="{p.titulo} ({p.colunas} de 12 colunas)">{p.rotulo === 'Inteiro' ? 'Int.' : p.rotulo}</button>
          {/each}
        </span>
      {/if}
      <span class="w-menu">
        <button type="button" class="mini" aria-haspopup="menu" aria-expanded={menuAberto === it.id} aria-label="Mais opções de {rotuloItem(it, catalogo)}" onclick={() => (menuAberto = menuAberto === it.id ? null : it.id)}>⋯</button>
        {#if menuAberto === it.id}
          <div class="w-menu-lista" role="menu">
            <span class="mut peq">{colunas === 1 ? 'coluna única' : `${n}/${COLUNAS_GRADE}`}{it.altura ? ` · ${it.altura} px` : ' · auto'}</span>
            {#if it.altura}<button type="button" role="menuitem" onclick={() => { menuAberto = null; autoAltura(it.id); }}>Altura automática</button>{/if}
            {#if it.pilha}<button type="button" role="menuitem" onclick={() => { menuAberto = null; desfazerPilha(it); }}>Desfazer pilha</button>{/if}
            {#if !def(it.id).fixo}<button type="button" role="menuitem" onclick={() => { menuAberto = null; ocultar(it.id); }}>Ocultar</button>{/if}
          </div>
        {/if}
      </span>
    </div>
  </div>
{/snippet}

<svelte:window onclick={fecharMenu} />

<div class="layout-w" class:editando>
  {#if editando}
    <div class="w-barra" role="toolbar" aria-label="Edição dos widgets">
      <b>Editar widgets</b>
      <span class="mut peq">Arraste pela alça para mover; solte sobre a barra de outro widget para empilhar (abas). Arraste uma aba para reordenar, trocar de pilha ou, soltando fora, desfazer. Puxe as bordas para redimensionar.</span>
      <span class="sp"></span>
      <button type="button" title="O mais usado no alto e o resto em abas" onclick={() => c.restaurarLayout()}>Restaurar padrão</button>
      <button type="button" title="Cada parte da ficha na sua caixa, sem abas para trocar" onclick={() => c.restaurarLayout(true)}>Tudo à mostra</button>
      <button type="button" class="destaque" onclick={() => c.setEditandoLayout(false)}>Concluir</button>
      {#if ocultos.length}
        <div class="w-ocultos">
          <span class="mut peq">Ocultos:</span>
          {#each ocultos as o (o.id)}
            <button type="button" class="mini" onclick={() => mostrar(o.id)} title="Mostrar {rotuloItem(o, catalogo)}">+ {rotuloItem(o, catalogo)}</button>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
  <div class="grade" class:ativo={arr !== null} class:redim={redId !== null} bind:this={grade} style="--cols: {colunas}; --gap-w: {ESPACO}px">
    {#each visiveis as it (it.id)}
      {@const n = efetiva(it)}
      {@const ativa = ativaDe(it)}
      <div class="widget" class:arrastando={arr === it.id} class:redimensionando={redId === it.id} class:alvo-pilha={alvoPilha === it.id || (alvoAba?.tipo === 'pilha' && alvoAba.item === it.id)} data-w={it.id} style={estiloItem(it.id)}>
        <div class="wbox" class:w-pilha={!!it.pilha} use:medir>
          {#if editando && !it.pilha}{@render barra(it, n)}{/if}
          {#if it.pilha}
            <!-- svelte-ignore a11y_interactive_supports_focus -->
            <div class="w-abas" role="tablist" aria-label="Abas: {rotuloItem(it, catalogo)}" data-tabs={it.id} class:alvo={alvoAba?.tipo === 'aba' && alvoAba.item === it.id} onkeydown={(e) => teclaAbas(e, it)}>
              {#each it.pilha as m (m)}
                {#if marcadorAntes(it, m)}<span class="w-ins" aria-hidden="true"></span>{/if}
                <button
                  type="button"
                  role="tab"
                  class="w-aba"
                  class:on={m === ativa}
                  class:em-arrasto={abaEmArrasto === m}
                  aria-selected={m === ativa}
                  tabindex={m === ativa ? 0 : -1}
                  data-aba={m}
                  title={editando ? 'Clique para ver; arraste para reordenar ou mover' : undefined}
                  onclick={() => cliqueNaAba(it.id, m)}
                  onpointerdown={(e) => iniciarAba(e, m, it.id)}
                >{def(m).curto ?? def(m).rotulo}</button>
              {/each}
              {#if marcadorFim(it)}<span class="w-ins" aria-hidden="true"></span>{/if}
            </div>
          {/if}
          {#if editando && it.pilha}{@render barra(it, n)}{/if}
          <div class="w-conteudo" class:fixa={it.altura !== null} style={it.altura !== null ? `height: ${it.altura}px` : undefined} role={it.pilha ? 'tabpanel' : undefined} inert={editando}>{@render corpo(ativa)}</div>
          {#if editando}
            {#if colunas > 1}
              <div
                class="w-rd"
                role="slider"
                aria-orientation="vertical"
                aria-label="Largura de {rotuloItem(it, catalogo)}: {n} de 12 colunas. Setas esquerda e direita ajustam."
                aria-valuemin="1"
                aria-valuemax={COLUNAS_GRADE}
                aria-valuenow={n}
                tabindex="0"
                onpointerdown={(e) => iniciarRedim(e, it.id, 'x')}
                onkeydown={(e) => teclaLargura(e, it)}
              ></div>
            {/if}
            <div
              class="w-rb"
              role="slider"
              aria-orientation="horizontal"
              aria-label="Altura de {rotuloItem(it, catalogo)}: {it.altura ? `${it.altura} px` : 'automática'}. Setas cima e baixo ajustam; Delete volta para automática."
              aria-valuemin={ALTURA_MIN}
              aria-valuemax={ALTURA_MAX}
              aria-valuenow={it.altura ?? undefined}
              tabindex="0"
              title="Arraste para definir a altura; duplo clique = automática"
              onpointerdown={(e) => iniciarRedim(e, it.id, 'y')}
              ondblclick={() => autoAltura(it.id)}
              onkeydown={(e) => teclaAltura(e, it)}
            ></div>
            {#if colunas > 1}
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <div class="w-rc" aria-hidden="true" title="Arraste para mudar largura e altura" onpointerdown={(e) => iniciarRedim(e, it.id, 'xy')} ondblclick={() => autoAltura(it.id)}></div>
            {:else}
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <div class="w-rc" aria-hidden="true" title="Arraste para mudar a altura" onpointerdown={(e) => iniciarRedim(e, it.id, 'y')} ondblclick={() => autoAltura(it.id)}></div>
            {/if}
          {/if}
        </div>
      </div>
    {/each}
    {#if arr}<div class="w-marca" bind:this={marca} aria-hidden="true"></div>{/if}
  </div>
</div>
