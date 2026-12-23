<script lang="ts">
  import Cabecalho from '../blocos/Cabecalho.svelte';
  import ImagemPersonagem from '../blocos/ImagemPersonagem.svelte';
  import PontoCard from '../blocos/PontoCard.svelte';
</script>

<!-- imagem + cabeçalho + PV/PM (usado no modo Editar) -->
<header class="topo">
  <div class="topo-id">
    <div class="topo-img"><ImagemPersonagem /></div>
    <Cabecalho />
  </div>
  <div class="pontos">
    <PontoCard tipo="pv" />
    <PontoCard tipo="pm" />
  </div>
</header>
