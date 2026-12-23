<script lang="ts">
  // "Da biblioteca": escolhe uma ou várias ameaças da biblioteca do mestre para copiar para a mesa.
  import { carregarBiblioteca } from '../bibliotecaAmeacas';
  import type { AmeacaMestre } from '../mesa/ameacas';
  import { casa } from '../ficha/util';
  import { carregarMenu, descendentes } from '../pastas';
  let { onescolher, onfechar }: { onescolher: (l: AmeacaMestre[]) => void; onfechar: () => void } = $props();
  const lista = carregarBiblioteca();
  let marcadas = $state<string[]>([]);
  let busca = $state('');
  const visiveis = $derived(lista.filter((a) => casa(a.dados.nome, busca)));
  // as mesmas pastas do menu Fichas > Ameaças
  const arvore = carregarMenu().ameacas;
  const caminho = (id: string): string => {
    const p = arvore.pastas.find((x) => x.id === id);
    return p ? (p.pai ? `${caminho(p.pai)} / ${p.nome}` : p.nome) : '';
  };
  const grupos = $derived.by(() => {
    const g = arvore.pastas
      .map((p) => ({ id: p.id, nome: caminho(p.id), itens: visiveis.filter((a) => arvore.itens[a.id] === p.id) }))
      .filter((x) => x.itens.length)
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
    const soltos = visiveis.filter((a) => !arvore.itens[a.id]);
    return soltos.length ? [...g, { id: '', nome: g.length ? 'Sem pasta' : '', itens: soltos }] : g;
  });
  /** marcar a pasta marca tudo dela e das subpastas */
  const daPasta = (id: string) => {
    const dentro = descendentes(arvore, id);
    return visiveis.filter((a) => dentro.includes(arvore.itens[a.id])).map((a) => a.id);
  };
  const toda = (id: string) => daPasta(id).every((x) => marcadas.includes(x));
  function marcarPasta(id: string, v: boolean) {
    const ids = daPasta(id);
    marcadas = v ? [...new Set([...marcadas, ...ids])] : marcadas.filter((x) => !ids.includes(x));
  }
  function portal(no: HTMLElement) {
    document.body.appendChild(no);
    return { destroy: () => no.remove() };
  }
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && onfechar()} />

<div class="fundo" use:portal role="presentation" onmousedown={(e) => e.target === e.currentTarget && onfechar()}>
  <div class="caixa" role="dialog" aria-modal="true" aria-label="Da biblioteca">
    <h2>Da biblioteca</h2>
    <p class="mut">A mesa recebe uma cópia: mudar aqui não muda a biblioteca.</p>
    {#if !lista.length}
      <p>A biblioteca está vazia. Crie ameaças em Fichas, aba Ameaças, ou use "Salvar na biblioteca".</p>
    {:else}
      <input type="search" placeholder="Buscar" aria-label="Buscar na biblioteca" bind:value={busca} />
      <ul>
        {#each grupos as g (g.id)}
          {#if g.id}
            <li class="pasta"><label><input type="checkbox" checked={toda(g.id)} onchange={(e) => marcarPasta(g.id, e.currentTarget.checked)} aria-label="Toda a pasta {g.nome}" /> <b>{g.nome}</b> <span class="mut">pasta</span></label></li>
          {:else if g.nome}
            <li class="pasta"><b>{g.nome}</b></li>
          {/if}
          {#each g.itens as a (a.id)}
            <li class:dentro={!!g.id}><label><input type="checkbox" value={a.id} bind:group={marcadas} /> <b>{a.dados.nome}</b> <span class="mut">{a.dados.nd} · {a.dados.tipoTamanho}</span></label></li>
          {/each}
        {/each}
      </ul>
    {/if}
    <div class="acoes">
      <button type="button" onclick={onfechar}>Cancelar</button>
      <button type="button" class="pri" disabled={!marcadas.length} onclick={() => onescolher(lista.filter((a) => marcadas.includes(a.id)))}>Copiar para a mesa ({marcadas.length})</button>
    </div>
  </div>
</div>

<style>
  .fundo { position: fixed; inset: 0; z-index: 210; display: grid; place-items: center; background: rgba(0, 0, 0, 0.6); }
  .caixa { display: flex; flex-direction: column; gap: 8px; width: 460px; max-width: 94vw; max-height: 86vh; padding: 22px; background: var(--painel); color: var(--texto); border: 1px solid var(--borda); border-radius: var(--raio-g); box-shadow: var(--elev-3); font: 13px/1.5 var(--sans, system-ui, sans-serif); }
  h2 { margin: 0; font-family: var(--serif); font-weight: 400; font-size: 22px; }
  p { margin: 0; }
  .mut { color: var(--muted); }
  input[type='search'] { padding: 6px 9px; background: var(--campo); color: var(--texto); border: 1px solid var(--borda); border-radius: var(--raio-p); font: inherit; }
  ul { margin: 0; padding: 0; list-style: none; overflow: auto; min-height: 0; }
  li { padding: 4px 0; border-bottom: 1px solid var(--borda); }
  li.pasta { padding-top: 8px; }
  li.dentro { padding-left: 20px; }
  label { display: flex; gap: 8px; align-items: center; cursor: pointer; }
  .acoes { display: flex; justify-content: flex-end; gap: 8px; }
  button { padding: 8px 14px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--menu); color: var(--texto); font: inherit; font-weight: 600; cursor: pointer; }
  button:disabled { opacity: 0.5; }
  .pri { background: var(--sage); border-color: var(--sage); color: var(--sobre-sage); }
</style>
