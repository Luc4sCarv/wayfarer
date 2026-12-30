<script lang="ts">
  // O editor de filtros: a imagem no meio, os prontos em miniatura embaixo e os ajustes por assunto. Montado uma vez em
  // main.ts; quem quer filtrar chama `filtrarImagem()`.
  import { onMount, tick, untrack } from 'svelte';
  import { CloudRain, Columns2, FileText, MapPin, Palette, Sun, Trash2, X } from 'lucide-svelte';
  import { lerArquivoBiblioteca, mimeDeArquivo, urlBiblioteca } from '../arquivos';
  import { salvarItem, separarCaminho } from '../biblioteca';
  import { avisarMudancaGaleria } from '../mesa/galeria';
  import { confirmar } from '../ui/confirmar';
  import { Oficineiro, registrarFiltro, type PedidoFiltro } from './filtro';
  import { ABAS, AJUSTES, COR_TINGIR, ONDE, PRONTOS, guardarMeusFiltros, lembrarOrigem, lerReceita, meusFiltros, origemDe, semEfeito, type Ajuste, type Filtro, type Onde, type Receita } from './receita';

  const PREVIA = 1100;
  const MINI = 150;
  const ICONES = { cor: Palette, luz: Sun, tempo: CloudRain, papel: FileText };
  const PASTA = 'Filtros';

  let pedido = $state.raw<PedidoFiltro | null>(null);
  let original = $state('');
  let r = $state.raw<Receita>({});
  let escolhido = $state('nenhum');
  let meus = $state.raw<Filtro[]>([]);
  let aba = $state<'' | 'cor' | 'luz' | 'tempo' | 'papel' | 'onde'>('');
  let minis = $state.raw<Record<string, ImageBitmap>>({});
  let medidas = $state.raw<{ w: number; h: number } | null>(null);
  let erro = $state('');
  let salvando = $state(false);
  let nomeando = $state<string | null>(null);
  /** antes e depois: a divisa, de 0 a 1 */
  let divisa = $state<number | null>(null);
  let tela = $state<HTMLCanvasElement>();
  let caixa = $state<HTMLDivElement>();
  let larg = $state(800);
  let alt = $state(500);
  let of: Oficineiro | null = null;

  const grupos = $derived([...(meus.length ? [['Meus', meus] as const] : []), ...[...new Set(PRONTOS.map((f) => f.grupo))].map((g) => [g, PRONTOS.filter((f) => f.grupo === g)] as const)]);
  const cabe = $derived.by(() => {
    if (!medidas) return { w: 0, h: 0 };
    const k = Math.min((larg - 40) / medidas.w, (alt - 30) / medidas.h, Math.max(1, 900 / Math.max(medidas.w, medidas.h)));
    return { w: Math.max(20, medidas.w * k), h: Math.max(20, medidas.h * k) };
  });

  onMount(() => {
    registrarFiltro((p) => void abrir(p));
    return () => registrarFiltro(null);
  });
  async function abrir(p: PedidoFiltro) {
    if (pedido) return p.resolver(null);
    pedido = p;
    erro = '';
    minis = {};
    medidas = null;
    divisa = null;
    aba = '';
    nomeando = null;
    meus = meusFiltros();
    // uma imagem já filtrada continua do original dela, com os mesmos ajustes
    const antes = origemDe(p.caminho);
    original = antes?.de ?? p.caminho;
    r = antes?.r ?? {};
    let bytes: Uint8Array;
    try {
      try {
        bytes = await lerArquivoBiblioteca(original);
      } catch (e) {
        if (!antes) throw e;
        original = p.caminho;
        r = {};
        bytes = await lerArquivoBiblioteca(original);
      }
      if (pedido !== p) return;
      escolhido = [...PRONTOS, ...meus].find((f) => igual(f.r, { ...r, forca: f.r.forca, onde: f.r.onde }))?.id ?? '';
      const meu = (of = new Oficineiro());
      const m = await meu.pedir({ tipo: 'abrir', blob: new Blob([bytes as BlobPart], { type: mimeDeArquivo(original) }), previa: PREVIA, mini: MINI });
      if (pedido !== p) return;
      medidas = { w: m.w!, h: m.h! };
      await tick();
      caixa?.focus();
      desenhar();
      for (const f of [...meus, ...PRONTOS]) await miniatura(f);
    } catch (e) {
      if (pedido === p) erro = `Não deu para abrir a imagem: ${e instanceof Error ? e.message : e}`;
    }
  }
  const igual = (a: Receita, b: Receita) => JSON.stringify(Object.entries(lerReceita(a)).sort()) === JSON.stringify(Object.entries(lerReceita(b)).sort());
  async function miniatura(f: Filtro) {
    const meu = of;
    if (!meu) return;
    const { bitmap } = await meu.pedir({ tipo: 'mini', r: f.r });
    if (meu === of && bitmap) minis = { ...minis, [f.id]: bitmap };
  }

  // só um desenho por vez: enquanto ele roda, o último pedido espera e os do meio se perdem
  let rodando = false;
  let outro = false;
  async function desenhar() {
    if (rodando) return void (outro = true);
    rodando = true;
    try {
      do {
        outro = false;
        const meu = of;
        const b = (await meu?.pedir({ tipo: 'previa', r }))?.bitmap;
        if (!b || meu !== of || !tela) break;
        tela.width = b.width;
        tela.height = b.height;
        tela.getContext('bitmaprenderer')!.transferFromImageBitmap(b);
        tela.dataset.pronto = JSON.stringify(r);
      } while (outro);
    } catch (e) {
      erro = `O filtro parou: ${e instanceof Error ? e.message : e}`;
    } finally {
      rodando = false;
    }
  }
  $effect(() => {
    void r;
    if (medidas) untrack(() => void desenhar());
  });
  function pintarMini(no: HTMLCanvasElement, b: ImageBitmap) {
    const por = (x: ImageBitmap) => {
      no.width = x.width;
      no.height = x.height;
      no.getContext('2d')!.drawImage(x, 0, 0);
    };
    por(b);
    return { update: por };
  }

  function mudar(parte: Receita) {
    r = { ...r, ...parte };
    escolhido = '';
  }
  function usar(f: Filtro) {
    // a força e o lugar são da pessoa: trocar de filtro não mexe neles, a não ser que o filtro guardado tenha os seus
    r = { ...f.r, forca: f.r.forca ?? r.forca, onde: f.r.onde ?? r.onde };
    escolhido = f.id;
  }
  function guardarFiltro(ev: Event) {
    ev.preventDefault();
    const nome = nomeando?.trim();
    if (!nome) return;
    const novo: Filtro = { id: `meu-${Date.now().toString(36)}`, nome: nome.slice(0, 40), grupo: 'Meus', r: lerReceita(r) };
    meus = [novo, ...meus];
    guardarMeusFiltros(meus);
    escolhido = novo.id;
    nomeando = null;
    void miniatura(novo);
  }
  async function tirarFiltro(f: Filtro) {
    if (!(await confirmar({ titulo: 'Apagar o filtro', texto: `Apagar "${f.nome}"? As imagens já feitas com ele continuam como estão.`, confirmar: 'Apagar', perigo: true }))) return;
    meus = meus.filter((x) => x.id !== f.id);
    guardarMeusFiltros(meus);
  }

  function fechar(caminho: string | null) {
    const p = pedido;
    pedido = null;
    of?.fechar();
    of = null;
    for (const b of Object.values(minis)) b.close();
    p?.resolver(caminho);
  }
  async function pronto() {
    if (!of || !pedido || !medidas || salvando) return;
    if (semEfeito(r)) return fechar(original === pedido.caminho ? null : original);
    salvando = true;
    erro = '';
    try {
      const final = lerReceita(r);
      const { blob } = await of.pedir({ tipo: 'final', r: final });
      const base = separarCaminho(original).nome.replace(/\.[^.]+$/, '');
      const nome = [...PRONTOS, ...meus].find((f) => f.id === escolhido)?.nome ?? 'filtro';
      const item = await salvarItem(PASTA, `${base} (${nome}).webp`, new Uint8Array(await blob!.arrayBuffer()));
      lembrarOrigem(item.caminho, { de: original, r: final });
      avisarMudancaGaleria();
      fechar(item.caminho);
    } catch (e) {
      erro = `Não deu para guardar a imagem: ${e instanceof Error ? e.message : e}`;
    } finally {
      salvando = false;
    }
  }

  function dividir(ev: PointerEvent) {
    const alvo = ev.currentTarget as HTMLElement;
    alvo.setPointerCapture(ev.pointerId);
    const q = alvo.parentElement!.getBoundingClientRect();
    const mover = (e: PointerEvent) => (divisa = Math.min(1, Math.max(0, (e.clientX - q.left) / q.width)));
    const fim = () => {
      alvo.removeEventListener('pointermove', mover);
      alvo.removeEventListener('pointerup', fim);
      alvo.removeEventListener('pointercancel', fim);
    };
    alvo.addEventListener('pointermove', mover);
    alvo.addEventListener('pointerup', fim);
    alvo.addEventListener('pointercancel', fim);
  }
  function tecla(ev: KeyboardEvent) {
    if (!pedido || document.querySelector('[role="alertdialog"]')) return;
    if (ev.key !== 'Escape') return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    if (nomeando !== null) nomeando = null;
    else if (aba) aba = '';
    else if (!salvando) fechar(null);
  }
  const daAba = (a: string) => (Object.entries(AJUSTES) as [Ajuste, (typeof AJUSTES)[Ajuste]][]).filter(([, x]) => x.aba === a);
  const mexida = (a: string) => (a === 'onde' ? !!r.onde : daAba(a).some(([k]) => r[k]));
  const focar = (e: HTMLInputElement) => e.focus();
