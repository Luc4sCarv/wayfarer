// Magias no combate (TS puro): o mesmo livro do ataque (combateMestre), agora com vários alvos. O jogador só pede
// (magia, aprimoramentos, alvos e o ponto da área); o app do mestre confere a ficha, a área e o PM, rola tudo e aplica.
// Os dados ficam guardados na ação: confirmar depois recalcula a conta com os alvos como estiverem.
// A ameaça lança pelo mesmo caminho, sem confirmação. O que o app não resolve (magia manual) o mestre aplica à mão:
// cada aplicação é uma ação filha da magia, com o próprio cartão e Desfazer.
import type { Rng } from '../dados';
import { agravaDoCatalogo, type EfeitoMagiaJogador } from '../regras/magiaFicha';
import { aplicarDano, devolver, type Retirado } from '../regras/combate';
import { curaPv } from '../regras/pontos';
import { contaCondicoes } from '../regras/condicoesConta';
import type { Defesas, TipoDano } from '../regras/defesas';
import { ehTipoDano } from '../regras/defesas';
import {
  emVolta, escolheNaArea, maximoDeAlvos, modoDaMira, moldeDe, naArea, naDiagonal, prepararLancamento, rotuloArea, type Lancamento, type TokenMagia,
} from '../regras/magias/lancamento';
import type { Escolhas } from '../regras/magias/preparar';
import { ajusteDeResistencia, condicoesNoAlvo, danoNoAlvo, passouNaResistencia, rolarDano, rolarValor, type AjusteDeResistencia, type ParteRolada, type ResistenciaMagia } from '../regras/magias/resolver';
import { acrescentar, condicoesDe, deDadosAntigos, reconciliar, remover, semOQuePos, semQuem, situacao, sustentaAlgo, sustentadores, visiveis, type LancamentoAntigo, type Sustento } from '../regras/magias/sustento';
import { moverItem, sustentosDaFicha, type ItemGasto } from '../regras/danoFicha';
import { prepararUsoDeItem, testarPergaminho, type LancamentoDeItem, gastoDoLancamento } from '../regras/usoItem';
import { ID_HABILIDADE } from '../regras/magias/ameaca';
import type { Automacao, CondicaoMagia, Efeito as EfeitoRegra, PericiaResistencia, Resistencia } from '../regras/magias/tipos';
import type { Catalogo, Ficha } from '../regras/tipos';
import type { CartaoAcao, CartaoMagia, AlvoCartao } from './cartaoAcao';
import type { Mensagem } from './chat';
import type { Efeito, EstadoLivro, LivroCombate, Passo } from './combateMestre';

export interface Ponto {
  x: number;
  y: number;
}

/** O que o jogador manda. Nenhum número de regra vai aqui. */
export interface PedidoMagia {
  id: string;
  jogadorId: string;
  nome: string;
  pagina: string;
  magia: string;
  escolhas: Escolhas;
  /** tokens marcados (projéteis: um item por seta) */
  alvos: string[];
  /** centro da área ou direção do cone/linha, em px da página */
  ponto?: Ponto;
  atacanteToken?: string;
  /** só o mestre (ameaça): quem a área pegaria e ele tirou na prévia */
  fora?: string[];
  /** F2e: o esotérico usado (chave da peça; '' = nenhum) e o catalisador gasto (id do item) */
  esoterico?: string;
  catalisador?: string;
  /** a magia vem deste item (poção, pergaminho, acessório, alquímico) */
  item?: string;
}

/** O lançamento que o pedido faz com a ficha: a magia, ou o item que a gera. */
export function lancamentoDoPedido(f: Ficha, cat: Catalogo, p: Pick<PedidoMagia, 'magia' | 'escolhas' | 'item' | 'esoterico' | 'catalisador'>, reservado = 0): Lancamento | LancamentoDeItem | null {
  if (p.item) return prepararUsoDeItem(f, cat, p.item, p.magia, p.escolhas, reservado);
  return prepararLancamento(f, cat, p.magia, p.escolhas, reservado, undefined, {
    ...(p.esoterico !== undefined ? { esoterico: p.esoterico } : {}), ...(p.catalisador ? { catalisador: p.catalisador } : {}),
  });
}

export const MAX_ALVOS_MAGIA = 60;
const obj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const idTexto = (v: unknown): v is string => typeof v === 'string' && /^[\w-]{1,64}$/.test(v);

export function escolhasDeJson(v: unknown): Escolhas {
  const s: Escolhas = {};
  if (!obj(v)) return s;
  for (const [k, n] of Object.entries(v)) if (/^\d{1,2}$/.test(k) && Number.isInteger(n) && (n as number) > 0 && (n as number) <= 99) s[+k] = n as number;
  return s;
}

