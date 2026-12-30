// Diário de jogo (mapa mental): modelo puro. Tudo é imutável (cada mudança devolve um diário novo, reaproveitando o que não
// mudou), o que torna o desfazer barato e a tela redesenha só o que mudou. Guardado neste computador, no localStorage.
import { doSistema } from '../sistemaAtivo';
import { reescreverReferencia } from '../biblioteca';
import { ehCaminhoGaleria } from '../arquivos';

export const CHAVE_DIARIO = doSistema('wayfarer-diario-v1');
export const MIN_L = 90;
export const MIN_A = 44;
export const MAX_LADO = 2000;
export const ZOOM_MIN = 0.1;
export const ZOOM_MAX = 3;
export const MAX_PASSOS = 100;

export type Vinculo = { tipo: 'solto' } | { tipo: 'personagem' | 'campanha'; id: string };
/** Cor da caixa. A tela escreve também o nome e um ícone: a cor nunca é o único sinal. */
export const CATEGORIAS = [
  { id: 'pessoa', nome: 'Pessoa' },
  { id: 'lugar', nome: 'Lugar' },
  { id: 'pista', nome: 'Pista' },
] as const;
export type Categoria = (typeof CATEGORIAS)[number]['id'];
const categoriaValida = (v: unknown): Categoria | undefined => CATEGORIAS.find((c) => c.id === v)?.id;

/** Formas do fluxograma. O quadro de fluxo usa o mesmo cartão de texto, com o desenho da forma. */
export const FORMAS = [
  { id: 'inicio', nome: 'Início ou fim' },
  { id: 'passo', nome: 'Passo' },
  { id: 'decisao', nome: 'Decisão' },
  { id: 'dado', nome: 'Dado' },
  { id: 'nota', nome: 'Nota' },
] as const;
export type Forma = (typeof FORMAS)[number]['id'];
const formaValida = (v: unknown): Forma | undefined => FORMAS.find((f) => f.id === v)?.id;
/** um grupo pode cercar o quadro inteiro */
export const MAX_GRUPO = 8000;

export interface NoDiario {
  id: string;
  /** grupo: a moldura com nome em volta de outros cartões (o nome é o texto) */
  tipo: 'texto' | 'imagem' | 'grupo';
  x: number;
  y: number;
  w: number;
  h: number;
  texto: string;
  /** caminho na galeria (biblioteca/...), só em caixas de imagem */
  img?: string;
  /** pessoa, lugar ou pista; sem isso a caixa é neutra */
  cat?: Categoria;
  /** cartão de nota: o diário que ele mostra (o texto guarda o título, para quem abrir numa versão antiga) */
  ref?: string;
  /** fluxograma: a forma do cartão */
  forma?: Forma;
  /** cartão ou forma que é (ou aponta para) uma entrada do mundo; o texto do cartão de entrada guarda o nome dela */
  entrada?: string;
  /** cartão que mostra um mapa, um texto, uma língua... do mundo; o texto guarda o nome, para uma versão antiga */
  coisa?: CoisaNoQuadro;
}
export interface CoisaNoQuadro {
  tipo: 'mapa' | 'fluxo' | 'texto' | 'documento' | 'lingua' | 'visao';
  id: string;
}
const COISAS: readonly string[] = ['mapa', 'fluxo', 'texto', 'documento', 'lingua', 'visao'] satisfies CoisaNoQuadro['tipo'][];
const coisaValida = (v: any): CoisaNoQuadro | undefined => (v && COISAS.includes(v.tipo) && typeof v.id === 'string' && v.id ? { tipo: v.tipo, id: v.id.slice(0, 64) } : undefined);
/** lado de um cartão: cima, direita, baixo, esquerda */
export type Lado = 't' | 'r' | 'b' | 'l';
const ladoValido = (v: unknown): Lado | undefined => (v === 't' || v === 'r' || v === 'b' || v === 'l' ? v : undefined);
/** Ligação de `a` para `b` (a ponta fica em `b`). Sem lado gravado, a tela escolhe pela posição dos dois. */
export interface Ligacao {
  id: string;
  a: string;
  b: string;
  la?: Lado;
  lb?: Lado;
  /** o nome escrito na seta */
  nome?: string;
}
export interface Vista {
  x: number;
  y: number;
  z: number;
}
export interface Diario {
  id: string;
  titulo: string;
  vinculo: Vinculo;
  nos: NoDiario[];
  ligacoes: Ligacao[];
  vista: Vista;
  editadoEm: string;
  /** quadro de fluxograma (o mesmo quadro, com formas e conectores que contornam) */
  fluxo?: true;
}
/** O que o desfazer guarda. */
export interface Quadro {
  nos: NoDiario[];
  ligacoes: Ligacao[];
}

