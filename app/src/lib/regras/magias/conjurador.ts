// Quem lança: CD, limite de PM, custo final e bônus que a ficha já tem (TS puro).
// Linhas do Referencia_Tormenta20.md: CD ~52756; limite de PM ~52308 ("nível na classe que fornece a habilidade";
// raça/poderes gerais: nível do personagem); reduções de custo não acumulam e não passam de 1 PM (~52593).
import { classeBaseId, magiaDaClasse } from '../classes';
import { circulosAbencoados } from '../poderesConta';
import { contaCondicoes } from '../condicoesConta';
import { daMagia } from '../itensConta';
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
  /** reduções que acumulam (Foco em Magia) */
  acumulada?: number;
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
  const servem = d.conjuradores.filter((c) => {
    const magias = cat.classes[c.classe]?.magias;
    return c.circuloMax >= m.circulo && (magias ? magiaDaClasse(magias, m, circulosAbencoados(f, cat.classes[c.classe])) : m.tradicao === c.tradicao || m.tradicao === 'universal');
  });
  // dada por poder, origem ou raça (F2b): a classe só vale se servir; senão o atributo do texto e o nível do personagem
  const dada = d.magias.find((x) => x.id === m.id && x.concedida)?.concedida;
  const racial = dada ? !!dada.racial : d.magias.some((x) => x.id === m.id && x.nome.endsWith('(racial)')) && !f.magiasIds.includes(m.id);
  const podem = dada || servem.length ? servem : d.conjuradores;
  const cj = racial ? undefined : [...podem].sort((a, b) => (b.cd ?? 0) - (a.cd ?? 0))[0];
  const atributo = cj ? cj.atributo : (dada?.atributo ?? ATRIBUTO_RACIAL[m.id] ?? 'car');
  const valorAtributo = atributo ? d.atributos[atributo].total : 0;
  const circuloMax = cj ? cj.circuloMax : m.circulo;
  const simulada = !!cj && !!cat.classes[cj.classe]?.magias?.simuladas;
  const arcana = !simulada && (m.tradicao === 'arcana' || cj?.tradicao === 'arcana');

  let cd = 10 + Math.floor(d.nivel / 2) + valorAtributo;
  let limitePm = cj ? cj.nivelClasse : d.nivel;
  let bonusDano = 0;
  /** vale para esta magia: a escola, o tipo de dano, a classe que lança */
  const escola = d.poderes?.escolaDe?.[m.id] ?? m.escola;
  const serve = (x: { magias?: string[]; escolas?: string[]; classe?: string; teste?: string; tipoDano?: string; tradicao?: string; circuloAte?: number }) =>
    (!x.magias || x.magias.includes(m.id)) && (!x.escolas || x.escolas.includes(escola)) && (!x.classe || classeBaseId(x.classe, cat) === classeBaseId(cj?.classe, cat)) && (!x.teste || x.teste === m.combate?.resistencia?.pericia) &&
    (x.circuloAte === undefined || m.circulo <= x.circuloAte) && (!x.tipoDano || !!m.combate?.dano?.some((y) => y.tipo === x.tipoDano)) && (!x.tradicao || x.tradicao === (m.tradicao === 'universal' ? cj?.tradicao : m.tradicao));
  for (const x of (simulada ? [] : d.poderes?.cdMagia ?? [])) {
    if (!serve(x)) continue;
    cd += x.valor;
    notas.push(`${x.rotulo}: CD +${x.valor}`);
  }
  if (livro && !simulada && tem('fortalecimento-arcano')) {
    const v = circuloMax >= 4 ? 2 : 1;
    cd += v;
    notas.push(`Fortalecimento Arcano: CD +${v}`);
  }
  if (livro && !simulada && tem('magia-ilimitada') && valorAtributo > 0) {
    limitePm += valorAtributo;
    notas.push(`Magia Ilimitada: limite de PM +${valorAtributo}`);
  }
  if (livro && !simulada && tem('arcano-de-batalha') && valorAtributo > 0) {
    bonusDano += valorAtributo;
    notas.push(`Arcano de Batalha: dano +${valorAtributo}`);
  }
  // esotéricos e itens em uso (cajado, varinha, orbe, medalhão): entram sozinhos, com o nome na nota
  const quem = { classe: classeBaseId(cj?.classe, cat), tradicao: cj?.tradicao ?? m.tradicao };
  const itens = simulada ? undefined : d.magiaItens;
  for (const x of daMagia(itens, 'cd', quem, livro)) {
    cd += x.valor;
    notas.push(`${x.fonte}: CD +${x.valor}`);
  }
  for (const x of daMagia(itens, 'limite', quem, livro)) {
    limitePm += x.valor;
    notas.push(`${x.fonte}: limite de PM +${x.valor}`);
  }
  let doItem = 0;
  for (const x of daMagia(itens, 'custo', quem, livro, m.alcance)) {
    doItem = Math.max(doItem, -x.valor);
    notas.push(`${x.fonte}: custo ${x.valor} PM`);
  }
  // poderes (F2b): o que é passivo segue o livro à risca; o que o jogador liga vale sempre
  let doPoder = 0;
  let acumulada = 0;
  if (livro && !simulada) {
    for (const x of d.poderes?.custoMagia ?? []) {
      if ((x.magia && x.magia !== m.id) || !serve(x)) continue;
      if (x.cumulativo) acumulada -= x.valor;
      else doPoder = Math.max(doPoder, -x.valor);
      notas.push(`${x.fonte}: custo ${x.valor} PM${x.cumulativo ? ' (acumula)' : ''}`);
    }
  }
  for (const x of simulada ? [] : d.poderes?.danoMagia ?? []) {
    if (!serve(x)) continue;
    bonusDano += x.valor;
    notas.push(`${x.rotulo}: dano +${x.valor}`);
  }
  cd += ajustes.cd ?? 0;
  limitePm += ajustes.limitePm ?? 0;
  bonusDano += ajustes.dano ?? 0;
  if (!simulada && d.poderes?.limiteDobro) {
    limitePm *= 2;
    notas.push('Celebrar Ritual: limite de PM dobrado (execução de 1 hora; T$ 10 por PM)');
  }
  const custoExtra = contaCondicoes(f.condicoes, cat, livro).custoPm;
  const completo = !!cj && !simulada && !!d.poderes?.metadeClasses.includes(classeBaseId(cj.classe, cat));
  const metade = (livro && arcana && tem('alta-arcana')) || completo;
  if (metade) notas.push(completo ? 'Artista Completo: custo pela metade' : 'Alta Arcana: custo pela metade');
  const tradicao = m.tradicao !== 'universal' ? m.tradicao : (cj?.tradicao ?? null);
  return { tradicao, nivel: d.nivel, circuloMax, atributo, valorAtributo, cd, limitePm, custoExtra, reducao: Math.max(0, ajustes.reducao ?? 0, doItem, doPoder), ...(acumulada ? { acumulada } : {}), metade, bonusDano, notas };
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
export function custoPm(pm: number, pmMagia: number, c: Pick<Conjuracao, 'custoExtra' | 'reducao' | 'acumulada' | 'metade' | 'limitePm'>): Custo {
  if (pm <= 0) return { total: 0, dentroDoLimite: true };
  const conta = (v: number) => {
    let t = Math.max(1, v + c.custoExtra - c.reducao - (c.acumulada ?? 0));
    if (c.metade) t = Math.max(1, Math.floor(t / 2));
    return t;
  };
  const total = conta(pm);
  return { total, dentroDoLimite: total <= c.limitePm || total <= conta(pmMagia) };
}
