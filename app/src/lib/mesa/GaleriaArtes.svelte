<script lang="ts">
  // Galeria de imagens da biblioteca (a mesma de "Mapas e recursos"), usada na aba Artes e na gaveta flutuante da mesa.
  // Fluxo: clicar numa arte a coloca na mesa (centro da visão); arrastar (com o ponteiro, não o arrastar do HTML) solta onde
  // o mouse parar no mapa; Shift = fundo. "Adicionar" guarda o arquivo na biblioteca e já o coloca na mesa.
  import { onMount } from 'svelte';
  import { FileText, Search, Send, Upload } from 'lucide-svelte';
  import { ehNomeDeVideo } from './midia';
  import { extensaoDaBiblioteca, urlBiblioteca, type Imagem } from '../arquivos';
  import { lerTudo, pastasPlanas, salvarItem, type Item, type PastaPlana } from '../biblioteca';
  import VisorPdf from '../inicio/VisorPdf.svelte';
  import { LIMIAR_ARRASTO_ARTE, avisarMudancaGaleria, filtrarArtes, rotuloDaArte, versaoGaleria } from './galeria';

  let { onadicionar, onsoltar, rotulo = 'Galeria de artes', alto = '', onmenu, onmenupdf, envio, onenviarjogadores, onenviada, dica = 'Clique para colocar, arraste até o mapa. Shift = fundo.' }: {
    /** botão direito numa arte (posição na janela); ausente = sem menu */
    onmenu?: (a: Imagem, x: number, y: number) => void;
    /** botão direito num PDF */
    onmenupdf?: (a: Imagem, x: number, y: number) => void;
    /** botão "Enviar" no cartão: 'sem-mesa' = aparece desligado; null = esse arquivo não se envia */
    envio?: (a: Imagem) => 'sim' | 'sem-mesa' | null;
    onenviarjogadores?: (a: Imagem) => void;
    /** arquivo recém-enviado do computador (ausente = o mesmo que o clique) */
    onenviada?: (a: Imagem) => void;
    /** o que a dica da miniatura diz sobre clicar e arrastar */
    dica?: string;
    /** clique numa arte (ou envio de um arquivo): coloca no centro da visão */
    onadicionar: (a: Imagem, shift: boolean) => void;
    /** soltou a arte em (x, y) da janela; quem usa decide se caiu no mapa */
    onsoltar: (a: Imagem, x: number, y: number, shift: boolean) => void;
    rotulo?: string;
    alto?: string;
  } = $props();

  let artes = $state.raw<Imagem[]>([]);
  let pastas = $state.raw<PastaPlana[]>([]);
  let pdfs = $state.raw<Item[]>([]);
  let pdfAberto = $state<Item | null>(null);
  let busca = $state('');
  let categoria = $state('');
  let erro = $state('');
  let carregando = $state(true);
  let entrada: HTMLInputElement | undefined = $state();
  let fantasma = $state<{ x: number; y: number; url: string; nome: string; video: boolean } | null>(null);
  let sobre = $state(false);

  // com mais de uma pasta principal, o seletor agrupa por ela (Biblioteca, depois as outras)
  const grupos = $derived.by(() => {
    const m = new Map<string, PastaPlana[]>();
    for (const p of pastas) m.set(p.grupo, [...(m.get(p.grupo) ?? []), p]);
    return [...m].map(([nome, itens]) => ({ nome, itens }));
  });
  const visiveis = $derived(filtrarArtes(artes, busca, categoria));
  const pdfsVisiveis = $derived(filtrarArtes(pdfs.map((p) => ({ nome: p.nome, categoria: p.pasta, caminho: p.caminho })), busca, categoria));

  async function carregar() {
    try {
      const { arvore, itens } = await lerTudo();
      pastas = pastasPlanas(arvore);
      artes = itens.filter((i) => i.tipo === 'imagem' || i.tipo === 'video').map((i) => ({ nome: i.nome, categoria: i.pasta, caminho: i.caminho }));
      pdfs = itens.filter((i) => i.tipo === 'pdf');
      if (categoria && !pastas.some((p) => p.pasta === categoria)) categoria = '';
      erro = '';
    } catch (e) {
      erro = e instanceof Error ? e.message : 'Não foi possível ler a biblioteca.';
    } finally {
      carregando = false;
    }
  }
  onMount(() => void carregar());
  let primeira = true;
  $effect(() => {
    void $versaoGaleria;
    if (primeira) primeira = false;
    else void carregar();
  });

  // arrastar uma miniatura até o mapa
  let arrastou = false;
  function apertou(e: PointerEvent, a: Imagem) {
    if (e.button !== 0) return;
    const x0 = e.clientX;
    const y0 = e.clientY;
    let movendo = false;
    arrastou = false;
    const mexer = (ev: PointerEvent) => {
      if (!movendo && Math.hypot(ev.clientX - x0, ev.clientY - y0) < LIMIAR_ARRASTO_ARTE) return;
      movendo = arrastou = true;
      fantasma = { x: ev.clientX, y: ev.clientY, url: urlBiblioteca(a.caminho), nome: rotuloDaArte(a), video: ehNomeDeVideo(a.nome) };
    };
    const fim = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', mexer);
      window.removeEventListener('pointerup', fim);
      window.removeEventListener('pointercancel', fim);
      fantasma = null;
      if (movendo && ev.type === 'pointerup') onsoltar(a, ev.clientX, ev.clientY, ev.shiftKey);
    };
    window.addEventListener('pointermove', mexer);
    window.addEventListener('pointerup', fim);
    window.addEventListener('pointercancel', fim);
  }
  function clicou(e: MouseEvent, a: Imagem) {
    if (arrastou) {
      arrastou = false;
      return;
    }
    onadicionar(a, e.shiftKey);
  }

  async function enviar(arquivos: File[]) {
    const imgs = arquivos.filter((f) => extensaoDaBiblioteca(f.name));
    if (!imgs.length) {
      erro = 'Escolha uma imagem (PNG, JPG, WEBP ou GIF) ou um PDF.';
      return;
    }
    erro = '';
    try {
      const destino = categoria || (pastas.some((p) => p.pasta === 'Tokens') ? 'Tokens' : (pastas[0]?.pasta ?? 'Tokens'));
      const salvas: Item[] = [];
      for (const f of imgs) salvas.push(await salvarItem(destino, f.name, new Uint8Array(await f.arrayBuffer())));
      avisarMudancaGaleria();
      if (salvas.length === 1 && salvas[0].tipo === 'imagem') {
        const nova = { nome: salvas[0].nome, categoria: salvas[0].pasta, caminho: salvas[0].caminho };
        if (onenviada) onenviada(nova);
        else onadicionar(nova, false);
      }
    } catch (e) {
      erro = e instanceof Error ? e.message : 'Não foi possível guardar a imagem.';
    }
  }
  function escolheu(e: Event) {
    const el = e.currentTarget as HTMLInputElement;
    const l = [...(el.files ?? [])];
    el.value = '';
    if (l.length) void enviar(l);
  }
  function soltouArquivos(e: DragEvent) {
    sobre = false;
    const l = [...(e.dataTransfer?.files ?? [])];
    if (!l.length) return;
    e.preventDefault();
    e.stopPropagation();
    void enviar(l);
  }
