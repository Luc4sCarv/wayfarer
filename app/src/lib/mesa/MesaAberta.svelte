<script lang="ts">
  // Jogador, no alto da aba Ficha: diz que a mesa está aberta, mostra o código e quem está nela. Recolhe no título.
  import type { Snippet } from 'svelte';
  import { Check, ChevronDown, Copy } from 'lucide-svelte';
  import { inicialDe } from '../fichaUi';
  import { copiarTexto } from '../copiar';
  import { estaRecolhido, guardarRecolhido } from './recolhidos';
  import type { JogadorOnline } from '../rede/protocolo';

  let { conectado, codigo, mestre, nomeMestre, jogadores, children }: {
    conectado: boolean;
    /** o código usado para entrar ('' = não se sabe) */
    codigo: string;
    mestre: JogadorOnline | null;
    nomeMestre: string;
    jogadores: number;
    children: Snippet;
  } = $props();
  let recolhido = $state(estaRecolhido('mesa-jogador'));
  let copiado = $state(false);
  const naMesa = $derived(jogadores + (mestre ? 1 : 0));
  function alternar() {
    recolhido = !recolhido;
    guardarRecolhido('mesa-jogador', recolhido);
  }
  async function copiar() {
    await copiarTexto(codigo);
    copiado = true;
    setTimeout(() => (copiado = false), 1500);
  }
  const foto = $derived(mestre?.avatar || mestre?.retrato || '');
  const nome = $derived(mestre?.nome || nomeMestre || 'Mestre');
</script>

<button type="button" class="topo" aria-expanded={!recolhido} aria-controls="mesa-aberta-corpo" onclick={alternar}>
  <span class="ponto" class:fora={!conectado}></span>
  <span class="tit">{conectado ? 'Mesa aberta' : 'Sem conexão com a mesa'}</span>
  <span class="cont">{naMesa} na mesa</span>
  <span class="seta" class:recolhido><ChevronDown size={15} /></span>
</button>
{#if !recolhido}
  <div id="mesa-aberta-corpo">
    {#if codigo}
      <div class="cod">
        <span class="rot">Código</span>
        <code aria-label="Código da mesa">{codigo}</code>
        <button type="button" class="copiar" onclick={copiar}>{#if copiado}<Check size={13} /> Copiado{:else}<Copy size={13} /> Copiar{/if}</button>
      </div>
    {/if}
    {#if mestre || nomeMestre}
      <div class="mestre" class:ausente={!mestre} aria-label="Mestre da mesa">
        <div class="avatar">{#if foto}<img src={foto} alt="" />{:else}{inicialDe(nome)}{/if}</div>
        <div class="quem"><strong title={nome}>{nome}</strong><span>Mestre{mestre ? '' : ' (fora da mesa)'}</span></div>
      </div>
    {/if}
    {@render children()}
  </div>
{/if}

<style>
  .topo { display: flex; align-items: center; gap: 8px; width: 100%; box-sizing: border-box; padding: 10px 12px; border: 0; background: var(--superf); color: var(--texto); font: inherit; text-align: left; cursor: pointer; }
  .topo:hover { background: var(--hover); }
  .tit { font-family: var(--serif); font-size: 16px; }
  .ponto { flex: none; width: 9px; height: 9px; border-radius: var(--raio-circ); background: var(--sage); }
  .ponto.fora { background: var(--aviso); }
  .cont { margin-left: auto; font-size: 11.5px; color: var(--muted); }
  .seta { display: inline-flex; color: var(--muted); transition: transform 0.15s ease; }
  .seta.recolhido { transform: rotate(-90deg); }
  .cod { display: flex; align-items: center; gap: 8px; padding: 8px 12px 0; }
  .rot { font-size: 11.5px; color: var(--muted); }
  code { font-family: var(--mono, 'JetBrains Mono', monospace); font-size: 17px; letter-spacing: 0.14em; color: var(--sage); user-select: all; }
  .copiar { margin-left: auto; display: inline-flex; align-items: center; gap: 5px; padding: 4px 8px; border: 1px solid var(--borda); border-radius: var(--raio-p); background: none; color: var(--texto-2); font: inherit; font-size: 11.5px; cursor: pointer; }
  .copiar:hover { background: var(--hover); color: var(--texto-forte); }
  .mestre { display: flex; align-items: center; gap: 10px; margin: 8px 12px 0; padding: 4px 6px; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--painel); }
  .mestre.ausente { opacity: 0.7; }
  .avatar { flex: none; display: grid; place-items: center; width: 32px; height: 32px; overflow: hidden; border: 1px solid var(--borda); border-radius: var(--raio); background: var(--campo); font-family: var(--serif); font-size: 15px; }
  .avatar img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 10%; }
  .quem { display: flex; flex-direction: column; min-width: 0; }
  .quem strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: var(--serif); font-weight: 400; font-size: 15px; }
  .quem span { font-size: 11.5px; color: var(--muted); }
</style>
