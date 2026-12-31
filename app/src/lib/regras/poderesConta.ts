import { atributoDeConjuracao, circuloDaClasse, classeBaseId, temCaminhoArcanista, trocarAtributos } from './classes';
import { complicacaoAtiva, distincoesAtivas, poderDistincaoAtivo } from './regrasDosLivros';
// F2b e F2c: o que poderes gerais, concedidos, da Tormenta, origens, raças, divindades, itens de origem, habilidades e
// poderes de classe dão, lido dos `efeitos` dos JSONs. `"regra": "f2b"` só vale na ficha que aceitou
// (`poderesNaConta`); `"regra": "classes"`, na que aceitou as classes (`classesNaConta`). TypeScript puro.
// Poderes e habilidades somam entre si; o bônus de item de origem é de item (quem junta é a conta dos itens).
// A ficha pode chegar pela rede: tudo que se lê dela aqui é conferido.
import { pecasDaFicha, temBase } from './emUso';
import { melhoriasDoItem } from './melhorias';
import { comSinal, semAcento } from './formato';
import { niveisEfetivos, nivelTotal } from './niveis';
import type { Interruptor } from './itensConta';
import { poderesParaEscolher, type DefDePoder, type OpcaoDePoder, type PedidoDePoder } from './poderEscolhido';
import { parteDoAtributo, requerOk, valorDe, type CtxMotor } from './motorEfeitos';
import { chaveDaForma, degrausLiberados, formaAtiva, formaDaHeranca, FORMAS, naForma, NOME_DEGRAU, PM_DA_FORMA, type FormaId } from './formaSelvagem';
import { contaDoGolpe, EFEITOS_DO_GOLPE, VAGAS_DO_GOLPE } from './golpePessoal';
import { ATRIBUTOS, type Arma, type AtributoId, type BonusMagia, type Catalogo, type Classe, type Efeito, type Ficha, type Habilidade, type OpcaoDeRaca, type Parcela, type Passo, type Raca } from './tipos';

/** A ficha aceitou que poderes, origem, raça e divindade entrem na conta. */
export const poderesNaConta = (f: Ficha): boolean => f.poderesNaConta === true;

/** A ficha aceitou que habilidades e poderes de classe entrem na conta (F2c em diante). */
export const classesNaConta = (f: Ficha): boolean => f.classesNaConta === true;

/** `"f2b"`/`"classes"` só com o aceite; `"ate-..."` (o que eles substituem) só sem. */
export function vigente(e: Efeito, f: Ficha): boolean {
  if (e.regra === 'f2b') return poderesNaConta(f);
  if (e.regra === 'ate-f2b') return !poderesNaConta(f);
  if (e.regra === 'classes') return classesNaConta(f);
  if (e.regra === 'ate-classes') return !classesNaConta(f);
  return true;
}

const lista = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

/** O que a pessoa escolheu para um poder (`ficha.escolhasPoder`). */
export function escolhidos(f: Ficha, chave: string): string[] {
  const todas = f.escolhasPoder;
  if (!todas || typeof todas !== 'object') return [];
  return lista<unknown>((todas as Record<string, unknown>)[chave]).slice(0, 20).map((x) => (typeof x === 'string' ? x : ''));
}

// ---------- raça ----------

export interface HabilidadeDaRaca {
  id: string;
  nome: string;
  efeitos: Efeito[];
  /** habilidade de outra raça (osteon, Memória Póstuma) */
  deOutra?: { raca: string; descricao: string };
}

/** As opções marcadas de cada escolha de uma habilidade da raça. */
const marcadasNa = (racaEscolhas: Ficha['racaEscolhas'] | undefined, chave: string) => lista<number>(racaEscolhas?.[chave]).filter((i) => Number.isInteger(i));

/**
 * As habilidades que esta escolha de raça tem: sem as das heranças não marcadas (moreau) e sem as que uma opção
 * marcada substitui (herança planar do suraggel). A opção marcada com texto próprio entra na descrição.
 */
export function habilidadesVisiveis(raca: Raca | undefined, racaEscolhas: Ficha['racaEscolhas'] | undefined): Habilidade[] {
  if (!raca) return [];
  const saem = new Set<string>();
  const comTexto = raca.habilidades.map((h) => {
    const textos: string[] = [];
    for (const e of h.efeitos ?? []) {
      if (e.tipo !== 'escolha') continue;
      const marcadas = marcadasNa(racaEscolhas, h.id).map((i) => (e.opcoes as OpcaoDeRaca[])[i]).filter(Boolean);
      if (marcadas.length) for (const id of lista<string>(e.no_lugar_de)) saem.add(id);
      for (const o of marcadas) if (o.descricao) textos.push(`${o.rotulo}. ${o.descricao}`);
    }
    return textos.length ? { ...h, descricao: `${h.descricao} • ${textos.join(' • ')}` } : h;
  });
  return comTexto.filter((h) => !saem.has(h.id) && (!h.se_escolha || marcadasNa(racaEscolhas, h.se_escolha[0]).includes(h.se_escolha[1])));
}

/** Habilidades da raça com as escolhas abertas e só os efeitos que valem nesta ficha. */
export function habilidadesDaRaca(f: Ficha, cat: Catalogo): HabilidadeDaRaca[] {
  const raca = cat.racas[f.racaId];
  if (!raca) return [];
  const marcadasDe = (chave: string) => marcadasNa(f.racaEscolhas, chave);
  const serve = (e: Efeito) => {
    if (!vigente(e, f)) return false;
    const se = e.se_escolha as [string, number] | undefined;
    return !se || marcadasDe(se[0]).includes(se[1]);
  };
  const abrir = (efeitos: readonly Efeito[], chave: string, saida: Efeito[]) => {
    for (const e of efeitos) {
      if (e.tipo === 'escolha') {
        const marcadas = marcadasDe(chave).slice(0, f.livroARisca === false ? undefined : (e.quantidade as number));
        const opcoes = e.opcoes as { rotulo: string; efeitos: Efeito[] }[];
        for (const i of marcadas) if (opcoes[i]) abrir(opcoes[i].efeitos, `${chave}:${i}`, saida);
      } else if (serve(e)) saida.push(e);
    }
    return saida;
  };
  const saida: HabilidadeDaRaca[] = [{ id: '_raca', nome: raca.nome, efeitos: abrir(raca.efeitos, '_raca', []) }, ...habilidadesVisiveis(raca, f.racaEscolhas).map((h) => ({ id: h.id, nome: h.nome, efeitos: abrir(h.efeitos ?? [], h.id, []) }))];
  // Memória Póstuma: a habilidade de outra raça humanoide e, se o tamanho for outro, o tamanho dela (16847-16855)
  for (const h of saida.slice(1)) {
    const outra = h.efeitos.find((e) => e.tipo === 'habilidade_outra_raca');
    if (!outra) continue;
    const [deQual, qual] = (escolhidos(f, h.id)[0] ?? '').split(':');
    const r = lista<string>(outra.racas).includes(deQual) ? cat.racas[deQual] : undefined;
    const dela = r?.habilidades.find((x) => x.id === qual);
    if (!r || !dela) continue;
    const efeitos = abrir((dela.efeitos ?? []).filter((e) => e.tipo !== 'escolha' && e.tipo !== 'habilidade_outra_raca'), dela.id, []);
    if (r.tamanho !== 'medio') efeitos.push({ tipo: 'tamanho', tamanho: r.tamanho });
    saida.push({ id: dela.id, nome: dela.nome, efeitos, deOutra: { raca: r.nome, descricao: dela.descricao } });
  }
  return saida;
}

/** Quantas vezes o poder foi pego, contando as vagas de classe, os gerais, os da raça e o da origem. */
export function vezesDoPoder(f: Ficha, id: string): number {
  return [...lista<{ id: string }>(f.poderesClasse).map((p) => p?.id), ...lista<string>(f.poderesGerais), ...lista<string>(f.racaPoderes), ...Object.values(f.origemEscolhas ?? {}), f.complicacao?.ativa ? f.complicacao.poder : ''].filter((x) => x === id).length;
}

// ---------- fontes ----------

export interface Possuido {
  id: string;
  classe?: string;
  nivelClasse?: number;
  /** o poder que não se acha pelo id (de outra classe ou origem, escolhido por uma habilidade) */
  def?: DefDePoder;
}

/** A raça dá uma arma natural (o efeito `arma_natural`, ou o dano escrito da mordida e dos chifres do Básico). */
export function armaNaturalDeRaca(f: Ficha, cat: Catalogo): boolean {
  return habilidadesDaRaca(f, cat).some((h) => h.efeitos.some((e) => e.tipo === 'arma_natural' || (e.tipo === 'dano' && typeof e.valor === 'string')));
}

export interface Fonte {
  poderesDistincao?: number;
  outrosPoderesDistincao?: number;
  id: string;
  nome: string;
  nivelClasse: number;
  /** de habilidade ou poder de classe: o limite de PM é o nível nela */
  classe?: string;
  efeitos: Efeito[];
}

const doF2b = (efeitos: readonly Efeito[] | undefined) => (efeitos ?? []).filter((e) => e.regra === 'f2b');
/** os marcados que valem nesta ficha */
const marcados = (efeitos: readonly Efeito[] | undefined, f: Ficha) => (efeitos ?? []).filter((e) => (e.regra === 'f2b' || e.regra === 'classes') && vigente(e, f));

/** Níveis em cada classe (a principal primeiro). */
export const classesDaFicha = (f: Ficha, cat: Catalogo) => niveisEfetivos(f, nivelTotal(f, cat.xpPorNivel)).filter((n) => cat.classes[n.classe]);

/** A habilidade de classe que depende de uma escolha (Linhagem Abençoada) só existe com ela feita. */
export const habilidadeVale = (h: Pick<Habilidade, 'se'> | undefined, f: Ficha): boolean => !h?.se || escolhidos(f, h.se[0])[0] === h.se[1];

const LINHAGEM = 'caminho-do-arcanista:linhagem';
/** O feiticeiro da linhagem (só com as classes na conta). */
export function linhagem(f: Ficha): string | null {
  return classesNaConta(f) && f.caminhoArcanista === 'feiticeiro' ? (escolhidos(f, LINHAGEM)[0] ?? null) || null : null;
}

/**
 * Linhagem Abençoada (Deuses de Arton, p. 35): os círculos de magia divina que o feiticeiro aprende como suas.
 * `mais`: poder que está sendo escolhido agora (Subir de nível).
 */
export function circulosAbencoados(f: Ficha, classe: Classe | undefined, mais?: string): number[] | undefined {
  if (linhagem(f) !== 'abencoada' || !temCaminhoArcanista(classe)) return undefined;
  const tem = (id: string) => mais === id || lista<{ id: string }>(f.poderesClasse).some((p) => p?.id === id);
  return [1, ...(tem('heranca-aprimorada') ? [2, 3] : []), ...(tem('heranca-superior') ? [4, 5] : [])];
}

/** O deus maior da Linhagem Abençoada. */
export const deusDaLinhagem = (f: Ficha): string => (linhagem(f) === 'abencoada' ? (escolhidos(f, 'linhagem-abencoada:deus')[0] ?? '') : '');

/** "Pode usar Sabedoria no lugar do atributo-chave de magias arcanas" (eiradaan): vale o maior dos dois. */
export function atributoDeMagiaDaRaca(f: Ficha, cat: Catalogo, tradicao: string, base: AtributoId | null, valor: (a: AtributoId) => number): AtributoId | null {
  if (!base || !poderesNaConta(f)) return base;
  const e = habilidadesDaRaca(f, cat).flatMap((h) => h.efeitos).find((x) => x.tipo === 'atributo_magia' && x.tradicao === tradicao);
  return e && valor(e.atributo as AtributoId) > valor(base) ? (e.atributo as AtributoId) : base;
}

/** Linhagem Rubra, herança básica: o poder da Tormenta que ela dá (linhas 18607-18609). */
export function poderDaLinhagem(f: Ficha, cat: Catalogo): string | null {
  const id = linhagem(f) === 'rubra' && classesDaFicha(f, cat).some((n) => temCaminhoArcanista(cat.classes[n.classe])) ? escolhidos(f, 'caminho-do-arcanista:tormenta')[0] : '';
  return id && cat.poderes[id]?.categoria === 'tormenta' ? id : null;
}

/** Item escrito à mão na ficha cujo nome contém o pedaço (os itens de origem). */
const temItemLivre = (f: Ficha, pedaco: string) =>
  lista<Ficha['itensLivres'][number]>(f.itensLivres).some((x) => typeof x?.nome === 'string' && semAcento(x.nome).toLowerCase().includes(pedaco));

