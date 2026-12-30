// Ida e volta com o Canvas do Obsidian (.canvas, formato aberto JSON Canvas). O arquivo que chega não é confiável: só o
// que se conhece é lido, com limites. TS puro.
import { MAX_GRUPO, novoId, tamanho, type Lado, type Ligacao, type NoDiario, type Quadro } from './modelo';

export const LIMITES_CANVAS = { arquivo: 5 * 1024 * 1024, cartoes: 2000, setas: 4000, texto: 20_000 };
const LADO: Record<Lado, string> = { t: 'top', r: 'right', b: 'bottom', l: 'left' };
const DE_LADO = new Map(Object.entries(LADO).map(([k, v]) => [v, k as Lado]));

/** `textoDe` = o que se lê no cartão (o de entrada usa o nome e o resumo dela). */
export function paraCanvas(q: Quadro, textoDe: (n: NoDiario) => string): string {
  const nodes = q.nos.map((n) => ({
    id: n.id, x: Math.round(n.x), y: Math.round(n.y), width: Math.round(n.w), height: Math.round(n.h),
    ...(n.tipo === 'grupo' ? { type: 'group', label: n.texto } : { type: 'text', text: textoDe(n) }),
  }));
  const edges = q.ligacoes.map((l) => ({ id: l.id, fromNode: l.a, toNode: l.b, ...(l.la ? { fromSide: LADO[l.la] } : {}), ...(l.lb ? { toSide: LADO[l.lb] } : {}), ...(l.nome ? { label: l.nome } : {}) }));
  return JSON.stringify({ nodes, edges }, null, 2);
}

export function doCanvas(bruto: string): Quadro {
  if (bruto.length > LIMITES_CANVAS.arquivo) throw new Error('arquivo grande demais');
  let o: any;
  try {
    o = JSON.parse(bruto);
  } catch {
    throw new Error('não é um arquivo .canvas');
  }
  if (!o || typeof o !== 'object' || !Array.isArray(o.nodes)) throw new Error('não é um arquivo .canvas');
  if (o.nodes.length > LIMITES_CANVAS.cartoes || (Array.isArray(o.edges) && o.edges.length > LIMITES_CANVAS.setas)) throw new Error('cartões ou setas demais');
  const num = (v: unknown, padrao: number) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e6 ? Math.round(v) : padrao);
  const txt = (v: unknown) => (typeof v === 'string' ? v.slice(0, LIMITES_CANVAS.texto) : '');
  const ids = new Map<string, string>();
  const nos: NoDiario[] = [];
  for (const n of o.nodes) {
    if (!n || typeof n !== 'object' || typeof n.id !== 'string' || ids.has(n.id)) continue;
    const tipo = n.type === 'group' ? 'grupo' : 'texto';
    const texto = n.type === 'group' ? txt(n.label).slice(0, 120) : n.type === 'file' ? txt(n.file) : n.type === 'link' ? txt(n.url) : txt(n.text);
    const id = novoId();
    ids.set(n.id, id);
    nos.push({ id, tipo, x: num(n.x, 0), y: num(n.y, 0), ...tamanho(num(n.width, 200), num(n.height, 80), tipo === 'grupo' ? MAX_GRUPO : undefined), texto });
  }
  const ligacoes: Ligacao[] = (Array.isArray(o.edges) ? o.edges : []).flatMap((e: any): Ligacao[] => {
    const a = ids.get(e?.fromNode), b = ids.get(e?.toNode);
    if (!a || !b || a === b) return [];
    const la = DE_LADO.get(e.fromSide), lb = DE_LADO.get(e.toSide), nome = txt(e.label).slice(0, 80);
    return [{ id: novoId(), a, b, ...(la ? { la } : {}), ...(lb ? { lb } : {}), ...(nome ? { nome } : {}) }];
  });
  // os grupos vão para trás de todos
  return { nos: [...nos.filter((n) => n.tipo === 'grupo'), ...nos.filter((n) => n.tipo !== 'grupo')], ligacoes };
}
