// De que livro veio o que a ficha usa, e o que fazer quando o livro não está ligado (docs/dados/livros.md, item 5).
// A ficha anota em `deLivros` só o que não é do Livro Básico: uma ficha só com o Básico não muda em nada.
// Sem o livro, cada anotação vira uma entrada-fantasma no catálogo: mostra o nome e não faz efeito nenhum.
import { ID_BASICO, type Categoria } from './juntar';
import type { Ficha } from '../regras/tipos';

export interface DeLivro {
  livro: string;
  livroNome: string;
  nome: string;
  /** (poder de classe) a classe em cuja lista ele está */
  classe?: string;
  /** o livro troca uma regra do Básico: sem ele, a ficha usa a do Básico (não "falta") */
  troca?: true;
  /** o mínimo para a ficha não desmontar sem o livro */
  extra?: Record<string, unknown>;
}
/** chave = "categoria:id" */
export type DeLivros = Record<string, DeLivro>;

/** o que este módulo precisa do catálogo (é o Catalogo do app) */
type Registro = Record<string, any>;
type Cat = Partial<Record<Categoria, Registro>>;

interface Ref {
  em: Categoria;
  id: string;
}

const chave = (r: Ref) => `${r.em}:${r.id}`;

/** Tudo o que a ficha cita por id, com a categoria onde procurar. */
export function refsDaFicha(f: Ficha): Ref[] {
  const vistos = new Set<string>();
  const saida: Ref[] = [];
  const juntar = (em: Categoria, id: unknown) => {
    if (typeof id !== 'string' || !id) return;
    const k = `${em}:${id}`;
    if (vistos.has(k)) return;
    vistos.add(k);
    saida.push({ em, id });
  };
  juntar('racas', f.racaId);
  juntar('origens', f.origemId);
  juntar('classes', f.classeId);
  for (const n of f.niveisClasse ?? []) juntar('classes', n.classe);
  juntar('deuses', f.divindadeId);
  for (const id of f.distincoes ?? []) juntar('distincoes', id);
  juntar('complicacoes', f.complicacao?.id);
  juntar('poderes', f.complicacao?.poder);
  const mods = (l: string[] | undefined) => {
    for (const m of l ?? []) {
      // uma melhoria ou um encanto: a categoria certa é a que tiver (ou já anotou) o id
      juntar('melhorias', m);
      juntar('itensMagicos', m);
    }
  };
  for (const a of f.armas ?? []) {
    juntar('armas', a.id);
    mods(a.mods);
  }
  for (const p of [f.armadura, f.escudo]) {
    if (!p) continue;
    juntar('armaduras', p.id);
    mods(p.mods);
  }
  for (const i of f.itens ?? []) {
    juntar(i.magico ? 'itensMagicos' : 'itens', i.id);
    mods(i.mods);
    juntar('magias', i.magia);
  }
  for (const id of [...(f.poderesGerais ?? []), ...(f.racaPoderes ?? []), ...(f.poderesConcedidos ?? [])]) juntar('poderes', id);
  for (const p of f.poderesClasse ?? []) {
    juntar('poderes', p.id);
    juntar('classes', p.classe);
  }
  for (const x of f.origemBeneficios ?? []) if (x.startsWith('w:')) juntar('poderes', x.slice(2));
  for (const v of Object.values(f.origemEscolhas ?? {})) juntar('poderes', v);
  for (const id of f.magiasIds ?? []) juntar('magias', id);
  for (const r of f.registroNiveis ?? []) {
    juntar('poderes', r.poder?.id);
    for (const m of r.magias ?? []) juntar('magias', m);
  }
  for (const c of f.condicoes ?? []) juntar('condicoes', c);
  for (const l of Object.values(f.escolhasPoder ?? {}))
    for (const v of l) {
      // poder escolhido de outra classe ou de origem (poderEscolhido.ts)
      const [de, dono, poder] = typeof v === 'string' ? v.split(':') : [];
      if (de === 'classe') juntar('classes', dono), juntar('poderes', poder);
      else if (de === 'origem') juntar('origens', dono);
      else for (const em of ['armas', 'magias', 'poderes', 'racas'] as const) juntar(em, v);
    }
  return saida;
}

const CAMPOS: Partial<Record<Categoria, string[]>> = {
  racas: ['tamanho', 'deslocamento_m'],
  classes: ['variante_de', 'oficio_inicial', 'atributo_chave', 'pv', 'pm_por_nivel', 'pericias', 'proficiencias', 'magias'],
  armas: ['empunhadura', 'alcance_tipo', 'espacos'],
  armaduras: ['tipo', 'espacos'],
  itens: ['categoria', 'espacos', 'uso'],
  itensMagicos: ['categoria', 'espacos', 'uso'],
  poderes: ['categoria', 'distincao'],
  magias: ['circulo', 'escola', 'pm'],
  melhorias: ['aplica_a', 'tipo'],
};

