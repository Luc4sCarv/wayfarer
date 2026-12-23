export type ElementoMagia =
  | 'fogo'
  | 'frio'
  | 'eletricidade'
  | 'acido'
  | 'trevas'
  | 'luz'
  | 'essencia'
  | 'cura'
  | 'neutro';

export type DetalheElemental =
  | 'brasas'
  | 'cristais'
  | 'zigue-zague'
  | 'gotas'
  | 'fumaca'
  | 'raios'
  | 'runas'
  | 'particulas'
  | 'fagulhas';

export type QualidadeAnimacao = 'alta' | 'media' | 'baixa';

export interface ConfigQualidade {
  nivel: QualidadeAnimacao;
  /** Multiplicador de quantidade de partículas e camadas. */
  fatorParticulas: number;
  /** Escala máxima de DPR para manter PCs fracos lisos. */
  maxDpr: number;
  /** Habilita brilho aditivo/sombras suaves no Canvas 2D. */
  brilho: boolean;
  /** Nível de ramificações e subcamadas (0..1). */
  detalhe: number;
}

export const CONFIG_QUALIDADE: Record<QualidadeAnimacao, ConfigQualidade> = {
  alta: { nivel: 'alta', fatorParticulas: 1.0, maxDpr: 2, brilho: true, detalhe: 1.0 },
  media: { nivel: 'media', fatorParticulas: 0.55, maxDpr: 1.5, brilho: true, detalhe: 0.65 },
  baixa: { nivel: 'baixa', fatorParticulas: 0.28, maxDpr: 1, brilho: false, detalhe: 0.35 }
};

export function obterConfigQualidade(qualidade: QualidadeAnimacao = 'alta'): ConfigQualidade {
  return CONFIG_QUALIDADE[qualidade] ?? CONFIG_QUALIDADE.alta;
}

export interface PaletaCel4 {
  /** Tom 1: núcleo incandescente / destaque máximo. */
  nucleo: string;
  /** Tom 2: corpo luminoso principal (cor viva chapada). */
  claro: string;
  /** Tom 3: meio-tom saturado (recorte cel-shaded). */
  medio: string;
  /** Tom 4: sombra profunda / contorno de silhueta (contraste em fundo claro e escuro). */
  escuro: string;
  /** Fumaça em 3 tons: sombra densa, meio-tom e rim light voltado ao núcleo. */
  fumacaEscura: string;
  fumacaMedia: string;
  fumacaLuz: string;
}

export interface DefinicaoElemento {
  id: ElementoMagia;
  nome: string;
  /** Cor principal usada no corpo do efeito. */
  cor: string;
  /** Cor secundária usada em bordas, sombras internas ou degradês. */
  corSecundaria: string;
  /** Cor do núcleo luminoso (alta luminosidade). */
  corNucleo: string;
  /** Cor auxiliar para fumaça, halo externo ou profundidade. */
  corFumaca: string;
  /** Tipo de detalhe vetorial/procedural associado ao elemento. */
  detalhe: DetalheElemental;
  /** Paleta cel-shaded v3 de 4 tons + fumaça em 3 tons com rim light. */
  cel: PaletaCel4;
}

export const PALETAS_CEL: Record<ElementoMagia, PaletaCel4> = {
  fogo: {
    nucleo: '#fffbe0',
    claro: '#ffcf38',
    medio: '#ff521b',
    escuro: '#5e0f14',
    fumacaEscura: '#231921',
    fumacaMedia: '#4c3840',
    fumacaLuz: '#ff964f'
  },
  frio: {
    nucleo: '#f5feff',
    claro: '#8ae4ff',
    medio: '#1f88e5',
    escuro: '#0c2459',
    fumacaEscura: '#1c3252',
    fumacaMedia: '#4e79a8',
    fumacaLuz: '#ccf4ff'
  },
  eletricidade: {
    nucleo: '#ffffff',
    claro: '#fff066',
    medio: '#38b6ff',
    escuro: '#14265c',
    fumacaEscura: '#1a243d',
    fumacaMedia: '#3e527a',
    fumacaLuz: '#b8e8ff'
  },
  acido: {
    nucleo: '#f5ffd4',
    claro: '#a8ff3e',
    medio: '#23b842',
    escuro: '#0d3d20',
    fumacaEscura: '#1c2b20',
    fumacaMedia: '#446349',
    fumacaLuz: '#a4f578'
  },
  trevas: {
    nucleo: '#f4e6ff',
    claro: '#b46cff',
    medio: '#5a1ea8',
    escuro: '#130524',
    fumacaEscura: '#0c0416',
    fumacaMedia: '#2d134d',
    fumacaLuz: '#c98aff'
  },
  luz: {
    nucleo: '#fffff5',
    claro: '#ffe775',
    medio: '#f09e1a',
    escuro: '#6b3706',
    fumacaEscura: '#3d2c19',
    fumacaMedia: '#7d5f35',
    fumacaLuz: '#fff2b0'
  },
  essencia: {
    nucleo: '#f7f0ff',
    claro: '#62ecff',
    medio: '#8e44ff',
    escuro: '#250f59',
    fumacaEscura: '#191033',
    fumacaMedia: '#412b73',
    fumacaLuz: '#8cf2ff'
  },
  cura: {
    nucleo: '#f7fff9',
    claro: '#78f5b2',
    medio: '#1eb574',
    escuro: '#0d4732',
    fumacaEscura: '#17382b',
    fumacaMedia: '#37735a',
    fumacaLuz: '#d2ffe6'
  },
  neutro: {
    nucleo: '#fffcf2',
    claro: '#e8decb',
    medio: '#9c8f7a',
    escuro: '#363028',
    fumacaEscura: '#2b2722',
    fumacaMedia: '#5e564c',
    fumacaLuz: '#d6ccb8'
  }
};

