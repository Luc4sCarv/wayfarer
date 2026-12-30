// Configurações do app/mesa no estilo Roll20: o que o usuário liga/desliga na aba Configurações da mesa.
// TS puro + um store do Svelte. Tema e cantos NÃO ficam aqui: são os de preferencias.ts (mesma chave da tela
// Configurações do app), para não haver dois estados. Aqui ficam só as demais; as que mudam a aparência do app inteiro
// viram atributos em <html> (data-animacoes, data-sombras, data-rolagem), lidos pelo app.css.
import { doSistema } from './sistemaAtivo';
import { writable, get } from 'svelte/store';
import type { Armazem } from './preferencias';

export type TipoZoom = 'deslizante' | 'percentual';
export type LimiteFps = 0 | 30 | 60;
export type ResolucaoImagem = 'maxima' | 'media' | 'baixa';
export type QuandoSom = 'segundo-plano' | 'sempre';
/** Fase 9: precisão do cálculo da luz dinâmica (contorno da visão e tamanho do mapa de exploração) */
export type QualidadeLuz = 'alta' | 'media' | 'baixa';
/** Y7: qualidade dos mapas e peças animados (GIF, WebM, MP4): quadros por segundo e tamanho do desenho */
export type QualidadeAnimacao = 'alta' | 'media' | 'baixa';

export interface ConfigMesa {
  /** nome com que o usuário aparece no chat desta máquina ('' = o nome do app) */
  nomeExibicao: string;
  ordenarAcoes: boolean;
  zoomVisivel: boolean;
  tipoZoom: TipoZoom;
  rolagemContraste: boolean;
  nomeAoPassar: boolean;
  meusNoTopo: boolean;
  /** 0 = sem limite */
  fps: LimiteFps;
  animacoes: boolean;
  sombras: boolean;
  resolucao: ResolucaoImagem;
  luzQualidade: QualidadeLuz;
  /** mapas e peças animados mexem (desligado: mostram o 1º quadro parado) */
  animarMapas: boolean;
  qualidadeAnimacao: QualidadeAnimacao;
  /** animações de combate: qualidade do desenho e limite de quadros (0 = sem limite) */
  qualidadeCombate: QualidadeAnimacao;
  fpsCombate: LimiteFps;
  /** mestre: os jogadores podem usar o menu FX (vai ao servidor da mesa) */
  fxJogadores: boolean;
  /** combate: o painel lateral abre sozinho a ficha de quem tem a vez */
  fichaNaVez: boolean;
  somMensagem: boolean;
  somQuando: QuandoSom;
  avatares: boolean;
  dataNasMensagens: boolean;
  atalhosAvancados: boolean;
  /** barra superior da mesa baixa, só ícones */
  barraCompacta: boolean;
}

export const CONFIG_PADRAO: Readonly<ConfigMesa> = {
  nomeExibicao: '',
  ordenarAcoes: false,
  zoomVisivel: true,
  tipoZoom: 'deslizante',
  rolagemContraste: false,
  nomeAoPassar: false,
  meusNoTopo: true,
  fps: 60,
  animacoes: true,
  sombras: true,
  resolucao: 'maxima',
  luzQualidade: 'media',
  animarMapas: true,
  qualidadeAnimacao: 'media',
  qualidadeCombate: 'media',
  fpsCombate: 60,
  fxJogadores: true,
  fichaNaVez: true,
  somMensagem: false,
  somQuando: 'segundo-plano',
  avatares: false,
  dataNasMensagens: false,
  atalhosAvancados: true,
  barraCompacta: false,
};

/** Padrões usados ao criar páginas novas (só o mestre usa). */
export interface PadroesMesa {
  mostrarGrade: boolean;
  encaixar: boolean;
  corFundo: string;
}
export const PADROES_MESA: Readonly<PadroesMesa> = { mostrarGrade: true, encaixar: true, corFundo: '#14140f' };

export const CH_CONFIG_MESA = 'wayfarer-config-mesa-v1';
export const CH_PADROES_MESA = doSistema('wayfarer-padroes-mesa-v1');

const padrao = (): Armazem | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};
const ehObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const bool = (v: unknown, p: boolean) => (typeof v === 'boolean' ? v : p);
const dentre = <T>(v: unknown, ok: readonly T[], p: T): T => (ok.includes(v as T) ? (v as T) : p);

/** Valida um objeto qualquer (ex.: lido do disco): campo inválido volta ao padrão. */
export function normalizarConfig(v: unknown): ConfigMesa {
  const o = ehObj(v) ? v : {};
  const P = CONFIG_PADRAO;
  return {
    nomeExibicao: typeof o.nomeExibicao === 'string' ? o.nomeExibicao.trim().slice(0, 40) : P.nomeExibicao,
    ordenarAcoes: bool(o.ordenarAcoes, P.ordenarAcoes),
    zoomVisivel: bool(o.zoomVisivel, P.zoomVisivel),
    tipoZoom: dentre(o.tipoZoom, ['deslizante', 'percentual'] as const, P.tipoZoom),
    rolagemContraste: bool(o.rolagemContraste, P.rolagemContraste),
    nomeAoPassar: bool(o.nomeAoPassar, P.nomeAoPassar),
    meusNoTopo: bool(o.meusNoTopo, P.meusNoTopo),
    fps: dentre(o.fps, [0, 30, 60] as const, P.fps),
    animacoes: bool(o.animacoes, P.animacoes),
    sombras: bool(o.sombras, P.sombras),
    resolucao: dentre(o.resolucao, ['maxima', 'media', 'baixa'] as const, P.resolucao),
    luzQualidade: dentre(o.luzQualidade, ['alta', 'media', 'baixa'] as const, P.luzQualidade),
    animarMapas: bool(o.animarMapas, P.animarMapas),
    qualidadeAnimacao: dentre(o.qualidadeAnimacao, ['alta', 'media', 'baixa'] as const, P.qualidadeAnimacao),
    qualidadeCombate: dentre(o.qualidadeCombate, ['alta', 'media', 'baixa'] as const, P.qualidadeCombate),
    // quem já tinha escolhido um limite de quadros continua com ele
    fpsCombate: dentre(o.fpsCombate, [0, 30, 60] as const, dentre(o.fps, [0, 30, 60] as const, P.fpsCombate)),
    fxJogadores: bool(o.fxJogadores, P.fxJogadores),
    fichaNaVez: bool(o.fichaNaVez, P.fichaNaVez),
    somMensagem: bool(o.somMensagem, P.somMensagem),
    somQuando: dentre(o.somQuando, ['segundo-plano', 'sempre'] as const, P.somQuando),
    avatares: bool(o.avatares, P.avatares),
    dataNasMensagens: bool(o.dataNasMensagens, P.dataNasMensagens),
    atalhosAvancados: bool(o.atalhosAvancados, P.atalhosAvancados),
    barraCompacta: bool(o.barraCompacta, P.barraCompacta),
  };
}

