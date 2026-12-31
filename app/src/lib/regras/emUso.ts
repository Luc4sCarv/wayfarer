// O que está em uso na ficha: mãos, armadura, escudo e itens vestidos. TypeScript puro.
// Livro Básico: uma coisa em cada mão (linhas 35119-35126); no máximo quatro itens vestidos (35127-35141).
// A ficha pode chegar pela rede: tudo que se lê dela aqui é conferido.
import { habilidadesDaRaca } from './poderesConta';
import { rolar, type Rng, type Rolagem } from '../dados';
import { semAcento } from './formato';
import { naForma, temMagiaNatural } from './formaSelvagem';
import { especificoDe, magicosNaConta, usaComoAcessorio } from './magicos';
import { gastoPm } from './pontos';
import { calarAviso } from './usosAtaque';
import type { Interruptor } from './itensConta';
import type { Arma, Catalogo, Ficha, Item, ItemDaFicha } from './tipos';

export const MAOS = 2;
export const LIMITE_VESTIDOS = 4;

export type Modo = 'mao' | 'duas' | 'vestido';

export interface Peca {
  chave: string;
  /** 'magico': acessório mágico (linha de `f.itens` com `magico`) */
  tipo: 'arma' | 'armadura' | 'escudo' | 'item' | 'magico';
  id: string;
  nome: string;
  /** posição em `f.armas` ou `f.itens` */
  indice: number;
  /** o que a peça é, para o `somente` das melhorias */
  categorias: string[];
  mods: string[];
  maos: 0 | 1 | 2;
  vestida: boolean;
  /** empunhada ou vestida (ou, sem `uso`, apenas carregada) */
  emUso: boolean;
  /** precisa ser empunhada ou vestida para dar o que dá */
  equipavel: boolean;
  /** em uso e dentro dos limites de mãos e de vestidos */
  vale: boolean;
  motivo?: string;
  /** empunhado que sumiu na Forma Selvagem: volta sozinho quando ela acaba */
  recolhida?: boolean;
  modos: Modo[];
  quantidade: number;
}

const lista = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const textos = (v: unknown): string[] => lista<unknown>(v).filter((x): x is string => typeof x === 'string').slice(0, 20);

/** Modos em que uma arma pode ser segurada. */
export function modosDaArma(a: Arma): Modo[] {
  // lança montada: "se você estiver montado, pode usá-la com apenas uma mão" (36533-36535)
  if (a.empunhadura === 'duas_maos') return a.id === 'lanca-montada' ? ['duas', 'mao'] : ['duas'];
  const duas = a.efeitos?.some((e) => e.tipo === 'adaptavel' || e.tipo === 'duas_maos_marcial');
  return duas ? ['mao', 'duas'] : ['mao'];
}

export function modosDoItem(i: Item): Modo[] {
  switch (i.uso) {
    case 'vestido':
      return ['vestido'];
    case 'empunhado':
      return ['mao'];
    case 'duas_maos':
      return ['duas'];
    case 'vestido_ou_empunhado':
      return ['vestido', 'mao'];
    default:
      return [];
  }
}

const MAOS_DO_MODO: Record<Modo, 0 | 1 | 2> = { mao: 1, duas: 2, vestido: 0 };

/**
 * Quantos itens vestidos cabem e se a armadura ocupa um deles. Só em ficha que aceitou a F2b: Costas Largas dá +1
 * (linha 33234) e a armadura do golem faz parte do chassi, fora da conta (15907-15912).
 */
export function regrasDeVestir(f: Ficha, cat: Catalogo): { limite: number; armaduraConta: boolean } {
  if (f.poderesNaConta !== true) return { limite: LIMITE_VESTIDOS, armaduraConta: true };
  const meus = [...lista<string>(f.poderesGerais), ...lista<string>(f.racaPoderes), ...lista<{ id: string }>(f.poderesClasse).map((p) => p?.id), ...Object.values(f.origemEscolhas ?? {})];
  // poderes que outra habilidade deu a escolher (Ambição Herdada, Talentos do Bando)
  const escolhidos = Object.values(f.escolhasPoder ?? {}).flat();
  const extra = (meus.includes('costas-largas') || escolhidos.includes('costas-largas') ? 1 : 0) + (f.racaId === 'kobold' && escolhidos.includes('organizadinhos') ? 1 : 0);
  const golem = habilidadesDaRaca(f, cat).some((h) => h.efeitos.some((e) => e.tipo === 'armadura_nao_veste'));
  return { limite: LIMITE_VESTIDOS + extra, armaduraConta: !golem };
}

