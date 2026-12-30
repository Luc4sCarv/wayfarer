// "Usar" de item (F2e): poção, pergaminho, magia de acessório, Bálsamo Restaurador e Essência de Mana viram um
// lançamento como o das magias (ficha e mesa), e o item é gasto. Livro Básico, linhas 38722-38741 e 71678-71832.
// TypeScript puro.
import { rolar, type Rng } from '../dados';
import { calcular } from './calculos';
import { naForma } from './formaSelvagem';
import { conjuracao, custoPm } from './magias/conjurador';
import { rolarDano, rolarValor } from './magias/resolver';
import type { EfeitoMagiaJogador } from './magiaFicha';
import { magiaDoCatalogo, type Lancamento } from './magias/lancamento';
import { preparar, type Escolhas } from './magias/preparar';
import type { MagiaComCombate } from './magias/tipos';
import type { ItemGasto } from './danoFicha';
import { pecasDaFicha } from './emUso';
import { encantosDaPeca, especificoDe, magicosNaConta, encantosDoItem, usaComoAcessorio } from './magicos';
import { requerOk, type CtxMotor } from './motorEfeitos';
import type { Catalogo, Derivados, Ficha } from './tipos';

export type TipoUso = 'pocao' | 'pergaminho' | 'acessorio' | 'alquimico';

export interface UsoDeItem {
  /** id da linha em `f.itens` ('pergaminho' é o pergaminho de uma magia) */
  item: string;
  indice: number;
  tipo: TipoUso;
  magia: string;
  nome: string;
  quantidade: number;
  /** some ao usar */
  gasta: boolean;
}

export const PERGAMINHO = 'pergaminho';

/**
 * Alquímico que só cura ou dá PM (efeito `usar`: Bálsamo, Essência de Mana): vira uma "magia" própria para passar pelo
 * mesmo caminho.
 */
const alquimico_ = (cat: Catalogo, id: string) => cat.itens[id]?.efeitos?.find((e) => e.tipo === 'usar') as { cura?: string; pm?: string } | undefined;

/** O que os itens da ficha dão para usar agora. */
export function usosDeItem(f: Ficha, cat: Catalogo): UsoDeItem[] {
  if (f.itensNaConta !== true) return [];
  const saida: UsoDeItem[] = [];
  const magicos = magicosNaConta(f);
  const pecas = pecasDaFicha(f, cat);
  const emUso = new Set(pecas.filter((p) => p.tipo === 'magico' && p.vale).map((p) => p.indice));
  // magia de item específico ou de encanto na peça em uso (Maça do terror, armadura Fantasmagórica)
  if (magicos) {
    for (const p of pecas) {
      if (!p.vale || p.tipo === 'magico') continue;
      const fontes = p.tipo === 'item' ? encantosDoItem(cat, cat.itens[p.id], p.mods, f.livroARisca !== false) : [especificoDe(cat, p.id, p.mods)?.id, ...encantosDaPeca(cat, p.tipo, p.id, p.mods, f.livroARisca !== false)];
      for (const id of fontes) {
        for (const e of cat.itensMagicos[id ?? '']?.efeitos ?? []) {
          if (e.tipo === 'magia' && typeof e.magia === 'string') saida.push({ item: id!, indice: -1, quantidade: 1, tipo: 'acessorio', magia: e.magia, nome: p.nome, gasta: false });
        }
      }
    }
  }
  (Array.isArray(f.itens) ? f.itens : []).forEach((it, indice) => {
    if (!it || !(it.quantidade > 0)) return;
    const base = { item: it.id, indice, quantidade: it.quantidade };
    if (!it.magico) {
      if (alquimico_(cat, it.id)) saida.push({ ...base, tipo: 'alquimico', magia: it.id, nome: cat.itens[it.id].nome, gasta: true });
      return;
    }
    if (!magicos) return;
    if (it.id === PERGAMINHO) {
      const m = it.magia ? magiaDoCatalogo(cat, it.magia) : undefined;
      if (m) saida.push({ ...base, tipo: 'pergaminho', magia: m.id, nome: `Pergaminho de ${m.nome}`, gasta: true });
      return;
    }
    const item = cat.itensMagicos[it.id];
    if (item?.categoria === 'pocao' && item.magia) {
      saida.push({ ...base, tipo: 'pocao', magia: item.magia, nome: item.nome, gasta: true });
      return;
    }
    // o acessório precisa estar em uso (o que não se veste basta estar com você)
    if (!item || !usaComoAcessorio(cat, item) || !emUso.has(indice)) return;
    for (const e of item.efeitos ?? []) {
      if (e.tipo !== 'magia' || typeof e.magia !== 'string') continue;
      saida.push({ ...base, tipo: 'acessorio', magia: e.magia, nome: item.nome, gasta: false });
    }
  });
  return saida;
}

