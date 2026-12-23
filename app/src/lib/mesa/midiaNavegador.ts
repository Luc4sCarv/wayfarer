// Y7 — abre GIF, WebM e MP4 para o canvas da mesa. Só roda no navegador/WebView (usa <video>, ImageDecoder e canvas).
// Duas coisas saem daqui: o 1º quadro parado (para alinhar, separar camada, cor prevalente, miniatura e para "Animar mapas" desligado)
// e a fonte que o canvas desenha a cada quadro.
import { registrarAnimavel, type Animavel } from './animacao';
import { atrasoGif, ehMimeGif, ehMimeVideo, tamanhoDoDesenho } from './midia';

export interface Midia extends Animavel {
  readonly tipo: 'gif' | 'video';
  /** tamanho do arquivo (px) */
  readonly largura: number;
  readonly altura: number;
  /** se de fato se mexe (GIF de 1 quadro e falta de suporte contam como parado) */
  readonly animada: boolean;
  /** o 1º quadro, num canvas */
  readonly primeiro: HTMLCanvasElement;
  /** o que desenhar agora: o 1º quadro (parado) ou o quadro atual */
  fonte(): CanvasImageSource;
  liberar(): void;
}

const TEMPO_MAX_CARGA = 20000;

function novoCanvas(l: number, a: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, l);
  c.height = Math.max(1, a);
  return c;
}

/** O 1º quadro de uma imagem de verdade (HTMLImageElement) a partir do canvas: o resto do app (alinhar, separar) pede <img>. */
export function imagemDoCanvas(c: HTMLCanvasElement): Promise<HTMLImageElement> {
  return new Promise((ok, falha) => {
    c.toBlob((b) => {
      if (!b) return falha(new Error('Não foi possível ler o 1º quadro.'));
      const url = URL.createObjectURL(b);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); ok(img); };
      img.onerror = () => falha(new Error('Não foi possível ler o 1º quadro.'));
      img.src = url;
    }, 'image/png');
  });
}

/** O 1º quadro como PNG (bytes), para quem precisa de arquivo. */
export const primeiroQuadroPng = (c: HTMLCanvasElement) => new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/png'));

// ---------- vídeo ----------
async function abrirVideo(url: string, uso: 'mapa' | 'token', parado: boolean): Promise<Midia> {
  const v = document.createElement('video');
  v.muted = true;
  v.defaultMuted = true;
  v.loop = true;
  v.playsInline = true;
  v.preload = 'auto';
  v.setAttribute('muted', '');
  await new Promise<void>((ok, falha) => {
    const t = setTimeout(() => falha(new Error('O vídeo demorou demais para abrir.')), TEMPO_MAX_CARGA);
    v.onloadeddata = () => { clearTimeout(t); ok(); };
    v.onerror = () => { clearTimeout(t); falha(new Error('Não foi possível abrir o vídeo (formato sem suporte neste computador).')); };
    v.src = url;
    v.load();
  });
  const largura = v.videoWidth;
  const altura = v.videoHeight;
  if (!(largura > 0 && altura > 0)) throw new Error('O vídeo não tem imagem.');
  const primeiro = novoCanvas(largura, altura);
  primeiro.getContext('2d')?.drawImage(v, 0, 0);
  let reduzido: HTMLCanvasElement | null = null;
  let lado: number | null = null;
  let tocando = false;
  let tAnterior = -1;
  let fechado = false;

  const m: Midia = {
    tipo: 'video', uso, largura, altura, animada: true, primeiro,
    fonte: () => (!tocando ? primeiro : reduzido ?? v),
    ajustar(animar, ladoMax) {
      let mudou = false;
      if (ladoMax !== lado) {
        lado = ladoMax;
        const d = tamanhoDoDesenho(largura, altura, ladoMax);
        reduzido = d ? novoCanvas(d.w, d.h) : null;
        mudou = true;
      }
      if (animar && !tocando && !fechado) {
        tocando = true;
        tAnterior = -1;
        void v.play().catch(() => { tocando = false; });
        mudou = true;
      } else if (!animar && tocando) {
        tocando = false;
        v.pause();
        v.currentTime = 0;
        mudou = true;
      }
      return mudou;
    },
    passo() {
      if (!tocando || v.readyState < 2) return false;
      const t = v.currentTime;
      if (t === tAnterior) return false;
      tAnterior = t;
      if (reduzido) {
        const ctx = reduzido.getContext('2d');
        if (ctx) { ctx.imageSmoothingQuality = 'low'; ctx.drawImage(v, 0, 0, reduzido.width, reduzido.height); }
      }
      return true;
    },
    liberar() {
      if (fechado) return;
      fechado = true;
      tocando = false;
      sair();
      v.pause();
      v.removeAttribute('src');
      v.load();
    },
  };
  const sair = parado ? () => {} : registrarAnimavel(m);
  return m;
}