export const ELEMENTOS: Record<ElementoMagia, DefinicaoElemento> = {
  fogo: {
    id: 'fogo',
    nome: 'Fogo',
    cor: '#ff6422',
    corSecundaria: '#b81d0f',
    corNucleo: '#fff6c7',
    corFumaca: '#3a221c',
    detalhe: 'brasas',
    cel: PALETAS_CEL.fogo
  },
  frio: {
    id: 'frio',
    nome: 'Frio',
    cor: '#5cd0ff',
    corSecundaria: '#1d6ec7',
    corNucleo: '#f2fcff',
    corFumaca: '#b8e8ff',
    detalhe: 'cristais',
    cel: PALETAS_CEL.frio
  },
  eletricidade: {
    id: 'eletricidade',
    nome: 'Eletricidade',
    cor: '#ffe44d',
    corSecundaria: '#4db8ff',
    corNucleo: '#ffffff',
    corFumaca: '#2b6cb0',
    detalhe: 'zigue-zague',
    cel: PALETAS_CEL.eletricidade
  },
  acido: {
    id: 'acido',
    nome: 'Ácido',
    cor: '#7be835',
    corSecundaria: '#267a1e',
    corNucleo: '#f0ffcf',
    corFumaca: '#4a8f29',
    detalhe: 'gotas',
    cel: PALETAS_CEL.acido
  },
  trevas: {
    id: 'trevas',
    nome: 'Trevas',
    cor: '#7c3fd1',
    corSecundaria: '#21093d',
    corNucleo: '#e5ccff',
    corFumaca: '#12071f',
    detalhe: 'fumaca',
    cel: PALETAS_CEL.trevas
  },
  luz: {
    id: 'luz',
    nome: 'Luz',
    cor: '#ffd452',
    corSecundaria: '#d98a16',
    corNucleo: '#fffef2',
    corFumaca: '#ffeb99',
    detalhe: 'raios',
    cel: PALETAS_CEL.luz
  },
  essencia: {
    id: 'essencia',
    nome: 'Essência',
    cor: '#a864ff',
    corSecundaria: '#35d6e8',
    corNucleo: '#f6edff',
    corFumaca: '#3a1f6e',
    detalhe: 'runas',
    cel: PALETAS_CEL.essencia
  },
  cura: {
    id: 'cura',
    nome: 'Cura',
    cor: '#5ce69e',
    corSecundaria: '#f5d76e',
    corNucleo: '#f5fff9',
    corFumaca: '#a7f5ca',
    detalhe: 'particulas',
    cel: PALETAS_CEL.cura
  },
  neutro: {
    id: 'neutro',
    nome: 'Neutro',
    cor: '#d6cebe',
    corSecundaria: '#857f73',
    corNucleo: '#ffffff',
    corFumaca: '#59554d',
    detalhe: 'fagulhas',
    cel: PALETAS_CEL.neutro
  }
};

export const LISTA_ELEMENTOS: DefinicaoElemento[] = Object.values(ELEMENTOS);

/**
 * Resolve a paleta visual final de uma magia.
 * A cor manual (`cor`) sempre tem prioridade sobre a cor do elemento.
 */
export function resolverElemento(
  elemento: ElementoMagia = 'essencia',
  corManual?: string
): DefinicaoElemento {
  const base = ELEMENTOS[elemento] ?? ELEMENTOS.essencia;
  const corLimpa = corManual?.trim();

  if (!corLimpa) {
    return base;
  }

  return {
    ...base,
    cor: corLimpa,
    corSecundaria: corLimpa,
    cel: {
      ...base.cel,
      claro: corLimpa,
      medio: corLimpa,
      fumacaLuz: corLimpa
    }
  };
}

/**
 * Obtém diretamente a paleta cel-shaded de 4 tons para um elemento (com suporte a cor manual).
 */
export function obterPaletaCel(
  elemento: ElementoMagia = 'essencia',
  corManual?: string
): PaletaCel4 {
  return resolverElemento(elemento, corManual).cel;
}
