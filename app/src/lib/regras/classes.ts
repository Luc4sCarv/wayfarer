import { ATRIBUTOS, type AtributoId, type Catalogo, type Classe, type Efeito, type Magia } from './tipos';

/** Identidade para regras comuns. A ficha e o catálogo continuam usando o ID escolhido. */
export function classeBaseId(classe: string | Pick<Classe, 'id' | 'variante_de'> | null | undefined, cat?: Pick<Catalogo, 'classes'>): string {
  if (typeof classe === 'string') return cat?.classes[classe]?.variante_de ?? classe;
  return classe?.variante_de ?? classe?.id ?? '';
}

export function classesEmOrdem<T extends Classe>(classes: T[]): T[] {
  if (!classes.some((c) => c.variante_de)) return classes;
  const ordem = new Map(classes.map((c, i) => [c.id, i]));
  return [...classes].sort((a, b) => (ordem.get(classeBaseId(a)) ?? ordem.get(a.id)!) - (ordem.get(classeBaseId(b)) ?? ordem.get(b.id)!) || Number(!!a.variante_de) - Number(!!b.variante_de));
}

export const temCaminhoArcanista = (classe: (Pick<Classe, 'id' | 'variante_de'> & Partial<Pick<Classe, 'habilidades'>>) | undefined) =>
  classeBaseId(classe) === 'arcanista' && (!classe?.variante_de || !!classe.habilidades?.some((h) => h.id === 'caminho-do-arcanista'));

export const escolheEscolas = (classe: Classe | undefined) =>
  !!classe?.magias && ['bardo', 'druida'].includes(classeBaseId(classe));

/** Círculo máximo de magia da classe neste nível dela (0 = não conjura). */
export function circuloDaClasse(classe: Classe, nivelClasse: number): number {
  if (!classe.magias) return 0;
  const circulos = Object.entries(classe.magias.circulos_por_nivel).filter(([n]) => Number(n) <= nivelClasse).map(([, c]) => c);
  return circulos.length ? Math.max(...circulos) : 0;
}

/** `divinas`: círculos de magia divina que esta ficha aprende como se fossem da classe (Linhagem Abençoada). */
export function magiaDaClasse(c: NonNullable<Classe['magias']>, m: Pick<Magia, 'tradicao' | 'escola'> & Partial<Pick<Magia, 'circulo'>>, divinas?: readonly number[]): boolean {
  const escola = m.escola?.toLowerCase() ?? '';
  return (m.tradicao === c.tradicao || m.tradicao === 'universal' || (m.tradicao === 'divina' && (!!c.escolas_divinas?.includes(escola) || !!divinas?.includes(m.circulo ?? 0))))
    && (!c.escolas_permitidas || c.escolas_permitidas.includes(escola))
    && !c.escolas_proibidas?.includes(escola);
}

export const atributoDeConjuracao = (classe: Classe | undefined) => ATRIBUTOS.find((a) => a === classe?.magias?.atributo);

export const proibidaDevocao = (classe: Classe | undefined, deus?: string) =>
  classe?.devocao_proibida === 'todos' || (!!deus && !!classe?.devocao_proibida?.includes(deus));

export const recebeConcedidosDobro = (classe: Classe | undefined) =>
  ['clerigo', 'druida', 'paladino', 'frade'].includes(classeBaseId(classe)) && !proibidaDevocao(classe);

/** Clérigo e Frade (Deuses de Arton, p. 41) cultuam qualquer deus maior, ou o Panteão. */
export const devotoDeQualquerDeus = (classeId: string) => ['clerigo', 'frade'].includes(classeBaseId(classeId));

/** Só reescreve referências a atributos dos efeitos, incluindo fórmulas e dados. */
export function trocarAtributos(efeitos: Efeito[], troca: Classe['atributos_poderes']): Efeito[] {
  if (!troca) return efeitos;
  const atributo = (id: string) => Object.hasOwn(troca, id) ? troca[id as AtributoId] ?? id : id;
  function trocar(valor: unknown, campo?: string): unknown {
    if (Array.isArray(valor)) return valor.map((x) => trocar(x));
    if (valor && typeof valor === 'object') return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, trocar(v, k)]));
    if (typeof valor !== 'string') return valor;
    if (campo === 'rolar') return valor.replace(/\{(\w+)\}/g, (_, id: string) => `{${atributo(id)}}`);
    return campo && ['atributo', 'cd', 'cd_bonus', 'teto_atributo', 'quantos'].includes(campo) ? atributo(valor) : valor;
  }
  return efeitos.map((e) => trocar(e) as Efeito);
}
