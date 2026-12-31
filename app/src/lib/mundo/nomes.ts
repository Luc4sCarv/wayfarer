// Nomes reconhecidos sozinhos no texto, menções e a busca única do mundo. TS puro.
import { paraBusca } from '../diario/modelo';
import type { Mapa } from './mapa';
import type { Lingua } from '../lingua/modelo';
import type { Livro, TextoCapitulo } from './livro';
import type { Entrada, Mural } from './modelo';
import { lerTexto, textoPlano, type Trecho } from './texto';

/** Minúsculas sem mudar o tamanho da string (as posições continuam valendo no original). */
export function dobrar(s: string): string {
  // quase sempre o tamanho não muda, e a string inteira de uma vez é muito mais rápida
  const inteira = s.toLocaleLowerCase('pt-BR');
  if (inteira.length === s.length) return inteira;
  let r = '';
  for (const c of s) {
    const m = c.toLocaleLowerCase('pt-BR');
    r += m.length === c.length ? m : c;
  }
  return r;
}

const LETRA = /[\p{L}\p{N}\p{M}_]/u;
const INICIOS = /[\p{L}\p{N}]/u;

export interface Achado {
  ini: number;
  fim: number;
  id: string;
}
export interface Reconhecedor {
  /** muda quando algum nome ou apelido muda (serve de chave de cache) */
  chave: string;
  achar(texto: string, excluir?: string): Achado[];
}

/** Nome ou apelido, palavra inteira, sem diferenciar maiúsculas; o mais longo vence. */
export function montarReconhecedor(entradas: Iterable<Entrada>): Reconhecedor {
  // por começo (2 letras): os tamanhos de nome que existem ali. Assim cada posição do texto faz poucas consultas,
  // mesmo com centenas de nomes começando igual ("Guarda 1", "Guarda 2"…)
  const porInicio = new Map<string, number[]>();
  const porTermo = new Map<string, string>();
  const chave: string[] = [];
  for (const e of entradas) {
    if (e.apagadaEm) continue;
    for (const nome of [e.nome, ...e.apelidos]) {
      const termo = dobrar(nome.trim());
      // uma letra só ligaria o texto inteiro
      if (termo.length < 2) continue;
      chave.push(`${e.id}:${termo}`);
      const k = termo.slice(0, 2);
      const l = porInicio.get(k);
      if (!l) porInicio.set(k, [termo.length]);
      else if (!l.includes(termo.length)) l.push(termo.length);
      // nome repetido: vale o primeiro
      if (!porTermo.has(termo)) porTermo.set(termo, e.id);
    }
  }
  for (const l of porInicio.values()) l.sort((a, b) => b - a);
  return {
    chave: chave.sort().join('|'),
    achar(texto, excluir) {
      const t = dobrar(texto);
      const r: Achado[] = [];
      for (let i = 0; i < t.length - 1; i++) {
        const c = porInicio.get(t.slice(i, i + 2));
        if (!c) continue;
        // começo de palavra: antes não há letra (ou o próprio nome começa com sinal)
        if (i > 0 && LETRA.test(t[i - 1]) && INICIOS.test(t[i])) continue;
        // do mais longo para o mais curto
        for (const n of c) {
          const fim = i + n;
          if (fim > t.length || (fim < t.length && LETRA.test(t[fim]) && LETRA.test(t[fim - 1]))) continue;
          const id = porTermo.get(t.slice(i, fim));
          if (id === undefined) continue;
          // o nome da própria entrada também ocupa o lugar, para um nome menor dentro dele não virar ligação
          if (id !== excluir) r.push({ ini: i, fim, id });
          i = fim - 1;
          break;
        }
      }
      return r;
    },
  };
}

/** Os trechos com os nomes reconhecidos já marcados como menção (só para mostrar). */
export function marcarNomes(c: readonly Trecho[], r: Reconhecedor, excluir?: string): (Trecho & { auto?: true })[] {
  return c.flatMap((t) => {
    if (t.m) return [t];
    const achados = r.achar(t.v, excluir);
    if (!achados.length) return [t];
    const partes: (Trecho & { auto?: true })[] = [];
    let de = 0;
    for (const a of achados) {
      if (a.ini > de) partes.push({ ...t, v: t.v.slice(de, a.ini) });
      partes.push({ ...t, v: t.v.slice(a.ini, a.fim), m: a.id, auto: true });
      de = a.fim;
    }
    if (de < t.v.length) partes.push({ ...t, v: t.v.slice(de) });
    return partes;
  });
}

