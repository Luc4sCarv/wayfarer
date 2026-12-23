<script lang="ts">
  // Janela "Ver como ameaça": o bloco gerado da ficha (BlocoAmeaca), campos livres (ND, tipo, tesouro), Copiar texto e Imprimir/Salvar PDF.
  // O painel é levado para o <body> (portal) para que a impressão mostre só o bloco.
  import { ameacaParaTexto, gerarAmeaca } from '../regras/ameaca';
  import type { Derivados, Ficha } from '../regras/tipos';
  import BlocoAmeaca from './BlocoAmeaca.svelte';
  import TemaAmeaca from './TemaAmeaca.svelte';

  let { ficha, d, acento, onfechar }: { ficha: Ficha; d: Derivados; acento: string; onfechar: () => void } = $props();
  const dados = $derived(gerarAmeaca(ficha, d));
  let aviso = $state('');

  function portal(no: HTMLElement) {
    document.body.appendChild(no);
    return { destroy: () => no.remove() };
  }
  function campo(k: 'nd' | 'tipo' | 'tesouro', v: string) {
    const a = { ...(ficha.ameaca ?? {}), [k]: v };
    if (!v.trim()) delete a[k];
    if (Object.keys(a).length) ficha.ameaca = a;
    else delete ficha.ameaca;
  }
  async function copiar() {
    try {
      await navigator.clipboard.writeText(ameacaParaTexto(dados));
      aviso = 'Texto copiado.';
    } catch {
      aviso = 'Não foi possível copiar (permissão da área de transferência negada).';
    }
  }
  const imprimir = () => window.print();
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && onfechar()} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="ameaca-portal" use:portal onclick={(e) => e.target === e.currentTarget && onfechar()}>
  <div class="ameaca-modal" role="dialog" aria-modal="true" aria-label="Ficha de ameaça">
    <div class="ameaca-controles">
      <label>ND <input type="text" placeholder="ex.: 4, 1/2, S" aria-label="ND" value={ficha.ameaca?.nd ?? ''} oninput={(e) => campo('nd', e.currentTarget.value)} /></label>
      <label>Tipo <input type="text" placeholder="Humanoide" aria-label="Tipo da criatura" value={ficha.ameaca?.tipo ?? ''} oninput={(e) => campo('tipo', e.currentTarget.value)} /></label>
      <label class="larga">Tesouro <textarea rows="2" aria-label="Tesouro" value={ficha.ameaca?.tesouro ?? ''} oninput={(e) => campo('tesouro', e.currentTarget.value)}></textarea></label>
      <div class="acoes">
        <button type="button" onclick={copiar}>Copiar texto</button>
        <button type="button" onclick={imprimir}>Imprimir / Salvar PDF</button>
        <button type="button" onclick={onfechar}>Fechar</button>
        <TemaAmeaca />
        {#if aviso}<span class="aviso-am" role="status">{aviso}</span>{/if}
      </div>
    </div>
    <div class="ameaca-folha"><BlocoAmeaca {dados} {acento} /></div>
  </div>
</div>

<style>
  .ameaca-portal { position: fixed; inset: 0; z-index: 200; display: flex; align-items: flex-start; justify-content: center; padding: 16px; overflow: auto; background: rgba(0, 0, 0, 0.55); font: 13px/1.35 system-ui, sans-serif; color: var(--texto); }
  .ameaca-modal { width: min(720px, 100%); background: var(--painel); border-radius: 6px; padding: 10px; box-sizing: border-box; }
  .ameaca-controles { display: flex; flex-wrap: wrap; gap: 8px; align-items: flex-end; margin-bottom: 10px; padding-bottom: 8px; border-bottom: 1px solid var(--borda); }
  .ameaca-controles label { display: flex; flex-direction: column; gap: 2px; font-size: 12px; }
  .ameaca-controles label.larga { flex: 1 1 100%; }
  .ameaca-controles input, .ameaca-controles textarea { font: inherit; padding: 3px 6px; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); }
  .acoes { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; flex: 1 1 100%; }
  .acoes button { font: inherit; padding: 4px 10px; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); background: var(--superf); color: var(--texto); cursor: pointer; }
  .aviso-am { font-size: 12px; color: var(--muted); }
  .ameaca-folha { border: 1px solid var(--borda); }

  @media print {
    :global(body > *:not(.ameaca-portal)) { display: none !important; }
    :global(html), :global(body) { height: auto !important; overflow: visible !important; background: #fff !important; }
    .ameaca-portal { position: static; display: block; padding: 0; overflow: visible; background: none; }
    .ameaca-modal { width: 100%; padding: 0; border-radius: 0; background: #fff; }
    .ameaca-controles { display: none; }
    .ameaca-folha { border: 0; }
  }
</style>
