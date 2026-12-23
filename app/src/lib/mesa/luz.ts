// Luz dinâmica (Fase 9): paredes, portas e janelas de uma página, e as regras do que elas bloqueiam. TS puro, sem UI.
//
// Uma `Parede` é uma polilinha de 2+ pontos (px do mundo). O `tipo` diz o que ela bloqueia:
//   parede: visão e movimento;   janela: só movimento (dá para ver através);   porta: fechada bloqueia os dois, aberta nenhum.
// A porta tem exatamente 2 pontos. O estado (aberta, trancada) vai à rede (os jogadores precisam dele para calcular a visão).
import type { Pt } from './geometria';
import { distanciaPontoSegmento, type Seg } from './visibilidade';
import { escalarNevoa, nevoaDeJson, nevoaPadrao, type NevoaManual } from './nevoaManual';

export type TipoParede = 'parede' | 'janela' | 'porta';
export const TIPOS_PAREDE: TipoParede[] = ['parede', 'janela', 'porta'];
export const ehTipoParede = (v: unknown): v is TipoParede => TIPOS_PAREDE.includes(v as TipoParede);

export interface Parede {
  id: string;
  tipo: TipoParede;
  pontos: Pt[];
  /** polilinha fechada (o último ponto liga ao primeiro); só parede e janela */
  fechada?: boolean;
  /** só porta */
  aberta?: boolean;
  /** só porta: o jogador não consegue abrir (só o mestre) */
  trancada?: boolean;
}

/** Fontes de luz (Parte B). Raios em quadrados a partir do centro; presas a um token ou soltas na página. */
export type TipoFonte = 'tocha' | 'lampiao' | 'luz' | 'personalizada';
export const TIPOS_FONTE: { id: TipoFonte; nome: string; plena: number; penumbra: number }[] = [
  // Livro Básico: tocha ilumina raio de 9m (6 quadrados), lampião 15m (10), magia Luz 6m (4). A penumbra além da luz plena é escolha do VTT.
  { id: 'tocha', nome: 'Tocha', plena: 6, penumbra: 3 },
  { id: 'lampiao', nome: 'Lampião', plena: 10, penumbra: 4 },
  { id: 'luz', nome: 'Magia Luz', plena: 4, penumbra: 2 },
  { id: 'personalizada', nome: 'Personalizada', plena: 4, penumbra: 2 },
];
export const ehTipoFonte = (v: unknown): v is TipoFonte => TIPOS_FONTE.some((t) => t.id === v);
export interface FonteLuz {
  id: string;
  tipo: TipoFonte;
  /** posição solta (px do mundo); com `tokenId` vale a posição do token */
  x: number;
  y: number;
  tokenId?: string;
  /** luz plena e penumbra (quadrados, a penumbra é a faixa depois da plena) */
  plena: number;
  penumbra: number;
  /** apagada: não ilumina */
  apagada?: boolean;
}
/** Luz ambiente da página: claro (tudo iluminado), penumbra (escuridão leve) ou escuro (escuridão total fora das fontes). */
export type Ambiente = 'claro' | 'penumbra' | 'escuro';
export const AMBIENTES: { id: Ambiente; nome: string }[] = [
  { id: 'claro', nome: 'Claro' },
  { id: 'penumbra', nome: 'Penumbra' },
  { id: 'escuro', nome: 'Escuro' },
];
export const MAX_FONTES = 100;
export const RAIO_FONTE_MAX = 100;

export interface ConfigLuz {
  /** luz ambiente (padrão: claro) */
  ambiente: Ambiente;
  fontes: FonteLuz[];
  /** "Iluminação dinâmica": ligada, o jogador só vê o que os tokens dele enxergam */
  ativa: boolean;
  paredes: Parede[];
  /** o jogador pode abrir/fechar a porta ao lado de um token dele */
  jogadoresAbremPortas: boolean;
  /** sobe quando o mestre redefine a névoa; cada jogador apaga o "explorado" guardado se a versão mudou */
  nevoaVersao: number;
  /** névoa manual (Y10): o mestre cobre/revela áreas à mão; vale mesmo com a luz dinâmica desligada */
  nevoa: NevoaManual;
}

