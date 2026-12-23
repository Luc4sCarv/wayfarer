// Tokens do mapa: modelo, tamanho por categoria do T20, encaixe na grade (quadrada, hex e isométrica), seleção,
// numeração de duplicatas, barras de PV/PM, condições e o reducer das ações sobre uma página. TS puro, sem UI.
//
// Um token é um objeto da página (`objetos.tokens`, `objetos.mestre` ou `objetos.frente`) com `tipo: 'token'`.
// A posição (x, y) é o CENTRO do token, em px do mundo. A camada é onde ele está guardado:
//   tokens: os jogadores veem (se a camada estiver visível); mestre: nunca vai à rede; frente: por cima dos tokens.
// O que o servidor deixa passar aos jogadores está em `tokenParaRede` (e no filtro do servidor Rust): a ligação
// com a ficha de ameaça nunca sai do computador do mestre.
import { celulaEm, centroDe, distanciaNaGrade, encaixar, type ContextoGrade, type Pt } from './geometria';
import type { ObjetoMapa, Pagina } from './paginas';
import { mimeDeMidiaValido } from './midia';
import { ehMolduraToken, type MolduraToken } from '../regras/molduras';
import { anonimos, reconciliar, sustentosDeJson, visiveis, type Sustento } from '../regras/magias/sustento';

// ---------- tamanho por categoria (Livro Básico, Tabela 1-21: Tamanho de Criaturas) ----------
export type CategoriaTamanho = 'minusculo' | 'pequeno' | 'medio' | 'grande' | 'enorme' | 'colossal';
export interface InfoCategoria {
  id: CategoriaTamanho;
  nome: string;
  /** espaço ocupado pela criatura, em metros (livro) */
  espacoM: number;
  /** lado em quadrados (1 quadrado = 1,5 m): 3 m = 2x2 */
  celulas: number;
}
/** Minúsculo, Pequeno e Médio: 1,5 m (1x1). Grande: 3 m (2x2). Enorme: 4,5 m (3x3). Colossal: 9 m (6x6). */
export const CATEGORIAS_TAMANHO: InfoCategoria[] = [
  { id: 'minusculo', nome: 'Minúsculo', espacoM: 1.5, celulas: 1 },
  { id: 'pequeno', nome: 'Pequeno', espacoM: 1.5, celulas: 1 },
  { id: 'medio', nome: 'Médio', espacoM: 1.5, celulas: 1 },
  { id: 'grande', nome: 'Grande', espacoM: 3, celulas: 2 },
  { id: 'enorme', nome: 'Enorme', espacoM: 4.5, celulas: 3 },
  { id: 'colossal', nome: 'Colossal', espacoM: 9, celulas: 6 },
];
export const COLOSSAL_MIN = 4;
export const CELULAS_MAX = 12;
export const ehCategoria = (v: unknown): v is CategoriaTamanho => CATEGORIAS_TAMANHO.some((c) => c.id === v);
export const nomeCategoria = (c: CategoriaTamanho) => CATEGORIAS_TAMANHO.find((x) => x.id === c)?.nome ?? c;
/** Lado do token em quadrados. Só o Colossal varia (4 ou mais; o padrão do livro é 9 m = 6). */
export function celulasDaCategoria(c: CategoriaTamanho, colossal = 6): number {
  if (c === 'colossal') return Math.min(CELULAS_MAX, Math.max(COLOSSAL_MIN, Math.round(colossal)));
  return CATEGORIAS_TAMANHO.find((x) => x.id === c)?.celulas ?? 1;
}
/**
 * Escala do DESENHO do token dentro do quadrado que ele ocupa. Minúsculo, Pequeno e Médio ocupam o mesmo espaço (1,5 m = 1 quadrado,
 * Tabela 1-21), então a categoria não muda `celulas`, só o tamanho do desenho: Pequeno 75% e Minúsculo 50%, centralizados. Maiores: 100%.
 */
export const ESCALA_CATEGORIA: Record<CategoriaTamanho, number> = { minusculo: 0.5, pequeno: 0.75, medio: 1, grande: 1, enorme: 1, colossal: 1 };
export const escalaDaCategoria = (c: CategoriaTamanho | undefined): number => (c ? ESCALA_CATEGORIA[c] ?? 1 : 1);
/** Categoria de um nome do livro ("Médio", "medio", "Colossal"...); desconhecido = Médio. */
export function categoriaDeTexto(t: string): CategoriaTamanho {
  const n = t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  return ehCategoria(n) ? n : 'medio';
}

// ---------- modelo ----------
export type CamadaToken = 'tokens' | 'mestre' | 'frente';
export const CAMADAS_TOKEN: CamadaToken[] = ['mestre', 'tokens', 'frente']; // ordem de desenho (de baixo para cima)
export const ehCamadaToken = (v: unknown): v is CamadaToken => v === 'tokens' || v === 'mestre' || v === 'frente';
export type FormaToken = 'redondo' | 'quadrado';
export type VisBarras = 'todos' | 'dono' | 'mestre';
export const VIS_BARRAS: { id: VisBarras; nome: string }[] = [
  { id: 'todos', nome: 'Todos veem' },
  { id: 'dono', nome: 'Dono e mestre' },
  { id: 'mestre', nome: 'Só o mestre' },
];
export const ehVisBarras = (v: unknown): v is VisBarras => VIS_BARRAS.some((x) => x.id === v);

