<script lang="ts">
  // A janela "Buscar da biblioteca": tudo o que o mundo tem, por pasta, mais as imagens de Mapas e recursos (com recorte).
  // Quem abre diz o que aceita; sai uma lista (uma coisa só, quando `varios` é falso).
  import { onMount } from 'svelte';
  import { scale } from 'svelte/transition';
  import { Images, Library, Search, X } from 'lucide-svelte';
  import { dur } from '../anim';
  import { paraBusca } from '../diario/modelo';
  import { escolherImagem } from '../seletorImagem';
  import { PASTAS_PRONTAS, coisasDe, tiposEmUso, type Achado, type Coisa, type TipoCoisa } from './coisas';
  import GradeDeCoisas from './GradeDeCoisas.svelte';
  import { ICONES_DE_COISA } from './iconesDeCoisa';
  import IconeTipo from './IconeTipo.svelte';
  import type { Oficina } from './oficina.svelte';

  let { oficina, titulo = 'Buscar da biblioteca', aceita, imagens = true, varios = false, confirmar = 'Usar', fora = new Set<string>(), onescolher, onfechar }: {
    oficina: Oficina;
    titulo?: string;
    /** o que pode ser escolhido (sem isso, tudo) */
    aceita?: readonly TipoCoisa[];
    /** oferece também as imagens da Galeria do app */
    imagens?: boolean;
    varios?: boolean;
    confirmar?: string;
    /** chaves `tipo:id` que não aparecem */
    fora?: ReadonlySet<string>;
    onescolher: (l: Achado[]) => void;
    onfechar: () => void;
  } = $props();


  const aceitos = $derived<readonly TipoCoisa[]>(aceita ?? ['entrada', ...PASTAS_PRONTAS.map((p) => p.tipo)]);
  /** '' = tudo; 'mapa'...; 'e:personagem' = um tipo de entrada */
  let pasta = $state('');
  let busca = $state('');
  let marcadas = $state.raw<ReadonlySet<string>>(new Set<string>());
  let campo = $state<HTMLInputElement>();
  const chave = (c: Coisa) => `${c.tipo}:${c.id}`;

  const todas = $derived(aceitos.flatMap((t) => coisasDe(oficina, t)).filter((c) => !fora.has(chave(c))));
  const quantas = $derived.by(() => {
    const m = new Map<string, number>();
    for (const c of todas) for (const k of [c.tipo as string, ...(c.entrada ? [`e:${c.entrada}`] : [])]) m.set(k, (m.get(k) ?? 0) + 1);
    return m;
  });
  const vistas = $derived.by(() => {
    const t = paraBusca(busca);
    return todas.filter((c) => (!pasta || c.tipo === pasta || (c.entrada && pasta === `e:${c.entrada}`)) && (!t || paraBusca(`${c.nome} ${c.sub}`).includes(t)));
  });

  function clicar(c: Coisa) {
    const k = chave(c);
    if (!varios) return void (marcadas = new Set([k]));
    const s = new Set(marcadas);
    if (!s.delete(k)) s.add(k);
    marcadas = s;
  }
  function usar(l = todas.filter((c) => marcadas.has(chave(c)))) {
    if (l.length) onescolher(l);
  }
  async function daGaleria() {
    const caminho = await escolherImagem({ titulo: 'Imagem de Mapas e recursos' });
    if (caminho) onescolher([{ tipo: 'imagem', caminho }]);
  }
  onMount(() => {
    const antes = document.activeElement as HTMLElement | null;
    campo?.focus();
    return () => antes?.isConnected && antes.focus({ preventScroll: true });
  });
  function tecla(ev: KeyboardEvent) {
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); onfechar(); }
    else if (ev.key === 'Enter' && ev.target === campo) { ev.preventDefault(); if (marcadas.size) usar(); else if (vistas.length === 1) usar(vistas); }
  }
</script>

