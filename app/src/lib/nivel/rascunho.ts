// Rascunho do assistente de subir de nível (um por ficha, em localStorage).
// A leitura valida cada campo: JSON antigo, truncado ou de outro nível nunca derruba o app.
import { ATRIBUTOS, type AtributoId } from '../regras/tipos';
import { idxPassoNivel, PASSOS_NIVEL, type RascunhoNivel } from '../regras/subirNivel';

export const CH_SUBIR_NIVEL = 'wayfarer-subir-nivel-v1';

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/** Lê um rascunho; só vale se for do mesmo nível de personagem (`nivelAtual`) e da mesma classe principal base. */
export function rascunhoNivelDeJson(bruto: unknown, nivelAtual: number): RascunhoNivel | null {
  const o = obj(bruto);
  if (o.versao !== 1 || o.nivelBase !== nivelAtual || typeof o.classe !== 'string' || !o.classe) return null;
  const passo = PASSOS_NIVEL.find((p) => p.id === o.passo)?.id ?? 'classe';
  const p = obj(o.poder);
  const poder = typeof p.id === 'string' && p.id ? { id: p.id, ...(typeof p.atributo === 'string' && (ATRIBUTOS as string[]).includes(p.atributo) ? { atributo: p.atributo as AtributoId } : {}) } : null;
  const notas: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj(o.notas))) if (typeof v === 'string') notas[k] = v;
  const caminho = o.caminho === 'bruxo' || o.caminho === 'feiticeiro' ? o.caminho : 'mago';
  return {
    versao: 1,
    nivelBase: nivelAtual,
    passo,
    alcancado: Math.min(PASSOS_NIVEL.length - 1, Math.max(idxPassoNivel(passo), Number.isInteger(o.alcancado) ? (o.alcancado as number) : 0)),
    classe: o.classe,
    poder,
    magias: strs(o.magias),
    pericias: strs(o.pericias),
    escolas: strs(o.escolas),
    caminho,
    divindadeId: typeof o.divindadeId === 'string' ? o.divindadeId : '',
    concedidos: strs(o.concedidos),
    notas,
    ...(Object.keys(obj(o.escolhasPoder)).length ? { escolhasPoder: Object.fromEntries(Object.entries(obj(o.escolhasPoder)).map(([k, v]) => [k, (Array.isArray(v) ? v : []).map((x) => (typeof x === 'string' ? x : ''))])) } : {}),
  };
}

function lerTudo(): Record<string, unknown> {
  try {
    return obj(JSON.parse(localStorage.getItem(CH_SUBIR_NIVEL) ?? '{}'));
  } catch {
    return {};
  }
}
function gravarTudo(m: Record<string, unknown>) {
  try {
    if (Object.keys(m).length) localStorage.setItem(CH_SUBIR_NIVEL, JSON.stringify(m));
    else localStorage.removeItem(CH_SUBIR_NIVEL);
  } catch {
    /* sem armazenamento: o rascunho só vale na sessão */
  }
}
const chave = (id?: string) => id ?? '_';

export const existeRascunhoNivel = (id?: string): boolean => chave(id) in lerTudo();
export function carregarRascunhoNivel(id: string | undefined, nivelAtual: number): RascunhoNivel | null {
  return rascunhoNivelDeJson(lerTudo()[chave(id)], nivelAtual);
}
export function salvarRascunhoNivel(id: string | undefined, r: RascunhoNivel) {
  const m = lerTudo();
  m[chave(id)] = r;
  gravarTudo(m);
}
export function apagarRascunhoNivel(id?: string) {
  const m = lerTudo();
  delete m[chave(id)];
  gravarTudo(m);
}
