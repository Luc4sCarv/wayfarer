// O Mapa de um mundo: o que vai no arquivo, o terreno (grade com tipo e altura), a escala, e o que sai quando se tira o
// que é só do mestre. TS puro, sem tela.
import { ehEstilo, type Estilo } from './arte/cores';
import { FORMAS_DE_CHAO, MATERIAIS_DE_PAREDE, PISOS_DE_MASMORRA, QUADRADO, ehChao, ehParede, ehPortaSecreta, escondidoEm, paredesDasPortas, type FormaDeChao, type MaterialDeParede, type PisoDeMasmorra } from './masmorra';
import { ehCivilizacao, type Civilizacao } from './arte/registro';
import { moverNevoa, recortarPelaNevoa, type ModoDeRecorte, type Nevoa } from './nevoa';
import { ErroLeitura, VERSAO, agoraIso, coisaLida, deJson, idValido, novoId, objeto, type CoisaLigada } from './modelo';

// ---------- o que há num mapa ----------

/** A ordem não muda: o número é o que fica gravado em cada célula. `altura` vai de 0 (mar) a 255. */
export const TERRENOS = [
  { id: 'mar', nome: 'Mar', cor: [79, 128, 170], altura: 0 },
  { id: 'terra', nome: 'Terra', cor: [190, 188, 128], altura: 60 },
  { id: 'floresta', nome: 'Floresta', cor: [108, 147, 88], altura: 75 },
  { id: 'montanha', nome: 'Montanha', cor: [150, 136, 118], altura: 190 },
  { id: 'deserto', nome: 'Deserto', cor: [219, 196, 134], altura: 65 },
  { id: 'neve', nome: 'Neve', cor: [222, 230, 239], altura: 140 },
  { id: 'campo', nome: 'Campo', cor: [156, 184, 92], altura: 55 },
  { id: 'colinas', nome: 'Colinas', cor: [160, 168, 100], altura: 110 },
  { id: 'pantano', nome: 'Pântano', cor: [112, 128, 92], altura: 35 },
  { id: 'selva', nome: 'Selva', cor: [70, 116, 66], altura: 80 },
  { id: 'savana', nome: 'Savana', cor: [206, 178, 100], altura: 60 },
  { id: 'lava', nome: 'Terra queimada', cor: [92, 72, 66], altura: 90 },
  { id: 'gelo', nome: 'Gelo', cor: [180, 214, 232], altura: 45 },
  { id: 'corrompida', nome: 'Tormenta', cor: [134, 64, 66], altura: 70 },
  { id: 'lago', nome: 'Lago', cor: [96, 164, 184], altura: 0 },
  // os de cidade
  { id: 'calcamento', nome: 'Calçamento', cor: [186, 176, 158], altura: 60 },
  { id: 'terra-batida', nome: 'Terra batida', cor: [180, 146, 104], altura: 60 },
  { id: 'plantacao', nome: 'Plantação', cor: [168, 150, 84], altura: 55 },
  { id: 'jardim', nome: 'Jardim', cor: [124, 170, 86], altura: 55 },
  // ambientes pedidos depois: sempre no fim, o número é o que fica gravado
  { id: 'montanha-nevada', nome: 'Montanha nevada', cor: [190, 204, 222], altura: 215 },
  { id: 'dragoes', nome: 'Terra dos dragões', cor: [118, 94, 86], altura: 130 },
  // biomas naturais
  { id: 'tundra', nome: 'Tundra', cor: [168, 168, 138], altura: 70 },
  { id: 'canion', nome: 'Cânion', cor: [204, 134, 92], altura: 150 },
  { id: 'recife', nome: 'Recife de coral', cor: [86, 182, 180], altura: 0 },
  { id: 'manguezal', nome: 'Manguezal', cor: [112, 126, 92], altura: 20 },
  { id: 'outono', nome: 'Bosque de outono', cor: [180, 146, 84], altura: 75 },
  { id: 'cerejeiras', nome: 'Cerejeiras', cor: [156, 184, 112], altura: 65 },
  { id: 'bambuzal', nome: 'Bambuzal', cor: [142, 170, 92], altura: 70 },
  { id: 'salar', nome: 'Salar', cor: [228, 224, 214], altura: 40 },
  { id: 'geiseres', nome: 'Gêiseres', cor: [184, 170, 140], altura: 100 },
  // biomas fantásticos
  { id: 'encantada', nome: 'Floresta encantada', cor: [70, 106, 112], altura: 80 },
  { id: 'floresta-morta', nome: 'Floresta morta', cor: [134, 122, 106], altura: 70 },
  { id: 'mortos', nome: 'Terra dos mortos', cor: [110, 114, 104], altura: 60 },
  { id: 'cristais', nome: 'Campo de cristais', cor: [142, 132, 168], altura: 100 },
  { id: 'ilhas', nome: 'Ilhas flutuantes', cor: [196, 214, 234], altura: 60 },
  { id: 'vidro', nome: 'Deserto de vidro', cor: [178, 210, 202], altura: 60 },
  { id: 'subterraneo', nome: 'Subterrâneo', cor: [74, 66, 80], altura: 100 },
  { id: 'fundo-do-mar', nome: 'Fundo do mar', cor: [40, 86, 112], altura: 0 },
  { id: 'fadas', nome: 'Reino das fadas', cor: [160, 204, 150], altura: 60 },
  { id: 'mecanica', nome: 'Terra mecânica', cor: [150, 130, 104], altura: 90 },
] as const;
export const LAGO = 14;
export const RECIFE = 23;
export const FUNDO_DO_MAR = 37;
/** mar, lago, recife e fundo do mar: onde não há costa entre eles nem enfeite de terra */
export const ehAgua = (t: number) => t === 0 || t === LAGO || t === RECIFE || t === FUNDO_DO_MAR;

/** como o painel de terreno separa a lista (cada terreno em um grupo só) */
export const GRUPOS_DE_TERRENO: readonly { id: string; nome: string; terrenos: readonly string[] }[] = [
  { id: 'basicos', nome: 'Básicos', terrenos: ['mar', 'terra', 'floresta', 'montanha', 'deserto', 'neve', 'campo', 'colinas', 'pantano', 'selva', 'savana', 'lago', 'gelo', 'lava', 'corrompida', 'montanha-nevada', 'dragoes'] },
  { id: 'naturais', nome: 'Naturais', terrenos: ['tundra', 'canion', 'recife', 'manguezal', 'outono', 'cerejeiras', 'bambuzal', 'salar', 'geiseres'] },
  { id: 'fantasticos', nome: 'Fantásticos', terrenos: ['encantada', 'floresta-morta', 'mortos', 'cristais', 'ilhas', 'vidro', 'subterraneo', 'fundo-do-mar', 'fadas', 'mecanica'] },
  { id: 'cidade', nome: 'Cidade', terrenos: ['calcamento', 'terra-batida', 'plantacao', 'jardim'] },
];

