<script lang="ts">
  import { agruparProficiencias } from '../../fichaUi';
  import { usarFicha } from '../contexto';
  import { setTxt } from '../util';

  const c = usarFicha();
  const ficha = $derived(c.ficha);
  const d = $derived(c.d);
  const profs = $derived(agruparProficiencias(d.proficiencias));
  const gruposProf = $derived<[string, string[]][]>([['Armas', profs.armas], ['Armaduras', profs.armaduras], ['Escudos', profs.escudos], ['Outras', profs.outras]]);
</script>

<section class="bloco">
  <h2>Proficiências &amp; Idiomas</h2>
  {#each gruposProf as [rotulo, lista] (rotulo)}
    {#if lista.length}
      <p class="rot prof-t">{rotulo}</p>
      <div class="chips prof">{#each lista as x}<span class="tag">{x}</span>{/each}</div>
    {/if}
  {/each}
  <label class="campo"><span class="rot">Idiomas</span><input type="text" placeholder="Comum, …" value={ficha.idiomas ?? ''} oninput={(e) => setTxt(ficha, 'idiomas', e)} /></label>
</section>