</script>

{#snippet botaoEnviar(a: Imagem)}
  {@const e = envio?.(a)}
  {#if e}
    <button type="button" class="enviar-j" disabled={e !== 'sim'} title={e === 'sim' ? 'Enviar aos jogadores' : 'Abra a mesa aos jogadores para enviar'} aria-label={`Enviar ${rotuloDaArte(a)} aos jogadores`} onclick={() => onenviarjogadores?.(a)}><Send size={11} /> Enviar</button>
  {/if}
{/snippet}

<div
  class="gal"
  class:sobre
  role="region"
  aria-label={rotulo}
  style={alto ? `max-height:${alto}` : ''}
  ondragover={(e) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); e.stopPropagation(); sobre = true; } }}
  ondragleave={() => (sobre = false)}
  ondrop={soltouArquivos}
>
  <div class="topo">
    <label class="busca"><Search size={14} /><input type="search" placeholder="Buscar imagem..." aria-label="Buscar imagem" bind:value={busca} /></label>
    <button class="env" title="Adicionar imagem do computador (fica na biblioteca e entra na mesa)" aria-label="Adicionar imagem do computador" onclick={() => entrada?.click()}><Upload size={14} /> Adicionar</button>
    <input class="oculto" type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif,video/webm,video/mp4,.webm,.mp4,application/pdf,.pdf" bind:this={entrada} onchange={escolheu} aria-label="Escolher imagens para a biblioteca" />
  </div>
  {#if pastas.length > 1}
    <select class="cat" aria-label="Pasta" bind:value={categoria}>
      <option value="">Todas as pastas</option>
      {#each grupos as gr (gr.nome)}
        {#if grupos.length > 1}
          <optgroup label={gr.nome}>{#each gr.itens as p (p.pasta)}<option value={p.pasta}>{'\u00a0\u00a0'.repeat(p.nivel)}{p.nome}</option>{/each}</optgroup>
        {:else}
          {#each gr.itens as p (p.pasta)}<option value={p.pasta}>{'\u00a0\u00a0'.repeat(p.nivel)}{p.nome}</option>{/each}
        {/if}
      {/each}
    </select>
  {/if}
  {#if erro}<p class="erro" role="alert">{erro}</p>{/if}
  <ul class="grade" aria-label="Imagens">
    {#each visiveis as a (a.caminho)}
      <li>
        <button class="arte" title={`${rotuloDaArte(a)} (${a.categoria}). ${dica}`} aria-label={`Arte ${rotuloDaArte(a)}`} onpointerdown={(e) => apertou(e, a)} onclick={(e) => clicou(e, a)} oncontextmenu={(e) => { if (!onmenu) return; e.preventDefault(); e.stopPropagation(); onmenu(a, e.clientX, e.clientY); }}>
          {#if ehNomeDeVideo(a.nome)}<video src={urlBiblioteca(a.caminho)} muted preload="metadata" playsinline aria-hidden="true" draggable="false"></video>{:else}<img src={urlBiblioteca(a.caminho)} alt="" draggable="false" />{/if}
          <span class="nome">{rotuloDaArte(a)}</span>
        </button>
        {@render botaoEnviar(a)}
      </li>
    {/each}
    {#each pdfsVisiveis as p (p.caminho)}
      <li>
        <button class="pdf-item" title={`${p.nome} (PDF em ${p.categoria || 'Biblioteca'}). Clique para abrir.`} aria-label={`PDF ${rotuloDaArte(p)}`} oncontextmenu={(e) => { if (!onmenupdf) return; e.preventDefault(); e.stopPropagation(); onmenupdf({ nome: p.nome, categoria: p.categoria, caminho: p.caminho }, e.clientX, e.clientY); }} onclick={() => (pdfAberto = pdfs.find((x) => x.caminho === p.caminho) ?? null)}>
          <span class="icone-pdf"><FileText size={26} strokeWidth={1.5} /><b>PDF</b></span>
          <span class="nome">{rotuloDaArte(p)}</span>
        </button>
        {@render botaoEnviar({ nome: p.nome, categoria: p.categoria, caminho: p.caminho })}
      </li>
    {/each}
  </ul>
  {#if !carregando && !visiveis.length && !pdfsVisiveis.length && !erro}
    <p class="vazio">{artes.length || pdfs.length ? 'Nenhuma imagem com essa busca.' : 'A biblioteca está vazia. Use "Adicionar" ou solte arquivos aqui.'}</p>
  {/if}
</div>
{#if pdfAberto}
  <VisorPdf caminho={pdfAberto.caminho} titulo={pdfAberto.nome} onfechar={() => (pdfAberto = null)} />
{/if}
{#if fantasma}
  <div class="fantasma" style="left:{fantasma.x + 10}px; top:{fantasma.y + 10}px" aria-hidden="true">{#if fantasma.video}<span class="vid" aria-hidden="true">▶</span>{:else}<img src={fantasma.url} alt="" />{/if}<span>{fantasma.nome}</span></div>
{/if}

<style>
  .gal { display: flex; flex-direction: column; gap: 8px; min-height: 0; font-size: 12.5px; color: var(--texto); }
  .gal.sobre { outline: 2px dashed var(--sage); outline-offset: 2px; }
  .topo { display: flex; gap: 6px; }
  .busca { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; padding: 0 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--muted); }
  .busca input { flex: 1; min-width: 0; height: 30px; border: 0; outline: 0; background: none; color: var(--texto); font: inherit; }
  .env { display: inline-flex; align-items: center; gap: 4px; padding: 0 10px; border: 1px solid var(--sage); border-radius: var(--raio-p); background: var(--sage); color: var(--sobre-sage); font-size: 12.5px; font-weight: 600; cursor: pointer; }
  .cat { padding: 5px 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; }
  .oculto { display: none; }
  .erro { margin: 0; color: var(--erro); }
  .vazio { margin: 0; color: var(--muted); }
  .grade { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); gap: 6px; overflow-y: auto; min-height: 0; }
  .arte, .pdf-item { width: 100%; display: flex; flex-direction: column; gap: 3px; padding: 4px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); color: var(--texto); cursor: grab; touch-action: none; user-select: none; }
  .arte:hover, .pdf-item:hover { border-color: var(--sage); background: var(--hover); }
  .arte video { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: var(--raio-p); background: var(--superf-2); pointer-events: none; display: block; }
  .arte img { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: var(--raio-p); background: var(--superf-2); pointer-events: none; }
  .pdf-item { cursor: pointer; }
  .icone-pdf { width: 100%; aspect-ratio: 1; display: grid; place-content: center; justify-items: center; color: var(--texto-2); background: var(--superf-2); border-radius: var(--raio-p); }
  .icone-pdf b { font-size: 10px; letter-spacing: 0.12em; color: var(--erro); }
  li { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .enviar-j { display: inline-flex; align-items: center; justify-content: center; gap: 4px; padding: 2px 4px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); font: inherit; font-size: 11px; cursor: pointer; }
  .enviar-j:hover:not(:disabled) { border-color: var(--sage); background: var(--hover); }
  .enviar-j:disabled { opacity: 0.5; cursor: default; }
  .nome { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; text-align: center; }
  .fantasma { position: fixed; z-index: 60; pointer-events: none; display: flex; align-items: center; gap: 6px; padding: 4px 8px 4px 4px; background: var(--painel); border: 1px solid var(--sage); border-radius: var(--raio); box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4); font-size: 12px; }
  .fantasma .vid { width: 40px; height: 40px; display: grid; place-items: center; background: var(--superf-2); border-radius: var(--raio-p); }
  .fantasma img { width: 40px; height: 40px; object-fit: cover; border-radius: var(--raio-p); }
</style>
