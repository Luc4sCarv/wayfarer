<script lang="ts">
  // O texto de uma entrada. Lendo: os nomes de outras entradas viram ligações sozinhos. Clicando fora deles, escreve-se
  // ali mesmo (negrito, itálico, títulos, listas e @ para citar). Os elementos são montados um a um com o texto como
  // texto: nada do arquivo vira HTML.
  import { tick, untrack } from 'svelte';
  import { AtSign, Bold, Heading1, Heading2, Italic, Library, List, ListOrdered } from 'lucide-svelte';
  import { paraBusca } from '../diario/modelo';
  import BuscarDaBiblioteca from './BuscarDaBiblioteca.svelte';
  import { daChave, nomeDaCoisa, paraTexto, secretasDe, type Achado } from './coisas';
  import type { Entrada } from './modelo';
  import { marcarNomes, type Reconhecedor } from './nomes';
  import type { Oficina } from './oficina.svelte';
  import { escreverTexto, lerTexto, type Bloco, type Trecho } from './texto';

  let { valor, rotulo, dica, entradas, reconhecedor, propria, oficina, segredo = false, onmudar, onabrir, oncriar }: {
    valor: string;
    rotulo: string;
    dica: string;
    entradas: readonly Entrada[];
    reconhecedor: Reconhecedor;
    /** a entrada deste texto (o nome dela não vira ligação) */
    propria: string;
    /** o mundo, para "Buscar da biblioteca" */
    oficina: Oficina;
    /** o bloco "Só do mestre": pode citar o que os jogadores não veem */
    segredo?: boolean;
    onmudar: (s: string) => void;
    onabrir: (id: string) => void;
    /** cria a entrada citada com @ e devolve o id */
    oncriar: (nome: string) => string;
  } = $props();

  let editando = $state(false);
  let ed = $state<HTMLDivElement>();
  let raiz = $state<HTMLDivElement>();
  const vivas = $derived(new Set(entradas.map((e) => e.id)));
  const existe = (k: string) => vivas.has(k) || (k.includes(':') && nomeDaCoisa(oficina, daChave(k)) !== null);

  // ---------- leitura ----------
  /** listas: itens seguidos entram na mesma */
  const grupos = $derived.by(() => {
    const g: { t: Bloco['t']; linhas: Bloco[] }[] = [];
    for (const b of lerTexto(valor)) {
      const u = g.at(-1);
      if (u && u.t === b.t && (b.t === 'ul' || b.t === 'ol')) u.linhas.push(b);
      else g.push({ t: b.t, linhas: [b] });
    }
    return g;
  });
  const marcados = (c: Trecho[]) => marcarNomes(c, reconhecedor, propria);

  // ---------- montar o editor ----------
  function trecho(t: Trecho): Node {
    let n: Node;
    if (t.m) {
      const s = document.createElement('span');
      s.className = 'mu-mencao';
      s.contentEditable = 'false';
      s.dataset.mencao = t.m;
      s.textContent = `@${t.v}`;
      n = s;
    } else n = document.createTextNode(t.v);
    for (const [marca, tag] of [[t.i, 'i'], [t.b, 'b']] as const) {
      if (!marca) continue;
      const e = document.createElement(tag);
      e.append(n);
      n = e;
    }
    return n;
  }
  function montar(blocos: Bloco[]): Node[] {
    const r: HTMLElement[] = [];
    let lista: HTMLElement | null = null;
    for (const b of blocos) {
      const item = b.t === 'ul' || b.t === 'ol';
      const el = document.createElement(item ? 'li' : b.t === 'h1' ? 'h3' : b.t === 'h2' ? 'h4' : 'p');
      el.append(...b.c.map(trecho));
      if (!el.firstChild) el.append(document.createElement('br'));
      if (!item) {
        lista = null;
        r.push(el);
      } else {
        if (lista?.tagName !== b.t.toUpperCase()) r.push((lista = document.createElement(b.t)));
        lista.append(el);
      }
    }
    if (!r.length) {
      const p = document.createElement('p');
      p.append(document.createElement('br'));
      r.push(p);
    }
    return r;
  }

  // ---------- ler o editor ----------
  const BLOCOS = /^(P|DIV|H[1-6]|UL|OL|LI|BLOCKQUOTE|PRE|SECTION|ARTICLE|TABLE|TR)$/;
  function lerDom(el: HTMLElement): Bloco[] {
    const r: Bloco[] = [];
    let solto: Bloco | null = null;
    const andar = (n: Node, marcas: { b?: true; i?: true }, atual: () => Bloco, quebrar: () => void, tipo: Bloco['t']) => {
      if (n.nodeType === Node.TEXT_NODE) {
        const v = (n as Text).data.replace(/\u00a0/g, ' ').replace(/[\u200b\n\r]/g, '');
        if (v) atual().c.push({ v, ...marcas });
        return;
      }
      if (!(n instanceof HTMLElement)) return;
      if (n.dataset.mencao) return void atual().c.push({ v: (n.textContent ?? '').replace(/^@/, ''), m: n.dataset.mencao, ...marcas });
      if (n.tagName === 'BR') {
        // o <br> que só segura uma linha vazia não conta
        if (n.nextSibling) quebrar();
        return;
      }
      if (BLOCOS.test(n.tagName)) return bloco(n, tipo);
      const m = { ...marcas };
      const peso = n.style.fontWeight;
      if (/^(B|STRONG)$/.test(n.tagName) || peso === 'bold' || Number(peso) >= 600) m.b = true;
      if (/^(I|EM)$/.test(n.tagName) || n.style.fontStyle === 'italic') m.i = true;
      for (const f of n.childNodes) andar(f, m, atual, quebrar, tipo);
    };
    function bloco(e: HTMLElement, dentroDe: Bloco['t']) {
      solto = null;
      const tag = e.tagName;
      const t: Bloco['t'] = tag === 'H1' || tag === 'H3' ? 'h1' : /^H/.test(tag) ? 'h2' : tag === 'LI' ? (dentroDe === 'ol' ? 'ol' : 'ul') : 'p';
      const lista: Bloco['t'] = tag === 'UL' ? 'ul' : tag === 'OL' ? 'ol' : dentroDe;
      const temBloco = [...e.children].some((c) => BLOCOS.test(c.tagName));
      let aqui: Bloco | null = null;
      const atual = () => (aqui ??= (r.push({ t, c: [] }), r[r.length - 1]));
      const quebrar = () => {
        atual();
        aqui = null;
      };
      for (const f of e.childNodes) {
        if (f instanceof HTMLElement && BLOCOS.test(f.tagName)) aqui = null;
        andar(f, {}, atual, quebrar, lista);
      }
      if (!temBloco && tag !== 'UL' && tag !== 'OL') atual();
      solto = null;
    }
    for (const f of el.childNodes) andar(f, {}, () => (solto ??= (r.push({ t: 'p', c: [] }), r[r.length - 1])), () => (solto = null), 'p');
    return r;
  }
  function salvar() {
    if (ed) onmudar(escreverTexto(lerDom(ed)));
  }

  // ---------- entrar e sair ----------
  async function editar(x?: number, y?: number) {
    if (editando) return;
    editando = true;
    await tick();
    if (!ed) return;
    ed.replaceChildren(...montar(lerTexto(untrack(() => valor))));
    document.execCommand('defaultParagraphSeparator', false, 'p');
    ed.focus({ preventScroll: true });
    const alvo = x === undefined ? null : document.caretRangeFromPoint?.(x, y!);
    const s = getSelection()!;
    s.removeAllRanges();
    if (alvo && ed.contains(alvo.startContainer)) s.addRange(alvo);
    else {
      const f = document.createRange();
      f.selectNodeContents(ed.lastElementChild ?? ed);
      f.collapse(false);
      // antes do <br> de uma linha vazia
      if (ed.lastElementChild?.lastChild?.nodeName === 'BR') f.setStartBefore(ed.lastElementChild.lastChild);
      f.collapse(true);
      s.addRange(f);
    }
  }
  function saiu(ev: FocusEvent) {
    // o corpo de leitura perde o foco ao virar editor (é removido da tela): não é a pessoa saindo
    if ((ev.target as Element).classList.contains('lendo')) return;
    if (raiz?.contains(ev.relatedTarget as Node)) return;
    if (!editando) return;
    salvar();
    menu = null;
    editando = false;
  }
  function clicou(ev: MouseEvent) {
    if ((ev.target as Element).closest('.mu-link')) return;
    // arrastou para selecionar: a pessoa está copiando
    if (getSelection()?.toString()) return;
    void editar(ev.clientX, ev.clientY);
  }

  // ---------- ferramentas ----------
  async function comando(c: string, arg?: string) {
    if (!editando) await editar();
    ed?.focus({ preventScroll: true });
    if (c === 'formatBlock') {
      const atual = document.queryCommandValue('formatBlock').toLowerCase();
      document.execCommand(c, false, atual === arg ? 'p' : arg);
    } else document.execCommand(c, false, arg);
    salvar();
    verMencao();
  }

  // ---------- @ ----------
  let menu = $state.raw<{ termo: string; no: Text; fim: number; x: number; y: number } | null>(null);
  let vez = $state(0);
  const opcoes = $derived.by(() => {
    if (!menu) return [];
    const t = paraBusca(menu.termo);
    return entradas.filter((e) => e.id !== propria && (!t || [e.nome, ...e.apelidos].some((n) => paraBusca(n).includes(t)))).slice(0, 6);
  });
  const podeCriar = $derived(!!menu && !!menu.termo.trim() && !entradas.some((e) => paraBusca(e.nome) === paraBusca(menu!.termo)));
  const total = $derived(opcoes.length + (podeCriar ? 1 : 0));

  function verMencao() {
    const s = getSelection();
    const no = s?.anchorNode;
    if (!s?.isCollapsed || !no || no.nodeType !== Node.TEXT_NODE || !ed?.contains(no)) return void (menu = null);
    const antes = (no as Text).data.slice(0, s.anchorOffset);
    const m = /(?:^|[\s(\u00a0"'“])@([^@\n]{0,40})$/.exec(antes);
    if (!m || /^\s/.test(m[1])) return void (menu = null);
    const r = s.getRangeAt(0).getBoundingClientRect();
    const b = raiz!.getBoundingClientRect();
    if (menu?.termo !== m[1]) vez = 0;
    menu = { termo: m[1], no: no as Text, fim: s.anchorOffset, x: Math.max(0, Math.min(r.left - b.left, b.width - 240)), y: r.bottom - b.top + 4 };
  }
  function escolher(i: number) {
    const m = menu;
    if (!m || i >= total) return;
    const e = opcoes[i];
    const nome = e ? e.nome : m.termo.trim();
    const id = e ? e.id : oncriar(nome);
    menu = null;
    const r = document.createRange();
    r.setStart(m.no, Math.max(0, m.fim - m.termo.length - 1));
    r.setEnd(m.no, m.fim);
    // nó por nó: o insertHTML do navegador joga o nome para fora do parágrafo
    r.deleteContents();
    const depois = document.createTextNode('\u00a0');
    r.insertNode(depois);
    r.insertNode(trecho({ v: nome, m: id }));
    getSelection()!.collapse(depois, 1);
    salvar();
  }
  // ---------- da biblioteca ----------
  let buscando = $state(false);
  let lugar: Range | null = null;
  async function abrirBiblioteca() {
    if (!editando) await editar();
    const s = getSelection();
    lugar = s?.rangeCount && ed?.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null;
    menu = null;
    buscando = true;
  }
  function achou(l: Achado[]) {
    buscando = false;
    if (!ed) return;
    const { nomes } = paraTexto(oficina, l);
    ed.focus({ preventScroll: true });
    const r = lugar && ed.contains(lugar.endContainer) ? lugar : document.createRange();
    if (r !== lugar) r.selectNodeContents(ed.lastElementChild ?? ed);
    lugar = null;
    r.collapse(false);
    const depois = document.createTextNode('\u00a0');
    const antes = r.startContainer.nodeType === Node.TEXT_NODE ? (r.startContainer as Text).data.slice(0, r.startOffset) : '';
    r.insertNode(depois);
    for (const [i, x] of [...nomes].reverse().entries()) {
      if (i) r.insertNode(document.createTextNode(', '));
      r.insertNode(trecho({ v: x.nome, m: x.chave }));
    }
    if (/\S$/.test(antes)) r.insertNode(document.createTextNode(' '));
    getSelection()!.collapse(depois, 1);
    salvar();
  }
  function tecla(ev: KeyboardEvent) {
    if (menu && total) {
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); vez = (vez + (ev.key === 'ArrowDown' ? 1 : total - 1)) % total; return; }
      if (ev.key === 'Enter' || ev.key === 'Tab') { ev.preventDefault(); escolher(Math.min(vez, total - 1)); return; }
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); menu = null; return; }
    }
    if (ev.key === 'Escape') { ev.preventDefault(); ed?.blur(); }
  }
  function colar(ev: ClipboardEvent) {
    ev.preventDefault();
    const t = ev.clipboardData?.getData('text/plain');
    if (t) document.execCommand('insertText', false, t);
    salvar();
  }
  const semFoco = (ev: MouseEvent) => ev.preventDefault();
  const FERRAMENTAS = [
    { nome: 'Negrito (Ctrl+B)', icone: Bold, c: 'bold' },
    { nome: 'Itálico (Ctrl+I)', icone: Italic, c: 'italic' },
    { nome: 'Título', icone: Heading1, c: 'formatBlock', arg: 'h3' },
    { nome: 'Subtítulo', icone: Heading2, c: 'formatBlock', arg: 'h4' },
    { nome: 'Lista', icone: List, c: 'insertUnorderedList' },
    { nome: 'Lista numerada', icone: ListOrdered, c: 'insertOrderedList' },
    { nome: 'Citar uma entrada (@)', icone: AtSign, c: 'insertText', arg: '@' },
  ] as const;
