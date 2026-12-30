// Contrato Perfis (Alice + Yura). TS puro, sem Svelte. Armazenamento injetável para testes.
//
// Perfil: um por PC. id estável (gerado uma vez), nome e avatar opcional.
// Campanhas em que jogo: lista no app do jogador; cada entrada guarda onde reconectar e um snapshot
// opcional (só o que o jogador via no fim da sessão; formato do snapshot é da Yura).
import { doSistema } from './sistemaAtivo';

type Armazem = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const padrao = (): Armazem | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

export const CH_PERFIL = 'wayfarer-perfil-v1';
export const CH_JOGO_LISTA = doSistema('wayfarer-jogo-lista-v1');
export const chaveSnapshotJogo = (campanhaId: string) => `wayfarer-jogo-snap-v1:${campanhaId}`;

export interface Perfil {
  /** uuid gerado uma vez; é o que a rede usa para identificar o jogador e dono de token */
  id: string;
  nome: string;
  /** caminho relativo na pasta de dados (mesmo formato de capa/retrato); vazio = iniciais */
  avatar?: string;
}

/** Entrada de "Campanhas em que jogo" (app do jogador). */
export interface CampanhaDoJogador {
  /** id da campanha no lado do mestre (vem no handshake; a Yura define de onde sai) */
  campanhaId: string;
  nome: string;
  /** nome do mestre, se conhecido */
  mestre?: string;
  /** último endereço usado (ip:porta) e código, para "Reconectar" */
  endereco: string;
  codigo?: string;
  /** ficha do jogador usada nessa campanha */
  fichaId?: string;
  /** ISO da última sessão */
  ultimaSessao: string;
  /** true se há snapshot salvo em chaveSnapshotJogo(campanhaId) */
  temSnapshot: boolean;
}

