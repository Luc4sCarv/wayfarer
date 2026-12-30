// As imagens de um mapa na memória. Uma imagem enorme não é guardada no tamanho dela: fica com no máximo 4096 de lado,
// mais duas reduções para quando se olha de longe (cerca de 85 MB para uma de 8000 × 8000, contra 256 MB inteira).
import { lerArquivoBiblioteca, mimeDeArquivo } from '../arquivos';
import { reduzir, type PedidoImagem } from './reduzirImagem';

export interface Niveis {
  /** o tamanho do arquivo */
  largura: number;
  altura: number;
  /** da maior para a menor */
  mapas: ImageBitmap[];
}

export const LADO_MAXIMO = 4096;

/** o navegador lê o tamanho sem precisar abrir a imagem inteira */
export function medidasDaImagem(url: string): Promise<{ largura: number; altura: number }> {
  return new Promise((ok, erro) => {
    const img = new Image();
    img.onload = () => (img.naturalWidth ? ok({ largura: img.naturalWidth, altura: img.naturalHeight }) : erro(new Error('imagem vazia')));
    img.onerror = () => erro(new Error('não é uma imagem que o app abra'));
    img.src = url;
  });
}

/** um worker por imagem, encerrado ao terminar; sem worker, faz aqui mesmo */
function noWorker(p: PedidoImagem): Promise<ImageBitmap[]> {
  if (typeof Worker === 'undefined') return reduzir(p);
  return new Promise((ok, erro) => {
    const w = new Worker(new URL('./imagemWorker.ts', import.meta.url), { type: 'module' });
    const fim = (f: () => void) => {
      w.terminate();
      f();
    };
    w.onmessage = (ev: MessageEvent<{ mapas?: ImageBitmap[]; erro?: string }>) => fim(() => (ev.data.mapas ? ok(ev.data.mapas) : erro(new Error(ev.data.erro))));
    w.onerror = () => fim(() => reduzir(p).then(ok, erro));
    w.postMessage(p);
  });
}

export async function abrirImagem(caminho: string, maximo = LADO_MAXIMO): Promise<Niveis> {
  const blob = new Blob([(await lerArquivoBiblioteca(caminho)) as BlobPart], { type: mimeDeArquivo(caminho) });
  const url = URL.createObjectURL(blob);
  let medidas: { largura: number; altura: number };
  try {
    medidas = await medidasDaImagem(url);
  } finally {
    URL.revokeObjectURL(url);
  }
  const k = Math.min(1, maximo / Math.max(medidas.largura, medidas.altura));
  return { ...medidas, mapas: await noWorker({ blob, largura: medidas.largura * k, altura: medidas.altura * k }) };
}

/** A menor redução que ainda dá conta de `pontos` de largura na tela. */
export function nivelPara(n: Niveis, pontos: number): ImageBitmap {
  for (let i = n.mapas.length - 1; i > 0; i--) if (n.mapas[i].width >= pontos) return n.mapas[i];
  return n.mapas[0];
}

export const fecharImagem = (n: Niveis) => n.mapas.forEach((m) => m.close());
