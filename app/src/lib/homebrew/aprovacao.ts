// Aprovação do mestre para homebrew de jogador na mesa (Y12). TS puro.
// Fluxo: o jogador manda a ficha com cada homebrew marcado "pendente" (ou com a decisão já recebida); o mestre decide por entrada
// (`homebrewDecisao` -> jogador); o mestre guarda as decisões por campanha e as reenvia quando a ficha chega de novo.
// A decisão vale para a versão exata da entrada: a chave é "<id>@<atualizadoEm>"; se o jogador editar, volta a pendente.
import { doSistema } from '../sistemaAtivo';
import type { Ficha } from '../regras/tipos';
import { ehIdHomebrew, type EntradaHb } from './modelo';

export type Decisao = 'aprovado' | 'recusado';
export type Decisoes = Record<string, Decisao>;

export const MAX_DECISOES = 200;
export const chaveDecisao = (e: { id: string; atualizadoEm: number }): string => `${e.id}@${e.atualizadoEm}`;

/** Lê o que veio da rede/disco: só chaves "hb-...@n" com decisão válida. */
export function decisoesValidas(v: unknown): Decisoes {
  const r: Decisoes = {};
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return r;
  for (const [k, d] of Object.entries(v as Record<string, unknown>)) {
    if (Object.keys(r).length >= MAX_DECISOES) break;
    if (k.length <= 100 && ehIdHomebrew(k) && /@\d+$/.test(k) && (d === 'aprovado' || d === 'recusado')) r[k] = d;
  }
  return r;
}

/** Cópia da ficha para a mesa: cada homebrew com a decisão conhecida ou "pendente". Sem homebrew, devolve a própria ficha. */
export function fichaParaMesa(f: Ficha, decisoes: Decisoes): Ficha {
  if (!f.homebrew?.length) return f;
  return { ...f, homebrew: f.homebrew.map((e) => ({ ...e, status: decisoes[chaveDecisao(e)] ?? 'pendente' })) };
}

/** O que o mestre precisa decidir numa ficha recebida: entradas pendentes ainda sem decisão guardada. */
export function pendentesDaFicha(f: unknown, guardadas: Decisoes = {}): EntradaHb[] {
  const lista = (f as { homebrew?: unknown } | null)?.homebrew;
  if (!Array.isArray(lista)) return [];
  return lista.filter((e): e is EntradaHb => !!e && typeof e === 'object' && (e as EntradaHb).status === 'pendente' && ehIdHomebrew((e as EntradaHb).id) && !guardadas[chaveDecisao(e as EntradaHb)]);
}

/** Decisões guardadas que se aplicam às entradas pendentes desta ficha (para reenviar ao jogador). */
export function decisoesAReenviar(f: unknown, guardadas: Decisoes): Decisoes {
  const lista = (f as { homebrew?: unknown } | null)?.homebrew;
  const r: Decisoes = {};
  if (!Array.isArray(lista)) return r;
  for (const e of lista as EntradaHb[]) {
    if (!e || e.status !== 'pendente' || !ehIdHomebrew(e.id)) continue;
    const k = chaveDecisao(e);
    if (guardadas[k]) r[k] = guardadas[k];
  }
  return r;
}

// ---- guardadas do mestre (por campanha e jogador), em localStorage ----
const CHAVE = doSistema('wayfarer-hb-decisoes-v1');
type Tudo = Record<string, Record<string, Decisoes>>;
function ler(): Tudo {
  try {
    const o = JSON.parse(localStorage.getItem(CHAVE) ?? '{}');
    return typeof o === 'object' && o !== null && !Array.isArray(o) ? (o as Tudo) : {};
  } catch {
    return {};
  }
}
export function decisoesGuardadas(campanhaId: string, jogadorId: string): Decisoes {
  return decisoesValidas(ler()[campanhaId]?.[jogadorId]);
}
export function guardarDecisao(campanhaId: string, jogadorId: string, e: EntradaHb, d: Decisao): Decisoes {
  const tudo = ler();
  const atual = { ...decisoesValidas(tudo[campanhaId]?.[jogadorId]), [chaveDecisao(e)]: d };
  tudo[campanhaId] = { ...(tudo[campanhaId] ?? {}), [jogadorId]: atual };
  try {
    localStorage.setItem(CHAVE, JSON.stringify(tudo));
  } catch {
    /* sem armazenamento: a decisão vale só nesta sessão */
  }
  return atual;
}
