<script lang="ts">
  import PainelFlutuante from './PainelFlutuante.svelte';
  import CampoNumero from './CampoNumero.svelte';
  import { dimensoesPx, editarCanvas, type CampoCanvas } from './geometria';
  import type { Pagina } from './paginas';
  import type { Posicao } from './mapa';

  let { pos, pagina, onmudar, onfechar, largReal = $bindable(0), altReal = $bindable(0) }: {
    pos: Posicao;
    pagina: Pagina;
    /** campo editado e novo valor; o pai aplica (mudar a célula também move imagem e grade) */
    onmudar: (campo: CampoCanvas, valor: number) => void;
    onfechar: () => void;
    largReal?: number;
    altReal?: number;
  } = $props();

  const dim = $derived(dimensoesPx({ tam: pagina.celulaPx, colunas: pagina.colunas, linhas: pagina.linhas }));
  void editarCanvas;
</script>

<PainelFlutuante titulo="Dimensões do canvas" {pos} largura={340} {onfechar} bind:largReal bind:altReal>
<div class="pm">
  <div class="sec">
    <span class="rot">Tamanho da célula</span>
    <CampoNumero valor={pagina.celulaPx} min={4} max={2000} casas={2} sufixo="px/célula" rotulo="Tamanho da célula em px" onmudar={(n) => onmudar('tam', n)} />
    <span class="sub">Mudar o tamanho da célula acompanha a imagem e a grade.</span>
  </div>
  <div class="sec">
    <span class="rot">Largura</span>
    <div class="mult">
      <CampoNumero valor={pagina.colunas} min={1} max={500} casas={4} sufixo="células" rotulo="Largura em células" onmudar={(n) => onmudar('colunas', n)} />
      <span>=</span>
      <CampoNumero valor={dim.largura} min={1} casas={2} sufixo="px" rotulo="Largura em px" onmudar={(n) => onmudar('largura', n)} />
    </div>
  </div>
  <div class="sec">
    <span class="rot">Altura</span>
    <div class="mult">
      <CampoNumero valor={pagina.linhas} min={1} max={500} casas={4} sufixo="células" rotulo="Altura em células" onmudar={(n) => onmudar('linhas', n)} />
      <span>=</span>
      <CampoNumero valor={dim.altura} min={1} casas={2} sufixo="px" rotulo="Altura em px" onmudar={(n) => onmudar('altura', n)} />
    </div>
  </div>
</div>
</PainelFlutuante>

