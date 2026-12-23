// Seleção em área (Rodada 3, Y1e): o que a mesa pode selecionar de uma vez (tokens, peças de mapa, fontes de luz,
// paredes/portas/janelas e desenhos/textos), o retângulo de seleção, mover em grupo e copiar/colar. TS puro, sem UI.
//
// Regras de quem pode selecionar o quê (a UI usa estas mesmas funções):
//   tokens e peças: só o mestre, com a camada Tokens/Mestre (andam juntas) ou Frente ativa; não travados, camada não travada.
//                   O jogador seleciona só o token dele (`meu`).
//   fontes e paredes: só o mestre, com a camada Luz ativa e a ferramenta Editar (é quando elas aparecem no mapa).
//   desenhos e textos: quem os fez (são locais), em qualquer camada.
import type { Pt } from './geometria';
import type { Pagina } from './paginas';
import { caixaComTraco, moverAnotacao, novoIdAnotacao, type Anotacao } from './anotacoes';
import { ehRecorte, recortesDaPagina, todosObjetos, type Recorte } from './recortes';
import { novoIdFonte, novoIdParede, type ConfigLuz, type FonteLuz, type Parede } from './luz';
import { CAMADAS_TOKEN, copiaDoToken, ladoPx, novoIdToken, todosTokens, type CamadaToken, type Retangulo, type Token } from './tokens';

// ---------- a seleção mista ----------
export type TipoSel = 'tokens' | 'pecas' | 'fontes' | 'paredes' | 'desenhos';
export const TIPOS_SEL: TipoSel[] = ['tokens', 'pecas', 'fontes', 'paredes', 'desenhos'];
export type SelecaoMista = Record<TipoSel, string[]>;

export const selecaoVazia = (): SelecaoMista => ({ tokens: [], pecas: [], fontes: [], paredes: [], desenhos: [] });
export const totalSelecao = (s: SelecaoMista) => TIPOS_SEL.reduce((n, t) => n + s[t].length, 0);
/** só o tipo dado tem itens */
export const soDoTipo = (s: SelecaoMista, tipo: TipoSel) => s[tipo].length > 0 && TIPOS_SEL.every((t) => t === tipo || s[t].length === 0);
/** seleção só com `id` do tipo dado */
export const selecaoDe = (tipo: TipoSel, ids: string[]): SelecaoMista => ({ ...selecaoVazia(), [tipo]: ids });
/** soma as duas (sem repetir) */
export function unirSelecoes(a: SelecaoMista, b: SelecaoMista): SelecaoMista {
  const r = selecaoVazia();
  for (const t of TIPOS_SEL) r[t] = [...new Set([...a[t], ...b[t]])];
  return r;
}
/** Shift/Ctrl+clique: põe o item se não estava, tira se estava. */
export function alternarItem(s: SelecaoMista, tipo: TipoSel, id: string): SelecaoMista {
  return { ...s, [tipo]: s[tipo].includes(id) ? s[tipo].filter((x) => x !== id) : [...s[tipo], id] };
}
export const selecaoIgual = (a: SelecaoMista, b: SelecaoMista) => TIPOS_SEL.every((t) => a[t].length === b[t].length && a[t].every((id, i) => id === b[t][i]));

// ---------- o que é editável agora ----------
const NA_PILHA_JUNTA = (c: CamadaToken) => c === 'tokens' || c === 'mestre';
/** Tokens e Mestre andam juntos para o mestre; a Frente é só dela. */
export function camadaEditavelDeTokens(ehMestre: boolean, camadaAtiva: string): CamadaToken | null {
  return ehMestre && (CAMADAS_TOKEN as string[]).includes(camadaAtiva) ? (camadaAtiva as CamadaToken) : null;
}
const mesmoGrupo = (camada: CamadaToken, ativa: CamadaToken | null) => camada === ativa || (ativa !== null && ativa !== 'frente' && NA_PILHA_JUNTA(camada) && NA_PILHA_JUNTA(ativa));
const camadaLivre = (p: Pagina, c: CamadaToken) => p.camadas[c].travada !== true;

/** Tokens que quem usa pode mexer agora, na ordem de desenho (o último fica por cima). */
export function tokensEditaveis(p: Pagina, ehMestre: boolean, camadaAtiva: string): Token[] {
  const ativa = camadaEditavelDeTokens(ehMestre, camadaAtiva);
  return todosTokens(p)
    .filter((x) => (ehMestre ? mesmoGrupo(x.camada, ativa) && x.token.travado !== true && camadaLivre(p, x.camada) : x.token.meu === true))
    .map((x) => x.token);
}
/** Peças de mapa (recortes) que o mestre pode mexer agora. */
export function pecasEditaveis(p: Pagina, ehMestre: boolean, camadaAtiva: string): Recorte[] {
  const ativa = camadaEditavelDeTokens(ehMestre, camadaAtiva);
  if (!ativa) return [];
  return recortesDaPagina(p).filter((x) => mesmoGrupo(x.camada, ativa) && x.recorte.travado !== true && camadaLivre(p, x.camada)).map((x) => x.recorte);
}

