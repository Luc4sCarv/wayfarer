<script lang="ts">
  // O texto de um capítulo, feito para ser longo. O que a digitação faz dentro de um parágrafo é do navegador; o que
  // junta ou separa parágrafos (Enter, apagar na borda, apagar ou colar sobre vários) é feito aqui, para um trecho só
  // do mestre nunca virar público sem querer. O desfazer é daqui, e o texto vai para o disco enquanto é escrito.
  import { onMount, untrack } from 'svelte';
  import { Bold, Heading1, Heading2, Italic, List, ListOrdered, Lock, Redo2, Undo2 } from 'lucide-svelte';
  import type { Lingua } from '../../lingua/modelo';
  import { planoDaLinha } from '../livro';
  import { gravador } from '../disco';
  import type { Reconhecedor } from '../nomes';
  import { escreverTexto, type TipoBloco } from '../texto';
  import { comQuebra, letrasAte, linhaDe, paragrafo, paragrafoDe, ponto, porCursor, type Lugar } from './blocos';
  import { escritaEmSvg } from './letrasNoTexto';

  let { capitulo, texto, reconhecedor, linguas, onsalvar, onlinhas, onabrirentrada }: {
    capitulo: string;
    /** o texto ao abrir; depois o editor é o dono dele (um editor por capítulo) */
    texto: string;
    reconhecedor: Reconhecedor;
    /** as que têm letras desenhadas */
    linguas: readonly Lingua[];
    onsalvar: (capitulo: string, texto: string) => void;
    /** as linhas, depois de uma pausa (contagem e painéis) */
    onlinhas: (linhas: string[]) => void;
    onabrirentrada: (id: string) => void;
  } = $props();

  const CLIPE = 'application/x-wayfarer-linhas';
  // fixo desde a criação: ao trocar de capítulo, o que ainda falta gravar é deste, não do que está chegando
  // svelte-ignore state_referenced_locally
  const DONO = capitulo;
  // svelte-ignore state_referenced_locally
  const gravar = onsalvar;
  let el: HTMLDivElement;
  let rolagem: HTMLDivElement;

  // ---------- linhas (uma por parágrafo, guardadas até o parágrafo mudar) ----------
  const linhaGuardada = new WeakMap<Element, string>();
  /** parágrafos mudados desde o último enfeite (nomes e letras) */
  const porEnfeitar = new Set<Element>();
  let observador: MutationObserver;
  function mudaram(registros: MutationRecord[]) {
    for (const r of registros) {
      if (r.target === el) {
        for (const n of r.removedNodes) if (n instanceof Element) {
          vista?.unobserve(n);
          perto.delete(n);
          despintar(n);
        }
        for (const n of r.addedNodes) if (n instanceof Element) {
          porEnfeitar.add(n);
          vista?.observe(n);
        }
        continue;
      }
      const p = paragrafoDe(el, r.target);
      if (p) {
        linhaGuardada.delete(p);
        porEnfeitar.add(p);
      }
    }
  }
  function linhas(): string[] {
    mudaram(observador.takeRecords());
    return Array.from(el.children, (p) => {
      let l = linhaGuardada.get(p);
      if (l === undefined) linhaGuardada.set(p, (l = linhaDe(p)));
      return l;
    });
  }
  const juntar = (l: string[]) => l.join('\n').replace(/\n+$/, '');

  // ---------- salvar ----------
  let sujo = false;
  let desde = 0;
  let tempo: ReturnType<typeof setTimeout> | undefined;
  let tempoEnfeite: ReturnType<typeof setTimeout> | undefined;
  function alterou() {
    if (!sujo) desde = Date.now();
    sujo = true;
    clearTimeout(tempo);
    // numa pausa curta; digitando sem parar, no máximo a cada segundo e meio
    tempo = setTimeout(salvar, Math.max(0, Math.min(300, desde + 1500 - Date.now())));
    clearTimeout(tempoEnfeite);
    tempoEnfeite = setTimeout(enfeitar, 700);
  }
  export function salvar() {
    if (!sujo) return;
    sujo = false;
    clearTimeout(tempo);
    gravar(DONO, juntar(linhas()));
  }
  export function focar() {
    el.focus({ preventScroll: true });
    const u = el.lastElementChild!;
    porCursor(u, u.textContent?.length ?? 0);
  }

  // ---------- desfazer (dentro do capítulo) ----------
  interface Foto {
    l: string[];
    c: Lugar | null;
  }
  let passado: Foto[] = [];
  let futuro: Foto[] = [];
  let temPassado = $state(false);
  let temFuturo = $state(false);
  const iguais = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
  function cursor(): Lugar | null {
    const s = getSelection();
    const p = s?.focusNode && el.contains(s.focusNode) ? paragrafoDe(el, s.focusNode, s.focusOffset) : null;
    return p ? { b: Array.prototype.indexOf.call(el.children, p), o: letrasAte(p, s!.focusNode!, s!.focusOffset) } : null;
  }
  const foto = (): Foto => ({ l: linhas(), c: cursor() });
  /** chamada antes de mudar: é para onde o desfazer volta */
  function guardar() {
    const f = foto();
    const u = passado.at(-1);
    if (u && iguais(u.l, f.l)) u.c = f.c;
    else {
      passado.push(f);
      if (passado.length > 400) passado.shift();
    }
    futuro = [];
    temPassado = true;
    temFuturo = false;
  }
  function voltarPara(f: Foto) {
    // só os parágrafos diferentes são refeitos
    const atual = linhas();
    let i = 0;
    while (i < atual.length && i < f.l.length && atual[i] === f.l[i]) i++;
    let j = 0;
    while (j < atual.length - i && j < f.l.length - i && atual[atual.length - 1 - j] === f.l[f.l.length - 1 - j]) j++;
    const depois = el.children[atual.length - j] ?? null;
    for (let k = atual.length - j - 1; k >= i; k--) el.children[k].remove();
    const novos = document.createDocumentFragment();
    novos.append(...f.l.slice(i, f.l.length - j).map(paragrafo));
    el.insertBefore(novos, depois);
    if (!el.firstElementChild) el.append(paragrafo(''));
    const p = f.c ? el.children[Math.min(f.c.b, el.children.length - 1)] : null;
    if (p) {
      el.focus({ preventScroll: true });
      porCursor(p, f.c!.o);
      p.scrollIntoView({ block: 'nearest' });
    }
    alterou();
  }
  function desfazer() {
    const agora = foto();
    while (passado.length && iguais(passado.at(-1)!.l, agora.l)) passado.pop();
    const f = passado.pop();
    if (f) {
      futuro.push(agora);
      voltarPara(f);
    }
    ultimo = null;
    temPassado = passado.length > 0;
    temFuturo = futuro.length > 0;
  }
  function refazer() {
    const f = futuro.pop();
    if (f) {
      passado.push(foto());
      voltarPara(f);
    }
    ultimo = null;
    temPassado = passado.length > 0;
    temFuturo = futuro.length > 0;
  }
  /** para juntar a digitação seguida num passo só */
  let ultimo: { tipo: string; quando: number; b: Element; o: number } | null = null;

  // ---------- juntar e separar parágrafos ----------
  const faixa = (): Range | null => {
    const s = getSelection();
    return s?.rangeCount && el.contains(s.getRangeAt(0).commonAncestorContainer) ? s.getRangeAt(0) : null;
  };
  const inicio = (r: Range) => paragrafoDe(el, r.startContainer, r.startOffset)!;
  const fim = (r: Range) => paragrafoDe(el, r.endContainer, r.endOffset)!;
  const atributos = ['data-t', 'data-mestre', 'data-letras'];
  function copiarAtributos(de: Element, para: Element) {
    for (const a of atributos) {
      const v = de.getAttribute(a);
      if (v === null) para.removeAttribute(a);
      else para.setAttribute(a, v);
    }
    if (!de.hasAttribute('data-letras')) para.removeAttribute('style');
  }

  /** Apaga o que está na faixa. O que sobra de dois parágrafos vira um, e é só do mestre se alguma das sobras era. */
  function apagarFaixa(r: Range) {
    const a = inicio(r);
    const z = fim(r);
    if (a === z) {
      r.deleteContents();
      comQuebra(a);
      return;
    }
    const antes = document.createRange();
    antes.selectNodeContents(a);
    antes.setEnd(r.startContainer, r.startOffset);
    const cabeca = antes.toString().length;
    const resto = document.createRange();
    resto.selectNodeContents(z);
    resto.setStart(r.endContainer, r.endOffset);
    const cauda = resto.extractContents();
    const temCauda = !!cauda.textContent;
    const corta = document.createRange();
    corta.selectNodeContents(a);
    corta.setStart(r.startContainer, r.startOffset);
    corta.deleteContents();
    if (!cabeca) {
      if (temCauda) copiarAtributos(z, a);
      else for (const x of atributos) a.removeAttribute(x);
    } else if (temCauda && z.hasAttribute('data-mestre')) a.setAttribute('data-mestre', '');
    while (a.nextElementSibling && a.nextElementSibling !== z) a.nextElementSibling.remove();
    z.remove();
    a.append(cauda);
    comQuebra(a);
    porCursor(a, cabeca);
  }

  function dividir() {
    let r = faixa();
    if (!r) return;
    if (!r.collapsed) apagarFaixa(r);
    r = faixa()!;
    const p = inicio(r);
    const t = p.dataset.t;
    // Enter num item vazio sai da lista
    if ((t === 'ul' || t === 'ol') && !p.textContent) return void p.removeAttribute('data-t');
    const resto = document.createRange();
    resto.selectNodeContents(p);
    resto.setStart(r.startContainer, r.startOffset);
    const novo = p.cloneNode(false) as HTMLElement;
    novo.append(resto.extractContents());
    comQuebra(novo);
    comQuebra(p);
    if ((t === 'h1' || t === 'h2') && !novo.textContent) novo.removeAttribute('data-t');
    p.after(novo);
    porCursor(novo, 0);
    novo.scrollIntoView({ block: 'nearest' });
  }

  /** apagar na borda de um parágrafo; true se foi tratado aqui */
  function apagarNaBorda(paraTras: boolean): boolean {
    const r = faixa()!;
    const p = inicio(r);
    const o = letrasAte(p, r.startContainer, r.startOffset);
    if (paraTras ? o > 0 : o < (p.textContent?.length ?? 0)) return false;
    if (paraTras && p.dataset.t) {
      guardar();
      p.removeAttribute('data-t');
      return true;
    }
    const outro = paraTras ? p.previousElementSibling : p.nextElementSibling;
    if (!outro) return true;
    const [a, z] = paraTras ? [outro, p] : [p, outro];
    guardar();
    const junta = document.createRange();
    junta.setStart(...ponto(a, a.textContent?.length ?? 0));
    junta.setEnd(...ponto(z, 0));
    apagarFaixa(junta);
    return true;
  }

  function antesDeEntrar(ev: InputEvent) {
    const tipo = ev.inputType;
    if (tipo === 'historyUndo' || tipo === 'historyRedo') {
      ev.preventDefault();
      return tipo === 'historyUndo' ? desfazer() : refazer();
    }
    if (tipo === 'insertFromDrop' || tipo === 'deleteByDrag') return void ev.preventDefault();
    const r = faixa();
    if (!r) return;
    if (tipo === 'insertParagraph' || tipo === 'insertLineBreak') {
      ev.preventDefault();
      guardar();
      dividir();
      ultimo = null;
      return alterou();
    }
    if (ev.isComposing) return;
    const p = inicio(r);
    const varios = p !== fim(r);
    if (tipo.startsWith('delete')) {
      if (varios) {
        ev.preventDefault();
        guardar();
        apagarFaixa(r);
        ultimo = null;
        return alterou();
      }
      if (r.collapsed && apagarNaBorda(tipo.endsWith('Backward'))) {
        ev.preventDefault();
        ultimo = null;
        return alterou();
      }
    } else if (varios) {
      ev.preventDefault();
      guardar();
      apagarFaixa(r);
      const t = ev.data ?? ev.dataTransfer?.getData('text/plain') ?? '';
      if (t) inserirNaLinha(t);
      ultimo = null;
      return alterou();
    }
    // um passo novo de desfazer: outra ação, uma pausa, um espaço ou pontuação, ou o cursor noutro lugar
    const o = letrasAte(p, r.startContainer, r.startOffset);
    if (!ultimo || !r.collapsed || ultimo.tipo !== tipo || ultimo.b !== p || Math.abs(ultimo.o - o) > 0 || Date.now() - ultimo.quando > 1200 || /[\s.,;:!?]/.test(ev.data ?? '')) guardar();
    ultimo = { tipo, quando: Date.now(), b: p, o };
  }
  function entrou() {
    const r = faixa();
    if (r && ultimo) {
      const p = inicio(r);
      ultimo.b = p;
      ultimo.o = letrasAte(p, r.startContainer, r.startOffset);
    }
    // o parágrafo em que se escreve é repintado na hora (o resto não muda)
    if (r) pintar(inicio(r));
    // o navegador pode deixar um parágrafo sem nada depois de apagar tudo
    if (!el.firstElementChild || el.firstElementChild.tagName !== 'P') {
      const solto = el.textContent ?? '';
      el.replaceChildren(paragrafo(escreverTexto([{ t: 'p', c: [{ v: solto }] }])));
      porCursor(el.firstElementChild!, solto.length);
    }
    alterou();
  }
  function compondo() {
    const r = faixa();
    if (!r) return;
    guardar();
    if (inicio(r) !== fim(r)) apagarFaixa(r);
  }
  function inserirNaLinha(t: string) {
    const r = faixa()!;
    const p = inicio(r);
    const o = letrasAte(p, r.startContainer, r.startOffset);
    if (!p.textContent) p.replaceChildren();
    const no = document.createTextNode(t);
    if (p.childNodes.length) r.insertNode(no);
    else p.append(no);
    porCursor(p, o + t.length);
  }

  // ---------- copiar e colar (o segredo acompanha o texto) ----------
  function copiar(ev: ClipboardEvent, cortar = false) {
    const r = faixa();
    if (!r || r.collapsed || !ev.clipboardData) return;
    ev.preventDefault();
    const a = inicio(r);
    const z = fim(r);
    const sai: string[] = [];
    for (let p: Element | null = a; p; p = p === z ? null : p.nextElementSibling) {
      const parte = document.createRange();
      parte.selectNodeContents(p);
      if (p === a) parte.setStart(r.startContainer, r.startOffset);
      if (p === z) parte.setEnd(r.endContainer, r.endOffset);
      const copia = p.cloneNode(false) as Element;
      copia.append(parte.cloneContents());
      sai.push(linhaDe(copia));
    }
    ev.clipboardData.setData(CLIPE, JSON.stringify(sai));
    ev.clipboardData.setData('text/plain', sai.map(planoDaLinha).join('\n'));
    if (!cortar) return;
    guardar();
    apagarFaixa(r);
    ultimo = null;
    alterou();
  }
  function colar(ev: ClipboardEvent) {
    ev.preventDefault();
    const r = faixa();
    if (!r || !ev.clipboardData) return;
    let daqui: string[] | null = null;
    try {
      const v: unknown = JSON.parse(ev.clipboardData.getData(CLIPE) || 'null');
      if (Array.isArray(v) && v.every((x) => typeof x === 'string')) daqui = v;
    } catch { /* veio de fora */ }
    const novas = daqui ?? ev.clipboardData.getData('text/plain').split(/\r?\n/).map((t) => escreverTexto([{ t: 'p', c: [{ v: t }] }]));
    if (!novas.length || (novas.length === 1 && !novas[0])) return;
    guardar();
    if (!r.collapsed) apagarFaixa(r);
    const c = faixa()!;
    const p = inicio(c);
    const o = letrasAte(p, c.startContainer, c.startOffset);
    const resto = document.createRange();
    resto.selectNodeContents(p);
    resto.setStart(c.startContainer, c.startOffset);
    const cauda = resto.extractContents();
    const eraSegredo = p.hasAttribute('data-mestre');
    const vazio = !o && !cauda.textContent;
    const pars = novas.map(paragrafo);
    // o primeiro continua o parágrafo de onde se colou
    if (vazio && daqui) copiarAtributos(pars[0], p);
    if (eraSegredo || pars[0].hasAttribute('data-mestre')) p.setAttribute('data-mestre', '');
    const primeiro = [...pars[0].childNodes];
    p.append(...primeiro);
    let ultimoP: Element = p;
    for (const q of pars.slice(1)) {
      if (eraSegredo) q.setAttribute('data-mestre', '');
      ultimoP.after(q);
      ultimoP = q;
    }
    comQuebra(p);
    const onde = ultimoP.textContent?.length ?? 0;
    ultimoP.append(cauda);
    comQuebra(ultimoP);
    porCursor(ultimoP, onde);
    ultimoP.scrollIntoView({ block: 'nearest' });
    ultimo = null;
    alterou();
  }

  function tecla(ev: KeyboardEvent) {
    const k = ev.key.toLowerCase();
    if (!(ev.ctrlKey || ev.metaKey) || ev.altKey) return;
    if (k === 'z' || k === 'y') {
      ev.preventDefault();
      if (k === 'y' || ev.shiftKey) refazer();
      else desfazer();
    }
  }

  // ---------- ferramentas ----------
  let aqui = $state({ t: 'p', mestre: false, letras: '' });
  function verCursor() {
    const s = getSelection();
    if (!el || !s?.focusNode || !el.contains(s.focusNode)) return;
    const p = paragrafoDe(el, s.focusNode, s.focusOffset);
    if (p) aqui = { t: p.dataset.t ?? 'p', mestre: p.hasAttribute('data-mestre'), letras: p.dataset.letras ?? '' };
  }
  function escolhidos(): HTMLElement[] {
    const r = faixa();
    if (!r) return [];
    const r2: HTMLElement[] = [];
    const z = fim(r);
    for (let p: HTMLElement | null = inicio(r); p; p = p === z ? null : (p.nextElementSibling as HTMLElement | null)) r2.push(p);
    return r2;
  }
  function marcar(fazer: (ps: HTMLElement[]) => void) {
    if (!faixa()) focar();
    guardar();
    fazer(escolhidos());
    ultimo = null;
    verCursor();
    alterou();
  }
  const tipo = (t: TipoBloco) => marcar((ps) => {
    const tira = ps.every((p) => p.dataset.t === t);
    for (const p of ps) {
      if (tira) p.removeAttribute('data-t');
      else p.dataset.t = t;
    }
  });
  const segredo = () => marcar((ps) => {
    const tira = ps.every((p) => p.hasAttribute('data-mestre'));
    for (const p of ps) p.toggleAttribute('data-mestre', !tira);
  });
  const nasLetras = (id: string) => marcar((ps) => {
    for (const p of ps) {
      if (id) p.dataset.letras = id;
      else {
        p.removeAttribute('data-letras');
        p.removeAttribute('style');
      }
    }
  });
  function fonte(comando: 'bold' | 'italic') {
    if (!faixa()) focar();
    guardar();
    document.execCommand(comando);
    ultimo = null;
    alterou();
  }
  const semFoco = (ev: MouseEvent) => ev.preventDefault();

  // ---------- nomes e letras ----------
  const realce = typeof Highlight === 'function' && typeof CSS !== 'undefined' && 'highlights' in CSS ? new Highlight() : null;
  // Só os parágrafos perto da tela são realçados: o navegador refaz todos os realces a cada letra, e com milhares
  // deles (um capítulo longo com muitos nomes) a digitação engasga.
  const pintadas = new Map<Element, StaticRange[]>();
  const perto = new Set<Element>();
  let vista: IntersectionObserver | undefined;
  function despintar(p: Element) {
    for (const r of pintadas.get(p) ?? []) realce?.delete(r);
    pintadas.delete(p);
  }
  function pintar(p: Element) {
    despintar(p);
    if (!realce || !perto.has(p)) return;
    const faixas = reconhecedor.achar(p.textContent ?? '').map((a) => {
      const [startContainer, startOffset] = ponto(p, a.ini);
      const [endContainer, endOffset] = ponto(p, a.fim);
      const r = new StaticRange({ startContainer, startOffset, endContainer, endOffset });
      realce.add(r);
      return r;
    });
    if (faixas.length) pintadas.set(p, faixas);
  }
  function letrear(p: HTMLElement) {
    const lg = linguas.find((l) => l.id === p.dataset.letras);
    if (!lg) return void p.removeAttribute('style');
    const d = escritaEmSvg(p.textContent ?? '', lg.letras, Math.max(120, p.clientWidth - 16));
    p.style.setProperty('--escrita', d.url);
    p.style.setProperty('--escrita-w', `${d.w}px`);
    p.style.setProperty('--escrita-h', `${d.h}px`);
  }
  function enfeitar() {
    clearTimeout(tempoEnfeite);
    const l = linhas();
    for (const p of porEnfeitar) {
      if (!p.isConnected) continue;
      pintar(p);
      if ((p as HTMLElement).dataset.letras) letrear(p as HTMLElement);
    }
    porEnfeitar.clear();
    onlinhas(l);
  }
  // nome novo na Biblioteca (ou letra redesenhada): tudo de novo
  $effect(() => {
    void reconhecedor.chave;
    void linguas;
    untrack(() => {
      if (!el) return;
      for (const p of el.children) porEnfeitar.add(p);
      clearTimeout(tempoEnfeite);
      tempoEnfeite = setTimeout(enfeitar, 0);
    });
  });
  function clicou(ev: MouseEvent) {
    if (!ev.ctrlKey && !ev.metaKey) return;
    const citada = (ev.target as Element).closest<HTMLElement>('[data-mencao]');
    if (citada) return onabrirentrada(citada.dataset.mencao!);
    const c = document.caretRangeFromPoint?.(ev.clientX, ev.clientY);
    const p = c && el.contains(c.startContainer) ? paragrafoDe(el, c.startContainer) : null;
    if (!p) return;
    const o = letrasAte(p, c!.startContainer, c!.startOffset);
    const a = reconhecedor.achar(p.textContent ?? '').find((x) => o >= x.ini && o <= x.fim);
    if (a) onabrirentrada(a.id);
  }

  onMount(() => {
    const todos = document.createDocumentFragment();
    todos.append(...(texto ? texto.split('\n') : ['']).map(paragrafo));
    el.replaceChildren(todos);
    vista = new IntersectionObserver((entradas) => {
      for (const x of entradas) {
        if (x.isIntersecting) {
          perto.add(x.target);
          pintar(x.target);
        } else {
          perto.delete(x.target);
          despintar(x.target);
        }
      }
    }, { root: rolagem, rootMargin: '400px 0px' });
    for (const p of el.children) vista.observe(p);
    observador = new MutationObserver(mudaram);
    observador.observe(el, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-t', 'data-mestre', 'data-letras'] });
    if (realce) CSS.highlights.set('mu-nome', realce);
    for (const p of el.children) porEnfeitar.add(p);
    tempoEnfeite = setTimeout(enfeitar, 0);
    // tudo o que grava o mundo (fechar a janela, trocar de tela, exportar) chama isto antes
    const sair = gravador.antes(salvar);
    document.addEventListener('selectionchange', verCursor);
    return () => {
      salvar();
      sair();
      // trocou de capítulo ou de tela: vai para o disco na hora, sem esperar a pausa
      void gravador.descarregar();
      document.removeEventListener('selectionchange', verCursor);
      clearTimeout(tempoEnfeite);
      observador.disconnect();
      vista?.disconnect();
      if (realce && CSS.highlights.get('mu-nome') === realce) CSS.highlights.delete('mu-nome');
    };
  });
</script>

<div class="editor">
  <div class="ferramentas" role="toolbar" tabindex="-1" aria-label="Formatar o capítulo" onmousedown={(e) => { if (!(e.target as Element).closest('select')) semFoco(e); }}>
    <button type="button" class="mu-b ico mini solto" aria-label="Desfazer no texto" title="Desfazer (Ctrl+Z)" disabled={!temPassado} onclick={desfazer}><Undo2 size={14} /></button>
    <button type="button" class="mu-b ico mini solto" aria-label="Refazer no texto" title="Refazer (Ctrl+Y)" disabled={!temFuturo} onclick={refazer}><Redo2 size={14} /></button>
    <span class="risco"></span>
    <button type="button" class="mu-b ico mini solto" aria-label="Negrito" title="Negrito (Ctrl+B)" onclick={() => fonte('bold')}><Bold size={14} /></button>
    <button type="button" class="mu-b ico mini solto" aria-label="Itálico" title="Itálico (Ctrl+I)" onclick={() => fonte('italic')}><Italic size={14} /></button>
    <button type="button" class="mu-b ico mini solto" aria-label="Título" title="Título" aria-pressed={aqui.t === 'h1'} onclick={() => tipo('h1')}><Heading1 size={14} /></button>
    <button type="button" class="mu-b ico mini solto" aria-label="Subtítulo" title="Subtítulo" aria-pressed={aqui.t === 'h2'} onclick={() => tipo('h2')}><Heading2 size={14} /></button>
    <button type="button" class="mu-b ico mini solto" aria-label="Lista" title="Lista" aria-pressed={aqui.t === 'ul'} onclick={() => tipo('ul')}><List size={14} /></button>
    <button type="button" class="mu-b ico mini solto" aria-label="Lista numerada" title="Lista numerada" aria-pressed={aqui.t === 'ol'} onclick={() => tipo('ol')}><ListOrdered size={14} /></button>
    <span class="risco"></span>
    <button type="button" class="mu-b mini solto segredo" aria-pressed={aqui.mestre} title="Marcar este trecho como só do mestre: não sai na exportação nem no mundo dado a um amigo" onclick={segredo}><Lock size={13} /> Só do mestre</button>
    {#if linguas.length}
      <select aria-label="Mostrar nas letras de uma língua" value={aqui.letras} onchange={(e) => { nasLetras(e.currentTarget.value); el.focus({ preventScroll: true }); }}>
        <option value="">Letras: comuns</option>
        {#each linguas as l (l.id)}<option value={l.id}>Letras: {l.nome}</option>{/each}
      </select>
    {/if}
  </div>
  <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
  <div class="rolagem" bind:this={rolagem} onclick={(e) => { if (e.target === e.currentTarget) focar(); }}>
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div class="corpo" bind:this={el} contenteditable="true" role="textbox" tabindex="0" aria-multiline="true" aria-label="Texto do capítulo" lang="pt-BR" spellcheck="true"
      onbeforeinput={antesDeEntrar} oninput={entrou} onkeydown={tecla} oncompositionstart={compondo} onclick={clicou}
      onpaste={colar} oncopy={(e) => copiar(e)} oncut={(e) => copiar(e, true)} ondragstart={(e) => e.preventDefault()} ondrop={(e) => e.preventDefault()} onblur={salvar}></div>
  </div>
</div>

<style>
  .editor { display: flex; flex-direction: column; flex: 1; min-height: 0; }
  .ferramentas { display: flex; flex-wrap: wrap; align-items: center; gap: 2px; padding: 3px 0; border-bottom: 1px solid var(--borda); }
  .ferramentas [aria-pressed='true'] { background: var(--sel); color: var(--sage); }
  .ferramentas .segredo[aria-pressed='true'] { color: var(--aviso); }
  .ferramentas select { margin-left: auto; max-width: 180px; height: 26px; font-size: 12px; }
  .risco { width: 1px; height: 18px; margin: 0 4px; background: var(--borda); }
  .rolagem { flex: 1; min-height: 0; overflow-y: auto; cursor: text; }
  .corpo { max-width: 680px; margin: 0 auto; padding: 16px 12px 45vh; font-family: var(--serif); font-size: 17px; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; outline: none; cursor: text; }
  /* o cursor já mostra o foco; o contorno geral do tema riscava a página */
  .rolagem .corpo:focus-visible { outline: none; }
  .corpo :global(p) { margin: 0 0 0.55em; }
  /* a numeração recomeça depois de qualquer parágrafo que não seja item numerado */
  .corpo :global(p:not([data-t='ol'])) { counter-reset: list-item; }
  .corpo :global(p[data-t='ul']), .corpo :global(p[data-t='ol']) { display: list-item; margin: 0 0 0.15em 26px; }
  .corpo :global(p[data-t='ul']) { list-style: disc; }
  .corpo :global(p[data-t='ol']) { list-style: decimal; }
  .corpo :global(p[data-t='h1']) { margin-top: 0.8em; font-size: 24px; font-weight: 500; }
  .corpo :global(p[data-t='h2']) { margin-top: 0.6em; font-size: 20px; font-weight: 500; }
  .corpo :global(p[data-mestre]) { border-radius: var(--raio-p); background: color-mix(in srgb, var(--aviso) 11%, transparent); outline: 1px dashed var(--aviso); outline-offset: 2px; }
  .corpo :global(p:not([data-mestre]) + p[data-mestre]::before), .corpo :global(p[data-mestre]:first-child::before) { content: 'Só do mestre'; display: block; font-family: var(--sans, sans-serif); font-size: 10.5px; font-weight: 600; line-height: 1.6; color: var(--aviso); user-select: none; }
  .corpo :global(p[data-letras]::after) { content: ''; display: block; height: var(--escrita-h); margin-top: 4px; background: currentColor; -webkit-mask: var(--escrita) left top / var(--escrita-w) var(--escrita-h) no-repeat; mask: var(--escrita) left top / var(--escrita-w) var(--escrita-h) no-repeat; }
  .corpo :global(.mu-mencao) { color: var(--sage); }
  :global(::highlight(mu-nome)) { color: var(--sage); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
</style>
