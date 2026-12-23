<script lang="ts">
  import PainelFlutuante from './PainelFlutuante.svelte';
  import { AJUSTES, FORMAS_REGUA, type ConfigRegua } from './regua';
  import { siglaUnidade, type Escala } from './geometria';
  import type { Posicao } from './mapa';

  let { pos, config, escala, onmudar, onfechar, largReal = $bindable(0), altReal = $bindable(0) }: {
    pos: Posicao;
    config: ConfigRegua;
    /** escala da página (o rodapé mostra a de verdade) */
    escala: Escala;
    onmudar: (p: Partial<ConfigRegua>) => void;
    onfechar: () => void;
    largReal?: number;
    altReal?: number;
  } = $props();
</script>

<PainelFlutuante titulo="Medir" {pos} largura={290} {onfechar} bind:largReal bind:altReal>
  <div class="dupla">
    <label>Forma
      <select value={config.forma} onchange={(e) => onmudar({ forma: e.currentTarget.value as ConfigRegua['forma'] })}>
        {#each FORMAS_REGUA as f (f.id)}<option value={f.id}>{f.nome}</option>{/each}
      </select>
    </label>
    <label>Ajuste no grid
      <select value={config.ajuste} onchange={(e) => onmudar({ ajuste: e.currentTarget.value as ConfigRegua['ajuste'] })}>
        {#each AJUSTES as a (a.id)}<option value={a.id}>{a.nome}</option>{/each}
      </select>
    </label>
  </div>
  <div class="grupo">
    <span class="rot">Tempo de exibição</span>
    <div class="seg">
      <button class:ativo={config.exibicao === 'instantaneo'} aria-pressed={config.exibicao === 'instantaneo'} onclick={() => onmudar({ exibicao: 'instantaneo' })}>Instantâneo</button>
      <button class:ativo={config.exibicao === 'permanente'} aria-pressed={config.exibicao === 'permanente'} onclick={() => onmudar({ exibicao: 'permanente' })}>Permanente</button>
    </div>
    <span class="dica">{config.exibicao === 'instantaneo' ? 'Segure e arraste; a régua some ao soltar.' : 'Ao soltar, a medida fica no mapa (selecione e apague com Delete).'}</span>
  </div>
  <div class="interruptor">
    <span>Mostrar para outros</span>
    <button class="chave" class:ligada={config.mostrarParaOutros} role="switch" aria-checked={config.mostrarParaOutros} aria-label="Mostrar para outros" onclick={() => onmudar({ mostrarParaOutros: !config.mostrarParaOutros })}><span></span></button>
  </div>
  <div class="rodape">1 célula = {String(escala.valor).replace('.', ',')} {siglaUnidade(escala.unidade)}</div>
</PainelFlutuante>

<style>
  .dupla { display: grid; grid-template-columns: 1fr auto; gap: 10px; }
  label { display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 600; color: var(--texto-2); min-width: 0; }
  select { height: 34px; padding: 0 8px; border: 1px solid var(--borda-forte); border-radius: var(--raio); background: var(--menu); color: var(--texto); font-size: 13px; font-weight: 400; min-width: 0; }
  select:focus-visible { outline: 1px solid var(--sage); }
  .grupo { display: flex; flex-direction: column; gap: 6px; }
  .rot { font-size: 12px; font-weight: 600; color: var(--texto-2); }
  .dica { font-size: 11px; color: var(--muted); }
  .seg { display: flex; gap: 6px; }
  .seg button { flex: 1; height: 32px; border: 1px solid var(--borda-forte); border-radius: var(--raio); background: var(--superf-2); color: var(--texto-2); font-size: 12.5px; cursor: pointer; }
  .seg button:hover { background: var(--hover); }
  .seg button.ativo { background: var(--sage-escuro); color: var(--sage); border-color: var(--sage); }
  .interruptor { display: flex; align-items: center; justify-content: space-between; font-size: 13px; padding-top: 10px; border-top: 1px solid var(--borda); }
  .chave { width: 38px; height: 22px; border: 0; border-radius: var(--raio-pilula); background: var(--borda-forte); padding: 2px; cursor: pointer; display: flex; }
  .chave span { width: 18px; height: 18px; border-radius: var(--raio-circ); background: var(--knob); transition: transform 0.15s ease; }
  .chave.ligada { background: var(--sage); }
  .chave.ligada span { transform: translateX(16px); background: var(--sobre-sage); }
  .rodape { display: flex; justify-content: flex-end; padding-top: 10px; border-top: 1px solid var(--borda); font-size: 12px; color: var(--muted); }
</style>
