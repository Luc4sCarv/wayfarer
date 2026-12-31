<script lang="ts">
  // O texto de um capítulo, feito para ser longo. O que a digitação faz dentro de um parágrafo é do navegador; o que
  // junta ou separa parágrafos (Enter, apagar na borda, apagar ou colar sobre vários) é feito aqui, para um trecho só
  // do mestre nunca virar público sem querer. O desfazer é daqui, e o texto vai para o disco enquanto é escrito.
  import { onMount, untrack, type Snippet } from 'svelte';
  import { Bold, ImagePlus, Italic, Library, List, ListOrdered, Lock, Redo2, Undo2 } from 'lucide-svelte';
  import type { Lingua } from '../../lingua/modelo';
  import { planoDaLinha } from '../livro';
  import { gravador } from '../disco';
  import type { Reconhecedor } from '../nomes';
  import { escreverTexto, type TipoBloco } from '../texto';
  import { comQuebra, letrasAte, linhaDe, paragrafo, paragrafoDe, ponto, porCursor, trecho, type Lugar } from './blocos';
  import { escritaEmSvg } from './letrasNoTexto';
  import { enviarDoPc, escolherImagem } from '../../seletorImagem';
  import Aparencia from '../pagina/Aparencia.svelte';
  import BarraImagem from '../pagina/BarraImagem.svelte';
  import ImagemNoTexto from '../pagina/ImagemNoTexto.svelte';
  import { aparencia, todosOsEstilos, type Estilo } from '../pagina/estilos';
  import { carregarFontesDasLinguas } from '../pagina/fontes';
  import { escreverMarca, limparFormato, type Formato, type ImagemTexto } from '../pagina/formato';
  import '../pagina/folha.css';
  import { ehImagem, formatoDe, imagemDe, porFormato, porImagem, vestir } from '../pagina/vestir';

  let { capitulo, texto, reconhecedor, linguas, estilos, onestilos, onsalvar, onlinhas, onabrirentrada, onaviso, onbiblioteca, cercar, topo, rotulo = 'Texto do capítulo' }: {
    capitulo: string;
    /** o texto ao abrir; depois o editor é o dono dele (um editor por capítulo) */
    texto: string;
    reconhecedor: Reconhecedor;
    /** as que têm letras desenhadas */
    linguas: readonly Lingua[];
    /** os criados neste mundo */
    estilos: readonly Estilo[];
    onestilos: (e: Estilo[]) => void;
    onaviso: (texto: string, desfaz?: boolean) => void;
    onsalvar: (capitulo: string, texto: string) => void;
    /** as linhas, depois de uma pausa (contagem e painéis) */
    onlinhas: (linhas: string[]) => void;
    onabrirentrada: (id: string) => void;
    /** abre a janela "Buscar da biblioteca"; o que for escolhido volta por `porDaBiblioteca` */
    onbiblioteca?: () => void;
    /** o que vai em volta do texto (a folha de um documento) */
    cercar?: Snippet<[Snippet]>;
    /** o que fica no alto da página, antes do texto (o título do capítulo) */
    topo?: Snippet;
    rotulo?: string;
  } = $props();

  const CLIPE = 'application/x-wayfarer-linhas';
  // fixo desde a criação: ao trocar de capítulo, o que ainda falta gravar é deste, não do que está chegando
  // svelte-ignore state_referenced_locally
  const DONO = capitulo;
  // svelte-ignore state_referenced_locally
  const gravar = onsalvar;
  let el: HTMLDivElement = $state()!;
  let rolagem: HTMLDivElement = $state()!;
  const todosEstilos = $derived(todosOsEstilos(estilos));
  const vestido = (linha: string) => {
    const p = paragrafo(linha);
    vestir(p, todosEstilos);
    return p;
  };
  /** depois de uma imagem no fim há sempre onde escrever */
  function fecharFim() {
    if (!el.lastElementChild || ehImagem(el.lastElementChild)) el.append(paragrafo(''));
  }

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
  /**
   * Tira do fim o que não cabe (parágrafos inteiros e o pedaço do que ficou no meio) e devolve as linhas, para a página
   * seguinte. `cabe` mede a folha de novo a cada tentativa. Vazio = não deu (uma imagem maior que a folha).
   */
  export function tirarDoFim(cabe: () => boolean): string {
    if (cabe()) return '';
    passo();
    const fora: HTMLElement[] = [];
    while (el.children.length > 1 && !cabe()) {
      const u = el.lastElementChild as HTMLElement;
      u.remove();
      fora.unshift(u);
    }
    const p = (cabe() ? fora[0] : el.firstElementChild) as HTMLElement;
    const sozinho = p.isConnected;
    if (!ehImagem(p)) {
      // onde cada palavra começa; a maior parte que ainda cabe fica
      const t = p.textContent ?? '';
      const inicios = [...t.matchAll(/\S+/g)].map((m) => m.index).slice(1);
      const pedaco = (o: number, comeco: boolean) => {
        const q = p.cloneNode(true) as HTMLElement;
        const r = document.createRange();
        const [no, onde] = ponto(q, o);
        r.selectNodeContents(q);
        if (comeco) r.setStart(no, onde);
        else r.setEnd(no, onde);
        r.deleteContents();
        return q;
      };
      if (sozinho) p.remove();
      let a = 0, z = inicios.length;
      while (a < z) {
        const m = (a + z + 1) >> 1;
        const q = pedaco(inicios[m - 1], true);
        el.append(q);
        if (cabe()) a = m;
        else z = m - 1;
        q.remove();
      }
      if (a) {
        el.append(pedaco(inicios[a - 1], true));
        const resto = pedaco(inicios[a - 1], false);
        const { c: _, cf: __, ck: ___, ...f } = formatoDe(resto);
        porFormato(resto, aparencia(f, 'p', todosEstilos).letra ? { ...f, c: 0 } : f);
        if (sozinho) fora.unshift(resto);
        else fora[0] = resto;
      } else if (sozinho) el.prepend(p);
    }
    fecharFim();
    alterou();
    salvar();
    return fora.map(linhaDe).join('\n');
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
    novos.append(...f.l.slice(i, f.l.length - j).map(vestido));
    el.insertBefore(novos, depois);
    fecharFim();
    escolhida = null;
    const p = f.c ? el.children[Math.min(f.c.b, el.children.length - 1)] : null;
    if (p) {
      el.focus({ preventScroll: true });
      if (!ehImagem(p)) porCursor(p, f.c!.o);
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
  const atributos = ['data-t', 'data-mestre', 'data-letras', 'data-marca'];
  function copiarAtributos(de: Element, para: Element) {
    for (const a of atributos) {
      const v = de.getAttribute(a);
      if (v === null) para.removeAttribute(a);
      else para.setAttribute(a, v);
    }
    vestir(para as HTMLElement, todosEstilos);
    if (!de.hasAttribute('data-letras')) semLetras(para as HTMLElement);
  }

  function semLetras(p: HTMLElement) {
    for (const k of ['--escrita', '--escrita-w', '--escrita-h']) p.style.removeProperty(k);
  }
  /** Uma imagem entra inteira ou não entra: a do fim, só encostada pela seleção, fica de fora. */
  function semMeiaImagem(r: Range): Range {
    let z = fim(r);
    if (!ehImagem(z) || z === inicio(r)) return r;
    while (ehImagem(z) && z !== inicio(r)) z = z.previousElementSibling as HTMLElement;
    if (ehImagem(z)) r.setEndAfter(z);
    else r.setEnd(...ponto(z, z.textContent?.length ?? 0));
    return r;
  }

  /** Apaga o que está na faixa. O que sobra de dois parágrafos vira um, e é só do mestre se alguma das sobras era. */
  function apagarFaixa(r: Range) {
    r = semMeiaImagem(r);
    let a = inicio(r);
    const ultimo0 = r.endContainer === el ? (el.children[Math.max(0, r.endOffset - 1)] as HTMLElement) : fim(r);
    if (ehImagem(a)) {
      // a faixa começa numa imagem: ela sai, e no lugar fica um parágrafo vazio
      const novo = paragrafo('');
      const so = a === ultimo0;
      a.replaceWith(novo);
      if (so) return porCursor(novo, 0);
      r.setStart(novo, 0);
      a = novo;
      if (ehImagem(ultimo0)) {
        while (novo.nextElementSibling && novo.nextElementSibling !== ultimo0) novo.nextElementSibling.remove();
        ultimo0.remove();
        return porCursor(novo, 0);
      }
    }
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
      else {
        for (const x of atributos) a.removeAttribute(x);
        a.removeAttribute('style');
        a.removeAttribute('data-letra');
      }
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
    if (ehImagem(p)) {
      const depois = paragrafo('');
      p.after(depois);
      return porCursor(depois, 0);
    }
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
    const f = formatoDe(novo);
    if (!novo.textContent && (t?.startsWith('h') || f.e === 'separador')) {
      novo.removeAttribute('data-t');
      novo.removeAttribute('data-marca');
    } else if (aparencia(f, 'p', todosEstilos).letra) {
      // a letra gigante é só do primeiro
      const { c: _, cf: __, ck: ___, ...resto } = f;
      porFormato(novo, aparencia(resto, 'p', todosEstilos).letra ? { ...resto, c: 0 } : resto);
    }
    vestir(novo, todosEstilos);
    p.after(novo);
    porCursor(novo, 0);
    novo.scrollIntoView({ block: 'nearest' });
  }

  /** apagar na borda de um parágrafo; true se foi tratado aqui */
  function apagarNaBorda(paraTras: boolean): boolean {
    const r = faixa()!;
    const p = inicio(r);
    if (ehImagem(p)) {
      escolhida = p;
      return true;
    }
    const o = letrasAte(p, r.startContainer, r.startOffset);
    if (paraTras ? o > 0 : o < (p.textContent?.length ?? 0)) return false;
    if (paraTras && p.dataset.t) {
      guardar();
      p.removeAttribute('data-t');
      vestir(p, todosEstilos);
      return true;
    }
    const outro = paraTras ? p.previousElementSibling : p.nextElementSibling;
    if (!outro) return true;
    // encostou numa imagem: ela é escolhida, e só apagar de novo a tira
    if (ehImagem(outro)) {
      escolhida = outro as HTMLElement;
      return true;
    }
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
    if (r.collapsed && ehImagem(p) && !tipo.startsWith('delete')) return void ev.preventDefault();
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
    const r0 = faixa();
    if (!r0 || r0.collapsed || !ev.clipboardData) return;
    ev.preventDefault();
    const r = semMeiaImagem(r0);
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
    const arquivos = [...ev.clipboardData.files].filter((f) => f.type.startsWith('image/'));
    if (arquivos.length && !ev.clipboardData.getData('text/plain')) return void colarImagens(arquivos);
    let daqui: string[] | null = null;
    try {
      const v: unknown = JSON.parse(ev.clipboardData.getData(CLIPE) || 'null');
      if (Array.isArray(v) && v.every((x) => typeof x === 'string')) daqui = v;
    } catch { /* veio de fora */ }
    const novas = daqui ?? ev.clipboardData.getData('text/plain').split(/\r?\n/).map((t) => escreverTexto([{ t: 'p', c: [{ v: t }] }]));
    // imagem na ponta: o texto em volta dela continua em parágrafos próprios
    if (daqui && novas.length && ehImagem(paragrafo(novas[0]))) novas.unshift('');
    if (daqui && novas.length && ehImagem(paragrafo(novas[novas.length - 1]))) novas.push('');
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
    const pars = novas.map(vestido);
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
    if (k === 'a') {
      // o navegador deixaria de fora uma imagem na ponta
      ev.preventDefault();
      const [a, z] = [el.firstElementChild!, el.lastElementChild!];
      const r = document.createRange();
      if (ehImagem(a)) r.setStartBefore(a);
      else r.setStart(...ponto(a, 0));
      r.setEnd(...ponto(z, z.textContent?.length ?? 0));
      getSelection()!.removeAllRanges();
      getSelection()!.addRange(r);
    }
    if (k === 'z' || k === 'y') {
      ev.preventDefault();
      if (k === 'y' || ev.shiftKey) refazer();
      else desfazer();
    }
  }

  // ---------- ferramentas ----------
  let aqui = $state<{ t: string; mestre: boolean; letras: string; f: Formato }>({ t: 'p', mestre: false, letras: '', f: {} });
  /** os últimos parágrafos em que o cursor esteve: uma caixa da barra pode ter tomado o foco */
  let ultimos: HTMLElement[] = [];
  function verCursor() {
    const s = getSelection();
    if (!el || !s?.focusNode || !el.contains(s.focusNode)) return;
    const p = paragrafoDe(el, s.focusNode, s.focusOffset);
    if (p) aqui = { t: p.dataset.t ?? 'p', mestre: p.hasAttribute('data-mestre'), letras: p.dataset.letras ?? '', f: ehImagem(p) ? {} : formatoDe(p) };
    if (p) ultimos = escolhidos();
  }
  function escolhidos(): HTMLElement[] {
    const r = faixa();
    if (!r) return [];
    const r2: HTMLElement[] = [];
    const z = fim(r);
    for (let p: HTMLElement | null = inicio(r); p; p = p === z ? null : (p.nextElementSibling as HTMLElement | null)) r2.push(p);
    return r2;
  }
  let juntando = { chave: '', quando: 0 };
  /** `junta`: mudanças seguidas com a mesma chave (arrastar um controle) são um passo só do desfazer */
  function passo(junta = '') {
    if (!junta || junta !== juntando.chave || Date.now() - juntando.quando > 900) guardar();
    juntando = { chave: junta, quando: Date.now() };
    ultimo = null;
  }
  function marcar(fazer: (ps: HTMLElement[]) => void, junta = '', comImagens = false) {
    let ps = faixa() ? escolhidos() : ultimos.filter((p) => p.isConnected);
    if (!ps.length) {
      focar();
      ps = escolhidos();
    }
    if (!comImagens) ps = ps.filter((p) => !ehImagem(p));
    if (!ps.length) return;
    passo(junta);
    fazer(ps);
    for (const p of ps) vestir(p, todosEstilos);
    if (faixa()) verCursor();
    else aqui = { ...aqui, t: ps[0].dataset.t ?? 'p', f: formatoDe(ps[0]) };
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
  }, '', true);
  const mudarFormato = (parte: Formato | null, junta?: string, troca = false) => marcar((ps) => {
    for (const p of ps) porFormato(p, limparFormato({ ...(troca || !parte ? {} : formatoDe(p)), ...parte }));
    // o separador precisa de algo para mostrar
    if (troca && parte?.e === 'separador') for (const p of ps) if (!p.textContent) p.replaceChildren('⁂');
  }, junta);
  const nasLetras = (id: string) => marcar((ps) => {
    for (const p of ps) {
      if (id) p.dataset.letras = id;
      else {
        p.removeAttribute('data-letras');
        semLetras(p);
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

  // ---------- imagens ----------
  let escolhida = $state.raw<HTMLElement | null>(null);
  let arrasto = $state.raw<PointerEvent | null>(null);
  /** a imagem escolhida, como está guardada (a barra dela mostra) */
  let daEscolhida = $state.raw<{ img: ImagemTexto; mestre: boolean } | null>(null);
  const reler = () => (daEscolhida = escolhida?.isConnected ? { img: imagemDe(escolhida), mestre: escolhida.hasAttribute('data-mestre') } : null);
  $effect(() => {
    void escolhida;
    reler();
  });
  function pegarImagem(ev: PointerEvent) {
    const p = (ev.target as Element).closest<HTMLElement>('[data-t="img"]');
    if (!p || ev.button !== 0) {
      if (!(ev.target as Element).closest('.moldura')) escolhida = null;
      return;
    }
    arrasto = ev;
    escolhida = p;
  }
  function mudarImagem(img: ImagemTexto, junta?: string) {
    if (!escolhida) return;
    passo(junta);
    porImagem(escolhida, img);
    vestir(escolhida, todosEstilos);
    reler();
    alterou();
  }
  function lugarDaImagem(antes: Element | null, img: ImagemTexto) {
    if (!escolhida) return;
    passo();
    el.insertBefore(escolhida, antes);
    porImagem(escolhida, img);
    vestir(escolhida, todosEstilos);
    fecharFim();
    reler();
    alterou();
  }
  function tirarImagem() {
    const p = escolhida;
    if (!p) return;
    passo();
    const vizinho = p.nextElementSibling;
    escolhida = null;
    p.remove();
    fecharFim();
    const q = vizinho?.isConnected ? vizinho : el.lastElementChild!;
    el.focus({ preventScroll: true });
    if (!ehImagem(q)) porCursor(q, 0);
    alterou();
  }
  function soltarImagem() {
    const p = escolhida;
    escolhida = null;
    let q = p?.nextElementSibling;
    while (q && ehImagem(q)) q = q.nextElementSibling;
    el.focus({ preventScroll: true });
    if (q) porCursor(q, 0);
  }
  /** entra antes do parágrafo do cursor, e o texto dele já passa em volta */
  function inserirImagem(src: string, onde: HTMLElement | undefined) {
    passo();
    const p = vestido(escreverMarca({ img: { src, m: 'esq', l: 40 } }));
    const antes = onde?.isConnected ? onde : el.lastElementChild!;
    if (antes.hasAttribute('data-mestre')) p.setAttribute('data-mestre', '');
    antes.before(p);
    fecharFim();
    arrasto = null;
    escolhida = p;
    alterou();
  }
  /** uma imagem já escolhida, onde o cursor estava */
  export const porImagemNoTexto = (src: string) => inserirImagem(src, doCursor());
  const doCursor = () => (faixa() ? escolhidos() : ultimos.filter((p) => p.isConnected))[0];
  async function porDaGaleria() {
    const onde = doCursor();
    const c = await escolherImagem({ titulo: 'Imagem no texto' });
    if (c && el) inserirImagem(c, onde);
  }
  // ---------- da biblioteca ----------
  let guardada: Range | null = null;
  function abrirBiblioteca() {
    guardada = faixa()?.cloneRange() ?? null;
    onbiblioteca?.();
  }
  /** Os nomes entram onde o cursor estava, ligados ao que são; o que é só do mestre ganha um parágrafo só do mestre. */
  export function porDaBiblioteca(l: readonly { nome: string; chave: string; secreta: boolean }[], imagens: readonly string[]) {
    const r = guardada && el.contains(guardada.startContainer) ? guardada : null;
    guardada = null;
    let p = r ? fim(r) : (doCursor() ?? (el.lastElementChild as HTMLElement));
    passo();
    if (ehImagem(p)) {
      const novo = vestido('') as HTMLElement;
      p.after(novo);
      p = novo;
    }
    const doMestre = p.hasAttribute('data-mestre');
    const aqui = l.filter((x) => doMestre || !x.secreta);
    const nomes = (de: typeof aqui) => de.flatMap((x, i) => [...(i ? [document.createTextNode(', ')] : []), trecho({ v: x.nome, m: x.chave })]);
    let fica = p, o = (p.textContent ?? '').length;
    if (aqui.length) {
      o = r && r.endContainer.isConnected ? letrasAte(p, r.endContainer, r.endOffset) : o;
      const antes = (p.textContent ?? '').slice(0, o), depois = (p.textContent ?? '').slice(o);
      const nos = [...(antes && !/\s$/.test(antes) ? [document.createTextNode(' ')] : []), ...nomes(aqui), ...(/^[\s.,;:!?)]/.test(depois) ? [] : [document.createTextNode(' ')])];
      if (!p.textContent) p.replaceChildren(...nos);
      else {
        const [no, k] = ponto(p, o);
        const lugar = document.createRange();
        // dentro de outro nome ligado não: logo depois dele
        const ligado = (no.nodeType === Node.TEXT_NODE ? no.parentElement : (no as Element))?.closest('[data-mencao]');
        if (ligado) lugar.setStartAfter(ligado);
        else lugar.setStart(no, k);
        for (const n of [...nos].reverse()) lugar.insertNode(n);
      }
      o += nos.reduce((s, n) => s + (n.textContent ?? '').length, 0);
    }
    const secretos = l.filter((x) => !aqui.includes(x));
    if (secretos.length) {
      const novo = vestido('') as HTMLElement;
      novo.setAttribute('data-mestre', '');
      novo.replaceChildren(...nomes(secretos));
      p.after(novo);
      if (!aqui.length) [fica, o] = [novo, (novo.textContent ?? '').length];
    }
    fecharFim();
    el.focus({ preventScroll: true });
    porCursor(fica, Math.min(o, (fica.textContent ?? '').length));
    alterou();
    for (const src of imagens) inserirImagem(src, fica);
  }
  async function trocarImagem() {
    const p = escolhida;
    if (!p) return;
    const c = await escolherImagem({ titulo: 'Imagem no texto', atual: imagemDe(p).src });
    if (!c || !p.isConnected) return;
    escolhida = p;
    mudarImagem({ ...imagemDe(p), src: c });
  }
  async function colarImagens(arquivos: File[]) {
    const onde = doCursor();
    try {
      const { itens } = await enviarDoPc('', arquivos);
      for (const i of itens) if (el) inserirImagem(i.caminho, onde);
    } catch (e) {
      onaviso(`Não deu para guardar a imagem: ${e instanceof Error ? e.message : e}`, false);
    }
  }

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
    if (!lg) return semLetras(p);
    const d = escritaEmSvg(p.textContent ?? '', lg.letras, Math.max(120, p.clientWidth - 16));
    p.style.setProperty('--escrita', d.url);
    p.style.setProperty('--escrita-w', `${d.w}px`);
    p.style.setProperty('--escrita-h', `${d.h}px`);
  }
  function enfeitar() {
    clearTimeout(tempoEnfeite);
    if (!el) return;
    const l = linhas();
    for (const p of porEnfeitar) {
      if (!p.isConnected) continue;
      pintar(p);
      if ((p as HTMLElement).dataset.letras) letrear(p as HTMLElement);
    }
    porEnfeitar.clear();
    onlinhas(l);
  }
  $effect(() => carregarFontesDasLinguas(linguas));
  // um estilo mudou: os parágrafos que o usam mudam juntos
  $effect(() => {
    const e = todosEstilos;
    untrack(() => {
      if (el) for (const p of el.querySelectorAll<HTMLElement>(':scope > p[data-marca]:not([data-t="img"])')) vestir(p, e);
    });
  });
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
    todos.append(...(texto ? texto.split('\n') : ['']).map(vestido));
    el.replaceChildren(todos);
    fecharFim();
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
    observador.observe(el, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-t', 'data-mestre', 'data-letras', 'data-marca'] });
    if (realce) CSS.highlights.set('mu-nome', realce);
    for (const p of el.children) porEnfeitar.add(p);
    clearTimeout(tempoEnfeite);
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

{#snippet corpo()}
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div class="mu-corpo" class:corpo={!cercar} bind:this={el} contenteditable="true" role="textbox" tabindex="0" aria-multiline="true" aria-label={rotulo} lang="pt-BR" spellcheck="true"
      onbeforeinput={antesDeEntrar} oninput={entrou} onkeydown={tecla} oncompositionstart={compondo} onclick={clicou}
      onpaste={colar} oncopy={(e) => copiar(e)} oncut={(e) => copiar(e, true)} ondragstart={(e) => e.preventDefault()} ondrop={(e) => e.preventDefault()} onblur={salvar} onfocus={() => (escolhida = null)}></div>
{/snippet}

<div class="editor">
  <div class="ferramentas" role="toolbar" tabindex="-1" aria-label="Formatar o texto" onmousedown={(e) => { if (!(e.target as Element).closest('select, input, label, .mu-fundo')) semFoco(e); }}>
    <button type="button" class="mu-b ico mini solto" aria-label="Desfazer no texto" title="Desfazer (Ctrl+Z)" disabled={!temPassado} onclick={desfazer}><Undo2 size={14} /></button>
    <button type="button" class="mu-b ico mini solto" aria-label="Refazer no texto" title="Refazer (Ctrl+Y)" disabled={!temFuturo} onclick={refazer}><Redo2 size={14} /></button>
    <span class="risco"></span>
    <Aparencia t={aqui.t} f={aqui.f} {linguas} doMundo={estilos} onformato={mudarFormato} ontipo={tipo} {onestilos} />
    <span class="risco"></span>
    <button type="button" class="mu-b ico mini solto" aria-label="Negrito" title="Negrito (Ctrl+B)" onclick={() => fonte('bold')}><Bold size={14} /></button>
    <button type="button" class="mu-b ico mini solto" aria-label="Itálico" title="Itálico (Ctrl+I)" onclick={() => fonte('italic')}><Italic size={14} /></button>
    <button type="button" class="mu-b ico mini solto" aria-label="Lista" title="Lista" aria-pressed={aqui.t === 'ul'} onclick={() => tipo('ul')}><List size={14} /></button>
    <button type="button" class="mu-b ico mini solto" aria-label="Lista numerada" title="Lista numerada" aria-pressed={aqui.t === 'ol'} onclick={() => tipo('ol')}><ListOrdered size={14} /></button>
    <button type="button" class="mu-b ico mini solto" aria-label="Pôr uma imagem" title="Pôr uma imagem no texto" onclick={porDaGaleria}><ImagePlus size={14} /></button>
    {#if onbiblioteca}<button type="button" class="mu-b ico mini solto" aria-label="Buscar da biblioteca" title="Buscar da biblioteca: cita gente, lugares, mapas, textos... e põe imagens (Ctrl+clique no nome abre)" onclick={abrirBiblioteca}><Library size={14} /></button>{/if}
    <span class="risco"></span>
    <button type="button" class="mu-b mini solto segredo" aria-pressed={aqui.mestre} title="Marcar este trecho como só do mestre: não sai na exportação nem no mundo dado a um amigo" onclick={segredo}><Lock size={13} /> Só do mestre</button>
    {#if linguas.length}
      <select aria-label="Mostrar nas letras de uma língua" value={aqui.letras} onchange={(e) => { nasLetras(e.currentTarget.value); el.focus({ preventScroll: true }); }}>
        <option value="">Tradução embaixo: não</option>
        {#each linguas as l (l.id)}<option value={l.id}>Embaixo: {l.nome}</option>{/each}
      </select>
    {/if}
  </div>
  {#if daEscolhida}<BarraImagem img={daEscolhida.img} mestre={daEscolhida.mestre} onmudar={mudarImagem} onmestre={() => { passo(); escolhida!.toggleAttribute('data-mestre'); reler(); alterou(); }} ontrocar={trocarImagem} ontirar={tirarImagem} />{/if}
  <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
  <div class="rolagem" class:livre={!!cercar} bind:this={rolagem} onpointerdown={pegarImagem} onmousedown={(e) => { if ((e.target as Element).closest('[data-t="img"]')) e.preventDefault(); }} onclick={(e) => { if (e.target === e.currentTarget && !escolhida) focar(); }}>
    {#if cercar}{@render cercar(corpo)}{:else}{@render topo?.()}{@render corpo()}{/if}
    {#if escolhida}{#key escolhida}<ImagemNoTexto p={escolhida} corpo={el} {rolagem} {arrasto} onmudar={mudarImagem} onlugar={lugarDaImagem} ontirar={tirarImagem} onsair={soltarImagem} ondesfazer={(r) => (r ? refazer() : desfazer())} />{/key}{/if}
  </div>
</div>

<style>
  .editor { display: flex; flex-direction: column; flex: 1; min-height: 0; }
  .ferramentas { display: flex; flex-wrap: wrap; align-items: center; gap: 2px; padding: 3px 0; border-bottom: 1px solid var(--borda); }
  .ferramentas [aria-pressed='true'] { background: var(--sel); color: var(--sage); }
  .ferramentas .segredo[aria-pressed='true'] { color: var(--aviso); }
  .ferramentas select { margin-left: auto; max-width: 180px; height: 26px; font-size: 12px; }
  .risco { width: 1px; height: 18px; margin: 0 4px; background: var(--borda); }
  .rolagem { position: relative; flex: 1; min-height: 0; overflow-y: auto; cursor: text; }
  .rolagem.livre { overflow: auto; cursor: default; }
  .corpo { display: flow-root; isolation: isolate; position: relative; max-width: 680px; margin: 0 auto; padding: 16px 12px 45vh; font-family: var(--serif); font-size: 17px; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; outline: none; cursor: text; }
  /* o cursor já mostra o foco; o contorno geral do tema riscava a página */
  .rolagem .corpo:focus-visible { outline: none; }
  :global(::highlight(mu-nome)) { color: var(--sage); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
</style>