/** Todas as peças da ficha, com o que está em uso e se conta. Com `livro` falso não há limite de mãos nem de vestidos. */
export function pecasDaFicha(f: Ficha, cat: Catalogo, livro = f.livroARisca !== false): Peca[] {
  const saida: Peca[] = [];
  const nova = (p: Omit<Peca, 'vale' | 'motivo'>) => saida.push({ ...p, vale: p.emUso });
  const magicos = magicosNaConta(f);
  /** o item específico tem nome próprio ("Baluarte anão" no lugar de "Armadura completa") */
  const chamado = (base: string, mods: string[], nome: string) => (magicos ? especificoDe(cat, base, mods)?.nome ?? nome : nome);

  const armadura = f.armadura ? cat.armaduras[f.armadura.id] : undefined;
  if (f.armadura && armadura && armadura.tipo !== 'escudo') {
    const emUso = f.armadura.guardado !== true;
    nova({ chave: `armadura:${armadura.id}`, tipo: 'armadura', id: armadura.id, nome: chamado(armadura.id, textos(f.armadura.mods), armadura.nome), indice: 0, categorias: [`armadura_${armadura.tipo}`], mods: textos(f.armadura.mods), maos: 0, vestida: emUso, emUso, equipavel: true, modos: ['vestido'], quantidade: 1 });
  }
  const escudo = f.escudo ? cat.armaduras[f.escudo.id] : undefined;
  if (f.escudo && escudo?.tipo === 'escudo') {
    const emUso = f.escudo.guardado !== true;
    // Animado, ligado: o escudo flutua e a mão fica livre
    const flutua = magicos && lista<string>(f.efeitosLigados).some((c) => typeof c === 'string' && c.startsWith(`escudo:${escudo.id}|animado`));
    nova({ chave: `escudo:${escudo.id}`, tipo: 'escudo', id: escudo.id, nome: chamado(escudo.id, textos(f.escudo.mods), escudo.nome), indice: 0, categorias: ['escudo'], mods: textos(f.escudo.mods), maos: emUso && !flutua ? 1 : 0, vestida: false, emUso, equipavel: true, modos: ['mao'], quantidade: 1 });
  }
  const vistas = new Map<string, number>();
  lista<Ficha['armas'][number]>(f.armas).forEach((e, indice) => {
    const a = cat.armas[e?.id];
    if (!a) return;
    const n = vistas.get(a.id) ?? 0;
    vistas.set(a.id, n + 1);
    const modos = modosDaArma(a);
    const emUso = e.empunhada === 1 || e.empunhada === 2;
    const maos = emUso ? (modos.includes(e.empunhada === 2 ? 'duas' : 'mao') ? (e.empunhada as 1 | 2) : MAOS_DO_MODO[modos[0]]) : 0;
    // cajado mágico também é esotérico (conta na Forma Selvagem com Magia Natural)
    const esoterico = magicos && !!especificoDe(cat, a.id, textos(e.mods))?.esoterico;
    nova({ chave: `arma:${a.id}#${n}`, tipo: 'arma', id: a.id, nome: chamado(a.id, textos(e.mods), a.nome), indice, categorias: esoterico ? ['arma', 'esoterico'] : ['arma'], mods: textos(e.mods), maos, vestida: false, emUso, equipavel: true, modos, quantidade: 1 });
  });
  lista<ItemDaFicha>(f.itens).forEach((it, indice) => {
    if (it?.magico) {
      const m = magicos ? cat.itensMagicos[it.id] : undefined;
      if (!m || !usaComoAcessorio(cat, m) || m.uso === 'consumivel') return;
      // o esotérico específico se empunha como o item de que é feito
      const esoterico = m.categoria === 'esoterico_especifico';
      const modos = modosDoItem({ uso: m.uso ?? (m.base ? cat.itens[m.base]?.uso : undefined) ?? (esoterico ? 'empunhado' : undefined) } as Item);
      const quantidade = Number.isFinite(it.quantidade) ? it.quantidade : 0;
      const uso = it.uso && modos.includes(it.uso) ? it.uso : undefined;
      const emUso = quantidade > 0 && (modos.length ? !!uso : true);
      nova({ chave: `magico:${m.id}`, tipo: 'magico', id: m.id, nome: m.nome, indice, categorias: esoterico ? ['esoterico', 'acessorio'] : ['acessorio'], mods: [], maos: emUso && uso ? MAOS_DO_MODO[uso] : 0, vestida: emUso && uso === 'vestido', emUso, equipavel: modos.length > 0, modos, quantidade });
      return;
    }
    const i = it ? cat.itens[it.id] : undefined;
    if (!i) return;
    // ferramenta ou roupa sem jeito de usar próprio: a melhoria que soma número só vale com ela em uso
    // (o desconto de espaço e o Aprimorado, que serve à própria perícia da ferramenta, valem na mochila)
    const pedeUso = textos(it.mods).some((m) => cat.melhorias[m]?.efeitos?.some((e) => e.tipo !== 'espacos' && e.tipo !== 'aprimora'));
    const proprios = modosDoItem(i);
    const modos: Modo[] = proprios.length || !pedeUso ? proprios : i.categoria === 'ferramenta' ? ['mao'] : i.categoria === 'vestuario' ? ['vestido'] : [];
    const quantidade = Number.isFinite(it.quantidade) ? it.quantidade : 0;
    const uso = it.uso && modos.includes(it.uso) ? it.uso : undefined;
    const equipavel = modos.length > 0;
    const emUso = quantidade > 0 && (equipavel ? !!uso : true);
    nova({
      chave: `item:${i.id}`, tipo: 'item', id: i.id, nome: i.nome, indice,
      // a manopla recebe melhorias de arma: elas valem no ataque desarmado
      categorias: i.id === 'manopla' ? [i.categoria, 'arma'] : [i.categoria],
      mods: textos(it.mods), maos: emUso && uso ? MAOS_DO_MODO[uso] : 0, vestida: emUso && uso === 'vestido', emUso, equipavel, modos, quantidade,
    });
  });

  if (!livro) return saida;
  // a ordem decide quem fica de fora quando os dados passam do limite: escudo, armas e itens; armadura antes dos vestidos
  let maos = 0;
  let vestidos = 0;
  const vestir = regrasDeVestir(f, cat);
  const forma = naForma(f);
  // com Magia Natural o esotérico continua na mão (e vale) na forma
  const fica = (p: Peca) => temMagiaNatural(f) && p.categorias.includes('esoterico');
  for (const p of saida) {
    if (!p.emUso) continue;
    if (forma && p.maos && !fica(p)) {
      p.vale = false;
      p.recolhida = true;
      p.motivo = 'recolhido na Forma Selvagem';
      continue;
    }
    if (p.maos) {
      if (maos + p.maos > MAOS) {
        p.vale = false;
        p.motivo = 'sem mão livre';
      } else maos += p.maos;
    }
    if (p.vestida && (p.tipo !== 'armadura' || vestir.armaduraConta)) {
      if (vestidos >= vestir.limite) {
        p.vale = false;
        p.motivo = `${vestir.limite === LIMITE_VESTIDOS ? 'quinto item vestido' : 'item vestido a mais'} (o limite é ${vestir.limite})`;
      } else vestidos++;
    }
  }
  return saida;
}

