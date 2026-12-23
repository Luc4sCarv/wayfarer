<script lang="ts">
  // Itens em pastas (e subpastas): criar, renomear, excluir, recolher, mover por menu ou arrastando com o ponteiro
  // (o arrasto do HTML5 não funciona no WebView2). Com busca, mostra uma lista só.
  import type { Snippet } from 'svelte';
  import { ChevronRight, FolderPlus, FolderInput, Pencil, Trash2, Folder } from 'lucide-svelte';
  import { confirmar } from './confirmar';
  import { casa } from '../ficha/util';
  import { alternarPasta, criarPasta, excluirPasta, descendentes, moverItem, moverPasta, renomearPasta, type Arvore, type Pasta } from '../pastas';

  export interface ItemPasta {
    id: string;
    nome: string;
    /** para ordenar: maior = mais recente */
    quando: number;
    nivel: number;
  }

  let { arvore, onmudar, itens, item, rotuloNivel = 'Nível', moverCompacto = false }: {
    arvore: Arvore;
    onmudar: (a: Arvore) => void;
    itens: ItemPasta[];
    item: Snippet<[string]>;
    rotuloNivel?: string;
    /** "mover para a pasta" vira um botão pequeno ao lado do item (painéis estreitos) */
    moverCompacto?: boolean;
  } = $props();

  let busca = $state('');
  /** caixa de nome aberta: nova pasta (dentro de `pai`) ou renomear */
  let nomeando = $state<{ id?: string; pai?: string; nome: string } | null>(null);
  const ordenados = $derived(
    [...itens].sort((a, b) => (arvore.ordem === 'nome' ? a.nome.localeCompare(b.nome, 'pt') : arvore.ordem === 'nivel' ? b.nivel - a.nivel || a.nome.localeCompare(b.nome, 'pt') : b.quando - a.quando)),
  );
  const pastaDe = (id: string) => arvore.itens[id] ?? '';
  const filhas = (pai: string) => arvore.pastas.filter((p) => (p.pai ?? '') === pai).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
  const caminho = (p: Pasta): string => {
    const pai = arvore.pastas.find((x) => x.id === p.pai);
    return pai ? `${caminho(pai)} / ${p.nome}` : p.nome;
  };

  function confirmarNome(e: Event) {
    e.preventDefault();
    if (!nomeando) return;
    onmudar(nomeando.id ? renomearPasta(arvore, nomeando.id, nomeando.nome) : criarPasta(arvore, nomeando.nome, nomeando.pai));
    nomeando = null;
  }
  async function excluir(p: Pasta) {
    if (!(await confirmar({ titulo: 'Excluir pasta', texto: `Excluir a pasta "${p.nome}"? Nada de dentro é apagado: os itens voltam para "Sem pasta" e as subpastas sobem.`, confirmar: 'Excluir pasta' }))) return;
    onmudar(excluirPasta(arvore, p.id));
  }
  const foco = (no: HTMLInputElement) => no.focus();

  // ----- arrasto com o ponteiro -----
  function quemRola(no: HTMLElement): Element {
    for (let p = no.parentElement; p; p = p.parentElement) if (p.scrollHeight > p.clientHeight && /auto|scroll/.test(getComputedStyle(p).overflowY)) return p;
    return document.scrollingElement!;
  }
  let arrasto = $state<{ tipo: 'item' | 'pasta'; id: string; nome: string; x: number; y: number; alvo: string | null } | null>(null);
  function comecar(e: PointerEvent, tipo: 'item' | 'pasta', id: string, nome: string) {
    if (e.button !== 0 || (e.target as HTMLElement).closest('select, input, .sem-arrasto')) return;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const rolagem = quemRola(e.currentTarget as HTMLElement);
    const mover = (ev: PointerEvent) => {
      if (!arrasto && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
      // perto da borda, a lista rola junto (o alvo pode estar fora da tela)
      if (ev.clientY > window.innerHeight - 50) rolagem.scrollBy(0, 24);
      else if (ev.clientY < 90) rolagem.scrollBy(0, -24);
      const alvo = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-pasta]');
      arrasto = { tipo, id, nome, x: ev.clientX, y: ev.clientY, alvo: alvo ? alvo.dataset.pasta! : null };
    };
    const soltar = () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointercancel', soltar);
      const a = arrasto;
      if (!a) return;
      arrasto = null;
      // o clique que o navegador dispara depois do arrasto não pode abrir o cartão
      const engolir = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener('click', engolir, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', engolir, { capture: true }), 0);
      if (a.alvo === null) return;
      onmudar(a.tipo === 'item' ? moverItem(arvore, a.id, a.alvo || null) : moverPasta(arvore, a.id, a.alvo || null));
    };
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', soltar);
  }