export const MAX_PAREDES = 600;
export const MAX_PONTOS_PAREDE = 200;
/** teto de segmentos por página (o cálculo da visão é O(n²) no pior caso) */
export const MAX_SEGMENTOS = 3000;
/** até onde um token alcança uma porta: bordas a no máximo esta distância, em quadrados */
export const ALCANCE_PORTA_CELULAS = 1.5;

export const luzPadrao = (): ConfigLuz => ({ ambiente: 'claro', fontes: [], ativa: false, paredes: [], jogadoresAbremPortas: true, nevoaVersao: 0, nevoa: nevoaPadrao() });

const ehObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const ehNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const limitar = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const ARRED = 1000;
const arred = (n: number) => Math.round(n * ARRED) / ARRED;

export const novoIdParede = (existentes: Iterable<string> = []) => {
  const usados = new Set(existentes);
  let id = '';
  do id = `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  while (usados.has(id));
  return id;
};

/** Número de segmentos que uma parede gera. */
export const segmentosDaParede = (p: Pick<Parede, 'pontos' | 'fechada'>) => Math.max(0, p.pontos.length - 1) + (p.fechada && p.pontos.length > 2 ? 1 : 0);
export const totalSegmentos = (l: Pick<ConfigLuz, 'paredes'>) => l.paredes.reduce((n, p) => n + segmentosDaParede(p), 0);

function paredeDeJson(v: unknown): Parede | null {
  if (!ehObj(v) || typeof v.id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(v.id) || !ehTipoParede(v.tipo) || !Array.isArray(v.pontos)) return null;
  const pontos: Pt[] = [];
  for (const p of v.pontos) {
    if (pontos.length >= (v.tipo === 'porta' ? 2 : MAX_PONTOS_PAREDE)) break;
    if (ehObj(p) && ehNum(p.x) && ehNum(p.y)) pontos.push({ x: limitar(arred(p.x), -1e7, 1e7), y: limitar(arred(p.y), -1e7, 1e7) });
  }
  if (pontos.length < 2) return null;
  const base: Parede = { id: v.id, tipo: v.tipo, pontos };
  if (v.tipo === 'porta') {
    base.aberta = v.aberta === true;
    if (v.trancada === true) base.trancada = true;
  } else if (v.fechada === true && pontos.length > 2) base.fechada = true;
  return base;
}

function fonteDeJson(v: unknown): FonteLuz | null {
  if (!ehObj(v) || typeof v.id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(v.id) || !ehTipoFonte(v.tipo) || !ehNum(v.x) || !ehNum(v.y)) return null;
  const base = TIPOS_FONTE.find((t) => t.id === v.tipo)!;
  const f: FonteLuz = {
    id: v.id,
    tipo: v.tipo,
    x: limitar(arred(v.x), -1e7, 1e7),
    y: limitar(arred(v.y), -1e7, 1e7),
    plena: ehNum(v.plena) ? limitar(Math.round(v.plena * 10) / 10, 0, RAIO_FONTE_MAX) : base.plena,
    penumbra: ehNum(v.penumbra) ? limitar(Math.round(v.penumbra * 10) / 10, 0, RAIO_FONTE_MAX) : base.penumbra,
  };
  if (typeof v.tokenId === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v.tokenId)) f.tokenId = v.tokenId;
  if (v.apagada === true) f.apagada = true;
  return f;
}
export const novoIdFonte = (existentes: Iterable<string> = []) => {
  const usados = new Set(existentes);
  let id = '';
  do id = `l${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  while (usados.has(id));
  return id;
};

/** Lê a configuração de luz (do disco ou da rede): o que não bater volta ao padrão e os limites são aplicados. */
export function luzDeJson(v: unknown): ConfigLuz {
  if (!ehObj(v)) return luzPadrao();
  const paredes: Parede[] = [];
  const vistos = new Set<string>();
  let segs = 0;
  if (Array.isArray(v.paredes)) {
    for (const x of v.paredes) {
      if (paredes.length >= MAX_PAREDES) break;
      const p = paredeDeJson(x);
      if (!p || vistos.has(p.id) || segs + segmentosDaParede(p) > MAX_SEGMENTOS) continue;
      vistos.add(p.id);
      segs += segmentosDaParede(p);
      paredes.push(p);
    }
  }
  const fontes: FonteLuz[] = [];
  if (Array.isArray(v.fontes)) {
    for (const x of v.fontes) {
      if (fontes.length >= MAX_FONTES) break;
      const f = fonteDeJson(x);
      if (f && !fontes.some((o) => o.id === f.id)) fontes.push(f);
    }
  }
  return {
    ambiente: v.ambiente === 'penumbra' || v.ambiente === 'escuro' ? v.ambiente : 'claro',
    fontes,
    ativa: v.ativa === true,
    paredes,
    jogadoresAbremPortas: v.jogadoresAbremPortas !== false,
    nevoaVersao: ehNum(v.nevoaVersao) ? Math.round(limitar(v.nevoaVersao, 0, 1e9)) : 0,
    nevoa: nevoaDeJson(v.nevoa),
  };
}

/** O que os jogadores recebem: desligada, nada de paredes (não há o que esconder nem calcular). */
export const luzParaRede = (l: ConfigLuz): ConfigLuz => (l.ativa ? l : { ...luzPadrao(), jogadoresAbremPortas: l.jogadoresAbremPortas, nevoaVersao: l.nevoaVersao, nevoa: l.nevoa });

// ---------- segmentos que bloqueiam ----------
const paresDe = (p: Parede): Seg[] => {
  const s: Seg[] = [];
  for (let i = 0; i + 1 < p.pontos.length; i++) s.push({ a: p.pontos[i], b: p.pontos[i + 1] });
  if (p.fechada && p.pontos.length > 2) s.push({ a: p.pontos[p.pontos.length - 1], b: p.pontos[0] });
  return s;
};
export const bloqueiaVisao = (p: Parede) => p.tipo === 'parede' || (p.tipo === 'porta' && p.aberta !== true);
export const bloqueiaMovimento = (p: Parede) => p.tipo === 'parede' || p.tipo === 'janela' || (p.tipo === 'porta' && p.aberta !== true);

/** Segmentos que impedem de ENXERGAR (a luz dinâmica desligada: nenhum). */
export const segmentosDeVisao = (l: ConfigLuz): Seg[] => (l.ativa ? l.paredes.filter(bloqueiaVisao).flatMap(paresDe) : []);
/** Segmentos que impedem de ANDAR (a luz dinâmica desligada: nenhum). */
export const segmentosDeMovimento = (l: ConfigLuz): Seg[] => (l.ativa ? l.paredes.filter(bloqueiaMovimento).flatMap(paresDe) : []);
/** Todos os segmentos (para desenhar e para acertar cliques). */
export const todosSegmentos = (p: Parede): Seg[] => paresDe(p);

/** Assinatura curta da luz: muda quando algo que afeta a visão muda (cache do cálculo). */
export function assinaturaLuz(l: ConfigLuz): string {
  if (!l.ativa) return 'off';
  const fs = l.fontes.map((f) => `${f.id}${f.apagada ? 'x' : ''}:${f.x},${f.y},${f.tokenId ?? ''},${f.plena},${f.penumbra}`).join('|');
  return l.ambiente + '#' + fs + '#' + l.paredes.map((p) => `${p.id}${p.tipo[0]}${p.aberta ? 'a' : ''}${p.fechada ? 'f' : ''}:${p.pontos.map((q) => `${q.x},${q.y}`).join(';')}`).join('|');
}

// ---------- edição (puras) ----------
export function adicionarParede(l: ConfigLuz, p: Omit<Parede, 'id'> & { id?: string }): ConfigLuz {
  const nova = paredeDeJson({ ...p, id: p.id ?? novoIdParede(l.paredes.map((x) => x.id)) });
  if (!nova || l.paredes.length >= MAX_PAREDES || totalSegmentos(l) + segmentosDaParede(nova) > MAX_SEGMENTOS) return l;
  return { ...l, paredes: [...l.paredes, nova] };
}
export const removerParede = (l: ConfigLuz, id: string): ConfigLuz => (l.paredes.some((p) => p.id === id) ? { ...l, paredes: l.paredes.filter((p) => p.id !== id) } : l);
export function mudarParede(l: ConfigLuz, id: string, patch: Partial<Omit<Parede, 'id'>>): ConfigLuz {
  if (!l.paredes.some((p) => p.id === id)) return l;
  return { ...l, paredes: l.paredes.flatMap((p) => (p.id === id ? (paredeDeJson({ ...p, ...patch, id }) ? [paredeDeJson({ ...p, ...patch, id }) as Parede] : []) : [p])) };
}
export function moverPonto(l: ConfigLuz, id: string, indice: number, para: Pt): ConfigLuz {
  const p = l.paredes.find((x) => x.id === id);
  if (!p || indice < 0 || indice >= p.pontos.length) return l;
  return mudarParede(l, id, { pontos: p.pontos.map((q, i) => (i === indice ? para : q)) });
}
export function removerPonto(l: ConfigLuz, id: string, indice: number): ConfigLuz {
  const p = l.paredes.find((x) => x.id === id);
  if (!p || indice < 0 || indice >= p.pontos.length) return l;
  const pontos = p.pontos.filter((_, i) => i !== indice);
  return pontos.length < 2 ? removerParede(l, id) : mudarParede(l, id, { pontos });
}
/** Abre/fecha a porta (`aberta` omitido: inverte). Outros tipos não mudam. */
export function alternarPorta(l: ConfigLuz, id: string, aberta?: boolean): ConfigLuz {
  const p = l.paredes.find((x) => x.id === id);
  if (!p || p.tipo !== 'porta') return l;
  const novo = aberta ?? p.aberta !== true;
  return (p.aberta === true) === novo ? l : mudarParede(l, id, { aberta: novo });
}
export const redefinirNevoa = (l: ConfigLuz): ConfigLuz => ({ ...l, nevoaVersao: l.nevoaVersao + 1 });
/** Mexe nos pontos de todas as paredes e fontes soltas (ex.: a célula da página mudou de tamanho). */
export const escalarLuz = (l: ConfigLuz, k: number): ConfigLuz =>
  k === 1 || (!l.paredes.length && !l.fontes.length && !l.nevoa.tracos.length)
    ? l
    : { ...l, nevoa: escalarNevoa(l.nevoa, k), paredes: l.paredes.map((p) => ({ ...p, pontos: p.pontos.map((q) => ({ x: arred(q.x * k), y: arred(q.y * k) })) })), fontes: l.fontes.map((f) => ({ ...f, x: arred(f.x * k), y: arred(f.y * k) })) };

// ---------- fontes de luz (edição, puras) ----------
export function adicionarFonte(l: ConfigLuz, f: Omit<FonteLuz, 'id' | 'plena' | 'penumbra'> & Partial<Pick<FonteLuz, 'id' | 'plena' | 'penumbra'>>): ConfigLuz {
  const nova = fonteDeJson({ ...f, id: f.id ?? novoIdFonte(l.fontes.map((x) => x.id)) });
  if (!nova || l.fontes.length >= MAX_FONTES || l.fontes.some((x) => x.id === nova.id)) return l;
  return { ...l, fontes: [...l.fontes, nova] };
}
export const removerFonte = (l: ConfigLuz, id: string): ConfigLuz => (l.fontes.some((f) => f.id === id) ? { ...l, fontes: l.fontes.filter((f) => f.id !== id) } : l);
export function mudarFonte(l: ConfigLuz, id: string, patch: Partial<Omit<FonteLuz, 'id'>>): ConfigLuz {
  if (!l.fontes.some((f) => f.id === id)) return l;
  return { ...l, fontes: l.fontes.flatMap((f) => { if (f.id !== id) return [f]; const n = fonteDeJson({ ...f, ...patch, id }); return n ? [n] : []; }) };
}
/** A fonte ao redor do ponto (para clicar e arrastar), dentro da tolerância em px. */
export function fonteNoPonto(l: ConfigLuz, p: Pt, tolerancia: number, posicao: (f: FonteLuz) => Pt = (f) => f): FonteLuz | null {
  let melhor: FonteLuz | null = null;
  let dm = Infinity;
  for (const f of l.fontes) {
    const q = posicao(f);
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d <= tolerancia && d < dm) {
      dm = d;
      melhor = f;
    }
  }
  return melhor;
}
export const ambienteDeJson = (v: unknown): Ambiente => (v === 'penumbra' || v === 'escuro' ? v : 'claro');

