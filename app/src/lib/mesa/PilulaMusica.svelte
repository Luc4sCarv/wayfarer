<script lang="ts">
  // Pílula do que está tocando (canto inferior esquerdo da mesa). Só existe enquanto há música (quem a monta decide).
  // Fechada: ícone + nome. Com o mouse (ou o foco) em cima, cresce para cima e mostra tocar/pausar, próxima e o volume.
  // O mestre controla a música da mesa; o jogador só ajusta o próprio volume. Clicar no nome abre a aba Playlist.
  import { Music, Pause, Play, SkipForward, Volume2 } from 'lucide-svelte';
  import type { EstadoAudio } from '../rede/protocolo';
  import type { Situacao } from './TocadorAudio.svelte';

  let { audio, situacao, erro, ehMestre, volumeLocal = $bindable(), capa = '', onalternar, onproxima, onabrir, onativar, estreita = false }: {
    audio: EstadoAudio;
    situacao: Situacao;
    erro: string;
    ehMestre: boolean;
    volumeLocal: number;
    /** URL da capa (da playlist ou miniatura do vídeo); vazio = ícone */
    capa?: string;
    /** mestre: pausa ou retoma */
    onalternar: () => void;
    onproxima: () => void;
    onabrir: () => void;
    onativar: () => void;
    /** mesa estreita: a barra de zoom chegaria até a pílula, que sobe para o espaço acima dela */
    estreita?: boolean;
  } = $props();
  let capaFalhou = $state('');
  const mostrarCapa = $derived(!!capa && capaFalhou !== capa);
</script>

<div class="pilula-musica flutua" role="group" aria-label="Música tocando" class:pausada={!audio.tocando} class:estreita>
  <div class="expandido">
    {#if ehMestre}
      <button class="ic" title={audio.tocando ? 'Pausar' : 'Tocar'} aria-label={audio.tocando ? 'Pausar a música' : 'Retomar a música'} onclick={onalternar}>{#if audio.tocando}<Pause size={15} />{:else}<Play size={15} />{/if}</button>
      <button class="ic" title="Próxima faixa" aria-label="Próxima faixa" onclick={onproxima}><SkipForward size={15} /></button>
    {/if}
    {#if situacao === 'bloqueado' && audio.tocando}
      <button class="ativar" onclick={onativar}>Ativar o som</button>
    {/if}
    <Volume2 size={14} />
    <input type="range" min="0" max="100" bind:value={volumeLocal} aria-label="Seu volume da música" title="Seu volume" />
  </div>
  <div class="linha">
    <span class="capa" class:viva={audio.tocando && situacao !== 'erro'}>
      {#if mostrarCapa}<img src={capa} alt="" draggable="false" onerror={() => (capaFalhou = capa)} />{:else}<Music size={14} />{/if}
    </span>
    <button class="nome" title={`${audio.faixa.nome || 'Música'}${audio.tocando ? '' : ' (pausada)'}: abrir a Playlist`} aria-label="Abrir a Playlist: {audio.faixa.nome || 'Música'}" onclick={onabrir}>{audio.faixa.nome || 'Música'}</button>
    {#if audio.tocando && !erro}<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>{/if}
    {#if erro}<span class="erro" role="alert" title={erro}>!</span>{/if}
  </div>
</div>

<style>
  .pilula-musica { position: absolute; z-index: 2; left: 12px; bottom: 14px; box-sizing: border-box; width: 168px; display: flex; flex-direction: column; overflow: hidden; background: color-mix(in srgb, var(--painel) 95%, transparent); border: 1px solid var(--borda); border-radius: 18px; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4); color: var(--texto-2); font-size: 12px; cursor: default; }
  .pilula-musica.pausada { color: var(--muted); }
  .linha { display: flex; align-items: center; gap: 6px; height: 34px; padding: 0 12px 0 5px; flex: none; }
  .nome { flex: 1; min-width: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
  .nome:hover { color: var(--texto-forte); text-decoration: underline; }
  /* o bloco de controles ocupa 0 de altura até o mouse chegar; o crescimento é curto e some com "Animações" desligadas */
  .expandido { display: flex; align-items: center; gap: 4px; max-height: 0; opacity: 0; padding: 0 10px; transition: max-height 0.16s ease, opacity 0.16s ease, padding 0.16s ease; }
  .pilula-musica:hover .expandido, .pilula-musica:focus-within .expandido { max-height: 40px; opacity: 1; padding: 6px 10px 0; }
  .ic { display: grid; place-items: center; width: 26px; height: 26px; padding: 0; border: 0; border-radius: var(--raio-p); background: none; color: var(--texto-2); cursor: pointer; flex: none; }
  .ic:hover { background: var(--hover); color: var(--texto-forte); }
  input[type='range'] { flex: 1; min-width: 0; width: 50px; accent-color: var(--sage); }
  .ativar { padding: 2px 6px; border: 1px solid var(--aviso); border-radius: var(--raio-p); background: none; color: var(--aviso); font-size: 11px; cursor: pointer; }
  .erro { color: var(--erro); font-weight: 700; }
  .pilula-musica.estreita { bottom: 66px; }
  .capa { flex: none; display: grid; place-items: center; width: 24px; height: 24px; overflow: hidden; border-radius: 50%; background: var(--campo); border: 1px solid var(--borda); }
  .capa img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .capa.viva { border-color: var(--sage); animation: pil-pulso 2.4s ease-in-out infinite; }
  @keyframes pil-pulso { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.08); } }
  .eq { flex: none; display: inline-flex; align-items: flex-end; gap: 2px; height: 12px; }
  .eq i { display: block; width: 3px; height: 100%; border-radius: 1px; background: var(--sage); transform-origin: bottom; animation: pil-eq 0.9s ease-in-out infinite; }
  .eq i:nth-child(2) { animation-delay: -0.3s; animation-duration: 0.7s; }
  .eq i:nth-child(3) { animation-delay: -0.6s; animation-duration: 1.1s; }
  @keyframes pil-eq { 0%, 100% { transform: scaleY(0.25); } 50% { transform: scaleY(1); } }
</style>
