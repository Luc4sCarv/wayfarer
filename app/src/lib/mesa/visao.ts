// Visão no escuro e na penumbra (Fase 9, parte B). Livro Básico p. 235: Visão na Penumbra enxerga em escuridão leve e Visão no
// Escuro em escuridão total, as duas em alcance curto (9 m = 6 quadrados). As raças que têm a habilidade trazem, nos JSONs
// (data/livro-basico/racas.json), o efeito { "tipo": "sentido", "sentido": "visao_no_escuro" | "visao_na_penumbra" }.
import { ehToken, type Token } from './tokens';

export const ALCANCE_CURTO_QUADRADOS = 6;
export type SentidoVisao = 'visao_no_escuro' | 'visao_na_penumbra';

/** Sentidos de visão encontrados em qualquer lugar da entrada da raça (os efeitos podem estar em escolhas e variantes). */
export function sentidosDaRaca(raca: unknown): SentidoVisao[] {
  const achados = new Set<SentidoVisao>();
  const visitar = (v: unknown, nivel: number) => {
    if (nivel > 12 || typeof v !== 'object' || v === null) return;
    if (Array.isArray(v)) return void v.forEach((x) => visitar(x, nivel + 1));
    const o = v as Record<string, unknown>;
    if (o.tipo === 'sentido' && (o.sentido === 'visao_no_escuro' || o.sentido === 'visao_na_penumbra')) achados.add(o.sentido);
    for (const x of Object.values(o)) visitar(x, nivel + 1);
  };
  visitar(raca, 0);
  return [...achados];
}

/** Os campos de visão de um token para essa raça (vazio se a raça não tem visão especial). */
export function visaoDaRaca(raca: unknown): Pick<Token, 'visaoEscuro' | 'visaoPenumbra'> {
  const s = sentidosDaRaca(raca);
  return {
    ...(s.includes('visao_no_escuro') ? { visaoEscuro: ALCANCE_CURTO_QUADRADOS } : {}),
    ...(s.includes('visao_na_penumbra') ? { visaoPenumbra: ALCANCE_CURTO_QUADRADOS } : {}),
  };
}

/** Raças do catálogo que têm alguma visão especial (para o seletor do menu do token). */
export interface RacaComVisao {
  id: string;
  nome: string;
  /** texto para o seletor: "no escuro", "na penumbra" ou os dois */
  visao: string;
  campos: Pick<Token, 'visaoEscuro' | 'visaoPenumbra'>;
}
export function racasComVisao(racas: Record<string, { id: string; nome: string }>): RacaComVisao[] {
  return Object.values(racas)
    .map((r) => ({ r, s: sentidosDaRaca(r) }))
    .filter((x) => x.s.length)
    .map((x) => ({ id: x.r.id, nome: x.r.nome, visao: x.s.map((s) => (s === 'visao_no_escuro' ? 'no escuro' : 'na penumbra')).join(' e '), campos: visaoDaRaca(x.r) }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

export const temVisaoEspecial = (t: Pick<Token, 'visaoEscuro' | 'visaoPenumbra'>) => !!t.visaoEscuro || !!t.visaoPenumbra;
export const ehTokenDaPagina = ehToken;
