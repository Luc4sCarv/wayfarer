<script lang="ts">
  import { RESUMO_REGRAS } from '../inicio/textos';
</script>

<details class="regras" data-testid="resumo-regras">
  <summary>O que o app faz com as regras</summary>
  {#each RESUMO_REGRAS as g (g.titulo)}
    <h3>{g.titulo}</h3>
    <ul>
      {#each g.itens as t (t)}
        <li>{t}</li>
      {/each}
    </ul>
  {/each}
</details>

<style>
  .regras { font-size: 13px; color: var(--texto-2); line-height: 1.5; text-align: left; }
  summary { cursor: pointer; color: var(--texto); font-weight: 600; }
  h3 { margin: 12px 0 4px; font-size: 13px; color: var(--texto); }
  ul { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 4px; }
</style>
