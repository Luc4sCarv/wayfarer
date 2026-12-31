// Junta os livros ligados ao Livro Básico (regras em docs/dados/livros.md). TS puro: não lê arquivo nem guarda estado.

export const ID_BASICO = 'livro-basico';

/** as categorias que um livro pode trazer: nome do arquivo (data/<livro>/<nome>.json) -> nome no catálogo */
export const CATEGORIAS = {
  racas: 'racas',
  origens: 'origens',
  classes: 'classes',
  deuses: 'deuses',
  armas: 'armas',
  armaduras: 'armaduras',
  itens: 'itens',
  poderes: 'poderes',
  magias: 'magias',
  melhorias: 'melhorias',
  'itens-magicos': 'itensMagicos',
  condicoes: 'condicoes',
  ameacas: 'ameacas',
  distincoes: 'distincoes',
  complicacoes: 'complicacoes',
} as const;

export type Categoria = (typeof CATEGORIAS)[keyof typeof CATEGORIAS];
export const NOMES_CATEGORIA = Object.values(CATEGORIAS) as Categoria[];

export interface InfoLivro {
  id: string;
  nome: string;
  sigla: string;
  sistema: string;
  ordem: number;
  versao: string;
  paginas?: number;
}

export interface Entrada {
  id: string;
  nome?: string;
  fonte?: { livro: string; pagina_pdf?: number };
  substitui?: string;
  acrescenta?: string;
  /** livro que tinha a entrada que esta trocou */
  troca?: string;
  [chave: string]: unknown;
}

export interface Pacote {
  info: InfoLivro;
  entradas: Partial<Record<Categoria, Entrada[]>>;
}

export type Registros = Record<Categoria, Record<string, Entrada>>;

export interface Conflito {
  categoria: Categoria;
  id: string;
  livro: string;
  tipo: 'id-repetido' | 'troca-dupla' | 'alvo-ausente';
  texto: string;
}

export const registrosVazios = (): Registros => Object.fromEntries(NOMES_CATEGORIA.map((c) => [c, {}])) as Registros;

/** ordem em que os livros se juntam */
export const porOrdem = (a: InfoLivro, b: InfoLivro) => a.ordem - b.ordem || a.id.localeCompare(b.id);

/** listas de coisas com id, próprias de uma entrada (habilidades e poderes de classe, habilidades de raça) */
const SUBLISTAS = ['habilidades', 'poderes'] as const;

const comFonte = <T extends { fonte?: Entrada['fonte'] }>(x: T, livro: string): T => (x.fonte?.livro ? x : { ...x, fonte: { ...x.fonte, livro } });

/** A entrada com o livro marcado nela e nas sublistas (é daí que saem a sigla e o "faltando"). */
export function marcarLivro(e: Entrada, livro: string): Entrada {
  const n = comFonte(e, livro);
  const s: Record<string, unknown> = {};
  for (const k of SUBLISTAS) {
    const l = n[k];
    if (Array.isArray(l) && l.some((x) => x && typeof x === 'object')) s[k] = l.map((x) => comFonte(x as Entrada, n.fonte!.livro));
  }
  return Object.keys(s).length ? { ...n, ...s } : n;
}

type Avisar = (tipo: Conflito['tipo'], id: string, texto: string) => void;

const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const idDe = (x: unknown): string | null => (typeof x === 'string' ? x : x && typeof x === 'object' && typeof (x as Entrada).id === 'string' ? (x as Entrada).id : null);

type LinhaClasse = { nivel: number; habilidades: string[]; texto: string };

