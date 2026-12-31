// Ficha clássica (6.11): liga os campos `attr_*` da ficha de referência (Ribaldo III, marcacao.html) ao nosso modelo de ficha.
// TypeScript puro, sem UI: a tela (Classica.svelte) só pede os valores, entrega as edições e dispara as rolagens.
//
// Convenção dos valores: texto para inputs e textareas; para <select>, o RÓTULO da opção ("DES", "Sim", "Médio");
// booleano para checkboxes. Campos que não estão em `campos` ficam desabilitados na tela; campos em `leitura` aparecem mas não editam.
import { magiaDaClasse } from '../../regras/classes';
import { circulosAbencoados } from '../../regras/poderesConta';
import { limitarPm, limitarPv } from '../../regras/pontos';
import { podeTrocarClasse, trocarClasse, trocarDeus, trocarOrigem, trocarRaca } from '../../regras/trocas';
import { ATRIBUTOS, NOME_ATRIBUTO, type AtaqueCalculado, type AtributoId, type Catalogo, type Derivados, type Ficha, type PericiaCalculada } from '../../regras/tipos';
import { nomeTamanho, quadradosDe } from '../../fichaUi';
import { especificoDe, magicosNaConta } from '../../regras/magicos';
import { rolarAtaqueFicha, rolarTeste, type ResultadoFicha } from '../../rolagensFicha';
import { dadosExtra } from '../../dados';
import { sufixoLivro } from '../../livros/mostrar';

export type Valor = string | boolean;
export interface Campos {
  campos: Record<string, Valor>;
  /** campos mostrados mas calculados pelo app (não gravam de volta) */
  leitura: Set<string>;
  /** dica (title) por campo: a conta do número */
  dicas?: Record<string, string>;
}
export interface ItemLista extends Campos {
  /** identifica o item (chave do ataque, id da habilidade...) */
  chave: string;
}
/** Seções repetidas da ficha de referência (data-rep). */
export const SECOES = ['attacks', 'abilities', 'powers', 'spells1', 'spells2', 'spells3', 'spells4', 'spells5', 'equipment'] as const;
export type Secao = (typeof SECOES)[number];

const SIGLA: Record<AtributoId, string> = { for: 'FOR', des: 'DES', con: 'CON', int: 'INT', sab: 'SAB', car: 'CAR' };
const DE_SIGLA = (s: string): AtributoId | undefined => ATRIBUTOS.find((a) => SIGLA[a] === s.trim().toUpperCase());
const sinal = (n: number) => (n >= 0 ? `+${n}` : String(n));
const txt = (n: number) => String(n);
const inteiro = (v: Valor): number => {
  const n = parseInt(String(v).replace(/[^\d-]/g, ''), 10);
  return Number.isFinite(n) ? n : 0;
};

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
/** Procura, por nome (sem acento nem caixa), o id de um verbete do catálogo. */
const idPorNome = (reg: Record<string, { id: string; nome: string }>, nome: string): string | undefined => {
  const n = norm(nome);
  return n ? Object.values(reg).find((x) => norm(x.nome) === n)?.id : undefined;
};

/** Perícias com linha própria na ficha de referência; a chave é o prefixo dos campos (acrobacia -> attr_acrobaciatotal). */
export const PERICIAS_LINHA = [
  'acrobacia', 'adestramento', 'atletismo', 'atuacao', 'cavalgar', 'conhecimento', 'cura', 'diplomacia', 'enganacao', 'fortitude', 'furtividade',
  'guerra', 'iniciativa', 'intimidacao', 'intuicao', 'investigacao', 'jogatina', 'ladinagem', 'luta', 'misticismo', 'nobreza', 'oficio', 'percepcao',
  'pilotagem', 'pontaria', 'reflexos', 'religiao', 'sobrevivencia', 'vontade',
] as const;
const periciaDe = (d: Derivados, id: string): PericiaCalculada | undefined => d.pericias.find((p) => p.id === id);
const parcela = (p: PericiaCalculada, rotulo: string) => p.calculo.parcelas.find((x) => x.rotulo === rotulo)?.valor ?? 0;

/** o item mágico específico tem nome próprio ("Baluarte anão" no lugar de "Armadura completa") */
const nomeDaPeca = (f: Ficha, cat: Catalogo, base: { id: string; nome: string }, mods: readonly unknown[] | undefined) =>
  (magicosNaConta(f) ? especificoDe(cat, base.id, mods)?.nome : undefined) ?? base.nome;

