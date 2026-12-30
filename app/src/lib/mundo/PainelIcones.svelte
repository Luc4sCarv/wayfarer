<script lang="ts">
  // A ferramenta Ícones: procurar, escolher, variar e ajustar o ícone que se vai pôr. Fica aberto enquanto se põe vários.
  import { Lock, Plus, Search, Shuffle, Stamp, X } from 'lucide-svelte';
  import { urlBiblioteca } from '../arquivos';
  import { CATALOGO, CATEGORIAS, CIVILIZACOES, buscarIcones, ehDeCidade, ehDeMasmorra, iconeDoCatalogo, type Civilizacao, type IconeDoCatalogo } from './arte/catalogo';
  import { DESTAQUES, DESTAQUE_PADRAO, type Estilo } from './arte/cores';
  import { FUNDO_DA_PREVIA, FUNDO_DA_PREVIA_DE_PECA, miniatura, type Miniatura } from './arte/miniatura';
  import { PORTA_SECRETA } from './masmorra';
  import { tamanhoDoIcone, type EscolhaDeIcone } from './escolhaDeIcone';
  import type { MeuIcone } from './modelo';

  let { escolha = $bindable(), segredo = $bindable(), carimbo = $bindable(), estilo, tipo, civ, onciv, meus, recentes, onadicionar, onremover }: {
    escolha: EscolhaDeIcone;
    segredo: boolean;
    /** arrastar espalha vários, variados */
    carimbo: boolean;
    estilo: Estilo;
    /** cidade: os prédios, na civilização escolhida; masmorra: as peças vistas de cima; mundo: os ícones de mundo */
    tipo: 'mundo' | 'cidade' | 'masmorra';
    civ: Civilizacao;
    onciv: (c: Civilizacao) => void;
    meus: readonly MeuIcone[];
    recentes: readonly string[];
    onadicionar: () => void;
    onremover: (id: string) => void;
  } = $props();

  const cidade = $derived(tipo === 'cidade');
  const masmorra = $derived(tipo === 'masmorra');
  /** porta secreta e armadilha vão sempre para a camada do mestre */
  const soDoMestre = $derived(!escolha.imagem && (escolha.simbolo === PORTA_SECRETA || escolha.simbolo === 'm-armadilha'));
  let termo = $state('');
  let categoria = $state('todas');
  /** no mapa de cidade, também o que serve aos dois: natureza, perigos e enfeites */
  const COMUNS = ['natureza', 'perigos', 'criaturas', 'marcos', 'guerra', 'decoracao', 'meus'];
  const categorias = $derived(CATEGORIAS.filter((c) => (masmorra ? ehDeMasmorra(c.id) || c.id === 'meus' : !ehDeMasmorra(c.id) && (cidade ? ehDeCidade(c.id) || COMUNS.includes(c.id) : !ehDeCidade(c.id)))));
  const cabe = (c: IconeDoCatalogo) => categorias.some((x) => x.id === c.cat) && (!c.civ || c.civ === civ);
  const todos = $derived(CATALOGO.filter(cabe));
  const achados = $derived(buscarIcones(termo).filter((c) => cabe(c) && (categoria === 'todas' || c.cat === categoria)));
  const grupos = $derived(
    termo.trim()
      ? [{ id: 'busca', nome: '', itens: achados }]
      : categorias.filter((c) => c.id !== 'meus' && (categoria === 'todas' || categoria === c.id)).map((c) => ({ id: c.id, nome: c.nome, itens: achados.filter((i) => i.cat === c.id) })),
  );
  const usados = $derived(!termo.trim() && categoria === 'todas' ? recentes.map(iconeDoCatalogo).filter((c): c is IconeDoCatalogo => !!c && cabe(c)) : []);
  const atual = $derived(escolha.imagem ? null : iconeDoCatalogo(escolha.simbolo));
  const nomeAtual = $derived(escolha.imagem ? (meus.find((i) => i.imagem === escolha.imagem)?.nome ?? 'Meu ícone') : (atual?.nome ?? 'Ícone'));

  function escolher(c: IconeDoCatalogo) {
    escolha = { ...escolha, simbolo: c.id, imagem: undefined, variante: c.id === escolha.simbolo ? escolha.variante : 0, tamanho: tamanhoDoIcone(c.id) };
  }
  const meu = (i: MeuIcone) => (escolha = { ...escolha, simbolo: 'meu', imagem: i.imagem, variante: 0, tamanho: 72 });
  const variar = () => (escolha = { ...escolha, variante: (escolha.variante + 1) % (atual?.n ?? 1) });

  /** a prévia só é desenhada quando aparece na lista: são mais de cem */
  function previa(el: HTMLCanvasElement, o: Miniatura) {
    let atualizar: ((m: Miniatura) => void) | null = null;
    let pedido = o;
    el.style.width = el.style.height = `${o.lado}px`;
    const olho = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return;
      olho.disconnect();
      atualizar = miniatura(el, pedido).update;
    }, { rootMargin: '80px' });
    olho.observe(el);
    return {
      update(m: Miniatura) {
        pedido = m;
        atualizar?.(m);
      },
      destroy: () => olho.disconnect(),
    };
  }
