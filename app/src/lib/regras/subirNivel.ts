import { classeBaseId, classesEmOrdem, escolheEscolas, magiaDaClasse, proibidaDevocao, recebeConcedidosDobro, temCaminhoArcanista } from './classes';
// Subir de nível com assistente: regras puras (sem UI).
// Livro Básico (Referencia_Tormenta20.md): "Subindo de Nível" e multiclasse ~17722-17800 (PV: ~17760; multiclasse: ~17775-17800);
// poderes de classe e troca por poder geral ~17519-17535 e ~32503-32506; perícias por Inteligência ~30713-30720;
// devoção na multiclasse ~28149-28153 / ~28247-28251.
import { atributoMagiaDe, bonusTreino, calcular, DEUSES_CLASSE, circuloMaximo, magiasConhecidas } from './calculos';
import { capitalizar, devotoObrigatorio, motivoDeusProibido } from './criacao';
import { limiteDivino } from './regrasDosLivros';
import { escolhasEmFalta, opcoesDaEscolha, textoDaFalta } from './escolhasDePoder';
import { circulosAbencoados, classesNaConta, habilidadeVale, poderesNaConta, type Escolha } from './poderesConta';
import { PERICIAS_DE_PODER, MAGIAS_DE_PODER } from './limites';
import { indicesDaClasse, niveisDePoder, niveisEfetivos, nivelTotal, patamar, definirSlotClasse, slotsDePoder } from './niveis';
import { ATRIBUTOS, NOME_ATRIBUTO, type AtributoId, type Catalogo, type Classe, type Derivados, type Deus, type Ficha, type Magia, type NivelClasse, type Poder, type RegistroNivel } from './tipos';

export type PassoNivel = 'classe' | 'ganhos' | 'escolhas' | 'resumo';
export const PASSOS_NIVEL: { id: PassoNivel; rotulo: string }[] = [
  { id: 'classe', rotulo: 'Classe' },
  { id: 'ganhos', rotulo: 'Ganhos' },
  { id: 'escolhas', rotulo: 'Escolhas' },
  { id: 'resumo', rotulo: 'Resumo' },
];
export const idxPassoNivel = (id: PassoNivel) => PASSOS_NIVEL.findIndex((p) => p.id === id);

/** Rascunho do assistente: tudo o que o jogador decide para ESTE nível. */
export interface RascunhoNivel {
  versao: 1;
  /** nível do personagem quando o assistente foi aberto (rascunho de outro nível é descartado) */
  nivelBase: number;
  passo: PassoNivel;
  /** índice do passo mais avançado já aberto */
  alcancado: number;
  /** classe que ganha o nível */
  classe: string;
  /** poder ganho (de classe ou geral no lugar dele); Aumento de Atributo leva o atributo */
  poder: { id: string; atributo?: AtributoId } | null;
  magias: string[];
  /** perícias treinadas extras (Inteligência aumentou) */
  pericias: string[];
  escolas: string[];
  caminho: Ficha['caminhoArcanista'];
  divindadeId: string;
  concedidos: string[];
  /** anotações das habilidades que pedem uma escolha (id da habilidade -> texto) */
  notas: Record<string, string>;
  /** o que os poderes e habilidades deste nível pedem para escolher (listas inteiras, por chave) */
  escolhasPoder?: Record<string, string[]>;
}

export function rascunhoNivelNovo(f: Ficha, cat: Catalogo): RascunhoNivel {
  return {
    versao: 1,
    nivelBase: nivelTotal(f, cat.xpPorNivel),
    passo: 'classe',
    alcancado: 0,
    classe: f.classeId,
    poder: null,
    magias: [],
    pericias: [],
    escolas: [],
    caminho: f.caminhoArcanista,
    divindadeId: f.divindadeId,
    concedidos: [...f.poderesConcedidos],
    notas: {},
  };
}

/** Troca a classe do nível e limpa o que dependia dela. */
export function trocarClasseDoNivel(f: Ficha, r: RascunhoNivel, classe: string) {
  r.classe = classe;
  r.poder = null;
  r.magias = [];
  r.pericias = [];
  r.escolas = [];
  r.caminho = f.caminhoArcanista;
  r.divindadeId = f.divindadeId;
  r.concedidos = [...f.poderesConcedidos];
  r.notas = {};
  delete r.escolhasPoder;
}

// ---------- classes disponíveis (multiclasse) ----------

/** Divindades que todas as classes aceitam (a classe com menos opções determina; ~28149). */
export function deusesCompativeis(f: Ficha, classes: string[], cat: Catalogo): Deus[] {
  const listas = classes.filter((c) => DEUSES_CLASSE[classeBaseId(c, cat)]);
  // o que falta por livro desligado não se oferece (vale para todas as listas deste arquivo)
  const deuses = Object.values(cat.deuses).filter((d) => !d.faltando && !classes.some((id) => proibidaDevocao(cat.classes[id], d.id)));
  if (listas.length) return deuses.filter((d) => listas.every((c) => d.status_divino ? motivoDeusProibido(d, { ...f, classeId: c }, cat) === null : DEUSES_CLASSE[classeBaseId(c, cat)].includes(d.id)));
  return deuses.filter((d) => classes.some((c) => motivoDeusProibido(d, { ...f, classeId: c }, cat) === null));
}

