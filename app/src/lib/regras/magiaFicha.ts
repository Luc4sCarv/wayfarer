// Magia na ficha de um jogador (TS puro): a conta do dano com as defesas dele e o que entra/sai da ficha (PM, PV,
// PV temporários e condições). Tudo num registro só (o de danoFicha), para nunca aplicar duas vezes e dar para desfazer.
import { aplicarDano, type ContaDano } from './combate';
import { comSustentos, MAX_REGISTROS_DANO, registroDe, sustentosDaFicha, type RegistroDano } from './danoFicha';
import type { Defesas, TipoDano } from './defesas';
import { ehTipoDano } from './defesas';
import { danoNoAlvo, type ParteRolada } from './magias/resolver';
import { acrescentar, condicoesDe, remover, semOQuePos } from './magias/sustento';
import type { PericiaResistencia } from './magias/tipos';
import { curaPv, gastoPm } from './pontos';
import type { Catalogo, Ficha } from './tipos';

export interface TesteNoEfeito {
  pericia: PericiaResistencia;
  d20: number;
  total: number;
  cd: number;
  passou: boolean;
}

/** O que o jogador (alvo ou quem lança) aplica na ficha. */
export interface EfeitoMagiaJogador {
  nome: string;
  golpes: { partes: ParteRolada[]; dano: 'total' | 'metade' | 'anula'; teste?: TesteNoEfeito }[];
  cura?: number;
  pvTemp?: number;
  condicoes?: string[];
  remove?: { n: number; de: string[] };
  agravaMagia?: boolean;
  /** PM gastos (quem lança) */
  pm?: number;
  /** "Encerrar magia": os registros que acabaram (o `remove` que vem junto é para o app antigo) */
  encerra?: string[];
}

const obj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const nat = (v: unknown) => (num(v) ? Math.min(100_000, Math.max(0, Math.trunc(v))) : 0);
const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 40).slice(0, 20) : []);
const PERICIAS: readonly PericiaResistencia[] = ['fortitude', 'reflexos', 'vontade'];

/** Lê o efeito que chegou pela rede. null = não é um. */
export function efeitoMagiaDeJson(v: unknown): EfeitoMagiaJogador | null {
  if (!obj(v) || typeof v.nome !== 'string' || !Array.isArray(v.golpes)) return null;
  const golpes = v.golpes.slice(0, 12).flatMap((g): EfeitoMagiaJogador['golpes'] => {
    if (!obj(g) || !Array.isArray(g.partes) || (g.dano !== 'total' && g.dano !== 'metade' && g.dano !== 'anula')) return [];
    const partes = g.partes.slice(0, 8).flatMap((p): ParteRolada[] => (obj(p) && ehTipoDano(p.tipo) && num(p.valor) ? [{ tipo: p.tipo, valor: nat(p.valor), dados: typeof p.dados === 'string' ? p.dados.slice(0, 120) : '', ...(p.nao_letal === true ? { nao_letal: true } : {}) }] : []));
    const t = obj(g.teste) && PERICIAS.includes(g.teste.pericia as PericiaResistencia) ? (g.teste as unknown as TesteNoEfeito) : undefined;
    return [{ partes, dano: g.dano, ...(t ? { teste: { pericia: t.pericia, d20: nat(t.d20), total: num(t.total) ? Math.trunc(t.total) : 0, cd: nat(t.cd), passou: t.passou === true } } : {}) }];
  });
  const remove = obj(v.remove) ? { n: nat(v.remove.n), de: ids(v.remove.de) } : undefined;
  const condicoes = ids(v.condicoes);
  const encerra = ids(v.encerra);
  return {
    ...(encerra.length ? { encerra } : {}),
    nome: v.nome.slice(0, 80),
    golpes,
    ...(nat(v.cura) ? { cura: nat(v.cura) } : {}),
    ...(nat(v.pvTemp) ? { pvTemp: nat(v.pvTemp) } : {}),
    ...(condicoes.length ? { condicoes } : {}),
    ...(remove?.de.length ? { remove } : {}),
    ...(v.agravaMagia === true ? { agravaMagia: true } : {}),
    ...(nat(v.pm) ? { pm: nat(v.pm) } : {}),
  };
}

/** Um dano por golpe (cada um paga a RD), já com o resultado do teste. */
export function contaDaMagiaNaFicha(m: EfeitoMagiaJogador, defesas: Defesas): ContaDano {
  const c: ContaDano = { rolado: 0, critico: false, imuneCritico: false, tipo: null, imune: m.golpes.length > 0, vulnerabilidade: 0, rd: 0, final: 0 };
  for (const g of m.golpes) {
    const r = danoNoAlvo(g.partes, { pericia: 'reflexos', efeito: 'anula', dano: g.dano }, true, defesas);
    c.rolado += r.rolado;
    c.vulnerabilidade += r.vulnerabilidade;
    c.rd += r.rd;
    c.final += r.final;
    c.imune &&= r.partes.every((p) => p.imune);
    c.tipo ??= (g.partes.map((p) => p.tipo).find(ehTipoDano) as TipoDano | undefined) ?? null;
  }
  return c;
}

