// Formato do campo `combate` de magias.json (documentado em docs/dados/esquema-magias.md). Só tipos.
import type { TipoDano } from '../defesas';
import type { Magia } from '../tipos';

export type Automacao = 'auto' | 'parcial' | 'manual';
export type Alcance = 'pessoal' | 'toque' | 'curto' | 'medio' | 'longo';
export type Forma = 'esfera' | 'cone' | 'linha' | 'cubo' | 'quadrado' | 'cilindro' | 'nuvem';
export type PericiaResistencia = 'fortitude' | 'reflexos' | 'vontade';

export interface Area {
  forma: Forma;
  /** metros: raio (esfera, cilindro, nuvem), comprimento (cone, linha), lado (cubo, quadrado) */
  m: number;
  altura_m?: number;
  /** várias peças do mesmo tamanho (ex.: 9 cubos de 1,5m) */
  quantos?: number;
}

export interface Alvos {
  tipo: 'voce' | 'criaturas' | 'area' | 'nenhum';
  /** criaturas: quantas (0 = todas as que o conjurador escolher) */
  n?: number;
  /** area/criaturas: quem é atingido (padrão da área: todos) */
  quem?: 'todos' | 'aliados' | 'inimigos' | 'escolhidos';
  /** limite de tipo de alvo que o app não sabe conferir */
  restricao?: string;
}

export interface DanoMagia {
  dados: string;
  tipo: TipoDano;
  /** atributo do conjurador somado (Soco de Arsenal: Força) */
  atributo?: 'for';
  nao_letal?: boolean;
  /** cada dado que der este valor acrescenta outro (Mata-Dragão) */
  explode?: number;
}

export interface Resistencia {
  pericia: PericiaResistencia;
  efeito: 'anula' | 'metade' | 'parcial' | 'desacredita';
  /** o que acontece com o dano de quem passa (padrão: total) */
  dano?: 'anula' | 'metade' | 'total';
}

export interface CondicaoMagia {
  /** id em condicoes.json */
  id: string;
  quando: 'falha' | 'passa' | 'sempre';
  /** '1', '1d4', '1d4+1' ou 'cena' */
  rodadas?: string;
  /** condição que vem depois desta */
  depois?: string;
  uma_vez_por_cena?: boolean;
  /** só criaturas até este tamanho */
  tamanho_max?: string;
}

export interface Remocao {
  /** quantas o conjurador escolhe (0 = todas as da lista) */
  n: number;
  de: string[];
}

export interface Efeito {
  alvos: Alvos;
  alcance?: Alcance;
  duracao?: string;
  area?: Area;
  /** área de alcance pessoal que também pega quem lança (o texto menciona; sem isto, fica de fora) */
  inclui_voce?: boolean;
  /** exceção do livro: agrava condição que também veio de magia (Crânio Voador); vem de `CombateMagia` por `preparar` */
  agrava_magia?: boolean;
  resistencia?: Resistencia;
  dano?: DanoMagia[];
  /** quando quem passa sofre um dano diferente (Desintegrar, Erupção Glacial) */
  dano_se_passar?: DanoMagia[];
  cura?: { dados: string };
  pv_temp?: string;
  remove?: Remocao;
  condicoes?: CondicaoMagia[];
  /** efeito menor em volta do alvo principal */
  secundario?: { area: Area; quem: 'todos' | 'inimigos'; resistencia?: Resistencia; condicoes?: CondicaoMagia[] };
  /** várias explosões na mesma área, cada uma com seu teste */
  rajadas?: { dano: DanoMagia[]; condicoes?: CondicaoMagia[] }[];
  /** setas/lanças: o dano é de cada uma, distribuídas entre os alvos */
  projeteis?: number;
  /** outro dano ou cura para um tipo de alvo que o app não sabe reconhecer */
  alternativa?: { rotulo: string; dano?: DanoMagia[]; cura?: string };
  /** o conjurador ganha parte do dano causado */
  drena?: { fracao: number; como: 'cura' | 'pv_temp' };
}

export type Soma = {
  t: 'soma';
  dano?: { parte: number; dados: string }[];
  dano_se_passar?: { parte: number; dados: string }[];
  alternativa_dano?: { parte: number; dados: string }[];
  cura?: string;
  pv_temp?: string;
  alvos?: number;
  area_m?: number;
  condicoes?: CondicaoMagia[];
  remove?: Remocao;
};

export type Muda = {
  t: 'muda';
  alcance?: Alcance;
  duracao?: string;
  alvos?: Alvos;
  restricao?: string;
  /** os `alvos` novos ficam com a restrição de tipo que já valia ("todos os alvos válidos") */
  mantem_restricao?: boolean;
  /** null = deixa de ter área */
  area?: Area | null;
  resistencia?: Resistencia | null;
  condicoes?: CondicaoMagia[];
  dano?: DanoMagia[];
  tipo_dano?: TipoDano;
  pv_temp?: string;
  projeteis?: number;
  remove?: Remocao;
};

export type AprimoramentoCombate = (
  /** troca: o mestre resolve o efeito inteiro ("em vez do normal"); nada do automático se aplica */
  | { t: 'manual'; troca?: boolean }
  | Soma
  | Muda
  | { t: 'substitui'; efeito: Efeito }
) & { sacrificio_pm?: number };

export interface CombateMagia extends Partial<Efeito> {
  automacao: Automacao;
  /** o que o mestre resolve, ou um lembrete */
  nota?: string;
  /** PM sacrificados (permanentes) além do custo (Roubar a Alma) */
  sacrificio_pm?: number;
  /** exceção do livro a "magias não acumulam": agrava condição vinda de magia (Crânio Voador de Vladislav) */
  agrava_magia?: boolean;
  /** mesma ordem de `aprimoramentos` da magia */
  aprimoramentos: AprimoramentoCombate[];
}

export interface MagiaComCombate extends Magia {
  resistencia?: string;
  area?: string;
  combate: CombateMagia;
}
