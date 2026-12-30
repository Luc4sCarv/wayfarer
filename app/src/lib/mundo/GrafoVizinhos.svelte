<script lang="ts">
  // O grafo pequeno de uma entrada: ela no meio e quem está ligado a ela em volta. Cada vizinho é um botão.
  import { Waypoints } from 'lucide-svelte';
  import { urlBiblioteca } from '../arquivos';
  import { visualDoTipo } from './icones';
  import type { Entrada } from './modelo';
  import { citacoesDe } from './nomes';
  import type { Oficina } from './oficina.svelte';

  let { oficina, id, onabrir, onvernografo }: {
    oficina: Oficina;
    id: string;
    onabrir: (id: string) => void;
    onvernografo: (id: string) => void;
  } = $props();

  const MAX = 12;
  const L = 640;
  const uid = $props.id();

  interface Vizinho {
    e: Entrada;
    rotulo: string;
    relacao: boolean;
  }
  const centro = $derived(oficina.entradas.get(id)!);
  const vizinhos = $derived.by(() => {
    const r = new Map<string, Vizinho>();
    for (const p of oficina.relacoes.get(id) ?? []) {
      const ja = r.get(p.outro.id);
      if (ja) ja.rotulo = `${ja.rotulo}, ${p.rotulo}`;
      else r.set(p.outro.id, { e: p.outro, rotulo: p.rotulo, relacao: true });
    }
    const rec = oficina.reconhecedor;
    // o que só está em "Só do mestre" não aparece aqui (no grafo, há uma caixa nos filtros)
    const citadas = citacoesDe(centro, rec).publicas;
    for (const e of oficina.vivas) {
      if (e.id === id || r.has(e.id)) continue;
      if (citadas.has(e.id)) r.set(e.id, { e, rotulo: 'cita', relacao: false });
      else if (citacoesDe(e, rec).publicas.has(id)) r.set(e.id, { e, rotulo: 'é citado por', relacao: false });
    }
    return [...r.values()];
  });
  const visiveis = $derived(vizinhos.slice(0, MAX));
  // poucos vizinhos pedem menos altura
  const A = $derived(visiveis.length <= 2 ? 150 : visiveis.length <= 6 ? 250 : 320);
  const pontos = $derived(
    visiveis.map((v, i) => {
      const n = visiveis.length;
      // com um ou dois, ficam dos lados; com mais, numa elipse a partir de cima
      const a = n <= 2 ? i * Math.PI : -Math.PI / 2 + (i * 2 * Math.PI) / n;
      return { ...v, x: L / 2 + Math.cos(a) * (n <= 2 ? 190 : 240), y: A / 2 - 8 + Math.sin(a) * (A / 2 - 40) };
    }),
  );
  const curto = (s: string, n = 22) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
  const tecla = (ev: KeyboardEvent, outro: string) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      onabrir(outro);
    }
  };
</script>

{#snippet fundo(x: number, y: number, w: number, h: number)}
  <rect class="fundo" x={x - w / 2 - 3} {y} width={w + 6} height={h} rx="5" />
{/snippet}

{#snippet bolinha(e: Entrada, x: number, y: number, r: number)}
  {@const v = visualDoTipo(e.tipo)}
  {@const img = e.imagem ? urlBiblioteca(e.imagem) : ''}
  <circle cx={x} cy={y} {r} fill={v.cor} />
  {#if img}
    <clipPath id={`${uid}-${e.id}`}><circle cx={x} cy={y} {r} /></clipPath>
    <image href={img} x={x - r} y={y - r} width={r * 2} height={r * 2} preserveAspectRatio="xMidYMid slice" clip-path={`url(#${uid}-${e.id})`} />
    <circle cx={x} cy={y} {r} fill="none" stroke={v.cor} stroke-width="2.5" />
  {:else}
    <path d={v.d} transform={`translate(${x - r * 0.6} ${y - r * 0.6}) scale(${(r * 1.2) / 24})`} fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" />
  {/if}
{/snippet}

{#if vizinhos.length}
  <section aria-label="Em volta desta entrada">
    <header>
      <h3><Waypoints size={15} /> Em volta</h3>
      <button type="button" class="mu-b mini" onclick={() => onvernografo(id)}>Ver no grafo</button>
    </header>
    <svg viewBox={`0 0 ${L} ${A}`} role="group" aria-label={`Ligações de ${centro.nome}`}>
      {#each pontos as p (p.e.id)}
        <line x1={L / 2} y1={A / 2 - 8} x2={p.x} y2={p.y} class:mencao={!p.relacao} />
      {/each}
      {#each pontos as p (p.e.id)}
        <g role="button" tabindex="0" aria-label={`Abrir ${p.e.nome} (${p.rotulo})`} onclick={() => onabrir(p.e.id)} onkeydown={(ev) => tecla(ev, p.e.id)}>
          <title>{p.rotulo} {p.e.nome}</title>
          {@render fundo(p.x, p.y + 20, Math.max(curto(p.e.nome).length * 7, curto(p.rotulo, 30).length * 5.6), 29)}
          {@render bolinha(p.e, p.x, p.y, 17)}
          <text x={p.x} y={p.y + 31} class="nome">{curto(p.e.nome)}</text>
          <text x={p.x} y={p.y + 44} class="rotulo">{curto(p.rotulo, 30)}</text>
        </g>
      {/each}
      {@render fundo(L / 2, A / 2 + 19, curto(centro.nome, 30).length * 7.6, 18)}
      {@render bolinha(centro, L / 2, A / 2 - 8, 25)}
      <text x={L / 2} y={A / 2 + 32} class="nome centro">{curto(centro.nome, 30)}</text>
    </svg>
    {#if vizinhos.length > MAX}<p class="mu-vazio">E mais {vizinhos.length - MAX}. Veja todos em “Ver no grafo”.</p>{/if}
  </section>
{/if}

<style>
  section { display: flex; flex-direction: column; gap: 8px; }
  header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  h3 { display: flex; align-items: center; gap: 6px; margin: 0; font-family: var(--serif); font-weight: 500; font-size: 15px; }
  svg { width: 100%; height: auto; max-height: 340px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--campo); overflow: visible; }
  line { stroke: var(--muted); stroke-width: 1.6; opacity: 0.55; }
  line.mencao { stroke-width: 0.8; opacity: 0.45; }
  g { cursor: pointer; outline: none; }
  g:hover circle:first-of-type, g:focus-visible circle:first-of-type { stroke: var(--sage); stroke-width: 5; }
  g:hover .nome, g:focus-visible .nome { fill: var(--sage); text-decoration: underline; }
  text { text-anchor: middle; fill: var(--texto); font-size: 12px; paint-order: stroke; stroke: var(--campo); stroke-width: 3px; stroke-linejoin: round; }
  .nome { font-weight: 600; }
  .rotulo { fill: var(--muted); font-size: 10.5px; }
  .centro { font-size: 13px; }
  .fundo { fill: var(--campo); }
  p { margin: 0; font-size: 12.5px; }
</style>
