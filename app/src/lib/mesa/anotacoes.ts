// Anotações do mapa (desenhos, textos, medidas permanentes) em coordenadas do mapa. TS puro.
import { configReguaPadrao, type ConfigRegua, type FormaRegua, type Pt } from './regua';

export type { Pt };
export const MAX_ANOTACOES = 2000;
export const MAX_PONTOS = 600;

export interface Estilo {
  traco: string;
  /** null = sem preenchimento */
  preenchimento: string | null;
  espessura: number;
}
export const PALETA = ['#ffffff', '#111111', '#e05555', '#e8893c', '#e8d03c', '#6fcf6f', '#a9cdb0', '#4fb3d9', '#5a78e0', '#b36fd9'];
export const ESPESSURAS = [2, 4, 7, 12];
export const estiloPadrao = (): Estilo => ({ traco: '#e05555', preenchimento: null, espessura: 4 });

export type FormaDesenho = 'livre' | 'linha' | 'seta' | 'retangulo' | 'elipse';
export const FORMAS_DESENHO: FormaDesenho[] = ['livre', 'linha', 'seta', 'retangulo', 'elipse'];

export type Fonte = 'inter' | 'lora' | 'mono';
export const FONTES: { id: Fonte; nome: string; css: string }[] = [
  { id: 'inter', nome: 'Inter', css: "'Inter', system-ui, sans-serif" },
  { id: 'lora', nome: 'Lora', css: "'Lora', Georgia, serif" },
  { id: 'mono', nome: 'JetBrains Mono', css: "'JetBrains Mono', Consolas, monospace" },
];
export const cssDaFonte = (f: Fonte) => (FONTES.find((x) => x.id === f) ?? FONTES[0]).css;
export const TAMANHOS_TEXTO = [12, 16, 20, 26, 36, 48, 72];

export interface EstiloTexto {
  cor: string;
  /** null = fundo transparente */
  fundo: string | null;
  fonte: Fonte;
  tamanho: number;
  negrito: boolean;
  italico: boolean;
}
export const estiloTextoPadrao = (): EstiloTexto => ({ cor: '#ffffff', fundo: null, fonte: 'inter', tamanho: 20, negrito: false, italico: false });

interface BaseA {
  id: string;
  /** só nos desenhos compartilhados com a mesa: id de quem desenhou ('mestre' para o mestre). Sem isso, o desenho é local. */
  dono?: string;
  /** nome de quem desenhou (só nos compartilhados) */
  autor?: string;
}
export type Anotacao =
  | (BaseA & { tipo: 'livre'; pontos: Pt[]; estilo: Estilo })
  | (BaseA & { tipo: 'linha' | 'seta' | 'retangulo' | 'elipse'; a: Pt; b: Pt; estilo: Estilo })
  | (BaseA & { tipo: 'texto'; x: number; y: number; texto: string } & EstiloTexto)
  | (BaseA & { tipo: 'medida'; forma: FormaRegua; a: Pt; b: Pt });

export type AnotacaoTexto = Extract<Anotacao, { tipo: 'texto' }>;

