// O ataque declarado (o que vai à rede): montagem a partir da ficha ou da ameaça, e validação. TS puro.
import { rolar, partesDetalhe, type Rng, type Rolagem } from '../dados';
import { rolarAtaque } from '../rolagens';
import type { RolagemCombate } from '../regras/combate';
import { ehTipoDano, tiposDeTexto, type TipoDano } from '../regras/defesas';
import type { AtaqueAmeaca } from '../regras/ameaca';
import type { AtaqueCalculado, Catalogo, Ficha } from '../regras/tipos';

export interface AtaqueDeclarado {
  /** identifica a arma do atacante ("automático" vale por atacante + chave + modificadores) */
  chave: string;
  arma: string;
  /** expressão de dano e texto do crítico (os modificadores do ataque) */
  dano: string;
  critico: string;
  tipos: TipoDano[];
  /** "magico" etc., para "RD 10/mágico" */
  qualidades: string[];
  /** ataque à distância: o que voa na animação (ausente = golpe corpo a corpo) */
  projetil?: Projetil;
  /** a condição que entrou no bônus do ataque ("Abalado −2"); o bônus já vem com ela */
  nota?: string;
  rolagem: RolagemCombate;
}

export type Projetil = 'flecha' | 'virote' | 'arremesso';
export const ehProjetil = (v: unknown): v is Projetil => v === 'flecha' || v === 'virote' || v === 'arremesso';
/** Pelo nome da arma: arco solta flecha, besta solta virote, o resto é arremessado. */
export const projetilDaArma = (nome: string): Projetil => (/\barco/i.test(nome) ? 'flecha' : /besta/i.test(nome) ? 'virote' : 'arremesso');

export const MAX_DANO = 100_000;

/** Soma do dano sem o crítico: os primeiros `n/mult` dados de cada grupo + os bônus fixos. */
function danoSemCritico(r: Rolagem, mult: number): number {
  return r.termos.reduce((s, t) => s + (t.tipo === 'dados' ? t.sinal * t.resultados.slice(0, t.qtd / mult).reduce((a, b) => a + b, 0) : t.valor), 0);
}

/** Rola ataque e dano. Sem Defesa aqui: o crítico só se decide no app do mestre. */
export function rolarAtaqueCombate(bonus: number, dano: string, critico: string, rng: Rng = Math.random): RolagemCombate {
  const r = rolarAtaque(bonus, dano.trim(), critico.trim() || '—', rng);
  const total = r.dano ? Math.max(0, r.dano.total) : null;
  return {
    d20: r.d20,
    bonus: Math.trunc(bonus),
    total: r.teste.total,
    margem: r.margem,
    mult: r.mult,
    ameaca: r.critico,
    danoNormal: r.dano ? (r.critico ? Math.max(0, danoSemCritico(r.dano, r.mult)) : total) : null,
    danoCritico: r.critico ? total : null,
    detalhe: r.dano ? partesDetalhe(r.dano).map((p) => (p.t === 'txt' ? p.texto : p.valor)).join('').slice(0, 200) : '',
  };
}

/** A arma da ficha conta como mágica se tiver um encanto ou for uma arma específica. */
export function qualidadesDaArma(f: Ficha, armaId: string, cat: Catalogo): string[] {
  const magica =
    cat.itensMagicos[armaId]?.categoria === 'arma_especifica' ||
    f.armas.some((e) => e.id === armaId && e.mods.some((m) => cat.itensMagicos[m]?.categoria === 'encanto_arma'));
  return magica ? ['magico'] : [];
}

export function ataqueDaFicha(a: AtaqueCalculado, f: Ficha, cat: Catalogo, rng: Rng = Math.random): AtaqueDeclarado {
  return {
    chave: a.chave,
    arma: a.nome,
    dano: a.dano,
    critico: a.critico,
    tipos: tiposDeTexto(a.tipoDano),
    qualidades: qualidadesDaArma(f, a.armaId, cat),
    ...(a.aDistancia ? { projetil: projetilDaArma(`${a.armaId} ${a.nome}`) } : {}),
    ...(a.notaCondicao ? { nota: a.notaCondicao } : {}),
    rolagem: rolarAtaqueCombate(a.teste.total, a.dano, a.critico, rng),
  };
}

export function ataqueDaAmeaca(a: AtaqueAmeaca, rng: Rng = Math.random, aDistancia = false, nota?: string): AtaqueDeclarado {
  const bonus = Number(a.bonus.replace('−', '-').replace(/^\+/, '')) || 0;
  return {
    chave: a.nome,
    arma: a.nome,
    dano: a.dano,
    critico: a.critico,
    tipos: tiposDeTexto(a.tipoDano),
    qualidades: [],
    ...(aDistancia ? { projetil: projetilDaArma(a.nome) } : {}),
    ...(nota ? { nota } : {}),
    rolagem: rolarAtaqueCombate(bonus, a.dano, a.critico, rng),
  };
}

/** Expressão de dano utilizável? (dano "—" não causa nada automaticamente) */
export const temDano = (expr: string) => rolar(expr.trim(), () => 0).ok;

const obj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const inteiro = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const danoOuNulo = (v: unknown) => (v === null || v === undefined ? null : inteiro(v, 0, MAX_DANO) ? v : undefined);

export function ataqueDeclaradoDeJson(v: unknown): AtaqueDeclarado | null {
  if (!obj(v) || !obj(v.rolagem)) return null;
  const r = v.rolagem;
  const normal = danoOuNulo(r.danoNormal);
  const crit = danoOuNulo(r.danoCritico);
  if (!inteiro(r.d20, 1, 20) || !inteiro(r.bonus, -1000, 1000) || !inteiro(r.total, -1000, 1020) || !inteiro(r.margem, 2, 20) || !inteiro(r.mult, 1, 10) || normal === undefined || crit === undefined) return null;
  const arma = texto(v.arma, 80).trim();
  const chave = texto(v.chave, 80);
  if (!arma || !chave) return null;
  return {
    chave,
    arma,
    dano: texto(v.dano, 60),
    critico: texto(v.critico, 12),
    tipos: Array.isArray(v.tipos) ? [...new Set(v.tipos.filter(ehTipoDano))] : [],
    qualidades: Array.isArray(v.qualidades) ? v.qualidades.filter((q): q is string => typeof q === 'string').slice(0, 8).map((q) => q.slice(0, 40)) : [],
    ...(ehProjetil(v.projetil) ? { projetil: v.projetil } : {}),
    ...(texto(v.nota, 200) ? { nota: texto(v.nota, 200) } : {}),
    rolagem: { d20: r.d20, bonus: r.bonus, total: r.total, margem: r.margem, mult: r.mult, ameaca: r.ameaca === true, danoNormal: normal, danoCritico: crit, detalhe: texto(r.detalhe, 200) },
  };
}
