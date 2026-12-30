<script lang="ts">
  // As relações que a pessoa criou e guardou neste mundo: criar, mudar (as ligações acompanham) e tirar da lista.
  import { Pencil, Plus, Trash2 } from 'lucide-svelte';
  import { CORES_ETIQUETA, LIMITES_RELACOES, TRACOS_DE_RELACAO, type RelacaoSalva } from '../modelo';
  import type { Oficina } from '../oficina.svelte';
  import { renomearRelacao } from '../relacoes';

  let { oficina }: { oficina: Oficina } = $props();
  const todas = $derived(oficina.meta.relacoes ?? []);
  const usos = $derived.by(() => {
    const m = new Map<string, number>();
    for (const e of oficina.vivas) for (const r of e.relacoes) m.set(r.tipo, (m.get(r.tipo) ?? 0) + 1);
    return m;
  });
  let editando = $state<RelacaoSalva | null>(null);
  const VAZIA: RelacaoSalva = { id: '', de: '', inverso: '', cor: 4, traco: 'cheia' };

  function gravar(ev: Event) {
    ev.preventDefault();
    const e = editando;
    if (!e?.de.trim()) return;
    const r = { ...e, de: e.de.trim(), inverso: e.inverso.trim() || e.de.trim() };
    editando = null;
    if (!r.id) return void oficina.guardarRelacao(r);
    oficina.fazer({ meta: { ...oficina.meta, relacoes: todas.map((x) => (x.id === r.id ? r : x)) }, entradas: renomearRelacao(oficina.entradas, r) });
  }
  const focar = (el: HTMLInputElement) => el.focus();
</script>

<section aria-label="Suas relações">
  <h4>Suas relações</h4>
  {#if todas.length}
    <ul>
      {#each todas as r (r.id)}
        <li>
          <svg width="26" height="8" aria-hidden="true"><line x1="0" y1="4" x2="26" y2="4" stroke={CORES_ETIQUETA[r.cor]} stroke-width="3" stroke-dasharray={r.traco === 'tracejada' ? '7 4' : r.traco === 'pontilhada' ? '2 4' : ''} /></svg>
          <span title={r.inverso === r.de ? r.de : `${r.de} / ${r.inverso}`}>{r.de}<small>{usos.get(r.id) ?? 0}</small></span>
          <button type="button" class="mu-b ico mini solto" aria-label={`Mudar a relação ${r.de}`} title="Mudar" onclick={() => (editando = { ...r })}><Pencil size={12} /></button>
          <button type="button" class="mu-b ico mini solto" aria-label={`Tirar da lista ${r.de}`} title="Tirar da lista (as ligações já feitas continuam)" onclick={() => oficina.mudarMeta({ relacoes: todas.filter((x) => x.id !== r.id) })}><Trash2 size={12} /></button>
        </li>
      {/each}
    </ul>
  {:else if !editando}<p class="mu-rotulo">Crie a sua (“jurou vingança contra”, “deve dinheiro a”) e use em qualquer lugar do mundo.</p>{/if}
  {#if editando}
    <form onsubmit={gravar} aria-label="Relação">
      <input type="text" maxlength={LIMITES_RELACOES.nome} aria-label="Nome da relação" placeholder="Ex.: deve dinheiro a" use:focar bind:value={editando.de} />
      <input type="text" maxlength={LIMITES_RELACOES.nome} aria-label="Nome visto do outro lado" placeholder="Do outro lado (ex.: cobra)" bind:value={editando.inverso} />
      <span class="cores">{#each CORES_ETIQUETA as c, i (c)}<button type="button" class="cor" style:background={c} aria-label={`Cor ${i + 1} da relação`} aria-pressed={editando.cor === i} onclick={() => (editando!.cor = i)}></button>{/each}</span>
      <select aria-label="Traço da relação" bind:value={editando.traco}>{#each TRACOS_DE_RELACAO as [id, nome] (id)}<option value={id}>{nome}</option>{/each}</select>
      <span class="botoes"><button type="button" class="mu-b mini" onclick={() => (editando = null)}>Cancelar</button><button type="submit" class="mu-b mini pri" disabled={!editando.de.trim()}>Guardar</button></span>
    </form>
  {:else if todas.length < LIMITES_RELACOES.salvas}
    <button type="button" class="mu-b mini criar" onclick={() => (editando = { ...VAZIA, cor: todas.length % CORES_ETIQUETA.length })}><Plus size={12} /> Criar relação</button>
  {/if}
</section>

<style>
  section, form { display: flex; flex-direction: column; gap: 6px; }
  h4 { margin: 0; font-family: var(--serif); font-weight: 500; font-size: 13.5px; }
  p { margin: 0; }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
  li { display: flex; align-items: center; gap: 6px; font-size: 13px; }
  li span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  li svg { flex: none; }
  small { margin-left: 6px; color: var(--muted); }
  .cores { display: flex; flex-wrap: wrap; gap: 6px; }
  .cor { width: 20px; height: 20px; padding: 0; border: 1px solid var(--borda); border-radius: var(--raio-circ); cursor: pointer; }
  .cor[aria-pressed='true'] { outline: 2px solid var(--texto); outline-offset: 1px; }
  .botoes { display: flex; gap: 6px; }
  .criar { align-self: flex-start; }
</style>
