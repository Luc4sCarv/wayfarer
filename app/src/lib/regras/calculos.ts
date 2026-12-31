import { atributoDeConjuracao, circuloDaClasse, classeBaseId, devotoDeQualquerDeus, escolheEscolas, magiaDaClasse, proibidaDevocao, recebeConcedidosDobro, temCaminhoArcanista } from './classes';
import { complicacaoAtiva, distincoesAtivas, limiteDivino, poderDaComplicacao, poderDistincaoAtivo } from './regrasDosLivros';
import type { OpcaoDeRaca, Prereq } from './tipos';
// Regras de Tormenta20 (Livro Básico). TypeScript puro, sem UI.
// Números de linha referem-se a Referencia_Tormenta20.md (seção do Livro Básico).
import { semRepetirAtributo } from './atributoUmaVez';
import { MAGIAS_DE_PODER, PERICIAS_DE_PODER, idsDePoderes } from './limites';
import { contaCondicoes, notaCondicao, rotuloCondicao } from './condicoesConta';
import { checarPrerequisitos, normalizar, racasDe, type CtxPrereq, type Mod } from './efeitos';
import { efeitosDoPoder, modDeEfeitos, type CtxMotor } from './motorEfeitos';
import { contaItens, daMagia } from './itensConta';
import { avancarDado, categoriaAlcance, dadoDaEmpunhadura } from './armaItem';
import { avisosHomebrew, catalogoComHomebrew, modDeHomebrew } from '../homebrew/catalogo';
import { avisosDeLivros } from '../livros/origem';
import { montarCalculo, semAcento } from './formato';
import { danoExtra, textoExtra } from '../dados';

/** inteiro de um campo de texto (vazio/inválido = 0) */
const inteiroTxt = (v: string | undefined): number => {
  const n = Number.parseInt((v ?? '').trim(), 10);
  return Number.isFinite(n) ? n : 0;
};
import { beneficiosDaOrigem, marcadosDaOrigem, periciasRepetidas } from './origem';
import { lerPoderEscolhido, poderesEscolhidos, type DefDePoder } from './poderEscolhido';
import { ARMAS_AGEIS, armaNaturalDeRaca, atributosDosPoderes, classesNaConta, contaPoderes, contaTormenta, type Escolha, fontesDaFicha, atributoDeMagiaDaRaca, circulosAbencoados, habilidadesDaRaca, habilidadesVisiveis, habilidadeVale, poderDaLinhagem, poderesNaConta, type Possuido } from './poderesConta';
import { escolhasEmFalta, textoDaFalta } from './escolhasDePoder';
import { calcularCompanheiro, companheiroNovo } from './companheiro';
import { restricoesDoDeus } from './restricoesDeus';
import { pecasDaFicha } from './emUso';
import { atributoDosItens, especificoDe, espacosDoMagico, magicosNaConta } from './magicos';
import { naForma } from './formaSelvagem';
import { NIVEL_MAX, niveisDePoder, niveisEfetivos, nivelPorXp, nivelTotal, patamar, slotsDePoder } from './niveis';
import {
  ATRIBUTOS,
  NOME_ATRIBUTO,
  type Arma,
  type AtaqueCalculado,
  type AtributoId,
  type Calculo,
  type Catalogo,
  type Classe,
  type Conjurador,
  type Derivados,
  type Efeito,
  type EquipEscolhido,
  type Ficha,
  type HabilidadeListada,
  type MagiaCalculada,
  type Parcela,
  type Passo,
  type Pendencia,
  type PericiaCalculada,
} from './tipos';

export { NIVEL_MAX, niveisDePoder, nivelPorXp };
const SIGLA: Record<AtributoId, string> = { for: 'For', des: 'Des', con: 'Con', int: 'Int', sab: 'Sab', car: 'Car' };

/** Modificador de Furtividade por tamanho (regras.json: tamanhos; p. 113). */
const FURTIVIDADE_TAMANHO: Record<string, number> = { minusculo: 5, pequeno: 2, medio: 0, grande: -2, enorme: -5, colossal: -10 };

/** Atributo-chave de magia por classe (texto de cada classe). Arcanista depende do Caminho. */
const ATRIBUTO_MAGIA: Record<string, AtributoId> = { bardo: 'car', clerigo: 'sab', druida: 'sab' };
const ATRIBUTO_CAMINHO: Record<string, AtributoId> = { bruxo: 'int', mago: 'int', feiticeiro: 'car' };

/** Divindades permitidas a classes que restringem (Devoto Fiel / Paladino). */
export const DEUSES_CLASSE: Record<string, string[]> = {
  // 'bem': o paladino do bem, sem divindade específica
  paladino: ['azgher', 'khalmyr', 'lena', 'lin-wu', 'marah', 'tanna-toh', 'thyatis', 'valkaria', 'bem'],
  druida: ['allihanna', 'megalokk', 'oceano'],
};

/** Efeitos de raça que o JSON não codifica. */
const RACA_EXTRA: Record<string, { penArmadura?: number }> = {
  golem: { penArmadura: -2 }, // Chassi: "penalidade de armadura –2"
};

/** Modificadores de melhorias e encantos (melhorias.json / itens-magicos.json; texto da descrição). */
export interface ModEquip {
  ataque?: number;
  dano?: number;
  defesa?: number;
  /** soma na penalidade de armadura (positivo reduz) */
  penalidade?: number;
  resistencia?: number;
  multCritico?: number;
  /** armadura pesada que ainda deixa aplicar este tanto de Destreza (ou do atributo usado no lugar) na Defesa */
  desNaPesada?: number;
}
export const MODS_EQUIP: Record<string, ModEquip> = {
  certeira: { ataque: 1 },
  pungente: { ataque: 2 },
  cruel: { dano: 1 },
  atroz: { dano: 2 },
  macica: { multCritico: 1 },
  formidavel: { ataque: 2, dano: 2 },
  magnifica: { ataque: 4, dano: 4 },
  reforcada: { defesa: 1, penalidade: -1 },
  ajustada: { penalidade: 1 },
  'sob-medida': { penalidade: 2 },
  selada: { resistencia: 1 },
  defensor: { defesa: 2 },
  defensora: { defesa: 2 },
  guardiao2: { defesa: 4 },
  protetor: { resistencia: 2 },
  // ~linhas 39534 (delicada) e 40098 (mitral)
  delicada: { desNaPesada: 1 },
  mitral: { penalidade: 2, desNaPesada: 2 },
};

/** "Alongada" (~linhas 36268, 36533, 36776). */
const ARMAS_ALONGADAS = new Set(['alabarda', 'lanca-montada', 'pique']);
/** "Ágil": serve à Acuidade com Arma sem ser leve (~linha 35469 e a descrição de cada arma). */

// ---------- Bônus posto à mão e notas da conta ----------

/** Bônus da ficha numa perícia (aba Perícias); o que vier torto da rede não entra. */
export function bonusManual(f: Ficha, pericia: string): Parcela[] {
  const b = f.bonusPericia?.[pericia];
  const valor = Math.trunc(Number(b?.valor));
  if (!Number.isFinite(valor) || !valor) return [];
  const nome = typeof b?.nome === 'string' ? b.nome.trim().slice(0, 40) : '';
  return [{ rotulo: nome || 'bônus manual', valor: Math.max(-99, Math.min(99, valor)) }];
}

/** Junta à conta o que não muda o número (o que não acumulou, lembretes). */
const comNotas = (c: Calculo, notas: readonly string[] | undefined): Calculo => (notas?.length ? { ...c, texto: `${c.texto}; ${notas.join('; ')}` } : c);

// ---------- Nível ----------

/** +2 (1º-6º), +4 (7º-14º), +6 (15º-20º). */
export function bonusTreino(nivel: number): number {
  return nivel >= 15 ? 6 : nivel >= 7 ? 4 : 2;
}


// ---------- Efeitos de raça ativos ----------

/** Lista plana de efeitos da raça, incluindo as opções marcadas nas "escolha". */
export function efeitosRacaAtivos(f: Ficha, cat: Catalogo): Efeito[] {
  return habilidadesDaRaca(f, cat).flatMap((h) => h.efeitos);
}

/** Quantidade de perícias e de poderes gerais que a raça pede para escolher. */
export function escolhasRaca(f: Ficha, cat: Catalogo): { pericias: number; poderes: number; bonus: number } {
  const raca = cat.racas[f.racaId];
  let pericias = 0;
  let poderes = 0;
  /** Deformidade: as perícias escolhidas ganham este bônus, sem treino */
  let bonus = 0;
  if (!raca) return { pericias, poderes, bonus };
  for (const e of efeitosRacaAtivos(f, cat)) {
    if (e.tipo === 'deformidade') {
      pericias += e.quantidade as number;
      bonus = e.valor as number;
    }
    if (e.tipo === 'pericia_escolha') pericias += e.quantidade as number;
    if (e.tipo === 'poder_escolha') poderes += e.quantidade as number;
  }
  // Humano, Versátil (p. 25), e Deformidade (16177-16187): uma das perícias pode virar um poder
  if (f.versatilTroca && (bonus || raca.habilidades.some((h) => h.id === 'versatil')) && pericias > 0) {
    pericias -= 1;
    poderes += 1;
  }
  return { pericias, poderes, bonus };
}

// ---------- Atributos ----------

/** Todos os poderes da ficha, para o que precisa deles antes da conta principal (atributos, Tormenta). */
export function possuidosDaFicha(f: Ficha, cat: Catalogo, slots: { id: string; classe?: string }[] = f.poderesClasse): Possuido[] {
  const saida: Possuido[] = [...f.poderesGerais, ...f.poderesConcedidos].map((id) => ({ id }));
  for (const s of slots) if (s.id) saida.push({ id: s.id, ...(s.classe ? { classe: s.classe } : {}) });
  for (const id of f.racaPoderes.filter(Boolean).slice(0, escolhasRaca(f, cat).poderes)) saida.push({ id });
  const daComplicacao = poderDaComplicacao(f, cat);
  if (daComplicacao) saida.push({ id: daComplicacao });
  const daLinhagem = poderDaLinhagem(f, cat);
  if (daLinhagem) saida.push({ id: daLinhagem });
  const origem = cat.origens[f.origemId];
  if (origem && !semOrigem(f, cat)) {
    for (const b of marcadosDaOrigem(f, origem, poderesNaConta(f))) {
      if (b.tipo === 'poder' && b.id) saida.push(possuidoDeOrigem(b.id, f, cat));
      if (b.tipo === 'escolhaPoder' && f.origemEscolhas[b.chave]) saida.push({ id: f.origemEscolhas[b.chave] });
    }
  }
  // o poder que uma habilidade deixa escolher (`poder_escolhido`)
  // duas voltas: o poder escolhido pode pedir outro por sua vez (Diferentão do kobold)
  for (let volta = 0; volta < 2; volta++) for (const e of poderesEscolhidos(f, cat, fontesDaFicha(f, cat, saida))) if (!saida.some((x) => x.id === e.id)) saida.push({ id: e.id, def: e.def, nivelClasse: e.nivelClasse, ...(e.classe ? { classe: e.classe } : {}) });
  return saida;
}

/** O poder de classe que uma origem dá (Heróis de Arton) não está nem nos gerais nem numa classe da ficha. */
function possuidoDeOrigem(id: string, f: Ficha, cat: Catalogo): Possuido {
  if (cat.poderes[id] || cat.origens[f.origemId]?.poder_unico?.id === id) return { id };
  const def = Object.values(cat.classes).flatMap((c) => c.poderes).find((p) => p.id === id);
  return def ? { id, def, nivelClasse: nivelTotal(f, cat.xpPorNivel) } : { id };
}

/** Golem: "você não tem direito a escolher uma origem" (15983-15986). Só em ficha que aceitou a F2b. */
export function semOrigem(f: Ficha, cat: Catalogo): boolean {
  return efeitosRacaAtivos(f, cat).some((e) => e.tipo === 'sem_origem');
}

export function calcularAtributos(f: Ficha, cat: Catalogo, slots: { id: string; atributo?: AtributoId; classe?: string }[] = f.poderesClasse): Record<AtributoId, Calculo> {
  const ef = efeitosRacaAtivos(f, cat);
  const dosPoderes = atributosDosPoderes(f, cat, possuidosDaFicha(f, cat, slots), nivelTotal(f, cat.xpPorNivel));
  const saida = {} as Record<AtributoId, Calculo>;
  const aumentos = slots.filter((p) => p.id === 'aumento-de-atributo');
  // itens mágicos em uso (acessórios e item específico) e manuais lidos
  const comMagicos = magicosNaConta(f) && f.itensNaConta === true;
  const usando = comMagicos
    ? pecasDaFicha(f, cat).filter((p) => p.vale).flatMap((p) => (p.tipo === 'magico' ? [p.id] : p.mods.filter((m) => cat.itensMagicos[m]?.base === p.id)))
    : [];
  const ligados = new Set(Array.isArray(f.efeitosLigados) ? f.efeitosLigados : []);
  const dosMagicos = (a: AtributoId): Parcela[] => {
    if (!comMagicos) return [];
    const item = atributoDosItens(cat, usando, a, ligados);
    const manual = Array.isArray(f.manuais) && f.manuais.includes(a) ? 1 : 0;
    return [...(item ? [{ rotulo: item.rotulo, valor: item.valor }] : []), ...(manual ? [{ rotulo: 'manual mágico', valor: manual }] : [])];
  };
  for (const a of ATRIBUTOS) {
    let porRaca = 0;
    for (const e of ef) {
      if (e.tipo === 'atributo' && e.atributo === a) porRaca += e.valor as number;
      if (e.tipo === 'atributo_escolha') {
        const excluir = (e.excluir as string[] | undefined) ?? [];
        const escolhidos = [...new Set(f.racaAtributos)].filter((x) => !excluir.includes(x)).slice(0, f.livroARisca === false ? undefined : (e.quantidade as number));
        if (escolhidos.includes(a)) porRaca += e.valor as number;
      }
    }
    saida[a] = montarCalculo(NOME_ATRIBUTO[a], [
      { rotulo: 'base', valor: f.atributosBase[a] },
      { rotulo: 'raça', valor: porRaca },
      { rotulo: 'aumentos de nível', valor: aumentos.filter((p) => p.atributo === a).length },
      ...dosPoderes[a],
      ...dosMagicos(a),
      { rotulo: 'outros', valor: f.atributosOutros[a] },
    ]);
  }
  return saida;
}

// ---------- Proficiências ----------

export const NOME_PROF: Record<string, string> = {
  armas_simples: 'Armas simples',
  armas_marciais: 'Armas marciais',
  armas_marciais_corpo: 'Armas marciais corpo a corpo',
  armas_marciais_distancia: 'Armas marciais à distância',
  armas_exoticas: 'Armas exóticas',
  armas_de_fogo: 'Armas de fogo',
  armaduras_leves: 'Armaduras leves',
  armaduras_pesadas: 'Armaduras pesadas',
  escudos: 'Escudos',
};

