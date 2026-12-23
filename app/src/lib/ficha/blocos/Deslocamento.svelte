<script lang="ts">
  // Tamanho e deslocamento (metros e quadrados de 1,5 m).
  import Footprints from 'lucide-svelte/icons/footprints';
  import { modFurtividadeTamanho, nomeTamanho, quadradosDe } from '../../fichaUi';
  import { usarFicha } from '../contexto';
  import { sa } from '../util';

  const c = usarFicha();
  const d = $derived(c.d);
  const contas = $derived(c.contas);
</script>

<section class="bloco desloc-w" aria-label="Tamanho e deslocamento">
  <h2>Tamanho e deslocamento</h2>
  <div class="card-campos">
    <div class="card-campo"><b class="peq-v">{nomeTamanho(d.tamanho)}</b><span>Tamanho</span></div>
    <div class="card-campo"><b>{sa(modFurtividadeTamanho(d.tamanho))}</b><span>Furtividade</span></div>
    <div class="card-campo" data-conta={d.deslocamento.texto}><b><Footprints size={13} /> {d.deslocamento.total} m</b><span>Deslocamento</span></div>
    <div class="card-campo"><b>{quadradosDe(d.deslocamento.total)}</b><span>Quadrados</span></div>
  </div>
  {#if contas}<small class="conta">{d.deslocamento.texto}</small>{/if}
</section>
