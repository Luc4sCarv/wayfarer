<script lang="ts">
  // Gaveta flutuante da galeria de artes: abre pela ferramenta de imagem das pílulas e fica aberta enquanto o mestre
  // puxa várias imagens para o mapa. Fecha no X, no Esc ou ao recolher a pílula.
  import PainelFlutuante from './PainelFlutuante.svelte';
  import GaleriaArtes from './GaleriaArtes.svelte';
  import ColocarComo from './ColocarComo.svelte';
  import type { ComoColocar } from './imagens';
  import type { Imagem } from '../arquivos';
  import type { Posicao } from './mapa';

  let { pos, camada, como, oncomo, onadicionar, onsoltar, onmenu, onfechar, largReal = $bindable(0), altReal = $bindable(0) }: {
    pos: Posicao;
    /** nome da camada ativa (diz onde a imagem vai) */
    camada: string;
    como: ComoColocar;
    oncomo: (c: ComoColocar) => void;
    onmenu: (a: Imagem, x: number, y: number) => void;
    onadicionar: (a: Imagem, shift: boolean) => void;
    onsoltar: (a: Imagem, x: number, y: number, shift: boolean) => void;
    onfechar: () => void;
    largReal?: number;
    altReal?: number;
  } = $props();
</script>

<PainelFlutuante titulo="Artes" {pos} largura={320} {onfechar} bind:largReal bind:altReal>
  <p class="dica">Camada: <strong>{camada}</strong>. Clique numa imagem para colocá-la no centro ou arraste até o mapa. Shift = fundo.</p>
  <ColocarComo valor={como} onescolher={oncomo} />
  <GaleriaArtes {onadicionar} {onsoltar} {onmenu} rotulo="Galeria de artes (gaveta)" alto="380px" />
</PainelFlutuante>

<style>
  .dica { margin: 0; color: var(--muted); font-size: 11.5px; line-height: 1.45; }
</style>
