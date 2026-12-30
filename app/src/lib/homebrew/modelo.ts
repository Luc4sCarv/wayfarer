// Homebrew (A5): modelo, ids, validação e busca. TS puro, sem Svelte.
//
// Uma EntradaHb guarda `dados` NO MESMO FORMATO dos JSONs do livro (Arma, Poder, Magia, Item de regras/tipos.ts),
// com id próprio prefixado "hb-". Assim a ficha usa o id em ficha.armas / poderesGerais / magiasIds / itens e os
// cálculos existentes funcionam depois de `mesclarNoCatalogo` (ver catalogo.ts).
import type { Arma, AtributoId, Item, Magia, Poder, Prereq } from '../regras/tipos';
import { dadosExtra, danoExtra, textoExtra } from '../dados';

export type TipoHb = 'arma' | 'poder' | 'magia' | 'item';

export const TIPOS_HB: { id: TipoHb; rotulo: string; plural: string }[] = [
  { id: 'arma', rotulo: 'Ataque / arma', plural: 'Ataques' },
  { id: 'poder', rotulo: 'Habilidade / poder', plural: 'Habilidades e poderes' },
  { id: 'magia', rotulo: 'Magia', plural: 'Magias' },
  { id: 'item', rotulo: 'Item', plural: 'Itens' },
];
export const rotuloTipo = (t: TipoHb) => TIPOS_HB.find((x) => x.id === t)?.rotulo ?? t;

export const PREFIXO_HB = 'hb-';
export const ehIdHomebrew = (id: string) => id.startsWith(PREFIXO_HB);

/** Bônus fixos que um poder homebrew concede (subconjunto de `Mod` de regras/efeitos.ts; a Yura soma na ficha). */
export interface BonusHb {
  pv?: number;
  pm?: number;
  defesa?: number;
  deslocamento?: number;
  ataque?: number;
  dano?: number;
  /** id da perícia -> bônus */
  pericias?: Record<string, number>;
}
export const CHAVES_BONUS: Exclude<keyof BonusHb, 'pericias'>[] = ['pv', 'pm', 'defesa', 'deslocamento', 'ataque', 'dano'];

export type PoderHb = Poder & { bonus?: BonusHb };
export type MagiaHb = Magia & { area?: string; resistencia?: string; efeito_alvo?: string };
export type ArmaHb = Arma;
export type ItemHb = Item;
export type DadosHb = ArmaHb | PoderHb | MagiaHb | ItemHb;

export interface EntradaHb<D extends DadosHb = DadosHb> {
  /** "hb-<slug>[-n]"; é também dados.id */
  id: string;
  tipo: TipoHb;
  nome: string;
  dados: D;
  autor: string;
  criadoEm: number;
  atualizadoEm: number;
  /** o usuário quer que o mestre da campanha veja (a aprovação e o canal de rede são da ficha/mesa) */
  compartilhada: boolean;
  /** decidido pelo mestre (Y12). Ausente = ainda não revisado. */
  status?: 'pendente' | 'aprovado' | 'recusado';
}

