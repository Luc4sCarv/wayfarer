import { classeBaseId } from './classes';
// `escolher` com `de: "poder"` (efeito `poder_escolhido`): uma habilidade dá um poder à escolha, geral, de outra
// classe ou de origem (Cavaleiro Sagrado, Ambição Herdada). O valor gravado em `ficha.escolhasPoder` é o id do poder
// geral, `classe:<classe>:<poder>` ou `origem:<origem>`. TypeScript puro.
import { niveisEfetivos, nivelTotal } from './niveis';
import type { Catalogo, DoLivro, Efeito, Ficha, Prereq } from './tipos';

export interface PedidoDePoder {
  chave?: string;
  de: string;
  rotulo: string;
  /** de onde o poder pode vir */
  fontes?: ('geral' | 'classe' | 'origem' | 'habilidade')[];
  /** só estas categorias de poder geral */
  categorias?: string[];
  /** só destas classes; sem o campo, as classes que o personagem não tem */
  classes?: string[];
  /** das classes que o personagem tem, com pelo menos este nível nela (Cosmopolita, Futura Lenda) */
  minhas?: number;
  /** menos estas categorias de poder geral */
  sem_categorias?: string[];
  /** só estes poderes */
  entre?: string[];
  /** nível que conta nos pré-requisitos do poder de uma classe que o personagem não tem: o de quem dá + isto */
  nivel_mais?: number;
  /** só os poderes concedidos do deus desta escolha (Linhagem Abençoada) */
  concedido_de?: string;
  /** o pré-requisito não é cobrado ("sem precisar ser devoto") */
  livre?: boolean;
}

export interface DefDePoder {
  nome: string;
  descricao: string;
  categoria?: string;
  efeitos?: Efeito[];
  prerequisitos?: Prereq[];
  fonte?: DoLivro['fonte'];
  faltando?: string;
}

export interface PoderLido {
  valor: string;
  id: string;
  def: DefDePoder;
  /** classe dona, se for poder de classe */
  classe?: string;
  origemId?: string;
  /** habilidade de 1º nível de uma classe (Duplo Feérico), não poder */
  habilidade?: true;
}

export interface OpcaoDePoder {
  valor: string;
  rotulo: string;
  fonte?: DoLivro['fonte'];
  /** classe do poder (para conferir o pré-requisito com o nível emprestado) */
  classe?: string;
  /** o que falta de pré-requisito (preenchido por quem calcula a ficha) */
  falta?: string[];
}

const fontesDe = (q: PedidoDePoder) => q.fontes ?? ['geral'];

/** A chave em `ficha.escolhasPoder` (a mesma de qualquer outra escolha de habilidade). */
export const chaveDoPedido = (q: PedidoDePoder, fonteId: string) => (q.chave ? `${fonteId}:${q.chave}` : fonteId);

export function lerPoderEscolhido(valor: string, cat: Catalogo): PoderLido | null {
  if (!valor) return null;
  const [a, b, c] = valor.split(':');
  if (a === 'classe') {
    const def = cat.classes[b]?.poderes.find((p) => p.id === c);
    return def ? { valor, id: def.id, def, classe: b } : null;
  }
  if (a === 'habilidade') {
    const def = cat.classes[b]?.habilidades.find((h) => h.id === c);
    return def ? { valor, id: def.id, def, classe: b, habilidade: true } : null;
  }
  if (a === 'origem') {
    const o = cat.origens[b];
    const u = o?.poder_unico;
    return u ? { valor, id: u.id, def: { ...u, ...(o.fonte ? { fonte: o.fonte } : {}), ...(o.faltando ? { faltando: o.faltando } : {}) }, origemId: b } : null;
  }
  const def = cat.poderes[valor];
  return def ? { valor, id: def.id, def } : null;
}

const minhasClasses = (f: Ficha, cat: Catalogo) => niveisEfetivos(f, nivelTotal(f, cat.xpPorNivel)).filter((n) => cat.classes[n.classe]);

const dePrimeiroNivel = (cat: Catalogo, classe: string) => cat.classes[classe]?.progressao.find((l) => l.nivel === 1)?.habilidades ?? [];

/** O pedido aceita este poder? */
export function pedidoAceita(q: PedidoDePoder, p: PoderLido, f: Ficha, cat: Catalogo): boolean {
  if (p.def.faltando || (q.entre && !q.entre.includes(p.id))) return false;
  if (p.habilidade) return fontesDe(q).includes('habilidade') && dePrimeiroNivel(cat, p.classe!).includes(p.id) && !minhasClasses(f, cat).some((n) => classeBaseId(n.classe, cat) === classeBaseId(p.classe, cat));
  if (p.classe) {
    // o Aumento de Atributo pede o atributo, que só a vaga de poder da classe guarda
    if (!fontesDe(q).includes('classe') || p.id === 'aumento-de-atributo') return false;
    if (q.minhas) return minhasClasses(f, cat).some((n) => n.classe === p.classe && n.nivel >= q.minhas!);
    const base = classeBaseId(p.classe, cat);
    return q.classes ? q.classes.some((id) => classeBaseId(id, cat) === base) : !minhasClasses(f, cat).some((n) => classeBaseId(n.classe, cat) === base);
  }
  if (p.origemId) return fontesDe(q).includes('origem');
  if (q.concedido_de) return !!cat.deuses[f.escolhasPoder?.[q.concedido_de]?.[0] ?? '']?.poderes_concedidos.includes(p.id);
  return fontesDe(q).includes('geral') && p.def.categoria !== 'concedido' && (!q.categorias || q.categorias.includes(p.def.categoria ?? '')) && !q.sem_categorias?.includes(p.def.categoria ?? '');
}