export const novoId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const limitar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const finito = (v: unknown, padrao: number) => (typeof v === 'number' && Number.isFinite(v) ? v : padrao);

export function novoDiario(titulo: string, vinculo: Vinculo = { tipo: 'solto' }, agora = new Date()): Diario {
  return { id: novoId(), titulo: titulo.trim() || 'Diário sem título', vinculo, nos: [], ligacoes: [], vista: { x: 0, y: 0, z: 1 }, editadoEm: agora.toISOString() };
}
export function novoNo(tipo: NoDiario['tipo'], centro: { x: number; y: number }, extra: Partial<NoDiario> = {}): NoDiario {
  const w = extra.w ?? (tipo === 'texto' ? 200 : 240);
  const h = extra.h ?? (tipo === 'texto' ? 80 : 180);
  return { texto: '', ...extra, id: novoId(), tipo, w, h, x: Math.round(centro.x - w / 2), y: Math.round(centro.y - h / 2) };
}
/** O lugar livre mais perto do pedido: caixa nova não nasce em cima de outra. */
export function deslocarLivre(nos: readonly NoDiario[], no: NoDiario, folga = 16): NoDiario {
  const bate = (x: number, y: number) => nos.some((n) => x < n.x + n.w + folga && x + no.w + folga > n.x && y < n.y + n.h + folga && y + no.h + folga > n.y);
  if (!bate(no.x, no.y)) return no;
  for (let r = 1; r <= 60; r++) {
    for (let i = -r; i <= r; i++) {
      for (const [dx, dy] of [[r, i], [i, r], [-r, i], [i, -r]]) {
        const x = no.x + dx * 40;
        const y = no.y + dy * 40;
        if (!bate(x, y)) return { ...no, x, y };
      }
    }
  }
  return { ...no, x: no.x + 24, y: no.y + 24 };
}

export function ligar(q: Quadro, a: string, b: string, la?: Lado, lb?: Lado, nome?: string): Quadro {
  if (a === b || !q.nos.some((n) => n.id === a) || !q.nos.some((n) => n.id === b)) return q;
  if (q.ligacoes.some((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a))) return q;
  return { nos: q.nos, ligacoes: [...q.ligacoes, { id: novoId(), a, b, ...(la ? { la } : {}), ...(lb ? { lb } : {}), ...(nome ? { nome } : {}) }] };
}
/** Cópia das caixas escolhidas (e das ligações entre elas), deslocada; devolve também os ids das cópias, na mesma ordem. */
export function duplicar(q: Quadro, ids: ReadonlySet<string>, dx = 32, dy = 32): { q: Quadro; ids: Set<string> } {
  const novos = new Map<string, string>(q.nos.filter((n) => ids.has(n.id)).map((n) => [n.id, novoId()]));
  if (!novos.size) return { q, ids: new Set() };
  return {
    ids: new Set(novos.values()),
    q: {
      nos: [...q.nos, ...q.nos.filter((n) => novos.has(n.id)).map((n) => ({ ...n, id: novos.get(n.id)!, x: n.x + dx, y: n.y + dy }))],
      ligacoes: [...q.ligacoes, ...q.ligacoes.filter((l) => novos.has(l.a) && novos.has(l.b)).map((l) => ({ ...l, id: novoId(), a: novos.get(l.a)!, b: novos.get(l.b)! }))],
    },
  };
}
/** Apaga caixas (com as ligações delas) e/ou ligações escolhidas. */
export function apagar(q: Quadro, ids: ReadonlySet<string>): Quadro {
  const nos = q.nos.filter((n) => !ids.has(n.id));
  const ligacoes = q.ligacoes.filter((l) => !ids.has(l.id) && !ids.has(l.a) && !ids.has(l.b));
  return nos.length === q.nos.length && ligacoes.length === q.ligacoes.length ? q : { nos, ligacoes };
}
export function mover(q: Quadro, ids: ReadonlySet<string>, dx: number, dy: number): Quadro {
  if ((!dx && !dy) || !q.nos.some((n) => ids.has(n.id))) return q;
  return { ligacoes: q.ligacoes, nos: q.nos.map((n) => (ids.has(n.id) ? { ...n, x: Math.round(n.x + dx), y: Math.round(n.y + dy) } : n)) };
}
export function trocarNo(q: Quadro, id: string, parte: Partial<NoDiario>): Quadro {
  const n = q.nos.find((x) => x.id === id);
  if (!n || (Object.keys(parte) as (keyof NoDiario)[]).every((k) => n[k] === parte[k])) return q;
  return { ligacoes: q.ligacoes, nos: q.nos.map((x) => (x.id === id ? { ...x, ...parte } : x)) };
}
export const tamanho = (w: number, h: number, maximo = MAX_LADO) => ({ w: Math.round(limitar(w, MIN_L, maximo)), h: Math.round(limitar(h, MIN_A, maximo)) });
export const maximoDe = (n: Pick<NoDiario, 'tipo'>) => (n.tipo === 'grupo' ? MAX_GRUPO : MAX_LADO);

