<script lang="ts">
  // Aba Playlist. O mestre monta a lista (links do YouTube) e comanda; o jogador vê o que toca e ajusta o volume dele.
  import { onMount } from 'svelte';
  import { Play, Pause, SkipBack, SkipForward, Square, Trash2, Repeat, Repeat1, Plus, Music, Volume2, Shuffle, ChevronUp, ChevronDown, Pencil, ListMusic, ChevronLeft, Images, ImageOff, Disc3 } from 'lucide-svelte';
  import type { EstadoAudio } from '../rede/protocolo';
  import type { ItemAudio } from './paginas';
  import type { Situacao } from './TocadorAudio.svelte';
  import { MAX_FAIXAS, listaAtual, listaDaFaixa, miniaturaYoutube, type Playlists } from './playlist';
  import { escolherImagem } from '../seletorImagem';
  import { urlBiblioteca } from '../arquivos';
  import type { Snippet } from 'svelte';

  let { mestre, playlists, audio, situacao, erro, volumeLocal = $bindable(), posicao, duracao, aviso = '', onadicionar, onescolherlista, oncriarlista, oncapalista, onrenomearlista, onapagarlista, onmodo, ontocarlista, onordem, onmoverlista, onremover, onrepetir, ontocar, onpausar, onretomar, onparar, onpasso, onbuscar, onvolume, extra }: {
    /** quem pode controlar (mestre, no alto do painel) ou o controle liberado (jogador, no fim) */
    extra?: Snippet;
    mestre: boolean;
    playlists: Playlists;
    audio: EstadoAudio | null;
    situacao: Situacao;
    erro: string;
    volumeLocal: number;
    /** posição e duração (s) do player deste computador */
    posicao: () => number;
    duracao: () => number;
    aviso?: string;
    onadicionar: (link: string) => Promise<string | null> | string | null;
    onescolherlista: (id: string) => void;
    oncriarlista: () => void;
    /** capa da playlist: caminho da biblioteca, ou null para tirar */
    oncapalista: (id: string, caminho: string | null) => void;
    onrenomearlista: (id: string, nome: string) => void;
    onapagarlista: (id: string) => void;
    onmodo: (patch: { aleatorio?: boolean; repetirLista?: boolean }) => void;
    ontocarlista: () => void;
    onordem: (faixaId: string, delta: number) => void;
    onmoverlista: (faixaId: string, paraId: string) => void;
    onremover: (id: string) => void;
    onrepetir: (id: string) => void;
    ontocar: (id: string) => void;
    onpausar: () => void;
    onretomar: () => void;
    onparar: () => void;
    onpasso: (p: 1 | -1) => void;
    onbuscar: (s: number) => void;
    onvolume: (v: number) => void;
  } = $props();

  const lista = $derived(listaAtual(playlists));
  const faixas = $derived(lista.faixas);
  /** 'dentro' = a playlist aberta com as músicas; 'listas' = escolher entre as playlists (cartões com capa) */
  let vista = $state<'dentro' | 'listas'>('dentro');
  const capaUrl = (c?: string) => (c ? urlBiblioteca(c) : '');
  const tocandoNaLista = (id: string) => !!audio && listaDaFaixa(playlists, audio.faixa.id)?.id === id;
  let miniFalhou = $state(new Set<string>());
  const marcarFalha = (v: string) => { miniFalhou = new Set(miniFalhou).add(v); };
  async function escolherCapa() {
    const c = await escolherImagem({ titulo: 'Capa da playlist', recorte: 'quadrado', atual: lista.capa });
    if (c) oncapalista(lista.id, c);
  }
  function abrirLista(id: string) {
    onescolherlista(id);
    vista = 'dentro';
  }
  function nova() {
    oncriarlista();
    vista = 'dentro';
  }
  let renomeando = $state(false);
  let nomeNovo = $state('');
  let apagando = $state(false);
  function iniciarRenomear() {
    nomeNovo = lista.nome;
    renomeando = true;
    apagando = false;
  }
  function terminarRenomear() {
    if (renomeando) onrenomearlista(lista.id, nomeNovo);
    renomeando = false;
  }
  $effect(() => {
    void lista.id;
    apagando = false;
    renomeando = false;
  });
  let link = $state('');
  let msg = $state('');
  let ocupado = $state(false);
  let pos = $state(0);
  let dur = $state(0);
  let arrastandoPos = $state(false);
  onMount(() => {
    const t = setInterval(() => {
      if (arrastandoPos) return;
      pos = posicao();
      dur = duracao();
    }, 500);
    return () => clearInterval(t);
  });
  const tempo = (s: number) => {
    const t = Math.max(0, Math.floor(Number.isFinite(s) ? s : 0));
    return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  };
  async function adicionar(e: Event) {
    e.preventDefault();
    if (!link.trim() || ocupado) return;
    ocupado = true;
    msg = '';
    try {
      const r = await onadicionar(link);
      if (r) msg = r;
      else link = '';
    } finally {
      ocupado = false;
    }
  }
  const audioCapa = $derived.by(() => {
    if (!audio) return '';
    const l = listaDaFaixa(playlists, audio.faixa.id);
    if (mestre && l?.capa) return capaUrl(l.capa);
    return miniFalhou.has(audio.faixa.video) ? '' : miniaturaYoutube(audio.faixa.video);
  });
  const tocandoAgora = (id: string) => audio?.faixa.id === id;
  const rotuloSituacao: Record<Situacao, string> = { vazio: '', carregando: 'carregando...', tocando: 'tocando', pausado: 'pausada', bloqueado: 'aguardando um clique para liberar o som', erro: 'erro', fim: 'terminou' };
