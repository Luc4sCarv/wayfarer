<script lang="ts">
  // O quadro de desenhar uma letra: mão livre (que se alisa sozinha), reta, curva que se puxa pelo meio, círculo, e mover
  // os pontos do que já foi feito. Ímã na grade e espelho valem para todas.
  import { Circle, Grid3x3, FlipHorizontal2, FlipVertical2, Minus, MousePointer2, Pencil, Spline } from 'lucide-svelte';
  import { LIMITES_LINGUA } from '../../lingua/modelo';
  import { alcas, espelhar, imantar, maoLivre, mesmaPeca, mover, moverAlca, pecaEm, tracoDe, PASSO, type Forma, type Peca, type Ponto } from '../../lingua/desenho';
  import { caminhoDoTraco } from './letras';

  let { pecas, nome, sombra, mudar }: {
    pecas: readonly Peca[];
    /** como a letra se chama, para quem ouve a tela */
    nome: string;
    /** a letra comum, apagada no fundo enquanto não há desenho */
    sombra: string;
    mudar: (p: Peca[]) => void;
  } = $props();

  type Ferramenta = Forma | 'mover';
  const FERRAMENTAS = [['livre', 'Mão livre', Pencil], ['reta', 'Reta', Minus], ['curva', 'Curva: risque e depois puxe a bolinha do meio', Spline], ['circulo', 'Círculo', Circle], ['mover', 'Mover pontos e peças', MousePointer2]] as const;
  let ferramenta = $state<Ferramenta>('livre');
  let ima = $state(false);
  let espelho = $state<'' | 'lados' | 'cima'>('');
  let quadro = $state<SVGSVGElement>();
  let escolhida = $state(-1);
  /** o que está sendo feito agora: uma peça nova, ou outra versão de uma das que existem */
  let viva = $state.raw<{ i: number; p: Peca } | null>(null);
  const naTela = $derived(viva ? (viva.i < 0 ? [...pecas, viva.p] : pecas.map((q, k) => (k === viva!.i ? viva!.p : q))) : pecas);
  const pega = $derived(naTela[escolhida]);
  // só as bolinhas que servem: na ferramenta curva, a do meio da última
  const bolinhas = $derived(!pega ? [] : ferramenta === 'mover' ? alcas(pega).map((p, i) => [i, p] as const) : ferramenta === 'curva' && pega.f === 'curva' ? [[1, alcas(pega)[1]] as const] : []);

  const ponto = (ev: PointerEvent): Ponto => {
    const r = quadro!.getBoundingClientRect();
    const n = (v: number) => Math.round(Math.max(0, Math.min(100, v)) * 10) / 10;
    return [n(((ev.clientX - r.left) / r.width) * 100), n(((ev.clientY - r.top) / r.height) * 100)];
  };
  const certo = (p: Ponto, menos = -1): Ponto => (ima ? imantar(p, pecas.filter((_, i) => i !== menos)) : p);
  let parar: (() => void) | null = null;
  $effect(() => () => parar?.());

  function comecar(ev: PointerEvent) {
    if (ev.button !== 0) return;
    ev.preventDefault();
    quadro!.focus({ preventScroll: true });
    parar?.();
    const p0 = ponto(ev);
    const alca = bolinhas.find(([, [x, y]]) => Math.hypot(x - p0[0], y - p0[1]) < 5);
    let andar: (p: Ponto) => void;
    if (alca) {
      const i = escolhida, antes = pecas[i];
      andar = (p) => (viva = { i, p: moverAlca(antes, alca[0], certo(p, i)) });
    } else if (ferramenta === 'mover') {
      const i = (escolhida = pecaEm(pecas, p0));
      if (i < 0) return;
      const antes = pecas[i], [ax, ay] = alcas(antes)[0];
      andar = (p) => {
        const [x, y] = ima ? imantar([ax + p[0] - p0[0], ay + p[1] - p0[1]]) : [ax + p[0] - p0[0], ay + p[1] - p0[1]];
        viva = { i, p: mover(antes, x - ax, y - ay) };
      };
    } else {
      if (pecas.length >= LIMITES_LINGUA.tracos) return;
      escolhida = -1;
      const f = ferramenta;
      const a = f === 'livre' ? p0 : certo(p0);
      let riscado: number[] = [...a];
      const fazer = (b: Ponto): Peca =>
        f === 'livre' ? { f, p: riscado } : f === 'reta' ? { f, p: [...a, ...b] } : f === 'curva' ? { f, p: [...a, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, ...b] }
          : { f, p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2, Math.abs(b[1] - a[1]) / 2] };
      if (f === 'livre') viva = { i: -1, p: fazer(a) };
      andar = (p) => {
        if (f === 'livre') {
          const [ux, uy] = riscado.slice(-2);
          if (Math.hypot(p[0] - ux, p[1] - uy) < 1 || riscado.length >= LIMITES_LINGUA.pontos) return;
          riscado = [...riscado, ...p];
        }
        viva = { i: -1, p: fazer(certo2(p, f)) };
      };
    }
    const mexe = (e: PointerEvent) => andar(ponto(e));
    const fim = (guardar: boolean) => {
      removeEventListener('pointermove', mexe);
      removeEventListener('pointerup', solta);
      removeEventListener('pointercancel', cancela);
      parar = null;
      const v = viva;
      viva = null;
      if (!v || !guardar) return;
      if (v.i >= 0) return void (!mesmaPeca(v.p, pecas[v.i]) && mudar(pecas.map((q, k) => (k === v.i ? v.p : q))));
      const nova = v.p.f === 'livre' ? maoLivre(v.p.p) : { ...v.p, p: v.p.p.map((n) => Math.round(n * 10) / 10) };
      // um clique sem arrastar só vale como ponto na mão livre
      const t = nova.p;
      if (nova.f === 'circulo' ? t[2] < 1.5 && t[3] < 1.5 : nova.f !== 'livre' && Math.hypot(t.at(-2)! - t[0], t.at(-1)! - t[1]) < 3) return;
      if (nova.f === 'circulo') [t[2], t[3]] = [Math.max(2, t[2]), Math.max(2, t[3])];
      const outra = espelho ? espelhar(nova, espelho) : null;
      const todas = [...pecas, nova, ...(outra && !mesmaPeca(outra, nova) ? [outra] : [])].slice(0, LIMITES_LINGUA.tracos);
      escolhida = pecas.length;
      mudar(todas);
    };
    const solta = () => fim(true), cancela = () => fim(false);
    parar = cancela;
    addEventListener('pointermove', mexe);
    addEventListener('pointerup', solta);
    addEventListener('pointercancel', cancela);
  }
  const certo2 = (p: Ponto, f: Forma) => (f === 'livre' ? p : certo(p));

  function tecla(ev: KeyboardEvent) {
    if (ferramenta !== 'mover' || !pecas[escolhida]) return;
    const passo = ev.shiftKey ? PASSO : 1;
    const [dx, dy] = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo] }[ev.key] ?? [0, 0];
    if (dx || dy) mudar(pecas.map((q, k) => (k === escolhida ? mover(q, dx, dy) : q)));
    else if (ev.key === 'Delete' || ev.key === 'Backspace') { mudar(pecas.filter((_, k) => k !== escolhida)); escolhida = -1; }
    else if (ev.key === 'Escape' && !parar) escolhida = -1;
    else return;
    ev.preventDefault();
    ev.stopPropagation();
  }
