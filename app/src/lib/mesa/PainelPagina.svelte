<script lang="ts">
  import { Image as ImagemIcone, Bookmark } from 'lucide-svelte';
  import PainelFlutuante from './PainelFlutuante.svelte';
  import { MAX_NOME, type Pagina } from './paginas';
  import { TIPOS_GRADE, UNIDADES } from './geometria';
  import type { Posicao } from './mapa';

  let { pos, pagina, jogadoresAqui, temFundoCarregado, onnome, onremoverfundo, onmoverjogadores, onminiatura, onfechar, largReal = $bindable(0), altReal = $bindable(0) }: {
    pos: Posicao;
    pagina: Pagina;
    jogadoresAqui: boolean;
    temFundoCarregado: boolean;
    onnome: (n: string) => void;
    onremoverfundo: () => void;
    onmoverjogadores: () => void;
    onminiatura: () => void;
    onfechar: () => void;
    largReal?: number;
    altReal?: number;
  } = $props();

  let nome = $state('');
  $effect(() => {
    nome = pagina.nome;
  });
  const confirmar = () => {
    if (nome.trim() && nome.trim() !== pagina.nome) onnome(nome);
    else nome = pagina.nome;
  };
  const tipoGrade = $derived(TIPOS_GRADE.find((t) => t.id === pagina.grade.tipo)?.nome ?? '');
  const unidade = $derived(UNIDADES.find((u) => u.id === pagina.escala.unidade)?.sigla ?? '');
</script>

<PainelFlutuante titulo="Configurações da página" {pos} largura={320} {onfechar} bind:largReal bind:altReal>
<div class="pm">
  <div class="sec">
    <label class="rot" for="nome-pagina">Nome da página</label>
    <input id="nome-pagina" type="text" maxlength={MAX_NOME} bind:value={nome} onblur={confirmar} onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
  </div>
  <div class="sec">
    <span class="rot">Miniatura</span>
    <div class="mini">
      {#if pagina.miniatura}<img src={pagina.miniatura} alt="Miniatura da página" />{:else}<span class="sem"><ImagemIcone size={22} /></span>{/if}
      <div class="col">
        <button class="botao" disabled={!temFundoCarregado} onclick={onminiatura}>Atualizar a partir do mapa</button>
        <span class="sub">Gerada da imagem de fundo ao enviar. Aparece no menu de páginas.</span>
      </div>
    </div>
  </div>
  <div class="sec">
    <span class="rot">Jogadores</span>
    {#if jogadoresAqui}
      <span class="aqui"><Bookmark size={14} /> Os jogadores estão nesta página.</span>
    {:else}
      <button class="botao" onclick={onmoverjogadores}>Levar os jogadores para esta página</button>
    {/if}
  </div>
  <div class="sec">
    <span class="rot">Resumo (por página)</span>
    <span class="sub">Grade {tipoGrade}, {pagina.colunas} × {pagina.linhas} células de {pagina.celulaPx} px. Escala: 1 célula = {String(pagina.escala.valor).replace('.', ',')} {unidade}. Fundo, grade, escala e camadas valem só para esta página.</span>
    <button class="botao perigo" disabled={!pagina.fundo} onclick={onremoverfundo}>Remover imagem de fundo</button>
  </div>
</div>
</PainelFlutuante>

<style>
  .mini { display: flex; gap: 10px; align-items: flex-start; }
  .mini img, .sem { width: 96px; height: 60px; object-fit: cover; flex: none; border: 1px solid var(--borda-forte); border-radius: var(--raio-p); }
  .sem { display: grid; place-items: center; background: var(--superf-2); color: var(--muted); }
  .col { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  .aqui { display: flex; align-items: center; gap: 6px; font-size: 12.5px; color: var(--aviso); }
</style>
