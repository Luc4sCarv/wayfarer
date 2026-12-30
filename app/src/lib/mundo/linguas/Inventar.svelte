<script lang="ts">
  // Inventar: palavras novas (e dar um sentido a elas) e nomes no som da língua.
  import { RefreshCw } from 'lucide-svelte';
  import { gerarPalavra, sorteador, type TipoDeNome } from '../../lingua/gerar';
  import { CLASSES, LIMITES_LINGUA, darPalavra, fonoDaLingua, type Classe, type Lingua } from '../../lingua/modelo';
  import { chave } from '../../lingua/traduzir';
  import GeradorDeNomes from './GeradorDeNomes.svelte';

  let { l, mudar, oncriarentrada }: {
    l: Lingua;
    mudar: (n: Lingua, chave?: string) => void;
    oncriarentrada: (nome: string, tipo: TipoDeNome) => void;
  } = $props();

  let oQue = $state<'palavras' | 'nomes'>('palavras');
  let vez = $state(0);
  const palavras = $derived.by(() => {
    const f = fonoDaLingua(l);
    const r = sorteador(`${l.semente}:inventar:${vez}`);
    const usadas = new Set(l.palavras.map((p) => p.palavra));
    const lista = new Set<string>();
    for (let i = 0; lista.size < 12 && i < 60; i++) {
      const p = gerarPalavra(f, r);
      if (!usadas.has(p)) lista.add(p);
    }
    return [...lista];
  });

  let escolhida = $state('');
  let significado = $state('');
  let classe = $state<Classe>('substantivo');
  let aviso = $state('');
  function guardar(ev: Event) {
    ev.preventDefault();
    const s = significado.trim();
    if (!s || !escolhida) return;
    if (l.palavras.some((p) => chave(p.significado) === chave(s))) return void (aviso = `“${s}” já está no dicionário.`);
    mudar(darPalavra(l, s, classe, escolhida));
    aviso = `“${escolhida}” entrou no dicionário.`;
    escolhida = '';
    significado = '';
  }
</script>

<div class="abas" role="group" aria-label="O que inventar">
  <button type="button" class="mu-b" class:sel={oQue === 'palavras'} aria-pressed={oQue === 'palavras'} onclick={() => (oQue = 'palavras')}>Palavras</button>
  <button type="button" class="mu-b" class:sel={oQue === 'nomes'} aria-pressed={oQue === 'nomes'} onclick={() => (oQue = 'nomes')}>Nomes</button>
</div>
{#if oQue === 'palavras'}
  <ul class="sugestoes" aria-label="Palavras sugeridas">
    {#each palavras as p (p)}<li><button type="button" class:sel={escolhida === p} aria-pressed={escolhida === p} onclick={() => { escolhida = p; aviso = ''; }}>{p}</button></li>{/each}
  </ul>
  <p><button type="button" class="mu-b mini" onclick={() => { vez++; escolhida = ''; }}><RefreshCw size={12} /> Outras</button> <span class="mu-vazio">Clique numa palavra para dar um sentido a ela.</span></p>
  {#if escolhida}
    <form onsubmit={guardar}>
      <strong>{escolhida}</strong>
      <input type="text" maxlength={LIMITES_LINGUA.significado} aria-label="O que ela quer dizer" placeholder="O que ela quer dizer?" bind:value={significado} />
      <select aria-label="Classe" bind:value={classe}>{#each CLASSES as [v, r] (v)}<option value={v}>{r}</option>{/each}</select>
      <button type="submit" class="mu-b pri" disabled={!significado.trim()}>Guardar</button>
    </form>
  {/if}
  {#if aviso}<p class="mu-vazio" role="status">{aviso}</p>{/if}
{:else}
  <GeradorDeNomes linguas={[]} fixa={l} oncriar={oncriarentrada} />
{/if}

<style>
  .abas { display: flex; gap: 6px; }
  .abas .sel { background: var(--sel); color: var(--sage); }
  .sugestoes { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 6px; }
  .sugestoes button { width: 100%; padding: 6px 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); font-family: var(--serif); font-size: 19px; cursor: pointer; overflow-wrap: anywhere; }
  .sugestoes button:hover, .sugestoes button.sel { border-color: var(--sage); background: var(--sel); }
  p { margin: 0; }
  form { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  form strong { font-family: var(--serif); font-size: 20px; }
  form input { flex: 1 1 200px; }
</style>
