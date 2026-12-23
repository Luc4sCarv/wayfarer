<script lang="ts">
  import { partesDetalhe, type Rolagem } from '../dados';

  type Estado = 'normal' | 'critico' | 'falha';
  /** estado = destaque do d20 natural (crítico/falha); só vale para o primeiro d20 da rolagem. */
  let { rolagem, estado = 'normal' }: { rolagem: Rolagem; estado?: Estado } = $props();

  /** move o tooltip para o body: não fica preso ao container do chat (contain/overflow). */
  function portal(no: HTMLElement) {
    document.body.appendChild(no);
    return { destroy: () => no.remove() };
  }
  const partes = $derived(partesDetalhe(rolagem));
  let el: HTMLElement | undefined = $state();
  let tip: { x: number; y: number; abaixo: boolean } | null = $state(null);

  function mostrar() {
    if (!el) return;
    const r = el.getBoundingClientRect();
    const abaixo = r.top < 60;
    tip = { x: Math.min(Math.max(r.left + r.width / 2, 130), window.innerWidth - 130), y: abaixo ? r.bottom + 6 : r.top - 6, abaixo };
  }
  const esconder = () => (tip = null);
  // o destaque do d20 vale para o primeiro dado de 20 faces
  const indiceD20 = $derived(partes.findIndex((p) => p.t === 'dado' && p.faces === 20));
</script>

<span
  class="caixa"
  class:critico={estado === 'critico'}
  class:falha={estado === 'falha'}
  bind:this={el}
  role="note"
  tabindex="0"
  aria-label={`Rolando ${rolagem.expressao}, total ${rolagem.total}`}
  onmouseenter={mostrar}
  onmouseleave={esconder}
  onfocus={mostrar}
  onblur={esconder}
>{rolagem.total}</span>

{#if tip}
  <div use:portal class="tip" class:abaixo={tip.abaixo} style="left:{tip.x}px; top:{tip.y}px" role="tooltip">
    Rolando {rolagem.expressao} =
    {#each partes as p, i (i)}{#if p.t === 'dado'}<span class="d" class:v={i === indiceD20 && estado === 'critico'} class:r={i === indiceD20 && estado === 'falha'}>{p.valor}</span>{:else}{p.texto}{/if}{/each}
  </div>
{/if}

<style>
  .caixa { display: inline-grid; place-items: center; box-sizing: border-box; min-width: clamp(34px, 10cqi, 50px); height: clamp(34px, 10cqi, 50px); padding: 0 clamp(3px, 1cqi, 6px); border: clamp(2px, 0.6cqi, 3px) solid #4a3626; background: #c8bda4; color: #2a1e14; font-family: var(--sans); font-size: clamp(18px, 5.2cqi, 25px); font-weight: 700; font-variant-numeric: tabular-nums; cursor: default; }
  .caixa:focus-visible { outline: 2px solid #4a3626; outline-offset: 2px; }
  .caixa.critico { border-color: #6f9e7a; color: #2e6a3e; }
  .caixa.falha { border-color: #b24a4a; color: #9a2a2a; }
  .tip { position: fixed; z-index: 50; transform: translate(-50%, -100%); max-width: 260px; padding: 6px 10px; border-radius: var(--raio); background: var(--menu); border: 1px solid var(--borda-forte); color: var(--texto); font-family: var(--sans); font-size: 12.5px; line-height: 1.4; text-align: center; pointer-events: none; animation: surge 0.08s ease-out; }
  .tip.abaixo { transform: translate(-50%, 0); }
  .d.v { color: var(--ok); font-weight: 700; }
  .d.r { color: var(--ruim); font-weight: 700; }
  @keyframes surge { from { opacity: 0; } to { opacity: 1; } }
</style>
