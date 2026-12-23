// Lançar uma magia da ficha (TS puro): o que dá para lançar, o custo com as travas de PM, o jeito de mirar e quem a área
// pega. A mesma conta vale para a prévia do jogador e para a decisão no app do mestre.
import { calcular } from '../calculos';
import type { Catalogo, Derivados, Ficha } from '../tipos';
import { atingidos, encaixarOrigem, type Molde, type Ocupante, type Ponto } from './area';
import { conjuracao, custoPm, type Conjuracao } from './conjurador';
import { circuloExigido, preparar, type Escolhas, type Preparo } from './preparar';
import type { Area, Efeito, MagiaComCombate } from './tipos';

export const magiaDoCatalogo = (cat: Pick<Catalogo, 'magias'>, id: string) => cat.magias[id] as MagiaComCombate | undefined;

/** As do livro vão para a mesa (as manuais o mestre resolve à mão). As criadas em casa seguem só com o texto. */
export const podeLancar = (m: MagiaComCombate | undefined): m is MagiaComCombate => !!m?.combate;

export interface Lancamento {
  magia: MagiaComCombate;
  preparo: Preparo;
  conj: Conjuracao;
  /** PM que sai da ficha, com reduções e condições */
  custo: number;
  /** atuais + temporários */
  pm: number;
  /** Força de quem lança (Soco de Arsenal) */
  forca: number;
  /** "Seguir o livro à risca" da ficha */
  livro: boolean;
  /** impedem lançar */
  bloqueios: string[];
  /** avisam sem travar */
  avisos: string[];
}

/** `reservado`: PM de magias já confirmadas que a ficha ainda não descontou. */
export function prepararLancamento(f: Ficha, cat: Catalogo, id: string, escolhas: Escolhas = {}, reservado = 0, d: Derivados = calcular(f, cat)): Lancamento | null {
  const magia = magiaDoCatalogo(cat, id);
  if (!magia?.combate) return null;
  const conj = conjuracao(f, d, cat, magia);
  const preparo = preparar(magia, escolhas, conj.circuloMax);
  const { total, dentroDoLimite } = custoPm(preparo.pm, magia.pm, conj);
  const livro = f.livroARisca !== false;
  const pm = Math.max(0, (f.pmAtual ?? d.pmMax.total) + (f.pmTemp ?? 0) - reservado);
  const bloqueios: string[] = [];
  const avisos = [...preparo.avisos];
  if (!d.magias.some((x) => x.id === id)) bloqueios.push('A ficha não tem esta magia.');
  const regra = (texto: string) => (livro ? bloqueios : avisos).push(texto);
  // truque com outros aprimoramentos zeraria o custo deles: trava mesmo com a regra desligada
  for (const e of preparo.erros) e.startsWith('Um truque') ? bloqueios.push(e) : regra(e);
  if (total > pm) regra(`PM insuficiente: custa ${total}, há ${pm}.`);
  if (!dentroDoLimite) regra(`Acima do limite de ${conj.limitePm} PM por uso (custa ${total}).`);
  return { magia, preparo, conj, custo: total, pm, forca: d.atributos.for.total, livro, bloqueios, avisos };
}

/** O aprimoramento pode ser marcado? (os que pedem um círculo que a ficha não tem ficam desligados) */
export const circuloBloqueia = (m: MagiaComCombate, i: number, circuloMax: number) => circuloExigido(m, i) > circuloMax;

// ---------- mira ----------
/** `nenhum`: nada a escolher (o mestre resolve); `voce`: só quem lança; `alvos`: clica nas criaturas; `area`: posiciona. */
export type ModoMira = 'nenhum' | 'voce' | 'alvos' | 'area';
export const modoDaMira = (e: Efeito): ModoMira => (e.area ? 'area' : e.alvos.tipo === 'voce' ? 'voce' : e.alvos.tipo === 'criaturas' ? 'alvos' : 'nenhum');

/** cone e linha saem de quem lança: o mouse dá a direção */
export const ehDirecional = (a: Area) => a.forma === 'cone' || a.forma === 'linha';
/** a área começa em quem lança: precisa do token dele no mapa */
export const precisaDeToken = (e: Efeito) => !!e.area && (ehDirecional(e.area) || e.alcance === 'pessoal');
/** nada a apontar: a área fica centrada em quem lança */
export const areaFixa = (e: Efeito) => !!e.area && !ehDirecional(e.area) && e.alcance === 'pessoal';
/** dentro da área, quem lança escolhe quem é atingido */
export const escolheNaArea = (e: Efeito) => !!e.area && (e.alvos.tipo === 'criaturas' || e.alvos.quem === 'escolhidos');
/** quantos alvos (ou setas) dá para marcar; Infinity = os que quiser */
export const maximoDeAlvos = (e: Efeito) => e.projeteis ?? (e.alvos.n || Infinity);
/** magia de projéteis: o mesmo alvo pode ser marcado várias vezes */
export const repeteAlvo = (e: Efeito) => (e.projeteis ?? 0) > 1;