/** Armas citadas numa condição racial ("com machados, martelos e picaretas"). */
function armaCitada(arma: Arma, condicao: string): boolean {
  const nome = semAcento(arma.nome).toLowerCase();
  return condicao
    .replace(/^com /, '')
    .split(/,| e /)
    .map((t) => semAcento(t).toLowerCase().trim())
    .filter((t) => t.length > 3)
    .some((t) => nome.includes(t.replace(/s$/, '').slice(0, -1)));
}

// ---------- Magias por classe ----------

/** Atributo-chave de magia da classe (Arcanista depende do Caminho). */
export function atributoMagiaDe(classe: Classe, caminho: Ficha['caminhoArcanista']): AtributoId | null {
  return temCaminhoArcanista(classe) ? ATRIBUTO_CAMINHO[caminho] : (atributoDeConjuracao(classe) ?? ATRIBUTO_MAGIA[classeBaseId(classe)] ?? null);
}

/** Maior círculo que a classe lança no nível de classe (circulos_por_nivel do JSON). */
export function circuloMaximo(classe: Classe, nivelClasse: number): number {
  return circuloDaClasse(classe, nivelClasse);
}

/** Quantas magias a classe conhece no nível de classe (regra de cada classe; null = não conjura). */
export function magiasConhecidas(classe: Classe, nivelClasse: number, caminho: Ficha['caminhoArcanista']): number | null {
  if (!classe.magias || nivelClasse < 1) return null;
  const nivel = nivelClasse;
  const regra = classe.magias.conhecidas;
  if (regra) return regra.iniciais + (regra.a_cada ? Math.floor(nivel / regra.a_cada) - Math.floor(1 / regra.a_cada) : 0);
  if (classeBaseId(classe) === 'arcanista') {
    if (!temCaminhoArcanista(classe)) return 3 + (nivel - 1);
    return caminho === 'feiticeiro' ? 3 + Math.floor((nivel - 1) / 2) : caminho === 'mago' ? 4 + (nivel - 1) + (circuloMaximo(classe, nivel) - 1) : 3 + (nivel - 1);
  }
  if (classeBaseId(classe) === 'clerigo') return 3 + (nivel - 1);
  return 2 + Math.floor(nivel / 2); // bardo, druida
}

// ---------- Cálculo principal ----------

