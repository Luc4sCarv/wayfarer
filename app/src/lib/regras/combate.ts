// Combate (TS puro): acerto, crítico, redução de dano, e aplicar/desfazer dano. Linhas citadas de Referencia_Tormenta20.md.
import { curaPv, danoPv, recuperaPm, type Pontos } from './pontos';
import type { Defesas, RD, TipoDano } from './defesas';

/**
 * Teste de ataque: acerta se total >= Defesa (~linha 53321). 20 natural sempre é sucesso e 1 natural sempre é falha
 * em qualquer teste (~linha 51774), e o ataque é um teste (~linha 53315).
 */
export function acertou(d20: number, total: number, defesa: number): boolean {
  if (d20 === 20) return true;
  if (d20 === 1) return false;
  return total >= defesa;
}

/** O que a rolagem de um ataque traz. O crítico só se decide contra a Defesa, por isso vão os dois danos. */
export interface RolagemCombate {
  d20: number;
  bonus: number;
  total: number;
  /** margem de ameaça da arma (20 se não houver) */
  margem: number;
  mult: number;
  /** d20 natural na margem (vira crítico só se acertar) */
  ameaca: boolean;
  /** null = o dano da arma não é uma expressão de dados */
  danoNormal: number | null;
  /** só quando `ameaca`: dados multiplicados, bônus fixos não (~linha 53418) */
  danoCritico: number | null;
  /** texto dos dados do dano rolado, ex.: "(5+7)+3" */
  detalhe: string;
  /** quanto do dano veio do extra, que não multiplica (ausente = 0) */
  extra?: number;
  /** a parte do extra com tipo próprio (null = sem tipo): defesas de tipo contam à parte; também não multiplica */
  parte?: ParteTipada;
}
export interface ParteTipada {
  valor: number;
  tipo: TipoDano | null;
}

/** ~linha 53397: "Você faz um acerto crítico quando acerta um ataque rolando um valor igual ou maior que a margem". */
export const ehCritico = (r: Pick<RolagemCombate, 'ameaca'>, acerto: boolean) => acerto && r.ameaca;

/** Uma RD que se aplica ao dano: `tipo` é o tipo escolhido para o ataque (null = sem tipo). */
export function rdSeAplica(r: RD, tipo: TipoDano | null, qualidades: readonly string[]): boolean {
  if (r.tipos.length && (!tipo || !r.tipos.includes(tipo))) return false;
  return !r.exceto.some((x) => x === tipo || qualidades.includes(x));
}

/**
 * Acúmulo de RD ("Acumulando Efeitos", ~linhas 52588-52605): habilidades diferentes somam, a mesma habilidade não;
 * itens não somam entre si, magias também não; fontes de origens diferentes somam.
 */
export function somarRd(lista: readonly RD[]): number {
  const habilidades = new Map<string, number>();
  let item = 0;
  let magia = 0;
  lista.forEach((r, i) => {
    if (r.origem === 'item') item = Math.max(item, r.valor);
    else if (r.origem === 'magia') magia = Math.max(magia, r.valor);
    else {
      const chave = r.fonte ?? `#${i}`;
      habilidades.set(chave, Math.max(habilidades.get(chave) ?? 0, r.valor));
    }
  });
  return item + magia + [...habilidades.values()].reduce((s, v) => s + v, 0);
}

/** A conta explicável do dano. */
export interface ContaDano {
  /** dano rolado (já com o crítico, se houve) */
  rolado: number;
  /** o crítico foi aplicado ao dano */
  critico: boolean;
  /** era crítico, mas o alvo é imune: vale o dano normal (~linha 53421) */
  imuneCritico: boolean;
  tipo: TipoDano | null;
  imune: boolean;
  /** só uma parte do dano foi barrada por imunidade: os tipos e quanto eles tiraram */
  imuneA?: { tipos: TipoDano[]; valor: number };
  /** +50% da vulnerabilidade */
  vulnerabilidade: number;
  /** quanto a RD descontou */
  rd: number;
  final: number;
}

/**
 * Vulnerabilidade: +50%, arredondando para baixo (15 -> 22, ~linha 53252). Ordem com a RD: o livro não diz;
 * aqui a vulnerabilidade entra antes (aumenta o dano sofrido) e a RD ignora parte do total.
 */
export function aplicarDefesas(dano: number, tipo: TipoDano | null, qualidades: readonly string[], d: Defesas): { imune: boolean; vulnerabilidade: number; rd: number; final: number } {
  const base = Math.max(0, Math.trunc(dano));
  if (tipo && d.imunidades.includes(tipo)) return { imune: true, vulnerabilidade: 0, rd: 0, final: 0 };
  const vulnerabilidade = tipo && d.vulnerabilidades.includes(tipo) ? Math.floor(base / 2) : 0;
  const rd = Math.min(base + vulnerabilidade, somarRd(d.rd.filter((r) => rdSeAplica(r, tipo, qualidades))));
  return { imune: false, vulnerabilidade, rd, final: base + vulnerabilidade - rd };
}

