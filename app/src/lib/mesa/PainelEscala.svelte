<script lang="ts">
  import PainelFlutuante from './PainelFlutuante.svelte';
  import CampoNumero from './CampoNumero.svelte';
  import { REGRAS_DIAGONAL, UNIDADES, escalaPadrao, siglaUnidade, type Escala, type RegraDiagonal, type Unidade } from './geometria';
  import type { Posicao } from './mapa';

  let { pos, escala, onmudar, onfechar, largReal = $bindable(0), altReal = $bindable(0) }: {
    pos: Posicao;
    escala: Escala;
    onmudar: (p: Partial<Escala>) => void;
    onfechar: () => void;
    largReal?: number;
    altReal?: number;
  } = $props();

  const padrao = escalaPadrao();
  const ehPadrao = $derived(escala.valor === padrao.valor && escala.unidade === padrao.unidade && escala.diagonal === padrao.diagonal);
  const nota = $derived(REGRAS_DIAGONAL.find((r) => r.id === escala.diagonal)?.nome ?? '');
</script>

<PainelFlutuante titulo="Escala e medidas" {pos} largura={320} {onfechar} bind:largReal bind:altReal>
<div class="pm">
  <div class="sec">
    <label class="rot" for="regra-diagonal">Medida da diagonal</label>
    <select id="regra-diagonal" value={escala.diagonal} onchange={(e) => onmudar({ diagonal: e.currentTarget.value as RegraDiagonal })}>
      {#each REGRAS_DIAGONAL as r (r.id)}<option value={r.id}>{r.nome}</option>{/each}
    </select>
    {#if escala.diagonal === 'tormenta20'}<span class="sub">Livro Básico, Combate: andar na diagonal custa o dobro (1 quadrado na diagonal conta como 2).</span>{/if}
  </div>
  <div class="sec">
    <span class="rot">Escala (uma célula vale)</span>
    <div class="duas">
      <CampoNumero valor={escala.valor} min={0.0001} max={1000000} casas={4} rotulo="Valor de uma célula" onmudar={(n) => onmudar({ valor: n })} />
      <select aria-label="Unidade" value={escala.unidade} onchange={(e) => onmudar({ unidade: e.currentTarget.value as Unidade })}>
        {#each UNIDADES as u (u.id)}<option value={u.id}>{u.nome}</option>{/each}
      </select>
    </div>
    <span class="sub">1 célula = {String(escala.valor).replace('.', ',')} {siglaUnidade(escala.unidade)}. A régua usa estes valores.</span>
  </div>
  {#if !ehPadrao}
    <button class="botao" onclick={() => onmudar({ ...padrao })}>Restaurar padrão do Tormenta20 (1,5 m)</button>
  {/if}
  <span class="sub" hidden>{nota}</span>
</div>
</PainelFlutuante>

