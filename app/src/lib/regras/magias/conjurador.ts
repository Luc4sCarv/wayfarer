// Quem lança: CD, limite de PM, custo final e bônus que a ficha já tem (TS puro).
// Linhas do Referencia_Tormenta20.md: CD ~52756; limite de PM ~52308 ("nível na classe que fornece a habilidade";
// raça/poderes gerais: nível do personagem); reduções de custo não acumulam e não passam de 1 PM (~52593).
import { contaCondicoes } from '../condicoesConta';
import type { AtributoId, Catalogo, Derivados, Ficha } from '../tipos';
import type { MagiaComCombate } from './tipos';

export interface Conjuracao {
  /** arcana ou divina neste lançamento (null: magia universal sem classe que diga) */
  tradicao: string | null;
  nivel: number;
  circuloMax: number;
  atributo: AtributoId | null;
  valorAtributo: number;
  cd: number;
  /** o máximo de PM num lançamento (o custo sem aprimoramentos sempre pode) */
  limitePm: number;
  /** PM a mais por condições (alquebrado) */
  custoExtra: number;
  /** maior redução fixa que se aplica (reduções não acumulam) */
  reducao: number;
  /** Alta Arcana: metade, depois de tudo */
  metade: boolean;
  /** somado uma vez ao dano da magia */
  bonusDano: number;
  /** de onde veio cada número, para a tela mostrar */
  notas: string[];
}

/** Atributo das magias de raça (racas.json: "atributo-chave ..."); o resto das raças usa Carisma. */
const ATRIBUTO_RACIAL: Record<string, AtributoId> = { 'controlar-plantas': 'sab', escuridao: 'int' };

/** Ajustes que a ficha não sabe sozinha (esotérico empunhado, item alquímico): a tela pergunta ou o mestre dá. */
export interface Ajustes {
  cd?: number;
  limitePm?: number;
  reducao?: number;
  dano?: number;
}

export function conjuracao(f: Ficha, d: Derivados, cat: Catalogo, m: MagiaComCombate, ajustes: Ajustes = {}): Conjuracao {
  const livro = f.livroARisca !== false;
  const tem = (id: string) => d.habilidades.some((h) => h.id === id);
  const notas: string[] = [];
  // a classe que lança: tradição e círculo servem; entre várias, a de maior CD
  const servem = d.conjuradores.filter((c) => c.circuloMax >= m.circulo && (m.tradicao === c.tradicao || m.tradicao === 'universal'));
  const racial = d.magias.some((x) => x.id === m.id && x.nome.endsWith('(racial)')) && !f.magiasIds.includes(m.id);
  const cj = racial ? undefined : [...(servem.length ? servem : d.conjuradores)].sort((a, b) => (b.cd ?? 0) - (a.cd ?? 0))[0];
  const atributo = cj ? cj.atributo : (ATRIBUTO_RACIAL[m.id] ?? 'car');
  const valorAtributo = atributo ? d.atributos[atributo].total : 0;
  const circuloMax = cj ? cj.circuloMax : m.circulo;
  const arcana = m.tradicao === 'arcana' || cj?.tradicao === 'arcana';

  let cd = 10 + Math.floor(d.nivel / 2) + valorAtributo;
  let limitePm = cj ? cj.nivelClasse : d.nivel;
  let bonusDano = 0;
  if (livro && tem('fortalecimento-arcano')) {
    const v = circuloMax >= 4 ? 2 : 1;
    cd += v;
    notas.push(`Fortalecimento Arcano: CD +${v}`);
  }
  if (livro && tem('magia-ilimitada') && valorAtributo > 0) {
    limitePm += valorAtributo;
    notas.push(`Magia Ilimitada: limite de PM +${valorAtributo}`);
  }
  if (livro && tem('arcano-de-batalha') && valorAtributo > 0) {
    bonusDano += valorAtributo;
    notas.push(`Arcano de Batalha: dano +${valorAtributo}`);
  }
  cd += ajustes.cd ?? 0;
  limitePm += ajustes.limitePm ?? 0;
  bonusDano += ajustes.dano ?? 0;
  const custoExtra = contaCondicoes(f.condicoes, cat, livro).custoPm;
  const metade = livro && arcana && tem('alta-arcana');
  if (metade) notas.push('Alta Arcana: custo pela metade');
  const tradicao = m.tradicao !== 'universal' ? m.tradicao : (cj?.tradicao ?? null);
  return { tradicao, nivel: d.nivel, circuloMax, atributo, valorAtributo, cd, limitePm, custoExtra, reducao: Math.max(0, ajustes.reducao ?? 0), metade, bonusDano, notas };
}

export interface Custo {
  total: number;
  /** dentro do limite de PM por uso */
  dentroDoLimite: boolean;
}

/**
 * Custo final. `pmMagia` = PM da magia sem aprimoramentos; `pm` = com eles (preparar().pm; 0 no truque).
 * Arredonda para baixo, nunca abaixo de 1 (o truque continua 0).
 */
export function custoPm(pm: number, pmMagia: number, c: Pick<Conjuracao, 'custoExtra' | 'reducao' | 'metade' | 'limitePm'>): Custo {
  if (pm <= 0) return { total: 0, dentroDoLimite: true };
  const conta = (v: number) => {
    let t = Math.max(1, v + c.custoExtra - c.reducao);
    if (c.metade) t = Math.max(1, Math.floor(t / 2));
    return t;
  };
  const total = conta(pm);
  return { total, dentroDoLimite: total <= c.limitePm || total <= conta(pmMagia) };
}
