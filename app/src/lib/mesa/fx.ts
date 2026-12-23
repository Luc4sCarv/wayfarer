// Menu FX (efeitos só visuais, protocolo v18): o catálogo, os ajustes de cada efeito, a validação do que chega e a conversão
// de "unidades do mapa" para as propriedades dos componentes de animação. TS puro (sem Svelte); o servidor (mesa/fx.rs)
// repete as listas e os limites.
import type { ElementoMagia, QualidadeAnimacao } from '../animacoes/elementos';

export type ProjetilFx = 'flecha' | 'virote' | 'arremesso';

/** Os ajustes que viajam. Medidas em quadrados da grade (todos veem do mesmo tamanho, em qualquer zoom). */
export interface AjustesFx {
  elemento?: ElementoMagia;
  /** cor própria `#rrggbb`: vale por cima do elemento */
  cor?: string;
  projetil?: ProjetilFx;
  quantidade?: number;
  tamanho?: number;
  raio?: number;
  largura?: number;
  altura?: number;
  abertura?: number;
  angulo?: number;
  persistente?: boolean;
  repetir?: boolean;
}
/** O que fica guardado por efeito: os ajustes e o comprimento fixo (que não viaja: vira o ponto de destino). */
export interface AjustesGuardados extends AjustesFx {
  comprimento?: number;
}

/** Um efeito lançado: coordenadas em px da página (as mesmas dos tokens). Não leva nome nem id de token. */
export interface EventoFx {
  id: string;
  /** quem lançou (id do cliente; '' sem rede) */
  de: string;
  pagina: string;
  efeito: string;
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  ajustes: AjustesFx;
  continuo: boolean;
}
/** O que vai ao servidor para lançar. */
export type LancamentoFx = Pick<EventoFx, 'pagina' | 'efeito' | 'x' | 'y' | 'x2' | 'y2' | 'ajustes'>;

export type GrupoFx = 'basica' | 'epica' | 'famosa';
/** `ponto`: clica no lugar. `arrasto`: da origem ao alvo. `livre`: clique no lugar ou arraste desde a origem. */
export type AlvoFx = 'ponto' | 'arrasto' | 'livre';
type CampoNum = 'tamanho' | 'raio' | 'largura' | 'altura' | 'abertura' | 'angulo' | 'quantidade';

export interface DefFx {
  id: string;
  nome: string;
  /** componente em lib/animacoes/v3 (sem o prefixo "Anim") */
  comp: string;
  grupo: GrupoFx;
  alvo: AlvoFx;
  /** ajustes numéricos aceitos e o valor padrão (quadrados; graus) */
  num: Partial<Record<CampoNum, number>>;
  /** aceita elemento (o padrão dele) */
  elemento?: ElementoMagia;
  /** aceita cor própria */
  cor?: boolean;
  projetil?: boolean;
  persistente?: boolean;
  /** o componente recebe direção e comprimento (cone); os demais de arrasto recebem o ponto de destino */
  cone?: boolean;
  /** pode travar o comprimento (o arrasto só dá a direção) */
  comprimento?: boolean;
}

const b = (id: string, nome: string, comp: string, alvo: AlvoFx, num: DefFx['num'], extra: Partial<DefFx> = {}): DefFx => ({ id, nome, comp, grupo: 'basica', alvo, num, cor: true, ...extra });
const mag = (id: string, nome: string, comp: string, alvo: AlvoFx, num: DefFx['num'], elemento: ElementoMagia, extra: Partial<DefFx> = {}) => b(id, nome, comp, alvo, num, { elemento, ...extra });
// épicas e famosas: só o que o componente aceita (nenhuma tem cor nem elemento)
const e = (grupo: 'epica' | 'famosa') => (id: string, nome: string, comp: string, alvo: AlvoFx, num: DefFx['num'] = {}, extra: Partial<DefFx> = {}): DefFx => ({ id, nome, comp, grupo, alvo, num, ...extra });
const epica = e('epica');
const famosa = e('famosa');