// ---------- listas fixas (iguais às dos JSONs do livro) ----------
export const PROFICIENCIAS = [['simples', 'Simples'], ['marcial', 'Marcial'], ['exotica', 'Exótica'], ['fogo', 'De fogo']] as const;
export const EMPUNHADURAS = [['leve', 'Leve'], ['uma_mao', 'Uma mão'], ['duas_maos', 'Duas mãos']] as const;
export const TIPOS_ALCANCE = [['corpo_a_corpo', 'Corpo a corpo'], ['arremesso', 'Arremesso'], ['distancia', 'Distância']] as const;
export const TIPOS_DANO = [['corte', 'Corte'], ['impacto', 'Impacto'], ['perfuracao', 'Perfuração']] as const;
export const ALCANCES_ARMA = ['', 'curto', 'medio', 'longo'] as const;
export const CATEGORIAS_PODER = [['combate', 'Combate'], ['destino', 'Destino'], ['magia', 'Magia'], ['tormenta', 'Tormenta'], ['concedido', 'Concedido']] as const;
export const TRADICOES = [['arcana', 'Arcana'], ['divina', 'Divina'], ['universal', 'Universal']] as const;
export const ESCOLAS = ['Abjuração', 'Adivinhação', 'Convocação', 'Encantamento', 'Evocação', 'Ilusão', 'Necromancia', 'Transmutação'] as const;
export const EXECUCOES = ['padrão', 'movimento', 'completa', 'reação', 'livre', 'duas rodadas', '1 hora'] as const;
export const ALCANCES_MAGIA = ['pessoal', 'toque', 'curto', 'médio', 'longo', 'ilimitado'] as const;
export const DURACOES = ['instantânea', 'cena', 'sustentada', '1 dia', 'permanente'] as const;
export const CATEGORIAS_ITEM = [
  ['aventura', 'Aventura'], ['ferramenta', 'Ferramenta'], ['vestuario', 'Vestuário'], ['esoterico', 'Esotérico'],
  ['alimentacao', 'Alimentação'], ['alquimico_preparado', 'Alquímico preparado'], ['alquimico_catalisador', 'Alquímico catalisador'],
  ['alquimico_veneno', 'Veneno'], ['animal', 'Animal'], ['veiculo', 'Veículo'], ['servico', 'Serviço'],
] as const;
export const ATRIBUTOS_PREREQ: AtributoId[] = ['for', 'des', 'con', 'int', 'sab', 'car'];

// ---------- ids ----------
export function slugHb(nome: string): string {
  const s = nome
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || 'sem-nome';
}

/** id único "hb-<slug>" (ou "-2", "-3"...) em relação aos ids já usados. */
export function novoIdHb(nome: string, usados: Iterable<string>): string {
  const set = new Set(usados);
  const base = PREFIXO_HB + slugHb(nome);
  if (!set.has(base)) return base;
  for (let n = 2; ; n++) if (!set.has(`${base}-${n}`)) return `${base}-${n}`;
}

// ---------- criação ----------
export function dadosVazios(tipo: TipoHb, id = 'hb-novo', nome = ''): DadosHb {
  switch (tipo) {
    case 'arma':
      return { id, nome, descricao: '', proficiencia: 'simples', empunhadura: 'uma_mao', alcance_tipo: 'corpo_a_corpo', dano: '1d6', critico: { margem: 20, multiplicador: 2 }, tipo_dano: ['corte'], espacos: 1, preco_ts: null, alcance: '' };
    case 'poder':
      return { id, nome, descricao: '', categoria: 'combate', prerequisitos: [] };
    case 'magia':
      return { id, nome, descricao: '', tradicao: 'arcana', circulo: 1, escola: 'Evocação', execucao: 'padrão', alcance: 'curto', duracao: 'instantânea', pm: 1, alvo: '', aprimoramentos: [] };
    case 'item':
      return { id, nome, descricao: '', categoria: 'aventura', espacos: 1, preco_ts: null };
  }
}

export function novaEntrada(tipo: TipoHb, autor: string, usados: Iterable<string> = [], agora = Date.now()): EntradaHb {
  const id = novoIdHb('novo', usados);
  return { id, tipo, nome: '', dados: dadosVazios(tipo, id), autor, criadoEm: agora, atualizadoEm: agora, compartilhada: false };
}

/** Copia para edição/duplicação (id novo quando `usados` é dado). */
export function duplicar(e: EntradaHb, usados: Iterable<string>, agora = Date.now()): EntradaHb {
  const nome = `${e.nome} (cópia)`;
  const id = novoIdHb(nome, usados);
  const dados = { ...(JSON.parse(JSON.stringify(e.dados)) as DadosHb), id, nome };
  return { ...e, id, nome, dados, criadoEm: agora, atualizadoEm: agora, compartilhada: false, status: undefined };
}

