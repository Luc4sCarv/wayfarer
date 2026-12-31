// Imagem "densa": um PNG feito aqui com mais pontos do que o tamanho em que deve aparecer (como as imagens @2x). O número vai
// escrito num bloco de texto do próprio PNG; quem não conhece ignora. TS puro.
const CHAVE = 'wayfarer-densidade\0';
const ASSINATURA = [137, 80, 78, 71, 13, 10, 26, 10];
const ehPng = (b: Uint8Array) => b.length > 33 && ASSINATURA.every((v, i) => b[i] === v);

function crc(b: Uint8Array): number {
  let c = ~0;
  for (const v of b) {
    c ^= v;
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return ~c >>> 0;
}

export function marcarDensidade(png: Uint8Array, d: number): Uint8Array {
  if (!ehPng(png) || !(d > 1)) return png;
  const corpo = new TextEncoder().encode(`tEXt${CHAVE}${Math.round(d * 1000) / 1000}`);
  const bloco = new Uint8Array(corpo.length + 8);
  const v = new DataView(bloco.buffer);
  v.setUint32(0, corpo.length - 4);
  bloco.set(corpo, 4);
  v.setUint32(corpo.length + 4, crc(corpo));
  // logo depois do IHDR, que tem sempre 25 bytes
  const saida = new Uint8Array(png.length + bloco.length);
  saida.set(png.subarray(0, 33));
  saida.set(bloco, 33);
  saida.set(png.subarray(33), 33 + bloco.length);
  return saida;
}

/** 1 = imagem comum. Basta o começo do arquivo. */
export function lerDensidade(b: Uint8Array): number {
  if (!ehPng(b)) return 1;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  for (let i = 8; i + 8 <= b.length; ) {
    const n = v.getUint32(i), tipo = String.fromCharCode(...b.subarray(i + 4, i + 8));
    if (tipo === 'IDAT' || n > 1e6) break;
    if (tipo === 'tEXt' && n < 60) {
      const t = String.fromCharCode(...b.subarray(i + 8, i + 8 + n));
      const d = t.startsWith(CHAVE) ? Number(t.slice(CHAVE.length)) : NaN;
      if (d > 1 && d <= 8) return d;
    }
    i += n + 12;
  }
  return 1;
}
