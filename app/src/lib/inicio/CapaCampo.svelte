<script lang="ts">
  import { Images, Trash2 } from 'lucide-svelte';
  import { escolherImagem } from '../seletorImagem';
  import type { EscolhaCapa } from '../capa';

  let { arte, urlArte, escolha = $bindable({ tipo: 'manter' }) }: {
    arte?: string;
    urlArte: (rel: string) => string;
    escolha?: EscolhaCapa;
  } = $props();


  const preview = $derived.by(() => {
    if (escolha.tipo === 'biblioteca') return urlArte(escolha.caminho);
    if (escolha.tipo === 'remover') return '';
    return arte ? urlArte(arte) : '';
  });
  const temCapa = $derived(escolha.tipo === 'biblioteca' || (escolha.tipo === 'manter' && !!arte));

  async function escolher() {
    const c = await escolherImagem({ titulo: 'Imagem de capa', recorte: 'deitado', atual: escolha.tipo === 'biblioteca' ? escolha.caminho : arte });
    if (c) escolha = { tipo: 'biblioteca', caminho: c };
  }
  function remover() {
    escolha = { tipo: 'remover' };
  }
</script>

<div class="campo">
  <span class="rot">Imagem de capa</span>
  <div class="prev" style={preview ? `background-image:url("${preview}")` : ''}>
    {#if !preview}<span>Sem imagem</span>{/if}
  </div>
  <div class="botoes">
    <button type="button" onclick={escolher}><Images size={14} /> {temCapa ? 'Trocar imagem' : 'Escolher imagem'}</button>
    <button type="button" class="perigo" disabled={!temCapa} onclick={remover}><Trash2 size={14} /> Remover</button>
  </div>
</div>

<style>
  .campo { display: flex; flex-direction: column; gap: 6px; font-size: 12px; color: var(--muted); }
  .prev { height: 110px; border-radius: var(--raio); border: 1px solid var(--borda); background: var(--campo) center / cover no-repeat; display: grid; place-items: center; font-size: 12px; }
  .botoes { display: flex; flex-wrap: wrap; gap: 6px; }
  .botoes button { display: inline-flex; align-items: center; gap: 6px; padding: 7px 10px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); color: var(--texto); font-size: 12px; cursor: pointer; }
  .botoes button:hover:not(:disabled) { background: var(--hover); }
  .botoes button:disabled { opacity: 0.4; cursor: default; }
  .botoes .perigo { color: var(--erro); }
</style>