</script>

<div class="desenhar">
  <div class="ferr" role="group" aria-label="Ferramentas de desenho">
    {#each FERRAMENTAS as [id, rotulo, Icone] (id)}
      <button type="button" class="mu-b ico" class:sel={ferramenta === id} aria-pressed={ferramenta === id} aria-label={rotulo.split(':')[0]} title={rotulo} onclick={() => { ferramenta = id; if (id !== 'mover') escolhida = -1; }}><Icone size={15} /></button>
    {/each}
    <span class="sep"></span>
    <button type="button" class="mu-b ico" class:sel={ima} aria-pressed={ima} aria-label="Ímã" title="Ímã: prende na grade e nas pontas dos traços" onclick={() => (ima = !ima)}><Grid3x3 size={15} /></button>
    <button type="button" class="mu-b ico" class:sel={espelho === 'lados'} aria-pressed={espelho === 'lados'} aria-label="Espelho dos lados" title="Espelho: repete do outro lado" onclick={() => (espelho = espelho === 'lados' ? '' : 'lados')}><FlipHorizontal2 size={15} /></button>
    <button type="button" class="mu-b ico" class:sel={espelho === 'cima'} aria-pressed={espelho === 'cima'} aria-label="Espelho de cima para baixo" title="Espelho: repete de cima para baixo" onclick={() => (espelho = espelho === 'cima' ? '' : 'cima')}><FlipVertical2 size={15} /></button>
  </div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
  <svg bind:this={quadro} class="papel" class:mover={ferramenta === 'mover'} viewBox="0 0 100 100" tabindex="0" role="img" aria-label={`Desenhar a letra ${nome}`} onpointerdown={comecar} onkeydown={tecla}>
    {#if ima}{#each { length: 11 } as _, i (i)}<path class="grade" d={`M0 ${i * PASSO}H100M${i * PASSO} 0V100`} />{/each}{/if}
    <line x1="0" x2="100" y1="20" y2="20" /><line x1="0" x2="100" y1="80" y2="80" />
    {#if espelho}<line class="eixo" x1={espelho === 'lados' ? 50 : 0} x2={espelho === 'lados' ? 50 : 100} y1={espelho === 'lados' ? 0 : 50} y2={espelho === 'lados' ? 100 : 50} />{/if}
    {#if !naTela.length}<text x="50" y="72">{sombra}</text>{/if}
    {#each naTela as q, i (i)}<path class="traco" class:pega={ferramenta === 'mover' && i === escolhida} d={caminhoDoTraco(tracoDe(q))} />{/each}
    {#if viva && viva.i < 0 && espelho}<path class="traco reflexo" d={caminhoDoTraco(tracoDe(espelhar(viva.p, espelho)))} />{/if}
    {#each bolinhas as [i, [x, y]] (i)}<circle class="alca" data-alca={i} cx={x} cy={y} r="2.8" />{/each}
  </svg>
</div>

<style>
  .desenhar { display: flex; flex-direction: column; gap: 6px; width: 290px; flex: none; }
  .ferr { display: flex; gap: 3px; }
  .ferr button { width: 32px; }
  .ferr .sel { background: var(--sel); color: var(--sage); border-color: var(--sage); }
  .sep { flex: 1; }
  .papel { width: 290px; height: 290px; border: 1px solid var(--borda-forte); border-radius: var(--raio); background: var(--campo); touch-action: none; cursor: crosshair; color: var(--texto); }
  .papel:focus-visible { outline: 2px solid var(--sage); outline-offset: 2px; }
  .papel.mover { cursor: default; }
  .papel.mover .traco, .alca { cursor: move; }
  line { stroke: var(--borda); stroke-width: 0.6; stroke-dasharray: 3 3; }
  .grade { stroke: var(--borda); stroke-width: 0.35; fill: none; }
  .eixo { stroke: var(--sage); }
  .traco { fill: none; stroke: currentColor; stroke-width: 5; stroke-linecap: round; stroke-linejoin: round; }
  .traco.pega { stroke: var(--sage); }
  .traco.reflexo { opacity: 0.45; }
  .alca { fill: var(--campo); stroke: var(--sage); stroke-width: 1.2; }
  text { text-anchor: middle; font-family: var(--serif); font-size: 72px; fill: var(--muted); opacity: 0.25; }
</style>
