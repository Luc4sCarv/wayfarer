<script lang="ts">
  // A linha do tempo, desenhada num canvas para aguentar mil eventos em PC fraco: a roda aproxima no ponteiro, arrastar
  // anda, a régua de cima cria período. Os nomes são espalhados em linhas para não se amontoarem.
  import { onMount, untrack } from 'svelte';
  import type { CoisaLigada } from '../modelo';
  import { arrumar, dataEm, deAbsoluto, diasNoAno, escreverAno, escreverData, faixaDe, GERAL, intervaloDoQuando, precisaoPara, tracos, type Arrumado, type Calendario, type Posto, type Quando } from '../tempo';

  export interface Evento {
    id: string;
    nome: string;
    quando: Quando;
    secreto: boolean;
    imagem?: string;
    /** o mapa, texto... que está junto (a primeira coisa) */
    coisa?: CoisaLigada;
  }
  /** onde a pessoa estava olhando: o dia no meio e os pixels por dia */
  export interface Vista {
    centro: number;
    pxDia: number;
  }

  let { cal, eventos, selecionado, vista, onvista, onselecionar, onabrir, oncriar }: {
    cal: Calendario;
    eventos: Evento[];
    selecionado: string | null;
    vista: Vista | null;
    onvista: (v: Vista) => void;
    onselecionar: (id: string | null) => void;
    onabrir: (id: string) => void;
    /** pedir o nome de um evento novo nesta data */
    oncriar: (quando: Quando) => void;
  } = $props();

  const REGUA = 34;
  const LINHA = 22;
  const MIN_PX = 1 / (365 * 400);
  const MAX_PX = 160;

  let caixa: HTMLDivElement;
  let tela: HTMLCanvasElement;
  let largura = $state(0);
  let altura = $state(0);
  // o que muda a cada quadro fica fora dos runes
  let pxDia = 1;
  let centro = 0;
  let rolado = 0;
  let pronto = false;
  let quadro = 0;
  let cores = { texto: '#eee', fraco: '#999', borda: '#333', forte: '#555', fundo: '#111', faixa: '#181818', acento: '#a9cdb0', aviso: '#e0b86a', fonte: 'sans-serif' };
  const larguras = new Map<string, number>();
  let arrumado: Arrumado = { faixas: [], postos: [] };
  let chave = '';
  let fundoFaixa: number[] = [];
  let alturaFaixa: number[] = [];

  const itens = $derived.by(() =>
    eventos.map((e) => {
      const [ini, fim] = intervaloDoQuando(cal, e.quando);
      return { id: e.id, faixa: faixaDe(e.quando), ini, fim, e };
    }),
  );
  const porId = $derived(new Map(itens.map((i) => [i.id, i])));
  const ordem = $derived.by(() => {
    const usadas = new Set(itens.map((i) => i.faixa));
    const outras = [...usadas].filter((f) => f !== GERAL).sort((a, b) => a.localeCompare(b, 'pt'));
    return usadas.has(GERAL) || !outras.length ? [GERAL, ...outras] : outras;
  });
  let versao = 0;

  const xDe = (d: number) => largura / 2 + (d - centro) * pxDia;
  const diaEm = (x: number) => centro + (x - largura / 2) / pxDia;

  export function enquadrar() {
    if (!itens.length) {
      centro = diasNoAno(cal, 0) / 2;
      pxDia = largura / (diasNoAno(cal, 0) * 12) || 0.1;
    } else {
      let a = Infinity;
      let b = -Infinity;
      for (const i of itens) {
        a = Math.min(a, i.ini);
        b = Math.max(b, i.fim);
      }
      const span = Math.max(b - a, diasNoAno(cal, 0) * 2);
      // sobra mais à direita, que é para onde os nomes crescem
      const esq = 40;
      const dir = Math.min(200, largura / 3);
      pxDia = Math.min(MAX_PX, Math.max(MIN_PX, (largura - esq - dir) / span));
      centro = (a + b) / 2 + (largura / 2 - esq - ((largura - esq - dir) / 2)) / pxDia;
    }
    rolado = 0;
    mudouVista();
  }
  export function aproximar(fator: number, x = largura / 2) {
    const d = diaEm(x);
    pxDia = Math.min(MAX_PX, Math.max(MIN_PX, pxDia * fator));
    centro = d - (x - largura / 2) / pxDia;
    mudouVista();
  }
  /** leva um evento para o meio da tela */
  export function mostrar(id: string) {
    const i = porId.get(id);
    if (!i) return;
    const x0 = xDe(i.ini);
    const x1 = xDe(i.fim);
    if (x1 < 20 || x0 > largura - 20) centro = (i.ini + i.fim) / 2;
    mudouVista();
  }
  function mudouVista() {
    onvista({ centro, pxDia });
    pedir();
  }
  function pedir() {
    if (!quadro) quadro = requestAnimationFrame(desenhar);
  }

  function lerCores() {
    const s = getComputedStyle(tela);
    const v = (n: string, p: string) => s.getPropertyValue(n).trim() || p;
    cores = { texto: v('--texto', '#eee'), fraco: v('--muted', '#999'), borda: v('--borda', '#333'), forte: v('--borda-forte', '#555'), fundo: v('--painel', '#111'), faixa: v('--superf', '#181818'), acento: v('--sage', '#a9cdb0'), aviso: v('--aviso', '#e0b86a'), fonte: s.fontFamily || 'sans-serif' };
    larguras.clear();
    chave = '';
  }
  function medir(g: CanvasRenderingContext2D, nome: string): number {
    let w = larguras.get(nome);
    if (w === undefined) larguras.set(nome, (w = Math.min(220, g.measureText(nome).width)));
    return w;
  }
  const curto = (g: CanvasRenderingContext2D, nome: string, max: number) => {
    if (medir(g, nome) <= max && g.measureText(nome).width <= max) return nome;
    let n = nome.length;
    while (n > 1 && g.measureText(`${nome.slice(0, n)}…`).width > max) n = Math.floor(n * 0.85);
    return n > 1 ? `${nome.slice(0, n)}…` : '';
  };

  function organizar(g: CanvasRenderingContext2D) {
    const k = `${versao}|${pxDia}|${altura}`;
    if (k === chave) return;
    chave = k;
    g.font = `12px ${cores.fonte}`;
    const max = Math.max(3, Math.floor((altura - REGUA) / Math.max(1, ordem.length) / LINHA) - 1);
    arrumado = arrumar(itens.map((i) => ({ id: i.id, faixa: i.faixa, ini: i.ini, fim: i.fim, nome: medir(g, i.e.nome) + (i.e.secreto ? 14 : 0) })), pxDia, max, ordem);
    let y = REGUA;
    fundoFaixa = [];
    // a linha de baixo de cada faixa guarda os pontos sem nome
    alturaFaixa = arrumado.faixas.map((f) => 18 + (f.linhas + 1) * LINHA);
    const sobra = (altura - REGUA - alturaFaixa.reduce((s, h) => s + h, 0)) / Math.max(1, alturaFaixa.length);
    if (sobra > 0) alturaFaixa = alturaFaixa.map((h) => h + sobra);
    for (const h of alturaFaixa) {
      fundoFaixa.push(y);
      y += h;
    }
  }
  /** a faixa em que cai uma altura da tela (-1 acima de todas) */
  function faixaNaAltura(y: number) {
    let i = fundoFaixa.length - 1;
    while (i >= 0 && y < fundoFaixa[i] - rolado) i--;
    return i;
  }
  const yDe = (p: Posto) => fundoFaixa[p.faixa] - rolado + 22 + (p.linha < 0 ? arrumado.faixas[p.faixa].linhas : p.linha) * LINHA + LINHA / 2;
  const maxRolado = () => Math.max(0, (fundoFaixa.at(-1) ?? REGUA) + (alturaFaixa.at(-1) ?? 0) - altura);

  /** o retângulo clicável de um evento, na tela */
  function area(p: Posto, g: CanvasRenderingContext2D) {
    const x0 = xDe(p.x0 / pxDia);
    const x1 = xDe(p.x1 / pxDia);
    const i = porId.get(p.id)!;
    const w = p.comNome ? medir(g, i.e.nome) + (i.e.secreto ? 14 : 0) : 0;
    if (p.barra) return { a: x0, b: Math.max(x1, p.comNome ? Math.max(x0, 6) + w + 12 : x1), x0, x1 };
    return { a: x0 - 7, b: x0 + (p.comNome ? w + 12 : 7), x0, x1: x0 };
  }

  function cadeado(g: CanvasRenderingContext2D, x: number, y: number) {
    g.strokeStyle = cores.aviso;
    g.fillStyle = cores.aviso;
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(x + 4.5, y - 2, 2.6, Math.PI, 0);
    g.stroke();
    g.fillRect(x + 0.5, y - 2, 8, 6.5);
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
    organizar(g);
    rolado = Math.min(rolado, maxRolado());
    g.fillStyle = cores.fundo;
    g.fillRect(0, 0, largura, altura);
    const ts = tracos(cal, diaEm(0) - 40 / pxDia, diaEm(largura), pxDia);
    // faixas
    arrumado.faixas.forEach((_, i) => {
      if (i % 2) {
        g.fillStyle = cores.faixa;
        g.fillRect(0, fundoFaixa[i] - rolado, largura, alturaFaixa[i]);
      }
    });
    g.lineWidth = 1;
    for (const t of ts) {
      const x = Math.round(xDe(t.d)) + 0.5;
      g.strokeStyle = cores.borda;
      g.globalAlpha = t.forte ? 1 : 0.55;
      g.beginPath();
      g.moveTo(x, REGUA);
      g.lineTo(x, altura);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.textBaseline = 'middle';
    // eventos
    g.save();
    g.beginPath();
    g.rect(0, REGUA, largura, altura - REGUA);
    g.clip();
    g.font = `12px ${cores.fonte}`;
    for (const p of arrumado.postos) {
      const y = yDe(p);
      if (y < REGUA - LINHA || y > altura + LINHA) continue;
      const r = area(p, g);
      if (r.b < 0 || r.a > largura) continue;
      const i = porId.get(p.id)!;
      const sel = p.id === selecionado;
      const cor = i.e.secreto ? cores.aviso : cores.acento;
      // uma data sem dia nem fim cobre um intervalo: a barra fica clara
      const vaga = !i.e.quando.fim && i.e.quando.ini.dia === undefined;
      if (p.barra) {
        const a = Math.max(-4, r.x0);
        const w = Math.max(6, Math.min(largura + 4, r.x1) - a);
        g.fillStyle = cor;
        g.globalAlpha = sel ? 0.45 : vaga ? 0.13 : 0.28;
        g.beginPath();
        g.roundRect(a, y - 9, w, 18, 5);
        g.fill();
        g.globalAlpha = 1;
        g.strokeStyle = cor;
        g.lineWidth = sel ? 2 : 1;
        g.setLineDash(i.e.secreto || vaga ? [4, 3] : []);
        g.stroke();
        g.setLineDash([]);
      } else {
        g.fillStyle = cor;
        g.beginPath();
        g.arc(r.x0, y, sel ? 6 : 4.5, 0, Math.PI * 2);
        g.fill();
        if (sel) {
          g.strokeStyle = cores.texto;
          g.lineWidth = 2;
          g.stroke();
        }
      }
      if (!p.comNome) continue;
      let x = p.barra ? Math.max(r.x0, 0) + 6 : r.x0 + 9;
      if (i.e.secreto) {
        cadeado(g, x, y);
        x += 13;
      }
      g.fillStyle = cores.texto;
      g.font = `${sel ? '600 ' : ''}12px ${cores.fonte}`;
      g.fillText(curto(g, i.e.nome, 220), x, y + 1);
    }
    // nomes das faixas, por cima
    if (ordem.length > 1 || ordem[0] !== GERAL) {
      g.font = `600 11px ${cores.fonte}`;
      arrumado.faixas.forEach((f, i) => {
        const y = fundoFaixa[i] - rolado + 10;
        g.fillStyle = cores.fundo;
        g.globalAlpha = 0.85;
        g.fillRect(4, y - 8, g.measureText(f.nome).width + 8, 16);
        g.globalAlpha = 1;
        g.fillStyle = cores.fraco;
        g.fillText(f.nome, 8, y);
      });
    }
    g.restore();
    // régua
    g.fillStyle = cores.faixa;
    g.fillRect(0, 0, largura, REGUA);
    g.strokeStyle = cores.forte;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(0, REGUA - 0.5);
    g.lineTo(largura, REGUA - 0.5);
    g.stroke();
    let livre = -Infinity;
    for (const t of ts) {
      const x = xDe(t.d);
      g.strokeStyle = cores.forte;
      g.beginPath();
      g.moveTo(Math.round(x) + 0.5, REGUA - (t.forte ? 10 : 6));
      g.lineTo(Math.round(x) + 0.5, REGUA);
      g.stroke();
      g.font = `${t.forte ? '600 ' : ''}11px ${cores.fonte}`;
      const w = g.measureText(t.rotulo).width;
      if (x + 4 < livre) continue;
      g.fillStyle = t.forte ? cores.texto : cores.fraco;
      g.fillText(t.rotulo, x + 4, 14);
      livre = x + 4 + w + 8;
    }
    // bem de perto a régua só mostra dias (ou meses): o canto diz de que mês (ou ano) eles são
    const porAno = (diasNoAno(cal, 0) / cal.meses.length) * pxDia;
    if (porAno >= 45) {
      const d = deAbsoluto(cal, diaEm(0));
      const rotulo = pxDia >= 30 || porAno >= 1000 ? `${cal.meses[d.mes].nome} de ${escreverAno(cal, d.ano)}` : `ano ${escreverAno(cal, d.ano)}`;
      g.font = `600 11px ${cores.fonte}`;
      g.fillStyle = cores.faixa;
      g.fillRect(0, 2, g.measureText(rotulo).width + 14, 23);
      g.fillStyle = cores.texto;
      g.fillText(rotulo, 7, 14);
    }
    // arrastando um período ou um evento sem data
    if (faixaNova) {
      const [a, b] = faixaNova;
      g.fillStyle = cores.acento;
      g.globalAlpha = 0.22;
      g.fillRect(Math.min(a, b), 0, Math.max(2, Math.abs(b - a)), altura);
      g.globalAlpha = 1;
    }
    if (mira) {
      g.strokeStyle = cores.acento;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(mira.x, REGUA);
      g.lineTo(mira.x, altura);
      g.stroke();
      g.font = `600 12px ${cores.fonte}`;
      const w = g.measureText(mira.texto).width + 12;
      const x = Math.min(largura - w - 4, mira.x + 6);
      g.fillStyle = cores.faixa;
      g.fillRect(x, mira.y - 11, w, 22);
      g.strokeRect(x, mira.y - 11, w, 22);
      g.fillStyle = cores.texto;
      g.fillText(mira.texto, x + 6, mira.y);
    }
  }

  // ---------- evento sem data arrastado para cá ----------
  let mira: { x: number; y: number; texto: string } | null = null;
  function sobre(cx: number, cy: number): { quando: Quando; x: number; y: number } | null {
    const r = tela.getBoundingClientRect();
    const x = cx - r.left;
    const y = cy - r.top;
    if (x < 0 || y < 0 || x > r.width || y > r.height) return null;
    const d = dataEm(cal, diaEm(x), precisaoPara(cal, pxDia));
    const i = faixaNaAltura(y);
    const faixa = i >= 0 ? arrumado.faixas[i].nome : GERAL;
    return { quando: { ini: d, ...(faixa !== GERAL ? { faixa } : {}) }, x, y };
  }
  /** mostra onde um evento arrastado cairia */
  export function apontar(cx: number, cy: number) {
    const s = sobre(cx, cy);
    mira = s && { x: s.x, y: Math.max(REGUA + 14, s.y), texto: escreverData(cal, s.quando.ini) };
    pedir();
  }
  export function soltar(cx: number, cy: number): Quando | null {
    const s = sobre(cx, cy);
    mira = null;
    pedir();
    return s?.quando ?? null;
  }

  // ---------- ponteiro ----------
  let faixaNova: [number, number] | null = null;
  let gesto: { x: number; y: number; px: number; py: number; modo: 'andar' | 'periodo'; andou: boolean; alvo: string | null } | null = null;
  let ultimoClique = { id: '', quando: 0 };
  const ponto = (ev: { clientX: number; clientY: number }) => {
    const r = tela.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  };
  function alvoEm(x: number, y: number): string | null {
    if (y < REGUA) return null;
    const g = tela.getContext('2d')!;
    g.font = `12px ${cores.fonte}`;
    // o que foi desenhado por cima ganha
    for (let k = arrumado.postos.length - 1; k >= 0; k--) {
      const p = arrumado.postos[k];
      const py = yDe(p);
      if (Math.abs(py - y) > LINHA / 2) continue;
      const r = area(p, g);
      if (x >= r.a && x <= r.b) return p.id;
    }
    return null;
  }
  function baixou(ev: PointerEvent) {
    if (ev.button !== 0) return;
    const { x, y } = ponto(ev);
    tela.setPointerCapture(ev.pointerId);
    tela.focus({ preventScroll: true });
    gesto = { x, y, px: x, py: y, modo: y < REGUA || ev.shiftKey ? 'periodo' : 'andar', andou: false, alvo: alvoEm(x, y) };
  }
  function moveu(ev: PointerEvent) {
    const { x, y } = ponto(ev);
    if (!gesto) {
      tela.style.cursor = y < REGUA ? 'col-resize' : alvoEm(x, y) ? 'pointer' : 'grab';
      return;
    }
    if (!gesto.andou && Math.hypot(x - gesto.x, y - gesto.y) < 4) return;
    gesto.andou = true;
    if (gesto.modo === 'periodo') {
      faixaNova = [gesto.x, x];
      pedir();
    } else {
      centro -= (x - gesto.px) / pxDia;
      rolado = Math.min(maxRolado(), Math.max(0, rolado - (y - gesto.py)));
      tela.style.cursor = 'grabbing';
      mudouVista();
    }
    gesto.px = x;
    gesto.py = y;
  }
  function subiu(ev: PointerEvent) {
    const g = gesto;
    gesto = null;
    faixaNova = null;
    if (!g) return;
    const { x, y } = ponto(ev);
    const precisao = precisaoPara(cal, pxDia);
    const i = faixaNaAltura(y);
    const faixa = y >= REGUA && i >= 0 && arrumado.faixas[i].nome !== GERAL ? { faixa: arrumado.faixas[i].nome } : {};
    if (g.modo === 'periodo' && g.andou) {
      const [a, b] = [Math.min(g.x, x), Math.max(g.x, x)];
      oncriar({ ini: dataEm(cal, diaEm(a), precisao), fim: dataEm(cal, diaEm(b), precisao), ...faixa });
    } else if (!g.andou) {
      if (g.alvo) {
        const agora = performance.now();
        if (ultimoClique.id === g.alvo && agora - ultimoClique.quando < 400) onabrir(g.alvo);
        else onselecionar(g.alvo);
        ultimoClique = { id: g.alvo, quando: agora };
      } else if (selecionado) onselecionar(null);
      else oncriar({ ini: dataEm(cal, diaEm(x), precisao), ...faixa });
    }
    pedir();
  }
  function cancelou() {
    gesto = null;
    faixaNova = null;
    pedir();
  }
  function roda(ev: WheelEvent) {
    ev.preventDefault();
    const escala = ev.deltaMode === 1 ? 40 : ev.deltaMode === 2 ? altura : 1;
    if (Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) {
      centro += (ev.deltaX * escala) / pxDia;
      mudouVista();
    } else aproximar(Math.exp(-ev.deltaY * escala * 0.0018), ponto(ev).x);
  }
  function teclas(ev: KeyboardEvent) {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const k = ev.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight') centro += ((k === 'ArrowLeft' ? -1 : 1) * largura * 0.15) / pxDia;
    else if (k === 'ArrowUp' || k === 'ArrowDown') rolado = Math.min(maxRolado(), Math.max(0, rolado + (k === 'ArrowUp' ? -LINHA : LINHA) * 2));
    else if (k === '+' || k === '=') { ev.preventDefault(); return aproximar(1.4); }
    else if (k === '-') { ev.preventDefault(); return aproximar(1 / 1.4); }
    else if (k === 'Home' || k === '0') { ev.preventDefault(); return enquadrar(); }
    else if (k === 'Enter' && selecionado) return onabrir(selecionado);
    else return;
    ev.preventDefault();
    mudouVista();
  }

  $effect(() => {
    void itens;
    void ordem;
    untrack(() => {
      versao++;
      pedir();
    });
  });
  $effect(() => {
    void selecionado;
    untrack(pedir);
  });
  $effect(() => {
    if (!largura || !altura) return;
    untrack(() => {
      if (!pronto) {
        pronto = true;
        if (vista) ({ centro, pxDia } = vista);
        else enquadrar();
      }
      pedir();
    });
  });

  onMount(() => {
    lerCores();
    const tamanho = new ResizeObserver(([x]) => {
      largura = x.contentRect.width;
      altura = x.contentRect.height;
    });
    tamanho.observe(caixa);
    const tema = new MutationObserver(() => {
      lerCores();
      pedir();
    });
    tema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema-app', 'class', 'style'] });
    tela.addEventListener('wheel', roda, { passive: false });
    // a fonte pode chegar depois do primeiro desenho
    void document.fonts?.ready.then(() => {
      larguras.clear();
      chave = '';
      pedir();
    });
    // para os testes: onde cada coisa está
    (tela as HTMLCanvasElement & { linha?: unknown }).linha = {
      postos: () => {
        const g = tela.getContext('2d')!;
        g.font = `12px ${cores.fonte}`;
        return arrumado.postos.map((p) => {
          const r = area(p, g);
          return { id: p.id, nome: porId.get(p.id)!.e.nome, faixa: arrumado.faixas[p.faixa].nome, x: r.x0, x1: r.x1, a: r.a, b: r.b, y: yDe(p), comNome: p.comNome, barra: p.barra };
        });
      },
      vista: () => ({ centro, pxDia, ano: deAbsoluto(cal, centro).ano }),
      x: (d: number) => xDe(d),
      dia: (x: number) => diaEm(x),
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
  <canvas bind:this={tela} tabindex="0" role="application" aria-label="Linha do tempo. Setas andam, mais e menos aproximam, Home enquadra tudo."
    onpointerdown={baixou} onpointermove={moveu} onpointerup={subiu} onpointercancel={cancelou} onkeydown={teclas}></canvas>
</div>

<style>
  .caixa { position: relative; flex: 1; min-height: 0; min-width: 0; overflow: hidden; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none; user-select: none; }
</style>
