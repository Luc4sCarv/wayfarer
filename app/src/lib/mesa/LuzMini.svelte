<script lang="ts">
  // Grupo "Luz" do menu do token (botão direito): fonte de luz presa ao token (acender, apagar, raio, remover) e alcance da
  // visão. Mesmas ações da seção "Luz e visão" da aba Token, mas sem sair do mapa.
  import { ALCANCE_VISAO_MAX, type Token } from './tokens';
  import { TIPOS_FONTE, type FonteLuz, type TipoFonte } from './luz';

  let { token, fontes, onacender, onmudarluz, onremoverluz, onmudar }: {
    token: Token;
    /** fontes de luz presas a este token */
    fontes: FonteLuz[];
    onacender: (tipo: TipoFonte) => void;
    onmudarluz: (id: string, patch: Partial<FonteLuz>) => void;
    onremoverluz: (id: string) => void;
    onmudar: (patch: Partial<Token>) => void;
  } = $props();

  let tipo = $state<TipoFonte>('tocha');
  const num = (t: string) => {
    const n = Number(t);
    return t.trim() !== '' && Number.isFinite(n) && n >= 0 ? n : null;
  };
</script>

<div class="luz" role="group" aria-label="Luz e visão de {token.nome}">
  {#each fontes as f (f.id)}
    <div class="linha" data-fonte={f.id}>
      <span class="nome">{TIPOS_FONTE.find((t) => t.id === f.tipo)?.nome ?? f.tipo}{f.apagada ? ' (apagada)' : ''}</span>
      <button class="peq" onclick={() => onmudarluz(f.id, { apagada: f.apagada ? undefined : true })}>{f.apagada ? 'Acender' : 'Apagar'}</button>
      <button class="peq" onclick={() => onremoverluz(f.id)}>Remover</button>
    </div>
    <label class="campo" title="Raio da luz plena, em quadrados">Raio da luz (quadrados)
      <input type="number" min="0" max="100" step="0.5" aria-label="Raio da luz plena (quadrados)" value={f.plena} onchange={(e) => { const n = num(e.currentTarget.value); if (n !== null) onmudarluz(f.id, { plena: Math.min(100, n), tipo: 'personalizada' }); }} />
    </label>
  {:else}
    <div class="linha">
      <select aria-label="Tipo de luz do token" bind:value={tipo}>
        {#each TIPOS_FONTE as t (t.id)}<option value={t.id}>{t.nome}</option>{/each}
      </select>
      <button class="peq" onclick={() => onacender(tipo)}>Acender no token</button>
    </div>
  {/each}
  <label class="campo" title="Com a iluminação dinâmica ligada, até onde este token enxerga (em quadrados). Vazio = só as paredes limitam.">Visão (alcance em quadrados)
    <input type="number" min="0" max={ALCANCE_VISAO_MAX} step="0.5" placeholder="sem limite" aria-label="Alcance da visão em quadrados" value={token.alcanceVisao ?? ''} onchange={(e) => { const t = e.currentTarget.value.trim(); const n = Number(t); onmudar({ alcanceVisao: t !== '' && Number.isFinite(n) && n > 0 ? Math.min(ALCANCE_VISAO_MAX, n) : undefined }); }} />
  </label>
</div>

<style>
  .luz { display: flex; flex-direction: column; gap: 5px; padding: 4px 6px 6px 22px; color: var(--texto); font-size: 12px; }
  .linha { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
  .nome { flex: 1; min-width: 60px; }
  .campo { display: flex; flex-direction: column; gap: 2px; color: var(--muted); font-size: 11.5px; }
  input, select { padding: 3px 6px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: var(--campo); color: var(--texto); font: inherit; font-size: 12px; }
  input[type='number'] { width: 90px; }
  .peq { padding: 3px 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--texto); font-size: 12px; cursor: pointer; }
  .peq:hover { background: var(--hover); }
</style>