export const EFEITOS_FX: readonly DefFx[] = [
  b('slash', 'Corte', 'Slash', 'ponto', { tamanho: 2, angulo: -35 }),
  b('impacto', 'Impacto', 'Impacto', 'ponto', { tamanho: 2 }),
  b('perfuracao', 'Perfuração', 'Perfuracao', 'ponto', { tamanho: 2, angulo: 0 }),
  b('flecha', 'Flecha', 'Flecha', 'arrasto', { tamanho: 0.7 }, { projetil: true }),
  b('erro', 'Erro', 'Erro', 'ponto', { tamanho: 1.5 }),
  b('critico', 'Crítico', 'Critico', 'ponto', { tamanho: 2.5 }),
  mag('setas', 'Setas', 'Setas', 'arrasto', { quantidade: 3, tamanho: 0.5 }, 'essencia'),
  mag('raio', 'Raio', 'Raio', 'arrasto', { tamanho: 0.3 }, 'essencia'),
  mag('linha', 'Linha', 'Linha', 'arrasto', { tamanho: 0.6 }, 'eletricidade', { comprimento: true }),
  mag('cone', 'Cone', 'Cone', 'arrasto', { abertura: 60 }, 'fogo', { cone: true, comprimento: true }),
  mag('explosao', 'Explosão', 'Explosao', 'ponto', { raio: 1.5 }, 'fogo'),
  mag('area-chao', 'Área no chão', 'AreaChao', 'ponto', { largura: 3, altura: 3, angulo: 0 }, 'frio'),
  mag('coluna', 'Coluna', 'Coluna', 'ponto', { raio: 1 }, 'fogo'),
  mag('toque', 'Toque', 'Toque', 'ponto', { tamanho: 1.5 }, 'eletricidade'),
  mag('cura', 'Cura', 'Cura', 'ponto', { tamanho: 1.75 }, 'cura'),
  mag('aura', 'Aura', 'Aura', 'ponto', { tamanho: 1.75 }, 'essencia', { persistente: true }),
  mag('mental', 'Mental', 'Mental', 'ponto', { tamanho: 1.5 }, 'essencia'),

  epica('chuva-de-meteoros', 'Chuva de Meteoros', 'ChuvaDeMeteoros', 'ponto', { tamanho: 6 }),
  epica('mata-dragao', 'Mata-Dragão', 'MataDragao', 'arrasto', { abertura: 72 }, { cone: true, comprimento: true }),
  epica('desintegrar', 'Desintegrar', 'Desintegrar', 'arrasto'),
  epica('raio-polar', 'Raio Polar', 'RaioPolar', 'arrasto'),
  epica('furia-do-panteao', 'Fúria do Panteão', 'FuriaDoPanteao', 'ponto', { tamanho: 6 }),
  epica('barragem-elemental-de-vectorius', 'Barragem Elemental', 'BarragemElemental', 'arrasto'),
  epica('deflagracao-de-mana', 'Deflagração de Mana', 'DeflagracaoDeMana', 'ponto', { raio: 3 }),
  epica('toque-da-morte', 'Toque da Morte', 'ToqueDaMorte', 'ponto', { tamanho: 2.5 }),
  epica('buraco-negro', 'Buraco Negro', 'BuracoNegro', 'ponto', { raio: 3 }),
  epica('terremoto', 'Terremoto', 'Terremoto', 'ponto', { raio: 3.5 }),
  epica('relampago-flamejante-de-reynard', 'Relâmpago Flamejante', 'RelampagoFlamejante', 'arrasto', { raio: 2 }),
  epica('colera-de-azgher', 'Cólera de Azgher', 'ColeraDeAzgher', 'ponto', { raio: 3 }),

  famosa('bola-de-fogo', 'Bola de Fogo', 'BolaDeFogo', 'livre', { raio: 2 }),
  famosa('relampago', 'Relâmpago', 'Relampago', 'arrasto', {}, { comprimento: true }),
  famosa('seta-infalivel-de-talude', 'Seta Infalível de Talude', 'SetaInfalivel', 'arrasto', { quantidade: 5 }),
  famosa('explosao-de-chamas', 'Explosão de Chamas', 'ExplosaoDeChamas', 'arrasto', { abertura: 68 }, { cone: true, comprimento: true }),
  famosa('curar-ferimentos', 'Curar Ferimentos', 'CurarFerimentos', 'ponto', { tamanho: 2 }),
  famosa('raio-solar', 'Raio Solar', 'RaioSolar', 'arrasto', {}, { comprimento: true }),
  famosa('toque-chocante', 'Toque Chocante', 'ToqueChocante', 'ponto', { tamanho: 2 }),
  famosa('lanca-ignea-de-aleph', 'Lança Ígnea de Aleph', 'LancaIgnea', 'arrasto'),
  famosa('tentaculos-de-trevas', 'Tentáculos de Trevas', 'TentaculosDeTrevas', 'ponto', { raio: 2 }),
];

export const efeitoFx = (id: string): DefFx | undefined => EFEITOS_FX.find((x) => x.id === id);
export const nomeFx = (id: string) => efeitoFx(id)?.nome ?? id;

