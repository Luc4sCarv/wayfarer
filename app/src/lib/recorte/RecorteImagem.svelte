<script lang="ts">
  // A janela de recortar: moldura que se move e se puxa, formas prontas, giro e espelho. Montada uma vez em main.ts.
  import { onMount, tick } from 'svelte';
  import { fade, scale } from 'svelte/transition';
  import { Crop, FlipHorizontal2, RotateCw } from 'lucide-svelte';
  import { dur } from '../anim';
  import { extensaoDe, lerArquivoBiblioteca, mimeDeArquivo } from '../arquivos';
  import { salvarItem, separarCaminho } from '../biblioteca';
  import { FORMAS, caixaDoFoco, caixaInicial, focoDaCaixa, medidasGiradas, moverCaixa, puxarCaixa, registrarRecorte, type Caixa, type FormaDoRecorte, type PedidoRecorte } from './recorte';

  let pedido = $state.raw<PedidoRecorte | null>(null);
  let imagem = $state.raw<ImageBitmap | null>(null);
  let forma = $state<FormaDoRecorte>('livre');
  let giro = $state(0);
  let espelho = $state(false);
  let c = $state.raw<Caixa>({ x: 0, y: 0, w: 1, h: 1 });
  let erro = $state('');
  let salvando = $state(false);
  let largura = $state(0);
  let altura = $state(0);
  let tela = $state<HTMLCanvasElement>();
  let caixa = $state<HTMLDivElement>();

  const p = $derived(FORMAS.find((f) => f.id === forma)!.p);
  /** a imagem girada, em pontos dela */
  const m = $derived(imagem ? medidasGiradas(imagem.width, imagem.height, giro) : { l: 1, a: 1 });
  const k = $derived(Math.min(1, Math.max(1, largura - 24) / m.l, Math.max(1, altura - 24) / m.a));

  async function abrir(x: PedidoRecorte) {
    erro = '';
    forma = x.quadro ? 'circulo' : (x.forma ?? 'livre');
    giro = 0;
    espelho = false;
    imagem = null;
    pedido = x;
    try {
      imagem = await createImageBitmap(x.quadro ? await x.quadro.ler() : new Blob([(await lerArquivoBiblioteca(x.caminho)) as BlobPart], { type: mimeDeArquivo(x.caminho) }));
      c = x.quadro ? caixaDoFoco(imagem.width, imagem.height, x.quadro.foco) : caixaInicial(imagem.width, imagem.height, p);
    } catch {
      erro = 'Esta imagem não abriu.';
    }
    await tick();
    caixa?.focus();
  }
  function fechar(caminho: string | null) {
    const x = pedido;
    pedido = null;
    imagem?.close();
    imagem = null;
    x?.resolver(caminho);
  }
  const recomecar = () => (c = caixaInicial(m.l, m.a, p));

  function desenhar(x: CanvasRenderingContext2D, z: number, dx: number, dy: number) {
    if (!imagem) return;
    x.setTransform(z, 0, 0, z, dx + (m.l / 2) * z, dy + (m.a / 2) * z);
    x.rotate((giro * Math.PI) / 180);
    x.scale(espelho ? -1 : 1, 1);
    x.drawImage(imagem, -imagem.width / 2, -imagem.height / 2);
    x.setTransform(1, 0, 0, 1, 0, 0);
  }
  $effect(() => {
    const t = tela;
    if (!t || !imagem) return;
    const r = window.devicePixelRatio || 1;
    t.width = Math.max(1, Math.round(m.l * k * r));
    t.height = Math.max(1, Math.round(m.a * k * r));
    const x = t.getContext('2d')!;
    x.imageSmoothingQuality = 'high';
    desenhar(x, k * r, 0, 0);
  });

  let gesto: { borda: string; x: number; y: number; c: Caixa } | null = null;
  function pegar(ev: PointerEvent, borda: string) {
    if (ev.button) return;
    ev.preventDefault();
    ev.stopPropagation();
    gesto = { borda, x: ev.clientX, y: ev.clientY, c };
    (ev.currentTarget as Element).setPointerCapture?.(ev.pointerId);
  }
  function mover(ev: PointerEvent) {
    if (!gesto) return;
    const dx = (ev.clientX - gesto.x) / k, dy = (ev.clientY - gesto.y) / k;
    c = gesto.borda ? puxarCaixa(gesto.c, gesto.borda, dx, dy, m.l, m.a, p) : moverCaixa(gesto.c, dx, dy, m.l, m.a);
  }
  function tecla(ev: KeyboardEvent) {
    // enquanto a janela está aberta, nenhuma tecla chega à tela de trás
    ev.stopImmediatePropagation();
    if (ev.key === 'Escape') { ev.preventDefault(); fechar(null); return; }
    if (!ev.key.startsWith('Arrow') || (ev.target as Element).closest('input')) return;
    ev.preventDefault();
    const q = ev.shiftKey ? 20 : 4;
    c = moverCaixa(c, ev.key === 'ArrowLeft' ? -q : ev.key === 'ArrowRight' ? q : 0, ev.key === 'ArrowUp' ? -q : ev.key === 'ArrowDown' ? q : 0, m.l, m.a);
  }

  async function salvar() {
    if (!pedido || !imagem || salvando) return;
    if (pedido.quadro) {
      pedido.quadro.resolver(focoDaCaixa(c, imagem.width, imagem.height));
      return fechar(null);
    }
    salvando = true;
    try {
      const reduz = Math.min(1, 4096 / Math.max(c.w, c.h));
      const s = document.createElement('canvas');
      s.width = Math.max(1, Math.round(c.w * reduz));
      s.height = Math.max(1, Math.round(c.h * reduz));
      const x = s.getContext('2d')!;
      x.imageSmoothingQuality = 'high';
      if (forma === 'circulo') {
        x.beginPath();
        x.ellipse(s.width / 2, s.height / 2, s.width / 2, s.height / 2, 0, 0, 7);
        x.clip();
      }
      desenhar(x, reduz, -c.x * reduz, -c.y * reduz);
      // com transparência (círculo, imagem girada, PNG) não pode virar JPG
      const jpg = forma !== 'circulo' && !(giro % 90) && /^jpe?g$/.test(extensaoDe(pedido.caminho));
      const b = await new Promise<Blob | null>((ok) => s.toBlob(ok, jpg ? 'image/jpeg' : 'image/png', 0.93));
      if (!b) throw new Error('não deu para gerar a imagem');
      const nome = separarCaminho(pedido.caminho).nome.replace(/\.[^.]*$/, '');
      const item = await salvarItem('Recortes', `${nome} (recorte).${jpg ? 'jpg' : 'png'}`, new Uint8Array(await b.arrayBuffer()));
      fechar(item.caminho);
    } catch (e) {
      erro = `Não foi possível salvar: ${e instanceof Error ? e.message : e}`;
    } finally {
      salvando = false;
    }
  }
  onMount(() => {
    registrarRecorte((x) => void abrir(x));
    return () => registrarRecorte(null);
  });
  const BORDAS = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
