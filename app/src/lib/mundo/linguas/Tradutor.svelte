<script lang="ts">
  // Do português para a língua, palavra por palavra, na ordem e com as regras dela. O que falta aparece para criar.
  import { Plus } from 'lucide-svelte';
  import { darPalavra, sugerir, type Classe, type Lingua } from '../../lingua/modelo';
  import { textoTraduzido, traduzir } from '../../lingua/traduzir';
  import Escrito from './Escrito.svelte';

  let { l, mudar, texto = $bindable('') }: { l: Lingua; mudar: (n: Lingua, chave?: string) => void; texto?: string } = $props();

  const t = $derived(traduzir(l, texto));
  const saida = $derived(textoTraduzido(t));
  const pecas = $derived(t.frases.flat());
  const criar = (significado: string, classe: Classe) => mudar(darPalavra(l, significado, classe, sugerir(l, significado, classe)));
</script>

<label class="entrada">Em português
  <textarea aria-label="Frase em português" rows="2" maxlength="600" placeholder="Ex.: quem é você? a minha espada está na casa de João" bind:value={texto}></textarea>
</label>
{#if pecas.length}
  <div class="saida" aria-label="Tradução">
    <p class="frase">{saida}</p>
    {#if Object.keys(l.letras).length}<p><Escrito texto={saida} letras={l.letras} tamanho={30} /></p>{/if}
  </div>
  <ul class="pecas" aria-label="Palavra por palavra">
    {#each pecas as p, i (i)}
      <li class:falta={p.falta} class:solta={p.solta}><b>{p.falta ? '?' : p.palavra}</b><span>{p.portugues}</span>{#if p.marcas.length}<small>{p.marcas.join(', ')}</small>{/if}</li>
    {/each}
  </ul>
  {#if t.faltam.length}
    <div class="faltam" role="group" aria-label="Palavras que faltam">
      <span>Faltam no dicionário:</span>
      {#each t.faltam as f (f.significado)}
        <button type="button" class="mu-b mini" aria-label={`Criar ${f.significado}`} onclick={() => criar(f.significado, f.classe)}><Plus size={12} /> {f.significado}</button>
      {/each}
      {#if t.faltam.length > 1}<button type="button" class="mu-b mini pri" onclick={() => mudar(t.faltam.reduce((n, f) => darPalavra(n, f.significado, f.classe, sugerir(n, f.significado, f.classe)), l))}>Criar todas</button>{/if}
    </div>
  {/if}
{:else}
  <p class="mu-vazio">Escreva uma frase simples. Artigos (o, a, um) somem; plural, passado, futuro e “não” usam as regras da língua; nomes de gente e de lugar ficam como estão.</p>
{/if}

<style>
  .entrada { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--muted); }
  textarea { width: 100%; box-sizing: border-box; padding: 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 14px; resize: vertical; }
  .saida p { margin: 0; }
  .frase { font-family: var(--serif); font-size: 24px; overflow-wrap: anywhere; }
  .pecas { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
  .pecas li { display: flex; flex-direction: column; align-items: center; gap: 1px; padding: 5px 10px; border: 1px solid var(--borda); border-radius: var(--raio-p); }
  .pecas li.falta { border-style: dashed; border-color: var(--erro); }
  .pecas li.solta { border-color: transparent; }
  .pecas b { font-family: var(--serif); font-weight: 500; font-size: 17px; }
  .pecas span, .pecas small { color: var(--muted); font-size: 12px; }
  .faltam { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: 13px; }
</style>
