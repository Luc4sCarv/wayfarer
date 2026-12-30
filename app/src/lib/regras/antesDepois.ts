// Ficha antiga: o que mudaria se os itens entrassem na conta, para a pessoa aceitar ou não. TypeScript puro.
import { textoExtra } from '../dados';
import { calcular } from './calculos';
import { NOME_TIPO_DANO, type TipoDano } from './defesas';
import { pecasDaFicha, temItemEmUso, type Peca } from './emUso';
import { comSinal } from './formato';
import { melhoriasDoItem } from './melhorias';
import { valorDe } from './motorEfeitos';
import { ATRIBUTOS, NOME_ATRIBUTO, type Calculo, type Catalogo, type Derivados, type Efeito, type Ficha, type Parcela } from './tipos';

export type Grupo = 'numeros' | 'atributos' | 'pericias' | 'ataques';

export interface Mudanca {
  grupo: Grupo;
  rotulo: string;
  antes: string;
  depois: string;
  /** o que entrou e saiu da conta */
  origem: string;
}

export interface Falta {
  /** item do catálogo que tira a penalidade */
  id: string;
  nome: string;
  /** motivo em uma linha */
  texto: string;
}

export interface AvisoItens {
  /** o que a ficha ainda não respondeu */
  itens: boolean;
  poderes: boolean;
  classes: boolean;
  mudancas: Mudanca[];
  /** o que passa a existir além dos números: ataques, sentidos, magias, botões, escolhas, lembretes */
  novidades: { titulo: string; lista: string[] }[];
  /** penalidades que aparecem porque a ficha não tem o item */
  faltas: Falta[];
  /** itens com bônus que só valem depois de marcados em "Em uso" */
  aEquipar: string[];
  /** os itens mágicos esperam resposta */
  magicos: boolean;
}

/** Melhoria que entrou no lugar de outra numa arma. */
interface Troca {
  superior: string;
  inferior: string;
}

/**
 * O que há nas parcelas novas que não havia, e o que saiu, em palavras. Numa arma (`arma`), o nome dela some dos
 * rótulos e a superior no lugar da inferior é dita assim ("Atroz substitui Cruel"), sem a soma antiga por cima.
 */
function origem(antes: readonly Parcela[], depois: readonly Parcela[], arma = '', trocas: readonly Troca[] = []): string {
  const chave = (p: Parcela) => `${p.rotulo}|${p.valor}`;
  const a = new Set(antes.map(chave));
  const d = new Set(depois.map(chave));
  const curto = (r: string) => (arma && r.startsWith(`${arma} (`) ? r.slice(arma.length + 2).replace(/\)(?=$|:)/, '') : r);
  const falado = (r: string) => (r === 'equip.' ? 'soma antiga das melhorias' : curto(r));
  const trocadas = new Set(trocas.map((t) => t.superior));
  const entram = depois.filter((p) => !a.has(chave(p)) && !trocadas.has(curto(p.rotulo)));
  let saem = antes.filter((p) => !d.has(chave(p)) && !(trocas.length && p.rotulo === 'equip.'));
  // o que só mudou de valor ("Car: +2 → -2") e o atributo que entra no lugar de outro são uma frase, não um "sai"
  const atributo = (r: string) => /^(For|Des|Con|Int|Sab|Car)$/.test(r);
  const ditas = entram.map((p) => {
    const igual = saem.find((x) => x.rotulo === p.rotulo) ?? (atributo(p.rotulo) ? saem.find((x) => atributo(x.rotulo)) : undefined);
    if (!igual) return `${curto(p.rotulo)} ${comSinal(p.valor)}`;
    saem = saem.filter((x) => x !== igual);
    return igual.rotulo === p.rotulo
      ? `${curto(p.rotulo)}: ${comSinal(igual.valor)} → ${comSinal(p.valor)}`
      : `${p.rotulo} ${comSinal(p.valor)} no lugar de ${igual.rotulo} ${comSinal(igual.valor)}`;
  });
  return [
    ...trocas.map((t) => `${t.superior} substitui ${t.inferior}`),
    ...ditas,
    // o atributo que zera deixa de ter parcela: dizer que foi a zero
    ...saem.map((p) => (atributo(p.rotulo) ? `${p.rotulo}: ${comSinal(p.valor)} → +0` : `sai ${falado(p.rotulo)} ${comSinal(p.valor)}`)),
  ].join(', ');
}