export const agravaDoCatalogo = (cat: Catalogo) => (id: string) => (cat.condicoes[id] as unknown as { agrava_para?: string } | undefined)?.agrava_para;

/**
 * Aplica: tira as condições que a magia remove, depois o dano, a cura, os PV temporários, o PM e as condições novas.
 * `dano` é o valor que o jogador aceitou (a conta ou o que ele corrigiu).
 */
export function aplicarMagiaNaFicha(f: Ficha, id: string, m: EfeitoMagiaJogador, dano: number, ajustado: boolean, pvMax: number, pmMax: number, cat: Catalogo): { ficha: Ficha; registro: RegistroDano; repetido: boolean } {
  const ja = registroDe(f, id);
  if (ja) return { ficha: f, registro: ja, repetido: true };
  if (m.encerra) return encerrarNaFicha(f, id, m.encerra, cat);
  let n: Ficha = { ...f };
  const registro: RegistroDano = { id, final: Math.max(0, Math.trunc(dano)), ajustado, pv: 0, pvTemp: 0, desfeito: false };

  let pv = { atual: f.pvAtual ?? pvMax, temp: f.pvTemp ?? 0 };
  const doDano = aplicarDano(pv, pvMax, registro.final);
  pv = doDano.pontos;
  registro.pv = doDano.retirado.pv;
  registro.pvTemp = doDano.retirado.pvTemp;
  if (m.cura) {
    const curado = curaPv(pv, pvMax, m.cura);
    if (curado.atual > pv.atual) registro.curado = curado.atual - pv.atual;
    pv = curado;
  }
  // PV temporários de fontes diferentes não se somam: vale o maior
  if (m.pvTemp && m.pvTemp > pv.temp) {
    registro.pvTempDado = m.pvTemp - pv.temp;
    pv = { ...pv, temp: m.pvTemp };
  }
  if (registro.final || m.cura || m.pvTemp) {
    n.pvAtual = pv.atual >= pvMax ? null : pv.atual;
    n.pvTemp = pv.temp;
  }

  if (m.pm) {
    const antes = { atual: f.pmAtual ?? pmMax, temp: f.pmTemp ?? 0 };
    const depois = gastoPm(antes, m.pm);
    registro.pm = antes.atual - depois.atual;
    registro.pmTemp = antes.temp - depois.temp;
    n.pmAtual = depois.atual >= pmMax ? null : depois.atual;
    n.pmTemp = depois.temp;
  }

  const tem = m.remove ? m.remove.de.filter((c) => f.condicoes.includes(c)) : [];
  const removidas = m.remove?.n ? tem.slice(0, m.remove.n) : tem;
  if (removidas.length || m.condicoes?.length) {
    const agrava = agravaDoCatalogo(cat);
    const l = acrescentar(remover(sustentosDaFicha(f, agrava), id, removidas), id, m.condicoes ?? [], agrava, m.agravaMagia);
    n = comSustentos(n, l);
    const deu = condicoesDe(l, id);
    if (deu.length) registro.condicoes = deu;
  }

  n.danosCombate = [...(f.danosCombate ?? []), registro].slice(-MAX_REGISTROS_DANO);
  return { ficha: n, registro, repetido: false };
}

/**
 * Encerrar magia: os registros `fim` deixam de sustentar condição e saem os PV temporários que deram. O que outra magia
 * ou outra fonte sustenta continua. Dano, cura e PM ficam.
 */
function encerrarNaFicha(f: Ficha, id: string, fim: readonly string[], cat: Catalogo): { ficha: Ficha; registro: RegistroDano; repetido: boolean } {
  const registro: RegistroDano = { id, final: 0, ajustado: false, pv: 0, pvTemp: 0, desfeito: false };
  const acaba = (quem: string) => fim.includes(quem);
  const todos = f.danosCombate ?? [];
  const temp = todos.reduce((s, r) => s + (acaba(r.id) && !r.desfeito ? (r.pvTempDado ?? 0) : 0), 0);
  const n = comSustentos(f, semOQuePos(sustentosDaFicha(f, agravaDoCatalogo(cat)), acaba));
  if (temp) n.pvTemp = Math.max(0, (f.pvTemp ?? 0) - temp);
  const semTemp = todos.map((r) => {
    if (!acaba(r.id) || r.desfeito || !r.pvTempDado) return r;
    const { pvTempDado: _t, ...resto } = r;
    return resto;
  });
  n.danosCombate = [...semTemp, registro].slice(-MAX_REGISTROS_DANO);
  return { ficha: n, registro, repetido: false };
}