/**
 * Dano de dois tipos no mesmo golpe (1d8 de corte + 2d6 de fogo): imunidade, vulnerabilidade e RD de um tipo só valem para
 * aquela parte; a RD que vale para as duas desconta uma vez só (como nas magias de dois tipos).
 */
export function aplicarDefesasEmDuas(a: ParteTipada, b: ParteTipada, qualidades: readonly string[], d: Defesas): Pick<ContaDano, 'imune' | 'imuneA' | 'vulnerabilidade' | 'rd' | 'final'> {
  const rds = (tipo: TipoDano | null) => d.rd.filter((r) => rdSeAplica(r, tipo, qualidades));
  const comum = somarRd(d.rd.filter((r) => rdSeAplica(r, a.tipo, qualidades) && rdSeAplica(r, b.tipo, qualidades)));
  const tipos: TipoDano[] = [];
  let barrado = 0, passa = 0, vulnerabilidade = 0, soDeUma = 0, resta = 0;
  for (const p of [a, b]) {
    const base = Math.max(0, Math.trunc(p.valor));
    if (!base) continue;
    if (p.tipo && d.imunidades.includes(p.tipo)) {
      if (!tipos.includes(p.tipo)) tipos.push(p.tipo);
      barrado += base;
      continue;
    }
    passa += base;
    const v = p.tipo && d.vulnerabilidades.includes(p.tipo) ? Math.floor(base / 2) : 0;
    vulnerabilidade += v;
    const corte = Math.min(base + v, Math.max(0, somarRd(rds(p.tipo)) - comum));
    soDeUma += corte;
    resta += base + v - corte;
  }
  const geral = Math.min(resta, comum);
  return { imune: barrado > 0 && passa === 0, ...(barrado && passa ? { imuneA: { tipos, valor: barrado } } : {}), vulnerabilidade, rd: soDeUma + geral, final: resta - geral };
}

export interface PedidoConta {
  rolagem: Pick<RolagemCombate, 'ameaca' | 'danoNormal' | 'danoCritico' | 'parte'>;
  acerto: boolean;
  tipos: readonly TipoDano[];
  qualidades: readonly string[];
  defesas: Defesas;
}

/**
 * O dano é calculado mesmo se errou (sem crítico); quem aplica só se acertou.
 * Ataque com mais de um tipo ("corte/perfuração"): o livro não diz; vale o tipo mais favorável ao atacante.
 */
export function calcularDano(p: PedidoConta): ContaDano {
  const seria = ehCritico(p.rolagem, p.acerto) && p.rolagem.danoCritico !== null;
  const critico = seria && !p.defesas.imuneCriticos;
  const rolado = Math.max(0, (critico ? p.rolagem.danoCritico : p.rolagem.danoNormal) ?? 0);
  let melhor: ContaDano | null = null;
  for (const tipo of p.tipos.length ? p.tipos : [null]) {
    const parte = p.rolagem.parte;
    // um redutor fixo pode ter comido até a parte de tipo próprio
    const dela = parte && parte.tipo !== tipo ? Math.min(rolado, Math.max(0, parte.valor)) : 0;
    const r = dela ? aplicarDefesasEmDuas({ valor: rolado - dela, tipo }, { valor: dela, tipo: parte!.tipo }, p.qualidades, p.defesas) : aplicarDefesas(rolado, tipo, p.qualidades, p.defesas);
    if (!melhor || r.final > melhor.final) melhor = { rolado, critico, imuneCritico: seria && !critico, tipo, ...r };
  }
  return melhor!;
}

// ---------- aplicar e desfazer ----------
export interface PontosAlvo {
  pv: Pontos;
  pm: Pontos;
}
/** O que saiu de cada lugar. */
export interface Retirado {
  pv: number;
  pvTemp: number;
  pm: number;
  pmTemp: number;
}
export const nadaRetirado = (): Retirado => ({ pv: 0, pvTemp: 0, pm: 0, pmTemp: 0 });

/** Dano em PV: temporários primeiro (~linha 29719). Devolve os pontos novos e exatamente o que saiu. */
export function aplicarDano(p: Pontos, pvMax: number, dano: number): { pontos: Pontos; retirado: Retirado } {
  const n = danoPv(p, pvMax, dano);
  return { pontos: n, retirado: { ...nadaRetirado(), pv: p.atual - n.atual, pvTemp: p.temp - n.temp } };
}

/**
 * Desfaz devolvendo a diferença (não o valor antigo: pode ter havido cura ou outro dano no meio).
 * Não passa do máximo (a cura do meio-tempo não vira PV extra).
 */
export function devolver(p: PontosAlvo, r: Retirado, pvMax: number, pmMax: number): PontosAlvo {
  const pv = curaPv(p.pv, pvMax, r.pv);
  const pm = recuperaPm(p.pm, pmMax, r.pm);
  return { pv: { atual: pv.atual, temp: pv.temp + r.pvTemp }, pm: { atual: pm.atual, temp: pm.temp + r.pmTemp } };
}