// ---------- geometria ----------
export interface RetNorm {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
export const normalizar = (r: Retangulo): RetNorm => ({ x0: Math.min(r.x0, r.x1), y0: Math.min(r.y0, r.y1), x1: Math.max(r.x0, r.x1), y1: Math.max(r.y0, r.y1) });
const dentroDe = (p: Pt, r: RetNorm) => p.x >= r.x0 && p.x <= r.x1 && p.y >= r.y0 && p.y <= r.y1;
/** o segmento a-b encosta no retângulo? (ponta dentro, ou cruza uma das bordas) */
export function segmentoToca(a: Pt, b: Pt, r: RetNorm): boolean {
  if (dentroDe(a, r) || dentroDe(b, r)) return true;
  const cruza = (p1: Pt, p2: Pt, p3: Pt, p4: Pt) => {
    const o = (p: Pt, q: Pt, s: Pt) => Math.sign((q.x - p.x) * (s.y - p.y) - (q.y - p.y) * (s.x - p.x));
    return o(p1, p2, p3) !== o(p1, p2, p4) && o(p3, p4, p1) !== o(p3, p4, p2);
  };
  const c: Pt[] = [{ x: r.x0, y: r.y0 }, { x: r.x1, y: r.y0 }, { x: r.x1, y: r.y1 }, { x: r.x0, y: r.y1 }];
  return c.some((q, i) => cruza(a, b, q, c[(i + 1) % 4]));
}
export interface CaixaMundo {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
const caixaDePontos = (pts: Pt[]): CaixaMundo => ({ x0: Math.min(...pts.map((q) => q.x)), y0: Math.min(...pts.map((q) => q.y)), x1: Math.max(...pts.map((q) => q.x)), y1: Math.max(...pts.map((q) => q.y)) });
const tocaCaixa = (c: CaixaMundo, r: RetNorm) => c.x1 >= r.x0 && c.x0 <= r.x1 && c.y1 >= r.y0 && c.y0 <= r.y1;

// ---------- o que cai dentro do retângulo ----------
/** Tokens: a caixa encosta no retângulo. */
export function tokensNaArea(tokens: readonly Token[], r: Retangulo, celulaPx: number): string[] {
  const n = normalizar(r);
  return tokens.filter((t) => tocaCaixa({ x0: t.x - ladoPx(t, celulaPx) / 2, y0: t.y - ladoPx(t, celulaPx) / 2, x1: t.x + ladoPx(t, celulaPx) / 2, y1: t.y + ladoPx(t, celulaPx) / 2 }, n)).map((t) => t.id);
}
/** Peças: só as que cabem inteiras dentro do retângulo (uma peça grande de fundo não vem junto a cada seleção). */
export function pecasNaArea(pecas: readonly Recorte[], r: Retangulo): string[] {
  const n = normalizar(r);
  return pecas.filter((p) => p.x - p.largura / 2 >= n.x0 && p.x + p.largura / 2 <= n.x1 && p.y - p.altura / 2 >= n.y0 && p.y + p.altura / 2 <= n.y1).map((p) => p.id);
}
/** Fontes de luz: o ponto da fonte (já com a posição do token, se presa a um) está dentro. */
export function fontesNaArea(fontes: readonly FonteLuz[], r: Retangulo, posicao: (f: FonteLuz) => Pt = (f) => f): string[] {
  const n = normalizar(r);
  return fontes.filter((f) => dentroDe(posicao(f), n)).map((f) => f.id);
}
/** Paredes, portas e janelas: algum trecho encosta no retângulo. */
export function paredesNaArea(paredes: readonly Parede[], r: Retangulo): string[] {
  const n = normalizar(r);
  return paredes
    .filter((w) => {
      if (w.pontos.length === 1) return dentroDe(w.pontos[0], n);
      const seg = w.pontos.slice(1).map((q, i) => [w.pontos[i], q] as const);
      if (w.fechada && w.pontos.length > 2) seg.push([w.pontos[w.pontos.length - 1], w.pontos[0]]);
      return seg.some(([a, b]) => segmentoToca(a, b, n));
    })
    .map((w) => w.id);
}
/** Desenhos, textos e medidas: a caixa deles encosta no retângulo. */
export function desenhosNaArea(lista: readonly Anotacao[], r: Retangulo): string[] {
  const n = normalizar(r);
  return lista.filter((a) => { const c = caixaComTraco(a); return tocaCaixa({ x0: c.x, y0: c.y, x1: c.x + c.l, y1: c.y + c.a }, n); }).map((a) => a.id);
}
/** A peça mais por cima sob o ponto (retângulo da peça). */
export function pecaNoPonto(pecas: readonly Recorte[], p: Pt): Recorte | null {
  for (let i = pecas.length - 1; i >= 0; i--) {
    const r = pecas[i];
    if (Math.abs(p.x - r.x) <= r.largura / 2 && Math.abs(p.y - r.y) <= r.altura / 2) return r;
  }
  return null;
}

// ---------- mover ----------
/** Move peças de mapa (centro novo por id). */
export function moverPecas(p: Pagina, movs: readonly { id: string; x: number; y: number }[]): Pagina {
  if (!movs.length) return p;
  const por = new Map(movs.map((m) => [m.id, m]));
  let mudou = false;
  const objetos = { ...p.objetos };
  for (const c of CAMADAS_TOKEN) {
    const nova = p.objetos[c].map((o) => {
      const m = por.get(o.id);
      if (!m || !ehRecorte(o) || (o.x === m.x && o.y === m.y)) return o;
      mudou = true;
      return { ...o, x: m.x, y: m.y };
    });
    if (nova.some((o, i) => o !== p.objetos[c][i])) objetos[c] = nova;
  }
  return mudou ? { ...p, objetos } : p;
}
const arred = (n: number) => Math.round(n * 1000) / 1000;
/** Move fontes soltas (as presas a token andam com o token) e paredes inteiras. */
export function moverNaLuz(l: ConfigLuz, fontes: readonly string[], paredes: readonly string[], dx: number, dy: number): ConfigLuz {
  if (dx === 0 && dy === 0) return l;
  const f = new Set(fontes);
  const w = new Set(paredes);
  return {
    ...l,
    fontes: l.fontes.map((x) => (f.has(x.id) && !x.tokenId ? { ...x, x: arred(x.x + dx), y: arred(x.y + dy) } : x)),
    paredes: l.paredes.map((x) => (w.has(x.id) ? { ...x, pontos: x.pontos.map((q) => ({ x: arred(q.x + dx), y: arred(q.y + dy) })) } : x)),
  };
}
/** Remove fontes e paredes por id. */
export function removerDaLuz(l: ConfigLuz, fontes: readonly string[], paredes: readonly string[]): ConfigLuz {
  const f = new Set(fontes);
  const w = new Set(paredes);
  return { ...l, fontes: l.fontes.filter((x) => !f.has(x.id)), paredes: l.paredes.filter((x) => !w.has(x.id)) };
}

// ---------- copiar e colar ----------
export type ItemCopiado =
  | { k: 'token'; token: Token; camada: CamadaToken }
  | { k: 'peca'; recorte: Recorte; camada: CamadaToken }
  | { k: 'fonte'; fonte: FonteLuz }
  | { k: 'parede'; parede: Parede }
  | { k: 'desenho'; an: Anotacao };

/** A área de transferência da mesa: sobrevive à troca de página (e vale para qualquer página da mesma sessão). */
let transferencia: ItemCopiado[] = [];
export const lerTransferencia = (): ItemCopiado[] => transferencia;
export const guardarTransferencia = (itens: ItemCopiado[]) => {
  transferencia = itens;
};

/** Cópias independentes (nada compartilha referência com a página). */
export function itensDaSelecao(p: Pagina, luz: ConfigLuz, anotacoes: readonly Anotacao[], s: SelecaoMista): ItemCopiado[] {
  const out: ItemCopiado[] = [];
  const tk = new Set(s.tokens);
  for (const x of todosTokens(p)) if (tk.has(x.token.id)) out.push({ k: 'token', token: clone(x.token), camada: x.camada });
  const pc = new Set(s.pecas);
  for (const x of todosObjetos(p)) if (pc.has(x.objeto.id) && ehRecorte(x.objeto)) out.push({ k: 'peca', recorte: clone(x.objeto), camada: x.camada });
  const fs = new Set(s.fontes);
  for (const f of luz.fontes) if (fs.has(f.id)) out.push({ k: 'fonte', fonte: clone(f) });
  const ws = new Set(s.paredes);
  for (const w of luz.paredes) if (ws.has(w.id)) out.push({ k: 'parede', parede: clone(w) });
  const ds = new Set(s.desenhos);
  for (const a of anotacoes) if (ds.has(a.id)) out.push({ k: 'desenho', an: clone(a) });
  return out;
}
// (cópia profunda simples: os dados da página podem vir de $state)
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** A caixa de um item copiado, em px do mundo. */
export function caixaDoItem(i: ItemCopiado, celulaPx: number): CaixaMundo {
  if (i.k === 'token') {
    const m = ladoPx(i.token, celulaPx) / 2;
    return { x0: i.token.x - m, y0: i.token.y - m, x1: i.token.x + m, y1: i.token.y + m };
  }
  if (i.k === 'peca') return { x0: i.recorte.x - i.recorte.largura / 2, y0: i.recorte.y - i.recorte.altura / 2, x1: i.recorte.x + i.recorte.largura / 2, y1: i.recorte.y + i.recorte.altura / 2 };
  if (i.k === 'fonte') return { x0: i.fonte.x, y0: i.fonte.y, x1: i.fonte.x, y1: i.fonte.y };
  if (i.k === 'parede') return caixaDePontos(i.parede.pontos);
  const c = caixaComTraco(i.an);
  return { x0: c.x, y0: c.y, x1: c.x + c.l, y1: c.y + c.a };
}
/** Caixa que envolve os itens copiados (a referência para colar perto do ponteiro). */
export function caixaDosItens(itens: readonly ItemCopiado[], celulaPx: number): CaixaMundo | null {
  const cs = itens.map((i) => caixaDoItem(i, celulaPx));
  if (!cs.length) return null;
  return { x0: Math.min(...cs.map((c) => c.x0)), y0: Math.min(...cs.map((c) => c.y0)), x1: Math.max(...cs.map((c) => c.x1)), y1: Math.max(...cs.map((c) => c.y1)) };
}
export const centroDaCaixa = (c: CaixaMundo): Pt => ({ x: (c.x0 + c.x1) / 2, y: (c.y0 + c.y1) / 2 });

export interface Colagem {
  tokens: { token: Token; camada: CamadaToken }[];
  pecas: { recorte: Recorte; camada: CamadaToken }[];
  fontes: FonteLuz[];
  paredes: Parede[];
  desenhos: Anotacao[];
}
export interface OpcoesColagem {
  /** quem cola é o mestre (só ele cria tokens, peças, fontes e paredes) */
  ehMestre: boolean;
  /** camadas travadas na página de destino (o que iria para elas é pulado) */
  travadas?: readonly CamadaToken[];
  /** ids já usados na página de destino */
  idsObjetos: Iterable<string>;
  idsFontes: Iterable<string>;
  idsParedes: Iterable<string>;
}
/** As cópias prontas para entrar na página: ids novos, tudo deslocado por `d`. Sem permissão / camada travada: o item fica de fora. */
export function planejarColagem(itens: readonly ItemCopiado[], d: Pt, o: OpcoesColagem): Colagem {
  const c: Colagem = { tokens: [], pecas: [], fontes: [], paredes: [], desenhos: [] };
  const usadosObj = new Set(o.idsObjetos);
  const usadosF = new Set(o.idsFontes);
  const usadosW = new Set(o.idsParedes);
  const livre = (cam: CamadaToken) => !o.travadas?.includes(cam);
  for (const i of itens) {
    if (i.k === 'desenho') {
      c.desenhos.push(moverAnotacao({ ...i.an, id: novoIdAnotacao() }, d.x, d.y));
      continue;
    }
    if (!o.ehMestre) continue;
    if (i.k === 'token' && livre(i.camada)) {
      const id = novoIdToken(usadosObj);
      usadosObj.add(id);
      c.tokens.push({ token: copiaDoToken(i.token, id, d), camada: i.camada });
    } else if (i.k === 'peca' && livre(i.camada)) {
      const id = novoIdToken(usadosObj);
      usadosObj.add(id);
      c.pecas.push({ recorte: { ...i.recorte, id, x: i.recorte.x + d.x, y: i.recorte.y + d.y, travado: false }, camada: i.camada });
    } else if (i.k === 'fonte') {
      const id = novoIdFonte(usadosF);
      usadosF.add(id);
      const { tokenId: _preso, ...resto } = i.fonte;
      // presa a um token: a cópia é solta, onde o token estava (mais o deslocamento)
      c.fontes.push({ ...resto, id, x: arred(i.fonte.x + d.x), y: arred(i.fonte.y + d.y) });
    } else if (i.k === 'parede') {
      const id = novoIdParede(usadosW);
      usadosW.add(id);
      c.paredes.push({ ...i.parede, id, pontos: i.parede.pontos.map((q) => ({ x: arred(q.x + d.x), y: arred(q.y + d.y) })) });
    }
  }
  return c;
}
export const totalColagem = (c: Colagem) => c.tokens.length + c.pecas.length + c.fontes.length + c.paredes.length + c.desenhos.length;

// ---------- configurar em lote ----------
/** O valor de um campo na seleção: o mesmo em todos, ou "misto" (a tela mostra "—"). */
export type Comum<T> = { misto: false; valor: T } | { misto: true };
export function valorComum<T>(valores: readonly T[], igual: (a: T, b: T) => boolean = (a, b) => a === b): Comum<T> | null {
  if (!valores.length) return null;
  return valores.every((v) => igual(v, valores[0])) ? { misto: false, valor: valores[0] } : { misto: true };
}
