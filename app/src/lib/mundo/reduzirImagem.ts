// A imagem de um mapa em até 4096 de lado, mais duas reduções para quando se olha de longe (roda no worker).

export interface PedidoImagem {
  blob: Blob;
  largura: number;
  altura: number;
}

export async function reduzir({ blob, largura, altura }: PedidoImagem): Promise<ImageBitmap[]> {
  const um = (fonte: ImageBitmapSource, l: number, a: number) => createImageBitmap(fonte, { resizeWidth: Math.max(1, Math.round(l)), resizeHeight: Math.max(1, Math.round(a)), resizeQuality: 'medium' });
  const mapas = [await um(blob, largura, altura)];
  for (let lado = 2048; lado >= 1024; lado /= 2) {
    const de = mapas[mapas.length - 1];
    if (Math.max(de.width, de.height) <= lado) continue;
    const e = lado / Math.max(de.width, de.height);
    mapas.push(await um(de, de.width * e, de.height * e));
  }
  return mapas;
}
