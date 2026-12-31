// Páginas (cenas) da mesa do mestre: cada uma tem mapa de fundo, grade, escala e camadas próprias. TS puro.
// O mestre edita qualquer página; os jogadores ficam na "página dos jogadores" (`jogadoresId`), e só o que é público
// dela vai pela rede (`paginaPublica`; o servidor Rust refaz o mesmo filtro).
import {
  ehRegraDiagonal, ehTipoGrade, ehUnidade, escalaPadrao, type ContextoGrade, type Escala, type TipoGrade,
} from './geometria';
import { GRADE_PX } from './mapa';
import { mimeDeMidiaValido } from './midia';
import { ehToken, imagemDoObjeto, objetosDeCamada, tokenParaRede } from './tokens';
import { ehRecorte, recorteDeJson, recorteParaRede } from './recortes';
import { desenhosDeJson, type Anotacao } from './anotacoes';
import { escalarLuz, luzDeJson, luzPadrao, luzParaRede, type ConfigLuz } from './luz';

export type CamadaId = 'tokens' | 'mestre' | 'mapa' | 'frente' | 'luz';
export interface InfoCamada {
  id: CamadaId;
  nome: string;
  dica: string;
  /** ainda não existe: aparece desabilitada */
  emBreve?: boolean;
  /** nunca é enviada aos jogadores */
  secreta?: boolean;
  /** não tem objetos para esconder/travar: sem olho e sem cadeado (a Luz guarda paredes e configurações, não uma pilha) */
  semOlho?: boolean;
}
/** Ordem do seletor vertical (de cima para baixo), como no Roll20. */
export const CAMADAS: InfoCamada[] = [
  { id: 'tokens', nome: 'Tokens', dica: 'Personagens e criaturas. Os jogadores veem.' },
  { id: 'mestre', nome: 'Mestre', dica: 'Só o mestre vê: notas, armadilhas, criaturas escondidas. Nunca vai aos jogadores.', secreta: true },
  { id: 'mapa', nome: 'Mapa', dica: 'Imagem de fundo e objetos do cenário.' },
  { id: 'frente', nome: 'Frente', dica: 'Objetos e tokens que ficam por cima dos outros (copas, tetos, portas).' },
  { id: 'luz', nome: 'Luz', dica: 'Paredes, portas e janelas; a iluminação dinâmica da página. Só o mestre mexe.', semOlho: true },
];
export const CAMADAS_USAVEIS: CamadaId[] = ['tokens', 'mestre', 'mapa', 'frente'];
/** camadas que podem ficar ativas (a Luz também: ela só tem ferramentas, não guarda objetos nem se trava) */
export const CAMADAS_ATIVAVEIS: CamadaId[] = [...CAMADAS_USAVEIS, 'luz'];
export const ehCamadaAtivavel = (v: unknown): v is CamadaId => CAMADAS_ATIVAVEIS.includes(v as CamadaId);
export const ehCamadaUsavel = (v: unknown): v is CamadaId => CAMADAS_USAVEIS.includes(v as CamadaId);
export const camadaSecreta = (c: CamadaId) => c === 'mestre';

export interface Fundo {
  /** caminho relativo na pasta de dados do app (só no host; não vai pela rede) */
  arquivo: string;
  /** id da imagem na rede (muda a cada envio) */
  id: string;
  mime: string;
  /** tamanho da imagem guardada */
  largura: number;
  altura: number;
  /** posição do canto superior esquerdo e escala (px do mundo por px da imagem) */
  x: number;
  y: number;
  escala: number;
}

/** Objeto de uma camada. Tokens (`tipo: 'token'`, ver tokens.ts); recortes e outros objetos virão depois com outro `tipo`. */
export interface ObjetoMapa {
  id: string;
  x: number;
  y: number;
  [campo: string]: unknown;
}

export interface ConfigGradePagina {
  mostrar: boolean;
  tipo: TipoGrade;
  cor: string;
  /** 0 a 100 */
  opacidade: number;
  dx: number;
  dy: number;
  /** os tokens encaixam na grade ao serem movidos (padrão); falso = posição livre */
  encaixar: boolean;
}

/** `travada`: o mestre travou a camada (nada nela se arrasta nem se edita); só no computador do mestre, nunca vai à rede. */
export type CamadasPagina = Record<'tokens' | 'mestre' | 'mapa' | 'frente', { visivel: boolean; travada?: boolean }>;

