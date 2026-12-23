// Diário de jogo (mapa mental): modelo puro. Tudo é imutável (cada mudança devolve um diário novo, reaproveitando o que não
// mudou), o que torna o desfazer barato e a tela redesenha só o que mudou. Guardado neste computador, no localStorage.
import { reescreverReferencia } from '../biblioteca';
import { ehCaminhoGaleria } from '../arquivos';

export const CHAVE_DIARIO = 'wayfarer-diario-v1';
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

export interface NoDiario {
  id: string;
  tipo: 'texto' | 'imagem';
  x: number;
  y: number;
  w: number;
  h: number;
  texto: string;
  /** caminho na galeria (biblioteca/...), só em caixas de imagem */
  img?: string;
  /** pessoa, lugar ou pista; sem isso a caixa é neutra */
  cat?: Categoria;
}
export interface Ligacao {
  id: string;
  a: string;
  b: string;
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

export function ligar(q: Quadro, a: string, b: string): Quadro {
  if (a === b || !q.nos.some((n) => n.id === a) || !q.nos.some((n) => n.id === b)) return q;
  if (q.ligacoes.some((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a))) return q;
  return { nos: q.nos, ligacoes: [...q.ligacoes, { id: novoId(), a, b }] };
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
export const tamanho = (w: number, h: number) => ({ w: Math.round(limitar(w, MIN_L, MAX_LADO)), h: Math.round(limitar(h, MIN_A, MAX_LADO)) });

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
export const paraBusca = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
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

/** Linha de uma ligação: de borda a borda, na direção dos centros. */
export function caminho(a: NoDiario, b: NoDiario): { x1: number; y1: number; x2: number; y2: number } {
  const c = (n: NoDiario) => ({ x: n.x + n.w / 2, y: n.y + n.h / 2 });
  const borda = (n: NoDiario, para: { x: number; y: number }) => {
    const o = c(n);
    const dx = para.x - o.x;
    const dy = para.y - o.y;
    const t = Math.min(1, dx ? n.w / 2 / Math.abs(dx) : 1, dy ? n.h / 2 / Math.abs(dy) : 1);
    return { x: o.x + dx * t, y: o.y + dy * t };
  };
  const p = borda(a, c(b));
  const q = borda(b, c(a));
  return { x1: p.x, y1: p.y, x2: q.x, y2: q.y };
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
      if (!n || typeof n.id !== 'string' || (n.tipo !== 'texto' && n.tipo !== 'imagem')) return [];
      const img = n.tipo === 'imagem' && typeof n.img === 'string' && ehCaminhoGaleria(n.img) ? n.img : undefined;
      const cat = categoriaValida(n.cat);
      return [{ id: n.id, tipo: n.tipo, x: finito(n.x, 0), y: finito(n.y, 0), ...tamanho(finito(n.w, 200), finito(n.h, 80)), texto: texto(n.texto), ...(img ? { img } : {}), ...(cat ? { cat } : {}) }];
    });
    const ids = new Set(nos.map((n) => n.id));
    const ligacoes: Ligacao[] = (Array.isArray(d.ligacoes) ? d.ligacoes : []).flatMap((l: any): Ligacao[] =>
      l && typeof l.id === 'string' && ids.has(l.a) && ids.has(l.b) && l.a !== l.b ? [{ id: l.id, a: l.a, b: l.b }] : []);
    const v = d.vinculo;
    const vinculo: Vinculo = v && (v.tipo === 'personagem' || v.tipo === 'campanha') && typeof v.id === 'string' ? { tipo: v.tipo, id: v.id } : { tipo: 'solto' };
    return [{
      id: d.id, titulo: texto(d.titulo, 120) || 'Diário sem título', vinculo, nos, ligacoes,
      vista: { x: finito(d.vista?.x, 0), y: finito(d.vista?.y, 0), z: limitar(finito(d.vista?.z, 1), ZOOM_MIN, ZOOM_MAX) },
      editadoEm: texto(d.editadoEm, 40),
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