// ---------- GIF ----------
interface DecodificadorGif {
  tracks: { ready: Promise<void>; selectedTrack?: { frameCount: number } | null };
  decode(o: { frameIndex: number }): Promise<{ image: { duration: number | null; displayWidth: number; displayHeight: number; close(): void } }>;
  close(): void;
}
type CtorDecodificador = new (init: { data: ArrayBuffer; type: string }) => DecodificadorGif;
const ctorGif = (): CtorDecodificador | null => (typeof globalThis !== 'undefined' && (globalThis as { ImageDecoder?: CtorDecodificador }).ImageDecoder) || null;

/** Sem ImageDecoder (WebView antigo), o GIF fica parado no 1º quadro. */
async function abrirGif(url: string, uso: 'mapa' | 'token', parado: boolean): Promise<Midia> {
  const resp = await fetch(url);
  const buf = await resp.arrayBuffer();
  const Ctor = ctorGif();
  let dec: DecodificadorGif | null = null;
  let quadros = 1;
  let primeiro: HTMLCanvasElement;
  let atraso0 = 100;
  if (Ctor) {
    try {
      dec = new Ctor({ data: buf, type: 'image/gif' });
      await dec.tracks.ready;
      quadros = dec.tracks.selectedTrack?.frameCount ?? 1;
    } catch {
      dec = null;
    }
  }
  if (dec) {
    const { image } = await dec.decode({ frameIndex: 0 });
    primeiro = novoCanvas(image.displayWidth, image.displayHeight);
    primeiro.getContext('2d')?.drawImage(image as unknown as CanvasImageSource, 0, 0);
    atraso0 = atrasoGif(image.duration == null ? null : image.duration / 1000);
    image.close();
  } else {
    const img = new Image();
    img.src = URL.createObjectURL(new Blob([buf], { type: 'image/gif' }));
    await img.decode().catch(() => { throw new Error('Não foi possível ler o GIF.'); });
    primeiro = novoCanvas(img.naturalWidth, img.naturalHeight);
    primeiro.getContext('2d')?.drawImage(img, 0, 0);
    URL.revokeObjectURL(img.src);
  }
  const largura = primeiro.width;
  const altura = primeiro.height;
  const animada = !!dec && quadros > 1;
  let atual: HTMLCanvasElement = primeiro;
  let tocando = false;
  let indice = 0;
  let proximoEm = 0;
  let ocupado = false;
  let pronto = false; // há quadro novo no canvas `atual`
  let lado: number | null = null;
  let fechado = false;

  const m: Midia = {
    tipo: 'gif', uso, largura, altura, animada, primeiro,
    fonte: () => (tocando ? atual : primeiro),
    ajustar(animar, ladoMax) {
      let mudou = false;
      if (ladoMax !== lado) {
        lado = ladoMax;
        const d = tamanhoDoDesenho(largura, altura, ladoMax);
        const novo = d ? novoCanvas(d.w, d.h) : novoCanvas(largura, altura);
        novo.getContext('2d')?.drawImage(atual, 0, 0, novo.width, novo.height);
        atual = novo;
        mudou = true;
      }
      const quer = animar && animada && !fechado;
      if (quer && !tocando) {
        tocando = true;
        indice = 0;
        proximoEm = 0;
        mudou = true;
      } else if (!quer && tocando) {
        tocando = false;
        const ctx = atual.getContext('2d');
        ctx?.clearRect(0, 0, atual.width, atual.height);
        ctx?.drawImage(primeiro, 0, 0, atual.width, atual.height);
        mudou = true;
      }
      return mudou;
    },
    passo(agora) {
      if (!tocando || !dec) return false;
      if (proximoEm === 0) proximoEm = agora + atraso0;
      if (!ocupado && agora >= proximoEm) {
        ocupado = true;
        const prox = (indice + 1) % quadros;
        dec.decode({ frameIndex: prox }).then(({ image }) => {
          const ctx = atual.getContext('2d');
          if (ctx && tocando) {
            ctx.clearRect(0, 0, atual.width, atual.height);
            ctx.drawImage(image as unknown as CanvasImageSource, 0, 0, atual.width, atual.height);
          }
          const dur = atrasoGif(image.duration == null ? null : image.duration / 1000);
          image.close();
          indice = prox;
          const agoraReal = performance.now();
          proximoEm = Math.max(proximoEm + dur, agoraReal - dur);
          pronto = true;
          ocupado = false;
        }).catch(() => { ocupado = false; proximoEm = performance.now() + 500; });
      }
      const p = pronto;
      pronto = false;
      return p;
    },
    liberar() {
      if (fechado) return;
      fechado = true;
      tocando = false;
      sair();
      dec?.close();
    },
  };
  const sair = parado ? () => {} : registrarAnimavel(m);
  return m;
}

/**
 * Abre um GIF ou vídeo. `url` precisa ser da mesma origem (blob:, data:) para o canvas não ficar "sujo".
 * `parado`: só para ler o 1º quadro e o tamanho (ao importar); não entra no relógio da animação. Quem chama deve `liberar()`.
 */
export function abrirMidia(url: string, mime: string, uso: 'mapa' | 'token', parado = false): Promise<Midia> {
  if (ehMimeVideo(mime)) return abrirVideo(url, uso, parado);
  if (ehMimeGif(mime)) return abrirGif(url, uso, parado);
  return Promise.reject(new Error('Tipo de mídia sem suporte.'));
}
