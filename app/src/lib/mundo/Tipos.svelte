<script lang="ts">
  // Tipos de entrada: criar um novo ou mudar os campos de um que já existe.
  import { onMount } from 'svelte';
  import { Plus, X } from 'lucide-svelte';
  import { PROPRIA } from './relacoes';
  import { TIPOS_PADRAO, novoId, tiposDoMundo, type Campo, type TipoEntrada } from './modelo';
  import type { Oficina } from './oficina.svelte';

  let { oficina, onfechar }: { oficina: Oficina; onfechar: () => void } = $props();

  const tipos = $derived(tiposDoMundo(oficina.meta));
  let qual = $state('');
  let nome = $state('');
  let campos = $state<Campo[]>([]);
  let campo = $state('');
  let ligacao = $state(false);
  let primeiro = $state<HTMLSelectElement>();

  function escolher(id: string) {
    qual = id;
    const t = tipos.find((x) => x.id === id);
    nome = t?.nome ?? '';
    campos = t ? [...t.campos] : [];
  }
  function por() {
    const n = campo.trim();
    if (!n) return;
    campos = [...campos, { id: novoId(), nome: n, ...(ligacao ? { ligacao: { rel: PROPRIA, lado: 'de' as const } } : {}) }];
    campo = '';
    ligacao = false;
  }
  function guardar(ev: Event) {
    ev.preventDefault();
    por();
    const n = nome.trim();
    if (!n) return;
    const t: TipoEntrada = { id: qual || novoId(), nome: n, campos: $state.snapshot(campos) };
    const outros = oficina.meta.tipos.filter((x) => x.id !== t.id);
    oficina.mudarMeta({ tipos: [...outros, t] });
    onfechar();
  }
  onMount(() => primeiro?.focus());
</script>

<div class="mu-fundo" role="presentation" onpointerdown={(e) => { if (e.target === e.currentTarget) onfechar(); }}>
  <div class="mu-modal" role="dialog" aria-modal="true" aria-label="Tipos de entrada" tabindex="-1" onkeydown={(e) => { if (e.key === 'Escape') { e.preventDefault(); onfechar(); } }}>
    <h2>Tipos de entrada</h2>
    <form onsubmit={guardar}>
      <label>Qual tipo
        <select bind:this={primeiro} value={qual} onchange={(e) => escolher(e.currentTarget.value)}>
          <option value="">Criar um tipo novo</option>
          {#each tipos as t (t.id)}<option value={t.id}>{t.nome}</option>{/each}
        </select>
      </label>
      <label>Nome do tipo<input type="text" maxlength="40" aria-label="Nome do tipo" placeholder="Ex.: Navio" bind:value={nome} readonly={TIPOS_PADRAO.some((t) => t.id === qual)} /></label>
      <span class="mu-rotulo">Campos</span>
      <ul>
        {#each campos as c (c.id)}
          <li><span>{c.nome}</span><small>{c.ligacao ? 'ligação' : 'texto'}</small>
            <button type="button" class="mu-b ico mini" aria-label={`Tirar o campo ${c.nome}`} title="Tirar (o que foi preenchido fica guardado)" onclick={() => (campos = campos.filter((x) => x.id !== c.id))}><X size={12} /></button></li>
        {:else}
          <li class="mu-vazio">Sem campos.</li>
        {/each}
      </ul>
      <div class="novo">
        <input type="text" maxlength="40" aria-label="Nome do campo" placeholder="Campo novo (ex.: Capitão)" bind:value={campo} onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); por(); } }} />
        <label class="caixa"><input type="checkbox" bind:checked={ligacao} /> liga a outra entrada</label>
        <button type="button" class="mu-b mini" onclick={por}><Plus size={13} /> Campo</button>
      </div>
      <div class="mu-botoes">
        <button type="button" class="mu-b" onclick={onfechar}>Cancelar</button>
        <button type="submit" class="mu-b pri">{qual ? 'Salvar tipo' : 'Criar tipo'}</button>
      </div>
    </form>
  </div>
</div>

<style>
  form { display: flex; flex-direction: column; gap: 10px; }
  label { display: flex; flex-direction: column; gap: 3px; font-size: 12px; color: var(--muted); }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; max-height: 180px; overflow-y: auto; }
  li { display: flex; align-items: center; gap: 8px; font-size: 13px; }
  li span { flex: 1; min-width: 0; }
  small { color: var(--muted); }
  .novo { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .novo > input { flex: 1 1 180px; }
  .caixa { flex-direction: row; align-items: center; gap: 6px; }
</style>