export const ELEMENTOS_FX: { id: ElementoMagia; nome: string }[] = [
  { id: 'fogo', nome: 'Fogo' }, { id: 'frio', nome: 'Frio' }, { id: 'eletricidade', nome: 'Eletricidade' }, { id: 'acido', nome: 'Ácido' },
  { id: 'trevas', nome: 'Trevas' }, { id: 'luz', nome: 'Luz' }, { id: 'essencia', nome: 'Essência' }, { id: 'cura', nome: 'Cura' }, { id: 'neutro', nome: 'Neutro' },
];
/** As 6 amostras da página de demonstração. */
export const CORES_FX: { cor: string; nome: string }[] = [
  { cor: '#a8d5b5', nome: 'Verde-menta' }, { cor: '#ff5a36', nome: 'Fogo' }, { cor: '#5cc8ff', nome: 'Gelo' },
  { cor: '#b07cff', nome: 'Arcano' }, { cor: '#f2c94c', nome: 'Radiante' }, { cor: '#e04868', nome: 'Carmesim' },
];

/** Faixas dos controles (dentro dos limites do servidor). */
export function faixaFx(campo: CampoNum | 'comprimento', d?: DefFx): { min: number; max: number; passo: number; rotulo: string; unidade: string } {
  const q = (min: number, max: number, passo: number, rotulo: string) => ({ min, max, passo, rotulo, unidade: ' q' });
  switch (campo) {
    case 'tamanho': return d?.id === 'flecha' || d?.id === 'setas' || d?.id === 'raio' || d?.id === 'linha' ? q(0.1, 4, 0.05, d.id === 'linha' || d.id === 'raio' ? 'Espessura' : 'Tamanho') : q(0.5, 12, 0.25, 'Tamanho');
    case 'raio': return q(0.25, 12, 0.25, 'Raio');
    case 'largura': return q(0.5, 24, 0.5, 'Largura');
    case 'altura': return q(0.5, 24, 0.5, 'Altura');
    case 'comprimento': return q(1, 40, 0.5, 'Comprimento');
    case 'abertura': return { min: 10, max: 180, passo: 1, rotulo: 'Abertura', unidade: '°' };
    case 'angulo': return { min: -180, max: 180, passo: 5, rotulo: 'Ângulo', unidade: '°' };
    case 'quantidade': return { min: 1, max: 12, passo: 1, rotulo: 'Quantidade', unidade: '' };
  }
}

const HEX = /^#[0-9a-fA-F]{6}$/;
const LIMITES: Record<CampoNum, [number, number]> = { tamanho: [0.1, 20], raio: [0.1, 20], largura: [0.25, 40], altura: [0.25, 40], abertura: [10, 180], angulo: [-180, 180], quantidade: [1, 12] };
const numeroEm = (v: unknown, [min, max]: [number, number]): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;

/** Só as chaves conhecidas e dentro dos limites; o que for ruim é descartado. */
export function ajustesValidos(v: unknown): AjustesFx {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return {};
  const o = v as Record<string, unknown>;
  const s: AjustesFx = {};
  if (ELEMENTOS_FX.some((x) => x.id === o.elemento)) s.elemento = o.elemento as ElementoMagia;
  if (typeof o.cor === 'string' && HEX.test(o.cor)) s.cor = o.cor;
  if (o.projetil === 'flecha' || o.projetil === 'virote' || o.projetil === 'arremesso') s.projetil = o.projetil;
  for (const k of Object.keys(LIMITES) as CampoNum[]) if (numeroEm(o[k], LIMITES[k]) && (k !== 'quantidade' || Number.isInteger(o[k]))) s[k] = o[k] as number;
  if (o.persistente === true) s.persistente = true;
  if (o.repetir === true) s.repetir = true;
  return s;
}

/** Ajustes guardados lidos do disco (inclui o comprimento). */
export function guardadosValidos(v: unknown): AjustesGuardados {
  const s: AjustesGuardados = ajustesValidos(v);
  const c = (v as Record<string, unknown> | null)?.comprimento;
  if (numeroEm(c, [0.5, 60])) s.comprimento = c;
  return s;
}