// ---------- grupos, alinhar e nomes de seta ----------

/** Os escolhidos, mais o que está dentro dos grupos escolhidos (pelo meio do cartão): é o que se move junto. */
export function comOConteudo(q: Quadro, ids: ReadonlySet<string>): Set<string> {
  const r = new Set(ids);
  const grupos = q.nos.filter((n) => n.tipo === 'grupo' && ids.has(n.id));
  if (!grupos.length) return r;
  for (const n of q.nos) {
    const x = n.x + n.w / 2, y = n.y + n.h / 2;
    if (grupos.some((g) => g.id !== n.id && x >= g.x && x <= g.x + g.w && y >= g.y && y <= g.y + g.h && n.w * n.h < g.w * g.h)) r.add(n.id);
  }
  return r;
}

/** folga da moldura em volta dos cartões, e a faixa do nome em cima */
const FOLGA_GRUPO = 24;
const FAIXA_GRUPO = 30;
/** Um grupo em volta dos escolhidos. Vai para o começo da lista: fica atrás de todos. */
export function agrupar(q: Quadro, ids: ReadonlySet<string>, nome = ''): { q: Quadro; id: string } | null {
  const l = q.nos.filter((n) => ids.has(n.id));
  if (!l.length) return null;
  const x = Math.min(...l.map((n) => n.x)) - FOLGA_GRUPO, y = Math.min(...l.map((n) => n.y)) - FOLGA_GRUPO - FAIXA_GRUPO;
  const w = Math.max(...l.map((n) => n.x + n.w)) + FOLGA_GRUPO - x, h = Math.max(...l.map((n) => n.y + n.h)) + FOLGA_GRUPO - y;
  const g: NoDiario = { id: novoId(), tipo: 'grupo', x: Math.round(x), y: Math.round(y), ...tamanho(w, h, MAX_GRUPO), texto: nome };
  return { q: { ligacoes: q.ligacoes, nos: [g, ...q.nos] }, id: g.id };
}