/** Tudo que tem efeito marcado nesta ficha, cada coisa com o nome que aparece na conta. */
export function fontesDaFicha(f: Ficha, cat: Catalogo, possuidos: readonly Possuido[]): Fonte[] {
  if (!poderesNaConta(f) && !classesNaConta(f)) return [];
  const saida: Fonte[] = [];
  const origem = cat.origens[f.origemId];
  const classes = classesDaFicha(f, cat);
  const trocaConcedidos = classes.map((n) => cat.classes[n.classe].atributos_poderes).find(Boolean);
  const vistos = new Set<string>();
  const contaDistincao = new Map<string, number>();
  for (const p of possuidos) {
    const d = cat.poderes[p.id]?.distincao;
    if (!d || cat.poderes[p.id].faltando || !poderDistincaoAtivo(p.id, f, cat)) continue;
    contaDistincao.set(d, (contaDistincao.get(d) ?? 0) + 1);
  }
  // habilidades de classe que a ficha já tem
  for (const n of classes) {
    const cl = cat.classes[n.classe];
    for (const id of new Set(cl.progressao.filter((l) => l.nivel <= n.nivel).flatMap((l) => l.habilidades))) {
      const h = cl.habilidades.find((x) => x.id === id);
      if (!habilidadeVale(h, f)) continue;
      const efeitos = marcados(h?.efeitos, f);
      if (h && efeitos.length && !vistos.has(id)) {
        vistos.add(id);
        saida.push({ id, nome: h.nome, nivelClasse: n.nivel, classe: n.classe, efeitos });
      }
    }
  }
  for (const p of possuidos) {
    if (!poderDistincaoAtivo(p.id, f, cat)) continue;
    if (vistos.has(p.id)) {
      // o mesmo poder em duas classes conta uma vez, com o nível da classe mais alta
      const outra = p.classe && saida.find((x) => x.id === p.id);
      const nivel = classes.find((n) => n.classe === p.classe)?.nivel ?? 0;
      if (outra && outra.classe && nivel > outra.nivelClasse) Object.assign(outra, { nivelClasse: nivel, classe: p.classe });
      continue;
    }
    vistos.add(p.id);
    const geral = cat.poderes[p.id];
    const doCatalogo = geral ?? (p.classe ? cat.classes[p.classe]?.poderes.find((x) => x.id === p.id) : undefined);
    const unico = origem?.poder_unico?.id === p.id ? (origem.poder_unico as { nome: string; efeitos?: Efeito[] }) : undefined;
    const achado = (p.def ?? doCatalogo ?? unico) as { nome: string; efeitos?: Efeito[] } | undefined;
    const proprio = p.classe ? cat.classes[p.classe]?.poderes.some((x) => x.id === p.id) : false;
    const troca = geral?.categoria === 'concedido' ? trocaConcedidos : proprio && p.classe ? cat.classes[p.classe]?.atributos_poderes : undefined;
    const efeitos = trocarAtributos(marcados(achado?.efeitos, f), troca);
    const classe = p.def ? p.classe : !geral && doCatalogo ? p.classe : undefined;
    const nivelClasse = p.def ? (p.nivelClasse ?? 0) : classe ? (classes.find((n) => n.classe === classe)?.nivel ?? 0) : (p.nivelClasse ?? 0);
    const qtd = geral?.distincao ? contaDistincao.get(geral.distincao) : undefined;
    if (achado && efeitos.length) saida.push({ id: p.id, nome: achado.nome, nivelClasse, ...(classe ? { classe } : {}), efeitos,
      ...(qtd === undefined ? {} : { poderesDistincao: qtd, outrosPoderesDistincao: qtd - 1 }),
    });
  }
  if (!poderesNaConta(f)) return saida;
  for (const h of habilidadesDaRaca(f, cat)) {
    const efeitos = doF2b(h.efeitos);
    if (efeitos.length) saida.push({ id: h.id, nome: h.nome, nivelClasse: 0, efeitos });
  }
  for (const d of distincoesAtivas(f, cat)) {
    const efeitos = marcados(d.marca.efeitos, f);
    if (efeitos.length) saida.push({ id: 'marca:' + d.id, nome: d.marca.nome, nivelClasse: 0, efeitos,
      poderesDistincao: contaDistincao.get(d.id) ?? 0, outrosPoderesDistincao: contaDistincao.get(d.id) ?? 0,
    });
  }
  const complicacao = complicacaoAtiva(f, cat);
  if (complicacao) {
    const efeitos = marcados(complicacao.efeitos, f);
    if (efeitos.length) saida.push({ id: 'complicacao:' + complicacao.id, nome: complicacao.nome, nivelClasse: 0, efeitos });
  }
  const deus = cat.deuses[f.divindadeId];
  if (deus && doF2b(deus.efeitos).length) saida.push({ id: `deus:${deus.id}`, nome: deus.nome, nivelClasse: 0, efeitos: doF2b(deus.efeitos) });
  for (const it of origem?.itens ?? []) {
    const efeitos = doF2b(it.efeitos).filter((e) => typeof e.item_nome === 'string' && temItemLivre(f, e.item_nome as string));
    if (efeitos.length) saida.push({ id: `item-de-origem:${efeitos[0].item_nome as string}`, nome: it.texto.replace(/\s*\(.*$/, ''), nivelClasse: 0, efeitos });
  }
  return saida;
}

// ---------- contagem dos poderes da Tormenta ----------

export interface Tormenta {
  /** quantos contam para o que sobe com o número deles (poderes e Deformidades) */
  contam: number;
  /** quanto de Carisma se perde */
  perdaCar: number;
}

/** Quantas Deformidades o lefou pôs em perícia (cada uma é +2 e conta como um poder da Tormenta). */
export function deformidades(f: Ficha, cat: Catalogo): { total: number; troca: boolean } {
  const e = habilidadesDaRaca(f, cat).flatMap((h) => h.efeitos).find((x) => x.tipo === 'deformidade');
  if (!e) return { total: 0, troca: false };
  const troca = f.versatilTroca === true;
  return { total: (e.quantidade as number) - (troca ? 1 : 0), troca };
}

/**
 * "Quando escolhe um poder da Tormenta, você perde 1 de Carisma. Para cada dois outros, mais 1" (34592-34597).
 * Deformidade conta para o número deles, não para o Carisma (16177-16187); com Afinidade, um poder a menos.
 */
export function contaTormenta(f: Ficha, cat: Catalogo, possuidos: readonly Possuido[]): Tormenta {
  const ids = possuidos.map((p) => p.id);
  const daTormenta = ids.filter((id) => cat.poderes[id]?.categoria === 'tormenta');
  if (!poderesNaConta(f)) return { contam: daTormenta.length, perdaCar: 0 };
  const d = deformidades(f, cat);
  const marcadas = lista<string>(f.racaPericias).filter(Boolean).slice(0, d.total).length;
  // o poder trocado por uma Deformidade também não custa Carisma
  const trocado = d.troca && lista<string>(f.racaPoderes).some((id) => cat.poderes[id]?.categoria === 'tormenta') ? 1 : 0;
  // Kaijin: a couraça e o corpo disforme contam no número; o poder do Terror Vivo não custa Carisma
  const daRaca = habilidadesDaRaca(f, cat);
  const deRaca = daRaca.flatMap((h) => h.efeitos).reduce((s, e) => s + (e.tipo === 'conta_tormenta' ? Number(e.valor) || 0 : 0), 0);
  // poder de classe que conta (Apoteose Rubra)
  const deClasse = [...new Map(possuidos.map((p) => [p.id, p])).values()].flatMap((p) => p.def?.efeitos ?? cat.classes[p.classe ?? '']?.poderes.find((x) => x.id === p.id)?.efeitos ?? []).reduce((s, e) => s + (e.tipo === 'conta_tormenta' ? Number(e.valor) || 0 : 0), 0);
  const semCusto = daRaca.filter((h) => h.efeitos.some((e) => e.tipo === 'poder_escolhido' && e.sem_perda_car) && daTormenta.includes(escolhidos(f, h.id)[0])).length;
  const pagam = daTormenta.length - trocado - semCusto - (ids.includes('afinidade-com-a-tormenta') && daTormenta.length - trocado - semCusto > 0 ? 1 : 0);
  // Linhagem Rubra: as heranças aprimorada e superior contam como poder da Tormenta, menos para o Carisma
  const herancas = linhagem(f) === 'rubra' ? ['heranca-aprimorada', 'heranca-superior'].filter((id) => ids.includes(id)).length : 0;
  return { contam: daTormenta.length + marcadas + herancas + deRaca + deClasse, perdaCar: pagam > 0 && f.livroARisca !== false ? 1 + Math.floor((pagam - 1) / 2) : 0 };
}

// ---------- conta ----------

export interface Escolha {
  /** chave em `ficha.escolhasPoder` e posição na lista dela */
  chave: string;
  indice: number;
  de: string;
  rotulo: string;
  fonte: string;
  valor: string;
  /** passo da criação em que a escolha aparece (de onde veio o poder ou a habilidade); posto por `calcular` */
  passo?: Passo;
  entre?: string[];
  exceto?: string[];
  /** lista própria (linhagem, familiar, terreno); em `de: "poder"`, os poderes que servem */
  opcoes?: (Pick<OpcaoDePoder, 'valor' | 'rotulo'> & Partial<OpcaoDePoder> & { desde?: number })[];
  /** `de: "arma"`: só as desta proficiência (Herança de Werra) */
  proficiencia?: string;
  /** `de: "poder"`: o nível que conta no pré-requisito de um poder de classe que o personagem não tem */
  nivelEmprestado?: number;
  /** `de: "poder"`: o pré-requisito não é cobrado */
  livre?: boolean;
  /** a perícia escolhida fica treinada: a que já é não serve */
  treina?: boolean;
  /** só magias destas escolas */
  escolas?: string[];
  /** só magias desta tradição (as universais valem nas duas) */
  tradicao?: string;
  /** só magias deste círculo */
  circulo?: number;
  /** com `circulo`: também as de círculos menores (Glamour Maior, fórmulas) */
  circuloAte?: boolean;
  /** só magias que causam dano (Apoteose Rubra) */
  comDano?: boolean;
  /** pode ficar em branco: a ficha não cobra (o poder capturado do dia) */
  opcional?: boolean;
}

export const ARMAS_AGEIS = new Set(['chicote', 'cimitarra', 'corrente-de-espinhos', 'florete', 'katana']);

export interface FiltroArmas {
  corpo?: boolean;
  arremesso?: boolean;
  distancia?: boolean;
  desarmado?: boolean;
  sem_desarmado?: boolean;
  ids?: string[];
  /** armas que entram junto com arremesso/distância (Arremessador: "funda ou arma de arremesso") */
  ou_ids?: string[];
  /** arma de corpo a corpo que também se arremessa (adaga, lança, machadinha, tridente) */
  arremessavel?: boolean;
  proficiente?: boolean;
  corte?: boolean;
  sozinha?: boolean;
  escolhida?: boolean;
  /** arma preferida da divindade (Abençoar Arma) */
  preferida?: boolean;
  leve_ou_agil?: boolean;
  leve_ou_uma_mao?: boolean;
  fogo?: boolean;
  /** vale também no arremesso de quem tem este poder (Arremesso Potente) */
  arremesso_com?: string;
  /** arma que não é a preferida da divindade (Golpe Divino sem Arma Sagrada) */
  nao_preferida?: boolean;
  /** só nas armas naturais */
  natural?: boolean;
  /** só nesta linha de arma (o botão de uma habilidade que melhora uma arma escolhida) */
  linha?: string;
}

/** O que se sabe de um ataque para decidir se um efeito vale nele. */
export interface AtaqueInfo {
  arma: Arma | null;
  natural: boolean;
  corpo: boolean;
  arremesso: boolean;
  distancia: boolean;
  proficiente: boolean;
  tipos: string;
  /** é a única coisa nas mãos (sem escudo nem segunda arma) */
  sozinha: boolean;
  marcial: boolean;
  /** atributo do teste */
  atributo: AtributoId;
  /** a arma desta linha ("arma:adaga#1", "natural:mordida") e como ela se chama: para o que vale numa arma só */
  linha: string;
  nome: string;
}

export interface AjusteArma {
  ataque: Parcela[];
  dano: Parcela[];
  extraDados: string[];
  /** os dados do ataque furtivo, que já estão em `extraDados` (Assassina muda o dado) */
  furtivo?: string;
  margem: number;
  mult: number;
  passos: number;
  atributo?: AtributoId;
  atributoFonte?: string;
  /** atributo do dano, se for maior (Abençoar Arma) */
  atributoDano?: { atributo: AtributoId; fonte: string };
  /** outra perícia no teste, se for maior (Esgrima Mágica) */
  periciaAtaque?: { pericia: string; fonte: string };
  /** dados a mais do tamanho do dado da arma (Golpe Poderoso, Golpe Pessoal Brutal) */
  dadosDaArma: number;
  /** o que cada botão ligado põe aqui */
  ligados: Map<string, string[]>;
  interruptores: Interruptor[];
}

export interface Natural {
  chave: string;
  nome: string;
  dano: string;
  tipo: string;
  fonte: string;
  /** margem de ameaça a mais (as garras da forma Ágil: 19) */
  margem?: number;
  /** passos a mais na mordida que já existe, em vez de ganhar outra */
  passosSeJaTem?: number;
}

export interface CopiaDeArma {
  modo: 'aberrante' | 'conjurada';
  fonte: string;
  armaId: string;
  passos: number;
  ataque: number;
  dano: number;
}

export interface MagiaConcedida {
  id: string;
  atributo: AtributoId;
  racial: boolean;
  /** só com o aprimoramento Truque */
  truque: boolean;
  fonte: string;
}

export interface CustoMagia {
  /** só magias destas escolas */
  escolas?: string[];
  /** só magias com este tipo de dano */
  tipoDano?: string;
  /** só as divinas ou arcanas */
  tradicao?: string;
  /** só até este círculo */
  circuloAte?: number;
  /** id da magia; sem ele, qualquer uma */
  magia?: string;
  valor: number;
  fonte: string;
  /** soma com as outras reduções (o livro diz que sim) */
  cumulativo: boolean;
  /** magia de raça aprendida de novo: não abriu vaga */
  daRaca?: boolean;
}

/**
 * As escolhas de poder que a raça pede (presentes do duende) e as que os poderes escolhidos pedem por sua vez
 * (o elemento da Afinidade, a forma da Metamorfose). A criação mostra e preenche só estas.
 */
export function escolhasDePoderDaRaca(f: Ficha, cat: Catalogo, escolhas: readonly Escolha[]): Escolha[] {
  const fontes = new Set((cat.racas[f.racaId]?.habilidades ?? []).filter((h) => h.efeitos?.some((e) => e.tipo === 'poder_escolhido')).map((h) => h.id));
  if (!fontes.size) return [];
  const fonteDe = (e: Escolha) => e.chave.split(':')[0];
  const primeiras = escolhas.filter((e) => fontes.has(fonteDe(e)));
  const dados = new Set(primeiras.map((e) => e.valor).filter(Boolean));
  return [...primeiras, ...escolhas.filter((e) => !fontes.has(fonteDe(e)) && dados.has(fonteDe(e)))];
}

export interface Deslocamento {
  modo: string;
  /** metros; `null` = igual ao terrestre */
  valor: number | null;
  /** metros somados ao terrestre quando `valor` é null (voo do duende: base +3m) */
  mais?: number;
  fonte: string;
}

export interface Troca {
  para: string;
  pericias: string[];
  atributos: string[];
  rotulo: string;
  /** só onde for maior (Torre Inabalável) */
  seMelhor?: boolean;
}

export interface ContaPoderes {
  ativo: boolean;
  /** por linha de arma com a melhoria Harmonizada: a habilidade escolhida, que custa 1 PM a menos nela */
  harmonizada: Record<string, string>;
  alvo: (alvo: string) => Parcela[];
  arma: (info: AtaqueInfo) => AjusteArma;
  interruptores: Interruptor[];
  escolhas: Escolha[];
  vestidos: number;
  /** Organizadinhos: a Destreza serve no lugar da Força no limite de carga */
  cargaPorDes?: boolean;
  meioEspaco: boolean;
  naturais: Natural[];
  copias: CopiaDeArma[];
  ataqueEscudo: boolean;
  atributoPericia: Record<string, { atributo: AtributoId; fonte: string }>;
  trocas: Troca[];
  semTreino: string | null;
  /** perícias somente treinadas que se usa sem treino (Tradicionalista Svalano) */
  semTreinoEm: Set<string>;
  profs: string[];
  /** dado do ataque desarmado que a classe dá (Briga), antes do tamanho */
  desarmado?: { dado: string; fonte: string };
  armasSimples: string[];
  armasComProficiencia: string[];
  rd: { valor: number; dano?: string; fonte: string }[];
  imunidades: { alvo: string; fonte: string }[];
  sentidos: string[];
  deslocamentos: Deslocamento[];
  tamanho: string | null;
  atributoPv: { atributo: AtributoId; fonte: string } | null;
  /** Bloqueio com Escudo ligado: quem o deu */
  rdEscudo: string | null;
  magias: MagiaConcedida[];
  custoMagia: CustoMagia[];
  curaMagica: { porDado: number; valor: number; fontes: string[] };
  danoMagia: (Parcela & { tradicao?: string; magias?: string[]; tipoDano?: string })[];
  /** dano a mais na rolagem de outra habilidade (Palavras de Efeito) */
  danoHabilidade: { de: string[]; valor: number }[];
  /** CD a mais de outras habilidades (Dom de Armadilheiro) */
  cdHabilidade: { de: string[]; valor: number }[];
  /** magias que contam como de outra escola (Distorção Necrótica) */
  escolaDe: Record<string, string>;
  /** o PM da classe conjuradora vem deste atributo (Tradição Perdida) */
  tradicaoPerdida?: { atributo: AtributoId; classe: string };
  cdFortitude: Parcela[];
  limiteDobro: boolean;
  aprimoramentos: { custo_pm: number; descricao: string }[];
  /** texto a mais no cartão da habilidade, por id da fonte */
  cartoes: Map<string, string[]>;
  semPenalidade: (item: string) => boolean;
  /** itens cujo bônus passa a ser o do poder (o Aprimorado não soma por cima) */
  bonusDoPoder: Set<string>;
  periciasProibidas: Map<string, string>;
  teurgista: boolean;
  cdMagia: BonusMagia[];
  danoPorDado: BonusMagia[];
  metadeClasses: string[];
  semMagia: { fonte: string; exceto: string[] } | null;
  /** deslocamento preso (posturas) */
  deslocamentoFixo: { valor: number; fonte: string } | null;
  /** Solidez: o bônus do escudo vale nas resistências */
  escudoResistencia: string | null;
  /** treinado por uma linhagem */
  treina: { pericia: string; fonte: string }[];
  /** problemas e lembretes para a pessoa */
  avisos: string[];
}

export interface EntradaConta {
  f: Ficha;
  cat: Catalogo;
  ctx: CtxMotor;
  fontes: readonly Fonte[];
  /** ids de todos os poderes da ficha */
  possuidos: ReadonlySet<string>;
  /** atributo em uso em cada perícia */
  atributoDe: (pericia: string) => AtributoId;
  /** ids das habilidades de classe que a ficha já tem */
  habilidadesDeClasse: ReadonlySet<string>;
  atributoDefesa: AtributoId;
  /** o que o treino daria a esta perícia, se ainda não for treinada (Eclético) */
  treinoSeFaltar: (pericia: string) => number;
  /** o bônus de treino de uma perícia treinada (Especialista o dobra) */
  treinoDe?: (pericia: string) => number;
  /** proficiências da classe */
  profsDaClasse?: readonly string[];
}

const slug = (s: string) => semAcento(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const CONTA_VAZIA = (): Omit<ContaPoderes, 'alvo' | 'arma'> => ({
  ativo: false, interruptores: [], escolhas: [], vestidos: 0, meioEspaco: false, naturais: [], copias: [], ataqueEscudo: false, atributoPericia: {}, trocas: [], semTreino: null, semTreinoEm: new Set(),
  profs: [], armasSimples: [], armasComProficiencia: [], rd: [], imunidades: [], sentidos: [], deslocamentos: [], tamanho: null, atributoPv: null, rdEscudo: null, magias: [], custoMagia: [],
  curaMagica: { porDado: 0, valor: 0, fontes: [] }, danoMagia: [], cdHabilidade: [], danoHabilidade: [], escolaDe: {}, cdFortitude: [], limiteDobro: false, aprimoramentos: [], cartoes: new Map(), semPenalidade: () => false,
  harmonizada: {}, bonusDoPoder: new Set(), periciasProibidas: new Map(), teurgista: false, avisos: [], cdMagia: [], danoPorDado: [], metadeClasses: [], semMagia: null,
  deslocamentoFixo: null, escudoResistencia: null, treina: [],
});

/** Efeitos que mexem em ataque ou dano de arma. */
const DE_ARMA = new Set(['ataque', 'dano', 'dano_extra', 'atributo_ataque', 'atributo_dano', 'pericia_ataque', 'margem_ameaca', 'mult_critico', 'passo_dano', 'nota_ataque']);

/** "2d6" por passo: no degrau 1 são "4d6" */
const vezesDados = (d: string, n: number) =>
  d.replace(/^(\d*)d/, (_, q: string) => `${(Number(q) || 1) * n}d`).replace(/([+-])(\d+)$/, (_, s: string, b: string) => `${s}${Number(b) * n}`);
/** dobra a quantidade de dados ("1d4" -> "2d4") */
const dobrarDados = (d: string) => d.replace(/(\d*)d/, (_, n: string) => `${(Number(n) || 1) * 2}d`);

interface Passos {
  pm: number;
  /** um degrau a cada tantos níveis depois de `desde` */
  cada?: number;
  desde?: number;
  /** um degrau por nível da classe (Sangue dos Inimigos) */
  ate_nivel?: boolean;
  /** o custo não passa deste atributo (Vigor Primal) */
  teto_atributo?: AtributoId;
  /** vai até este atributo, sem custo (Júbilo na Dor) */
  max_atributo?: AtributoId;
  max?: number;
}

/** o que o botão é, juntando os efeitos dele */
interface Botao {
  chave: string;
  k: number;
  kmax: number;
  pm: number;
  base: number;
  passos?: Passos;
  bloqueio?: string;
}

/** Tudo que as fontes dão a esta ficha. */
export function contaPoderes({ f, cat, ctx, fontes, possuidos, atributoDe, habilidadesDeClasse, atributoDefesa, treinoSeFaltar, treinoDe, profsDaClasse = [] }: EntradaConta): ContaPoderes {
  const r = CONTA_VAZIA();
  r.ativo = poderesNaConta(f);
  /** atributo-chave do arcanista (Familiar Rato e Sapo) */
  const arcanista = classesDaFicha(f, cat).map((n) => cat.classes[n.classe]).find((c) => classeBaseId(c) === 'arcanista');
  const chaveArcana: AtributoId = atributoDeMagiaDaRaca(f, cat, 'arcana', atributoDeConjuracao(arcanista) ?? (f.caminhoArcanista === 'feiticeiro' ? 'car' : 'int'), ctx.attr)!;
  const livro = f.livroARisca !== false;
  const ligados = new Set(lista<unknown>(f.efeitosLigados).filter((x): x is string => typeof x === 'string'));
  const parcelas = new Map<string, Parcela[]>();
  const deArma: { e: Efeito; fonte: Fonte; valor: number; rotulo: string; interruptor?: Interruptor; ids: string[]; de?: Parcela['de'] }[] = [];
  const botoes = new Map<string, Interruptor>();
  const semPenalidade = new Set<string>();
  let virtudes = 0;
  const comMetade = new Set<string>();
  const somar = (alvo: string, rotulo: string, valor: number, mais: Partial<Parcela> = {}) => {
    if (valor) parcelas.set(alvo, [...(parcelas.get(alvo) ?? []), { rotulo, valor, ...mais }]);
  };
  const nomePericia = (id: string) => cat.pericias.find((p) => p.id === id)?.nome ?? id;
  const ativoNasClasses = classesNaConta(f);
  const preferida = cat.deuses[f.divindadeId]?.arma_preferida ?? '';
  const imovel = lista<string>(f.condicoes).some((id) => id === 'imovel' || (cat.condicoes[id] as { inclui?: string[] } | undefined)?.inclui?.includes('imovel'));

  const registrar = (chave: string, indice: number, q: { de: string; rotulo: string; entre?: string[]; exceto?: string[]; opcoes?: Escolha['opcoes']; escolas?: string[]; tradicao?: string; treina?: boolean; circulo?: number; ate?: boolean; com_dano?: boolean; opcional?: boolean; exceto_de?: string; proficiencia?: string }, fonte: Fonte) => {
    if (r.escolhas.some((x) => x.chave === chave && x.indice === indice)) return;
    const { entre, exceto, escolas, tradicao } = q;
    // opção que só abre num nível (Explorador: área de Tormenta no 11º)
    // "um segundo benefício": o que a outra escolha já tem não se oferece (Familiar Aprimorado)
    const jaTem = q.exceto_de ? escolhidos(f, q.exceto_de) : [];
    const opcoes = q.opcoes?.filter((o) => !jaTem.includes(o.valor)).map((o) => (typeof o.desde === 'number' && fonte.nivelClasse && fonte.nivelClasse < o.desde ? { ...o, falta: [...(o.falta ?? []), `${o.desde}º nível`] } : o));
    r.escolhas.push({ chave, indice, de: q.de, rotulo: q.rotulo, fonte: fonte.nome, valor: escolhidos(f, chave)[indice] ?? '', ...(entre ? { entre } : {}), ...(exceto ? { exceto } : {}), ...(opcoes ? { opcoes } : {}), ...(escolas ? { escolas } : {}), ...(tradicao ? { tradicao } : {}), ...(q.treina ? { treina: true } : {}), ...(q.circulo ? { circulo: q.circulo } : {}), ...(q.ate ? { circuloAte: true } : {}), ...(q.com_dano ? { comDano: true } : {}), ...(q.opcional ? { opcional: true } : {}), ...(q.proficiencia ? { proficiencia: q.proficiencia } : {}) });
  };

  /** uma magia por círculo a que se tem acesso (Herança Superior abençoada, Apoteose Celestial) */
  const porCirculo = (e: Efeito, fonte: Fonte): string[] => {
    const q = e.escolher as { chave: string; rotulo: string; tradicao?: string; com_dano?: boolean };
    const chave = `${fonte.id}:${q.chave}`;
    const acesso = Math.max(0, ...classesDaFicha(f, cat).filter((n) => temCaminhoArcanista(cat.classes[n.classe])).map((n) => circuloDaClasse(cat.classes[n.classe], n.nivel)));
    const teto = typeof e.teto_atributo === 'string' ? Math.min(acesso, ctx.attr(e.teto_atributo as AtributoId)) : acesso;
    const saida: string[] = [];
    for (let c = 1; c <= teto; c++) {
      registrar(chave, c - 1, { de: 'magia_circulo', rotulo: `${q.rotulo} de ${c}º círculo`, circulo: c, ...(q.tradicao ? { tradicao: q.tradicao } : {}), ...(q.com_dano ? { com_dano: true } : {}) }, fonte);
      const id = escolhidos(f, chave)[c - 1];
      if (id) saida.push(id);
    }
    return saida;
  };

  /** o maior círculo de fórmula neste nível: 1º, 2º no 6º e, com Mestre Alquimista, 3º, 4º e 5º no 10º, 14º e 18º */
  const circuloDaFormula = (n: number) => ({ de: 'magia_circulo', ate: true, circulo: n < 6 ? 1 : possuidos.has('mestre-alquimista') && n >= 10 ? Math.min(5, 3 + Math.floor((n - 10) / 4)) : 2 });

  const escolher = (e: Efeito, fonte: Fonte): string[] => {
    if (e.por_circulo) return porCirculo(e, fonte);
    let q = e.escolher as { chave?: string; de: string; rotulo: string; entre?: string[]; exceto?: string[]; opcoes?: Escolha['opcoes']; escolas?: string[]; tradicao?: string; exceto_de?: string; quantos?: 'tormenta' | 'vezes' | 'car' | 'int' | 'formulas' | Record<string, unknown>; por_vez?: number; proficiencia?: string } | undefined;
    if (!q) return [];
    const chave = q.chave ? `${fonte.id}:${q.chave}` : fonte.id;
    const indice = typeof e.indice === 'number' ? e.indice : 0;
    const valores = escolhidos(f, chave);
    if (q.de === 'poder') {
      const pedido = q as unknown as PedidoDePoder;
      // o que a ficha já tem não se oferece de novo (o próprio escolhido continua na lista)
      const idDe = (v: string) => (v.startsWith('origem:') ? (cat.origens[v.slice(7)]?.poder_unico?.id ?? '') : v.split(':').pop()!);
      const opcoes = poderesParaEscolher(pedido, f, cat).filter((o) => o.valor === valores[indice] || !possuidos.has(idDe(o.valor)));
      registrar(chave, indice, { ...q, opcoes }, fonte);
      const i = r.escolhas.findIndex((x) => x.chave === chave && x.indice === indice);
      if (i >= 0) r.escolhas[i].nivelEmprestado = (fonte.nivelClasse || ctx.nivel) + (pedido.nivel_mais ?? 0);
      if (i >= 0 && pedido.livre) r.escolhas[i].livre = true;
      return [];
    }
    if (q.quantos === 'formulas') {
      // livro de fórmulas (Livro Básico, 23796-23809): três de 1º círculo e mais uma por nível além do 1º, do círculo
      // que o nível em que ela veio deixa aprender
      for (let i = 0; i < 2 + fonte.nivelClasse; i++) registrar(chave, i, { ...q, ...circuloDaFormula(i < 3 ? 1 : i - 1) }, fonte);
      return valores.filter(Boolean);
    }
    if (q.de === 'formula') q = { ...q, ...circuloDaFormula(fonte.nivelClasse) };
    // Tradição Perdida: qual das classes com Magias, só se houver mais de uma
    if (q.de === 'classe_magia') {
      const minhas = classesDaFicha(f, cat).filter((n) => cat.classes[n.classe].magias && !cat.classes[n.classe].magias?.simuladas);
      if (minhas.length < 2) return [];
      q = { ...q, de: 'opcao', opcoes: minhas.map((n) => ({ valor: n.classe, rotulo: cat.classes[n.classe].nome })) };
    }
    // Foco em Habilidade: qualquer habilidade da ficha que peça teste de resistência
    if (q.de === 'habilidade_cd') q = { ...q, de: 'opcao', opcoes: fontes.filter((x) => x.efeitos.some(temCd)).map((x) => ({ valor: x.id, rotulo: x.nome })) };
    // tantas quanto a fórmula: "a cada outro poder da distinção, mais uma" (Cabriolas, Poses, Informantes)
    if (q.quantos && typeof q.quantos === 'object') {
      const n = Math.max(1, valorDe(q.quantos, { ...ctx, nivelClasse: fonte.nivelClasse || ctx.nivel, poderesDistincao: fonte.poderesDistincao, outrosPoderesDistincao: fonte.outrosPoderesDistincao }));
      for (let i = 0; i < n; i++) registrar(chave, indice + i, q, fonte);
      return [...new Set(valores.slice(0, n).filter(Boolean))];
    }
    // uma escolha por poder da Tormenta (Rubra aprimorada)
    // uma por poder da Tormenta, por vez que o poder foi pego (Especialização em Arma) ou pelo atributo (Primavera)
    const quantas = (q.quantos === 'tormenta' ? ctx.poderesTormenta : q.quantos === 'vezes' ? Math.max(1, vezesDoPoder(f, fonte.id))
      // Especialista: "Inteligência, exceto bônus temporários" (24146)
      : q.quantos ? Math.min(10, Math.max(1, q.quantos === 'int' && ctx.attrFixo ? ctx.attrFixo('int') : ctx.attr(q.quantos as AtributoId))) : 1) * (q.por_vez ?? 1);
    for (let i = 0; i < quantas; i++) registrar(chave, indice + i, e.tipo === 'treina' ? { ...q, treina: true } : q, fonte);
    const serveValor = (v: string | undefined): v is string => !!v && (!q.entre || q.entre.includes(v)) && !q.exceto?.includes(v) && (!q.opcoes || q.opcoes.some((o) => o.valor === v));
    // com várias vagas (magias aprendidas, perícias do Especialista), valem todas as preenchidas
    if (q.quantos && q.quantos !== 'tormenta') return [...new Set(valores.slice(0, quantas).filter(serveValor))];
    const v = valores[indice];
    return serveValor(v) ? [v] : [];
  };

  const periciasDe = (e: Efeito, escolha: readonly string[]): string[] => {
    if (e.tipo === 'resistencia') return e.teste === 'todas' ? ['fortitude', 'reflexos', 'vontade'] : [String(e.teste)];
    const v = e.pericia;
    if (v === 'escolha') return escolha.filter((id) => cat.pericias.some((p) => p.id === id));
    if (v === 'todas') return cat.pericias.map((p) => p.id);
    // só se sabe no fim, com o que os outros poderes treinam (Herói dos Sete Instrumentos)
    if (v === 'nao_treinadas') return [];
    if (typeof v === 'string') return [v];
    if (Array.isArray(v)) return v.filter((x): x is string => typeof x === 'string');
    const porAtributo = v as { atributo?: string } | undefined;
    return cat.pericias.filter((p) => atributoDe(p.id) === porAtributo?.atributo).map((p) => p.id);
  };

  const requer = (e: Efeito): boolean => (Array.isArray(e.requer) ? e.requer : [e.requer]).every((q) => cumpre(q as string | undefined));
  const cumpre = (q: string | undefined): boolean => {
    if (!q || q === 'armas_marciais') return true; // as armas marciais são vistas na hora do ataque
    if (q === 'livro') return livro;
    if (q === 'sem_armadura') return !f.armadura || f.armadura.guardado === true;
    // "exige liberdade de movimentos": armadura pesada ou imóvel tiram
    if (q === 'liberdade') return !livro || (!ctx.pesada && !imovel);
    if (q === 'armadura') return !!f.armadura && f.armadura.guardado !== true;
    if (q === 'escudo_pesado') return f.escudo?.id === 'escudo-pesado' && f.escudo.guardado !== true && !(livro && naForma(f));
    // deus que canaliza qualquer energia: a pessoa escolhe uma, para sempre
    if (q === 'energia_qualquer') return cat.deuses[f.divindadeId]?.canalizar_energia === 'qualquer';
    if (q.startsWith('energia:')) {
      const e = cat.deuses[f.divindadeId]?.canalizar_energia;
      const minha = e === 'qualquer' ? escolhidos(f, 'devoto-fiel:energia')[0] : e;
      return !minha || minha === q.slice(8);
    }
    if (q === 'sem_devocao') return !f.divindadeId;
    if (q === 'escudo') return !!f.escudo && f.escudo.guardado !== true && !(livro && naForma(f));
    if (q === 'arma_leve_ou_agil') return !livro || leveNaMao;
    if (q === 'bruxo' || q === 'mago' || q === 'feiticeiro') return f.caminhoArcanista === q;
    if (q === 'arma_sozinha') return livro && armaSozinha;
    if (q.startsWith('classe_habilidade:')) return habilidadesDeClasse.has(q.slice(18));
    if (q.startsWith('sem_classe_habilidade:')) return !habilidadesDeClasse.has(q.slice(22));
    if (q.startsWith('sem_condicao:')) return !lista<string>(f.condicoes).includes(q.slice(13));
    return requerOk(q, ctx);
  };
  const leveNaMao = (() => {
    const armas = pecasDaFicha(f, cat).filter((p) => p.emUso && p.maos && !p.recolhida && p.tipo === 'arma');
    return !armas.length || armas.some((p) => cat.armas[p.id]?.alcance_tipo === 'corpo_a_corpo' && (cat.armas[p.id].empunhadura === 'leve' || ARMAS_AGEIS.has(p.id)));
  })();
  const armaSozinha = (() => {
    const nasMaos = pecasDaFicha(f, cat).filter((p) => p.emUso && p.maos && !p.recolhida);
    return nasMaos.length === 1 && nasMaos[0].tipo === 'arma' && nasMaos[0].maos === 1 && cat.armas[nasMaos[0].id]?.alcance_tipo === 'corpo_a_corpo';
  })();

  /** outro atributo que pode ser usado no lugar, se for maior (kallyanach feiticeiro dracônico: Carisma) */
  const atributoOu = (e: Efeito, base: AtributoId): AtributoId => {
    const ou = e.ou_atributo as { atributo: AtributoId; se?: [string, string] } | undefined;
    return ou && (!ou.se || escolhidos(f, ou.se[0])[0] === ou.se[1]) && ctx.attr(ou.atributo) > ctx.attr(base) ? ou.atributo : base;
  };

  /** o texto do efeito, com o número no lugar de "{v}" */
  const preencher = (texto: unknown, valor: number) => String(texto ?? '').replace(/\{v\}/g, String(valor).replace('.', ','));

  /** o resumo do efeito no botão ("+5 no dano"); vazio quando não há número a mostrar */
  const resumo = (e: Efeito, valor: number, escolha: readonly string[], dados = String(e.dados)): string => {
    const n = comSinal(valor);
    if (typeof e.resumo === 'string') return preencher(e.resumo, valor);
    switch (e.tipo) {
      case 'cd_magia':
        return `CD ${n}`;
      case 'atributo_dano':
      case 'atributo_ataque':
        return `${String(e.atributo).toUpperCase().replace('SAB', 'Sab')} no lugar`;
      case 'pericia_ataque':
        return `${nomePericia(String(e.pericia))} no ataque`;
      case 'pericia_proibida':
        return `sem ${lista<string>(e.pericias).map(nomePericia).join(', ')}`;
      case 'sem_magia':
        return 'sem lançar magias';
      case 'progresso':
      case 'nota_ataque':
        return preencher(e.texto, valor);
      case 'atributo_pericia':
        return `${String(e.atributo).toUpperCase().replace('FOR', 'Força')} no lugar`;
      case 'explorador':
        return `${valor} terreno${valor === 1 ? '' : 's'}`;
      case 'pm_bonus':
        return `${n} PM máximos`;
      case 'deslocamento_bonus':
        return `${n} m de deslocamento`;
      case 'deslocamento_fixo':
        return `deslocamento ${valor} m`;
      case 'teste_atributo':
        return `${n} em testes de ${String(e.atributo).toUpperCase().replace('FOR', 'Força')}`;
      case 'treino_temporario':
        return `treinado em ${escolha.map(nomePericia).join('') || 'uma perícia (escolha)'}`;
      case 'treino_dobrado':
        return `dobra o treino de ${escolha.map(nomePericia).join(', ') || 'uma perícia (escolha)'}`;
      case 'metade_custo':
        return `${lista<string>(e.de).map(nomeDaFonte).join(', ')} pela metade`;
      case 'pericia_bonus':
      case 'resistencia': {
        if (e.pericia === 'todas') return `${n} em todas as perícias`;
        if (e.teste === 'todas') return `${n} resistências`;
        return `${n} ${periciasDe(e, escolha).map(nomePericia).join(', ')}`;
      }
      case 'ataque':
        return `${n} no ataque`;
      case 'dano':
        return `${n} no dano`;
      case 'dano_extra':
        return e.dado_da_arma ? '+1 dado da arma' : `+${dados} de dano`;
      case 'defesa':
        return `${n} na Defesa`;
      case 'reducao_dano':
        return `redução de dano ${valor}`;
      case 'atributo':
        return `${n} ${String(e.atributo).toUpperCase()}`;
      case 'passo_dano':
        return `dano ${valor > 0 ? '+' : ''}${valor} passo${Math.abs(valor) === 1 ? '' : 's'}`;
      case 'margem_ameaca':
        return `${n} na margem de ameaça`;
      case 'deslocamento':
        return `${String(e.modo)} ${valor} m`;
      case 'tamanho':
        return `tamanho ${String(e.tamanho).replace('minusculo', 'Minúsculo')}`;
      case 'custo_pm_magia':
        return `${valor} PM no custo das magias`;
      case 'limite_pm_dobro':
        return 'limite de PM dobrado';
      case 'troca_pericia':
        return `usar ${nomePericia(String(e.para))} no lugar`;
      case 'sem_treino':
        return 'usar perícia sem treino';
      case 'rd_escudo':
        return 'o bônus do escudo vira redução de dano';
      case 'arma_copia':
        return 'arma que aparece em Ataques';
      case 'arma_natural':
        return `${String(e.nome)} ${String(e.dano)}`;
      case 'dano_magia':
        return `${n} no dano das magias`;
      case 'cartao':
        return preencher(e.texto, valor);
      default:
        return valor ? n : '';
    }
  };

  const chaveDe = (e: Efeito, fonte: Fonte) =>
    `poder|${fonte.id}|${slug(String(e.condicao ?? 'ligar'))}${typeof e.grupo === 'string' ? `|g:${e.grupo}` : ''}${typeof e.com === 'string' ? `|com:${e.com}` : ''}${e.tipo === 'acao' ? '|acao' : ''}`;

  /** vale nesta ficha, antes de olhar botões (o que é de outra escolha, poder ou nível fica de fora) */
  const chaveDaEscolha = (e: Efeito, o: Fonte) => ((e.escolher as { chave?: string }).chave ? `${o.id}:${(e.escolher as { chave: string }).chave}` : o.id);
  /** a proficiência (grupo ou arma) que a ficha tem sem contar a que esta fonte dá: "caso já possua proficiência" */
  const jaProficiente = (x: string, menos: Fonte): boolean => {
    const arma = cat.armas[x];
    const grupo = arma ? ({ simples: 'armas_simples', marcial: 'armas_marciais', exotica: 'armas_exoticas', fogo: 'armas_de_fogo' } as Record<string, string>)[arma.proficiencia] : x;
    return profsDaClasse.includes(grupo) || profsDaClasse.includes(x)
      || fontes.some((o) => o.id !== menos.id && o.efeitos.some((e) => (e.tipo === 'proficiencia' && e.grupo === grupo && !e.condicao) || (e.tipo === 'proficiencia_arma' && (e.escolher ? escolhidos(f, chaveDaEscolha(e, o)) : [e.arma]).includes(x)) || (e.tipo === 'proficiencia_escolha' && escolhidos(f, chaveDaEscolha(e, o)).includes(grupo))));
  };
  const serve = (e: Efeito, fonte: Fonte): boolean => {
    if (!requer(e)) return false;
    if (typeof e.ja_proficiente === 'string' && !jaProficiente(e.ja_proficiente, fonte)) return false;
    // "se já possuir visão no escuro, em vez disso..."
    if (typeof e.ja_sentido === 'string' && ![...fontes, ...habilidadesDaRaca(f, cat)].some((o) => o.id !== fonte.id && o.efeitos.some((x) => x.tipo === 'sentido' && x.sentido === e.ja_sentido))) return false;
    if (typeof e.sem_poder === 'string' && possuidos.has(e.sem_poder)) return false;
    if (typeof e.se_poder === 'string' && !possuidos.has(e.se_poder)) return false;
    // opção da raça (Prática Arcana: magias do tipo da Herança Dracônica) e patamar do personagem
    const daRaca = e.se_escolha as [string, number] | undefined;
    if (daRaca && !marcadasNa(f.racaEscolhas, daRaca[0]).includes(daRaca[1])) return false;
    const faixa = e.niveis as [number, number] | undefined;
    if (faixa && (ctx.nivel < faixa[0] || ctx.nivel > faixa[1])) return false;
    const se = e.se as [string, string] | undefined;
    if (se && escolhidos(f, se[0])[0] !== se[1]) return false;
    // poder pego várias vezes: vale se a opção está em qualquer uma das escolhas (mascotes do treinador)
    const algum = e.se_algum as [string, string] | undefined;
    if (algum && !escolhidos(f, algum[0]).includes(algum[1])) return false;
    return !(typeof e.desde === 'number' && fonte.nivelClasse < e.desde);
  };
  // o que depende da habilidade não serve de prova de que ela está ligada
  const temLigado = (id: string) => fontes.some((x) => x.id === id) && temBase([...ligados], id);
  const nomeDaFonte = (id: string) => fontes.find((x) => x.id === id)?.nome ?? id;
  const semBloqueio = (e: Efeito) => typeof e.com !== 'string' || temLigado(e.com);

  /** CD a mais que outros poderes dão a esta habilidade (Dom de Armadilheiro, Foco em Habilidade) */
  const cdAMais = (id: string) => r.cdHabilidade.filter((x) => x.de.includes(id)).reduce((s, x) => s + x.valor, 0);
  /** o efeito mostra uma CD: num botão ou no texto do cartão */
  const temCd = (e: Efeito) => typeof e.cd === 'string' || (e.tipo === 'cartao' && /CD \{v\}/.test(String(e.texto)));

  // o que dobra (Fúria Titânica, Inimigo, Mestre Celebrante) e as classes pela metade (Artista Completo)
  const dobrados = new Set<string>();
  const pelaMetade = new Set<string>();
  const custoMenor = new Map<string, { maior: number; soma: number }>();
  for (const fonte of fontes) {
    for (const e of fonte.efeitos) {
      if ((e.tipo !== 'dobra' && e.tipo !== 'metade_classe' && e.tipo !== 'metade_custo' && e.tipo !== 'custo_habilidade' && e.tipo !== 'dano_habilidade' && e.tipo !== 'cd_habilidade') || !serve(e, fonte) || !semBloqueio(e)) continue;
      if (e.quando && !ligados.has(chaveDe(e, fonte))) continue;
      if (e.tipo === 'cd_habilidade') r.cdHabilidade.push({ de: e.escolher ? escolhidos(f, fonte.id).filter(Boolean) : lista<string>(e.de), valor: Number(e.valor) });
      else if (e.tipo === 'dano_habilidade') r.danoHabilidade.push({ de: lista<string>(e.de), valor: Math.max(0, valorDe(e.valor, { ...ctx, nivelClasse: fonte.nivelClasse || ctx.nivel })) });
      else if (e.tipo === 'custo_habilidade') {
        // reduções não se acumulam (52715-52717), a não ser que o poder diga ("cumulativo com outras reduções")
        for (const id of lista<string>(e.de)) {
          const x = custoMenor.get(id) ?? { maior: 0, soma: 0 };
          custoMenor.set(id, e.cumulativo ? { ...x, soma: x.soma - Number(e.valor) } : { ...x, maior: Math.max(x.maior, -Number(e.valor)) });
        }
      } else if (e.tipo === 'metade_custo') for (const id of lista<string>(e.de)) pelaMetade.add(id);
      else if (e.tipo === 'dobra') for (const id of lista<string>(e.de)) dobrados.add(id);
      else r.metadeClasses.push(String(e.classe));
    }
  }

  /** o custo depois do que o corta pela metade (Artista Completo, Vingador Sagrado) */
  function custoFinal(pm: number, fonte: Fonte): number {
    let v = pm;
    if (v && fonte.classe && r.metadeClasses.includes(classeBaseId(fonte.classe, cat)) && fonte.id !== 'inspiracao') v = Math.max(1, Math.floor(v / 2));
    if (v && pelaMetade.has(fonte.id)) v = Math.max(1, Math.floor(v / 2));
    const menos = custoMenor.get(fonte.id);
    if (v && menos) v = Math.max(1, v - menos.maior - menos.soma);
    return v;
  }

  // um degrau por botão: o nível libera, o limite de PM por uso segura (o custo mínimo sempre pode)
  const meta = new Map<string, Botao>();
  const juntar = (chave: string, e: Efeito) => {
    let m = meta.get(chave);
    if (!m) meta.set(chave, (m = { chave, k: 0, kmax: 0, pm: 0, base: 0 }));
    if (typeof e.pm === 'number') m.base = e.pm;
    if (e.passos) m.passos = e.passos as Passos;
    if (!semBloqueio(e)) m.bloqueio = `precisa de ${nomeDaFonte(String(e.com))} ligado`;
    return m;
  };
  for (const fonte of fontes) {
    for (const e of fonte.efeitos) {
      // o que vale numa arma só ganha um botão por arma, montado junto com o ataque
      if ((e.quando !== 'condicional' && e.quando !== 'ativado') || e.por_arma || !serve(e, fonte)) continue;
      juntar(chaveDe(e, fonte), e);
    }
  }
  const acertar = (m: Botao, fonte: Fonte) => {
    const nivel = fonte.classe ? fonte.nivelClasse : ctx.nivel;
    const p = m.passos;
    if (p) {
      let n = p.cada ? Math.max(0, Math.floor((nivel - (p.desde ?? 1)) / p.cada)) : p.ate_nivel ? nivel - 1 : p.max_atributo ? ctx.attr(p.max_atributo) - 1 : (p.max ?? (livro && p.pm ? 40 : 10));
      if (livro && p.pm) while (n > 0 && m.base + n * p.pm > nivel) n--;
      if (p.teto_atributo) {
        const teto = ctx.attr(p.teto_atributo);
        while (n > 0 && m.base + n * p.pm > teto) n--;
        if (m.base > teto) m.bloqueio = 'o atributo não deixa gastar PM';
      }
      m.kmax = Math.min(40, Math.max(0, n));
      const escolhido = (f.efeitosGrau as Record<string, unknown> | undefined)?.[m.chave];
      m.k = typeof escolhido === 'number' && Number.isInteger(escolhido) && escolhido > 0 ? Math.min(escolhido, m.kmax) : 0;
    }
    m.pm = custoFinal(m.base + m.k * (p?.pm ?? 0), fonte);
  };
  for (const [chave, m] of meta) acertar(m, fontes.find((x) => chave.startsWith(`poder|${x.id}|`))!);
  /** o degrau do botão ligado de outra fonte (a Marca para o Espreitar) */
  const degrauDe = (id: string) => [...meta.values()].find((m) => m.chave.startsWith(`poder|${id}|`) && ligados.has(m.chave))?.k ?? 0;

  /** quanto o efeito vale no degrau `k`, com o que dobra */
  const medir = (e: Efeito, fonte: Fonte, c: CtxMotor, k: number): { valor: number; dados: string; de?: Parcela['de'] } => {
    const passo = typeof e.por_passo === 'number' ? e.por_passo : 0;
    const quantos = typeof e.por_passo_de === 'string' ? degrauDe(e.por_passo_de) : k;
    const formula = e.valor as { atributo?: string } | number | undefined;
    // Familiar Sapo: o atributo-chave
    const efeito = typeof formula === 'object' && formula.atributo === 'chave' ? { ...e, valor: { ...formula, atributo: chaveArcana } } : e;
    let valor = valorDe(efeito.valor, c);
    let de = parteDoAtributo(efeito, c, valor);
    valor += quantos * passo;
    let dados = typeof e.dados === 'string' ? e.dados : '';
    const escada = e.dados_passo as string[] | undefined;
    if (escada) dados = escada[Math.min(k, escada.length - 1)];
    // dados a mais com outra habilidade ligada (Vingador Sagrado no Golpe Divino)
    const mais = e.mais_com as { id: string; dados: number } | undefined;
    if (typeof e.dados_por_passo === 'string') dados = vezesDados(e.dados_por_passo, 1 + k + (mais && temLigado(mais.id) ? mais.dados : 0));
    if (typeof e.dados_por_valor === 'string') dados = valor > 0 ? vezesDados(e.dados_por_valor, valor) : '';
    if (dobrados.has(fonte.id)) {
      valor *= 2;
      if (de) de = { ...de, parte: de.parte * 2 };
      if (dados) dados = dobrarDados(dados);
    }
    return { valor, dados, ...(de ? { de } : {}) };
  };

  const degraus = (m: Botao, e: Efeito, fonte: Fonte, c: CtxMotor): Partial<Interruptor> => {
    if (!m.passos || !m.kmax) return {};
    return {
      grau: m.k,
      graus: Array.from({ length: m.kmax + 1 }, (_, k) => {
        const pm = custoFinal(m.base + k * m.passos!.pm, fonte);
        const { valor, dados } = medir(e, fonte, c, k);
        const efeito = e.tipo === 'acao' && m.passos!.pm ? '' : dados || (e.por_passo ? comSinal(valor) : '');
        return { k, pm, rotulo: [pm ? `${pm} PM` : '', efeito].filter(Boolean).join(': ') || `${k + 1}` };
      }),
    };
  };

  // Virtude Paladinesca: Caridade. Com "em um aliado" marcado, o que tem um aliado como alvo custa 1 PM a menos (mínimo 1)
  const DE_ALIADO = new Set(['cura-pelas-maos', 'julgamento-divino-coragem', 'julgamento-divino-libertacao']);
  const emAliado = possuidos.has('virtude-paladinesca-caridade') && ligados.has('poder|virtude-paladinesca-caridade|em-um-aliado');
  const paraAliado = (b: Interruptor, id: string) => {
    if (!emAliado || !b.pm || !DE_ALIADO.has(id)) return;
    b.pm = Math.max(1, b.pm - 1);
    if (b.graus) b.graus = b.graus.map((g) => { const pm = Math.max(1, g.pm - 1); return { ...g, pm, rotulo: g.rotulo.replace(/^\d+ PM/, `${pm} PM`) }; });
  };

  const botao = (e: Efeito, fonte: Fonte, texto: string, pericias: string[], c: CtxMotor = ctx, chave = chaveDe(e, fonte)): Interruptor => {
    let b = botoes.get(chave);
    if (!b) {
      const m = meta.get(chave) ?? { chave, k: 0, kmax: 0, pm: typeof e.pm === 'number' ? e.pm : 0, base: 0 };
      b = {
        chave, peca: `poder:${fonte.id}`, fonte: fonte.nome, condicao: String(e.condicao ?? 'ligar'), resumo: texto,
        // o que a pessoa só marca quando a situação aparece (montado, caído) fica à parte do que ela ativa
        secao: e.quando === 'condicional' && !m.pm ? 'situacao' : fonte.classe ? 'classe' : 'poderes',
        ligado: e.tipo !== 'acao' && !m.bloqueio && ligados.has(chave), pericias,
        ...(m.pm ? { pm: m.pm } : {}), ...(m.bloqueio ? { bloqueio: m.bloqueio } : {}), ...degraus(m, e, fonte, c),
        // reduções de custo não se acumulam (linhas 52715-52717): a Harmonizada não entra por cima de outra
        ...(m.pm && custoFinal(m.pm, fonte) !== m.pm ? { reduzido: true } : {}),
      };
      paraAliado(b, fonte.id);
      botoes.set(chave, b);
      r.interruptores.push(b);
    } else {
      if (texto && !`, ${b.resumo}, `.includes(`, ${texto}, `)) b.resumo = [b.resumo, texto].filter(Boolean).join(', ');
      for (const p of pericias) if (!b.pericias.includes(p)) b.pericias.push(p);
    }
    if (e.por_ataque) {
      b.porAtaque = true;
      if (e.so_acerto) b.soAcerto = true;
      // errando, o que foi pago continua valendo para o próximo (Assassinar)
      if (e.ate_acertar) b.ateAcertar = true;
      if (typeof e.consome_com === 'string') b.consomeCom = e.consome_com;
      // o que não muda a arma (ataque extra) vale para qualquer ataque, em qualquer linha da ficha
      if (e.tipo === 'cartao' || e.tipo === 'dobra') b.qualquerAtaque = true;
    }
    return b;
  };

  // Escudo Mágico: com mais de um círculo ligado vale só o maior (o bônus é o da magia lançada)
  const doCirculo = new Map<string, { nome: string; circulo: number; valor: number }>();

  /** o dado de "Usar": "{v}d8", "6d6+{sab}" */
  const montarRolagem = (e: Efeito, fonte: Fonte, c: CtxMotor, k: number): string => {
    const modelo = typeof e.rolar === 'string' ? e.rolar : typeof e.dados_por_passo === 'string' ? vezesDados(e.dados_por_passo, 1 + k) + String(e.rolar_mais ?? '') : '';
    const texto = modelo.replace(/\+?\{(\w+)\}/g, (t, nome: string) => {
      const n = nome === 'v' ? valorDe(e.valor, c) : ctx.attr(nome as AtributoId);
      return t.startsWith('+') ? (n ? comSinal(n) : '') : String(n);
    });
    const mais = texto ? r.danoHabilidade.filter((x) => x.de.includes(fonte.id)).reduce((s, x) => s + x.valor, 0) : 0;
    const inteiro = mais ? `${texto}${comSinal(mais)}` : texto;
    return dobrados.has(fonte.id) && inteiro ? dobrarDados(inteiro) : inteiro;
  };
  /** CD 10 + metade do nível + atributo dos botões "Usar": entra depois, com o que aumenta a CD */
  const comCd: { b: Interruptor; e: Efeito; fonte: Fonte }[] = [];
  const junto: { id: string; pvTemp: number }[] = [];
  const semTreino: { rotulo: string; valor: number }[] = [];

  for (const fonte of fontes) {
    const c: CtxMotor = { ...ctx, nivelClasse: fonte.nivelClasse || ctx.nivel, poderesDistincao: fonte.poderesDistincao, outrosPoderesDistincao: fonte.outrosPoderesDistincao };
    for (const e of fonte.efeitos) {
      if (!serve(e, fonte) || e.tipo === 'progresso') continue;
      if (e.tipo === 'dobra' || e.tipo === 'metade_classe') {
        // Inimigo de (Criatura): o botão é o que dobra
        if (e.quando) botao(e, fonte, resumo(e, 0, []), [], c);
        continue;
      }
      const k = e.quando ? (meta.get(chaveDe(e, fonte))?.k ?? 0) : 0;
      if (e.tipo === 'acao') {
        const m = meta.get(chaveDe(e, fonte));
        const rolar = montarRolagem(e, fonte, c, k);
        const fator = dobrados.has(fonte.id) ? 2 : 1;
        const ganha: NonNullable<Interruptor['ganha']> = {};
        if (e.pv_temp !== undefined) ganha.pvTemp = Math.max(0, valorDe(e.pv_temp, c)) * fator;
        if (e.pm_temp !== undefined) ganha.pmTemp = Math.max(0, valorDe(e.pm_temp, c) + k * (typeof e.por_passo === 'number' ? e.por_passo : 0)) * fator;
        if (e.recupera_pm !== undefined) ganha.pm = Math.max(0, valorDe(e.recupera_pm, c));
        if (e.teto !== undefined) ganha.teto = Math.max(0, valorDe(e.teto, c));
        if (e.cura === true) ganha.cura = true;
        const texto = [
          typeof e.resumo === 'string' ? e.resumo : '', rolar, ganha.pvTemp ? `${ganha.pvTemp} PV temporários` : '', ganha.pmTemp ? `${ganha.pmTemp} PM temporários` : '',
          ganha.pm ? `recupera ${ganha.pm} PM` : '',
        ].filter(Boolean).join(', ');
        const b = botao({ ...e, condicao: e.condicao ?? fonte.nome }, fonte, texto, [], c);
        if (m?.bloqueio) b.bloqueio = m.bloqueio;
        Object.assign(b, { acao: true, ...(rolar ? { rolar } : {}), ...(Object.keys(ganha).length ? { ganha } : {}) });
        if (typeof e.cd === 'string') comCd.push({ b, e, fonte });
        continue;
      }
      if (e.tipo === 'pv_temp') {
        junto.push({ id: String(e.junto), pvTemp: Math.max(0, valorDe(e.valor, c)) });
        continue;
      }
      if (e.tipo === 'explorador') {
        explorar(e, fonte, c);
        continue;
      }
      if (e.tipo === 'golpe_pessoal') {
        golpesPessoais(fonte, c);
        continue;
      }
      if (e.tipo === 'forma_selvagem') {
        formaSelvagem(fonte, c);
        continue;
      }
      if (e.tipo === 'virtude') {
        virtudes++;
        if (fonte.id === 'virtude-paladinesca-caridade') {
          botao({ tipo: e.tipo, quando: 'condicional', condicao: 'em um aliado' }, fonte, 'habilidades de paladino em um aliado: -1 PM', [], c);
        }
        continue;
      }
      if (e.tipo === 'recupera_no_acerto') {
        for (const id of lista<string>(e.de)) comMetade.add(id);
        continue;
      }
      if (e.tipo === 'dano_desarmado') {
        const tabela = (e.por_nivel ?? {}) as Record<string, string>;
        const n = Math.max(0, ...Object.keys(tabela).map(Number).filter((x) => x <= fonte.nivelClasse));
        if (tabela[n]) r.desarmado = { dado: tabela[n], fonte: fonte.nome };
        continue;
      }
      const medida = medir(e, fonte, c, k);
      let { valor, dados } = medida;
      const de: Partial<Parcela> = medida.de ? { de: medida.de } : {};
      // Percepção Temporal: "não pode somar um mesmo atributo duas vezes"
      const repetido = e.sem_repetir as AtributoId | undefined;
      if (repetido && ((e.tipo === 'defesa' && atributoDefesa === repetido) || (e.tipo === 'pericia_bonus' && atributoDe(String(e.pericia)) === repetido))) continue;
      // o que sobe com o nível e ainda não vale nada não pede escolha nem botão
      if (typeof e.valor === 'object' && !valor && e.tipo !== 'cartao' && e.tipo !== 'deslocamento') continue;
      const escolha = escolher(e, fonte);
      const pericias = e.tipo === 'pericia_bonus' || e.tipo === 'resistencia' ? periciasDe(e, escolha) : e.tipo === 'treino_dobrado' ? [...escolha]
        : e.tipo === 'atributo_pericia' ? (e.pericia === 'escolha' ? [...escolha] : [String(e.pericia)]) : e.tipo === 'teste_atributo' ? [`atributo:${String(e.atributo)}`] : [];
      if (e.tipo === 'troca_pericia') pericias.push(...lista<string>(e.pericias), ...cat.pericias.filter((p) => lista<string>(e.atributos).includes(atributoDe(p.id))).map((p) => p.id));
      if (e.tipo === 'deslocamento' && e.valor_m !== undefined) valor = valorDe(e.valor_m, c);
      if (e.por_arma) {
        deArma.push({ e, fonte, valor, rotulo: fonte.nome, ids: [] });
        continue;
      }
      const temBotao = e.quando === 'condicional' || e.quando === 'ativado';
      const b = temBotao ? botao(e, fonte, resumo(e, valor, escolha, dados), pericias, c) : undefined;
      if (b && typeof e.cd === 'string') comCd.push({ b, e, fonte });
      // sem a outra habilidade ligada, não vale (o botão fica preso, com o motivo)
      if (!semBloqueio(e)) continue;
      const rotulo = b ? `${fonte.nome}: ${b.condicao}` : fonte.nome;
      if (DE_ARMA.has(e.tipo)) {
        deArma.push({ e: { ...e, ...(dados ? { dados } : {}) }, fonte, valor, rotulo, interruptor: b, ids: escolhidos(f, fonte.id), ...de });
        continue;
      }
      if (b && !b.ligado) continue;
      switch (e.tipo) {
        case 'pericia_bonus':
        case 'resistencia':
          if (e.pericia === 'nao_treinadas') semTreino.push({ rotulo, valor });
          for (const id of pericias) somar(`pericia:${id}`, rotulo, valor, { ...de, ...(e.sem_ataque ? { semAtaque: true } : {}), ...(b || e.com ? { botao: fonte.nome } : {}) });
          break;
        case 'treino_temporario':
          for (const id of escolha) somar(`pericia:${id}`, rotulo, treinoSeFaltar(id), { botao: fonte.nome });
          break;
        case 'treino_dobrado':
          // "Você não pode usar esta habilidade em testes de ataque"
          for (const id of escolha) somar(`pericia:${id}`, rotulo, treinoDe?.(id) ?? 0, { botao: fonte.nome, semAtaque: true });
          break;
        case 'treina': {
          for (const pericia of e.pericia === 'escolha' ? escolha : [String(e.pericia)]) r.treina.push({ pericia, fonte: fonte.nome });
          break;
        }
        case 'proficiencia':
          r.profs.push(String(e.grupo));
          break;
        case 'pv_bonus':
          somar('pv', rotulo, valor, de);
          break;
        case 'deslocamento_bonus':
          somar('deslocamento', rotulo, valor);
          break;
        case 'deslocamento_fixo':
          r.deslocamentoFixo = { valor, fonte: rotulo };
          break;
        case 'teste_atributo':
          somar(`teste:${String(e.atributo)}`, rotulo, valor);
          break;
        case 'escudo_resistencia':
          r.escudoResistencia = fonte.nome;
          break;
        case 'proficiencia_preferida':
          if (preferida) r.armasComProficiencia.push(preferida);
          break;
        case 'sem_magia':
          r.semMagia = { fonte: fonte.nome, exceto: [] };
          break;
        case 'cd_magia': {
          // a escolha é de uma magia (Especialização em Magia) ou de uma escola
          const deMagia = String((e.escolher as { de?: string } | undefined)?.de ?? '').startsWith('magia');
          const escolas = e.escolher ? (deMagia ? undefined : escolha) : (e.escolas as string[] | undefined);
          if (e.escolher && !escolha.length) break;
          r.cdMagia.push({ rotulo, valor, ...(deMagia ? { magias: [...escolha] } : {}), ...(escolas ? { escolas } : {}), ...(typeof e.classe === 'string' ? { classe: e.classe } : {}), ...(typeof e.teste === 'string' ? { teste: e.teste } : {}), ...(typeof e.tradicao === 'string' ? { tradicao: e.tradicao } : {}) });
          break;
        }
        case 'dano_por_dado': {
          const tipoDano = typeof e.dano_de === 'string' ? escolhidos(f, e.dano_de)[0] : (e.dano as string | undefined);
          if (tipoDano) r.danoPorDado.push({ rotulo, valor, tipoDano });
          break;
        }
        case 'defesa':
          if (typeof e.circulo !== 'number') somar('defesa', rotulo, valor, de);
          else if (valor > (doCirculo.get(fonte.id)?.valor ?? 0)) doCirculo.set(fonte.id, { nome: fonte.nome, circulo: e.circulo, valor });
          break;
        case 'atributo':
          break; // entra antes, na conta dos atributos
        case 'pm_bonus':
          somar('pm', rotulo, valor, de);
          break;
        case 'carga':
          somar('carga', rotulo, valor);
          break;
        case 'carga_atributo':
          r.cargaPorDes = true;
          break;
        case 'vestidos':
          r.vestidos += valor;
          break;
        case 'meio_espaco':
          r.meioEspaco = true;
          break;
        case 'pv_atributo':
          r.atributoPv = { atributo: e.atributo as AtributoId, fonte: fonte.nome };
          break;
        case 'imunidade': {
          const alvo = typeof e.alvo_de === 'string' ? escolhidos(f, e.alvo_de)[0] : String(e.alvo);
          if (alvo) r.imunidades.push({ alvo, fonte: fonte.nome });
          break;
        }
        case 'rd_escudo':
          // o valor é o bônus do escudo, que só a conta da Defesa sabe (calculos.ts)
          r.rdEscudo = fonte.nome;
          break;
        case 'reducao_dano': {
          const dano = typeof e.dano_de === 'string' ? escolhidos(f, e.dano_de)[0] : (e.dano as string | undefined);
          if (e.dano_de && !dano) break;
          r.rd.push({ valor, ...(dano ? { dano } : {}), fonte: rotulo });
          break;
        }
        case 'sentido':
          r.sentidos.push(String(e.sentido).replace(/_/g, ' '));
          break;
        case 'deslocamento':
          r.deslocamentos.push({ modo: String(e.modo), valor: e.igual_terrestre ? null : valor, ...(typeof e.mais === 'number' ? { mais: e.mais } : {}), fonte: fonte.nome });
          break;
        case 'tamanho':
          r.tamanho = String(e.tamanho);
          break;
        case 'atributo_pericia':
          for (const id of pericias) r.atributoPericia[id] = { atributo: (e.atributo === 'chave' ? chaveArcana : e.atributo) as AtributoId, fonte: fonte.nome };
          break;
        case 'troca_pericia':
          r.trocas.push({ para: String(e.para), pericias: lista<string>(e.pericias), atributos: lista<string>(e.atributos), rotulo, ...(e.se_melhor ? { seMelhor: true } : {}) });
          break;
        case 'sem_treino':
          if (Array.isArray(e.pericias)) for (const p of e.pericias as string[]) r.semTreinoEm.add(p);
          else r.semTreino = rotulo;
          break;
        case 'proficiencia_escolha': {
          const todas = ['armas_marciais', 'armas_marciais_distancia', 'armas_de_fogo', 'armaduras_pesadas', 'escudos', 'armas_exoticas'];
          r.profs.push(...escolhidos(f, fonte.id).filter((x) => todas.includes(x)));
          if (!r.escolhas.some((x) => x.chave === fonte.id)) escolher(e, fonte);
          break;
        }
        case 'proficiencia_arma':
          // com `escolher`, a arma é a que a ficha marcou (Machado de Pedra, 9º nível)
          r.armasComProficiencia.push(String(e.escolher ? escolha[0] ?? '' : e.arma));
          break;
        case 'arma_simples':
          r.armasSimples.push(String(e.arma));
          break;
        case 'arma_natural':
          r.naturais.push({ chave: String(e.chave), nome: String(e.nome), dano: String(e.dano), tipo: String(e.tipo_dano), fonte: rotulo, ...(typeof e.se_ja_tem_passos === 'number' ? { passosSeJaTem: e.se_ja_tem_passos } : {}) });
          break;
        case 'arma_copia':
          if (escolha[0] && cat.armas[escolha[0]]) r.copias.push({ modo: e.modo as CopiaDeArma['modo'], fonte: fonte.nome, armaId: escolha[0], passos: valorDe(e.passos, c), ataque: valorDe(e.ataque, c), dano: valorDe(e.dano, c) });
          break;
        case 'ataque_escudo':
          r.ataqueEscudo = true;
          break;
        case 'concede_magia': {
          for (const id of e.magia === 'escolha' ? escolha : [String(e.magia)]) r.magias.push({ id, atributo: atributoOu(e, e.atributo as AtributoId), racial: e.racial === true, truque: e.truque === true, fonte: fonte.nome });
          break;
        }
        case 'custo_pm_magia': {
          const magia = e.magia === 'escolha' ? escolha[0] : (e.magia as string | undefined);
          const escolas = e.escolher && (e.escolher as { de: string }).de === 'escola' ? escolha : (e.escolas as string[] | undefined);
          const tipoDano = typeof e.dano_de === 'string' ? escolhidos(f, e.dano_de)[0] : undefined;
          const filtros = { ...(escolas ? { escolas } : {}), ...(tipoDano ? { tipoDano } : {}), ...(typeof e.tradicao === 'string' ? { tradicao: e.tradicao } : {}), ...(typeof e.circulo_ate === 'string' ? { circuloAte: ctx.attr(e.circulo_ate as AtributoId) } : {}) };
          if (e.magia === 'escolha') {
            // Foco em Magia pode ser escolhido de novo para outra magia: a lista inteira vale
            const chave = (e.escolher as { chave?: string }).chave ? `${fonte.id}:${(e.escolher as { chave: string }).chave}` : fonte.id;
            for (const m of new Set(escolhidos(f, chave).filter(Boolean))) r.custoMagia.push({ magia: m, valor, fonte: fonte.nome, cumulativo: e.cumulativo === true });
          } else if ((e.escolher && !escolha.length) || (e.dano_de && !tipoDano)) break;
          else r.custoMagia.push({ ...(magia ? { magia } : {}), ...filtros, valor, fonte: rotulo, cumulativo: e.cumulativo === true });
          break;
        }
        case 'cura_magica':
          r.curaMagica.porDado += valorDe(e.por_dado, c);
          if (typeof e.atributo === 'string') r.curaMagica.valor += ctx.attr(e.atributo as AtributoId);
          r.curaMagica.fontes.push(fonte.nome);
          break;
        case 'dano_magia':
          r.danoMagia.push({ rotulo, valor, ...(typeof e.tradicao === 'string' ? { tradicao: e.tradicao } : {}), ...(e.escolher ? { magias: [...escolha] } : {}), ...(typeof e.dano_de === 'string' ? { tipoDano: escolhidos(f, e.dano_de)[0] ?? 'nenhum' } : {}) });
          break;
        case 'cd_habilidade':
          break;
        case 'tradicao_perdida':
          if (escolha[0]) r.tradicaoPerdida = { atributo: escolha[0] as AtributoId, classe: escolhidos(f, `${fonte.id}:classe`)[0] ?? '' };
          break;
        case 'escola_magia':
          for (const id of escolha) r.escolaDe[id] = String(e.escola);
          break;
        case 'cd_fortitude':
          r.cdFortitude.push({ rotulo, valor });
          break;
        case 'limite_pm_dobro':
          r.limiteDobro = true;
          break;
        case 'aprimoramento_magia':
          r.aprimoramentos.push({ custo_pm: Number(e.custo_pm), descricao: String(e.descricao) });
          break;
        case 'cartao':
        case 'cartao_deus':
          r.cartoes.set(fonte.id, [...(r.cartoes.get(fonte.id) ?? []), preencher(e.texto, valor + (temCd(e) ? cdAMais(fonte.id) : 0))]);
          break;
        case 'sem_penalidade_item':
          // Engenhoso: "por não usar ferramentas" (o traje da corte não é ferramenta)
          if (e.itens === 'todos') r.semPenalidade = (i) => cat.itens[i]?.categoria === 'ferramenta';
          else for (const i of lista<string>(e.itens)) semPenalidade.add(i);
          break;
        case 'bonus_com_item':
          bonusComItem(e, fonte);
          break;
        case 'pericia_proibida': {
          const fora = lista<string>(e.exceto);
          const ids = e.atributos ? cat.pericias.filter((p) => lista<string>(e.atributos).includes(p.atributo) && !fora.includes(p.id)).map((p) => p.id) : lista<string>(e.pericias);
          for (const id of ids) r.periciasProibidas.set(id, fonte.nome);
          break;
        }
        case 'teurgista':
          r.teurgista = true;
          break;
        case 'exclui':
          if (possuidos.has(String(e.poder))) r.avisos.push(`${fonte.nome} e ${cat.poderes[String(e.poder)]?.nome ?? e.poder}: só um dos dois.`);
          break;
      }
    }
  }

  /**
   * Engenhoso: +2 com a ferramenta que tira penalidade, em cada perícia dela. Curandeira Perfeita: +2 (+5 aprimorada)
   * em Cura com a maleta, no lugar do que a maleta aprimorada daria.
   */
  function bonusComItem(e: Efeito, fonte: Fonte) {
    const itens = e.item === 'todos' ? Object.values(cat.itens).filter((i) => i.categoria === 'ferramenta' && i.efeitos?.some((x) => x.sem_item)) : [cat.itens[String(e.item)]].filter(Boolean);
    for (const item of itens) {
      const linha = lista<Ficha['itens'][number]>(f.itens).find((x) => x?.id === item.id && !x.magico && x.quantidade > 0);
      if (!linha) continue;
      const aprimorado = lista<string>(linha.mods).includes('aprimorado');
      for (const x of (item.efeitos ?? []).filter((y) => y.sem_item)) {
        const pericia = typeof e.pericia === 'string' ? e.pericia : String(x.pericia);
        const valor = aprimorado && typeof e.aprimorado === 'number' ? e.aprimorado : Number(e.valor);
        if (e.aprimorado !== undefined) r.bonusDoPoder.add(item.id);
        const condicao = typeof x.condicao === 'string' ? x.condicao.replace(/\bsem\b/, 'com') : '';
        if (condicao) {
          const b = botao({ tipo: 'pericia_bonus', quando: 'condicional', condicao }, fonte, `${comSinal(valor)} ${nomePericia(pericia)}`, [pericia]);
          if (b.ligado) somar(`pericia:${pericia}`, `${fonte.nome}: ${condicao}`, valor);
        } else somar(`pericia:${pericia}`, `${fonte.nome} (${item.nome.toLowerCase().replace(/\s*\(.*?\)/g, '')})`, valor);
      }
    }
  }

  /** Explorador: uma escolha de terreno a cada degrau; repetir o terreno soma +2 nele */
  /** Golpe Pessoal: a arma e os efeitos escolhidos viram um botão só, com o custo somado. Cada vez que o poder é
   * pego monta outro golpe; só um vale por ataque. */
  function golpesPessoais(fonte: Fonte, c: CtxMotor) {
    const vezes = Math.min(5, Math.max(1, lista<{ id: string }>(f.poderesClasse).filter((p) => p?.id === fonte.id).length));
    let ligado = '';
    for (let n = 1; n <= vezes; n++) ligado = golpePessoal(fonte, c, n, ligado) ?? ligado;
  }
  function golpePessoal(fonte: Fonte, c: CtxMotor, n: number, outroLigado: string): string | undefined {
    const [prefixo, nome] = n === 1 ? ['golpe-pessoal', 'Golpe Pessoal'] : [`golpe-pessoal-${n}`, `Golpe Pessoal ${n}`];
    registrar(`${prefixo}:arma`, 0, { de: 'arma', rotulo: `arma do ${nome}` }, fonte);
    const opcoes = EFEITOS_DO_GOLPE.map((x) => ({ valor: x.id, rotulo: x.nome }));
    for (let i = 0; i < VAGAS_DO_GOLPE; i++) registrar(`${prefixo}:efeito`, i, { de: 'opcao', rotulo: n === 1 ? `efeito ${i + 1}` : `efeito ${i + 1} (${nome})`, opcoes }, fonte);
    const armaId = escolhidos(f, `${prefixo}:arma`)[0];
    const g = contaDoGolpe(escolhidos(f, `${prefixo}:efeito`));
    if (!armaId || !cat.armas[armaId] || !g.lista.length) return;
    const resumoDoGolpe = `${g.lista.map((x) => (x.n > 1 ? `${x.e.nome.split(' (')[0]} x${x.n}` : x.e.nome.split(' (')[0])).join(', ')} (${g.qualquerArma ? 'qualquer arma' : cat.armas[armaId].nome})`;
    const base = { quando: 'ativado', condicao: nome, pm: g.pm, por_ataque: true };
    const b = botao({ ...base, tipo: 'nota_ataque' }, fonte, resumoDoGolpe, [], c);
    // o limite de PM por uso é o nível de guerreiro
    if (livro && g.pm > fonte.nivelClasse) Object.assign(b, { bloqueio: `custa ${g.pm} PM, acima do limite de ${fonte.nivelClasse}`, ligado: false });
    else if (outroLigado) Object.assign(b, { bloqueio: `um golpe por ataque: ${outroLigado} está ligado`, ligado: false });
    const armas = g.qualquerArma ? {} : { escolhida: true };
    const rotulo = `${fonte.nome}`;
    const poe = (e: Record<string, unknown>, valor = 0) => deArma.push({ e: { ...base, ...e, armas } as unknown as Efeito, fonte, valor, rotulo, interruptor: b, ids: [armaId] });
    poe({ tipo: 'nota_ataque', texto: [`${g.pm} PM`, ...g.notas].join('; ') });
    if (g.dadosDaArma) poe({ tipo: 'dano_extra', dado_da_arma: true, vezes: g.dadosDaArma });
    if (g.extra) poe({ tipo: 'dano_extra', dados: g.extra });
    if (g.mult) poe({ tipo: 'mult_critico' }, g.mult);
    if (g.margem) poe({ tipo: 'margem_ameaca' }, g.margem);
    return b.ligado ? nome : undefined;
  }

  /** Forma Selvagem: um botão por forma (uma de cada vez), com o degrau da forma no custo, e o que a forma ligada dá. */
  function formaSelvagem(fonte: Fonte, c: CtxMotor) {
    const liberados = degrausLiberados(possuidos, fonte.nivelClasse, livro);
    const graus = (f.efeitosGrau ?? {}) as Record<string, unknown>;
    // Herança de Arbória e de Chacina (suraggel): uma forma só; se também for druida, essa forma custa 1 PM a menos
    const daHeranca = formaDaHeranca(f);
    const soEla = !!daHeranca && !lista<{ id: string }>(f.poderesClasse).some((p) => p?.id === 'forma-selvagem');
    for (const id of soEla ? [daHeranca] : (Object.keys(FORMAS) as FormaId[])) {
      const desconto = !soEla && id === daHeranca ? 1 : 0;
      const custo = (t: number) => PM_DA_FORMA[t] - desconto;
      const chave = chaveDaForma(id);
      const k = typeof graus[chave] === 'number' ? Math.min(Math.max(0, graus[chave] as number), liberados.length - 1) : 0;
      const b: Interruptor = {
        chave, peca: `poder:${fonte.id}`, secao: 'classe', fonte: fonte.nome, condicao: `Forma ${FORMAS[id].nome}`, resumo: resumoDaForma(id, liberados[k]),
        ligado: ligados.has(chave), pericias: [], pm: custo(liberados[k]),
        ...(liberados.length > 1 ? { grau: k, graus: liberados.map((t, i) => ({ k: i, pm: custo(t), rotulo: `${custo(t)} PM${t ? `: ${NOME_DEGRAU[t]}` : ''}` })) } : {}),
      };
      botoes.set(chave, b);
      r.interruptores.push(b);
    }
    if (possuidos.has('forma-primal')) registrar('forma-selvagem:segunda', 0, { de: 'opcao', rotulo: 'segundo tipo (Forma Primal)', opcoes: Object.entries(FORMAS).map(([valor, x]) => ({ valor, rotulo: x.nome })) }, fonte);
    if (ligados.has(chaveDaForma('veloz')) || escolhidos(f, 'forma-selvagem:segunda')[0] === 'veloz') registrar('forma-selvagem:modo', 0, { de: 'opcao', rotulo: 'deslocamento da forma Veloz', opcoes: ['terrestre', 'escalada', 'natação', 'voo'].map((x) => ({ valor: x, rotulo: x })) }, fonte);
    const forma = formaAtiva(ligados, graus, possuidos, fonte.nivelClasse, livro, escolhidos(f, 'forma-selvagem:segunda')[0] ?? '', escolhidos(f, 'forma-selvagem:modo')[0] ?? '');
    if (!forma) return;
    somar('defesa', forma.nome, forma.defesa);
    somar('deslocamento', forma.nome, forma.desloc);
    if (forma.rd) r.rd.push({ valor: forma.rd, fonte: forma.nome });
    if (forma.tamanho) r.tamanho = forma.tamanho;
    forma.armas.forEach((a, i) => r.naturais.push({ chave: `forma-${i}`, nome: a.nome, dano: a.dano, tipo: 'corte, impacto ou perfuração', fonte: forma.nome, margem: a.margem }));
    for (const m of forma.modos) {
      if (m.modo === 'terrestre') r.deslocamentoFixo = { valor: m.metros, fonte: forma.nome };
      else r.deslocamentos.push({ modo: m.modo, valor: m.metros, fonte: forma.nome });
    }
    if (!possuidos.has('magia-natural')) r.semMagia = { fonte: forma.nome, exceto: [] };
    r.cartoes.set(fonte.id, [...(r.cartoes.get(fonte.id) ?? []), `${forma.nome}: não fala nem empunha itens${possuidos.has('magia-natural') ? ' (menos catalisadores e esotéricos, com Magia Natural)' : ''}; o que é vestido continua valendo${forma.armas.some((a) => a.nome.includes('(duas)')) ? '; atacando com as duas, –2 nos ataques até o seu turno' : ''}`]);
  }

  function resumoDaForma(id: FormaId, t: number): string {
    const d = FORMAS[id].degraus[t];
    return [
      d.for ? `For +${d.for}` : '', d.des ? `Des +${d.des}` : '', d.defesa ? `Defesa +${d.defesa}` : '', d.rd ? `RD ${d.rd}` : '',
      `arma ${d.arma.dano}${d.arma.duas ? ' (duas, crítico 19)' : ''}`, d.tamanho ? `tamanho ${d.tamanho.replace('minusculo', 'Minúsculo')}` : '',
    ].filter(Boolean).join(', ');
  }

  function explorar(e: Efeito, fonte: Fonte, c: CtxMotor) {
    // Explorador Viajado (Heróis de Arton): dois terrenos a mais cada vez que é pego
    const vagas = valorDe(e.valor, c) + (possuidos.has('explorador-viajado') ? 2 * Math.max(1, vezesDoPoder(f, 'explorador-viajado')) : 0);
    const opcoes = e.opcoes as { valor: string; rotulo: string }[];
    const porTerreno = new Map<string, number>();
    for (let i = 0; i < vagas; i++) {
      registrar(fonte.id, i, { de: 'opcao', rotulo: `terreno ${i + 1}`, opcoes }, fonte);
      const t = escolhidos(f, fonte.id)[i];
      if (opcoes.some((o) => o.valor === t)) porTerreno.set(t, (porTerreno.get(t) ?? 0) + 1);
    }
    for (const [t, n] of porTerreno) {
      const valor = Math.max(1, ctx.attr('sab')) + 2 * (n - 1);
      const pericias = ['acrobacia', 'atletismo', 'furtividade', 'percepcao', 'sobrevivencia'];
      const nome = opcoes.find((o) => o.valor === t)!.rotulo.toLowerCase();
      const b = botao({ tipo: 'pericia_bonus', quando: 'condicional', condicao: `no terreno: ${nome}` }, fonte, `${comSinal(valor)} Defesa e ${pericias.map(nomePericia).join(', ')}`, pericias, c);
      if (!b.ligado) continue;
      const sab: Partial<Parcela> = ctx.attr('sab') > 0 ? { de: { atributo: 'sab', parte: ctx.attr('sab') } } : {};
      somar('defesa', `${fonte.nome}: ${nome}`, valor, sab);
      for (const id of pericias) somar(`pericia:${id}`, `${fonte.nome}: ${nome}`, valor, { ...sab, botao: fonte.nome });
    }
  }

  // Voz Poderosa: o que é de nobre e tem alcance curto passa para médio (linhas 25502-25504)
  if (possuidos.has('voz-poderosa')) {
    // (o aviso no cartão de cada habilidade é posto em calculos.ts, que tem a lista inteira)
    const nobres = new Set(fontes.filter((x) => classeBaseId(x.classe, cat) === 'nobre').map((x) => `poder:${x.id}`));
    for (const b of r.interruptores) if (nobres.has(b.peca)) b.resumo = b.resumo.replace(/alcance curto/g, 'alcance médio');
  }

  // arma Harmonizada: a habilidade de ataque escolhida custa 1 PM a menos com ela (linhas 39636-39642)
  // "habilidade de ataque": o teste de perícia cobrado por uso (Engenhosidade, Audácia) não entra
  const DE_ATAQUE = ['ataque', 'dano', 'dano_extra', 'passo_dano', 'dobra', 'nota_ataque'];
  const custaNoAtaque = (e: Efeito) => e.tipo === 'golpe_pessoal' || (!!e.por_ataque && !!(e.pm || e.passos) && DE_ATAQUE.includes(e.tipo));
  const habilidadesDeAtaque = [...new Map(fontes.filter((x) => x.efeitos.some((e) => custaNoAtaque(e) && serve(e, x))).map((x) => [x.id, x.nome])).entries()];
  if (habilidadesDeAtaque.length) {
    for (const p of pecasDaFicha(f, cat)) {
      const harmonia = p.tipo === 'arma' ? melhoriasDoItem(cat, p.mods, { categorias: p.categorias, itemId: p.id }, livro).valem.find((m) => cat.melhorias[m]?.efeitos?.some((e) => e.tipo === 'ataque_harmonizado')) : undefined;
      if (!harmonia) continue;
      const chave = `harmonizada:${p.chave}`;
      registrar(chave, 0, { de: 'opcao', rotulo: 'habilidade harmonizada (−1 PM)', opcoes: habilidadesDeAtaque.map(([valor, rotulo]) => ({ valor, rotulo })) }, { id: harmonia, nome: p.nome } as Fonte);
      const v = escolhidos(f, chave)[0];
      if (habilidadesDeAtaque.some(([id]) => id === v)) r.harmonizada[p.chave] = v;
    }
  }

  // Virtudes Paladinescas: +1, +3, +6, +10 ou +15 PM conforme quantas (Livro Básico, linhas 26262-26271)
  if (virtudes) somar('pm', 'Virtudes Paladinescas', [0, 1, 3, 6, 10, 15][Math.min(5, virtudes)]);
  for (const b of r.interruptores) if (comMetade.has(b.peca.slice('poder:'.length)) && !b.acao) b.metadeNoAcerto = true;

  // o que sai junto com o botão de outra habilidade (Alma de Bronze com a Fúria)
  for (const j of junto) for (const b of r.interruptores) if (b.peca === `poder:${j.id}` && !b.acao && j.pvTemp) b.ganha = { pvTemp: j.pvTemp };
  for (const { b, e, fonte } of comCd) {
    const bonus = r.cdMagia.filter((x) => x.classe && classeBaseId(x.classe, cat) === classeBaseId(fonte.classe, cat) && !x.escolas && !x.teste).reduce((s, x) => s + x.valor, 0);
    let mais = typeof e.cd_bonus === 'string' ? ctx.attr(e.cd_bonus as AtributoId) : 0;
    if (typeof e.cd_mais === 'number') mais += e.cd_mais;
    mais += cdAMais(fonte.id);
    // o Raio Arcano conta como magia: o Fortalecimento vale nele
    if (e.cd === 'chave' && livro && possuidos.has('fortalecimento-arcano')) mais += fonte.nivelClasse >= 13 ? 2 : 1;
    b.resumo = [b.resumo, `CD ${10 + Math.floor(ctx.nivel / 2) + ctx.attr(e.cd === 'chave' ? chaveArcana : atributoOu(e, e.cd as AtributoId)) + mais + bonus}`].filter(Boolean).join(', ');
  }

  if (semTreino.length) {
    const treinadas = new Set(r.treina.map((t) => t.pericia));
    for (const p of cat.pericias) if (treinoSeFaltar(p.id) && !treinadas.has(p.id)) for (const x of semTreino) somar(`pericia:${p.id}`, x.rotulo, x.valor);
  }

  for (const x of doCirculo.values()) somar('defesa', `${x.nome} (${x.circulo}º círculo)`, x.valor);

  if (semPenalidade.size) {
    const antes = r.semPenalidade;
    r.semPenalidade = (i) => semPenalidade.has(i) || antes(i);
  }

  const passa = (q: FiltroArmas, info: AtaqueInfo, ids: readonly string[]): boolean => {
    const desarmado = !info.arma && !info.natural;
    if (q.corpo && !info.corpo && !(q.arremesso_com && info.arremesso && possuidos.has(q.arremesso_com))) return false;
    if ((q.arremesso || q.distancia) && !((q.arremesso && info.arremesso) || (q.distancia && info.distancia) || (info.arma && q.ou_ids?.includes(info.arma.id)))) return false;
    if (q.arremessavel && !(info.arma?.alcance_tipo === 'corpo_a_corpo' && info.arma.alcance)) return false;
    if (q.desarmado && !desarmado) return false;
    if (q.sem_desarmado && !info.arma) return false;
    if (q.ids && !(info.arma && q.ids.includes(info.arma.id))) return false;
    if (q.proficiente && !info.proficiente) return false;
    if (q.corte && !info.tipos.includes('corte')) return false;
    if (q.sozinha && !(livro && info.sozinha)) return false;
    if (q.escolhida && !(info.arma && ids.includes(info.arma.id))) return false;
    if (q.preferida && !(info.arma && info.arma.id === preferida)) return false;
    if (q.nao_preferida && info.arma && info.arma.id === preferida) return false;
    if (q.natural && !info.natural) return false;
    if (q.linha && q.linha !== info.linha) return false;
    if (q.fogo && info.arma?.proficiencia !== 'fogo') return false;
    // o desarmado é uma arma leve corpo a corpo (linhas 35610-35620)
    if (q.leve_ou_agil && !(desarmado || (info.arma && (info.arma.empunhadura === 'leve' || ARMAS_AGEIS.has(info.arma.id))))) return false;
    if (q.leve_ou_uma_mao && !(desarmado || (info.arma && (info.arma.empunhadura === 'leve' || info.arma.empunhadura === 'uma_mao')))) return false;
    return true;
  };

  const arma = (info: AtaqueInfo): AjusteArma => {
    const a: AjusteArma = { ataque: [], dano: [], extraDados: [], margem: 0, mult: 0, passos: 0, dadosDaArma: 0, ligados: new Map(), interruptores: [] };
    const anotar = (fonte: string, texto: string) => a.ligados.set(fonte, [...(a.ligados.get(fonte) ?? []), texto]);
    for (const bruto of deArma) {
      let x = bruto;
      let { e } = x;
      if (!passa((e.armas as FiltroArmas | undefined) ?? {}, info, x.ids) || (e.requer === 'armas_marciais' && !info.marcial) || e.sem_repetir === info.atributo) continue;
      if (e.por_arma) {
        const fonte = x.fonte;
        const c: CtxMotor = { ...ctx, nivelClasse: fonte.nivelClasse || ctx.nivel, poderesDistincao: fonte.poderesDistincao, outrosPoderesDistincao: fonte.outrosPoderesDistincao };
        const chave = `${chaveDe(e, fonte)}|p:${info.linha}`;
        const m = meta.get(chave) ?? juntar(chave, e);
        acertar(m, fonte);
        const { valor, dados } = medir(e, fonte, c, m.k);
        e = { ...e, ...(dados ? { dados } : {}), condicao: `${String(e.condicao)}: ${info.nome}` };
        const interruptor = botao(e, fonte, resumo(e, valor, [], dados), [], c, chave);
        x = { ...x, e, valor, interruptor, rotulo: `${fonte.nome}: ${String(bruto.e.condicao)}` };
      }
      // Percepção Temporal não soma Sab por cima de um ataque que já é de Sab
      if (x.interruptor) {
        if (!a.interruptores.includes(x.interruptor)) a.interruptores.push(x.interruptor);
        if (!x.interruptor.ligado) continue;
      }
      // A Pessoa Certa: o +10 no ataque é do ataque furtivo
      if (typeof e.consome_com === 'string' && !temLigado(e.consome_com)) continue;
      if (e.tipo === 'ataque') a.ataque.push({ rotulo: x.rotulo, valor: x.valor });
      else if (e.tipo === 'dano') a.dano.push({ rotulo: x.rotulo, valor: x.valor, ...(x.de ? { de: x.de } : {}) });
      else if (e.tipo === 'dano_extra') {
        if (e.dado_da_arma) a.dadosDaArma += typeof e.vezes === 'number' ? e.vezes : 1;
        else a.extraDados.push(String(e.dados));
        if (x.fonte.nome === 'Ataque Furtivo') a.furtivo = String(e.dados);
      }
      else if (e.tipo === 'nota_ataque') anotar(x.fonte.nome, String(e.texto));
      else if (e.tipo === 'margem_ameaca') a.margem += x.valor;
      else if (e.tipo === 'mult_critico') a.mult += x.valor;
      else if (e.tipo === 'passo_dano') a.passos += x.valor;
      else if (e.tipo === 'atributo_ataque') {
        a.atributo = e.atributo as AtributoId;
        a.atributoFonte = x.fonte.nome;
      }
      else if (e.tipo === 'atributo_dano') a.atributoDano = { atributo: e.atributo as AtributoId, fonte: x.fonte.nome };
      else if (e.tipo === 'pericia_ataque') a.periciaAtaque = { pericia: String(e.pericia), fonte: x.fonte.nome };
      if ((x.interruptor || e.com) && e.tipo !== 'nota_ataque') {
        const n = comSinal(x.valor);
        const texto =
          e.tipo === 'ataque' ? `${n} no ataque` : e.tipo === 'dano' ? `${n} no dano` : e.tipo === 'dano_extra' ? (e.dado_da_arma ? '+1 dado da arma' : `+${String(e.dados)} de dano`)
            : e.tipo === 'margem_ameaca' ? `${n} na margem` : e.tipo === 'mult_critico' ? `${n} no multiplicador` : e.tipo === 'passo_dano' ? `dano +${x.valor} passo` : '';
        if (texto) anotar(x.fonte.nome, texto);
      }
    }
    return a;
  };

  // o valor de agora e o próximo degrau, no cartão da habilidade ou do poder de classe
  const porDegrau = (e: Efeito) => {
    const v = e.valor as { por?: string; cada?: number; degraus?: unknown } | undefined;
    return typeof v === 'object' && v?.por === 'nivel_classe' && (!!v.degraus || (v.cada ?? 0) > 1);
  };
  // a Casca Grossa é contada com a Defesa, fora dos poderes: só a nota do cartão passa por aqui
  const foraDosPoderes: Fonte[] = classesNaConta(f) ? classesDaFicha(f, cat).flatMap((n) => cat.classes[n.classe].habilidades
    .filter((h) => habilidadesDeClasse.has(h.id) && !fontes.some((x) => x.id === h.id))
    .map((h) => ({ id: h.id, nome: h.nome, nivelClasse: n.nivel, classe: n.classe, efeitos: (h.efeitos ?? []).filter((e) => !e.regra && porDegrau(e)) }))
    .filter((x) => x.efeitos.length)) : [];
  for (const fonte of [...fontes, ...foraDosPoderes]) {
    if (!fonte.classe) continue;
    const sobem = fonte.efeitos.filter((e) => (e.passos as Passos | undefined)?.cada !== undefined || porDegrau(e)
      || (e.tipo === 'dano_desarmado' && Object.keys((e.por_nivel ?? {}) as object).length > 1)).filter((e) => serve(e, fonte));
    if (!sobem.length) continue;
    const em = (nivel: number): string => {
      const c: CtxMotor = { ...ctx, nivelClasse: nivel };
      const textos = sobem.map((e) => {
        const p = e.passos as Passos | undefined;
        const k = p?.cada ? Math.max(0, Math.floor((nivel - (p.desde ?? 1)) / p.cada)) : 0;
        if (e.tipo === 'acao') return montarRolagem(e, fonte, c, k);
        if (e.tipo === 'dano_desarmado') {
          const tabela = (e.por_nivel ?? {}) as Record<string, string>;
          const degrau = Math.max(0, ...Object.keys(tabela).map(Number).filter((x) => x <= nivel));
          return tabela[degrau] ? `dano desarmado ${tabela[degrau]}` : '';
        }
        const { valor, dados } = medir(e, fonte, c, k);
        if (!valor && !dados) return '';
        const texto = e.tipo === 'defesa' && valor ? `${comSinal(valor)} na Defesa` : resumo(e, valor, [], dados);
        return p?.cada ? `até ${texto} (${(e.pm as number ?? 0) + k * p.pm} PM)` : texto;
      });
      return [...new Set(textos.filter(Boolean))].join(', ');
    };
    const agora = em(fonte.nivelClasse);
    let proximo = fonte.nivelClasse + 1;
    while (proximo <= 20 && em(proximo) === agora) proximo++;
    const classe = cat.classes[fonte.classe]?.nome.toLowerCase() ?? fonte.classe;
    const nota = [agora && `Agora: ${agora}`, proximo <= 20 && `no ${proximo}º nível de ${classe}: ${em(proximo)}`].filter(Boolean).join('; ');
    if (nota) r.cartoes.set(fonte.id, [...(r.cartoes.get(fonte.id) ?? []), nota]);
  }

  return { ...r, alvo: (alvo) => parcelas.get(alvo) ?? [], arma };
}

// ---------- atributos ----------

/** O que entra nos atributos: a perda de Carisma da Tormenta, Ao Sabor do Destino e Poder Oculto ligado. */
export function atributosDosPoderes(f: Ficha, cat: Catalogo, possuidos: readonly Possuido[], nivel: number): Record<AtributoId, Parcela[]> {
  const saida = Object.fromEntries(ATRIBUTOS.map((a) => [a, [] as Parcela[]])) as Record<AtributoId, Parcela[]>;
  if (!poderesNaConta(f) && !classesNaConta(f)) return saida;
  const ligados = new Set(lista<unknown>(f.efeitosLigados).filter((x): x is string => typeof x === 'string'));
  const ctx: CtxMotor = { nivel, nivelClasse: nivel, attr: () => 0, pesada: false, poderesTormenta: 0 };
  for (const fonte of fontesDaFicha(f, cat, possuidos)) {
    for (const e of fonte.efeitos) {
      if (e.tipo !== 'atributo') continue;
      const se = e.se as [string, string] | undefined;
      if (se && escolhidos(f, se[0])[0] !== se[1]) continue;
      if (typeof e.se_poder === 'string' && !possuidos.some((p) => p.id === e.se_poder)) continue;
      const valor = valorDe(e.valor, { ...ctx, poderesDistincao: fonte.poderesDistincao, outrosPoderesDistincao: fonte.outrosPoderesDistincao });
      if (!valor) continue;
      let atributo = e.atributo as string;
      if (atributo === 'escolha') atributo = escolhidos(f, `${fonte.id}:atributo`)[Number(e.indice) || 0] ?? '';
      if (!ATRIBUTOS.includes(atributo as AtributoId)) continue;
      if (e.quando && !ligados.has(`poder|${fonte.id}|${slug(String(e.condicao))}`)) continue;
      saida[atributo as AtributoId].push({ rotulo: fonte.nome, valor, ...(e.quando ? { temporario: true } : {}) });
    }
  }
  const ids = new Set(possuidos.map((p) => p.id));
  if (classesNaConta(f) && ids.has('forma-selvagem')) {
    const druida = classesDaFicha(f, cat).find((n) => classeBaseId(n.classe, cat) === 'druida')?.nivel ?? nivel;
    const forma = formaAtiva(ligados, f.efeitosGrau, ids, druida, f.livroARisca !== false, escolhidos(f, 'forma-selvagem:segunda')[0] ?? '', '');
    for (const [a, valor] of Object.entries(forma?.atributos ?? {})) saida[a as AtributoId].push({ rotulo: forma!.nome, valor: valor!, temporario: true });
  }
  if (!poderesNaConta(f)) return saida;
  const t = contaTormenta(f, cat, possuidos);
  // Linhagem Rubra: pode perder outro atributo em vez de Carisma
  const outro = linhagem(f) === 'rubra' ? (escolhidos(f, 'caminho-do-arcanista:atributo')[0] as AtributoId) : undefined;
  const perde = outro && ATRIBUTOS.includes(outro) ? outro : 'car';
  if (t.perdaCar) saida[perde].push({ rotulo: 'poderes da Tormenta', valor: -t.perdaCar });
  return saida;
}
