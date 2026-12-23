<script lang="ts">
  // Toca o que a playlist do mestre manda (YouTube), igual em todos os computadores: o mestre e os jogadores usam este mesmo
  // componente. Recebe o estado (faixa, tocando, posição, volume) e faz o player do YouTube segui-lo. Sem tela própria:
  // o player fica escondido fora da janela e a interface (pílula de música, aba Playlist) mostra o resto.
  import { onDestroy } from 'svelte';
  import type { EstadoAudio } from '../rede/protocolo';
  import { posicaoEsperada, precisaCorrigir, volumeFinal } from './playlist';
  import { criarPlayer, ESTADO_YT, type PlayerYT } from './youtube';

  export type Situacao = 'vazio' | 'carregando' | 'tocando' | 'pausado' | 'bloqueado' | 'erro' | 'fim';

  let { estado, recebidoEm, volumeLocal, situacao = $bindable('vazio'), erro = $bindable(''), onfim, onerro }: {
    estado: EstadoAudio | null;
    /** Date.now() de quando `estado` chegou (a posição anda a partir daí) */
    recebidoEm: number;
    /** volume deste computador, 0 a 100 */
    volumeLocal: number;
    situacao?: Situacao;
    erro?: string;
    /** a faixa terminou neste computador (só o mestre age sobre isso) */
    onfim?: () => void;
    /** o YouTube recusou o vídeo (código do player) */
    onerro?: (codigo: number) => void;
  } = $props();

  let host: HTMLDivElement | undefined = $state();
  let player: PlayerYT | null = null;
  let criando: Promise<PlayerYT | null> | null = null;
  let videoAtual = '';
  let quer: 'tocar' | 'pausar' = 'pausar';
  let vivo = true;
  let temporizadorBloqueio: ReturnType<typeof setTimeout> | undefined;
  let ultimoVol = -1;

  function garantirPlayer(): Promise<PlayerYT | null> {
    if (player) return Promise.resolve(player);
    if (!host) return Promise.resolve(null);
    criando ??= criarPlayer(host, {
      onEstado: aoEstado,
      onErro: (c) => {
        situacao = 'erro';
        onerro?.(c);
      },
      onBloqueado: () => {
        if (quer === 'tocar') situacao = 'bloqueado';
      },
    })
      .then((p) => {
        if (!vivo) {
          p.destroy();
          return null;
        }
        player = p;
        return p;
      })
      .catch((e: unknown) => {
        criando = null;
        erro = e instanceof Error ? e.message : 'Falha no player do YouTube.';
        situacao = 'erro';
        return null;
      });
    return criando;
  }

  function aoEstado(s: number) {
    clearTimeout(temporizadorBloqueio);
    if (s === ESTADO_YT.tocando) situacao = 'tocando';
    else if (s === ESTADO_YT.pausado) situacao = 'pausado';
    else if (s === ESTADO_YT.carregando) situacao = 'carregando';
    else if (s === ESTADO_YT.fim) {
      situacao = 'fim';
      onfim?.();
    } else if (s === ESTADO_YT.na_fila) situacao = 'pausado';
    // pediu para tocar e nada começou: o navegador bloqueou o som (precisa de um clique do usuário)
    if (quer === 'tocar' && s !== ESTADO_YT.tocando && s !== ESTADO_YT.fim) {
      temporizadorBloqueio = setTimeout(() => {
        if (quer === 'tocar' && player && player.getPlayerState() !== ESTADO_YT.tocando && player.getPlayerState() !== ESTADO_YT.carregando) situacao = 'bloqueado';
      }, 2500);
    }
  }

  let geracao = 0;
  async function aplicar(e: EstadoAudio | null, desde: number, vLocal: number) {
    const minha = ++geracao;
    if (!e) {
      quer = 'pausar';
      videoAtual = '';
      situacao = 'vazio';
      erro = '';
      player?.pauseVideo();
      return;
    }
    const p = await garantirPlayer();
    if (!p || minha !== geracao || !vivo) return;
    quer = e.tocando ? 'tocar' : 'pausar';
    const esperada = posicaoEsperada(e, desde, Date.now());
    const vol = volumeFinal(e.volume, vLocal);
    if (vol !== ultimoVol) {
      p.setVolume(vol);
      ultimoVol = vol;
    }
    if (e.faixa.video !== videoAtual) {
      videoAtual = e.faixa.video;
      erro = '';
      situacao = 'carregando';
      if (e.tocando) p.loadVideoById({ videoId: e.faixa.video, startSeconds: esperada });
      else p.cueVideoById({ videoId: e.faixa.video, startSeconds: esperada });
      return;
    }
    const atual = p.getCurrentTime();
    if (precisaCorrigir(atual, esperada)) p.seekTo(esperada, true);
    if (e.tocando) {
      if (p.getPlayerState() !== ESTADO_YT.tocando) p.playVideo();
      aoEstado(p.getPlayerState());
    } else {
      p.pauseVideo();
    }
  }

  $effect(() => {
    // lê tudo antes do await para o Svelte acompanhar
    const e = estado;
    const d = recebidoEm;
    const v = volumeLocal;
    void host;
    void aplicar(e, d, v);
  });

  onDestroy(() => {
    vivo = false;
    clearTimeout(temporizadorBloqueio);
    try {
      player?.destroy();
    } catch {
      /* ignora */
    }
  });

  /** posição atual do player, em segundos */
  export const posicao = () => (player ? player.getCurrentTime() : 0);
  export const duracao = () => (player ? player.getDuration() : 0);
  /** chamar de dentro de um clique: libera o som que o navegador bloqueou */
  export function destravar() {
    if (!player || !estado) return;
    quer = estado.tocando ? 'tocar' : 'pausar';
    if (estado.tocando) {
      player.seekTo(posicaoEsperada(estado, recebidoEm, Date.now()), true);
      player.playVideo();
      situacao = 'carregando';
    }
  }
</script>

<div class="yt-host" bind:this={host} aria-hidden="true"></div>

<style>
  /* fora da janela, mas com tamanho real: o YouTube não toca em player sem tamanho */
  .yt-host { position: fixed; left: -10000px; top: 0; width: 200px; height: 200px; overflow: hidden; pointer-events: none; }
</style>