export type Alinhamento = 'esquerda' | 'centro' | 'direita' | 'topo' | 'meio' | 'base';
export function alinhar(q: Quadro, ids: ReadonlySet<string>, como: Alinhamento): Quadro {
  const l = q.nos.filter((n) => ids.has(n.id));
  if (l.length < 2) return q;
  const x0 = Math.min(...l.map((n) => n.x)), x1 = Math.max(...l.map((n) => n.x + n.w));
  const y0 = Math.min(...l.map((n) => n.y)), y1 = Math.max(...l.map((n) => n.y + n.h));
  const onde = (n: NoDiario): { x?: number; y?: number } =>
    como === 'esquerda' ? { x: x0 } : como === 'direita' ? { x: x1 - n.w } : como === 'centro' ? { x: Math.round((x0 + x1 - n.w) / 2) }
    : como === 'topo' ? { y: y0 } : como === 'base' ? { y: y1 - n.h } : { y: Math.round((y0 + y1 - n.h) / 2) };
  return mudarLugares(q, new Map(l.map((n) => [n.id, onde(n)])));
}
/** Espaços iguais entre os escolhidos, mantendo os dois das pontas onde estão. */
export function distribuir(q: Quadro, ids: ReadonlySet<string>, eixo: 'x' | 'y'): Quadro {
  const lado = eixo === 'x' ? 'w' : 'h';
  const l = q.nos.filter((n) => ids.has(n.id)).sort((a, b) => a[eixo] + a[lado] / 2 - (b[eixo] + b[lado] / 2));
  if (l.length < 3) return q;
  const ultimo = l[l.length - 1];
  const vao = (ultimo[eixo] + ultimo[lado] - l[0][eixo] - l.reduce((s, n) => s + n[lado], 0)) / (l.length - 1);
  let em = l[0][eixo];
  const lugares = new Map<string, { x?: number; y?: number }>();
  for (const n of l) {
    lugares.set(n.id, { [eixo]: Math.round(em) });
    em += n[lado] + vao;
  }
  return mudarLugares(q, lugares);
}
export function mudarLugares(q: Quadro, lugares: ReadonlyMap<string, { x?: number; y?: number }>): Quadro {
  let mudou = false;
  const nos = q.nos.map((n) => {
    const p = lugares.get(n.id);
    if (!p || ((p.x ?? n.x) === n.x && (p.y ?? n.y) === n.y)) return n;
    mudou = true;
    return { ...n, x: p.x ?? n.x, y: p.y ?? n.y };
  });
  return mudou ? { ligacoes: q.ligacoes, nos } : q;
}
export function nomearLigacao(q: Quadro, id: string, nome: string): Quadro {
  const l = q.ligacoes.find((x) => x.id === id);
  const n = nome.slice(0, 80);
  if (!l || (l.nome ?? '') === n) return q;
  return { nos: q.nos, ligacoes: q.ligacoes.map((x) => { if (x.id !== id) return x; const { nome: _, ...resto } = x; return n ? { ...resto, nome: n } : resto; }) };
}
/** No fluxo, a saída de uma decisão já nasce com nome: "Sim", depois "Não". */
export function nomeDaSaida(q: Quadro, de: string): string {
  if (q.nos.find((n) => n.id === de)?.forma !== 'decisao') return '';
  const usados = q.ligacoes.filter((l) => l.a === de).map((l) => l.nome);
  return ['Sim', 'Não'].find((n) => !usados.includes(n)) ?? '';
}

// ---------- vista (zoom e arrasto) ----------

/** Zoom mantendo parado o ponto da tela (px, py), relativo ao canto do quadro. */
export function zoomEm(v: Vista, z: number, px: number, py: number): Vista {
  const nz = limitar(z, ZOOM_MIN, ZOOM_MAX);
  return { z: nz, x: px - ((px - v.x) / v.z) * nz, y: py - ((py - v.y) / v.z) * nz };
}
export const paraMundo = (v: Vista, px: number, py: number) => ({ x: (px - v.x) / v.z, y: (py - v.y) / v.z });
/** Põe ou tira a categoria das caixas escolhidas. */
export function categorizar(q: Quadro, ids: ReadonlySet<string>, cat: Categoria | null): Quadro {
  if (!q.nos.some((n) => ids.has(n.id) && (n.cat ?? null) !== cat)) return q;
  return {
    ligacoes: q.ligacoes,
    nos: q.nos.map((n) => {
      if (!ids.has(n.id) || (n.cat ?? null) === cat) return n;
      const { cat: _antes, ...resto } = n;
      return cat ? { ...resto, cat } : resto;
    }),
  };
}