/** O que está ocupando as mãos e os lugares de vestir. */
export function resumoUso(pecas: readonly Peca[]): { maos: number; vestidos: number; nasMaos: Peca[]; vestidas: Peca[] } {
  const nasMaos = pecas.filter((p) => p.emUso && p.maos);
  const vestidas = pecas.filter((p) => p.emUso && p.vestida);
  return { maos: nasMaos.reduce((s, p) => s + p.maos, 0), vestidos: vestidas.length, nasMaos, vestidas };
}

const nomes = (l: readonly Peca[]) => l.map((p) => p.nome).join(' e ');

/** Por que a peça não pode entrar neste modo ('' = pode). */
export function motivoRecusa(f: Ficha, cat: Catalogo, chave: string, modo: Modo): string {
  const pecas = pecasDaFicha(f, cat);
  const p = pecas.find((x) => x.chave === chave);
  if (!p || !p.modos.includes(modo)) return 'Este item não é usado assim.';
  if ((p.tipo === 'item' || p.tipo === 'magico') && p.quantidade < 1) return 'Você não tem mais este item.';
  if (f.livroARisca === false) return '';
  // na forma não se empunha; com Magia Natural, catalisadores e esotéricos podem
  if (modo !== 'vestido' && naForma(f) && !(temMagiaNatural(f) && p.categorias.includes('esoterico'))) return 'Na Forma Selvagem você não empunha itens.';
  const resto = resumoUso(pecas.filter((x) => x !== p && !x.recolhida));
  const precisa = MAOS_DO_MODO[modo];
  if (precisa && resto.maos + precisa > MAOS) return `Sem mão livre: ${nomes(resto.nasMaos)} em uso.`;
  const vestir = regrasDeVestir(f, cat);
  const contam = resto.vestidas.filter((x) => x.tipo !== 'armadura' || vestir.armaduraConta);
  if (modo === 'vestido' && (p.tipo !== 'armadura' || vestir.armaduraConta) && contam.length >= vestir.limite) return `Você já veste ${vestir.limite} itens (${contam.map((x) => x.nome).join(', ')}).`;
  return '';
}

