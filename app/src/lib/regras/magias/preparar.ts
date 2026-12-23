// Magia + aprimoramentos escolhidos -> o efeito que vai ser lançado e o custo em PM (TS puro).
// Livro Básico, "Aprimoramentos" (p. 171): "aumenta" pode repetir; mudanças na mesma característica não acumulam;
// truque zera o custo e não combina com outros; alguns exigem um círculo.
import { somarDados } from './expressao';
import type { AprimoramentoCombate, Automacao, Efeito, MagiaComCombate, Muda, Soma } from './tipos';

/** índice do aprimoramento -> quantas vezes foi marcado */
export type Escolhas = Record<number, number>;

export interface Preparo {
  efeito: Efeito;
  automacao: Automacao;
  truque: boolean;
  /** PM antes de condições e reduções: base + aprimoramentos (0 se truque) */
  pm: number;
  /** PM a sacrificar (permanentes), além do custo; o app só avisa */
  sacrificioPm: number;
  /** aprimoramentos marcados que o mestre resolve */
  manuais: { indice: number; texto: string; vezes: number }[];
  /** combinações que o livro não permite: não lançar */
  erros: string[];
  avisos: string[];
}

export function podeRepetir(m: MagiaComCombate, i: number): boolean {
  const t = m.aprimoramentos?.[i]?.descricao ?? '';
  return /^aumenta /i.test(t) || /escolher este aprimoramento mais vezes/i.test(t);
}

export function circuloExigido(m: MagiaComCombate, i: number): number {
  const a = m.aprimoramentos?.[i] as { requer_circulo?: number } | undefined;
  return a?.requer_circulo ?? 0;
}

const efeitoBase = (m: MagiaComCombate): Efeito => {
  const { automacao: _a, nota: _n, aprimoramentos: _ap, sacrificio_pm: _s, agrava_magia: _g, ...e } = m.combate;
  return structuredClone({ ...e, alvos: e.alvos ?? { tipo: 'nenhum' } }) as Efeito;
};

/** Os campos da magia (alcance e duração em texto) entram no efeito quando nenhum aprimoramento mudou. */
export const alcanceDaMagia = (m: MagiaComCombate): Efeito['alcance'] => {
  const a = m.alcance === 'médio' ? 'medio' : m.alcance;
  return ['pessoal', 'toque', 'curto', 'medio', 'longo'].includes(a) ? (a as Efeito['alcance']) : undefined;
};

function aplicarMuda(e: Efeito, x: Muda): void {
  if (x.alcance) e.alcance = x.alcance;
  if (x.duracao) e.duracao = x.duracao;
  if (x.alvos) {
    const tipo = x.mantem_restricao ? e.alvos.restricao : undefined;
    e.alvos = structuredClone(x.alvos);
    // "1 humanoide" vale para cada um dos escolhidos
    if (tipo) e.alvos.restricao = e.alvos.n === 0 ? tipo.replace(/^1 /, '') : tipo;
  }
  if (x.restricao !== undefined) {
    if (x.restricao) e.alvos.restricao = x.restricao;
    else delete e.alvos.restricao;
  }
  if (x.area !== undefined) x.area ? (e.area = { ...x.area }) : delete e.area;
  if (x.resistencia !== undefined) x.resistencia ? (e.resistencia = { ...x.resistencia }) : delete e.resistencia;
  if (x.condicoes) e.condicoes = structuredClone(x.condicoes);
  if (x.dano) e.dano = structuredClone(x.dano);
  if (x.tipo_dano) for (const d of [...(e.dano ?? []), ...(e.dano_se_passar ?? []), ...(e.rajadas ?? []).flatMap((r) => r.dano)]) d.tipo = x.tipo_dano;
  if (x.pv_temp) e.pv_temp = x.pv_temp;
  if (x.projeteis) e.projeteis = x.projeteis;
  if (x.remove) e.remove = structuredClone(x.remove);
}

/** Só soma no que o efeito tem. Devolve false se o aprimoramento não achou onde entrar. */
function aplicarSoma(e: Efeito, x: Soma, vezes: number): boolean {
  let usou = false;
  const emDano = (lista: Efeito['dano'], acrescimos: Soma['dano']) => {
    for (const a of acrescimos ?? []) {
      const d = lista?.[a.parte];
      if (d) {
        d.dados = somarDados(d.dados, a.dados, vezes);
        usou = true;
      }
    }
  };
  emDano(e.dano, x.dano);
  for (const r of e.rajadas ?? []) emDano(r.dano, x.dano);
  emDano(e.dano_se_passar, x.dano_se_passar);
  emDano(e.alternativa?.dano, x.alternativa_dano);
  if (x.cura && e.cura) (e.cura = { dados: somarDados(e.cura.dados, x.cura, vezes) }), (usou = true);
  if (x.pv_temp && e.pv_temp) (e.pv_temp = somarDados(e.pv_temp, x.pv_temp, vezes)), (usou = true);
  if (x.alvos && e.alvos.tipo === 'criaturas') {
    if (e.alvos.n) e.alvos.n += x.alvos * vezes;
    usou = true;
  }
  if (x.area_m && e.area) (e.area.m += x.area_m * vezes), (usou = true);
  if (x.condicoes) (e.condicoes = [...(e.condicoes ?? []), ...structuredClone(x.condicoes)]), (usou = true);
  if (x.remove) (e.remove = structuredClone(x.remove)), (usou = true);
  return usou;
}