// ---------- busca ----------
/** Sem maiúsculas nem acentos: "valqui" acha "Valquíria". */
export const paraBusca = (s: string) => s.normalize('NFD').replace(/[\p{Diacritic}\uFE00-\uFE0F]/gu, '').toLowerCase().trim();
/** As caixas cujo texto ou legenda tem o termo, na ordem de leitura (de cima para baixo). */
export function buscarNos(nos: readonly NoDiario[], termo: string): NoDiario[] {
  const t = paraBusca(termo);
  return t ? nos.filter((n) => paraBusca(n.texto).includes(t)).sort((a, b) => a.y - b.y || a.x - b.x) : [];
}
/** Na lista: acha pelo título ou pelo que está nas caixas; `trecho` é a primeira caixa que casou. */
export function buscarDiarios(l: readonly Diario[], termo: string): { diario: Diario; trecho: string }[] {
  const t = paraBusca(termo);
  return l.flatMap((diario) => {
    if (!t) return [{ diario, trecho: '' }];
    const no = buscarNos(diario.nos, termo)[0];
    if (!no) return paraBusca(diario.titulo).includes(t) ? [{ diario, trecho: '' }] : [];
    const corrido = no.texto.replace(/\s+/g, ' ').trim();
    const i = Math.max(0, paraBusca(corrido).indexOf(t) - 30);
    return [{ diario, trecho: `${i ? '…' : ''}${corrido.slice(i, i + 90)}${corrido.length > i + 90 ? '…' : ''}` }];
  });
}
/** Vista com a caixa no meio do quadro, no zoom de agora. */
export const centrarEm = (v: Vista, n: NoDiario, largura: number, altura: number): Vista => ({ z: v.z, x: largura / 2 - (n.x + n.w / 2) * v.z, y: altura / 2 - (n.y + n.h / 2) * v.z });

/** Vista que mostra todas as caixas, sem passar de 100%. `folgaY` = altura tomada pelos controles dos cantos. */
export function enquadrar(nos: readonly NoDiario[], largura: number, altura: number, folgaY = 40): Vista {
  if (!nos.length) return { x: 0, y: 0, z: 1 };
  const x0 = Math.min(...nos.map((n) => n.x));
  const y0 = Math.min(...nos.map((n) => n.y));
  const x1 = Math.max(...nos.map((n) => n.x + n.w));
  const y1 = Math.max(...nos.map((n) => n.y + n.h));
  const z = limitar(Math.min((largura - 40) / (x1 - x0), (altura - folgaY) / (y1 - y0), 1), ZOOM_MIN, ZOOM_MAX);
  return { z, x: largura / 2 - ((x0 + x1) / 2) * z, y: altura / 2 - ((y0 + y1) / 2) * z };
}

/** A vista de um quadro que chegou pronto (modelo, importado): legível, centrado, começando pelo topo se não couber. */
export function primeiraVista(nos: readonly NoDiario[], largura: number, altura: number): Vista {
  if (!nos.length) return { x: 0, y: 0, z: 1 };
  const cabe = enquadrar(nos, largura - 100, altura, 150);
  const z = limitar(cabe.z, 0.7, 1);
  const x0 = Math.min(...nos.map((n) => n.x)), x1 = Math.max(...nos.map((n) => n.x + n.w));
  const y0 = Math.min(...nos.map((n) => n.y)), y1 = Math.max(...nos.map((n) => n.y + n.h));
  return { z, x: largura / 2 - ((x0 + x1) / 2) * z, y: (y1 - y0) * z <= altura - 110 ? (altura - 70) / 2 - ((y0 + y1) / 2) * z : 24 - y0 * z };
}

// ---------- guardar ----------

// o texto das caixas nunca é cortado (nem ao ler): é o que a pessoa escreveu
const texto = (v: unknown, max?: number) => (typeof v === 'string' ? v.slice(0, max) : '');

