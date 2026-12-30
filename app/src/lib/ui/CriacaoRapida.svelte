<script lang="ts">
  // "Criar rápido" no modelo da ameaça: nome, nível, papel e tamanho. O que ficar em branco é sorteado.
  import { onMount } from 'svelte';
  import { X } from 'lucide-svelte';
  import { catalogo } from '../conteudo';
  import { PAPEIS_PERSONAGEM, tamanhosDasRacas, type PapelPersonagem, type PedidoRapido } from '../regras/criacaoRapida';

  let { oncriar, oncancelar }: { oncriar: (p: PedidoRapido) => void; oncancelar: () => void } = $props();
  let nome = $state('');
  let nivel = $state(1);
  let papel = $state<PapelPersonagem | ''>('');
  let tamanho = $state('');
  let complicacoes = $state(false);
  const podeComplicar = $derived(Object.values(catalogo.complicacoes ?? {}).some((c) => !c.faltando));
  let campo = $state<HTMLInputElement>();
  const tamanhos = tamanhosDasRacas(catalogo);
  const combinam = $derived(papel ? PAPEIS_PERSONAGEM[papel].classes.map((c) => catalogo.classes[c]?.nome ?? c).join(', ') : '');
  onMount(() => campo?.focus());

  function portal(no: HTMLElement) {
    document.body.appendChild(no);
    return { destroy: () => no.remove() };
  }
  function criar(e: Event) {
    e.preventDefault();
    oncriar({ nome, nivel: nivel || undefined, papel, tamanho, ...(podeComplicar && complicacoes ? { complicacoes } : {}) });
  }
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && oncancelar()} />

<div class="fundo" use:portal role="presentation" onmousedown={(e) => e.target === e.currentTarget && oncancelar()}>
  <div class="caixa" role="dialog" aria-modal="true" aria-label="Criar personagem rápido">
    <button type="button" class="x" aria-label="Fechar" onclick={oncancelar}><X size={16} /></button>
    <h2>Criar rápido</h2>
    <p class="mut">O app monta um personagem completo pelas regras do livro. O que ficar em branco é sorteado, e depois dá para editar tudo.</p>
    <form onsubmit={criar}>
      <label>Nome <input bind:this={campo} type="text" maxlength="60" bind:value={nome} placeholder="em branco: sorteado" /></label>
      <label>Nível
        <select bind:value={nivel} data-testid="nivel-rapido">
          <option value={0}>Aleatório</option>
          {#each Array.from({ length: 20 }, (_, i) => i + 1) as n (n)}<option value={n}>{n}º</option>{/each}
        </select>
      </label>
      <label>Papel
        <select bind:value={papel} aria-label="Papel">
          <option value="">Aleatório</option>
          {#each Object.entries(PAPEIS_PERSONAGEM) as [id, p] (id)}<option value={id}>{p.nome}</option>{/each}
        </select>
        <small class="mut">{papel ? `${PAPEIS_PERSONAGEM[papel].resumo} Classe sorteada entre: ${combinam}.` : 'Qualquer classe.'}</small>
      </label>
      <label>Tamanho
        <select bind:value={tamanho} aria-label="Tamanho">
          <option value="">Aleatório</option>
          {#each tamanhos as t (t.id)}<option value={t.id}>{t.nome}</option>{/each}
        </select>
        <small class="mut">Sorteia só raças do tamanho escolhido.</small>
      </label>
      {#if podeComplicar}<label class="complicacoes"><input type="checkbox" bind:checked={complicacoes} /> Sortear complicação e poder extra, se disponíveis</label>{/if}
      <div class="acoes">
        <button type="button" onclick={oncancelar}>Cancelar</button>
        <button type="submit" class="pri">Criar</button>
      </div>
    </form>
  </div>
</div>

<style>
  .fundo { position: fixed; inset: 0; z-index: 210; display: grid; place-items: center; background: rgba(0, 0, 0, 0.6); }
  .caixa { position: relative; width: 440px; max-width: 94vw; max-height: 92vh; overflow: auto; box-sizing: border-box; padding: 24px; background: var(--painel); color: var(--texto); border: 1px solid var(--borda); border-radius: var(--raio-g); box-shadow: var(--elev-3); font: 13.5px/1.5 var(--sans, system-ui, sans-serif); }
  .x { position: absolute; top: 12px; right: 12px; display: grid; place-items: center; width: 30px; height: 30px; padding: 0; border: 0; background: none; color: var(--muted); }
  h2 { margin: 0 0 4px; font-family: var(--serif); font-weight: 400; font-size: 25px; }
  .mut { color: var(--muted); font-weight: 400; }
  p { margin: 0 0 14px; }
  form { display: flex; flex-direction: column; gap: 10px; }
  label { display: flex; flex-direction: column; gap: 3px; font-weight: 600; }
  input, select { width: 100%; box-sizing: border-box; padding: 7px 10px; background: var(--campo); color: var(--texto); border: 1px solid var(--borda); border-radius: var(--raio-p); font: inherit; font-weight: 400; }
  label.complicacoes { flex-direction: row; align-items: center; }
  .complicacoes input { width: auto; }
  .acoes { display: flex; justify-content: flex-end; gap: 8px; margin-top: 6px; }
  button { padding: 9px 16px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--menu); color: var(--texto); font: inherit; font-weight: 600; cursor: pointer; }
  .pri { background: var(--sage); border-color: var(--sage); color: var(--sobre-sage); }
</style>
