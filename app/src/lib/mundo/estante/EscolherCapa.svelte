<script lang="ts">
  // Como o livro do mundo fica por fora: cor, símbolo, ou uma imagem da Galeria (com recorte). Usado ao criar e em "Capa do livro".
  import { Crop, ImagePlus, X } from 'lucide-svelte';
  import type { Snippet } from 'svelte';
  import { urlBiblioteca } from '../../arquivos';
  import { recortarImagem } from '../../recorte/recorte';
  import { escolherImagem } from '../../seletorImagem';
  import type { LivroDoMundo } from '../modelo';
  import CapaDeLivro from './CapaDeLivro.svelte';
  import { CORES_DE_CAPA, EMBLEMAS } from './capas';

  let { nome, livro = $bindable(), capa = $bindable(), children }: { nome: string; livro: LivroDoMundo; capa: string; children?: Snippet } = $props();
  async function imagem() {
    const c = await escolherImagem({ titulo: 'Capa do mundo', recorte: 'retrato', atual: capa });
    if (c) capa = c;
  }
  async function recortar() {
    const c = await recortarImagem(capa);
    if (c) capa = c;
  }
</script>

<div class="escolha">
  <div class="mostra" data-livro-novo><CapaDeLivro nome={nome.trim() || 'Sem nome'} {livro} {capa} /></div>
  <div class="campos">
    {@render children?.()}
    <fieldset>
      <legend>Cor da capa</legend>
      <div class="cores">{#each CORES_DE_CAPA as c, i (c.nome)}<button type="button" class="cor" style:background={c.couro} title={c.nome} aria-label={`Capa ${c.nome}`} aria-pressed={livro.cor === i} onclick={() => (livro = { ...livro, cor: i })}></button>{/each}</div>
    </fieldset>
    {#if !capa}
      <label class="campo">Símbolo
        <select aria-label="Símbolo da capa" value={livro.emblema} onchange={(e) => (livro = { ...livro, emblema: e.currentTarget.value })}>{#each EMBLEMAS as [id, r] (id)}<option value={id}>{r}</option>{/each}</select>
      </label>
    {/if}
    <div class="capa-nova">
      <button type="button" class="mu-b" onclick={imagem}><ImagePlus size={14} /> {capa ? 'Trocar a imagem' : 'Usar uma imagem'}</button>
      {#if capa && urlBiblioteca(capa)}
        <img src={urlBiblioteca(capa)} alt="Capa escolhida" />
        <button type="button" class="mu-b ico" aria-label="Recortar a imagem da capa" title="Recortar" onclick={recortar}><Crop size={14} /></button>
        <button type="button" class="mu-b ico" aria-label="Tirar a imagem da capa" title="Tirar a imagem" onclick={() => (capa = '')}><X size={14} /></button>
      {/if}
    </div>
  </div>
</div>

<style>
  .escolha { display: grid; grid-template-columns: 170px minmax(0, 1fr); gap: 20px; align-items: start; }
  .mostra { aspect-ratio: 2 / 3; box-shadow: var(--elev-2); border-radius: 2px 5px 5px 2px; }
  .campos { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
  fieldset { margin: 0; padding: 0; border: 0; }
  legend, .campo { padding: 0; font-size: 12px; color: var(--muted); }
  .campo { display: flex; flex-direction: column; gap: 4px; }
  .cores { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
  .cor { width: 28px; height: 28px; padding: 0; border: 1px solid var(--borda-forte); border-radius: var(--raio-circ); cursor: pointer; }
  .cor[aria-pressed='true'] { outline: 2px solid var(--sage); outline-offset: 2px; }
  .cor:focus-visible { outline: 2px solid var(--texto); outline-offset: 2px; }
  .capa-nova { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .capa-nova img { width: 34px; height: 34px; object-fit: cover; border-radius: var(--raio-p); }
  @media (max-width: 560px) { .escolha { grid-template-columns: minmax(0, 1fr); } .mostra { width: 130px; } }
</style>
