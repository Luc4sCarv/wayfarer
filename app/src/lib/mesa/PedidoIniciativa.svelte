<script lang="ts">
  // Aviso que o jogador recebe quando o mestre pede a iniciativa (Y9): um botão que rola pela ficha.
  import { Dices } from 'lucide-svelte';

  let { bonus, onrolar, onfechar }: {
    /** bônus de Iniciativa da ficha vinculada (null = sem ficha: rola 1d20 puro) */
    bonus: number | null;
    onrolar: () => void;
    onfechar: () => void;
  } = $props();
  const sinal = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
</script>

<div class="pedido">
  <p>O mestre pediu a iniciativa.</p>
  <p class="dica">{bonus === null ? 'Você está sem ficha: rola 1d20 sem bônus.' : `Rola 1d20${sinal(bonus)} (Iniciativa da sua ficha).`}</p>
  <div class="acoes">
    <button class="pri" onclick={onrolar}><Dices size={14} /> Rolar iniciativa</button>
    <button class="sec" onclick={onfechar}>Agora não</button>
  </div>
</div>

<style>
  .pedido { padding: 14px; display: flex; flex-direction: column; gap: 8px; height: 100%; box-sizing: border-box; }
  p { margin: 0; font-size: 13.5px; }
  .dica { color: var(--muted); font-size: 12px; }
  .acoes { display: flex; gap: 8px; flex-wrap: wrap; margin-top: auto; }
  .pri, .sec { display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: var(--raio); font-size: 12.5px; font-weight: 600; cursor: pointer; }
  .pri { background: var(--sage); border: 1px solid var(--sage); color: var(--sobre-sage); }
  .sec { background: none; border: 1px solid var(--borda); color: var(--texto); font-weight: 500; }
</style>