/** Põe a peça em uso (muda a ficha). Devolve o motivo quando não cabe. */
export function equipar(f: Ficha, cat: Catalogo, chave: string, modo: Modo): string {
  const motivo = motivoRecusa(f, cat, chave, modo);
  if (motivo) return motivo;
  const p = pecasDaFicha(f, cat).find((x) => x.chave === chave)!;
  if (p.tipo === 'armadura') delete f.armadura!.guardado;
  else if (p.tipo === 'escudo') delete f.escudo!.guardado;
  else if (p.tipo === 'arma') f.armas[p.indice].empunhada = modo === 'duas' ? 2 : 1;
  else f.itens[p.indice].uso = modo;
  return '';
}

/** Tira a peça de uso (ela continua na mochila). */
export function guardar(f: Ficha, cat: Catalogo, chave: string): void {
  const p = pecasDaFicha(f, cat).find((x) => x.chave === chave);
  if (!p) return;
  if (p.tipo === 'armadura') f.armadura!.guardado = true;
  else if (p.tipo === 'escudo') f.escudo!.guardado = true;
  else if (p.tipo === 'arma') delete f.armas[p.indice].empunhada;
  else delete f.itens[p.indice].uso;
}

const simples = (s: string) => semAcento(s).toLowerCase().replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();

/** Tem o item, pelo catálogo ou escrito à mão (itens da origem e caseiros). */
export function temItem(f: Ficha, cat: Catalogo, id: string): boolean {
  if (lista<ItemDaFicha>(f.itens).some((x) => x?.id === id && !x.magico && x.quantidade > 0)) return true;
  const nome = simples(cat.itens[id]?.nome ?? id);
  return lista<Ficha['itensLivres'][number]>(f.itensLivres).some((x) => typeof x?.nome === 'string' && simples(x.nome).includes(nome));
}

/** Tem o item para o que ele evita: o que se veste ou empunha (Traje da Corte) só conta assim. */
export function temItemEmUso(f: Ficha, cat: Catalogo, id: string, pecas: readonly Peca[] = pecasDaFicha(f, cat)): boolean {
  const item = cat.itens[id];
  const doCatalogo = lista<ItemDaFicha>(f.itens).some((x) => x?.id === id && !x.magico && x.quantidade > 0);
  if (!item || !doCatalogo || !modosDoItem(item).length) return temItem(f, cat, id);
  return pecas.some((p) => p.chave === `item:${id}` && p.emUso && p.vale);
}

/** A habilidade `id` está ligada por um botão dela mesma (e não só pelos que dependem dela). */
export const temBase = (ligados: readonly string[], id: string): boolean => ligados.some((c) => c.startsWith(`poder|${id}|`) && !c.includes(`|com:${id}`));

/** O que depende de outro botão sai junto quando ele sai (a chave diz de quem depende: `|com:id`) e não volta sozinho. */
export function semOrfaos(ligados: readonly string[]): string[] {
  let resto = [...ligados];
  for (;;) {
    const antes = resto.length;
    resto = resto.filter((c) => {
      const de = /\|com:([^|]+)/.exec(c)?.[1];
      return !de || temBase(resto, de);
    });
    if (resto.length === antes) return resto;
  }
}

/** Liga ou desliga um efeito condicional (a chave vem de `interruptores`). Numa postura, ligar uma desliga a outra. */
export function ligar(f: Ficha, chave: string, ligado: boolean): void {
  const grupo = /\|g:[^|]+/.exec(chave)?.[0];
  const resto = lista<string>(f.efeitosLigados).filter((x) => x !== chave && !(ligado && grupo && x.includes(grupo)));
  const novo = semOrfaos(ligado ? [...resto, chave] : resto);
  if (novo.length) f.efeitosLigados = novo;
  else delete f.efeitosLigados;
}