</script>

<div class="pl" aria-label="Playlist">
  <header><h3><Music size={17} /> Playlist</h3></header>
  {#if mestre}{@render extra?.()}{/if}

  <section class="agora" aria-label="Tocando agora">
    {#if audio}
      <div class="tocando-cab">
        <span class="capa-mini" class:viva={audio.tocando && situacao !== 'erro'}>
          {#if audioCapa}<img src={audioCapa} alt="" draggable="false" onerror={() => marcarFalha(audio?.faixa.video ?? '')} />{:else}<Disc3 size={20} />{/if}
        </span>
        <div class="tocando-txt">
      <strong class="titulo" title={audio.faixa.nome}>{audio.faixa.nome || 'Sem nome'}</strong>
      <span class="sit">{audio.tocando ? rotuloSituacao[situacao] || 'tocando' : 'pausada'}</span>
        </div>
      </div>
      {#if erro}<p class="erro" role="alert">{erro}</p>{/if}
      {#if mestre}
        <div class="linha">
          <input type="range" min="0" max={Math.max(1, Math.round(dur))} step="1" value={Math.round(pos)} aria-label="Posição da faixa"
            oninput={(e) => { arrastandoPos = true; pos = Number(e.currentTarget.value); }}
            onchange={(e) => { onbuscar(Number(e.currentTarget.value)); arrastandoPos = false; }} />
          <span class="tempo">{tempo(pos)} / {tempo(dur)}</span>
        </div>
        <div class="controles">
          <button class="ib" title="Faixa anterior" aria-label="Faixa anterior" onclick={() => onpasso(-1)}><SkipBack size={16} /></button>
          {#if audio.tocando}
            <button class="ib" title="Pausar" aria-label="Pausar" onclick={onpausar}><Pause size={18} /></button>
          {:else}
            <button class="ib" title="Tocar" aria-label="Tocar" onclick={onretomar}><Play size={18} /></button>
          {/if}
          <button class="ib" title="Próxima faixa" aria-label="Próxima faixa" onclick={() => onpasso(1)}><SkipForward size={16} /></button>
          <button class="ib" title="Parar (tira a faixa para todos)" aria-label="Parar" onclick={onparar}><Square size={15} /></button>
        </div>
        <label class="vol"><Volume2 size={14} /> Volume geral (mesa)
          <input type="range" min="0" max="100" value={audio.volume} aria-label="Volume geral" oninput={(e) => onvolume(Number(e.currentTarget.value))} />
          <span class="tempo">{audio.volume}%</span>
        </label>
      {/if}
    {:else}
      <p class="vazio">{mestre ? 'Nada tocando. Escolha uma faixa abaixo.' : 'O mestre não está tocando nada.'}</p>
    {/if}
    <label class="vol"><Volume2 size={14} /> Seu volume
      <input type="range" min="0" max="100" bind:value={volumeLocal} aria-label="Seu volume" />
      <span class="tempo">{volumeLocal}%</span>
    </label>
  </section>

  {#if mestre}
    {#if vista === 'listas'}
      <section class="grade" aria-label="Playlists">
        {#each playlists.listas as l (l.id)}
          <button class="cartao" class:atual={l.id === lista.id} aria-label={`Abrir a playlist ${l.nome}`} onclick={() => abrirLista(l.id)}>
            <span class="cartao-capa" style={l.capa ? `background-image:url("${capaUrl(l.capa)}")` : ''}>
              {#if !l.capa}<Music size={26} />{/if}
              {#if tocandoNaLista(l.id)}<span class="eq" aria-label="tocando" class:parado={!audio?.tocando}><i></i><i></i><i></i></span>{/if}
            </span>
            <strong class="cartao-nome">{l.nome}</strong>
            <span class="cartao-n">{l.faixas.length} {l.faixas.length === 1 ? 'música' : 'músicas'}</span>
          </button>
        {/each}
        <button class="cartao novo-cartao" aria-label="Nova playlist" onclick={nova}><span class="cartao-capa"><Plus size={26} /></span><strong class="cartao-nome">Nova playlist</strong></button>
      </section>
    {:else}
    <div class="listas" role="group" aria-label="Playlist aberta">
      <button class="ib" title="Ver as playlists" aria-label="Ver as playlists" onclick={() => (vista = 'listas')}><ChevronLeft size={16} /></button>
      {#if renomeando}
        <input type="text" aria-label="Nome da playlist" bind:value={nomeNovo} onkeydown={(e) => { if (e.key === 'Enter') terminarRenomear(); else if (e.key === 'Escape') { e.stopPropagation(); renomeando = false; } }} onblur={terminarRenomear} />
      {:else}
        <h4 class="nomeLista" title={lista.nome}>{lista.nome} ({faixas.length})</h4>
      {/if}
      <button class="ib" title="Renomear a playlist" aria-label="Renomear a playlist" onclick={iniciarRenomear}><Pencil size={14} /></button>
      {#if apagando}
        <button class="perigo" aria-label="Confirmar apagar a playlist" onclick={() => { onapagarlista(lista.id); apagando = false; }}>Apagar?</button>
      {:else}
        <button class="ib" title="Apagar a playlist" aria-label="Apagar a playlist" onclick={() => (apagando = true)}><Trash2 size={14} /></button>
      {/if}
    </div>
    <div class="capa-linha">
      <span class="capa-grande" style={lista.capa ? `background-image:url("${capaUrl(lista.capa)}")` : ''}>{#if !lista.capa}<Music size={26} />{/if}</span>
      <div class="capa-botoes">
        <button class="sec" aria-label="Escolher a capa da playlist" onclick={escolherCapa}><Images size={14} /> {lista.capa ? 'Trocar capa' : 'Escolher capa'}</button>
        {#if lista.capa}<button class="sec" aria-label="Remover a capa da playlist" onclick={() => oncapalista(lista.id, null)}><ImageOff size={14} /> Tirar capa</button>{/if}
      </div>
    </div>
    <div class="modos">
      <button class="pri" disabled={!faixas.length} onclick={ontocarlista} aria-label="Tocar a playlist"><ListMusic size={14} /> Tocar a playlist</button>
      <button class="ib" class:ligado={lista.aleatorio} title="Ordem aleatória" aria-label="Ordem aleatória" aria-pressed={lista.aleatorio} onclick={() => onmodo({ aleatorio: !lista.aleatorio })}><Shuffle size={15} /></button>
      <button class="ib" class:ligado={lista.repetirLista} title="Repetir a playlist" aria-label="Repetir a playlist" aria-pressed={lista.repetirLista} onclick={() => onmodo({ repetirLista: !lista.repetirLista })}><Repeat size={15} /></button>
    </div>
    <form class="novo" onsubmit={adicionar}>
      <input type="text" placeholder="Link do YouTube..." aria-label="Link do YouTube" bind:value={link} disabled={faixas.length >= MAX_FAIXAS} />
      <button class="pri" type="submit" disabled={ocupado || !link.trim()}><Plus size={14} /> Adicionar</button>
    </form>
    {#if msg}<p class="erro" role="alert">{msg}</p>{/if}
    {#if aviso}<p class="aviso" role="status">{aviso}</p>{/if}
    <ul aria-label="Faixas">
      {#each faixas as f, i (f.id)}
        <li class:atual={tocandoAgora(f.id)}>
          <button class="nome" title={`Tocar ${f.nome}`} aria-label={`Tocar ${f.nome}`} onclick={() => ontocar(f.id)}>
            <span class="thumb">{#if !miniFalhou.has(f.fonte)}<img src={miniaturaYoutube(f.fonte)} alt="" loading="lazy" draggable="false" onerror={() => marcarFalha(f.fonte)} />{:else}<Play size={13} />{/if}</span><span class="txt">{f.nome}</span>{#if f.repetir}<Repeat1 size={12} class="rep" aria-hidden="true" />{/if}{#if tocandoAgora(f.id)}<span class="eq" class:parado={!audio?.tocando} aria-hidden="true"><i></i><i></i><i></i></span><span class="tag">{audio?.tocando ? 'tocando' : 'pausada'}</span>{/if}
          </button>
          <!-- só aparecem com o mouse (ou o teclado) na linha: ao lado do nome, sobravam três letras dele -->
          <span class="acoes">
          <button class="ib" class:ligado={f.repetir} title={f.repetir ? 'Repete (clique para desligar)' : 'Repetir esta faixa'} aria-label={`Repetir ${f.nome}`} aria-pressed={f.repetir} onclick={() => onrepetir(f.id)}><Repeat1 size={14} /></button>
          <button class="ib" title="Subir na lista" aria-label={`Subir ${f.nome}`} disabled={i === 0} onclick={() => onordem(f.id, -1)}><ChevronUp size={14} /></button>
          <button class="ib" title="Descer na lista" aria-label={`Descer ${f.nome}`} disabled={i === faixas.length - 1} onclick={() => onordem(f.id, 1)}><ChevronDown size={14} /></button>
          {#if playlists.listas.length > 1}
            <select class="mover" aria-label={`Mover ${f.nome} para outra playlist`} title="Mover para outra playlist" value="" onchange={(e) => { const v = e.currentTarget.value; e.currentTarget.value = ''; if (v) onmoverlista(f.id, v); }}>
              <option value="">Mover…</option>
              {#each playlists.listas.filter((x) => x.id !== lista.id) as x (x.id)}<option value={x.id}>{x.nome}</option>{/each}
            </select>
          {/if}
          <button class="ib" title="Remover da lista" aria-label={`Remover ${f.nome}`} onclick={() => onremover(f.id)}><Trash2 size={14} /></button>
          </span>
        </li>
      {:else}
        <li class="vazio-li">Esta playlist está vazia. Cole um link do YouTube acima.</li>
      {/each}
    </ul>
    {/if}
    <p class="nota">As faixas são tocadas pelo YouTube em cada computador (precisa de internet). Vídeos que o dono não permite incorporar não tocam.</p>
  {/if}
  {#if !mestre}{@render extra?.()}{/if}
</div>

<style>
  .pl { padding: 12px; overflow-y: auto; height: 100%; box-sizing: border-box; display: flex; flex-direction: column; gap: 10px; font-size: 12.5px; color: var(--texto); }
  header h3 { display: flex; align-items: center; gap: 6px; margin: 0; font-family: var(--serif); font-weight: 400; font-size: 19px; }
  .agora { display: flex; flex-direction: column; gap: 6px; padding: 10px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); }
  .titulo { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sit { color: var(--muted); font-size: 11.5px; }
  .erro { margin: 0; color: var(--erro); }
  .aviso { margin: 0; color: var(--aviso); }
  .vazio { margin: 0; color: var(--muted); }
  .linha, .vol { display: flex; align-items: center; gap: 8px; }
  .linha input[type='range'] { flex: 1; min-width: 0; }
  .vol input[type='range'] { flex: 1; min-width: 0; }
  input[type='range'] { accent-color: var(--sage); }
  .tempo { flex: none; color: var(--muted); font-variant-numeric: tabular-nums; font-size: 11.5px; }
  .controles { display: flex; gap: 4px; }
  .novo { display: flex; gap: 6px; }
  .novo input { flex: 1; min-width: 0; padding: 6px 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 12.5px; }
  .novo input:focus { outline: 1px solid var(--sage); }
  .pri { display: inline-flex; align-items: center; gap: 4px; padding: 6px 10px; border: 1px solid var(--sage); border-radius: var(--raio); background: var(--sage); color: var(--sobre-sage); font-size: 12.5px; font-weight: 600; cursor: pointer; }
  .pri:disabled { opacity: 0.5; cursor: not-allowed; }
  .ib { display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: var(--raio-p); background: none; color: var(--muted); cursor: pointer; }
  .ib:hover { background: var(--hover); color: var(--texto-forte); }
  .ib.ligado { color: var(--sage); }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
  li { display: flex; align-items: center; gap: 2px; padding: 2px 4px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel); }
  li.atual { border-color: var(--sage); }
  li { position: relative; }
  .acoes { position: absolute; right: 3px; top: 50%; transform: translateY(-50%); display: flex; align-items: center; gap: 2px; padding: 2px; border-radius: var(--raio-p); background: var(--painel); box-shadow: -8px 0 8px var(--painel); opacity: 0; pointer-events: none; }
  li:hover .acoes, li:has(:focus-visible) .acoes, .acoes:has(select:focus) { opacity: 1; pointer-events: auto; }
  .nome :global(.rep) { flex: none; color: var(--sage); }
  .vazio-li { color: var(--muted); border: 0; background: none; }
  .nome { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; padding: 5px 4px; border: 0; border-radius: var(--raio-p); background: none; color: var(--texto); font-size: 12.5px; text-align: left; cursor: pointer; }
  .nome:hover { background: var(--hover); }
  .txt { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tag { flex: none; padding: 0 5px; border-radius: var(--raio-xs); background: var(--sage-escuro); color: var(--sage); font-size: 10.5px; }
  .listas, .modos { display: flex; align-items: center; gap: 4px; }
  .listas input { flex: 1; min-width: 0; padding: 5px 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 12.5px; }
  .modos .pri { flex: 1; justify-content: center; }
  .perigo { padding: 4px 8px; border: 1px solid var(--erro); border-radius: var(--raio-p); background: none; color: var(--erro); font-size: 12px; cursor: pointer; }
  .mover { width: 62px; padding: 2px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto-2); font: inherit; font-size: 11px; }
  .ib:disabled { opacity: 0.3; cursor: default; }
  .nota { margin: 0; color: var(--muted); font-size: 11.5px; line-height: 1.5; }
  .tocando-cab { display: flex; align-items: center; gap: 10px; }
  .tocando-txt { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; }
  .capa-mini { flex: none; display: grid; place-items: center; width: 48px; height: 48px; overflow: hidden; border-radius: var(--raio); background: var(--campo); border: 1px solid var(--borda); color: var(--muted); }
  .capa-mini img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .capa-mini.viva { border-color: var(--sage); animation: pl-pulso 2.4s ease-in-out infinite; }
  @keyframes pl-pulso { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.06); } }
  .grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 8px; }
  .cartao { display: flex; flex-direction: column; gap: 3px; padding: 6px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel); color: var(--texto); text-align: left; cursor: pointer; font: inherit; transition: transform 0.12s ease, border-color 0.12s ease; }
  .cartao:hover { transform: translateY(-2px); border-color: var(--sage); background: var(--hover); }
  .cartao.atual { border-color: var(--sage); }
  .cartao-capa { position: relative; display: grid; place-items: center; aspect-ratio: 1; border-radius: var(--raio-p); background: var(--campo) center / cover no-repeat; color: var(--muted); overflow: hidden; }
  .cartao-nome { font-family: var(--serif); font-weight: 400; font-size: 13.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cartao-n { color: var(--muted); font-size: 11px; }
  .novo-cartao .cartao-capa { border: 1px dashed var(--borda); background: none; }
  .eq { display: inline-flex; align-items: flex-end; gap: 2px; height: 12px; flex: none; }
  .cartao-capa .eq { position: absolute; right: 5px; bottom: 5px; padding: 3px 4px; height: 18px; border-radius: var(--raio-xs); background: rgba(0, 0, 0, 0.6); box-sizing: border-box; }
  .eq i { display: block; width: 3px; height: 100%; border-radius: 1px; background: var(--sage); transform-origin: bottom; animation: pl-eq 0.9s ease-in-out infinite; }
  .eq i:nth-child(2) { animation-delay: -0.3s; animation-duration: 0.7s; }
  .eq i:nth-child(3) { animation-delay: -0.6s; animation-duration: 1.1s; }
  .eq.parado i { animation-play-state: paused; transform: scaleY(0.35); }
  @keyframes pl-eq { 0%, 100% { transform: scaleY(0.25); } 50% { transform: scaleY(1); } }
  .nomeLista { flex: 1; min-width: 0; margin: 0; font-family: var(--serif); font-weight: 400; font-size: 16px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .capa-linha { display: flex; align-items: center; gap: 10px; }
  .capa-grande { flex: none; display: grid; place-items: center; width: 84px; height: 84px; border-radius: var(--raio); border: 1px solid var(--borda); background: var(--campo) center / cover no-repeat; color: var(--muted); }
  .capa-botoes { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; }
  .sec { display: inline-flex; align-items: center; gap: 6px; padding: 6px 10px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); color: var(--texto); font-size: 12px; cursor: pointer; }
  .sec:hover { background: var(--hover); }
  .thumb { flex: none; display: grid; place-items: center; width: 40px; height: 24px; overflow: hidden; border-radius: var(--raio-xs); background: var(--campo); color: var(--muted); }
  .thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
</style>
