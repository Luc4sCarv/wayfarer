<script lang="ts">
  // A ordem da frase: três cartões (Sujeito, Verbo, Objeto) que se arrastam, com um exemplo.
  import { ChevronLeft, ChevronRight, GripVertical } from 'lucide-svelte';
  import { adjetivoDe, fraseExemplo, ordemDe, palavraAtual, type Lingua } from '../../lingua/modelo';
  import type { Ordem } from '../../lingua/inspiracoes';

  let { l, mudar }: { l: Lingua; mudar: (n: Lingua, chave?: string) => void } = $props();

  const NOMES = { S: ['Sujeito', 'quem faz'], V: ['Verbo', 'o que faz'], O: ['Objeto', 'em quem ou no quê'] } as const;
  type Papel = keyof typeof NOMES;
  const ordem = $derived([...ordemDe(l)] as Papel[]);
  const frase = $derived(fraseExemplo(l));
  const lado = $derived(adjetivoDe(l));
  const pedraGrande = $derived([palavraAtual(l, 'pedra', 'substantivo'), palavraAtual(l, 'grande', 'adjetivo')]);

  function por(papel: Papel, lugar: number) {
    const n = ordem.filter((p) => p !== papel);
    n.splice(Math.max(0, Math.min(2, lugar)), 0, papel);
    if (n.join('') !== ordem.join('')) mudar({ ...l, ordem: n.join('') as Ordem });
  }

  let arrastando = $state<Papel | null>(null);
  let lista = $state<HTMLOListElement>();
  function pegar(ev: PointerEvent, p: Papel) {
    if (ev.button !== 0 || (ev.target as Element).closest('button')) return;
    ev.preventDefault();
    arrastando = p;
    try { (ev.currentTarget as Element).setPointerCapture(ev.pointerId); } catch { /* ponteiro sintético */ }
  }
  function mover(ev: PointerEvent) {
    if (!arrastando || !lista) return;
    // o cartão vai para o lugar em cujo meio o mouse está
    const cartoes = [...lista.children].map((c) => c.getBoundingClientRect());
    const i = cartoes.findIndex((r) => ev.clientX >= r.left && ev.clientX <= r.right);
    if (i >= 0) por(arrastando, i);
  }
  const soltar = () => (arrastando = null);
</script>

<ol class="ordem" bind:this={lista} aria-label="Ordem da frase">
  {#each ordem as p, i (p)}
    <li class:levando={arrastando === p} onpointerdown={(e) => pegar(e, p)} onpointermove={mover} onpointerup={soltar} onpointercancel={soltar}>
      <span class="pega" aria-hidden="true"><GripVertical size={14} /></span>
      <span class="texto"><strong>{NOMES[p][0]}</strong><small>{NOMES[p][1]}</small></span>
      <span class="setas">
        <button type="button" class="mu-b ico mini" aria-label={`${NOMES[p][0]} antes`} title="Para antes" disabled={i === 0} onclick={() => por(p, i - 1)}><ChevronLeft size={13} /></button>
        <button type="button" class="mu-b ico mini" aria-label={`${NOMES[p][0]} depois`} title="Para depois" disabled={i === 2} onclick={() => por(p, i + 1)}><ChevronRight size={13} /></button>
      </span>
    </li>
  {/each}
</ol>
<div class="exemplo">
  <p class="pt">Em português: <em>gente vê pedra</em></p>
  <p class="frase" aria-label="Exemplo na língua">
    {#each frase as f (f.papel)}<span><b>{f.palavra}</b><small>{f.portugues}</small></span>{/each}
  </p>
</div>
<div class="adjetivo">
  <label>O adjetivo vem
    <select aria-label="Lugar do adjetivo" value={lado} onchange={(e) => mudar({ ...l, adjetivo: e.currentTarget.value as 'antes' | 'depois' })}>
      <option value="depois">depois: pedra grande</option>
      <option value="antes">antes: grande pedra</option>
    </select>
  </label>
  <b aria-label="Exemplo do adjetivo">{(lado === 'depois' ? pedraGrande : [...pedraGrande].reverse()).join(' ')}</b>
</div>

<style>
  .ordem { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  li { display: flex; align-items: center; gap: 8px; padding: 10px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); cursor: grab; touch-action: none; user-select: none; }
  li.levando { cursor: grabbing; border-color: var(--sage); background: var(--sel); }
  .pega { color: var(--muted); display: flex; }
  .texto { flex: 1; display: flex; flex-direction: column; }
  small { color: var(--muted); font-size: 11.5px; }
  .setas { display: flex; gap: 2px; }
  .exemplo { display: flex; flex-direction: column; gap: 6px; }
  .pt { margin: 0; color: var(--muted); font-size: 13px; }
  .frase { display: flex; flex-wrap: wrap; gap: 18px; margin: 0; }
  .frase span { display: flex; flex-direction: column; align-items: center; }
  .adjetivo { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 18px; font-size: 13px; }
  .adjetivo label { display: flex; align-items: center; gap: 8px; }
  .adjetivo b { font-family: var(--serif); font-weight: 500; font-size: 19px; }
  .frase b { font-family: var(--serif); font-weight: 500; font-size: 24px; }
</style>
