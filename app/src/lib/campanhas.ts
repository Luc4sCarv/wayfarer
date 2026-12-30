// Lógica pura da página inicial: modelo de campanha, ordenação, destaque e tempo relativo.
import { idsDeLivros } from './livros/preferencias';

export type Papel = 'mestre' | 'jogador';

export interface Campanha {
  id: string;
  nome: string;
  sistema: string;
  papel: Papel;
  /** capa: caminho relativo à pasta de dados (campanhas/<id>.<ext> ou biblioteca/<cat>/<arquivo>) */
  arte?: string;
  /** livros ligados na mesa, além do Básico (só o mestre escolhe; ausente = só o Básico) */
  livros?: string[];
  /** ficha vinculada à mesa (só faz sentido para o papel de jogador) */
  fichaId?: string;
  sessaoAtual: { numero: number; titulo: string };
  /** ISO 8601 */
  ultimoJogo: string;
  /** true enquanto a campanha nunca foi aberta (ultimoJogo é a data de criação) */
  nuncaJogada?: true;
}

export const SISTEMA_PADRAO = 'Tormenta20';

const MIN = 60_000;
const HORA = 60 * MIN;
const DIA = 24 * HORA;

/** Mais recentes primeiro. Empate: ordem alfabética (estável e previsível). */
export function ordenarPorRecente(lista: readonly Campanha[]): Campanha[] {
  return [...lista].sort((a, b) => {
    const d = Date.parse(b.ultimoJogo) - Date.parse(a.ultimoJogo);
    return d !== 0 ? d : a.nome.localeCompare(b.nome);
  });
}