function citados(texto: string, r: Reconhecedor, excluir: string, em: Set<string>) {
  for (const b of lerTexto(texto)) {
    // o bloco inteiro de uma vez: um nome pode atravessar negrito e texto normal
    let corrido = '';
    for (const t of b.c) {
      if (t.m) {
        if (t.m !== excluir) em.add(t.m);
        corrido += '\n';
      } else corrido += t.v;
    }
    for (const a of r.achar(corrido, excluir)) em.add(a.id);
  }
}

export interface Citacoes {
  /** em qualquer parte */
  todas: Set<string>;
  /** fora do bloco do mestre */
  publicas: Set<string>;
}
const cache = new WeakMap<Entrada, { chave: string; c: Citacoes }>();
export function citacoesDe(e: Entrada, r: Reconhecedor): Citacoes {
  const c = cache.get(e);
  if (c && c.chave === r.chave) return c.c;
  const publicas = new Set<string>();
  citados(e.texto, r, e.id, publicas);
  for (const v of Object.values(e.campos)) citados(v, r, e.id, publicas);
  const todas = new Set(publicas);
  citados(e.mestre, r, e.id, todas);
  const novo = { todas, publicas };
  cache.set(e, { chave: r.chave, c: novo });
  return novo;
}

export interface Mencao {
  tipo: 'entrada' | 'mural' | 'capitulo';
  id: string;
  nome: string;
  /** só aparece no bloco do mestre */
  soMestre?: true;
}

/** os capítulos vivos dos livros vivos, com o texto de cada um */
export function* capitulosDe(livros: Iterable<Livro>, textos: ReadonlyMap<string, TextoCapitulo>) {
  for (const l of livros) {
    if (l.apagadoEm) continue;
    for (const c of l.capitulos) if (!c.apagadoEm) yield { id: c.id, titulo: c.titulo, livro: l.titulo, texto: textos.get(c.id)?.texto ?? '' };
  }
}
export type CapituloComTexto = ReturnType<typeof capitulosDe> extends Generator<infer T> ? T : never;

// reconhecer um capítulo longo custa: vale enquanto o texto e os nomes não mudarem
const nosCapitulos = new Map<string, { texto: string; chave: string; em: Set<string> }>();
export function citadosNoCapitulo(c: CapituloComTexto, r: Reconhecedor): Set<string> {
  const ja = nosCapitulos.get(c.id);
  if (ja && ja.texto === c.texto && ja.chave === r.chave) return ja.em;
  const em = new Set<string>();
  citados(c.texto, r, '', em);
  nosCapitulos.set(c.id, { texto: c.texto, chave: r.chave, em });
  return em;
}

/** "Quem fala daqui": entradas, murais e capítulos que citam a entrada. */
export function quemFala(alvo: string, entradas: ReadonlyMap<string, Entrada>, murais: Iterable<Mural>, r: Reconhecedor, capitulos: Iterable<CapituloComTexto> = []): Mencao[] {
  const saida: Mencao[] = [];
  for (const e of entradas.values()) {
    if (e.id === alvo || e.apagadaEm) continue;
    const c = citacoesDe(e, r);
    if (c.todas.has(alvo)) saida.push({ tipo: 'entrada', id: e.id, nome: e.nome, ...(c.publicas.has(alvo) ? {} : { soMestre: true as const }) });
  }
  for (const m of murais) {
    // o cartão que é a própria entrada também conta (o texto dele pode ser um nome antigo)
    if (!m.apagadoEm && m.nos.some((n) => (n.entrada ? n.entrada === alvo : r.achar(n.texto).some((a) => a.id === alvo)))) saida.push({ tipo: 'mural', id: m.id, nome: m.titulo });
  }
  for (const c of capitulos) if (citadosNoCapitulo(c, r).has(alvo)) saida.push({ tipo: 'capitulo', id: c.id, nome: `${c.livro}: ${c.titulo}` });
  return saida.sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
}

// ---------- busca ----------

export interface Resultado {
  tipo: 'entrada' | 'mural' | 'mapa' | 'lingua' | 'capitulo';
  id: string;
  nome: string;
  trecho: string;
  /** quanto menor, mais em cima */
  peso: number;
}