let contador = 0;
export const novoIdAnotacao = () => `a${Date.now().toString(36)}${(contador++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

// ---------- geometria ----------
/** Distância de um ponto a um segmento. */
export function distanciaSegmento(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const q = dx * dx + dy * dy;
  const t = q === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / q));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Ramer-Douglas-Peucker: remove pontos a menos de `tol` da reta que une os vizinhos mantidos. */
export function simplificar(pontos: Pt[], tol: number): Pt[] {
  if (pontos.length < 3) return pontos.slice();
  const manter = new Array<boolean>(pontos.length).fill(false);
  manter[0] = manter[pontos.length - 1] = true;
  const pilha: [number, number][] = [[0, pontos.length - 1]];
  while (pilha.length) {
    const [i, j] = pilha.pop()!;
    let maior = -1;
    let idx = -1;
    for (let k = i + 1; k < j; k++) {
      const dist = distanciaSegmento(pontos[k], pontos[i], pontos[j]);
      if (dist > maior) {
        maior = dist;
        idx = k;
      }
    }
    if (idx >= 0 && maior > tol) {
      manter[idx] = true;
      pilha.push([i, idx], [idx, j]);
    }
  }
  return pontos.filter((_, k) => manter[k]);
}

/** Simplifica e garante o teto de pontos (aumenta a tolerância até caber). */
export function simplificarTraco(pontos: Pt[], tol = 1.2): Pt[] {
  let t = tol;
  let r = simplificar(pontos, t);
  while (r.length > MAX_PONTOS) {
    t *= 1.6;
    r = simplificar(pontos, t);
  }
  return r.map((p) => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 }));
}

/** Shift: retângulo/elipse viram quadrado/círculo; linha e seta prendem em múltiplos de 45°. */
export function manterProporcao(forma: FormaDesenho | 'medida', a: Pt, b: Pt): Pt {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (forma === 'retangulo' || forma === 'elipse') {
    const m = Math.max(Math.abs(dx), Math.abs(dy));
    return { x: a.x + Math.sign(dx || 1) * m, y: a.y + Math.sign(dy || 1) * m };
  }
  const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
  const len = Math.hypot(dx, dy);
  return { x: a.x + Math.cos(ang) * len, y: a.y + Math.sin(ang) * len };
}

export interface Caixa {
  x: number;
  y: number;
  l: number;
  a: number;
}
const caixaDe = (pts: Pt[]): Caixa => {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, l: Math.max(...xs) - x, a: Math.max(...ys) - y };
};

/** Estimativa do retângulo de um texto (a medida real depende da fonte). */
export function caixaTexto(t: Pick<AnotacaoTexto, 'x' | 'y' | 'texto' | 'tamanho' | 'fonte' | 'negrito'>): Caixa {
  const linhas = t.texto.split('\n');
  const largChar = t.fonte === 'mono' ? 0.6 : t.fonte === 'lora' ? 0.55 : 0.56;
  const mais = linhas.reduce((m, l) => Math.max(m, l.length), 1);
  const pad = t.tamanho * 0.25;
  return { x: t.x, y: t.y, l: mais * t.tamanho * largChar * (t.negrito ? 1.07 : 1) + pad * 2, a: linhas.length * t.tamanho * 1.25 + pad * 2 };
}

export function caixaDa(an: Anotacao): Caixa {
  switch (an.tipo) {
    case 'livre':
      return caixaDe(an.pontos);
    case 'texto':
      return caixaTexto(an);
    default:
      return caixaDe([an.a, an.b]);
  }
}

/** Caixa com a espessura do traço (para o contorno de seleção). */
export function caixaComTraco(an: Anotacao): Caixa {
  const c = caixaDa(an);
  const m = 'estilo' in an ? an.estilo.espessura / 2 : 0;
  return { x: c.x - m, y: c.y - m, l: c.l + 2 * m, a: c.a + 2 * m };
}

const dentro = (c: Caixa, p: Pt, m = 0) => p.x >= c.x - m && p.x <= c.x + c.l + m && p.y >= c.y - m && p.y <= c.y + c.a + m;

/** O ponto toca a anotação? `tol` em unidades do mapa (use ~6px / zoom). */
export function acertou(an: Anotacao, p: Pt, tol: number): boolean {
  switch (an.tipo) {
    case 'texto':
      return dentro(caixaTexto(an), p, tol / 2);
    case 'livre': {
      const m = an.estilo.espessura / 2 + tol;
      if (an.pontos.length === 1) return Math.hypot(p.x - an.pontos[0].x, p.y - an.pontos[0].y) <= m;
      for (let i = 1; i < an.pontos.length; i++) if (distanciaSegmento(p, an.pontos[i - 1], an.pontos[i]) <= m) return true;
      return false;
    }
    case 'linha':
    case 'seta':
      return distanciaSegmento(p, an.a, an.b) <= an.estilo.espessura / 2 + tol;
    case 'medida':
      return distanciaSegmento(p, an.a, an.b) <= tol;
    case 'retangulo': {
      const c = caixaDe([an.a, an.b]);
      if (an.estilo.preenchimento) return dentro(c, p, an.estilo.espessura / 2 + tol);
      const m = an.estilo.espessura / 2 + tol;
      return dentro(c, p, m) && !dentro({ x: c.x, y: c.y, l: c.l, a: c.a }, p, -m);
    }
    case 'elipse': {
      const c = caixaDe([an.a, an.b]);
      const rx = c.l / 2;
      const ry = c.a / 2;
      const m = an.estilo.espessura / 2 + tol;
      const cx = c.x + rx;
      const cy = c.y + ry;
      const norm = (rxx: number, ryy: number) => (rxx <= 0 || ryy <= 0 ? Infinity : ((p.x - cx) / rxx) ** 2 + ((p.y - cy) / ryy) ** 2);
      if (an.estilo.preenchimento) return norm(rx + m, ry + m) <= 1;
      return norm(rx + m, ry + m) <= 1 && norm(rx - m, ry - m) >= 1;
    }
  }
}

/** A anotação mais acima (a última da lista) que o ponto toca. */
export function anotacaoEm(lista: Anotacao[], p: Pt, tol: number): Anotacao | null {
  for (let i = lista.length - 1; i >= 0; i--) if (acertou(lista[i], p, tol)) return lista[i];
  return null;
}

const mv = (p: Pt, dx: number, dy: number): Pt => ({ x: p.x + dx, y: p.y + dy });
export function moverAnotacao<T extends Anotacao>(an: T, dx: number, dy: number): T {
  switch (an.tipo) {
    case 'livre':
      return { ...an, pontos: an.pontos.map((p) => mv(p, dx, dy)) };
    case 'texto':
      return { ...an, x: an.x + dx, y: an.y + dy };
    default:
      return { ...an, a: mv(an.a, dx, dy), b: mv(an.b, dx, dy) } as T;
  }
}

/** Estilo ou texto: aplica só os campos que existem naquele tipo de anotação. */
export function aplicarEstilo(an: Anotacao, patch: Partial<Estilo> & Partial<EstiloTexto>): Anotacao {
  if (an.tipo === 'texto') {
    const { cor, fundo, fonte, tamanho, negrito, italico } = patch;
    const novo = { ...an, ...(cor !== undefined && { cor }), ...(fundo !== undefined && { fundo }), ...(fonte && { fonte }), ...(tamanho && { tamanho }), ...(negrito !== undefined && { negrito }), ...(italico !== undefined && { italico }) };
    return novo;
  }
  if (an.tipo === 'medida') return an;
  const { traco, preenchimento, espessura } = patch;
  const estilo = { ...an.estilo, ...(traco !== undefined && { traco }), ...(preenchimento !== undefined && { preenchimento }), ...(espessura && { espessura }) };
  return { ...an, estilo };
}

// ---------- criação ----------
export function criarDesenho(forma: FormaDesenho, pontos: Pt[], estilo: Estilo): Anotacao | null {
  if (pontos.length === 0) return null;
  if (forma === 'livre') return { id: novoIdAnotacao(), tipo: 'livre', pontos: simplificarTraco(pontos), estilo: { ...estilo } };
  const a = pontos[0];
  const b = pontos[pontos.length - 1];
  if (Math.hypot(b.x - a.x, b.y - a.y) < 2) return null; // clique sem arrastar
  return { id: novoIdAnotacao(), tipo: forma, a, b, estilo: { ...estilo } };
}

export function criarTexto(x: number, y: number, texto: string, e: EstiloTexto): AnotacaoTexto | null {
  if (!texto.trim()) return null;
  return { id: novoIdAnotacao(), tipo: 'texto', x, y, texto, ...e };
}

export function criarMedida(forma: FormaRegua, a: Pt, b: Pt): Anotacao | null {
  if (Math.hypot(b.x - a.x, b.y - a.y) < 2) return null;
  return { id: novoIdAnotacao(), tipo: 'medida', forma, a, b };
}

// ---------- lista ----------
export const substituirAnotacao = (l: Anotacao[], nova: Anotacao): Anotacao[] => l.map((x) => (x.id === nova.id ? nova : x));
export const removerAnotacao = (l: Anotacao[], id: string): Anotacao[] => l.filter((x) => x.id !== id);

// ---------- (de)serialização ----------
export const chaveAnotacoes = (mesaId: string) => `wayfarer-anotacoes-v1-${mesaId}`;

const ehNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const ehPt = (p: unknown): p is Pt => !!p && ehNum((p as Pt).x) && ehNum((p as Pt).y);
const ehCor = (c: unknown): c is string => typeof c === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(c);

function estiloDeJson(e: unknown): Estilo | null {
  const v = e as Estilo;
  if (!v || !ehCor(v.traco) || !(v.preenchimento === null || ehCor(v.preenchimento)) || !ehNum(v.espessura) || v.espessura <= 0) return null;
  return { traco: v.traco, preenchimento: v.preenchimento, espessura: v.espessura };
}

/** Valida uma anotação vinda do disco ou da rede; devolve null se estiver corrompida. Guarda `dono` e `autor` se vierem. */
export function anotacaoDeJson(v: unknown): Anotacao | null {
  const a = lerAnotacao(v);
  if (!a) return null;
  const o = v as Record<string, unknown>;
  if (typeof o.dono === 'string' && o.dono && o.dono.length <= 64) {
    return { ...a, dono: o.dono, ...(typeof o.autor === 'string' && o.autor ? { autor: o.autor.slice(0, 40) } : {}) };
  }
  return a;
}

function lerAnotacao(v: unknown): Anotacao | null {
  const o = v as Record<string, any>;
  if (!o || typeof o.id !== 'string') return null;
  switch (o.tipo) {
    case 'livre': {
      const estilo = estiloDeJson(o.estilo);
      if (!estilo || !Array.isArray(o.pontos) || o.pontos.length === 0 || !o.pontos.every(ehPt)) return null;
      return { id: o.id, tipo: 'livre', pontos: o.pontos.slice(0, MAX_PONTOS).map((p: Pt) => ({ x: p.x, y: p.y })), estilo };
    }
    case 'linha':
    case 'seta':
    case 'retangulo':
    case 'elipse': {
      const estilo = estiloDeJson(o.estilo);
      if (!estilo || !ehPt(o.a) || !ehPt(o.b)) return null;
      return { id: o.id, tipo: o.tipo, a: { x: o.a.x, y: o.a.y }, b: { x: o.b.x, y: o.b.y }, estilo };
    }
    case 'texto': {
      if (!ehNum(o.x) || !ehNum(o.y) || typeof o.texto !== 'string' || !o.texto || !ehCor(o.cor) || !(o.fundo === null || ehCor(o.fundo)) || !ehNum(o.tamanho) || o.tamanho <= 0) return null;
      const fonte: Fonte = FONTES.some((f) => f.id === o.fonte) ? o.fonte : 'inter';
      return { id: o.id, tipo: 'texto', x: o.x, y: o.y, texto: o.texto, cor: o.cor, fundo: o.fundo, fonte, tamanho: o.tamanho, negrito: !!o.negrito, italico: !!o.italico };
    }
    case 'medida': {
      if (!ehPt(o.a) || !ehPt(o.b) || !['linha', 'cone', 'circulo'].includes(o.forma)) return null;
      return { id: o.id, tipo: 'medida', forma: o.forma, a: { x: o.a.x, y: o.a.y }, b: { x: o.b.x, y: o.b.y } };
    }
    default:
      return null;
  }
}

export function anotacoesDeJson(txt: string | null): Anotacao[] {
  if (!txt) return [];
  try {
    const v = JSON.parse(txt);
    if (!Array.isArray(v)) return [];
    const ids = new Set<string>();
    const out: Anotacao[] = [];
    for (const x of v) {
      const a = anotacaoDeJson(x);
      if (a && !a.dono && !ids.has(a.id)) {
        ids.add(a.id);
        out.push(a);
      }
    }
    return out.slice(-MAX_ANOTACOES);
  } catch {
    return [];
  }
}

/** Só os desenhos locais vão para o disco do usuário: os compartilhados vivem na página (no mestre). */
export const anotacoesParaJson = (l: Anotacao[]): string => JSON.stringify(l.filter((a) => !a.dono).slice(-MAX_ANOTACOES));

// ---------- desenhos compartilhados com a mesa (vivem na página; o servidor guarda e repassa) ----------
export const MAX_DESENHOS_PAGINA = 400;
export const MAX_DESENHOS_DONO = 150;
export const MAX_TEXTO_DESENHO = 500;
export const MAX_DESENHOS_POR_MENSAGEM = 50;
export const ID_MESTRE = 'mestre';

/** Medidas não são compartilhadas (a régua já tem a opção de mostrar aos outros). */
export const compartilhavel = (a: Anotacao): boolean => a.tipo !== 'medida';
export const ehCompartilhado = (a: Anotacao): boolean => typeof a.dono === 'string' && a.dono !== '';

/** Operação sobre os desenhos compartilhados de uma página (a mesma forma vai à rede e à página do mestre). */
export type OpDesenho = { tipo: 'novo' | 'mudar'; desenhos: Anotacao[] } | { tipo: 'apagar'; ids: string[] };

/** Lista de compartilhados lida do disco/rede: só os que têm dono e podem ser compartilhados. */
export function desenhosDeJson(v: unknown): Anotacao[] {
  if (!Array.isArray(v)) return [];
  const ids = new Set<string>();
  const out: Anotacao[] = [];
  for (const x of v) {
    const a = anotacaoDeJson(x);
    if (!a || !a.dono || !compartilhavel(a) || ids.has(a.id) || (a.tipo === 'texto' && a.texto.length > MAX_TEXTO_DESENHO)) continue;
    ids.add(a.id);
    out.push(a);
    if (out.length >= MAX_DESENHOS_PAGINA) break;
  }
  return out;
}

/** Aplica a operação à lista de compartilhados (idempotente: repetir o mesmo evento não muda nada). */
export function aplicarOpDesenhos(lista: Anotacao[], op: OpDesenho): Anotacao[] {
  if (op.tipo === 'apagar') {
    const alvo = new Set(op.ids);
    return lista.some((a) => alvo.has(a.id)) ? lista.filter((a) => !alvo.has(a.id)) : lista;
  }
  const novos = new Map(op.desenhos.filter((d) => ehCompartilhado(d) && compartilhavel(d)).map((d) => [d.id, d]));
  if (op.tipo === 'mudar') return lista.some((a) => novos.has(a.id)) ? lista.map((a) => novos.get(a.id) ?? a) : lista;
  const existentes = new Set(lista.map((a) => a.id));
  const trocada = lista.map((a) => novos.get(a.id) ?? a);
  const acrescentar = [...novos.values()].filter((d) => !existentes.has(d.id));
  return [...trocada, ...acrescentar].slice(0, MAX_DESENHOS_PAGINA);
}

// ---------- configuração das ferramentas (persistida, global) ----------
export interface ConfigFerramentas {
  /** "Para todos": o desenho/texto novo vai à mesa toda (lembrado por usuário) */
  paraTodos: boolean;
  forma: FormaDesenho;
  estilo: Estilo;
  texto: EstiloTexto;
  regua: ConfigRegua;
}
export const configPadrao = (): ConfigFerramentas => ({ paraTodos: false, forma: 'livre', estilo: estiloPadrao(), texto: estiloTextoPadrao(), regua: configReguaPadrao() });

export function configDeJson(txt: string | null): ConfigFerramentas {
  const p = configPadrao();
  try {
    const v = JSON.parse(txt ?? '');
    const estilo = estiloDeJson(v?.estilo) ?? p.estilo;
    const t = v?.texto;
    const texto: EstiloTexto =
      t && ehCor(t.cor) && (t.fundo === null || ehCor(t.fundo)) && ehNum(t.tamanho) && t.tamanho > 0
        ? { cor: t.cor, fundo: t.fundo, fonte: FONTES.some((f) => f.id === t.fonte) ? t.fonte : 'inter', tamanho: t.tamanho, negrito: !!t.negrito, italico: !!t.italico }
        : p.texto;
    const r = v?.regua;
    const regua: ConfigRegua = {
      forma: ['linha', 'cone', 'circulo'].includes(r?.forma) ? r.forma : p.regua.forma,
      ajuste: ['centro', 'canto', 'livre'].includes(r?.ajuste) ? r.ajuste : p.regua.ajuste,
      exibicao: r?.exibicao === 'permanente' ? 'permanente' : 'instantaneo',
      mostrarParaOutros: r?.mostrarParaOutros === false ? false : true,
    };
    return { paraTodos: v?.paraTodos === true, forma: FORMAS_DESENHO.includes(v?.forma) ? v.forma : p.forma, estilo, texto, regua };
  } catch {
    return p;
  }
}

/** Ponta da seta: triângulo com a ponta em `b`. */
export function pontaSeta(a: Pt, b: Pt, espessura: number): [Pt, Pt, Pt] {
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const tam = Math.max(12, espessura * 3.5);
  const abre = Math.PI / 7;
  const p = (d: number): Pt => ({ x: b.x - Math.cos(ang + d) * tam, y: b.y - Math.sin(ang + d) * tam });
  return [b, p(abre), p(-abre)];
}

/** "M x y L x y ..." de uma lista de pontos. */
export function caminho(pontos: Pt[]): string {
  const r = (n: number) => Math.round(n * 10) / 10;
  return pontos.map((p, i) => `${i === 0 ? 'M' : 'L'}${r(p.x)} ${r(p.y)}`).join(' ');
}
