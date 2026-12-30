// Esotéricos e catalisadores no lançamento (F2e; linhas 38590-38950): um esotérico por magia, na mão; o catalisador é
// empunhado, gasto no lançamento, um por vez. TypeScript puro.
import { pecasDaFicha } from '../emUso';
import { encantosDoItem, magicosNaConta } from '../magicos';
import type { Catalogo, Efeito, Ficha } from '../tipos';
import { somarDados } from './expressao';
import type { Preparo } from './preparar';
import type { MagiaComCombate } from './tipos';

export interface Componente {
  /** esotérico: a chave da peça; catalisador: o id do item */
  chave: string;
  nome: string;
  efeitos: Efeito[];
  /** magia escolhida (Harmonizado) ou tipo de dano da pedra (Cetro) */
  magia?: string;
  escolha?: string;
}

/** O que a pessoa escolheu para este lançamento (`esoterico` vazio: nenhum; ausente: o primeiro que serve). */
export interface ComponentesEscolhidos {
  esoterico?: string;
  catalisador?: string;
}

const lanca = (l: readonly Efeito[] | undefined, tipo: 'lancamento' | 'catalisador') => (l ?? []).filter((e) => e.tipo === tipo);

/** Esotéricos empunhados (itens e cajados mágicos), com o que as melhorias deles fazem no lançamento. */
export function esotericosNaMao(f: Ficha, cat: Catalogo): Componente[] {
  if (f.itensNaConta !== true) return [];
  const saida: Componente[] = [];
  for (const p of pecasDaFicha(f, cat)) {
    if (!p.vale || !p.maos || !p.categorias.includes('esoterico')) continue;
    const linha = p.tipo === 'item' ? f.itens[p.indice] : undefined;
    // esotérico específico (item mágico de mochila): o do item de que é feito e o dele
    const especifico = p.tipo === 'magico' ? cat.itensMagicos[p.id] : undefined;
    const encantos = linha && magicosNaConta(f) ? encantosDoItem(cat, cat.itens[p.id], p.mods, f.livroARisca !== false) : [];
    const efeitos = [
      ...(p.tipo === 'item' ? lanca(cat.itens[p.id].efeitos, 'lancamento') : []),
      ...(especifico ? [...lanca(cat.itens[especifico.base ?? '']?.efeitos, 'lancamento'), ...lanca(especifico.efeitos, 'lancamento')] : []),
      ...p.mods.flatMap((m) => lanca(cat.melhorias[m]?.efeitos, 'lancamento')),
      ...encantos.flatMap((m) => lanca(cat.itensMagicos[m]?.efeitos, 'lancamento')),
    ];
    saida.push({ chave: p.chave, nome: p.nome, efeitos, ...(linha?.magia ? { magia: linha.magia } : {}), ...(linha?.escolha ? { escolha: linha.escolha } : {}) });
  }
  return saida;
}

export function catalisadoresDaFicha(f: Ficha, cat: Catalogo): (Componente & { quantidade: number })[] {
  if (f.itensNaConta !== true) return [];
  return (Array.isArray(f.itens) ? f.itens : []).flatMap((it) => {
    const i = it && !it.magico && it.quantidade > 0 ? cat.itens[it.id] : undefined;
    const efeitos = lanca(i?.efeitos, 'catalisador');
    return i && efeitos.length ? [{ chave: i.id, nome: i.nome, efeitos, quantidade: it.quantidade }] : [];
  });
}

/** O que o esotérico e o catalisador mudam nesta magia (antes de rolar). */
export interface Ajuste {
  cd: number;
  reducao: number;
  /** PM a mais que paga aprimoramentos (Bolsa de Pó) */
  pmGratis: number;
  /** quanto um bônus pessoal de Defesa ou resistência aumenta (Luva de Ferro) */
  bonusPessoal: number;
  recupera?: { dado: string; em: number; pm: number; fonte: string };
  notas: string[];
}

const dadosDe = (d: string) => [...d.matchAll(/(\d*)d\d+/g)].reduce((s, x) => s + (x[1] ? +x[1] : 1), 0);
const faces = (d: string) => /d(\d+)/.exec(d)?.[1];
const SOBE: Record<string, string> = { '4': '6', '6': '8', '8': '10', '10': '12', '12': '12' };

