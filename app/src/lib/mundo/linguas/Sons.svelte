<script lang="ts">
  // Como a língua soa: suave ou dura, curta ou longa, com exemplos na hora.
  import { RefreshCw } from 'lucide-svelte';
  import { gerarPalavra, sorteador } from '../../lingua/gerar';
  import { inspiracao } from '../../lingua/inspiracoes';
  import { fonoDaLingua, type Lingua } from '../../lingua/modelo';

  let { l, mudar }: { l: Lingua; mudar: (n: Lingua, chave?: string) => void } = $props();

  let vez = $state(0);
  const exemplos = $derived.by(() => {
    const f = fonoDaLingua(l);
    const r = sorteador(`${l.semente}:exemplos:${vez}`);
    return Array.from({ length: 12 }, () => gerarPalavra(f, r));
  });
  const ler = $derived(l.inspiracoes.map((i) => inspiracao(i)?.ler).filter(Boolean).join(' '));
  const sons = (parte: Partial<Lingua['sons']>) => mudar({ ...l, sons: { ...l.sons, ...parte } }, 'sons');
</script>

<div class="sons">
  <label><span>Suave</span><input type="range" min="-1" max="1" step="0.25" aria-label="Suave ou dura" value={l.sons.dureza} oninput={(e) => sons({ dureza: Number(e.currentTarget.value) })} /><span>Dura</span></label>
  <label><span>Palavras curtas</span><input type="range" min="-1" max="1" step="0.25" aria-label="Palavras curtas ou longas" value={l.sons.tamanho} oninput={(e) => sons({ tamanho: Number(e.currentTarget.value) })} /><span>Palavras longas</span></label>
</div>
<ul class="exemplos" aria-label="Exemplos de palavras">
  {#each exemplos as p, i (i)}<li>{p}</li>{/each}
</ul>
<p class="baixo"><button type="button" class="mu-b mini" onclick={() => vez++}><RefreshCw size={12} /> Outros exemplos</button>{#if ler}<span>Como ler: {ler}</span>{/if}</p>

<style>
  .sons { display: flex; flex-direction: column; gap: 10px; }
  label { display: grid; grid-template-columns: 120px 1fr 120px; align-items: center; gap: 12px; font-size: 13px; }
  label span:first-child { text-align: right; }
  input[type='range'] { width: 100%; accent-color: var(--sage); }
  .exemplos { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 6px 12px; font-family: var(--serif); font-size: 19px; }
  .exemplos li { overflow-wrap: anywhere; }
  .baixo { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin: 0; font-size: 12px; color: var(--muted); }
</style>
