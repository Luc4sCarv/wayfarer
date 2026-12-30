<script lang="ts">
  import { partesDetalhe } from '../dados';
  import ParesDados from '../mesa/ParesDados.svelte';
  import type { ResultadoFicha } from '../rolagensFicha';

  let { itens, ondispensar, historico = [] }: { itens: (ResultadoFicha & { id: number })[]; ondispensar: (id: number) => void; historico?: (ResultadoFicha & { id: number })[] } = $props();
  let verHistorico = $state(false);
</script>

{#if historico.length}
  <div class="hist-caixa">
    <button type="button" class="hist-bt" aria-expanded={verHistorico} onclick={() => (verHistorico = !verHistorico)}>Rolagens recentes ({historico.length})</button>
    {#if verHistorico}
      <ol class="hist-lista" aria-label="Rolagens recentes">
        {#each [...historico].reverse() as r (r.id)}
          <li><b>{r.titulo}</b>{#if r.subtitulo} · {r.subtitulo}{/if}: {#each r.linhas as l, i (i)}{i ? ' | ' : ''}{l.rotulo} <b>{l.rolagem.total}</b> ({l.rolagem.expressao}){/each}</li>
        {/each}
      </ol>
    {/if}
  </div>
{/if}
<div class="toasts" aria-live="polite">
  {#each itens as r (r.id)}
    <button type="button" class="toast" title="Clique para dispensar" onclick={() => ondispensar(r.id)}>
      <span class="tt">{r.titulo}{#if r.subtitulo}<em> · {r.subtitulo}</em>{/if}</span>
      {#each r.linhas as l}
        <span class="linha">
          <span class="rot">{l.rotulo}</span>
          <b class="tot" class:crit={l.destaque === 'critico'} class:falha={l.destaque === 'falha'}>{l.rolagem.total}</b>
          <span class="det">
            {l.rolagem.expressao} =
            {#each partesDetalhe(l.rolagem) as p}{#if p.t === 'txt'}{p.texto}{:else}<span class:max={p.valor === p.faces} class:min={p.valor === 1 && p.faces > 1}>{p.valor}</span>{/if}{/each}
          </span>
          <ParesDados rolagem={l.rolagem} />
        </span>
      {/each}
    </button>
  {/each}
</div>

<style>
  .hist-caixa { position: fixed; right: 16px; top: 44px; z-index: 49; display: flex; flex-direction: column; align-items: flex-end; gap: 4px; max-width: min(420px, calc(100vw - 32px)); }
  .hist-bt { padding: 3px 10px; font-size: 12px; background: var(--f-inv-fundo); color: var(--f-inv-texto); border: 1px solid var(--f-linha); border-radius: var(--f-raio); cursor: pointer; }
  .hist-lista { margin: 0; padding: 6px 8px 6px 24px; max-height: 240px; overflow: auto; background: var(--f-inv-fundo); color: var(--f-inv-texto); border: 1px solid var(--f-linha); border-radius: var(--f-raio); font-size: 12px; display: flex; flex-direction: column; gap: 3px; }
  .toasts { position: fixed; right: 16px; bottom: 16px; z-index: 50; display: flex; flex-direction: column; gap: 6px; align-items: flex-end; max-width: min(360px, calc(100vw - 32px)); pointer-events: none; }
  .toast { pointer-events: auto; display: flex; flex-direction: column; gap: 2px; width: 100%; text-align: left; padding: 6px 10px; background: var(--f-inv-fundo); color: var(--f-inv-texto); border: 1px solid var(--f-inv-acento); border-radius: var(--f-raio); font: inherit; cursor: pointer; animation: sobe 0.16s ease-out; }
  .toast:hover { filter: brightness(1.15); }
  .tt { font-weight: 600; font-size: 13px; }
  .tt em { font-style: normal; font-weight: 400; color: var(--f-inv-muted); }
  .linha { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
  .rot { font-size: 10.5px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--f-inv-muted); min-width: 44px; }
  .tot { font-family: var(--f-mono); font-weight: 700; font-size: 20px; line-height: 1.1; font-variant-numeric: tabular-nums; }
  .tot.crit { color: var(--f-inv-acento); }
  .tot.falha { color: #ff9b8f; }
  .det { font-family: var(--f-mono); font-size: 11.5px; color: var(--f-inv-muted); }
  .max { color: var(--f-inv-acento); }
  .min { color: #ff9b8f; }
  @keyframes sobe { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
</style>