// ---------- validação ----------
const DANO_RE = /^\d*d\d+(\s*[+-]\s*\d+)?$/i;
const nz = (s: unknown) => typeof s === 'string' && s.trim().length > 0;
const inteiro = (n: unknown) => typeof n === 'number' && Number.isInteger(n);
const naoNeg = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0;

/** Lista de problemas em português ([] = pode salvar). Validação simples: formato, não balanceamento. */
export function validarHomebrew(e: EntradaHb): string[] {
  const erros: string[] = [];
  if (!nz(e.nome)) erros.push('Dê um nome.');
  else if (e.nome.trim().length > 80) erros.push('Nome com no máximo 80 letras.');
  if (!ehIdHomebrew(e.id) || e.dados.id !== e.id) erros.push('Identificador inválido.');
  if (!nz(e.dados.descricao)) erros.push('Escreva a descrição.');
  const lista = (v: readonly (readonly [string, string])[], x: unknown) => v.some((p) => p[0] === x);
  switch (e.tipo) {
    case 'arma': {
      const d = e.dados as ArmaHb;
      if (!DANO_RE.test((d.dano ?? '').trim())) erros.push('Dano no formato 1d6 ou 2d4+1.');
      if (!lista(PROFICIENCIAS, d.proficiencia)) erros.push('Escolha a proficiência.');
      if (!lista(EMPUNHADURAS, d.empunhadura)) erros.push('Escolha a empunhadura.');
      if (!lista(TIPOS_ALCANCE, d.alcance_tipo)) erros.push('Escolha o tipo de ataque (corpo a corpo, arremesso ou distância).');
      if (d.critico) {
        if (!inteiro(d.critico.margem) || d.critico.margem < 2 || d.critico.margem > 20) erros.push('Margem de ameaça entre 2 e 20.');
        if (!inteiro(d.critico.multiplicador) || d.critico.multiplicador < 2 || d.critico.multiplicador > 6) erros.push('Multiplicador de crítico entre 2 e 6.');
      }
      if (!d.tipo_dano?.length) erros.push('Marque ao menos um tipo de dano.');
      if (d.dano_extra !== undefined && !inteiro(d.dano_extra)) erros.push('Dano extra deve ser um número inteiro.');
      if (d.dados_extra && !dadosExtra(d.dados_extra)) erros.push('Dados extra no formato 2d6 ou 1d6+1d4.');
      if (!naoNeg(d.espacos)) erros.push('Espaços não pode ser negativo.');
      if (d.preco_ts != null && !naoNeg(d.preco_ts)) erros.push('Preço não pode ser negativo.');
      break;
    }
    case 'poder': {
      const d = e.dados as PoderHb;
      if (!lista(CATEGORIAS_PODER, d.categoria)) erros.push('Escolha a categoria.');
      for (const p of d.prerequisitos ?? []) {
        if (p.tipo === 'atributo' && (!p.atributo || !inteiro(p.valor))) erros.push('Pré-requisito de atributo incompleto.');
        else if (p.tipo === 'nivel_classe' && (!nz(p.classe) || !inteiro(p.valor))) erros.push('Pré-requisito de nível incompleto.');
        else if (p.tipo === 'poder' && !nz(p.poder)) erros.push('Pré-requisito de poder sem poder.');
        else if (p.tipo === 'pericia_treinada' && !nz(p.pericia)) erros.push('Pré-requisito de perícia sem perícia.');
        else if (p.tipo === 'texto' && !nz(p.texto)) erros.push('Pré-requisito em texto vazio.');
      }
      const b = d.bonus;
      if (b) {
        for (const k of CHAVES_BONUS) if (b[k] != null && !inteiro(b[k])) erros.push(`Bônus de ${k} deve ser um número inteiro.`);
        for (const [per, v] of Object.entries(b.pericias ?? {})) if (!inteiro(v)) erros.push(`Bônus de perícia ${per} deve ser inteiro.`);
      }
      break;
    }
    case 'magia': {
      const d = e.dados as MagiaHb;
      if (!inteiro(d.circulo) || d.circulo < 1 || d.circulo > 5) erros.push('Círculo de 1 a 5.');
      if (!lista(TRADICOES, d.tradicao)) erros.push('Escolha a tradição.');
      if (!(ESCOLAS as readonly string[]).includes(d.escola)) erros.push('Escolha a escola.');
      if (!nz(d.execucao)) erros.push('Informe a execução.');
      if (!nz(d.alcance)) erros.push('Informe o alcance.');
      if (!nz(d.duracao)) erros.push('Informe a duração.');
      if (!naoNeg(d.pm) || !inteiro(d.pm)) erros.push('Custo em PM: número inteiro, 0 ou mais.');
      (d.aprimoramentos ?? []).forEach((a, i) => {
        if (!inteiro(a.custo_pm) || a.custo_pm < 0) erros.push(`Aprimoramento ${i + 1}: custo em PM inválido.`);
        if (!nz(a.descricao)) erros.push(`Aprimoramento ${i + 1}: escreva o efeito.`);
      });
      break;
    }
    case 'item': {
      const d = e.dados as ItemHb;
      if (!lista(CATEGORIAS_ITEM, d.categoria)) erros.push('Escolha a categoria.');
      if (d.espacos != null && !naoNeg(d.espacos)) erros.push('Espaços não pode ser negativo.');
      if (d.preco_ts != null && !naoNeg(d.preco_ts)) erros.push('Preço não pode ser negativo.');
      break;
    }
  }
  return erros;
}