<div class="mu"><div class="mu-fundo buscar-fundo" role="presentation" onpointerdown={(e) => { if (e.target === e.currentTarget) onfechar(); }}>
  <div class="mu-modal buscar" role="dialog" aria-modal="true" aria-label={titulo} tabindex="-1" onkeydown={tecla} transition:scale={{ duration: dur(150), start: 0.97 }}>
    <header><h2><Library size={19} /> {titulo}</h2>
      <label class="procura"><Search size={14} /><input bind:this={campo} type="search" aria-label="Procurar na biblioteca" placeholder="Procurar pelo nome…" bind:value={busca} /></label>
      <button type="button" class="mu-b ico solto" aria-label="Fechar" onclick={onfechar}><X size={16} /></button>
    </header>
    <div class="corpo">
      <nav aria-label="Pastas">
        <button type="button" aria-current={pasta === '' ? 'true' : undefined} onclick={() => (pasta = '')}><Library size={14} /> <span>Tudo</span><small>{todas.length}</small></button>
        {#if aceitos.includes('entrada')}
          {#each tiposEmUso(oficina) as t (t.id)}
            <button type="button" aria-current={pasta === `e:${t.id}` ? 'true' : undefined} onclick={() => (pasta = `e:${t.id}`)}><IconeTipo tipo={t.id} tamanho={14} /> <span>{t.nome}</span><small>{quantas.get(`e:${t.id}`) ?? 0}</small></button>
          {/each}
        {/if}
        {#each PASTAS_PRONTAS.filter((p) => aceitos.includes(p.tipo)) as p (p.tipo)}
          {@const Icone = ICONES_DE_COISA[p.tipo]}
          <button type="button" aria-current={pasta === p.tipo ? 'true' : undefined} onclick={() => (pasta = p.tipo)}><Icone size={14} /> <span>{p.nome}</span><small>{quantas.get(p.tipo) ?? 0}</small></button>
        {/each}
        {#if imagens}<hr /><button type="button" class="galeria" onclick={daGaleria}><Images size={14} /> <span>Mapas e recursos</span><small>imagens</small></button>{/if}
      </nav>
      <div class="lista">
        {#if vistas.length}<GradeDeCoisas {oficina} coisas={vistas} {marcadas} onclicar={clicar} onduplo={(c) => usar([c])} />
        {:else}<p class="mu-vazio">{busca.trim() ? 'Nada com esse nome.' : 'Nada aqui ainda.'}{#if imagens} Use “Mapas e recursos” para uma imagem.{/if}</p>{/if}
      </div>
    </div>
    <div class="mu-botoes">
      <span class="mu-rotulo">{varios ? 'Dá para escolher várias.' : 'Dois cliques já usam.'}</span>
      <button type="button" class="mu-b" onclick={onfechar}>Cancelar</button>
      <button type="button" class="mu-b pri" disabled={!marcadas.size} onclick={() => usar()}>{confirmar}{varios && marcadas.size > 1 ? ` (${marcadas.size})` : ''}</button>
    </div>
  </div>
</div></div>

<style>
  .buscar-fundo { padding-top: 6vh; }
  :global(.mu .mu-modal).buscar { width: min(960px, 100%); max-width: none; height: min(640px, 86vh); max-height: none; overflow: hidden; }
  header { display: flex; align-items: center; gap: 12px; }
  h2 { display: flex; align-items: center; gap: 8px; flex: none; }
  .procura { flex: 1; display: flex; align-items: center; gap: 6px; color: var(--muted); }
  .procura input { flex: 1; }
  .corpo { flex: 1; min-height: 0; display: grid; grid-template-columns: 200px minmax(0, 1fr); gap: 14px; }
  nav, .lista { scrollbar-width: thin; }
  nav { display: flex; flex-direction: column; gap: 2px; overflow-y: auto; padding-right: 4px; }
  nav button { flex: none; display: flex; align-items: center; gap: 8px; min-height: 32px; padding: 0 8px; border: 0; border-radius: var(--raio-p); background: none; color: var(--texto); font: inherit; font-size: 13px; text-align: left; cursor: pointer; }
  nav button:hover { background: var(--hover); }
  nav button[aria-current] { background: var(--sel); color: var(--sage); }
  nav span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  nav small { color: var(--muted); font-size: 11px; }
  hr { width: 100%; margin: 6px 0; border: 0; border-top: 1px solid var(--borda); }
  .lista { min-height: 0; overflow-y: auto; padding: 3px; }
  .mu-botoes { align-items: center; }
  .mu-botoes .mu-rotulo { margin-right: auto; }
  @media (max-width: 760px) { .corpo { grid-template-columns: 150px minmax(0, 1fr); } }
</style>