/**
 * Música ou som da página (modelo da Fase 8.0.6: a aba Playlist preenche e toca; a lista "Camadas e conteúdo" já mostra).
 * `fonte`: caminho de um arquivo na pasta de dados do app ou o link do YouTube. Só no computador do mestre (não vai à rede).
 */
export interface ItemAudio {
  id: string;
  nome: string;
  tipo: 'arquivo' | 'youtube';
  fonte: string;
  /** 0 a 100 */
  volume: number;
  repetir: boolean;
}
export const MAX_AUDIOS = 200;
export type ObjetosPagina = Record<'tokens' | 'mestre' | 'frente', ObjetoMapa[]>;

export interface Pagina {
  id: string;
  nome: string;
  fundo: Fundo | null;
  /** cor escolhida pelo mestre (vale quando `corFundoManual`) ou a cor padrão */
  corFundo: string;
  /** o mestre escolheu a cor: ela vence a automática */
  corFundoManual: boolean;
  /** cor mais prevalente da imagem de fundo (calculada ao definir/trocar a imagem) */
  corFundoAuto: string | null;
  celulaPx: number;
  colunas: number;
  linhas: number;
  grade: ConfigGradePagina;
  escala: Escala;
  /** `visivel`: se os jogadores veem a camada (a do Mestre nunca) */
  camadas: CamadasPagina;
  objetos: ObjetosPagina;
  /** músicas e sons da página (Fase 8.0.6) */
  audio: ItemAudio[];
  /** paredes, portas, janelas e a chave da iluminação dinâmica (Fase 9) */
  luz: ConfigLuz;
  /** desenhos e textos compartilhados com a mesa ("Para todos"): todos veem, o dono e o mestre mexem; ficam salvos aqui (Y1f) */
  desenhos: Anotacao[];
  /** miniatura (data URL pequena) para o menu de páginas */
  miniatura: string | null;
}

export interface EstadoPaginas {
  paginas: Pagina[];
  /** página aberta para edição pelo mestre */
  atualId: string;
  /** página em que os jogadores estão */
  jogadoresId: string;
  camadaAtiva: CamadaId;
}

export const ID_PAGINA_INICIAL = 'principal';
export const COR_FUNDO_PADRAO = '#14140f';
export const COR_GRADE_PADRAO = '#ffffff';
/** Cor realmente desenhada: a do mestre, senão a prevalente da imagem, senão o padrão. */
export const corFundoEfetiva = (p: Pick<Pagina, "corFundo" | "corFundoManual" | "corFundoAuto">): string => (p.corFundoManual ? p.corFundo : (p.corFundoAuto ?? p.corFundo));
/** Escolha do mestre. */
export const definirCorFundo = (p: Pagina, c: string): Pagina => ({ ...p, corFundo: c, corFundoManual: true });
/** "Voltar ao padrão": volta à cor automática (ou ao padrão se não há imagem). */
export const voltarCorFundoPadrao = (p: Pagina): Pagina => ({ ...p, corFundo: COR_FUNDO_PADRAO, corFundoManual: false });

export const MAX_PAGINAS = 100;
export const MAX_NOME = 60;
export const TAM_CELULA_PADRAO = GRADE_PX;
export const COLUNAS_PADRAO = 40;
export const LINHAS_PADRAO = 30;
export const MAX_MINIATURA = 20_000;

const ehObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, padrao: number, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : padrao);
const cor = (v: unknown, padrao: string) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : padrao);

/** Valores iniciais de uma página nova (Configurações da mesa → Páginas novas). */
export interface PadroesPagina {
  mostrarGrade: boolean;
  encaixar: boolean;
  corFundo: string;
}
export function novaPagina(id: string, nome: string, padroes?: PadroesPagina): Pagina {
  return {
    id,
    nome,
    fundo: null,
    corFundo: padroes?.corFundo ?? COR_FUNDO_PADRAO,
    corFundoManual: !!padroes && padroes.corFundo.toLowerCase() !== COR_FUNDO_PADRAO,
    corFundoAuto: null,
    celulaPx: TAM_CELULA_PADRAO,
    colunas: COLUNAS_PADRAO,
    linhas: LINHAS_PADRAO,
    grade: { mostrar: padroes?.mostrarGrade ?? true, tipo: 'quadrado', cor: COR_GRADE_PADRAO, opacidade: 20, dx: 0, dy: 0, encaixar: padroes?.encaixar ?? true },
    escala: escalaPadrao(),
    camadas: { tokens: { visivel: true }, mestre: { visivel: false }, mapa: { visivel: true }, frente: { visivel: true } },
    objetos: { tokens: [], mestre: [], frente: [] },
    audio: [],
    luz: luzPadrao(),
    desenhos: [],
    miniatura: null,
  };
}