export function eventoFxValido(v: unknown): EventoFx | null {
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Record<string, unknown>;
  const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= 1e7;
  const d = typeof o.efeito === 'string' ? efeitoFx(o.efeito) : undefined;
  if (!d || typeof o.id !== 'string' || typeof o.pagina !== 'string' || !num(o.x) || !num(o.y)) return null;
  const para = num(o.x2) && num(o.y2) ? { x2: o.x2, y2: o.y2 } : {};
  if (d.alvo === 'arrasto' && !('x2' in para)) return null;
  return { id: o.id, de: typeof o.de === 'string' ? o.de : '', pagina: o.pagina, efeito: d.id, x: o.x, y: o.y, ...para, ajustes: ajustesValidos(o.ajustes), continuo: o.continuo === true };
}

/** Os ajustes de um efeito com os padrões preenchidos: é o que o painel mostra e o que viaja. */
export function resolverAjustes(d: DefFx, g: AjustesGuardados = {}): AjustesGuardados {
  const s: AjustesGuardados = {};
  for (const [k, p] of Object.entries(d.num) as [CampoNum, number][]) s[k] = g[k] ?? p;
  if (d.elemento) s.elemento = g.elemento ?? d.elemento;
  if (d.cor && g.cor) s.cor = g.cor;
  if (d.projetil) s.projetil = g.projetil ?? 'flecha';
  if (d.persistente && g.persistente) s.persistente = true;
  if (d.comprimento && g.comprimento !== undefined) s.comprimento = g.comprimento;
  // a aura persistente já fica: repetir não se aplica
  if (g.repetir && !s.persistente) s.repetir = true;
  return s;
}

export interface PontoFx { x: number; y: number }

/** Arrasto mais curto que isto (em quadrados) conta como clique. */
export const ARRASTO_MIN = 0.3;

/** Os pontos do lançamento a partir do gesto (origem e onde soltou). `null`: faltou arrastar. */
export function pontosDoGesto(d: DefFx, g: AjustesGuardados, a: PontoFx, z: PontoFx, celulaPx: number): { x: number; y: number; x2?: number; y2?: number } | null {
  const dist = Math.hypot(z.x - a.x, z.y - a.y);
  const arrastou = dist >= ARRASTO_MIN * celulaPx;
  if (d.alvo === 'ponto') return { x: a.x, y: a.y };
  if (!arrastou) return d.alvo === 'livre' ? { x: a.x, y: a.y } : null;
  if (g.comprimento !== undefined && d.comprimento) {
    const k = (g.comprimento * celulaPx) / dist;
    return { x: a.x, y: a.y, x2: a.x + (z.x - a.x) * k, y2: a.y + (z.y - a.y) * k };
  }
  return { x: a.x, y: a.y, x2: z.x, y2: z.y };
}

/** O corte sai cada vez num ângulo diferente enquanto ninguém fixar um no controle "Ângulo". */
export const anguloVaria = (d: DefFx, g: AjustesGuardados) => d.id === 'slash' && g.angulo === undefined;

/** Monta o lançamento (só os campos do efeito; o comprimento já virou o destino). */
export function montarLancamento(d: DefFx, g: AjustesGuardados, pagina: string, a: PontoFx, z: PontoFx, celulaPx: number, rng: () => number = Math.random): LancamentoFx | null {
  const p = pontosDoGesto(d, g, a, z, celulaPx);
  if (!p) return null;
  const { comprimento: _c, ...ajustes } = resolverAjustes(d, g);
  if (anguloVaria(d, g)) ajustes.angulo = Math.floor(rng() * 72) * 5 - 180;
  return { pagina, efeito: d.id, ...p, ajustes };
}

export const ehContinuo = (efeito: string, a: AjustesFx) => !!a.repetir || (efeito === 'aura' && !!a.persistente);

/** Maior medida do efeito em px da página: decide em que zoom desenhar. */
export function extensaoFx(ev: Pick<EventoFx, 'x' | 'y' | 'x2' | 'y2' | 'ajustes'>, celulaPx: number): number {
  const a = ev.ajustes;
  const tam = Math.max(a.tamanho ?? 0, (a.raio ?? 0) * 2, a.largura ?? 0, a.altura ?? 0, 1) * celulaPx;
  return ev.x2 === undefined ? tam : Math.hypot(ev.x2 - ev.x, (ev.y2 ?? ev.y) - ev.y) + tam;
}

/** Maior tela (px) que um efeito ocupa antes de ser desenhado menor e ampliado (PC fraco não desenha um canvas gigante). */
export const TELA_MAX_FX = 1100;
export const zoomDeDesenho = (zoom: number, extensao: number) => Math.max(0.05, Math.min(zoom, TELA_MAX_FX / Math.max(1, extensao)));

