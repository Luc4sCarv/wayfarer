<script lang="ts">
  // "Colocar como: Imagem | Token | Fundo" (gaveta de artes e aba Artes). Shift ao clicar ou soltar continua sendo fundo.
  import { OPCOES_COLOCAR, type ComoColocar } from './imagens';

  let { valor, onescolher }: { valor: ComoColocar; onescolher: (c: ComoColocar) => void } = $props();
  const DICAS: Record<ComoColocar, string> = {
    imagem: 'Imagem solta no mapa: move, muda de tamanho e gira; sem nome, barras ou visão',
    token: 'Token (personagem ou criatura)',
    fundo: 'Mapa de fundo desta página',
  };
</script>

<div class="como" role="radiogroup" aria-label="Colocar como">
  <span>Colocar como:</span>
  {#each OPCOES_COLOCAR as o (o.id)}
    <button type="button" role="radio" aria-checked={valor === o.id} title={DICAS[o.id]} onclick={() => onescolher(o.id)}>{o.nome}</button>
  {/each}
</div>

<style>
  .como { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; font-size: 12px; color: var(--muted); }
  span { margin-right: 2px; }
  button { padding: 3px 9px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--texto); font: inherit; cursor: pointer; }
  button:hover { background: var(--hover); }
  button[aria-checked="true"] { border-color: var(--sage); background: var(--sage-escuro); color: var(--sage); font-weight: 600; }
</style>