/** Superiores no lugar das inferiores em cada ataque de arma (a chave do ataque é `id#ordem`). */
function trocasDasArmas(f: Ficha, cat: Catalogo): Map<string, Troca[]> {
  const saida = new Map<string, Troca[]>();
  const vistas = new Map<string, number>();
  const nome = (id: string) => cat.melhorias[id]?.nome ?? id;
  for (const e of Array.isArray(f.armas) ? f.armas : []) {
    if (!cat.armas[e?.id]) continue;
    const n = vistas.get(e.id) ?? 0;
    vistas.set(e.id, n + 1);
    const r = melhoriasDoItem(cat, Array.isArray(e.mods) ? e.mods : [], { categorias: ['arma'], itemId: e.id }, f.livroARisca !== false);
    saida.set(`${e.id}#${n}`, Object.entries(r.substituidas).map(([inferior, superior]) => ({ inferior: nome(inferior), superior: nome(superior) })));
  }
  return saida;
}

function comparar(a: Derivados, d: Derivados, trocas: Map<string, Troca[]> = new Map()): Mudanca[] {
  const saida: Mudanca[] = [];
  let grupo: Grupo = 'numeros';
  const conta = (rotulo: string, x: Calculo | null | undefined, y: Calculo | null | undefined, sinal = false) => {
    if (!x || !y || x.total === y.total) return;
    const t = (n: number) => (sinal ? comSinal(n) : String(n));
    saida.push({ grupo, rotulo, antes: t(x.total), depois: t(y.total), origem: origem(x.parcelas, y.parcelas) });
  };
  const texto = (rotulo: string, antes: string, depois: string, de = '') => {
    if (antes !== depois) saida.push({ grupo, rotulo, antes, depois, origem: de });
  };
  grupo = 'atributos';
  for (const k of ATRIBUTOS) conta(NOME_ATRIBUTO[k], a.atributos[k], d.atributos[k], true);
  grupo = 'numeros';
  const troca = !a.poderes.atributoPv ? d.poderes.atributoPv : null;
  if (!troca) conta('PV máximos', a.pvMax, d.pvMax);
  else if (a.pvMax.total !== d.pvMax.total) {
    // o atributo muda em todos os níveis: a frase diz isso no lugar de listar as parcelas que saem e entram
    const semAtributo = (p: Parcela) => !/\b(Con|For|Des|Int|Sab|Car)\b/.test(p.rotulo);
    const resto = origem(a.pvMax.parcelas.filter(semAtributo), d.pvMax.parcelas.filter(semAtributo));
    saida.push({ grupo, rotulo: 'PV máximos', antes: String(a.pvMax.total), depois: String(d.pvMax.total), origem: [`${troca.fonte}: ${NOME_ATRIBUTO[troca.atributo]} no lugar de Constituição`, resto].filter(Boolean).join(', ') });
  }
  conta('PM máximos', a.pmMax, d.pmMax);
  conta('Defesa', a.defesa, d.defesa);
  conta('Deslocamento', a.deslocamento, d.deslocamento);
  conta('CD das magias', a.cdMagia, d.cdMagia);
  texto('Limite de carga', String(a.carga.limite), String(d.carga.limite));
  texto('Carga usada', String(a.carga.usados), String(d.carga.usados), 'melhorias que ocupam menos espaço');
  // a que a ficha mostra como "—" (só treinada, sem treino) não muda nada na tela
  grupo = 'pericias';
  // o treino que entra ou sai aparece mesmo com o total igual: muda o número nos níveis seguintes e o que exige treino
  d.pericias.forEach((p, i) => {
    const x = a.pericias[i];
    if (!x) return;
    if (x.treinada === p.treinada) return void (p.utilizavel && conta(p.nome, x.calculo, p.calculo, true));
    const dito = (y: typeof p) => `${comSinal(y.calculo.total)} (${y.treinada ? 'treinada' : 'sem treino'})`;
    texto(p.nome, dito(x), dito(p), origem(x.calculo.parcelas, p.calculo.parcelas));
  });
  grupo = 'ataques';
  d.ataques.forEach((y) => {
    const x = a.ataques.find((z) => z.chave === y.chave);
    if (!x) return;
    const t = trocas.get(y.chave) ?? [];
    if (x.teste.total !== y.teste.total) saida.push({ grupo, rotulo: `${y.nome}: ataque`, antes: comSinal(x.teste.total), depois: comSinal(y.teste.total), origem: origem(x.teste.parcelas, y.teste.parcelas, y.nome, t) });
    texto(`${y.nome}: dano`, x.dano + textoExtra(x.extra), y.dano + textoExtra(y.extra), origem(x.danoCalculo.parcelas, y.danoCalculo.parcelas, y.nome, t));
    texto(`${y.nome}: crítico`, x.critico, y.critico);
    texto(`${y.nome}: alcance`, x.alcance, y.alcance);
  });
  return saida;
}

