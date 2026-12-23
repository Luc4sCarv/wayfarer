<script lang="ts">
  // Camada Luz (Fase 9). Desenha as paredes (só o mestre, com a camada Luz ativa), as portas e as janelas (todos), e trata os
  // cliques: o mestre desenha paredes/janelas/portas clique a clique (duplo clique termina; clicar no primeiro ponto fecha;
  // Enter termina; Esc cancela; Backspace volta um ponto) e edita pontos arrastando; qualquer um abre/fecha uma porta clicando nela
  // (o jogador só a que está ao lado de um token dele: quem decide é o servidor). O cálculo da visão fica em visaoMesa.ts.
  import type { ContextoGrade, Pt } from './geometria';
  import type { Pagina } from './paginas';
  import type { VistaMapa } from './mapa';
  import { adicionarFonte, mudarFonte, fonteNoPonto, novoIdFonte, adicionarParede, mudarParede, moverPonto, novoIdParede, paredeNoPonto, removerParede, removerPonto, todosSegmentos, verticeNoPonto, type ConfigLuz, type FonteLuz, type Parede, type TipoFonte, type TipoParede } from './luz';
  import { tokenNoPonto, todosTokens } from './tokens';
  import { configMesa } from '../configMesa';
  import { pedirQuadro } from './desempenho';

  export type FerramentaLuz = 'editar' | 'parede' | 'janela' | 'porta' | 'fonte' | 'nevoa';

  let { mapaEl, pagina, vista, largura, altura, ehMestre, camadaAtiva, ferramenta, ferramentaLuz = 'editar', grade, encaixarGrade = true, paredesSel = $bindable([]), fontesSel = $bindable([]), tipoFonte = 'tocha', posicaoToken = () => null, tracando = $bindable(false), onluz, onporta, onaviso }: {
    mapaEl: HTMLElement | undefined;
    /** a página como quem olha a vê (para os cliques não pegarem token escondido) */
    pagina: Pagina;
    vista: VistaMapa;
    largura: number;
    altura: number;
    ehMestre: boolean;
    camadaAtiva: string;
    /** ferramenta geral da mesa: só age com 'selecionar' */
    ferramenta: string;
    ferramentaLuz?: FerramentaLuz;
    grade: ContextoGrade;
    encaixarGrade?: boolean;
    /** paredes/portas/janelas selecionadas (várias, pela seleção em área) */
    paredesSel?: string[];
    /** Parte B: fontes de luz selecionadas (várias, pela seleção em área), o tipo que a ferramenta Fonte cria e onde está o token de uma fonte presa */
    fontesSel?: string[];
    tipoFonte?: TipoFonte;
    posicaoToken?: (id: string) => Pt | null;
    /** há um traço (parede/porta) ou um arrasto de ponto no meio: o clique no token não abre o menu nessa hora */
    tracando?: boolean;
    onluz: (f: (l: ConfigLuz) => ConfigLuz) => void;
    onporta: (id: string) => void;
    onaviso?: (texto: string) => void;
  } = $props();

  const luz = $derived(pagina.luz);
  const editando = $derived(ehMestre && camadaAtiva === 'luz');
  const ativo = $derived(ferramenta === 'selecionar');

  /** a polilinha em desenho (px do mundo) e onde está o cursor */
  let tracado = $state.raw<Pt[]>([]);
  let cursor = $state.raw<Pt | null>(null);
  /** vértice sendo arrastado: a prévia substitui o ponto até soltar */
  let arrasto = $state.raw<{ id: string; indice: number; para: Pt } | null>(null);

  const local = (e: { clientX: number; clientY: number }) => {
    const r = mapaEl!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const mundo = (e: { clientX: number; clientY: number }): Pt => {
    const p = local(e);
    return { x: (p.x - vista.x) / vista.zoom, y: (p.y - vista.y) / vista.zoom };
  };
  /** px da tela convertidos em px do mundo */
  const tela = (px: number) => px / vista.zoom;

  /** gruda nos pontos que já existem (fechar cantos sem frestas) e, com a grade quadrada, nos encontros dela */
  function encaixar(p: Pt, desligar: boolean, ignorar?: { id: string; indice: number }): Pt {
    if (desligar) return { x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 };
    let melhor: Pt | null = null;
    let dm = tela(12);
    const candidatos = [...tracado, ...luz.paredes.flatMap((w) => w.pontos.map((q, i) => (ignorar && ignorar.id === w.id && ignorar.indice === i ? null : q)).filter((q): q is Pt => !!q))];
    for (const q of candidatos) {
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d <= dm) {
        dm = d;
        melhor = q;
      }
    }
    if (melhor) return { ...melhor };
    if (encaixarGrade && grade.tipo === 'quadrado') {
      const gx = Math.round((p.x - grade.dx) / grade.tam) * grade.tam + grade.dx;
      const gy = Math.round((p.y - grade.dy) / grade.tam) * grade.tam + grade.dy;
      if (Math.hypot(gx - p.x, gy - p.y) <= tela(10)) return { x: gx, y: gy };
    }
    return { x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 };
  }

  const posFonte = (f: FonteLuz): Pt => (f.tokenId ? (posicaoToken(f.tokenId) ?? f) : f);
  function arrastarFonte(f: FonteLuz) {
    if (f.tokenId) return; // presa a um token: acompanha o token
    const mexer = (ev: PointerEvent) => (arrastoFonte = { id: f.id, para: mundo(ev) });
    const fim = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', mexer);
      window.removeEventListener('pointerup', fim);
      window.removeEventListener('pointercancel', fim);
      const a = arrastoFonte;
      arrastoFonte = null;
      if (a && ev.type === 'pointerup') onluz((l) => mudarFonte(l, f.id, { x: a.para.x, y: a.para.y }));
    };
    window.addEventListener('pointermove', mexer);
    window.addEventListener('pointerup', fim);
    window.addEventListener('pointercancel', fim);
  }
  let arrastoFonte = $state.raw<{ id: string; para: Pt } | null>(null);
  $effect(() => {
    tracando = tracado.length > 0 || arrasto !== null || arrastoFonte !== null;
  });

  let ultimoClique = { t: 0, x: 0, y: 0 };
  const ehDuplo = (e: PointerEvent) => {
    const duplo = e.timeStamp - ultimoClique.t < 400 && Math.hypot(e.clientX - ultimoClique.x, e.clientY - ultimoClique.y) < 6;
    ultimoClique = duplo ? { t: 0, x: 0, y: 0 } : { t: e.timeStamp, x: e.clientX, y: e.clientY };
    return duplo;
  };

  function terminar(fechar = false) {
    const pts = tracado.filter((q, i) => i === 0 || Math.hypot(q.x - tracado[i - 1].x, q.y - tracado[i - 1].y) > 0.5);
    const tipo = ferramentaLuz as TipoParede;
    tracado = [];
    cursor = null;
    if (pts.length < 2) return;
    const id = novoIdParede(luz.paredes.map((w) => w.id));
    const pontos = tipo === 'porta' ? pts.slice(0, 2) : pts;
    onluz((l) => adicionarParede(l, { id, tipo, pontos, ...(fechar && tipo !== 'porta' && pts.length > 2 ? { fechada: true } : {}), ...(tipo === 'porta' ? { aberta: false } : {}) }));
    paredesSel = [id];
    fontesSel = [];
  }
  function cancelar() {
    tracado = [];
    cursor = null;
  }

  function aoApertar(e: PointerEvent) {
    if (e.button !== 0 || !mapaEl) return;
    if ((e.target as HTMLElement).closest?.('.flutua, .mira-camada, .fx-camada')) return;
    const bruto = mundo(e);
    // Y5: duplo clique numa porta abre/fecha com qualquer ferramenta (só fora da edição da Luz); o jogador também abre com 1 clique na ferramenta Selecionar
    if (!(ativo && editando)) {
      if (!luz.ativa) return;
      const t = paredeNoPonto(luz, bruto, tela(10));
      if (!t || t.parede.tipo !== 'porta') return;
      if (tokenNoPonto(todosTokens(pagina).map((x) => x.token), bruto, pagina.celulaPx)) return; // token por cima da porta: o clique é do token
      if (ativo && !ehMestre) {
        e.stopImmediatePropagation();
        e.preventDefault();
        return onporta(t.parede.id);
      }
      if (!ehDuplo(e)) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      return onporta(t.parede.id);
    }
    if (ferramentaLuz === 'nevoa') return; // a névoa manual tem o próprio pincel (PincelNevoa)
    const consumir = () => {
      e.stopImmediatePropagation();
      e.preventDefault();
    };

    if (editando && ferramentaLuz === 'fonte') {
      consumir();
      const f = fonteNoPonto(luz, bruto, tela(12), posFonte);
      if (f) {
        fontesSel = [f.id];
        paredesSel = [];
        arrastarFonte(f);
        return;
      }
      const id = novoIdFonte(luz.fontes.map((x) => x.id));
      const p = encaixar(bruto, true);
      onluz((l) => adicionarFonte(l, { id, tipo: tipoFonte, x: p.x, y: p.y }));
      fontesSel = [id];
      paredesSel = [];
      return;
    }

    if (editando && ferramentaLuz !== 'editar') {
      consumir();
      const duplo = ehDuplo(e);
      const p = encaixar(bruto, e.shiftKey);
      // clicar no primeiro ponto (com 3+) fecha a figura
      if (tracado.length >= 3 && Math.hypot(p.x - tracado[0].x, p.y - tracado[0].y) < tela(1)) return terminar(true);
      if (duplo) {
        if (tracado.length >= 1 && (tracado.length === 1 || Math.hypot(p.x - tracado[tracado.length - 1].x, p.y - tracado[tracado.length - 1].y) > tela(1))) tracado = [...tracado, p];
        return terminar();
      }
      tracado = [...tracado, p];
      if (ferramentaLuz === 'porta' && tracado.length === 2) terminar();
      return;
    }

    if (editando) {
      // editar: arrastar um vértice da parede selecionada, selecionar outra, apagar vértice com Alt, ou limpar a seleção
      const tol = tela(9);
      const fo = fonteNoPonto(luz, bruto, tela(12), posFonte);
      if (fo) {
        consumir();
        fontesSel = [fo.id];
        paredesSel = [];
        arrastarFonte(fo);
        return;
      }
      const v = verticeNoPonto(luz, bruto, tol, paredesSel.length === 1 ? paredesSel[0] : undefined);
      if (v) {
        consumir();
        if (e.altKey) return void onluz((l) => removerPonto(l, v.id, v.indice));
        arrastarVertice(v.id, v.indice);
        return;
      }
      const t = paredeNoPonto(luz, bruto, tela(8));
      if (t) {
        consumir();
        const duplo = ehDuplo(e);
        paredesSel = [t.parede.id];
        fontesSel = [];
        if (duplo && t.parede.tipo === 'porta') onporta(t.parede.id);
        else if (duplo && e.shiftKey === false && t.parede.tipo !== 'porta') {
          // duplo clique no meio de um trecho cria um vértice ali (para dobrar a parede)
          const p = encaixar(bruto, true);
          const pts = [...t.parede.pontos];
          pts.splice(t.segmento + 1, 0, p);
          onluz((l) => mudarParede(l, t.parede.id, { pontos: pts }));
        }
        return;
      }
      if (paredesSel.length) paredesSel = [];
      if (fontesSel.length) fontesSel = [];
      return;
    }
  }

  function arrastarVertice(id: string, indice: number) {
    const mexer = (ev: PointerEvent) => {
      arrasto = { id, indice, para: encaixar(mundo(ev), ev.shiftKey, { id, indice }) };
    };
    const fim = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', mexer);
      window.removeEventListener('pointerup', fim);
      window.removeEventListener('pointercancel', fim);
      const a = arrasto;
      arrasto = null;
      if (a && ev.type === 'pointerup') onluz((l) => moverPonto(l, id, indice, a.para));
    };
    window.addEventListener('pointermove', mexer);
    window.addEventListener('pointerup', fim);
    window.addEventListener('pointercancel', fim);
  }

  function aoMover(e: PointerEvent) {
    if (!tracado.length || !mapaEl) return;
    cursor = encaixar(mundo(e), e.shiftKey);
  }

  function tecla(e: KeyboardEvent) {
    if (!editando || !ativo) return;
    if ((e.target as HTMLElement)?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    if (tracado.length) {
      if (e.key === 'Escape') { cancelar(); e.preventDefault(); e.stopPropagation(); }
      else if (e.key === 'Enter') { terminar(); e.preventDefault(); }
      else if (e.key === 'Backspace') { tracado = tracado.slice(0, -1); e.preventDefault(); }
      return;
    }
    if (fontesSel.length && (e.key === 'Delete' || e.key === 'Backspace')) {
      e.preventDefault();
      const ids = new Set(fontesSel);
      onluz((l) => ({ ...l, fontes: l.fontes.filter((f) => !ids.has(f.id)) }));
      fontesSel = [];
      return;
    }
    if (paredesSel.length && (e.key === 'Delete' || e.key === 'Backspace')) {
      e.preventDefault();
      const ids = new Set(paredesSel);
      onluz((l) => ({ ...l, paredes: l.paredes.filter((w) => !ids.has(w.id)) }));
      paredesSel = [];
    } else if (e.key === 'Escape' && paredesSel.length) paredesSel = [];
  }

  $effect(() => {
    const el = mapaEl;
    if (!el) return;
    el.addEventListener('pointerdown', aoApertar, true);
    el.addEventListener('pointermove', aoMover);
    return () => {
      el.removeEventListener('pointerdown', aoApertar, true);
      el.removeEventListener('pointermove', aoMover);
    };
  });
  // trocar de ferramenta, de camada ou de página joga fora o traço pela metade
  $effect(() => {
    void [ferramentaLuz, camadaAtiva, pagina.id];
    tracado = [];
    cursor = null;
  });
  $effect(() => {
    if (fontesSel.some((id) => !luz.fontes.some((f) => f.id === id))) fontesSel = fontesSel.filter((id) => luz.fontes.some((f) => f.id === id));
  });
  $effect(() => {
    if (paredesSel.some((id) => !luz.paredes.some((w) => w.id === id))) paredesSel = paredesSel.filter((id) => luz.paredes.some((w) => w.id === id));
  });

  // ---------- desenho ----------
  let cv: HTMLCanvasElement | undefined = $state();
  const quadro = { ultimo: 0, id: 0 };
  const COR: Record<TipoParede, string> = { parede: '#ff7043', janela: '#4fc3f7', porta: '#d9a441' };
  const COR_ABERTA = '#7fcf6f';

  function desenhar() {
    const c = cv;
    if (!c || largura <= 0 || altura <= 0) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(largura * dpr);
    const H = Math.round(altura * dpr);
    if (c.width !== W) c.width = W;
    if (c.height !== H) c.height = H;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, largura, altura);
    if (!editando && !luz.ativa) return;
    ctx.save();
    ctx.translate(vista.x, vista.y);
    ctx.scale(vista.zoom, vista.zoom);
    const u = 1 / vista.zoom;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const veTudo = editando;
    const trocada = (w: Parede): Parede => (arrasto && arrasto.id === w.id ? { ...w, pontos: w.pontos.map((q, i) => (i === arrasto!.indice ? arrasto!.para : q)) } : w);
    for (const w0 of luz.paredes) {
      if (w0.tipo === 'parede' && !veTudo) continue;
      const w = trocada(w0);
      const sel = paredesSel.includes(w.id);
      const aberta = w.tipo === 'porta' && w.aberta === true;
      ctx.save();
      ctx.strokeStyle = aberta ? COR_ABERTA : COR[w.tipo];
      ctx.lineWidth = (w.tipo === 'porta' ? 5 : w.tipo === 'janela' ? 3 : 3) * u + (sel ? 2 * u : 0);
      if (aberta || w.tipo === 'janela') ctx.setLineDash([(aberta ? 4 : 8) * u, 4 * u]);
      ctx.beginPath();
      todosSegmentos(w).forEach((s) => {
        ctx.moveTo(s.a.x, s.a.y);
        ctx.lineTo(s.b.x, s.b.y);
      });
      ctx.stroke();
      ctx.restore();
      if (w.tipo === 'porta' && (w.trancada || !aberta)) {
        // marcador no meio da porta: cadeado simples (trancada) ou ponto
        const m = { x: (w.pontos[0].x + w.pontos[1].x) / 2, y: (w.pontos[0].y + w.pontos[1].y) / 2 };
        ctx.beginPath();
        ctx.arc(m.x, m.y, (w.trancada ? 5 : 3) * u, 0, Math.PI * 2);
        ctx.fillStyle = w.trancada ? '#c0392b' : '#fff';
        ctx.fill();
      }
      if (veTudo && sel && paredesSel.length === 1) {
        for (const q of w.pontos) {
          ctx.fillStyle = '#fff';
          ctx.strokeStyle = '#000';
          ctx.lineWidth = 1.5 * u;
          ctx.beginPath();
          ctx.rect(q.x - 4 * u, q.y - 4 * u, 8 * u, 8 * u);
          ctx.fill();
          ctx.stroke();
        }
      }
    }
    if (veTudo) {
      // fontes de luz: o ponto e os anéis de luz plena e de penumbra
      for (const f of luz.fontes) {
        const pos = arrastoFonte && arrastoFonte.id === f.id ? arrastoFonte.para : posFonte(f);
        const sel = fontesSel.includes(f.id);
        ctx.save();
        ctx.globalAlpha = f.apagada ? 0.4 : 1;
        for (const [r, cor, tracejado] of [[f.plena + f.penumbra, '#ffd54f66', true], [f.plena, '#ffd54f', false]] as const) {
          if (r <= 0) continue;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, r * pagina.celulaPx, 0, Math.PI * 2);
          ctx.strokeStyle = cor;
          ctx.lineWidth = (sel ? 2 : 1) * u;
          ctx.setLineDash(tracejado ? [6 * u, 4 * u] : []);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 7 * u, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd54f';
        ctx.fill();
        ctx.strokeStyle = sel ? '#fff' : '#000';
        ctx.lineWidth = 2 * u;
        ctx.stroke();
        ctx.restore();
      }
    }
    if (tracado.length) {
      ctx.strokeStyle = COR[ferramentaLuz === 'editar' || ferramentaLuz === 'fonte' || ferramentaLuz === 'nevoa' ? 'parede' : (ferramentaLuz as TipoParede)];
      ctx.lineWidth = 3 * u;
      ctx.setLineDash([6 * u, 4 * u]);
      ctx.beginPath();
      tracado.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
      if (cursor) ctx.lineTo(cursor.x, cursor.y);
      ctx.stroke();
      ctx.setLineDash([]);
      for (const q of tracado) {
        ctx.beginPath();
        ctx.arc(q.x, q.y, 4 * u, 0, Math.PI * 2);
        ctx.fillStyle = '#fff';
        ctx.fill();
      }
    }
    ctx.restore();
  }
  $effect(() => {
    void [pagina, vista.x, vista.y, vista.zoom, largura, altura, editando, paredesSel, fontesSel, arrastoFonte, tracado, cursor, arrasto, ferramentaLuz, $configMesa.fps];
    if (!quadro.id) pedirQuadro(desenhar, quadro, $configMesa.fps);
  });
  $effect(() => () => {
    if (quadro.id) cancelAnimationFrame(quadro.id);
  });
</script>

<svelte:window onkeydown={tecla} />

<canvas bind:this={cv} class="camada-luz" style="width:{largura}px; height:{altura}px" aria-hidden="true"></canvas>
{#if editando && tracado.length}
  <div class="dica-luz flutua" role="status">{tracado.length} {tracado.length === 1 ? 'ponto' : 'pontos'}. Duplo clique ou Enter termina; clique no primeiro ponto fecha; Esc cancela; Backspace volta um ponto.</div>
{/if}

<style>
  canvas { position: absolute; inset: 0; pointer-events: none; display: block; }
  .dica-luz { position: absolute; z-index: 4; left: 50%; bottom: 70px; transform: translateX(-50%); padding: 6px 12px; background: var(--painel); border: 1px solid var(--borda); border-radius: var(--raio); font-size: 12.5px; color: var(--texto); box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4); pointer-events: none; }
</style>
