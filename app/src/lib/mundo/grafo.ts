// O grafo de um mundo a partir das entradas: pontos, linhas de relação e de menção, filtros. TS puro.
import { paraBusca } from '../diario/modelo';
import type { Entrada } from './modelo';
import type { Ponta } from './relacoes';

export interface No {
  id: string;
  nome: string;
  tipo: string;
  imagem?: string;
  etiquetas: string[];
  apelidos: string[];
  criadaEm: string;
  /** quantas entradas diferentes estão ligadas a esta (nas linhas que se veem) */
  grau: number;
}

export interface Aresta {
  /** índices em `nos` */
  a: number;
  b: number;
  /** há relação gravada (senão é só citação no texto) */
  relacao: boolean;
  /** como se diz, visto de cada ponta: "a <deA> b" e "b <deB> a" */
  deA: string;
  deB: string;
}

export interface Grafo {
  nos: No[];
  arestas: Aresta[];
  indice: Map<string, number>;
  /** por ponto, os índices das arestas */
  ligadas: number[][];
}

function completar(nos: No[], arestas: Aresta[]): Grafo {
  const indice = new Map(nos.map((n, i) => [n.id, i]));
  const ligadas: number[][] = nos.map(() => []);
  arestas.forEach((x, i) => {
    ligadas[x.a].push(i);
    ligadas[x.b].push(i);
  });
  nos.forEach((n, i) => (n.grau = ligadas[i].length));
  return { nos, arestas, indice, ligadas };
}

/**
 * Uma linha por par de entradas: várias relações entre as mesmas duas se somam no texto, e a citação só vira linha
 * própria quando não há relação.
 */
export function montarGrafo(entradas: readonly Entrada[], relacoes: ReadonlyMap<string, Ponta[]>, citadas?: (e: Entrada) => Iterable<string>, coisas?: { nos: readonly Omit<No, 'grau'>[]; linhas: readonly (readonly [string, string, string, string])[] }): Grafo {
  const vivas = entradas.filter((e) => !e.apagadaEm);
  const nos: No[] = vivas.map((e) => ({ id: e.id, nome: e.nome, tipo: e.tipo, ...(e.imagem ? { imagem: e.imagem } : {}), etiquetas: e.etiquetas, apelidos: e.apelidos, criadaEm: e.criadaEm, grau: 0 }));
  // mapas, murais, textos...: pontos como os outros (ver coisasNoGrafo.ts)
  if (coisas) for (const c of coisas.nos) nos.push({ ...c, grau: 0 });
  const indice = new Map(nos.map((n, i) => [n.id, i]));
  const pares = new Map<number, Aresta>();
  const chave = (a: number, b: number) => (a < b ? a * nos.length + b : b * nos.length + a);
  const somar = (atual: string, novo: string) => (!atual ? novo : atual.split(', ').includes(novo) ? atual : `${atual}, ${novo}`);
  for (let i = 0; i < vivas.length; i++) {
    for (const p of relacoes.get(vivas[i].id) ?? []) {
      // cada relação aparece nas duas pontas: basta a de quem a grava
      if (p.invertida) continue;
      const j = indice.get(p.outro.id);
      if (j === undefined || j === i) continue;
      const k = chave(i, j);
      let x = pares.get(k);
      if (!x) pares.set(k, (x = { a: i, b: j, relacao: true, deA: '', deB: '' }));
      const inverso = (relacoes.get(p.outro.id) ?? []).find((q) => q.rel.id === p.rel.id && q.invertida)?.rotulo ?? p.rotulo;
      x.deA = somar(x.deA, x.a === i ? p.rotulo : inverso);
      x.deB = somar(x.deB, x.a === i ? inverso : p.rotulo);
    }
  }
  if (citadas) {
    for (let i = 0; i < vivas.length; i++) {
      for (const id of citadas(vivas[i])) {
        const j = indice.get(id.slice(id.indexOf(':') + 1));
        if (j === undefined || j === i) continue;
        const k = chave(i, j);
        if (!pares.has(k)) pares.set(k, { a: i, b: j, relacao: false, deA: 'cita', deB: 'é citado por' });
      }
    }
  }
  for (const [de, para, deA, deB] of coisas?.linhas ?? []) {
    const a = indice.get(de), b = indice.get(para);
    if (a === undefined || b === undefined || a === b) continue;
    const k = chave(a, b);
    if (!pares.has(k)) pares.set(k, { a, b, relacao: false, deA, deB });
  }
  return completar(nos, [...pares.values()]);
}

