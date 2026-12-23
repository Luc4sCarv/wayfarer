<script lang="ts">
  // Painel "Aparência": cores por ficha, por cima do tema. As mudanças valem na hora (trocam os tokens --f-*).
  import RotateCcw from 'lucide-svelte/icons/rotate-ccw';
  import { avisosContraste, CORES, coresEfetivas, luminancia, PALETAS, PALETAS_PRONTAS, semCores, type ChaveCor } from '../../fichaCores';
  import { espacamentoDe } from '../../fichaUi';
  import { usarFicha } from '../contexto';

  const c = usarFicha();
  const efetivas = $derived(coresEfetivas(c.temaAtivo, c.cores));
  const avisos = $derived(avisosContraste(c.temaAtivo, c.cores));
  const escuro = $derived(luminancia(efetivas.fundo) < 0.3);
  const mudar = (k: ChaveCor, v: string) => c.setCores({ ...c.cores, [k]: v });
  function limpar(k: ChaveCor) {
    const n = { ...c.cores };
    delete n[k];
    c.setCores(n);
  }
</script>

<div class="apar" role="group" aria-label="Aparência da ficha">
  <b>Aparência</b>
  <label class="item" title="Os widgets ficam sem borda e sem fundo de caixa; a separação é só por espaçamento e títulos"><input type="checkbox" checked={c.semBordas} onchange={(e) => c.setSemBordas(e.currentTarget.checked)} /> Remover contornos dos widgets</label>
  <label class="item" title="Espaço entre os widgets desta ficha">Espaçamento entre widgets
    <select aria-label="Espaçamento entre widgets" value={c.espacamento} onchange={(e) => c.setEspacamento(espacamentoDe(e.currentTarget.value))}>
      <option value="compacto">Compacto</option><option value="normal">Normal</option><option value="amplo">Amplo</option>
    </select>
  </label>
  <div class="apar-pal" role="group" aria-label="Paletas de destaque">
    {#each PALETAS as p}
      {@const cor = escuro ? p.escuro : p.claro}
      <button type="button" class="amostra" class:on={c.cores.acento === cor} style="background: {cor}" title={p.rotulo} aria-label="Destaque {p.rotulo}" aria-pressed={c.cores.acento === cor} onclick={() => mudar('acento', cor)}></button>
    {/each}
  </div>
  <div class="apar-prontas" role="group" aria-label="Paletas prontas">
    {#each PALETAS_PRONTAS as p (p.id)}
      <button type="button" class="mini" aria-pressed={CORES.every((k) => c.cores[k.id] === p.cores[k.id])} onclick={() => c.setCores({ ...p.cores })}>{p.rotulo}</button>
    {/each}
  </div>
  <ul class="apar-cores">
    {#each CORES as k}
      <li title={k.dica}>
        <label>
          <input type="color" aria-label={k.rotulo} value={efetivas[k.id]} oninput={(e) => mudar(k.id, e.currentTarget.value)} />
          <span>{k.rotulo}</span>
        </label>
        {#if c.cores[k.id]}
          <button type="button" class="icone mini" title="Voltar {k.rotulo.toLowerCase()} à cor do tema" aria-label="Restaurar {k.rotulo}" onclick={() => limpar(k.id)}><RotateCcw size={12} /></button>
        {:else}
          <span class="mut peq">tema</span>
        {/if}
      </li>
    {/each}
  </ul>
  <button type="button" disabled={semCores(c.cores)} onclick={() => c.restaurarCores()}>Cores do tema</button>
  {#if avisos.length}
    <ul class="apar-avisos alerta peq" role="status">
      {#each avisos as a}<li>{a}</li>{/each}
    </ul>
  {/if}
</div>