/** Campanha do destaque "Continuar jogando": a mais recentemente jogada. */
export function campanhaDestaque(lista: readonly Campanha[]): Campanha | null {
  return ordenarPorRecente(lista)[0] ?? null;
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** "agora mesmo", "há 5 minutos", "há 1 hora", "há 2 dias", "há 3 semanas", "há 2 meses", "há 1 ano". */
export function tempoRelativo(iso: string, agora: Date = new Date()): string {
  const ms = agora.getTime() - Date.parse(iso);
  if (!Number.isFinite(ms) || ms < MIN) return 'agora mesmo';
  if (ms < HORA) return `há ${plural(Math.floor(ms / MIN), 'minuto', 'minutos')}`;
  if (ms < DIA) return `há ${plural(Math.floor(ms / HORA), 'hora', 'horas')}`;
  const dias = Math.floor(ms / DIA);
  if (dias < 7) return `há ${plural(dias, 'dia', 'dias')}`;
  if (dias < 30) return `há ${plural(Math.floor(dias / 7), 'semana', 'semanas')}`;
  if (dias < 365) return `há ${plural(Math.floor(dias / 30), 'mês', 'meses')}`.replace('1 meses', '1 mês');
  return `há ${plural(Math.floor(dias / 365), 'ano', 'anos')}`;
}

export function textoJogado(iso: string, agora: Date = new Date(), nuncaJogada = false): string {
  const t = tempoRelativo(iso, agora);
  if (nuncaJogada) return t === 'agora mesmo' ? 'Criada agora' : `Criada ${t}`;
  return t === 'agora mesmo' ? 'Jogado agora mesmo' : `Jogado ${t}`;
}

export function textoSessao(c: Campanha): string {
  const n = String(c.sessaoAtual.numero).padStart(2, '0');
  return c.sessaoAtual.titulo ? `Sessão ${n} · ${c.sessaoAtual.titulo}` : `Sessão ${n}`;
}

/** Marca a campanha como jogada agora (ela passa a ser o destaque). */
export function registrarJogo(lista: readonly Campanha[], id: string, agora: Date = new Date()): Campanha[] {
  return lista.map((c) => {
    if (c.id !== id) return c;
    const { nuncaJogada: _n, ...resto } = c;
    return { ...resto, ultimoJogo: agora.toISOString() };
  });
}

export interface DadosCampanha {
  nome: string;
  papel: Papel;
  numeroSessao: number;
  tituloSessao: string;
  /** nome do sistema (padrão: Tormenta20) */
  sistema?: string;
  /** só vale para jogador; undefined/"" = sem ficha */
  fichaId?: string;
  /** criar: id pré-definido (a capa enviada usa o id no nome do arquivo) */
  id?: string;
  /** criar: capa. editar: undefined = mantém; null ou '' = remove */
  arte?: string | null;
  /** editar: undefined = mantém */
  livros?: string[];
}

/** sem livros, a campanha não ganha o campo */
const comLivros = (v: unknown): { livros?: string[] } => {
  const l = idsDeLivros(v);
  return l.length ? { livros: l } : {};
};

export const novoIdCampanha = (agora: Date = new Date()) => `c${agora.getTime().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function criarCampanha(d: DadosCampanha, agora: Date = new Date()): Campanha {
  return {
    id: d.id || novoIdCampanha(agora),
    nome: d.nome.trim() || 'Campanha sem nome',
    sistema: d.sistema || SISTEMA_PADRAO,
    papel: d.papel,
    ...(d.arte ? { arte: d.arte } : {}),
    ...comLivros(d.livros),
    sessaoAtual: { numero: Math.max(1, Math.floor(d.numeroSessao) || 1), titulo: d.tituloSessao.trim() },
    ...(d.papel === 'jogador' && d.fichaId ? { fichaId: d.fichaId } : {}),
    ultimoJogo: agora.toISOString(),
    nuncaJogada: true,
  };
}

export function editarCampanha(lista: readonly Campanha[], id: string, d: DadosCampanha): Campanha[] {
  return lista.map((c) => {
    if (c.id !== id) return c;
    const { fichaId: _antiga, arte: arteAntiga, livros: livrosAntigos, ...resto } = c;
    const arte = d.arte === undefined ? arteAntiga : d.arte || undefined;
    return {
      ...resto,
      ...(arte ? { arte } : {}),
      ...comLivros(d.livros ?? livrosAntigos),
      nome: d.nome.trim() || c.nome,
      papel: d.papel,
      sessaoAtual: { numero: Math.max(1, Math.floor(d.numeroSessao) || 1), titulo: d.tituloSessao.trim() },
      ...(d.papel === 'jogador' && d.fichaId ? { fichaId: d.fichaId } : {}),
    };
  });
}

/** Os livros da mesa (sem o Básico) mudaram por dentro dela. */
export function definirLivrosDaCampanha(lista: readonly Campanha[], id: string, livros: readonly string[]): Campanha[] {
  return lista.map((c) => {
    if (c.id !== id) return c;
    const { livros: _antigos, ...resto } = c;
    return { ...resto, ...comLivros(livros) };
  });
}

/** Vincula (ou desvincula, com undefined) uma ficha à mesa. */
export function vincularFicha(lista: readonly Campanha[], id: string, fichaId: string | undefined): Campanha[] {
  return lista.map((c) => {
    if (c.id !== id) return c;
    const { fichaId: _antiga, ...resto } = c;
    return fichaId ? { ...resto, fichaId } : resto;
  });
}

export function excluirCampanha(lista: readonly Campanha[], id: string): Campanha[] {
  return lista.filter((c) => c.id !== id);
}

/** Valida/normaliza o que veio do armazenamento (ignora entradas inválidas). */
export function campanhasDeJson(txt: string | null): Campanha[] {
  if (!txt) return [];
  try {
    const v = JSON.parse(txt);
    if (!Array.isArray(v)) return [];
    return v
      .filter((c) => c && typeof c.id === 'string' && typeof c.nome === 'string' && Number.isFinite(Date.parse(c.ultimoJogo)))
      .map((c) => ({
        id: c.id,
        nome: c.nome,
        sistema: typeof c.sistema === 'string' ? c.sistema : SISTEMA_PADRAO,
        papel: c.papel === 'jogador' ? 'jogador' : 'mestre',
        ...(typeof c.arte === 'string' && c.arte ? { arte: c.arte } : {}),
        ...comLivros(c.livros),
        ...(typeof c.fichaId === 'string' && c.fichaId ? { fichaId: c.fichaId } : {}),
        sessaoAtual: {
          numero: Number.isFinite(c.sessaoAtual?.numero) ? c.sessaoAtual.numero : 1,
          titulo: typeof c.sessaoAtual?.titulo === 'string' ? c.sessaoAtual.titulo : '',
        },
        ultimoJogo: c.ultimoJogo,
        ...(c.nuncaJogada === true ? { nuncaJogada: true as const } : {}),
      }));
  } catch {
    return [];
  }
}