/** Lê o que está salvo, descartando só o que estiver estragado (um item ruim não apaga o resto). */
export function lerDiarios(bruto: string | null | undefined): Diario[] {
  let o: unknown;
  try {
    o = JSON.parse(bruto ?? '');
  } catch {
    return [];
  }
  const lista = (o as { diarios?: unknown })?.diarios;
  if (!Array.isArray(lista)) return [];
  return lista.flatMap((d: any): Diario[] => {
    if (!d || typeof d !== 'object' || typeof d.id !== 'string') return [];
    const nos: NoDiario[] = (Array.isArray(d.nos) ? d.nos : []).flatMap((n: any): NoDiario[] => {
      if (!n || typeof n.id !== 'string' || (n.tipo !== 'texto' && n.tipo !== 'imagem' && n.tipo !== 'grupo')) return [];
      const img = n.tipo === 'imagem' && typeof n.img === 'string' && ehCaminhoGaleria(n.img) ? n.img : undefined;
      const cat = categoriaValida(n.cat);
      const ref = n.tipo === 'texto' && typeof n.ref === 'string' && n.ref ? n.ref.slice(0, 64) : undefined;
      const forma = n.tipo === 'texto' ? formaValida(n.forma) : undefined;
      const entrada = n.tipo === 'texto' && typeof n.entrada === 'string' && n.entrada ? n.entrada.slice(0, 64) : undefined;
      const coisa = n.tipo === 'texto' && !entrada && !ref ? coisaValida(n.coisa) : undefined;
      return [{ id: n.id, tipo: n.tipo, x: finito(n.x, 0), y: finito(n.y, 0), ...tamanho(finito(n.w, 200), finito(n.h, 80), maximoDe(n)), texto: texto(n.texto), ...(img ? { img } : {}), ...(cat ? { cat } : {}), ...(ref ? { ref } : {}), ...(forma ? { forma } : {}), ...(entrada ? { entrada } : {}), ...(coisa ? { coisa } : {}) }];
    });
    const ids = new Set(nos.map((n) => n.id));
    const ligacoes: Ligacao[] = (Array.isArray(d.ligacoes) ? d.ligacoes : []).flatMap((l: any): Ligacao[] =>
      l && typeof l.id === 'string' && ids.has(l.a) && ids.has(l.b) && l.a !== l.b ? [{ id: l.id, a: l.a, b: l.b, ...(ladoValido(l.la) ? { la: l.la } : {}), ...(ladoValido(l.lb) ? { lb: l.lb } : {}), ...(texto(l.nome, 80) ? { nome: texto(l.nome, 80) } : {}) }] : []);
    const v = d.vinculo;
    const vinculo: Vinculo = v && (v.tipo === 'personagem' || v.tipo === 'campanha') && typeof v.id === 'string' ? { tipo: v.tipo, id: v.id } : { tipo: 'solto' };
    return [{
      id: d.id, titulo: texto(d.titulo, 120) || 'Diário sem título', vinculo, nos, ligacoes,
      vista: { x: finito(d.vista?.x, 0), y: finito(d.vista?.y, 0), z: limitar(finito(d.vista?.z, 1), ZOOM_MIN, ZOOM_MAX) },
      editadoEm: texto(d.editadoEm, 40),
      ...(d.fluxo === true ? { fluxo: true as const } : {}),
    }];
  });
}
export const serializar = (l: readonly Diario[]) => JSON.stringify({ versao: 1, diarios: l });

export function carregarDiarios(): Diario[] {
  try {
    return lerDiarios(localStorage.getItem(CHAVE_DIARIO));
  } catch {
    return [];
  }
}
/** false = não coube ou o armazenamento recusou (a tela avisa). */
export function salvarDiarios(l: readonly Diario[]): boolean {
  try {
    localStorage.setItem(CHAVE_DIARIO, serializar(l));
    return true;
  } catch {
    return false;
  }
}

/** Imagem renomeada ou movida na galeria: as caixas acompanham. Excluída: a caixa fica, sem imagem. */
export function seguirImagem(l: readonly Diario[], de: string, para: string | null): { diarios: Diario[]; mudou: boolean } {
  let mudou = false;
  const diarios = l.map((d) => {
    let mexeu = false;
    const nos = d.nos.map((n) => {
      if (!n.img) return n;
      const img = reescreverReferencia(n.img, de, para);
      if (img === n.img) return n;
      mexeu = mudou = true;
      const { img: _velha, ...resto } = n;
      return img ? { ...resto, img } : resto;
    });
    return mexeu ? { ...d, nos } : d;
  });
  return { diarios, mudou };
}