/** A entrada que a referência aponta, se o catálogo a tem de verdade (poder pode estar na lista de uma classe). */
function achar(cat: Cat, r: Ref): { e: any; classe?: string } | null {
  const direto = cat[r.em]?.[r.id];
  if (direto && !direto.faltando) return { e: direto };
  if (r.em === 'poderes') {
    for (const c of Object.values(cat.classes ?? {})) {
      const p = c.poderes?.find((x: any) => x.id === r.id);
      if (p && !p.faltando) return { e: p, classe: c.id };
    }
  }
  return null;
}

/**
 * As anotações em dia: acrescenta o que veio de outro livro, mantém o que está faltando e tira o que a ficha não usa
 * mais. Devolve undefined quando não há nada a anotar.
 */
export function registrarLivros(f: Ficha, cat: Cat, nomeDoLivro: (id: string) => string | undefined): DeLivros | undefined {
  const novo: DeLivros = {};
  for (const r of refsDaFicha(f)) {
    const k = chave(r);
    const a = achar(cat, r);
    if (!a) {
      const antes = f.deLivros?.[k];
      if (antes) novo[k] = antes;
      continue;
    }
    const livro = a.e.fonte?.livro as string | undefined;
    if (!livro || livro === ID_BASICO) {
      // com o livro da regra trocada desligado, o id volta a ser o do Básico: a anotação fica
      const antes = f.deLivros?.[k];
      if (antes?.troca) novo[k] = antes;
      continue;
    }
    const extra = Object.fromEntries((CAMPOS[r.em] ?? []).filter((c) => a.e[c] !== undefined).map((c) => [c, a.e[c]]));
    novo[k] = {
      livro,
      livroNome: nomeDoLivro(livro) ?? f.deLivros?.[k]?.livroNome ?? livro,
      nome: a.e.nome ?? r.id,
      ...(a.classe ? { classe: a.classe } : {}),
      ...(a.e.troca ? { troca: true as const } : {}),
      ...(Object.keys(extra).length ? { extra } : {}),
    };
  }
  return Object.keys(novo).length ? novo : undefined;
}

export interface Faltando extends DeLivro {
  em: Categoria;
  id: string;
}

/** A anotação, se estiver inteira (a ficha pode ter vindo de um arquivo ou da rede). */
function anotacao(f: Ficha, k: string): DeLivro | null {
  const d = f.deLivros && Object.hasOwn(f.deLivros, k) ? f.deLivros[k] : null;
  return d && typeof d.livro === 'string' && typeof d.livroNome === 'string' && typeof d.nome === 'string' ? d : null;
}

/** O que a ficha usa e o catálogo não tem, com o livro de onde veio. */
export function faltandoNaFicha(f: Ficha, cat: Cat): Faltando[] {
  if (!f.deLivros) return [];
  return refsDaFicha(f).flatMap((r) => {
    const d = anotacao(f, chave(r));
    return d && !achar(cat, r) ? [{ ...d, ...r }] : [];
  });
}

/** Os livros de que a ficha usa alguma coisa (por anotação), com os nomes do que usa. */
export function livrosDaFicha(f: Ficha): { livro: string; nome: string; coisas: string[] }[] {
  if (!f.deLivros) return [];
  const usados = new Set(refsDaFicha(f).map(chave));
  const porLivro = new Map<string, { livro: string; nome: string; coisas: string[] }>();
  for (const k of Object.keys(f.deLivros)) {
    const d = anotacao(f, k);
    if (!d || !usados.has(k)) continue;
    let l = porLivro.get(d.livro);
    if (!l) porLivro.set(d.livro, (l = { livro: d.livro, nome: d.livroNome, coisas: [] }));
    l.coisas.push(d.nome);
  }
  return [...porLivro.values()];
}

/** Avisos da ficha sobre o que está faltando, um por livro. */
export function avisosDeLivros(f: Ficha, cat: Cat): string[] {
  const porLivro = new Map<string, string[]>();
  // os fantasmas já podem estar no catálogo: `achar` os ignora
  for (const x of faltandoNaFicha(f, cat)) porLivro.set(x.livroNome, [...(porLivro.get(x.livroNome) ?? []), x.nome]);
  return [...porLivro].map(([livro, coisas]) => `Faltando: ${livro} (${coisas.join(', ')}). Sem o livro, não entra na conta; ligue em Livros para voltar.`);
}

const NUMEROS = new Set(['deslocamento_m', 'pm_por_nivel', 'espacos', 'circulo', 'pm']);
function formatoCerto(campo: string, v: unknown): boolean {
  const o = v as Record<string, unknown> | null;
  if (NUMEROS.has(campo)) return Number.isFinite(v);
  if (campo === 'pv') return Number.isFinite(o?.inicial) && Number.isFinite(o?.por_nivel);
  if (campo === 'pericias') return Array.isArray(o?.fixas) && Array.isArray((o?.escolha as { opcoes?: unknown } | undefined)?.opcoes);
  if (campo === 'proficiencias' || campo === 'aplica_a') return Array.isArray(v) && v.every((x) => typeof x === 'string');
  if (campo === 'magias') return !!o && typeof o === 'object' && typeof o.circulos_por_nivel === 'object';
  return typeof v === 'string' || (campo === 'uso' && v === null);
}