/** Muda o efeito preparado (dano e cura) e devolve o que mexe na CD e no custo. */
export function aplicarComponentes(p: Preparo, m: MagiaComCombate, usados: readonly Componente[], tradicao: string | null): Ajuste {
  const r: Ajuste = { cd: 0, reducao: 0, pmGratis: 0, bonusPessoal: 0, notas: [] };
  const dano = () => p.efeito.dano ?? [];
  /** dano a mais: num tipo novo (ou no tipo da magia, quando o livro diz "do mesmo tipo") */
  const somaDano = (dados: string, tipo: string | undefined, fonte: string) => {
    const base = dano();
    if (!base.length) return;
    const i = base.findIndex((y) => !tipo || y.tipo === tipo);
    const alvo = i < 0 ? null : i;
    p.efeito.dano = alvo === null ? [...base, { dados, tipo: tipo! } as (typeof base)[number]] : base.map((y, n) => (n === alvo ? { ...y, dados: somarDados(y.dados, dados) } : y));
    r.notas.push(`${fonte}: +${dados}${tipo ? ` de ${tipo}` : ''}`);
  };
  for (const c of usados) {
    for (const e of c.efeitos) {
      const escola = (e.escola ?? '') as string;
      const escolas = (Array.isArray(e.escolas) ? e.escolas : escola ? [escola] : []) as string[];
      if (escolas.length && !escolas.includes(m.escola)) continue;
      if (typeof e.tradicao === 'string' && e.tradicao !== tradicao) continue;
      if (typeof e.cd === 'number') {
        r.cd += e.cd;
        r.notas.push(`${c.nome}: CD +${e.cd}`);
      }
      if (typeof e.pm === 'number') {
        r.reducao -= e.pm;
        r.notas.push(`${c.nome}: ${e.pm} PM`);
      }
      if (typeof e.harmonizada === 'number' && c.magia === m.id) {
        r.reducao -= e.harmonizada;
        r.notas.push(`${c.nome} (Harmonizado): ${e.harmonizada} PM`);
      }
      if (typeof e.pm_aprimoramento === 'number') {
        r.pmGratis += e.pm_aprimoramento;
        r.notas.push(`${c.nome}: +${e.pm_aprimoramento} PM só para aprimoramentos`);
      }
      if (typeof e.bonus_pessoal === 'number' && m.alcance === 'pessoal') {
        r.bonusPessoal += e.bonus_pessoal;
        r.notas.push(`${c.nome}: bônus de Defesa ou resistência desta magia +${e.bonus_pessoal}`);
      }
      if (e.recupera) r.recupera = { ...(e.recupera as { dado: string; em: number; pm: number }), fonte: c.nome };
      if (typeof e.dano === 'string') {
        const tipo = typeof e.tipo_dano === 'string' ? e.tipo_dano : undefined;
        somaDano(e.dano, tipo, c.nome);
      }
      if (typeof e.dados_a_mais === 'number') {
        const tipo = e.tipo_dano === 'escolha' ? c.escolha : undefined;
        if (e.tipo_dano === 'escolha' && !tipo) continue;
        const alvo = dano().find((y) => !tipo || y.tipo === tipo);
        if (alvo && faces(alvo.dados)) somaDano(`${e.dados_a_mais}d${faces(alvo.dados)}`, alvo.tipo, c.nome);
      }
      if (typeof e.sobe_dado === 'string' && dano().some((y) => y.tipo === e.sobe_dado)) {
        p.efeito.dano = dano().map((y) => (y.tipo === e.sobe_dado ? { ...y, dados: y.dados.replace(/d(\d+)/g, (_, n: string) => `d${SOBE[n] ?? n}`) } : y));
        r.notas.push(`${c.nome}: os dados de ${e.sobe_dado} sobem um passo`);
      }
      if (typeof e.cura_por_dado === 'number' && p.efeito.cura) {
        const extra = e.cura_por_dado * dadosDe(p.efeito.cura.dados);
        if (extra) {
          p.efeito.cura = { ...p.efeito.cura, dados: somarDados(p.efeito.cura.dados, String(extra)) };
          r.notas.push(`${c.nome}: cura +${extra}`);
        }
      }
    }
  }
  return r;
}

/** Cajado da destruição e da vida: bônus por dado de dano ou de cura (vem dos itens em uso). */
export function porDado(p: Preparo, lista: readonly { fonte: string; dano_por_dado?: number; cura_por_dado?: number }[], notas: string[]): void {
  for (const x of lista) {
    if (x.dano_por_dado && p.efeito.dano?.length) {
      p.efeito.dano = p.efeito.dano.map((y) => {
        const extra = x.dano_por_dado! * dadosDe(y.dados);
        return extra ? { ...y, dados: somarDados(y.dados, String(extra)) } : y;
      });
      notas.push(`${x.fonte}: +${x.dano_por_dado} por dado de dano`);
    }
    if (x.cura_por_dado && p.efeito.cura) {
      const extra = x.cura_por_dado * dadosDe(p.efeito.cura.dados);
      if (extra) {
        p.efeito.cura = { ...p.efeito.cura, dados: somarDados(p.efeito.cura.dados, String(extra)) };
        notas.push(`${x.fonte}: cura +${extra}`);
      }
    }
  }
}

