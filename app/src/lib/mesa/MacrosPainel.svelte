<script lang="ts">
  // Aba Macros: rolagens salvas (nome + expressão de dados). Clicar no nome rola e manda para o chat; o resultado aparece aqui também.
  import { Dices, Pencil, Trash2, ChevronUp, ChevronDown, Plus, Blocks } from 'lucide-svelte';
  import { ABAS_VISIBILIDADE } from './painelDados';
  import type { Visibilidade } from './chat';
  import { criarMacro, editarMacro, apagarMacro, moverMacro, type Macro } from './macros';

  let { macros, onmudar, onrolar }: {
    macros: Macro[];
    onmudar: (l: Macro[]) => void;
    /** rola a macro (o pai manda ao chat) e devolve o resumo ("1d20+5 = 19") */
    onrolar: (m: Macro) => string;
  } = $props();

  let editando = $state<string | null>(null);
  let nome = $state('');
  let expr = $state('');
  let vis = $state<Visibilidade>('todos');
  let erro = $state('');
  let apagando = $state<string | null>(null);
  let ultimos = $state<Record<string, string>>({});

  function limparForm() {
    editando = null;
    nome = '';
    expr = '';
    vis = 'todos';
    erro = '';
  }
  function salvar(e: Event) {
    e.preventDefault();
    const r = editando ? editarMacro(macros, editando, nome, expr, vis) : criarMacro(macros, nome, expr, vis);
    if (!r.ok) {
      erro = r.erro;
      return;
    }
    onmudar(r.lista);
    limparForm();
  }
  function editar(m: Macro) {
    editando = m.id;
    nome = m.nome;
    expr = m.expressao;
    vis = m.visibilidade;
    erro = '';
    apagando = null;
  }
  function rolar(m: Macro) {
    ultimos = { ...ultimos, [m.id]: onrolar(m) };
  }
  function apagar(id: string) {
    if (apagando !== id) {
      apagando = id;
      return;
    }
    apagando = null;
    if (editando === id) limparForm();
    onmudar(apagarMacro(macros, id));
  }
  const rotuloVis = (v: Visibilidade) => ABAS_VISIBILIDADE.find((a) => a.id === v)?.nome ?? '';
</script>

<div class="mc" aria-label="Macros">
  <header><h3><Blocks size={17} /> Macros</h3></header>

  <ul aria-label="Lista de macros">
    {#each macros as m, i (m.id)}
      <li>
        <button class="rolar" title={`Rolar ${m.expressao}`} aria-label={`Rolar ${m.nome}`} onclick={() => rolar(m)}>
          <Dices size={14} />
          <span class="nm">{m.nome}</span>
          <span class="ex">{m.expressao}{#if m.visibilidade !== 'todos'} · {rotuloVis(m.visibilidade)}{/if}</span>
        </button>
        <button class="ib" title="Subir" aria-label={`Subir ${m.nome}`} disabled={i === 0} onclick={() => onmudar(moverMacro(macros, m.id, -1))}><ChevronUp size={14} /></button>
        <button class="ib" title="Descer" aria-label={`Descer ${m.nome}`} disabled={i === macros.length - 1} onclick={() => onmudar(moverMacro(macros, m.id, 1))}><ChevronDown size={14} /></button>
        <button class="ib" title="Editar" aria-label={`Editar ${m.nome}`} onclick={() => editar(m)}><Pencil size={14} /></button>
        {#if apagando === m.id}
          <button class="perigo" aria-label={`Confirmar apagar ${m.nome}`} onclick={() => apagar(m.id)}>Apagar?</button>
        {:else}
          <button class="ib" title="Apagar" aria-label={`Apagar ${m.nome}`} onclick={() => apagar(m.id)}><Trash2 size={14} /></button>
        {/if}
        {#if ultimos[m.id]}<span class="res" role="status">{ultimos[m.id]}</span>{/if}
      </li>
    {:else}
      <li class="vazio">Nenhuma macro. Crie uma abaixo, por exemplo "Ataque" com 1d20+5.</li>
    {/each}
  </ul>

  <form onsubmit={salvar} aria-label={editando ? 'Editar macro' : 'Nova macro'}>
    <strong>{editando ? 'Editar macro' : 'Nova macro'}</strong>
    <input type="text" placeholder="Nome (ex.: Ataque com espada)" aria-label="Nome da macro" maxlength="40" bind:value={nome} />
    <input type="text" placeholder="Dados (ex.: 1d20+5)" aria-label="Expressão da macro" maxlength="80" bind:value={expr} />
    <label class="v">Quem vê
      <select aria-label="Quem vê a rolagem" bind:value={vis}>
        {#each ABAS_VISIBILIDADE as a (a.id)}<option value={a.id}>{a.nome}</option>{/each}
      </select>
    </label>
    {#if erro}<p class="erro" role="alert">{erro}</p>{/if}
    <div class="acoes">
      <button class="pri" type="submit"><Plus size={14} /> {editando ? 'Salvar' : 'Criar macro'}</button>
      {#if editando}<button type="button" class="sec" onclick={limparForm}>Cancelar</button>{/if}
    </div>
  </form>
  <p class="nota">As macros ficam salvas neste computador, para o seu usuário.</p>
</div>

<style>
  .mc { padding: 12px; overflow-y: auto; height: 100%; box-sizing: border-box; display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; color: var(--texto); }
  header h3 { display: flex; align-items: center; gap: 6px; margin: 0; font-family: var(--serif); font-weight: 400; font-size: 19px; }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
  li { display: flex; flex-wrap: wrap; align-items: center; gap: 2px; padding: 2px 4px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel); }
  .vazio { color: var(--muted); border: 0; background: none; }
  .rolar { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; padding: 6px 4px; border: 0; border-radius: var(--raio-p); background: none; color: var(--texto); font-size: 12.5px; text-align: left; cursor: pointer; }
  .rolar:hover { background: var(--hover); }
  .nm { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ex { flex: none; color: var(--muted); font-variant-numeric: tabular-nums; font-size: 11.5px; }
  .res { flex-basis: 100%; padding: 0 6px 4px 24px; color: var(--sage); font-variant-numeric: tabular-nums; }
  .ib { display: grid; place-items: center; width: 26px; height: 26px; padding: 0; border: 0; border-radius: var(--raio-p); background: none; color: var(--muted); cursor: pointer; }
  .ib:hover:not(:disabled) { background: var(--hover); color: var(--texto-forte); }
  .ib:disabled { opacity: 0.3; cursor: default; }
  .perigo { padding: 3px 7px; border: 1px solid var(--erro); border-radius: var(--raio-p); background: none; color: var(--erro); font-size: 12px; cursor: pointer; }
  form { display: flex; flex-direction: column; gap: 6px; padding: 10px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); }
  input[type='text'], select { padding: 6px 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 12.5px; }
  input[type='text']:focus { outline: 1px solid var(--sage); }
  .v { display: flex; align-items: center; justify-content: space-between; gap: 8px; color: var(--muted); }
  .erro { margin: 0; color: var(--erro); }
  .acoes { display: flex; gap: 6px; }
  .pri { display: inline-flex; align-items: center; gap: 4px; padding: 6px 10px; border: 1px solid var(--sage); border-radius: var(--raio); background: var(--sage); color: var(--sobre-sage); font-size: 12.5px; font-weight: 600; cursor: pointer; }
  .sec { padding: 6px 10px; border: 1px solid var(--borda-forte); border-radius: var(--raio); background: none; color: var(--texto-2); font-size: 12.5px; cursor: pointer; }
  .nota { margin: 0; color: var(--muted); font-size: 11.5px; }
</style>