const semAcentoNoTerreno = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
/** Os grupos do painel de terreno com o índice de cada terreno, filtrados pela busca (nome do terreno ou do grupo,
 * sem ligar para acento). No mapa de cidade, o grupo da cidade vem primeiro. */
export function terrenosDoPainel(busca = '', cidade = false): { id: string; nome: string; terrenos: number[] }[] {
  const t = semAcentoNoTerreno(busca);
  const grupos = cidade ? [...GRUPOS_DE_TERRENO].sort((a, b) => Number(b.id === 'cidade') - Number(a.id === 'cidade')) : GRUPOS_DE_TERRENO;
  return grupos
    .map((g) => {
      const todoOGrupo = !!t && semAcentoNoTerreno(g.nome).startsWith(t);
      const terrenos = g.terrenos.map((id) => TERRENOS.findIndex((x) => x.id === id)).filter((i) => !t || todoOGrupo || semAcentoNoTerreno(TERRENOS[i].nome).includes(t));
      return { id: g.id, nome: g.nome, terrenos };
    })
    .filter((g) => g.terrenos.length);
}

/** Os oito primeiros símbolos (versão 1 do mapa); o desenho de hoje vem de arte/icones.ts. */
export const SIMBOLOS = [
  { id: 'cidade', nome: 'Cidade', d: 'M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2 M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2 M10 6h4 M10 10h4 M10 14h4 M10 18h4' },
  { id: 'vila', nome: 'Vila', d: 'M3 11l9-8 9 8 M5 9.5V21h14V9.5 M10 21v-6h4v6' },
  { id: 'castelo', nome: 'Castelo', d: 'M3 21V8h3V5h2v3h2V5h4v3h2V5h2v3h3v13Z M10 21v-4a2 2 0 0 1 4 0v4' },
  { id: 'torre', nome: 'Torre', d: 'M7 21l1-13h8l1 13Z M7 8V3h2v2h2V3h2v2h2V3h2v5 M11 21v-4h2v4' },
  { id: 'templo', nome: 'Templo', d: 'M3 22h18 M6 18v-7 M10 18v-7 M14 18v-7 M18 18v-7 M12 2l8 5H4Z' },
  { id: 'ruina', nome: 'Ruína', d: 'M3 21h18 M6 21V7l2 3 1-4v15 M17 21V4l-3 4v3 M12 21v-5' },
  { id: 'porto', nome: 'Porto', d: 'M12 22V8 M5 12H2a10 10 0 0 0 20 0h-3 M12 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z' },
  { id: 'caverna', nome: 'Caverna', d: 'M2 21c1-9 5-15 10-15s9 6 10 15Z M9 21v-3a3 3 0 0 1 6 0v3' },
] as const;

export const CELULA = 16;
export const PADRAO = { largura: 2048, altura: 1536 };
export const LIMITE_LADO = 20000;
export const LIMITES_MAPA = { itens: 20000, pontos: 40000, celulas: 1_000_000, camadas: 100, texto: 200 };

// ---------- tamanhos ----------

/** O que dá para desenhar em "Novo mapa". */
export const TIPOS_DE_MAPA = [{ id: 'mundo', nome: 'Mundo ou região' }, { id: 'cidade', nome: 'Cidade' }, { id: 'masmorra', nome: 'Masmorra' }] as const;
export type TipoDeMapa = (typeof TIPOS_DE_MAPA)[number]['id'];
/** Tamanhos prontos, deitados (`largura` × `altura`) ou quadrados (`lado`). Tudo múltiplo da célula. */
export const TAMANHOS = [
  { id: 'pequeno', nome: 'Pequeno', largura: 1280, altura: 960, lado: 1120 },
  { id: 'medio', nome: 'Médio', largura: PADRAO.largura, altura: PADRAO.altura, lado: 1776 },
  { id: 'grande', nome: 'Grande', largura: 3072, altura: 2304, lado: 2656 },
  { id: 'enorme', nome: 'Enorme', largura: 6144, altura: 4608, lado: 5312 },
] as const;
export type IdTamanho = (typeof TAMANHOS)[number]['id'];
export type Orientacao = 'paisagem' | 'quadrado' | 'retrato';
export interface Medidas {
  largura: number;
  altura: number;
}
export function medidasDe(tamanho: IdTamanho, orientacao: Orientacao): Medidas {
  const t = TAMANHOS.find((x) => x.id === tamanho) ?? TAMANHOS[1];
  if (orientacao === 'quadrado') return { largura: t.lado, altura: t.lado };
  return orientacao === 'retrato' ? { largura: t.altura, altura: t.largura } : { largura: t.largura, altura: t.altura };
}
/** Teto de um mapa desenhado. Medido no Enorme (110 mil células); daí até o teto é folga sem medição. */
export const LIMITE_DESENHADO = { minimo: 512, lado: 8192, celulas: 200_000 };
/** Um tamanho digitado vira um que dá para desenhar: múltiplo da célula, dentro dos limites. */
export function ajustarMedidas(largura: number, altura: number): Medidas {
  const { minimo, lado, celulas } = LIMITE_DESENHADO;
  const um = (v: number) => Math.round(Math.max(minimo, Math.min(lado, Number.isFinite(v) ? v : minimo)) / CELULA) * CELULA;
  let l = um(largura), a = um(altura);
  const maximo = celulas * CELULA * CELULA;
  if (l * a > maximo) {
    const k = Math.sqrt(maximo / (l * a));
    l = Math.floor((l * k) / CELULA) * CELULA;
    a = Math.floor((a * k) / CELULA) * CELULA;
  }
  return { largura: l, altura: a };
}