/** As propriedades do componente, com a página no zoom `z`. */
export function propsFx(ev: EventoFx, z: number, celulaPx: number, qualidade: QualidadeAnimacao): Record<string, unknown> {
  const d = efeitoFx(ev.efeito)!;
  const a = ev.ajustes;
  const px = (q: number) => q * celulaPx * z;
  const p = { x: ev.x * z, y: ev.y * z };
  const s: Record<string, unknown> = { qualidade };
  if (ev.x2 !== undefined && ev.y2 !== undefined) {
    const para = { x: ev.x2 * z, y: ev.y2 * z };
    s.de = p;
    if (d.cone) {
      s.angulo = (Math.atan2(para.y - p.y, para.x - p.x) * 180) / Math.PI;
      s.comprimento = Math.hypot(para.x - p.x, para.y - p.y);
    } else s.para = para;
  } else {
    s.x = p.x;
    s.y = p.y;
  }
  for (const k of Object.keys(d.num) as CampoNum[]) {
    const v = a[k] ?? d.num[k]!;
    s[k] = k === 'angulo' || k === 'abertura' || k === 'quantidade' ? v : px(v);
  }
  // o cone usa o `angulo` para a direção do arrasto
  if (d.elemento) s.elemento = a.elemento ?? d.elemento;
  if (d.cor && a.cor) s.cor = a.cor;
  if (d.projetil) s.tipo = a.projetil ?? 'flecha';
  if (d.persistente) s.persistente = !!a.persistente;
  return s;
}

/** A forma desenhada enquanto se mira (px da página). */
export type FormaFx =
  | { t: 'circulo'; x: number; y: number; r: number }
  | { t: 'retangulo'; x: number; y: number; w: number; h: number; angulo: number }
  | { t: 'linha'; x: number; y: number; x2: number; y2: number; largura: number; r: number }
  | { t: 'cone'; x: number; y: number; comprimento: number; angulo: number; abertura: number };

export function formaFx(d: DefFx, g: AjustesGuardados, a: PontoFx, z: PontoFx | null, celulaPx: number): FormaFx {
  const r = resolverAjustes(d, g);
  const raio = (r.raio ?? (r.tamanho ?? 1) / 2) * celulaPx;
  const p = z ? pontosDoGesto(d, g, a, z, celulaPx) : null;
  if (p?.x2 !== undefined && p.y2 !== undefined) {
    if (d.cone) return { t: 'cone', x: a.x, y: a.y, comprimento: Math.hypot(p.x2 - a.x, p.y2 - a.y), angulo: (Math.atan2(p.y2 - a.y, p.x2 - a.x) * 180) / Math.PI, abertura: r.abertura ?? 60 };
    const largura = d.id === 'linha' ? (r.tamanho ?? 0.5) * celulaPx : 0;
    return { t: 'linha', x: a.x, y: a.y, x2: p.x2, y2: p.y2, largura, r: d.id === 'bola-de-fogo' || d.id === 'relampago-flamejante-de-reynard' ? raio : celulaPx / 4 };
  }
  if (d.alvo === 'arrasto') return { t: 'circulo', x: a.x, y: a.y, r: celulaPx / 4 };
  if (r.largura !== undefined) return { t: 'retangulo', x: a.x, y: a.y, w: r.largura * celulaPx, h: (r.altura ?? r.largura) * celulaPx, angulo: r.angulo ?? 0 };
  return { t: 'circulo', x: a.x, y: a.y, r: raio };
}

/** Efeitos ao mesmo tempo na tela, pela qualidade das animações. */
export const MAX_FX_TELA: Record<QualidadeAnimacao, number> = { alta: 14, media: 10, baixa: 5 };

export const CH_FX = 'wayfarer-fx-v1';
type Armazem = Pick<Storage, 'getItem' | 'setItem'>;
const armazem = (): Armazem | null => (typeof localStorage === 'undefined' ? null : localStorage);

export function carregarAjustesFx(a: Armazem | null = armazem()): Record<string, AjustesGuardados> {
  try {
    const o = JSON.parse(a?.getItem(CH_FX) ?? '{}') as Record<string, unknown>;
    return Object.fromEntries(Object.entries(o).filter(([k]) => efeitoFx(k)).map(([k, v]) => [k, guardadosValidos(v)]));
  } catch {
    return {};
  }
}
export function salvarAjustesFx(m: Record<string, AjustesGuardados>, a: Armazem | null = armazem()): void {
  try {
    a?.setItem(CH_FX, JSON.stringify(m));
  } catch {
    /* disco cheio ou bloqueado: os ajustes só não ficam */
  }
}
