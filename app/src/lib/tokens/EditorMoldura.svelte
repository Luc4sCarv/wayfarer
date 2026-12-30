<script lang="ts">
  // O editor de moldura de token: aro (cor, textura, largura, brilho), enfeites em volta e desenho à mão que pode se repetir em
  // volta. O que se edita é sempre o que cabe no texto da moldura; cada mudança é um passo de desfazer.
  import { onMount, untrack } from 'svelte';
  import { fade, scale } from 'svelte/transition';
  import { Dices, Eraser, Pencil, Redo2, Slash, Trash2, Undo2 } from 'lucide-svelte';
  import { dur } from '../anim';
  import { ENFEITES_MOLDURA, LINHAS_MOLDURA, MAX_MOLDURA_PROPRIA, MOLDURA_NOVA, TEXTURAS_MOLDURA, enxugar, escreverMoldura, lerMolduraPropria, tracoNoPonto, type MolduraPropria, type MolduraPropriaTexto, type TracoMoldura } from '../regras/molduraPropria';
  import { MOLDURAS, ehPronta } from '../regras/molduras';
  import { svgDoTraco } from '../mesa/molduraPropriaSvg';
  import { barrasDaMoldura, urlMoldura } from '../mesa/moldurasSvg';
  import type { FormaToken } from '../mesa/tokens';
  import { confirmar } from '../ui/confirmar';
  import { MAX_NOME_MOLDURA, PARTIDA, comTextura, guardarMoldura, suasMolduras } from './molduras.svelte';

  let { inicial, guardada, foto, letra = 'A', onsalvar, onfechar }: {
    /** a moldura de onde começar: o texto de uma feita, ou o id de uma pronta */
    inicial?: string;
    /** a que está sendo mudada; sem ela, nasce uma nova */
    guardada?: { id: string; nome: string };
    foto?: string;
    letra?: string;
    onsalvar: (texto: MolduraPropriaTexto) => void;
    onfechar: () => void;
  } = $props();

  const comeco = untrack(() => escreverMoldura(lerMolduraPropria(inicial) ?? (ehPronta(inicial) ? PARTIDA[inicial] : MOLDURA_NOVA)));
  let texto = $state<MolduraPropriaTexto>(comeco);
  const m = $derived(lerMolduraPropria(texto)!);
  let nome = $state(untrack(() => guardada?.nome ?? `Minha moldura ${suasMolduras().length + 1}`));
  let aba = $state<'aro' | 'enfeites' | 'desenho'>('aro');
  let forma = $state<FormaToken>('redondo');
  let aviso = $state('');

  // ---------- desfazer: a moldura é um texto, cada passo guarda o de antes ----------
  let antes = $state.raw<MolduraPropriaTexto[]>([]);
  let depois = $state.raw<MolduraPropriaTexto[]>([]);
  let ultima = '';
  /** `chave`: mudanças seguidas do mesmo controle (arrastar uma barra) são um passo só */
  function mudar(parte: Partial<MolduraPropria>, chave = ''): boolean {
    const novo = escreverMoldura({ ...m, ...parte });
    if (novo === texto) return true;
    if (novo.length > MAX_MOLDURA_PROPRIA) {
      aviso = 'O desenho encheu a moldura. Apague algum traço, ou use “Repetir em volta” em vez de desenhar várias vezes.';
      return false;
    }
    aviso = '';
    if (!chave || chave !== ultima) antes = [...antes.slice(-99), texto];
    ultima = chave;
    depois = [];
    texto = novo;
    return true;
  }
  function desfazer() {
    if (!antes.length) return;
    depois = [...depois, texto];
    texto = antes.at(-1)!;
    antes = antes.slice(0, -1);
    ultima = aviso = '';
  }
  function refazer() {
    if (!depois.length) return;
    antes = [...antes, texto];
    texto = depois.at(-1)!;
    depois = depois.slice(0, -1);
    ultima = '';
  }
  function sortear() {
    const um = <T,>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)];
    const tom = (h: number, s: number, l: number) => {
      const f = (n: number) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
      return `#${f(0)}${f(8)}${f(4)}`;
    };
    const h = Math.random() * 360, h2 = (h + um([0, 30, 180, 210])) % 360;
    mudar({
      textura: um(TEXTURAS_MOLDURA).id, cor: tom(h, 0.45, 0.42), cor2: tom(h2, 0.6, um([0.2, 0.75])), contorno: tom(h, 0.5, 0.1), largura: 5 + Math.floor(Math.random() * 8), linhas: um(LINHAS_MOLDURA).id, corLinha: tom(h2, 0.7, 0.7),
      enfeite: um(ENFEITES_MOLDURA).id, quantos: um([4, 6, 8, 12, 16]), tamanho: um([70, 85, 100, 115]), giro: um([0, 50]), corEnfeite: tom(h2, 0.65, 0.5), brilho: um([0, 0, 1, 2]), corBrilho: tom(h2, 0.9, 0.6),
    });
  }

  // ---------- desenhar ----------
  let ferramenta = $state<'lapis' | 'reta' | 'borracha'>('lapis');
  let caneta = $state({ cor: '#ffe9a0', grossura: 4, vezes: 4, espelho: false });
  let traco = $state.raw<number[] | null>(null);
  let palco = $state<HTMLDivElement>();
  let apagando = false;
  const doTraco = (pontos: number[]): TracoMoldura => ({ ...caneta, pontos });
  const cheio = $derived(Math.round((texto.length / MAX_MOLDURA_PROPRIA) * 100));
  function onde(ev: PointerEvent): [number, number] {
    const r = palco!.getBoundingClientRect();
    const c = (v: number) => Math.max(-60, Math.min(60, v));
    return [c(((ev.clientX - r.left) / r.width) * 120 - 60), c(((ev.clientY - r.top) / r.height) * 120 - 60)];
  }
  let vezApaga = 0;
  let borracha: [number, number] = [0, 0];
  /** apaga o que está entre o último ponto e este: o mouse rápido pula pedaços */
  function apagarAte(x: number, y: number) {
    const [x0, y0] = borracha;
    const passos = Math.max(1, Math.ceil(Math.hypot(x - x0, y - y0) / 2));
    for (let k = 1; k <= passos; k++) {
      const i = tracoNoPonto(m.tracos, x0 + ((x - x0) * k) / passos, y0 + ((y - y0) * k) / passos);
      if (i >= 0) mudar({ tracos: m.tracos.filter((_, j) => j !== i) }, `apagar${vezApaga}`);
    }
    borracha = [x, y];
  }
  function desce(ev: PointerEvent) {
    if (ev.button || aba !== 'desenho') return;
    ev.preventDefault();
    palco!.setPointerCapture?.(ev.pointerId);
    const p = onde(ev);
    if (ferramenta === 'borracha') {
      apagando = true;
      vezApaga++;
      borracha = p;
      apagarAte(...p);
    } else traco = p;
  }
  function anda(ev: PointerEvent) {
    if (apagando) return apagarAte(...onde(ev));
    if (!traco) return;
    const p = onde(ev);
    if (ferramenta === 'reta' || ev.shiftKey) traco = [traco[0], traco[1], ...p];
    else if (Math.hypot(p[0] - traco.at(-2)!, p[1] - traco.at(-1)!) >= 0.6) traco = [...traco, ...p];
  }
  function solta() {
    apagando = false;
    const t = traco;
    traco = null;
    if (t) mudar({ tracos: [...m.tracos, doTraco(enxugar(t))] });
  }

  // ---------- fechar e guardar ----------
  let salvou = false;
  async function fechar() {
    if (!salvou && texto !== comeco && !(await confirmar({ titulo: 'Fechar sem guardar?', texto: 'As mudanças desta moldura vão se perder.', confirmar: 'Fechar sem guardar', cancelar: 'Continuar editando', perigo: true }))) return;
    onfechar();
  }
  function salvar() {
    if (!guardarMoldura(nome, texto, guardada?.id)) return void (aviso = 'Não coube: exclua alguma das suas molduras antes de guardar outra.');
    salvou = true;
    onsalvar(texto);
    onfechar();
  }
  function tecla(ev: KeyboardEvent) {
    // com o diálogo de confirmar por cima, a tecla é dele
    if (document.querySelector('[role=alertdialog]')) return;
    // enquanto a janela está aberta, nenhuma tecla chega à tela de trás (atalhos da mesa)
    ev.stopImmediatePropagation();
    const digitando = (ev.target as Element).closest?.('input[type=text]');
    if (ev.key === 'Escape') {
      ev.preventDefault();
      if (traco) traco = null;
      else void fechar();
    } else if ((ev.ctrlKey || ev.metaKey) && !digitando && /^[zy]$/i.test(ev.key)) {
      ev.preventDefault();
      if (ev.key.toLowerCase() === 'y' || ev.shiftKey) refazer();
      else desfazer();
    }
  }
  let janela: HTMLDivElement;
  onMount(() => {
    const quem = document.activeElement as HTMLElement | null;
    janela.focus();
    return () => quem?.focus?.();
  });
  const barras = $derived(barrasDaMoldura(texto));
  /** a amostra de uma textura ou enfeite com as cores de agora */
  const amostra = (parte: Partial<MolduraPropria>) => urlMoldura(escreverMoldura({ ...m, tracos: [], brilho: 0, ...parte }), 'redondo');
