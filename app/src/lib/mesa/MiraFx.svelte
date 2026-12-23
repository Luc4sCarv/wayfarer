<script lang="ts">
  // Lançar um efeito: camada sobre o mapa enquanto o painel FX está aberto. Clique lança no ponto (num token, no centro dele);
  // os de origem -> alvo saem arrastando. A área aparece antes de soltar. Esc ou botão direito cancelam; o botão do meio e a
  // roda continuam movendo e ampliando o mapa. Os ouvintes são diretos no elemento (o mapa também usa ouvintes diretos).
  import { formaFx, type PontoFx } from './fx';
  import type { ControleFx } from './fxControle.svelte';
  import { tokenNoPonto, type Token } from './tokens';
  import type { VistaMapa } from './mapa';

  let { ctrl, vista, celulaPx, tokens, oncancelar }: {
    ctrl: ControleFx;
    vista: VistaMapa;
    celulaPx: number;
    /** os tokens que esta tela mostra */
    tokens: () => Token[];
    oncancelar: () => void;
  } = $props();

  let cursor = $state<PontoFx | null>(null);
  let origem = $state<PontoFx | null>(null);

  const forma = $derived.by(() => {
    const a = origem ?? cursor;
    return a ? formaFx(ctrl.def, ctrl.ajustes(), a, origem ? cursor : null, celulaPx) : null;
  });
  const setor = (f: { x: number; y: number; comprimento: number; angulo: number; abertura: number }) => {
    const p = (g: number) => `${f.x + f.comprimento * Math.cos((g * Math.PI) / 180)} ${f.y + f.comprimento * Math.sin((g * Math.PI) / 180)}`;
    return `M${f.x} ${f.y}L${p(f.angulo - f.abertura / 2)}A${f.comprimento} ${f.comprimento} 0 ${f.abertura > 180 ? 1 : 0} 1 ${p(f.angulo + f.abertura / 2)}Z`;
  };

  function mirar(no: HTMLElement) {
    const ponto = (e: PointerEvent): PontoFx => {
      const r = no.getBoundingClientRect();
      const p = { x: (e.clientX - r.left - vista.x) / vista.zoom, y: (e.clientY - r.top - vista.y) / vista.zoom };
      const t = tokenNoPonto(tokens(), p, celulaPx);
      return t ? { x: t.x, y: t.y } : p;
    };
    const teclar = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !origem) return;
      e.preventDefault();
      e.stopPropagation();
      largar();
    };
    const largar = () => {
      origem = null;
      window.removeEventListener('keydown', teclar, true);
    };
    const apertar = (e: PointerEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      origem = cursor = ponto(e);
      no.setPointerCapture(e.pointerId);
      window.addEventListener('keydown', teclar, true);
    };
    const mover = (e: PointerEvent) => (cursor = ponto(e));
    const soltar = (e: PointerEvent) => {
      if (e.button !== 0 || !origem) return;
      e.stopPropagation();
      const a = origem;
      largar();
      ctrl.lancar(a, ponto(e));
    };
    const sair = () => {
      if (!origem) cursor = null;
    };
    const direito = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (origem) largar();
      else oncancelar();
    };
    const ouvintes = { pointerdown: apertar, pointermove: mover, pointerup: soltar, pointercancel: largar, pointerleave: sair, contextmenu: direito };
    for (const [k, f] of Object.entries(ouvintes)) no.addEventListener(k, f as EventListener);
    return {
      destroy() {
        largar();
        for (const [k, f] of Object.entries(ouvintes)) no.removeEventListener(k, f as EventListener);
      },
    };
  }
</script>

<div class="fx-camada" use:mirar role="application" aria-label="Lançar o efeito {ctrl.def.nome} no mapa">
  {#if forma}
    <svg aria-hidden="true">
      <g transform="translate({vista.x} {vista.y}) scale({vista.zoom})">
        {#if forma.t === 'circulo'}
          <circle data-forma="circulo" cx={forma.x} cy={forma.y} r={forma.r} />
        {:else if forma.t === 'retangulo'}
          <rect data-forma="retangulo" x={forma.x - forma.w / 2} y={forma.y - forma.h / 2} width={forma.w} height={forma.h} transform="rotate({forma.angulo} {forma.x} {forma.y})" />
        {:else if forma.t === 'cone'}
          <path data-forma="cone" d={setor(forma)} />
        {:else}
          {#if forma.largura}<line class="faixa" x1={forma.x} y1={forma.y} x2={forma.x2} y2={forma.y2} style="stroke-width:{forma.largura}px" />{/if}
          <line data-forma="linha" x1={forma.x} y1={forma.y} x2={forma.x2} y2={forma.y2} />
          <circle cx={forma.x2} cy={forma.y2} r={forma.r} />
        {/if}
      </g>
    </svg>
  {/if}
</div>

<style>
  .fx-camada { position: absolute; inset: 0; z-index: 2; cursor: crosshair; overflow: hidden; touch-action: none; }
  svg { width: 100%; height: 100%; pointer-events: none; }
  circle, rect, path, line { fill: color-mix(in srgb, var(--sage) 14%, transparent); stroke: var(--sage); stroke-width: 2px; stroke-dasharray: 6 4; vector-effect: non-scaling-stroke; filter: drop-shadow(0 0 1px rgba(0, 0, 0, 0.8)); }
  .faixa { stroke: color-mix(in srgb, var(--sage) 22%, transparent); stroke-dasharray: none; vector-effect: none; filter: none; }
</style>