</script>

{#snippet moverP(p: Pasta)}
  {@const dentro = descendentes(arvore, p.id)}
  <select class="mover sem-arrasto" aria-label="Mover a pasta {p.nome} para" value={p.pai ?? ''} onchange={(e) => onmudar(moverPasta(arvore, p.id, e.currentTarget.value || null))}>
    <option value="">Fora de pastas</option>
    {#each arvore.pastas.filter((x) => !dentro.includes(x.id)) as x (x.id)}<option value={x.id}>Dentro de {caminho(x)}</option>{/each}
  </select>
{/snippet}

{#snippet linha(i: ItemPasta)}
  <div class="item" class:compacto={moverCompacto} role="presentation" data-item={i.id} onpointerdown={(e) => comecar(e, 'item', i.id, i.nome)}>
    {@render item(i.id)}
    {#if arvore.pastas.length}
      {#if moverCompacto}
        <span class="mover-c" title="Mover para uma pasta"><Folder size={14} />{@render mover(i)}</span>
      {:else}
        {@render mover(i)}
      {/if}
    {/if}
  </div>
{/snippet}

{#snippet mover(i: ItemPasta)}
  <select class="mover" aria-label="Mover {i.nome} para a pasta" value={pastaDe(i.id)} onchange={(e) => onmudar(moverItem(arvore, i.id, e.currentTarget.value || null))}>
    <option value="">Sem pasta</option>
    {#each arvore.pastas as p (p.id)}<option value={p.id}>{caminho(p)}</option>{/each}
  </select>
{/snippet}

{#snippet nomear()}
  <form class="nomear" onsubmit={confirmarNome}>
    <input type="text" maxlength="60" aria-label="Nome da pasta" placeholder="Nome da pasta" bind:value={nomeando!.nome} use:foco onkeydown={(e) => e.key === 'Escape' && (nomeando = null)} />
    <button type="submit">Salvar</button>
    <button type="button" onclick={() => (nomeando = null)}>Cancelar</button>
  </form>
{/snippet}

{#snippet pasta(p: Pasta)}
  {@const fechada = arvore.fechadas.includes(p.id)}
  {@const meus = ordenados.filter((i) => pastaDe(i.id) === p.id)}
  <section class="pasta" class:alvo={arrasto?.alvo === p.id} data-pasta={p.id}>
    <header role="presentation" onpointerdown={(e) => comecar(e, 'pasta', p.id, p.nome)}>
      <button type="button" class="abre" aria-expanded={!fechada} title={p.nome} onclick={() => onmudar(alternarPasta(arvore, p.id))}>
        <ChevronRight size={14} class={fechada ? '' : 'aberta'} /> <Folder size={14} /> <span>{p.nome}</span> <small>{meus.length}</small>
      </button>
      {#if arvore.pastas.length > 1}
        {#if moverCompacto}
          <span class="mover-c sem-arrasto" title="Mover a pasta para dentro de outra"><FolderInput size={14} />{@render moverP(p)}</span>
        {:else}
          {@render moverP(p)}
        {/if}
      {/if}
      <span class="acoes sem-arrasto">
        <button type="button" title="Nova subpasta" aria-label="Nova subpasta em {p.nome}" onclick={() => (nomeando = { pai: p.id, nome: '' })}><FolderPlus size={14} /></button>
        <button type="button" title="Renomear" aria-label="Renomear {p.nome}" onclick={() => (nomeando = { id: p.id, nome: p.nome })}><Pencil size={13} /></button>
        <button type="button" title="Excluir pasta" aria-label="Excluir a pasta {p.nome}" onclick={() => excluir(p)}><Trash2 size={13} /></button>
      </span>
    </header>
    {#if nomeando && (nomeando.id === p.id || nomeando.pai === p.id)}{@render nomear()}{/if}
    {#if !fechada}
      <div class="dentro">
        {#each filhas(p.id) as f (f.id)}{@render pasta(f)}{/each}
        {#if meus.length}<div class="grade">{#each meus as i (i.id)}{@render linha(i)}{/each}</div>{:else if !filhas(p.id).length}<p class="vazia">Pasta vazia: arraste algo para cá.</p>{/if}
      </div>
    {/if}
  </section>
{/snippet}

<div class="barra">
  <input type="search" placeholder="Buscar por nome" aria-label="Buscar por nome" bind:value={busca} />
  <select aria-label="Ordenar" value={arvore.ordem} onchange={(e) => onmudar({ ...arvore, ordem: e.currentTarget.value as Arvore['ordem'] })}>
    <option value="recentes">Mais recentes</option>
    <option value="nome">Nome</option>
    <option value="nivel">{rotuloNivel}</option>
  </select>
  <button type="button" onclick={() => (nomeando = { nome: '' })}><FolderPlus size={14} /> Nova pasta</button>
</div>
{#if nomeando && !nomeando.id && !nomeando.pai}{@render nomear()}{/if}

{#if busca.trim()}
  {@const achados = ordenados.filter((i) => casa(i.nome, busca))}
  {#if achados.length}<div class="grade">{#each achados as i (i.id)}{@render linha(i)}{/each}</div>{:else}<p class="vazia">Nada com esse nome.</p>{/if}
{:else}
  {#each filhas('') as p (p.id)}{@render pasta(p)}{/each}
  {@const soltos = ordenados.filter((i) => !pastaDe(i.id))}
  <div class="sem" class:alvo={arrasto?.alvo === ''} data-pasta="">
    {#if arvore.pastas.length}<h4>Sem pasta</h4>{/if}
    <div class="grade">{#each soltos as i (i.id)}{@render linha(i)}{/each}</div>
  </div>
{/if}

{#if arrasto}<div class="fantasma" style="left:{arrasto.x + 12}px; top:{arrasto.y + 8}px">{arrasto.nome}</div>{/if}

<style>
  .barra { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
  .barra input { flex: 1 1 200px; }
  input, select { padding: 7px 10px; background: var(--campo); color: var(--texto); border: 1px solid var(--borda); border-radius: var(--raio-p); font: inherit; font-size: 12.5px; }
  .barra button, .nomear button { display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--menu); color: var(--texto); font-size: 12.5px; cursor: pointer; }
  .nomear { display: flex; gap: 6px; margin: 0 0 10px; }
  .pasta { margin-bottom: 8px; border: 1px solid var(--borda); border-radius: var(--raio-m); }
  header { display: flex; align-items: center; gap: 8px; padding: 4px 6px; user-select: none; touch-action: none; }
  .abre { flex: 1; display: flex; align-items: center; gap: 6px; min-width: 0; padding: 5px; border: 0; background: none; color: var(--texto); font-weight: 600; font-size: 13px; text-align: left; cursor: pointer; }
  .abre span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .abre small { color: var(--muted); font-weight: 400; }
  /* o botão ocupa a linha toda: o encolher global (app.css) tirava a seta de baixo do mouse e o clique se perdia */
  .abre:active:not(:disabled) { transform: none; }
  .abre :global(svg) { flex: none; transition: transform 0.15s ease; }
  .abre :global(.aberta) { transform: rotate(90deg); }
  header .mover { align-self: center; max-width: 180px; }
  header .mover-c .mover { max-width: 100%; }
  .acoes { display: flex; gap: 2px; }
  .acoes button { display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: var(--raio-p); background: none; color: var(--muted); cursor: pointer; }
  .acoes button:hover { background: var(--hover); color: var(--texto); }
  .dentro { padding: 4px 10px 10px; }
  .grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(var(--col-pasta, 260px), 1fr)); gap: 14px; }
  .item { display: flex; flex-direction: column; gap: 4px; min-width: 0; user-select: none; }
  .item :global(img) { -webkit-user-drag: none; pointer-events: none; }
  .mover { align-self: flex-start; max-width: 100%; padding: 3px 8px; font-size: 11.5px; color: var(--muted); }
  .item.compacto { flex-direction: row; align-items: center; gap: 2px; }
  .item.compacto > :global(:first-child) { flex: 1; min-width: 0; }
  .mover-c { position: relative; flex: none; display: grid; place-items: center; width: 24px; height: 28px; border-radius: var(--raio-p); color: var(--muted); }
  .mover-c:hover, .mover-c:focus-within { background: var(--hover); color: var(--texto-forte); }
  .mover-c:focus-within { outline: 1px solid var(--sage); }
  .mover-c .mover { position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; opacity: 0; cursor: pointer; }
  .sem { min-height: 40px; border: 1px dashed transparent; border-radius: var(--raio-m); }
  h4 { margin: 12px 0 8px; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); }
  .alvo { border-color: var(--sage); border-style: dashed; background: color-mix(in srgb, var(--sage) 10%, transparent); }
  .vazia { margin: 6px 0; color: var(--muted); font-size: 12.5px; }
  .fantasma { position: fixed; z-index: 300; pointer-events: none; padding: 6px 12px; background: var(--menu); border: 1px solid var(--sage); border-radius: var(--raio); box-shadow: var(--elev-2); font-size: 12.5px; }
</style>
