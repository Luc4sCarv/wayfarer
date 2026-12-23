<script lang="ts">
  // Ponte (aba) entre um botão e o submenu que ele abriu: preenche o vão com o fundo do menu, apaga a borda de cada lado
  // e arredonda por dentro (cantos côncavos), para os dois parecerem uma forma só. Só desenho; quem usa posiciona.
  import { RAIO_PONTE } from './mapa';
  let { largura, altura, x = 0, y = 0 }: {
    /** largura da parte reta (a largura do botão) */
    largura: number;
    /** altura total (vão + 1 px de cada borda) */
    altura: number;
    x?: number;
    y?: number;
  } = $props();
  const r = RAIO_PONTE;
</script>

<div class="ponte" style="left:{x - r}px; top:{y}px; width:{largura + 2 * r}px; height:{altura}px; --r:{r}px" aria-hidden="true"></div>

<style>
  .ponte {
    position: absolute; z-index: 4; pointer-events: none; box-sizing: border-box;
    background:
      radial-gradient(circle at 0 100%, transparent calc(var(--r) - 1px), var(--borda) calc(var(--r) - 1px), var(--borda) var(--r), var(--painel) var(--r)) left 0 top 1px / var(--r) var(--r) no-repeat,
      radial-gradient(circle at 100% 100%, transparent calc(var(--r) - 1px), var(--borda) calc(var(--r) - 1px), var(--borda) var(--r), var(--painel) var(--r)) right 0 top 1px / var(--r) var(--r) no-repeat,
      radial-gradient(circle at 0 0, transparent calc(var(--r) - 1px), var(--borda) calc(var(--r) - 1px), var(--borda) var(--r), var(--painel) var(--r)) left 0 bottom 1px / var(--r) var(--r) no-repeat,
      radial-gradient(circle at 100% 0, transparent calc(var(--r) - 1px), var(--borda) calc(var(--r) - 1px), var(--borda) var(--r), var(--painel) var(--r)) right 0 bottom 1px / var(--r) var(--r) no-repeat,
      linear-gradient(var(--painel), var(--painel)) center / calc(100% - 2 * var(--r)) 100% no-repeat;
  }
</style>