export interface Terreno {
  colunas: number;
  linhas: number;
  celula: number;
  /** base64, um byte por célula: índice em TERRENOS */
  tipos: string;
  /** base64, um byte por célula */
  altura: string;
}
export interface CamadaMapa {
  id: string;
  nome: string;
  visivel: boolean;
  /** nunca sai deste computador: fora do exportar sem segredos e da imagem da mesa */
  mestre?: true;
}
interface Base {
  id: string;
  camada: string;
}
export const CAMINHOS = [
  { id: 'rio', nome: 'Rio', largura: 16 },
  { id: 'estrada', nome: 'Estrada', largura: 7 },
  { id: 'trilha', nome: 'Trilha', largura: 4 },
  { id: 'muralha', nome: 'Muralha', largura: 9 },
  { id: 'fronteira', nome: 'Fronteira', largura: 4 },
  { id: 'rua', nome: 'Rua', largura: 30 },
  // a seta de um exército em marcha; a cor é a do lado (campo `cor`)
  { id: 'invasao', nome: 'Seta de invasão', largura: 22 },
  // o caminho de uma viagem; a distância e os dias saem do comprimento (ver viagem.ts)
  { id: 'rota', nome: 'Rota de viagem', largura: 6 },
] as const;
export type TipoCaminho = (typeof CAMINHOS)[number]['id'];
export type Linha = Base & {
  tipo: TipoCaminho;
  pontos: number[];
  /** no rio, a largura na foz */
  largura: number;
  /** na rua: de que é feita (sem isto, calçada) */
  piso?: Piso;
  /** na muralha: de cidade, com altura, torres e portões onde a rua passa (sem isto, o traço do mapa de mundo) */
  muro?: Muro;
  /** na muralha de cidade: de que povo é a arquitetura (sem isto, humana medieval) */
  civ?: Civilizacao;
} & JeitoDoRio;

export const PISOS = [
  { id: 'calcada', nome: 'Calçada', largura: 30 },
  { id: 'terra', nome: 'Terra', largura: 24 },
  { id: 'avenida', nome: 'Avenida', largura: 48 },
] as const;
export type Piso = (typeof PISOS)[number]['id'];
export const MUROS = [
  { id: 'pedra', nome: 'Pedra', largura: 16 },
  { id: 'palicada', nome: 'Paliçada', largura: 10 },
] as const;
export type Muro = (typeof MUROS)[number]['id'];

/** Como é um rio (só os rios usam; sem nada disto, é um rio normal). O primeiro ponto é a nascente. */
export interface JeitoDoRio {
  comportamento?: Comportamento;
  /** largura na nascente; sem isto, começa fino */
  nascente?: number;
  /** 0 a 1: quanto serpenteia além do que foi desenhado */
  curvas?: number;
  /** da correnteza na animação; 1 é o normal */
  velocidade?: number;
  /** cor da água, #rrggbb */
  cor?: string;
  delta?: boolean;
  ilhas?: boolean;
}
export const COMPORTAMENTOS = [
  { id: 'calmo', nome: 'Calmo' },
  { id: 'normal', nome: 'Normal' },
  { id: 'correnteza', nome: 'Correnteza' },
  { id: 'corredeiras', nome: 'Corredeiras' },
  { id: 'congelado', nome: 'Congelado' },
  { id: 'seco', nome: 'Seco' },
  { id: 'pantanoso', nome: 'Pantanoso' },
  { id: 'lava', nome: 'Lava' },
  { id: 'subterraneo', nome: 'Subterrâneo' },
  { id: 'magico', nome: 'Mágico' },
] as const;
export type Comportamento = (typeof COMPORTAMENTOS)[number]['id'];
/** área colorida (um reino, uma região), fechada */
export type Regiao = Base & { tipo: 'regiao'; pontos: number[]; cor: string; texto?: string };
export type Simbolo = Base & {
  tipo: 'simbolo';
  x: number;
  y: number;
  simbolo: string;
  tamanho: number;
  /** qual dos desenhos do ícone */
  variante?: number;
  /** graus */
  giro?: number;
  espelho?: boolean;
  /** cor de destaque (telhado, bandeira), #rrggbb */
  cor?: string;
  /** "Meus ícones": imagem da Galeria no lugar do desenho */
  imagem?: string;
  /** ponte ou cachoeira posta sobre um rio: desenha-se alinhada a ele */
  noRio?: boolean;
  /** trazido à frente (1) ou mandado para trás (-1) dos vizinhos; sem isto, quem está mais embaixo cobre */
  frente?: 1 | -1;
};
export const ESTILOS_DE_NOME = [
  { id: 'cidade', nome: 'Cidade' },
  { id: 'reino', nome: 'Reino' },
  { id: 'agua', nome: 'Água' },
] as const;
export type EstiloNome = (typeof ESTILOS_DE_NOME)[number]['id'];
export type Nome = Base & { tipo: 'nome'; x: number; y: number; texto: string; tamanho: number; estilo?: EstiloNome; cor?: string; curva?: number };
/** `coisa`: em vez de uma entrada, outro mapa, um texto, um mural... (`texto` guarda o nome, para uma versão antiga) */
export type Marcador = Base & { tipo: 'marcador'; x: number; y: number; entrada?: string; coisa?: CoisaLigada; texto?: string };
export type ImagemNoMapa = Base & { tipo: 'imagem'; x: number; y: number; largura: number; altura: number; imagem: string };
/** um pedaço de piso de masmorra; os que se tocam juntam-se sozinhos */
export type Chao = Base & {
  tipo: 'chao';
  forma: FormaDeChao;
  /** sala e redonda: dois cantos; corredor: o meio do caminho; caverna: o contorno */
  pontos: number[];
  /** do corredor */
  largura?: number;
  piso: PisoDeMasmorra;
  /** do recorte da caverna */
  semente?: number;
};
/** parede desenhada: sem material, é a alvenaria da masmorra (fecha o piso); com material, fica de pé sobre o chão */
export type Parede = Base & { tipo: 'parede'; pontos: number[]; material?: MaterialDeParede };
export const CLIMAS = [
  { id: 'tempestade', nome: 'Tempestade' },
  { id: 'chuva', nome: 'Chuva' },
  { id: 'neblina', nome: 'Neblina' },
  { id: 'tornado', nome: 'Tornado' },
  { id: 'aurora', nome: 'Aurora' },
] as const;
export type TipoDeClima = (typeof CLIMAS)[number]['id'];
/** o tempo que faz numa área redonda: desenho leve por cima do mapa, animado */
export type Clima = Base & { tipo: 'clima'; x: number; y: number; raio: number; clima: TipoDeClima };
export type ItemMapa = Linha | Regiao | Simbolo | Nome | Marcador | ImagemNoMapa | Chao | Parede | Clima;