const porRotulo = (a: OpcaoDePoder, b: OpcaoDePoder) => a.rotulo.localeCompare(b.rotulo, 'pt-BR');

/** Tudo que o pedido aceita, na ordem gerais, de classe, de origem. */
export function poderesParaEscolher(q: PedidoDePoder, f: Ficha, cat: Catalogo): OpcaoDePoder[] {
  const listar = (valores: string[], nome: (p: PoderLido) => string) =>
    valores
      .map((v) => lerPoderEscolhido(v, cat))
      .filter((p): p is PoderLido => !!p && pedidoAceita(q, p, f, cat))
      .map((p) => ({ valor: p.valor, rotulo: nome(p), ...(p.def.fonte ? { fonte: p.def.fonte } : {}), ...(p.classe ? { classe: p.classe } : {}) }))
      .sort(porRotulo);
  const de = fontesDe(q);
  return [
    ...(de.includes('geral') ? listar(Object.keys(cat.poderes), (p) => p.def.nome) : []),
    ...(de.includes('classe') ? listar((q.minhas ? minhasClasses(f, cat).map((n) => cat.classes[n.classe]) : Object.values(cat.classes).filter((c) => !c.variante_de && !c.faltando)).flatMap((c) => c.poderes.map((p) => `classe:${c.id}:${p.id}`)), (p) => `${p.def.nome} (${cat.classes[p.classe!].nome})`) : []),
    ...(de.includes('habilidade') ? listar(Object.values(cat.classes).filter((c) => !c.variante_de && !c.faltando).flatMap((c) => dePrimeiroNivel(cat, c.id).map((h) => `habilidade:${c.id}:${h}`)), (p) => `${p.def.nome} (${cat.classes[p.classe!].nome})`) : []),
    ...(de.includes('origem') ? listar(Object.values(cat.origens).filter((o) => o.poder_unico).map((o) => `origem:${o.id}`), (p) => `${p.def.nome} (origem ${cat.origens[p.origemId!].nome})`) : []),
  ];
}

export interface FonteDePedido {
  nome: string;
  /** nível na classe que dá a habilidade (0: raça, origem...) */
  nivelClasse: number;
  classe?: string;
  efeitos: Efeito[];
  id: string;
}

export interface PoderConcedidoPorEscolha {
  id: string;
  def: DefDePoder;
  /** quem deu (nome que aparece na ficha) */
  de: string;
  /** classe e nível para os efeitos (limite de PM, degraus) */
  classe?: string;
  nivelClasse: number;
  /** classe do poder e o nível que conta nos pré-requisitos dele */
  emprestado?: { classe: string; nivel: number };
  /** recebido sem escolha (`poder_dado`): o pré-requisito não é cobrado */
  dado?: true;
}

/** Os poderes que as escolhas preenchidas (e os `poder_dado`) dão agora. `fontes`: o que `fontesDaFicha` devolve. */
export function poderesEscolhidos(f: Ficha, cat: Catalogo, fontes: readonly FonteDePedido[]): PoderConcedidoPorEscolha[] {
  const saida: PoderConcedidoPorEscolha[] = [];
  const nivel = nivelTotal(f, cat.xpPorNivel);
  const classes = minhasClasses(f, cat);
  for (const fonte of fontes) {
    for (const e of fonte.efeitos) {
      const dado = e.tipo === 'poder_dado';
      if ((!dado && e.tipo !== 'poder_escolhido') || (typeof e.desde === 'number' && fonte.nivelClasse < e.desde)) continue;
      // só com a outra escolha feita (o agente do nobre é parceiro ou poder)
      const se = e.se as [string, string] | undefined;
      if (se && f.escolhasPoder?.[se[0]]?.[0] !== se[1]) continue;
      const q = dado ? undefined : (e.escolher as PedidoDePoder | undefined);
      let valor: unknown = dado ? e.poder : undefined;
      if (q) {
        const v = (f.escolhasPoder as Record<string, unknown> | undefined)?.[chaveDoPedido(q, fonte.id)];
        valor = Array.isArray(v) ? v[typeof e.indice === 'number' ? e.indice : 0] : undefined;
      }
      const p = typeof valor === 'string' ? lerPoderEscolhido(valor, cat) : null;
      if (!p || (dado ? !!p.def.faltando : !q || !pedidoAceita(q, p, f, cat)) || saida.some((x) => x.id === p.id)) continue;
      // "pode usá-la como se tivesse 1 nível naquela classe"
      if (p.habilidade) {
        saida.push({ id: p.id, def: p.def, de: fonte.nome, nivelClasse: 1, classe: p.classe!, dado: true });
        continue;
      }
      const deQuem = fonte.nivelClasse || nivel;
      const minha = p.classe ? classes.find((n) => classeBaseId(n.classe, cat) === classeBaseId(p.classe, cat)) : undefined;
      saida.push({
        id: p.id,
        def: p.def,
        de: fonte.nome,
        nivelClasse: minha?.nivel ?? deQuem,
        ...(minha || fonte.classe ? { classe: minha?.classe ?? fonte.classe } : {}),
        ...(p.classe ? { emprestado: { classe: p.classe, nivel: minha?.nivel ?? Math.max(1, deQuem + (q?.nivel_mais ?? 0)) } } : {}),
        ...(dado || q?.livre ? { dado: true as const } : {}),
      });
    }
  }
  return saida;
}