export interface ClasseDisponivel {
  id: string;
  nome: string;
  /** níveis que a ficha já tem nela (0 = classe nova) */
  nivel: number;
  /** motivo de não poder (multiclasse sem divindade compatível) */
  bloqueio: string | null;
  mesmaClasse: boolean;
}

export function classesDisponiveis(f: Ficha, cat: Catalogo): ClasseDisponivel[] {
  const niveis = niveisEfetivos(f, nivelTotal(f, cat.xpPorNivel));
  const tem = niveis.map((n) => n.classe);
  return classesEmOrdem(Object.values(cat.classes).filter((c) => !c.faltando)).map((c) => {
    const n = niveis.find((x) => x.classe === c.id)?.nivel ?? 0;
    let bloqueio: string | null = null;
    const mesmaClasse = n === 0 && tem.some((id) => classeBaseId(id, cat) === classeBaseId(c));
    const juntas = [...tem, c.id];
    const semDeus = !f.divindadeId && juntas.some((id) => proibidaDevocao(cat.classes[id])) && !juntas.some((id) => devotoObrigatorio(id, cat));
    if (mesmaClasse) {
      bloqueio = 'Classe indisponível: a classe base e a variante são a mesma classe para multiclasse.';
    } else if (n === 0 && !semDeus && !deusesCompativeis(f, juntas, cat).length) {
      bloqueio = `Nenhuma divindade serve a todas as suas classes e ${c.nome} (a multiclasse não pode ser feita).`;
    }
    return { id: c.id, nome: c.nome, nivel: n, bloqueio, mesmaClasse };
  });
}

// ---------- ganhos ----------

export interface HabilidadeNivel {
  id: string;
  nome: string;
  descricao: string;
  /** já existia em nível anterior da classe (só melhora) */
  melhora: boolean;
  /** a descrição pede uma escolha (o JSON não a estrutura: o jogador anota) */
  pedeEscolha: boolean;
}

export interface Linha {
  rotulo: string;
  antes: string;
  depois: string;
}

export interface AnaliseNivel {
  ok: boolean;
  classe: Classe | undefined;
  nivelAntes: number;
  nivelDepois: number;
  ncAntes: number;
  ncDepois: number;
  novaClasse: boolean;
  niveisDepois: NivelClasse[];
  /** a ficha depois do nível, sem as escolhas feitas (para checar pré-requisitos) */
  base: Ficha;
  /** a ficha final (com as escolhas) */
  final: Ficha;
  dAntes: Derivados;
  dBase: Derivados;
  dDepois: Derivados;
  /** PV ganho ao subir (diferença do máximo) e o cálculo da classe */
  ganhoPv: number;
  ganhoPm: number;
  textoPv: string;
  textoPm: string;
  textoTabela: string;
  habilidades: HabilidadeNivel[];
  linhas: Linha[];
  // escolhas deste nível
  ganhaPoder: boolean;
  magiasNovas: number;
  circuloMax: number;
  precisaEscolas: boolean;
  precisaCaminho: boolean;
  periciasNovas: number;
  /** se o poder escolhido limita as perícias (Educação Privilegiada: as de nobre), os ids permitidos; null = qualquer */
  periciasPermitidas: string[] | null;
  deus: { precisa: boolean; compativeis: Deus[]; qtd: number; motivo: string };
  /** o que os poderes e habilidades deste nível (ou de antes, se ficou vazio) pedem para escolher */
  escolhas: Escolha[];
}

const ehNovaClasse = (nc: number) => nc === 0;

function conhecidasDe(c: Classe | undefined, nc: number, caminho: Ficha['caminhoArcanista']): number {
  return c && nc > 0 ? (magiasConhecidas(c, nc, caminho) ?? 0) : 0;
}

/** Aplica o nível e as decisões de classe/divindade (sem poder, magias, perícias e escolas). */
function montarBase(f: Ficha, r: RascunhoNivel, cat: Catalogo): { g: Ficha; nivelAntes: number; niveisDepois: NivelClasse[] } {
  const nivelAntes = nivelTotal(f, cat.xpPorNivel);
  const g = structuredClone(f);
  const niveis = niveisEfetivos(f, nivelAntes).map((n) => ({ ...n }));
  const alvo = niveis.find((n) => n.classe === r.classe);
  if (alvo) alvo.nivel += 1;
  else niveis.push({ classe: r.classe, nivel: 1 });
  g.niveisClasse = niveis;
  g.nivelManual = null;
  if (temCaminhoArcanista(cat.classes[r.classe]) && !alvo) g.caminhoArcanista = r.caminho;
  g.divindadeId = r.divindadeId;
  g.poderesConcedidos = [...r.concedidos];
  // cópia à mão: o rascunho da tela é um objeto do Svelte, que o structuredClone recusa
  if (r.escolhasPoder) g.escolhasPoder = { ...g.escolhasPoder, ...Object.fromEntries(Object.entries(r.escolhasPoder).map(([k, v]) => [k, [...v]])) };
  return { g, nivelAntes, niveisDepois: niveis };
}