</script>

<svelte:window onkeydowncapture={(e) => pedido && tecla(e)} />

{#if pedido}
  <div class="fundo recorte" transition:fade|global={{ duration: dur(140) }} role="presentation">
    <div bind:this={caixa} class="janela" role="dialog" aria-modal="true" aria-label="Recortar a imagem" tabindex="-1" transition:scale|global={{ duration: dur(160), start: 0.97 }}>
      <h2><Crop size={18} /> {pedido.titulo ?? 'Recortar'}</h2>
      <div class="palco" bind:clientWidth={largura} bind:clientHeight={altura}>
        {#if erro}<p role="alert">{erro}</p>{/if}
        {#if imagem}
          <div class="folha" style:width={`${m.l * k}px`} style:height={`${m.a * k}px`}>
            <canvas bind:this={tela}></canvas>
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div class="corte" class:redondo={forma === 'circulo'} style:left={`${c.x * k}px`} style:top={`${c.y * k}px`} style:width={`${c.w * k}px`} style:height={`${c.h * k}px`}
              onpointerdown={(e) => pegar(e, '')} onpointermove={mover} onpointerup={() => (gesto = null)} onpointercancel={() => (gesto = null)}>
              {#each BORDAS as b (b)}<span class="alca {b}" data-borda={b} onpointerdown={(e) => pegar(e, b)} onpointermove={mover} onpointerup={() => (gesto = null)} onpointercancel={() => (gesto = null)}></span>{/each}
            </div>
          </div>
        {/if}
      </div>
      {#if !pedido.quadro}<div class="opcoes">
        <div class="formas" role="group" aria-label="Forma do recorte">
          {#each FORMAS as f (f.id)}<button type="button" aria-pressed={forma === f.id} onclick={() => { forma = f.id; recomecar(); }}>{f.nome}</button>{/each}
        </div>
        <label>Giro <input type="range" min="-180" max="180" aria-label="Giro da imagem" value={giro} oninput={(e) => { giro = e.currentTarget.valueAsNumber; recomecar(); }} /><output>{giro}°</output></label>
        <button type="button" title="Girar 90 graus" aria-label="Girar 90 graus" onclick={() => { giro = giro + 90 > 180 ? giro - 270 : giro + 90; recomecar(); }}><RotateCw size={15} /></button>
        <button type="button" title="Espelhar" aria-label="Espelhar" aria-pressed={espelho} onclick={() => (espelho = !espelho)}><FlipHorizontal2 size={15} /></button>
      </div>{/if}
      <footer>
        <span>{pedido.quadro ? 'Arraste o círculo e puxe os cantos. A imagem da ficha não muda.' : `${Math.round(c.w)} × ${Math.round(c.h)} pontos. O original não muda; o recorte vai para a pasta “Recortes”.`}</span>
        <button type="button" onclick={() => fechar(null)}>{pedido.inteira ? 'Voltar' : 'Cancelar'}</button>
        {#if pedido.inteira}<button type="button" onclick={() => fechar(pedido!.caminho)}>Usar inteira</button>{/if}
        <button type="button" class="pri" disabled={!imagem || salvando} onclick={salvar}>{salvando ? 'Salvando…' : pedido.quadro ? 'Usar este pedaço' : 'Usar o recorte'}</button>
      </footer>
    </div>
  </div>
{/if}

<style>
  .fundo { position: fixed; inset: 0; z-index: 90010; display: grid; place-items: center; background: rgba(0, 0, 0, 0.7); }
  .janela { width: min(920px, calc(100vw - 24px)); height: min(700px, calc(100vh - 24px)); box-sizing: border-box; display: flex; flex-direction: column; gap: 12px; padding: 16px 18px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel); color: var(--texto); box-shadow: var(--elev-3); outline: none; }
  h2 { display: flex; align-items: center; gap: 8px; margin: 0; font-family: var(--serif); font-weight: 400; font-size: 20px; }
  .palco { position: relative; flex: 1; min-height: 0; display: grid; place-items: center; overflow: hidden; border-radius: var(--raio-p); background: var(--campo); }
  .palco p { color: var(--erro); }
  .folha { position: relative; }
  canvas { width: 100%; height: 100%; display: block; }
  .corte { position: absolute; box-sizing: border-box; cursor: move; touch-action: none; outline: 1.5px solid #fff; box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.6); }
  .corte.redondo { border-radius: 50%; }
  .alca { position: absolute; width: 14px; height: 14px; margin: -7px; border: 1.5px solid #222; border-radius: 3px; background: #fff; touch-action: none; }
  .nw { left: 0; top: 0; cursor: nwse-resize; } .n { left: 50%; top: 0; cursor: ns-resize; } .ne { left: 100%; top: 0; cursor: nesw-resize; } .e { left: 100%; top: 50%; cursor: ew-resize; }
  .se { left: 100%; top: 100%; cursor: nwse-resize; } .s { left: 50%; top: 100%; cursor: ns-resize; } .sw { left: 0; top: 100%; cursor: nesw-resize; } .w { left: 0; top: 50%; cursor: ew-resize; }
  .opcoes, footer { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
  .formas { display: flex; gap: 4px; }
  label { display: flex; align-items: center; gap: 8px; margin-left: auto; font-size: 13px; }
  label input { width: 180px; accent-color: var(--sage); }
  output { width: 40px; color: var(--muted); font-size: 12px; }
  button { display: inline-flex; align-items: center; justify-content: center; min-height: 34px; padding: 0 12px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); font: inherit; font-size: 13px; cursor: pointer; }
  button:hover:not(:disabled) { background: var(--hover); }
  button:focus-visible { outline: 2px solid var(--sage); }
  button[aria-pressed='true'] { border-color: var(--sage); background: var(--sel); color: var(--sage); }
  button.pri { border-color: var(--sage); background: var(--sage); color: var(--sobre-sage); font-weight: 600; }
  button:disabled { opacity: 0.5; cursor: default; }
  footer span { flex: 1; min-width: 200px; color: var(--muted); font-size: 12px; }
</style>
