// Magias de ameaça (TS puro): o que o bloco diz (habilidades e linha "Magias"), o que o app reconhece do livro e o
// lançamento com a CD e o PM da própria ameaça. Os números que o bloco já traz prontos ("causa 8d6+5 pontos de dano")
// valem no lugar dos do livro; o resto da magia é o do catálogo.
import type { DadosAmeaca } from '../ameaca';
import { contaCondicoes } from '../condicoesConta';
import type { Catalogo } from '../tipos';
import { custoPm, type Conjuracao } from './conjurador';
import type { Lancamento } from './lancamento';
import { preparar, type Escolhas, type Preparo } from './preparar';
import type { Efeito, MagiaComCombate } from './tipos';
import type { TipoDano } from '../defesas';

/** Magia da ameaça que não é do livro: não há entrada em magias.json. */
export const ID_HABILIDADE = 'habilidade';

export interface MagiaDeAmeaca {
  /** estável dentro da ficha: "h3" (a habilidade 3) ou "l3-1" (o item 1 da linha da habilidade 3) */
  chave: string;
  nome: string;
  /** id em magias.json; null = o mestre resolve pelo texto */
  magia: string | null;
  /** PM que ela gasta (o do bloco; nas listadas na linha "Magias", o do livro) */
  pm: number;
  /** 0 = o bloco não diz */
  cd: number;
  tradicao: 'arcana' | 'divina';
  /** o texto do bloco, só para o mestre */
  texto: string;
  /** veio da aba Magias (false = outra habilidade com custo em PM, usada pela aba Habilidades) */
  daListaDeMagias: boolean;
}

type Livro = Record<string, { id: string; nome: string; pm?: number } | unknown>;

const LINHA = /^magias?( conhecidas)?$/;
const semParenteses = (t: string) => t.replace(/\([^()]*\)/g, '');
export const nomeBase = (t: string) => semParenteses(t).replace(/[*.]/g, '').trim().toLowerCase();
const pmNo = (t: string): number | null => {
  const m = /(\d+)\s*PM\b/.exec(t);
  return m ? Number(m[1]) : null;
};
const RESISTENCIA_NO_TEXTO = /\b(?:fort|ref|von)[\p{L}]*\.?\s+CD\s+(\d+)/iu;
const CD_NA_LINHA = /CD\s+(\d+)(?:\s*,\s*(\d+)\s+para)?/i;
/** o nome da habilidade não diz, mas o texto diz que é daqui que ela lança ("Cavaleiro Místico") */
const CONJURA = /lança magias como/i;
/** magias com o nome do autor, que os blocos escrevem sem ele */
const SEM_O_AUTOR = /\s+de\s+(vladislav|talude|aleph|gwen|reynard|vectorius|edauros|ichabod)$/;

/** Os nomes das magias do livro, em minúsculas. */
function porNome(livro: Livro) {
  const todas = Object.values(livro).map((m) => m as { id: string; nome: string; pm?: number });
  const mapa = new Map(todas.map((m) => [m.nome.toLowerCase(), m]));
  for (const m of todas) {
    const n = m.nome.toLowerCase();
    if (SEM_O_AUTOR.test(n)) mapa.set(n.replace(SEM_O_AUTOR, ''), m);
  }
  return mapa;
}

/** Os nomes (em minúsculas) que um bloco usa para as magias do livro. */
export const nomesDeMagia = (livro: Livro): Set<string> => new Set(porNome(livro).keys());

/** Os itens da lista de uma linha "Magias": depois da frase da CD, separados por ";" ou "," (fora dos parênteses). */
function itensDaLinha(texto: string): string[] {
  const resto = texto.replace(/^[^]*?\(CD[^)]*\)\s*\.?/i, '').replace(/^\s*CD\s+\d+\s*\./i, '');
  return resto
    .split(/[;,](?![^(]*\))/)
    .map((x) => x.replace(/^\s*\d+º\s*(círculo)?\s*[—–-]\s*/i, '').trim().replace(/\.$/, ''))
    .filter(Boolean);
}

