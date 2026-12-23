<script lang="ts">
  import { Ban } from 'lucide-svelte';
  import { PALETA } from './anotacoes';

  let { valor, nenhum = false, rotuloNenhum = 'Sem cor', titulo, onmudar }: {
    valor: string | null;
    /** oferece a opção "sem cor" (valor null) */
    nenhum?: boolean;
    rotuloNenhum?: string;
    titulo: string;
    onmudar: (v: string | null) => void;
  } = $props();

  let aberto = $state(false);
  let raiz: HTMLDivElement | undefined = $state();

  $effect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (raiz && !raiz.contains(e.target as Node)) aberto = false;
    };
    // captura: Esc fecha só o seletor, sem fechar o painel inteiro
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      aberto = false;
    };
    window.addEventListener('pointerdown', fora, true);
    window.addEventListener('keydown', tecla, true);
    return () => {
      window.removeEventListener('pointerdown', fora, true);
      window.removeEventListener('keydown', tecla, true);
    };
  });
  const escolher = (v: string | null) => {
    onmudar(v);
    aberto = false;
  };
  const igual = (a: string | null, b: string | null) => (a ?? '').toLowerCase() === (b ?? '').toLowerCase();
</script>

<div class="sc" bind:this={raiz}>
  <button class="amostra" class:vazia={valor === null} style={valor ? `background:${valor}` : ''} title={titulo} aria-label={titulo} aria-expanded={aberto} aria-haspopup="true" onclick={() => (aberto = !aberto)}>
    {#if valor === null}<Ban size={14} />{/if}
  </button>
  {#if aberto}
    <div class="pop" role="group" aria-label={titulo}>
      <div class="grade">
        {#each PALETA as c (c)}
          <button class="cor" class:sel={igual(c, valor)} style="background:{c}" title={c} aria-label={c} onclick={() => escolher(c)}></button>
        {/each}
      </div>
      <div class="rod">
        {#if nenhum}
          <button class="nenhum" class:sel={valor === null} onclick={() => escolher(null)}><Ban size={13} /> {rotuloNenhum}</button>
        {/if}
        <label class="outra">Outra cor
          <input type="color" value={valor ?? '#ffffff'} onchange={(e) => escolher(e.currentTarget.value)} />
        </label>
      </div>
    </div>
  {/if}
</div>

<style>
  .sc { position: relative; display: inline-block; }
  .amostra { display: grid; place-items: center; width: 30px; height: 30px; border-radius: var(--raio); border: 2px solid var(--borda-forte); padding: 0; cursor: pointer; color: var(--texto-2); background: var(--janela); }
  .amostra:hover { border-color: var(--muted); }
  .amostra.vazia { background: repeating-conic-gradient(var(--hover) 0 25%, var(--painel) 0 50%) 0 0 / 10px 10px; }
  .pop { position: absolute; z-index: 10; top: 36px; left: 0; width: 176px; padding: 8px; background: var(--menu); border: 1px solid var(--borda); border-radius: var(--raio); box-shadow: 0 6px 18px rgba(0, 0, 0, 0.5); animation: surge 0.12s ease-out; }
  .grade { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
  .cor { width: 26px; height: 26px; border-radius: var(--raio-p); border: 2px solid transparent; outline: 1px solid var(--borda-forte); cursor: pointer; padding: 0; }
  .cor:hover { outline-color: var(--muted); }
  .cor.sel { border-color: var(--texto-forte); outline-color: var(--texto-forte); }
  .rod { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
  .nenhum { display: flex; align-items: center; gap: 6px; padding: 6px 8px; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); background: none; color: var(--texto); font-size: 12px; cursor: pointer; }
  .nenhum:hover, .nenhum.sel { background: var(--menu-hover); }
  .nenhum.sel { border-color: var(--sage); }
  .outra { display: flex; align-items: center; justify-content: space-between; font-size: 12px; color: var(--texto-2); }
  .outra input { width: 40px; height: 24px; padding: 0; border: 1px solid var(--borda-forte); border-radius: var(--raio-xs); background: none; cursor: pointer; }
  @keyframes surge { from { opacity: 0; transform: translateY(-3px); } to { opacity: 1; transform: none; } }
</style>
