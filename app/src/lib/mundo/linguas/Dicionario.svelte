<script lang="ts">
  // As palavras da língua: criar, procurar (pela palavra ou pelo que quer dizer), mudar e apagar.
  import { Dices, Plus, Search, Trash2 } from 'lucide-svelte';
  import { CLASSES, LIMITES_LINGUA, darPalavra, escolhasDe, sugerir, type Classe, type Lingua, type Palavra } from '../../lingua/modelo';
  import { chave } from '../../lingua/traduzir';
  import QualSom from './QualSom.svelte';

  let { l, mudar }: { l: Lingua; mudar: (n: Lingua, chave?: string) => void } = $props();

  let busca = $state('');
  let nova = $state('');
  let significado = $state('');
  let classe = $state<Classe>('substantivo');
  let aviso = $state('');
  let sorteios = 0;

  const lista = $derived.by(() => {
    const t = chave(busca);
    return l.palavras.filter((p) => !t || chave(p.palavra).includes(t) || chave(p.significado).includes(t)).sort((a, b) => a.significado.localeCompare(b.significado, 'pt'));
  });

  function sortear() {
    nova = sugerir(l, significado.trim() || `palavra ${l.palavras.length}`, classe, sorteios++);
  }
  function criar(ev: Event) {
    ev.preventDefault();
    const s = significado.trim();
    if (!s) return;
    if (l.palavras.some((p) => chave(p.significado) === chave(s))) {
      aviso = `“${s}” já está no dicionário.`;
      busca = s;
      return;
    }
    if (l.palavras.length >= LIMITES_LINGUA.palavras) return void (aviso = 'O dicionário está cheio.');
    mudar(darPalavra(l, s, classe, nova.trim() || sugerir(l, s, classe)));
    nova = '';
    significado = '';
    aviso = '';
  }
  const trocar = (p: Palavra, parte: Partial<Palavra>) => mudar({ ...l, palavras: l.palavras.map((x) => (x === p ? { ...p, ...parte } : x)) });
  /** campo apagado volta ao que era: palavra sem texto não existe */
  function editar(ev: Event & { currentTarget: HTMLInputElement }, p: Palavra, campo: 'palavra' | 'significado') {
    const v = ev.currentTarget.value.trim();
    if (v) trocar(p, { [campo]: v });
    else ev.currentTarget.value = p[campo];
  }
  const apagar = (p: Palavra) => mudar({ ...l, palavras: l.palavras.filter((x) => x !== p) });
</script>

<form class="nova" onsubmit={criar}>
  <input type="text" maxlength={LIMITES_LINGUA.significado} aria-label="O que a palavra quer dizer" placeholder="Quer dizer (ex.: estrela)" bind:value={significado} />
  <span class="campo"><input type="text" maxlength={LIMITES_LINGUA.palavra} aria-label="A palavra na língua" placeholder="Palavra (ou deixe em branco)" bind:value={nova} />
    <button type="button" class="mu-b ico" aria-label="Sortear a palavra" title="Sortear uma palavra" onclick={sortear}><Dices size={15} /></button></span>
  <select aria-label="Classe" bind:value={classe}>{#each CLASSES as [v, r] (v)}<option value={v}>{r}</option>{/each}</select>
  <button type="submit" class="mu-b pri" disabled={!significado.trim()}><Plus size={14} /> Acrescentar</button>
</form>
{#if aviso}<p class="aviso" role="status">{aviso}</p>{/if}
<div class="topo">
  <label class="busca"><Search size={14} /><input type="search" aria-label="Procurar no dicionário" placeholder="Procurar pela palavra ou pelo significado…" bind:value={busca} /></label>
  <span class="mu-vazio">{lista.length} {lista.length === 1 ? 'palavra' : 'palavras'}</span>
</div>
<ul class="dicionario" aria-label="Dicionário">
  {#each lista as p (p.id)}
    <li>
      <input class="palavra" type="text" maxlength={LIMITES_LINGUA.palavra} aria-label={`Palavra de ${p.significado}`} value={p.palavra} onchange={(e) => editar(e, p, 'palavra')} />
      <input type="text" maxlength={LIMITES_LINGUA.significado} aria-label={`Significado de ${p.palavra}`} value={p.significado} onchange={(e) => editar(e, p, 'significado')} />
      <select aria-label={`Classe de ${p.palavra}`} value={p.classe} onchange={(e) => trocar(p, { classe: e.currentTarget.value as Classe })}>{#each CLASSES as [v, r] (v)}<option value={v}>{r}</option>{/each}</select>
      <button type="button" class="mu-b ico mini solto" aria-label={`Apagar ${p.palavra}`} title="Apagar (dá para desfazer)" onclick={() => apagar(p)}><Trash2 size={13} /></button>
      {#if escolhasDe(l, p.palavra).length}<span class="qual"><QualSom {l} palavra={p.palavra} onmudar={(palavra) => trocar(p, { palavra })} /></span>{/if}
    </li>
  {:else}
    <li class="mu-vazio">{busca.trim() ? 'Nada encontrado.' : 'Nenhuma palavra ainda. Escreva o que ela quer dizer e acrescente.'}</li>
  {/each}
</ul>

<style>
  .nova { display: flex; flex-wrap: wrap; gap: 6px; }
  .nova > input { flex: 1 1 170px; }
  .campo { display: flex; flex: 1 1 200px; gap: 4px; }
  .campo input { flex: 1; }
  .aviso { margin: 0; font-size: 12.5px; color: var(--muted); }
  .topo { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
  .busca { display: flex; align-items: center; gap: 6px; flex: 1 1 260px; color: var(--muted); }
  .busca input { flex: 1; }
  .dicionario { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 3px; }
  .dicionario li { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr) 130px 26px; align-items: center; gap: 6px; }
  .qual { grid-column: 1 / -1; }
  .dicionario input { width: 100%; }
  .dicionario .palavra { font-family: var(--serif); font-size: 17px; }
</style>
