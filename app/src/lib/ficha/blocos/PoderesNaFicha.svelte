<script lang="ts">
  // O que os poderes pedem da pessoa: ligar o que só vale às vezes e fazer as escolhas. Vai na aba de habilidades, na
  // ficha clássica e no modo Editar.
  import { usarFicha } from '../contexto';
  import EscolhasPoder from './EscolhasPoder.svelte';
  import LigarEfeitos from './LigarEfeitos.svelte';
  import MelhorAmigo from './MelhorAmigo.svelte';
  import type { Ficha } from '../../regras/tipos';

  const c = usarFicha();
  const ficha = $derived(c.ficha);
  const d = $derived(c.d);
  const mudar = <T,>(fn: (f: Ficha) => T): T => fn(c.ficha);
  const botoes = $derived(d.interruptores.filter((b) => b.peca.startsWith('poder:')));
</script>

{#if ficha.poderesNaConta === false}
  <p class="fora">Poderes, origem, raça e divindade não estão somando nesta ficha. <button type="button" class="mini" onclick={() => (ficha.poderesNaConta = true)}>Somar os poderes</button></p>
{/if}
{#if ficha.classesNaConta === false}
  <p class="fora">Habilidades e poderes de classe não estão somando nesta ficha. <button type="button" class="mini" onclick={() => (ficha.classesNaConta = true)}>Somar as classes</button></p>
{/if}
<EscolhasPoder {ficha} {d} {mudar} />
<MelhorAmigo {ficha} {d} {mudar} />
{#if botoes.length}
  <fieldset class="liga" data-testid="interruptores-poderes">
    <legend>Ligar quando valer</legend>
    <LigarEfeitos lista={botoes} pmMax={d.pmMax.total} {mudar} {ficha} />
  </fieldset>
{/if}
{#if d.poderes.divindade.length}<p class="div">{d.poderes.divindade.join('; ')}</p>{/if}

<style>
  .fora { font-size: 12.5px; color: var(--f-aviso); margin: 0 0 6px; }
  .liga { display: flex; flex-direction: column; gap: 1px; margin: 0 0 6px; padding: 4px 8px 6px; border: 1px solid var(--f-linha); border-radius: var(--f-raio); min-width: 0; }
  legend { font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--f-muted); padding: 0 4px; }
  .div { margin: 0 0 6px; font-size: 12.5px; color: var(--f-muted); }
</style>