export interface Enfeites {
  moldura?: boolean;
  rosa?: boolean;
  barra?: boolean;
  grade?: 'quadrada' | 'hex';
}

export interface Mapa {
  versao: number;
  id: string;
  nome: string;
  apagadoEm?: string;
  criadoEm: string;
  editadoEm: string;
  /** tamanho em unidades do mapa (os pontos da imagem de fundo, quando há) */
  largura: number;
  altura: number;
  /** imagem de fundo, na galeria; sem ela, o mapa é desenhado (terreno) */
  imagem?: string;
  /** onde a imagem de fundo fica, quando o mapa foi aumentado ou diminuído; sem isto, no mapa todo */
  fundo?: { x: number; y: number; largura: number; altura: number };
  terreno?: Terreno;
  /** o que ainda não foi explorado: o mestre vê através; os outros, não (ver nevoa.ts) */
  nevoa?: Nevoa;
  /** quilômetros por dia de cada meio de viagem, quando o mestre mudou os do livro (ver viagem.ts) */
  viagem?: Partial<Record<'pe' | 'cavalo' | 'carroca' | 'navio', number>>;
  /** na ordem em que são desenhadas (a de cima por último) */
  camadas: CamadaMapa[];
  itens: ItemMapa[];
  /** quantas unidades de verdade vale um ponto do mapa */
  escala?: { porPonto: number; unidade: string };
  /** sem isto, Colorido */
  estilo?: Estilo;
  enfeites?: Enfeites;
  /** mapa de uma cidade ou de uma masmorra: outras ferramentas e peças (sem isto, mapa de mundo ou região) */
  tipo?: 'cidade' | 'masmorra';
  /** a arquitetura escolhida por último no painel de prédios */
  civilizacao?: string;
}

export const CAMADAS_PADRAO: readonly CamadaMapa[] = [
  { id: 'regioes', nome: 'Regiões', visivel: true },
  { id: 'caminhos', nome: 'Rios e estradas', visivel: true },
  { id: 'lugares', nome: 'Ícones e nomes', visivel: true },
  { id: 'marcadores', nome: 'Marcadores', visivel: true },
  { id: 'mestre', nome: 'Só do mestre', visivel: true, mestre: true },
];
/** os nomes das camadas num mapa de masmorra (os ids são os mesmos) */
export const CAMADAS_DA_MASMORRA: readonly CamadaMapa[] = CAMADAS_PADRAO.map((c) => ({ ...c, nome: ({ regioes: 'Salas e corredores', caminhos: 'Paredes', lugares: 'Peças e nomes' } as Record<string, string>)[c.id] ?? c.nome }));
/** em que camada pública cada coisa nasce */
export const ehLinha = (i: ItemMapa): i is Linha => CAMINHOS.some((c) => c.id === i.tipo);
export const camadaDe = (t: ItemMapa['tipo']) => (t === 'regiao' || t === 'fronteira' || t === 'chao' ? 'regioes' : t === 'parede' || CAMINHOS.some((c) => c.id === t) ? 'caminhos' : t === 'marcador' ? 'marcadores' : 'lugares');
const HEX = /^#[0-9a-f]{6}$/i;

// ---------- bytes ----------

export function paraBase64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}
export function deBase64(s: string, tamanho: number): Uint8Array {
  let t: string;
  try {
    t = atob(s);
  } catch {
    throw new ErroLeitura('terreno estragado');
  }
  if (t.length !== tamanho) throw new ErroLeitura('terreno com tamanho errado');
  const r = new Uint8Array(tamanho);
  for (let i = 0; i < tamanho; i++) r[i] = t.charCodeAt(i);
  return r;
}

// ---------- criar ----------

export function terrenoNovo(largura: number, altura: number, celula = CELULA): Terreno {
  const colunas = Math.ceil(largura / celula);
  const linhas = Math.ceil(altura / celula);
  const vazio = paraBase64(new Uint8Array(colunas * linhas));
  return { colunas, linhas, celula, tipos: vazio, altura: vazio };
}

/** `imagem` = fundo da galeria com o tamanho dela; sem imagem, um mapa em branco (tudo mar) para desenhar. */
export function novoMapa(nome: string, imagem?: { caminho: string; largura: number; altura: number }, agora = agoraIso(), tamanho: Medidas = PADRAO, tipo: TipoDeMapa = 'mundo'): Mapa {
  // a masmorra tem um número inteiro de quadrados
  const inteiro = (v: number) => Math.ceil(v / QUADRADO) * QUADRADO;
  const { largura, altura } = imagem ?? (tipo === 'masmorra' ? { largura: inteiro(tamanho.largura), altura: inteiro(tamanho.altura) } : tamanho);
  const terreno = () => {
    const t = terrenoNovo(largura, altura);
    if (tipo !== 'cidade') return t;
    // a cidade começa num campo, não no mar
    const n = t.colunas * t.linhas;
    return { ...t, tipos: paraBase64(new Uint8Array(n).fill(6)), altura: paraBase64(new Uint8Array(n).fill(TERRENOS[6].altura)) };
  };
  return {
    versao: VERSAO,
    id: novoId(),
    nome: nome.trim() || 'Mapa sem nome',
    criadoEm: agora,
    editadoEm: agora,
    largura,
    altura,
    ...(imagem ? { imagem: imagem.caminho } : tipo === 'masmorra' ? {} : { terreno: terreno() }),
    ...(tipo === 'mundo' ? {} : { tipo }),
    ...(tipo === 'masmorra' ? { enfeites: { grade: 'quadrada' as const } } : {}),
    camadas: (tipo === 'masmorra' ? CAMADAS_DA_MASMORRA : CAMADAS_PADRAO).map((c) => ({ ...c })),
    itens: [],
  };
}

// ---------- ler ----------

const falhou = (m: string): never => {
  throw new ErroLeitura(m);
};
const num = (v: unknown, o: string, min = -1e6, max = 1e6): number => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : falhou(o));
const txt = (v: unknown, o: string, max: number = LIMITES_MAPA.texto): string => (typeof v === 'string' && v.length <= max ? v : falhou(o));
const lista = (v: unknown, o: string, max: number): unknown[] => (v === undefined ? [] : Array.isArray(v) && v.length <= max ? v : falhou(o));

