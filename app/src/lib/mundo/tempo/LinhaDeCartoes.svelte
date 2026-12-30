<script lang="ts">
  // A linha do tempo em cartões: a linha no meio, um cartão por evento em cima ou embaixo e a haste até a data. Arrastar o
  // cartão de lado muda a data. Só existe na tela o que está à vista; o que não cabe fica como ponto e aparece de perto.
  import { onMount, untrack } from 'svelte';
  import { ChevronLeft, ChevronRight, Lock } from 'lucide-svelte';
  import { urlBiblioteca } from '../../arquivos';
  import { arrumarCartoes, dataEm, deAbsoluto, diasNoAno, escreverAno, escreverData, escreverQuando, intervaloDoQuando, levarQuando, precisaoPara, tracos, type Calendario, type Precisao, type Quando } from '../tempo';
  import type { Oficina } from '../oficina.svelte';
  import Previa from '../Previa.svelte';
  import type { Evento, Vista } from './LinhaDoTempo.svelte';

  let { oficina, fotos = false, cal, eventos, selecionado, vista, onvista, onselecionar, onabrir, oncriar, ondatar }: {
    oficina: Oficina;
    /** a foto grande em cima do nome */
    fotos?: boolean;
    cal: Calendario;
    eventos: Evento[];
    selecionado: string | null;
    vista: Vista | null;
    onvista: (v: Vista) => void;
    onselecionar: (id: string | null) => void;
    onabrir: (id: string) => void;
    oncriar: (quando: Quando) => void;
    ondatar: (id: string, quando: Quando) => void;
  } = $props();

  const FOTO = 96;
  const LARG = $derived(fotos ? 176 : 168);
  const BAIXO = 70;
  const ALTO = $derived(fotos ? BAIXO + FOTO - 8 : BAIXO);
  /** sem foto, o cartão continua baixo e encostado na linha */
  const temFoto = (e: Evento) => fotos && !!((e.imagem && urlBiblioteca(e.imagem)) || e.coisa);
  const VAO = 14;
  const HASTE = 40;
  const MIN_PX = 1 / (365 * 400);
  const MAX_PX = 160;

  let caixa: HTMLDivElement;
  let largura = $state(0);
  let altura = $state(0);
  let pxDia = $state(1);
  let centro = $state(0);
  let pronto = $state(false);

  const itens = $derived(eventos.map((e) => {
    const [ini, fim] = intervaloDoQuando(cal, e.quando);
    return { id: e.id, ini, fim, e };
  }));
  const porId = $derived(new Map(itens.map((i) => [i.id, i])));
  const niveis = $derived(Math.max(1, Math.min(4, Math.floor((altura / 2 - HASTE - 6) / (ALTO + VAO)))));
  const cartoes = $derived(arrumarCartoes(itens, pxDia, LARG, niveis));
  const xDe = (d: number) => largura / 2 + (d - centro) * pxDia;
  const diaEm = (x: number) => centro + (x - largura / 2) / pxDia;
  const meio = $derived(Math.round(altura / 2));

  const visiveis = $derived.by(() => {
    const c0 = largura / 2 - centro * pxDia;
    return cartoes.flatMap((c) => {
      const x = c.x + c0;
      // o escolhido sempre tem cartão, por cima dos outros
      if (!c.lado && c.id !== selecionado) return [];
      return x > -LARG && x < largura + LARG ? [{ ...c, x, lado: c.lado || 1, i: porId.get(c.id)! }] : [];
    });
  });
  /** todos os pontos à vista num desenho só (mil eventos de longe caem uns sobre os outros) */
  const pontos = $derived.by(() => {
    const c0 = largura / 2 - centro * pxDia;
    const vistos = new Set<number>();
    let [comuns, secretos] = ['', ''];
    for (const c of cartoes) {
      const x = Math.round(c.x + c0);
      if (x < -8 || x > largura + 8) continue;
      const secreto = porId.get(c.id)!.e.secreto;
      const k = secreto ? -x - 100 : x;
      if (vistos.has(k)) continue;
      vistos.add(k);
      if (secreto) secretos += `M${x} ${meio}h0`;
      else comuns += `M${x} ${meio}h0`;
    }
    return { comuns, secretos };
  });
  const periodos = $derived(itens.flatMap((i) => {
    if (!i.e.quando.fim) return [];
    const a = xDe(i.ini);
    const b = xDe(i.fim);
    return b < 0 || a > largura || b - a < 3 ? [] : [{ id: i.id, a: Math.max(-4, a), b: Math.min(largura + 4, b), secreto: i.e.secreto }];
  }));
  const regua = $derived(largura ? tracos(cal, diaEm(0) - 40 / pxDia, diaEm(largura), pxDia).map((t) => ({ ...t, x: xDe(t.d) })) : []);
  /** de perto a régua só mostra dias (ou meses): o canto diz de que mês (ou ano) */
  const ondeEstou = $derived.by(() => {
    const ano = diasNoAno(cal, 0) * pxDia;
    if (!largura || ano / cal.meses.length < 45) return '';
    const d = deAbsoluto(cal, centro);
    return pxDia >= 30 ? `${cal.meses[d.mes].nome} de ${escreverAno(cal, d.ano)}` : `Ano ${escreverAno(cal, d.ano)}`;
  });
  const antes = $derived(itens.reduce<typeof itens[number] | null>((m, i) => (xDe(i.ini) < 0 && (!m || i.ini > m.ini) ? i : m), null));
  const depois = $derived(itens.reduce<typeof itens[number] | null>((m, i) => (xDe(i.ini) > largura && (!m || i.ini < m.ini) ? i : m), null));

  function mudouVista() {
    onvista({ centro, pxDia });
  }
  export function enquadrar() {
    const ano = diasNoAno(cal, 0);
    if (!itens.length) {
      centro = ano / 2;
      pxDia = largura / (ano * 12) || 0.1;
    } else {
      const a = Math.min(...itens.map((i) => i.ini));
      const b = Math.max(...itens.map((i) => i.ini));
      const util = Math.max(120, largura - LARG - 60);
      pxDia = Math.min(MAX_PX, Math.max(MIN_PX, util / Math.max(b - a, ano * 2)));
      centro = (a + b) / 2;
    }
    mudouVista();
  }
  export function aproximar(fator: number, x = largura / 2) {
    const d = diaEm(x);
    pxDia = Math.min(MAX_PX, Math.max(MIN_PX, pxDia * fator));
    centro = d - (x - largura / 2) / pxDia;
    mudouVista();
  }
  /** Anos, meses ou dias: em volta do escolhido, ou do evento mais perto do meio */
  export function escala(p: Precisao) {
    const alvo = (selecionado && porId.get(selecionado)) || itens.reduce<typeof itens[number] | null>((m, i) => (!m || Math.abs(i.ini - centro) < Math.abs(m.ini - centro) ? i : m), null);
    if (p === 'ano') {
      enquadrar();
      // tudo num ano só: enquadrar mostraria meses
      if (precisaoPara(cal, pxDia) !== 'ano') pxDia = 48 / diasNoAno(cal, 0);
    } else {
      pxDia = p === 'mes' ? 104 / (diasNoAno(cal, 0) / cal.meses.length) : 58;
      if (alvo) centro = alvo.ini;
    }
    mudouVista();
  }
  export function mostrar(id: string) {
    const i = porId.get(id);
    if (!i) return;
    const x = xDe(i.ini);
    if (x < LARG / 2 || x > largura - LARG / 2) centro = i.ini;
    mudouVista();
  }

  // ---------- evento sem data arrastado para cá, e o cartão que está sendo levado ----------
  let mira = $state<{ x: number; texto: string } | null>(null);
  function sobre(cx: number, cy: number): { quando: Quando; x: number } | null {
    const r = caixa.getBoundingClientRect();
    const x = cx - r.left;
    if (x < 0 || cy < r.top || x > r.width || cy > r.bottom) return null;
    return { quando: { ini: dataEm(cal, diaEm(x), precisaoPara(cal, pxDia)) }, x };
  }
  export function apontar(cx: number, cy: number) {
    const s = sobre(cx, cy);
    mira = s && { x: s.x, texto: escreverData(cal, s.quando.ini) };
  }
  export function soltar(cx: number, cy: number): Quando | null {
    mira = null;
    return sobre(cx, cy)?.quando ?? null;
  }

  let levando = $state<{ id: string; dx: number; quando: Quando } | null>(null);
  let cancelar: (() => void) | null = null;
  function pegarCartao(ev: PointerEvent, id: string) {
    if (ev.button !== 0) return;
    ev.stopPropagation();
    const alvo = ev.currentTarget as HTMLElement;
    const q = porId.get(id)!.e.quando;
    const x0 = ev.clientX;
    const y0 = ev.clientY;
    alvo.setPointerCapture(ev.pointerId);
    const mover = (e: PointerEvent) => {
      const dx = e.clientX - x0;
      if (!levando && Math.hypot(dx, e.clientY - y0) < 5) return;
      levando = { id, dx, quando: levarQuando(cal, q, dx / pxDia, precisaoPara(cal, pxDia)) };
    };
    const fim = (vale: boolean) => {
      alvo.removeEventListener('pointermove', mover);
      alvo.removeEventListener('pointerup', soltou);
      alvo.removeEventListener('pointercancel', parou);
      cancelar = null;
      const l = levando;
      levando = null;
      if (!vale) return;
      if (!l) onselecionar(id);
      else if (JSON.stringify(l.quando) !== JSON.stringify(q)) {
        ondatar(id, l.quando);
        onselecionar(id);
      }
    };
    const soltou = () => fim(true);
    const parou = () => fim(false);
    cancelar = parou;
    alvo.addEventListener('pointermove', mover);
    alvo.addEventListener('pointerup', soltou);
    alvo.addEventListener('pointercancel', parou);
  }

  // ---------- o fundo: andar, criar, período ----------
  let faixaNova = $state<[number, number] | null>(null);
  let gesto: { x: number; y: number; px: number; periodo: boolean; andou: boolean } | null = null;
  const ponto = (ev: { clientX: number; clientY: number }) => {
    const r = caixa.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  };
  const naRegua = (y: number) => y > meio + 5 && y < meio + 30;
  function baixou(ev: PointerEvent) {
    if (ev.button !== 0 || (ev.target as Element).closest('button')) return;
    const { x, y } = ponto(ev);
    caixa.setPointerCapture(ev.pointerId);
    caixa.focus({ preventScroll: true });
    gesto = { x, y, px: x, periodo: ev.shiftKey || naRegua(y), andou: false };
  }
  function moveu(ev: PointerEvent) {
    const { x, y } = ponto(ev);
    if (!gesto) return;
    if (!gesto.andou && Math.hypot(x - gesto.x, y - gesto.y) < 4) return;
    gesto.andou = true;
    if (gesto.periodo) faixaNova = [gesto.x, x];
    else {
      centro -= (x - gesto.px) / pxDia;
      mudouVista();
    }
    gesto.px = x;
  }
  function subiu(ev: PointerEvent) {
    const g = gesto;
    gesto = null;
    faixaNova = null;
    if (!g) return;
    const { x, y } = ponto(ev);
    const p = precisaoPara(cal, pxDia);
    if (g.andou) {
      if (g.periodo) oncriar({ ini: dataEm(cal, diaEm(Math.min(g.x, x)), p), fim: dataEm(cal, diaEm(Math.max(g.x, x)), p) });
      return;
    }
    // em cima de um ponto (o evento pode não ter cartão)
    if (Math.abs(y - meio) < 10) {
      const perto = itens.map((i) => ({ i, d: Math.abs(xDe(i.ini) - x) })).filter((k) => k.d < 9).sort((a, b) => a.d - b.d)[0];
      if (perto) return onselecionar(perto.i.id);
    }
    if (selecionado) onselecionar(null);
    else oncriar({ ini: dataEm(cal, diaEm(x), p) });
  }
  function roda(ev: WheelEvent) {
    ev.preventDefault();
    const k = ev.deltaMode === 1 ? 40 : ev.deltaMode === 2 ? altura : 1;
    if (Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) {
      centro += (ev.deltaX * k) / pxDia;
      mudouVista();
    } else aproximar(Math.exp(-ev.deltaY * k * 0.0018), ponto(ev).x);
  }
  function teclas(ev: KeyboardEvent) {
    if (ev.key === 'Escape' && cancelar) {
      ev.stopPropagation();
      return cancelar();
    }
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const k = ev.key;
    const noCartao = (ev.target as Element).closest('.cartao');
    if (k === 'ArrowLeft' || k === 'ArrowRight') centro += ((k === 'ArrowLeft' ? -1 : 1) * largura * 0.15) / pxDia;
    else if (k === '+' || k === '=') { ev.preventDefault(); return aproximar(1.4); }
    else if (k === '-') { ev.preventDefault(); return aproximar(1 / 1.4); }
    else if (k === 'Home' || k === '0') { ev.preventDefault(); return enquadrar(); }
    else if (k === 'Enter' && (noCartao || selecionado)) { ev.preventDefault(); return onabrir((noCartao as HTMLElement | null)?.dataset.id ?? selecionado!); }
    else return;
    ev.preventDefault();
    mudouVista();
  }

  $effect(() => {
    if (!largura || !altura || pronto) return;
    untrack(() => {
      if (vista) ({ centro, pxDia } = vista);
      else enquadrar();
      pronto = true;
    });
  });
  onMount(() => {
    caixa.addEventListener('wheel', roda, { passive: false });
    return () => {
      caixa.removeEventListener('wheel', roda);
      cancelar?.();
    };
  });
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div class="caixa" bind:this={caixa} bind:clientWidth={largura} bind:clientHeight={altura} tabindex="0" role="application" aria-label="Linha do tempo em cartões. Setas andam, mais e menos aproximam, Home enquadra tudo."
  data-centro={centro} data-px={pxDia} onpointerdown={baixou} onpointermove={moveu} onpointerup={subiu} onpointercancel={() => { gesto = null; faixaNova = null; }} onkeydown={teclas}>
  {#if pronto}
    {#each visiveis as c (c.id)}
      {@const foto = temFoto(c.i.e)}
      {@const alto = foto ? ALTO : BAIXO}
      {@const topo = c.lado > 0 ? meio - HASTE - c.nivel * (ALTO + VAO) - alto : meio + HASTE + c.nivel * (ALTO + VAO)}
      <i class="haste" class:sel={c.id === selecionado} style="left:{c.x}px;top:{c.lado > 0 ? topo + alto : meio}px;height:{c.lado > 0 ? meio - topo - alto : topo - meio}px"></i>
      {@const img = c.i.e.imagem ? urlBiblioteca(c.i.e.imagem) : ''}
      <button type="button" class="cartao" class:sel={c.id === selecionado} class:secreto={c.i.e.secreto} class:com-img={img && !foto} class:foto class:indo={levando?.id === c.id} data-id={c.id} title="{c.i.e.nome}. Arraste de lado para mudar a data; dois cliques abrem"
        style="left:{c.x - LARG / 2 + (levando?.id === c.id ? levando.dx : 0)}px;top:{topo}px;width:{LARG}px;height:{alto}px" onpointerdown={(ev) => pegarCartao(ev, c.id)} ondblclick={() => onabrir(c.id)} onclick={(ev) => { if (!ev.detail) onselecionar(c.id); }}>
        {#if img}<img src={img} alt="" loading="lazy" draggable="false" style={foto ? `height:${FOTO}px` : ''} />{:else if foto && c.i.e.coisa}<Previa {oficina} coisa={c.i.e.coisa} l={LARG - 2} a={FOTO} />{/if}
        <span class="nome">{#if c.i.e.secreto}<Lock size={11} aria-label="(só do mestre)" /> {/if}{c.i.e.nome}</span>
        <small>{escreverQuando(cal, levando?.id === c.id ? levando.quando : c.i.e.quando)}</small>
      </button>
    {/each}
    <div class="linha" style="top:{meio}px"></div>
    {#each regua as t (t.d)}<i class="traco" class:forte={t.forte} style="left:{t.x}px;top:{meio}px"></i><span class="num" class:forte={t.forte} style="left:{t.x}px;top:{meio + 10}px">{t.rotulo}</span>{/each}
    {#each periodos as p (p.id)}<i class="periodo" class:secreto={p.secreto} class:sel={p.id === selecionado} style="left:{p.a}px;width:{p.b - p.a}px;top:{meio - 3}px"></i>{/each}
    <svg aria-hidden="true"><path d={pontos.comuns} /><path class="secreto" d={pontos.secretos} />{#if selecionado && porId.has(selecionado)}<circle cx={xDe(porId.get(selecionado)!.ini)} cy={meio} r="8" />{/if}</svg>
    {#if ondeEstou}<strong class="onde">{ondeEstou}</strong>{/if}
    {#if antes}<button type="button" class="ir esq" style="top:{meio}px" aria-label="Ir para o evento anterior" title="Antes: {antes.e.nome}" onclick={() => { centro = antes.ini; mudouVista(); }}><ChevronLeft size={16} /></button>{/if}
    {#if depois}<button type="button" class="ir dir" style="top:{meio}px" aria-label="Ir para o próximo evento" title="Depois: {depois.e.nome}" onclick={() => { centro = depois.ini; mudouVista(); }}><ChevronRight size={16} /></button>{/if}
    {#if faixaNova}<div class="nova" style="left:{Math.min(...faixaNova)}px;width:{Math.abs(faixaNova[1] - faixaNova[0])}px"></div>{/if}
    {#if mira}<div class="mira" style="left:{mira.x}px"><span style={mira.x > largura - 170 ? 'right:6px' : 'left:6px'}>{mira.texto}</span></div>{/if}
  {/if}
</div>

<style>
  .caixa { position: relative; flex: 1; min-height: 0; min-width: 0; overflow: hidden; touch-action: none; user-select: none; cursor: grab; outline: none; background: radial-gradient(ellipse at 50% 50%, color-mix(in srgb, var(--sage) 7%, var(--painel)), var(--painel) 70%); }
  .caixa:active { cursor: grabbing; }
  .caixa:focus-visible { box-shadow: inset 0 0 0 2px var(--sage); }
  .linha { position: absolute; left: 0; right: 0; height: 2px; margin-top: -1px; background: linear-gradient(90deg, transparent, var(--sage) 6%, var(--sage) 94%, transparent); pointer-events: none; }
  .haste { position: absolute; width: 1px; background: var(--borda-forte); pointer-events: none; }
  .haste.sel { background: var(--sage); }
  .traco { position: absolute; width: 1px; height: 7px; margin-top: -3px; background: var(--muted); pointer-events: none; }
  .traco.forte { height: 13px; margin-top: -6px; background: var(--texto-2); }
  .num { position: absolute; transform: translateX(-50%); padding: 0 4px; white-space: nowrap; font-size: 11px; color: var(--muted); background: color-mix(in srgb, var(--painel) 80%, transparent); border-radius: 3px; pointer-events: none; }
  .num.forte { color: var(--texto); font-weight: 600; }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  path { fill: none; stroke: var(--sage); stroke-width: 10; stroke-linecap: round; }
  path.secreto { stroke: var(--aviso); }
  circle { fill: none; stroke: var(--texto); stroke-width: 2; }
  .periodo { position: absolute; height: 6px; border-radius: 3px; background: var(--sage); opacity: 0.75; pointer-events: none; }
  .periodo.secreto { background: var(--aviso); }
  .periodo.sel { opacity: 1; box-shadow: 0 0 0 1px var(--texto); }
  .cartao { position: absolute; z-index: 1; box-sizing: border-box; display: flex; flex-direction: column; justify-content: center; gap: 3px; padding: 8px 12px; overflow: hidden; border: 1px solid var(--borda-forte); border-radius: var(--raio); background: var(--superf); color: var(--texto); box-shadow: var(--elev-2); font: inherit; text-align: left; cursor: ew-resize; touch-action: none; }
  .cartao:hover { border-color: var(--sage); }
  .cartao.sel { z-index: 3; border-color: var(--sage); box-shadow: 0 0 0 1px var(--sage), var(--elev-2); }
  .cartao.secreto { border: 1px dashed var(--aviso); }
  .cartao.indo { z-index: 4; box-shadow: 0 0 0 2px var(--sage), var(--elev-3); }
  .cartao:focus-visible { outline: 2px solid var(--sage); outline-offset: 2px; }
  .cartao img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .cartao.foto { justify-content: flex-start; gap: 1px; padding: 0 10px; }
  .cartao.foto img { position: static; flex: none; width: calc(100% + 20px); margin: 0 -10px 5px; }
  .cartao.foto :global(.previa) { flex: none; margin: 0 -10px 5px; pointer-events: none; }
  .com-img::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, rgba(0, 0, 0, 0.82), rgba(0, 0, 0, 0.45)); }
  .nome, small { position: relative; z-index: 1; }
  .nome { display: -webkit-box; line-clamp: 2; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 13px; font-weight: 600; line-height: 1.25; overflow-wrap: anywhere; }
  .nome :global(svg) { position: static; width: 11px; height: 11px; color: var(--aviso); }
  small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11.5px; color: var(--muted); }
  .com-img .nome { color: #fff; }
  .com-img small { color: #ddd; }
  .onde { position: absolute; left: 12px; top: 10px; font-family: var(--serif); font-weight: 500; font-size: 17px; pointer-events: none; }
  .ir { position: absolute; z-index: 5; display: grid; place-items: center; width: 30px; height: 30px; margin-top: -15px; padding: 0; border: 1px solid var(--borda-forte); border-radius: 50%; background: var(--painel); color: var(--texto); cursor: pointer; }
  .ir:hover { background: var(--hover); border-color: var(--sage); }
  .esq { left: 10px; }
  .dir { right: 10px; }
  .nova { position: absolute; top: 0; bottom: 0; background: color-mix(in srgb, var(--sage) 22%, transparent); pointer-events: none; }
  .mira { position: absolute; z-index: 6; top: 0; bottom: 0; width: 2px; background: var(--sage); pointer-events: none; }
  .mira span { position: absolute; top: 12px; padding: 3px 8px; white-space: nowrap; border: 1px solid var(--sage); border-radius: var(--raio-p); background: var(--menu); font-size: 12.5px; font-weight: 600; }
</style>
