<script lang="ts">
  import type { Snippet } from 'svelte';
  let { children }: { children: Snippet } = $props();
</script>

<!-- 9-slice: cantos ornamentados; bordas retas e centro esticam. O tamanho dos cantos escala com a largura do chat (cqi) -->
<div class="moldura">{@render children()}</div>

<style>
  .moldura {
    --canto: clamp(15px, 5.2cqi, 26px);
    box-sizing: border-box;
    width: 100%;
    max-width: 100%;
    min-width: 0;
    border: var(--canto) solid transparent;
    border-image: url('../../assets/moldura-rolagem.jpg') 150 165 fill / var(--canto) calc(var(--canto) * 1.07) stretch;
    border-left-width: calc(var(--canto) * 1.07);
    border-right-width: calc(var(--canto) * 1.07);
    padding: 0;
    overflow: hidden;
    color: #2a1e14;
    font-family: var(--serif);
    animation: entra 0.18s ease-out;
  }
  /* tema escuro do app: o pergaminho vira uma versão escura (inverte o claro e mantém os matizes) */
  :global(html[data-tema-app="escuro"]) .moldura { filter: invert(0.9) hue-rotate(180deg); }
  @keyframes entra { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
</style>