function lerItem(v: unknown): ItemMapa {
  const o = objeto(v, 'item do mapa');
  const base = { ...o, id: txt(o.id, 'item do mapa', 64), camada: txt(o.camada, 'item do mapa', 64), tipo: txt(o.tipo, 'item do mapa', 32) } as Record<string, unknown>;
  const xy = () => Object.assign(base, { x: num(o.x, 'posição'), y: num(o.y, 'posição') });
  const pontos = (minimo: number) => {
    const p = lista(o.pontos, 'linha', LIMITES_MAPA.pontos);
    if (p.length % 2 || p.length < minimo) falhou('linha');
    return p.map((n) => num(n, 'linha'));
  };
  const cor = () => {
    if (o.cor !== undefined && !(typeof o.cor === 'string' && HEX.test(o.cor))) falhou('cor');
  };
  switch (base.tipo) {
    case 'rio':
    case 'estrada':
    case 'trilha':
    case 'muralha':
    case 'fronteira':
    case 'rua':
    case 'invasao':
    case 'rota':
      if (o.piso !== undefined && !PISOS.some((x) => x.id === o.piso)) delete base.piso;
      if (o.muro !== undefined && !MUROS.some((x) => x.id === o.muro)) delete base.muro;
      if (o.civ !== undefined && !ehCivilizacao(o.civ)) delete base.civ;
      Object.assign(base, { pontos: pontos(4), largura: num(o.largura, 'linha', 0.5, 500) });
      if (o.nascente !== undefined) num(o.nascente, 'rio', 0.5, 500);
      if (o.curvas !== undefined) num(o.curvas, 'rio', 0, 1);
      if (o.velocidade !== undefined) num(o.velocidade, 'rio', 0.1, 4);
      if (o.cor !== undefined) cor();
      if (o.delta !== undefined && typeof o.delta !== 'boolean') falhou('rio');
      if (o.ilhas !== undefined && typeof o.ilhas !== 'boolean') falhou('rio');
      // um jeito de rio que esta versão não conhece: fica normal, sem recusar o mapa
      if (base.comportamento !== undefined && !COMPORTAMENTOS.some((c) => c.id === base.comportamento)) delete base.comportamento;
      break;
    case 'chao':
      if (!FORMAS_DE_CHAO.some((x) => x === o.forma)) falhou('piso de masmorra');
      // um piso que esta versão não conhece vira pedra, sem recusar o mapa
      if (!PISOS_DE_MASMORRA.some((x) => x.id === o.piso)) base.piso = 'pedra';
      Object.assign(base, { pontos: pontos(o.forma === 'caverna' ? 6 : o.forma === 'corredor' ? 2 : 4) });
      if (o.largura !== undefined) num(o.largura, 'piso de masmorra', 8, 2000);
      if (o.semente !== undefined) num(o.semente, 'piso de masmorra', 0, 2147483647);
      break;
    case 'parede':
      if (o.material !== undefined && !MATERIAIS_DE_PAREDE.some((x) => x.id === o.material)) delete base.material;
      Object.assign(base, { pontos: pontos(4) });
      break;
    case 'regiao':
      cor();
      if (o.texto !== undefined) txt(o.texto, 'região');
      Object.assign(base, { pontos: pontos(6), cor: o.cor ?? '#b4503a' });
      break;
    case 'simbolo':
      Object.assign(xy(), { simbolo: txt(o.simbolo, 'símbolo', 32), tamanho: num(o.tamanho, 'símbolo', 4, 2000) });
      cor();
      if (o.variante !== undefined) num(o.variante, 'símbolo', 0, 999);
      if (o.giro !== undefined) num(o.giro, 'símbolo', -360, 360);
      if (o.espelho !== undefined && typeof o.espelho !== 'boolean') falhou('símbolo');
      if (o.imagem !== undefined) txt(o.imagem, 'ícone', 500);
      if (o.noRio !== undefined && typeof o.noRio !== 'boolean') falhou('símbolo');
      if (o.frente !== undefined && o.frente !== 1 && o.frente !== -1) delete base.frente;
      break;
    case 'nome':
      Object.assign(xy(), { texto: txt(o.texto, 'nome no mapa'), tamanho: num(o.tamanho, 'nome no mapa', 4, 2000) });
      cor();
      if (o.estilo !== undefined) txt(o.estilo, 'nome no mapa', 16);
      if (o.curva !== undefined) num(o.curva, 'nome no mapa', -1, 1);
      break;
    case 'marcador':
      xy();
      if (o.entrada !== undefined && !idValido(o.entrada)) falhou('marcador');
      if (o.texto !== undefined) txt(o.texto, 'marcador');
      if (o.coisa !== undefined && !coisaLida(o.coisa)) falhou('marcador');
      break;
    case 'imagem':
      Object.assign(xy(), { largura: num(o.largura, 'imagem', 1, LIMITE_LADO), altura: num(o.altura, 'imagem', 1, LIMITE_LADO), imagem: txt(o.imagem, 'imagem', 500) });
      break;
    case 'clima':
      Object.assign(xy(), { raio: num(o.raio, 'clima', 8, LIMITE_LADO) });
      // um tempo que esta versão não conhece vira neblina, sem recusar o mapa
      if (!CLIMAS.some((x) => x.id === o.clima)) base.clima = 'neblina';
      break;
    // tipo que esta versão não conhece: fica guardado, sem ser desenhado
  }
  return base as unknown as ItemMapa;
}

