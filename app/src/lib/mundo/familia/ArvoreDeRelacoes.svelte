<script lang="ts" module>
  import type { ArvoreSalva } from '../modelo';
  export interface VistaRelacoes extends Omit<ArvoreSalva, 'id' | 'nome'> {
    /** qual das guardadas está aberta */
    salva: string | null;
    camera: { x: number; y: number; k: number } | null;
    sel: string | null;
  }
</script>

<script lang="ts">
  // A árvore de relações: uma entrada no centro e, em volta, tudo o que se liga a ela (gente, lugares, facções, eventos...).
  // Acrescentar e tirar aqui muda as relações da Biblioteca. O jeito de mostrar pode ser guardado com um nome.
  import { onMount, tick, untrack, type Snippet } from 'svelte';
  import { Bookmark, Crosshair, Library, ListFilter, Lock, LockOpen, Maximize, Minus, Plus, Trash2, Undo2, X } from 'lucide-svelte';
  import { urlBiblioteca } from '../../arquivos';
  import BuscarDaBiblioteca from '../BuscarDaBiblioteca.svelte';
  import { nomeDaImagem, type Achado } from '../coisas';
  import EscolherRelacao from '../EscolherRelacao.svelte';
  import Escolher from '../Escolher.svelte';
  import IconeTipo from '../IconeTipo.svelte';
  import { LIMITES_RELACOES, agoraIso, novaEntrada, tipoPorId, tiposDoMundo, type Entrada } from '../modelo';
  import type { Oficina } from '../oficina.svelte';
  import { desligar, ligarEntradas, visualDaRelacao, type Ponta } from '../relacoes';
  import { novoId } from '../../diario/modelo';
  import FotoDoEvento from '../tempo/FotoDoEvento.svelte';
  import { CARTAO_REL, caminhoDaLinha, chaveDaRelacao, montarArvore, type LinhaDaArvore } from './arvoreDeRelacoes';
  import SuasRelacoes from './SuasRelacoes.svelte';

  let { oficina, vistas, onabrirentrada, onaviso }: {
    oficina: Oficina;
    vistas: Snippet;
    onabrirentrada: (id: string) => void;
    onaviso: (texto: string, desfaz?: boolean) => void;
  } = $props();

  const VAZIA: VistaRelacoes = { salva: null, raiz: '', passos: 2, fora: [], abertos: [], fechados: [], lugares: {}, camera: null, sel: null };
  let v = $state.raw<VistaRelacoes>(untrack(() => (oficina.vistaRelacoes as VistaRelacoes | null) ?? VAZIA));
  const meus = $derived(oficina.meta.relacoes ?? []);
  const guardadas = $derived(oficina.meta.arvores ?? []);
  const salva = $derived(guardadas.find((a) => a.id === v.salva) ?? null);
  const viva = (id: string | null) => { const e = id ? oficina.entradas.get(id) : undefined; return e && !e.apagadaEm ? e : null; };
  const raiz = $derived(viva(v.raiz));
  const sel = $derived(viva(v.sel));
  const tipoNome = (t: string) => tipoPorId(oficina.meta, t).nome;

  /** `jeito`: muda o que fica guardado na árvore com nome (a câmera e o escolhido, não) */
  function mudar(parte: Partial<VistaRelacoes>, jeito = true) {
    v = { ...v, ...parte };
    oficina.vistaRelacoes = v;
    if (jeito && salva) {
      const { salva: _, camera: __, sel: ___, ...como } = v;
      oficina.mudarMeta({ arvores: guardadas.map((a) => (a.id === salva.id ? { ...a, ...como } : a)) }, `arvore:${salva.id}`);
    }
  }
  const arvore = $derived(raiz ? montarArvore(oficina.relacoes, v) : { nos: new Map(), linhas: [] } as ReturnType<typeof montarArvore>);

  // ---------- o que as linhas mostram ----------
  const TRACO = { cheia: '', tracejada: '9 6', pontilhada: '2 6' };
  function desenho(l: LinhaDaArvore) {
    const [a, b] = [arvore.nos.get(l.a)!, arvore.nos.get(l.b)!];
    const c = caminhoDaLinha(a, b, l.galho);
    const p = l.pontas[0];
    const vis = visualDaRelacao(p.rel.tipo, meus);
    const nomes = [...new Set(l.pontas.map((x) => x.rotulo))];
    const igual = oficina.relacoes.get(l.b)?.find((x) => x.rel === p.rel)?.rotulo === p.rotulo;
    // a seta diz de que lado se lê: "A <relação> → B"
    const seta = igual ? ['', ''] : b.x >= a.x ? ['', ' →'] : ['← ', ''];
    return { ...c, ...vis, secreto: l.pontas.some((x) => x.rel.mestre), nome: `${seta[0]}${nomes[0]}${nomes.length > 1 ? ` +${nomes.length - 1}` : ''}${seta[1]}`, titulo: nomes.map((n) => `${oficina.entradas.get(l.a)?.nome} ${n} ${oficina.entradas.get(l.b)?.nome}`).join('\n') };
  }
  const linhas = $derived(arvore.linhas.map((l) => ({ l, ...desenho(l) })));
  /** os tipos em uso no mundo inteiro, para ligar e desligar */
  const tipos = $derived.by(() => {
    const m = new Map<string, { nome: string; cor: string; quantas: number }>();
    for (const e of oficina.vivas) {
      for (const p of oficina.relacoes.get(e.id) ?? []) {
        if (p.invertida) continue;
        const k = chaveDaRelacao(p.rel);
        const ja = m.get(k);
        if (ja) ja.quantas++;
        else m.set(k, { nome: p.rotulo, cor: visualDaRelacao(p.rel.tipo, meus).cor, quantas: 1 });
      }
    }
    return [...m].map(([id, x]) => ({ id, ...x })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
  });
  let filtros = $state(false);

  // ---------- a câmera ----------
  let caixa: HTMLDivElement;
  let largura = $state(0);
  let altura = $state(0);
  const cam = $derived(v.camera ?? { x: 0, y: 0, k: 1 });
  export function enquadrar() {
    const l = [...arvore.nos.values()];
    if (!l.length || !largura) return;
    const [x0, x1] = [Math.min(...l.map((n) => n.x)) - CARTAO_REL.w / 2, Math.max(...l.map((n) => n.x)) + CARTAO_REL.w / 2];
    const [y0, y1] = [Math.min(...l.map((n) => n.y)) - CARTAO_REL.h / 2, Math.max(...l.map((n) => n.y)) + CARTAO_REL.h / 2];
    mudar({ camera: { x: (x0 + x1) / 2, y: (y0 + y1) / 2, k: Math.max(0.15, Math.min(1, (largura - 70) / (x1 - x0), (altura - 70) / (y1 - y0))) } }, false);
  }
  function aproximar(fator: number, tx = largura / 2, ty = altura / 2) {
    const k = Math.max(0.15, Math.min(2, cam.k * fator));
    const [ax, ay] = [(tx - largura / 2) / cam.k + cam.x, (ty - altura / 2) / cam.k + cam.y];
    mudar({ camera: { x: ax - (tx - largura / 2) / k, y: ay - (ty - altura / 2) / k, k } }, false);
  }
  const reenquadrar = () => void tick().then(enquadrar);
  let medido = false;
  $effect(() => {
    if (!largura || !altura || medido) return;
    medido = true;
    untrack(() => { if (!v.camera) enquadrar(); });
  });
  onMount(() => {
    const roda = (ev: WheelEvent) => {
      ev.preventDefault();
      const r = caixa.getBoundingClientRect();
      aproximar(Math.exp(-ev.deltaY * (ev.deltaMode === 1 ? 40 : 1) * 0.0016), ev.clientX - r.left, ev.clientY - r.top);
    };
    caixa.addEventListener('wheel', roda, { passive: false });
    return () => { caixa.removeEventListener('wheel', roda); parar?.(); };
  });

  // ---------- arrastar: o fundo anda, o cartão sai do lugar (com os galhos dele) ----------
  let parar: (() => void) | null = null;
  let andando = $state(false);
  function pegar(ev: PointerEvent, id: string | null) {
    if (ev.button !== 0) return;
    ev.stopPropagation();
    parar?.();
    const [x0, y0] = [ev.clientX, ev.clientY];
    const [c0, l0] = [cam, v.lugares];
    const meu = (id && l0[id]) || [0, 0];
    let andou = false;
    const mexe = (e: PointerEvent) => {
      const [dx, dy] = [(e.clientX - x0) / c0.k, (e.clientY - y0) / c0.k];
      if (!andou && Math.hypot(e.clientX - x0, e.clientY - y0) < 5) return;
      andou = andando = true;
      if (!id || id === v.raiz) mudar({ camera: { ...c0, x: c0.x - dx, y: c0.y - dy } }, false);
      else v = { ...v, lugares: { ...l0, [id]: [Math.round(meu[0] + dx), Math.round(meu[1] + dy)] } };
    };
    const fim = (vale: boolean) => {
      removeEventListener('pointermove', mexe);
      removeEventListener('pointerup', solta);
      removeEventListener('pointercancel', cancela);
      parar = null;
      andando = false;
      if (!vale) return void (id && (v = { ...v, lugares: l0 }));
      if (andou) { if (id && id !== v.raiz) mudar({}); }
      else selecionar(id);
    };
    const solta = () => fim(true), cancela = () => fim(false);
    parar = cancela;
    addEventListener('pointermove', mexe);
    addEventListener('pointerup', solta);
    addEventListener('pointercancel', cancela);
  }
  function selecionar(id: string | null) {
    if (id !== v.sel) add = null;
    mudar({ sel: id }, false);
  }
  function abrirOuFechar(id: string) {
    const n = arvore.nos.get(id)!;
    const sem = (l: string[]) => l.filter((x) => x !== id);
    mudar(n.aberto ? { fechados: [...sem(v.fechados), id], abertos: sem(v.abertos) } : { abertos: [...sem(v.abertos), id], fechados: sem(v.fechados) });
  }
  function teclas(ev: KeyboardEvent) {
    if (ev.ctrlKey || ev.metaKey || ev.altKey || (ev.target as Element).closest('input, select, textarea')) return;
    const passo = 80 / cam.k;
    const d = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo] }[ev.key];
    if (ev.key === 'Escape' && (parar || add)) { if (parar) parar(); else add = null; }
    else if (d) mudar({ camera: { ...cam, x: cam.x + d[0], y: cam.y + d[1] } }, false);
    else if (ev.key === '+' || ev.key === '=') aproximar(1.3);
    else if (ev.key === '-') aproximar(1 / 1.3);
    else if (ev.key === 'Home' || ev.key === '0') enquadrar();
    else return;
    ev.preventDefault();
    ev.stopPropagation();
  }

  // ---------- o centro e as árvores guardadas ----------
  function centro(id: string) {
    // outro centro é outra árvore: a guardada fica como estava
    v = { ...VAZIA, passos: v.passos, fora: v.fora, raiz: id, sel: id };
    oficina.vistaRelacoes = v;
    add = null;
    reenquadrar();
  }
  function abrirSalva(id: string) {
    const a = guardadas.find((x) => x.id === id);
    if (!a) return;
    const { id: _, nome: __, ...como } = a;
    v = { ...VAZIA, ...como, salva: id };
    oficina.vistaRelacoes = v;
    add = null;
    reenquadrar();
  }
  let nomeando = $state<string | null>(null);
  function guardarArvore(ev: Event) {
    ev.preventDefault();
    const nome = nomeando?.trim();
    if (!nome || !raiz) return;
    const { salva: _, camera: __, sel: ___, ...como } = v;
    const a: ArvoreSalva = { ...como, id: novoId(), nome };
    oficina.mudarMeta({ arvores: [...guardadas, a] });
    v = { ...v, salva: a.id };
    oficina.vistaRelacoes = v;
    nomeando = null;
    onaviso(`Árvore “${nome}” guardada. O que você mudar nela fica gravado.`, false);
  }
  function excluirArvore() {
    if (!salva) return;
    const nome = salva.nome;
    oficina.mudarMeta({ arvores: guardadas.filter((a) => a.id !== salva.id) });
    mudar({ salva: null }, false);
    onaviso(`Árvore “${nome}” tirada da lista. As relações continuam.`);
  }

  // ---------- acrescentar ----------
  let add = $state<{ de: string; cria: string; secreto: boolean; erro: string } | null>(null);
  let escolher = $state<ReturnType<typeof EscolherRelacao>>();
  let escolha = $state('');
  let pronto = $state(false);
  let buscando = $state<'centro' | 'ligar' | null>(null);
  function iniciar(de: string) {
    mudar({ sel: de }, false);
    add = { de, cria: 'personagem', secreto: false, erro: '' };
    escolha = '';
  }
  /** Liga um ou vários de uma vez, num passo de desfazer; `novas` são as criadas agora. */
  function ligar(ids: string[], novas: Entrada[] = []) {
    const a = add;
    const p = a && escolher?.pedido();
    if (!a || !p) return;
    const mapa = new Map(oficina.entradas);
    const mudam = new Map<string, Entrada>();
    const por = (e: Entrada) => { mapa.set(e.id, e); mudam.set(e.id, e); };
    novas.forEach(por);
    let ligou = 0;
    for (const id of ids) {
      const l = ligarEntradas(mapa, a.de, id, { ...p, ...(a.secreto ? { mestre: true } : {}) });
      if (l.length) ligou++;
      l.forEach(por);
    }
    if (!ligou) return void (a.erro = 'Já estavam ligados assim.');
    // quem estava fechado abre, e o tipo desligado volta, para o novo aparecer
    const tipo = mapa.get(a.de)!.relacoes.concat(ids.flatMap((id) => mapa.get(id)!.relacoes)).find((r) => r.tipo === p.tipo && (r.para === a.de || ids.includes(r.para)));
    oficina.fazer({ entradas: [...mudam.values()] });
    mudar({ abertos: [...new Set([...v.abertos, a.de])], fechados: v.fechados.filter((x) => x !== a.de), fora: tipo ? v.fora.filter((t) => t !== chaveDaRelacao(tipo)) : v.fora });
    add = null;
  }
  const criar = (nome: string) => {
    const e = novaEntrada(nome, add!.cria, oficina.entradas.get(add!.de)?.pasta ?? null);
    ligar([e.id], [e]);
  };
  function achou(l: Achado[]) {
    const para = buscando;
    buscando = null;
    const novas: Entrada[] = [];
    const ids = l.flatMap((c) => {
      if (c.tipo === 'entrada') return [c.id];
      if (c.tipo !== 'imagem') return [];
      const e = { ...novaEntrada(nomeDaImagem(c.caminho), para === 'ligar' ? add!.cria : 'personagem'), imagem: c.caminho };
      novas.push(e);
      return [e.id];
    });
    if (!ids.length) return;
    if (para === 'ligar') return ligar(ids, novas);
    if (novas.length) oficina.fazer({ entradas: novas });
    centro(ids[0]);
  }

  // ---------- o painel de quem está escolhido ----------
  const laços = $derived(sel ? [...(oficina.relacoes.get(sel.id) ?? [])].sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt') || a.outro.nome.localeCompare(b.outro.nome, 'pt')) : []);
  function segredo(p: Ponta) {
    oficina.mudarEntrada(p.dono.id, { relacoes: p.dono.relacoes.map((r) => (r.id === p.rel.id ? { ...r, mestre: p.rel.mestre ? undefined : (true as const) } : r)) });
  }
  const focar = (el: HTMLInputElement) => el.focus();
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="arv-rel" onkeydown={teclas}>
  <div class="topo-rel">
    {@render vistas()}
    <Escolher entradas={oficina.vivas} rotulo="Quem fica no centro" dica={raiz ? `No centro: ${raiz.nome}` : 'Quem fica no centro?'} {tipoNome} onescolher={centro} />
    <button type="button" class="mu-b ico" aria-label="Buscar da biblioteca" title="Buscar da biblioteca quem fica no centro" onclick={() => (buscando = 'centro')}><Library size={15} /></button>
    {#if guardadas.length}
      <select aria-label="Árvores guardadas" value={salva?.id ?? ''} onchange={(e) => abrirSalva(e.currentTarget.value)}>
        <option value="" disabled>Árvores guardadas…</option>
        {#each guardadas as a (a.id)}<option value={a.id} disabled={!viva(a.raiz)}>{a.nome}{viva(a.raiz) ? '' : ' (centro na lixeira)'}</option>{/each}
      </select>
    {/if}
    {#if raiz}
      <select aria-label="Até onde vai" value={String(v.passos)} onchange={(e) => { mudar({ passos: Number(e.currentTarget.value), abertos: [], fechados: [] }); reenquadrar(); }}>
        {#each [1, 2, 3, 4] as n (n)}<option value={String(n)}>{n} {n === 1 ? 'passo' : 'passos'}</option>{/each}
      </select>
      <div class="filtro">
        <button type="button" class="mu-b" aria-expanded={filtros} onclick={() => (filtros = !filtros)}><ListFilter size={14} /> Relações{v.fora.length ? ` (${tipos.length - tipos.filter((t) => v.fora.includes(t.id)).length}/${tipos.length})` : ''}</button>
        {#if filtros}
          <div class="menu" role="group" aria-label="Relações que aparecem">
            <span class="todos"><button type="button" class="mu-b mini" onclick={() => mudar({ fora: [] })}>Todas</button><button type="button" class="mu-b mini" onclick={() => mudar({ fora: tipos.map((t) => t.id) })}>Nenhuma</button></span>
            {#each tipos as t (t.id)}
              <label><input type="checkbox" checked={!v.fora.includes(t.id)} onchange={(e) => mudar({ fora: e.currentTarget.checked ? v.fora.filter((x) => x !== t.id) : [...v.fora, t.id] })} /><i style:background={t.cor}></i>{t.nome}<small>{t.quantas}</small></label>
            {/each}
          </div>
        {/if}
      </div>
      <button type="button" class="mu-b ico" aria-label="Afastar" title="Afastar (-)" onclick={() => aproximar(1 / 1.4)}><Minus size={15} /></button>
      <button type="button" class="mu-b ico" aria-label="Aproximar" title="Aproximar (+)" onclick={() => aproximar(1.4)}><Plus size={15} /></button>
      <button type="button" class="mu-b ico" aria-label="Enquadrar tudo" title="Enquadrar tudo (Home)" onclick={enquadrar}><Maximize size={14} /></button>
      {#if Object.keys(v.lugares).length}<button type="button" class="mu-b ico" aria-label="Arrumar" title="Arrumar: cada cartão volta ao seu lugar" onclick={() => { mudar({ lugares: {} }); reenquadrar(); }}><Undo2 size={14} /></button>{/if}
      <span class="folga"></span>
      {#if nomeando !== null}
        <form class="nomear" onsubmit={guardarArvore}>
          <input type="text" maxlength={LIMITES_RELACOES.nome} aria-label="Nome da árvore" placeholder="Nome da árvore" use:focar bind:value={nomeando} onkeydown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); nomeando = null; } }} />
          <button type="submit" class="mu-b pri" disabled={!nomeando.trim()}>Guardar</button>
        </form>
      {:else if salva}
        <button type="button" class="mu-b" title="Tira da lista; as relações continuam" onclick={excluirArvore}><Trash2 size={14} /> Excluir árvore</button>
      {:else if guardadas.length < LIMITES_RELACOES.arvores}
        <button type="button" class="mu-b" title="Guarda o centro, os passos, os filtros e os lugares" onclick={() => (nomeando = `Relações de ${raiz.nome}`.slice(0, LIMITES_RELACOES.nome))}><Bookmark size={14} /> Guardar árvore</button>
      {/if}
    {/if}
  </div>

  <div class="meio">
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
    <div class="caixa" class:andando bind:this={caixa} bind:clientWidth={largura} bind:clientHeight={altura} tabindex="0" role="application" aria-label="Árvore de relações. Setas andam, mais e menos aproximam, Home enquadra tudo." onpointerdown={(ev) => pegar(ev, null)}>
      <div class="mundo" style:transform={`translate(${largura / 2}px, ${altura / 2}px) scale(${cam.k}) translate(${-cam.x}px, ${-cam.y}px)`}>
        <svg aria-hidden="true">
          {#each linhas as l (`${l.l.a}|${l.l.b}`)}
            <path d={l.d} stroke={l.cor} stroke-dasharray={TRACO[l.traco]} class:fina={!l.l.galho} class:apagada={!l.l.galho && v.sel !== l.l.a && v.sel !== l.l.b} />
          {/each}
        </svg>
        {#each linhas as l (`${l.l.a}|${l.l.b}`)}
          {#if l.l.galho || v.sel === l.l.a || v.sel === l.l.b}<span class="rotulo" class:secreto={l.secreto} class:dir={l.lado === 1} class:esq={l.lado === -1} title={l.titulo} style:left={`${l.x}px`} style:top={`${l.y}px`} style:color={l.cor}>{#if l.secreto}<Lock size={9} aria-label="(só do mestre)" /> {/if}{l.nome}</span>{/if}
        {/each}
        {#each arvore.nos.values() as n (n.id)}
          {@const e = oficina.entradas.get(n.id)!}
          {@const img = e.imagem ? urlBiblioteca(e.imagem) : ''}
          <div class="no" class:sel={n.id === v.sel} class:raiz={n.id === v.raiz} class:secreto={e.soMestre} style:left={`${n.x}px`} style:top={`${n.y}px`} data-no={e.nome}>
            <button type="button" class="corpo" title={e.nome} onpointerdown={(ev) => pegar(ev, n.id)} ondblclick={() => onabrirentrada(n.id)} onclick={(ev) => { if (!ev.detail) selecionar(n.id); }}>
              {#if img}<img src={img} alt="" draggable="false" loading="lazy" decoding="async" />{:else}<span class="icone"><IconeTipo tipo={e.tipo} tamanho={20} /></span>{/if}
              <span class="nome"><strong>{e.nome}</strong><small>{tipoNome(e.tipo)}</small></span>
            </button>
            <button type="button" class="mais" aria-label={`Acrescentar relação a ${e.nome}`} title="Acrescentar uma relação" onclick={() => iniciar(n.id)}><Plus size={12} /></button>
            {#if n.escondidos || n.filhos.length}<button type="button" class="abre" class:esq={n.x < 0} aria-expanded={n.aberto} aria-label={n.aberto ? `Fechar os galhos de ${e.nome}` : `Abrir os galhos de ${e.nome}`} onclick={() => abrirOuFechar(n.id)}>{n.escondidos ? `+${n.escondidos}` : '–'}</button>{/if}
          </div>
        {/each}
      </div>
      {#if !raiz}
        <div class="vazio">
          <p>{oficina.vivas.length ? 'Escolha quem fica no centro. A árvore mostra tudo o que se liga a essa pessoa, lugar ou facção.' : 'Ainda não há nada na biblioteca para pôr no centro.'}</p>
          <button type="button" class="mu-b pri" onclick={() => (buscando = 'centro')}><Library size={14} /> Buscar da biblioteca</button>
        </div>
      {/if}
    </div>

    <aside aria-label="Relações">
      {#if add}
        <div class="bloco" role="group" aria-label={`Nova relação de ${oficina.entradas.get(add.de)?.nome}`}>
          <h3>{oficina.entradas.get(add.de)?.nome}</h3>
          <EscolherRelacao bind:this={escolher} {meus} onguardar={(r) => oficina.guardarRelacao(r)} foco bind:escolha bind:pronto />
          <label class="marca"><input type="checkbox" bind:checked={add.secreto} /> Só o mestre sabe</label>
          {#if pronto}
            <Escolher entradas={oficina.vivas} fora={new Set([add.de])} rotulo="Quem" dica="Quem? (digite um nome)" {tipoNome} onescolher={(id) => ligar([id])} oncriar={criar} />
            <label class="campo"><span class="mu-rotulo">Se for novo, criar como</span><select aria-label="Criar como" bind:value={add.cria}>{#each tiposDoMundo(oficina.meta) as t (t.id)}<option value={t.id}>{t.nome}</option>{/each}</select></label>
            <button type="button" class="mu-b mini" onclick={() => (buscando = 'ligar')}><Library size={12} /> Buscar da biblioteca</button>
          {/if}
          {#if add.erro}<p class="falha" role="alert">{add.erro}</p>{/if}
          <div class="botoes"><button type="button" class="mu-b mini" onclick={() => (add = null)}>Cancelar</button></div>
        </div>
      {:else if sel}
        <div class="bloco" class:secreto={sel.soMestre} role="group" aria-label={`Escolhido: ${sel.nome}`}>
          <div class="titulo"><h3>{#if sel.soMestre}<Lock size={13} aria-label="(secreto)" /> {/if}{sel.nome}</h3><button type="button" class="mu-b ico mini solto" aria-label="Fechar o painel" onclick={() => selecionar(null)}><X size={13} /></button></div>
          <FotoDoEvento titulo={`Imagem de ${sel.nome}`} imagem={sel.imagem} onmudar={(imagem) => oficina.mudarEntrada(sel.id, { imagem })} />
          <div class="botoes">
            <button type="button" class="mu-b mini pri" onclick={() => iniciar(sel.id)}><Plus size={12} /> Relação</button>
            <button type="button" class="mu-b mini" onclick={() => onabrirentrada(sel.id)}>Abrir a entrada</button>
            {#if sel.id !== v.raiz}<button type="button" class="mu-b mini" onclick={() => centro(sel.id)}><Crosshair size={12} /> Pôr no centro</button>{/if}
          </div>
        </div>
        {#if laços.length}
          <section aria-label="Relações do escolhido">
            <h4>Relações</h4>
            <ul>
              {#each laços as p (p.rel.id + p.dono.id)}
                <li class:secreto={p.rel.mestre}>
                  <span class="qual"><small style:color={visualDaRelacao(p.rel.tipo, meus).cor}>{p.rotulo}</small><button type="button" class="outro" onclick={() => selecionar(p.outro.id)}>{p.outro.nome}</button></span>
                  <button type="button" class="mu-b ico mini solto" aria-pressed={!!p.rel.mestre} aria-label={`Só o mestre sabe: ${p.rotulo} ${p.outro.nome}`} title={p.rel.mestre ? 'Só o mestre sabe (clique para mostrar)' : 'Marcar como segredo do mestre'} onclick={() => segredo(p)}>{#if p.rel.mestre}<Lock size={12} />{:else}<LockOpen size={12} />{/if}</button>
                  <button type="button" class="mu-b ico mini solto" aria-label={`Desfazer a ligação: ${p.rotulo} ${p.outro.nome}`} title="Tirar a ligação" onclick={() => oficina.fazer({ entradas: desligar(oficina.entradas, p.dono.id, p.rel.id) })}><X size={12} /></button>
                </li>
              {/each}
            </ul>
          </section>
        {/if}
      {/if}
      <SuasRelacoes {oficina} />
      {#if raiz && !sel && !add}<p class="mu-rotulo">Clique num cartão para ver as relações. O + liga mais alguém. Arraste para arrumar; o número abre o que está escondido.</p>{/if}
    </aside>
  </div>
</div>
{#if buscando}<BuscarDaBiblioteca {oficina} aceita={['entrada']} varios={buscando === 'ligar'} titulo="Buscar da biblioteca" confirmar={buscando === 'ligar' ? 'Ligar' : 'Pôr no centro'} fora={new Set(add ? [`entrada:${add.de}`] : [])} onescolher={achou} onfechar={() => (buscando = null)} />{/if}

<style>
  .arv-rel { display: flex; flex-direction: column; height: 100%; min-height: 0; }
  .topo-rel { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 7px 10px; border-bottom: 1px solid var(--borda); }
  .topo-rel > :global(.esc) { flex: 0 1 190px; }
  .topo-rel > select { max-width: 170px; }
  .folga { flex: 1; }
  .nomear { display: flex; gap: 6px; }
  .filtro { position: relative; }
  .menu { position: absolute; z-index: 30; left: 0; top: calc(100% + 4px); display: flex; flex-direction: column; gap: 4px; width: 270px; max-height: 340px; overflow-y: auto; padding: 8px 10px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--menu); box-shadow: var(--elev-2); }
  .menu label { display: flex; align-items: center; gap: 7px; font-size: 13px; }
  .menu i { flex: none; width: 10px; height: 10px; border-radius: 50%; }
  .menu small { margin-left: auto; color: var(--muted); }
  .todos { display: flex; gap: 6px; }
  .meio { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) 264px; }
  .caixa { position: relative; min-width: 0; min-height: 0; overflow: hidden; touch-action: none; user-select: none; cursor: grab; outline: none; background: radial-gradient(ellipse at 50% 50%, color-mix(in srgb, var(--sage) 6%, var(--campo)), var(--campo) 70%); }
  .caixa.andando { cursor: grabbing; }
  .caixa:focus-visible { box-shadow: inset 0 0 0 2px var(--sage); }
  .mundo { position: absolute; left: 0; top: 0; width: 0; height: 0; transform-origin: 0 0; }
  svg { position: absolute; left: 0; top: 0; width: 1px; height: 1px; overflow: visible; pointer-events: none; }
  path { fill: none; stroke-width: 2.4; stroke-linecap: round; opacity: 0.85; }
  path.fina { stroke-width: 1.5; }
  path.apagada { opacity: 0.28; }
  .rotulo { position: absolute; max-width: 172px; transform: translate(-50%, -50%); padding: 1px 7px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; border-radius: 9px; background: var(--campo); font-size: 11.5px; font-weight: 600; line-height: 16px; }
  .rotulo.dir { transform: translate(-100%, -50%); }
  .rotulo.esq { transform: translate(0, -50%); }
  .rotulo.secreto { outline: 1px dashed var(--aviso); }
  .rotulo :global(svg) { position: static; width: 9px; height: 9px; overflow: visible; }
  .no { position: absolute; width: 186px; height: 58px; margin: -29px 0 0 -93px; }
  .corpo { box-sizing: border-box; width: 100%; height: 100%; display: flex; align-items: center; gap: 9px; padding: 0 24px 0 7px; border: 1px solid var(--borda-forte); border-radius: var(--raio); background: var(--superf); color: var(--texto); box-shadow: var(--elev-1); font: inherit; text-align: left; cursor: pointer; touch-action: none; }
  .corpo:hover { border-color: var(--sage); }
  .raiz .corpo { border-width: 2px; border-color: var(--sage); }
  .sel .corpo { border-color: var(--sage); box-shadow: 0 0 0 2px var(--sage), var(--elev-2); }
  .secreto .corpo { border: 1px dashed var(--aviso); }
  .corpo img, .icone { flex: none; width: 42px; height: 42px; border-radius: 50%; }
  .corpo img { object-fit: cover; object-position: 50% 10%; }
  .icone { display: grid; place-items: center; background: var(--painel); }
  .icone :global(svg) { position: static; width: 20px; height: 20px; }
  .nome { min-width: 0; display: flex; flex-direction: column; }
  .nome strong { display: -webkit-box; line-clamp: 2; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 13px; line-height: 1.2; overflow-wrap: anywhere; }
  .nome small { font-size: 11px; color: var(--muted); }
  .mais { position: absolute; right: 5px; top: 5px; display: grid; place-items: center; width: 20px; height: 20px; padding: 0; border: 1px solid var(--borda); border-radius: 50%; background: var(--painel); color: var(--texto); cursor: pointer; }
  .mais:hover { border-color: var(--sage); color: var(--sage); }
  .mais :global(svg), .no :global(.mais svg) { position: static; width: 12px; height: 12px; }
  .abre { position: absolute; right: -13px; top: 50%; min-width: 24px; height: 20px; margin-top: -10px; padding: 0 5px; border: 1px solid var(--borda-forte); border-radius: 10px; background: var(--painel); color: var(--texto); font: inherit; font-size: 11px; font-weight: 600; line-height: 1; cursor: pointer; }
  .abre.esq { right: auto; left: -13px; }
  .abre:hover { border-color: var(--sage); }
  .vazio { position: absolute; left: 50%; top: 46%; transform: translate(-50%, -50%); display: flex; flex-direction: column; align-items: center; gap: 10px; width: min(360px, 90%); padding: 16px 20px; text-align: center; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel); }
  .vazio :global(svg) { position: static; width: 14px; height: 14px; }
  p { margin: 0; }
  aside { display: flex; flex-direction: column; gap: 14px; min-height: 0; overflow-y: auto; padding: 10px; border-left: 1px solid var(--borda); background: var(--painel); }
  .bloco { display: flex; flex-direction: column; gap: 7px; padding: 10px; border: 1px solid var(--borda); border-radius: var(--raio); }
  .bloco.secreto { border: 1px dashed var(--aviso); background: color-mix(in srgb, var(--aviso) 9%, transparent); }
  .bloco > :global(select), .bloco > :global(input[type='text']) { width: 100%; }
  .bloco > :global(.esc) { flex: none; }
  h3 { margin: 0; font-family: var(--serif); font-weight: 500; font-size: 15px; overflow-wrap: anywhere; }
  h4 { margin: 0; font-family: var(--serif); font-weight: 500; font-size: 13.5px; }
  .titulo { display: flex; align-items: center; gap: 6px; }
  .titulo h3 { flex: 1; min-width: 0; }
  .botoes { display: flex; flex-wrap: wrap; gap: 6px; }
  .marca { display: flex; align-items: center; gap: 6px; font-size: 12.5px; }
  .campo { display: flex; flex-direction: column; gap: 2px; }
  .campo select { width: 100%; }
  .falha { font-size: 12.5px; color: var(--erro); }
  section { display: flex; flex-direction: column; gap: 6px; }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 3px; }
  li { display: flex; align-items: center; gap: 4px; padding: 2px 4px; border: 1px solid transparent; border-radius: var(--raio-p); }
  li.secreto { border: 1px dashed var(--aviso); }
  .qual { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .qual small { font-size: 11.5px; }
  .outro { padding: 0; border: 0; background: none; color: var(--texto); font: inherit; font-size: 13px; font-weight: 600; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
  .outro:hover { color: var(--sage); }
</style>
