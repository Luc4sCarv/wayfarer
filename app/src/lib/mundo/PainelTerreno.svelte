<script lang="ts">
  // As opções da ferramenta Terreno: como pintar (pincel, balde, conta-gotas), o tamanho, o relevo e o ambiente, em
  // grupos e com busca. Só a lista dos ambientes rola; o resto fica sempre à mão.
  import { ChevronDown, ChevronRight, PaintBucket, Paintbrush, Pipette } from 'lucide-svelte';
  import type { Estilo } from './arte/cores';
  import { amostraDoTerreno } from './arte/terreno';
  import { TERRENOS, terrenosDoPainel } from './mapa';

  let { terreno = $bindable(), modo = $bindable(), relevo = $bindable(), pincel = $bindable(), forca = $bindable(), irregular = $bindable(), estilo, cidade = false }: {
    terreno: number;
    modo: 'pincel' | 'balde' | 'conta';
    relevo: 1 | -1 | null;
    pincel: number;
    forca: number;
    irregular: boolean;
    estilo: Estilo;
    cidade?: boolean;
  } = $props();

  let mais = $state(false);
  let busca = $state('');
  const grupos = $derived(terrenosDoPainel(busca, cidade));
  function amostra(el: HTMLCanvasElement, p: [number, Estilo]) {
    const desenhar = ([tipo, e]: [number, Estilo]) => {
      const d = window.devicePixelRatio || 1;
      el.width = el.height = Math.round(40 * d);
      const g = el.getContext('2d')!;
      g.scale(d, d);
      amostraDoTerreno(g, tipo, e, 40);
    };
    desenhar(p);
    return { update: desenhar };
  }
  const MODOS = [
    { id: 'pincel', nome: 'Pincel', icone: Paintbrush, dica: 'Pintar arrastando' },
    { id: 'balde', nome: 'Balde', icone: PaintBucket, dica: 'Encher de uma vez a área clicada' },
    { id: 'conta', nome: 'Conta-gotas', icone: Pipette, dica: 'Pegar o terreno de onde clicar' },
  ] as const;
  const escolher = (k: number) => {
    terreno = k;
    relevo = null;
    if (modo === 'conta') modo = 'pincel';
  };
</script>

<div class="pt" role="group" aria-label="Terreno">
  <div class="modos">
    {#each MODOS as m (m.id)}
      {@const sel = modo === m.id && !(relevo && m.id === 'pincel')}
      <button type="button" class:ativa={sel} aria-pressed={sel} title={m.dica} aria-label={m.nome} onclick={() => { modo = m.id; relevo = null; }}><m.icone size={15} /></button>
    {/each}
  </div>
  {#if modo === 'pincel'}
    <label class="campo"><span>Tamanho</span><input type="range" min="8" max="260" step="4" aria-label="Tamanho do pincel" bind:value={pincel} /></label>
  {/if}
  <button type="button" class="mais" aria-expanded={mais} onclick={() => (mais = !mais)}>{#if mais}<ChevronDown size={13} />{:else}<ChevronRight size={13} />{/if} Mais opções</button>
  {#if mais}
    <label class="check"><input type="checkbox" bind:checked={irregular} /> Borda irregular</label>
    <div class="relevo" role="group" aria-label="Relevo">
      <button type="button" class:ativa={relevo === 1} aria-pressed={relevo === 1} title="Aumenta a altura do terreno" onclick={() => { relevo = relevo === 1 ? null : 1; modo = 'pincel'; }}>Subir</button>
      <button type="button" class:ativa={relevo === -1} aria-pressed={relevo === -1} title="Diminui a altura do terreno" onclick={() => { relevo = relevo === -1 ? null : -1; modo = 'pincel'; }}>Descer</button>
    </div>
    {#if relevo}<label class="campo"><span>Força</span><input type="range" min="1" max="3" step="0.5" aria-label="Força do relevo" bind:value={forca} /></label>{/if}
  {/if}
  <input type="search" class="busca" placeholder="Buscar terreno" aria-label="Buscar terreno" bind:value={busca}
    onkeydown={(e) => { if (e.key === 'Escape' && busca) { e.stopPropagation(); busca = ''; } else if (e.key === 'Enter' && busca.trim() && grupos.length) escolher(grupos[0].terrenos[0]); }} />
  <div class="lista">
    {#each grupos as g (g.id)}
      <h4>{g.nome}</h4>
      <div class="grade" role="group" aria-label={g.nome}>
        {#each g.terrenos as k (TERRENOS[k].id)}
          {@const sel = !relevo && terreno === k}
          <button type="button" class="amostra" class:ativa={sel} aria-pressed={sel} title={k === 0 ? 'Mar (apaga a terra)' : TERRENOS[k].nome} onclick={() => escolher(k)}>
            <canvas use:amostra={[k, estilo]}></canvas>
            <span>{TERRENOS[k].nome}</span>
          </button>
        {/each}
      </div>
    {:else}
      <p class="nada">Nenhum terreno com esse nome.</p>
    {/each}
  </div>
</div>

<style>
  .pt { position: absolute; z-index: 3; top: 8px; left: 8px; max-height: calc(100% - 16px); width: 270px; overflow-y: auto; box-sizing: border-box; display: flex; flex-direction: column; gap: 7px; padding: 9px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--menu); box-shadow: var(--elev-2); font-size: 12px; }
  .modos { display: flex; gap: 4px; }
  button { border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--texto); font: inherit; cursor: pointer; }
  button:hover { background: var(--hover); }
  button.ativa { border-color: var(--sage); background: var(--sel); color: var(--sage); }
  .modos button { flex: 1; display: grid; place-items: center; height: 28px; }
  .pt > * { flex: none; }
  .busca { box-sizing: border-box; width: 100%; }
  .pt > .lista { flex: 1 1 auto; min-height: 150px; overflow-y: auto; scrollbar-width: thin; }
  .lista h4 { margin: 6px 0 3px; font-size: 10px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); }
  .lista h4:first-child { margin-top: 0; }
  .nada { margin: 6px 0; color: var(--muted); }
  .grade { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 3px; }
  .amostra { display: flex; flex-direction: column; align-items: center; gap: 2px; min-width: 0; padding: 3px 0 2px; border-color: transparent; }
  .amostra canvas { width: 40px; height: 40px; border-radius: var(--raio-xs); border: 1px solid rgba(0, 0, 0, 0.35); }
  .amostra span { max-width: 100%; font-size: 10px; line-height: 1.15; text-align: center; overflow-wrap: anywhere; }
  .campo { display: flex; align-items: center; gap: 8px; }
  .campo span { width: 56px; color: var(--muted); }
  .campo input { flex: 1; min-width: 0; }
  .mais { display: flex; align-items: center; gap: 4px; padding: 3px 0; border: 0; color: var(--muted); }
  .check { display: flex; align-items: center; gap: 6px; cursor: pointer; }
  .relevo { display: flex; gap: 4px; }
  .relevo button { flex: 1; height: 26px; }
</style>
