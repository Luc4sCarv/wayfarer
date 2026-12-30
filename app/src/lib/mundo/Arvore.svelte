<script lang="ts">
  // As pastas e entradas da Biblioteca, em árvore. Arrasta-se com o ponteiro (o arrastar do HTML não funciona na
  // janela do app no Windows, que o reserva para arquivos de fora).
  import { ChevronDown, ChevronRight, Folder, FolderOpen, FolderPlus, Lock, Pencil, Plus, Search, Trash2 } from 'lucide-svelte';
  import { tick } from 'svelte';
  import { paraBusca } from '../diario/modelo';
  import { PASTAS_PRONTAS, coisasDe, type Coisa } from './coisas';
  import IconeTipo from './IconeTipo.svelte';
  import { ICONES_DE_COISA } from './iconesDeCoisa';
  import { dentroDe, excluirPasta, filhasDe, moverEntrada, moverPasta, pastaVisivel } from './historico';
  import { agoraIso, novaEntrada, novoId, tipoPorId, tiposDoMundo, type Entrada, type Pasta } from './modelo';
  import type { Oficina } from './oficina.svelte';

  let { oficina, atual, pasta = null, onpasta, onabrircoisa, onabrir, onaviso }: {
    oficina: Oficina;
    /** a pasta pronta mostrada ao lado */
    pasta?: string | null;
    onpasta: (p: string) => void;
    onabrircoisa: (c: Coisa) => void;
    atual: string | null;
    onabrir: (id: string | null) => void;
    onaviso: (texto: string) => void;
  } = $props();

  let filtro = $state('');
  let porTipo = $state('');
  let fechadas = $state.raw<ReadonlySet<string>>(new Set<string>());
  /** pastas prontas com a lista aberta */
  let prontasAbertas = $state.raw<ReadonlySet<string>>(new Set<string>());
  function clicarPronta(t: string) {
    const s = new Set(prontasAbertas);
    // o primeiro clique mostra; de novo na mesma pasta, fecha
    if (pasta === t && s.has(t)) s.delete(t);
    else s.add(t);
    prontasAbertas = s;
    onpasta(t);
  }
  /** pasta onde o "Nova entrada" de baixo cria */
  let pastaAtual = $state<string | null>(null);

  const porPasta = $derived.by(() => {
    const g = new Map<string | null, Entrada[]>();
    for (const e of oficina.vivas) {
      const p = pastaVisivel(oficina.meta.pastas, e.pasta);
      const l = g.get(p);
      if (l) l.push(e);
      else g.set(p, [e]);
    }
    return g;
  });
  const filtrando = $derived(!!filtro.trim() || !!porTipo);
  const achadas = $derived.by(() => {
    const t = paraBusca(filtro);
    return filtrando ? oficina.vivas.filter((e) => (!porTipo || e.tipo === porTipo) && (!t || [e.nome, ...e.apelidos, ...e.etiquetas].some((n) => paraBusca(n).includes(t)))) : [];
  });

  const coisasAchadas = $derived.by(() => {
    const t = paraBusca(filtro);
    return t && !porTipo ? PASTAS_PRONTAS.flatMap((p) => coisasDe(oficina, p.tipo)).filter((c) => paraBusca(c.nome).includes(t)) : [];
  });

  type Linha = { tipo: 'pasta'; p: Pasta; nivel: number; aberta: boolean } | { tipo: 'entrada'; e: Entrada; nivel: number };
  const linhas = $derived.by((): Linha[] => {
    if (filtrando) return achadas.map((e) => ({ tipo: 'entrada', e, nivel: 0 }));
    const r: Linha[] = [];
    const andar = (pai: string | null, nivel: number) => {
      for (const p of filhasDe(oficina.meta.pastas, pai)) {
        const aberta = !fechadas.has(p.id);
        r.push({ tipo: 'pasta', p, nivel, aberta });
        if (aberta && nivel < 12) andar(p.id, nivel + 1);
      }
      for (const e of porPasta.get(pai) ?? []) r.push({ tipo: 'entrada', e, nivel });
    };
    andar(null, 0);
    return r;
  });

  function alternar(id: string, abrir?: boolean) {
    const s = new Set(fechadas);
    if (abrir ?? s.has(id)) s.delete(id);
    else s.add(id);
    fechadas = s;
  }

  // ---------- criar, renomear, excluir ----------
  let renomeando = $state<string | null>(null);
  let nome = $state('');
  let dentro = $state('');
  async function renomear(p: Pasta) {
    renomeando = p.id;
    nome = p.nome;
    dentro = p.pai ?? '';
    await tick();
    const i = document.querySelector<HTMLInputElement>('.arv-renomear input');
    i?.focus();
    i?.select();
  }
  function confirmarNome(ev?: Event) {
    ev?.preventDefault();
    const id = renomeando;
    renomeando = null;
    const p = oficina.meta.pastas.find((x) => x.id === id);
    if (!p) return;
    const novo = nome.trim() || p.nome;
    const destino = dentro && !dentroDe(oficina.meta.pastas, dentro, p.id) ? dentro : null;
    if (novo !== p.nome || destino !== p.pai) oficina.mudarMeta({ pastas: oficina.meta.pastas.map((x) => (x.id === p.id ? { ...x, nome: novo, pai: destino } : x)) });
  }
  function novaPasta(pai: string | null) {
    const p: Pasta = { id: novoId(), nome: 'Nova pasta', pai };
    if (pai) alternar(pai, true);
    oficina.mudarMeta({ pastas: [...oficina.meta.pastas, p] });
    void renomear(p);
  }
  export async function nova(pasta: string | null = pastaAtual, tipo = porTipo || 'outro') {
    const e = novaEntrada('Sem nome', tipo, pastaVisivel(oficina.meta.pastas, pasta));
    if (e.pasta) alternar(e.pasta, true);
    filtro = '';
    oficina.fazer({ entradas: [e] });
    onabrir(e.id);
    await tick();
    const i = document.querySelector<HTMLInputElement>('input[aria-label="Nome"]');
    i?.focus();
    i?.select();
  }
  function tirarPasta(p: Pasta) {
    oficina.fazer(excluirPasta(oficina.estado, p.id));
    onaviso(`Pasta “${p.nome}” excluída. O que estava nela subiu um nível.`);
  }
  function tirarEntrada(e: Entrada) {
    oficina.mudarEntrada(e.id, { apagadaEm: agoraIso() });
    onaviso(`“${e.nome}” foi para a lixeira.`);
    if (atual === e.id) onabrir(null);
  }
  function teclaLinha(ev: KeyboardEvent, l: Linha) {
    if (l.tipo === 'pasta') {
      if (ev.key === 'F2') { ev.preventDefault(); void renomear(l.p); }
      else if (ev.key === 'ArrowRight') alternar(l.p.id, true);
      else if (ev.key === 'ArrowLeft') alternar(l.p.id, false);
    } else if (ev.key === 'Delete') { ev.preventDefault(); tirarEntrada(l.e); }
  }

  // ---------- arrastar ----------
  type Pego = { tipo: 'pasta' | 'entrada'; id: string; nome: string; x: number; y: number; andou: boolean };
  let pego: Pego | null = null;
  let fantasma = $state.raw<{ nome: string; x: number; y: number } | null>(null);
  /** pasta sob o ponteiro ('' = raiz) */
  let destino = $state<string | null>(null);
  let arrastou = false;
  function pegar(ev: PointerEvent, l: Linha) {
    arrastou = false;
    if (ev.button !== 0) return;
    pego = l.tipo === 'pasta' ? { tipo: 'pasta', id: l.p.id, nome: l.p.nome, x: ev.clientX, y: ev.clientY, andou: false } : { tipo: 'entrada', id: l.e.id, nome: l.e.nome, x: ev.clientX, y: ev.clientY, andou: false };
  }
  function moveu(ev: PointerEvent) {
    const p = pego;
    if (!p) return;
    if (ev.buttons === 0) return largar();
    if (!p.andou && Math.hypot(ev.clientX - p.x, ev.clientY - p.y) < 6) return;
    p.andou = arrastou = true;
    fantasma = { nome: p.nome, x: ev.clientX, y: ev.clientY };
    const d = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-destino]')?.dataset.destino;
    destino = d === undefined || (p.tipo === 'pasta' && d && dentroDe(oficina.meta.pastas, d, p.id)) ? null : d;
  }
  function soltou() {
    const p = pego;
    if (p?.andou && destino !== null) {
      const d = destino || null;
      oficina.fazer(p.tipo === 'pasta' ? moverPasta(oficina.estado, p.id, d) : moverEntrada(oficina.estado, p.id, d));
      if (d) alternar(d, true);
    }
    largar();
  }
  function largar() {
    pego = null;
    fantasma = null;
    destino = null;
  }
  const clicou = (f: () => void) => () => {
    // o clique que encerra um arrasto não abre nada
    if (arrastou) return void (arrastou = false);
    f();
  };