/** Um token na grade, em quadrados. `aliado`: do mesmo lado de quem lança. */
export interface TokenMagia extends Ocupante {
  aliado: boolean;
}

/** `ponto` (quadrados): o centro da área, ou para onde apontam o cone e a linha. */
export function moldeDe(e: Efeito, ponto: Ponto | null, conjurador: Ocupante | undefined, metrosPorCelula: number): Molde | null {
  const area = e.area;
  if (!area) return null;
  const base = { area, alcance: e.alcance, inclui_voce: e.inclui_voce, metrosPorCelula, conjurador };
  if (precisaDeToken(e)) {
    if (!conjurador) return null;
    const origem = { x: conjurador.x, y: conjurador.y };
    if (!ehDirecional(area)) return { ...base, origem };
    return ponto ? { ...base, origem, alvo: ponto } : null;
  }
  return ponto ? { ...base, origem: encaixarOrigem(ponto, area, metrosPorCelula) } : null;
}

const doLado = (quem: Efeito['alvos']['quem'], t: TokenMagia) => (quem === 'aliados' ? t.aliado : quem === 'inimigos' ? !t.aliado : true);

/** Quem a área pega (já filtrado por aliados/inimigos). */
export function naArea(e: Efeito, molde: Molde, tokens: readonly TokenMagia[]): string[] {
  const dentro = new Set(atingidos(molde, tokens));
  return tokens.filter((t) => dentro.has(t.id) && doLado(e.alvos.quem, t)).map((t) => t.id);
}

/** Efeito menor em volta de um alvo (Crânio Voador, Lança Ígnea): quem mais é pego, sem o próprio alvo. */
export function emVolta(e: Efeito, alvoId: string, tokens: readonly TokenMagia[], metrosPorCelula: number): string[] {
  const s = e.secundario;
  const alvo = tokens.find((t) => t.id === alvoId);
  if (!s || !alvo) return [];
  const dentro = new Set(atingidos({ area: s.area, alcance: undefined, origem: { x: alvo.x, y: alvo.y }, metrosPorCelula }, tokens));
  // encostado de lado num alvo Grande ou maior fica a mais de 1,5 m do centro dele, mas é adjacente
  const lado = (t: TokenMagia) => metrosPorCelula <= 1.5 && encostado(alvo, t) === 'lado';
  return tokens.filter((t) => t.id !== alvoId && (dentro.has(t.id) || lado(t)) && (s.quem === 'todos' || !t.aliado)).map((t) => t.id);
}

/** Como dois tokens se encostam na grade: de lado, só pela quina, ou não. */
function encostado(a: TokenMagia, b: TokenMagia): 'lado' | 'quina' | null {
  const soma = (a.lado + b.lado) / 2;
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  const folga = 0.25;
  if (dx > soma + folga || dy > soma + folga) return null;
  return dx > soma - folga && dy > soma - folga ? 'quina' : 'lado';
}

/**
 * Quem encosta no alvo só pela quina e ficou fora do efeito em volta: o livro conta a diagonal como 3 m, então o
 * mestre decide (aparece na lista dele, desmarcado).
 */
export function naDiagonal(e: Efeito, alvoId: string, tokens: readonly TokenMagia[], metrosPorCelula: number): string[] {
  const s = e.secundario;
  const alvo = tokens.find((t) => t.id === alvoId);
  if (!s || !alvo || metrosPorCelula > 1.5) return [];
  const pegos = new Set(emVolta(e, alvoId, tokens, metrosPorCelula));
  return tokens.filter((t) => t.id !== alvoId && !pegos.has(t.id) && encostado(alvo, t) === 'quina' && (s.quem === 'todos' || !t.aliado)).map((t) => t.id);
}

const NOME_FORMA: Record<Area['forma'], string> = { esfera: 'esfera', cone: 'cone', linha: 'linha', cubo: 'cubo', quadrado: 'quadrado', cilindro: 'cilindro', nuvem: 'nuvem' };
const metros = (n: number) => `${String(n).replace('.', ',')} m`;
export const rotuloArea = (a: Area) => `${NOME_FORMA[a.forma]} de ${metros(a.m)}${a.forma === 'esfera' || a.forma === 'cilindro' || a.forma === 'nuvem' ? ' de raio' : ''}`;

export const NOME_RESISTENCIA = { fortitude: 'Fortitude', reflexos: 'Reflexos', vontade: 'Vontade' } as const;
const EFEITO_RESISTENCIA = { anula: 'anula', metade: 'reduz à metade', parcial: 'parcial', desacredita: 'desacredita' } as const;
export const rotuloResistencia = (e: Efeito) => (e.resistencia ? `${NOME_RESISTENCIA[e.resistencia.pericia]} ${EFEITO_RESISTENCIA[e.resistencia.efeito]}` : '');