/** Efeitos em palavras ("+1 Atuação; +5 Atletismo (descendo com a corda)"); o que não muda nada fica de fora. */
export function descreverEfeitos(cat: Catalogo, efeitos: readonly Efeito[] | undefined): string {
  const nome = (p: string) => cat.pericias.find((x) => x.id === p)?.nome ?? p;
  const ctx = { nivel: 1, nivelClasse: 1, attr: () => 0, pesada: false, poderesTormenta: 0 };
  const METROS: Record<string, string> = { deslocamento_bonus: 'm de deslocamento' };
  const FIM: Record<string, string> = {
    ataque: 'no ataque', dano: 'no dano', defesa: 'na Defesa', penalidade_armadura: 'penalidade de armadura', pv_bonus: 'PV', pm_bonus: 'PM', pv_temp: 'PV temporários',
    pm_temp: 'PM temporários', carga: 'de carga', cd_magia: 'na CD das magias', limite_pm: 'no limite de PM', custo_pm_magia: 'PM no custo de magias pessoais', ...METROS,
  };
  // o que o item evita ("sem maleta, −5 em Cura") sai como "evita −5 em Cura"
  const ATRIBUTO: Record<string, string> = { for: 'Força', des: 'Destreza', con: 'Constituição', int: 'Inteligência', sab: 'Sabedoria', car: 'Carisma' };
  const evita = (e: Efeito) => {
    const p = e.pericia as string | { atributo?: string };
    const onde = typeof p === 'string' ? nome(p) : ATRIBUTO[p.atributo ?? ''] ?? '';
    return `evita ${comSinal(valorDe(e.valor, ctx))} em ${onde}${e.condicao ? ` ${String(e.condicao).replace(/ sem .*/, '')}` : ''}`;
  };
  return (efeitos ?? [])
    .map((e) => {
      if (e.sem_item) return evita(e);
      const v = comSinal(valorDe(e.valor, ctx));
      const quando = e.condicao ? ` (${String(e.condicao)})` : '';
      const soPara = e.requer === 'devoto' ? ' (devoto)' : e.requer === 'arcanista' ? ' (arcanista)' : '';
      const corpo = (() => {
        switch (e.tipo) {
          case 'pericia_bonus':
            if (e.pericia === 'escolha') return `${v} na perícia escolhida`;
            if (typeof e.pericia === 'string') return `${v} ${nome(e.pericia)}`;
            if (Array.isArray(e.pericia)) return `${v} ${e.pericia.map((p) => nome(String(p))).join(', ')}`;
            return `${v} perícias de ${String((e.pericia as { atributo?: string }).atributo ?? '').toUpperCase()}`;
          case 'resistencia':
            return `${v} ${e.teste === 'todas' ? 'resistências' : nome(String(e.teste))}`;
          case 'teste_atributo':
            return `${v} testes de ${String(e.atributo).toUpperCase()}`;
          case 'letal':
            return 'ataque desarmado letal';
          case 'lancamento':
            return 'entra no lançamento da magia';
          case 'usada_corpo':
            return `${v} no ataque corpo a corpo`;
          case 'lembrete':
            return String(e.texto);
          case 'dano_extra':
            return `+${String(e.dados ?? e.valor)} de dano`;
          case 'atributo_ataque':
            return `${String(e.atributo).toUpperCase()} no ataque`;
          case 'adaptavel':
            return 'dano maior com duas mãos';
          case 'duas_maos_marcial':
            return 'arma marcial com duas mãos';
          default:
            return FIM[e.tipo] ? `${v} ${FIM[e.tipo]}` : '';
        }
      })();
      return corpo ? corpo + quando + soPara : '';
    })
    .filter((t, i, l) => t && l.indexOf(t) === i)
    .join('; ');
}

/** Bônus que um item daria em uso; vazio = não dá nada. */
export const oQueDa = (cat: Catalogo, id: string): string => descreverEfeitos(cat, cat.itens[id]?.efeitos);

