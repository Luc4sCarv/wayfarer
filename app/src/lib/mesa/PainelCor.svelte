<script lang="ts">
  import PainelFlutuante from './PainelFlutuante.svelte';
    import type { Posicao } from './mapa';

  let { pos, cor, manual = true, onmudar, onpadrao, onfechar, largReal = $bindable(0), altReal = $bindable(0) }: {
    pos: Posicao;
    cor: string;
    manual?: boolean;
    onmudar: (c: string) => void;
    onpadrao: () => void;
    onfechar: () => void;
    largReal?: number;
    altReal?: number;
  } = $props();

  const CORES = ['#14140f', '#000000', '#2b2b2b', '#5a5a52', '#e9e9e4', '#ffffff', '#3b5a3b', '#2f4a5e', '#5e3b2f', '#4a2f5e'];
  let texto = $state('');
  $effect(() => {
    texto = cor;
  });
  function aplicarTexto() {
    const t = texto.trim();
    if (/^#[0-9a-f]{6}$/i.test(t)) onmudar(t.toLowerCase());
    else texto = cor;
  }
</script>

<PainelFlutuante titulo="Cor de fundo" {pos} largura={270} {onfechar} bind:largReal bind:altReal>
<div class="pm">
  <span class="sub">Cor da área fora do mapa (e atrás da imagem). Sem escolha sua, usa a cor mais comum da imagem.</span>
  <div class="cores">
    {#each CORES as c (c)}
      <button class="cor" class:sel={c === cor.toLowerCase()} style="background:{c}" title={c} aria-label={`Cor ${c}`} onclick={() => onmudar(c)}></button>
    {/each}
  </div>
  <div class="linha">
    <input type="color" value={cor} aria-label="Escolher cor" onchange={(e) => onmudar(e.currentTarget.value)} />
    <input type="text" value={texto} aria-label="Cor em hexadecimal" oninput={(e) => (texto = e.currentTarget.value)} onblur={aplicarTexto} onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
    <button class="botao" disabled={!manual} onclick={onpadrao}>Voltar ao padrão</button>
  </div>
</div>
</PainelFlutuante>

<style>
  input[type='color'] { width: 40px; height: 34px; padding: 0; border: 1px solid var(--borda-forte); border-radius: var(--raio); background: none; cursor: pointer; }
  input[type='text'] { flex: 1; }
</style>