export function normalizarPadroes(v: unknown): PadroesMesa {
  const o = ehObj(v) ? v : {};
  const cor = typeof o.corFundo === 'string' && /^#[0-9a-fA-F]{6}$/.test(o.corFundo) ? o.corFundo.toLowerCase() : PADROES_MESA.corFundo;
  return { mostrarGrade: bool(o.mostrarGrade, PADROES_MESA.mostrarGrade), encaixar: bool(o.encaixar, PADROES_MESA.encaixar), corFundo: cor };
}

function ler(chave: string, a: Armazem | null): unknown {
  try {
    const t = a?.getItem(chave);
    return t ? JSON.parse(t) : null;
  } catch {
    return null;
  }
}
function gravar(chave: string, v: unknown, a: Armazem | null): boolean {
  try {
    a?.setItem(chave, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}
export const carregarConfig = (a: Armazem | null = padrao()): ConfigMesa => normalizarConfig(ler(CH_CONFIG_MESA, a));
export const salvarConfig = (c: ConfigMesa, a: Armazem | null = padrao()): boolean => gravar(CH_CONFIG_MESA, c, a);
export const carregarPadroes = (a: Armazem | null = padrao()): PadroesMesa => normalizarPadroes(ler(CH_PADROES_MESA, a));
export const salvarPadroes = (p: PadroesMesa, a: Armazem | null = padrao()): boolean => gravar(CH_PADROES_MESA, p, a);

type Raiz = Pick<HTMLElement, 'setAttribute' | 'removeAttribute'>;
/** Atributos em <html> que o app.css lê. Ligado (padrão) = atributo ausente. */
export function aplicarConfigNaRaiz(c: ConfigMesa, raiz: Raiz | null = typeof document === 'undefined' ? null : document.documentElement): void {
  if (!raiz) return;
  const marca = (nome: string, valor: string | null) => (valor === null ? raiz.removeAttribute(nome) : raiz.setAttribute(nome, valor));
  marca('data-animacoes', c.animacoes ? null : 'off');
  marca('data-sombras', c.sombras ? null : 'off');
  marca('data-rolagem', c.rolagemContraste ? 'contraste' : null);
}

/** Estado reativo (store) lido por componentes via `$configMesa`; mudar grava e aplica. */
export const configMesa = writable<ConfigMesa>(carregarConfig());
export function mudarConfig(patch: Partial<ConfigMesa>): void {
  const novo = normalizarConfig({ ...get(configMesa), ...patch });
  configMesa.set(novo);
  salvarConfig(novo);
  aplicarConfigNaRaiz(novo);
}
export function restaurarConfig(): void {
  mudarConfig({ ...CONFIG_PADRAO });
}
/** Chamar uma vez ao abrir o app (main.ts): aplica o que está salvo e acompanha mudanças feitas em outra janela. */
export function iniciarConfigMesa(): () => void {
  const c = carregarConfig();
  configMesa.set(c);
  aplicarConfigNaRaiz(c);
  if (typeof window === 'undefined') return () => {};
  const f = (e: StorageEvent) => {
    if (e.key !== null && e.key !== CH_CONFIG_MESA) return;
    const n = carregarConfig();
    configMesa.set(n);
    aplicarConfigNaRaiz(n);
  };
  window.addEventListener('storage', f);
  return () => window.removeEventListener('storage', f);
}

// ---------- regras pequenas que dependem da configuração (puras, testáveis) ----------
export const nomeNaMesa = (c: Pick<ConfigMesa, 'nomeExibicao'>, nomeApp: string): string => c.nomeExibicao.trim() || nomeApp;

/** Tocar o som de nova mensagem? `emFoco` = a janela está em primeiro plano. */
export const deveTocarSom = (c: Pick<ConfigMesa, 'somMensagem' | 'somQuando'>, emFoco: boolean): boolean =>
  c.somMensagem && (c.somQuando === 'sempre' || !emFoco);

/** Intervalo mínimo entre quadros, em ms (0 = sem limite). */
export const intervaloDeQuadro = (fps: LimiteFps): number => (fps > 0 ? 1000 / fps : 0);

/** Maior lado (px) de uma imagem de token / de fundo para cada resolução; null = original. */
export const LIMITE_IMAGEM: Record<ResolucaoImagem, { token: number | null; mapa: number | null }> = {
  maxima: { token: null, mapa: null },
  media: { token: 160, mapa: 2048 },
  baixa: { token: 96, mapa: 1024 },
};
