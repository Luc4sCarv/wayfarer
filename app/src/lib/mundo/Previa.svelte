<script lang="ts">
  // Um pedacinho de cada coisa do mundo: a imagem da entrada, o mapa em miniatura, o começo do texto, a folha, as letras.
  // Só o que é público aparece aqui (um mural pode ser mostrado aos jogadores).
  import { CalendarDays, Clock, Languages, Network, Waypoints } from 'lucide-svelte';
  import { urlBiblioteca } from '../arquivos';
  import { comecoDoLivro, type Coisa } from './coisas';
  import IconeTipo from './IconeTipo.svelte';
  import { visualDoTipo } from './icones';
  import Escrito from './linguas/Escrito.svelte';
  import { semMestreNoTexto } from './livro';
  import { miniaturaDoMapa } from './mapaMiniatura';
  import type { Oficina } from './oficina.svelte';
  import { semPecasDoMestre } from './pagina/folha';
  import Miniatura from './pagina/Miniatura.svelte';
  import { textoPlano } from './texto';

  let { oficina, coisa, l, a }: { oficina: Oficina; coisa: Pick<Coisa, 'tipo' | 'id'>; l: number; a: number } = $props();

  const entrada = $derived(coisa.tipo === 'entrada' ? oficina.entradas.get(coisa.id) : undefined);
  const quadro = $derived(coisa.tipo === 'mural' || coisa.tipo === 'fluxo' ? oficina.estado.murais.get(coisa.id) : undefined);
  const mapa = $derived(coisa.tipo === 'mapa' ? oficina.estado.mapas.get(coisa.id) : undefined);
  const livro = $derived(coisa.tipo === 'documento' ? oficina.estado.livros.get(coisa.id) : undefined);
  const lingua = $derived(coisa.tipo === 'lingua' ? oficina.estado.linguas.get(coisa.id) : undefined);
  const caixa = $derived.by(() => {
    const n = quadro?.nos ?? [];
    if (!n.length) return null;
    const x = Math.min(...n.map((i) => i.x)), y = Math.min(...n.map((i) => i.y));
    return { x: x - 20, y: y - 20, w: Math.max(...n.map((i) => i.x + i.w)) - x + 40, h: Math.max(...n.map((i) => i.y + i.h)) - y + 40 };
  });
  const pontos = $derived.by(() => {
    if (coisa.tipo !== 'visao' || coisa.id !== 'grafo') return null;
    const p = oficina.vivas.flatMap((e) => {
      const q = oficina.fixos.get(e.id) ?? oficina.soltos.get(e.id);
      return q ? [{ x: q[0], y: q[1], cor: visualDoTipo(e.tipo).cor }] : [];
    });
    if (!p.length) return null;
    const x = Math.min(...p.map((i) => i.x)) - 20, y = Math.min(...p.map((i) => i.y)) - 20;
    return { p, vb: `${x} ${y} ${Math.max(...p.map((i) => i.x)) - x + 20} ${Math.max(...p.map((i) => i.y)) - y + 20}` };
  });
  const textoDaFolha = $derived(livro ? livro.capitulos.filter((c) => !c.apagadoEm).slice(0, 1).map((c) => semMestreNoTexto(oficina.textos.get(c.id)?.texto ?? '')).join('') : '');
</script>

<span class="previa" style:width={`${l}px`} style:height={`${a}px`} aria-hidden="true">
  {#if entrada}
    {#if entrada.imagem && urlBiblioteca(entrada.imagem)}<img class="retrato" src={urlBiblioteca(entrada.imagem)} alt="" draggable="false" loading="lazy" decoding="async" />
    {:else if entrada.texto}<span class="texto">{textoPlano(entrada.texto).slice(0, 200)}</span>
    {:else}<IconeTipo tipo={entrada.tipo} tamanho={34} />{/if}
  {:else if mapa}
    {#await miniaturaDoMapa(mapa)}<span class="espera"></span>{:then url}<img src={url} alt="" draggable="false" />{:catch}<span class="espera"></span>{/await}
  {:else if caixa}
    <svg viewBox={`${caixa.x} ${caixa.y} ${caixa.w} ${caixa.h}`}>
      {#each quadro!.ligacoes as li (li.id)}
        {@const p = quadro!.nos.find((n) => n.id === li.a)}
        {@const q = quadro!.nos.find((n) => n.id === li.b)}
        {#if p && q}<line x1={p.x + p.w / 2} y1={p.y + p.h / 2} x2={q.x + q.w / 2} y2={q.y + q.h / 2} />{/if}
      {/each}
      {#each quadro!.nos as n (n.id)}<rect class={`q-${n.tipo}`} x={n.x} y={n.y} width={n.w} height={n.h} rx={n.forma === 'inicio' ? n.h / 2 : 10} />{/each}
    </svg>
  {:else if livro?.folha}
    <Miniatura folha={semPecasDoMestre(livro.folha)} paginas={livro.capitulos.filter((c) => !c.apagadoEm).length} texto={textoDaFolha} estilos={oficina.meta.estilos ?? []} {l} {a} />
  {:else if coisa.tipo === 'texto'}
    <span class="texto pagina">{comecoDoLivro(oficina, coisa.id) || 'Sem texto ainda.'}</span>
  {:else if lingua}
    <span class="lingua"><Escrito texto={lingua.palavras.slice(0, 4).map((p) => p.palavra).join(' ') || lingua.nome} letras={lingua.letras} tamanho={Math.max(16, a / 5)} /></span>
  {:else if pontos}
    <svg viewBox={pontos.vb}>{#each pontos.p as p, i (i)}<circle cx={p.x} cy={p.y} r="9" fill={p.cor} />{/each}</svg>
  {:else if coisa.id === 'calendario'}<CalendarDays size={34} />
  {:else if coisa.id === 'cartoes'}<Clock size={34} />
  {:else if coisa.tipo === 'lingua'}<Languages size={34} />
  {:else if coisa.id === 'grafo'}<Waypoints size={34} />
  {:else}<Network size={34} />{/if}
</span>

<style>
  .previa { display: flex; align-items: center; justify-content: center; overflow: hidden; color: var(--muted); background: var(--campo); pointer-events: none; }
  img { width: 100%; height: 100%; object-fit: cover; }
  .retrato { object-position: 50% 10%; }
  svg:not(:global(.lucide)) { width: 100%; height: 100%; padding: 8px; box-sizing: border-box; }
  rect { fill: var(--superf-2); stroke: var(--borda-forte); stroke-width: 3; }
  rect.q-grupo { fill: none; stroke-dasharray: 12 8; }
  rect.q-imagem { fill: var(--chip); }
  line { stroke: var(--muted); stroke-width: 3; }
  .texto { width: 100%; height: 100%; box-sizing: border-box; padding: 10px 12px; overflow: hidden; color: var(--texto-2); font-size: 11.5px; line-height: 1.45; text-align: left; white-space: pre-line; overflow-wrap: anywhere; }
  .pagina { font-family: var(--serif); background: var(--superf); }
  .lingua { padding: 8px; color: var(--texto); text-align: center; }
  .espera { width: 100%; height: 100%; background: linear-gradient(135deg, var(--arte-a), var(--arte-b)); }
</style>
