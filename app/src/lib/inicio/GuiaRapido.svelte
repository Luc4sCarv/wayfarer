<script lang="ts">
  import { fade, scale } from 'svelte/transition';
  import { X } from 'lucide-svelte';
  import { dur } from '../anim';
  import { PASSOS_GUIA } from './textos';
  import ResumoRegras from '../ui/ResumoRegras.svelte';

  let { onfechar }: { onfechar: () => void } = $props();
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && onfechar()} />

<div class="fundo" transition:fade|global={{ duration: dur(160) }} role="presentation" onmousedown={(e) => e.target === e.currentTarget && onfechar()}>
  <div class="modal" transition:scale|global={{ duration: dur(180), start: 0.96 }} role="dialog" aria-modal="true" aria-label="Guia rápido">
    <button type="button" class="x" aria-label="Fechar" onclick={onfechar}><X size={16} /></button>
    <h2>Guia rápido</h2>
    <p class="sub">Do zero ao primeiro jogo em quatro passos.</p>
    <ol>
      {#each PASSOS_GUIA as p, i (i)}
        <li><span class="n">{i + 1}</span><div><strong>{p.titulo}</strong><span>{p.texto}</span></div></li>
      {/each}
    </ol>
    <div class="mais"><ResumoRegras /></div>
    <div class="acoes"><button type="button" class="pri" onclick={onfechar}>Entendi</button></div>
  </div>
</div>

<style>
  .fundo { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.6); display: grid; place-items: center; z-index: 20; }
  .modal { position: relative; width: 480px; max-width: 92vw; max-height: 92vh; overflow-y: auto; background: var(--painel); border: 1px solid var(--borda); border-radius: var(--raio-g); padding: 26px; box-shadow: var(--elev-3); }
  .x { position: absolute; top: 12px; right: 12px; display: grid; place-items: center; width: 30px; height: 30px; border: 0; border-radius: var(--raio-p); background: none; color: var(--muted); cursor: pointer; }
  .x:hover { background: var(--hover); color: var(--texto); }
  h2 { font-family: var(--serif); font-weight: 400; font-size: 26px; margin: 0 0 4px; }
  .sub { margin: 0 0 18px; color: var(--muted); font-size: 13px; }
  ol { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 14px; }
  li { display: flex; gap: 12px; align-items: flex-start; }
  .n { flex: none; display: grid; place-items: center; width: 26px; height: 26px; border-radius: var(--raio-circ); background: var(--sel); color: var(--sage); font-size: 13px; font-weight: 600; }
  li div { display: flex; flex-direction: column; gap: 3px; font-size: 13px; color: var(--texto-2); line-height: 1.5; }
  li strong { color: var(--texto); font-weight: 600; }
  .mais { margin-top: 18px; padding-top: 14px; border-top: 1px solid var(--borda); }
  .acoes { display: flex; justify-content: flex-end; margin-top: 20px; }
  .pri { padding: 9px 18px; border-radius: var(--raio); border: 1px solid var(--sage); background: var(--sage); color: var(--sobre-sage); font-size: 13px; font-weight: 600; cursor: pointer; }
</style>