function montarVariante(base: Entrada, variante: Entrada): Entrada {
  const { remove_habilidades, remove_poderes, habilidades, poderes, progressao, magias, ...campos } = variante;
  const novas = lista(habilidades);
  const removidas = new Set(lista(remove_habilidades));
  const tira = new Set([...removidas, ...novas.map(idDe)]);
  const proprios = lista(poderes);
  const poderesRemovidos = new Set([...lista(remove_poderes), ...proprios.map(idDe)]);
  const niveis = new Map((lista(progressao) as Partial<LinhaClasse>[]).map((l) => [l.nivel, l]));
  return {
    ...base,
    ...campos,
    habilidades: [...lista(base.habilidades).filter((h) => !tira.has(idDe(h))), ...novas],
    poderes: poderesRemovidos.size ? [...lista(base.poderes).filter((p) => !poderesRemovidos.has(idDe(p))), ...proprios] : base.poderes,
    progressao: (lista(base.progressao) as LinhaClasse[]).map((l) => ({
      ...l,
      habilidades: l.habilidades.filter((id) => !removidas.has(id)),
      ...niveis.get(l.nivel),
    })),
    ...(magias ? { magias: { ...(base.magias as object), ...(magias as object) } } : {}),
  };
}

/** `acrescenta`: soma as listas de `mais` às de `alvo`, sem mudar nenhum dos dois. Os outros campos são ignorados. */
function acrescentar(alvo: Entrada, mais: Entrada, info: InfoLivro, avisar: Avisar): Entrada {
  const s: Entrada = { ...alvo };
  const renomear = (id: string) => `${id}--${info.sigla.toLowerCase()}`;
  const trocados = new Map<string, string>();
  for (const k of ['habilidades', 'poderes', 'efeitos', 'poderes_concedidos', 'devotos_racas', 'devotos_classes'] as const) {
    const novos = lista(mais[k]);
    if (!novos.length) continue;
    const atuais = lista(alvo[k]);
    const ids = new Set(atuais.map(idDe).filter(Boolean));
    const somados: unknown[] = [];
    for (const x of novos) {
      const id = idDe(x);
      if (typeof x === 'string') {
        if (!ids.has(x)) somados.push(x);
      } else if (id === null) somados.push(x);
      else if (ids.has(id)) {
        const novo = renomear(id);
        trocados.set(id, novo);
        avisar('id-repetido', id, `"${id}" já existe em ${alvo.nome ?? alvo.id}: o de ${info.nome} entrou como "${novo}".`);
        somados.push(comFonte({ ...(x as Entrada), id: novo }, info.id));
      } else somados.push(comFonte(x as Entrada, info.id));
    }
    s[k] = [...atuais, ...somados];
  }
  const prog = lista(mais.progressao) as { nivel: number; habilidades?: string[]; texto?: string }[];
  if (prog.length) {
    s.progressao = (lista(alvo.progressao) as typeof prog).map((linha) => {
      const mais2 = prog.filter((p) => p.nivel === linha.nivel);
      if (!mais2.length) return linha;
      const habilidades = mais2.flatMap((p) => p.habilidades ?? []).map((h) => trocados.get(h) ?? h);
      const texto = [linha.texto, ...mais2.map((p) => p.texto)].filter(Boolean).join(', ');
      return { ...linha, habilidades: [...(linha.habilidades ?? []), ...habilidades], texto };
    });
  }
  const b = mais.beneficios as { pericias?: unknown[]; poderes?: unknown[] } | undefined;
  if (b) {
    const a = (alvo.beneficios ?? {}) as { pericias?: unknown[]; poderes?: unknown[] };
    s.beneficios = { ...a, pericias: [...(a.pericias ?? []), ...(b.pericias ?? [])], poderes: [...(a.poderes ?? []), ...(b.poderes ?? [])] };
  }
  // uma opção nova numa escolha que já existe: linhagem do feiticeiro (`caminho-do-arcanista:linhagem`), chassi do golem
  for (const { chave, ...opcao } of lista(mais.opcoes_a_mais) as { chave: string }[]) {
    s.habilidades = (lista(s.habilidades) as Entrada[]).map((h) => ({
      ...h,
      efeitos: (lista(h.efeitos) as { tipo?: string; opcoes?: unknown[]; escolher?: { chave?: string; opcoes?: unknown[] } }[]).map((e) => {
        if (e.tipo === 'escolha' && h.id === chave) return { ...e, opcoes: [...lista(e.opcoes), opcao] };
        const q = e.escolher;
        return q?.opcoes && (q.chave ? `${h.id}:${q.chave}` : h.id) === chave ? { ...e, escolher: { ...q, opcoes: [...q.opcoes, opcao] } } : e;
      }),
    }));
  }
  s.acrescidoPor = [...lista(alvo.acrescidoPor), info.id];
  return s;
}

