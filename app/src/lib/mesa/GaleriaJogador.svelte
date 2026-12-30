<script lang="ts">
  // Aba Artes do jogador: o que o mestre enviou, o que já apareceu no mapa nesta sessão e a galeria do computador dele.
  import { onMount } from 'svelte';
  import { FileText, Upload } from 'lucide-svelte';
  import { extensaoDaBiblioteca, urlBiblioteca } from '../arquivos';
  import { lerTudo, salvarItem, type Item } from '../biblioteca';
  import type { EnvioInfo } from '../rede/protocolo';
  import DocumentoRecebido from './DocumentoRecebido.svelte';
  import { ehDocumento, juntarPaginas } from './documentos';
  import { rotuloDaArte, versaoGaleria } from './galeria';
  import VisorArquivo from './VisorArquivo.svelte';

  let { envios, arquivos, noMapa, onpedir }: {
    envios: EnvioInfo[];
    /** conteúdo dos enviados que já chegaram: id -> URL */
    arquivos: Record<string, string>;
    /** imagens que apareceram no mapa (sem as de páginas com névoa ou luz) */
    noMapa: { id: string; url: string; nome: string }[];
    onpedir: (id: string) => void;
  } = $props();

  type Parte = 'enviados' | 'mapa' | 'minha';
  const PARTES: { id: Parte; nome: string }[] = [{ id: 'enviados', nome: 'Do mestre' }, { id: 'mapa', nome: 'No mapa' }, { id: 'minha', nome: 'Minha galeria' }];
  let parte = $state<Parte>('enviados');
  let aberto = $state<{ url: string; titulo: string; tipo: 'imagem' | 'video' | 'pdf' } | null>(null);
  /** ids das páginas do documento aberto (o conteúdo delas pode ainda estar chegando) */
  let folhas = $state.raw<{ nome: string; ids: string[] } | null>(null);
  const docs = $derived(juntarPaginas(envios).reverse());
  const prontas = $derived(folhas?.ids.filter((id) => arquivos[id]).map((id) => ({ id, url: arquivos[id] })) ?? []);
  let minhas = $state.raw<Item[]>([]);
  let erro = $state('');
  let entrada: HTMLInputElement | undefined = $state();

  // o conteúdo chega sob demanda (e de novo depois de uma reconexão)
  $effect(() => {
    for (const e of envios) if (!arquivos[e.id]) onpedir(e.id);
  });

  async function carregar() {
    try {
      minhas = (await lerTudo()).itens;
    } catch (e) {
      erro = e instanceof Error ? e.message : 'Não foi possível ler a biblioteca.';
    }
  }
  onMount(() => void carregar());
  // um documento recebido acabou de ser guardado
  $effect(() => {
    if ($versaoGaleria) void carregar();
  });
  async function enviar(e: Event) {
    const el = e.currentTarget as HTMLInputElement;
    const lista = [...(el.files ?? [])].filter((f) => extensaoDaBiblioteca(f.name));
    el.value = '';
    erro = '';
    try {
      for (const f of lista) await salvarItem('Tokens', f.name, new Uint8Array(await f.arrayBuffer()));
      await carregar();
    } catch (x) {
      erro = x instanceof Error ? x.message : 'Não foi possível guardar o arquivo.';
    }
  }
</script>