/**
 * Liga um efeito; o que custa PM sai da ficha na hora (temporários primeiro). Desligar não devolve.
 * Devolve o motivo quando não há PM (só com o livro à risca; sem ele, gasta o que tiver).
 */
export function ligarPagando(f: Ficha, b: Pagavel, ligado: boolean, pmMax: number): string {
  if (ligado) {
    const motivo = pagar(f, b, pmMax);
    if (motivo) return motivo;
    if (b.ganha) receber(f, b.ganha, pmMax);
    calarAviso(f, b.chave);
  }
  ligar(f, b.chave, ligado);
  return '';
}

type Pagavel = Pick<Interruptor, 'chave'> & Partial<Pick<Interruptor, 'pm' | 'bloqueio' | 'ganha' | 'rolar'>>;

/** Desconta o PM (temporários primeiro); devolve o motivo quando não dá. */
function pagar(f: Ficha, b: Pagavel, pmMax: number): string {
  if (b.bloqueio) return `Não dá: ${b.bloqueio}.`;
  if (!b.pm) return '';
  const antes = { atual: f.pmAtual ?? pmMax, temp: f.pmTemp ?? 0 };
  if (f.livroARisca !== false && antes.atual + antes.temp < b.pm) return `PM insuficiente: custa ${b.pm}, há ${antes.atual + antes.temp}.`;
  const depois = gastoPm(antes, b.pm);
  f.pmAtual = depois.atual;
  f.pmTemp = depois.temp;
  return '';
}

/** PV e PM temporários e PM recuperado. Os temporários não se somam (vale o maior), a não ser os cumulativos. */
function receber(f: Ficha, g: NonNullable<Interruptor['ganha']>, pmMax: number): void {
  if (g.pvTemp) f.pvTemp = Math.max(f.pvTemp ?? 0, g.pvTemp);
  if (g.pmTemp) f.pmTemp = g.teto !== undefined ? Math.max(f.pmTemp ?? 0, Math.min(g.teto, (f.pmTemp ?? 0) + g.pmTemp)) : Math.max(f.pmTemp ?? 0, g.pmTemp);
  if (g.pvTempRolado) return;
  if (g.pm) f.pmAtual = Math.min(pmMax, (f.pmAtual ?? pmMax) + g.pm);
}

/** "Usar": paga, dá o que o poder dá e, se tiver dado, rola (o que cura já entra nos PV). */
export function usarAcao(
  f: Ficha, b: Pagavel, pmMax: number, sortear: Rng = Math.random, pvMax = Infinity,
): { recusa: string; rolagem?: Rolagem } {
  const recusa = pagar(f, b, pmMax);
  if (recusa) return { recusa };
  if (b.ganha) receber(f, b.ganha, pmMax);
  if (!b.rolar) return { recusa: '' };
  const r = rolar(b.rolar, sortear);
  if (!r.ok) return { recusa: '' };
  if (b.ganha?.cura) f.pvAtual = Math.min(pvMax, (f.pvAtual ?? pvMax) + r.valor.total);
  if (b.ganha?.pvTempRolado) f.pvTemp = Math.max(f.pvTemp ?? 0, r.valor.total);
  return { recusa: '', rolagem: r.valor };
}

/**
 * Usa uma unidade de um consumível: PV e PM temporários não se somam (linhas 29811-29815, vale o maior);
 * o resto fica ligado até a pessoa desligar.
 */
export function usarConsumivel(f: Ficha, cat: Catalogo, indice: number): void {
  const linha = f.itens[indice];
  const item = linha && cat.itens[linha.id];
  if (!item || item.uso !== 'consumivel' || !(linha.quantidade > 0)) return;
  (item.efeitos ?? []).forEach((e, i) => {
    const valor = typeof e.valor === 'number' ? e.valor : 0;
    if (e.tipo === 'pv_temp') f.pvTemp = Math.max(f.pvTemp ?? 0, valor);
    else if (e.tipo === 'pm_temp') f.pmTemp = Math.max(f.pmTemp ?? 0, valor);
    else if (e.quando) ligar(f, `item:${item.id}|${item.id}|${i}`, true);
  });
  linha.quantidade--;
}