/** Nome e números da linha de armadura ou de escudo: os números são os da conta da ficha (`d`), sem segunda soma. */
function armaduraInfo(f: Ficha, d: Derivados, cat: Catalogo, escudo: boolean) {
  const e = escudo ? f.escudo : f.armadura;
  const p = e ? cat.armaduras[e.id] : undefined;
  if (!e || !p || (p.tipo === 'escudo') !== escudo) return { nome: '', defesa: 0, penalidade: 0 };
  return { nome: nomeDaPeca(f, cat, p, e.mods), ...d.armaduraEscudo.linhas[escudo ? 'escudo' : 'armadura'] };
}

/**
 * "Outros" da Defesa: tudo que não é 10, atributo, armadura e escudo (raça, poderes, globais e o campo livre). A condição
 * fica de fora: o campo grava por diferença, e com ela dentro a penalidade viraria bônus escrito à mão.
 */
function defesaOutros(f: Ficha, d: Derivados, cat: Catalogo): number {
  const condicao = d.defesa.parcelas.reduce((s, p) => s + (p.condicao ? p.valor : 0), 0);
  return d.defesa.total - condicao - 10 - d.defesaAtributo - armaduraInfo(f, d, cat, false).defesa - armaduraInfo(f, d, cat, true).defesa;
}

/** Valores dos campos que ficam fora das seções repetidas. */
export function camposClassica(f: Ficha, d: Derivados, cat: Catalogo): Campos {
  const c: Record<string, Valor> = {};
  const leitura = new Set<string>();
  const ro = (nome: string, v: Valor) => {
    c[nome] = v;
    leitura.add(nome);
  };
  c.attr_character_name = f.nome;
  c.attr_playername = f.jogador;
  c.attr_xp = String(f.xp);
  // raça, origem, classe e divindade: digitar o nome de uma opção do livro (a lista de sugestões vem do catálogo) faz a mesma troca do modo Editar
  c.attr_trace = cat.racas[f.racaId]?.nome ?? '';
  c.attr_torigin = cat.origens[f.origemId]?.nome ?? '';
  const textoClasse = d.niveisClasse.map((n) => `${cat.classes[n.classe]?.nome ?? n.classe} ${n.nivel}`).join(' / ');
  if (d.niveisClasse.length > 1) ro('attr_tlevel', textoClasse); // multiclasse: o assistente de subir de nível é quem muda
  else c.attr_tlevel = textoClasse;
  ro('attr_charnivel', String(d.nivel));
  c.attr_divindade = cat.deuses[f.divindadeId]?.nome ?? '';
  for (const a of ATRIBUTOS) c[`attr_${a}`] = txt(d.atributos[a].total);

  ro('attr_vidatotal', txt(d.pvMax.total));
  c.attr_vida = txt(f.pvAtual ?? d.pvMax.total);
  c.attr_vidatemp = txt(f.pvTemp ?? 0);
  ro('attr_manatotal', txt(d.pmMax.total));
  c.attr_mana = txt(f.pmAtual ?? d.pmMax.total);
  c.attr_manatemp = txt(f.pmTemp ?? 0);

  // Defesa = 10 + atributo + armadura + escudo + outros ("outros" absorve raça, poderes, condições e globais)
  const arm = armaduraInfo(f, d, cat, false);
  const esc = armaduraInfo(f, d, cat, true);
  const atrDef = f.atributoDefesa ?? 'des';
  const somaAtr = f.defesaSomaAtributo !== false;
  c.attr_modatributodefesa = SIGLA[atrDef];
  c.attr_defesaatributo = somaAtr ? 'Sim' : 'Não';
  ro('attr_defesafake', txt(d.defesa.total));
  ro('attr_defesaarmadura', txt(arm.defesa));
  ro('attr_defesaescudo', txt(esc.defesa));
  c.attr_defesaoutros = txt(defesaOutros(f, d, cat));
  c.attr_armadura1 = arm.nome || 'Armadura';
  ro('attr_armaduradefesa1', txt(arm.defesa));
  ro('attr_armadurapenalidade1', txt(arm.penalidade));
  c.attr_armadura2 = esc.nome || 'Escudo';
  ro('attr_armaduradefesa2', txt(esc.defesa));
  ro('attr_armadurapenalidade2', txt(esc.penalidade));
  ro('attr_proficiencias', [d.proficiencias.join(', '), f.idiomas?.trim() ? `Idiomas: ${f.idiomas.trim()}` : ''].filter(Boolean).join('\n'));
  ro('attr_tamanho', nomeTamanho(d.tamanho));
  ro('attr_deslocamento', `${d.deslocamento.total} m (${quadradosDe(d.deslocamento.total)} q)`);

  // CD das magias
  if (d.cdMagia && d.magiasInfo.atributo) {
    ro('attr_cdtotal', txt(d.cdMagia.total));
    ro('attr_cdatributo', SIGLA[d.magiasInfo.atributo]);
    ro('attr_cdequips', '0');
    ro('attr_cdpoderes', '0');
    ro('attr_cdoutros', '0');
  }

  // perícias
  for (const k of PERICIAS_LINHA) {
    const p = periciaDe(d, k);
    if (!p) continue;
    const treino = parcela(p, 'treino');
    // treino: dá para marcar/desmarcar o que vem de "perícias extras"; o que vem de classe, origem ou raça só muda no assistente/Editar
    const outras = p.fontesTreino.some((x) => x !== 'extra');
    if (outras) ro(`attr_${k}_treinada`, p.treinada);
    else c[`attr_${k}_treinada`] = p.treinada;
    ro(`attr_${k}total`, txt(p.calculo.total));
    c[`attr_${k}atributo2`] = SIGLA[p.atributo];
    ro(`attr_${k}treino`, txt(treino));
    ro(`attr_${k}outros`, txt(p.calculo.total - d.atributos[p.atributo].total - treino));
  }
  c.attr_oficionome = f.oficioEspecializacao;

  // carga e dinheiro
  c.attr_ts = txt(f.dinheiro);
  ro('attr_carga', String(d.carga.usados));
  ro('attr_limite', txt(d.carga.limite));
  ro('attr_maxima', txt(d.carga.maximo));
  ro('attr_to', '0');
  ro('attr_extraslot', '0');
  c.attr_charnotes = f.anotacoes;
  // a conta de cada número calculado, na dica do campo (é onde aparece a condição que o mudou)
  const dicas: Record<string, string> = { attr_defesafake: d.defesa.texto, attr_deslocamento: d.deslocamento.texto };
  for (const a of ATRIBUTOS) if (d.testesAtributo[a].total !== d.atributos[a].total) dicas[`attr_${a}`] = d.testesAtributo[a].texto;
  for (const k of PERICIAS_LINHA) {
    const p = periciaDe(d, k);
    if (p) dicas[`attr_${k}total`] = p.calculo.texto;
  }
  return { campos: c, leitura, dicas };
}