export interface Filtro {
  /** tipos escondidos */
  semTipos: ReadonlySet<string>;
  /** vazio = todas; senão, só quem tem alguma delas */
  etiquetas: ReadonlySet<string>;
  /** só quem não tem ligação nenhuma */
  soltas: boolean;
  /** só o que está perto desta entrada, a 1 ou 2 passos */
  perto: { id: string; nivel: 1 | 2 } | null;
}
export const SEM_FILTRO: Filtro = { semTipos: new Set(), etiquetas: new Set(), soltas: false, perto: null };
export const temFiltro = (f: Filtro) => f.semTipos.size > 0 || f.etiquetas.size > 0 || f.soltas || !!f.perto;

/** Os pontos a até `nivel` passos de `i` (inclui `i`). */
export function aoRedor(g: Grafo, i: number, nivel: number): Set<number> {
  const r = new Set([i]);
  let borda = [i];
  for (let n = 0; n < nivel; n++) {
    const nova: number[] = [];
    for (const x of borda) {
      for (const k of g.ligadas[x]) {
        const a = g.arestas[k];
        const outro = a.a === x ? a.b : a.a;
        if (!r.has(outro)) {
          r.add(outro);
          nova.push(outro);
        }
      }
    }
    borda = nova;
  }
  return r;
}

/** O pedaço do grafo que passa no filtro. O tamanho dos pontos continua o do mundo inteiro (`grau` original). */
export function filtrarGrafo(g: Grafo, f: Filtro): Grafo {
  if (!temFiltro(f)) return g;
  const centro = f.perto ? g.indice.get(f.perto.id) : undefined;
  const perto = centro === undefined ? null : aoRedor(g, centro, f.perto!.nivel);
  const ficam: number[] = [];
  g.nos.forEach((n, i) => {
    if (perto && !perto.has(i)) return;
    // a entrada em foco aparece mesmo que o filtro de tipo a esconda
    if (i !== centro) {
      if (f.semTipos.has(n.tipo)) return;
      if (f.etiquetas.size && !n.etiquetas.some((t) => f.etiquetas.has(t))) return;
      if (f.soltas && n.grau) return;
    }
    ficam.push(i);
  });
  const novo = new Map(ficam.map((i, j) => [i, j]));
  const arestas: Aresta[] = [];
  for (const a of g.arestas) {
    const x = novo.get(a.a);
    const y = novo.get(a.b);
    if (x !== undefined && y !== undefined) arestas.push({ ...a, a: x, b: y });
  }
  const nos = ficam.map((i) => ({ ...g.nos[i] }));
  const r = completar(nos, arestas);
  r.nos.forEach((n, j) => (n.grau = g.nos[ficam[j]].grau));
  return r;
}

/** Os pontos cujo nome ou apelido contém o que foi digitado, sem diferenciar acentos. */
export function acharNos(g: Grafo, termo: string): number[] {
  const t = paraBusca(termo);
  if (!t) return [];
  const r: number[] = [];
  g.nos.forEach((n, i) => {
    if ([n.nome, ...n.apelidos].some((x) => paraBusca(x).includes(t))) r.push(i);
  });
  // quem começa com o termo vem primeiro, depois os mais ligados
  return r.sort((a, b) => Number(paraBusca(g.nos[b].nome).startsWith(t)) - Number(paraBusca(g.nos[a].nome).startsWith(t)) || g.nos[b].grau - g.nos[a].grau);
}

/** Raio do ponto, em unidades do grafo: cresce com as ligações, sem deixar um gigante. */
export const raioDe = (grau: number) => Math.min(30, 9 + 3.2 * Math.sqrt(grau));

/** A ordem em que as entradas foram criadas ("ver o mundo nascer"). */
export function ordemDeNascimento(g: Grafo): number[] {
  return g.nos.map((_, i) => i).sort((a, b) => g.nos[a].criadaEm.localeCompare(g.nos[b].criadaEm) || a - b);
}