</script>

<svelte:window onkeydowncapture={tecla} />

{#if pedido}
  <div class="filtro" role="dialog" aria-modal="true" aria-label="Filtros da imagem" tabindex="-1" bind:this={caixa}>
    <div class="palco" bind:clientWidth={larg} bind:clientHeight={alt}>
      {#if medidas}
        <div class="quadro" style="width:{cabe.w}px;height:{cabe.h}px">
          {#if divisa !== null}<img src={urlBiblioteca(original)} alt="Original" draggable="false" />{/if}
          <canvas bind:this={tela} aria-label="A imagem com o filtro" style={divisa === null ? '' : `clip-path:inset(0 0 0 ${divisa * 100}%)`}></canvas>
          {#if divisa !== null}
            <span class="selo antes">Antes</span><span class="selo depois">Depois</span>
            <div class="divisa" style="left:{divisa * 100}%" role="slider" tabindex="0" aria-label="Divisa entre antes e depois" aria-valuenow={Math.round(divisa * 100)} onpointerdown={dividir}
              onkeydown={(e) => { const d = e.key === 'ArrowLeft' ? -0.02 : e.key === 'ArrowRight' ? 0.02 : 0; if (d) { e.preventDefault(); divisa = Math.min(1, Math.max(0, divisa! + d)); } }}></div>
          {/if}
        </div>
      {:else if !erro}<p>Abrindo a imagem...</p>{/if}
      {#if erro}<p class="erro" role="alert">{erro}</p>{/if}
      {#if aba}
        <div class="ajustes" role="group" aria-label="Ajustes">
          {#if aba === 'onde'}
            {#each ONDE as [id, nome] (id)}<label class="op"><input type="radio" name="onde" value={id} checked={(r.onde ?? 'tudo') === id} onchange={() => (r = { ...r, onde: id === 'tudo' ? undefined : (id as Onde) })} /> {nome}</label>{/each}
          {:else}
            {#each daAba(aba) as [k, a] (k)}
              <label class="aj"><span>{a.nome}<output>{r[k] ?? 0}</output></span>
                <input type="range" min={a.min} max="100" value={r[k] ?? 0} aria-label={a.nome} oninput={(e) => mudar({ [k]: Number(e.currentTarget.value) })} ondblclick={() => mudar({ [k]: 0 })} /></label>
            {/each}
            {#if aba === 'cor'}<label class="op"><input type="color" value={r.corTingir ?? COR_TINGIR} aria-label="Cor do Tingir" oninput={(e) => mudar({ corTingir: e.currentTarget.value, tingir: r.tingir || 50 })} /> Cor do Tingir</label>{/if}
          {/if}
        </div>
      {/if}
    </div>
    <div class="barra">
      <div class="linha">
        <label class="forca">Força <input type="range" min="0" max="100" value={r.forca ?? 100} aria-label="Força" oninput={(e) => (r = { ...r, forca: Number(e.currentTarget.value) })} /><output>{r.forca ?? 100}</output></label>
        <div class="abas" role="group" aria-label="Ajustar">
          {#each ABAS as [id, nome] (id)}
            {@const I = ICONES[id]}
            <button type="button" aria-pressed={aba === id} title={nome} onclick={() => (aba = aba === id ? '' : id)}><I size={15} /> {nome}{#if mexida(id)}<i class="ponto"></i>{/if}</button>
          {/each}
          <button type="button" aria-pressed={aba === 'onde'} title="Em que parte da imagem" onclick={() => (aba = aba === 'onde' ? '' : 'onde')}><MapPin size={15} /> Onde{#if mexida('onde')}<i class="ponto"></i>{/if}</button>
        </div>
        <span class="folga"></span>
        <button type="button" class="ico" aria-label="Antes e depois" title="Antes e depois" aria-pressed={divisa !== null} onclick={() => (divisa = divisa === null ? 0.5 : null)}><Columns2 size={16} /></button>
        {#if nomeando !== null}
          <form onsubmit={guardarFiltro}><input type="text" maxlength="40" aria-label="Nome do filtro" placeholder="Nome do filtro" bind:value={nomeando} use:focar /><button type="submit" disabled={!nomeando.trim()}>Guardar</button></form>
        {:else}<button type="button" disabled={semEfeito({ ...r, forca: undefined })} onclick={() => (nomeando = '')}>Guardar como meu filtro</button>{/if}
        <button type="button" class="pri" disabled={!medidas || salvando} title="Guarda uma cópia na pasta Filtros; o original não muda" onclick={pronto}>{salvando ? 'Guardando...' : 'Pronto'}</button>
        <button type="button" class="ico" aria-label="Fechar sem filtrar" title="Fechar sem filtrar" disabled={salvando} onclick={() => fechar(null)}><X size={16} /></button>
      </div>
      <div class="tira" aria-label="Filtros prontos" role="group" onwheel={(e) => { if (!e.deltaX) e.currentTarget.scrollLeft += e.deltaY; }}>
        {#each grupos as [grupo, lista] (grupo)}
          <section aria-label={grupo}>
            <h3>{grupo}</h3>
            <div>
              {#each lista as f (f.id)}
                <span class="um">
                  <button type="button" class="pronto" aria-pressed={escolhido === f.id} onclick={() => usar(f)}><span class="mini">{#if minis[f.id]}<canvas use:pintarMini={minis[f.id]}></canvas>{/if}</span><span class="nome" title={f.nome}>{f.nome}</span></button>
                  {#if grupo === 'Meus'}<button type="button" class="tira-f" aria-label={`Apagar o filtro ${f.nome}`} title="Apagar" onclick={() => void tirarFiltro(f)}><Trash2 size={12} /></button>{/if}
                </span>
              {/each}
            </div>
          </section>
        {/each}
      </div>
    </div>
  </div>
{/if}

<style>
  /* por cima do seletor de imagem (90000), abaixo dos avisos (100000) */
  .filtro { position: fixed; inset: 0; z-index: 90500; display: flex; flex-direction: column; background: var(--bg); color: var(--texto); font-size: 13px; outline: none; }
  .palco { position: relative; flex: 1; min-height: 0; display: grid; place-items: center; overflow: hidden; }
  .quadro { position: relative; box-shadow: var(--elev-3); background: repeating-conic-gradient(#8883 0 25%, transparent 0 50%) 0 0 / 18px 18px; }
  .quadro img, .quadro > canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
  .divisa { position: absolute; top: 0; bottom: 0; width: 22px; margin-left: -11px; cursor: ew-resize; touch-action: none; background: linear-gradient(#fff, #fff) center / 2px 100% no-repeat; }
  .divisa::after { content: ''; position: absolute; left: 3px; top: 50%; width: 16px; height: 16px; margin-top: -8px; border-radius: 50%; background: #fff; box-shadow: 0 1px 5px rgba(0, 0, 0, 0.6); }
  .selo { position: absolute; top: 8px; padding: 2px 8px; border-radius: 99px; background: rgba(0, 0, 0, 0.6); color: #fff; font-size: 12px; pointer-events: none; }
  .antes { left: 8px; }
  .depois { right: 8px; }
  .ajustes { position: absolute; left: 16px; bottom: 12px; width: min(560px, calc(100% - 32px)); max-height: calc(100% - 24px); overflow-y: auto; box-sizing: border-box; display: grid; grid-template-columns: 1fr 1fr; gap: 12px 26px; padding: 14px 18px; border: 1px solid var(--borda); border-radius: var(--raio-g); background: var(--painel); box-shadow: var(--elev-3); }
  .aj { display: flex; flex-direction: column; gap: 3px; }
  .aj span { display: flex; justify-content: space-between; }
  .op { display: flex; align-items: center; gap: 8px; }
  output { min-width: 26px; text-align: right; color: var(--texto-2); font-variant-numeric: tabular-nums; }
  input[type='range'] { width: 100%; margin: 0; accent-color: var(--sage); }
  .barra { flex: none; border-top: 1px solid var(--borda); background: var(--painel); }
  .linha { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 9px 14px; border-bottom: 1px solid var(--borda); }
  .forca { display: flex; align-items: center; gap: 8px; }
  .forca input { width: 130px; }
  .abas { display: flex; gap: 4px; }
  .folga { flex: 1; }
  .linha button { position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 32px; padding: 0 11px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); font: inherit; cursor: pointer; white-space: nowrap; }
  .linha button:hover:not(:disabled) { background: var(--hover); }
  .linha button:disabled { opacity: 0.45; cursor: default; }
  .linha button[aria-pressed='true'] { background: var(--sel); color: var(--sage); border-color: var(--sage); }
  .linha .ico { width: 32px; padding: 0; }
  .linha .pri { border-color: var(--sage); background: var(--sage); color: var(--sobre-sage); font-weight: 600; }
  .linha .pri:hover:not(:disabled) { background: var(--sage); filter: brightness(1.08); }
  .ponto { width: 6px; height: 6px; border-radius: 50%; background: var(--sage); }
  form { display: flex; gap: 6px; }
  form input { width: 150px; height: 32px; box-sizing: border-box; padding: 0 9px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); font: inherit; }
  .tira { display: flex; gap: 20px; overflow-x: auto; padding: 8px 14px 10px; }
  section { flex: none; }
  section > div { display: flex; gap: 8px; }
  h3 { margin: 0 0 5px; font-family: var(--serif); font-weight: 500; font-size: 14.5px; color: var(--texto-2); }
  .um { position: relative; }
  .pronto { display: flex; flex-direction: column; align-items: center; gap: 4px; width: 108px; padding: 0; border: 0; background: none; color: var(--texto); font: inherit; font-size: 12px; cursor: pointer; }
  .mini { display: grid; place-items: center; width: 104px; height: 66px; border: 2px solid var(--borda); border-radius: var(--raio); overflow: hidden; background: var(--superf-2); }
  .mini canvas { width: 100%; height: 100%; object-fit: cover; }
  .pronto:hover .mini { border-color: var(--borda-forte); }
  .pronto[aria-pressed='true'] .mini { border-color: var(--sage); }
  .pronto[aria-pressed='true'] .nome { color: var(--sage); }
  .nome { max-width: 104px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tira-f { position: absolute; top: 4px; right: 6px; display: none; place-items: center; width: 22px; height: 22px; padding: 0; border: 0; border-radius: var(--raio-p); background: rgba(0, 0, 0, 0.65); color: #fff; cursor: pointer; }
  .um:hover .tira-f, .tira-f:focus-visible { display: grid; }
  .erro { color: var(--erro); }
</style>
