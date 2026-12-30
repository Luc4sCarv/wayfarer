<script lang="ts">
  // A língua pronta: uma ferramenta aberta por vez.
  import { ArrowLeft, BookA, Languages, Lock, PenTool, SpellCheck2, Trash2, Volume2, Wand2 } from 'lucide-svelte';
  import type { TipoDeNome } from '../../lingua/gerar';
  import { LIMITES_LINGUA, nomeDasInspiracoes, type Lingua } from '../../lingua/modelo';
  import Alfabeto from './Alfabeto.svelte';
  import Dicionario from './Dicionario.svelte';
  import Escrita from './Escrita.svelte';
  import Frase from './Frase.svelte';
  import Gramatica from './Gramatica.svelte';
  import Inventar from './Inventar.svelte';
  import Sons from './Sons.svelte';
  import Tradutor from './Tradutor.svelte';

  let { l, mudar, onvoltar, onexcluir, oncriarentrada }: {
    l: Lingua;
    mudar: (n: Lingua, chave?: string) => void;
    onvoltar: () => void;
    onexcluir: () => void;
    oncriarentrada: (nome: string, tipo: TipoDeNome) => void;
  } = $props();

  const ABAS = [
    ['dicionario', 'Dicionário', BookA],
    ['tradutor', 'Tradutor', Languages],
    ['inventar', 'Inventar', Wand2],
    ['escrita', 'Escrita', PenTool],
    ['gramatica', 'Gramática', SpellCheck2],
    ['sons', 'Sons e alfabeto', Volume2],
  ] as const;
  let aba = $state<(typeof ABAS)[number][0]>('dicionario');
  /** a frase do tradutor continua lá ao voltar */
  let frase = $state('');
</script>

<div class="painel">
  <header>
    <button type="button" class="mu-b ico" aria-label="Voltar para as línguas" title="Voltar para as línguas" onclick={onvoltar}><ArrowLeft size={16} /></button>
    <input type="text" maxlength={LIMITES_LINGUA.nome} aria-label="Nome da língua" value={l.nome}
      onchange={(e) => { const v = e.currentTarget.value.trim(); if (v) mudar({ ...l, nome: v }); else e.currentTarget.value = l.nome; }} />
    <span class="mu-vazio">De inspiração {nomeDasInspiracoes(l.inspiracoes).toLowerCase()} · {l.palavras.length} {l.palavras.length === 1 ? 'palavra' : 'palavras'}</span>
    <span class="folga"></span>
    <button type="button" class="mu-b mini" class:secreta={l.soMestre} aria-pressed={!!l.soMestre} title="Fica fora do exportar sem o que é só do mestre"
      onclick={() => { const n = { ...l }; if (n.soMestre) delete n.soMestre; else n.soMestre = true; mudar(n); }}><Lock size={12} /> Só do mestre</button>
    <button type="button" class="mu-b ico" aria-label="Mandar a língua para a lixeira" title="Mandar para a lixeira" onclick={onexcluir}><Trash2 size={15} /></button>
  </header>
  <div class="abas" role="tablist" aria-label="Ferramentas da língua">
    {#each ABAS as [id, nome, Icone] (id)}
      <button type="button" role="tab" aria-selected={aba === id} class="mu-b" class:sel={aba === id} onclick={() => (aba = id)}><Icone size={14} /> {nome}</button>
    {/each}
  </div>
  <div class="corpo">
    <div class="meio" role="tabpanel" aria-label={ABAS.find((a) => a[0] === aba)![1]}>
      {#if aba === 'dicionario'}
        <Dicionario {l} {mudar} />
      {:else if aba === 'tradutor'}
        <Tradutor {l} {mudar} bind:texto={frase} />
      {:else if aba === 'inventar'}
        <Inventar {l} {mudar} {oncriarentrada} />
      {:else if aba === 'escrita'}
        <p class="mu-vazio">Escolha uma letra e desenhe no quadrado. Ela passa a valer em todo texto escrito nesta língua.</p>
        <Escrita {l} {mudar} livre />
      {:else if aba === 'gramatica'}
        <h3>Ordem da frase</h3>
        <Frase {l} {mudar} />
        <h3>Regras</h3>
        <Gramatica {l} {mudar} />
      {:else}
        <h3>Alfabeto</h3>
        <p class="mu-vazio">Clique num som para mudar como se escreve ou se lê, pôr outro igual, juntar ou tirar.</p>
        <Alfabeto {l} {mudar} />
        <h3>Como soam as palavras novas</h3>
        <p class="mu-vazio">As palavras já gravadas não mudam. As novas seguem os sons daqui.</p>
        <Sons {l} {mudar} />
      {/if}
    </div>
  </div>
</div>

<style>
  .painel { display: flex; flex-direction: column; height: 100%; min-height: 0; }
  header { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 12px 24px 0; }
  header input { width: min(260px, 100%); font-family: var(--serif); font-size: 19px; }
  header span { font-size: 12.5px; }
  .folga { flex: 1; }
  .secreta { border-color: var(--aviso); color: var(--aviso); }
  .abas { display: flex; flex-wrap: wrap; gap: 4px; padding: 10px 24px; border-bottom: 1px solid var(--borda); }
  .abas button { border-color: transparent; background: none; }
  .abas .sel { background: var(--sel); color: var(--sage); }
  .corpo { flex: 1; min-height: 0; overflow-y: auto; }
  .meio { max-width: 760px; margin: 0 auto; padding: 14px 24px 24px; display: flex; flex-direction: column; gap: 12px; }
  h3 { margin: 4px 0 0; font-family: var(--serif); font-weight: 500; font-size: 16px; }
  .meio p { margin: 0; }
</style>