export function magiasDaAmeaca(d: Pick<DadosAmeaca, 'habilidades'>, livro: Livro): MagiaDeAmeaca[] {
  const nomes = porNome(livro);
  const ehLinha = (h: { nome: string; descricao: string }) => LINHA.test(nomeBase(h.nome)) || (CONJURA.test(h.descricao) && pmNo(h.nome) === null);
  const linhas = d.habilidades.map((h, i) => ({ h, i })).filter((x) => ehLinha(x.h));
  const conjura = linhas.length > 0;
  const daLinha = linhas.map((x) => x.h.descricao).join(' ');
  const cdLinha = CD_NA_LINHA.exec(daLinha);
  const tradicao = /cl[ée]rig|druid|divin|paladin|sacerdo/i.test(daLinha) ? ('divina' as const) : ('arcana' as const);
  const cdDe = (nome: string, texto: string) => {
    const propria = RESISTENCIA_NO_TEXTO.exec(texto);
    if (propria) return Number(propria[1]);
    return cdLinha ? Number(nome.includes('*') && cdLinha[2] ? cdLinha[2] : cdLinha[1]) : 0;
  };
  const saida: MagiaDeAmeaca[] = [];
  const vistas = new Set<string>();
  d.habilidades.forEach((h, i) => {
    if (ehLinha(h)) return;
    const m = nomes.get(nomeBase(h.nome));
    const pm = pmNo(h.nome);
    if (!m && pm === null) return;
    // sem PM e sem linha de Magias, o nome igual ao de uma magia é coincidência (a teia da aranha): o mestre resolve
    const doLivro = m && (pm !== null || conjura) ? m : null;
    if (doLivro) vistas.add(doLivro.id);
    saida.push({
      chave: `h${i}`, nome: h.nome.replace(/\s*\([^)]*\)\s*$/, '').replace(/\*/g, '').trim(), magia: doLivro?.id ?? null,
      pm: pm ?? (doLivro?.pm ?? 0), cd: cdDe(h.nome, h.descricao), tradicao, texto: h.descricao, daListaDeMagias: !!m,
    });
  });
  for (const { h, i } of linhas) {
    itensDaLinha(h.descricao).forEach((item, k) => {
      const m = nomes.get(nomeBase(item));
      const pm = pmNo(item);
      // o que não é do livro só entra se vier escrito como magia, com o custo
      if (!m && pm === null) return;
      if (m && vistas.has(m.id)) return;
      if (m) vistas.add(m.id);
      const nome = semParenteses(item).replace(/[*.]/g, '').trim();
      saida.push({ chave: `l${i}-${k}`, nome, magia: m?.id ?? null, pm: pm ?? (m?.pm ?? 0), cd: cdDe(item, ''), tradicao, texto: h.descricao, daListaDeMagias: true });
    });
  }
  return saida;
}

// ---------- os números do bloco ----------
const DANO_DE: Record<string, TipoDano> = {
  ácido: 'acido', corte: 'corte', eletricidade: 'eletricidade', essência: 'essencia', fogo: 'fogo', frio: 'frio',
  impacto: 'impacto', luz: 'luz', perfuração: 'perfuracao', psíquico: 'psiquico', trevas: 'trevas',
};
const DADOS = String.raw`(\d*d\d+(?:\s*[+-]\s*\d+)?|\d+)`;
const DANO_NO_TEXTO = new RegExp(String.raw`([+])?${DADOS}\s+(?:pontos\s+)?de\s+dano(?:\s+(?:de\s+|por\s+)?(\p{L}+))?`, 'giu');
const CURA_NO_TEXTO = new RegExp(String.raw`(?:cura|recupera[mr]?)\s+${DADOS}\s*(?:PV|pontos\s+de\s+vida)`, 'giu');
const TEMP_NO_TEXTO = new RegExp(String.raw`([+])?${DADOS}\s+(?:PV|pontos\s+de\s+vida)\s+temporários`, 'giu');
const DADO_SOLTO = /([+]?)(\d*d\d+(?:\s*[+-]\s*\d+)?)/gi;

export interface DadoNoTexto {
  expr: string;
  natureza: 'dano' | 'cura' | 'pv_temp' | 'outro';
  tipo?: TipoDano;
  /** "+1d6": soma ao que já existe */
  extra: boolean;
}

/** Os dados escritos num texto, na ordem, sem repetir: viram botões de rolar no cartão do mestre. */
export function dadosNoTexto(...textos: (string | undefined)[]): DadoNoTexto[] {
  const saida: DadoNoTexto[] = [];
  const juntar = (x: DadoNoTexto) => {
    if (!saida.some((y) => y.expr === x.expr && y.natureza === x.natureza && y.tipo === x.tipo)) saida.push(x);
  };
  for (const texto of textos) {
    if (!texto) continue;
    const usados: [number, number][] = [];
    const marcar = (re: RegExp, natureza: DadoNoTexto['natureza'], grupoExpr: number, mais: number) => {
      for (const m of texto.matchAll(re)) {
        usados.push([m.index, m.index + m[0].length]);
        const tipo = natureza === 'dano' && m[3] ? DANO_DE[m[3].toLowerCase()] : undefined;
        juntar({ expr: m[grupoExpr].replace(/\s/g, ''), natureza, ...(tipo ? { tipo } : {}), extra: !!(mais && m[mais]) });
      }
    };
    marcar(TEMP_NO_TEXTO, 'pv_temp', 2, 1);
    marcar(DANO_NO_TEXTO, 'dano', 2, 1);
    marcar(CURA_NO_TEXTO, 'cura', 1, 0);
    for (const m of texto.matchAll(DADO_SOLTO)) {
      // "1d4+1 rodadas" é duração, não rolagem
      if (usados.some(([a, b]) => m.index >= a && m.index < b) || /^\s*(rodada|turno|hora|dia|minuto)/i.test(texto.slice(m.index + m[0].length))) continue;
      juntar({ expr: m[2].replace(/\s/g, ''), natureza: 'outro', extra: !!m[1] });
    }
  }
  return saida.slice(0, 16);
}

