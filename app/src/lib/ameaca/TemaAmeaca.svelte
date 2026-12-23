<script lang="ts">
  import { escolherTemaAmeaca, temaAmeaca, temaAmeacaDe, TEMAS_AMEACA } from './temaAmeaca';
</script>

<label class="tema-am">Tema da ficha
  <select aria-label="Tema do bloco da ameaça" value={$temaAmeaca} onchange={(e) => escolherTemaAmeaca(temaAmeacaDe(e.currentTarget.value))}>
    {#each TEMAS_AMEACA as t (t.id)}<option value={t.id}>{t.rotulo}</option>{/each}
  </select>
</label>

<style>
  .tema-am { display: flex; flex-direction: row; align-items: center; justify-content: flex-end; gap: 6px; margin: 0; font-size: 12px; color: var(--muted); }
  select { padding: 3px 8px; font: inherit; }
</style>