/**
 * O catálogo com os livros. `base` não é mudado. Os pacotes são juntados na ordem deles.
 * Nenhuma entrada apaga outra sem declarar: id repetido ganha o sufixo do livro e vira um conflito.
 */
export function juntar(base: Registros, pacotes: readonly Pacote[]): { registros: Registros; conflitos: Conflito[] } {
  const registros = Object.fromEntries(NOMES_CATEGORIA.map((c) => [c, { ...base[c] }])) as Registros;
  const conflitos: Conflito[] = [];
  const nomeDoLivro = new Map(pacotes.map((p) => [p.info.id, p.info.nome]));
  const nome = (id: string) => nomeDoLivro.get(id) ?? (id === ID_BASICO ? 'Livro Básico' : id);
  for (const { info, entradas } of [...pacotes].sort((a, b) => porOrdem(a.info, b.info))) {
    for (const categoria of NOMES_CATEGORIA) {
      const reg = registros[categoria];
      const avisar: Avisar = (tipo, id, texto) => conflitos.push({ categoria, id, livro: info.id, tipo, texto });
      for (const bruta of entradas[categoria] ?? []) {
        const { substitui, acrescenta, se_livro, ...limpa } = bruta;
        // só vale com o outro livro ligado (inevitável de Deuses como chassi do golem desperto de Ameaças)
        if (typeof se_livro === 'string' && !nomeDoLivro.has(se_livro)) continue;
        if (acrescenta) {
          if (reg[acrescenta]) reg[acrescenta] = acrescentar(reg[acrescenta], limpa as Entrada, info, avisar);
          else avisar('alvo-ausente', acrescenta, `${info.nome} acrescenta em "${acrescenta}", que não existe.`);
          continue;
        }
        const e = marcarLivro(limpa as Entrada, info.id);
        if (substitui && reg[substitui]) {
          const antes = reg[substitui];
          if (antes.troca) avisar('troca-dupla', substitui, `"${antes.nome ?? substitui}" é trocada por ${nome(antes.fonte!.livro)} e por ${info.nome}: vale a de ${info.nome}.`);
          reg[substitui] = { ...e, id: substitui, troca: antes.troca ?? antes.fonte?.livro ?? ID_BASICO };
          continue;
        }
        if (substitui) avisar('alvo-ausente', substitui, `${info.nome} troca "${substitui}", que não existe: "${e.nome ?? e.id}" entrou como nova.`);
        if (reg[e.id]) {
          const novo = `${e.id}--${info.sigla.toLowerCase()}`;
          avisar('id-repetido', e.id, `"${e.id}" já é de ${nome(reg[e.id].fonte?.livro ?? ID_BASICO)}: o de ${info.nome} entrou como "${novo}".`);
          reg[novo] = { ...e, id: novo };
        } else reg[e.id] = e;
      }
    }
  }
  for (const [id, e] of Object.entries(registros.classes)) {
    if (typeof e.variante_de !== 'string') continue;
    const base = Object.hasOwn(registros.classes, e.variante_de) ? registros.classes[e.variante_de] : undefined;
    if (base && !base.variante_de) registros.classes[id] = montarVariante(base, e);
    else {
      delete registros.classes[id];
      conflitos.push({ categoria: 'classes', id, livro: e.fonte?.livro ?? ID_BASICO, tipo: 'alvo-ausente', texto: `"${e.nome ?? id}": classe base "${e.variante_de}" indisponível.` });
    }
  }
  for (const d of Object.values(registros.distincoes)) {
    for (const p of lista(d.poderes) as Entrada[]) {
      const id = idPoderDistincao(d.id, p.id);
      registros.poderes[id] = { ...p, id, categoria: 'distincao', distincao: d.id, prerequisitos: lista(p.prerequisitos) };
    }
  }
  return { registros, conflitos };
}

/** Id do slot de poder, com espaço próprio para cada distinção. */
export const idPoderDistincao = (distincao: string, poder: string) => `distincao:${distincao}:${poder}`;