/**
 * A magia do livro com os dados que o bloco da ameaça traz: "causa 8d6+5 pontos de dano de fogo" e "cura 6d8+6 PV"
 * substituem os do livro quando dá para saber qual é (um só de cada lado).
 */
export function comOsDadosDaAmeaca(m: MagiaComCombate, texto: string): { magia: MagiaComCombate; ajustada: boolean } {
  const achados = dadosNoTexto(texto).filter((x) => !x.extra);
  const dano = achados.filter((x) => x.natureza === 'dano');
  const cura = achados.filter((x) => x.natureza === 'cura');
  const combate = { ...m.combate };
  let ajustada = false;
  if (dano.length === 1 && combate.dano?.length === 1 && (!dano[0].tipo || dano[0].tipo === combate.dano[0].tipo) && combate.dano[0].dados !== dano[0].expr) {
    const { atributo: _a, ...resto } = combate.dano[0];
    combate.dano = [{ ...resto, dados: dano[0].expr }];
    ajustada = true;
  }
  if (cura.length === 1 && combate.cura && combate.cura.dados !== cura[0].expr) {
    combate.cura = { dados: cura[0].expr };
    ajustada = true;
  }
  return { magia: ajustada ? { ...m, combate } : m, ajustada };
}

// ---------- o lançamento ----------
const PREPARO_MANUAL = (efeito: Efeito, pm: number): Preparo => ({ efeito, automacao: 'manual', truque: false, pm, sacrificioPm: 0, manuais: [], erros: [], avisos: [] });

export interface AmeacaQueLanca {
  /** condições do token */
  condicoes: readonly string[];
  /** "Seguir o livro à risca" da ameaça */
  livro: boolean;
  /** barra de PM do token (null = sem barra: não há o que conferir) */
  pm: number | null;
  /** CD corrigida à mão pelo mestre */
  cd?: number;
}

/**
 * O lançamento pela ameaça: PM do bloco (mais o que os aprimoramentos marcados somam), CD do bloco e sem limite de PM.
 * Reconhecida usa o catálogo; a que não é do livro vira uma magia manual com o texto do bloco.
 */
export function lancamentoDaAmeaca(x: MagiaDeAmeaca, a: AmeacaQueLanca, cat: Catalogo, escolhas: Escolhas = {}): Lancamento & { dadosDoBloco: boolean } {
  const doLivro = x.magia ? (cat.magias[x.magia] as MagiaComCombate | undefined) : undefined;
  const { magia, ajustada } = doLivro?.combate
    ? comOsDadosDaAmeaca(doLivro, x.texto)
    : { magia: { id: ID_HABILIDADE, nome: x.nome, descricao: x.texto, pm: x.pm, circulo: 1, tradicao: x.tradicao, alcance: '', duracao: '', aprimoramentos: [], combate: { automacao: 'manual', alvos: { tipo: 'nenhum' }, aprimoramentos: [] } } as unknown as MagiaComCombate, ajustada: false };
  const preparo = doLivro?.combate ? preparar(magia, escolhas, 5) : PREPARO_MANUAL({ alvos: { tipo: 'nenhum' } }, x.pm);
  const custoExtra = contaCondicoes([...a.condicoes], cat, a.livro).custoPm;
  const pmTotal = preparo.truque ? 0 : x.pm + Math.max(0, preparo.pm - (doLivro?.pm ?? x.pm));
  const conj: Conjuracao = {
    tradicao: x.tradicao, nivel: 0, circuloMax: 5, atributo: null, valorAtributo: 0, cd: a.cd ?? x.cd, limitePm: Number.MAX_SAFE_INTEGER,
    custoExtra, reducao: 0, metade: false, bonusDano: 0, notas: [],
  };
  const custo = custoPm(pmTotal, x.pm, conj).total;
  const bloqueios: string[] = [];
  const avisos = [...preparo.avisos];
  const regra = (t: string) => (a.livro ? bloqueios : avisos).push(t);
  for (const e of preparo.erros) e.startsWith('Um truque') ? bloqueios.push(e) : regra(e);
  if ((preparo.efeito.resistencia || preparo.efeito.secundario?.resistencia) && conj.cd <= 0) bloqueios.push('O bloco não diz a CD: escreva a CD.');
  if (a.pm !== null && custo > a.pm) regra(`PM insuficiente: custa ${custo}, o token tem ${a.pm}.`);
  return { magia, preparo, conj, custo, pm: a.pm ?? custo, forca: 0, livro: a.livro, bloqueios, avisos, esotericos: [], catalisadores: [], esoterico: '', catalisador: '', dadosDoBloco: ajustada };
}