// ---------- consultas ----------
export interface Toque {
  parede: Parede;
  /** índice do segmento (0 = do ponto 0 ao 1) */
  segmento: number;
  distancia: number;
}
/** A parede mais perto do ponto, dentro da tolerância (px do mundo). Portas têm preferência em empate. */
export function paredeNoPonto(l: ConfigLuz, p: Pt, tolerancia: number): Toque | null {
  let melhor: Toque | null = null;
  for (const parede of l.paredes) {
    const segs = paresDe(parede);
    for (let i = 0; i < segs.length; i++) {
      const d = distanciaPontoSegmento(p, segs[i]);
      if (d > tolerancia) continue;
      if (!melhor || d < melhor.distancia - 0.01 || (Math.abs(d - melhor.distancia) <= 0.01 && parede.tipo === 'porta')) melhor = { parede, segmento: i, distancia: d };
    }
  }
  return melhor;
}
/** O vértice mais perto do ponto, dentro da tolerância. */
export function verticeNoPonto(l: ConfigLuz, p: Pt, tolerancia: number, apenas?: string): { id: string; indice: number; ponto: Pt } | null {
  let melhor: { id: string; indice: number; ponto: Pt } | null = null;
  let dm = Infinity;
  for (const parede of l.paredes) {
    if (apenas && parede.id !== apenas) continue;
    for (let i = 0; i < parede.pontos.length; i++) {
      const q = parede.pontos[i];
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d <= tolerancia && d < dm) {
        dm = d;
        melhor = { id: parede.id, indice: i, ponto: q };
      }
    }
  }
  return melhor;
}

