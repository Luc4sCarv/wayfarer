<script lang="ts">
  import { ImagePlus, X } from 'lucide-svelte';
  import PerfilAvatar from './PerfilAvatar.svelte';
  import { escolherImagem } from '../seletorImagem';

  let { nome, avatar = '', urlArte, onnome, onavatar, foco = false }: {
    nome: string;
    avatar?: string;
    urlArte: (rel: string) => string;
    onnome: (n: string) => void;
    onavatar: (caminho: string) => void;
    foco?: boolean;
  } = $props();
  async function escolher() {
    const c = await escolherImagem({ titulo: 'Foto do perfil', recorte: 'quadrado', atual: avatar || undefined });
    if (c) onavatar(c);
  }
  let el: HTMLInputElement | undefined = $state();
  $effect(() => {
    if (foco) el?.focus();
  });
</script>

<div class="perfil">
  <PerfilAvatar {nome} {avatar} {urlArte} tamanho={64} />
  <div class="campos">
    <label>
      Seu nome
      <input bind:this={el} value={nome} oninput={(e) => onnome(e.currentTarget.value)} maxlength="40" placeholder="Como quer ser chamado" autocomplete="off" aria-required="true" />
    </label>
    <div class="acoes">
      <button type="button" class="sec" onclick={escolher}><ImagePlus size={14} /> {avatar ? 'Trocar imagem' : 'Escolher imagem'}</button>
      {#if avatar}<button type="button" class="sec" onclick={() => onavatar('')}><X size={14} /> Usar iniciais</button>{/if}
    </div>
  </div>
</div>

<style>
  .perfil { display: flex; gap: 16px; align-items: center; }
  .campos { display: flex; flex-direction: column; gap: 10px; flex: 1; min-width: 0; }
  label { display: flex; flex-direction: column; gap: 8px; font-size: 13px; color: var(--muted); max-width: 420px; }
  input { padding: 10px 12px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--campo); color: var(--texto); font: inherit; }
  input:focus { outline: 1px solid var(--sage); }
  .acoes { display: flex; gap: 8px; flex-wrap: wrap; }
  .sec { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--superf); color: var(--texto); font-size: 12.5px; cursor: pointer; }
  .sec:hover { background: var(--hover); }
</style>
