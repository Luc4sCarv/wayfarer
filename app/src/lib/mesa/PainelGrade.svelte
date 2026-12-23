<script lang="ts">
  import { Grid3x3, Hexagon, Diamond, Pipette } from 'lucide-svelte';
  import PainelFlutuante from './PainelFlutuante.svelte';
  import CampoNumero from './CampoNumero.svelte';
  import { TIPOS_GRADE, type TipoGrade } from './geometria';
  import type { ConfigGradePagina } from './paginas';
  import type { Posicao } from './mapa';

  let { pos, grade, onmudar, onfechar, largReal = $bindable(0), altReal = $bindable(0) }: {
    pos: Posicao;
    grade: ConfigGradePagina;
    onmudar: (p: Partial<ConfigGradePagina>) => void;
    onfechar: () => void;
    largReal?: number;
    altReal?: number;
  } = $props();

  const CORES = ['#ffffff', '#000000', '#c2185b', '#e8893c', '#d32f2f', '#e8b923'];
  const igual = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
</script>

<PainelFlutuante titulo="Configurações da grade" {pos} largura={300} {onfechar} bind:largReal bind:altReal>
<div class="pm">
  <div class="linha">
    <span class="rot">Mostrar grade</span>
    <button class="chave" class:ligada={grade.mostrar} role="switch" aria-checked={grade.mostrar} aria-label="Mostrar grade" onclick={() => onmudar({ mostrar: !grade.mostrar })}><span></span></button>
  </div>
  <div class="linha">
    <span class="rot" title="Desligado, os tokens ficam onde forem soltos. Segurar Alt ao arrastar ignora a grade só naquele movimento.">Encaixar tokens na grade</span>
    <button class="chave" class:ligada={grade.encaixar} role="switch" aria-checked={grade.encaixar} aria-label="Encaixar tokens na grade" onclick={() => onmudar({ encaixar: !grade.encaixar })}><span></span></button>
  </div>
  <div class="sec">
    <span class="rot">Tipo de grade</span>
    <div class="seg" role="group" aria-label="Tipo de grade">
      {#each TIPOS_GRADE as t (t.id)}
        <button class:ativo={grade.tipo === t.id} aria-pressed={grade.tipo === t.id} title={t.nome} onclick={() => onmudar({ tipo: t.id as TipoGrade })}>
          {#if t.id === 'quadrado'}<Grid3x3 size={20} />{:else if t.id === 'iso'}<Diamond size={20} />{:else}<span class:gira={t.id === 'hexH'} class="hex"><Hexagon size={20} /></span>{/if}
          <span>{t.nome}</span>
        </button>
      {/each}
    </div>
  </div>
  <div class="sec">
    <span class="rot">Cor da grade</span>
    <div class="cores">
      {#each CORES as c (c)}
        <button class="cor" class:sel={igual(c, grade.cor)} style="background:{c}" title={c} aria-label={`Cor ${c}`} onclick={() => onmudar({ cor: c })}></button>
      {/each}
      <label class="conta-gotas" title="Escolher outra cor"><Pipette size={14} /><input type="color" value={grade.cor} aria-label="Outra cor da grade" onchange={(e) => onmudar({ cor: e.currentTarget.value })} /></label>
    </div>
  </div>
  <div class="sec">
    <span class="rot">Opacidade das linhas</span>
    <div class="linha">
      <input type="range" min="0" max="100" step="1" value={grade.opacidade} aria-label="Opacidade da grade" oninput={(e) => onmudar({ opacidade: Number(e.currentTarget.value) })} />
      <CampoNumero valor={grade.opacidade} min={0} max={100} casas={0} rotulo="Opacidade (0 a 100)" largura={64} onmudar={(n) => onmudar({ opacidade: Math.round(n) })} />
    </div>
  </div>
  <div class="sec">
    <span class="rot">Deslocamento da grade</span>
    <div class="duas">
      <label>Eixo X<CampoNumero valor={grade.dx} casas={2} sufixo="px" rotulo="Deslocamento X" onmudar={(n) => onmudar({ dx: n })} /></label>
      <label>Eixo Y<CampoNumero valor={grade.dy} casas={2} sufixo="px" rotulo="Deslocamento Y" onmudar={(n) => onmudar({ dy: n })} /></label>
    </div>
  </div>
</div>
</PainelFlutuante>

<style>
  input[type='range'] { flex: 1; accent-color: var(--sage); min-width: 0; }
  .hex { display: grid; }
  .hex.gira { transform: rotate(90deg); }
  .conta-gotas { position: relative; display: grid; place-items: center; width: 28px; height: 26px; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); color: var(--texto-2); cursor: pointer; }
  .conta-gotas input { position: absolute; inset: 0; opacity: 0; width: 100%; height: 100%; cursor: pointer; }
</style>