</script>

<svelte:window onpointermove={moveu} onpointerup={soltou} onpointercancel={largar} />

<nav class="arv" aria-label="Pastas e entradas">
  <div class="topo">
    <label class="busca"><Search size={13} /><input type="search" aria-label="Filtrar a lista" placeholder="Filtrar por nome…" bind:value={filtro} /></label>
    <select aria-label="Filtrar por tipo" bind:value={porTipo}>
      <option value="">Todos os tipos</option>
      {#each tiposDoMundo(oficina.meta) as t (t.id)}<option value={t.id}>{t.nome}</option>{/each}
    </select>
  </div>
  {#snippet umaCoisa(c: Coisa, nivel: number)}
    {@const Icone = ICONES_DE_COISA[c.tipo as keyof typeof ICONES_DE_COISA]}
    <li class="entrada" style:padding-left={`${nivel * 14}px`}>
      <button type="button" class="linha" data-coisa={`${c.tipo}:${c.id}`} title={c.nome} onclick={() => onabrircoisa(c)}><Icone size={13} /> <span>{c.nome}</span></button>
    </li>
  {/snippet}
  <ul data-destino="" class:alvo={destino === ''}>
    {#if !filtrando}
      {#each PASTAS_PRONTAS as p (p.tipo)}
        {@const Icone = ICONES_DE_COISA[p.tipo]}
        {@const dentro = coisasDe(oficina, p.tipo)}
        {@const aberta = prontasAbertas.has(p.tipo)}
        <li class="pasta pronta">
          <button type="button" class="linha" class:sel={pasta === p.tipo} aria-expanded={aberta} data-pronta={p.tipo} onclick={() => clicarPronta(p.tipo)}>
            {#if aberta}<ChevronDown size={13} />{:else}<ChevronRight size={13} />{/if}<Icone size={14} /> <span>{p.nome}</span> <small>{dentro.length}</small>
          </button>
        </li>
        {#if aberta}{#each dentro as c (c.id)}{@render umaCoisa(c, 1)}{/each}{/if}
      {/each}
      <li class="fio" aria-hidden="true"></li>
    {/if}
    {#each linhas as l (l.tipo === 'pasta' ? `p:${l.p.id}` : `e:${l.e.id}`)}
      {#if l.tipo === 'pasta'}
        <li class="pasta" data-destino={l.p.id} class:alvo={destino === l.p.id} style:padding-left={`${l.nivel * 14}px`}>
          {#if renomeando === l.p.id}
            <form class="arv-renomear" onsubmit={confirmarNome} onfocusout={(ev) => { if (!ev.currentTarget.contains(ev.relatedTarget as Node)) confirmarNome(); }}>
              <input type="text" maxlength="80" aria-label="Nome da pasta" bind:value={nome} onkeydown={(ev) => { if (ev.key === 'Escape') { ev.preventDefault(); renomeando = null; } }} />
              {#if oficina.meta.pastas.length > 1}
                <select aria-label="Dentro de" bind:value={dentro}>
                  <option value="">Fora de outras pastas</option>
                  {#each oficina.meta.pastas.filter((x) => !dentroDe(oficina.meta.pastas, x.id, l.p.id)) as x (x.id)}<option value={x.id}>Dentro de {x.nome}</option>{/each}
                </select>
              {/if}
              <button type="submit" class="mu-b mini">Ok</button>
            </form>
          {:else}
            <button type="button" class="linha" aria-expanded={l.aberta} data-pasta={l.p.nome} onpointerdown={(ev) => pegar(ev, l)} onkeydown={(ev) => teclaLinha(ev, l)}
              onclick={clicou(() => { pastaAtual = l.p.id; alternar(l.p.id); })}>
              {#if l.aberta}<ChevronDown size={13} /><FolderOpen size={14} />{:else}<ChevronRight size={13} /><Folder size={14} />{/if}
              <span>{l.p.nome}</span>
            </button>
            <span class="acoes">
              <button type="button" class="mu-b ico mini solto" aria-label={`Nova entrada em ${l.p.nome}`} title="Nova entrada aqui" onclick={() => nova(l.p.id)}><Plus size={13} /></button>
              <button type="button" class="mu-b ico mini solto" aria-label={`Nova pasta em ${l.p.nome}`} title="Nova pasta aqui dentro" onclick={() => novaPasta(l.p.id)}><FolderPlus size={13} /></button>
              <button type="button" class="mu-b ico mini solto" aria-label={`Renomear ${l.p.nome}`} title="Renomear (F2)" onclick={() => renomear(l.p)}><Pencil size={13} /></button>
              <button type="button" class="mu-b ico mini solto" aria-label={`Excluir a pasta ${l.p.nome}`} title="Excluir a pasta (o conteúdo sobe um nível)" onclick={() => tirarPasta(l.p)}><Trash2 size={13} /></button>
            </span>
          {/if}
        </li>
      {:else}
        <li class="entrada" data-destino={pastaVisivel(oficina.meta.pastas, l.e.pasta) ?? ''} style:padding-left={`${l.nivel * 14}px`}>
          <button type="button" class="linha" class:sel={atual === l.e.id} aria-current={atual === l.e.id ? 'true' : undefined} data-entrada={l.e.nome} title={l.e.nome}
            onpointerdown={(ev) => pegar(ev, l)} onkeydown={(ev) => teclaLinha(ev, l)} onclick={clicou(() => { pastaAtual = l.e.pasta; onabrir(l.e.id); })}>
            <IconeTipo tipo={l.e.tipo} tamanho={13} /> <span>{l.e.nome}</span>{#if l.e.soMestre}<Lock size={11} aria-label="(só do mestre)" />{/if} <small>{tipoPorId(oficina.meta, l.e.tipo).nome}</small>
          </button>
        </li>
      {/if}
    {:else}
      {#if !coisasAchadas.length}<li class="mu-vazio nada">{filtrando ? 'Nada com esse filtro.' : 'Nenhuma entrada ainda.'}</li>{/if}
    {/each}
    {#each coisasAchadas as c (`${c.tipo}:${c.id}`)}{@render umaCoisa(c, 0)}{/each}
  </ul>
  <div class="pe">
    <button type="button" class="mu-b pri" onclick={() => nova()}><Plus size={14} /> Nova entrada</button>
    <button type="button" class="mu-b" onclick={() => novaPasta(null)}><FolderPlus size={14} /> Pasta</button>
  </div>
  {#if fantasma}<div class="fantasma" style={`left:${fantasma.x + 10}px;top:${fantasma.y + 6}px`} aria-hidden="true">{fantasma.nome}</div>{/if}
</nav>

<style>
  .arv { display: flex; flex-direction: column; min-height: 0; height: 100%; }
  .topo { display: flex; flex-direction: column; gap: 6px; padding: 10px 10px 6px; }
  .busca { display: flex; align-items: center; gap: 6px; color: var(--muted); }
  .busca input { flex: 1; }
  ul { flex: 1; min-height: 0; overflow-y: auto; margin: 0; padding: 2px 6px 16px; list-style: none; }
  ul.alvo { background: color-mix(in srgb, var(--sage) 8%, transparent); }
  li { display: flex; align-items: center; gap: 2px; border-radius: var(--raio-p); min-width: 0; }
  /* mundo grande: o que está fora da tela não é calculado */
  li.entrada { content-visibility: auto; contain-intrinsic-size: auto 30px; }
  li.alvo { background: var(--sel); outline: 1px solid var(--sage); }
  .linha { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; height: 30px; padding: 0 6px; border: 0; border-radius: var(--raio-p); background: none; color: var(--texto); font: inherit; font-size: 13px; text-align: left; cursor: pointer; touch-action: none; user-select: none; }
  .linha:hover { background: var(--hover); }
  .linha.sel { background: var(--sel); color: var(--sage); }
  .linha span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .linha :global(svg) { flex: none; }
  .linha small { flex: none; color: var(--muted); font-size: 11px; }
  .pasta .linha { font-weight: 600; }
  .fio { height: 1px; margin: 6px 4px; border-radius: 0; background: var(--borda); }
  .acoes { display: none; flex: none; }
  .pasta:hover .acoes, .pasta:focus-within .acoes { display: flex; }
  .arv-renomear { display: flex; flex-wrap: wrap; gap: 4px; width: 100%; padding: 2px 0; }
  .arv-renomear input { flex: 1 1 100%; }
  .arv-renomear select { flex: 1; }
  .nada { padding: 8px; font-size: 12.5px; }
  .pe { display: flex; gap: 6px; padding: 8px 10px; border-top: 1px solid var(--borda); }
  .pe .pri { flex: 1; }
  .fantasma { position: fixed; z-index: 3000; max-width: 220px; padding: 4px 10px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; border: 1px solid var(--sage); border-radius: var(--raio-p); background: var(--menu); font-size: 12.5px; pointer-events: none; }
</style>