<div class="gj">
  <div class="gj-abas" role="tablist" aria-label="Galeria">
    {#each PARTES as p (p.id)}
      <button role="tab" aria-selected={parte === p.id} class:ativa={parte === p.id} onclick={() => (parte = p.id)}>{p.nome}{p.id === 'enviados' && docs.length ? ` (${docs.length})` : ''}</button>
    {/each}
  </div>
  {#if erro}<p class="gj-erro" role="alert">{erro}</p>{/if}

  {#if parte === 'enviados'}
    <ul class="gj-grade" aria-label="Enviados pelo mestre">
      {#each docs as g (g.itens[0].id)}
        {@const e = g.itens[0]}
        <li>
          <button class="gj-item" title={g.nome} aria-label={`Abrir ${g.nome}`} disabled={!arquivos[e.id]} onclick={() => ehDocumento(e.id) ? (folhas = { nome: g.nome, ids: g.itens.map((x) => x.id) }) : (aberto = { url: arquivos[e.id], titulo: e.nome, tipo: e.mime === 'application/pdf' ? 'pdf' : 'imagem' })}>
            {#if e.mime === 'application/pdf'}<span class="gj-mini"><FileText size={26} strokeWidth={1.5} /><b>PDF</b></span>
            {:else if arquivos[e.id]}<img src={arquivos[e.id]} alt="" />{:else}<span class="gj-mini">...</span>{/if}
            <span class="gj-nome">{g.nome}{#if g.itens.length > 1}<small> · {g.itens.length} páginas</small>{/if}</span>
          </button>
        </li>
      {/each}
    </ul>
    {#if !envios.length}<p class="gj-vazio">O mestre ainda não enviou nada para você.</p>{/if}
  {:else if parte === 'mapa'}
    <ul class="gj-grade" aria-label="Usadas no mapa">
      {#each noMapa as m (m.id)}
        <li>
          <button class="gj-item" title={m.nome} aria-label={`Abrir ${m.nome}`} onclick={() => (aberto = { url: m.url, titulo: m.nome, tipo: m.url.startsWith('data:video') ? 'video' : 'imagem' })}>
            {#if m.url.startsWith('data:video')}<video src={m.url} muted preload="metadata"></video>{:else}<img src={m.url} alt="" />{/if}
            <span class="gj-nome">{m.nome}</span>
          </button>
        </li>
      {/each}
    </ul>
    {#if !noMapa.length}<p class="gj-vazio">Nada ainda.</p>{/if}
    <p class="gj-vazio">Imagens que já apareceram para você nesta sessão. Páginas com névoa ou luz não entram, para não mostrar o que está escondido.</p>
  {:else}
    <button class="gj-env" onclick={() => entrada?.click()}><Upload size={14} /> Adicionar do computador</button>
    <input class="gj-oculto" type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,.pdf" aria-label="Escolher arquivos para a minha galeria" bind:this={entrada} onchange={enviar} />
    <ul class="gj-grade" aria-label="Minha galeria">
      {#each minhas as i (i.caminho)}
        <li>
          <button class="gj-item" title={i.nome} aria-label={`Abrir ${rotuloDaArte(i)}`} onclick={() => (aberto = { url: urlBiblioteca(i.caminho), titulo: rotuloDaArte(i), tipo: i.tipo })}>
            {#if i.tipo === 'pdf'}<span class="gj-mini"><FileText size={26} strokeWidth={1.5} /><b>PDF</b></span>
            {:else if i.tipo === 'video'}<video src={urlBiblioteca(i.caminho)} muted preload="metadata"></video>
            {:else}<img src={urlBiblioteca(i.caminho)} alt="" loading="lazy" />{/if}
            <span class="gj-nome">{rotuloDaArte(i)}</span>
          </button>
        </li>
      {/each}
    </ul>
    {#if !minhas.length}<p class="gj-vazio">Sua galeria está vazia. Ela fica só no seu computador.</p>{/if}
  {/if}
</div>
{#if folhas && prontas.length}<DocumentoRecebido paginas={prontas} total={folhas.ids.length} titulo={folhas.nome} onfechar={() => (folhas = null)} />
{:else if aberto}<VisorArquivo url={aberto.url} titulo={aberto.titulo} tipo={aberto.tipo} onfechar={() => (aberto = null)} />{/if}

<style>
  .gj { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; font-size: 12.5px; color: var(--texto); }
  .gj-abas { display: flex; gap: 4px; flex-wrap: wrap; }
  .gj-abas button { flex: 1; padding: 6px 4px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto-2); cursor: pointer; font: inherit; white-space: nowrap; }
  .gj-abas button.ativa { background: var(--sage-escuro); color: var(--sage); font-weight: 600; }
  .gj-grade { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 6px; }
  .gj-item { width: 100%; display: flex; flex-direction: column; gap: 3px; padding: 4px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); color: var(--texto); cursor: pointer; }
  .gj-item:hover { background: var(--hover); }
  .gj-item img, .gj-item video, .gj-mini { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: var(--raio-p); background: var(--superf-2); }
  .gj-mini { display: grid; place-content: center; justify-items: center; color: var(--texto-2); }
  .gj-mini b { font-size: 10px; letter-spacing: 0.12em; color: var(--erro); }
  .gj-nome { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; text-align: center; }
  .gj-env { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 7px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); cursor: pointer; font: inherit; }
  .gj-oculto { display: none; }
  .gj-vazio { margin: 0; color: var(--muted); line-height: 1.5; }
  .gj-erro { margin: 0; color: var(--erro); }
</style>