</script>

<svelte:window onkeydowncapture={tecla} />

{#snippet cor(rotulo: string, campo: 'cor' | 'cor2' | 'contorno' | 'corLinha' | 'corEnfeite' | 'corBrilho')}
  <label class="cor"><input type="color" aria-label={rotulo} value={m[campo]} oninput={(e) => mudar({ [campo]: e.currentTarget.value }, campo)} />{rotulo}</label>
{/snippet}
{#snippet barra(rotulo: string, campo: 'largura' | 'quantos' | 'tamanho' | 'giro' | 'brilho', min: number, max: number, sufixo = '', passo = 1)}
  <label class="barra">{rotulo}<input type="range" aria-label={rotulo} {min} {max} step={passo} value={m[campo]} oninput={(e) => mudar({ [campo]: e.currentTarget.valueAsNumber }, campo)} /><output>{m[campo]}{sufixo}</output></label>
{/snippet}
{#snippet token(lado: number)}
  <span class="tk" class:quadrado={forma === 'quadrado'} style="width:{lado}px; height:{lado}px">
    <span class="miolo" style="font-size:{lado * 0.4}px">{#if foto}<img src={foto} alt="" draggable="false" />{:else}{letra}{/if}</span>
    <img class="aro" src={urlMoldura(texto, forma)} alt="" draggable="false" />
  </span>
{/snippet}

<div class="fundo" role="presentation" transition:fade={{ duration: dur(140) }}>
  <div bind:this={janela} class="janela" role="dialog" aria-modal="true" aria-label="Editor de moldura" tabindex="-1" transition:scale={{ duration: dur(160), start: 0.97 }}>
    <header>
      <h2>{guardada ? 'Mudar a moldura' : 'Criar moldura'}</h2>
      <input type="text" maxlength={MAX_NOME_MOLDURA} aria-label="Nome da moldura" bind:value={nome} />
      <button type="button" class="ico" aria-label="Desfazer" title="Desfazer (Ctrl+Z)" disabled={!antes.length} onclick={desfazer}><Undo2 size={15} /></button>
      <button type="button" class="ico" aria-label="Refazer" title="Refazer (Ctrl+Y)" disabled={!depois.length} onclick={refazer}><Redo2 size={15} /></button>
    </header>
    <div class="meio">
      <div class="esq">
        <div class="mapa">
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="palco" class:desenha={aba === 'desenho'} bind:this={palco} data-palco onpointerdown={desce} onpointermove={anda} onpointerup={solta} onpointercancel={() => { traco = null; apagando = false; }}>
            <span class="tk cheio" class:quadrado={forma === 'quadrado'}>
              <span class="miolo">{#if foto}<img src={foto} alt="" draggable="false" />{:else}{letra}{/if}</span>
              <img class="aro" src={urlMoldura(texto, forma)} alt="Prévia da moldura" draggable="false" />
            </span>
            {#if traco}
              <!-- só números e a cor do seletor entram no desenho -->
              <svg viewBox="-60 -60 120 120" aria-hidden="true">{@html svgDoTraco(doTraco(traco))}</svg>
            {/if}
          </div>
        </div>
        <div class="tamanhos">
          <div class="amostras" aria-label="Como fica na mesa" role="img">
            {#each [64, 40, 28] as l (l)}
              <span class="mini"><i class="pv" class:redonda={barras.redonda} style="width:{l * 0.9}px; background:linear-gradient(90deg, {barras.pv} 70%, {barras.trilho} 70%); border-color:{barras.borda}"></i>{@render token(l)}</span>
            {/each}
          </div>
          <div class="grupo" role="group" aria-label="Forma do token">
            <button type="button" aria-pressed={forma === 'redondo'} onclick={() => (forma = 'redondo')}>Redondo</button>
            <button type="button" aria-pressed={forma === 'quadrado'} onclick={() => (forma = 'quadrado')}>Quadrado</button>
          </div>
        </div>
      </div>
      <div class="dir">
        <div class="abas" role="tablist" aria-label="Partes da moldura">
          {#each [['aro', 'Aro'], ['enfeites', 'Enfeites'], ['desenho', 'Desenho']] as const as [id, r] (id)}<button type="button" role="tab" aria-selected={aba === id} onclick={() => (aba = id)}>{r}</button>{/each}
        </div>
        <div class="painel" role="tabpanel">
          {#if aba === 'aro'}
            <h3>Começar de</h3>
            <div class="grade prontas">
              {#each MOLDURAS as p (p.id)}<button type="button" title={p.nome} aria-label={`Começar de ${p.nome}`} onclick={() => mudar({ ...PARTIDA[p.id], tracos: m.tracos })}><img src={urlMoldura(escreverMoldura(PARTIDA[p.id]))} alt="" /></button>{/each}
              <button type="button" title="Sortear" aria-label="Sortear uma moldura" onclick={sortear}><Dices size={22} /></button>
            </div>
            <h3>Textura</h3>
            <div class="grade" role="group" aria-label="Textura">
              {#each TEXTURAS_MOLDURA as t (t.id)}<button type="button" aria-pressed={m.textura === t.id} onclick={() => mudar(comTextura(m, t.id))}><img src={amostra({ ...comTextura(m, t.id), tracos: [], brilho: 0, enfeite: 'nenhum', linhas: 'nenhuma', largura: 13 })} alt="" />{t.nome}</button>{/each}
            </div>
            <div class="linha">{@render cor('Cor', 'cor')}{@render cor('Segunda cor', 'cor2')}{@render cor('Contorno', 'contorno')}</div>
            {@render barra('Largura', 'largura', 2, 13)}
            <div class="linha">
              <label class="escolha">Linhas finas <select aria-label="Linhas finas" value={m.linhas} onchange={(e) => mudar({ linhas: e.currentTarget.value as MolduraPropria['linhas'] })}>{#each LINHAS_MOLDURA as l (l.id)}<option value={l.id}>{l.nome}</option>{/each}</select></label>
              {#if m.linhas !== 'nenhuma'}{@render cor('Cor das linhas', 'corLinha')}{/if}
            </div>
            {@render barra('Brilho', 'brilho', 0, 3)}
            {#if m.brilho}<div class="linha">{@render cor('Cor do brilho', 'corBrilho')}</div>{/if}
          {:else if aba === 'enfeites'}
            <h3>Em volta do aro</h3>
            <div class="grade" role="group" aria-label="Enfeite">
              {#each ENFEITES_MOLDURA as t (t.id)}<button type="button" aria-pressed={m.enfeite === t.id} onclick={() => mudar({ enfeite: t.id })}><img src={amostra({ enfeite: t.id, quantos: 6, tamanho: 140, giro: 0 })} alt="" />{t.nome}</button>{/each}
            </div>
            {#if m.enfeite !== 'nenhum'}
              <div class="linha">{@render cor('Cor do enfeite', 'corEnfeite')}</div>
              {@render barra('Quantos', 'quantos', 1, 32)}
              {@render barra('Tamanho', 'tamanho', 40, 200, '%', 5)}
              {@render barra('Girar', 'giro', 0, 100, '%', 5)}
            {/if}
          {:else}
            <p>Desenhe em cima do token, ao lado. O traço passa por cima da foto e do aro.</p>
            <div class="grupo" role="group" aria-label="Ferramenta">
              <button type="button" aria-pressed={ferramenta === 'lapis'} onclick={() => (ferramenta = 'lapis')}><Pencil size={14} /> Lápis</button>
              <button type="button" aria-pressed={ferramenta === 'reta'} onclick={() => (ferramenta = 'reta')}><Slash size={14} /> Reta</button>
              <button type="button" aria-pressed={ferramenta === 'borracha'} title="Clique ou passe por cima de um traço para apagar" onclick={() => (ferramenta = 'borracha')}><Eraser size={14} /> Borracha</button>
            </div>
            <div class="linha"><label class="cor"><input type="color" aria-label="Cor do traço" bind:value={caneta.cor} />Cor do traço</label></div>
            <label class="barra">Grossura<input type="range" aria-label="Grossura do traço" min="1" max="20" bind:value={caneta.grossura} /><output>{caneta.grossura}</output></label>
            <label class="barra">Repetir em volta<input type="range" aria-label="Repetir em volta" min="1" max="24" bind:value={caneta.vezes} /><output>{caneta.vezes}×</output></label>
            <label class="marca"><input type="checkbox" bind:checked={caneta.espelho} /> Espelhar cada traço</label>
            <div class="linha">
              <button type="button" disabled={!m.tracos.length} onclick={() => mudar({ tracos: [] })}><Trash2 size={14} /> Limpar o desenho</button>
              <span class="cheio-txt">Espaço usado: {cheio}%</span>
            </div>
          {/if}
        </div>
      </div>
    </div>
    <footer>
      <span role="status" class:erro={!!aviso}>{aviso || (guardada ? 'Quem já usa esta moldura muda junto.' : 'Fica em “Suas molduras”, para usar em qualquer personagem.')}</span>
      <button type="button" onclick={fechar}>Cancelar</button>
      <button type="button" class="pri" onclick={salvar}>Guardar moldura</button>
    </footer>
  </div>
</div>

<style>
  .fundo { position: fixed; inset: 0; z-index: 90000; display: grid; place-items: center; background: rgba(0, 0, 0, 0.6); }
  .janela { width: min(980px, calc(100vw - 24px)); height: min(720px, calc(100vh - 24px)); box-sizing: border-box; display: flex; flex-direction: column; gap: 12px; padding: 14px 18px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel); color: var(--texto); box-shadow: var(--elev-3); outline: none; font-size: 13px; }
  header, footer { display: flex; align-items: center; gap: 8px; }
  h2 { margin: 0; font-family: var(--serif); font-weight: 400; font-size: 20px; }
  header input { flex: 1; min-width: 80px; max-width: 280px; margin: 0 auto 0 8px; }
  input[type='text'] { height: 34px; box-sizing: border-box; padding: 0 10px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; }
  h3 { margin: 4px 0 0; font-size: 12.5px; font-weight: 600; color: var(--muted); }
  p { margin: 0; color: var(--muted); line-height: 1.45; }
  .meio { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) 372px; gap: 16px; }
  .esq { min-width: 0; min-height: 0; display: flex; flex-direction: column; gap: 10px; }
  /* o fundo imita um mapa, para julgar a moldura como ela vai aparecer */
  .mapa { flex: 1; min-height: 0; display: grid; place-items: center; container-type: size; border: 1px solid var(--borda); border-radius: var(--raio-m); background: var(--mapa); overflow: hidden; }
  .palco { position: relative; width: min(94cqw, 94cqh); aspect-ratio: 1; touch-action: none; user-select: none; }
  .palco.desenha { cursor: crosshair; }
  .palco svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .tk { position: relative; display: block; flex: none; }
  .tk.cheio { position: absolute; inset: 8.333%; container-type: size; font-size: 40cqh; }
  .tk.cheio .miolo { font-size: 40cqh; }
  .miolo { position: absolute; inset: 0; display: grid; place-items: center; border-radius: 50%; background: #1b1b1b; color: #fff; font-weight: 600; overflow: hidden; }
  .quadrado .miolo { border-radius: 7%; }
  .miolo img { width: 100%; height: 100%; object-fit: cover; }
  .aro { position: absolute; left: -10%; top: -10%; width: 120%; height: 120%; max-width: none; pointer-events: none; }
  .tamanhos { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
  .amostras { display: flex; align-items: flex-end; gap: 16px; padding: 8px 14px 10px; border-radius: var(--raio-m); background: var(--mapa); }
  .mini { display: flex; flex-direction: column; align-items: center; gap: 8px; }
  .pv { display: block; height: 4px; border: 1px solid; }
  .pv.redonda { border-radius: 9px; }
  .dir { min-height: 0; display: flex; flex-direction: column; gap: 10px; }
  .abas, .grupo { display: flex; }
  .abas button { flex: 1; }
  .abas button, .grupo button { border-radius: 0; margin-left: -1px; }
  .abas button:first-child, .grupo button:first-child { margin-left: 0; border-radius: var(--raio-p) 0 0 var(--raio-p); }
  .abas button:last-child, .grupo button:last-child { border-radius: 0 var(--raio-p) var(--raio-p) 0; }
  .painel { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; padding-right: 6px; }
  .painel > :global(*) { flex: none; }
  .grade { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
  .grade button { flex-direction: column; gap: 4px; min-height: 0; padding: 7px 2px 5px; font-size: 11px; line-height: 1.15; }
  .grade img { width: 46px; height: 46px; }
  .prontas { grid-template-columns: repeat(9, 1fr); gap: 4px; }
  .prontas button { padding: 3px 0; }
  .prontas img { width: 30px; height: 30px; }
  .linha { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }
  label { display: flex; align-items: center; gap: 7px; }
  input[type='color'] { flex: none; width: 32px; height: 28px; padding: 2px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); cursor: pointer; }
  .barra { display: grid; grid-template-columns: 104px 1fr 42px; }
  .barra input { min-width: 0; accent-color: var(--sage); }
  output { color: var(--muted); font-size: 12px; text-align: right; }
  .cheio-txt { color: var(--muted); font-size: 12px; }
  button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 34px; padding: 0 12px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); font: inherit; cursor: pointer; }
  button.ico { width: 34px; padding: 0; }
  button:hover:not(:disabled) { background: var(--hover); }
  button:focus-visible, input:focus-visible { outline: 2px solid var(--sage); outline-offset: 1px; position: relative; z-index: 1; }
  button[aria-pressed='true'], button[aria-selected='true'] { border-color: var(--sage); background: var(--sel); color: var(--sage); position: relative; z-index: 1; }
  button.pri { border-color: var(--sage); background: var(--sage); color: var(--sobre-sage); font-weight: 600; }
  button:disabled { opacity: 0.5; cursor: default; }
  footer span { flex: 1; min-width: 0; color: var(--muted); font-size: 12px; }
  footer .erro { color: var(--erro); }
  @media (max-width: 860px) { .meio { grid-template-columns: minmax(0, 1fr) 320px; } }
</style>