export function lerMapa(bruto: string, id: string): Mapa {
  const o = deJson(bruto);
  if (typeof o.nome !== 'string') falhou('sem nome');
  const largura = o.largura === undefined ? PADRAO.largura : num(o.largura, 'tamanho do mapa', 16, LIMITE_LADO);
  const altura = o.altura === undefined ? PADRAO.altura : num(o.altura, 'tamanho do mapa', 16, LIMITE_LADO);
  let terreno: Terreno | undefined;
  if (o.terreno !== undefined) {
    const t = objeto(o.terreno, 'terreno');
    const colunas = num(t.colunas, 'terreno', 1, 4000);
    const linhas = num(t.linhas, 'terreno', 1, 4000);
    if (!Number.isInteger(colunas) || !Number.isInteger(linhas) || colunas * linhas > LIMITES_MAPA.celulas) falhou('terreno grande demais');
    const tipos = txt(t.tipos, 'terreno', 1_400_000);
    const alt = txt(t.altura, 'terreno', 1_400_000);
    if (deBase64(tipos, colunas * linhas).some((x) => x >= TERRENOS.length)) falhou('terreno de um tipo que esta versão não conhece');
    deBase64(alt, colunas * linhas);
    terreno = { ...t, colunas, linhas, celula: num(t.celula, 'terreno', 1, 1000), tipos, altura: alt };
  }
  const camadas = o.camadas === undefined
    ? CAMADAS_PADRAO.map((c) => ({ ...c }))
    : lista(o.camadas, 'camadas', LIMITES_MAPA.camadas).map((v) => {
        const c = objeto(v, 'camada');
        return { ...c, id: txt(c.id, 'camada', 64), nome: txt(c.nome, 'camada'), visivel: c.visivel !== false, ...(c.mestre ? { mestre: true as const } : {}) } as CamadaMapa;
      });
  let escala: Mapa['escala'];
  if (o.escala !== undefined) {
    const e = objeto(o.escala, 'escala');
    escala = { porPonto: num(e.porPonto, 'escala', 1e-9, 1e9), unidade: txt(e.unidade, 'escala', 30) };
  }
  const r: Mapa = {
    ...(o as object),
    versao: typeof o.versao === 'number' ? o.versao : VERSAO,
    id,
    nome: o.nome as string,
    criadoEm: typeof o.criadoEm === 'string' ? o.criadoEm : '',
    editadoEm: typeof o.editadoEm === 'string' ? o.editadoEm : '',
    largura,
    altura,
    camadas,
    itens: lista(o.itens, 'itens do mapa', LIMITES_MAPA.itens).map(lerItem),
    ...(terreno ? { terreno } : {}),
    ...(escala ? { escala } : {}),
  };
  if (o.nevoa !== undefined) {
    const n = objeto(o.nevoa, 'névoa');
    const colunas = num(n.colunas, 'névoa', 1, 4000);
    const linhas = num(n.linhas, 'névoa', 1, 4000);
    if (!Number.isInteger(colunas) || !Number.isInteger(linhas) || colunas * linhas > LIMITES_MAPA.celulas) falhou('névoa grande demais');
    const dados = txt(n.dados, 'névoa', 1_400_000);
    deBase64(dados, colunas * linhas);
    r.nevoa = { celula: num(n.celula, 'névoa', 1, 4000), colunas, linhas, dados, ...(n.opaca ? { opaca: true as const } : {}) };
  }
  if (r.viagem !== undefined) {
    const v = typeof r.viagem === 'object' && r.viagem && !Array.isArray(r.viagem) ? Object.entries(r.viagem) : [];
    r.viagem = Object.fromEntries(v.filter(([k, n]) => ['pe', 'cavalo', 'carroca', 'navio'].includes(k) && typeof n === 'number' && n >= 1 && n <= 100000));
  }
  if (o.imagem !== undefined) r.imagem = txt(o.imagem, 'imagem do mapa', 500);
  if (o.fundo !== undefined) {
    const f = objeto(o.fundo, 'fundo do mapa');
    r.fundo = { x: num(f.x, 'fundo do mapa'), y: num(f.y, 'fundo do mapa'), largura: num(f.largura, 'fundo do mapa', 1, LIMITE_LADO), altura: num(f.altura, 'fundo do mapa', 1, LIMITE_LADO) };
  }
  if (r.tipo !== undefined && r.tipo !== 'cidade' && r.tipo !== 'masmorra') delete r.tipo;
  if (r.civilizacao !== undefined && !(typeof r.civilizacao === 'string' && r.civilizacao.length <= 24)) delete r.civilizacao;
  // estilo que esta versão não conhece: fica Colorido, sem recusar o mapa
  if (r.estilo !== undefined && !ehEstilo(r.estilo)) delete r.estilo;
  if (o.enfeites !== undefined) {
    const e = objeto(o.enfeites, 'enfeites do mapa');
    // o que está desligado não fica gravado; uma opção que esta versão não conhece fica
    const enfeites: Record<string, unknown> = { ...e };
    for (const k of ['moldura', 'rosa', 'barra']) {
      if (e[k]) enfeites[k] = true;
      else delete enfeites[k];
    }
    if (e.grade !== 'quadrada' && e.grade !== 'hex') delete enfeites.grade;
    r.enfeites = enfeites as Enfeites;
  }
  if (typeof o.apagadoEm === 'string' && o.apagadoEm) r.apagadoEm = o.apagadoEm;
  else delete r.apagadoEm;
  return r;
}

// ---------- o que é só do mestre, e as imagens ----------

/**
 * O que vai para os outros: só o que está numa camada que existe e não é do mestre, e nada do que está sob a névoa de
 * "não explorado". O modo padrão (arquivo) é o mais rígido; `imagem` é para quem vai pintar a névoa opaca por cima.
 */
export function semSegredos(m: Mapa, modo: ModoDeRecorte = 'arquivo'): Mapa {
  const publicas = new Set(m.camadas.filter((c) => !c.mestre).map((c) => c.id));
  const camadas = m.camadas.filter((c) => !c.mestre);
  const itens = m.itens.filter((i) => publicas.has(i.camada));
  return recortarPelaNevoa(fecharPortasSecretas(m, camadas, semOQueEstaEscondido(m, itens)), modo);
}

/**
 * Numa masmorra, o que está posto dentro de uma sala secreta vai junto com ela, mesmo que tenha ficado numa camada
 * pública (senão o baú apareceria solto no meio da rocha).
 */
function semOQueEstaEscondido(m: Mapa, itens: ItemMapa[]): ItemMapa[] {
  const publicas = new Set(m.camadas.filter((c) => !c.mestre).map((c) => c.id));
  const chaos = m.itens.filter(ehChao);
  if (chaos.every((c) => publicas.has(c.camada))) return itens;
  const escondido = escondidoEm(chaos.filter((c) => publicas.has(c.camada)), chaos);
  return itens.filter((i) => !escondido(i));
}

/**
 * A porta secreta que some deixa parede no lugar: uma parede igual às desenhadas à mão, só quando ela fecha mesmo alguma
 * passagem do que é público. Sem isso a imagem dos outros mostraria o caminho aberto.
 */
function fecharPortasSecretas(m: Mapa, camadas: CamadaMapa[], itens: ItemMapa[]): Mapa {
  const ficam = new Set(itens);
  const escondidas = m.itens.filter(ehPortaSecreta).filter((i) => !ficam.has(i));
  const chaos = itens.filter(ehChao);
  const beiras = paredesDasPortas(chaos, escondidas, m.largura, m.altura);
  if (!beiras.length) return { ...m, camadas, itens };
  // numa camada pública que esteja à vista, junto das outras paredes
  const visivel = (id: string | undefined) => camadas.find((c) => c.id === id && c.visivel);
  let camada = visivel(itens.find(ehParede)?.camada) ?? visivel('caminhos') ?? visivel(chaos[0]?.camada) ?? camadas.find((c) => c.visivel);
  if (!camada) {
    camada = { id: novoId(), nome: 'Paredes', visivel: true };
    camadas = [...camadas, camada];
  }
  const paredes = beiras.map((pontos): ItemMapa => ({ id: novoId(), camada: camada.id, tipo: 'parede', pontos }));
  return { ...m, camadas, itens: [...itens, ...paredes] };
}

