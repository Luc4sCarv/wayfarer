// Carrega a IFrame Player API do YouTube (uma vez) e cria o player. Só roda no navegador/WebView; nada de Tauri.
// Por que assim (investigado na 8.0.6): no WebView2 do Tauri a página tem origem `http://tauri.localhost`; o player em
// `youtube-nocookie.com` com o parâmetro `origin` igual à origem da página carrega e toca sem o erro 150/153 (testado no Edge
// com a origem http://tauri.localhost). Sem `origin` ou com `Referrer-Policy: no-referrer` o YouTube recusa (erro 153).

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type YT = any;
export type PlayerYT = {
  loadVideoById(o: { videoId: string; startSeconds?: number }): void;
  cueVideoById(o: { videoId: string; startSeconds?: number }): void;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(s: number, adiante: boolean): void;
  setVolume(v: number): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  destroy(): void;
};

export const ESTADO_YT = { fim: 0, tocando: 1, pausado: 2, carregando: 3, na_fila: 5 } as const;
const URL_API = 'https://www.youtube.com/iframe_api';
const ESPERA_API_MS = 15_000;

let promessa: Promise<YT> | null = null;
export function carregarApiYoutube(): Promise<YT> {
  const w = window as unknown as { YT?: YT; onYouTubeIframeAPIReady?: () => void };
  if (w.YT?.Player) return Promise.resolve(w.YT);
  if (promessa) return promessa;
  promessa = new Promise<YT>((ok, no) => {
    const anterior = w.onYouTubeIframeAPIReady;
    const t = setTimeout(() => {
      promessa = null;
      no(new Error('Não foi possível carregar o player do YouTube (sem internet?).'));
    }, ESPERA_API_MS);
    w.onYouTubeIframeAPIReady = () => {
      clearTimeout(t);
      anterior?.();
      ok(w.YT);
    };
    const s = document.createElement('script');
    s.src = URL_API;
    s.async = true;
    s.onerror = () => {
      clearTimeout(t);
      promessa = null;
      no(new Error('Não foi possível carregar o player do YouTube (sem internet?).'));
    };
    document.head.appendChild(s);
  });
  return promessa;
}

export interface EventosPlayer {
  onEstado(estado: number): void;
  onErro(codigo: number): void;
  onBloqueado(): void;
}

/** Cria o player dentro de `alvo` e espera ficar pronto. */
export async function criarPlayer(alvo: HTMLElement, ev: EventosPlayer): Promise<PlayerYT> {
  const yt = await carregarApiYoutube();
  return new Promise<PlayerYT>((ok, no) => {
    const t = setTimeout(() => no(new Error('O player do YouTube não respondeu.')), ESPERA_API_MS);
    const filho = document.createElement('div');
    alvo.appendChild(filho);
    new yt.Player(filho, {
      width: 200,
      height: 200,
      host: 'https://www.youtube-nocookie.com',
      playerVars: { playsinline: 1, controls: 0, disablekb: 1, rel: 0, enablejsapi: 1, origin: location.origin },
      events: {
        onReady: (e: { target: PlayerYT }) => {
          clearTimeout(t);
          ok(e.target);
        },
        onStateChange: (e: { data: number }) => ev.onEstado(e.data),
        onError: (e: { data: number }) => ev.onErro(e.data),
        onAutoplayBlocked: () => ev.onBloqueado(),
      },
    });
  });
}

/** Título do vídeo pelo oEmbed do YouTube. `incorporavel`: false se o dono proibiu tocar fora do YouTube (401/403); null = não deu para saber (sem internet). */
export async function infoDoVideo(video: string): Promise<{ titulo: string | null; incorporavel: boolean | null; existe: boolean }> {
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${video}`)}`);
    if (r.status === 404) return { titulo: null, incorporavel: null, existe: false };
    if (r.status === 401 || r.status === 403) return { titulo: null, incorporavel: false, existe: true };
    if (!r.ok) return { titulo: null, incorporavel: null, existe: true };
    const j = (await r.json()) as { title?: unknown };
    return { titulo: typeof j.title === 'string' ? j.title : null, incorporavel: true, existe: true };
  } catch {
    return { titulo: null, incorporavel: null, existe: true };
  }
}
