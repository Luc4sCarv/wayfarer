// Regras de Tormenta20 (Livro Básico). TypeScript puro, sem UI.
// Números de linha referem-se a Referencia_Tormenta20.md (seção do Livro Básico).
import { MAGIAS_DE_PODER, idsDePoderes } from './limites';
import { contaCondicoes, notaCondicao, rotuloCondicao } from './condicoesConta';
import { checarPrerequisitos, EFEITOS, normalizar, type CtxEfeito, type CtxPrereq, type Mod } from './efeitos';
import { avisosHomebrew, catalogoComHomebrew, modDeHomebrew } from '../homebrew/catalogo';
import { montarCalculo, semAcento } from './formato';

/** inteiro de um campo de texto (vazio/inválido = 0) */
const inteiroTxt = (v: string | undefined): number => {
  const n = Number.parseInt((v ?? '').trim(), 10);
  return Number.isFinite(n) ? n : 0;
};
import { beneficiosOrigem } from './origem';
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
  paladino: ['azgher', 'khalmyr', 'lena', 'lin-wu', 'marah', 'tanna-toh', 'thyatis', 'valkaria'],
  druida: ['allihanna', 'megalokk', 'oceano'],
};
/** Clérigo, druida e paladino recebem 2 poderes concedidos; devotos comuns, 1. */
export const CONCEDIDOS_DOBRO = ['clerigo', 'druida', 'paladino'];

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
const ARMAS_AGEIS = new Set(['chicote', 'cimitarra', 'corrente-de-espinhos', 'florete', 'katana']);

// ---------- Nível ----------

/** +2 (1º-6º), +4 (7º-14º), +6 (15º-20º). */
export function bonusTreino(nivel: number): number {
  return nivel >= 15 ? 6 : nivel >= 7 ? 4 : 2;
}


// ---------- Efeitos de raça ativos ----------

/** Lista plana de efeitos da raça, incluindo as opções marcadas nas "escolha". */
export function efeitosRacaAtivos(f: Ficha, cat: Catalogo): Efeito[] {
  const raca = cat.racas[f.racaId];
  if (!raca) return [];
  const saida: Efeito[] = [];
  const expandir = (lista: Efeito[], chave: string) => {
    for (const e of lista) {
      if (e.tipo === 'escolha') {
        const marcadas = (f.racaEscolhas[chave] ?? []).slice(0, f.livroARisca === false ? undefined : (e.quantidade as number));
        const opcoes = e.opcoes as { rotulo: string; efeitos: Efeito[] }[];
        marcadas.forEach((i) => opcoes[i] && expandir(opcoes[i].efeitos, chave + ':' + i));
      } else saida.push(e);
    }
  };
  expandir(raca.efeitos, '_raca');
  for (const h of raca.habilidades) expandir(h.efeitos ?? [], h.id);
  return saida;
}

/** Quantidade de perícias e de poderes gerais que a raça pede para escolher. */
export function escolhasRaca(f: Ficha, cat: Catalogo): { pericias: number; poderes: number } {
  const raca = cat.racas[f.racaId];
  let pericias = 0;
  let poderes = 0;
  if (!raca) return { pericias, poderes };
  for (const e of efeitosRacaAtivos(f, cat)) {
    if (e.tipo === 'pericia_escolha') pericias += e.quantidade as number;
    if (e.tipo === 'poder_escolha') poderes += e.quantidade as number;
  }
  // Humano, Versátil: pode trocar uma das perícias por um poder geral (p. 25)
  if (f.versatilTroca && raca.habilidades.some((h) => h.id === 'versatil') && pericias > 0) {
    pericias -= 1;
    poderes += 1;
  }
  return { pericias, poderes };
}

// ---------- Atributos ----------

export function calcularAtributos(f: Ficha, cat: Catalogo, slots: { id: string; atributo?: AtributoId }[] = f.poderesClasse): Record<AtributoId, Calculo> {
  const ef = efeitosRacaAtivos(f, cat);
  const saida = {} as Record<AtributoId, Calculo>;
  const aumentos = slots.filter((p) => p.id === 'aumento-de-atributo');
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
      { rotulo: 'outros', valor: f.atributosOutros[a] },
    ]);
  }
  return saida;
}

// ---------- Proficiências ----------