export interface Barra {
  v: number;
  max: number;
}
export interface TokenImagem {
  /** caminho no disco do mestre (não vai pela rede) */
  arquivo: string;
  /** id da imagem na rede */
  id: string;
  mime: string;
}
/** Ligação com a origem do token. Só existe no computador do mestre. */
export type Ligacao = { tipo: 'jogador'; nome: string } | { tipo: 'ameaca'; id: string };

export interface Token extends ObjetoMapa {
  tipo: 'token';
  nome: string;
  mostrarNome: boolean;
  categoria: CategoriaTamanho;
  /** lado em quadrados */
  celulas: number;
  forma: FormaToken;
  /** cor da borda */
  cor: string;
  /** graus, no sentido horário */
  rot: number;
  imagem: TokenImagem | null;
  /** id do perfil do jogador que pode mover (null = só o mestre). Tokens antigos guardavam o NOME: `migrarDonos` troca pelo id */
  dono: string | null;
  ligacao: Ligacao | null;
  barras: { pv: Barra | null; pm: Barra | null };
  visBarras: VisBarras;
  condicoes: string[];
  /** quais das condições vieram de magia (magia não agrava magia); só o mestre guarda */
  condicoesMagia?: string[];
  /** quem sustenta cada condição (magias, à mão); só o mestre guarda, e só em token que não é de jogador (a dele está na ficha) */
  sustentos?: Sustento[];
  /** 0 PV ou menos: quem marca é o mestre (`marcarCaidos`); vai à rede para quem vê o token */
  caido?: boolean;
  /** posição livre: este token não encaixa na grade ao ser movido (a página pode mandar o mesmo para todos) */
  livre?: boolean;
  /** moldura posta pelo mestre neste token; sem ela vale a que o dono escolheu na tela Tokens (vai no resumo dele) */
  moldura?: MolduraToken;
  /** o mestre travou o token: não se arrasta nem se edita sem destravar; vai à rede para o servidor segurar também o jogador */
  travado?: boolean;
  /** só nas páginas recebidas pela rede: o servidor diz se este token é seu */
  meu?: boolean;
  /** só nas páginas recebidas pela rede: o token é de algum jogador (o id do dono não vem) */
  aliado?: boolean;
  /** Fase 9: até onde o token enxerga com a iluminação dinâmica, em quadrados (ausente = sem limite, só as paredes) */
  alcanceVisao?: number;
  /** Fase 9 parte B: visão no escuro e na penumbra, em quadrados a partir do centro (ausente = não tem). O padrão da raça vem de `visaoDaRaca` (visao.ts). */
  visaoEscuro?: number;
  visaoPenumbra?: number;
  /** anotações do mestre sobre o token: ficam só no computador do mestre (nunca vão à rede) */
  notas?: string;
}
export const ALCANCE_VISAO_MAX = 200;
export const MAX_NOTAS_TOKEN = 2000;
const visaoOk = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;

export const COR_TOKEN_PADRAO = '#a9cdb0';
export const COR_JOGADOR = '#4f8fe0';
export const COR_AMEACA = '#c0392b';
export const CORES_TOKEN = ['#a9cdb0', '#4f8fe0', '#c0392b', '#e0b86a', '#b36bd6', '#e07a3a', '#ffffff', '#222222'];
export const MAX_NOME_TOKEN = 60;
export const MAX_CONDICOES = 24;
export const MAX_TOKENS_CAMADA = 2000;

const ehObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const ehNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const limitar = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const corValida = (v: unknown, padrao: string) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : padrao);
const idRede = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v);

