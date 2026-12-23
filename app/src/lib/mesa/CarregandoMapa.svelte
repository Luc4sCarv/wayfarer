<script lang="ts">
  // Tela de carregamento do mapa (jogador). Progresso real vindo da rede; sem progresso (ainda esperando a primeira parte) mostra "Preparando…".
  // O espaço da animação é o bloco `.anim` (snippet `animacao`): hoje é um spinner de CSS; a Lina troca pelo arquivo da designer.
  import type { Snippet } from 'svelte';
  import { onMount } from 'svelte';
  import { configMesa } from '../configMesa';
  import type { ProgressoImagem } from '../rede/estado';
  import { resumoCarregamento } from './carregamento';

  let { progresso = null, nome = '', animacao }: { progresso?: ProgressoImagem | null; nome?: string; animacao?: Snippet } = $props();
  let agora = $state(Date.now());
  onMount(() => {
    const t = setInterval(() => (agora = Date.now()), 500);
    return () => clearInterval(t);
  });
  const r = $derived(progresso ? resumoCarregamento(progresso, agora) : null);
  // "Animações" desligadas: o app.css já corta animation; a pausa da mesa (animarMapas) também congela o spinner
  const animar = $derived($configMesa.animarMapas);
</script>

<div class="carregando" role="status" aria-live="polite" data-testid="carregando-mapa">
  <div class="anim" class:parado={!animar} aria-hidden="true">
    {#if animacao}{@render animacao()}{:else}<span class="spinner"></span>{/if}
  </div>
  <p class="titulo">Carregando o mapa{nome ? `: ${nome}` : ''}</p>
  {#if r}
    <progress max="100" value={r.percentual} aria-label="Progresso do mapa"></progress>
    <p class="num">{r.texto}</p>
    {#if r.parada}<p class="aviso">A conexão parou de enviar dados. Aguardando o mestre ou a rede…</p>
    {:else if r.lenta}<p class="aviso">Conexão lenta ({r.taxaMBs.toFixed(1).replace('.', ',')} MB/s): este mapa é grande e pode demorar.</p>{/if}
  {:else}
    <p class="num">Preparando…</p>
  {/if}
</div>

<style>
  .carregando { position: absolute; inset: 0; z-index: 7; display: grid; place-content: center; justify-items: center; gap: 10px; padding: 24px; background: color-mix(in srgb, var(--fundo, #111) 88%, transparent); color: var(--texto); text-align: center; }
  .anim { width: 72px; height: 72px; display: grid; place-items: center; }
  .spinner { width: 40px; height: 40px; border: 4px solid var(--borda-forte, #555); border-top-color: var(--sage, #a9cdb0); border-radius: 50%; animation: gira 0.9s linear infinite; }
  .parado .spinner { animation-play-state: paused; }
  @keyframes gira { to { transform: rotate(360deg); } }
  .titulo { margin: 0; font-size: 15px; font-weight: 600; }
  progress { width: min(320px, 70vw); height: 10px; accent-color: var(--sage, #a9cdb0); }
  .num { margin: 0; font-size: 13px; color: var(--muted); font-variant-numeric: tabular-nums; }
  .aviso { margin: 0; max-width: 360px; font-size: 12.5px; color: var(--aviso, #e0b050); }
</style>
