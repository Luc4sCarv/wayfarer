<script lang="ts">
  // Pincel da névoa manual (Y10): trata o mouse no mapa quando a ferramenta Luz > Névoa está ativa. O traço em andamento sobe em
  // `previa` (a NevoaManual o desenha já com o efeito final) e, ao soltar, vira um traço da página (`onadicionar`).
  //   Pincel: arrastar pinta (clique solto = um ponto).   Retângulo: arrastar do canto ao canto oposto.
  //   Polígono: clique a clique; duplo clique ou Enter fecha; clicar no primeiro ponto fecha; Backspace volta um ponto; Esc cancela.
  //   Laço: arrastar à mão livre; ao soltar, fecha e preenche.
  import type { Pt } from './geometria';
  import type { VistaMapa } from './mapa';
  import { afinarCaminho, cabeTraco, type FormaNevoa, type ModoNevoa, type NevoaManual, type TracoNevoa } from './nevoaManual';

  export type FormaFerramenta = FormaNevoa | 'laco';

  let { mapaEl, vista, ativo, modo, forma, raio, nevoa, previa = $bindable(null), onadicionar, onaviso }: {
    mapaEl: HTMLElement | undefined;
    vista: VistaMapa;
    /** só o mestre, camada Luz, ferramenta Névoa, com Selecionar na barra */
    ativo: boolean;
    modo: ModoNevoa;
    forma: FormaFerramenta;
    /** raio do pincel em px do mundo */
    raio: number;
    nevoa: NevoaManual;
    previa?: TracoNevoa | null;
    onadicionar: (t: TracoNevoa) => void;
    onaviso?: (texto: string) => void;
  } = $props();

  let pontos = $state.raw<Pt[]>([]);
  let cursorTela = $state.raw<{ x: number; y: number } | null>(null);
  let cursorMundo = $state.raw<Pt | null>(null);
  let arrastando = false;

  const local = (e: { clientX: number; clientY: number }) => {
    const r = mapaEl!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const mundo = (e: { clientX: number; clientY: number }): Pt => {
    const p = local(e);
    return { x: (p.x - vista.x) / vista.zoom, y: (p.y - vista.y) / vista.zoom };
  };

  const traco = (forma2: FormaNevoa, pts: Pt[]): TracoNevoa => ({ modo, forma: forma2, pontos: pts, ...(forma2 === 'pincel' ? { raio } : {}) });
  function atualizarPrevia(extra?: Pt) {
    if (!pontos.length) return void (previa = null);
    if (forma === 'retangulo') previa = pontos.length === 2 ? traco('retangulo', pontos) : null;
    else if (forma === 'pincel') previa = traco('pincel', pontos);
    else {
      const pts = extra ? [...pontos, extra] : pontos;
      previa = pts.length >= 3 ? traco('poligono', pts) : null;
    }
  }
  function limpar() {
    pontos = [];
    previa = null;
    arrastando = false;
  }
  function confirmar(t: TracoNevoa) {
    if (!cabeTraco(nevoa, t)) {
      onaviso?.('Névoa manual cheia: use "Cobrir tudo" ou "Revelar tudo" para recomeçar (limite de traços e pontos).');
      return;
    }
    onadicionar(t);
  }

  let ultimoClique = { t: 0, x: 0, y: 0 };
  const ehDuplo = (e: PointerEvent) => {
    const duplo = e.timeStamp - ultimoClique.t < 400 && Math.hypot(e.clientX - ultimoClique.x, e.clientY - ultimoClique.y) < 6;
    ultimoClique = duplo ? { t: 0, x: 0, y: 0 } : { t: e.timeStamp, x: e.clientX, y: e.clientY };
    return duplo;
  };

  function terminarPoligono() {
    const pts = pontos.filter((q, i) => i === 0 || Math.hypot(q.x - pontos[i - 1].x, q.y - pontos[i - 1].y) > 0.5);
    limpar();
    if (pts.length >= 3) confirmar(traco('poligono', afinarCaminho(pts, 0)));
  }

  function aoApertar(e: PointerEvent) {
    if (!ativo || e.button !== 0 || !mapaEl) return;
    if ((e.target as HTMLElement).closest?.('.flutua, .mira-camada')) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    const p = mundo(e);
    if (forma === 'poligono') {
      const duplo = ehDuplo(e);
      if (pontos.length >= 3 && Math.hypot(p.x - pontos[0].x, p.y - pontos[0].y) < 10 / vista.zoom) return terminarPoligono();
      if (duplo) {
        if (pontos.length && Math.hypot(p.x - pontos[pontos.length - 1].x, p.y - pontos[pontos.length - 1].y) > 1 / vista.zoom) pontos = [...pontos, p];
        return terminarPoligono();
      }
      pontos = [...pontos, p];
      atualizarPrevia(p);
      return;
    }
    // pincel, retângulo e laço: arrasta
    arrastando = true;
    pontos = forma === 'retangulo' ? [p, p] : [p];
    atualizarPrevia();
    const passo = Math.max(1.5, raio / 4) / 1;
    const mexer = (ev: PointerEvent) => {
      const q = mundo(ev);
      cursorTela = local(ev);
      cursorMundo = q;
      if (forma === 'retangulo') pontos = [pontos[0], q];
      else {
        const u = pontos[pontos.length - 1];
        const lim = forma === 'laco' ? 3 / vista.zoom : passo;
        if (Math.hypot(q.x - u.x, q.y - u.y) >= lim) pontos = [...pontos, q];
      }
      atualizarPrevia();
    };
    const fim = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', mexer);
      window.removeEventListener('pointerup', fim);
      window.removeEventListener('pointercancel', fim);
      const pts = pontos;
      const f = forma;
      limpar();
      if (ev.type !== 'pointerup') return;
      if (f === 'pincel') confirmar(traco('pincel', afinarCaminho(pts, passo)));
      else if (f === 'retangulo') {
        if (Math.abs(pts[1].x - pts[0].x) * vista.zoom >= 3 && Math.abs(pts[1].y - pts[0].y) * vista.zoom >= 3) confirmar(traco('retangulo', pts));
      } else if (pts.length >= 3) confirmar(traco('poligono', afinarCaminho(pts, 2 / vista.zoom, 300)));
    };
    window.addEventListener('pointermove', mexer);
    window.addEventListener('pointerup', fim);
    window.addEventListener('pointercancel', fim);
  }

  function aoMover(e: PointerEvent) {
    if (!ativo || !mapaEl) return;
    cursorTela = local(e);
    cursorMundo = mundo(e);
    if (forma === 'poligono' && pontos.length) atualizarPrevia(cursorMundo);
  }
  function aoSair() {
    if (!arrastando) cursorTela = null;
  }

  function tecla(e: KeyboardEvent) {
    if (!ativo || !pontos.length || arrastando) return;
    if ((e.target as HTMLElement)?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    if (e.key === 'Escape') { limpar(); e.preventDefault(); e.stopPropagation(); }
    else if (e.key === 'Enter') { terminarPoligono(); e.preventDefault(); }
    else if (e.key === 'Backspace') { pontos = pontos.slice(0, -1); atualizarPrevia(cursorMundo ?? undefined); e.preventDefault(); }
  }

  $effect(() => {
    const el = mapaEl;
    if (!el) return;
    el.addEventListener('pointerdown', aoApertar, true);
    el.addEventListener('pointermove', aoMover);
    el.addEventListener('pointerleave', aoSair);
    return () => {
      el.removeEventListener('pointerdown', aoApertar, true);
      el.removeEventListener('pointermove', aoMover);
      el.removeEventListener('pointerleave', aoSair);
    };
  });
  // desligar a ferramenta, trocar de forma ou de modo joga fora o traço pela metade
  $effect(() => {
    void [ativo, forma, modo];
    limpar();
    if (!ativo) cursorTela = null;
  });
  const diametro = $derived(raio * 2 * vista.zoom);
</script>

<svelte:window onkeydown={tecla} />

{#if ativo && cursorTela && forma === 'pincel'}
  <div class="cursor-nevoa" data-modo={modo} style="left:{cursorTela.x - diametro / 2}px; top:{cursorTela.y - diametro / 2}px; width:{diametro}px; height:{diametro}px" aria-hidden="true"></div>
{/if}
{#if ativo && forma === 'poligono' && pontos.length}
  <div class="dica-nevoa flutua" role="status">{pontos.length} {pontos.length === 1 ? 'ponto' : 'pontos'}. Duplo clique ou Enter fecha; clique no primeiro ponto fecha; Esc cancela; Backspace volta um ponto.</div>
{/if}

<style>
  .cursor-nevoa { position: absolute; z-index: 4; box-sizing: border-box; border: 2px dashed #fff; border-radius: 50%; box-shadow: 0 0 0 1px #000, inset 0 0 0 1px #000; pointer-events: none; }
  .cursor-nevoa[data-modo='revelar'] { border-color: #ffd54f; }
  .dica-nevoa { position: absolute; z-index: 4; left: 50%; bottom: 70px; transform: translateX(-50%); padding: 6px 12px; background: var(--painel); border: 1px solid var(--borda); border-radius: var(--raio); font-size: 12.5px; color: var(--texto); box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4); pointer-events: none; }
</style>