/** Magias que um poder passa a dar sozinho e que a ficha tinha marcado numa vaga que ele abria. */
function magiasDoPoder(f: Ficha, cat: Catalogo): string[] {
  const g = { ...f, poderesNaConta: true };
  const d = calcular(g, cat);
  const vagas = d.magiasInfo.conhecidas;
  if (vagas === null || f.magiasIds.length <= vagas) return [];
  const dadas = new Set(d.poderes.custoMagia.filter((x) => x.fonte.endsWith('(aprendida de novo)') && !x.daRaca).map((x) => x.magia!));
  return f.magiasIds.filter((id) => dadas.has(id)).slice(0, f.magiasIds.length - vagas);
}

/**
 * Liga a conta da F2b numa ficha antiga (muda a ficha). A magia que o poder dá sozinho e que estava numa vaga aberta
 * por ele sai da lista marcada, para não contar como aprendida duas vezes.
 */
export function aceitarPoderes(f: Ficha, cat: Catalogo): void {
  const saem = new Set(magiasDoPoder(f, cat));
  if (saem.size) f.magiasIds = f.magiasIds.filter((id) => !saem.has(id));
  f.poderesNaConta = true;
}

/** Responde o aviso: liga (ou deixa desligado) tudo que a ficha ainda não respondeu. */
export function responderAviso(f: Ficha, cat: Catalogo, aceitar: boolean): void {
  if (f.itensNaConta === undefined) f.itensNaConta = aceitar;
  if (f.poderesNaConta === undefined) {
    if (aceitar) aceitarPoderes(f, cat);
    else f.poderesNaConta = false;
  }
  if (f.classesNaConta === undefined) f.classesNaConta = aceitar;
  if (f.magicosNaConta === undefined) f.magicosNaConta = aceitar;
}

/** O que passa a existir com a conta ligada e não é um número que muda. */
function novidades(f: Ficha, cat: Catalogo, a: Derivados, d: Derivados): AvisoItens['novidades'] {
  const novos = (antes: readonly string[], depois: readonly string[]) => depois.filter((x) => !antes.includes(x));
  const atk = (x: Derivados['ataques'][number]) => `${x.nome}: ${comSinal(x.teste.total)}, ${x.dano}`;
  const chaves = new Set(a.ataques.map((x) => x.chave));
  // um por fonte: a Pele Corrompida dá a mesma redução a vários tipos de dano
  const juntar = (l: readonly { cabeca: string; alvo: string; fonte: string }[], frase: (cabeca: string, alvos: string, fonte: string) => string) => {
    const grupos = new Map<string, string[]>();
    for (const x of l) {
      const k = `${x.cabeca}|${x.fonte}`;
      grupos.set(k, [...(grupos.get(k) ?? []), x.alvo]);
    }
    return [...grupos].map(([k, alvos]) => frase(k.slice(0, k.indexOf('|')), alvos.filter(Boolean).join(', '), k.slice(k.indexOf('|') + 1)));
  };
  const dano = (t: string) => t.split(', ').map((u) => NOME_TIPO_DANO[u as TipoDano]?.toLowerCase() ?? u).join(', ');
  const rd = (x: Derivados) => juntar(x.poderes.rd.map((r) => ({ cabeca: `redução de dano ${r.valor}`, alvo: r.dano ? dano(r.dano) : '', fonte: r.fonte })), (c, a2, f2) => `${c}${a2 ? ` (${a2})` : ''}: ${f2}`);
  const imune = (x: Derivados) => juntar(x.poderes.imunidades.map((i) => ({ cabeca: 'imunidade a', alvo: dano(i.alvo), fonte: i.fonte })), (c, a2, f2) => `${c} ${a2}: ${f2}`);
  const magias = (x: Derivados) => x.magias.map((m) => m.nome);
  const botoes = (x: Derivados) => x.interruptores.filter((b) => b.peca.startsWith('poder:')).map((b) => `${b.fonte}${b.condicao === b.fonte ? '' : `: ${b.condicao}`} (${b.resumo}${b.pm ? `, ${b.pm} PM` : ''})`);
  const saem = magiasDoPoder(f, cat).map((id) => `${cat.magias[id]?.nome ?? id}: agora vem do poder e sai das marcadas`);
  const grupos = [
    { titulo: 'Ataques novos', lista: d.ataques.filter((x) => !chaves.has(x.chave)).map(atk) },
    { titulo: 'Sentidos, defesas e deslocamento', lista: [...novos(a.sentidos, d.sentidos), ...novos(rd(a), rd(d)), ...novos(imune(a), imune(d)), ...novos(a.poderes.deslocamentos, d.poderes.deslocamentos)] },
    { titulo: 'Proficiências', lista: novos(a.proficiencias, d.proficiencias) },
    { titulo: 'Magias', lista: [...novos(magias(a), magias(d)), ...saem] },
    { titulo: 'Passam a ter botão em "Ligar quando valer"', lista: novos(botoes(a), botoes(d)) },
    { titulo: 'Para escolher depois de aceitar', lista: d.poderes.escolhas.filter((e) => !e.valor).map((e) => `${e.fonte}: ${e.rotulo}`) },
    { titulo: 'Avisos da ficha', lista: novos(a.avisos, d.avisos) },
  ];
  return grupos.filter((g) => g.lista.length);
}