const imagemDoItem = (i: ItemMapa) => (i.tipo === 'imagem' || i.tipo === 'simbolo' ? i.imagem : undefined);

export function imagensDoMapa(m: Mapa): string[] {
  const r = m.imagem ? [m.imagem] : [];
  for (const i of m.itens) {
    const c = imagemDoItem(i);
    if (c) r.push(c);
  }
  return r;
}

/** Troca cada caminho de imagem; `null` tira (o fundo fica vazio; a imagem solta sai). */
export function trocarImagensDoMapa(m: Mapa, para: (c: string) => string | null): Mapa {
  let mudou = false;
  let fundo = m.imagem;
  if (fundo) {
    const n = para(fundo);
    if (n !== fundo) {
      mudou = true;
      fundo = n ?? undefined;
    }
  }
  const itens: ItemMapa[] = [];
  for (const i of m.itens) {
    const c = imagemDoItem(i);
    if (!c) {
      itens.push(i);
      continue;
    }
    const n = para(c);
    if (n !== c) mudou = true;
    if (n !== null) itens.push(n === c ? i : ({ ...i, imagem: n } as ItemMapa));
  }
  if (!mudou) return m;
  const r = { ...m, itens };
  if (fundo) r.imagem = fundo;
  else delete r.imagem;
  return r;
}

// ---------- aumentar e diminuir ----------

export interface Redimensao {
  mapa: Mapa;
  /** o que fica inteiro de fora, e sai */
  fora: ItemMapa[];
  /** linhas e regiões que passam da borda (continuam guardadas inteiras) */
  cortados: number;
  /** some terreno pintado */
  perdeTerra: boolean;
  /** a imagem de fundo passa da borda */
  cortaImagem: boolean;
}

/** o trecho de reta toca o retângulo de (0,0) a (L,A)? */
function toca(x0: number, y0: number, x1: number, y1: number, L: number, A: number): boolean {
  let de = 0, ate = 1;
  for (const [p, q] of [[x0 - x1, x0], [x1 - x0, L - x0], [y0 - y1, y0], [y1 - y0, A - y0]]) {
    if (!p) {
      if (q < 0) return false;
      continue;
    }
    const t = q / p;
    if (p < 0) de = Math.max(de, t);
    else ate = Math.min(ate, t);
  }
  return de <= ate;
}

/**
 * O mapa noutro tamanho. `ancora` diz onde fica o que já existe (0 = começo, 0.5 = meio, 1 = fim, na largura e na altura):
 * o mapa cresce ou diminui dos outros lados. Nada estica: o terreno novo é mar, e a imagem de fundo continua do mesmo tamanho.
 */
export function redimensionar(m: Mapa, largura: number, altura: number, ancora: [number, number]): Redimensao {
  // na masmorra o desenho anda de quadrado em quadrado, para não sair da grade
  const celula = m.tipo === 'masmorra' ? QUADRADO : (m.terreno?.celula ?? 1);
  if (m.tipo === 'masmorra') {
    largura = Math.ceil(largura / QUADRADO) * QUADRADO;
    altura = Math.ceil(altura / QUADRADO) * QUADRADO;
  }
  const dx = Math.round(((largura - m.largura) * ancora[0]) / celula) * celula;
  const dy = Math.round(((altura - m.altura) * ancora[1]) / celula) * celula;
  const r: Mapa = { ...m, largura, altura, editadoEm: agoraIso() };
  let perdeTerra = false;
  if (m.terreno) {
    const t = m.terreno;
    const colunas = Math.ceil(largura / celula), linhas = Math.ceil(altura / celula);
    const de = { tipos: deBase64(t.tipos, t.colunas * t.linhas), altura: deBase64(t.altura, t.colunas * t.linhas) };
    const tipos = new Uint8Array(colunas * linhas), alt = new Uint8Array(colunas * linhas);
    const ox = dx / celula, oy = dy / celula;
    for (let y = 0; y < t.linhas; y++) {
      for (let x = 0; x < t.colunas; x++) {
        const i = y * t.colunas + x, a = x + ox, b = y + oy;
        if (a < 0 || b < 0 || a >= colunas || b >= linhas) perdeTerra ||= de.tipos[i] !== 0;
        else {
          tipos[b * colunas + a] = de.tipos[i];
          alt[b * colunas + a] = de.altura[i];
        }
      }
    }
    r.terreno = { ...t, colunas, linhas, tipos: paraBase64(tipos), altura: paraBase64(alt) };
  }
  let cortaImagem = false;
  if (m.imagem) {
    const f = m.fundo ?? { x: 0, y: 0, largura: m.largura, altura: m.altura };
    const fundo = { ...f, x: f.x + dx, y: f.y + dy };
    cortaImagem = fundo.x < -0.5 || fundo.y < -0.5 || fundo.x + fundo.largura > largura + 0.5 || fundo.y + fundo.altura > altura + 0.5;
    if (fundo.x || fundo.y || fundo.largura !== largura || fundo.altura !== altura) r.fundo = fundo;
    else delete r.fundo;
  }
  const n1 = (v: number) => Math.round(v * 10) / 10;
  const dentro = (x: number, y: number) => x >= 0 && y >= 0 && x <= largura && y <= altura;
  const fora: ItemMapa[] = [];
  const itens: ItemMapa[] = [];
  let cortados = 0;
  for (const i of m.itens) {
    if ('pontos' in i && Array.isArray(i.pontos)) {
      const p = i.pontos.map((v, k) => n1(v + (k % 2 ? dy : dx)));
      let algum = false, todos = true;
      for (let k = 0; k < p.length; k += 2) {
        if (dentro(p[k], p[k + 1])) algum = true;
        else todos = false;
        if (!algum && k + 3 < p.length) algum = toca(p[k], p[k + 1], p[k + 2], p[k + 3], largura, altura);
      }
      const novo = { ...i, pontos: p };
      if (!algum) fora.push(i);
      else {
        itens.push(novo);
        if (!todos) cortados++;
      }
    } else if ('x' in i && typeof i.x === 'number') {
      const x = n1(i.x + dx), y = n1(i.y + dy);
      const fica = i.tipo === 'imagem' ? x < largura && y < altura && x + i.largura > 0 && y + i.altura > 0 : dentro(x, y);
      if (fica) itens.push({ ...i, x, y });
      else fora.push(i);
    } else itens.push(i);
  }
  r.itens = itens;
  if (m.nevoa) r.nevoa = moverNevoa(m.nevoa, largura, altura, dx, dy);
  return { mapa: r, fora, cortados, perdeTerra, cortaImagem };
}