export function calcular(f: Ficha, catBase: Catalogo): Derivados {
  // homebrew da ficha (A5/Y12): cópia do catálogo com as entradas aprovadas/locais; o catálogo global não é alterado aqui
  const cat = catalogoComHomebrew(f, catBase);
  const avisos: string[] = [];
  /** Os mesmos avisos, etiquetados com o passo da criação a que pertencem (o assistente usa). */
  const pendencias: Pendencia[] = [];
  const avisar = (passo: Passo, texto: string, prereq = false) => {
    avisos.push(texto);
    pendencias.push(prereq ? { passo, texto, prereq: true } : { passo, texto });
  };
  const raca = cat.racas[f.racaId];
  const classe = cat.classes[f.classeId];
  const origem = cat.origens[f.origemId];
  const deus = cat.deuses[f.divindadeId];
  // os da F2b são contados por poderesConta.ts
  const efRaca = efeitosRacaAtivos(f, cat).filter((e) => e.regra !== 'f2b');
  const novas = poderesNaConta(f);
  const racaExtra = RACA_EXTRA[f.racaId] ?? {};

  // Nível: nível manual > soma dos níveis por classe (ficha com subida de nível) > XP.
  const nivelXp = nivelPorXp(f.xp, cat.xpPorNivel);
  const nivel = nivelTotal(f, cat.xpPorNivel);
  const metade = Math.floor(nivel / 2);
  // Níveis por classe (multiclasse; p. 35): a classe do 1º nível é f.classeId
  const niveisCl = niveisEfetivos(f, nivel).filter((n) => cat.classes[n.classe]);
  const nivelNaClasse = (id: string) => niveisCl.find((n) => classeBaseId(n.classe, cat) === classeBaseId(id, cat))?.nivel ?? 0;

  // Slots de poder de classe (um por nível de poder de cada classe) e aumentos de atributo
  const slotsLista = slotsDePoder(f, cat, niveisCl);
  const slotsPoderClasse = slotsLista.length;
  type SlotAtivo = { id: string; atributo?: AtributoId; classe: string; nivelPoder: number; nivelAdq?: number };
  const slotsAtivos: SlotAtivo[] = slotsLista.map((s) => {
    const e = s.indice >= 0 ? f.poderesClasse[s.indice] : undefined;
    return { id: e?.id ?? '', atributo: e?.atributo, classe: s.classe, nivelPoder: s.nivelPoder, nivelAdq: e?.nivel };
  });
  const atributos = calcularAtributos(f, cat, slotsAtivos);
  const attr = (a: AtributoId) => atributos[a].total;
  for (const n of niveisCl) {
    const nome = cat.classes[n.classe].nome;
    const meus = slotsAtivos.filter((s) => s.classe === n.classe);
    if (meus.filter((s) => s.id).length !== meus.length) avisar('classe', `Poderes de ${nome}: ${meus.length} a escolher (preenchidos: ${meus.filter((s) => s.id).length}).`);
  }
  const vistos = new Set<string>();
  for (const s of slotsAtivos) {
    if (s.id !== 'aumento-de-atributo') continue;
    if (!s.atributo) {
      avisar('classe', 'Aumento de Atributo: escolha o atributo.');
      continue;
    }
    const chave = `${s.atributo}:${patamar(s.nivelAdq ?? s.nivelPoder)}`;
    if (vistos.has(chave)) avisar('classe', `Aumento de Atributo repetido em ${NOME_ATRIBUTO[s.atributo]} no mesmo patamar.`);
    vistos.add(chave);
  }
  const porPatamar = new Set<string>();
  for (const s of slotsAtivos) {
    const grupo = s.id ? cat.poderes[s.id]?.um_por_patamar : undefined;
    if (!grupo) continue;
    const chave = `${grupo}:${patamar(s.nivelAdq ?? s.nivelPoder)}`;
    if (porPatamar.has(chave)) avisar('classe', `Só um ${grupo} no lugar de poder de classe por patamar (${cat.poderes[s.id].nome}).`);
    porPatamar.add(chave);
  }

  // ----- Equipamento -----
  const armaduraLevada = f.armadura && cat.armaduras[f.armadura.id] && cat.armaduras[f.armadura.id].tipo !== 'escudo' ? cat.armaduras[f.armadura.id] : undefined;
  const escudoLevado = f.escudo && cat.armaduras[f.escudo.id]?.tipo === 'escudo' ? cat.armaduras[f.escudo.id] : undefined;
  // guardado na mochila: pesa, mas não dá Defesa nem penalidade
  const armadura = f.armadura?.guardado ? undefined : armaduraLevada;
  // na Forma Selvagem o que está nas mãos some (o vestido, armadura inclusive, continua valendo)
  const recolhe = f.livroARisca !== false && naForma(f);
  const escudo = f.escudo?.guardado || recolhe ? undefined : escudoLevado;
  const somaMods = (e: EquipEscolhido | null | undefined, campo: keyof ModEquip) => (e?.mods ?? []).reduce((s, m) => s + (MODS_EQUIP[m]?.[campo] ?? 0), 0);
  let armaduraDefesa = armadura ? armadura.defesa + somaMods(f.armadura, 'defesa') : 0;
  let escudoDefesa = escudo ? escudo.defesa + somaMods(f.escudo, 'defesa') : 0;
  const penPeca = (p: { penalidade: number } | undefined, e: EquipEscolhido | null) => (p ? Math.min(0, p.penalidade + somaMods(e, 'penalidade')) : 0);
  let penArmaduraPeca = penPeca(armadura, f.armadura);
  let penEscudoPeca = penPeca(escudo, f.escudo);
  const resistenciaEquip = somaMods(f.armadura, 'resistencia') + somaMods(f.escudo, 'resistencia');
  const pesada = armadura?.tipo === 'pesada';
  /** "Seguir o livro à risca" (ligado por padrão): as regras automáticas do combate só valem com ele. */
  const livro = f.livroARisca !== false;

  const armas = f.armas.map((a) => ({ e: a, arma: cat.armas[a.id] })).filter((x): x is { e: EquipEscolhido; arma: Arma } => !!x.arma);

  // ----- Condições (condicoesConta.ts: a mais severa de cada efeito; nada com a regra desligada) -----
  const cond = contaCondicoes(f.condicoes, cat, livro);

  // ----- Perícias treinadas e poderes possuídos -----
  const treino = new Map<string, string[]>();
  const addTreino = (id: string, fonte: string) => treino.set(id, [...(treino.get(id) ?? []), fonte]);
  const poderesPossuidos: { id: string; origem: string; passo: Passo; classe?: string; nivelClasse?: number; def?: DefDePoder; emprestado?: { classe: string; nivel: number }; dado?: true }[] = [];

  if (classe) {
    for (const fixa of classe.pericias.fixas) if (typeof fixa === 'string') addTreino(fixa, 'classe');
    const ous = classe.pericias.fixas.filter((x): x is { ou: string[] } => typeof x !== 'string');
    const escolhasOu = f.classePericiaOu.filter((id) => ous.some((o) => o.ou.includes(id)));
    escolhasOu.forEach((id) => addTreino(id, 'classe'));
    if (escolhasOu.length < ous.length) avisar('pericias', `Escolha ${ous.length - escolhasOu.length} perícia(s) de classe (${ous.map((o) => o.ou.join(' ou ')).join('; ')}).`);
    const validas = f.classePericias.filter((id) => classe.pericias.escolha.opcoes.includes(id));
    validas.forEach((id) => addTreino(id, 'classe'));
    const q = classe.pericias.escolha.quantidade;
    if (validas.length !== q) avisar('pericias', `Perícias de classe: escolha ${q} (marcadas: ${validas.length}).`);
  } else avisar('classe', 'Escolha uma classe.');

  if (origem && !semOrigem(f, cat)) {
    const marcados = marcadosDaOrigem(f, origem, novas);
    const quantos = beneficiosDaOrigem(origem, novas);
    if (marcados.length !== quantos) avisar('origem', `Origem: escolha ${quantos} benefícios (marcados: ${marcados.length}).`);
    for (const b of marcados) {
      if (b.tipo === 'pericia' && b.id) addTreino(b.id, 'origem');
      if (b.tipo === 'escolhaPericia') {
        const id = f.origemEscolhas[b.chave];
        if (id) addTreino(id, 'origem');
        else avisar('origem', 'Origem: escolha a perícia livre.');
      }
      if (b.tipo === 'poder' && b.id) poderesPossuidos.push({ ...possuidoDeOrigem(b.id, f, cat), origem: `Origem (${origem.nome})`, passo: 'origem' });
      if (b.tipo === 'escolhaPoder') {
        const id = f.origemEscolhas[b.chave];
        if (id) poderesPossuidos.push({ id, origem: `Origem (${origem.nome})`, passo: 'origem' });
        else avisar('origem', `Origem: escolha o poder (${b.categoria}).`);
      }
    }
  }

  // benefício fixo com perícia já treinada: outra perícia de classe no lugar
  for (const t of periciasRepetidas(f, origem && !semOrigem(f, cat) ? origem : undefined, cat)) {
    const nome = cat.pericias.find((p) => p.id === t.pericia)?.nome ?? t.pericia;
    const outra = f.origemEscolhas[t.chave];
    if (outra && t.opcoes.includes(outra)) addTreino(outra, `origem (no lugar de ${nome})`);
    else if (t.opcoes.length) avisar('origem', `Origem: você já é treinado em ${nome}; escolha outra perícia de classe no lugar.`);
  }

  const escRaca = escolhasRaca(f, cat);
  const racaPer = f.racaPericias.filter(Boolean);
  if (!escRaca.bonus) racaPer.slice(0, escRaca.pericias).forEach((id) => addTreino(id, 'raça'));
  if (racaPer.length !== escRaca.pericias && (escRaca.pericias > 0 || racaPer.length > 0)) avisar('raca', `Raça: escolha ${escRaca.pericias} perícia(s) (marcadas: ${racaPer.length}).`);
  const racaPod = f.racaPoderes.filter(Boolean);
  racaPod.slice(0, escRaca.poderes).forEach((id) => poderesPossuidos.push({ id, origem: `Raça (${raca?.nome})`, passo: 'raca' }));
  const daLinhagem = poderDaLinhagem(f, cat);
  if (daLinhagem) poderesPossuidos.push({ id: daLinhagem, origem: 'Linhagem Rubra', passo: 'classe' });
  if (racaPod.length !== escRaca.poderes && (escRaca.poderes > 0 || racaPod.length > 0)) avisar('raca', `Raça: escolha ${escRaca.poderes} ${f.versatilTroca && f.livroARisca !== false && raca?.habilidades.some((h) => h.id === 'deformidade') ? 'poder(es) da Tormenta (Deformidade)' : 'poder(es) geral(is)'} (marcados: ${racaPod.length}).`);
  f.periciasExtras.forEach((id) => addTreino(id, 'extra'));
  if (attr('int') > 0 && f.periciasExtras.length < attr('int')) {
    avisar('pericias', `Inteligência ${attr('int')}: você ganha ${attr('int')} perícias treinadas extras (marcadas como "extra": ${f.periciasExtras.length}).`);
  }
  for (const e of efRaca) {
    if (e.tipo === 'atributo_escolha') {
      const excluir = (e.excluir as string[] | undefined) ?? [];
      const n = new Set(f.racaAtributos.filter((x) => !excluir.includes(x))).size;
      if (n !== (e.quantidade as number)) avisar('raca', `Raça: escolha ${e.quantidade} atributos diferentes para +${e.valor}${excluir.length ? ` (exceto ${excluir.join(', ')})` : ''}.`);
    }
  }
  if (raca) {
    const itens = [...raca.efeitos.map((e) => ({ e, k: '_raca' })), ...habilidadesVisiveis(raca, f.racaEscolhas).flatMap((h) => (h.efeitos ?? []).map((e) => ({ e, k: h.id })))];
    for (const { e, k } of itens) {
      if (e.tipo !== 'escolha') continue;
      const marcadas = f.racaEscolhas[k] ?? [];
      for (const i of marcadas) {
        const o = (e.opcoes as OpcaoDeRaca[])[i];
        for (const [outra, indices] of Object.entries(o?.impede ?? {})) {
          const batem = (f.racaEscolhas[outra] ?? []).filter((j) => indices.includes(j));
          const opcoes = itens.find((x) => x.k === outra && x.e.tipo === 'escolha')?.e.opcoes as OpcaoDeRaca[] | undefined;
          if (batem.length) avisar('raca', `Raça: ${o.rotulo} não combina com ${batem.map((j) => opcoes?.[j]?.rotulo ?? j).join(', ')}.`);
        }
      }
      if (marcadas.length !== (e.quantidade as number) && !(e.opcional && !marcadas.length)) avisar('raca', `Raça: faça a escolha de "${raca.habilidades.find((h) => h.id === k)?.nome ?? raca.nome}" (${e.quantidade}).`);
    }
  }

  const complicacao = complicacaoAtiva(f, cat);
  const poderExtra = poderDaComplicacao(f, cat);
  if (complicacao && f.complicacao?.poder && !poderExtra && cat.poderes[f.complicacao.poder] && !cat.poderes[f.complicacao.poder].faltando) {
    avisar('poderes', complicacao.nome + ': o poder extra não está ativo.');
  }
  if (poderExtra) poderesPossuidos.push({ id: poderExtra, origem: 'Complicação', passo: 'poderes' });
  f.poderesGerais.forEach((id) => poderesPossuidos.push({ id, origem: 'Poder geral', passo: 'poderes' }));
  f.poderesConcedidos.forEach((id) => poderesPossuidos.push({ id, origem: `Poder concedido (${deus?.nome ?? '?'})`, passo: 'divindade' }));
  for (const s of slotsAtivos) {
    if (!s.id) continue;
    const dona = cat.classes[s.classe];
    const daClasse = dona?.poderes.some((p) => p.id === s.id);
    poderesPossuidos.push({ id: s.id, origem: daClasse ? `Poder de ${dona?.nome}` : `Poder geral (no lugar de poder de ${dona?.nome})`, passo: 'classe', classe: s.classe, nivelClasse: nivelNaClasse(s.classe) });
  }

  // o poder que uma habilidade deixa escolher entra como os outros
  // (duas voltas: o escolhido pode dar outro por sua vez, como o Ex-Familiar do kobold)
  for (let volta = 0; volta < 2; volta++) for (const e of poderesEscolhidos(f, cat, fontesDaFicha(f, cat, poderesPossuidos))) {
    if (poderesPossuidos.some((p) => p.id === e.id)) continue;
    poderesPossuidos.push({ id: e.id, origem: e.de, passo: 'poderes', def: e.def, nivelClasse: e.nivelClasse, ...(e.classe ? { classe: e.classe } : {}), ...(e.emprestado ? { emprestado: e.emprestado } : {}), ...(e.dado ? { dado: e.dado } : {}) });
  }

  // ----- Poderes: lookup, contagem de Tormenta, efeitos -----
  const poderPorId = (id: string, classeId?: string) =>
    cat.poderes[id] ?? (classeId ? cat.classes[classeId]?.poderes.find((p) => p.id === id) : undefined) ?? niveisCl.map((n) => cat.classes[n.classe].poderes.find((p) => p.id === id)).find(Boolean);
  const idsPoderes = new Set(poderesPossuidos.map((p) => p.id));
  // as Deformidades contam como poderes da Tormenta (menos para o Carisma)
  const poderesTormenta = contaTormenta(f, cat, poderesPossuidos).contam;
  if (novas && escRaca.bonus && f.versatilTroca && racaPod.some((id) => cat.poderes[id]?.categoria !== 'tormenta')) avisar('raca', 'Deformidade: o poder trocado precisa ser um poder da Tormenta.');
  const attrFixo = (a: AtributoId) => attr(a) - atributos[a].parcelas.reduce((s, p) => s + (p.temporario ? p.valor : 0), 0);
  const circuloArcano = Math.max(0, ...niveisCl.filter((n) => cat.classes[n.classe].magias?.tradicao === 'arcana' && !cat.classes[n.classe].magias?.simuladas).map((n) => circuloMaximo(cat.classes[n.classe], n.nivel)));
  const ctxEf: CtxMotor = {
    nivel, nivelClasse: nivel, attr, attrFixo, pesada, poderesTormenta, devoto: !!f.divindadeId, classes: niveisCl.flatMap((n) => [n.classe, classeBaseId(n.classe, cat)]),
    raca: f.racaId, deus: f.divindadeId, treinado: (id) => treino.has(id), circuloArcano,
  };
  // ----- F2b: poderes, origem, raça, divindade -----
  const habilidadesDeClasse = new Set(niveisCl.flatMap((n) => cat.classes[n.classe].progressao.filter((l) => l.nivel <= n.nivel).flatMap((l) => l.habilidades)));
  // Autoconfiança (Car) e Couraceiro (Int, só de armadura): "você pode usar" o atributo na Defesa; sem escolha à mão vale o melhor
  const naArmaduraPesada = (a: AtributoId) => (!(livro && pesada) || (a === 'car' && idsPoderes.has('armadura-brilhante')) || (a === 'int' && idsPoderes.has('blindagem')) ? attr(a) : 0);
  const podeNaDefesa = classesNaConta(f) ? ([habilidadesDeClasse.has('autoconfianca') ? 'car' : '', idsPoderes.has('couraceiro') && armadura ? 'int' : ''].filter(Boolean) as AtributoId[]) : [];
  const atributoDefesa: AtributoId = f.atributoDefesa && ATRIBUTOS.includes(f.atributoDefesa) ? f.atributoDefesa
    : podeNaDefesa.reduce<AtributoId>((melhor, a) => (naArmaduraPesada(a) > naArmaduraPesada(melhor) ? a : melhor), 'des');
  const atributoDaPericia = (id: string): AtributoId => {
    const escolhido = f.atributoPericia?.[id];
    return escolhido && ATRIBUTOS.includes(escolhido) ? escolhido : (cat.pericias.find((p) => p.id === id)?.atributo ?? 'int');
  };
  const conta = contaPoderes({
    f, cat, ctx: ctxEf, fontes: fontesDaFicha(f, cat, poderesPossuidos), possuidos: idsPoderes, atributoDe: atributoDaPericia, habilidadesDeClasse, atributoDefesa,
    treinoSeFaltar: (id) => (treino.has(id) ? 0 : bonusTreino(nivel)),
    treinoDe: (id) => (treino.has(id) ? bonusTreino(nivel) : 0),
    profsDaClasse: (classe?.proficiencias ?? []).map((x) => (x === 'armas_martiais' ? 'armas_marciais' : x)),
  });
  for (const a of conta.avisos) avisar('poderes', a);
  // de onde veio cada escolha: a criação a mostra nesse passo; o que um poder escolhido pede segue o passo de quem o deu
  {
    const daRaca = new Set(habilidadesDaRaca(f, cat).map((h) => h.id));
    const passoDe = (e: Escolha, fundo = 0): Passo => {
      const id = e.chave.split(':')[0];
      if (habilidadesDeClasse.has(id)) return 'classe';
      if (daRaca.has(id)) return 'raca';
      if (id === 'deus') return 'divindade';
      const quemDeu = fundo < 4 ? conta.escolhas.find((x) => x !== e && x.de === 'poder' && x.valor.split(':').pop() === id) : undefined;
      return quemDeu ? passoDe(quemDeu, fundo + 1) : (poderesPossuidos.find((p) => p.id === id)?.passo ?? 'poderes');
    };
    for (const e of conta.escolhas) e.passo = passoDe(e);
  }
  for (const t of conta.treina) addTreino(t.pericia, t.fonte);
  // ----- Itens em uso (F2a): só quando a ficha os aceitou na conta -----
  const itens = f.itensNaConta === true ? contaItens(f, cat, ctxEf, conta) : null;
  if (itens) {
    armaduraDefesa = armadura ? armadura.defesa + itens.corpo('defesa', 'armadura') : 0;
    escudoDefesa = escudo ? escudo.defesa + itens.corpo('defesa', 'escudo') : 0;
    penArmaduraPeca = armadura ? Math.min(0, armadura.penalidade + itens.corpo('pen', 'armadura')) : 0;
    penEscudoPeca = escudo ? Math.min(0, escudo.penalidade + itens.corpo('pen', 'escudo')) : 0;
  }
  // Cinto do campeão: o bônus da Torcida ligada sobe para +3
  const comTorcida = !!itens?.torcida && (f.efeitosLigados ?? []).some((c) => c.startsWith('poder|torcida|'));
  const torcida: Parcela[] = comTorcida ? [{ rotulo: `${itens!.torcida} (Torcida)`, valor: 1 }] : [];
  // Cota élfica: armadura pesada que deixa somar Destreza como a leve
  const pesadaNaDefesa = pesada && !itens?.comoLeve;
  if (itens?.semCuraMagica) avisar('equipamento', `${itens.semCuraMagica} na mão: você não recupera PV por cura mágica.`);
  /** parcelas dos itens num alvo (vazio sem itens na conta) */
  const dosItens = (alvo: string): Parcela[] => itens?.alvo(alvo).parcelas ?? [];

  const mods: { fonte: string; mod: Mod }[] = [];
  // o que as classes novas substituem sai da conta de antes
  const deAntes = (l: readonly Efeito[]) => (classesNaConta(f) ? l.filter((e) => e.regra !== 'ate-classes') : l);
  for (const p of poderesPossuidos) {
    const efeitos = deAntes(efeitosDoPoder(cat, p.id));
    if (efeitos.length) mods.push({ fonte: poderPorId(p.id, p.classe)?.nome ?? p.def?.nome ?? p.id, mod: modDeEfeitos(efeitos, { ...ctxEf, nivelClasse: p.nivelClasse ?? nivel }) });
    else {
      const hb = modDeHomebrew(cat.poderes[p.id]);
      if (hb) mods.push({ fonte: cat.poderes[p.id].nome, mod: hb });
    }
  }
  for (const n of niveisCl) {
    const cl = cat.classes[n.classe];
    const idsHab = new Set<string>();
    for (const l of cl.progressao) if (l.nivel <= n.nivel) l.habilidades.forEach((h) => idsHab.add(h));
    for (const hid of idsHab) {
      const hab = cl.habilidades.find((h) => h.id === hid);
      if (hab?.efeitos?.length) mods.push({ fonte: hab.nome, mod: modDeEfeitos(deAntes(hab.efeitos), { ...ctxEf, nivelClasse: n.nivel }) });
    }
  }
  const tem = (id: string) => idsPoderes.has(id);
  // Encouraçado (~linha 33290): +2 a mais por outro poder que o tenha como pré-requisito
  if (livro && pesada && tem('encouracado')) {
    const extras = [...idsPoderes].filter((id) => poderPorId(id, poderesPossuidos.find((x) => x.id === id)?.classe)?.prerequisitos.some((p) => /PODER Encouraçado/.test(JSON.stringify(p)))).length;
    if (extras) mods.push({ fonte: 'Encouraçado', mod: { defesa: 2 * extras } });
  }
  /** uma parcela por poder ou habilidade, para a pessoa ver de onde vem cada ponto */
  const dosPoderes = (k: 'pv' | 'pm' | 'defesa' | 'deslocamento' | 'dano' | 'danoFogo' | 'ataque'): Parcela[] =>
    mods.flatMap((m) => (m.mod[k] ? [{ rotulo: m.fonte, valor: m.mod[k]!, ...(m.mod.porAtributo?.[k] ? { de: m.mod.porAtributo[k] } : {}) }] : []));
  /** o que já vem de um atributo (positivo) */
  const de = (atributo: AtributoId, valor = attr(atributo)): Pick<Parcela, 'de'> => (valor > 0 ? { de: { atributo, parte: valor } } : {});
  /** a característica sem atributo repetido; a ficha diz o que ficou de fora */
  const calculoSemRepetir = (nome: string, parcelas: Parcela[], sinal = false): Calculo => {
    const r = semRepetirAtributo(parcelas);
    return comNotas(montarCalculo(nome, r.parcelas, sinal), r.notas);
  };

  // ----- Proficiências -----
  // os JSONs de classe escrevem "armas_martiais" (erro de grafia de armas_marciais): normalizado aqui
  const profs = (classe?.proficiencias ?? []).map((x) => (x === 'armas_martiais' ? 'armas_marciais' : x));
  for (const m of mods) m.mod.profs?.forEach((p) => profs.push(p));
  for (const e of efRaca) if (e.tipo === 'proficiencia' && e.grupo && !e.condicao) profs.push(e.grupo as string);
  profs.push(...conta.profs);
  const proficienteArmadura = !armadura || profs.includes(armadura.tipo === 'leve' ? 'armaduras_leves' : 'armaduras_pesadas');
  const proficienteEscudo = !escudo || profs.includes('escudos');

  // ----- Carga (p. 35, ~linha 35215) -----
  const forca = conta.cargaPorDes ? Math.max(attr('for'), attr('des')) : attr('for');
  const cargaDosItens = dosItens('carga').reduce((s, p) => s + p.valor, 0);
  const limiteCarga = 10 + (forca >= 0 ? 2 * forca : forca) + cargaDosItens + conta.alvo('carga').reduce((s, p) => s + p.valor, 0);
  /** espaços de uma linha, com o desconto das melhorias (discreto, mitral): nunca abaixo de 1 */
  // Inventário Organizado: o que ocupa meio espaço passa a ocupar um quarto (33305-33312)
  const miudo = (n: number) => (conta.meioEspaco && n === 0.5 ? 0.25 : n);
  const espacosDe = (chave: string, base: number) => miudo(Math.max(Math.min(base, 1), base - (itens?.espacosMenos.get(chave) ?? 0)));
  const inventario: Derivados['inventario'] = [];
  // o item mágico específico tem nome próprio
  const nomeDaPeca = (base: { id: string; nome: string }, mods: readonly unknown[] | undefined) => (magicosNaConta(f) ? especificoDe(cat, base.id, mods)?.nome : undefined) ?? base.nome;
  for (const { e, arma } of armas) inventario.push({ nome: nomeDaPeca(arma, e.mods), espacos: espacosDe(`arma:${f.armas.indexOf(e)}`, arma.espacos ?? 0), qtd: 1, magico: false });
  if (armaduraLevada) inventario.push({ nome: nomeDaPeca(armaduraLevada, f.armadura!.mods), espacos: espacosDe('armadura', armaduraLevada.espacos), qtd: 1, magico: false });
  if (escudoLevado) inventario.push({ nome: nomeDaPeca(escudoLevado, f.escudo!.mods), espacos: espacosDe('escudo', escudoLevado.espacos), qtd: 1, magico: false });
  for (const [indice, it] of f.itens.entries()) {
    // consumido até o fim: some da mochila (a linha fica na ficha, para desfazer ou repor)
    if (it.quantidade === 0) continue;
    // pergaminhos ocupam meio espaço, como as poções (69973)
    if (it.magico && it.id === 'pergaminho') inventario.push({ nome: `Pergaminho de ${(cat.magias[it.magia ?? ''] as { nome?: string } | undefined)?.nome ?? '?'}`, espacos: miudo(0.5), qtd: it.quantidade, magico: true });
    else if (it.magico) {
      const im = cat.itensMagicos[it.id];
      if (im) inventario.push({ nome: im.nome, espacos: miudo(espacosDoMagico(cat, im)), qtd: it.quantidade, magico: true });
    } else {
      const i = cat.itens[it.id];
      if (i) inventario.push({ nome: i.nome, espacos: espacosDe(`item:${indice}`, i.espacos ?? 0), qtd: it.quantidade, magico: false, id: it.id });
    }
  }
  for (const it of f.itensLivres) inventario.push({ nome: it.nome, espacos: miudo(it.espacos), qtd: it.quantidade, magico: false });
  const usados = inventario.reduce((s, i) => s + i.espacos * i.qtd, 0);
  const sobrecarregado = usados > limiteCarga;
  const excedeMaximo = usados > limiteCarga * 2;
  if (excedeMaximo) avisar('equipamento', 'Carga acima do dobro do limite: não é possível carregar tanto.');

  // Penalidade de armadura: armadura + escudo acumulam; Chassi (golem); sobrecarga –5.
  // a condição Sobrecarregado marcada à mão é a mesma da carga: entra uma vez só
  const penCondicao = sobrecarregado ? null : cond.penArmadura;
  const penDosItens = dosItens('pen');
  const somaPenItens = penDosItens.reduce((s, p) => s + p.valor, 0);
  const penArmaduraBase = penArmaduraPeca + penEscudoPeca + (racaExtra.penArmadura ?? 0) + efRaca.reduce((s, e) => s + (e.tipo === 'penalidade_armadura' ? Number(e.valor) || 0 : 0), 0) + (sobrecarregado ? -5 : 0) + somaPenItens;
  const penArmadura = penArmaduraBase + (penCondicao?.valor ?? 0);
  // Peça sem proficiência: sua penalidade vale para todas as perícias de For e Des (p. 144)
  const penNaoProf = (!proficienteArmadura ? penArmaduraPeca : 0) + (!proficienteEscudo ? penEscudoPeca : 0);

  // ----- Bônus de perícia -----
  const bonusPericia = new Map<string, Parcela[]>();
  const addBonus = (id: string, rotulo: string, valor: number, de?: Parcela['de']) => {
    if (!valor) return;
    bonusPericia.set(id, [...(bonusPericia.get(id) ?? []), { rotulo, valor, ...(de ? { de } : {}) }]);
  };
  const notasRaca: string[] = [];
  const sentidos: string[] = [];
  for (const e of efRaca) {
    if (e.tipo === 'pericia_bonus') {
      if (e.condicao) notasRaca.push(`+${e.valor} em ${e.pericia} (${String(e.condicao)})`);
      else addBonus(e.pericia as string, 'raça', e.valor as number);
    } else if (e.tipo === 'sentido') sentidos.push(String(e.sentido).replace(/_/g, ' '));
    else if (e.tipo === 'imunidade') notasRaca.push(`imunidade: ${String(e.alvo)}`);
    else if (e.tipo === 'reducao_dano') notasRaca.push(`redução de dano ${e.valor} (${String(e.dano)})`);
    else if (e.tipo === 'resistencia') {
      if (e.condicao || !['fortitude', 'reflexos', 'vontade'].includes(e.teste as string)) notasRaca.push(`+${e.valor} em ${String(e.teste)} (${String(e.condicao ?? '')})`);
      else addBonus(e.teste as string, 'raça', e.valor as number);
    } else if (e.tipo === 'deslocamento' && e.modo !== 'terrestre') {
      // "todas as formas de deslocamento": voo, natação e afins sofrem a mesma condição
      const q = cond.deslocamento(e.valor_m as number, sobrecarregado, efRaca.some((x) => x.tipo === 'ignora_penalidade_deslocamento'));
      notasRaca.push(`deslocamento de ${e.modo}: ${q ? `${q.total} m (${q.condicao})` : `${e.valor_m} m`}`);
    }
    else if (e.tipo === 'defesa' && e.condicao) notasRaca.push(`+${e.valor} na Defesa (${String(e.condicao)})`);
    else if (e.tipo === 'concede_magia') notasRaca.push(`magia racial: ${e.magia}`);
  }
  if (!itens) {
    for (const peca of [armadura, escudo]) for (const e of peca?.efeitos ?? []) if (e.tipo === 'resistencia') addBonus(e.teste as string, peca!.nome.toLowerCase(), e.valor as number);
    for (const s of ['fortitude', 'reflexos', 'vontade']) addBonus(s, 'equipamento', resistenciaEquip);
  }
  for (const m of mods) for (const [per, v] of Object.entries(m.mod.pericias ?? {})) addBonus(per, m.fonte, v, m.mod.porAtributo?.[`pericia:${per}`]);
  if (escRaca.bonus) for (const id of racaPer.slice(0, escRaca.pericias)) addBonus(id, 'Deformidade', escRaca.bonus);
  const tamanho = conta.tamanho ?? (efRaca.filter((e) => e.tipo === 'tamanho').pop()?.tamanho as string | undefined) ?? raca?.tamanho ?? 'medio';
  addBonus('furtividade', 'tamanho', FURTIVIDADE_TAMANHO[tamanho] ?? 0);

  // Estilo de Arma e Escudo (~linha 33000): o bônus do escudo aumenta em +2 (e é a RD do Bloqueio com Escudo)
  const estiloDeEscudo = livro && escudo && tem('estilo-de-arma-e-escudo') ? 2 : 0;
  const bonusDoEscudo = escudoDefesa ? escudoDefesa + estiloDeEscudo : 0;

  // ----- Perícias -----
  const globais = f.globais ?? {};
  const ehResistencia = (id: string) => id === 'fortitude' || id === 'reflexos' || id === 'vontade';
  const pericias: PericiaCalculada[] = cat.pericias.map((p) => {
    const atrEscolhido = f.atributoPericia?.[p.id];
    // "pode usar Des em vez de For": vale o melhor, a não ser que a pessoa tenha escolhido à mão
    const troca = conta.atributoPericia[p.id];
    const atr: AtributoId = atrEscolhido && ATRIBUTOS.includes(atrEscolhido) ? atrEscolhido : troca && attr(troca.atributo) > attr(p.atributo) ? troca.atributo : p.atributo;
    const fontes = treino.get(p.id) ?? [];
    const treinada = fontes.length > 0;
    const baseForDes = p.atributo === 'for' || p.atributo === 'des';
    // Acrobático e Sombrio: a penalidade do item encantado não vale nesta perícia (a das outras peças continua)
    const semDe = itens?.semPenalidadePericia.get(p.id);
    const fora = semDe ? (semDe.has('armadura') ? penArmaduraPeca : 0) + (semDe.has('escudo') ? penEscudoPeca : 0) : 0;
    const foraNaoProf = semDe ? (semDe.has('armadura') && !proficienteArmadura ? penArmaduraPeca : 0) + (semDe.has('escudo') && !proficienteEscudo ? penEscudoPeca : 0) : 0;
    const pen = p.penalidade_armadura ? penArmaduraBase - fora : baseForDes ? penNaoProf - foraNaoProf : 0;
    const penCond = p.penalidade_armadura ? penCondicao : null;
    const daCondicao = cond.pericia(p.id, atr);
    const parcelas: Parcela[] = [
      { rotulo: 'metade do nível', valor: metade },
      { rotulo: SIGLA[atr], valor: attr(atr) },
      { rotulo: 'treino', valor: treinada ? bonusTreino(nivel) : 0 },
      // a penalidade de outro item (casaco longo) aparece à parte, com o nome dele
      { rotulo: 'pen. armadura', valor: p.penalidade_armadura ? pen - somaPenItens : pen },
      ...(p.penalidade_armadura ? penDosItens.map((x) => ({ rotulo: `pen. armadura (${x.rotulo})`, valor: x.valor })) : []),
      ...torcida,
      ...(penCond ? [{ rotulo: `pen. armadura (${rotuloCondicao(penCond)})`, valor: penCond.valor }] : []),
      ...(bonusPericia.get(p.id) ?? []),
      ...conta.alvo(`pericia:${p.id}`),
      // Solidez: o bônus do escudo vale também nas resistências
      ...(conta.escudoResistencia && bonusDoEscudo && ehResistencia(p.id) ? [{ rotulo: conta.escudoResistencia, valor: bonusDoEscudo }] : []),
      ...dosItens(`pericia:${p.id}`),
      ...bonusManual(f, p.id),
      ...(daCondicao ? [{ rotulo: rotuloCondicao(daCondicao), valor: daCondicao.valor, condicao: true }] : []),
      { rotulo: 'globais', valor: ehResistencia(p.id) ? (globais.resistencias ?? 0) : (globais.pericias ?? 0) },
    ];
    const nomeExib = p.id === 'oficio' && f.oficioEspecializacao ? `Ofício (${f.oficioEspecializacao})` : p.nome;
    return {
      id: p.id,
      nome: nomeExib,
      atributo: atr,
      atributoPadrao: p.atributo,
      treinada,
      fontesTreino: [...new Set(fontes)],
      somenteTreinada: p.somente_treinada,
      utilizavel: !p.somente_treinada || treinada || !!conta.semTreino || conta.semTreinoEm.has(p.id),
      penalidadeArmadura: pen + (penCond?.valor ?? 0),
      calculo: comNotas(calculoSemRepetir(nomeExib, parcelas, true), itens?.alvo(`pericia:${p.id}`).notas),
    };
  });
  // Palpite Fundamentado, Detetive: ligado, o teste usa a conta de outra perícia
  for (const t of conta.trocas) {
    const origemDaTroca = pericias.find((p) => p.id === t.para);
    if (!origemDaTroca) continue;
    for (const p of pericias) {
      if (p.id === t.para || !(t.pericias.includes(p.id) || t.atributos.includes(p.atributo))) continue;
      if (t.seMelhor && origemDaTroca.calculo.total <= p.calculo.total) continue;
      p.calculo = { ...origemDaTroca.calculo, texto: `${p.nome} com ${origemDaTroca.nome} (${t.rotulo}): ${origemDaTroca.calculo.texto}` };
      p.utilizavel = true;
    }
  }
  // Indefeso: "falha automaticamente em testes de Reflexos" (não é número: fica escrito na conta)
  if (cond.falhaReflexos) {
    const r = pericias.find((p) => p.id === 'reflexos');
    if (r) r.calculo = { ...r.calculo, texto: `${r.calculo.texto}; ${cond.falhaReflexos}: falha automática` };
  }
  const periciaPorId = (id: string) => pericias.find((p) => p.id === id)!;

  // ----- Magias: conjurador -----
  // Cada classe que conjura tem o seu atributo-chave, círculo máximo e magias conhecidas (pelo nível NA CLASSE).
  /** o que aumenta a CD de todas as magias da classe (Arte Mágica, Liturgia) */
  const cdDaClasse = (classe: string) => conta.cdMagia.filter((x) => !x.escolas && !x.magias && !x.teste && (!x.tradicao || x.tradicao === cat.classes[classe]?.magias?.tradicao) && (!x.classe || classeBaseId(x.classe, cat) === classeBaseId(classe, cat)));
  // Tradição Perdida (Heróis de Arton): o PM de uma classe conjuradora vem do atributo escolhido (até 6, +2 por
  // patamar acima de iniciante, sem aumento temporário); a Aprimorada troca também o atributo-chave
  const comMagias = niveisCl.filter((n) => cat.classes[n.classe].magias && !cat.classes[n.classe].magias?.simuladas).map((n) => n.classe);
  const tradicaoPerdida = conta.tradicaoPerdida && comMagias.length ? { atributo: conta.tradicaoPerdida.atributo, classe: comMagias.includes(conta.tradicaoPerdida.classe) ? conta.tradicaoPerdida.classe : comMagias[0], teto: 6 + 2 * (nivel >= 17 ? 3 : nivel >= 11 ? 2 : nivel >= 5 ? 1 : 0) } : null;
  const conjuradores: Conjurador[] = niveisCl
    .filter((n) => cat.classes[n.classe].magias)
    .map((n) => {
      const cl = cat.classes[n.classe];
      const atr = tradicaoPerdida?.classe === cl.id && idsPoderes.has('tradicao-perdida-aprimorada') ? tradicaoPerdida.atributo : atributoDeMagiaDaRaca(f, cat, cl.magias!.tradicao, atributoMagiaDe(cl, f.caminhoArcanista), attr);
      return {
        classe: cl.id,
        nivelClasse: n.nivel,
        tradicao: cl.magias!.tradicao,
        atributo: atr,
        circuloMax: circuloMaximo(cl, n.nivel),
        conhecidas: magiasConhecidas(cl, n.nivel, f.caminhoArcanista),
        cd: atr ? 10 + metade + attr(atr) + daMagia(itens?.magia, 'cd', { classe: classeBaseId(cl), tradicao: cl.magias!.tradicao }, livro).reduce((s, x) => s + x.valor, 0) + cdDaClasse(cl.id).reduce((s, x) => s + x.valor, 0) : null,
      };
    });
  for (const c of conjuradores) {
    const limite = limiteDivino(deus, c.tradicao);
    if (limite !== undefined && c.circuloMax > limite) {
      avisar('magias', deus!.nome + ' (status divino ' + limite + '): o limite de magias divinas é o ' + limite + 'º círculo.');
    }
  }
  const conjurador = conjuradores[0];
  const atributoMagia: AtributoId | null = conjurador?.atributo ?? null;
  const circuloMax = conjuradores.length ? Math.max(...conjuradores.map((c) => c.circuloMax)) : 0;
  const conhecidas: number | null = conjuradores.length ? conjuradores.reduce((s, c) => s + (c.conhecidas ?? 0), 0) : null;

  // ----- PV / PM -----
  // Dom da Esperança: Sabedoria no lugar de Constituição em todos os níveis
  const atributoPv: AtributoId = conta.atributoPv?.atributo ?? 'con';
  const rotuloPv = conta.atributoPv ? `${SIGLA[atributoPv]} (${conta.atributoPv.fonte})` : 'Con';
  const con = attr(atributoPv);
  let pvMax: Calculo;
  let pmMax: Calculo;
  if (classe) {
    // Multiclasse (~17776): o 1º nível da classe inicial dá o PV inicial; o 1º nível de uma nova classe já dá o PV de um nível subsequente.
    const porNivelDe = (c: Classe) => Math.max(1, c.pv.por_nivel + con); // ao menos 1 PV por nível (~17760)
    const unica = niveisCl.length === 1;
    const pv: Parcela[] = [
      { rotulo: 'classe (1º nível)', valor: classe.pv.inicial },
      { rotulo: `${rotuloPv} (1º nível)`, valor: con, ...de(atributoPv, con) },
      { rotulo: `de classe (${nivelNaClasse(classe.id) - 1} ${nivelNaClasse(classe.id) - 1 === 1 ? 'nível' : 'níveis'} × (${classe.pv.por_nivel} + ${SIGLA[atributoPv]}, mín. 1))`, valor: (nivelNaClasse(classe.id) - 1) * porNivelDe(classe) },
    ];
    for (const n of niveisCl.slice(1)) {
      const cl = cat.classes[n.classe];
      pv.push({ rotulo: `de ${cl.nome} (${n.nivel} ${n.nivel === 1 ? 'nível' : 'níveis'} × (${cl.pv.por_nivel} + ${SIGLA[atributoPv]}, mín. 1))`, valor: n.nivel * porNivelDe(cl) });
    }
    for (const e of efRaca) if (e.tipo === 'pv') pv.push({ rotulo: 'raça', valor: (e.nivel1 as number) + (e.por_nivel as number) * (nivel - 1) });
    pv.push(...dosPoderes('pv'), ...conta.alvo('pv'), ...dosItens('pv'), { rotulo: 'outros', valor: f.outrosPv });
    pvMax = calculoSemRepetir('PV máx.', pv);
    const pm: Parcela[] = unica
      ? [{ rotulo: `de classe (${nivel} ${nivel === 1 ? 'nível' : 'níveis'} × ${classe.pm_por_nivel})`, valor: nivel * classe.pm_por_nivel }]
      : niveisCl.map((n) => ({ rotulo: `de ${cat.classes[n.classe].nome} (${n.nivel} ${n.nivel === 1 ? 'nível' : 'níveis'} × ${cat.classes[n.classe].pm_por_nivel})`, valor: n.nivel * cat.classes[n.classe].pm_por_nivel }));
    for (const c of conjuradores) if (tradicaoPerdida?.classe === c.classe) pm.push({ rotulo: `${SIGLA[tradicaoPerdida.atributo]} (Tradição Perdida)`, valor: Math.min(tradicaoPerdida.teto, attrFixo(tradicaoPerdida.atributo)), ...de(tradicaoPerdida.atributo) });
    else if (c.atributo && !cat.classes[c.classe].magias?.simuladas) pm.push({ rotulo: `${SIGLA[c.atributo]} (atributo-chave)`, valor: attr(c.atributo), ...de(c.atributo) });
    if (deus?.status_divino && niveisCl.some((n) => recebeConcedidosDobro(cat.classes[n.classe]))) {
      pm.push({ rotulo: 'Devoção a ' + deus.nome, valor: Math.min(nivel, 1 + deus.status_divino) });
    }
    for (const e of efRaca) if (e.tipo === 'pm') pm.push({ rotulo: 'raça', valor: (e.por_nivel as number) * nivel });
    pm.push(...dosPoderes('pm'), ...conta.alvo('pm'), ...dosItens('pm'), { rotulo: 'outros', valor: f.outrosPm });
    pmMax = calculoSemRepetir('PM máx.', pm);
  } else {
    pvMax = montarCalculo('PV máx.', [{ rotulo: '', valor: f.outrosPv }]);
    pmMax = montarCalculo('PM máx.', [{ rotulo: '', valor: f.outrosPm }]);
  }

  // ----- Defesa (~linha 29819) -----
  const defRaca = efRaca.filter((e) => e.tipo === 'defesa' && !e.condicao).reduce((s, e) => s + (e.valor as number), 0);
  const atributoCheio = f.defesaSomaAtributo === false ? 0 : attr(atributoDefesa);
  // Armadura pesada (~linha 37113): não se aplica a Destreza, nem o atributo que Autoconfiança (~25281) ou Couraceiro (~23524)
  // põem no lugar dela. Armadura Brilhante (Car) e Blindagem (Int) permitem; outro atributo escolhido à mão continua.
  const temHabilidade = (id: string) => niveisCl.some((n) => cat.classes[n.classe].progressao.some((l) => l.nivel <= n.nivel && l.habilidades.includes(id)));
  const bloqueado =
    atributoDefesa === 'des' ||
    (atributoDefesa === 'car' && temHabilidade('autoconfianca') && !tem('armadura-brilhante')) ||
    (atributoDefesa === 'int' && tem('couraceiro') && !tem('blindagem'));
  let atributoAplicado = atributoCheio;
  if (livro && pesadaNaDefesa && bloqueado) {
    const limite = itens ? itens.desNaPesada : Math.max(0, ...(f.armadura?.mods ?? []).map((m) => MODS_EQUIP[m]?.desNaPesada ?? 0));
    atributoAplicado = Math.max(0, Math.min(atributoCheio, limite));
  }
  for (const b of conta.interruptores) if (b.fonte === cat.poderes['bloqueio-com-escudo']?.nome) b.resumo = bonusDoEscudo ? `redução de dano ${bonusDoEscudo} (bônus do escudo)` : 'precisa de um escudo em uso';
  const rdBloqueio = conta.rdEscudo && bonusDoEscudo ? { valor: bonusDoEscudo, fonte: `${conta.rdEscudo} (bloqueando)` } : null;
  let defesa = calculoSemRepetir('Defesa', [
    { rotulo: '', valor: 10 },
    // com armadura pesada só entra na conta o que a parcela de baixo deixa
    { rotulo: SIGLA[atributoDefesa], valor: atributoCheio, ...de(atributoDefesa, atributoAplicado) },
    { rotulo: `armadura pesada (${atributoAplicado ? `só ${atributoAplicado} de` : 'sem'} ${SIGLA[atributoDefesa]})`, valor: atributoAplicado - atributoCheio },
    { rotulo: 'armadura', valor: armaduraDefesa },
    // braceletes: contam como armadura e não somam com ela
    ...(itens?.bracelete ? [{ rotulo: itens.bracelete.fonte, valor: Math.max(0, itens.bracelete.valor - (armadura ? armaduraDefesa : 0)) }] : []),
    ...torcida,
    { rotulo: 'escudo', valor: escudoDefesa },
    { rotulo: 'Estilo de Arma e Escudo', valor: estiloDeEscudo },
    { rotulo: 'raça', valor: defRaca },
    ...dosPoderes('defesa'),
    ...conta.alvo('defesa'),
    ...dosItens('defesa'),
    ...(cond.defesa ? [{ rotulo: rotuloCondicao(cond.defesa), valor: cond.defesa.valor, condicao: true }] : []),
    { rotulo: 'outros', valor: f.outrosDefesa },
    { rotulo: 'globais', valor: globais.defesa ?? 0 },
  ]);
  defesa = comNotas(defesa, itens?.alvo('defesa').notas);
  // Caído depende do ataque: a Defesa mostrada é a de base e o combate soma na hora
  const caido = cond.caido && { corpo: cond.caido.corpo.valor, distancia: cond.caido.distancia.valor, condicao: rotuloCondicao(cond.caido.corpo) };
  if (caido) defesa = { ...defesa, texto: `${defesa.texto}; ${caido.condicao}: ${defesa.total + caido.corpo} contra corpo a corpo, ${defesa.total + caido.distancia} contra à distância` };

  // ----- Testes de atributo -----
  const testesAtributo = {} as Record<AtributoId, Calculo>;
  for (const a of ATRIBUTOS) {
    const p = cond.testeAtributo(a);
    testesAtributo[a] = montarCalculo(`Teste de ${NOME_ATRIBUTO[a]}`, [{ rotulo: SIGLA[a], valor: attr(a) }, ...conta.alvo(`teste:${a}`), ...dosItens(`teste:${a}`), ...(p ? [{ rotulo: rotuloCondicao(p), valor: p.valor }] : [])], true);
  }

  // ----- Deslocamento -----
  const ignoraDesloc = efRaca.some((e) => e.tipo === 'ignora_penalidade_deslocamento');
  const baseDesloc = efRaca.filter((e) => e.tipo === 'deslocamento' && e.modo === 'terrestre').map((e) => e.valor_m as number).pop() ?? raca?.deslocamento_m ?? 9;
  const semCondicao: Parcela[] = [
    { rotulo: 'raça', valor: baseDesloc },
    ...dosPoderes('deslocamento'),
    ...conta.alvo('deslocamento'),
    ...dosItens('deslocamento'),
    // Fanático (~linha 33294) e quem ignora a redução (anão, golem) não perdem deslocamento
    { rotulo: 'armadura pesada', valor: livro && pesada && !ignoraDesloc && !tem('fanatico') ? -3 : 0 },
  ];
  // sobrecarga (pela carga ou marcada), Lento, Caído e Imóvel: vale a mais severa, numa parcela só
  const queda = cond.deslocamento(semCondicao.reduce((s, p) => s + p.valor, 0), sobrecarregado, ignoraDesloc);
  const andando = queda ? queda.total : semCondicao.reduce((s, p) => s + p.valor, 0);
  // Muralha Intransponível e Torre Inabalável prendem o deslocamento (se já não está menor)
  const preso = conta.deslocamentoFixo && andando > conta.deslocamentoFixo.valor ? conta.deslocamentoFixo : null;
  const deslocamento = comNotas(montarCalculo('Deslocamento (m)', [
    ...semCondicao,
    ...(queda ? [{ rotulo: queda.condicao, valor: queda.total - semCondicao.reduce((s, p) => s + p.valor, 0) }] : []),
    ...(preso ? [{ rotulo: preso.fonte, valor: preso.valor - andando }] : []),
  ]), itens?.alvo('deslocamento').notas);

  // ----- Ataques -----
  const profsSet = new Set(profs);
  // toda classe do Básico sabe usar as armas simples; o Machado de Pedra, não (Heróis de Arton, p. 34)
  const semSimples = !!classe?.proficiencias && !classe.proficiencias.includes('armas_simples');
  const racaProfArma = efRaca.filter((e) => e.tipo === 'proficiencia' && (e.condicao || e.item));
  const bonusRaca = efRaca.filter((e) => (e.tipo === 'ataque' || e.tipo === 'dano') && typeof e.valor === 'number' && String(e.condicao ?? '').startsWith('com '));
  const contagemAtaque = new Map<string, number>();
  /** o que está nas mãos, para os estilos que pedem "uma arma e nada na outra" */
  const nasMaos = pecasDaFicha(f, cat).filter((p) => p.emUso && p.maos && !p.recolhida);
  /** Cinto do campeão: dá Briga, ou o dano de quatro níveis de lutador a mais (máximo 2d12) */
  const brigaDoCinto = (() => {
    if (!itens?.briga) return undefined;
    const tabela = (cat.classes.lutador?.habilidades.find((h) => h.id === 'briga')?.efeitos?.find((e) => e.tipo === 'dano_desarmado')?.por_nivel ?? {}) as Record<string, string>;
    const tudo: Record<string, string> = { ...tabela, 21: '2d10', 25: '2d12' };
    const lutador = nivelNaClasse('lutador');
    const nivelDaBriga = lutador ? lutador + itens.briga.niveis : 1;
    const n = Math.max(0, ...Object.keys(tudo).map(Number).filter((x) => x <= nivelDaBriga));
    return tudo[n] ? { dado: tudo[n], fonte: itens.briga.fonte } : undefined;
  })();
  /** o que os itens vestidos somam neste ataque */
  const serveGeral = (armas: string, arma: Arma | null, natural: boolean, corpo: boolean, doEscudo: boolean): boolean =>
    armas === 'escudo' ? doEscudo : armas === 'distancia' ? !corpo : armas === 'corpo_a_corpo' ? corpo : armas === 'desarmado' ? !arma && !natural : armas === 'forma' ? natural : true;
  /** Minúsculo um passo a menos; Grande e Enorme um a mais; Colossal dois (tabela da Briga) */
  const PASSOS_DO_TAMANHO: Record<string, number> = { minusculo: -1, grande: 1, enorme: 1, colossal: 2 };
  const montarAtaque = (
    nome: string, arma: Arma | null, equip: EquipEscolhido | null, natural?: { dano: string; tipo: string }, indice = -1,
    mais: { passos?: number; margem?: number; ataque?: number; dano?: number; rotulo?: string; chave?: string; doEscudo?: boolean } = {},
  ): AtaqueCalculado => {
    // a arma desta linha, a mesma nas linhas "arremesso" e "corpo a corpo" dela (e o número é o das peças em uso)
    const linha = arma && indice >= 0 ? `arma:${arma.id}#${f.armas.slice(0, indice).filter((x) => x?.id === arma.id).length}`
      : natural ? `natural:${semAcento(nome).toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : arma ? `copia:${mais.chave ?? arma.id}` : 'desarmado';
    /** o que a arma, as melhorias dela e a mão que a segura mudam (só com os itens na conta) */
    const ci = itens ? (arma ? itens.armas.get(indice) : natural ? undefined : itens.desarmado) : undefined;
    const armaId = arma?.id ?? (natural ? 'natural' : 'desarmado');
    const ordem = contagemAtaque.get(armaId) ?? 0;
    contagemAtaque.set(armaId, ordem + 1);
    const chave = mais.chave ?? `${armaId}#${ordem}`;
    const opc = f.ataqueOpcoes?.[chave] ?? {};
    const txt = (v: string | undefined) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
    const corpo = !arma || arma.alcance_tipo === 'corpo_a_corpo';
    const gerais = (itens?.gerais ?? []).filter((g) => serveGeral(g.armas, arma, !!natural, corpo, !!mais.doEscudo));
    const botoesGerais = (itens?.geraisBotoes ?? []).filter((g) => serveGeral(g.armas, arma, !!natural, corpo, !!mais.doEscudo)).map((g) => g.botao);
    const somaGeral = (tipo: string) => gerais.filter((g) => g.tipo === tipo);
    const perPadrao = arma?.pericia && pericias.some((p) => p.id === arma.pericia) ? arma.pericia : corpo ? 'luta' : 'pontaria';
    let perId = opc.pericia && pericias.some((p) => p.id === opc.pericia) ? opc.pericia : perPadrao;
    let per = periciaPorId(perId);
    let proficiente = true;
    if (arma) {
      const chave = arma.proficiencia === 'simples' ? 'armas_simples' : arma.proficiencia === 'marcial' ? 'armas_marciais' : arma.proficiencia === 'exotica' ? 'armas_exoticas' : 'armas_de_fogo';
      proficiente =
        ((arma.proficiencia === 'simples' || conta.armasSimples.includes(arma.id)) && !semSimples) ||
        conta.armasComProficiencia.includes(arma.id) ||
        profsSet.has(chave) ||
        (arma.proficiencia === 'marcial' && profsSet.has(arma.alcance_tipo === 'corpo_a_corpo' ? 'armas_marciais_corpo' : 'armas_marciais_distancia')) ||
        racaProfArma.some((e) => (e.item ? semAcento(arma.nome).toLowerCase().includes(String(e.item)) : armaCitada(arma, String(e.condicao))));
      // com as duas mãos, a espada bastarda, a katana e o machado anão valem como arma marcial
      if (!proficiente && ci?.duasMaosMarcial && ci.maos === 2 && profsSet.has('armas_marciais')) proficiente = true;
    }
    // os globais de perícia não valem para o ataque (ele tem o próprio global); a condição do ataque é escolhida abaixo
    let parcelas: Parcela[] = per.calculo.parcelas.filter((p) => p.rotulo !== 'globais' && !p.condicao && !p.semAtaque);
    const maoDesta = nasMaos.length === 1 && nasMaos[0].tipo === 'arma' && nasMaos[0].indice === indice && nasMaos[0].maos === 1;
    const dosPods = conta.arma({
      arma, natural: !!natural, corpo, arremesso: arma?.alcance_tipo === 'arremesso', distancia: arma?.alcance_tipo === 'distancia', proficiente,
      tipos: arma ? arma.tipo_dano.join(' ') : (natural?.tipo ?? 'impacto'), sozinha: maoDesta, marcial: profsSet.has('armas_marciais'), atributo: per.atributo,
      linha, nome: txt(opc.nome) ?? nome,
    });
    // Esgrima Mágica: Atuação no lugar de Luta, se for melhor e a pessoa não tiver escolhido a perícia
    const troca = dosPods.periciaAtaque && !opc.pericia ? periciaPorId(dosPods.periciaAtaque.pericia) : undefined;
    if (troca && troca.calculo.total > per.calculo.total) {
      per = troca;
      perId = troca.id;
      parcelas = per.calculo.parcelas.filter((p) => p.rotulo !== 'globais' && !p.condicao && !p.semAtaque);
    }
    // Acuidade com Arma: Destreza no lugar de Força (leve, ágil ou arremesso), quando for melhor e sem escolha manual
    const acuidade =
      livro && tem('acuidade-com-arma') && !!arma && attr('des') > attr('for') &&
      (arma.alcance_tipo === 'arremesso' || (corpo && (arma.empunhadura === 'leve' || ARMAS_AGEIS.has(arma.id))));
    if (acuidade && per.atributo === 'for' && !f.atributoPericia?.[perId]) {
      parcelas = parcelas.filter((p) => p.rotulo !== SIGLA.for);
      parcelas.splice(1, 0, { rotulo: `${SIGLA.des} (Acuidade)`, valor: attr('des') });
    }
    // adaga: o teste pode usar Destreza (só o teste, não o dano)
    const desDaArma = livro && !acuidade && ci?.atributoAtaque === 'des' && per.atributo === 'for' && !f.atributoPericia?.[perId] && attr('des') > attr('for');
    if (desDaArma) {
      parcelas = parcelas.filter((p) => p.rotulo !== SIGLA.for);
      parcelas.splice(1, 0, { rotulo: `${SIGLA.des} (${arma!.nome.toLowerCase()})`, valor: attr('des') });
    }
    // Arremesso Potente: Força no lugar do atributo do arremesso, quando for melhor
    if (dosPods.atributo && per.atributo !== dosPods.atributo && !f.atributoPericia?.[perId] && attr(dosPods.atributo) > attr(per.atributo)) {
      parcelas = parcelas.filter((p) => p.rotulo !== SIGLA[per.atributo]);
      parcelas.splice(1, 0, { rotulo: `${SIGLA[dosPods.atributo]} (${dosPods.atributoFonte})`, valor: attr(dosPods.atributo) });
    }
    if (livro && arma && ARMAS_ALONGADAS.has(arma.id) && tem('estilo-de-arma-longa')) parcelas.push({ rotulo: 'Estilo de Arma Longa', valor: 2 });
    if (livro && arma?.alcance_tipo === 'arremesso' && tem('estilo-de-arremesso') && tem('saque-rapido')) parcelas.push({ rotulo: 'Estilo de Arremesso', valor: 2 });
    if (!proficiente) parcelas.push({ rotulo: 'sem proficiência', valor: -5 }); // p. 142
    parcelas.push(...(ci ? ci.ataque : [{ rotulo: 'equip.', valor: somaMods(equip, 'ataque') }]));
    parcelas.push(...dosPoderes('ataque'), ...dosPods.ataque);
    parcelas.push(...somaGeral('ataque').map((g) => ({ rotulo: g.fonte, valor: g.valor })), ...torcida);
    if (mais.ataque) parcelas.push({ rotulo: mais.rotulo ?? 'poder', valor: mais.ataque });
    // a mais severa entre as de ataque, as da perícia e Caído no corpo a corpo: nunca somam
    const aDistancia = !corpo || perId === 'pontaria';
    const daCondicao = cond.ataque(perId, desDaArma || (acuidade && per.atributo === 'for' && !f.atributoPericia?.[perId]) ? 'des' : per.atributo, !aDistancia);
    if (daCondicao) parcelas.push({ rotulo: rotuloCondicao(daCondicao), valor: daCondicao.valor });
    parcelas.push({ rotulo: 'globais', valor: globais.ataque ?? 0 });
    const bTeste = inteiroTxt(opc.bonusTeste);
    if (bTeste) parcelas.push({ rotulo: 'manual', valor: bTeste });
    if (arma) for (const e of bonusRaca) if (e.tipo === 'ataque' && armaCitada(arma, String(e.condicao))) parcelas.push({ rotulo: 'raça', valor: e.valor as number });
    const teste = comNotas(montarCalculo(`Ataque (${per.nome})`, parcelas, true), ci?.notas);
    // Dano: corpo a corpo e arremesso somam For; disparo não soma atributo (p. 142)
    const somaFor = !arma || arma.alcance_tipo !== 'distancia';
    let atrDano: AtributoId | null = opc.atributoDano === 'nenhum' ? null : opc.atributoDano && ATRIBUTOS.includes(opc.atributoDano) ? opc.atributoDano : somaFor ? 'for' : null;
    if (acuidade && !opc.atributoDano && atrDano === 'for') atrDano = 'des';
    // Abençoar Arma: Sabedoria no dano, se for melhor (não soma por cima do mesmo atributo)
    if (dosPods.atributoDano && !opc.atributoDano && attr(dosPods.atributoDano.atributo) > (atrDano ? attr(atrDano) : 0)) atrDano = dosPods.atributoDano.atributo;
    // exceções do disparo no texto da arma: a funda soma a Força; o arco longo "permite" somar (negativa não se aplica)
    if (livro && !opc.atributoDano && (arma?.id === 'funda' || (arma?.id === 'arco-longo' && attr('for') > 0))) atrDano = 'for';
    const valAtrDano = atrDano ? attr(atrDano) : 0;
    const desarmado = !arma && !natural;
    let doLivro = natural ? natural.dano : arma ? (arma.dano === '?' ? '—' : arma.dano) : livro && tem('estilo-desarmado') ? '1d6' : '1d3';
    // Briga: o dado do desarmado sobe com o nível de lutador (a tabela é para Pequeno e Médio)
    const briga = desarmado ? brigaDoCinto ?? conta.desarmado : undefined;
    if (briga) doLivro = avancarDado(briga.dado, PASSOS_DO_TAMANHO[tamanho] ?? 0);
    // Arco do poder: os dados da flecha no lugar dos do arco
    if (ci?.danoBase) doLivro = ci.danoBase;
    // adaptável conforme as mãos; material pode subir um passo de dano
    if (ci) doLivro = dadoDaEmpunhadura(doLivro, ci.adaptavel, ci.maos);
    const passos = (ci?.passos ?? 0) + dosPods.passos + (mais.passos ?? 0) + somaGeral('passo_dano').reduce((s, g) => s + g.valor, 0);
    if (passos && doLivro !== '—') doLivro = avancarDado(doLivro, passos);
    const dadoPadrao = doLivro;
    const dado = /^\d*d\d+(\s*[+-]\s*\d+)?$/i.test((opc.dano ?? '').trim()) ? (opc.dano as string).trim().replace(/\s+/g, '') : dadoPadrao;
    const doAtributo: Parcela[] = atrDano && valAtrDano ? [{ rotulo: SIGLA[atrDano], valor: valAtrDano, ...de(atrDano) }] : [];
    const parcelasDano: Parcela[] = [
      ...doAtributo,
      ...(ci ? ci.dano : [{ rotulo: 'equip.', valor: somaMods(equip, 'dano') }]),
      ...dosPoderes('dano'),
      ...dosPods.dano,
      ...somaGeral('dano').map((g) => ({ rotulo: g.fonte, valor: g.valor })),
      ...(mais.dano ? [{ rotulo: mais.rotulo ?? 'poder', valor: mais.dano }] : []),
      ...(arma?.proficiencia === 'fogo' ? dosPoderes('danoFogo') : []),
      { rotulo: 'globais', valor: globais.dano ?? 0 },
      { rotulo: 'manual', valor: inteiroTxt(opc.bonusDano) },
    ];
    if (arma) for (const e of bonusRaca) if (e.tipo === 'dano' && armaCitada(arma, String(e.condicao))) parcelasDano.push({ rotulo: 'raça', valor: e.valor as number });
    // estilos sempre ativos (p. 125/128)
    if (livro && arma && !desarmado) {
      // Disparo soma a Destreza; se a escolha manual já é Des (ou "nenhum"), ela manda
      if (arma.alcance_tipo === 'distancia' && tem('estilo-de-disparo') && opc.atributoDano !== 'des' && opc.atributoDano !== 'nenhum') {
        // Balística: a Inteligência no lugar da Destreza
        const a: AtributoId = tem('balistica') && classesNaConta(f) && attr('int') > attr('des') ? 'int' : 'des';
        parcelasDano.push({ rotulo: 'Estilo de Disparo', valor: attr(a), ...de(a) });
      }
      if (arma.alcance_tipo === 'arremesso' && tem('estilo-de-arremesso')) parcelasDano.push({ rotulo: 'Estilo de Arremesso', valor: 2 });
      // (a lança montada numa mão só não é usada com as duas)
      // F2b: a de uma mão empunhada com as duas também vale (não a leve): linha 33036
      const comAsDuas = arma.empunhadura === 'duas_maos' ? ci?.maos !== 1 : novas && arma.empunhadura !== 'leve' && ci?.maos === 2;
      if (corpo && comAsDuas && tem('estilo-de-duas-maos')) parcelasDano.push({ rotulo: 'Estilo de Duas Mãos', valor: 5 });
    }
    const semRepetido = semRepetirAtributo(parcelasDano);
    const somados = semRepetido.parcelas.filter((p) => p.valor !== 0);
    const extra = somados.reduce((s, p) => s + p.valor, 0);
    const dano = extra === 0 ? dado : `${dado}${extra > 0 ? '+' : ''}${extra}`;
    // o que não multiplica: o que a pessoa escreveu no ataque vale no lugar do que a arma traz
    let semCrit = danoExtra(opc.danoExtra ?? arma?.dano_extra, opc.dadosExtra ?? arma?.dados_extra);
    // material da arma (gelo eterno, matéria vermelha): soma ao extra, sem multiplicar
    const fixoMais = ci?.extraFixo ?? 0;
    // Golpe Poderoso: um dado a mais do tamanho do dado da arma
    const faces = dosPods.dadosDaArma ? /d(\d+)/.exec(dado)?.[1] : undefined;
    // Assassina: o furtivo feito com esta arma usa d8
    const dosDados = ci?.dadoFurtivo && dosPods.furtivo ? dosPods.extraDados.map((x) => (x === dosPods.furtivo ? x.replace(/d\d+/g, ci.dadoFurtivo!) : x)) : dosPods.extraDados;
    const geraisExtra = somaGeral('dano_extra').flatMap((g) => (g.dados ? [g.dados] : []));
    const dadosMais = [...(ci?.extraDados ?? []), ...dosDados, ...geraisExtra, ...(faces ? [`${dosPods.dadosDaArma}d${faces}`] : [])];
    if (fixoMais || dadosMais.length) semCrit = danoExtra((semCrit?.fixo ?? 0) + fixoMais, [semCrit?.dados, ...dadosMais].filter(Boolean).join('+'));
    if (ci?.noCritico) semCrit = { ...(semCrit ?? {}), critico: { valor: ci.noCritico.valor, ...(ci.noCritico.ouBonus ? { ouBonus: true } : {}) } };
    const mult = (arma?.critico?.multiplicador ?? 2) + (ci ? ci.mult : somaMods(equip, 'multCritico')) + dosPods.mult;
    // Ameaçadora dobra a margem antes dos outros aumentos
    const margemBase = arma?.critico?.margem ?? 20;
    const margem = (ci?.dobra ? 2 * margemBase - 21 : margemBase) - (ci?.margem ?? 0) - dosPods.margem - (mais.margem ?? 0);
    const crit = arma && !arma.critico ? '—' : margem === 20 ? `x${mult}` : `${margem}/x${mult}`;
    const tipoPadrao = ci?.tipoDano ?? (natural ? natural.tipo : arma ? arma.tipo_dano.join(', ') : ci?.letal || briga ? 'impacto' : 'impacto (não letal)');
    const alcancePadrao = !arma ? 'corpo a corpo' : arma.alcance_tipo === 'corpo_a_corpo' ? 'corpo a corpo' : `${arma.alcance_tipo === 'arremesso' ? 'arremesso' : 'disparo'} (${arma.alcance ? categoriaAlcance(arma.alcance, ci?.alcanceCategoria ?? 0).replace(/^medio$/, 'médio') : '—'})`;
    // a parte própria de cada botão ligado, para o cartão do ataque
    const ligados = new Map([...dosPods.ligados].map(([k, v]) => [k, [...v]]));
    for (const p of parcelas) if (p.botao && p.valor) ligados.set(p.botao, [...(ligados.get(p.botao) ?? []), `${p.valor > 0 ? '+' : ''}${p.valor} no ataque`]);
    // arma Harmonizada: diz o desconto da habilidade ligada que vale neste ataque
    const harmonizada = indice >= 0 ? conta.harmonizada[linha] : undefined;
    const comDesconto = harmonizada
      ? [...dosPods.interruptores, ...conta.interruptores].find((b) => b.peca === `poder:${harmonizada}` && b.ligado && (b.pm ?? 0) > 1 && !b.reduzido)
      : undefined;
    if (comDesconto) ligados.set('Harmonizada', [`${comDesconto.fonte} custa 1 PM a menos com esta arma`]);
    return {
      chave,
      armaId,
      ...(recolhe && arma ? { indisponivel: 'Na Forma Selvagem você não empunha armas.' } : {}),
      ...(arma?.faltando ? { indisponivel: `Falta o livro ${arma.faltando}: ligue em Livros para atacar.` } : {}),
      ...(ligados.size ? { ligados: [...ligados].map(([k, v]) => `${k}: ${v.join(', ')}`) } : {}),
      nome: txt(opc.nome) ?? nome,
      pericia: perId,
      periciaPadrao: perPadrao,
      aDistancia,
      ...(daCondicao ? { notaCondicao: notaCondicao(daCondicao) } : {}),
      proficiente,
      teste,
      dano,
      danoCalculo: { total: extra, parcelas: somados, texto: `Dano ${dano} = ${dado}${somados.map((x) => ` ${x.valor < 0 ? '-' : '+'} ${Math.abs(x.valor)} ${x.rotulo}`).join('')}${atrDano ? '' : ' (sem atributo)'}${semCrit ? `; extra ${textoExtra(semCrit)}, sem multiplicar no crítico` : ''}${semRepetido.notas.map((n) => `; ${n}`).join('')}` },
      ...(ci?.interruptores.length || dosPods.interruptores.length || botoesGerais.length ? { interruptores: [...(ci?.interruptores ?? []), ...dosPods.interruptores, ...botoesGerais] } : {}),
      ...(semCrit ? { extra: semCrit } : {}),
      ...(harmonizada ? { harmonizada } : {}),
      critico: txt(opc.critico) ?? crit,
      tipoDano: txt(opc.tipoDano) ?? tipoPadrao,
      alcance: txt(opc.alcance) ?? alcancePadrao,
      padrao: { tipoDano: tipoPadrao, alcance: alcancePadrao, critico: crit, nome, dano: dadoPadrao },
      ...(txt(opc.descricao) ? { descricao: txt(opc.descricao) } : {}),
    };
  };
  const ataques: AtaqueCalculado[] = [montarAtaque('Ataque desarmado', null, null)];
  const naturaisDaRaca = efRaca.filter((e) => e.tipo === 'dano' && typeof e.valor === 'string').map((e) => {
    const nome = String(e.condicao).split(',')[0];
    return { nome: `${nome[0].toUpperCase()}${nome.slice(1)}`, dano: e.valor as string, tipo: 'perfuração', passos: 0 };
  });
  const novosNaturais: { nome: string; dano: string; tipo: string; passos: number; margem?: number }[] = [];
  for (const n of conta.naturais) {
    // Presas Primordiais em quem já tem mordida: o dano dela sobe, em vez de ganhar outra
    const ja = n.passosSeJaTem ? [...naturaisDaRaca, ...novosNaturais].find((x) => x.nome.startsWith(n.nome)) : undefined;
    if (ja) ja.passos += n.passosSeJaTem!;
    else novosNaturais.push({ nome: n.nome, dano: n.dano, tipo: n.tipo, passos: 0, ...(n.margem ? { margem: n.margem } : {}) });
  }
  for (const n of [...naturaisDaRaca, ...novosNaturais]) ataques.push(montarAtaque(`${n.nome} (natural)`, null, null, { dano: n.dano, tipo: n.tipo }, -1, { passos: n.passos, margem: (n as { margem?: number }).margem }));
  for (const { e, arma } of armas) {
    const indice = f.armas.indexOf(e);
    const nome = (magicosNaConta(f) && especificoDe(cat, arma.id, e.mods)?.nome) || arma.nome;
    ataques.push(montarAtaque(nome, arma, e, undefined, indice));
    // Arremesso (e Martelo de Doherimm com anão): a mesma arma, arremessada em alcance curto
    // Azagaia: usada corpo a corpo, −5 no ataque
    const noCorpo = itens ? arma.efeitos?.find((x) => x.tipo === 'usada_corpo') : undefined;
    if (noCorpo) {
      const nas: Arma = { ...arma, alcance_tipo: 'corpo_a_corpo' };
      ataques.push(montarAtaque(`${nome} (corpo a corpo)`, nas, e, undefined, indice, { chave: `${arma.id}~corpo#${indice}`, ataque: Number(noCorpo.valor), rotulo: 'arremesso usado corpo a corpo' }));
    }
    if (itens?.armas.get(indice)?.arremessavel && arma.alcance_tipo === 'corpo_a_corpo') {
      const lancada: Arma = { ...arma, alcance_tipo: 'arremesso', alcance: 'curto' };
      ataques.push(montarAtaque(`${nome} (arremesso)`, lancada, e, undefined, indice, { chave: `${arma.id}~arremesso#${indice}` }));
    }
  }
  // armas que um poder faz aparecer (Armamento Aberrante, Conjurar Arma)
  for (const k of conta.copias) {
    const a = cat.armas[k.armaId];
    if (a) ataques.push(montarAtaque(`${a.nome} (${k.fonte})`, a, null, undefined, -1, { passos: k.passos, ataque: k.ataque, dano: k.dano, rotulo: k.fonte, chave: `${a.id}~${k.modo}` }));
  }
  // Ataque com Escudo: o escudo como arma, sem perder a Defesa (37125-37132)
  // o escudo encantado para atacar (esmagador) ou de espinhos também ganha a linha
  if ((conta.ataqueEscudo || itens?.gerais.some((g) => g.armas === 'escudo')) && escudo) {
    const pesado = escudo.id === 'escudo-pesado';
    const comoArma: Arma = {
      id: escudo.id, nome: `${escudo.nome} (ataque)`, proficiencia: 'marcial', empunhadura: pesado ? 'uma_mao' : 'leve', alcance_tipo: 'corpo_a_corpo',
      dano: pesado ? '1d6' : '1d4', critico: { margem: 20, multiplicador: 2 }, tipo_dano: ['impacto'], espacos: 0,
    };
    ataques.push(montarAtaque(comoArma.nome, comoArma, null, undefined, -1, { passos: !itens && (f.escudo?.mods ?? []).includes('espinhoso-escudo') ? 1 : 0, chave: `${escudo.id}~ataque`, doEscudo: true }));
  }

  // ----- Proficiências (texto) -----
  const proficiencias = [...new Set(profs)].map((p) => NOME_PROF[p] ?? p);
  for (const e of efRaca) if (e.tipo === 'proficiencia' && e.condicao) proficiencias.push(`${NOME_PROF[e.grupo as string] ?? e.grupo} (${String(e.condicao)}) [raça]`);
  for (const e of efRaca) if (e.tipo === 'proficiencia' && e.item) proficiencias.push(`${String(e.item)} [raça]`);

  // ----- Habilidades -----
  const habilidades: HabilidadeListada[] = [];
  for (const d of distincoesAtivas(f, cat)) {
    habilidades.push({ ...d.marca, id: 'marca:' + d.id, origem: 'Distinção (' + d.nome + ')', fonte: d.marca.fonte ?? d.fonte });
  }
  if (complicacao) habilidades.push({ ...complicacao, id: 'complicacao:' + complicacao.id, origem: 'Complicação' });
  if (raca) for (const h of habilidadesVisiveis(raca, f.racaEscolhas)) habilidades.push({ id: h.id, nome: h.nome, origem: `Raça (${raca.nome})`, descricao: h.descricao, fonte: h.fonte ?? raca.fonte });
  for (const h of habilidadesDaRaca(f, cat)) if (h.deOutra) habilidades.push({ id: h.id, nome: h.nome, origem: `Raça (${raca.nome}, de ${h.deOutra.raca})`, descricao: h.deOutra.descricao, fonte: raca.fonte });
  for (const n of niveisCl) {
    const cl = cat.classes[n.classe];
    const vistosH = new Set<string>();
    for (const l of cl.progressao) {
      if (l.nivel > n.nivel) continue;
      for (const hid of l.habilidades) {
        if (vistosH.has(hid)) continue;
        vistosH.add(hid);
        const h = cl.habilidades.find((x) => x.id === hid);
        if (h && habilidadeVale(h, f)) habilidades.push({ id: h.id, nome: h.nome, origem: `Classe (${cl.nome}) nv ${l.nivel}`, descricao: h.descricao, fonte: h.fonte ?? cl.fonte });
      }
    }
  }
  const textoPoder = (id: string) => {
    const meu = poderesPossuidos.find((x) => x.id === id);
    const p = meu?.def ?? poderPorId(id, meu?.classe);
    if (p) return { nome: p.nome, descricao: p.descricao, fonte: p.fonte };
    if (origem?.poder_unico?.id === id) return { nome: origem.poder_unico.nome, descricao: origem.poder_unico.descricao, fonte: origem.fonte };
    return { nome: id, descricao: '(descrição não disponível)', fonte: undefined };
  };
  for (const p of poderesPossuidos) {
    const t = textoPoder(p.id);
    // Herança marcada duas vezes é um poder só na lista
    if (p.id === 'heranca' && habilidades.some((h) => h.id === p.id)) continue;
    habilidades.push({ id: p.id, nome: t.nome, origem: p.origem, descricao: t.descricao, fonte: t.fonte });
  }
  for (const h of habilidades) {
    const notas = conta.cartoes.get(h.id);
    if (notas) h.notas = notas;
  }
  // Voz Poderosa: o que é de nobre e diz "alcance curto" passa para médio (linhas 25502-25504)
  if (idsPoderes.has('voz-poderosa')) {
    const nobre = cat.classes.nobre;
    const curtas = new Set([...nobre.habilidades, ...nobre.poderes].filter((h) => h.id !== 'voz-poderosa' && /alcance curto/.test(h.descricao)).map((h) => h.id));
    for (const h of habilidades) if (curtas.has(h.id)) h.notas = [...(h.notas ?? []), 'Voz Poderosa: nesta habilidade o alcance curto passa a alcance médio'];
  }

  // ----- Pré-requisitos dos poderes escolhidos -----
  const ctxPre: CtxPrereq = {
    nivel,
    nivelClasse: nivelNaClasse,
    classeId: f.classeId,
    classeIds: niveisCl.map((n) => n.classe),
    attr,
    poderes: idsPoderes,
    nomesPoderes: new Set(),
    periciasTreinadas: new Set(treino.keys()),
    divindadeId: f.divindadeId,
    temMagias: conjuradores.some((c) => !cat.classes[c.classe].magias?.simuladas),
    circuloMax: Math.max(0, ...conjuradores.map((c) => Math.min(c.circuloMax, limiteDivino(deus, c.tradicao) ?? c.circuloMax))),
    caminhoArcanista: f.caminhoArcanista,
    poderesTormenta,
    ...(classesNaConta(f) ? { escolhas: f.escolhasPoder ?? {} } : {}),
    racas: racasDe(f.racaId, cat),
    armaNaturalDeRaca: armaNaturalDeRaca(f, cat),
  };
  /** pré-requisito de poder de outra classe: o nível que o efeito manda contar nela */
  const ctxDe = (e?: { classe: string; nivel: number }): CtxPrereq =>
    !e ? ctxPre : { ...ctxPre, nivelClasse: (id) => (classeBaseId(id, cat) === classeBaseId(e.classe, cat) ? e.nivel : nivelNaClasse(id)), classeIds: [...(ctxPre.classeIds ?? []), e.classe] };
  const faltaDaDistincao = (id: string, exigirAdmissao: boolean): string[] => {
    const d = cat.distincoes?.[id];
    return [
      ...(exigirAdmissao && nivel < 5 ? ['nível 5'] : []),
      ...(exigirAdmissao && !f.distincoes?.includes(id) ? ['admissão em ' + (d?.nome ?? id)] : []),
      ...checarPrerequisitos(d?.prerequisitos ?? [], ctxPre, cat),
    ];
  };
  const faltaDoPoder = (id: string, reqs: Prereq[], ctx: CtxPrereq, possui = false) => {
    const d = cat.poderes[id]?.distincao;
    if (!d || cat.poderes[id].faltando) return checarPrerequisitos(reqs, ctx, cat);
    const total = poderesPossuidos.filter((p) =>
      cat.poderes[p.id]?.distincao === d && !cat.poderes[p.id].faltando && poderDistincaoAtivo(p.id, f, cat)).length;
    const outrosPoderesDistincao = Math.max(0, total - (possui ? 1 : 0));
    return [...faltaDaDistincao(d, true), ...checarPrerequisitos(reqs, { ...ctx, outrosPoderesDistincao }, cat)];
  };
  // as opções de `poder_escolhido` já vêm com o que falta em cada uma
  for (const x of conta.escolhas) {
    if (x.de !== 'poder') continue;
    if (x.livre) continue; // recebido sem cobrar pré-requisito (Linhagem Abençoada)
    for (const o of x.opcoes ?? []) {
      const def = lerPoderEscolhido(o.valor, cat)?.def;
      const nivelDoPreReq = o.classe ? (nivelNaClasse(o.classe) || Math.max(1, x.nivelEmprestado ?? nivel)) : 0;
      const falta = def ? faltaDoPoder(o.valor, def.prerequisitos ?? [], ctxDe(o.classe ? { classe: o.classe, nivel: nivelDoPreReq } : undefined)) : [];
      if (falta.length) o.falta = falta;
    }
  }
  const prereq: Record<string, string[]> = {};
  for (const p of poderesPossuidos) {
    const def = p.def ?? poderPorId(p.id, p.classe);
    if (p.dado || !def?.prerequisitos) continue;
    const falta = faltaDoPoder(p.id, def.prerequisitos, ctxDe(p.emprestado), true);
    if (falta.length) {
      prereq[p.id] = falta;
      avisar(p.passo, `${def.nome}: pré-requisito não cumprido (${falta.join('; ')}).`, true);
    }
  }

  // ----- Divindade -----
  if (f.divindadeId && !deus) avisar('divindade', 'Divindade inválida.');
  // Multiclasse (~28149): a classe com menos opções determina a divindade.
  for (const n of niveisCl) {
    const cl = cat.classes[n.classe];
    const lista = DEUSES_CLASSE[classeBaseId(cl)];
    if (deus && !deus.faltando && proibidaDevocao(cl, deus.id)) avisar('divindade', cl.nome + ' não permite esta devoção.');
    else if (deus && !deus.faltando && lista && !(deus.status_divino ? deus.devotos?.classes?.includes(classeBaseId(n.classe, cat)) : lista.includes(deus.id))) avisar('divindade', `${cat.classes[n.classe].nome} não pode ser devoto de ${deus.nome} (permitidos: ${lista.join(', ')}).`);
  }
  const slotsConcedidos = deus?.poderes_concedidos.length ? (!deus.status_divino && niveisCl.some((n) => recebeConcedidosDobro(cat.classes[n.classe])) ? 2 : 1) : 0;
  // Panteão é devoção de clérigo, o paladino do bem é de paladino: basta uma das classes
  if (deus?.somente_classes && !niveisCl.some((n) => deus.somente_classes!.includes(classeBaseId(n.classe, cat)) || (devotoDeQualquerDeus(classeBaseId(n.classe, cat)) && deus.somente_classes!.includes('clerigo')))) avisar('divindade', `${deus.nome}: só para ${deus.somente_classes.map((c) => cat.classes[c]?.nome ?? c).join(', ')}.`);
  if (novas && livro) restricoesDoDeus(f, cat, deus, avisar);
  // Conhecimento Enciclopédico: as duas perícias dele são de Inteligência (linha do poder, p. 138)
  if (novas && livro && f.poderesConcedidos.includes('conhecimento-enciclopedico')) {
    const livres = Math.max(0, attr('int')) + idsDePoderes(f, cat).reduce((s, id) => s + (id === 'conhecimento-enciclopedico' ? 0 : (PERICIAS_DE_PODER[id] ?? 0)), 0);
    const outras = f.periciasExtras.filter((id) => cat.pericias.find((p) => p.id === id)?.atributo !== 'int');
    if (outras.length > livres) avisar('pericias', `Conhecimento Enciclopédico: as duas perícias são de Inteligência (marcadas como extra fora disso: ${outras.map((id) => cat.pericias.find((p) => p.id === id)?.nome ?? id).join(', ')}).`);
  }
  if (deus && !deus.faltando && f.poderesConcedidos.length !== slotsConcedidos) avisar('divindade', `Divindade: escolha ${slotsConcedidos} poder(es) concedido(s) (marcados: ${f.poderesConcedidos.length}).`);
  for (const id of f.poderesConcedidos) if (deus && !deus.faltando && !deus.poderes_concedidos.includes(id)) avisar('divindade', `Poder concedido "${id}" não pertence a ${deus.nome}.`);

  // Explorador: a área de Tormenta só entra entre os terrenos a partir do 11º nível de caçador
  if (classesNaConta(f) && livro && (f.escolhasPoder?.explorador ?? []).includes('area-de-tormenta') && nivelNaClasse('cacador') < 11) avisar('classe', 'Explorador: área de Tormenta só a partir do 11º nível de caçador.');
  // ----- Magias -----
  let cdMagia: Calculo | null = null;
  const paraCalc = (id: string): MagiaCalculada | null => {
    const m = cat.magias[id];
    if (!m) return null;
    return {
      id: m.id, nome: m.nome, tradicao: m.tradicao, escola: conta.escolaDe[m.id] ?? m.escola, descricao: m.descricao, circulo: m.circulo,
      pm: m.pm + cond.custoPm, execucao: m.execucao, alcance: m.alcance, duracao: m.duracao,
      aprimoramentos: (m.aprimoramentos ?? []).map((a) => `${a.truque ? 'Truque' : '+' + a.custo_pm + ' PM'}: ${a.descricao}`),
    };
  };
  const magias = f.magiasIds.map(paraCalc).filter((m): m is MagiaCalculada => !!m);
  const magiasRaciais = efRaca.filter((e) => e.tipo === 'concede_magia').map((e) => paraCalc(e.magia as string)).filter((m): m is MagiaCalculada => !!m);
  // magias dadas por poder, origem e raça (F2b): não ocupam vaga; aprendida de novo, custa 1 PM a menos
  const dadas: MagiaCalculada[] = [];
  const custoMagia = [...conta.custoMagia];
  for (const c of conta.magias) {
    const concedida = { fonte: c.fonte, atributo: c.atributo, ...(c.truque ? { truque: true } : {}), ...(c.racial ? { racial: true } : {}) };
    const sabida = magias.find((m) => m.id === c.id);
    if (sabida) {
      // O Próprio Sangue: aprendida de novo como feiticeiro, CD +2
      if (idsPoderes.has('o-proprio-sangue') && f.caminhoArcanista === 'feiticeiro') conta.cdMagia.push({ rotulo: 'O Próprio Sangue', valor: 2, magias: [c.id] });
      custoMagia.push({ magia: c.id, valor: -1, fonte: `${c.fonte} (aprendida de novo)`, cumulativo: false });
      continue;
    }
    const m = paraCalc(c.id);
    if (m && !dadas.some((x) => x.id === m.id)) dadas.push({ ...m, ...(c.truque ? { pm: 0 } : {}), concedida });
  }
  // as magias de raça sem `regra: f2b` (dahllan, sereia, sílfide) não passam pela conta acima: o desconto é o mesmo
  if (novas)
    for (const h of habilidadesDaRaca(f, cat))
      for (const e of h.efeitos)
        if (e.tipo === 'concede_magia' && e.regra !== 'f2b' && magias.some((m) => m.id === e.magia))
          custoMagia.push({ magia: e.magia as string, valor: -1, fonte: `${h.nome} (aprendida de novo)`, cumulativo: false, daRaca: true });
  if (conjurador && atributoMagia) {
    // CD = 10 + metade do nível + atributo-chave (~linha 52756)
    cdMagia = montarCalculo('CD das magias', [
      { rotulo: '', valor: 10 },
      { rotulo: 'metade do nível', valor: metade },
      { rotulo: SIGLA[atributoMagia], valor: attr(atributoMagia) },
      ...(cat.classes[conjurador.classe].magias?.simuladas ? [] : [
        ...daMagia(itens?.magia, 'cd', { ...conjurador, classe: classeBaseId(conjurador.classe, cat) }, livro).map((x) => ({ rotulo: x.fonte, valor: x.valor })),
        ...cdDaClasse(conjurador.classe),
      ]),
    ]);
    const unico = conjuradores.length === 1;
    // Teurgista Místico: uma magia de cada círculo pode ser da outra tradição
    const teurgia = new Set<number>();
    for (const m of magias) {
      const serve = conjuradores.some((c) => c.circuloMax >= m.circulo && magiaDaClasse(cat.classes[c.classe].magias!, m, circulosAbencoados(f, cat.classes[c.classe])));
      if (serve) continue;
      if (conta.teurgista && !teurgia.has(m.circulo) && conjuradores.some((c) => c.circuloMax >= m.circulo)) {
        teurgia.add(m.circulo);
        continue;
      }
      if (unico) {
        if (m.circulo > conjurador.circuloMax) avisar('magias', `${m.nome}: ${m.circulo}º círculo, acima do máximo (${conjurador.circuloMax}º) do nível ${conjurador.nivelClasse}.`);
        const c = cat.classes[conjurador.classe];
        if (!magiaDaClasse(c.magias!, m, circulosAbencoados(f, c))) avisar('magias', m.tradicao === conjurador.tradicao || m.tradicao === 'universal'
          ? `${m.nome}: ${c.nome} não lança magias de ${m.escola.toLowerCase()}.`
          : `${m.nome}: magia ${m.tradicao}; ${c.nome} lança magias ${conjurador.tradicao}.`);
      } else avisar('magias', `${m.nome}: nenhuma das suas classes lança magia ${m.tradicao} de ${m.circulo}º círculo.`);
    }
    // com a F2b na conta, o poder que dá magia certa já a põe na lista: não abre vaga
    const vagas = (id: string) => (novas && (cat.poderes[id]?.efeitos?.some((e) => e.tipo === 'concede_magia' && e.magia !== 'escolha') ?? false) ? 0 : (MAGIAS_DE_PODER[id] ?? 0));
    const maxMagias = idsDePoderes(f, cat).includes('escriba-arcano') || conhecidas === null || conjuradores.some((c) => cat.classes[c.classe].magias?.sem_limite) ? null : conhecidas + idsDePoderes(f, cat).reduce((s, id) => s + vagas(id), 0);
    if (maxMagias !== null && magias.length > maxMagias) avisar('magias', `Magias conhecidas: ${magias.length} marcadas, limite ${maxMagias}.`);
    for (const c of conjuradores) {
      const escola = cat.classes[c.classe].magias?.metade_da_escola;
      if (!escola) continue;
      const aprendidas = magias.filter((m) => !m.concedida);
      const dela = aprendidas.filter((m) => m.escola.toLowerCase() === escola).length;
      if (2 * dela < aprendidas.length) avisar('magias', `${cat.classes[c.classe].nome}: pelo menos metade das magias deve ser de ${escola} (${dela} de ${aprendidas.length}).`);
    }
    if (conjuradores.some((c) => escolheEscolas(cat.classes[c.classe])) && f.escolasMagia.length !== 3) {
      const nomeEsc = conjuradores.filter((c) => escolheEscolas(cat.classes[c.classe])).map((c) => cat.classes[c.classe].nome).join(' / ');
      avisar('magias', `${nomeEsc}: escolha 3 escolas de magia (marcadas: ${f.escolasMagia.length}).`);
    }
  } else if (magias.length > 0) {
    avisar('magias', 'A classe escolhida não conjura magias.');
  }

  // ----- melhor amigo do treinador -----
  let companheiros: Derivados['companheiros'];
  const dadosAmigo = cat.classes.treinador?.companheiro;
  const nivelTreinador = nivelNaClasse('treinador');
  if (dadosAmigo && nivelTreinador > 0) {
    const escolhido = (chave: string) => conta.escolhas.filter((e) => e.chave === chave).map((e) => e.valor).filter(Boolean);
    const treinoDoAmigo = escolhido('treino-especializado')[0];
    // sem o livro à risca, o segundo amigo já anotado continua à vista
    const quantos = Math.max(treinoDoAmigo === 'conquistar' ? 2 : 1, livro ? 0 : Math.min(2, f.companheiros?.length ?? 0));
    const mascotes = idsPoderes.has('mascote') ? escolhido('mascote') : [];
    companheiros = Array.from({ length: quantos }, (_, i) => {
      const dados = f.companheiros?.[i] ?? companheiroNovo();
      const ctxAmigo = { nivelTreinador, nivel, ecletico: idsPoderes.has('treinador-ecletico'), car: attr('car'), intensivo: treinoDoAmigo === 'intensivo' && i === 0, mascotes };
      return { dados, calc: calcularCompanheiro(dados, ctxAmigo, dadosAmigo) };
    });
    // Ensinar Truque: um truque a mais, para qualquer um dos amigos
    const ensinar = slotsAtivos.filter((s) => s.id === 'ensinar-truque').length;
    const aMais = companheiros.reduce((s, x) => s + Math.max(0, x.dados.truques.length - x.calc.truquesMax), 0) - ensinar;
    if (aMais > 0) avisar('classe', `Melhor amigo: ${aMais} truque(s) a mais.`);
    for (const x of companheiros) x.calc.truquesMax += ensinar;
  }

  for (const t of avisosHomebrew(f)) avisos.push(t);
  for (const t of avisosDeLivros(f, cat)) avisos.push(t);
  const saida: Derivados = {
    ...(companheiros ? { companheiros } : {}),
    nivel,
    nivelPorXp: nivelXp,
    atributos,
    pvMax,
    pmMax,
    defesa,
    defesaAtributo: atributoAplicado,
    ...(cond.defesa ? { notaDefesa: notaCondicao(cond.defesa) } : {}),
    ...(caido ? { defesaCaido: caido } : {}),
    testesAtributo,
    tamanho,
    deslocamento,
    pericias,
    ataques,
    proficiencias,
    sentidos: [...new Set([...sentidos, ...conta.sentidos])],
    armaduraEscudo: {
      armadura: armadura ? nomeDaPeca(armadura, f.armadura?.mods) : '—',
      escudo: escudo ? nomeDaPeca(escudo, f.escudo?.mods) : '—',
      penalidade: penArmadura,
      linhas: { armadura: { defesa: armaduraDefesa, penalidade: penArmaduraPeca }, escudo: { defesa: escudoDefesa, penalidade: penEscudoPeca } },
      proficienteArmadura,
      proficienteEscudo,
    },
    habilidades,
    cdMagia,
    interruptores: [...(itens?.interruptores ?? []), ...conta.interruptores],
    poderes: {
      atributoPv: conta.atributoPv,
      escolhas: conta.escolhas,
      rd: rdBloqueio ? [...conta.rd, rdBloqueio] : conta.rd,
      imunidades: conta.imunidades,
      deslocamentos: [...conta.deslocamentos.map((x) => `${x.modo} ${String(x.valor ?? deslocamento.total + (x.mais ?? 0)).replace(".", ",")} m (${x.fonte})`), ...(itens?.deslocamentos ?? [])],
      custoMagia,
      curaMagica: conta.curaMagica,
      danoMagia: conta.danoMagia,
      escolaDe: conta.escolaDe,
      cdFortitude: conta.cdFortitude,
      limiteDobro: conta.limiteDobro,
      aprimoramentos: conta.aprimoramentos,
      divindade: conta.cartoes.get(`deus:${f.divindadeId}`) ?? [],
      proibidas: Object.fromEntries(conta.periciasProibidas),
      cdMagia: conta.cdMagia,
      danoPorDado: conta.danoPorDado,
      metadeClasses: conta.metadeClasses,
      // o Totem Espiritual deixa lançar a magia dele mesmo em fúria
      semMagia: conta.semMagia && { ...conta.semMagia, exceto: conta.magias.filter((m) => m.fonte === 'Totem Espiritual').map((m) => m.id) },
    },
    magiaItens: itens?.magia ?? [],
    ...(itens?.lancamento.length ? { lancamentoItens: itens.lancamento } : {}),
    ...(itens?.semCuraMagica ? { semCuraMagica: itens.semCuraMagica } : {}),
    ...(itens?.rd.some((x) => x.magico) ? { rdMagicos: itens.rd.filter((x) => x.magico) } : {}),
    magias: [...magias, ...magiasRaciais.map((m) => ({ ...m, nome: `${m.nome} (racial)` })), ...dadas.map((m) => (m.concedida?.racial ? { ...m, nome: `${m.nome} (racial)` } : m))],
    carga: { usados, limite: limiteCarga, maximo: limiteCarga * 2, sobrecarregado, excedeMaximo },
    notasRaca,
    notasCondicoes: [...cond.nomes.map((n) => `Condição ativa: ${n}`), ...(cond.nomes.length && !cond.vale ? ['"Seguir o livro à risca" desligado: as condições não mudam números.'] : [])],
    slotsPoderClasse,
    niveisClasse: niveisCl.map((n) => ({ classe: n.classe, nivel: n.nivel, slots: slotsLista.filter((s) => s.classe === n.classe).length })),
    conjuradores,
    magiasInfo: { conhecidas, circuloMax, atributo: atributoMagia },
    inventario,
    avisos,
    pendencias,
    prereq,
    faltaPrereq: (id: string) => {
      const def = poderPorId(id);
      if (id.startsWith('admissao:')) return faltaDaDistincao(id.slice('admissao:'.length), false);
      return def ? faltaDoPoder(id, def.prerequisitos, ctxPre) : [];
    },
  };
  for (const e of escolhasEmFalta(conta.escolhas, f, saida, cat)) avisar(e.passo ?? 'poderes', textoDaFalta(e));
  return saida;
}

export { normalizar };
