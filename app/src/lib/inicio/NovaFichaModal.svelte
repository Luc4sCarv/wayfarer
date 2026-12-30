<script lang="ts">
  import { fade, scale } from 'svelte/transition';
  import { dur } from '../anim';
  import { X, Wand2, SlidersHorizontal, Dices, FileUp } from 'lucide-svelte';
  import { carregarRascunho } from '../assistente';
  import EscolherSistema from './EscolherSistema.svelte';
  import { SISTEMA_ATIVO } from '../sistemaAtivo';
  let { onavancada, onguiada, onfechar, onroll20 }: { onroll20: () => void; onavancada: (sistema: string) => void; onguiada: (modo: 'novo' | 'continuar' | 'aleatoria', sistema: string) => void; onfechar: () => void } = $props();
  let sistema = $state(SISTEMA_ATIVO.nome);
  const rascunho = carregarRascunho();
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && onfechar()} />

<div class="fundo" transition:fade|global={{ duration: dur(160) }} role="presentation" onmousedown={(e) => e.target === e.currentTarget && onfechar()}>
  <div class="modal" transition:scale|global={{ duration: dur(180), start: 0.96 }} role="dialog" aria-modal="true" aria-label="Nova ficha">
    <button class="x" aria-label="Fechar" onclick={onfechar}><X size={16} /></button>
    <h2>Nova ficha</h2>
    <EscolherSistema bind:valor={sistema} />
    <p class="sub">Como você quer criar o personagem?</p>
    <div class="opcoes">
      <div class="op">
        <span class="selo">Recomendado</span>
        <Wand2 size={22} />
        <h3>Criação guiada</h3>
        <p>Para quem está começando ou quer escolher tudo com ajuda: uns 10 a 15 minutos, um passo por tela. Em qualquer nível. O "Criar rápido" pede só nome, nível, papel e tamanho, e sorteia o resto.</p>
        {#if rascunho}
          <button class="pri" onclick={() => onguiada('continuar', sistema)}>Continuar rascunho</button>
          <button onclick={() => onguiada('novo', sistema)}>Começar do zero</button>
        {:else}
          <button class="pri" onclick={() => onguiada('novo', sistema)}>Começar</button>
        {/if}
        <button onclick={() => onguiada('aleatoria', sistema)}><Dices size={14} /> Criar rápido</button>
      </div>
      <div class="op">
        <SlidersHorizontal size={22} />
        <h3>Ficha em branco</h3>
        <p>Para quem já conhece as regras ou está copiando uma ficha pronta: abre vazia e você preenche cada campo.</p>
        <button onclick={() => onavancada(sistema)}>Criar ficha em branco</button>
      </div>
    </div>
    <button class="r20-abrir" onclick={onroll20}><FileUp size={15} /> Importar ficha do Roll20 (HTML salvo)</button>
  </div>
</div>

<style>
  .fundo { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.6); display: grid; place-items: center; z-index: 20; }
  .modal { position: relative; width: 600px; max-width: 94vw; max-height: 94vh; box-sizing: border-box; overflow-y: auto; background: var(--painel); border: 1px solid var(--borda); border-radius: var(--raio-g); padding: 26px; box-shadow: var(--elev-3); }
  .x { position: absolute; top: 12px; right: 12px; display: grid; place-items: center; width: 30px; height: 30px; border: 0; border-radius: var(--raio-p); background: none; color: var(--muted); cursor: pointer; }
  .x:hover { background: var(--hover); color: var(--texto); }
  h2 { font-family: var(--serif); font-weight: 400; font-size: 26px; margin: 0 0 14px; }
  .sub { color: var(--muted); margin: 18px 0 12px; }
  .opcoes { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  .op { position: relative; display: flex; flex-direction: column; gap: 8px; padding: 18px; border: 1px solid var(--borda); border-radius: var(--raio-m); background: var(--painel-2); }
  .op h3 { font-family: var(--serif); font-weight: 400; font-size: 19px; margin: 4px 0 0; }
  .op p { color: var(--muted); font-size: 12.5px; line-height: 1.5; margin: 0 0 8px; flex: 1; }
  .selo { align-self: flex-start; background: var(--sage-escuro); color: var(--sage); border-radius: var(--raio-p); padding: 2px 8px; font-size: 10.5px; font-weight: 600; }
  button { padding: 9px 14px; border-radius: var(--raio); font-size: 12.5px; font-weight: 600; border: 1px solid var(--borda); background: var(--menu); color: var(--muted); }
  button { cursor: pointer; }
  .r20-abrir { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; margin-top: 14px; }
  .r20-abrir:hover { background: var(--hover); color: var(--texto); }
  .pri { background: var(--sage); border-color: var(--sage); color: var(--sobre-sage); cursor: pointer; }
</style>