</script>

<div class="ed" bind:this={raiz} onfocusout={saiu}>
  <div class="ed-barra" role="toolbar" tabindex="-1" aria-label={`Formatar: ${rotulo}`} onmousedown={semFoco}>
    {#each FERRAMENTAS as f (f.nome)}
      <button type="button" class="mu-b ico mini solto" aria-label={f.nome} title={f.nome} onclick={() => comando(f.c, 'arg' in f ? f.arg : undefined)}><f.icone size={14} /></button>
    {/each}
    <button type="button" class="mu-b ico mini solto" aria-label="Buscar da biblioteca" title="Buscar da biblioteca: cita gente, lugares, mapas, murais, textos..." onclick={abrirBiblioteca}><Library size={14} /></button>
  </div>
  {#if editando}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="ed-corpo" bind:this={ed} contenteditable="true" role="textbox" tabindex="0" aria-multiline="true" aria-label={rotulo}
      oninput={() => { salvar(); verMencao(); }} onkeydown={tecla} onkeyup={(e) => { if (e.key.startsWith('Arrow') && !menu) verMencao(); }} onpaste={colar} ondrop={(e) => e.preventDefault()}></div>
  {:else}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
    <div class="ed-corpo lendo" role="group" tabindex="0" aria-label={`${rotulo} (Enter para escrever)`} onclick={clicou}
      onkeydown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) { e.preventDefault(); void editar(); } }}>
      {#snippet linha(c: Trecho[])}{#each marcados(c) as t}{#if t.m}{#if existe(t.m)}<button type="button" class="mu-link" class:b={t.b} class:i={t.i} data-mencao={t.m} onclick={() => onabrir(t.m!)}>{t.v}</button>{:else}<span class:b={t.b} class:i={t.i}>{t.v}</span>{/if}{:else}<span class:b={t.b} class:i={t.i}>{t.v}</span>{/if}{:else}<br />{/each}{/snippet}
      {#each grupos as g}
        {#if g.t === 'ul'}<ul>{#each g.linhas as b}<li>{@render linha(b.c)}</li>{/each}</ul>
        {:else if g.t === 'ol'}<ol>{#each g.linhas as b}<li>{@render linha(b.c)}</li>{/each}</ol>
        {:else if g.t === 'h1'}<h3>{@render linha(g.linhas[0].c)}</h3>
        {:else if g.t === 'h2'}<h4>{@render linha(g.linhas[0].c)}</h4>
        {:else}<p>{@render linha(g.linhas[0].c)}</p>{/if}
      {:else}
        <p class="mu-vazio">{dica}</p>
      {/each}
    </div>
  {/if}
  <!-- dentro da caixa: o foco na janela não conta como sair do texto -->
  {#if buscando}<BuscarDaBiblioteca {oficina} varios imagens={false} confirmar="Citar no texto" fora={new Set([`entrada:${propria}`, ...(segredo ? [] : secretasDe(oficina))])} onescolher={achou} onfechar={() => (buscando = false)} />{/if}
  {#if menu && total}
    <ul class="ed-menu" role="listbox" aria-label="Citar entrada" style={`left:${menu.x}px;top:${menu.y}px`} onmousedown={semFoco}>
      {#each opcoes as e, i (e.id)}
        <li role="option" aria-selected={vez === i}><button type="button" tabindex="-1" class:sel={vez === i} onclick={() => escolher(i)}>{e.nome}</button></li>
      {/each}
      {#if podeCriar}<li role="option" aria-selected={vez === opcoes.length}><button type="button" tabindex="-1" class="criar" class:sel={vez === opcoes.length} onclick={() => escolher(opcoes.length)}>Criar “{menu.termo.trim()}”</button></li>{/if}
    </ul>
  {/if}
</div>

<style>
  .ed { position: relative; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); }
  .ed:focus-within { border-color: var(--sage); }
  .ed-barra { display: flex; flex-wrap: wrap; gap: 2px; padding: 3px 4px; border-bottom: 1px solid var(--borda); }
  .ed-corpo { min-height: 96px; padding: 8px 12px; line-height: 1.55; font-size: 14px; white-space: pre-wrap; overflow-wrap: anywhere; outline: none; }
  .ed-corpo.lendo { cursor: text; }
  .ed-corpo :global(p), .ed-corpo :global(ul), .ed-corpo :global(ol) { margin: 0 0 4px; }
  .ed-corpo :global(ul), .ed-corpo :global(ol) { padding-left: 22px; }
  .ed-corpo :global(h3), .ed-corpo :global(h4) { margin: 8px 0 4px; font-family: var(--serif); font-weight: 500; }
  .ed-corpo :global(h3) { font-size: 19px; }
  .ed-corpo :global(h4) { font-size: 16px; }
  .ed-corpo :global(.mu-mencao) { color: var(--sage); font-weight: 600; }
  .b { font-weight: 700; }
  .i { font-style: italic; }
  .mu-link { display: inline; padding: 0; border: 0; background: none; color: var(--sage); font: inherit; font-weight: 600; text-decoration: underline; text-underline-offset: 2px; cursor: pointer; white-space: pre-wrap; }
  .mu-link.i { font-style: italic; }
  .ed-menu { position: absolute; z-index: 30; width: 240px; margin: 0; padding: 4px; list-style: none; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--menu); box-shadow: var(--elev-2), 0 8px 24px rgba(0, 0, 0, 0.3); }
  .ed-menu button { width: 100%; padding: 6px 8px; border: 0; border-radius: var(--raio-xs); background: none; color: var(--texto); font: inherit; font-size: 13px; text-align: left; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ed-menu button:hover, .ed-menu button.sel { background: var(--menu-hover); }
  .ed-menu .criar { font-weight: 600; }
</style>
