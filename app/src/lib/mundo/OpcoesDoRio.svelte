<script lang="ts">
  // Como é um rio: o comportamento à vista e o resto em "Mais opções". Serve à barra da ferramenta e ao rio escolhido.
  import { SlidersHorizontal } from 'lucide-svelte';
  import { COMPORTAMENTOS, type Comportamento, type JeitoDoRio } from './mapa';

  let { jeito, largura, onmudar, flutuante = false }: {
    jeito: JeitoDoRio;
    /** largura na foz, para a nascente larga */
    largura: number;
    onmudar: (v: JeitoDoRio) => void;
    /** na barra de cima: as opções abrem numa caixa por baixo */
    flutuante?: boolean;
  } = $props();

  let aberto = $state(false);

  /** só o que é do rio e saiu do padrão */
  function mudar(parte: Partial<JeitoDoRio>) {
    const v = { ...jeito, ...parte };
    onmudar({
      ...(v.comportamento && v.comportamento !== 'normal' ? { comportamento: v.comportamento } : {}),
      ...(v.nascente ? { nascente: v.nascente } : {}),
      ...(v.curvas ? { curvas: v.curvas } : {}),
      ...(v.velocidade && v.velocidade !== 1 ? { velocidade: v.velocidade } : {}),
      ...(v.cor ? { cor: v.cor } : {}),
      ...(v.delta ? { delta: true } : {}),
      ...(v.ilhas ? { ilhas: true } : {}),
    });
  }
</script>

{#snippet resto()}
  <label class="linha">Nascente
    <input type="range" min="0" max="50" aria-label="Largura na nascente" value={jeito.nascente ?? 0} oninput={(e) => mudar({ nascente: Number(e.currentTarget.value) || undefined })} />
    <small>{jeito.nascente ? Math.round(jeito.nascente) : 'fina'}</small>
  </label>
  <div class="par">
    <button type="button" class="mu-b mini" class:ligada={!jeito.nascente} aria-pressed={!jeito.nascente} onclick={() => mudar({ nascente: undefined })}>Nascente fina</button>
    <button type="button" class="mu-b mini" class:ligada={!!jeito.nascente} aria-pressed={!!jeito.nascente} onclick={() => mudar({ nascente: Math.round(largura * 0.75) })}>Nascente larga</button>
  </div>
  <label class="linha">Mais curvas
    <input type="range" min="0" max="1" step="0.1" aria-label="Mais curvas" value={jeito.curvas ?? 0} oninput={(e) => mudar({ curvas: Number(e.currentTarget.value) || undefined })} />
  </label>
  <label class="linha">Velocidade
    <input type="range" min="0.25" max="3" step="0.25" aria-label="Velocidade da correnteza" value={jeito.velocidade ?? 1} oninput={(e) => mudar({ velocidade: Number(e.currentTarget.value) })} />
  </label>
  <div class="par">
    <label class="linha">Cor da água <input type="color" aria-label="Cor da água" value={jeito.cor ?? '#5fabcd'} oninput={(e) => mudar({ cor: e.currentTarget.value })} /></label>
    {#if jeito.cor}<button type="button" class="mu-b mini" onclick={() => mudar({ cor: undefined })}>Cor padrão</button>{/if}
  </div>
  <div class="par">
    <label class="check"><input type="checkbox" checked={!!jeito.delta} onchange={(e) => mudar({ delta: e.currentTarget.checked })} /> Delta na foz</label>
    <label class="check"><input type="checkbox" checked={!!jeito.ilhas} onchange={(e) => mudar({ ilhas: e.currentTarget.checked })} /> Ilhas</label>
  </div>
{/snippet}

{#snippet comportamentos()}
  <select aria-label="Comportamento do rio" value={jeito.comportamento ?? 'normal'} onchange={(e) => mudar({ comportamento: e.currentTarget.value as Comportamento })}>
    {#each COMPORTAMENTOS as c (c.id)}<option value={c.id}>{c.nome}</option>{/each}
  </select>
{/snippet}

{#if flutuante}
  {@render comportamentos()}
  <button type="button" class="op" class:ativa={aberto} aria-expanded={aberto} onclick={() => (aberto = !aberto)}><SlidersHorizontal size={13} /> Mais opções</button>
  {#if aberto}<div class="caixa" role="group" aria-label="Mais opções do rio">{@render resto()}</div>{/if}
{:else}
  <label class="campo">Comportamento{@render comportamentos()}</label>
  <details>
    <summary>Mais opções</summary>
    <div class="dentro">{@render resto()}</div>
  </details>
{/if}

<style>
  .caixa { position: absolute; top: calc(100% + 4px); right: 0; z-index: 5; width: 270px; box-sizing: border-box; display: flex; flex-direction: column; gap: 8px; padding: 12px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--menu); box-shadow: var(--elev-2), 0 10px 30px rgba(0, 0, 0, 0.25); font-size: 12.5px; }
  .campo { display: flex; flex-direction: column; gap: 3px; font-size: 12px; color: var(--muted); }
  summary { cursor: pointer; font-size: 12.5px; }
  .dentro { display: flex; flex-direction: column; gap: 8px; padding-top: 8px; font-size: 12.5px; }
  .linha { display: flex; align-items: center; gap: 8px; }
  .linha input[type='range'] { flex: 1; min-width: 0; }
  .linha small { width: 28px; color: var(--muted); }
  .par { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .check { display: flex; align-items: center; gap: 6px; cursor: pointer; }
  input[type='color'] { width: 34px; height: 26px; padding: 1px; border: 1px solid var(--borda); border-radius: var(--raio-xs); background: none; }
  .ligada { border-color: var(--sage); color: var(--sage); }
</style>