// ---------- busca ----------
const sem = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function filtrarHomebrew(lista: EntradaHb[], busca: string, tipo: TipoHb | '' = ''): EntradaHb[] {
  const q = sem(busca.trim());
  return lista
    .filter((e) => (!tipo || e.tipo === tipo) && (!q || sem(e.nome).includes(q) || sem(e.dados.descricao ?? '').includes(q)))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

/** Uma linha curta para listas (ex.: "Magia · 2º círculo · 3 PM"). */
export function resumoHb(e: EntradaHb): string {
  switch (e.tipo) {
    case 'arma': {
      const d = e.dados as ArmaHb;
      return `${rotuloTipo('arma')} · ${d.dano}${textoExtra(danoExtra(d.dano_extra, d.dados_extra)) && ` · extra ${textoExtra(danoExtra(d.dano_extra, d.dados_extra))}`}${d.critico ? ` · ${d.critico.margem === 20 ? '20' : `${d.critico.margem}-20`}/x${d.critico.multiplicador}` : ''}`;
    }
    case 'poder':
      return `${rotuloTipo('poder')} · ${(e.dados as PoderHb).categoria}`;
    case 'magia': {
      const d = e.dados as MagiaHb;
      return `Magia · ${d.circulo}º círculo · ${d.pm} PM`;
    }
    case 'item': {
      const d = e.dados as ItemHb;
      return `Item · ${d.espacos ?? 0} esp.${d.preco_ts != null ? ` · T$ ${d.preco_ts}` : ''}`;
    }
  }
}

export const prereqVazio = (tipo: Prereq['tipo']): Prereq =>
  tipo === 'atributo' ? { tipo, atributo: 'for', valor: 1 }
  : tipo === 'nivel_classe' ? { tipo, classe: '', valor: 1 }
  : tipo === 'poder' ? { tipo, poder: '' }
  : tipo === 'pericia_treinada' ? { tipo, pericia: '' }
  : { tipo: 'texto', texto: '' };

/** Arruma o que o formulário deixa solto antes de validar/salvar: espaços nas pontas, campos opcionais vazios, bônus 0/vazio. */
export function limparEntrada(e: EntradaHb): EntradaHb {
  const dados = JSON.parse(JSON.stringify(e.dados)) as Record<string, any>;
  const nome = e.nome.trim();
  dados.nome = nome;
  for (const k of Object.keys(dados)) if (typeof dados[k] === 'string') dados[k] = dados[k].trim();
  for (const k of ['alvo', 'area', 'resistencia', 'efeito_alvo', 'alcance']) if (dados[k] === '') delete dados[k];
  if (e.tipo === 'arma') {
    dados.tipo_dano = TIPOS_DANO.map((t) => t[0]).filter((t) => (dados.tipo_dano ?? []).includes(t));
    if (dados.preco_ts === '' || dados.preco_ts === undefined) dados.preco_ts = null;
  }
  if (e.tipo === 'item' && (dados.preco_ts === '' || dados.preco_ts === undefined)) dados.preco_ts = null;
  if (e.tipo === 'poder') {
    dados.prerequisitos = (dados.prerequisitos ?? []).filter((p: Prereq) => !(p.tipo === 'texto' && !(p.texto ?? '').trim()));
    const b = dados.bonus as BonusHb | undefined;
    if (b) {
      for (const k of CHAVES_BONUS) if (!b[k]) delete b[k];
      if (b.pericias) {
        for (const [k, v] of Object.entries(b.pericias)) if (!k || !v) delete b.pericias[k];
        if (!Object.keys(b.pericias).length) delete b.pericias;
      }
      if (!Object.keys(b).length) delete dados.bonus;
    }
  }
  return { ...e, nome, dados: dados as DadosHb };
}

// ---------- leitura tolerante (ficha) ----------
const ehTexto = (v: unknown) => typeof v === 'string';
const numOuNulo = (v: unknown) => v === null || v === undefined || (typeof v === 'number' && Number.isFinite(v));

/**
 * Só a forma dos dados, para uma entrada que mora na FICHA (Y14): a linha nova nasce incompleta (sem descrição, com campo
 * apagado no meio da edição) e é salva a cada alteração, então "descrição vazia", "dano 1d6 inválido" etc. não podem
 * fazê-la sumir ao reabrir. Garante só que os cálculos não quebram com tipos errados (ex.: vindo de fora).
 */
export function estruturaHbValida(e: EntradaHb): boolean {
  const d = e.dados as unknown as Record<string, unknown>;
  if (!d || d.id !== e.id || !ehTexto(e.nome) || e.nome.length > 200 || !ehTexto(d.nome) || !(d.descricao === undefined || ehTexto(d.descricao))) return false;
  switch (e.tipo) {
    case 'arma': {
      const c = d.critico as { margem?: unknown; multiplicador?: unknown } | null | undefined;
      return (
        ehTexto(d.dano) && Array.isArray(d.tipo_dano) && d.tipo_dano.every(ehTexto) && ehTexto(d.proficiencia) && ehTexto(d.empunhadura) && ehTexto(d.alcance_tipo) &&
        (c === null || c === undefined || (typeof c === 'object' && numOuNulo(c.margem) && numOuNulo(c.multiplicador))) && numOuNulo(d.espacos) && numOuNulo(d.preco_ts) &&
        (d.alcance === undefined || ehTexto(d.alcance)) && (d.pericia === undefined || ehTexto(d.pericia)) && numOuNulo(d.dano_extra) && (d.dados_extra === undefined || ehTexto(d.dados_extra))
      );
    }
    case 'poder':
      return ehTexto(d.categoria) && Array.isArray(d.prerequisitos) && d.prerequisitos.every((p) => !!p && typeof p === 'object') && (d.bonus === undefined || (!!d.bonus && typeof d.bonus === 'object'));
    case 'magia':
      return numOuNulo(d.circulo) && numOuNulo(d.pm) && ehTexto(d.tradicao) && ehTexto(d.escola) && ehTexto(d.execucao) && ehTexto(d.alcance) && ehTexto(d.duracao) && Array.isArray(d.aprimoramentos) && d.aprimoramentos.every((a) => !!a && typeof a === 'object');
    case 'item':
      return ehTexto(d.categoria) && numOuNulo(d.espacos) && numOuNulo(d.preco_ts);
  }
  return false;
}