export const NOME_PROF: Record<string, string> = {
  armas_simples: 'Armas simples',
  armas_marciais: 'Armas marciais',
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
export function atributoMagiaDe(classeId: string, caminho: Ficha['caminhoArcanista']): AtributoId | null {
  return classeId === 'arcanista' ? ATRIBUTO_CAMINHO[caminho] : (ATRIBUTO_MAGIA[classeId] ?? null);
}

/** Maior círculo que a classe lança no nível de classe (circulos_por_nivel do JSON). */
export function circuloMaximo(classe: Classe, nivelClasse: number): number {
  if (!classe.magias) return 0;
  const circulos = Object.entries(classe.magias.circulos_por_nivel).filter(([n]) => Number(n) <= nivelClasse).map(([, c]) => c);
  return circulos.length ? Math.max(...circulos) : 0;
}

/** Quantas magias a classe conhece no nível de classe (regra de cada classe; null = não conjura). */
export function magiasConhecidas(classe: Classe, nivelClasse: number, caminho: Ficha['caminhoArcanista']): number | null {
  if (!classe.magias || nivelClasse < 1) return null;
  const nivel = nivelClasse;
  if (classe.id === 'arcanista') {
    return caminho === 'feiticeiro' ? 3 + Math.floor((nivel - 1) / 2) : caminho === 'mago' ? 4 + (nivel - 1) + (circuloMaximo(classe, nivel) - 1) : 3 + (nivel - 1);
  }
  if (classe.id === 'clerigo') return 3 + (nivel - 1);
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
  const efRaca = efeitosRacaAtivos(f, cat);
  const racaExtra = RACA_EXTRA[f.racaId] ?? {};

  // Nível: nível manual > soma dos níveis por classe (ficha com subida de nível) > XP.
  const nivelXp = nivelPorXp(f.xp, cat.xpPorNivel);
  const nivel = nivelTotal(f, cat.xpPorNivel);
  const metade = Math.floor(nivel / 2);
  // Níveis por classe (multiclasse; p. 35): a classe do 1º nível é f.classeId
  const niveisCl = niveisEfetivos(f, nivel).filter((n) => cat.classes[n.classe]);
  const nivelNaClasse = (id: string) => niveisCl.find((n) => n.classe === id)?.nivel ?? 0;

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

  // ----- Equipamento -----
  const armadura = f.armadura && cat.armaduras[f.armadura.id] && cat.armaduras[f.armadura.id].tipo !== 'escudo' ? cat.armaduras[f.armadura.id] : undefined;
  const escudo = f.escudo && cat.armaduras[f.escudo.id]?.tipo === 'escudo' ? cat.armaduras[f.escudo.id] : undefined;
  const somaMods = (e: EquipEscolhido | null | undefined, campo: keyof ModEquip) => (e?.mods ?? []).reduce((s, m) => s + (MODS_EQUIP[m]?.[campo] ?? 0), 0);
  const armaduraDefesa = armadura ? armadura.defesa + somaMods(f.armadura, 'defesa') : 0;
  const escudoDefesa = escudo ? escudo.defesa + somaMods(f.escudo, 'defesa') : 0;
  const penPeca = (p: { penalidade: number } | undefined, e: EquipEscolhido | null) => (p ? Math.min(0, p.penalidade + somaMods(e, 'penalidade')) : 0);
  const penArmaduraPeca = penPeca(armadura, f.armadura);
  const penEscudoPeca = penPeca(escudo, f.escudo);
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
  const poderesPossuidos: { id: string; origem: string; passo: Passo; classe?: string; nivelClasse?: number }[] = [];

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

  if (origem) {
    const ben = beneficiosOrigem(origem);
    const marcados = ben.filter((b) => f.origemBeneficios.includes(b.chave));
    if (marcados.length !== 2) avisar('origem', `Origem: escolha 2 benefícios (marcados: ${marcados.length}).`);
    for (const b of marcados) {
      if (b.tipo === 'pericia' && b.id) addTreino(b.id, 'origem');
      if (b.tipo === 'escolhaPericia') {
        const id = f.origemEscolhas.ep;
        if (id) addTreino(id, 'origem');
        else avisar('origem', 'Origem: escolha a perícia livre.');
      }
      if (b.tipo === 'poder' && b.id) poderesPossuidos.push({ id: b.id, origem: `Origem (${origem.nome})`, passo: 'origem' });
      if (b.tipo === 'escolhaPoder') {
        const id = f.origemEscolhas[b.chave];
        if (id) poderesPossuidos.push({ id, origem: `Origem (${origem.nome})`, passo: 'origem' });
        else avisar('origem', `Origem: escolha o poder (${b.categoria}).`);
      }
    }
  }

  const escRaca = escolhasRaca(f, cat);
  const racaPer = f.racaPericias.filter(Boolean);
  racaPer.slice(0, escRaca.pericias).forEach((id) => addTreino(id, 'raça'));
  if (racaPer.length !== escRaca.pericias && (escRaca.pericias > 0 || racaPer.length > 0)) avisar('raca', `Raça: escolha ${escRaca.pericias} perícia(s) (marcadas: ${racaPer.length}).`);
  const racaPod = f.racaPoderes.filter(Boolean);
  racaPod.slice(0, escRaca.poderes).forEach((id) => poderesPossuidos.push({ id, origem: `Raça (${raca?.nome})`, passo: 'raca' }));
  if (racaPod.length !== escRaca.poderes && (escRaca.poderes > 0 || racaPod.length > 0)) avisar('raca', `Raça: escolha ${escRaca.poderes} poder(es) geral(is) (marcados: ${racaPod.length}).`);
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
    const itens = [...raca.efeitos.map((e) => ({ e, k: '_raca' })), ...raca.habilidades.flatMap((h) => (h.efeitos ?? []).map((e) => ({ e, k: h.id })))];
    for (const { e, k } of itens) {
      if (e.tipo === 'escolha' && (f.racaEscolhas[k] ?? []).length !== (e.quantidade as number)) avisar('raca', `Raça: faça a escolha de "${raca.habilidades.find((h) => h.id === k)?.nome ?? raca.nome}" (${e.quantidade}).`);
    }
  }

  f.poderesGerais.forEach((id) => poderesPossuidos.push({ id, origem: 'Poder geral', passo: 'poderes' }));
  f.poderesConcedidos.forEach((id) => poderesPossuidos.push({ id, origem: `Poder concedido (${deus?.nome ?? '?'})`, passo: 'divindade' }));
  for (const s of slotsAtivos) {
    if (!s.id) continue;
    const dona = cat.classes[s.classe];
    const daClasse = dona?.poderes.some((p) => p.id === s.id);
    poderesPossuidos.push({ id: s.id, origem: daClasse ? `Poder de ${dona?.nome}` : `Poder geral (no lugar de poder de ${dona?.nome})`, passo: 'classe', classe: s.classe, nivelClasse: nivelNaClasse(s.classe) });
  }

  // ----- Poderes: lookup, contagem de Tormenta, efeitos -----
  const poderPorId = (id: string, classeId?: string) =>
    cat.poderes[id] ?? (classeId ? cat.classes[classeId]?.poderes.find((p) => p.id === id) : undefined) ?? niveisCl.map((n) => cat.classes[n.classe].poderes.find((p) => p.id === id)).find(Boolean);
  const idsPoderes = new Set(poderesPossuidos.map((p) => p.id));
  const poderesTormenta = poderesPossuidos.filter((p) => cat.poderes[p.id]?.categoria === 'tormenta').length;
  const ctxEf: CtxEfeito = { nivel, nivelClasse: nivel, attr, pesada, poderesTormenta };

  const mods: { fonte: string; mod: Mod }[] = [];
  for (const p of poderesPossuidos) {
    const fn = EFEITOS[p.id];
    if (fn) mods.push({ fonte: poderPorId(p.id, p.classe)?.nome ?? p.id, mod: fn({ ...ctxEf, nivelClasse: p.nivelClasse ?? nivel }) });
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
      const fn = EFEITOS[hid];
      if (fn) mods.push({ fonte: cl.habilidades.find((h) => h.id === hid)?.nome ?? hid, mod: fn({ ...ctxEf, nivelClasse: n.nivel }) });
    }
  }
  const tem = (id: string) => idsPoderes.has(id);
  // Encouraçado (~linha 33290): +2 a mais por outro poder que o tenha como pré-requisito
  if (livro && pesada && tem('encouracado')) {
    const extras = [...idsPoderes].filter((id) => poderPorId(id, poderesPossuidos.find((x) => x.id === id)?.classe)?.prerequisitos.some((p) => /PODER Encouraçado/.test(JSON.stringify(p)))).length;
    if (extras) mods.push({ fonte: 'Encouraçado', mod: { defesa: 2 * extras } });
  }
  const somaMod = (k: 'pv' | 'pm' | 'defesa' | 'deslocamento' | 'dano' | 'danoFogo' | 'ataque') => mods.reduce((s, m) => s + (m.mod[k] ?? 0), 0);

  // ----- Proficiências -----
  // os JSONs de classe escrevem "armas_martiais" (erro de grafia de armas_marciais): normalizado aqui
  const profs = (classe?.proficiencias ?? []).map((x) => (x === 'armas_martiais' ? 'armas_marciais' : x));
  for (const m of mods) m.mod.profs?.forEach((p) => profs.push(p));
  for (const e of efRaca) if (e.tipo === 'proficiencia' && e.grupo && !e.condicao) profs.push(e.grupo as string);
  const proficienteArmadura = !armadura || profs.includes(armadura.tipo === 'leve' ? 'armaduras_leves' : 'armaduras_pesadas');
  const proficienteEscudo = !escudo || profs.includes('escudos');

  // ----- Carga (p. 35, ~linha 35215) -----
  const forca = attr('for');
  const limiteCarga = 10 + (forca >= 0 ? 2 * forca : forca);
  const inventario: Derivados['inventario'] = [];
  for (const { arma } of armas) inventario.push({ nome: arma.nome, espacos: arma.espacos ?? 0, qtd: 1, magico: false });
  if (armadura) inventario.push({ nome: armadura.nome, espacos: armadura.espacos, qtd: 1, magico: false });
  if (escudo) inventario.push({ nome: escudo.nome, espacos: escudo.espacos, qtd: 1, magico: false });
  for (const it of f.itens) {
    if (it.magico) {
      const im = cat.itensMagicos[it.id];
      if (im) inventario.push({ nome: im.nome, espacos: im.categoria === 'pocao' ? 0.5 : 1, qtd: it.quantidade, magico: true });
    } else {
      const i = cat.itens[it.id];
      if (i) inventario.push({ nome: i.nome, espacos: i.espacos ?? 0, qtd: it.quantidade, magico: false, id: it.id });
    }
  }
  for (const it of f.itensLivres) inventario.push({ nome: it.nome, espacos: it.espacos, qtd: it.quantidade, magico: false });
  const usados = inventario.reduce((s, i) => s + i.espacos * i.qtd, 0);
  const sobrecarregado = usados > limiteCarga;
  const excedeMaximo = usados > limiteCarga * 2;
  if (excedeMaximo) avisar('equipamento', 'Carga acima do dobro do limite: não é possível carregar tanto.');

  // Penalidade de armadura: armadura + escudo acumulam; Chassi (golem); sobrecarga –5.
  // a condição Sobrecarregado marcada à mão é a mesma da carga: entra uma vez só
  const penCondicao = sobrecarregado ? null : cond.penArmadura;
  const penArmaduraBase = penArmaduraPeca + penEscudoPeca + (racaExtra.penArmadura ?? 0) + (sobrecarregado ? -5 : 0);
  const penArmadura = penArmaduraBase + (penCondicao?.valor ?? 0);
  // Peça sem proficiência: sua penalidade vale para todas as perícias de For e Des (p. 144)
  const penNaoProf = (!proficienteArmadura ? penArmaduraPeca : 0) + (!proficienteEscudo ? penEscudoPeca : 0);

  // ----- Bônus de perícia -----
  const bonusPericia = new Map<string, Parcela[]>();
  const addBonus = (id: string, rotulo: string, valor: number) => {
    if (!valor) return;
    bonusPericia.set(id, [...(bonusPericia.get(id) ?? []), { rotulo, valor }]);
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
  for (const peca of [armadura, escudo]) for (const e of peca?.efeitos ?? []) if (e.tipo === 'resistencia') addBonus(e.teste as string, peca!.nome.toLowerCase(), e.valor as number);
  for (const s of ['fortitude', 'reflexos', 'vontade']) addBonus(s, 'equipamento', resistenciaEquip);
  for (const m of mods) for (const [per, v] of Object.entries(m.mod.pericias ?? {})) addBonus(per, m.fonte, v);
  const tamanho = (efRaca.find((e) => e.tipo === 'tamanho')?.tamanho as string | undefined) ?? raca?.tamanho ?? 'medio';
  addBonus('furtividade', 'tamanho', FURTIVIDADE_TAMANHO[tamanho] ?? 0);

  // ----- Perícias -----
  const globais = f.globais ?? {};
  const ehResistencia = (id: string) => id === 'fortitude' || id === 'reflexos' || id === 'vontade';
  const pericias: PericiaCalculada[] = cat.pericias.map((p) => {
    const atrEscolhido = f.atributoPericia?.[p.id];
    const atr: AtributoId = atrEscolhido && ATRIBUTOS.includes(atrEscolhido) ? atrEscolhido : p.atributo;
    const fontes = treino.get(p.id) ?? [];
    const treinada = fontes.length > 0;
    const baseForDes = p.atributo === 'for' || p.atributo === 'des';
    const pen = p.penalidade_armadura ? penArmaduraBase : baseForDes ? penNaoProf : 0;
    const penCond = p.penalidade_armadura ? penCondicao : null;
    const daCondicao = cond.pericia(p.id, atr);
    const parcelas: Parcela[] = [
      { rotulo: 'metade do nível', valor: metade },
      { rotulo: SIGLA[atr], valor: attr(atr) },
      { rotulo: 'treino', valor: treinada ? bonusTreino(nivel) : 0 },
      { rotulo: 'pen. armadura', valor: pen },
      ...(penCond ? [{ rotulo: `pen. armadura (${rotuloCondicao(penCond)})`, valor: penCond.valor }] : []),
      ...(bonusPericia.get(p.id) ?? []),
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
      utilizavel: !p.somente_treinada || treinada,
      penalidadeArmadura: pen + (penCond?.valor ?? 0),
      calculo: montarCalculo(nomeExib, parcelas, true),
    };
  });
  // Indefeso: "falha automaticamente em testes de Reflexos" (não é número: fica escrito na conta)
  if (cond.falhaReflexos) {
    const r = pericias.find((p) => p.id === 'reflexos');
    if (r) r.calculo = { ...r.calculo, texto: `${r.calculo.texto}; ${cond.falhaReflexos}: falha automática` };
  }
  const periciaPorId = (id: string) => pericias.find((p) => p.id === id)!;

  // ----- Magias: conjurador -----
  // Cada classe que conjura tem o seu atributo-chave, círculo máximo e magias conhecidas (pelo nível NA CLASSE).
  const conjuradores: Conjurador[] = niveisCl
    .filter((n) => cat.classes[n.classe].magias)
    .map((n) => {
      const cl = cat.classes[n.classe];
      const atr = atributoMagiaDe(cl.id, f.caminhoArcanista);
      return {
        classe: cl.id,
        nivelClasse: n.nivel,
        tradicao: cl.magias!.tradicao,
        atributo: atr,
        circuloMax: circuloMaximo(cl, n.nivel),
        conhecidas: magiasConhecidas(cl, n.nivel, f.caminhoArcanista),
        cd: atr ? 10 + metade + attr(atr) : null,
      };
    });
  const conjurador = conjuradores[0];
  const atributoMagia: AtributoId | null = conjurador?.atributo ?? null;
  const circuloMax = conjuradores.length ? Math.max(...conjuradores.map((c) => c.circuloMax)) : 0;
  const conhecidas: number | null = conjuradores.length ? conjuradores.reduce((s, c) => s + (c.conhecidas ?? 0), 0) : null;

  // ----- PV / PM -----
  const con = attr('con');
  let pvMax: Calculo;
  let pmMax: Calculo;
  if (classe) {
    // Multiclasse (~17776): o 1º nível da classe inicial dá o PV inicial; o 1º nível de uma nova classe já dá o PV de um nível subsequente.
    const porNivelDe = (c: Classe) => Math.max(1, c.pv.por_nivel + con); // ao menos 1 PV por nível (~17760)
    const unica = niveisCl.length === 1;
    const pv: Parcela[] = [
      { rotulo: 'classe (1º nível)', valor: classe.pv.inicial },
      { rotulo: 'Con (1º nível)', valor: con },
      { rotulo: `de classe (${nivelNaClasse(classe.id) - 1} ${nivelNaClasse(classe.id) - 1 === 1 ? 'nível' : 'níveis'} × (${classe.pv.por_nivel} + Con, mín. 1))`, valor: (nivelNaClasse(classe.id) - 1) * porNivelDe(classe) },
    ];
    for (const n of niveisCl.slice(1)) {
      const cl = cat.classes[n.classe];
      pv.push({ rotulo: `de ${cl.nome} (${n.nivel} ${n.nivel === 1 ? 'nível' : 'níveis'} × (${cl.pv.por_nivel} + Con, mín. 1))`, valor: n.nivel * porNivelDe(cl) });
    }
    for (const e of efRaca) if (e.tipo === 'pv') pv.push({ rotulo: 'raça', valor: (e.nivel1 as number) + (e.por_nivel as number) * (nivel - 1) });
    pv.push({ rotulo: 'poderes', valor: somaMod('pv') }, { rotulo: 'outros', valor: f.outrosPv });
    pvMax = montarCalculo('PV máx.', pv);
    const pm: Parcela[] = unica
      ? [{ rotulo: `de classe (${nivel} ${nivel === 1 ? 'nível' : 'níveis'} × ${classe.pm_por_nivel})`, valor: nivel * classe.pm_por_nivel }]
      : niveisCl.map((n) => ({ rotulo: `de ${cat.classes[n.classe].nome} (${n.nivel} ${n.nivel === 1 ? 'nível' : 'níveis'} × ${cat.classes[n.classe].pm_por_nivel})`, valor: n.nivel * cat.classes[n.classe].pm_por_nivel }));
    for (const c of conjuradores) if (c.atributo) pm.push({ rotulo: `${SIGLA[c.atributo]} (atributo-chave)`, valor: attr(c.atributo) });
    for (const e of efRaca) if (e.tipo === 'pm') pm.push({ rotulo: 'raça', valor: (e.por_nivel as number) * nivel });
    pm.push({ rotulo: 'poderes', valor: somaMod('pm') }, { rotulo: 'outros', valor: f.outrosPm });
    pmMax = montarCalculo('PM máx.', pm);
  } else {
    pvMax = montarCalculo('PV máx.', [{ rotulo: '', valor: f.outrosPv }]);
    pmMax = montarCalculo('PM máx.', [{ rotulo: '', valor: f.outrosPm }]);
  }

  // ----- Defesa (~linha 29819) -----
  const atributoDefesa: AtributoId = f.atributoDefesa && ATRIBUTOS.includes(f.atributoDefesa) ? f.atributoDefesa : 'des';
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
  if (livro && pesada && bloqueado) {
    const limite = Math.max(0, ...(f.armadura?.mods ?? []).map((m) => MODS_EQUIP[m]?.desNaPesada ?? 0));
    atributoAplicado = Math.max(0, Math.min(atributoCheio, limite));
  }
  let defesa = montarCalculo('Defesa', [
    { rotulo: '', valor: 10 },
    { rotulo: SIGLA[atributoDefesa], valor: atributoCheio },
    { rotulo: `armadura pesada (${atributoAplicado ? `só ${atributoAplicado} de` : 'sem'} ${SIGLA[atributoDefesa]})`, valor: atributoAplicado - atributoCheio },
    { rotulo: 'armadura', valor: armaduraDefesa },
    { rotulo: 'escudo', valor: escudoDefesa },
    // Estilo de Arma e Escudo (~linha 33000): o bônus do escudo aumenta em +2
    { rotulo: 'Estilo de Arma e Escudo', valor: livro && escudo && tem('estilo-de-arma-e-escudo') ? 2 : 0 },
    { rotulo: 'raça', valor: defRaca },
    { rotulo: 'poderes', valor: somaMod('defesa') },
    ...(cond.defesa ? [{ rotulo: rotuloCondicao(cond.defesa), valor: cond.defesa.valor, condicao: true }] : []),
    { rotulo: 'outros', valor: f.outrosDefesa },
    { rotulo: 'globais', valor: globais.defesa ?? 0 },
  ]);
  // Caído depende do ataque: a Defesa mostrada é a de base e o combate soma na hora
  const caido = cond.caido && { corpo: cond.caido.corpo.valor, distancia: cond.caido.distancia.valor, condicao: rotuloCondicao(cond.caido.corpo) };
  if (caido) defesa = { ...defesa, texto: `${defesa.texto}; ${caido.condicao}: ${defesa.total + caido.corpo} contra corpo a corpo, ${defesa.total + caido.distancia} contra à distância` };

  // ----- Testes de atributo -----
  const testesAtributo = {} as Record<AtributoId, Calculo>;
  for (const a of ATRIBUTOS) {
    const p = cond.testeAtributo(a);
    testesAtributo[a] = montarCalculo(`Teste de ${NOME_ATRIBUTO[a]}`, [{ rotulo: SIGLA[a], valor: attr(a) }, ...(p ? [{ rotulo: rotuloCondicao(p), valor: p.valor }] : [])], true);
  }

  // ----- Deslocamento -----
  const ignoraDesloc = efRaca.some((e) => e.tipo === 'ignora_penalidade_deslocamento');
  const baseDesloc = efRaca.filter((e) => e.tipo === 'deslocamento' && e.modo === 'terrestre').map((e) => e.valor_m as number).pop() ?? raca?.deslocamento_m ?? 9;
  const semCondicao: Parcela[] = [
    { rotulo: 'raça', valor: baseDesloc },
    { rotulo: 'poderes', valor: somaMod('deslocamento') },
    // Fanático (~linha 33294) e quem ignora a redução (anão, golem) não perdem deslocamento
    { rotulo: 'armadura pesada', valor: livro && pesada && !ignoraDesloc && !tem('fanatico') ? -3 : 0 },
  ];
  // sobrecarga (pela carga ou marcada), Lento, Caído e Imóvel: vale a mais severa, numa parcela só
  const queda = cond.deslocamento(semCondicao.reduce((s, p) => s + p.valor, 0), sobrecarregado, ignoraDesloc);
  const deslocamento = montarCalculo('Deslocamento (m)', [
    ...semCondicao,
    ...(queda ? [{ rotulo: queda.condicao, valor: queda.total - semCondicao.reduce((s, p) => s + p.valor, 0) }] : []),
  ]);

  // ----- Ataques -----
  const profsSet = new Set(profs);
  const racaProfArma = efRaca.filter((e) => e.tipo === 'proficiencia' && (e.condicao || e.item));
  const bonusRaca = efRaca.filter((e) => (e.tipo === 'ataque' || e.tipo === 'dano') && typeof e.valor === 'number' && String(e.condicao ?? '').startsWith('com '));
  const contagemAtaque = new Map<string, number>();
  const montarAtaque = (nome: string, arma: Arma | null, equip: EquipEscolhido | null, natural?: { dano: string; tipo: string }): AtaqueCalculado => {
    const armaId = arma?.id ?? (natural ? 'natural' : 'desarmado');
    const ordem = contagemAtaque.get(armaId) ?? 0;
    contagemAtaque.set(armaId, ordem + 1);
    const chave = `${armaId}#${ordem}`;
    const opc = f.ataqueOpcoes?.[chave] ?? {};
    const corpo = !arma || arma.alcance_tipo === 'corpo_a_corpo';
    const perPadrao = corpo ? 'luta' : 'pontaria';
    const perId = opc.pericia && pericias.some((p) => p.id === opc.pericia) ? opc.pericia : perPadrao;
    const per = periciaPorId(perId);
    let proficiente = true;
    if (arma) {
      const chave = arma.proficiencia === 'simples' ? 'armas_simples' : arma.proficiencia === 'marcial' ? 'armas_marciais' : arma.proficiencia === 'exotica' ? 'armas_exoticas' : 'armas_de_fogo';
      proficiente =
        arma.proficiencia === 'simples' ||
        profsSet.has(chave) ||
        racaProfArma.some((e) => (e.item ? semAcento(arma.nome).toLowerCase().includes(String(e.item)) : armaCitada(arma, String(e.condicao))));
    }
    // os globais de perícia não valem para o ataque (ele tem o próprio global); a condição do ataque é escolhida abaixo
    let parcelas: Parcela[] = per.calculo.parcelas.filter((p) => p.rotulo !== 'globais' && !p.condicao);
    // Acuidade com Arma: Destreza no lugar de Força (leve, ágil ou arremesso), quando for melhor e sem escolha manual
    const acuidade =
      livro && tem('acuidade-com-arma') && !!arma && attr('des') > attr('for') &&
      (arma.alcance_tipo === 'arremesso' || (corpo && (arma.empunhadura === 'leve' || ARMAS_AGEIS.has(arma.id))));
    if (acuidade && per.atributo === 'for' && !f.atributoPericia?.[perId]) {
      parcelas = parcelas.filter((p) => p.rotulo !== SIGLA.for);
      parcelas.splice(1, 0, { rotulo: `${SIGLA.des} (Acuidade)`, valor: attr('des') });
    }
    if (livro && arma && ARMAS_ALONGADAS.has(arma.id) && tem('estilo-de-arma-longa')) parcelas.push({ rotulo: 'Estilo de Arma Longa', valor: 2 });
    if (livro && arma?.alcance_tipo === 'arremesso' && tem('estilo-de-arremesso') && tem('saque-rapido')) parcelas.push({ rotulo: 'Estilo de Arremesso', valor: 2 });
    if (!proficiente) parcelas.push({ rotulo: 'sem proficiência', valor: -5 }); // p. 142
    parcelas.push({ rotulo: 'equip.', valor: somaMods(equip, 'ataque') });
    parcelas.push({ rotulo: 'poderes', valor: somaMod('ataque') });
    // a mais severa entre as de ataque, as da perícia e Caído no corpo a corpo: nunca somam
    const aDistancia = !corpo || perId === 'pontaria';
    const daCondicao = cond.ataque(perId, acuidade && per.atributo === 'for' && !f.atributoPericia?.[perId] ? 'des' : per.atributo, !aDistancia);
    if (daCondicao) parcelas.push({ rotulo: rotuloCondicao(daCondicao), valor: daCondicao.valor });
    parcelas.push({ rotulo: 'globais', valor: globais.ataque ?? 0 });
    const bTeste = inteiroTxt(opc.bonusTeste);
    if (bTeste) parcelas.push({ rotulo: 'manual', valor: bTeste });
    if (arma) for (const e of bonusRaca) if (e.tipo === 'ataque' && armaCitada(arma, String(e.condicao))) parcelas.push({ rotulo: 'raça', valor: e.valor as number });
    const teste = montarCalculo(`Ataque (${per.nome})`, parcelas, true);
    // Dano: corpo a corpo e arremesso somam For; disparo não soma atributo (p. 142)
    const somaFor = !arma || arma.alcance_tipo !== 'distancia';
    let atrDano: AtributoId | null = opc.atributoDano === 'nenhum' ? null : opc.atributoDano && ATRIBUTOS.includes(opc.atributoDano) ? opc.atributoDano : somaFor ? 'for' : null;
    if (acuidade && !opc.atributoDano && atrDano === 'for') atrDano = 'des';
    // exceções do disparo no texto da arma: a funda soma a Força; o arco longo "permite" somar (negativa não se aplica)
    if (livro && !opc.atributoDano && (arma?.id === 'funda' || (arma?.id === 'arco-longo' && attr('for') > 0))) atrDano = 'for';
    const valAtrDano = atrDano ? attr(atrDano) : 0;
    const desarmado = !arma && !natural;
    const dadoPadrao = natural ? natural.dano : arma ? (arma.dano === '?' ? '—' : arma.dano) : livro && tem('estilo-desarmado') ? '1d6' : '1d3';
    const dado = /^\d*d\d+(\s*[+-]\s*\d+)?$/i.test((opc.dano ?? '').trim()) ? (opc.dano as string).trim().replace(/\s+/g, '') : dadoPadrao;
    const fogo = arma?.proficiencia === 'fogo' ? somaMod('danoFogo') : 0;
    let extra = valAtrDano + somaMods(equip, 'dano') + somaMod('dano') + fogo + (globais.dano ?? 0) + inteiroTxt(opc.bonusDano);
    if (arma) for (const e of bonusRaca) if (e.tipo === 'dano' && armaCitada(arma, String(e.condicao))) extra += e.valor as number;
    // estilos sempre ativos (p. 125/128)
    const estilos: Parcela[] = [];
    if (livro && arma && !desarmado) {
      // Disparo soma a Destreza; se a escolha manual já é Des (ou "nenhum"), ela manda
      if (arma.alcance_tipo === 'distancia' && tem('estilo-de-disparo') && opc.atributoDano !== 'des' && opc.atributoDano !== 'nenhum') estilos.push({ rotulo: 'Estilo de Disparo', valor: attr('des') });
      if (arma.alcance_tipo === 'arremesso' && tem('estilo-de-arremesso')) estilos.push({ rotulo: 'Estilo de Arremesso', valor: 2 });
      if (corpo && arma.empunhadura === 'duas_maos' && tem('estilo-de-duas-maos')) estilos.push({ rotulo: 'Estilo de Duas Mãos', valor: 5 });
    }
    for (const x of estilos) extra += x.valor;
    const dano = extra === 0 ? dado : `${dado}${extra > 0 ? '+' : ''}${extra}`;
    const mult = (arma?.critico?.multiplicador ?? 2) + somaMods(equip, 'multCritico');
    const margem = arma?.critico?.margem ?? 20;
    const crit = arma && !arma.critico ? '—' : margem === 20 ? `x${mult}` : `${margem}/x${mult}`;
    const tipoPadrao = natural ? natural.tipo : arma ? arma.tipo_dano.join(', ') : 'impacto (não letal)';
    const alcancePadrao = !arma ? 'corpo a corpo' : arma.alcance_tipo === 'corpo_a_corpo' ? 'corpo a corpo' : `${arma.alcance_tipo === 'arremesso' ? 'arremesso' : 'disparo'} (${arma.alcance ?? '—'})`;
    const txt = (v: string | undefined) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
    return {
      chave,
      armaId,
      nome: txt(opc.nome) ?? nome,
      pericia: perId,
      periciaPadrao: perPadrao,
      aDistancia,
      ...(daCondicao ? { notaCondicao: notaCondicao(daCondicao) } : {}),
      proficiente,
      teste,
      dano,
      danoCalculo: { total: extra, parcelas: [], texto: `Dano ${dano} = ${dado} ${extra < 0 ? '-' : '+'} ${Math.abs(extra)} (${atrDano ? SIGLA[atrDano] + ' ' + valAtrDano + ' + ' : 'sem atributo; '}${estilos.map((x) => `${x.rotulo} ${x.valor} + `).join('')}equip./poderes/raça/globais)` },
      critico: txt(opc.critico) ?? crit,
      tipoDano: txt(opc.tipoDano) ?? tipoPadrao,
      alcance: txt(opc.alcance) ?? alcancePadrao,
      padrao: { tipoDano: tipoPadrao, alcance: alcancePadrao, critico: crit, nome, dano: dadoPadrao },
      ...(txt(opc.descricao) ? { descricao: txt(opc.descricao) } : {}),
    };
  };
  const ataques: AtaqueCalculado[] = [montarAtaque('Ataque desarmado', null, null)];
  for (const e of efRaca) {
    if (e.tipo === 'dano' && typeof e.valor === 'string') {
      const nome = String(e.condicao).split(',')[0];
      ataques.push(montarAtaque(`${nome[0].toUpperCase()}${nome.slice(1)} (natural)`, null, null, { dano: e.valor, tipo: 'perfuração' }));
    }
  }
  for (const { e, arma } of armas) ataques.push(montarAtaque(arma.nome, arma, e));

  // ----- Proficiências (texto) -----
  const proficiencias = [...new Set(profs)].map((p) => NOME_PROF[p] ?? p);
  for (const e of efRaca) if (e.tipo === 'proficiencia' && e.condicao) proficiencias.push(`${NOME_PROF[e.grupo as string] ?? e.grupo} (${String(e.condicao)}) [raça]`);
  for (const e of efRaca) if (e.tipo === 'proficiencia' && e.item) proficiencias.push(`${String(e.item)} [raça]`);

  // ----- Habilidades -----
  const habilidades: HabilidadeListada[] = [];
  if (raca) for (const h of raca.habilidades) habilidades.push({ id: h.id, nome: h.nome, origem: `Raça (${raca.nome})`, descricao: h.descricao });
  for (const n of niveisCl) {
    const cl = cat.classes[n.classe];
    const vistosH = new Set<string>();
    for (const l of cl.progressao) {
      if (l.nivel > n.nivel) continue;
      for (const hid of l.habilidades) {
        if (vistosH.has(hid)) continue;
        vistosH.add(hid);
        const h = cl.habilidades.find((x) => x.id === hid);
        if (h) habilidades.push({ id: h.id, nome: h.nome, origem: `Classe (${cl.nome}) nv ${l.nivel}`, descricao: h.descricao });
      }
    }
  }
  const textoPoder = (id: string) => {
    const p = poderPorId(id, poderesPossuidos.find((x) => x.id === id)?.classe);
    if (p) return { nome: p.nome, descricao: p.descricao };
    if (origem?.poder_unico?.id === id) return { nome: origem.poder_unico.nome, descricao: origem.poder_unico.descricao };
    return { nome: id, descricao: '(descrição não disponível)' };
  };
  for (const p of poderesPossuidos) {
    const t = textoPoder(p.id);
    habilidades.push({ id: p.id, nome: t.nome, origem: p.origem, descricao: t.descricao });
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
    temMagias: conjuradores.length > 0,
    caminhoArcanista: f.caminhoArcanista,
    poderesTormenta,
  };
  const prereq: Record<string, string[]> = {};
  for (const p of poderesPossuidos) {
    const def = poderPorId(p.id, p.classe);
    if (!def) continue;
    const falta = checarPrerequisitos(def.prerequisitos, ctxPre, cat);
    if (falta.length) {
      prereq[p.id] = falta;
      avisar(p.passo, `${def.nome}: pré-requisito não cumprido (${falta.join('; ')}).`, true);
    }
  }

  // ----- Divindade -----
  if (f.divindadeId && !deus) avisar('divindade', 'Divindade inválida.');
  // Multiclasse (~28149): a classe com menos opções determina a divindade.
  for (const n of niveisCl) {
    const lista = DEUSES_CLASSE[n.classe];
    if (deus && lista && !lista.includes(deus.id)) avisar('divindade', `${cat.classes[n.classe].nome} não pode ser devoto de ${deus.nome} (permitidos: ${lista.join(', ')}).`);
  }
  const slotsConcedidos = deus ? (niveisCl.some((n) => CONCEDIDOS_DOBRO.includes(n.classe)) ? 2 : 1) : 0;
  if (deus && f.poderesConcedidos.length !== slotsConcedidos) avisar('divindade', `Divindade: escolha ${slotsConcedidos} poder(es) concedido(s) (marcados: ${f.poderesConcedidos.length}).`);
  for (const id of f.poderesConcedidos) if (deus && !deus.poderes_concedidos.includes(id)) avisar('divindade', `Poder concedido "${id}" não pertence a ${deus.nome}.`);

  // ----- Magias -----
  let cdMagia: Calculo | null = null;
  const paraCalc = (id: string): MagiaCalculada | null => {
    const m = cat.magias[id];
    if (!m) return null;
    return {
      id: m.id, nome: m.nome, tradicao: m.tradicao, escola: m.escola, descricao: m.descricao, circulo: m.circulo,
      pm: m.pm + cond.custoPm, execucao: m.execucao, alcance: m.alcance, duracao: m.duracao,
      aprimoramentos: (m.aprimoramentos ?? []).map((a) => `${a.truque ? 'Truque' : '+' + a.custo_pm + ' PM'}: ${a.descricao}`),
    };
  };
  const magias = f.magiasIds.map(paraCalc).filter((m): m is MagiaCalculada => !!m);
  const magiasRaciais = efRaca.filter((e) => e.tipo === 'concede_magia').map((e) => paraCalc(e.magia as string)).filter((m): m is MagiaCalculada => !!m);
  if (conjurador && atributoMagia) {
    // CD = 10 + metade do nível + atributo-chave (~linha 52756)
    cdMagia = montarCalculo('CD das magias', [
      { rotulo: '', valor: 10 },
      { rotulo: 'metade do nível', valor: metade },
      { rotulo: SIGLA[atributoMagia], valor: attr(atributoMagia) },
    ]);
    const unico = conjuradores.length === 1;
    for (const m of magias) {
      const serve = conjuradores.some((c) => c.circuloMax >= m.circulo && (m.tradicao === c.tradicao || m.tradicao === 'universal'));
      if (serve) continue;
      if (unico) {
        if (m.circulo > conjurador.circuloMax) avisar('magias', `${m.nome}: ${m.circulo}º círculo, acima do máximo (${conjurador.circuloMax}º) do nível ${conjurador.nivelClasse}.`);
        if (m.tradicao !== conjurador.tradicao && m.tradicao !== 'universal') avisar('magias', `${m.nome}: magia ${m.tradicao}; ${cat.classes[conjurador.classe].nome} lança magias ${conjurador.tradicao}.`);
      } else avisar('magias', `${m.nome}: nenhuma das suas classes lança magia ${m.tradicao} de ${m.circulo}º círculo.`);
    }
    const maxMagias = idsDePoderes(f).includes('escriba-arcano') || conhecidas === null ? null : conhecidas + idsDePoderes(f).reduce((s, id) => s + (MAGIAS_DE_PODER[id] ?? 0), 0);
    if (maxMagias !== null && magias.length > maxMagias) avisar('magias', `Magias conhecidas: ${magias.length} marcadas, limite ${maxMagias}.`);
    if (conjuradores.some((c) => ['bardo', 'druida'].includes(c.classe)) && f.escolasMagia.length !== 3) {
      const nomeEsc = conjuradores.filter((c) => ['bardo', 'druida'].includes(c.classe)).map((c) => cat.classes[c.classe].nome).join(' / ');
      avisar('magias', `${nomeEsc}: escolha 3 escolas de magia (marcadas: ${f.escolasMagia.length}).`);
    }
  } else if (magias.length > 0) {
    avisar('magias', 'A classe escolhida não conjura magias.');
  }

  for (const t of avisosHomebrew(f)) avisos.push(t);
  return {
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
    sentidos: [...new Set(sentidos)],
    armaduraEscudo: {
      armadura: armadura?.nome ?? '—',
      escudo: escudo?.nome ?? '—',
      penalidade: penArmadura,
      proficienteArmadura,
      proficienteEscudo,
    },
    habilidades,
    cdMagia,
    magias: [...magias, ...magiasRaciais.map((m) => ({ ...m, nome: `${m.nome} (racial)` }))],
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
      return def ? checarPrerequisitos(def.prerequisitos, ctxPre, cat) : [];
    },
  };
}

export { normalizar };
