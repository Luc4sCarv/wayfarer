<script lang="ts">
  // Nomes de gente, de lugar e de taverna, no som de uma língua do mundo ou de uma inspiração.
  import { Copy, Plus, RefreshCw } from 'lucide-svelte';
  import { semMarca } from '../../lingua/alfabeto';
  import { fonoDe, nomes, type TipoDeNome } from '../../lingua/gerar';
  import { INSPIRACOES } from '../../lingua/inspiracoes';
  import { fonoDaLingua, type Lingua } from '../../lingua/modelo';

  let { linguas, fixa, tipoInicial = 'pessoa', onusar, oncriar }: {
    linguas: readonly Lingua[];
    /** dentro de uma língua: sem escolher a origem */
    fixa?: Lingua;
    tipoInicial?: TipoDeNome;
    /** com isto, clicar no nome usa o nome; sem isto, cada nome tem "copiar" e "criar entrada" */
    onusar?: (nome: string) => void;
    oncriar?: (nome: string, tipo: TipoDeNome) => void;
  } = $props();

  // svelte-ignore state_referenced_locally
  let origem = $state(linguas[0] ? `l:${linguas[0].id}` : `i:${INSPIRACOES[0].id}`);
  // svelte-ignore state_referenced_locally
  let tipo = $state<TipoDeNome>(tipoInicial);
  let vez = $state(Math.floor(Math.random() * 1e6));
  let copiado = $state('');

  const lista = $derived.by(() => {
    const l = fixa ?? (origem.startsWith('l:') ? linguas.find((x) => x.id === origem.slice(2)) : undefined);
    const f = l ? fonoDaLingua(l) : fonoDe([origem.slice(2)]);
    return [...new Set(nomes(f, tipo, `${l?.id ?? origem}:${vez}`, 10).map(semMarca))];
  });
  async function copiar(n: string) {
    try {
      await navigator.clipboard.writeText(n);
      copiado = n;
    } catch { /* sem área de transferência: a pessoa seleciona o texto */ }
  }
</script>

<div class="gerador">
  <div class="escolhas">
    {#if !fixa}
      <select aria-label="Som de onde" bind:value={origem}>
        {#if linguas.length}<optgroup label="Línguas do mundo">{#each linguas as l (l.id)}<option value={`l:${l.id}`}>{l.nome}</option>{/each}</optgroup>{/if}
        <optgroup label="Inspirações">{#each INSPIRACOES as i (i.id)}<option value={`i:${i.id}`}>{i.nome}</option>{/each}</optgroup>
      </select>
    {/if}
    <select aria-label="Nome de quê" bind:value={tipo}>
      <option value="pessoa">Gente</option>
      <option value="lugar">Lugar</option>
      <option value="taverna">Taverna</option>
    </select>
    <button type="button" class="mu-b mini" onclick={() => vez++}><RefreshCw size={12} /> Outros</button>
  </div>
  <ul aria-label="Nomes sugeridos">
    {#each lista as n (n)}
      <li>
        {#if onusar}
          <button type="button" class="usar" onclick={() => onusar(n)}>{n}</button>
        {:else}
          <span>{n}</span>
          <button type="button" class="mu-b ico mini" aria-label={`Copiar ${n}`} title={copiado === n ? 'Copiado' : 'Copiar'} onclick={() => copiar(n)}><Copy size={12} /></button>
          {#if oncriar}<button type="button" class="mu-b mini" aria-label={`Criar entrada ${n}`} onclick={() => oncriar(n, tipo)}><Plus size={12} /> Criar entrada</button>{/if}
        {/if}
      </li>
    {/each}
  </ul>
</div>

<style>
  .gerador { display: flex; flex-direction: column; gap: 8px; }
  .escolhas { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 4px 12px; }
  li { display: flex; align-items: center; gap: 4px; font-family: var(--serif); font-size: 17px; min-width: 0; }
  li span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  li .mu-b { font-family: var(--sans, inherit); }
  .usar { width: 100%; padding: 4px 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); font: inherit; text-align: left; cursor: pointer; }
  .usar:hover { background: var(--hover); border-color: var(--sage); }
</style>
