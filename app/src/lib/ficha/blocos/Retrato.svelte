<script lang="ts">
  import X from 'lucide-svelte/icons/x';
  import { inicialDe } from '../../fichaUi';
  import { usarFicha } from '../contexto';
  import { arquivoDaBiblioteca, escolherImagem } from '../../seletorImagem';

  /** `grande`: versão do centro da ficha (widget de imagem). Clicar abre o seletor de arquivo. */
  let { grande = false }: { grande?: boolean } = $props();
  const c = usarFicha();
  const ficha = $derived(c.ficha);
  const url = $derived(c.retratoUrl);
  let falhou = $state(false);
  $effect(() => {
    void url;
    falhou = false;
  });
  const mostrarImg = $derived(!!url && !falhou);
  async function escolher() {
    const caminho = await escolherImagem({ titulo: 'Imagem do personagem', recorte: 'quadrado' });
    if (caminho) await c.enviarRetrato(await arquivoDaBiblioteca(caminho));
  }
</script>

<div class="retrato" class:grande class:com-img={mostrarImg}>
  <button type="button" class="retrato-bt" disabled={!c.retratoPode} title={c.retratoPode ? 'Trocar a imagem do personagem' : 'Imagem do personagem: disponível só no aplicativo'} aria-label="Imagem do personagem (clique para trocar)" onclick={escolher}>
    {#if mostrarImg}
      <img src={url} alt="" draggable="false" onerror={() => (falhou = true)} />
    {:else}
      <span class="ini" aria-hidden="true">{inicialDe(ficha.nome)}</span>
      <span class="ini-dica">{c.retratoPode ? 'Clique para enviar uma imagem' : 'Envio de imagem: só no aplicativo'}</span>
    {/if}
  </button>
  {#if ficha.retrato && c.retratoPode}
    <button type="button" class="retrato-x" title="Remover a imagem" aria-label="Remover a imagem do personagem" onclick={() => void c.removerRetrato()}><X size={12} /></button>
  {/if}
  {#if c.retratoErro}<small class="retrato-erro" role="alert">{c.retratoErro}</small>{/if}
</div>
