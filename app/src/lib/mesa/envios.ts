// Protocolo v22: o que o mestre enviou aos jogadores e quem pode controlar a playlist, guardados por mesa no computador dele
// (o servidor só guarda na memória: ao reabrir a mesa, o app manda de novo). TS puro.
import { reescreverReferencia } from '../biblioteca';
import { MAX_ENVIOS, MAX_ENVIOS_TOTAL_B64, MIMES_ENVIO } from '../rede/protocolo';

export interface Enviado {
  id: string;
  /** arquivo na biblioteca do mestre */
  caminho: string;
  /** resumo (SHA-256) do conteúdo enviado: outro arquivo com o mesmo nome não é reenviado no lugar dele */
  marca: string;
  bytes: number;
  nome: string;
  mime: string;
  /** quem recebeu (o nome fica para a lista quando a pessoa está fora) */
  para: { id: string; nome: string }[];
  /** documento do Mundos entregue: mundo/documento */
  doc?: string;
}
export interface Liberado { id: string; nome: string }

const MIME_DA_EXTENSAO: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', pdf: 'application/pdf' };

/** O tipo com que o arquivo vai; `null` = esse tipo não se envia (vídeo e o resto). */
export function mimeDoEnvio(nome: string): (typeof MIMES_ENVIO)[number] | null {
  return (MIME_DA_EXTENSAO[nome.split('.').pop()?.toLowerCase() ?? ''] as (typeof MIMES_ENVIO)[number] | undefined) ?? null;
}

const idOk = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v);
const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const pessoas = (v: unknown): Liberado[] =>
  Array.isArray(v) ? v.flatMap((p) => (p && typeof p === 'object' && idOk((p as Liberado).id) ? [{ id: (p as Liberado).id, nome: texto((p as Liberado).nome, 40) }] : [])) : [];

export function enviadosDeJson(v: unknown): Enviado[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((x) => {
    if (!x || typeof x !== 'object') return [];
    const o = x as Record<string, unknown>;
    const caminho = texto(o.caminho, 300);
    const mime = mimeDoEnvio(caminho);
    const marca = texto(o.marca, 64);
    if (!idOk(o.id) || !mime || caminho.includes('..') || !/^[0-9a-f]{64}$/.test(marca)) return [];
    const bytes = typeof o.bytes === 'number' && o.bytes >= 0 ? o.bytes : 0;
    return [{ id: o.id, caminho, marca, bytes, nome: texto(o.nome, 80), mime, para: pessoas(o.para), ...(typeof o.doc === 'string' && o.doc ? { doc: texto(o.doc, 140) } : {}) }];
  });
}

/** O "id" do arquivo: o que está dentro dele, não o nome. */
export async function marcaDe(bytes: Uint8Array): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as BufferSource))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const emBase64 = (bytes: number) => 4 * Math.ceil(bytes / 3);
/**
 * O envio novo cabe no servidor? O antigo do mesmo caminho não conta: ele sai para dar lugar. Perguntado ANTES de tirar
 * qualquer coisa, para um arquivo trocado e grande demais não levar o envio antigo junto.
 */
export function cabeNoServidor(enviados: readonly Enviado[], novo: Pick<Enviado, 'id' | 'caminho' | 'bytes'>): boolean {
  const outros = enviados.filter((x) => x.id !== novo.id && x.caminho !== novo.caminho);
  return outros.length < MAX_ENVIOS && outros.reduce((s, x) => s + emBase64(x.bytes), emBase64(novo.bytes)) <= MAX_ENVIOS_TOTAL_B64;
}

/** Arquivo ou pasta renomeado ou movido na galeria: o envio acompanha. Excluído (`para` nulo): o envio deixa de existir. */
export function seguirArquivo(l: readonly Enviado[], de: string, para: string | null): { enviados: Enviado[]; mudou: boolean } {
  let mudou = false;
  const enviados = l.flatMap((e) => {
    const caminho = reescreverReferencia(e.caminho, de, para);
    if (caminho === e.caminho) return [e];
    mudou = true;
    return caminho ? [{ ...e, caminho }] : [];
  });
  return { enviados, mudou };
}

/** Acompanha a mudança nas listas de todas as mesas guardadas neste computador. */
export function seguirArquivoNasMesas(de: string, para: string | null, a: Storage = localStorage) {
  const chaves = Array.from({ length: a.length }, (_, i) => a.key(i)).filter((k): k is string => !!k?.startsWith(PREFIXO));
  for (const k of chaves) {
    const mesa = k.slice(PREFIXO.length);
    const r = seguirArquivo(carregarEnviados(mesa, a), de, para);
    if (r.mudou) salvarEnviados(mesa, r.enviados, a);
  }
}

const PREFIXO = 'wayfarer-envios-v1-';
type Armazem = Pick<Storage, 'getItem' | 'setItem'>;
const ler = (chave: string, a?: Armazem): unknown => {
  try {
    return JSON.parse((a ?? localStorage).getItem(chave) ?? '[]');
  } catch {
    return [];
  }
};
const gravar = (chave: string, v: unknown, a?: Armazem) => {
  try {
    (a ?? localStorage).setItem(chave, JSON.stringify(v));
  } catch {
    /* sem espaço: vale só enquanto a mesa está aberta */
  }
};
export const carregarEnviados = (mesaId: string, a?: Armazem) => enviadosDeJson(ler(PREFIXO + mesaId, a));
export const salvarEnviados = (mesaId: string, l: Enviado[], a?: Armazem) => gravar(PREFIXO + mesaId, l, a);
export const carregarLiberados = (mesaId: string, a?: Armazem) => pessoas(ler(`wayfarer-playlist-liberados-v1-${mesaId}`, a));
export const salvarLiberados = (mesaId: string, l: Liberado[], a?: Armazem) => gravar(`wayfarer-playlist-liberados-v1-${mesaId}`, l, a);