// ---- perfil ----
export function novoId(): string {
  try {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  } catch {
    /* cai no fallback */
  }
  return 'p-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

export function perfilDeJson(txt: string | null | undefined): Perfil | null {
  try {
    const v = JSON.parse(txt ?? 'null');
    if (!v || typeof v.id !== 'string' || !v.id || typeof v.nome !== 'string') return null;
    return { id: v.id, nome: v.nome.trim(), ...(typeof v.avatar === 'string' && v.avatar ? { avatar: v.avatar } : {}) };
  } catch {
    return null;
  }
}

/** Perfil salvo, ou null se ainda não existe (a Alice cria na primeira abertura). */
export function carregarPerfil(a: Armazem | null = padrao()): Perfil | null {
  try {
    return perfilDeJson(a?.getItem(CH_PERFIL));
  } catch {
    return null;
  }
}

export function salvarPerfil(p: Perfil, a: Armazem | null = padrao()): boolean {
  try {
    a?.setItem(CH_PERFIL, JSON.stringify({ ...p, nome: p.nome.trim() }));
    return !!a;
  } catch {
    return false;
  }
}

/**
 * Migração: se já existe perfil, devolve-o; se há "Seu nome" antigo, vira o perfil (sem perguntar);
 * senão null (mostrar tela de criação).
 */
export function obterOuMigrarPerfil(nomeAntigo: string, a: Armazem | null = padrao(), gerarId: () => string = novoId): Perfil | null {
  const atual = carregarPerfil(a);
  if (atual) return atual;
  const nome = nomeAntigo.trim();
  if (!nome) return null;
  const p: Perfil = { id: gerarId(), nome };
  salvarPerfil(p, a);
  return p;
}

/** Garante um perfil (nome pode ser vazio -> usa o texto dado). Não usado se já existe. */
export function criarPerfil(nome: string, avatar?: string, a: Armazem | null = padrao(), gerarId: () => string = novoId): Perfil {
  const p: Perfil = { id: gerarId(), nome: nome.trim(), ...(avatar ? { avatar } : {}) };
  salvarPerfil(p, a);
  return p;
}

export { iniciaisDe } from './iniciais';

// ---- link de convite ----
export interface Convite {
  ip: string;
  porta?: number;
  codigo: string;
  /** sistema de jogo da mesa (a 0.1 ignora) */
  sistema?: string;
}

/** Gera `wayfarer://entrar?ip=...&porta=...&codigo=...&sistema=...` */
export function montarLinkConvite(c: Convite): string {
  const q = new URLSearchParams({ ip: c.ip });
  if (c.porta) q.set('porta', String(c.porta));
  q.set('codigo', c.codigo);
  if (c.sistema) q.set('sistema', c.sistema);
  return `wayfarer://entrar?${q.toString()}`;
}

/** Lê o link (aceita espaços em volta). null se não for um link do Wayfarer válido. */
export function lerLinkConvite(txt: string): Convite | null {
  const t = txt.trim();
  if (!/^wayfarer:\/\/entrar\?/i.test(t)) return null;
  try {
    const q = new URLSearchParams(t.slice(t.indexOf('?') + 1));
    const ip = (q.get('ip') ?? '').trim();
    const codigo = (q.get('codigo') ?? '').trim();
    const p = Number(q.get('porta'));
    if (!ip || !/^\d{6}$/.test(codigo)) return null;
    const sistema = q.get('sistema') ?? '';
    return { ip, codigo, ...(Number.isInteger(p) && p >= 1024 && p <= 65535 ? { porta: p } : {}), ...(/^[a-z0-9-]{1,40}$/.test(sistema) ? { sistema } : {}) };
  } catch {
    return null;
  }
}

// ---- campanhas em que jogo ----
export function listaJogoDeJson(txt: string | null | undefined): CampanhaDoJogador[] {
  try {
    const v = JSON.parse(txt ?? '[]');
    if (!Array.isArray(v)) return [];
    return v
      .filter((x) => x && typeof x.campanhaId === 'string' && x.campanhaId && typeof x.nome === 'string' && typeof x.endereco === 'string')
      .map((x) => ({
        campanhaId: x.campanhaId,
        nome: x.nome,
        endereco: x.endereco,
        ultimaSessao: typeof x.ultimaSessao === 'string' ? x.ultimaSessao : '',
        temSnapshot: x.temSnapshot === true,
        ...(typeof x.mestre === 'string' && x.mestre ? { mestre: x.mestre } : {}),
        ...(typeof x.codigo === 'string' && x.codigo ? { codigo: x.codigo } : {}),
        ...(typeof x.fichaId === 'string' && x.fichaId ? { fichaId: x.fichaId } : {}),
      }));
  } catch {
    return [];
  }
}

export function carregarCampanhasJogo(a: Armazem | null = padrao()): CampanhaDoJogador[] {
  try {
    return listaJogoDeJson(a?.getItem(CH_JOGO_LISTA));
  } catch {
    return [];
  }
}

/** Insere ou atualiza (por campanhaId) e salva; mais recente primeiro. */
export function registrarCampanhaJogo(c: CampanhaDoJogador, a: Armazem | null = padrao()): CampanhaDoJogador[] {
  const l = [c, ...carregarCampanhasJogo(a).filter((x) => x.campanhaId !== c.campanhaId)];
  try {
    a?.setItem(CH_JOGO_LISTA, JSON.stringify(l));
  } catch {
    /* ignora */
  }
  return l;
}

/** Snapshot (formato opaco para este módulo; a Yura define). Salva e marca temSnapshot na lista. */
export function salvarSnapshotJogo(campanhaId: string, snapshot: unknown, a: Armazem | null = padrao()): boolean {
  try {
    if (!a) return false;
    a.setItem(chaveSnapshotJogo(campanhaId), JSON.stringify(snapshot));
    const l = carregarCampanhasJogo(a).map((x) => (x.campanhaId === campanhaId ? { ...x, temSnapshot: true } : x));
    a.setItem(CH_JOGO_LISTA, JSON.stringify(l));
    return true;
  } catch {
    return false;
  }
}

export function carregarSnapshotJogo(campanhaId: string, a: Armazem | null = padrao()): unknown | null {
  try {
    const t = a?.getItem(chaveSnapshotJogo(campanhaId));
    return t ? JSON.parse(t) : null;
  } catch {
    return null;
  }
}

/** "Sair da campanha": apaga snapshot e a entrada. */
export function sairDaCampanhaJogo(campanhaId: string, a: Armazem | null = padrao()): CampanhaDoJogador[] {
  const l = carregarCampanhasJogo(a).filter((x) => x.campanhaId !== campanhaId);
  try {
    a?.removeItem(chaveSnapshotJogo(campanhaId));
    a?.setItem(CH_JOGO_LISTA, JSON.stringify(l));
  } catch {
    /* ignora */
  }
  return l;
}