export function habilidadesDoNivel(cl: Classe, nc: number, f?: Ficha): HabilidadeNivel[] {
  const antes = new Set<string>();
  for (const l of cl.progressao) if (l.nivel < nc) l.habilidades.forEach((h) => antes.add(h));
  const linha = cl.progressao.find((l) => l.nivel === nc);
  return (linha?.habilidades ?? []).filter((id) => !f || habilidadeVale(cl.habilidades.find((x) => x.id === id), f)).map((id) => {
    const h = cl.habilidades.find((x) => x.id === id);
    return { id, nome: h?.nome ?? id, descricao: h?.descricao ?? '', melhora: antes.has(id), pedeEscolha: !!h && /escolh/i.test(h.descricao) && !antes.has(id) };
  });
}

const sinal = (n: number) => (n > 0 ? `+${n}` : String(n));

export function analisarNivel(f: Ficha, r: RascunhoNivel, cat: Catalogo): AnaliseNivel {
  const classe = cat.classes[r.classe];
  const dAntes = calcular(f, cat);
  const { g: base, nivelAntes, niveisDepois } = montarBase(f, r, cat);
  const niveisAntes = niveisEfetivos(f, nivelAntes);
  const ncAntes = niveisAntes.find((n) => n.classe === r.classe)?.nivel ?? 0;
  const ncDepois = ncAntes + 1;
  const nivelDepois = nivelAntes + 1;
  const novaClasse = ehNovaClasse(ncAntes);
  const ok = !!classe && !classe.faltando && nivelAntes < 20 && (!novaClasse || !classesDisponiveis(f, cat).find((c) => c.id === r.classe)?.bloqueio);

  const dBase = calcular(base, cat);
  const ganhaPoder = !!classe && niveisDePoder(classe.progressao, ncDepois).length > niveisDePoder(classe.progressao, ncAntes).length;
  const caminhoDepois = temCaminhoArcanista(classe) && novaClasse ? r.caminho : f.caminhoArcanista;
  const poderId = ganhaPoder ? (r.poder?.id ?? '') : '';
  // poderes que ensinam magias à escolha (Conhecimento Mágico e afins, p. 38) ou treinam perícias
  const magiasDoPoder = ['conhecimento-magico', 'aumentar-repertorio', ...(classesNaConta(f) ? [] : ['segredos-da-natureza'])].includes(poderId) ? MAGIAS_DE_PODER[poderId] : 0;
  const magiasNovas = classe?.magias ? Math.max(0, conhecidasDe(classe, ncDepois, caminhoDepois) - conhecidasDe(classe, ncAntes, f.caminhoArcanista)) + magiasDoPoder : 0;
  // com os poderes na conta, estas perícias e magias têm o campo delas (an.escolhas)
  const periciasDoPoder = [...(poderesNaConta(f) ? [] : ['treinamento-em-pericia']), ...(classesNaConta(f) ? [] : ['educacao-privilegiada'])].includes(poderId) ? PERICIAS_DE_PODER[poderId] : 0;
  const nobre = poderId === 'educacao-privilegiada' && classeBaseId(classe) === 'nobre' ? classe : cat.classes.nobre;
  const periciasPermitidas = poderId === 'educacao-privilegiada' && nobre
    ? [...nobre.pericias.fixas.filter((x): x is string => typeof x === 'string'), ...nobre.pericias.escolha.opcoes]
    : null;
  // devoto de deus menor: as magias divinas param no círculo igual ao status divino dele
  const deusDoNivel = cat.deuses[r.divindadeId || f.divindadeId];
  const circuloMax = classe ? Math.min(circuloMaximo(classe, ncDepois), limiteDivino(deusDoNivel, classe.magias?.tradicao ?? '') ?? Infinity) : 0;
  const comEscolas = escolheEscolas(classe);
  const precisaEscolas = comEscolas && f.escolasMagia.length !== 3;
  const precisaCaminho = temCaminhoArcanista(classe) && novaClasse;

  // ----- ficha final (com as escolhas) -----
  const g = structuredClone(base);
  if (ganhaPoder && r.poder?.id && classe) {
    const k = niveisDePoder(classe.progressao, ncAntes).length; // o novo poder é o slot de índice k da classe
    definirSlotClasse(g, r.classe, k, r.poder.id, r.poder.atributo);
    const idx = indicesDaClasse(g, r.classe)[k];
    g.poderesClasse[idx] = { ...g.poderesClasse[idx], nivel: nivelDepois };
  }
  // o que sobrou de escolhas anteriores (mudou o poder, o atributo...) não entra: só o que este nível dá
  g.magiasIds = [...f.magiasIds, ...r.magias.slice(0, magiasNovas)];
  if (precisaEscolas && r.escolas.length) g.escolasMagia = [...r.escolas];
  // perícias por Inteligência (~30713): cada ponto positivo novo é uma perícia treinada
  const periciasNovas = Math.max(0, calcular(g, cat).atributos.int.total) - Math.max(0, dAntes.atributos.int.total) + periciasDoPoder;
  g.periciasExtras = [...f.periciasExtras, ...r.pericias.slice(0, periciasNovas)];
  // resposta de um poder que já não está marcado sai do rascunho aplicado
  if (r.escolhasPoder) {
    const pedidas = new Set(calcular(g, cat).poderes.escolhas.map((e) => e.chave));
    for (const k of Object.keys(r.escolhasPoder)) {
      if (pedidas.has(k)) continue;
      if (f.escolhasPoder?.[k]) g.escolhasPoder![k] = [...f.escolhasPoder[k]];
      else delete g.escolhasPoder![k];
    }
    if (!Object.keys(g.escolhasPoder ?? {}).length) delete g.escolhasPoder;
  }
  const dDepois = calcular(g, cat);
  const jaRespondida = new Set(dAntes.poderes.escolhas.filter((e) => e.valor).map((e) => `${e.chave}#${e.indice}`));
  const escolhas = dDepois.poderes.escolhas.filter((e) => !jaRespondida.has(`${e.chave}#${e.indice}`));
  const comEscolha = new Set(escolhas.map((e) => e.chave.split(':')[0]));

  // ----- divindade (multiclasse; ~28149) -----
  const classesDepois = niveisDepois.map((n) => n.classe);
  const compativeis = deusesCompativeis(f, classesDepois, cat);
  const doDeus = cat.deuses[f.divindadeId];
  const podeDois = classesDepois.some((c) => recebeConcedidosDobro(cat.classes[c]));
  const qtd = cat.deuses[r.divindadeId]?.status_divino || !podeDois ? 1 : 2;
  const qtdAtual = doDeus?.status_divino || !podeDois ? 1 : 2;
  const deusAtualOk = !doDeus || !!doDeus.faltando || compativeis.some((d) => d.id === doDeus.id);
  const precisaObrig = !f.divindadeId && classesDepois.some((c) => devotoObrigatorio(c, cat));
  const faltaConcedido = !!doDeus?.poderes_concedidos.length && f.poderesConcedidos.filter((id) => doDeus.poderes_concedidos.includes(id)).length !== qtdAtual;
  const precisaDeus = precisaObrig || !deusAtualOk || faltaConcedido;
  const motivoDeus = precisaObrig
    ? `${classe?.nome ?? 'A classe'} é sempre devota: escolha uma divindade.`
    : !deusAtualOk
      ? `${doDeus?.nome} não serve a todas as suas classes: a classe com menos opções determina a divindade (pode trocar).`
      : faltaConcedido
        ? `Devotos de ${doDeus?.nome} têm ${qtdAtual} poder(es) concedido(s) com essas classes.`
        : '';

  // ----- ganhos -----
  const con = dBase.atributos.con.total;
  const porNivel = classe ? Math.max(1, classe.pv.por_nivel + con) : 0;
  const ganhoPv = dDepois.pvMax.total - dAntes.pvMax.total;
  const ganhoPm = dDepois.pmMax.total - dAntes.pmMax.total;
  const textoPv = classe
    ? `${classe.pv.por_nivel} (classe) ${con < 0 ? '-' : '+'} ${Math.abs(con)} (Con), mínimo 1 = ${sinal(porNivel)}${novaClasse ? ' — 1º nível numa nova classe: vale o PV de um nível subsequente, não o inicial' : ''}`
    : '';
  const textoPm = classe ? `${classe.pm_por_nivel} por nível${classe.magias && !classe.magias.simuladas && novaClasse && atributoMagiaDe(classe, caminhoDepois) ? ' + atributo-chave de magia (nova classe conjuradora)' : ''}` : '';
  const textoTabela = classe?.progressao.find((l) => l.nivel === ncDepois)?.texto.replace(/\s*\d+\s*```.*/s, '') ?? '';
  // a que tem campo próprio não pede anotação
  const habilidades = (classe ? habilidadesDoNivel(classe, ncDepois, f) : []).map((h) => (comEscolha.has(h.id) ? { ...h, pedeEscolha: false } : h));

  const linhas: Linha[] = [
    { rotulo: 'Nível do personagem', antes: String(dAntes.nivel), depois: String(dDepois.nivel) },
    { rotulo: `${classe?.nome ?? 'Classe'} (nível de classe)`, antes: String(ncAntes), depois: String(ncDepois) },
    { rotulo: 'PV máx.', antes: String(dAntes.pvMax.total), depois: String(dDepois.pvMax.total) },
    { rotulo: 'PM máx.', antes: String(dAntes.pmMax.total), depois: String(dDepois.pmMax.total) },
    { rotulo: 'Bônus em perícias (metade do nível)', antes: String(Math.floor(dAntes.nivel / 2)), depois: String(Math.floor(dDepois.nivel / 2)) },
  ];
  if (bonusTreino(dAntes.nivel) !== bonusTreino(dDepois.nivel)) linhas.push({ rotulo: 'Bônus de treinamento', antes: sinal(bonusTreino(dAntes.nivel)), depois: sinal(bonusTreino(dDepois.nivel)) });
  if (dAntes.defesa.total !== dDepois.defesa.total) linhas.push({ rotulo: 'Defesa', antes: String(dAntes.defesa.total), depois: String(dDepois.defesa.total) });
  if (dAntes.cdMagia || dDepois.cdMagia) linhas.push({ rotulo: 'CD das magias', antes: dAntes.cdMagia ? String(dAntes.cdMagia.total) : '—', depois: dDepois.cdMagia ? String(dDepois.cdMagia.total) : '—' });
  if (dAntes.magiasInfo.circuloMax !== dDepois.magiasInfo.circuloMax) linhas.push({ rotulo: 'Círculo máximo de magia', antes: `${dAntes.magiasInfo.circuloMax}º`, depois: `${dDepois.magiasInfo.circuloMax}º` });
  if (dAntes.slotsPoderClasse !== dDepois.slotsPoderClasse) linhas.push({ rotulo: 'Poderes de classe', antes: String(dAntes.slotsPoderClasse), depois: String(dDepois.slotsPoderClasse) });
  for (const a of ATRIBUTOS) if (dAntes.atributos[a].total !== dDepois.atributos[a].total) linhas.push({ rotulo: NOME_ATRIBUTO[a], antes: sinal(dAntes.atributos[a].total), depois: sinal(dDepois.atributos[a].total) });

  return {
    ok, classe, nivelAntes, nivelDepois, ncAntes, ncDepois, novaClasse, niveisDepois, base, final: g, dAntes, dBase, dDepois,
    ganhoPv, ganhoPm, textoPv, textoPm, textoTabela, habilidades, linhas,
    ganhaPoder, magiasNovas, circuloMax, precisaEscolas, precisaCaminho, periciasNovas, periciasPermitidas,
    deus: { precisa: precisaDeus, compativeis, qtd, motivo: motivoDeus },
    escolhas,
  };
}

// ---------- escolhas ----------

export interface OpcaoPoder {
  poder: Poder | { id: string; nome: string; descricao: string; prerequisitos: Poder['prerequisitos'] };
  /** 'classe' ou a categoria do poder geral (combate, destino, magia, tormenta) */
  grupo: string;
  /** o que falta dos pré-requisitos ([] = pode escolher) */
  falta: string[];
  /** já possui (e não pode repetir) */
  possui: boolean;
}

/** Poderes que o jogador pode pegar no slot do nível: os da classe e os gerais (no lugar de um de classe; ~17528). */
export function opcoesDePoder(an: AnaliseNivel, cat: Catalogo): OpcaoPoder[] {
  if (!an.classe) return [];
  const possuidos = new Set(an.dBase.habilidades.map((h) => h.id));
  // "uma vez por patamar, um presente no lugar de um poder de classe": o grupo já usado neste patamar fica preso
  const usados = new Set(slotsDePoder(an.base, cat, an.niveisDepois).flatMap((s) => {
    const e = s.indice >= 0 ? an.base.poderesClasse[s.indice] : undefined;
    const u = e && patamar(e.nivel ?? s.nivelPoder) === patamar(an.nivelDepois) ? cat.poderes[e.id]?.um_por_patamar : undefined;
    return u ? [u] : [];
  }));
  const jaUsado = (id: string) => {
    const u = cat.poderes[id]?.um_por_patamar;
    return u && usados.has(u) ? [`já há um ${u} no lugar de poder neste patamar`] : [];
  };
  const monta = (poder: OpcaoPoder['poder'], grupo: string): OpcaoPoder => ({
    poder,
    grupo,
    falta: [...an.dBase.faltaPrereq(poder.id), ...jaUsado(poder.id)],
    possui: poder.id !== 'aumento-de-atributo' && !('repetivel' in poder && poder.repetivel) && possuidos.has(poder.id),
  });
  const deClasse = an.classe.poderes.filter((p) => !p.faltando).map((p) => monta(p, 'classe'));
  const gerais = Object.values(cat.poderes)
    .filter((p) => !p.faltando && p.categoria !== 'concedido')
    .map((p) => monta(p, p.categoria));
  return [...deClasse, ...gerais];
}

/** Atributos em que o Aumento de Atributo já foi escolhido no patamar do nível novo (~18339: uma vez por patamar). */
export function atributosBloqueadosNoPatamar(an: AnaliseNivel, cat: Catalogo): AtributoId[] {
  const g = an.base;
  const alvo = patamar(an.nivelDepois);
  const bloq = new Set<AtributoId>();
  const slots = slotsDePoder(g, cat, an.niveisDepois);
  for (const s of slots) {
    if (s.indice < 0) continue;
    const e = g.poderesClasse[s.indice];
    if (e.id === 'aumento-de-atributo' && e.atributo && patamar(e.nivel ?? s.nivelPoder) === alvo) bloq.add(e.atributo);
  }
  return [...bloq];
}

/** Magias que a classe pode aprender agora (tradição, círculo máximo do nível novo, escolas de bardo/druida; sem as já conhecidas). */
export function magiasParaAprender(an: AnaliseNivel, r: RascunhoNivel, f: Ficha, cat: Catalogo): Magia[] {
  const c = an.classe?.magias;
  if (!c || !an.classe) return [];
  const escolas = escolheEscolas(an.classe) ? (an.precisaEscolas ? r.escolas : f.escolasMagia) : null;
  const conhecidas = new Set(f.magiasIds);
  const divinas = circulosAbencoados({ ...f, escolhasPoder: { ...f.escolhasPoder, ...r.escolhasPoder }, ...(an.precisaCaminho && r.caminho ? { caminhoArcanista: r.caminho } : {}) }, an.classe, r.poder?.id);
  return Object.values(cat.magias)
    .filter((m) => !m.faltando && magiaDaClasse(c, m, divinas) && m.circulo <= an.circuloMax && !conhecidas.has(m.id) && (!escolas || escolas.includes(capitalizar(m.escola))))
    .sort((a, b) => a.circulo - b.circulo || a.nome.localeCompare(b.nome));
}

export interface ValidacaoNivel {
  avisos?: string[];
  ok: boolean;
  motivos: string[];
}

export function validarNivel(passo: PassoNivel, an: AnaliseNivel, r: RascunhoNivel, f: Ficha, cat: Catalogo): ValidacaoNivel {
  const motivos: string[] = [];
  if (passo === 'classe' || passo === 'resumo') {
    if (an.nivelAntes >= 20) motivos.push('O personagem já está no 20º nível.');
    else if (!an.classe) motivos.push('Escolha a classe deste nível.');
    else if (!an.ok) motivos.push(classesDisponiveis(f, cat).find((c) => c.id === r.classe)?.bloqueio ?? 'Classe indisponível.');
  }
  if (passo === 'escolhas' || passo === 'resumo') {
    if (an.classe) {
      if (an.ganhaPoder) {
        if (!r.poder?.id) motivos.push('Escolha o poder deste nível (de classe ou geral).');
        else {
          const op = opcoesDePoder(an, cat).find((o) => o.poder.id === r.poder!.id);
          if (!op) motivos.push('Poder inválido.');
          else {
            if (op.possui) motivos.push(`${op.poder.nome}: você já possui este poder.`);
            if (op.falta.length) motivos.push(`${op.poder.nome}: pré-requisito não cumprido (${op.falta.join('; ')}).`);
          }
          if (r.poder.id === 'aumento-de-atributo') {
            if (!r.poder.atributo) motivos.push('Aumento de Atributo: escolha o atributo.');
            else if (atributosBloqueadosNoPatamar(an, cat).includes(r.poder.atributo)) motivos.push(`Aumento de Atributo em ${NOME_ATRIBUTO[r.poder.atributo]} já escolhido neste patamar.`);
          }
        }
      }
      if (an.precisaCaminho && !['mago', 'bruxo', 'feiticeiro'].includes(r.caminho)) motivos.push('Escolha o Caminho do arcanista.');
      if (an.precisaEscolas && r.escolas.length !== 3) motivos.push(`Escolha 3 escolas de magia (marcadas: ${r.escolas.length}).`);
      if (an.magiasNovas > 0) {
        if (r.magias.length !== an.magiasNovas) motivos.push(`Escolha ${an.magiasNovas} magia(s) nova(s) (marcadas: ${r.magias.length}).`);
        const permitidas = new Set(magiasParaAprender(an, r, f, cat).map((m) => m.id));
        if (r.magias.some((id) => !permitidas.has(id))) motivos.push('Há magia fora das opções permitidas.');
      }
      if (an.periciasNovas > 0) {
        const treinadas = new Set(an.dAntes.pericias.filter((p) => p.treinada).map((p) => p.id));
        if (an.periciasPermitidas && r.pericias.some((id) => !an.periciasPermitidas!.includes(id))) motivos.push('Escolha perícias permitidas por este poder.');
        if (r.pericias.length !== an.periciasNovas) motivos.push(`Escolha ${an.periciasNovas} perícia(s) treinada(s) (marcadas: ${r.pericias.length}).`);
        if (r.pericias.some((id) => treinadas.has(id))) motivos.push('Escolha perícias que ainda não são treinadas.');
      }
      motivos.push(...escolhasEmFalta(an.escolhas, an.final, an.dDepois, cat).map(textoDaFalta));
      if (an.deus.precisa) {
        const deus = cat.deuses[r.divindadeId];
        if (!deus) motivos.push('Escolha a divindade.');
        else {
          if (!an.deus.compativeis.some((d) => d.id === deus.id)) motivos.push(`${deus.nome} não serve a todas as suas classes.`);
          const qtd = deus.poderes_concedidos.length ? an.deus.qtd : 0;
          if (r.concedidos.length !== qtd || r.concedidos.some((id) => !deus.poderes_concedidos.includes(id))) motivos.push(`Escolha ${an.deus.qtd} poder(es) concedido(s) de ${deus.nome} (marcados: ${r.concedidos.length}).`);
        }
      }
    }
  }
  // livro à risca desligado: poderes, limites e divindade viram aviso; só a classe (e o 20º nível) ainda impedem
  const avisos = f.livroARisca === false ? motivos.splice(0).filter((m) => (SEMPRE_OBRIGATORIO.test(m) ? (motivos.push(m), false) : true)) : [];
  return { ok: motivos.length === 0, motivos, ...(avisos.length ? { avisos } : {}) };
}
const SEMPRE_OBRIGATORIO = /^(O personagem já está no 20|Escolha a classe deste nível|Classe indisponível|Poder inválido)/;

// ---------- aplicar (confirmar) ----------

/** Texto das escolhas do nível, para o histórico. */
export function historicoDoNivel(an: AnaliseNivel, r: RascunhoNivel, cat: Catalogo): { fonte: string; escolha: string }[] {
  if (!an.classe) return [];
  const fonte = `Nível ${an.nivelDepois} (${an.classe.nome})`;
  const nomePoder = (id: string) => cat.poderes[id]?.nome ?? an.classe!.poderes.find((p) => p.id === id)?.nome ?? id;
  const h: { fonte: string; escolha: string }[] = [];
  h.push({ fonte, escolha: an.novaClasse ? `nova classe: ${an.classe.nome} (1º nível)` : `${an.classe.nome} ${an.ncDepois}º nível` });
  h.push({ fonte, escolha: `PV ${sinal(an.ganhoPv)}, PM ${sinal(an.ganhoPm)}` });
  const habs = an.habilidades.filter((x) => !x.melhora).map((x) => x.nome);
  if (habs.length) h.push({ fonte, escolha: `habilidades de classe → ${habs.join(', ')}` });
  if (an.ganhaPoder && r.poder?.id) {
    const daClasse = an.classe.poderes.some((p) => p.id === r.poder!.id);
    if (r.poder.id === 'aumento-de-atributo' && r.poder.atributo) h.push({ fonte, escolha: `poder Aumento de Atributo → +1 em ${NOME_ATRIBUTO[r.poder.atributo]}` });
    else h.push({ fonte, escolha: daClasse ? `poder ${nomePoder(r.poder.id)}` : `poder geral ${nomePoder(r.poder.id)} (no lugar de poder de ${an.classe.nome.toLowerCase()})` });
  }
  if (an.precisaCaminho) h.push({ fonte, escolha: `Caminho do arcanista → ${capitalizar(r.caminho)}` });
  if (an.precisaEscolas && r.escolas.length) h.push({ fonte, escolha: `escolas de magia → ${r.escolas.join(', ')}` });
  if (r.magias.length) h.push({ fonte, escolha: `magias → ${r.magias.map((id) => cat.magias[id]?.nome ?? id).join(', ')}` });
  if (r.pericias.length) h.push({ fonte, escolha: `perícias treinadas (Inteligência) → ${r.pericias.map((id) => cat.pericias.find((p) => p.id === id)?.nome ?? id).join(', ')}` });
  for (const e of an.escolhas) if (e.valor) h.push({ fonte, escolha: `${e.fonte} → ${opcoesDaEscolha(e, an.final, an.dDepois, cat).find((o) => o.id === e.valor)?.nome ?? e.valor}` });
  if (an.deus.precisa && cat.deuses[r.divindadeId]) h.push({ fonte, escolha: `divindade ${cat.deuses[r.divindadeId].nome} → ${r.concedidos.map(nomePoder2(cat)).join(', ') || 'devoto'}` });
  for (const hab of an.habilidades) {
    const t = r.notas[hab.id]?.trim();
    if (t) h.push({ fonte, escolha: `${hab.nome} → ${t}` });
  }
  return h;
}
const nomePoder2 = (cat: Catalogo) => (id: string) => cat.poderes[id]?.nome ?? id;

/** A ficha com o nível aplicado, o histórico e o registro para desfazer. Lança erro se a validação falhar. */
export function aplicarNivel(f: Ficha, rascunho: RascunhoNivel, cat: Catalogo): Ficha {
  const an = analisarNivel(f, rascunho, cat);
  const r: RascunhoNivel = {
    ...rascunho,
    magias: an.magiasNovas > 0 ? rascunho.magias : [],
    pericias: an.periciasNovas > 0 ? rascunho.pericias : [],
  };
  const v = validarNivel('resumo', an, r, f, cat);
  if (!v.ok) throw new Error(v.motivos.join(' '));
  const g = an.final;
  // PV/PM atuais acompanham o aumento do máximo (null = sempre no máximo)
  if (f.pvAtual !== null) g.pvAtual = Math.max(0, f.pvAtual + an.ganhoPv);
  if (f.pmAtual !== null) g.pmAtual = Math.max(0, f.pmAtual + an.ganhoPm);
  const reg: RegistroNivel = { nivel: an.nivelDepois, classe: r.classe, nivelClasse: an.ncDepois };
  if (an.ganhaPoder && r.poder?.id) reg.poder = { id: r.poder.id, ...(r.poder.atributo && r.poder.id === 'aumento-de-atributo' ? { atributo: r.poder.atributo } : {}) };
  if (r.magias.length) reg.magias = [...r.magias];
  if (r.pericias.length) reg.pericias = [...r.pericias];
  if (an.precisaEscolas && r.escolas.length) reg.escolas = [...r.escolas];
  if (an.precisaCaminho) reg.caminhoAnterior = f.caminhoArcanista;
  if (r.divindadeId !== f.divindadeId || r.concedidos.join() !== f.poderesConcedidos.join()) reg.divindadeAnterior = { id: f.divindadeId, concedidos: [...f.poderesConcedidos] };
  if (an.escolhas.some((e) => e.valor)) {
    const vagasAntes = (chave: string) => an.dAntes.poderes.escolhas.filter((e) => e.chave === chave).length;
    reg.escolhasPoder = Object.fromEntries([...new Set(an.escolhas.filter((e) => e.valor).map((e) => e.chave))].map((k) => [k, vagasAntes(k)]));
  }
  g.registroNiveis = [...(f.registroNiveis ?? []), reg];
  g.historico = [...(f.historico ?? []), ...historicoDoNivel(an, r, cat).map((h) => ({ nivel: an.nivelDepois, fonte: h.fonte, escolha: h.escolha }))];
  return g;
}

// ---------- desfazer ----------

/** O último nível registrado pelo assistente, se ainda for o último nível da ficha (nada mudou à mão desde então). */
export function ultimoNivelDesfazivel(f: Ficha, cat: Catalogo): RegistroNivel | null {
  const reg = f.registroNiveis?.at(-1);
  if (!reg || f.nivelManual !== null) return null;
  const niveis = niveisEfetivos(f, nivelTotal(f, cat.xpPorNivel));
  if (niveis.reduce((s, n) => s + n.nivel, 0) !== reg.nivel) return null;
  if ((niveis.find((n) => n.classe === reg.classe)?.nivel ?? 0) !== reg.nivelClasse) return null;
  if (reg.classe === f.classeId && reg.nivelClasse < 2) return null;
  return reg;
}

/** Remove o último nível ganho pelo assistente (usa o registro e o histórico). null = não há o que desfazer. */
export function desfazerUltimoNivel(f: Ficha, cat: Catalogo): Ficha | null {
  const reg = ultimoNivelDesfazivel(f, cat);
  if (!reg) return null;
  const dAntes = calcular(f, cat);
  const g = structuredClone(f);
  // níveis por classe
  const niveis = niveisEfetivos(f, reg.nivel).map((n) => ({ ...n }));
  const alvo = niveis.find((n) => n.classe === reg.classe)!;
  alvo.nivel -= 1;
  g.niveisClasse = niveis.filter((n) => n.nivel > 0);
  // poder do nível: sai a última entrada da classe com o mesmo id (de preferência a ganha neste nível)
  if (reg.poder) {
    const idx = indicesDaClasse(g, reg.classe).filter((i) => g.poderesClasse[i].id === reg.poder!.id);
    const alvoI = idx.find((i) => g.poderesClasse[i].nivel === reg.nivel) ?? idx.at(-1);
    if (alvoI !== undefined) g.poderesClasse.splice(alvoI, 1);
  }
  if (reg.magias?.length) g.magiasIds = g.magiasIds.filter((id) => !reg.magias!.includes(id));
  if (reg.pericias?.length) g.periciasExtras = g.periciasExtras.filter((id) => !reg.pericias!.includes(id));
  if (reg.escolas?.length) g.escolasMagia = [];
  // as escolhas dos poderes: ficam só as vagas que já existiam antes do nível
  for (const [k, n] of Object.entries(reg.escolhasPoder ?? {})) {
    const fica = (g.escolhasPoder?.[k] ?? []).slice(0, n);
    if (!g.escolhasPoder) break;
    if (fica.some(Boolean)) g.escolhasPoder[k] = fica;
    else delete g.escolhasPoder[k];
  }
  if (g.escolhasPoder && !Object.keys(g.escolhasPoder).length) delete g.escolhasPoder;
  if (reg.caminhoAnterior) g.caminhoArcanista = reg.caminhoAnterior;
  if (reg.divindadeAnterior) {
    g.divindadeId = reg.divindadeAnterior.id;
    g.poderesConcedidos = [...reg.divindadeAnterior.concedidos];
  }
  g.registroNiveis = (f.registroNiveis ?? []).slice(0, -1);
  if (!g.registroNiveis.length) delete g.registroNiveis;
  const prefixo = `Nível ${reg.nivel} (`;
  g.historico = (f.historico ?? []).filter((h) => !h.fonte.startsWith(prefixo));
  if (!g.historico.length) delete g.historico;
  // PV/PM atuais não passam do novo máximo
  const dDepois = calcular(g, cat);
  if (g.pvAtual !== null) g.pvAtual = Math.min(g.pvAtual, dDepois.pvMax.total);
  if (g.pmAtual !== null) g.pmAtual = Math.min(g.pmAtual, dDepois.pmMax.total);
  void dAntes;
  return g;
}

// ---------- XP ----------

/** XP do próximo nível e se a ficha já o alcançou (o botão "Subir de nível" fica em destaque). */
export function xpDoProximoNivel(f: Ficha, cat: Catalogo): { nivel: number; xp: number; alcancou: boolean } | null {
  const atual = nivelTotal(f, cat.xpPorNivel);
  if (atual >= 20) return null;
  const linha = cat.xpPorNivel.find((l) => l.nivel === atual + 1);
  return linha ? { nivel: linha.nivel, xp: linha.xp, alcancou: f.xp >= linha.xp } : null;
}
