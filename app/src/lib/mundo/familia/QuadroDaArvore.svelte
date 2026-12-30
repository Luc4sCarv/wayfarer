<script lang="ts" module>
  export interface Camera {
    /** ponto da árvore no meio da tela */
    x: number;
    y: number;
    k: number;
  }
</script>

<script lang="ts">
  // O canvas da árvore: arrastar anda, a roda aproxima no ponteiro, o "+" e o recolher são cliques no desenho.
  import { onMount, untrack } from 'svelte';
  import { CARTAO, type Arvore } from '../genealogia';
  import { alvoEm, desenharArvore, esquecerMedidas, lerCores, type Alvo, type Cartao, type Cores } from './desenho';

  let { arvore, cartoes, selecionado, camera, oncamera, onselecionar, onmais, onrecolher, onabrir }: {
    arvore: Arvore;
    cartoes: ReadonlyMap<string, Cartao>;
    selecionado: string | null;
    camera: Camera | null;
    oncamera: (c: Camera) => void;
    onselecionar: (id: string | null) => void;
    /** o "+" de alguém; x e y na tela, relativos ao quadro */
    onmais: (id: string, x: number, y: number) => void;
    onrecolher: (id: string) => void;
    onabrir: (id: string) => void;
  } = $props();

  const MIN = 0.02;
  const MAX = 2;
  let caixa: HTMLDivElement;
  let tela: HTMLCanvasElement;
  let largura = $state(0);
  let altura = $state(0);
  let x = 0;
  let y = 0;
  let k = 1;
  let pronto = false;
  let quadro = 0;
  let cores: Cores;

  const paraTela = (ax: number, ay: number): [number, number] => [(ax - x) * k + largura / 2, (ay - y) * k + altura / 2];
  const paraArvore = (tx: number, ty: number): [number, number] => [(tx - largura / 2) / k + x, (ty - altura / 2) / k + y];

  function mudou() {
    oncamera({ x, y, k });
    pedir();
  }
  function pedir() {
    if (!quadro) quadro = requestAnimationFrame(desenhar);
  }
  export function enquadrar() {
    if (!largura || !altura) return;
    const w = arvore.largura || CARTAO.w;
    const h = arvore.altura || CARTAO.h;
    k = Math.max(MIN, Math.min(1, (largura - 60) / w, (altura - 60) / h));
    x = w / 2;
    y = h / 2;
    mudou();
  }
  export function aproximar(fator: number, tx = largura / 2, ty = altura / 2) {
    const [ax, ay] = paraArvore(tx, ty);
    k = Math.max(MIN, Math.min(MAX, k * fator));
    x = ax - (tx - largura / 2) / k;
    y = ay - (ty - altura / 2) / k;
    mudou();
  }
  /** leva alguém para o meio; `sempre: false` só se estiver fora da tela */
  export function centrar(id: string, sempre = true) {
    const p = arvore.pessoas.get(id);
    if (!p) return;
    const [tx, ty] = paraTela(p.x + CARTAO.w / 2, p.y + CARTAO.h / 2);
    if (!sempre && tx > 60 && tx < largura - 60 && ty > 40 && ty < altura - 40) return;
    k = Math.max(k, 0.6);
    x = p.x + CARTAO.w / 2;
    y = p.y + CARTAO.h / 2;
    mudou();
  }
  /** segura um cartão no mesmo lugar da tela quando a árvore é redesenhada em volta dele */
  export function segurar(id: string): () => void {
    const antes = arvore.pessoas.get(id);
    if (!antes) return () => {};
    const [dx, dy] = [antes.x - x, antes.y - y];
    return () => {
      const p = arvore.pessoas.get(id);
      if (!p) return;
      x = p.x - dx;
      y = p.y - dy;
      mudou();
    };
  }

  function desenhar() {
    quadro = 0;
    const g = tela.getContext('2d')!;
    const dpr = window.devicePixelRatio || 1;
    if (tela.width !== Math.round(largura * dpr) || tela.height !== Math.round(altura * dpr)) {
      tela.width = Math.round(largura * dpr);
      tela.height = Math.round(altura * dpr);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = cores.fundo;
    g.fillRect(0, 0, largura, altura);
    g.setTransform(dpr * k, 0, 0, dpr * k, dpr * (largura / 2 - x * k), dpr * (altura / 2 - y * k));
    const [x0, y0] = paraArvore(0, 0);
    const [x1, y1] = paraArvore(largura, altura);
    desenharArvore(g, arvore, cartoes, cores, { vista: [x0, y0, x1, y1], k, selecionado, botoes: true });
  }

  // ---------- ponteiro ----------
  let gesto: { px: number; py: number; x0: number; y0: number; andou: boolean; alvo: Alvo | null } | null = null;
  let ultimo = { id: '', quando: 0 };
  const ponto = (ev: { clientX: number; clientY: number }): [number, number] => {
    const r = tela.getBoundingClientRect();
    return [ev.clientX - r.left, ev.clientY - r.top];
  };
  const emBaixo = (tx: number, ty: number) => alvoEm(arvore, cartoes, ...paraArvore(tx, ty), k);
  function baixou(ev: PointerEvent) {
    if (ev.button !== 0) return;
    const [tx, ty] = ponto(ev);
    tela.setPointerCapture(ev.pointerId);
    tela.focus({ preventScroll: true });
    gesto = { px: tx, py: ty, x0: tx, y0: ty, andou: false, alvo: emBaixo(tx, ty) };
  }
  function moveu(ev: PointerEvent) {
    const [tx, ty] = ponto(ev);
    if (!gesto) {
      tela.style.cursor = emBaixo(tx, ty) ? 'pointer' : 'grab';
      return;
    }
    if (!gesto.andou && Math.hypot(tx - gesto.x0, ty - gesto.y0) < 4) return;
    gesto.andou = true;
    x -= (tx - gesto.px) / k;
    y -= (ty - gesto.py) / k;
    gesto.px = tx;
    gesto.py = ty;
    tela.style.cursor = 'grabbing';
    mudou();
  }
  function subiu() {
    const g = gesto;
    gesto = null;
    if (!g || g.andou) return;
    const a = g.alvo;
    if (!a) return onselecionar(null);
    if (a.parte === 'recolher') return onrecolher(a.id);
    if (a.parte === 'mais') {
      const p = arvore.pessoas.get(a.id)!;
      return onmais(a.id, ...paraTela(p.x + CARTAO.w - 2, p.y + 14));
    }
    const agora = performance.now();
    if (ultimo.id === a.id && agora - ultimo.quando < 400) onabrir(a.id);
    else onselecionar(a.id);
    ultimo = { id: a.id, quando: agora };
  }
  function roda(ev: WheelEvent) {
    ev.preventDefault();
    const escala = ev.deltaMode === 1 ? 40 : ev.deltaMode === 2 ? altura : 1;
    aproximar(Math.exp(-ev.deltaY * escala * 0.0016), ...ponto(ev));
  }
  function teclas(ev: KeyboardEvent) {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const passo = 80 / k;
    if (ev.key === 'ArrowLeft') x -= passo;
    else if (ev.key === 'ArrowRight') x += passo;
    else if (ev.key === 'ArrowUp') y -= passo;
    else if (ev.key === 'ArrowDown') y += passo;
    else if (ev.key === '+' || ev.key === '=') { ev.preventDefault(); return aproximar(1.3); }
    else if (ev.key === '-') { ev.preventDefault(); return aproximar(1 / 1.3); }
    else if (ev.key === 'Home' || ev.key === '0') { ev.preventDefault(); return enquadrar(); }
    else if (ev.key === 'Enter' && selecionado) return onabrir(selecionado);
    else return;
    ev.preventDefault();
    mudou();
  }

  $effect(() => {
    void arvore;
    void cartoes;
    void selecionado;
    untrack(pedir);
  });
  $effect(() => {
    if (!largura || !altura) return;
    untrack(() => {
      if (!pronto) {
        pronto = true;
        if (camera) ({ x, y, k } = camera);
        else enquadrar();
      }
      pedir();
    });
  });

  onMount(() => {
    cores = lerCores(tela);
    const tamanho = new ResizeObserver(([r]) => {
      largura = r.contentRect.width;
      altura = r.contentRect.height;
    });
    tamanho.observe(caixa);
    const tema = new MutationObserver(() => {
      cores = lerCores(tela);
      pedir();
    });
    tema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema-app', 'class', 'style'] });
    tela.addEventListener('wheel', roda, { passive: false });
    // a fonte pode chegar depois do primeiro desenho
    void document.fonts?.ready.then(() => {
      esquecerMedidas();
      pedir();
    });
    // para os testes: onde cada coisa está
    (tela as HTMLCanvasElement & { genealogia?: unknown }).genealogia = {
      pessoas: () => [...arvore.pessoas].map(([id, p]) => {
        const c = cartoes.get(id)!;
        const [cx, cy] = paraTela(p.x + CARTAO.w / 2, p.y + CARTAO.h / 2 - 8);
        return { id, nome: c.nome, datas: c.datas, cor: c.cor, secreto: c.secreto, retrato: !!c.retrato, geracao: p.geracao, ax: p.x, ay: p.y, x: cx, y: cy, mais: paraTela(p.x + CARTAO.w - 2, p.y + 2), recolher: c.temFilhos ? paraTela(p.x + CARTAO.w / 2, p.y + CARTAO.h) : null, escondidos: c.escondidos };
      }),
      linhas: () => arvore.linhas.map((l) => ({ estilo: l.estilo, secreto: l.secreto, rotulo: l.rotulo ?? '' })),
      desconhecidos: () => arvore.desconhecidos.length,
      vista: () => ({ x, y, k }),
      desenhado: () => !quadro,
    };
    return () => {
      cancelAnimationFrame(quadro);
      tamanho.disconnect();
      tema.disconnect();
      tela.removeEventListener('wheel', roda);
    };
  });
</script>

<div class="caixa" bind:this={caixa}>
  <!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role, a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
  <canvas bind:this={tela} tabindex="0" role="application" aria-label="Árvore genealógica. Setas andam, mais e menos aproximam, Home enquadra tudo."
    onpointerdown={baixou} onpointermove={moveu} onpointerup={subiu} onpointercancel={() => (gesto = null)} onkeydown={teclas}></canvas>
</div>

<style>
  .caixa { position: relative; flex: 1; min-height: 0; min-width: 0; overflow: hidden; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none; user-select: none; }
</style>