export interface LancamentoDeItem extends Lancamento {
  uso: UsoDeItem;
  /** pergaminho de magia que não conhece: teste de Misticismo antes (CD 20 + PM) */
  teste?: { bonus: number; cd: number };
  /** Essência de Mana: os PM que se recuperam */
  recuperaPm?: string;
  /** poção, acessório de efeito fixo ou pergaminho de magia que não conhece: não há aprimoramento a escolher */
  fixo: boolean;
}

/** A magia sintética de um alquímico. */
function magiaDoAlquimico(cat: Catalogo, id: string): MagiaComCombate {
  const a = alquimico_(cat, id)!;
  return {
    id, nome: cat.itens[id].nome, circulo: 1, tradicao: 'universal', escola: '', execucao: a.cura ? 'completa' : 'padrão', alcance: 'pessoal', alvo: 'você', duracao: 'instantânea', pm: 0, descricao: cat.itens[id].descricao,
    combate: { automacao: 'auto', alvos: { tipo: 'voce' }, ...(a.cura ? { cura: { dados: a.cura } } : {}), aprimoramentos: [] },
    aprimoramentos: [],
  } as unknown as MagiaComCombate;
}

/** O lançamento que um item faz. null = a ficha não tem o item (ou a magia não vai para a mesa). */
export function prepararUsoDeItem(f: Ficha, cat: Catalogo, item: string, magiaId: string, escolhas: Escolhas = {}, reservado = 0, d: Derivados = calcular(f, cat)): LancamentoDeItem | null {
  const uso = usosDeItem(f, cat).find((x) => x.item === item && x.magia === magiaId);
  if (!uso) return null;
  const livro = f.livroARisca !== false;
  const alquimico = uso.tipo === 'alquimico';
  const magia = alquimico ? magiaDoAlquimico(cat, uso.item) : magiaDoCatalogo(cat, magiaId);
  if (!magia?.combate) return null;
  const conj = conjuracao(f, d, cat, magia);
  const bloqueios: string[] = [];
  const avisos: string[] = [];
  const regra = (t: string) => (livro ? bloqueios : avisos).push(t);
  if (livro && naForma(f)) regra('Na Forma Selvagem você não empunha itens.');
  const conhece = d.magias.some((x) => x.id === magiaId);
  const efeitoDoItem = uso.tipo === 'acessorio' ? cat.itensMagicos[uso.item].efeitos?.find((e) => e.tipo === 'magia' && e.magia === magiaId) : undefined;
  const item_ = uso.tipo === 'pocao' ? cat.itensMagicos[uso.item] : undefined;
  // o que vem pago no item: a poção e o Chapéu do disfarce não deixam escolher
  const fixos = (item_?.aprimoramentos ?? (efeitoDoItem?.aprimoramentos as Record<string, number> | undefined)) as Record<string, number> | undefined;
  const semOutros = uso.tipo === 'pocao' || !!efeitoDoItem?.sem_outros || (uso.tipo === 'pergaminho' && !conhece);
  const pagos: Escolhas = semOutros ? {} : escolhas;
  const todos: Escolhas = { ...pagos };
  for (const [i, n] of Object.entries(fixos ?? {})) todos[+i] = (todos[+i] ?? 0) + n;
  // o círculo de quem usa não limita o que já vem no item
  const circulo = semOutros ? 5 : Math.max(conj.circuloMax, magia.circulo);
  const preparo = preparar(magia, todos, circulo);
  if (!alquimico) for (const e of preparo.erros) regra(e);
  avisos.push(...preparo.avisos);

  let custo = 0;
  let teste: LancamentoDeItem['teste'];
  if (uso.tipo === 'pocao' || alquimico) {
    // poção: a CD sai da Int, Sab ou Car de quem usa
    const atr = Math.max(d.atributos.int.total, d.atributos.sab.total, d.atributos.car.total);
    conj.cd = 10 + Math.floor(d.nivel / 2) + atr;
    conj.bonusDano = 0;
    conj.notas = alquimico ? [] : [`${uso.nome}: CD ${conj.cd}`];
  } else {
    // pergaminho: paga só os aprimoramentos; acessório gratuito também. Os outros pagam a magia (−1 se já conhece)
    const gratis = uso.tipo === 'pergaminho' || !!efeitoDoItem?.gratis;
    const aprim = preparar(magia, pagos, circulo).pm - magia.pm;
    const pm = gratis ? Math.max(0, aprim) : preparo.pm - (fixos ? preparar(magia, fixos as unknown as Escolhas, 5).pm - magia.pm : 0);
    const desconto = efeitoDoItem?.menos_se_sabe && conhece ? 1 : 0;
    custo = pm > 0 ? custoPm(Math.max(1, pm - desconto), gratis ? pm : magia.pm, conj).total : 0;
    if (pm > 0 && !custoPm(Math.max(1, pm - desconto), gratis ? pm : magia.pm, conj).dentroDoLimite) regra(`Acima do limite de ${conj.limitePm} PM por uso (custa ${custo}).`);
    const cdDe = efeitoDoItem?.cd as string | string[] | undefined;
    if (cdDe) conj.cd = 10 + Math.floor(d.nivel / 2) + Math.max(...[cdDe].flat().map((a) => d.atributos[a as 'int'].total));
    if (uso.tipo === 'acessorio') {
      const ctx = { nivel: d.nivel, classes: [], treinado: (id: string) => !!d.pericias.find((p) => p.id === id)?.treinada } as unknown as CtxMotor;
      if (efeitoDoItem?.requer && !requerOk(efeitoDoItem.requer, ctx)) regra(`${uso.nome}: pede treino em Atuação.`);
    }
    if (uso.tipo === 'pergaminho' && !conhece) {
      const mist = d.pericias.find((p) => p.id === 'misticismo');
      if (!mist?.utilizavel) regra('Você não conhece esta magia nem é treinado em Misticismo.');
      teste = { bonus: mist?.calculo.total ?? 0, cd: 20 + magia.pm };
      if (Object.keys(escolhas).length) regra('Sem conhecer a magia, o pergaminho não aceita aprimoramentos.');
    }
  }
  const pm = Math.max(0, (f.pmAtual ?? d.pmMax.total) + (f.pmTemp ?? 0) - reservado);
  if (custo > pm) regra(`PM insuficiente: custa ${custo}, há ${pm}.`);
  // o que se bebe afeta quem bebe; o óleo vai num objeto e a granada num ponto, como na magia
  if (item_?.forma === 'pocao') preparo.efeito = { ...preparo.efeito, alvos: { tipo: 'voce' }, area: undefined };
  const recuperaPm = alquimico ? alquimico_(cat, uso.item)!.pm : undefined;
  return {
    magia, preparo: { ...preparo, pm: custo }, conj, custo, pm, forca: d.atributos.for.total, livro, bloqueios, avisos,
    esotericos: [], catalisadores: [], esoterico: '', catalisador: '', uso, fixo: semOutros,
    ...(teste ? { teste } : {}), ...(recuperaPm ? { recuperaPm } : {}),
  };
}

