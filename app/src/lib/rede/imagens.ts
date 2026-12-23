// Imagens de fundo pela rede: o arquivo vai em partes (base64) pelo mesmo WebSocket da mesa. TS puro.
// Por que não um endpoint HTTP no servidor Rust: o WebSocket já autentica (código/chave), já tem a regra de quem pode ver o quê
// (só a imagem da página atual, e só com a camada Mapa visível) e não abre outra porta no firewall; o custo é ~33% a mais de bytes
// (base64), irrelevante para mapas reduzidos a 4096 px (alguns MB) numa LAN.

/** Bytes do arquivo por parte: múltiplo de 3, então cada parte é um base64 completo e a união delas também é. */
export const BYTES_POR_PARTE = 3 * 65536; // 192 KiB -> 256 KiB em base64 (o servidor aceita até 1 MiB por mensagem)
export const MAX_PARTES = 512;
/** 50 MB de arquivo = 66,7 MiB em base64 (Y14b); o servidor aceita o mesmo (`MAX_IMAGEM_B64`). */
export const MAX_BASE64 = 70 * 1024 * 1024;
/** acima disto a imagem vira um Blob (URL de objeto) em vez de um data URL gigante na memória */
const LIMITE_DATA_URL = 4 * 1024 * 1024;

export function paraBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function deBase64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** Divide o arquivo nas partes que serão enviadas (base64). */
export function dividirEmPartes(bytes: Uint8Array, porParte = BYTES_POR_PARTE): string[] {
  const partes: string[] = [];
  for (let i = 0; i < bytes.length; i += porParte) partes.push(paraBase64(bytes.subarray(i, i + porParte)));
  return partes;
}

export interface ParteRecebida {
  id: string;
  mime: string;
  n: number;
  total: number;
  dados: string;
}

export interface ImagemPronta {
  id: string;
  mime: string;
  /** data URL pronta para <img src> */
  url: string;
}

/** Junta as partes de várias imagens, em qualquer ordem. Descarta o que for inconsistente. */
export class Montador {
  /** `sempreBlob`: arquivos enviados ao jogador viram sempre URL de blob (o PDF precisa) */
  constructor(private sempreBlob = false) {}
  private abertas = new Map<string, { mime: string; partes: (string | undefined)[]; faltam: number; tamanho: number }>();

  receber(p: ParteRecebida): ImagemPronta | null {
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(p.id) || p.total < 1 || p.total > MAX_PARTES || p.n < 0 || p.n >= p.total) return null;
    let a = this.abertas.get(p.id);
    if (!a || a.partes.length !== p.total) {
      a = { mime: /^((image|video)\/[a-z0-9.+-]+|application\/pdf)$/i.test(p.mime) ? p.mime : 'image/webp', partes: new Array(p.total), faltam: p.total, tamanho: 0 };
      this.abertas.set(p.id, a);
    }
    if (a.partes[p.n] === undefined) {
      a.partes[p.n] = p.dados;
      a.faltam--;
      a.tamanho += p.dados.length;
      if (a.tamanho > MAX_BASE64) {
        this.abertas.delete(p.id);
        return null;
      }
    }
    if (a.faltam > 0) return null;
    this.abertas.delete(p.id);
    if ((this.sempreBlob || a.tamanho > LIMITE_DATA_URL) && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && typeof Blob !== 'undefined') {
      const blob = new Blob(a.partes.map((b64) => deBase64(b64 ?? '') as BlobPart), { type: a.mime });
      return { id: p.id, mime: a.mime, url: URL.createObjectURL(blob) };
    }
    return { id: p.id, mime: a.mime, url: `data:${a.mime};base64,${a.partes.join('')}` };
  }

  /** Quantas partes da imagem já chegaram (null se não há nenhuma em andamento). */
  andamento(id: string): { recebidas: number; total: number } | null {
    const a = this.abertas.get(id);
    return a ? { recebidas: a.partes.length - a.faltam, total: a.partes.length } : null;
  }

  /** Esquece o que estava incompleto (ao reconectar). */
  limpar() {
    this.abertas.clear();
  }
}