// a busca refaz a cada letra: o texto corrido de cada capítulo é guardado
const planos = new Map<string, { texto: string; plano: string }>();
function planoDoCapitulo(c: CapituloComTexto): string {
  let p = planos.get(c.id);
  if (!p || p.texto !== c.texto) planos.set(c.id, (p = { texto: c.texto, plano: textoPlano(c.texto) }));
  return p.plano;
}

function trechoDe(s: string, termo: string): string {
  const corrido = s.replace(/\s+/g, ' ').trim();
  const i = Math.max(0, paraBusca(corrido).indexOf(termo) - 30);
  return `${i ? '…' : ''}${corrido.slice(i, i + 90)}${corrido.length > i + 90 ? '…' : ''}`;
}

export function buscarNoMundo(termo: string, entradas: Iterable<Entrada>, murais: Iterable<Mural>, mapas: Iterable<Mapa> = [], limite = 40, linguas: Iterable<Lingua> = [], capitulos: Iterable<CapituloComTexto> = []): Resultado[] {
  const t = paraBusca(termo);
  if (!t) return [];
  const r: Resultado[] = [];
  const tem = (s: string) => paraBusca(s).includes(t);
  const nomeAchado = (nome: string) => (paraBusca(nome).startsWith(t) ? 0 : tem(nome) ? 1 : -1);
  const nomes = new Map<string, string>();
  for (const e of entradas) {
    if (e.apagadaEm) continue;
    nomes.set(e.id, e.nome);
    let peso = nomeAchado(e.nome);
    let trecho = '';
    if (peso < 0) {
      const curto = [...e.apelidos, ...e.etiquetas, ...Object.values(e.campos)].find(tem);
      if (curto) [peso, trecho] = [2, curto];
      else {
        const longo = [textoPlano(e.texto), textoPlano(e.mestre)].find(tem);
        if (longo) [peso, trecho] = [3, trechoDe(longo, t)];
      }
    }
    if (peso >= 0) r.push({ tipo: 'entrada', id: e.id, nome: e.nome, trecho, peso });
  }
  for (const m of murais) {
    if (m.apagadoEm) continue;
    let peso = nomeAchado(m.titulo);
    let trecho = '';
    if (peso < 0) {
      // no cartão de entrada vale o nome que ela tem agora
      const achado = m.nos.map((n) => (n.entrada && !n.forma ? (nomes.get(n.entrada) ?? '') : n.texto)).find(tem) ?? m.ligacoes.find((l) => l.nome && tem(l.nome))?.nome;
      if (achado) [peso, trecho] = [3, trechoDe(achado, t)];
    }
    if (peso >= 0) r.push({ tipo: 'mural', id: m.id, nome: m.titulo, trecho, peso });
  }
  for (const m of mapas) {
    const peso = m.apagadoEm ? -1 : nomeAchado(m.nome);
    if (peso >= 0) r.push({ tipo: 'mapa', id: m.id, nome: m.nome, trecho: '', peso });
  }
  for (const l of linguas) {
    if (l.apagadaEm) continue;
    let peso = nomeAchado(l.nome);
    let trecho = '';
    if (peso < 0) {
      // a palavra ou o que ela quer dizer
      const p = l.palavras.find((x) => tem(x.palavra) || tem(x.significado));
      if (p) [peso, trecho] = [3, `${p.palavra} = ${p.significado}`];
    }
    if (peso >= 0) r.push({ tipo: 'lingua', id: l.id, nome: l.nome, trecho, peso });
  }
  for (const c of capitulos) {
    // o título do livro também vale: acha o primeiro capítulo dele
    let peso = nomeAchado(c.titulo);
    if (peso < 0) peso = tem(c.livro) ? 2 : -1;
    let trecho = c.livro;
    if (peso < 0) {
      const corrido = planoDoCapitulo(c);
      if (tem(corrido)) [peso, trecho] = [3, trechoDe(corrido, t)];
    }
    if (peso >= 0) r.push({ tipo: 'capitulo', id: c.id, nome: c.titulo || c.livro, trecho, peso });
  }
  return r.sort((a, b) => a.peso - b.peso || a.nome.localeCompare(b.nome, 'pt')).slice(0, limite);
}