/** O teste do pergaminho: falhando, nada acontece e o pergaminho continua. */
export function testarPergaminho(t: { bonus: number; cd: number }, rng: Rng = Math.random): { d20: number; total: number; passou: boolean } {
  const r = rolar('1d20', rng);
  const d20 = r.ok ? r.valor.total : 1;
  return { d20, total: d20 + t.bonus, passou: d20 + t.bonus >= t.cd };
}

/** O que se gasta ao lançar: a poção, o pergaminho ou o alquímico usado, ou o catalisador da magia. */
export function gastoDoLancamento(l: Lancamento | LancamentoDeItem): ItemGasto | undefined {
  const uso = (l as Partial<LancamentoDeItem>).uso;
  if (uso?.gasta) return { item: uso.item, ...(uso.tipo !== 'alquimico' ? { magico: true } : {}), ...(uso.tipo === 'pergaminho' ? { magia: uso.magia } : {}) };
  return l.catalisador ? { item: l.catalisador } : undefined;
}

export interface UsoNaFicha {
  /** o teste do pergaminho falhou: nada se gasta */
  falhou: boolean;
  /** o que muda na minha ficha (PV, PV temporários, PM, item) */
  efeito: EfeitoMagiaJogador | null;
  /** o que rolou, para a tela */
  linhas: string[];
}