export function novoIdToken(existentes: Iterable<string> = []): string {
  const usados = new Set(existentes);
  let id = '';
  do id = `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  while (usados.has(id));
  return id;
}

export const ehToken = (o: unknown): o is Token => ehObj(o) && o.tipo === 'token' && typeof o.id === 'string';

/** As condições e, junto, quem as sustenta: o que mudou por fora das magias (painel, atalho) foi posto ou tirado à mão. */
function condicoesDoToken(base: Partial<Pick<Token, 'condicoes' | 'condicoesMagia' | 'sustentos'>>): Pick<Token, 'condicoes' | 'condicoesMagia' | 'sustentos'> {
  const condicoes = base.condicoes ?? [];
  const sustentos = base.sustentos && reconciliar(base.sustentos, condicoes);
  const condicoesMagia = sustentos ? visiveis(sustentos, condicoes).condicoesMagia : (base.condicoesMagia ?? []).filter((c) => condicoes.includes(c));
  return { condicoes, ...(condicoesMagia.length ? { condicoesMagia } : {}), ...(sustentos ? { sustentos } : {}) };
}

/** Token com todos os campos (o que faltar recebe o padrão). */
export function novoToken(base: Partial<Token> & { id: string }): Token {
  const categoria = base.categoria && ehCategoria(base.categoria) ? base.categoria : 'medio';
  return {
    tipo: 'token',
    id: base.id,
    x: base.x ?? 0,
    y: base.y ?? 0,
    nome: (base.nome ?? '').slice(0, MAX_NOME_TOKEN),
    mostrarNome: base.mostrarNome ?? true,
    categoria,
    celulas: limitar(Math.round(base.celulas ?? celulasDaCategoria(categoria)), 1, CELULAS_MAX),
    forma: base.forma ?? 'redondo',
    cor: base.cor ?? COR_TOKEN_PADRAO,
    rot: normalizarGraus(base.rot ?? 0),
    imagem: base.imagem ?? null,
    dono: base.dono ?? null,
    ligacao: base.ligacao ?? null,
    barras: { pv: base.barras?.pv ?? null, pm: base.barras?.pm ?? null },
    visBarras: base.visBarras ?? 'dono',
    ...condicoesDoToken(base),
    ...(base.livre ? { livre: true } : {}),
    ...(base.caido ? { caido: true } : {}),
    ...(base.travado ? { travado: true } : {}),
    ...(base.meu ? { meu: true } : {}),
    ...(base.aliado ? { aliado: true } : {}),
    ...(ehMolduraToken(base.moldura) ? { moldura: base.moldura } : {}),
    ...(visaoOk(base.visaoEscuro) ? { visaoEscuro: limitar(Math.round(base.visaoEscuro * 10) / 10, 0.5, ALCANCE_VISAO_MAX) } : {}),
    ...(visaoOk(base.visaoPenumbra) ? { visaoPenumbra: limitar(Math.round(base.visaoPenumbra * 10) / 10, 0.5, ALCANCE_VISAO_MAX) } : {}),
    ...(typeof base.notas === 'string' && base.notas.trim() ? { notas: base.notas.slice(0, MAX_NOTAS_TOKEN) } : {}),
    ...(typeof base.alcanceVisao === 'number' && Number.isFinite(base.alcanceVisao) && base.alcanceVisao > 0 ? { alcanceVisao: limitar(Math.round(base.alcanceVisao * 10) / 10, 0.5, ALCANCE_VISAO_MAX) } : {}),
  };
}

export const normalizarGraus = (g: number) => ((Math.round(g) % 360) + 360) % 360;

function barraDeJson(v: unknown): Barra | null {
  if (!ehObj(v) || !ehNum(v.v) || !ehNum(v.max)) return null;
  const max = limitar(Math.round(v.max), 0, 100_000);
  return { v: limitar(Math.round(v.v), -10_000, 100_000), max };
}
function imagemDeJson(v: unknown): TokenImagem | null {
  if (!ehObj(v) || !idRede(v.id) || typeof v.arquivo !== 'string' || !v.arquivo) return null;
  return { arquivo: v.arquivo, id: v.id, mime: mimeDeMidiaValido(v.mime) ? v.mime : 'image/webp' };
}
function ligacaoDeJson(v: unknown): Ligacao | null {
  if (!ehObj(v)) return null;
  if (v.tipo === 'jogador' && typeof v.nome === 'string' && v.nome) return { tipo: 'jogador', nome: v.nome.slice(0, 40) };
  if (v.tipo === 'ameaca' && typeof v.id === 'string' && v.id) return { tipo: 'ameaca', id: v.id.slice(0, 64) };
  return null;
}

/** Lê um token (do disco ou da rede) com todos os campos validados. Fora do formato => null. */
export function tokenDeJson(v: unknown): Token | null {
  if (!ehObj(v) || v.tipo !== 'token' || typeof v.id !== 'string' || !v.id || v.id.length > 64 || !ehNum(v.x) || !ehNum(v.y)) return null;
  const b = ehObj(v.barras) ? v.barras : {};
  const categoria = ehCategoria(v.categoria) ? v.categoria : 'medio';
  return novoToken({
    id: v.id,
    x: limitar(v.x, -1e7, 1e7),
    y: limitar(v.y, -1e7, 1e7),
    nome: typeof v.nome === 'string' ? v.nome.replace(/[\u0000-\u001f]/g, '') : '',
    mostrarNome: typeof v.mostrarNome === 'boolean' ? v.mostrarNome : true,
    categoria,
    celulas: ehNum(v.celulas) ? v.celulas : celulasDaCategoria(categoria),
    forma: v.forma === 'quadrado' ? 'quadrado' : 'redondo',
    cor: corValida(v.cor, COR_TOKEN_PADRAO),
    rot: ehNum(v.rot) ? v.rot : 0,
    imagem: imagemDeJson(v.imagem),
    dono: typeof v.dono === 'string' && v.dono ? v.dono.slice(0, 40) : null,
    ligacao: ligacaoDeJson(v.ligacao),
    barras: { pv: barraDeJson(b.pv), pm: barraDeJson(b.pm) },
    visBarras: ehVisBarras(v.visBarras) ? v.visBarras : 'dono',
    condicoes: Array.isArray(v.condicoes) ? [...new Set(v.condicoes.filter((c): c is string => typeof c === 'string' && c.length > 0 && c.length <= 40))].slice(0, MAX_CONDICOES) : [],
    condicoesMagia: Array.isArray(v.condicoesMagia) ? v.condicoesMagia.filter((c): c is string => typeof c === 'string').slice(0, MAX_CONDICOES) : undefined,
    sustentos: sustentosDeJson(v.sustentos),
    livre: v.livre === true,
    caido: v.caido === true,
    travado: v.travado === true,
    meu: v.meu === true,
    aliado: v.aliado === true,
    moldura: ehMolduraToken(v.moldura) ? v.moldura : undefined,
    alcanceVisao: ehNum(v.alcanceVisao) ? v.alcanceVisao : undefined,
    visaoEscuro: ehNum(v.visaoEscuro) ? v.visaoEscuro : undefined,
    visaoPenumbra: ehNum(v.visaoPenumbra) ? v.visaoPenumbra : undefined,
    notas: typeof v.notas === 'string' ? v.notas : undefined,
  });
}

/** Lê a lista de objetos de uma camada: tokens validados; outros objetos (futuros recortes) passam como estão. */
export function objetosDeCamada(v: unknown): ObjetoMapa[] {
  if (!Array.isArray(v)) return [];
  const saida: ObjetoMapa[] = [];
  for (const o of v) {
    if (saida.length >= MAX_TOKENS_CAMADA) break;
    if (ehObj(o) && o.tipo === 'token') {
      const t = tokenDeJson(o);
      if (t) saida.push(t);
    } else if (ehObj(o) && typeof o.id === 'string' && ehNum(o.x) && ehNum(o.y)) saida.push(o as ObjetoMapa);
  }
  return saida;
}

/** O que o mestre manda ao servidor de um token (o servidor filtra de novo). Sem a ligação e sem o caminho da imagem. */
export function tokenParaRede(t: Token): Record<string, unknown> {
  return {
    tipo: 'token', id: t.id, x: t.x, y: t.y, nome: t.nome, mostrarNome: t.mostrarNome, celulas: t.celulas, categoria: t.categoria, forma: t.forma, cor: t.cor, rot: t.rot,
    imagem: t.imagem ? { id: t.imagem.id, mime: t.imagem.mime } : null,
    dono: t.dono, barras: t.barras, visBarras: t.visBarras, condicoes: t.condicoes, livre: t.livre === true,
    ...(t.alcanceVisao ? { alcanceVisao: t.alcanceVisao } : {}),
    ...(t.caido ? { caido: true } : {}),
    ...(t.travado ? { travado: true } : {}),
    ...(t.moldura ? { moldura: t.moldura } : {}),
    ...(t.visaoEscuro ? { visaoEscuro: t.visaoEscuro } : {}),
    ...(t.visaoPenumbra ? { visaoPenumbra: t.visaoPenumbra } : {}),
  };
}

// ---------- consultas ----------
export const tokensDaCamada = (p: Pagina, c: CamadaToken): Token[] => p.objetos[c].filter(ehToken);
export function todosTokens(p: Pagina): { token: Token; camada: CamadaToken }[] {
  return CAMADAS_TOKEN.flatMap((camada) => tokensDaCamada(p, camada).map((token) => ({ token, camada })));
}
export const tokenPorId = (p: Pagina, id: string): { token: Token; camada: CamadaToken } | null => todosTokens(p).find((x) => x.token.id === id) ?? null;
export const camadaDoToken = (p: Pagina, id: string): CamadaToken | null => tokenPorId(p, id)?.camada ?? null;

/** Imagem enviada aos jogadores de um objeto (token ou recorte), se tiver. */
export function imagemDoObjeto(o: ObjetoMapa): TokenImagem | null {
  const i = (o as { imagem?: unknown }).imagem;
  return ehObj(i) && typeof i.id === 'string' && typeof i.arquivo === 'string' && typeof i.mime === 'string' ? (i as unknown as TokenImagem) : null;
}

/** Ids das imagens (fundo, tokens e recortes) que a página usa: o servidor só serve estas aos jogadores. */
export function idsDeImagens(p: { fundo: { id: string } | null; objetos: { tokens: ObjetoMapa[]; frente: ObjetoMapa[] } }): string[] {
  const ids = new Set<string>();
  if (p.fundo) ids.add(p.fundo.id);
  for (const o of [...p.objetos.tokens, ...p.objetos.frente]) {
    const i = imagemDoObjeto(o);
    if (i) ids.add(i.id);
  }
  return [...ids];
}

// ---------- geometria ----------
export const ladoPx = (t: Pick<Token, 'celulas'>, celulaPx: number) => t.celulas * celulaPx;

/**
 * Prende o centro do token à grade: tokens de lado ímpar (1x1, 3x3) ficam no centro de uma célula; os de lado par
 * (2x2, 4x4...) no encontro de quatro células (quadrado). Em hex e isométrica o centro é sempre o de uma célula.
 */
export function encaixarToken(p: Pt, celulas: number, g: ContextoGrade): Pt {
  const par = g.tipo === 'quadrado' && celulas % 2 === 0;
  return encaixar(p, par ? 'canto' : 'centro', g);
}

/**
 * O token encaixa na grade ao ser arrastado? Precisa de a página encaixar (padrão) e de o token não ser livre; segurar Alt
 * inverte isso só durante o arrasto (ignora a grade).
 */
export function encaixaNaGrade(paginaEncaixa: boolean, token: Pick<Token, 'livre'> | null | undefined, alt = false): boolean {
  return alt ? false : paginaEncaixa && token?.livre !== true;
}

/** Célula (c, r) em que o centro do token está (grade quadrada: a célula do canto superior esquerdo, para lado par). */
export function celulaDoToken(t: Pick<Token, 'x' | 'y' | 'celulas'>, g: ContextoGrade): { c: number; r: number } {
  return celulaEm(g.tipo, g.tam, { x: t.x - g.dx, y: t.y - g.dy });
}
export function centroDaCelula(c: number, r: number, g: ContextoGrade): Pt {
  const m = centroDe(g.tipo, g.tam, { c, r });
  return { x: m.x + g.dx, y: m.y + g.dy };
}

export interface Movimento {
  id: string;
  x: number;
  y: number;
}
export interface LimiteCanvas {
  largura: number;
  altura: number;
}

/**
 * Posições finais ao arrastar `ids` por `delta` (px do mundo): o token líder encaixa na grade e os outros acompanham
 * o mesmo deslocamento (mantêm a formação). O grupo não sai do canvas. Com `encaixarNaGrade` falso o líder vai exatamente
 * para onde o ponteiro o leva (posição livre, não inteira).
 */
export function destinosDoArrasto(tokens: Token[], liderId: string, delta: Pt, g: ContextoGrade, limite?: LimiteCanvas, encaixarNaGrade = true): Movimento[] {
  const lider = tokens.find((t) => t.id === liderId) ?? tokens[0];
  if (!lider) return [];
  const bruto = { x: lider.x + delta.x, y: lider.y + delta.y };
  const alvo = encaixarNaGrade ? encaixarToken(bruto, lider.celulas, g) : bruto;
  let ox = alvo.x - lider.x;
  let oy = alvo.y - lider.y;
  if (limite) {
    const minX = Math.min(...tokens.map((t) => t.x));
    const maxX = Math.max(...tokens.map((t) => t.x));
    const minY = Math.min(...tokens.map((t) => t.y));
    const maxY = Math.max(...tokens.map((t) => t.y));
    ox = limitar(ox, -minX, Math.max(-minX, limite.largura - maxX));
    oy = limitar(oy, -minY, Math.max(-minY, limite.altura - maxY));
  }
  return tokens.map((t) => ({ id: t.id, x: arred(t.x + ox), y: arred(t.y + oy) }));
}
const arred = (n: number) => Math.round(n * 1000) / 1000;

/** Distância percorrida pelo token (régua T20 da página): custo em quadrados e na unidade da escala. */
export function distanciaPercorrida(de: Pt, para: Pt, g: ContextoGrade): { celulas: number; valor: number } {
  const d = distanciaNaGrade(de, para, g);
  return { celulas: d.celulas, valor: d.valor };
}

/** O ponto está dentro do token (considera forma e rotação)? */
export function pontoNoToken(t: Token, p: Pt, celulaPx: number): boolean {
  const meio = ladoPx(t, celulaPx) / 2;
  let dx = p.x - t.x;
  let dy = p.y - t.y;
  if (t.forma === 'quadrado' && t.rot) {
    const a = (-t.rot * Math.PI) / 180;
    const rx = dx * Math.cos(a) - dy * Math.sin(a);
    dy = dx * Math.sin(a) + dy * Math.cos(a);
    dx = rx;
  }
  return t.forma === 'redondo' ? Math.hypot(dx, dy) <= meio : Math.abs(dx) <= meio && Math.abs(dy) <= meio;
}

/** O token mais "por cima" no ponto (o último da lista desenha por cima). */
export function tokenNoPonto(tokens: Token[], p: Pt, celulaPx: number): Token | null {
  for (let i = tokens.length - 1; i >= 0; i--) if (pontoNoToken(tokens[i], p, celulaPx)) return tokens[i];
  return null;
}

export interface Retangulo {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
/** Tokens cuja caixa encosta no retângulo (seleção por área). */
export function tokensNoRetangulo(tokens: Token[], r: Retangulo, celulaPx: number): Token[] {
  const x0 = Math.min(r.x0, r.x1);
  const x1 = Math.max(r.x0, r.x1);
  const y0 = Math.min(r.y0, r.y1);
  const y1 = Math.max(r.y0, r.y1);
  return tokens.filter((t) => {
    const m = ladoPx(t, celulaPx) / 2;
    return t.x + m >= x0 && t.x - m <= x1 && t.y + m >= y0 && t.y - m <= y1;
  });
}

/** Seleção: sem Shift substitui; com Shift alterna o token. */
export function alternarSelecao(sel: readonly string[], id: string, somar: boolean): string[] {
  if (!somar) return [id];
  return sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id];
}

// ---------- numeração de duplicatas ----------
const REGEX_NUM = /^(.*?)(?:\s+(\d+))?$/;
export function nomeBase(nome: string): string {
  return (REGEX_NUM.exec(nome.trim())?.[1] ?? nome).trim();
}
const igual = (a: string, b: string) => a.localeCompare(b, 'pt', { sensitivity: 'base' }) === 0;

/**
 * Nome do próximo "Goblin N": se ainda não existe outro com o mesmo nome-base, fica sem número; senão é o maior número
 * existente + 1 (o sem número conta como 1). `renomear` diz se o primeiro, sem número, precisa virar "Goblin 1".
 */
export function proximoNome(nome: string, existentes: readonly { id: string; nome: string }[]): { nome: string; renomear: { id: string; nome: string } | null } {
  const base = nomeBase(nome);
  let maior = 0;
  let semNumero: string | null = null;
  for (const e of existentes) {
    const m = REGEX_NUM.exec(e.nome.trim());
    if (!m || !igual(m[1].trim(), base)) continue;
    if (m[2] === undefined) {
      semNumero = semNumero ?? e.id;
      maior = Math.max(maior, 1);
    } else maior = Math.max(maior, Number(m[2]));
  }
  if (maior === 0) return { nome: base, renomear: null };
  return { nome: `${base} ${maior + 1}`, renomear: semNumero ? { id: semNumero, nome: `${base} 1` } : null };
}

// ---------- barras e condições ----------
export type Quem = 'mestre' | 'dono' | 'outro';
/** Quem vê as barras do token: o mestre sempre; o dono se `todos` ou `dono`; os demais só se `todos`. */
export function barrasVisiveis(t: Pick<Token, 'visBarras'>, quem: Quem): boolean {
  if (quem === 'mestre') return true;
  if (quem === 'dono') return t.visBarras !== 'mestre';
  return t.visBarras === 'todos';
}
export const fracaoBarra = (b: Barra) => (b.max > 0 ? limitar(b.v / b.max, 0, 1) : 0);
export function alternarCondicao(t: Token, id: string): Token {
  const tem = t.condicoes.includes(id);
  if (!tem && t.condicoes.length >= MAX_CONDICOES) return t;
  return novoToken({ ...t, condicoes: tem ? t.condicoes.filter((c) => c !== id) : [...t.condicoes, id] });
}
export const barraNova = (max: number): Barra => ({ v: Math.max(0, Math.round(max)), max: Math.max(0, Math.round(max)) });

// ---------- token de jogador (ligado à ficha dele na mesa) ----------
export interface ResumoToken {
  personagem: string;
  pv: number;
  pvMax: number;
  pm: number;
  pmMax: number;
  condicoes: string[];
}
export function tokenDeJogador(id: string, jogadorNome: string, resumo: ResumoToken | null, p: Pt, imagem: TokenImagem | null = null, donoId?: string): Token {
  return novoToken({
    id, x: p.x, y: p.y,
    nome: resumo?.personagem || jogadorNome,
    cor: COR_JOGADOR,
    imagem,
    dono: donoId ?? jogadorNome,
    ligacao: { tipo: 'jogador', nome: jogadorNome },
    barras: resumo ? { pv: { v: resumo.pv, max: resumo.pvMax }, pm: { v: resumo.pm, max: resumo.pmMax } } : { pv: null, pm: null },
    visBarras: 'todos',
    condicoes: resumo?.condicoes ?? [],
  });
}

/**
 * Tokens antigos têm como `dono` o NOME do jogador; quando o perfil dele entra, o dono vira o id do perfil. Só troca quando o nome
 * é de um único perfil conectado e não é, ele mesmo, o id de alguém. Devolve a MESMA página se nada mudou.
 */
export function migrarDonos(p: Pagina, jogadores: readonly { id: string; nome: string }[]): Pagina {
  const porNome = new Map<string, string | null>();
  for (const j of jogadores) porNome.set(j.nome, porNome.has(j.nome) ? null : j.id);
  const ids = new Set(jogadores.map((j) => j.id));
  let mudou = false;
  const camadas = {} as Pagina['objetos'];
  for (const c of CAMADAS_TOKEN) {
    camadas[c] = p.objetos[c].map((o) => {
      if (!ehToken(o) || !o.dono || ids.has(o.dono)) return o;
      const id = porNome.get(o.dono);
      if (!id) return o;
      mudou = true;
      return { ...o, dono: id };
    });
  }
  return mudou ? { ...p, objetos: camadas } : p;
}

/** Tira o dono dos tokens de um perfil (ele saiu da campanha): viram tokens só do mestre. Devolve a MESMA página se nada mudou. */
export function soltarDono(p: Pagina, donoId: string): Pagina {
  let mudou = false;
  const camadas = {} as Pagina['objetos'];
  for (const c of CAMADAS_TOKEN) {
    camadas[c] = p.objetos[c].map((o) => {
      if (!ehToken(o) || o.dono !== donoId) return o;
      mudou = true;
      return { ...o, dono: null };
    });
  }
  return mudou ? { ...p, objetos: camadas } : p;
}

/**
 * Atualiza barras e condições dos tokens ligados a jogadores com o resumo atual deles. Devolve a MESMA página se
 * nada mudou (para não gerar envio nem gravação à toa).
 */
export function sincronizarJogadores(p: Pagina, resumos: ReadonlyMap<string, ResumoToken>): Pagina {
  let mudou = false;
  const camadas = {} as Pagina['objetos'];
  for (const c of CAMADAS_TOKEN) {
    camadas[c] = p.objetos[c].map((o) => {
      if (!ehToken(o) || o.ligacao?.tipo !== 'jogador') return o;
      // o dono (id do perfil) manda; o nome só vale para token sem dono (dois jogadores podem ter o mesmo nome)
      const r = (o.dono ? resumos.get(`id:${o.dono}`) : undefined) ?? (!o.dono || o.dono === o.ligacao.nome ? resumos.get(o.ligacao.nome) : undefined);
      if (!r) return o;
      const pv = { v: r.pv, max: r.pvMax };
      const pm = { v: r.pm, max: r.pmMax };
      const igualB = (a: Barra | null, b: Barra) => !!a && a.v === b.v && a.max === b.max;
      const mesmasCond = o.condicoes.length === r.condicoes.length && o.condicoes.every((c, i) => c === r.condicoes[i]);
      if (igualB(o.barras.pv, pv) && igualB(o.barras.pm, pm) && mesmasCond) return o;
      mudou = true;
      return { ...o, barras: { pv, pm }, condicoes: r.condicoes.slice(0, MAX_CONDICOES) };
    });
  }
  return mudou ? { ...p, objetos: camadas } : p;
}

/**
 * Marca quem está com 0 PV ou menos (pela barra de PV do token). `regra` diz se a ficha do token segue o livro:
 * false = sem marca; undefined = não se sabe (jogador desconectado) e a marca fica como está.
 */
export function marcarCaidos(p: Pagina, regra: (t: Token) => boolean | undefined): Pagina {
  let mudou = false;
  const camadas = {} as Pagina['objetos'];
  for (const c of CAMADAS_TOKEN) {
    camadas[c] = p.objetos[c].map((o) => {
      if (!ehToken(o)) return o;
      const r = regra(o);
      if (r === undefined) return o;
      const caido = r && !!o.barras.pv && o.barras.pv.max > 0 && o.barras.pv.v <= 0;
      if (caido === (o.caido === true)) return o;
      mudou = true;
      if (caido) return { ...o, caido: true };
      const semMarca = { ...o };
      delete semMarca.caido;
      return semMarca;
    });
  }
  return mudou ? { ...p, objetos: camadas } : p;
}

// ---------- reducer ----------
/** Cópia independente do token (duplicar, colar): sem dono, destravada; jogador não se duplica (vira token solto). */
export const copiaDoToken = (t: Token, novoId: string, deslocamento: Pt): Token => ({
  ...t,
  id: novoId,
  x: t.x + deslocamento.x,
  y: t.y + deslocamento.y,
  barras: { pv: t.barras.pv && { ...t.barras.pv }, pm: t.barras.pm && { ...t.barras.pm } },
  condicoes: [...t.condicoes],
  ...(t.sustentos ? { sustentos: anonimos(t.sustentos) } : {}),
  dono: null,
  travado: false,
  ligacao: t.ligacao?.tipo === 'ameaca' ? t.ligacao : null,
});

export type AcaoToken =
  | { t: 'adicionar'; token: Token; camada: CamadaToken; numerar?: boolean }
  | { t: 'mover'; movimentos: Movimento[] }
  | { t: 'girar'; ids: string[]; graus: number }
  | { t: 'remover'; ids: string[] }
  | { t: 'mudar'; id: string; patch: Partial<Omit<Token, 'id' | 'tipo'>> }
  | { t: 'camada'; ids: string[]; para: CamadaToken }
  | { t: 'ordem'; ids: string[]; como: ComoOrdem }
  | { t: 'travar'; ids: string[]; travado: boolean }
  | { t: 'duplicar'; ids: string[]; novosIds: string[]; deslocamento: Pt };

// ---------- ordem de empilhamento ----------
/** Dentro de uma camada, o último da lista desenha por cima. `frente`/`tras`: um passo; `topo`/`fundo`: até o fim. */
export type ComoOrdem = 'frente' | 'tras' | 'topo' | 'fundo';
export const COMO_ORDEM: ComoOrdem[] = ['topo', 'frente', 'tras', 'fundo'];
export const ehComoOrdem = (v: unknown): v is ComoOrdem => COMO_ORDEM.includes(v as ComoOrdem);

/**
 * Reordena os itens `ids` dentro da lista (uma camada), mantendo a ordem relativa entre eles. Vale para qualquer objeto
 * com `id` (tokens e os objetos futuros). Sem mudança => a MESMA lista.
 */
export function reordenarLista<T extends { id: string }>(lista: readonly T[], ids: Iterable<string>, como: ComoOrdem): readonly T[] {
  const alvo = new Set(ids);
  if (!lista.some((o) => alvo.has(o.id))) return lista;
  let r: T[];
  if (como === 'topo' || como === 'fundo') {
    const sel = lista.filter((o) => alvo.has(o.id));
    const resto = lista.filter((o) => !alvo.has(o.id));
    r = como === 'topo' ? [...resto, ...sel] : [...sel, ...resto];
  } else {
    r = [...lista];
    if (como === 'frente') {
      // do topo para baixo, para dois vizinhos selecionados andarem juntos
      for (let i = r.length - 2; i >= 0; i--) if (alvo.has(r[i].id) && !alvo.has(r[i + 1].id)) [r[i], r[i + 1]] = [r[i + 1], r[i]];
    } else {
      for (let i = 1; i < r.length; i++) if (alvo.has(r[i].id) && !alvo.has(r[i - 1].id)) [r[i], r[i - 1]] = [r[i - 1], r[i]];
    }
  }
  return r.every((o, i) => o === lista[i]) ? lista : r;
}

/** Os itens podem subir (algo mais acima na camada deixa)? E descer? Com vários, basta algum poder. */
export function podeReordenar(lista: readonly { id: string }[], ids: readonly string[]): { frente: boolean; tras: boolean } {
  const alvo = new Set(ids);
  return { frente: reordenarLista(lista, alvo, 'frente') !== lista, tras: reordenarLista(lista, alvo, 'tras') !== lista };
}

type Objetos = Pagina['objetos'];
const mapear = (o: Objetos, f: (t: Token) => Token | null): Objetos => {
  const saida = {} as Objetos;
  for (const c of CAMADAS_TOKEN) {
    saida[c] = o[c].flatMap((x) => {
      if (!ehToken(x)) return [x];
      const r = f(x);
      return r ? [r] : [];
    });
  }
  return saida;
};

/** Aplica uma ação a uma página. Ações sem efeito devolvem a mesma página. */
export function reduzirTokens(p: Pagina, a: AcaoToken): Pagina {
  switch (a.t) {
    case 'adicionar': {
      if (p.objetos[a.camada].length >= MAX_TOKENS_CAMADA || tokenPorId(p, a.token.id)) return p;
      let token = a.token;
      let objetos = p.objetos;
      if (a.numerar) {
        const n = proximoNome(token.nome, todosTokens(p).map((x) => ({ id: x.token.id, nome: x.token.nome })));
        token = { ...token, nome: n.nome };
        if (n.renomear) objetos = mapear(objetos, (t) => (t.id === n.renomear!.id ? { ...t, nome: n.renomear!.nome } : t));
      }
      return { ...p, objetos: { ...objetos, [a.camada]: [...objetos[a.camada], token] } };
    }
    case 'mover': {
      const mapa = new Map(a.movimentos.map((m) => [m.id, m]));
      let mudou = false;
      const objetos = mapear(p.objetos, (t) => {
        const m = mapa.get(t.id);
        if (!m || (m.x === t.x && m.y === t.y)) return t;
        mudou = true;
        return { ...t, x: m.x, y: m.y };
      });
      return mudou ? { ...p, objetos } : p;
    }
    case 'girar': {
      const ids = new Set(a.ids);
      if (!ids.size || !a.graus) return p;
      return { ...p, objetos: mapear(p.objetos, (t) => (ids.has(t.id) ? { ...t, rot: normalizarGraus(t.rot + a.graus) } : t)) };
    }
    case 'remover': {
      const ids = new Set(a.ids);
      if (!ids.size) return p;
      return { ...p, objetos: mapear(p.objetos, (t) => (ids.has(t.id) ? null : t)) };
    }
    case 'mudar': {
      if (!tokenPorId(p, a.id)) return p;
      return { ...p, objetos: mapear(p.objetos, (t) => (t.id === a.id ? novoToken({ ...t, ...a.patch, id: t.id }) : t)) };
    }
    case 'camada': {
      // vale para qualquer objeto da página (tokens e recortes)
      const ids = new Set(a.ids);
      const mover = CAMADAS_TOKEN.flatMap((camada) => p.objetos[camada].filter((o) => ids.has(o.id) && camada !== a.para));
      if (!mover.length || p.objetos[a.para].length + mover.length > MAX_TOKENS_CAMADA) return p;
      const movidos = new Set(mover.map((o) => o.id));
      const objetos = {} as Objetos;
      for (const c of CAMADAS_TOKEN) objetos[c] = p.objetos[c].filter((o) => !movidos.has(o.id));
      return { ...p, objetos: { ...objetos, [a.para]: [...objetos[a.para], ...mover] } };
    }
    case 'ordem': {
      const ids = new Set(a.ids);
      let mudou = false;
      const objetos = { ...p.objetos };
      for (const c of CAMADAS_TOKEN) {
        const nova = reordenarLista(p.objetos[c], ids, a.como);
        if (nova !== p.objetos[c]) {
          mudou = true;
          objetos[c] = [...nova];
        }
      }
      return mudou ? { ...p, objetos } : p;
    }
    case 'travar': {
      const ids = new Set(a.ids);
      let mudou = false;
      const objetos = mapear(p.objetos, (t) => {
        if (!ids.has(t.id) || (t.travado === true) === a.travado) return t;
        mudou = true;
        return novoToken({ ...t, travado: a.travado });
      });
      return mudou ? { ...p, objetos } : p;
    }
    case 'duplicar': {
      let cur = p;
      a.ids.forEach((id, i) => {
        const origem = tokenPorId(cur, id);
        const novoId = a.novosIds[i];
        if (!origem || !novoId) return;
        const copia = copiaDoToken(origem.token, novoId, a.deslocamento);
        // jogador não se duplica: a cópia vira um token solto do mestre
        cur = reduzirTokens(cur, { t: 'adicionar', token: copia, camada: origem.camada, numerar: true });
      });
      return cur;
    }
  }
}

/** Posições novas de tokens vindas da rede (já validadas pelo servidor) aplicadas a uma página. */
export const aplicarMovimentos = (p: Pagina, movimentos: Movimento[]): Pagina => reduzirTokens(p, { t: 'mover', movimentos });

// ---------- iniciativa ligada aos tokens ----------
/**
 * Ids dos tokens de quem tem a vez: o token ligado à entrada (mestre, ameaças) ou os tokens do jogador dono da entrada
 * (pelo nome do dono; na tela do jogador, os que o servidor marcou como `meu`).
 */
export function tokensDaVez(
  entrada: { token: string | null; dono: string | null } | null,
  _jogadores: readonly { id: string; nome: string }[],
  tokens: readonly Token[],
  meuId: string,
): string[] {
  if (!entrada) return [];
  if (entrada.token) return tokens.some((t) => t.id === entrada.token) ? [entrada.token] : [];
  if (!entrada.dono) return [];
  return tokens.filter((t) => t.dono === entrada.dono || (t.meu === true && entrada.dono === meuId)).map((t) => t.id);
}

/**
 * Ordem de desenho (de baixo para cima). Com `meusNoTopo`, os tokens do próprio jogador (`meu`) vão para o fim da
 * lista, acima de todos os outros e de todas as camadas, mantendo a ordem relativa dentro de cada grupo.
 */
export function ordemDeDesenho<T extends { o: object }>(itens: readonly T[], meusNoTopo: boolean): T[] {
  if (!meusNoTopo) return [...itens];
  const meu = (x: T) => (x.o as { meu?: unknown }).meu === true;
  return [...itens.filter((x) => !meu(x)), ...itens.filter(meu)];
}