export function preparar(m: MagiaComCombate, escolhas: Escolhas = {}, circuloMax = 5): Preparo {
  const erros: string[] = [];
  const avisos: string[] = [];
  const lista = m.aprimoramentos ?? [];
  const marcados = Object.entries(escolhas)
    .map(([i, v]) => ({ i: +i, vezes: Math.min(99, Math.max(0, Math.trunc(v) || 0)) }))
    .filter((x) => x.vezes > 0 && lista[x.i])
    .sort((a, b) => a.i - b.i);
  const truque = marcados.some((x) => lista[x.i].truque);
  if (truque && (marcados.length > 1 || marcados[0].vezes > 1)) erros.push('Um truque não pode ser usado com outros aprimoramentos.');
  for (const { i, vezes } of marcados) {
    if (vezes > 1 && !podeRepetir(m, i)) erros.push(`Aprimoramento ${i + 1}: só pode ser marcado uma vez.`);
    if (circuloExigido(m, i) > circuloMax) erros.push(`Aprimoramento ${i + 1}: exige o ${circuloExigido(m, i)}º círculo.`);
  }
  const pm = truque ? 0 : m.pm + marcados.reduce((s, x) => s + lista[x.i].custo_pm * x.vezes, 0);

  const regra = (i: number): AprimoramentoCombate => m.combate.aprimoramentos[i] ?? { t: 'manual' };
  let efeito = efeitoBase(m);
  let automacao = m.combate.automacao;
  const subs = marcados.filter((x) => regra(x.i).t === 'substitui');
  if (subs.length > 1) erros.push('Dois aprimoramentos que trocam o efeito não podem ser usados juntos.');
  if (subs.length) {
    efeito = structuredClone((regra(subs[0].i) as { efeito: Efeito }).efeito);
    automacao = 'auto';
  }
  const mudados = new Set<string>();
  const manuais: Preparo['manuais'] = [];
  for (const { i, vezes } of marcados) {
    const r = regra(i);
    if (r.t === 'manual') {
      manuais.push({ indice: i, texto: lista[i].descricao, vezes });
      if (automacao === 'auto') automacao = 'parcial';
    } else if (r.t === 'muda') {
      for (const k of Object.keys(r)) {
        if (k === 't' || k === 'mantem_restricao' || k === 'sacrificio_pm') continue;
        if (mudados.has(k)) erros.push('Mudanças na mesma característica da magia não acumulam.');
        mudados.add(k);
      }
      aplicarMuda(efeito, r);
    }
  }
  // as somas vêm depois das trocas: somam no que ficou
  for (const { i, vezes } of marcados) {
    const r = regra(i);
    if (r.t === 'soma' && !aplicarSoma(efeito, r, vezes)) {
      avisos.push(`Aprimoramento ${i + 1}: o mestre aplica (não entra na conta com esta combinação).`);
      if (automacao === 'auto') automacao = 'parcial';
    }
  }
  efeito.alcance ??= alcanceDaMagia(m);
  efeito.duracao ??= m.duracao;
  // o que o mestre resolve no lugar do efeito normal: fica só o custo e o texto
  if (marcados.some((x) => (regra(x.i) as { troca?: boolean }).troca)) {
    efeito = { alvos: { tipo: 'nenhum' }, alcance: efeito.alcance, duracao: efeito.duracao };
    automacao = 'manual';
    // nada é automático: aprimoramento pago não some, todos os marcados vão para o mestre com o texto
    manuais.splice(0, manuais.length, ...marcados.map(({ i, vezes }) => ({ indice: i, texto: lista[i].descricao, vezes })));
    avisos.length = 0;
  }
  // a exceção é da magia: vale também para o efeito trocado por um aprimoramento
  if (m.combate.agrava_magia) efeito.agrava_magia = true;
  const sacrificioPm = marcados.reduce((s, x) => s + (regra(x.i).sacrificio_pm ?? 0) * x.vezes, m.combate.sacrificio_pm ?? 0);
  return { efeito, automacao, truque, pm, sacrificioPm, manuais, erros: [...new Set(erros)], avisos };
}