export const estadoInicialPaginas = (padroes?: PadroesPagina): EstadoPaginas => ({
  paginas: [novaPagina(ID_PAGINA_INICIAL, 'Página 1', padroes)],
  atualId: ID_PAGINA_INICIAL,
  jogadoresId: ID_PAGINA_INICIAL,
  camadaAtiva: 'tokens',
});

/** id curto e único o bastante dentro de uma mesa */
export const novoIdPagina = (existentes: readonly string[] = []) => {
  let id = '';
  do id = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  while (existentes.includes(id));
  return id;
};

/** id de imagem para a rede: hexadecimal, 16 caracteres */
export function novoIdImagem(): string {
  const c = globalThis.crypto;
  if (c?.getRandomValues) {
    const b = new Uint8Array(8);
    c.getRandomValues(b);
    return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  return Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
}

// ---------- leitura segura (JSON do disco) ----------
function fundoDeJson(v: unknown): Fundo | null {
  if (!ehObj(v) || typeof v.arquivo !== 'string' || !v.arquivo || typeof v.id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(v.id)) return null;
  const largura = num(v.largura, 0, 0, 100_000);
  const altura = num(v.altura, 0, 0, 100_000);
  if (largura <= 0 || altura <= 0) return null;
  return {
    arquivo: v.arquivo,
    id: v.id,
    mime: mimeDeMidiaValido(v.mime) ? v.mime : 'image/webp',
    largura,
    altura,
    x: num(v.x, 0, -1e7, 1e7),
    y: num(v.y, 0, -1e7, 1e7),
    escala: num(v.escala, 1, 0.01, 100),
  };
}


function audioDeJson(v: unknown): ItemAudio[] {
  if (!Array.isArray(v)) return [];
  const vistos = new Set<string>();
  const saida: ItemAudio[] = [];
  for (const a of v) {
    if (saida.length >= MAX_AUDIOS) break;
    if (!ehObj(a) || typeof a.id !== 'string' || !a.id || a.id.length > 64 || vistos.has(a.id) || typeof a.fonte !== 'string' || !a.fonte || a.fonte.length > 2000) continue;
    vistos.add(a.id);
    saida.push({
      id: a.id,
      nome: (typeof a.nome === 'string' ? a.nome.replace(/[\u0000-\u001f]/g, '').trim() : '').slice(0, MAX_NOME) || 'Áudio',
      tipo: a.tipo === 'youtube' ? 'youtube' : 'arquivo',
      fonte: a.fonte,
      volume: Math.round(num(a.volume, 100, 0, 100)),
      repetir: a.repetir === true,
    });
  }
  return saida;
}

/** Lista de objetos de uma camada: tokens e recortes validados; outros objetos passam como estão. */
const lerObjetos = (v: unknown): ObjetoMapa[] => objetosDeCamada(v).flatMap((o) => (o.tipo === 'recorte' ? (recorteDeJson(o) ? [recorteDeJson(o) as ObjetoMapa] : []) : [o]));

export function paginaDeJson(v: unknown): Pagina | null {
  if (!ehObj(v) || typeof v.id !== 'string' || !v.id || v.id.length > 64) return null;
  const base = novaPagina(v.id, typeof v.nome === 'string' ? v.nome.slice(0, MAX_NOME) : 'Página');
  const g = ehObj(v.grade) ? v.grade : {};
  const e = ehObj(v.escala) ? v.escala : {};
  const c = ehObj(v.camadas) ? v.camadas : {};
  const o = ehObj(v.objetos) ? v.objetos : {};
  const vis = (k: 'tokens' | 'mapa' | 'frente') => (ehObj(c[k]) && typeof c[k].visivel === 'boolean' ? (c[k].visivel as boolean) : base.camadas[k].visivel);
  const trava = (k: 'tokens' | 'mestre' | 'mapa' | 'frente') => (ehObj(c[k]) && c[k].travada === true ? { travada: true } : {});
  return {
    ...base,
    fundo: fundoDeJson(v.fundo),
    corFundo: cor(v.corFundo, base.corFundo),
    // páginas antigas (sem o campo) com cor diferente do padrão contam como escolha do mestre
    corFundoManual: typeof v.corFundoManual === "boolean" ? v.corFundoManual : cor(v.corFundo, base.corFundo) !== COR_FUNDO_PADRAO,
    corFundoAuto: typeof v.corFundoAuto === "string" && /^#[0-9a-f]{6}$/i.test(v.corFundoAuto) ? v.corFundoAuto.toLowerCase() : null,
    celulaPx: num(v.celulaPx, base.celulaPx, 4, 2000),
    colunas: num(v.colunas, base.colunas, 1, 500),
    linhas: num(v.linhas, base.linhas, 1, 500),
    grade: {
      mostrar: typeof g.mostrar === 'boolean' ? g.mostrar : base.grade.mostrar,
      tipo: ehTipoGrade(g.tipo) ? g.tipo : base.grade.tipo,
      cor: cor(g.cor, base.grade.cor),
      opacidade: Math.round(num(g.opacidade, base.grade.opacidade, 0, 100)),
      dx: num(g.dx, 0, -1e6, 1e6),
      dy: num(g.dy, 0, -1e6, 1e6),
      encaixar: typeof g.encaixar === 'boolean' ? g.encaixar : true,
    },
    escala: {
      valor: num(e.valor, base.escala.valor, 0.0001, 1e6),
      unidade: ehUnidade(e.unidade) ? e.unidade : base.escala.unidade,
      diagonal: ehRegraDiagonal(e.diagonal) ? e.diagonal : base.escala.diagonal,
    },
    camadas: { tokens: { visivel: vis('tokens'), ...trava('tokens') }, mestre: { visivel: false, ...trava('mestre') }, mapa: { visivel: vis('mapa'), ...trava('mapa') }, frente: { visivel: vis('frente'), ...trava('frente') } },
    objetos: { tokens: lerObjetos(o.tokens), mestre: lerObjetos(o.mestre), frente: lerObjetos(o.frente) },
    audio: audioDeJson(v.audio),
    luz: luzDeJson(v.luz),
    desenhos: desenhosDeJson(v.desenhos),
    miniatura: typeof v.miniatura === 'string' && v.miniatura.startsWith('data:image/') && v.miniatura.length <= MAX_MINIATURA ? v.miniatura : null,
  };
}

export function estadoDeJson(txt: string | null, padroes?: PadroesPagina): EstadoPaginas {
  if (txt === null) return estadoInicialPaginas(padroes); // mesa sem páginas salvas: a primeira já nasce com os padrões
  try {
    const v = JSON.parse(txt ?? '');
    if (!ehObj(v) || !Array.isArray(v.paginas)) return estadoInicialPaginas();
    const vistos = new Set<string>();
    const paginas: Pagina[] = [];
    for (const x of v.paginas) {
      const p = paginaDeJson(x);
      if (p && !vistos.has(p.id) && paginas.length < MAX_PAGINAS) {
        vistos.add(p.id);
        paginas.push(p);
      }
    }
    if (!paginas.length) return estadoInicialPaginas();
    const existe = (id: unknown) => typeof id === 'string' && vistos.has(id);
    return {
      paginas,
      atualId: existe(v.atualId) ? (v.atualId as string) : paginas[0].id,
      jogadoresId: existe(v.jogadoresId) ? (v.jogadoresId as string) : paginas[0].id,
      camadaAtiva: ehCamadaAtivavel(v.camadaAtiva) ? v.camadaAtiva : 'tokens',
    };
  } catch {
    return estadoInicialPaginas();
  }
}
export const estadoParaJson = (e: EstadoPaginas) => JSON.stringify({ versao: 1, ...e });

// ---------- consultas ----------
export const paginaPorId = (e: EstadoPaginas, id: string) => e.paginas.find((p) => p.id === id) ?? null;
export const paginaAtual = (e: EstadoPaginas): Pagina => paginaPorId(e, e.atualId) ?? e.paginas[0];
export const paginaDosJogadores = (e: EstadoPaginas): Pagina => paginaPorId(e, e.jogadoresId) ?? e.paginas[0];

const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/** Busca por parte do nome, sem diferenciar maiúsculas nem acentos. */
export function buscarPaginas(paginas: readonly Pagina[], termo: string): Pagina[] {
  const t = semAcento(termo.trim());
  return t ? paginas.filter((p) => semAcento(p.nome).includes(t)) : [...paginas];
}

export const contextoDe = (p: Pagina): ContextoGrade => ({ tipo: p.grade.tipo, tam: p.celulaPx, dx: p.grade.dx, dy: p.grade.dy, escala: p.escala });

export const nomeLimpo = (n: string, padrao = 'Página') => n.replace(/[\u0000-\u001f]/g, '').trim().slice(0, MAX_NOME) || padrao;

// ---------- operações (puras) ----------
const trocar = (e: EstadoPaginas, id: string, f: (p: Pagina) => Pagina): EstadoPaginas => ({ ...e, paginas: e.paginas.map((p) => (p.id === id ? f(p) : p)) });

/** Nome "Página N" que ainda não existe. */
export function nomePadrao(paginas: readonly Pagina[]): string {
  let n = paginas.length + 1;
  const nomes = new Set(paginas.map((p) => p.nome));
  while (nomes.has(`Página ${n}`)) n++;
  return `Página ${n}`;
}

/** Cria uma página no fim e a abre para edição (os jogadores continuam onde estão). */
export function criarPagina(e: EstadoPaginas, nome = '', id = novoIdPagina(e.paginas.map((p) => p.id)), padroes?: PadroesPagina): EstadoPaginas {
  if (e.paginas.length >= MAX_PAGINAS) return e;
  const p = novaPagina(id, nomeLimpo(nome, nomePadrao(e.paginas)), padroes);
  return { ...e, paginas: [...e.paginas, p], atualId: id };
}

export function renomearPagina(e: EstadoPaginas, id: string, nome: string): EstadoPaginas {
  return trocar(e, id, (p) => ({ ...p, nome: nomeLimpo(nome, p.nome) }));
}

/** Duplica logo depois da original (cópia profunda; o fundo continua apontando para o mesmo arquivo). */
export function duplicarPagina(e: EstadoPaginas, id: string, novoId = novoIdPagina(e.paginas.map((p) => p.id))): EstadoPaginas {
  const i = e.paginas.findIndex((p) => p.id === id);
  if (i < 0 || e.paginas.length >= MAX_PAGINAS) return e;
  const copia: Pagina = { ...(JSON.parse(JSON.stringify(e.paginas[i])) as Pagina), id: novoId, nome: nomeLimpo(`${e.paginas[i].nome} (cópia)`) };
  const paginas = [...e.paginas.slice(0, i + 1), copia, ...e.paginas.slice(i + 1)];
  return { ...e, paginas, atualId: novoId };
}

/** Apaga a página. A última não pode ser apagada. Se era a dos jogadores, eles vão para a vizinha. */
export function apagarPagina(e: EstadoPaginas, id: string): EstadoPaginas {
  const i = e.paginas.findIndex((p) => p.id === id);
  if (i < 0 || e.paginas.length <= 1) return e;
  const paginas = e.paginas.filter((p) => p.id !== id);
  const vizinha = (paginas[i] ?? paginas[i - 1]).id;
  return { ...e, paginas, atualId: e.atualId === id ? vizinha : e.atualId, jogadoresId: e.jogadoresId === id ? vizinha : e.jogadoresId };
}

/** Move a página para a posição `para` (0 a n-1). */
export function reordenarPagina(e: EstadoPaginas, id: string, para: number): EstadoPaginas {
  const de = e.paginas.findIndex((p) => p.id === id);
  if (de < 0) return e;
  const destino = Math.min(e.paginas.length - 1, Math.max(0, Math.trunc(para)));
  if (de === destino) return e;
  const paginas = [...e.paginas];
  const [p] = paginas.splice(de, 1);
  paginas.splice(destino, 0, p);
  return { ...e, paginas };
}

/** Abre a página para edição sem tirar os jogadores da deles. */
export const abrirPagina = (e: EstadoPaginas, id: string): EstadoPaginas => (paginaPorId(e, id) ? { ...e, atualId: id } : e);
/** Leva os jogadores para a página. */
export const moverJogadores = (e: EstadoPaginas, id: string): EstadoPaginas => (paginaPorId(e, id) ? { ...e, jogadoresId: id } : e);
export const definirCamadaAtiva = (e: EstadoPaginas, c: CamadaId): EstadoPaginas => (ehCamadaAtivavel(c) ? { ...e, camadaAtiva: c } : e);

/** Atualiza uma página (as configurações dela). */
export const mudarPagina = (e: EstadoPaginas, id: string, f: (p: Pagina) => Pagina) => trocar(e, id, f);

/** Mostra ou esconde uma camada para os jogadores. A do Mestre fica sempre escondida. */
export function visibilidadeCamada(p: Pagina, camada: CamadaId, visivel: boolean): Pagina {
  if (!ehCamadaUsavel(camada) || camadaSecreta(camada)) return p;
  return { ...p, camadas: { ...p.camadas, [camada]: { ...p.camadas[camada as keyof CamadasPagina], visivel } } };
}

/** Trava ou destrava uma camada (nada nela se arrasta nem se edita). Vale para as quatro camadas usáveis. */
export function travarCamada(p: Pagina, camada: CamadaId, travada: boolean): Pagina {
  if (!ehCamadaUsavel(camada) || (p.camadas[camada as keyof CamadasPagina].travada === true) === travada) return p;
  const atual = p.camadas[camada as keyof CamadasPagina];
  const nova = travada ? { ...atual, travada: true } : { visivel: atual.visivel };
  return { ...p, camadas: { ...p.camadas, [camada]: nova } };
}
export const camadaTravada = (p: Pick<Pagina, 'camadas'>, camada: CamadaId): boolean => ehCamadaUsavel(camada) && p.camadas[camada as keyof CamadasPagina].travada === true;

/** posição na nova célula; a imagem (recorte) tem tamanho em px e muda junto (o token já é medido em células) */
const escalarObjeto = (o: ObjetoMapa, k: number): ObjetoMapa => (ehRecorte(o) ? ({ ...o, x: o.x * k, y: o.y * k, largura: o.largura * k, altura: o.altura * k } as ObjetoMapa) : { ...o, x: o.x * k, y: o.y * k });

/**
 * Muda o tamanho da célula mantendo o mapa e a grade alinhados: imagem, deslocamento da grade e posições
 * acompanham a proporção (o canvas continua com as mesmas células).
 */
export function redimensionarCelula(p: Pagina, novoTam: number): Pagina {
  if (!Number.isFinite(novoTam) || novoTam < 4 || novoTam > 2000 || novoTam === p.celulaPx) return p;
  const k = novoTam / p.celulaPx;
  return {
    ...p,
    celulaPx: novoTam,
    grade: { ...p.grade, dx: p.grade.dx * k, dy: p.grade.dy * k },
    fundo: p.fundo ? { ...p.fundo, x: p.fundo.x * k, y: p.fundo.y * k, escala: p.fundo.escala * k } : null,
    objetos: {
      tokens: p.objetos.tokens.map((o) => escalarObjeto(o, k)),
      mestre: p.objetos.mestre.map((o) => escalarObjeto(o, k)),
      frente: p.objetos.frente.map((o) => escalarObjeto(o, k)),
    },
    luz: escalarLuz(p.luz, k),
  };
}

/** Arquivos de fundo ainda usados por alguma página (para saber o que apagar do disco). */
export const arquivosEmUso = (paginas: readonly Pagina[]) =>
  new Set(
    paginas.flatMap((p) => [
      ...(p.fundo ? [p.fundo.arquivo] : []),
      ...(['tokens', 'mestre', 'frente'] as const).flatMap((c) => p.objetos[c].flatMap((o) => { const i = imagemDoObjeto(o); return i ? [i.arquivo] : []; })),
    ]),
  );

// ---------- rede ----------
const paraRede = (o: ObjetoMapa): ObjetoMapa => (ehToken(o) ? (tokenParaRede(o) as ObjetoMapa) : ehRecorte(o) ? (recorteParaRede(o) as ObjetoMapa) : o);
/** Peça oculta (ou objeto desconhecido) não vai aos jogadores. */
const publico = (o: ObjetoMapa) => ehToken(o) || (ehRecorte(o) && o.oculto !== true);
/** O que os jogadores podem ver da página: sem a camada do Mestre, sem camadas escondidas e sem caminhos locais. */
export function paginaPublica(p: Pagina) {
  const mostra = (c: 'tokens' | 'frente') => p.camadas[c].visivel;
  return {
    id: p.id,
    nome: p.nome,
    fundo: p.fundo && p.camadas.mapa.visivel ? { id: p.fundo.id, mime: p.fundo.mime, largura: p.fundo.largura, altura: p.fundo.altura, x: p.fundo.x, y: p.fundo.y, escala: p.fundo.escala } : null,
    corFundo: corFundoEfetiva(p),
    celulaPx: p.celulaPx,
    colunas: p.colunas,
    linhas: p.linhas,
    grade: p.grade,
    escala: p.escala,
    camadas: { tokens: { visivel: p.camadas.tokens.visivel }, mapa: { visivel: p.camadas.mapa.visivel }, frente: { visivel: p.camadas.frente.visivel } },
    objetos: { tokens: mostra('tokens') ? p.objetos.tokens.filter(publico).map((o) => (p.camadas.tokens.travada && ehToken(o) ? { ...paraRede(o), travado: true } : paraRede(o))) : [], frente: mostra('frente') ? p.objetos.frente.filter(publico).map(paraRede) : [] },
    luz: luzParaRede(p.luz),
    desenhos: p.desenhos,
  };
}
export type PaginaPublica = ReturnType<typeof paginaPublica>;

/** Lê a página pública recebida da rede (qualquer coisa fora do formato => null). */
export function paginaPublicaDeJson(v: unknown): Pagina | null {
  if (!ehObj(v)) return null;
  const f = ehObj(v.fundo) ? { ...v.fundo, arquivo: 'rede' } : null;
  // as imagens dos tokens também não trazem caminho: o id basta (a imagem chega em partes)
  const o = ehObj(v.objetos) ? v.objetos : {};
  const comImagem = (l: unknown) => (Array.isArray(l) ? l.map((t) => (ehObj(t) && ehObj(t.imagem) ? { ...t, imagem: { ...t.imagem, arquivo: 'rede' } } : t)) : l);
  const p = paginaDeJson({ ...v, fundo: f, objetos: { tokens: comImagem(o.tokens), mestre: [], frente: comImagem(o.frente) } });
  if (!p) return null;
  // o que não é público fica vazio/escondido
  return { ...p, camadas: { ...p.camadas, mestre: { visivel: false } }, objetos: { ...p.objetos, mestre: [] }, miniatura: null };
}

/** Painéis da barra do mapa. */
export type AcaoMapa = 'fundo' | 'alinhar' | 'grade' | 'cor' | 'canvas' | 'escala' | 'pagina';

// ---------- fundo da página ----------
export interface FundoNovo {
  arquivo: string;
  id: string;
  mime: string;
  largura: number;
  altura: number;
  /** imagem densa: aparece menor do que os pontos que tem */
  escala?: number;
}

/** Põe a imagem na página (no canto) e ajusta o canvas para cobrir toda a imagem. */
export function aplicarFundo(p: Pagina, f: FundoNovo, miniatura: string | null, corAuto: string | null = null): Pagina {
  // a página fica do tamanho da imagem (a última célula pode ser parcial): sem faixa sobrando
  const cobre = (px: number) => Math.min(500, Math.max(1, Math.round((px / p.celulaPx) * 10_000) / 10_000));
  return {
    ...p,
    fundo: { ...f, x: 0, y: 0, escala: f.escala ?? 1 },
    corFundoAuto: corAuto,
    colunas: cobre(f.largura * (f.escala ?? 1)),
    linhas: cobre(f.altura * (f.escala ?? 1)),
    miniatura: miniatura && miniatura.length <= MAX_MINIATURA ? miniatura : p.miniatura,
  };
}
export const removerFundoPagina = (p: Pagina): Pagina => ({ ...p, fundo: null, miniatura: null, corFundoAuto: null });
/** Resultado do alinhamento: nova escala e posição da imagem. */
export function posicionarFundo(p: Pagina, r: { x: number; y: number; escala: number }): Pagina {
  return p.fundo ? { ...p, fundo: { ...p.fundo, x: r.x, y: r.y, escala: Math.min(100, Math.max(0.01, r.escala)) } } : p;
}
