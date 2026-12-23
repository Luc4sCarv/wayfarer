<script lang="ts">
  // Modificadores globais: somados a todos os ataques, danos, perícias, resistências e à Defesa.
  import { definirGlobal } from '../../regras/ficha';
  import type { ModGlobais } from '../../regras/tipos';
  import { usarFicha } from '../contexto';
  import { num } from '../util';

  const c = usarFicha();
  const ficha = $derived(c.ficha);
  const CAMPOS: [keyof ModGlobais, string][] = [
    ['ataque', 'Ataque'],
    ['dano', 'Dano'],
    ['pericias', 'Perícias'],
    ['resistencias', 'Resistências'],
    ['defesa', 'Defesa'],
  ];
  const algum = $derived(Object.keys(ficha.globais ?? {}).length > 0);
</script>

<section class="bloco globais" aria-label="Modificadores globais">
  <h2>Modificadores globais</h2>
  <div class="globais-grade">
    {#each CAMPOS as [k, rotulo] (k)}
      <label class="campo"><span class="rot">{rotulo}</span><input type="number" step="1" aria-label="Bônus global de {rotulo.toLowerCase()}" value={ficha.globais?.[k] ?? 0} oninput={(e) => definirGlobal(ficha, k, num(e))} /></label>
    {/each}
  </div>
  <p class="mut peq">Somam em todos os testes do tipo. “Perícias” não inclui as resistências (Fortitude, Reflexos, Vontade); o ataque tem o próprio bônus.</p>
  <button type="button" class="mini" disabled={!algum} onclick={() => delete ficha.globais}>Limpar globais</button>
</section>