/** A porta ao alcance (ver `portaAoAlcance`) mais perto de algum dos tokens; trancada só conta se `comTrancadas`. null se nenhuma. */
export function portaMaisProxima(l: ConfigLuz, tokens: readonly { x: number; y: number; celulas: number }[], celulaPx: number, comTrancadas = true): Parede | null {
  let melhor: Parede | null = null;
  let dm = Infinity;
  for (const w of l.paredes) {
    if (w.tipo !== 'porta' || (!comTrancadas && w.trancada)) continue;
    if (!portaAoAlcance(w, tokens, celulaPx)) continue;
    const d = Math.min(...tokens.flatMap((t) => paresDe(w).map((s) => distanciaPontoSegmento({ x: t.x, y: t.y }, s))));
    if (d < dm) {
      dm = d;
      melhor = w;
    }
  }
  return melhor;
}

/** Algum token (centro, raio em px) está perto o bastante da porta para abri-la? */
export function portaAoAlcance(porta: Parede, tokens: readonly { x: number; y: number; celulas: number }[], celulaPx: number): boolean {
  const segs = paresDe(porta);
  return tokens.some((t) => segs.some((s) => distanciaPontoSegmento({ x: t.x, y: t.y }, s) <= (t.celulas * celulaPx) / 2 + ALCANCE_PORTA_CELULAS * celulaPx));
}