/** O que mudaria numa ficha que ainda não respondeu (itens, poderes, classes ou itens mágicos sem a resposta). */
export function avisoItens(f: Ficha, cat: Catalogo): AvisoItens {
  const itensPendentes = f.itensNaConta === undefined;
  const poderesPendentes = f.poderesNaConta === undefined;
  const classesPendentes = f.classesNaConta === undefined;
  const magicosPendentes = f.magicosNaConta === undefined;
  const base: Ficha = { ...f, itensNaConta: f.itensNaConta ?? false, poderesNaConta: f.poderesNaConta ?? false, classesNaConta: f.classesNaConta ?? false, magicosNaConta: f.magicosNaConta ?? false };
  const nova: Ficha = { ...f, magiasIds: [...f.magiasIds], itensNaConta: f.itensNaConta ?? true, classesNaConta: f.classesNaConta ?? true, magicosNaConta: f.magicosNaConta ?? true };
  if (poderesPendentes) aceitarPoderes(nova, cat);
  const antes = calcular(base, cat);
  const depois = calcular(nova, cat);
  // o que só conta em uso: o que o próprio item soma e o que as melhorias dele somam (o que ele evita já vale na mochila)
  const emUsoDaria = (p: Peca) =>
    descreverEfeitos(cat, [...(cat.itens[p.id].efeitos ?? []).filter((e) => !e.sem_item), ...p.mods.flatMap((m) => cat.melhorias[m]?.efeitos ?? [])]);
  const aEquipar = itensPendentes ? pecasDaFicha(f, cat)
    .filter((p) => p.tipo === 'item' && p.equipavel && !p.emUso && p.quantidade > 0 && emUsoDaria(p))
    .map((p) => `${p.nome}: ${emUsoDaria(p)}`) : [];
  // acessórios mágicos guardados também só contam em uso
  if (magicosPendentes) {
    for (const p of pecasDaFicha(nova, cat).filter((x) => x.tipo === 'magico' && x.equipavel && !x.emUso && x.quantidade > 0)) {
      const item = cat.itensMagicos[p.id];
      aEquipar.push(`${p.nome}: ${descreverEfeitos(cat, item.efeitos) || item.descricao}`);
    }
  }
  const faltas: Falta[] = [];
  if (itensPendentes && f.livroARisca !== false) {
    for (const item of Object.values(cat.itens)) {
      // só a penalidade que vale sempre muda os números do aviso
      const sempre = (item.efeitos ?? []).find((e) => e.sem_item && !e.quando);
      if (!sempre || temItemEmUso(f, cat, item.id)) continue;
      const pericia = depois.pericias.find((p) => p.id === sempre.pericia);
      if (!pericia?.utilizavel) continue;
      const nome = item.nome.replace(/[<>]/g, '');
      faltas.push({ id: item.id, nome, texto: `${comSinal(valorDe(sempre.valor, { nivel: 1, nivelClasse: 1, attr: () => 0, pesada: false, poderesTormenta: 0 }))} em ${pericia.nome}: a ficha não tem ${nome}.` });
    }
  }
  return {
    itens: itensPendentes,
    poderes: poderesPendentes,
    classes: classesPendentes,
    magicos: magicosPendentes,
    mudancas: comparar(antes, depois, trocasDasArmas(f, cat)),
    novidades: poderesPendentes || classesPendentes || magicosPendentes ? novidades(f, cat, antes, depois) : [],
    faltas,
    aEquipar,
  };
}
