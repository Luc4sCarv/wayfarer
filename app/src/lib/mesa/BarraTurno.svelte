<script lang="ts">
  // Turno do combate (Y9): rodada, de quem é a vez, Próximo (mestre; tecla N) e centralizar no token da vez.
  // Fica integrado à barra superior (e à faixa fina, quando a barra está recolhida).
  import { Crosshair, SkipForward, Skull, WifiOff } from 'lucide-svelte';

  let { rodada, vez, caido = false, doMestre = false, desconectado = false, ehMestre, minhaVez = false, onproximo, oncentralizar }: {
    rodada: number;
    /** nome de quem tem a vez */
    vez: string;
    /** quem tem a vez está fora da vista deste jogador: "Vez do mestre", sem nome */
    doMestre?: boolean;
    /** o jogador que tem a vez caiu da mesa */
    desconectado?: boolean;
    /** quem tem a vez está com 0 PV ou menos */
    caido?: boolean;
    ehMestre: boolean;
    /** jogador: é a vez dele (mostra "Passar turno") */
    minhaVez?: boolean;
    onproximo: () => void;
    /** ausente: o token da vez não está nesta página */
    oncentralizar?: () => void;
  } = $props();
</script>

<div class="barra-turno" role="status" aria-live="polite" aria-label="Turno do combate">
  <span class="rodada">Rodada {rodada}</span>
  <span class="vez">{#if doMestre}Vez do <strong>mestre</strong>{:else}Vez de <strong>{vez}</strong>{/if}</span>
  {#if desconectado}<span class="fora"><WifiOff size={13} aria-hidden="true" /> desconectado</span>{/if}
  {#if caido}<span class="caido"><Skull size={13} aria-hidden="true" /> caído</span>{/if}
  {#if oncentralizar}<button class="ic" title="Centralizar o mapa em quem tem a vez" aria-label="Centralizar o mapa em quem tem a vez" onclick={oncentralizar}><Crosshair size={14} /></button>{/if}
  {#if ehMestre}<button class="prox" title="Próximo turno (tecla N)" onclick={onproximo}><SkipForward size={14} /> Próximo <kbd>N</kbd></button>
  {:else if minhaVez}<button class="prox" title="Encerrar o seu turno" onclick={onproximo}><SkipForward size={14} /> Passar turno</button>{/if}
</div>

<style>
  /* mora dentro da barra superior (não flutua sobre o mapa) */
  .barra-turno { display: flex; align-items: center; gap: 8px; min-width: 0; max-width: 100%; color: var(--texto); font-size: 13px; white-space: nowrap; }
  .rodada { padding: 2px 9px; border-radius: var(--raio-pilula); background: var(--sage-escuro); color: var(--sage); font-size: 11.5px; font-weight: 600; }
  .caido { display: inline-flex; align-items: center; gap: 4px; color: var(--erro); font-size: 12px; font-weight: 600; }
  .fora { display: inline-flex; align-items: center; gap: 4px; color: var(--aviso); font-size: 12px; font-weight: 600; }
  .vez { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .ic, .prox { display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--texto); cursor: pointer; }
  .ic { justify-content: center; width: 26px; height: 26px; padding: 0; }
  .prox { padding: 4px 10px; background: var(--sage); border-color: var(--sage); color: var(--sobre-sage); font-weight: 600; font-size: 12.5px; }
  .ic:hover { background: var(--hover); }
  kbd { font: inherit; font-size: 10.5px; padding: 0 4px; border: 1px solid currentColor; border-radius: 3px; opacity: 0.8; }
</style>