const tipoDe = (a: AtaqueCalculado) => /corpo/i.test(a.alcance);
const nomeAtr = (a?: AtributoId | 'nenhum') => (a && a !== 'nenhum' ? NOME_ATRIBUTO[a] : 'Nenhum');

/** Itens de cada seção repetida. */
export function listasClassica(f: Ficha, d: Derivados, cat: Catalogo): Record<Secao, ItemLista[]> {
  const mk = (chave: string, campos: Record<string, Valor>, leitura: string[] = Object.keys(campos)): ItemLista => ({ chave, campos, leitura: new Set(leitura) });
  const ro = (campos: Record<string, Valor>, livres: string[]) => Object.keys(campos).filter((k) => !livres.includes(k));
  const attacks = d.ataques.map((a) => {
    const m = /^(\d+)\/x(\d+)$/.exec(a.critico) ?? /^x(\d+)$/.exec(a.critico);
    const margem = m && m.length === 3 ? m[1] : '20';
    const mult = m ? m[m.length - 1] : '2';
    const per = periciaDe(d, a.pericia)?.nome ?? a.pericia;
    const opc = f.ataqueOpcoes?.[a.chave];
    return { dicas: { attr_bonusataque: a.teste.texto }, ...mk(
      a.chave,
      {
        attr_nomeataque: a.nome,
        attr_bonusataque: sinal(a.teste.total),
        attr_danoataque: a.dano,
        attr_danoextraataque: String(a.extra?.fixo ?? 0),
        attr_dadoextraataque: a.extra?.dados ?? '0',
        attr_margemcriticoataque: margem,
        attr_multiplicadorcriticoataque: mult,
        attr_ataquedescricao: a.descricao ?? '',
        attr_ataquepericia: per,
        attr_ataquetipodedano: a.tipoDano,
        attr_ataquealcance: a.alcance,
        attr_modatributodano: opc?.atributoDano ? nomeAtr(opc.atributoDano) : tipoDe(a) ? 'Força' : 'Nenhum',
      },
      ['attr_nomeataque', 'attr_bonusataque', 'attr_danoataque'],
    ) };
  });
  const habil = (h: Derivados['habilidades'][number], nome: string, desc: string) =>
    mk(h.id, { [nome]: h.nome, attr_skillexecucao: '', attr_skillpm: '', attr_skillfonte: h.origem, [desc]: h.descricao });
  const deClasseOuRaca = (h: Derivados['habilidades'][number]) => /^(Classe|Raça) \(/.test(h.origem);
  const abilities = d.habilidades.filter(deClasseOuRaca).map((h) => habil(h, 'attr_nameability', 'attr_abilitydescription'));
  const powers = d.habilidades.filter((h) => !deClasseOuRaca(h)).map((h) => habil(h, 'attr_namepower', 'attr_powerdescription'));
  const circulo = (n: number) =>
    d.magias
      .filter((m) => m.circulo === n)
      .map((m) =>
        mk(m.id, {
          attr_namespell: `${m.nome} (${m.pm} PM)`,
          attr_spelltipo: m.escola,
          attr_spellexecucao: m.execucao,
          attr_spellalcance: m.alcance,
          attr_spellduracao: m.duracao,
          attr_spellalvoarea: '',
          attr_spellresistencia: '',
          attr_spelldescription: [m.descricao, ...m.aprimoramentos].join('\n'),
        }),
      );
  const equipment: ItemLista[] = [];
  const addEq = (chave: string, nome: string, qtd: number, esp: number, descricao: string, livres: string[]) => {
    const campos = { attr_equipquantity: String(qtd), attr_equipname: nome, attr_equipslot: String(esp), attr_eqpdescription: descricao };
    equipment.push(mk(chave, campos, ro(campos, livres)));
  };
  f.armas.forEach((e, k) => {
    const a = cat.armas[e.id];
    if (a) addEq(`arma:${k}`, nomeDaPeca(f, cat, a, e.mods), 1, a.espacos ?? 0, '', []);
  });
  const arm = f.armadura ? cat.armaduras[f.armadura.id] : undefined;
  if (arm) addEq('armadura', nomeDaPeca(f, cat, arm, f.armadura!.mods), 1, arm.espacos, '', []);
  const esc = f.escudo ? cat.armaduras[f.escudo.id] : undefined;
  if (esc) addEq('escudo', nomeDaPeca(f, cat, esc, f.escudo!.mods), 1, esc.espacos, '', []);
  f.itens.forEach((it, k) => {
    // consumido até o fim: some da lista
    if (it.quantidade === 0) return;
    if (it.magico) {
      const im = cat.itensMagicos[it.id];
      if (im) addEq(`item:${k}`, im.nome, it.quantidade, im.categoria === 'pocao' ? 0.5 : 1, 'Item mágico.', ['attr_equipquantity']);
    } else {
      const i = cat.itens[it.id];
      if (i) addEq(`item:${k}`, i.nome, it.quantidade, i.espacos ?? 0, '', ['attr_equipquantity']);
    }
  });
  f.itensLivres.forEach((it, k) => addEq(`livre:${k}`, it.nome, it.quantidade, it.espacos, '', ['attr_equipquantity', 'attr_equipname', 'attr_equipslot']));
  return { attacks, abilities, powers, spells1: circulo(1), spells2: circulo(2), spells3: circulo(3), spells4: circulo(4), spells5: circulo(5), equipment };
}

/** Grava a edição de um campo principal. Devolve false se o campo não grava (é só exibição). */
export function gravarClassica(f: Ficha, d: Derivados, cat: Catalogo, nome: string, valor: Valor): boolean {
  const v = typeof valor === 'string' ? valor : '';
  const n = inteiro(valor);
  switch (nome) {
    case 'attr_character_name': f.nome = v; return true;
    case 'attr_playername': f.jogador = v; return true;
    case 'attr_xp': f.xp = Math.max(0, n); return true;
    case 'attr_ts': f.dinheiro = Math.max(0, n); return true;
    case 'attr_charnotes': f.anotacoes = v; return true;
    case 'attr_oficionome': f.oficioEspecializacao = v; return true;
    case 'attr_vida': f.pvAtual = limitarPv(n, d.pvMax.total); return true;
    case 'attr_vidatemp': f.pvTemp = Math.max(0, n); return true;
    case 'attr_mana': f.pmAtual = limitarPm(n, d.pmMax.total); return true;
    case 'attr_manatemp': f.pmTemp = Math.max(0, n); return true;
    case 'attr_modatributodefesa': {
      const a = DE_SIGLA(v);
      if (!a) return false;
      if (a === 'des') delete f.atributoDefesa;
      else f.atributoDefesa = a;
      return true;
    }
    case 'attr_defesaatributo':
      if (v === 'Não') f.defesaSomaAtributo = false;
      else delete f.defesaSomaAtributo;
      return true;
    case 'attr_defesaoutros': f.outrosDefesa += n - defesaOutros(f, d, cat); return true;
    case 'attr_trace': {
      const id = idPorNome(cat.racas, v);
      if (!id) return false;
      if (id !== f.racaId) { f.racaId = id; trocarRaca(f); }
      return true;
    }
    case 'attr_torigin': {
      const id = idPorNome(cat.origens, v);
      if (!id) return false;
      if (id !== f.origemId) { f.origemId = id; trocarOrigem(f); }
      return true;
    }
    case 'attr_divindade': {
      const id = v.trim() ? idPorNome(cat.deuses, v) : '';
      if (id === undefined) return false;
      if (id !== f.divindadeId) { f.divindadeId = id; trocarDeus(f); }
      return true;
    }
    case 'attr_tlevel': {
      if ((f.niveisClasse?.length ?? 0) > 1) return false;
      const id = idPorNome(cat.classes, v.replace(/[\s\d]+$/, ''));
      if (!id || !podeTrocarClasse(f, id, cat)) return false;
      if (id !== f.classeId) { f.classeId = id; trocarClasse(f); }
      return true;
    }
    case 'attr_armadura1':
    case 'attr_armadura2': {
      const escudo = nome === 'attr_armadura2';
      const lista = Object.values(cat.armaduras).filter((a) => (a.tipo === 'escudo') === escudo);
      const alvo = v.trim() && norm(v) !== norm(escudo ? 'Escudo' : 'Armadura') ? lista.find((a) => norm(a.nome) === norm(v)) : undefined;
      if (v.trim() && !alvo && norm(v) !== norm(escudo ? 'Escudo' : 'Armadura')) return false;
      const atual = escudo ? f.escudo : f.armadura;
      const novo = alvo ? (atual?.id === alvo.id ? atual : { id: alvo.id, mods: [] }) : null;
      if (escudo) f.escudo = novo;
      else f.armadura = novo;
      return true;
    }
  }
  const trei = /^attr_(\w+)_treinada$/.exec(nome);
  if (trei) {
    const p = periciaDe(d, trei[1]);
    if (!p || p.fontesTreino.some((x) => x !== 'extra')) return false;
    const marcar = valor === true;
    const tem = f.periciasExtras.includes(p.id);
    if (marcar && !tem) f.periciasExtras.push(p.id);
    else if (!marcar && tem) f.periciasExtras = f.periciasExtras.filter((x) => x !== p.id);
    return true;
  }
  const attr = /^attr_(for|des|con|int|sab|car)$/.exec(nome);
  if (attr) {
    const a = attr[1] as AtributoId;
    // o valor mostrado é o total; a diferença entra no valor-base (modificador direto)
    f.atributosBase[a] += n - d.atributos[a].total;
    return true;
  }
  const per = /^attr_(\w+?)atributo2$/.exec(nome);
  if (per) {
    const id = per[1];
    const p = periciaDe(d, id);
    const a = DE_SIGLA(v);
    if (!p || !a) return false;
    const mapa = { ...(f.atributoPericia ?? {}) };
    if (a === p.atributoPadrao) delete mapa[id];
    else mapa[id] = a;
    if (Object.keys(mapa).length) f.atributoPericia = mapa;
    else delete f.atributoPericia;
    return true;
  }
  return false;
}

/** Grava a edição de um campo de um item de seção repetida (ataques: opções; equipamento: quantidade, nome e espaços dos itens livres). */
export function gravarItemClassica(f: Ficha, d: Derivados, secao: Secao, chave: string, nome: string, valor: Valor, cat?: Catalogo): boolean {
  if (secao === 'equipment') return gravarEquipamento(f, chave, nome, valor);
  if (secao !== 'attacks') return false;
  const a = d.ataques.find((x) => x.chave === chave);
  if (!a) return false;
  const v = typeof valor === 'string' ? valor.trim() : '';
  const opcs = { ...(f.ataqueOpcoes ?? {}) };
  const o = { ...(opcs[chave] ?? {}) };
  if (nome === 'attr_ataquedescricao') (v ? (o.descricao = v) : delete o.descricao);
  else if (nome === 'attr_ataquetipodedano') (v && v !== a.padrao.tipoDano ? (o.tipoDano = v) : delete o.tipoDano);
  else if (nome === 'attr_ataquealcance') (v && v !== a.padrao.alcance ? (o.alcance = v) : delete o.alcance);
  else if (nome === 'attr_danoextraataque' || nome === 'attr_dadoextraataque') {
    // o que a arma (homebrew) já traz: apagar volta a isto; 0 digitado fica 0 (tira o da arma)
    const arma = f.homebrew?.find((x) => x.id === a.armaId)?.dados as { dano_extra?: number; dados_extra?: string } | undefined;
    const numero = nome === 'attr_danoextraataque';
    const padrao = numero ? (arma?.dano_extra ? String(arma.dano_extra) : null) : arma?.dados_extra || null;
    const lido = !v || v === '0' ? v : numero ? (/^[+-]?\d{1,3}$/.test(v) ? String(Number(v)) : null) : dadosExtra(v) || null;
    if (lido === null) return false;
    const chaveOpc = numero ? 'danoExtra' : 'dadosExtra';
    if (!lido || lido === padrao) delete o[chaveOpc];
    else o[chaveOpc] = lido;
  }
  else if (nome === 'attr_modatributodano') {
    if (v === 'Nenhum') o.atributoDano = 'nenhum';
    else {
      const id = ATRIBUTOS.find((x) => NOME_ATRIBUTO[x] === v);
      if (!id) return false;
      o.atributoDano = id;
    }
  } else if (nome === 'attr_ataquepericia') {
    const p = (cat?.pericias ?? []).find((x) => x.nome === v) ?? d.pericias.find((x) => x.nome === v);
    if (!p) return false;
    if (p.id === a.periciaPadrao) delete o.pericia;
    else o.pericia = p.id;
  } else if (nome === 'attr_margemcriticoataque' || nome === 'attr_multiplicadorcriticoataque') {
    const m = /^(\d+)\/x(\d+)$/.exec(a.critico) ?? /^x(\d+)$/.exec(a.critico);
    let margem = m && m.length === 3 ? Number(m[1]) : 20;
    let mult = m ? Number(m[m.length - 1]) : 2;
    const n = inteiro(valor);
    if (nome === 'attr_margemcriticoataque') margem = Math.min(20, Math.max(2, n));
    else mult = Math.min(10, Math.max(2, n));
    const txt = margem === 20 ? `x${mult}` : `${margem}/x${mult}`;
    if (txt === a.padrao.critico) delete o.critico;
    else o.critico = txt;
  } else return false;
  if (Object.keys(o).length) opcs[chave] = o;
  else delete opcs[chave];
  if (Object.keys(opcs).length) f.ataqueOpcoes = opcs;
  else delete f.ataqueOpcoes;
  return true;
}

function gravarEquipamento(f: Ficha, chave: string, nome: string, valor: Valor): boolean {
  const [tipo, ix] = chave.split(':');
  const k = Number(ix);
  const n = Math.max(0, inteiro(valor));
  const v = typeof valor === 'string' ? valor : '';
  if (tipo === 'item' && f.itens[k] && nome === 'attr_equipquantity') {
    f.itens[k].quantidade = Math.max(1, n);
    return true;
  }
  const l = tipo === 'livre' ? f.itensLivres[k] : undefined;
  if (!l) return false;
  if (nome === 'attr_equipquantity') l.quantidade = Math.max(1, n);
  else if (nome === 'attr_equipname') l.nome = v;
  else if (nome === 'attr_equipslot') l.espacos = Math.max(0, Number(v.replace(',', '.')) || 0);
  else return false;
  return true;
}

// ---------- adicionar e remover itens das seções repetidas ("+Add" e a lixeira do "Modify") ----------
export interface OpcaoAdd {
  id: string;
  rotulo: string;
  detalhe?: string;
}

export const TITULO_SECAO: Record<Secao, string> = {
  attacks: 'Adicionar arma',
  abilities: 'Habilidades de classe e raça',
  powers: 'Adicionar poder geral',
  spells1: 'Adicionar magia de 1º círculo',
  spells2: 'Adicionar magia de 2º círculo',
  spells3: 'Adicionar magia de 3º círculo',
  spells4: 'Adicionar magia de 4º círculo',
  spells5: 'Adicionar magia de 5º círculo',
  equipment: 'Adicionar equipamento',
};
/** Seções em que o "+Add" abre uma lista do catálogo (habilidades vêm de classe e raça). */
export const podeAdicionar = (s: Secao): boolean => s !== 'abilities';
export const AVISO_ABILITIES = 'As habilidades de classe e raça vêm da classe, do nível e da raça. Poderes de classe: Subir de nível ou modo Editar.';

const nomeCirculo = (s: Secao) => (s.startsWith('spells') ? Number(s.slice(6)) : 0);

export function opcoesAdicionar(f: Ficha, d: Derivados, cat: Catalogo, secao: Secao): OpcaoAdd[] {
  const ord = (a: OpcaoAdd, b: OpcaoAdd) => a.rotulo.localeCompare(b.rotulo, 'pt-BR');
  if (secao === 'attacks') return Object.values(cat.armas).filter((a) => !a.faltando).map((a) => ({ id: a.id, rotulo: a.nome, detalhe: `${a.dano}, ${a.alcance_tipo.replace(/_/g, ' ')}${sufixoLivro(a)}` })).sort(ord);
  if (secao === 'powers') {
    const tem = new Set([...f.poderesGerais, ...f.poderesConcedidos, ...d.habilidades.map((h) => h.id)]);
    return Object.values(cat.poderes)
      .filter((p) => !p.faltando && p.categoria !== 'concedido' && !tem.has(p.id) &&
        (p.categoria !== 'distincao' || f.livroARisca === false || !d.faltaPrereq(p.id).length))
      .map((p) => {
        const falta = d.faltaPrereq(p.id);
        return { id: p.id, rotulo: p.nome, detalhe: (falta.length ? `pré-requisito: ${falta.join('; ')}` : p.categoria) + sufixoLivro(p) };
      })
      .sort(ord);
  }
  if (secao.startsWith('spells')) {
    const n = nomeCirculo(secao);
    return Object.values(cat.magias)
      .filter((m) => !m.faltando && m.circulo === n && !f.magiasIds.includes(m.id) && d.conjuradores.some((c) => c.circuloMax >= m.circulo && !!cat.classes[c.classe]?.magias && magiaDaClasse(cat.classes[c.classe].magias!, m, circulosAbencoados(f, cat.classes[c.classe]))))
      .map((m) => ({ id: m.id, rotulo: m.nome, detalhe: `${m.escola}, ${m.pm} PM${sufixoLivro(m)}` }))
      .sort(ord);
  }
  if (secao === 'equipment') {
    const lista: OpcaoAdd[] = [{ id: 'livre:', rotulo: 'Item livre (você digita o nome)', detalhe: 'nome, quantidade e espaços' }];
    for (const a of Object.values(cat.armas)) if (!a.faltando) lista.push({ id: `arma:${a.id}`, rotulo: a.nome, detalhe: `arma${sufixoLivro(a)}` });
    for (const a of Object.values(cat.armaduras)) if (!a.faltando) lista.push({ id: `${a.tipo === 'escudo' ? 'escudo' : 'armadura'}:${a.id}`, rotulo: a.nome, detalhe: (a.tipo === 'escudo' ? 'escudo' : `armadura ${a.tipo}`) + sufixoLivro(a) });
    for (const i of Object.values(cat.itens)) if (!i.faltando) lista.push({ id: `item:${i.id}`, rotulo: i.nome, detalhe: i.categoria + sufixoLivro(i) });
    for (const i of Object.values(cat.itensMagicos)) if (!i.faltando) lista.push({ id: `magico:${i.id}`, rotulo: i.nome, detalhe: `mágico, ${i.categoria}${sufixoLivro(i)}` });
    return [lista[0], ...lista.slice(1).sort(ord)];
  }
  return [];
}

/** Aplica a escolha do "+Add". `nome` só vale para "livre:". */
export function adicionarClassica(f: Ficha, secao: Secao, id: string, nome = ''): boolean {
  if (secao === 'attacks') {
    f.armas.push({ id, mods: [] });
    return true;
  }
  if (secao === 'powers') {
    if (!f.poderesGerais.includes(id)) f.poderesGerais.push(id);
    return true;
  }
  if (secao.startsWith('spells')) {
    if (!f.magiasIds.includes(id)) f.magiasIds.push(id);
    return true;
  }
  if (secao !== 'equipment') return false;
  const [tipo, ...resto] = id.split(':');
  const alvo = resto.join(':');
  if (tipo === 'livre') {
    if (!nome.trim()) return false;
    f.itensLivres.push({ nome: nome.trim(), quantidade: 1, espacos: 1 });
  } else if (tipo === 'arma') f.armas.push({ id: alvo, mods: [] });
  else if (tipo === 'armadura') f.armadura = { id: alvo, mods: [] };
  else if (tipo === 'escudo') f.escudo = { id: alvo, mods: [] };
  else if (tipo === 'item' || tipo === 'magico') {
    const ex = f.itens.find((i) => i.id === alvo && !!i.magico === (tipo === 'magico'));
    if (ex) ex.quantidade += 1;
    else f.itens.push({ id: alvo, quantidade: 1, ...(tipo === 'magico' ? { magico: true } : {}) });
  } else return false;
  return true;
}

/** Remove um item (lixeira do "Modify"). Devolve false (com a razão em `motivo`) se o item não é removível por aqui. */
export function removerClassica(f: Ficha, d: Derivados, secao: Secao, chave: string): { ok: boolean; motivo?: string } {
  if (secao === 'attacks') {
    const a = d.ataques.find((x) => x.chave === chave);
    if (!a) return { ok: false };
    const nIgual = d.ataques.filter((x) => x.armaId === a.armaId).findIndex((x) => x.chave === chave);
    let c = -1;
    const k = f.armas.findIndex((e) => e.id === a.armaId && ++c === nIgual);
    if (k < 0) return { ok: false, motivo: 'Este ataque não vem de uma arma (é o ataque desarmado ou natural da raça).' };
    f.armas.splice(k, 1);
    return { ok: true };
  }
  if (secao === 'powers') {
    if (!f.poderesGerais.includes(chave)) return { ok: false, motivo: 'Este poder vem da origem, da raça ou da divindade: mude pela origem/raça/divindade.' };
    f.poderesGerais = f.poderesGerais.filter((x) => x !== chave);
    return { ok: true };
  }
  if (secao.startsWith('spells')) {
    if (!f.magiasIds.includes(chave)) return { ok: false, motivo: 'Esta magia vem da classe ou do nível (não foi escolhida por você).' };
    f.magiasIds = f.magiasIds.filter((x) => x !== chave);
    return { ok: true };
  }
  if (secao === 'equipment') {
    const [tipo, ix] = chave.split(':');
    const k = Number(ix);
    if (tipo === 'arma' && f.armas[k]) f.armas.splice(k, 1);
    else if (tipo === 'armadura') f.armadura = null;
    else if (tipo === 'escudo') f.escudo = null;
    else if (tipo === 'item' && f.itens[k]) f.itens.splice(k, 1);
    else if (tipo === 'livre' && f.itensLivres[k]) f.itensLivres.splice(k, 1);
    else return { ok: false };
    return { ok: true };
  }
  return { ok: false, motivo: AVISO_ABILITIES };
}

/** Rolagem de um botão `roll_*` (nulo = o botão só abre/fecha os detalhes do item). */
export function rolagemClassica(d: Derivados, nome: string, secao?: Secao, chave?: string): ResultadoFicha | null {
  if (secao === 'attacks') {
    const a = d.ataques.find((x) => x.chave === chave);
    return a && nome === 'roll_attack' ? rolarAtaqueFicha(a) : null;
  }
  if (secao) return null;
  const at = /^roll_(for|des|con|int|sab|car)$/.exec(nome);
  if (at) {
    const a = at[1] as AtributoId;
    return rolarTeste(NOME_ATRIBUTO[a], d.testesAtributo[a].total);
  }
  const id = nome === 'roll_oficio1' ? 'oficio' : nome.replace(/^roll_/, '');
  const p = (PERICIAS_LINHA as readonly string[]).includes(id) ? periciaDe(d, id) : undefined;
  return p ? rolarTeste(p.nome, p.calculo.total) : null;
}