/**
 * Usar fora da mesa: rola, e diz o que muda em quem usa. O que vai em outra pessoa aparece só como texto.
 * `emMim`: a cura e os PV temporários vão em quem usa (o que se bebe sempre vai).
 */
export function usarNaFicha(l: Lancamento | LancamentoDeItem, emMim: boolean, rng: Rng = Math.random): UsoNaFicha {
  const linhas: string[] = [];
  const doItem = l as Partial<LancamentoDeItem>;
  if (doItem.teste) {
    const t = testarPergaminho(doItem.teste, rng);
    linhas.push(`Misticismo: d20 ${t.d20}, total ${t.total} contra CD ${doItem.teste.cd}: ${t.passou ? 'passou' : 'falhou, e o pergaminho continua'}.`);
    if (!t.passou) return { falhou: true, efeito: null, linhas };
  }
  const e = l.preparo.efeito;
  const eu = emMim || e.alvos?.tipo === 'voce';
  const cura = e.cura ? rolarValor(e.cura.dados, rng) : 0;
  const pvTemp = e.pv_temp ? rolarValor(e.pv_temp, rng) : 0;
  const pm = doItem.recuperaPm ? rolarValor(doItem.recuperaPm, rng) : 0;
  const dedo = l.recupera ? rolarValor(l.recupera.dado, rng) : 0;
  const recupera = pm + (l.recupera && dedo === l.recupera.em ? l.recupera.pm : 0);
  const onde = eu ? 'em você' : 'em quem receber';
  if (cura) linhas.push(`Cura ${cura} PV (${e.cura!.dados}) ${onde}.`);
  if (pvTemp) linhas.push(`${pvTemp} PV temporários ${onde}.`);
  if (e.dano?.length) {
    const partes = rolarDano(e.dano, rng, { bonus: l.conj.bonusDano, forca: l.forca });
    linhas.push(`Dano ${partes.map((x) => `${x.valor} de ${x.tipo} (${x.dados})`).join(' + ')}${e.resistencia ? `; ${e.resistencia.pericia} CD ${l.conj.cd}` : ''}.`);
  } else if (e.resistencia) linhas.push(`Teste de ${e.resistencia.pericia} CD ${l.conj.cd}.`);
  if (pm) linhas.push(`Recupera ${pm} PM.`);
  if (dedo && l.recupera) linhas.push(`${l.recupera.fonte}: d4 = ${dedo}${dedo === l.recupera.em ? `, recupera ${l.recupera.pm} PM` : ''}.`);
  const gasta = gastoDoLancamento(l);
  return {
    falhou: false, linhas,
    efeito: {
      nome: (doItem.uso?.nome ?? l.magia.nome).slice(0, 80), golpes: [], pm: l.custo,
      ...(eu && cura ? { cura } : {}), ...(eu && pvTemp ? { pvTemp } : {}), ...(recupera ? { recupera } : {}), ...(gasta ? { gasta } : {}),
      ...(doItem.uso?.tipo === 'alquimico' ? { naoMagica: true } : {}),
    },
  };
}

/** Gasta uma unidade do item (quando ele se gasta). */
export function gastarItem(f: Ficha, uso: Pick<UsoDeItem, 'indice' | 'gasta'>): void {
  const linha = f.itens[uso.indice];
  if (uso.gasta && linha && linha.quantidade > 0) linha.quantidade--;
}
