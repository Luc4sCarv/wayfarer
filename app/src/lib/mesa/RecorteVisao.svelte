<script lang="ts">
  // Corta efeitos e animações pelo que o jogador enxerga AGORA (campo de visão, luz no escuro e névoa manual). A área já
  // explorada é translúcida: sem o corte, um efeito apareceria através dela. Máscara em SVG, sem redesenhar os efeitos.
  import type { Snippet } from 'svelte';
  import type { Pt } from './geometria';
  import type { VistaMapa } from './mapa';
  import type { CenaLuz } from './visaoMesa';
  import { temNevoaManual, type NevoaManual } from './nevoaManual';

  let { vista, largura, altura, poligonos = null, cena = null, nevoa = null, children }: {
    vista: VistaMapa;
    largura: number;
    altura: number;
    /** o que se enxerga agora, em px do mundo; null = a visão não limita (iluminação desligada ou mestre) */
    poligonos?: readonly Pt[][] | null;
    cena?: CenaLuz | null;
    /** névoa manual que vale para quem olha; null = o mestre, que vê tudo */
    nevoa?: NevoaManual | null;
    children: Snippet;
  } = $props();

  const id = $props.id();
  const GRANDE = { x: -100000, y: -100000, width: 200000, height: 200000 };
  const coberta = $derived(!!nevoa && temNevoaManual(nevoa));
  /** só no escuro a luz limita o campo de visão (na penumbra, o que se vê apagado ainda se vê) */
  const escuro = $derived(!!poligonos && cena?.ambiente === 'escuro');
  const ligado = $derived(!!poligonos || coberta);
  const pontos = (p: readonly Pt[]) => p.map((q) => `${q.x},${q.y}`).join(' ');
  const linha = (p: readonly Pt[]) => p.map((q, i) => `${i ? 'L' : 'M'}${q.x} ${q.y}`).join('') + (p.length === 1 ? 'l0 0' : '');
</script>

{#if ligado}
  <svg class="defs" width="0" height="0" aria-hidden="true">
    <defs>
      {#if escuro && cena}
        <mask id="{id}-luz" maskUnits="userSpaceOnUse" {...GRANDE}>
          {#each [...cena.plena, ...cena.penumbra] as p, i (i)}<polygon points={pontos(p)} fill="#fff" />{/each}
          {#each cena.espectadores as e, i (i)}{#if e.escuroPx > 0}<circle cx={e.x} cy={e.y} r={e.escuroPx} fill="#fff" />{/if}{/each}
        </mask>
      {/if}
      {#if coberta && nevoa}
        <mask id="{id}-nevoa" maskUnits="userSpaceOnUse" {...GRANDE}>
          <rect {...GRANDE} fill={nevoa.cobertaTudo ? '#000' : '#fff'} />
          {#each nevoa.tracos as t, i (i)}
            {@const cor = t.modo === 'cobrir' ? '#000' : '#fff'}
            {#if t.forma === 'retangulo'}
              <rect x={Math.min(t.pontos[0].x, t.pontos[1].x)} y={Math.min(t.pontos[0].y, t.pontos[1].y)} width={Math.abs(t.pontos[1].x - t.pontos[0].x)} height={Math.abs(t.pontos[1].y - t.pontos[0].y)} fill={cor} />
            {:else if t.forma === 'poligono'}
              <polygon points={pontos(t.pontos)} fill={cor} />
            {:else}
              <path d={linha(t.pontos)} fill="none" stroke={cor} stroke-width={(t.raio ?? 10) * 2} stroke-linecap="round" stroke-linejoin="round" />
            {/if}
          {/each}
        </mask>
      {/if}
      <mask id="{id}-visao" maskUnits="userSpaceOnUse" x="0" y="0" width={largura} height={altura}>
        <g transform="translate({vista.x} {vista.y}) scale({vista.zoom})">
          <g mask={coberta ? `url(#${id}-nevoa)` : undefined}>
            {#if poligonos}
              <g mask={escuro ? `url(#${id}-luz)` : undefined}>
                {#each poligonos as p, i (i)}<polygon points={pontos(p)} fill="#fff" />{/each}
              </g>
            {:else}
              <rect {...GRANDE} fill="#fff" />
            {/if}
          </g>
        </g>
      </mask>
    </defs>
  </svg>
{/if}
<div class="recorte-visao" data-recortado={ligado} style={ligado ? `mask-image: url(#${id}-visao)` : ''}>
  {@render children()}
</div>

<style>
  .defs { position: absolute; }
  .recorte-visao { position: absolute; inset: 0; pointer-events: none; z-index: 1; }
</style>