</script>

{#snippet botao(c: IconeDoCatalogo)}
  {@const sel = !escolha.imagem && escolha.simbolo === c.id}
  <button type="button" class="ic" class:ativa={sel} aria-pressed={sel} aria-label={c.nome} title={c.nome} onclick={() => escolher(c)}>
    <canvas use:previa={{ id: c.id, lado: 50, estilo, variante: sel ? escolha.variante : 0, cor: sel ? escolha.cor : undefined }}></canvas>
  </button>
{/snippet}

<div class="pi" role="group" aria-label="Ícones" style:--previa={(masmorra ? FUNDO_DA_PREVIA_DE_PECA : FUNDO_DA_PREVIA)[estilo]}>
  <label class="busca"><Search size={14} /><input type="text" aria-label="Procurar ícone" placeholder="Procurar" bind:value={termo} /></label>
  {#if cidade}
    <select aria-label="Civilização" title="Civilização" value={civ} onchange={(e) => onciv(e.currentTarget.value as Civilizacao)}>
      {#each CIVILIZACOES as c (c.id)}<option value={c.id}>{c.nome}</option>{/each}
    </select>
  {/if}
  <select aria-label="Categoria dos ícones" bind:value={categoria}>
    <option value="todas">Todas as categorias ({todos.length})</option>
    {#each categorias as c (c.id)}<option value={c.id}>{c.nome}</option>{/each}
  </select>

  <div class="lista">
    {#if usados.length}
      <h4>Usados há pouco</h4>
      <div class="grade">{#each usados as c (c.id)}{@render botao(c)}{/each}</div>
    {/if}
    {#if categoria === 'meus' || (categoria === 'todas' && !termo.trim() && meus.length)}
      <h4>Meus ícones</h4>
      <div class="grade">
        {#each meus as i (i.id)}
          <span class="meu">
            <button type="button" class="ic" class:ativa={escolha.imagem === i.imagem} aria-pressed={escolha.imagem === i.imagem} aria-label={i.nome} title={i.nome} onclick={() => meu(i)}><img src={urlBiblioteca(i.imagem)} alt="" /></button>
            {#if categoria === 'meus'}<button type="button" class="tirar" aria-label={`Tirar ${i.nome} dos meus ícones`} title="Tirar da lista (os já postos ficam)" onclick={() => onremover(i.id)}><X size={11} /></button>{/if}
          </span>
        {/each}
        <button type="button" class="ic novo" aria-label="Adicionar imagem aos meus ícones" title="Adicionar uma imagem (PNG com transparência fica melhor)" onclick={onadicionar}><Plus size={18} /></button>
      </div>
    {/if}
    {#each grupos as g (g.id)}
      {#if g.itens.length}
        {#if g.nome}<h4>{g.nome}</h4>{/if}
        <div class="grade">{#each g.itens as c (c.id)}{@render botao(c)}{/each}</div>
      {/if}
    {/each}
    {#if termo.trim() && !achados.length}<p class="nada">Nenhum ícone com “{termo.trim()}”.</p>{/if}
  </div>

  <div class="atual">
    <div class="previa">
      {#if escolha.imagem}
        <img src={urlBiblioteca(escolha.imagem)} alt="" style:transform={`rotate(${escolha.giro}deg) scaleX(${escolha.espelho ? -1 : 1})`} />
      {:else}
        <canvas use:miniatura={{ id: escolha.simbolo, lado: 62, estilo, variante: escolha.variante, cor: escolha.cor, espelho: escolha.espelho, giro: escolha.giro }}></canvas>
      {/if}
    </div>
    <div class="dados">
      <strong>{nomeAtual}</strong>
      {#if atual && atual.n > 1}<button type="button" class="mu-b mini" onclick={variar}><Shuffle size={12} /> Variar ({escolha.variante + 1}/{atual.n})</button>{/if}
      <label class="espelhar"><input type="checkbox" bind:checked={escolha.espelho} /> Espelhar</label>
    </div>
  </div>
  <label class="carimbo"><input type="checkbox" bind:checked={carimbo} /> <Stamp size={13} /> Carimbo <small>arraste para espalhar</small></label>
  <label class="campo"><span>Tamanho</span><input type="range" min="16" max="320" bind:value={escolha.tamanho} /></label>
  <label class="campo"><span>Girar</span><input type="range" min="-180" max="180" step="5" bind:value={escolha.giro} /></label>
  {#if atual?.cor}
    <div class="cores" role="group" aria-label="Cor de destaque">
      {#each DESTAQUES as c (c.id)}
        {@const sel = (escolha.cor ?? DESTAQUE_PADRAO) === c.id}
        <button type="button" class:ativa={sel} aria-pressed={sel} aria-label={c.nome} title={c.nome} style:background={c.id} onclick={() => (escolha = { ...escolha, cor: c.id === DESTAQUE_PADRAO ? undefined : c.id })}></button>
      {/each}
    </div>
  {/if}
  {#if soDoMestre}
    <p class="segredo ligado"><Lock size={13} /> Vai sempre para Só do mestre</p>
  {:else}
    <label class="segredo" class:ligado={segredo}><input type="checkbox" bind:checked={segredo} /> <Lock size={13} /> Só do mestre</label>
  {/if}
</div>

<style>
  .pi { position: absolute; z-index: 3; top: 8px; left: 8px; bottom: 8px; width: 256px; box-sizing: border-box; display: flex; flex-direction: column; gap: 4px; padding: 8px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--menu); box-shadow: var(--elev-2); font-size: 12px; }
  .busca { display: flex; align-items: center; gap: 6px; }
  .busca input { flex: 1; min-width: 0; }
  .lista { flex: 1; min-height: 60px; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; }
  h4 { margin: 4px 0 0; font-size: 11px; font-weight: 600; color: var(--muted); }
  .grade { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3px; }
  .ic { aspect-ratio: 1; display: grid; place-items: center; padding: 0; border: 2px solid transparent; border-radius: var(--raio-p); background: var(--previa); cursor: pointer; overflow: hidden; }
  .ic:hover { border-color: var(--borda-forte); }
  .ic.ativa { border-color: var(--sage); box-shadow: 0 0 0 1px var(--sage); }
  .ic img { max-width: 88%; max-height: 88%; }
  .novo { background: none; border: 1px dashed var(--borda-forte); color: var(--texto); }
  .meu { position: relative; display: grid; }
  .tirar { position: absolute; top: 1px; right: 1px; display: grid; place-items: center; width: 16px; height: 16px; padding: 0; border: 1px solid var(--borda); border-radius: 50%; background: var(--menu); color: var(--texto); cursor: pointer; }
  .nada { margin: 8px 0; color: var(--muted); }
  .atual { display: flex; gap: 8px; align-items: center; padding-top: 4px; border-top: 1px solid var(--borda); }
  .previa { flex: none; width: 66px; height: 66px; display: grid; place-items: center; border-radius: var(--raio-p); background: var(--previa); overflow: hidden; }
  .previa img { max-width: 90%; max-height: 90%; }
  .dados { min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
  .dados strong { font-family: var(--serif); font-size: 14px; overflow-wrap: anywhere; }
  .espelhar, .segredo, .carimbo { display: inline-flex; align-items: center; gap: 5px; cursor: pointer; }
  .carimbo small { color: var(--muted); }
  .segredo { padding: 3px 6px; border: 1px dashed transparent; border-radius: var(--raio-p); }
  .segredo.ligado { border-color: #d99a1e; }
  p.segredo { margin: 0; cursor: default; }
  .campo { display: flex; align-items: center; gap: 8px; }
  .campo span { width: 56px; color: var(--muted); }
  .campo input { flex: 1; min-width: 0; height: 18px !important; margin: 0; }
  .pi select, .busca input { height: 28px !important; min-height: 0 !important; }
  .cores { display: flex; gap: 6px; }
  .cores button { width: 22px; height: 22px; padding: 0; border: 1px solid rgba(0, 0, 0, 0.45); border-radius: 50%; cursor: pointer; }
  .cores button.ativa { outline: 2px solid var(--sage); outline-offset: 1px; }
</style>