export function pedidoMagiaDeJson(v: unknown): PedidoMagia | null {
  if (!obj(v) || !idTexto(v.id) || !idTexto(v.pagina) || !idTexto(v.magia) || typeof v.jogadorId !== 'string') return null;
  const p = v.ponto;
  const ponto = obj(p) && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: p.x as number, y: p.y as number } : undefined;
  return {
    id: v.id,
    jogadorId: v.jogadorId,
    nome: typeof v.nome === 'string' ? v.nome.slice(0, 80) : '',
    pagina: v.pagina,
    magia: v.magia,
    escolhas: escolhasDeJson(v.escolhas),
    alvos: Array.isArray(v.alvos) ? v.alvos.filter(idTexto).slice(0, MAX_ALVOS_MAGIA) : [],
    ...(ponto ? { ponto } : {}),
    ...(idTexto(v.atacanteToken) ? { atacanteToken: v.atacanteToken } : {}),
    ...(typeof v.esoterico === 'string' && /^[\w:#~ -]{0,80}$/.test(v.esoterico) ? { esoterico: v.esoterico } : {}),
    ...(idTexto(v.catalisador) ? { catalisador: v.catalisador } : {}),
    ...(idTexto(v.item) ? { item: v.item } : {}),
  };
}

// ---------- o que o mestre sabe ----------
export interface TokenCenaMagia extends TokenMagia {
  nome: string;
  dono: string | null;
  /** os jogadores não o veem (camada do Mestre, camada invisível, névoa ou escuridão) */
  oculto: boolean;
  /** está fora de jogo para os jogadores (camada do Mestre ou invisível): começa desmarcado */
  reservado: boolean;
}
export interface CenaMagia {
  tokens: TokenCenaMagia[];
  metrosPorCelula: number;
  celulaPx: number;
  /** deslocamento da grade, em px */
  dx: number;
  dy: number;
}

/** px da página <-> células da grade (as contas de área são em células) */
export const paraCelulas = (p: Ponto, c: Pick<CenaMagia, 'celulaPx' | 'dx' | 'dy'>): Ponto => ({ x: (p.x - c.dx) / c.celulaPx, y: (p.y - c.dy) / c.celulaPx });
export const paraPx = (p: Ponto, c: Pick<CenaMagia, 'celulaPx' | 'dx' | 'dy'>): Ponto => ({ x: p.x * c.celulaPx + c.dx, y: p.y * c.celulaPx + c.dy });
export interface InfoAlvoMagia {
  nome: string;
  jogadorId: string | null;
  /** tem ficha (de jogador ou de ameaça): há defesas e testes */
  temFicha: boolean;
  defesas: Defesas;
  pv: number | null;
  pvMax: number;
  condicoes: string[];
  condicoesMagia: string[];
  /** quem sustenta cada condição (ausente = salvo antes da lista existir, ou nunca atingido por magia) */
  sustentos?: Sustento[];
  testes: Record<PericiaResistencia, number>;
  livro: boolean;
  /** categoria de tamanho do token */
  tamanho: string;
  /** o que o app sabe para o ajuste do teste de resistência */
  resistenciaMagia?: ResistenciaMagia | null;
  armaduraDeMetal?: boolean;
  emCombate?: boolean;
}
export interface AmbienteMagia {
  cat: Catalogo;
  ficha(jogadorId: string): Ficha | null;
  cena(pagina: string): CenaMagia | null;
  alvo(pagina: string, token: string): InfoAlvoMagia | null;
  /** quem lança sem token no mapa */
  jogador(jogadorId: string): InfoAlvoMagia | null;
}

// ---------- a ação guardada ----------
export type { EfeitoMagiaJogador };
export type EstadoAlvo = 'pendente' | 'aguardando_jogador' | 'aplicado' | 'desfeito';

export interface Golpe {
  dano?: ParteRolada[];
  /** dano de quem passa, quando é diferente (Desintegrar) */
  passa?: ParteRolada[];
  alternativa?: ParteRolada[];
  /** projéteis: o dano de cada um */
  setas?: ParteRolada[][];
  condicoes?: CondicaoMagia[];
}

/** Os PV que saíram/entraram num token de ameaça, para desfazer. As condições estão na lista do token (`sustentos`). */
export interface FeitoNoToken {
  retirado: Retirado | null;
  curado: number;
  // só em cartões salvos antes de `sustentos` existir (E6a)
  entraram?: string[];
  pedidas?: string[];
  agravaMagia?: boolean;
  ordem?: number;
  removidas?: string[];
  removidasMagia?: string[];
}

export interface AlvoMagia {
  /** null = quem lança, sem token no mapa */
  token: string | null;
  nome: string;
  jogadorId: string | null;
  oculto: boolean;
  incluido: boolean;
  papel: 'alvo' | 'secundario';
  setas: number;
  /** um d20 por golpe */
  d20: number[];
  /** o mestre virou o resultado do teste daquele golpe */
  virado: boolean[];
  /** o mestre marcou o alvo como o tipo da alternativa (morto-vivo) */
  alternativa: boolean;
  /** ajuste do teste de resistência digitado pelo mestre (sem ele vale o automático) */
  ajuste?: number;
  /** encosta só pela quina no alvo do efeito em volta: começa desmarcado */
  diagonal?: boolean;
  estado: EstadoAlvo;
  /** preenchido ao confirmar */
  resultado?: ResultadoAlvo;
  /** "Encerrar magia" num jogador, até ele receber: o que sai da ficha dele (o app antigo só entende essa lista) */
  encerrando?: string[];
  feito?: FeitoNoToken;
  pvDepois?: number | null;
  desfazerPendente?: boolean;
  /** dano em jogador que ele mudou */
  ajustado?: boolean;
}

export interface AcaoMagia {
  /** auto, parcial ou manual (ações salvas na E6a: ausente) */
  automacao?: Automacao;
  id: string;
  quando: number;
  estado: EstadoLivro;
  pedido: PedidoMagia;
  magiaNome: string;
  /** motivo da recusa automática ("PM insuficiente...") */
  motivo?: string;
  pm: number;
  cd: number;
  /** arcana ou divina, para a "resistência a magia divina" */
  tradicao?: string | null;
  /** F2e: o item que se gasta e os PM que voltam a quem lança */
  gasta?: ItemGasto;
  recupera?: number;
  sacrificioPm: number;
  efeito: EfeitoRegra;
  manuais: { texto: string; vezes: number }[];
  notas: string[];
  golpes: Golpe[];
  cura: number | null;
  pvTemp: number | null;
  alvos: AlvoMagia[];
  /** quem lança: o PM e o que ele ganha (dreno). Ameaça: o que saiu/entrou no token dela */
  conjurador: { estado: EstadoAlvo; cura: number; pvTemp: number; desfazerPendente?: boolean; token?: string; pmGasto?: number; pvGanho?: number };
  /** onde a animação toca (px) */
  cena: { ponto?: Ponto; origem?: Ponto };
  /** lançada por uma ameaça; o texto do bloco dela só o mestre vê */
  ameaca?: { texto: string };
  /** ameaça escondida dos jogadores: eles não recebem quem, o quê nem de onde */
  oculto?: boolean;
  /** aplicação à mão desta outra magia */
  pai?: string;
  /** o que a aplicação à mão fez ("2d6 de luz: 7") */
  aplicacao?: string;
  /** magia à mão: quem o jogador marcou (ou estava na área), para o mestre começar por eles */
  sugeridos?: string[];
  /** dos sugeridos, os fora de jogo para os jogadores (camada do Mestre): aparecem desmarcados */
  reservados?: string[];
  /** texto do livro que vai no cartão quando há o que resolver à mão */
  descricao?: string;
  encerrada?: boolean;
}

export interface ResultadoAlvo {
  testes: { d20: number; bonus: number; ajuste?: number; total: number; passou: boolean; falhaAutomatica: boolean }[];
  /** null = a magia não pede teste */
  passou: boolean | null;
  /** o teste de resistência pedido */
  pericia?: PericiaResistencia;
  rolado: number;
  dano: number;
  rd: number;
  vulnerabilidade: number;
  imune: boolean;
  cura: number;
  pvTemp: number;
  condicoes: string[];
  remove: string[];
  /** golpes já resolvidos, para a ficha do jogador refazer a conta com as defesas dele */
  golpes: EfeitoMagiaJogador['golpes'];
}

export const idDaProposta = (acao: string, alvo: number | 'c') => `${acao}-${alvo}`;
export function acaoDaProposta(id: string): { acao: string; alvo: number | 'c'; encerra?: boolean } | null {
  const m = /^(mg\w+)-(e?)(\d+|c)$/.exec(id);
  return m ? { acao: m[1], alvo: m[3] === 'c' ? 'c' : Number(m[3]), ...(m[2] ? { encerra: true } : {}) } : null;
}
export const novoIdMagia = (): string => `mg${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const lista = (l: LivroCombate) => l.magias ?? [];
export const magiaAcaoDe = (l: LivroCombate, id: string) => lista(l).find((a) => a.id === id);
export const magiasPendentes = (l: LivroCombate) => lista(l).filter((a) => a.estado === 'aguardando_mestre');
/** as aplicações à mão desta magia */
export const filhasDe = (l: LivroCombate, id: string) => lista(l).filter((a) => a.pai === id);
const MAX_MAGIAS = 200;
const emAberto = (a: AcaoMagia) =>
  a.estado === 'aguardando_mestre' || a.conjurador.estado === 'aguardando_jogador' || !!a.conjurador.desfazerPendente || a.alvos.some((x) => x.estado === 'aguardando_jogador' || x.desfazerPendente || !!x.encerrando);

function gravar(l: LivroCombate, a: AcaoMagia): LivroCombate {
  const atual = lista(l);
  let magias = atual.some((x) => x.id === a.id) ? atual.map((x) => (x.id === a.id ? a : x)) : [...atual, a];
  let sobra = magias.length - MAX_MAGIAS;
  if (sobra > 0) magias = magias.filter((x) => emAberto(x) || x.id === a.id || sobra-- <= 0);
  return { ...l, magias };
}

/** Mesmo jogador + mesma magia + mesmos aprimoramentos. */
export const chaveAutomaticoMagia = (p: PedidoMagia) =>
  JSON.stringify(['magia', p.jogadorId, p.magia, Object.entries(p.escolhas).sort(), ...(p.item || p.catalisador ? [p.item ?? '', p.catalisador ?? ''] : [])]);

/** PM de magias confirmadas que a ficha do jogador ainda não descontou. */
export const pmReservado = (l: LivroCombate, jogadorId: string) => lista(l).reduce((s, a) => s + (a.pedido.jogadorId === jogadorId && a.conjurador.estado === 'aguardando_jogador' && a.estado === 'aplicado' ? a.pm : 0), 0);

/** A ficha com o que já foi confirmado e ela ainda não descontou: o item gasto por uma magia não é gasto de novo. */
function semOsReservados(l: LivroCombate, f: Ficha, jogadorId: string): Ficha {
  let n = f;
  for (const a of lista(l)) {
    if (a.pedido.jogadorId !== jogadorId || !a.gasta || a.estado !== 'aplicado' || a.conjurador.estado !== 'aguardando_jogador') continue;
    n = { ...n, itens: moverItem(n, a.gasta, -1) ?? n.itens };
  }
  return n;
}

/** Por que não dá para confirmar agora (PM gasto no meio tempo, por exemplo). Vazio = pode. */
export function bloqueiosDaMagia(l: LivroCombate, a: AcaoMagia, amb: Pick<AmbienteMagia, 'cat' | 'ficha'>): string[] {
  if (a.ameaca) return [];
  const f = amb.ficha(a.pedido.jogadorId);
  if (!f) return ['A ficha do jogador ainda não chegou.'];
  return lancamentoDoPedido(semOsReservados(l, f, a.pedido.jogadorId), amb.cat, a.pedido, pmReservado(l, a.pedido.jogadorId))?.bloqueios ?? [a.pedido.item ? 'A ficha não tem este item.' : 'Magia desconhecida.'];
}

// ---------- receber ----------
const TAMANHOS = ['minusculo', 'pequeno', 'medio', 'grande', 'enorme', 'colossal'];
const d20 = (rng: Rng) => 1 + Math.floor(rng() * 20);

interface Escolhidos {
  alvos: { token: string | null; setas: number; papel: AlvoMagia['papel'] }[];
  ponto?: Ponto;
  origem?: Ponto;
}

/** Quem a magia pega, pela conta do mestre: nunca pelo que o jogador disser que está na área. */
export function alvosDoPedido(e: EfeitoRegra, p: PedidoMagia, cena: CenaMagia): Escolhidos {
  const px = (t: Ponto) => paraPx(t, cena);
  const conjurador = cena.tokens.find((t) => t.id === p.atacanteToken);
  const origem = conjurador ? px(conjurador) : undefined;
  const modo = modoDaMira(e);
  const visiveis = new Set(cena.tokens.filter((t) => !t.oculto).map((t) => t.id));
  const max = Math.min(maximoDeAlvos(e), MAX_ALVOS_MAGIA);
  /** os marcados pelo jogador que existem, que ele vê e que cabem no limite; setas somam no mesmo alvo */
  const marcados = (permitido: (id: string) => boolean) => {
    const setas = new Map<string, number>();
    let total = 0;
    for (const id of p.alvos) {
      if (total >= max || !visiveis.has(id) || !permitido(id) || (!e.projeteis && setas.has(id))) continue;
      setas.set(id, (setas.get(id) ?? 0) + 1);
      total++;
    }
    return [...setas].map(([token, n]) => ({ token: token as string | null, setas: e.projeteis ? n : 0, papel: 'alvo' as const }));
  };
  if (modo === 'voce') return { alvos: [{ token: conjurador?.id ?? null, setas: 0, papel: 'alvo' }], origem };
  if (modo === 'alvos') return { alvos: marcados(() => true), origem };
  if (modo !== 'area') return { alvos: [], origem };
  const ponto = p.ponto ? paraCelulas(p.ponto, cena) : null;
  const molde = moldeDe(e, ponto, conjurador, cena.metrosPorCelula);
  if (!molde) return { alvos: [], origem };
  const dentro = naArea(e, molde, cena.tokens);
  const onde = { origem, ponto: px(molde.alvo ?? molde.origem) };
  if (escolheNaArea(e)) return { alvos: marcados((id) => dentro.includes(id)), ...onde };
  return { alvos: dentro.map((token) => ({ token, setas: 0, papel: 'alvo' as const })), ...onde };
}

const danos = (e: EfeitoRegra) => e.rajadas ?? [{ dano: e.dano, condicoes: e.condicoes }];

const acaoVazia = (p: PedidoMagia, lanc: Lancamento | null, agora: number): AcaoMagia => ({
  id: p.id, quando: agora, estado: 'recusado', pedido: p, magiaNome: lanc?.magia.nome ?? 'Magia', pm: lanc?.custo ?? 0, cd: lanc?.conj.cd ?? 0, sacrificioPm: 0,
  tradicao: lanc?.conj.tradicao ?? null, efeito: lanc?.preparo.efeito ?? { alvos: { tipo: 'nenhum' } }, manuais: [], notas: [], golpes: [], cura: null, pvTemp: null, alvos: [], conjurador: { estado: 'pendente', cura: 0, pvTemp: 0 }, cena: {},
});

/** Aplicação à mão: o app não faz o efeito (ou só parte), e o cartão leva o texto. */
export const temAMao = (a: AcaoMagia) => a.automacao === 'manual' || a.automacao === 'parcial' || a.manuais.length > 0;

/** Lembrete de duração: nada é contado sozinho. */
export function notasDeDuracao(e: EfeitoRegra, nome: (id: string) => string): string[] {
  const l: string[] = [];
  const todas = [...(e.condicoes ?? []), ...(e.secundario?.condicoes ?? []), ...(e.rajadas?.flatMap((r) => r.condicoes ?? []) ?? [])];
  for (const c of todas) {
    if (!c.rodadas || c.rodadas === 'cena') continue;
    const t = `${nome(c.id)} por ${c.rodadas} ${c.rodadas === '1' ? 'rodada' : 'rodadas'}${c.depois ? `, depois ${nome(c.depois).toLowerCase()}` : ''}.`;
    if (!l.includes(t)) l.push(t);
  }
  const d = e.duracao ?? '';
  if (/sustentada|cena|rodada|turno/.test(d)) l.push(`Duração: ${d}.${todas.length ? ' O app não conta: use Encerrar magia quando acabar.' : ''}`);
  return l;
}

/** A ação montada: dados rolados, alvos conferidos, ainda sem aplicar. null = o motivo da recusa. */
function montarAcao(p: PedidoMagia, lanc: Lancamento, cena: CenaMagia, amb: AmbienteMagia, rng: Rng, agora: number, daAmeaca: boolean): { acao: AcaoMagia } | { motivo: string } {
  const e = lanc.preparo.efeito;
  const automacao = lanc.preparo.automacao;
  // o mestre pode mirar no que os jogadores não veem; o jogador, não
  const quem = alvosDoPedido(e, p, daAmeaca ? { ...cena, tokens: cena.tokens.map((t) => ({ ...t, oculto: false })) } : cena);
  const manual = automacao === 'manual';
  if ((!manual && modoDaMira(e) === 'alvos' && !quem.alvos.length) || (modoDaMira(e) === 'area' && !quem.ponto)) return { motivo: 'Nenhum alvo válido para esta magia.' };

  const bonus = lanc.conj.bonusDano;
  const forca = lanc.forca;
  const rolados = (x: EfeitoRegra['dano']) => (x?.length ? rolarDano(x, rng, { bonus, forca }) : undefined);
  const golpes: Golpe[] = manual ? [] : danos(e).map((g) => {
    if (e.projeteis) return { setas: Array.from({ length: e.projeteis }, (_, i) => rolarDano(g.dano ?? [], rng, { bonus: i === 0 ? bonus : 0, forca })), condicoes: g.condicoes };
    return { dano: rolados(g.dano), passa: rolados(e.dano_se_passar), alternativa: rolados(e.alternativa?.dano), condicoes: g.condicoes };
  });
  const cura = e.cura ? rolarValor(e.cura.dados, rng) : e.alternativa?.cura ? rolarValor(e.alternativa.cura, rng) : null;
  const pvTemp = e.pv_temp ? rolarValor(e.pv_temp, rng) : null;
  // o item que se gasta e os PM que voltam (Essência de Mana; Dedo de Ente no 4 do d4)
  const doItem = lanc as Partial<LancamentoDeItem>;
  const uso = doItem.uso;
  const gasta = gastoDoLancamento(lanc);
  const essencia = doItem.recuperaPm ? rolarValor(doItem.recuperaPm, rng) : 0;
  const dedo = !daAmeaca && lanc.recupera ? rolarValor(lanc.recupera.dado, rng) : 0;
  const recupera = essencia + (lanc.recupera && dedo === lanc.recupera.em ? lanc.recupera.pm : 0);
  const notasDoUso = [
    ...(essencia ? [`Essência de Mana: recupera ${essencia} PM.`] : []),
    ...(dedo && lanc.recupera ? [`${lanc.recupera.fonte}: d4 = ${dedo}${dedo === lanc.recupera.em ? `, recupera ${lanc.recupera.pm} PM` : ''}.`] : []),
  ];

  // no dreno quem lança ganha conforme os alvos: quem o jogador não vê (também por névoa ou luz) começa de fora, senão o ganho o denuncia
  const novoAlvo = (token: string | null, setas: number, papel: AlvoMagia['papel']): AlvoMagia => {
    const t = cena.tokens.find((x) => x.id === token);
    const info = token ? amb.alvo(p.pagina, token) : daAmeaca ? null : amb.jogador(p.jogadorId);
    const testes = papel === 'secundario' ? 1 : golpes.length;
    const marcadoPeloMestre = daAmeaca && !!token && p.alvos.includes(token);
    return {
      token, nome: info?.nome || t?.nome || p.nome, jogadorId: info?.jogadorId ?? null, oculto: !!t?.oculto,
      incluido: (!t?.reservado || marcadoPeloMestre) && !(e.drena && t?.oculto && !daAmeaca) && !(token && p.fora?.includes(token)), papel, setas,
      d20: Array.from({ length: testes }, () => d20(rng)), virado: Array.from({ length: testes }, () => false), alternativa: false, estado: 'pendente',
    };
  };
  const alvos = manual ? [] : quem.alvos.map((x) => novoAlvo(x.token, x.setas, x.papel));
  if (e.secundario && !manual) {
    const pegos = new Set(alvos.map((x) => x.token));
    for (const a of quem.alvos) {
      for (const id of a.token ? emVolta(e, a.token, cena.tokens, cena.metrosPorCelula) : []) {
        if (!pegos.has(id)) alvos.push(novoAlvo(id, 0, 'secundario'));
        pegos.add(id);
      }
    }
    // quem encosta só pela quina: na lista do mestre, desmarcado (o livro conta a diagonal como 3 m)
    for (const a of quem.alvos) {
      for (const id of a.token ? naDiagonal(e, a.token, cena.tokens, cena.metrosPorCelula) : []) {
        if (!pegos.has(id)) alvos.push({ ...novoAlvo(id, 0, 'secundario'), incluido: false, diagonal: true });
        pegos.add(id);
      }
    }
  }
  const nomeCondicao = (id: string) => amb.cat.condicoes[id]?.nome ?? id;
  const acao: AcaoMagia = {
    ...acaoVazia(p, lanc, agora), estado: 'aguardando_mestre',
    // o cartão diz o item usado ("Poção de Curar Ferimentos"); num acessório, também a magia
    ...(uso ? { magiaNome: uso.tipo === 'acessorio' ? `${uso.nome}: ${lanc.magia.nome}` : uso.nome } : {}), sacrificioPm: lanc.preparo.sacrificioPm, automacao,
    ...(gasta ? { gasta } : {}), ...(recupera ? { recupera } : {}),
    manuais: lanc.preparo.manuais.map((m) => ({ texto: m.texto, vezes: m.vezes })),
    notas: [...(lanc.magia.combate.nota ? [lanc.magia.combate.nota] : []), ...notasDoUso, ...(lanc.esoterico || lanc.catalisador || uso ? lanc.conj.notas : []), ...lanc.avisos, ...(lanc.preparo.sacrificioPm ? [`Sacrifício de ${lanc.preparo.sacrificioPm} PM (o app não desconta).`] : []), ...(manual ? (e.duracao && /sustentada|cena|rodada|turno/.test(e.duracao) ? [`Duração: ${e.duracao}.`] : []) : notasDeDuracao(e, nomeCondicao))],
    golpes, cura, pvTemp, alvos, cena: { ...(quem.ponto ? { ponto: quem.ponto } : {}), ...(quem.origem ? { origem: quem.origem } : {}) },
    ...(manual && quem.alvos.length ? { sugeridos: quem.alvos.flatMap((x) => (x.token && !p.fora?.includes(x.token) ? [x.token] : [])) } : {}),
  };
  if (acao.sugeridos) {
    const reservados = acao.sugeridos.filter((id) => cena.tokens.find((t) => t.id === id)?.reservado && !(daAmeaca && p.alvos.includes(id)));
    if (reservados.length) acao.reservados = reservados;
  }
  if (temAMao(acao) && lanc.magia.descricao) acao.descricao = lanc.magia.descricao.slice(0, 4000);
  return { acao };
}

export function receberMagia(l: LivroCombate, p: PedidoMagia, amb: AmbienteMagia, rng: Rng = Math.random, agora = Date.now()): Passo {
  const ja = magiaAcaoDe(l, p.id);
  if (ja) return { livro: l, efeitos: [cartao(ja)] };
  if (!p.jogadorId) return { livro: l, efeitos: [] };
  const f = amb.ficha(p.jogadorId);
  const cena = amb.cena(p.pagina);
  const lanc = f ? lancamentoDoPedido(semOsReservados(l, f, p.jogadorId), amb.cat, p, pmReservado(l, p.jogadorId)) : null;
  const recusa = (motivo: string): Passo => {
    const a = { ...acaoVazia(p, lanc, agora), motivo };
    return { livro: gravar(l, a), efeitos: [cartao(a)] };
  };
  if (!f) return recusa('A ficha do jogador não chegou ao mestre.');
  if (!lanc) return recusa(p.item ? 'A ficha não tem este item.' : 'Magia desconhecida.');
  if (!cena) return recusa('A página mudou.');
  if (lanc.bloqueios.length) return recusa(lanc.bloqueios.join(' '));
  // pergaminho de magia que não conhece: Misticismo antes (falhando, o pergaminho fica)
  const teste = (lanc as Partial<LancamentoDeItem>).teste;
  const lido = teste ? testarPergaminho(teste, rng) : null;
  const dito = lido && teste ? `Misticismo: d20 ${lido.d20} + ${teste.bonus} = ${lido.total} contra CD ${teste.cd}` : '';
  // o Misticismo foi rolado: o que vale um teste se gasta, passando ou não
  const gastaTeste = (x: Passo): Passo => (lido ? { ...x, efeitos: [...x.efeitos, propostaDoTeste(p, lanc.magia.nome, 'misticismo')] } : x);
  if (lido && !lido.passou) return gastaTeste(recusa(`${dito}. Não conseguiu ler; o pergaminho não é gasto.`));
  const r = montarAcao(p, lanc, cena, amb, rng, agora, false);
  if ('motivo' in r) return gastaTeste(recusa(r.motivo));
  if (dito) r.acao.notas = [`${dito}: leu o pergaminho.`, ...r.acao.notas];
  const livro = gravar(l, r.acao);
  if (l.tudoAutomatico || l.automaticos.includes(chaveAutomaticoMagia(p))) return gastaTeste(confirmarMagia(livro, r.acao.id, amb, rng));
  return gastaTeste({ livro, efeitos: [cartao(r.acao)] });
}

/** O que a ameaça tem na hora de lançar. */
export interface LancamentoDaAmeaca {
  lanc: Lancamento;
  /** texto do bloco (habilidade), para o mestre */
  texto: string;
  oculto: boolean;
  /** barra de PM do token que lança (null = sem barra: nada é descontado) */
  pmDoToken: number | null;
}

/**
 * A ameaça lança: sem confirmação (o mestre é quem lança). Os alvos saem da mira dele; na área, quem os jogadores não
 * veem entra e a camada do Mestre só se ele marcar. null em `motivo` = lançada.
 */
export function lancarDaAmeaca(l: LivroCombate, p: PedidoMagia, x: LancamentoDaAmeaca, amb: AmbienteMagia, rng: Rng = Math.random, agora = Date.now()): Passo & { motivo?: string } {
  const nada = (motivo: string) => ({ livro: l, efeitos: [], motivo });
  if (magiaAcaoDe(l, p.id)) return nada('Essa magia já foi lançada.');
  const cena = amb.cena(p.pagina);
  if (!cena) return nada('A página mudou.');
  if (x.lanc.bloqueios.length) return nada(x.lanc.bloqueios.join(' '));
  // para a ameaça, aliado é quem não é de jogador
  const r = montarAcao(p, x.lanc, { ...cena, tokens: cena.tokens.map((t) => ({ ...t, aliado: !t.aliado })) }, amb, rng, agora, true);
  if ('motivo' in r) return nada(r.motivo);
  const acao: AcaoMagia = {
    ...r.acao, ameaca: { texto: x.texto.slice(0, 4000) }, ...(x.oculto ? { oculto: true } : {}),
    ...(x.lanc.magia.descricao && r.acao.automacao !== 'auto' ? { descricao: x.lanc.magia.id === ID_HABILIDADE ? undefined : x.lanc.magia.descricao.slice(0, 4000) } : {}),
  };
  const passo = confirmarMagia(gravar(l, acao), acao.id, amb, rng);
  const nova = magiaAcaoDe(passo.livro, acao.id)!;
  if (p.atacanteToken && x.pmDoToken !== null && nova.pm > 0) {
    const pmGasto = Math.min(x.pmDoToken, nova.pm);
    const n = { ...nova, conjurador: { ...nova.conjurador, token: p.atacanteToken, pmGasto } };
    return { livro: gravar(passo.livro, n), efeitos: [{ tipo: 'tokenMagia', pagina: p.pagina, token: p.atacanteToken, pmDelta: -pmGasto }, ...passo.efeitos] };
  }
  return passo;
}

// ---------- conta de cada alvo ----------
const resistenciaDo = (e: EfeitoRegra, papel: AlvoMagia['papel']): Resistencia | undefined => (papel === 'secundario' ? e.secundario?.resistencia : e.resistencia);

/** O que entra sozinho no teste deste alvo e o que o mestre precisa conferir. */
export function ajusteDoAlvo(a: AcaoMagia, alvo: AlvoMagia, info: InfoAlvoMagia | null): AjusteDeResistencia {
  if (!resistenciaDo(a.efeito, alvo.papel)) return { valor: 0, motivos: [], lembretes: [] };
  return ajusteDeResistencia(a.pedido.magia, a.tradicao ?? null, info ?? { livro: true });
}

/** A conta de um alvo com o que se sabe dele agora. `rng` só rola a duração das condições. */
export function resolverAlvo(a: AcaoMagia, alvo: AlvoMagia, info: InfoAlvoMagia | null, cat: Catalogo, rng: Rng = () => 0): ResultadoAlvo {
  const e = a.efeito;
  const res = resistenciaDo(e, alvo.papel);
  const conta = contaCondicoes(info?.condicoes ?? [], cat, info?.livro ?? true);
  const golpes: Golpe[] = alvo.papel === 'secundario' ? [{ condicoes: e.secundario?.condicoes }] : a.golpes;
  const r: ResultadoAlvo = { testes: [], passou: null, rolado: 0, dano: 0, rd: 0, vulnerabilidade: 0, imune: false, cura: 0, pvTemp: 0, condicoes: [], remove: [], golpes: [], ...(res ? { pericia: res.pericia } : {}) };
  const usaAlternativa = alvo.alternativa && !!e.alternativa;
  const ajuste = res ? (alvo.ajuste ?? ajusteDoAlvo(a, alvo, info).valor) : 0;
  // morto-vivo numa magia de dano que o cura: nem dano, nem condição
  const curaNoLugar = usaAlternativa && !!e.alternativa?.cura;
  golpes.forEach((g, i) => {
    let passou = false;
    let teste: ResultadoAlvo['testes'][number] | undefined;
    if (res) {
      const bonus = info?.testes[res.pericia] ?? 0;
      const dado = alvo.d20[i] ?? 1;
      const falhaAutomatica = res.pericia === 'reflexos' && !!conta.falhaReflexos;
      const total = dado + bonus + ajuste;
      passou = passouNaResistencia(dado, total, a.cd, res.pericia, conta) !== !!alvo.virado[i];
      teste = { d20: dado, bonus, ...(ajuste ? { ajuste } : {}), total, passou, falhaAutomatica };
      r.testes.push(teste);
    }
    let partes: ParteRolada[] | undefined;
    let efeito: 'total' | 'metade' | 'anula' = passou ? (res?.dano ?? 'total') : 'total';
    if (!curaNoLugar) {
      if (g.setas) partes = somarPartes(setasDoAlvo(a, alvo, g.setas));
      else if (usaAlternativa && g.alternativa) partes = g.alternativa;
      else if (passou && g.passa) {
        partes = g.passa;
        efeito = 'total';
      } else partes = g.dano;
    }
    if (partes?.length) {
      const c = danoNoAlvo(partes, { pericia: res?.pericia ?? 'reflexos', efeito: 'anula', dano: efeito }, true, info?.defesas ?? { rd: [], imunidades: [], imuneCriticos: false, vulnerabilidades: [] });
      r.rolado += c.rolado;
      r.dano += c.final;
      r.rd += c.rd;
      r.vulnerabilidade += c.vulnerabilidade;
      r.imune ||= c.partes.every((p) => p.imune);
      r.golpes.push({ partes, dano: efeito, ...(teste && res ? { teste: { pericia: res.pericia, d20: teste.d20, total: teste.total, cd: a.cd, passou } } : {}) });
    }
    if (!curaNoLugar) {
      const serve = (c: CondicaoMagia) => !c.tamanho_max || TAMANHOS.indexOf(info?.tamanho ?? 'medio') <= TAMANHOS.indexOf(c.tamanho_max);
      for (const c of condicoesNoAlvo(g.condicoes?.filter(serve), passou, rng)) if (!r.condicoes.includes(c.id)) r.condicoes.push(c.id);
    }
  });
  if (res) r.passou = r.testes.every((t) => t.passou);
  if (alvo.papel === 'alvo') {
    if (curaNoLugar || (e.cura && !usaAlternativa)) r.cura = a.cura ?? 0;
    if (a.pvTemp) r.pvTemp = a.pvTemp;
    if (e.remove && info) {
      const tem = e.remove.de.filter((c) => info.condicoes.includes(c));
      r.remove = e.remove.n ? tem.slice(0, e.remove.n) : tem;
    }
  }
  return r;
}

/** Os projéteis deste alvo, na ordem em que foram marcados. */
function setasDoAlvo(a: AcaoMagia, alvo: AlvoMagia, setas: ParteRolada[][]): ParteRolada[][] {
  let i = 0;
  for (const x of a.alvos) {
    if (x === alvo || (x.token === alvo.token && x.papel === alvo.papel)) return setas.slice(i, i + x.setas);
    i += x.setas;
  }
  return [];
}
/** as setas no mesmo alvo contam como um dano só (RD uma vez) */
function somarPartes(l: ParteRolada[][]): ParteRolada[] {
  const r: ParteRolada[] = [];
  for (const p of l.flat()) {
    const x = r.find((y) => y.tipo === p.tipo);
    if (x) {
      x.valor += p.valor;
      x.dados = `${x.dados}+${p.dados}`;
    } else r.push({ ...p });
  }
  return r;
}

/** A ação pendente com os alvos como estão agora. */
export function previaDaMagia(a: AcaoMagia, amb: AmbienteMagia) {
  return a.alvos.map((x) => {
    const info = x.token ? amb.alvo(a.pedido.pagina, x.token) : amb.jogador(a.pedido.jogadorId);
    return { ...x, info, previa: resolverAlvo(a, x, info, amb.cat), auto: ajusteDoAlvo(a, x, info) };
  });
}

/** O mestre ajusta antes de confirmar: tirar um alvo, virar um teste, dizer que é morto-vivo. */
export interface AjusteDoMestre {
  incluido?: boolean;
  virar?: number;
  alternativa?: boolean;
  /** ajuste do teste de resistência; null volta ao automático */
  ajuste?: number | null;
}

export function ajustarAlvo(l: LivroCombate, id: string, indice: number, ajuste: AjusteDoMestre): Passo {
  const a = magiaAcaoDe(l, id);
  if (!a || a.estado !== 'aguardando_mestre' || !a.alvos[indice]) return { livro: l, efeitos: [] };
  const alvos = a.alvos.map((x, i) => {
    if (i !== indice) return x;
    const n = ajuste.ajuste;
    // ajuste novo refaz o teste: o resultado virado à mão era da conta antiga
    const base: AlvoMagia = n === undefined ? x : { ...x, virado: x.virado.map(() => false) };
    if (n !== undefined) {
      if (n === null || !Number.isFinite(n)) delete base.ajuste;
      else base.ajuste = Math.max(-50, Math.min(50, Math.trunc(n)));
    }
    return {
      ...base,
      ...(ajuste.incluido !== undefined ? { incluido: ajuste.incluido } : {}),
      ...(ajuste.alternativa !== undefined ? { alternativa: ajuste.alternativa } : {}),
      ...(ajuste.virar !== undefined ? { virado: base.virado.map((v, k) => (k === ajuste.virar ? !v : v)) } : {}),
    };
  });
  return { livro: gravar(l, { ...a, alvos }), efeitos: [] };
}

// ---------- confirmar / recusar ----------
/**
 * Quem sustenta as condições deste alvo: a lista mora no token de ameaça ou na ficha do jogador. Token salvo antes
 * dela existir: monta pelo que os cartões guardavam. null = a ficha do jogador não chegou.
 */
function sustentosDo(l: LivroCombate, pagina: string, token: string | null, jogadorId: string | null, amb: AmbienteMagia): Sustento[] | null {
  const agrava = agravaDoCatalogo(amb.cat);
  if (jogadorId) {
    const f = amb.ficha(jogadorId);
    return f && sustentosDaFicha(f, agrava);
  }
  const info = token ? amb.alvo(pagina, token) : null;
  return info && token ? sustentosDoToken(l, pagina, token, info, agrava) : null;
}
export function sustentosDoToken(l: LivroCombate, pagina: string, token: string, t: Pick<InfoAlvoMagia, 'condicoes' | 'condicoesMagia' | 'sustentos'>, agrava: (id: string) => string | undefined): Sustento[] {
  if (t.sustentos) return reconciliar(t.sustentos, t.condicoes);
  const antigos = lista(l).flatMap((a) => (a.pedido.pagina !== pagina ? [] : a.alvos.flatMap((x, i): (LancamentoAntigo & { ordem: number })[] => {
    const f = x.feito;
    if (x.token !== token || !f || (x.estado !== 'aplicado' && x.estado !== 'desfeito')) return [];
    const entraram = f.entraram ?? [];
    return [{ quem: idDaProposta(a.id, i), desfeito: x.estado === 'desfeito', pedidas: f.pedidas ?? entraram, entraram, agravaMagia: f.agravaMagia, removidas: f.removidas, removidasMagia: f.removidasMagia, ordem: f.ordem ?? 0 }];
  })));
  return deDadosAntigos(t.condicoes, t.condicoesMagia, antigos.sort((a, b) => a.ordem - b.ordem), agrava);
}
/** o lançamento (e as aplicações à mão dele) a que um item da lista pertence */
const daFamilia = (ids: ReadonlySet<string>) => (quem: string) => ids.has(acaoDaProposta(quem)?.acao ?? '');

/** Aplica um resultado em cada alvo marcado: jogador revisa a própria conta; ameaça leva direto no token. */
function aplicarNosAlvos(l: LivroCombate, a: AcaoMagia, amb: AmbienteMagia, resultado: (x: AlvoMagia, info: InfoAlvoMagia) => ResultadoAlvo) {
  const efeitos: Efeito[] = [];
  let drenado = 0;
  const alvos = a.alvos.map((x, i): AlvoMagia => {
    if (!x.incluido) return x;
    const info = x.token ? amb.alvo(a.pedido.pagina, x.token) : a.ameaca ? null : amb.jogador(a.pedido.jogadorId);
    if (!info) return { ...x, incluido: false };
    const r = resultado(x, info);
    drenado += r.golpes.length ? r.dano : 0;
    const jogadorId = info.jogadorId;
    if (jogadorId) {
      // resistência rolada sem efeito também vai: o que vale um teste se gasta, passando ou não
      const nada = !r.golpes.length && !r.cura && !r.pvTemp && !r.condicoes.length && !r.remove.length && !r.testes.length;
      const novo: AlvoMagia = { ...x, jogadorId, resultado: r, estado: nada ? 'aplicado' : 'aguardando_jogador' };
      if (!nada) efeitos.push(proposta(a, novo, i));
      return novo;
    }
    // ameaça (ou token sem ficha): o mestre aplica direto no token
    const feito: FeitoNoToken = { retirado: null, curado: 0 };
    let pv = info.pv;
    if (pv !== null) {
      if (r.dano) {
        const d = aplicarDano({ atual: pv, temp: 0 }, info.pvMax, r.dano);
        feito.retirado = d.retirado;
        pv = d.pontos.atual;
      }
      if (r.cura) {
        const novo = curaPv({ atual: pv, temp: 0 }, info.pvMax, r.cura).atual;
        feito.curado = novo - pv;
        pv = novo;
      }
    }
    const quem = idDaProposta(a.id, i);
    const mexe = !!x.token && (r.condicoes.length > 0 || r.remove.length > 0);
    let deu: string[] = [];
    let cond = {};
    if (mexe) {
      const agrava = agravaDoCatalogo(amb.cat);
      const s = acrescentar(remover(sustentosDoToken(l, a.pedido.pagina, x.token!, info, agrava), quem, r.remove), quem, r.condicoes, agrava, a.efeito.agrava_magia);
      deu = condicoesDe(s, quem);
      cond = { ...visiveis(s, info.condicoes), sustentos: s };
    }
    if (x.token && (pv !== info.pv || mexe)) efeitos.push({ tipo: 'tokenMagia', pagina: a.pedido.pagina, token: x.token, ...(pv !== null && pv !== info.pv ? { pv } : {}), ...cond });
    return { ...x, resultado: { ...r, condicoes: deu }, feito, pvDepois: pv, estado: 'aplicado' };
  });
  return { alvos, efeitos, drenado };
}

export function confirmarMagia(l: LivroCombate, id: string, amb: AmbienteMagia, rng: Rng = Math.random, automatico = false): Passo {
  const a = magiaAcaoDe(l, id);
  if (!a || a.estado !== 'aguardando_mestre') return { livro: l, efeitos: [] };
  // o PM (ou a magia) pode ter mudado enquanto esperava: fica na fila com o motivo à vista
  if (bloqueiosDaMagia(l, a, amb).length) return { livro: l, efeitos: [cartao(a)] };
  const feito = aplicarNosAlvos(l, a, amb, (x, info) => resolverAlvo(a, x, info, amb.cat, rng));
  const efeitos = feito.efeitos;
  const dreno = a.efeito.drena ? Math.floor(feito.drenado * a.efeito.drena.fracao) : 0;
  const conj: AcaoMagia['conjurador'] = { estado: 'aplicado', cura: a.efeito.drena?.como === 'cura' ? dreno : 0, pvTemp: a.efeito.drena?.como === 'pv_temp' ? dreno : 0 };
  const temConta = !a.ameaca && (a.pm > 0 || conj.cura > 0 || conj.pvTemp > 0 || !!a.gasta || !!a.recupera);
  if (temConta) conj.estado = 'aguardando_jogador';
  // a ameaça que drena recupera no próprio token
  if (a.ameaca && conj.cura > 0 && a.pedido.atacanteToken) {
    const eu = amb.alvo(a.pedido.pagina, a.pedido.atacanteToken);
    if (eu && eu.pv !== null) {
      const pv = curaPv({ atual: eu.pv, temp: 0 }, eu.pvMax, conj.cura).atual;
      if (pv !== eu.pv) {
        conj.token = a.pedido.atacanteToken;
        conj.pvGanho = pv - eu.pv;
        efeitos.push({ tipo: 'tokenMagia', pagina: a.pedido.pagina, token: a.pedido.atacanteToken, pv });
      }
    }
  }
  const notas = notasQueValem(a, feito.alvos, amb);
  const n: AcaoMagia = { ...a, estado: 'aplicado', alvos: feito.alvos, conjurador: conj, notas };
  const chave = chaveAutomaticoMagia(a.pedido);
  const livro = automatico && !l.automaticos.includes(chave) ? { ...l, automaticos: [...l.automaticos, chave] } : l;
  // o PM primeiro: quem lança e também é atingido recebe a conta do custo antes do dano
  if (temConta) efeitos.unshift(propostaDoConjurador(n));
  efeitos.push(cartaoResolvido(n));
  return { livro: gravar(livro, n), efeitos };
}

/** O "+5 se hostil ou em combate" não fica no cartão quando já entrou na conta de todos. */
function notasQueValem(a: AcaoMagia, alvos: readonly AlvoMagia[], amb: AmbienteMagia): string[] {
  if (!SO_DO_AJUSTE.has(a.pedido.magia)) return a.notas;
  const nota = (amb.cat.magias[a.pedido.magia] as { combate?: { nota?: string } } | undefined)?.combate?.nota;
  const testados = alvos.filter((x) => x.incluido && x.resultado?.testes.length);
  const todos = testados.length > 0 && testados.every((x) => ajusteDoAlvo(a, x, x.token ? amb.alvo(a.pedido.pagina, x.token) : amb.jogador(a.pedido.jogadorId)).motivos.length > 0);
  return todos ? a.notas.filter((t) => t !== nota) : a.notas;
}
/** magias cuja nota é só o ajuste condicional */
const SO_DO_AJUSTE = new Set(['enfeiticar', 'hipnotismo', 'toque-chocante']);

export function recusarMagia(l: LivroCombate, id: string): Passo {
  const a = magiaAcaoDe(l, id);
  if (!a || a.estado !== 'aguardando_mestre') return { livro: l, efeitos: [] };
  const n: AcaoMagia = { ...a, estado: 'recusado' };
  return { livro: gravar(l, n), efeitos: [cartao(n)] };
}

// ---------- jogadores ----------
function efeitoDoAlvo(a: AcaoMagia, x: AlvoMagia): EfeitoMagiaJogador {
  const r = x.resultado!;
  return {
    nome: a.magiaNome,
    golpes: r.golpes,
    ...(r.pericia && r.testes.length ? { testes: [r.pericia] } : {}),
    ...(r.cura ? { cura: r.cura } : {}),
    ...(r.pvTemp ? { pvTemp: r.pvTemp } : {}),
    ...(r.condicoes.length ? { condicoes: r.condicoes } : {}),
    ...(a.efeito.remove ? { remove: a.efeito.remove } : {}),
    ...(a.efeito.agrava_magia ? { agravaMagia: true } : {}),
    // o Bálsamo não é mágico: a Costela de Lich não o impede
    ...(a.pedido.item === 'balsamo-restaurador' ? { naoMagica: true } : {}),
  };
}
const proposta = (a: AcaoMagia, x: AlvoMagia, i: number): Efeito => ({
  tipo: 'enviarDano',
  jogadorId: x.jogadorId!,
  proposta: { id: idDaProposta(a.id, i), atacante: a.pedido.nome, acerto: true, previsto: x.resultado?.dano ?? 0, magia: efeitoDoAlvo(a, x), ...(a.oculto ? { oculto: true } : {}) },
});
/** Teste que a mesa rolou por quem usa (Misticismo do pergaminho): só leva o gasto do que vale um teste. */
const propostaDoTeste = (p: PedidoMagia, nome: string, pericia: 'misticismo'): Efeito => ({
  tipo: 'enviarDano',
  jogadorId: p.jogadorId,
  proposta: { id: `${p.id}-t`, atacante: p.nome, acerto: true, previsto: 0, magia: { nome, golpes: [], testes: [pericia] } },
});
const propostaDoConjurador = (a: AcaoMagia): Efeito => ({
  tipo: 'enviarDano',
  jogadorId: a.pedido.jogadorId,
  proposta: {
    id: idDaProposta(a.id, 'c'), atacante: a.pedido.nome, acerto: true, previsto: 0,
    magia: {
      nome: a.magiaNome, golpes: [], pm: a.pm, ...(a.conjurador.cura ? { cura: a.conjurador.cura } : {}), ...(a.conjurador.pvTemp ? { pvTemp: a.conjurador.pvTemp } : {}),
      ...(a.gasta ? { gasta: a.gasta } : {}), ...(a.recupera ? { recupera: a.recupera } : {}),
    },
  },
});
/** `remove` tira as condições em quem tem o app antigo; `encerra` diz ao novo quais registros acabaram. */
const propostaDeEncerrar = (a: AcaoMagia, x: AlvoMagia, i: number): Efeito => ({
  tipo: 'enviarDano',
  jogadorId: x.jogadorId!,
  proposta: {
    id: `${a.id}-e${i}`, atacante: a.pedido.nome, acerto: true, previsto: 0,
    magia: { nome: a.magiaNome, golpes: [], ...(x.encerrando?.length ? { remove: { n: 0, de: x.encerrando } } : {}), encerra: [idDaProposta(a.id, i)] },
    ...(a.oculto ? { oculto: true } : {}),
  },
});

export interface RespostaMagia {
  id: string;
  final: number;
  ajustado: boolean;
  desfeito: boolean;
  /** condições que entraram na ficha (já com o agravamento) */
  condicoes?: string[];
}

export function respostaDaMagia(l: LivroCombate, jogadorId: string, r: RespostaMagia): Passo {
  const ref = acaoDaProposta(r.id);
  const a = ref && magiaAcaoDe(l, ref.acao);
  if (!ref || !a) return { livro: l, efeitos: [] };
  const i = ref.alvo;
  const atual = i === 'c' ? a.conjurador : a.alvos[i];
  const dono = i === 'c' ? a.pedido.jogadorId : a.alvos[i]?.jogadorId;
  if (!atual || dono !== jogadorId) return { livro: l, efeitos: [] };
  const trocar = (patch: Partial<AlvoMagia> & Partial<AcaoMagia['conjurador']>): AcaoMagia =>
    i === 'c' ? { ...a, conjurador: { ...a.conjurador, ...patch } } : { ...a, alvos: a.alvos.map((x, k) => (k === i ? { ...x, ...patch } : x)) };
  if (ref.encerra) return i === 'c' ? { livro: l, efeitos: [] } : { livro: gravar(l, trocar({ encerrando: undefined })), efeitos: [] };
  if (r.desfeito) return { livro: gravar(l, trocar({ desfazerPendente: false })), efeitos: [] };
  // o mestre desfez enquanto o jogador aceitava
  if (a.estado === 'desfeito') return { livro: gravar(l, trocar({ desfazerPendente: true })), efeitos: [{ tipo: 'enviarDesfazer', jogadorId, id: r.id }] };
  if (atual.estado !== 'aguardando_jogador') return { livro: l, efeitos: [] };
  if (i === 'c') return { livro: gravar(l, trocar({ estado: 'aplicado' })), efeitos: [] };
  const x = a.alvos[i];
  const resultado = x.resultado && { ...x.resultado, dano: r.final, ...(r.condicoes ? { condicoes: r.condicoes } : {}) };
  // encerrada enquanto esperava: ele pode ter aceitado a conta antiga, com a condição. Encerrar de novo não custa nada
  const atrasada = !!a.encerrada;
  const n = trocar({ estado: 'aplicado', ajustado: r.ajustado, ...(resultado ? { resultado } : {}), ...(atrasada ? { encerrando: r.condicoes ?? [] } : {}) });
  return { livro: gravar(l, n), efeitos: [...(atrasada ? [propostaDeEncerrar(n, n.alvos[i], i)] : []), cartao(n)] };
}

/**
 * Desfaz PM, PV e condições de todos. Só o mestre; duas vezes não faz nada. As aplicações à mão dela são desfeitas
 * antes, uma a uma (`filhasDe`): cada uma precisa ler o token já com a anterior desfeita.
 */
export function desfazerMagia(l: LivroCombate, id: string, amb: AmbienteMagia): Passo {
  const a = magiaAcaoDe(l, id);
  if (!a || a.estado === 'desfeito' || a.estado === 'recusado') return { livro: l, efeitos: [] };
  if (a.estado === 'aguardando_mestre') return recusarMagia(l, id);
  const efeitos: Efeito[] = [];
  const alvos = a.alvos.map((x, i): AlvoMagia => {
    const { encerrando: _e, ...limpo } = x;
    if (x.jogadorId && (x.estado === 'aplicado' || x.estado === 'aguardando_jogador') && x.resultado) {
      efeitos.push({ tipo: 'enviarDesfazer', jogadorId: x.jogadorId, id: idDaProposta(a.id, i) });
      return { ...limpo, estado: 'desfeito', desfazerPendente: true };
    }
    if (x.estado !== 'aplicado' || !x.feito || !x.token) return { ...limpo, estado: x.estado === 'pendente' ? 'pendente' : 'desfeito' };
    const info = amb.alvo(a.pedido.pagina, x.token);
    if (!info) return { ...limpo, estado: 'desfeito' };
    const f = x.feito;
    let pv = info.pv;
    if (pv !== null) {
      // devolve a diferença (pode ter havido outro dano ou cura no meio)
      if (f.curado) pv -= f.curado;
      if (f.retirado) pv = devolver({ pv: { atual: pv, temp: 0 }, pm: { atual: 0, temp: 0 } }, f.retirado, info.pvMax, 0).pv.atual;
    }
    const antes = sustentosDoToken(l, a.pedido.pagina, x.token, info, agravaDoCatalogo(amb.cat));
    const s = semQuem(antes, (quem) => quem === idDaProposta(a.id, i));
    const mexeu = s.length !== antes.length;
    if (pv !== info.pv || mexeu) {
      efeitos.push({ tipo: 'tokenMagia', pagina: a.pedido.pagina, token: x.token, ...(pv !== null && pv !== info.pv ? { pv } : {}), ...(mexeu ? { ...visiveis(s, info.condicoes), sustentos: s } : {}) });
    }
    return { ...limpo, estado: 'desfeito', pvDepois: pv };
  });
  let conjurador = a.conjurador;
  if (a.ameaca) {
    // o token da ameaça: o PM volta e o que ela drenou sai
    if (conjurador.token && (conjurador.pmGasto || conjurador.pvGanho)) {
      const info = amb.alvo(a.pedido.pagina, conjurador.token);
      efeitos.push({ tipo: 'tokenMagia', pagina: a.pedido.pagina, token: conjurador.token, ...(conjurador.pmGasto ? { pmDelta: conjurador.pmGasto } : {}), ...(conjurador.pvGanho && info && info.pv !== null ? { pv: info.pv - conjurador.pvGanho } : {}) });
    }
    conjurador = { ...conjurador, estado: 'desfeito' };
  } else if (!a.pai && (a.pm > 0 || conjurador.cura || conjurador.pvTemp || a.gasta || a.recupera)) {
    // a poção não custa PM: o que volta é o item gasto
    efeitos.push({ tipo: 'enviarDesfazer', jogadorId: a.pedido.jogadorId, id: idDaProposta(a.id, 'c') });
    conjurador = { ...conjurador, estado: 'desfeito', desfazerPendente: true };
  }
  const n: AcaoMagia = { ...a, estado: 'desfeito', alvos, conjurador };
  efeitos.push(cartao(n));
  return { livro: gravar(l, n), efeitos };
}

// ---------- encerrar magia ----------
/** A magia e as aplicações à mão dela, menos o que já foi desfeito. */
const familia = (l: LivroCombate, a: AcaoMagia) => [a, ...filhasDe(l, a.id)].filter((x) => x.estado === 'aplicado');

/** PV temporários de uma magia que dura: "Encerrar magia" também os tira. */
const temPvTemp = (m: AcaoMagia, x: AlvoMagia) => !m.encerrada && !!x.jogadorId && !!x.resultado?.pvTemp && m.efeito.duracao !== 'instantânea';

/** Há o que "Encerrar magia" tirar? A lista do alvo responde; do jogador que ainda não aceitou (ou cuja ficha não chegou), o cartão. */
export function podeEncerrar(l: LivroCombate, id: string, amb: AmbienteMagia): boolean {
  const a = magiaAcaoDe(l, id);
  if (!a || a.estado !== 'aplicado') return false;
  return familia(l, a).some((m) => m.alvos.some((x, i) => {
    if (x.estado === 'desfeito' || !x.incluido || x.encerrando) return false;
    const pediu = !!x.resultado?.condicoes.length;
    if (x.estado === 'aguardando_jogador') return pediu || !!x.resultado?.pvTemp;
    if (temPvTemp(m, x)) return true;
    // sem ter posto condição não há o que procurar (e cada consulta refaz a conta do alvo)
    if (!pediu && !x.feito?.pedidas?.length) return false;
    const s = sustentosDo(l, m.pedido.pagina, x.token, x.jogadorId, amb);
    return s ? sustentaAlgo(s, (quem) => quem === idDaProposta(m.id, i)) : !!x.jogadorId && !m.encerrada;
  }));
}

/**
 * Encerrar magia: ela (e as aplicações dela) deixa de sustentar as condições e saem os PV temporários que deu. O que
 * outra magia ou outra fonte sustenta continua. Dano, cura e PM ficam como estão.
 */
export function encerrarMagia(l: LivroCombate, id: string, amb: AmbienteMagia): Passo {
  const a = magiaAcaoDe(l, id);
  if (!a || !podeEncerrar(l, id, amb)) return { livro: l, efeitos: [] };
  const fam = familia(l, a);
  const dela = daFamilia(new Set(fam.map((x) => x.id)));
  const efeitos: Efeito[] = [];
  // um token pode ter levado a magia e uma aplicação à mão: sai tudo de uma vez
  for (const token of new Set(fam.flatMap((m) => m.alvos.flatMap((x) => (x.token && x.feito && x.estado === 'aplicado' ? [x.token] : []))))) {
    const info = amb.alvo(a.pedido.pagina, token);
    if (!info || info.jogadorId) continue;
    const antes = sustentosDoToken(l, a.pedido.pagina, token, info, agravaDoCatalogo(amb.cat));
    const s = semOQuePos(antes, dela);
    if (s.length !== antes.length) efeitos.push({ tipo: 'tokenMagia', pagina: a.pedido.pagina, token, ...visiveis(s, info.condicoes), sustentos: s });
  }
  const novas = fam.map((m): AcaoMagia => {
    const alvos = m.alvos.map((x, i): AlvoMagia => {
      if (x.estado === 'desfeito' || !x.incluido || !x.jogadorId || !x.resultado) return x;
      if (x.estado === 'aguardando_jogador') {
        if (!x.resultado.condicoes.length && !x.resultado.pvTemp) return x;
        // ainda não entrou na ficha: a conta é reenviada sem as condições
        const novo: AlvoMagia = { ...x, resultado: { ...x.resultado, condicoes: [], pvTemp: 0 } };
        efeitos.push(proposta(m, novo, i));
        return novo;
      }
      if (x.encerrando || (!x.resultado.condicoes.length && !temPvTemp(m, x))) return x;
      const s = sustentosDo(l, m.pedido.pagina, x.token, x.jogadorId, amb);
      const ficam = s && situacao(semOQuePos(s, dela)).condicoes;
      const saem = s && ficam ? situacao(s).condicoes.filter((c) => !ficam.includes(c)) : x.resultado.condicoes;
      const novo: AlvoMagia = { ...x, encerrando: saem };
      efeitos.push(propostaDeEncerrar(m, novo, i));
      return novo;
    });
    return { ...m, alvos, encerrada: true };
  });
  efeitos.push(...novas.map(cartao));
  return { livro: novas.reduce(gravar, l), efeitos };
}

/** De qual magia veio cada condição de um alvo, pela lista dele. `acao` é a que "Encerrar magia" encerra. */
export function origens(l: LivroCombate, s: readonly Sustento[]): { condicao: string; acao: string; magia: string; quem: string }[] {
  const saida: { condicao: string; acao: string; magia: string; quem: string }[] = [];
  for (const { condicao, quem } of sustentadores(s)) {
    const ref = acaoDaProposta(quem);
    const a = ref && magiaAcaoDe(l, ref.acao);
    if (!a || a.estado !== 'aplicado' || (ref.alvo !== 'c' && a.alvos[ref.alvo]?.encerrando)) continue;
    const acao = a.pai ?? a.id;
    if (!saida.some((o) => o.condicao === condicao && o.acao === acao)) saida.push({ condicao, acao, magia: a.magiaNome, quem: a.pedido.nome });
  }
  return saida;
}

// ---------- aplicar à mão ----------
export interface TesteAMao {
  pericia: PericiaResistencia;
  d20: number;
  total: number;
  cd: number;
  passou: boolean;
}
export interface AplicacaoManual {
  tipo: 'dano' | 'cura' | 'pv_temp' | 'condicao';
  tokens: string[];
  valor?: number;
  tipoDano?: TipoDano;
  condicao?: string;
  /** dano: quanto cada token leva */
  partes?: Record<string, 'total' | 'metade' | 'anula'>;
  testes?: Record<string, TesteAMao>;
  /** o que vai no cartão: "2d6 de luz: 7" */
  rotulo: string;
}

/** Teste de resistência de um token numa aplicação à mão: o bônus dele mais o ajuste que o app conhece. */
export function testarAMao(a: AcaoMagia, token: string, pericia: PericiaResistencia, cd: number, amb: AmbienteMagia, rng: Rng = Math.random): TesteAMao | null {
  const info = amb.alvo(a.pedido.pagina, token);
  if (!info) return null;
  const conta = contaCondicoes(info.condicoes, amb.cat, info.livro);
  const dado = d20(rng);
  const total = dado + (info.testes[pericia] ?? 0) + ajusteDeResistencia(a.pedido.magia, a.tradicao ?? null, info).valor;
  return { pericia, d20: dado, total, cd, passou: passouNaResistencia(dado, total, cd, pericia, conta) && !(pericia === 'reflexos' && !!conta.falhaReflexos) };
}

function resultadoAMao(m: AplicacaoManual, x: AlvoMagia, info: InfoAlvoMagia): ResultadoAlvo {
  const r: ResultadoAlvo = { testes: [], passou: null, rolado: 0, dano: 0, rd: 0, vulnerabilidade: 0, imune: false, cura: 0, pvTemp: 0, condicoes: [], remove: [], golpes: [] };
  const t = x.token ? m.testes?.[x.token] : undefined;
  if (t) {
    r.testes.push({ d20: t.d20, bonus: t.total - t.d20, total: t.total, passou: t.passou, falhaAutomatica: false });
    r.pericia = t.pericia;
    r.passou = t.passou;
  }
  const valor = Math.max(0, Math.min(100_000, Math.trunc(m.valor ?? 0)));
  const parte = (x.token && m.partes?.[x.token]) || 'total';
  if (m.tipo === 'dano') {
    const partes = [{ tipo: m.tipoDano ?? ('essencia' as TipoDano), valor, dados: m.rotulo.slice(0, 120) }];
    const c = danoNoAlvo(partes, { pericia: 'reflexos', efeito: 'anula', dano: parte }, true, info.defesas);
    Object.assign(r, { rolado: c.rolado, dano: c.final, rd: c.rd, vulnerabilidade: c.vulnerabilidade, imune: c.partes.every((p) => p.imune) });
    r.golpes.push({ partes, dano: parte, ...(t ? { teste: t } : {}) });
  } else if (m.tipo === 'cura') r.cura = valor;
  else if (m.tipo === 'pv_temp') r.pvTemp = valor;
  else if (m.condicao) r.condicoes = [m.condicao];
  return r;
}

/** O mestre aplica à mão nos tokens escolhidos; fica como uma ação da magia, com cartão e Desfazer próprios. */
export function aplicarAMao(l: LivroCombate, paiId: string, m: AplicacaoManual, amb: AmbienteMagia, id = novoIdMagia(), agora = Date.now()): Passo {
  const pai = magiaAcaoDe(l, paiId);
  if (!pai || pai.pai || pai.estado !== 'aplicado') return { livro: l, efeitos: [] };
  const cena = amb.cena(pai.pedido.pagina);
  if (!cena) return { livro: l, efeitos: [] };
  const alvos: AlvoMagia[] = [...new Set(m.tokens)].slice(0, MAX_ALVOS_MAGIA).flatMap((token) => {
    const t = cena.tokens.find((y) => y.id === token);
    const info = t && amb.alvo(pai.pedido.pagina, token);
    // token de ameaça não tem onde guardar PV temporários: nada de cartão que não faz nada
    if (m.tipo === 'pv_temp' && !info?.jogadorId) return [];
    return t && info ? [{ token, nome: info.nome || t.nome, jogadorId: info.jogadorId, oculto: t.oculto, incluido: true, papel: 'alvo' as const, setas: 0, d20: [], virado: [], alternativa: false, estado: 'pendente' as const }] : [];
  });
  if (!alvos.length) return { livro: l, efeitos: [] };
  const base: AcaoMagia = {
    ...acaoVazia({ ...pai.pedido, id, alvos: alvos.map((x) => x.token!) }, null, agora), estado: 'aplicado', magiaNome: pai.magiaNome, cd: pai.cd, tradicao: pai.tradicao,
    efeito: { alvos: { tipo: 'criaturas' }, duracao: pai.efeito.duracao, ...(pai.efeito.agrava_magia ? { agrava_magia: true } : {}) },
    alvos, conjurador: { estado: 'aplicado', cura: 0, pvTemp: 0 }, pai: pai.id, aplicacao: m.rotulo.slice(0, 120),
    ...(pai.ameaca ? { ameaca: { texto: '' } } : {}), ...(pai.oculto ? { oculto: true } : {}),
  };
  const feito = aplicarNosAlvos(l, base, amb, (x, info) => resultadoAMao(m, x, info));
  const n = { ...base, alvos: feito.alvos };
  // aplicar depois de encerrar: há de novo o que encerrar
  const { encerrada: _e, ...reaberta } = pai;
  const deNovo = pai.encerrada && (m.tipo === 'condicao' || m.tipo === 'pv_temp');
  return { livro: gravar(deNovo ? gravar(l, reaberta) : l, n), efeitos: [...feito.efeitos, ...(deNovo ? [cartao(reaberta)] : []), cartao(n)] };
}

/** O que reenviar a um jogador que (re)conectou. */
export function reenviarMagias(l: LivroCombate, jogadorId: string): Efeito[] {
  return lista(l).flatMap((a): Efeito[] => {
    const r: Efeito[] = [];
    if (!a.ameaca && !a.pai && a.pedido.jogadorId === jogadorId) {
      if (a.conjurador.desfazerPendente) r.push({ tipo: 'enviarDesfazer', jogadorId, id: idDaProposta(a.id, 'c') });
      else if (a.estado === 'aplicado' && a.conjurador.estado === 'aguardando_jogador') r.push(propostaDoConjurador(a));
    }
    a.alvos.forEach((x, i) => {
      if (x.jogadorId !== jogadorId) return;
      if (x.desfazerPendente) r.push({ tipo: 'enviarDesfazer', jogadorId, id: idDaProposta(a.id, i) });
      else if (x.estado === 'aguardando_jogador') r.push(proposta(a, x, i));
      else if (x.encerrando) r.push(propostaDeEncerrar(a, x, i));
    });
    return r;
  });
}

// ---------- cartão ----------
export function cartaoDaMagia(a: AcaoMagia): CartaoAcao {
  const e = a.efeito;
  const estado = a.estado === 'aguardando_mestre' || a.estado === 'aguardando_jogador' ? 'pendente' : a.estado;
  const resolvida = a.estado === 'aplicado' || a.estado === 'desfeito';
  const somado = a.golpes.flatMap((g) => g.dano ?? g.setas?.flat() ?? []);
  const tipos = [...new Set(somado.map((p) => p.tipo))].filter(ehTipoDano) as TipoDano[];
  const rolado = somado.reduce((s, p) => s + p.valor, 0);
  const aguardaJogador = resolvida && a.alvos.some((x) => x.estado === 'aguardando_jogador');
  const alvos: AlvoCartao[] = a.alvos.filter((x) => x.incluido || (!resolvida && !x.diagonal)).map((x) => {
    const r = x.resultado;
    const jogador = !!x.jogadorId;
    const base: AlvoCartao = {
      token: x.token, nome: x.nome, ...(x.oculto ? { oculto: true } : {}), passou: r?.passou ?? null, condicoes: r?.condicoes ?? [],
      estado: x.estado === 'pendente' ? (resolvida ? 'aplicado' : 'aguardando_mestre') : x.estado,
      ...(x.ajustado ? { ajustado: true } : {}), ...(x.setas ? { setas: x.setas } : {}), ...(r?.cura ? { cura: r.cura } : {}), ...(r?.pvTemp && a.pai ? { pvTemp: r.pvTemp } : {}),
    };
    if (!r || !resolvida) return base;
    const t = r.testes[0];
    const numeros = { ...(t ? { d20: t.d20, bonus: t.bonus, total: t.total, ...(t.ajuste ? { ajuste: t.ajuste } : {}) } : {}), ...(r.golpes.length ? { dano: r.dano } : {}) };
    // jogador: a conta é pública; ameaça: o que revela a ficha dela vai em `segredo`
    if (jogador) return { ...base, ...numeros };
    const segredo = { ...numeros, ...(x.pvDepois !== undefined && x.pvDepois !== null && !(a.pai && r.condicoes.length) ? { pv: x.pvDepois } : {}) };
    return { ...base, ...(Object.keys(segredo).length ? { segredo } : {}) };
  });
  const magia: CartaoMagia = {
    magia: a.pedido.magia,
    pm: a.pm,
    ...(e.resistencia ? { cd: a.cd, pericia: e.resistencia.pericia } : {}),
    ...(e.area ? { area: rotuloArea(e.area) } : {}),
    ...(a.motivo ? { motivo: a.motivo } : {}),
    ...(a.cura !== null && e.cura ? { cura: a.cura } : {}),
    ...(a.manuais.length ? { manuais: a.manuais.map((m) => (m.vezes > 1 ? `${m.vezes}x ${m.texto}` : m.texto)) } : {}),
    ...(a.notas.length ? { notas: a.notas } : {}),
    ...(a.descricao ? { texto: a.descricao } : {}),
    ...(a.ameaca ? { daAmeaca: true } : {}),
    ...(a.ameaca?.texto ? { textoMestre: a.ameaca.texto } : {}),
    ...(a.aplicacao ? { aplicacao: a.aplicacao } : {}),
    ...(a.encerrada ? { encerrada: true } : {}),
    alvos,
    cena: { pagina: a.pedido.pagina, ...(a.pedido.atacanteToken ? { de: a.pedido.atacanteToken } : {}), ...(a.cena.ponto ? { ponto: a.cena.ponto } : {}), ...(a.cena.origem ? { origem: a.cena.origem } : {}), ...(e.area ? { forma: e.area.forma, m: e.area.m } : {}) },
  };
  return {
    id: a.id,
    estado,
    ...(a.estado === 'aguardando_mestre' ? { aguardando: 'mestre' as const } : aguardaJogador && estado === 'pendente' ? { aguardando: 'jogador' as const } : {}),
    atacante: a.pedido.nome,
    alvo: '',
    arma: a.magiaNome,
    tipos,
    d20: 0,
    bonus: 0,
    total: 0,
    acertou: resolvida ? true : null,
    critico: false,
    dano: somado.length && a.estado !== 'recusado' ? rolado : null,
    detalhe: somado.length ? somado.map((p) => p.dados).join(' + ').slice(0, 200) : '',
    ...(a.oculto ? { oculto: true } : {}),
    magia,
  };
}

export const mensagemDaMagia = (a: AcaoMagia): Mensagem => ({ id: `acao-${a.id}`, quando: a.quando, autor: a.pedido.nome, tipo: 'acao', acao: cartaoDaMagia(a) });
const cartao = (a: AcaoMagia): Efeito => ({ tipo: 'cartao', mensagem: mensagemDaMagia(a) });
const cartaoResolvido = (a: AcaoMagia): Efeito => {
  const mensagem = mensagemDaMagia(a);
  return { tipo: 'cartao', mensagem: mensagem.tipo === 'acao' ? { ...mensagem, acao: { ...mensagem.acao, animar: true } } : mensagem };
};

/** Ações de magia lidas do disco (o que não tiver a forma mínima é descartado). */
export function magiasSalvas(v: unknown): AcaoMagia[] {
  if (!Array.isArray(v)) return [];
  return v.filter((a) => obj(a) && typeof a.id === 'string' && typeof a.estado === 'string' && !!pedidoMagiaDeJson(a.pedido) && Array.isArray(a.alvos) && obj(a.efeito) && obj(a.conjurador)) as unknown as AcaoMagia[];
}
