<script lang="ts">
  import Minus from 'lucide-svelte/icons/minus';
  import Plus from 'lucide-svelte/icons/plus';
  import X from 'lucide-svelte/icons/x';
  import { usarFicha } from '../contexto';

  const c = usarFicha();
  const ficha = $derived(c.ficha);
  const pm = $derived(c.pts.pm);
  const recursos = $derived(ficha.recursos ?? []);
  let novoRecNome = $state('');
  let novoRecMax = $state(1);
  function addRecurso() {
    const nome = novoRecNome.trim();
    if (!nome) return;
    const max = Math.max(1, Math.trunc(novoRecMax) || 1);
    ficha.recursos = [...(ficha.recursos ?? []), { nome, atual: max, max }];
    novoRecNome = '';
  }
  function usarRecurso(i: number, delta: number) {
    const r = ficha.recursos?.[i];
    if (r) r.atual = Math.min(r.max, Math.max(0, r.atual + delta));
  }
  function removerRecurso(i: number) {
    ficha.recursos = (ficha.recursos ?? []).filter((_, j) => j !== i);
  }
</script>

<section class="bloco">
  <h2>Recursos</h2>
  <ul class="rec">
    <li>
      <span class="rn">Pontos de mana</span>
      <span class="ctl">
        <button type="button" class="icone mini" aria-label="Gastar 1 PM" onclick={() => c.passo('pm', -1, 1)}><Minus size={12} /></button>
        <b class="rv">{pm.atual + pm.temp} / {pm.max}</b>
        <button type="button" class="icone mini" aria-label="Recuperar 1 PM" onclick={() => c.passo('pm', 1, 1)}><Plus size={12} /></button>
      </span>
    </li>
    {#each recursos as r, i}
      <li>
        <span class="rn">{r.nome}</span>
        <span class="ctl">
          <button type="button" class="icone mini" aria-label="Gastar um uso de {r.nome}" onclick={() => usarRecurso(i, -1)}><Minus size={12} /></button>
          <b class="rv">{r.atual} / {r.max}</b>
          <button type="button" class="icone mini" aria-label="Recuperar um uso de {r.nome}" onclick={() => usarRecurso(i, 1)}><Plus size={12} /></button>
          <button type="button" class="icone mini x" aria-label="Remover {r.nome}" onclick={() => removerRecurso(i)}><X size={12} /></button>
        </span>
      </li>
    {/each}
  </ul>
  <form class="novo-rec" onsubmit={(e) => { e.preventDefault(); addRecurso(); }}>
    <input type="text" placeholder="Novo recurso (ex.: usos de poder)" aria-label="Nome do novo recurso" bind:value={novoRecNome} />
    <input type="number" min="1" aria-label="Usos máximos" title="Usos máximos" bind:value={novoRecMax} />
    <button type="submit" class="mini">Adicionar</button>
  </form>
</section>