function fantasma(x: Faltando): any {
  // a ficha pode ter vindo da rede ou de um arquivo: do `extra` só passam os campos desta categoria, no formato certo
  const e = Object.fromEntries((CAMPOS[x.em] ?? []).flatMap((c) => (formatoCerto(c, x.extra?.[c]) ? [[c, x.extra![c]]] : [])));
  const base = {
    id: x.id,
    nome: `${x.nome} (faltando: ${x.livroNome})`,
    faltando: x.livroNome,
    fonte: { livro: x.livro },
    descricao: `Vem do livro ${x.livroNome}, que não está ligado. Ligue o livro para voltar a valer.`,
    efeitos: [],
  };
  switch (x.em) {
    case 'racas':
      return { tamanho: 'Médio', deslocamento_m: 9, habilidades: [], ...e, ...base };
    case 'origens':
      return { beneficios: { pericias: [], poderes: [] }, itens: [], ...base };
    case 'classes':
      return { atributo_chave: '', pv: { inicial: 0, por_nivel: 0 }, pm_por_nivel: 0, pericias: { fixas: [], escolha: { quantidade: 0, opcoes: [] } }, proficiencias: [], progressao: [], habilidades: [], poderes: [], ...e, ...base };
    case 'distincoes':
      return { ...base, admissao: '', poderes: [], marca: { ...base } };
    case 'deuses':
      return { poderes_concedidos: [], ...base };
    case 'armas':
      return { empunhadura: 'uma mão', alcance_tipo: 'corpo_a_corpo', espacos: 0, ...e, ...base, proficiencia: 'simples', dano: '0', critico: null, tipo_dano: [] };
    case 'armaduras':
      return { tipo: 'leve', espacos: 0, ...e, ...base, defesa: 0, penalidade: 0 };
    case 'itens':
      return { categoria: 'outro', espacos: 0, preco_ts: null, ...e, ...base };
    case 'itensMagicos':
      return { categoria: 'acessorio', preco_ts: null, ...e, ...base };
    case 'poderes':
      return { categoria: 'destino', ...e, ...base, prerequisitos: [] };
    case 'magias':
      return { circulo: 1, escola: '', pm: 0, ...e, ...base, tradicao: 'universal', execucao: '—', alcance: '—', duracao: '—', aprimoramentos: [] };
    case 'melhorias':
      return { aplica_a: [], ...e, ...base };
    default:
      return base;
  }
}

/** registros que já receberam fantasma; o valor é a cópia sem eles (refeita depois de um fantasma novo) */
const comFantasma = new WeakMap<object, Registro | null>();

/**
 * Põe no catálogo (mudando os registros dele) um fantasma para cada coisa que falta. Não mexe nas entradas de
 * verdade; a classe que ganha um poder fantasma é uma cópia, e a original volta em `limparFantasmas`.
 */
export function aplicarFantasmas(f: Ficha, cat: Cat): void {
  for (const x of faltandoNaFicha(f, cat)) {
    const sujo = x.classe ? cat.classes : cat[x.em];
    if (sujo) comFantasma.set(sujo, null);
    const classe = x.classe && cat.classes && Object.hasOwn(cat.classes, x.classe) ? cat.classes[x.classe] : undefined;
    if (classe) {
      if (!classe.poderes.some((p: any) => p.id === x.id)) cat.classes![x.classe!] = { ...classe, original: classe.original ?? classe, poderes: [...classe.poderes, fantasma(x)] };
      continue;
    }
    const reg = cat[x.em];
    if (reg && !reg[x.id]) reg[x.id] = fantasma(x);
  }
}

/** Tira os fantasmas (antes de juntar os livros de novo). */
export function limparFantasmas(cat: Cat): void {
  for (const reg of Object.values(cat)) {
    for (const [id, e] of Object.entries(reg as Registro)) {
      if (e?.faltando) delete (reg as Registro)[id];
      else if (e?.original) (reg as Registro)[id] = e.original;
    }
  }
}

function limpo(reg: Registro): Registro {
  if (!comFantasma.has(reg)) return reg;
  let c = comFantasma.get(reg);
  if (!c) comFantasma.set(reg, (c = Object.fromEntries(Object.entries(reg).flatMap(([id, e]) => (e?.faltando ? [] : [[id, e?.original ?? e]])))));
  return c;
}

/** O catálogo sem nenhum fantasma, para criar personagem e importar. Acompanha o catálogo de origem. */
export function semFantasmas<C extends object>(cat: C): C {
  return Object.defineProperties(
    {} as C,
    Object.fromEntries(
      Object.keys(cat).map((k) => [
        k,
        {
          enumerable: true,
          get: () => {
            const v = (cat as Registro)[k];
            return Array.isArray(v) ? v : limpo(v);
          },
        },
      ]),
    ),
  );
}

/** O que vai nas listas de escolha: sem os fantasmas (menos o que já está escolhido). */
export const oferecidos = <T extends { id: string; faltando?: unknown }>(registro: Record<string, T>, escolhido?: string): T[] =>
  Object.values(registro).filter((e) => !e.faltando || e.id === escolhido);