// ---------- terreno ----------

export type Pincel = { terreno: number } | { relevo: 1 | -1 };
export interface JeitoDoPincel {
  /** 1 a 3: quanto o Subir/Descer mexe */
  forca?: number;
  /** borda toda recortada, em vez do círculo */
  irregular?: boolean;
}

/** número de 0 a 1 que depende só da célula: a borda irregular é a mesma a cada passada */
const sorte = (x: number, y: number) => {
  const n = Math.imul(Math.imul(x, 374761393) + Math.imul(y, 668265263), 1274126177);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
};

/** Balde: troca o terreno de toda a mancha ligada que começa em (x,y). Devolve o retângulo mexido. */
export function preencher(tipos: Uint8Array, altura: Uint8Array, colunas: number, linhas: number, x: number, y: number, terreno: number): [number, number, number, number] | null {
  x = Math.floor(x);
  y = Math.floor(y);
  if (x < 0 || y < 0 || x >= colunas || y >= linhas) return null;
  const de = tipos[y * colunas + x];
  if (de === terreno) return null;
  let x0 = x, y0 = y, x1 = x, y1 = y;
  const pilha = [y * colunas + x];
  tipos[pilha[0]] = terreno;
  while (pilha.length) {
    const i = pilha.pop()!;
    altura[i] = TERRENOS[terreno].altura;
    const a = i % colunas, b = (i / colunas) | 0;
    x0 = Math.min(x0, a);
    y0 = Math.min(y0, b);
    x1 = Math.max(x1, a);
    y1 = Math.max(y1, b);
    for (const j of [a > 0 ? i - 1 : -1, a < colunas - 1 ? i + 1 : -1, b > 0 ? i - colunas : -1, b < linhas - 1 ? i + colunas : -1]) {
      if (j >= 0 && tipos[j] === de) {
        tipos[j] = terreno;
        pilha.push(j);
      }
    }
  }
  return [x0, y0, x1, y1];
}

/**
 * Pinta um círculo (centro e raio em células). Pintar um terreno leva a altura dele junto; o relevo só sobe ou desce.
 * Devolve o retângulo de células mexidas, ou `null`.
 */
export function pintarTerreno(tipos: Uint8Array, altura: Uint8Array, colunas: number, linhas: number, cx: number, cy: number, raio: number, pincel: Pincel, jeito: JeitoDoPincel = {}): [number, number, number, number] | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const folga = jeito.irregular ? raio * 0.45 : 0;
  for (let y = Math.max(0, Math.floor(cy - raio - folga)); y <= Math.min(linhas - 1, Math.ceil(cy + raio + folga)); y++) {
    for (let x = Math.max(0, Math.floor(cx - raio - folga)); x <= Math.min(colunas - 1, Math.ceil(cx + raio + folga)); x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      // o pincel miúdo pega ao menos a célula de baixo do ponteiro
      if (d > raio + (sorte(x, y) - 0.5) * 2 * folga && !(x === Math.floor(cx) && y === Math.floor(cy))) continue;
      const i = y * colunas + x;
      if ('terreno' in pincel) {
        if (tipos[i] === pincel.terreno) continue;
        tipos[i] = pincel.terreno;
        altura[i] = TERRENOS[pincel.terreno].altura;
      } else {
        // mais forte no meio
        const v = Math.max(0, Math.min(255, altura[i] + pincel.relevo * Math.max(2, Math.round(10 * (jeito.forca ?? 1) * (1 - d / (raio + 0.5))))));
        if (v === altura[i]) continue;
        altura[i] = v;
      }
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  return x0 === Infinity ? null : [x0, y0, x1, y1];
}

// ---------- linhas e medidas ----------

/** Tira pontos que não mudam a forma (Ramer-Douglas-Peucker), para o arquivo não crescer com cada movimento do mouse. */
export function simplificar(p: number[], folga: number): number[] {
  const n = p.length / 2;
  if (n <= 2) return p;
  const fica = new Uint8Array(n);
  fica[0] = fica[n - 1] = 1;
  const pilha: [number, number][] = [[0, n - 1]];
  while (pilha.length) {
    const [a, b] = pilha.pop()!;
    const ax = p[a * 2], ay = p[a * 2 + 1], dx = p[b * 2] - ax, dy = p[b * 2 + 1] - ay;
    const l = Math.hypot(dx, dy);
    let pior = 0, onde = -1;
    for (let i = a + 1; i < b; i++) {
      // num traço que volta ao começo (um cerco), mede-se a distância até o ponto, senão ele some inteiro
      const d = l < folga ? Math.hypot(p[i * 2] - ax, p[i * 2 + 1] - ay) : Math.abs((p[i * 2] - ax) * dy - (p[i * 2 + 1] - ay) * dx) / l;
      if (d > pior) [pior, onde] = [d, i];
    }
    if (pior > folga) {
      fica[onde] = 1;
      pilha.push([a, onde], [onde, b]);
    }
  }
  const r: number[] = [];
  for (let i = 0; i < n; i++) if (fica[i]) r.push(Math.round(p[i * 2] * 10) / 10, Math.round(p[i * 2 + 1] * 10) / 10);
  return r;
}

/** Distância do ponto à linha, em unidades do mapa. */
export function distanciaALinha(p: number[], x: number, y: number): number {
  let melhor = Infinity;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i], ay = p[i + 1], dx = p[i + 2] - ax, dy = p[i + 3] - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    melhor = Math.min(melhor, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return melhor;
}

export function formatarDistancia(pontos: number, escala: NonNullable<Mapa['escala']>): string {
  const v = pontos * escala.porPonto;
  const casas = v >= 100 ? 0 : v >= 10 ? 1 : 2;
  return `${v.toLocaleString('pt-BR', { maximumFractionDigits: casas })} ${escala.unidade}`;
}
