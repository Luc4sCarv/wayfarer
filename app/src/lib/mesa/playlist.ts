// Playlist da mesa (Fase 8.0.6): faixas do YouTube por link, guardadas por mesa no computador do mestre, e o estado de
// reprodução que vai à rede (`EstadoAudio`). TS puro: nada aqui toca em áudio nem em rede.
import { ehCaminhoGaleria } from '../arquivos';
import type { EstadoAudio, FaixaAudio } from '../rede/protocolo';
import { ID_VIDEO } from '../rede/protocolo';
import type { ItemAudio } from './paginas';

export const MAX_FAIXAS = 200;
const MAX_NOME = 120;

/** Id do vídeo a partir do que o usuário colou: link (watch, youtu.be, shorts, embed, live, music, m.) ou o próprio id. */
export function extrairVideoYoutube(texto: string): string | null {
  const t = texto.trim();
  if (!t) return null;
  if (ID_VIDEO.test(t)) return t;
  let u: URL;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : `https://${t}`);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const h = u.hostname.toLowerCase().replace(/^(www\.|m\.|music\.)/, '');
  let id: string | null = null;
  if (h === 'youtu.be') id = u.pathname.split('/')[1] ?? null;
  else if (h === 'youtube.com' || h === 'youtube-nocookie.com') {
    const partes = u.pathname.split('/').filter(Boolean);
    if (partes[0] === 'watch') id = u.searchParams.get('v');
    else if (['shorts', 'embed', 'live', 'v'].includes(partes[0] ?? '')) id = partes[1] ?? null;
  }
  return id && ID_VIDEO.test(id) ? id : null;
}

export const linkDoVideo = (video: string) => `https://www.youtube.com/watch?v=${video}`;

export function novaFaixa(id: string, video: string, nome: string): ItemAudio {
  return { id, nome: limparNome(nome) || `YouTube ${video}`, tipo: 'youtube', fonte: video, volume: 100, repetir: false };
}
const limparNome = (n: string) => n.replace(/[\u0000-\u001f]/g, '').trim().slice(0, MAX_NOME);

export function novoIdFaixa(existentes: ItemAudio[]): string {
  const usados = new Set(existentes.map((f) => f.id));
  for (let i = 1; ; i++) if (!usados.has(`a${i}`)) return `a${i}`;
}

/** Só faixas do YouTube com id de vídeo válido entram na playlist (arquivos locais ficam para depois). */
export function faixasDeJson(v: unknown): ItemAudio[] {
  if (!Array.isArray(v)) return [];
  const vistos = new Set<string>();
  const saida: ItemAudio[] = [];
  for (const a of v) {
    if (saida.length >= MAX_FAIXAS) break;
    if (typeof a !== 'object' || a === null) continue;
    const o = a as Record<string, unknown>;
    if (typeof o.id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(o.id) || vistos.has(o.id)) continue;
    if (typeof o.fonte !== 'string' || !ID_VIDEO.test(o.fonte)) continue;
    vistos.add(o.id);
    saida.push({
      id: o.id,
      nome: (typeof o.nome === 'string' ? limparNome(o.nome) : '') || `YouTube ${o.fonte}`,
      tipo: 'youtube',
      fonte: o.fonte,
      volume: 100,
      repetir: o.repetir === true,
    });
  }
  return saida;
}

export const chavePlaylist = (mesaId: string) => `wayfarer-playlist-v1-${mesaId}`;
type Armazem = Pick<Storage, 'getItem' | 'setItem'>;
const padrao = (): Armazem | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};
export function carregarPlaylist(mesaId: string, a: Armazem | null = padrao()): ItemAudio[] {
  try {
    return faixasDeJson(JSON.parse(a?.getItem(chavePlaylist(mesaId)) ?? '[]'));
  } catch {
    return [];
  }
}
export function salvarPlaylist(mesaId: string, faixas: ItemAudio[], a: Armazem | null = padrao()): boolean {
  try {
    a?.setItem(chavePlaylist(mesaId), JSON.stringify(faixas));
    return !!a;
  } catch {
    return false;
  }
}

/** A faixa como vai à rede. */
export const faixaDaRede = (f: ItemAudio): FaixaAudio => ({ id: f.id, nome: f.nome, video: f.fonte });

export function estadoDeTocar(f: ItemAudio, volume: number, pos = 0): EstadoAudio {
  return { faixa: faixaDaRede(f), tocando: true, pos, volume: limitarVolume(volume), repetir: f.repetir };
}
export const limitarVolume = (v: number) => (Number.isFinite(v) ? Math.round(Math.min(100, Math.max(0, v))) : 100);

/** Posição (s) em que o áudio deve estar `agora`, dado o estado recebido em `recebidoEm` (ms). Pausado: a própria posição. */
export function posicaoEsperada(e: EstadoAudio, recebidoEm: number, agora: number): number {
  return e.tocando ? e.pos + Math.max(0, agora - recebidoEm) / 1000 : e.pos;
}

/** Quanto o áudio local pode se afastar do esperado antes de a gente pular para a posição certa. */
export const TOLERANCIA_S = 2.5;
export const precisaCorrigir = (atual: number, esperada: number, tol = TOLERANCIA_S) => Math.abs(atual - esperada) > tol;

/** Volume final do player: geral do mestre x o do jogador (0 a 100 cada). */
export const volumeFinal = (geral: number, local: number) => Math.round((limitarVolume(geral) * limitarVolume(local)) / 100);

/** Id da faixa que vem depois (ou antes) de `id`; `null` se não houver (a lista não dá a volta sozinha). */
export function vizinha(faixas: ItemAudio[], id: string, passo: 1 | -1): ItemAudio | null {
  const i = faixas.findIndex((f) => f.id === id);
  if (i < 0) return null;
  return faixas[i + passo] ?? null;
}

/** Mensagem para o erro do player do YouTube. */
export function textoErroYoutube(codigo: number): string {
  if (codigo === 100) return 'O vídeo não existe ou é privado.';
  if (codigo === 101 || codigo === 150) return 'O dono do vídeo não permite tocar fora do YouTube.';
  if (codigo === 153) return 'O YouTube recusou o player (configuração do player).';
  if (codigo === 2) return 'Link de vídeo inválido.';
  if (codigo === 5) return 'O player do YouTube falhou ao carregar o vídeo.';
  return `Erro do YouTube (${codigo}).`;
}

// ---------- várias playlists por mesa (Fase 8.0.7) ----------
// Cada mesa tem as suas playlists (`wayfarer-playlists-v2-<mesa>`, no computador do mestre, junto do resto da mesa).
// Os ids das faixas são únicos na mesa inteira: assim a faixa que toca (só o id vai à rede) diz de que playlist ela é.
export const MAX_LISTAS = 30;
const MAX_NOME_LISTA = 60;

export interface Lista {
  id: string;
  nome: string;
  faixas: ItemAudio[];
  /** toca as faixas fora de ordem (sem repetir até todas tocarem) */
  aleatorio: boolean;
  /** ao fim, volta ao começo */
  repetirLista: boolean;
  /** capa: caminho de uma imagem da biblioteca (escolhida no seletor de imagem); ausente = sem capa */
  capa?: string;
}
export interface Playlists {
  /** a playlist aberta no menu */
  atual: string;
  listas: Lista[];
}

const limparNomeLista = (n: string) => n.replace(/[\u0000-\u001f]/g, '').trim().slice(0, MAX_NOME_LISTA);
/** Só caminhos da biblioteca (imagens do próprio app); nada de ".." nem de links. */
export const capaValida = (c: unknown): c is string => typeof c === "string" && c.length <= 300 && ehCaminhoGaleria(c);
const novaLista = (id: string, nome: string, faixas: ItemAudio[] = []): Lista => ({ id, nome, faixas, aleatorio: false, repetirLista: false });

export const playlistsVazias = (): Playlists => ({ atual: 'p1', listas: [novaLista('p1', 'Playlist 1')] });

export function playlistsDeJson(v: unknown): Playlists {
  if (typeof v !== 'object' || v === null || !Array.isArray((v as { listas?: unknown }).listas)) return playlistsVazias();
  const o = v as { atual?: unknown; listas: unknown[] };
  const idsLista = new Set<string>();
  const idsFaixa = new Set<string>();
  const listas: Lista[] = [];
  for (const l of o.listas) {
    if (listas.length >= MAX_LISTAS) break;
    if (typeof l !== 'object' || l === null) continue;
    const x = l as Record<string, unknown>;
    if (typeof x.id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(x.id) || idsLista.has(x.id)) continue;
    idsLista.add(x.id);
    const faixas = faixasDeJson(x.faixas).filter((f) => !idsFaixa.has(f.id) && idsFaixa.add(f.id));
    listas.push({
      id: x.id,
      nome: (typeof x.nome === 'string' ? limparNomeLista(x.nome) : '') || `Playlist ${listas.length + 1}`,
      faixas,
      aleatorio: x.aleatorio === true,
      repetirLista: x.repetirLista === true,
      ...(capaValida(x.capa) ? { capa: x.capa } : {}),
    });
  }
  if (!listas.length) return playlistsVazias();
  return { atual: typeof o.atual === 'string' && idsLista.has(o.atual) ? o.atual : listas[0].id, listas };
}

export const chavePlaylists = (mesaId: string) => `wayfarer-playlists-v2-${mesaId}`;
/** Lê as playlists da mesa; a lista única da versão anterior vira a "Playlist 1". */
export function carregarPlaylists(mesaId: string, a: Armazem | null = padrao()): Playlists {
  try {
    const txt = a?.getItem(chavePlaylists(mesaId));
    if (txt) return playlistsDeJson(JSON.parse(txt));
  } catch {
    /* cai na migração */
  }
  const antigas = carregarPlaylist(mesaId, a);
  return antigas.length ? { atual: 'p1', listas: [novaLista('p1', 'Playlist 1', antigas)] } : playlistsVazias();
}
export function salvarPlaylists(mesaId: string, p: Playlists, a: Armazem | null = padrao()): boolean {
  try {
    a?.setItem(chavePlaylists(mesaId), JSON.stringify(p));
    return !!a;
  } catch {
    return false;
  }
}

export const listaAtual = (p: Playlists): Lista => p.listas.find((l) => l.id === p.atual) ?? p.listas[0];
export const todasFaixas = (p: Playlists): ItemAudio[] => p.listas.flatMap((l) => l.faixas);
export const listaDaFaixa = (p: Playlists, faixaId: string): Lista | null => p.listas.find((l) => l.faixas.some((f) => f.id === faixaId)) ?? null;
export const novoIdFaixaGlobal = (p: Playlists) => novoIdFaixa(todasFaixas(p));
const mudarLista = (p: Playlists, id: string, f: (l: Lista) => Lista): Playlists => ({ ...p, listas: p.listas.map((l) => (l.id === id ? f(l) : l)) });

export function criarLista(p: Playlists, nome = ''): { estado: Playlists; id: string } {
  if (p.listas.length >= MAX_LISTAS) return { estado: p, id: p.atual };
  const usados = new Set(p.listas.map((l) => l.id));
  let i = 1;
  while (usados.has(`p${i}`)) i++;
  const id = `p${i}`;
  const nomeFinal = limparNomeLista(nome) || `Playlist ${p.listas.length + 1}`;
  return { estado: { atual: id, listas: [...p.listas, novaLista(id, nomeFinal)] }, id };
}
export function renomearLista(p: Playlists, id: string, nome: string): Playlists {
  const n = limparNomeLista(nome);
  return n ? mudarLista(p, id, (l) => ({ ...l, nome: n })) : p;
}
/** Apaga a playlist (e as faixas dela). Sempre sobra pelo menos uma: apagar a última a esvazia. */
export function apagarLista(p: Playlists, id: string): Playlists {
  if (p.listas.length <= 1) return p.listas[0]?.id === id ? mudarLista(p, id, (l) => ({ ...l, faixas: [] })) : p;
  const listas = p.listas.filter((l) => l.id !== id);
  return { atual: p.atual === id ? listas[0].id : p.atual, listas };
}
export const escolherLista = (p: Playlists, id: string): Playlists => (p.listas.some((l) => l.id === id) ? { ...p, atual: id } : p);
const listaDeId = (p: Playlists, id: string) => p.listas.find((l) => l.id === id);
export const adicionarFaixaNaLista = (p: Playlists, listaId: string, f: ItemAudio): Playlists =>
  (listaDeId(p, listaId)?.faixas.length ?? MAX_FAIXAS) < MAX_FAIXAS ? mudarLista(p, listaId, (l) => ({ ...l, faixas: [...l.faixas, f] })) : p;
export const removerFaixaDaMesa = (p: Playlists, faixaId: string): Playlists => ({ ...p, listas: p.listas.map((l) => ({ ...l, faixas: l.faixas.filter((f) => f.id !== faixaId) })) });
export const alternarRepetirFaixa = (p: Playlists, faixaId: string): Playlists => ({ ...p, listas: p.listas.map((l) => ({ ...l, faixas: l.faixas.map((f) => (f.id === faixaId ? { ...f, repetir: !f.repetir } : f)) })) });
export function reordenarFaixa(p: Playlists, faixaId: string, delta: number): Playlists {
  const l = listaDaFaixa(p, faixaId);
  if (!l) return p;
  const de = l.faixas.findIndex((f) => f.id === faixaId);
  const para = Math.min(l.faixas.length - 1, Math.max(0, de + delta));
  if (para === de) return p;
  const novas = [...l.faixas];
  const [f] = novas.splice(de, 1);
  novas.splice(para, 0, f);
  return mudarLista(p, l.id, (x) => ({ ...x, faixas: novas }));
}
/** Passa a faixa para o fim de outra playlist. */
export function moverFaixaParaLista(p: Playlists, faixaId: string, paraId: string): Playlists {
  const de = listaDaFaixa(p, faixaId);
  const para = listaDeId(p, paraId);
  const f = de?.faixas.find((x) => x.id === faixaId);
  if (!de || !para || !f || de.id === para.id || para.faixas.length >= MAX_FAIXAS) return p;
  return { ...p, listas: p.listas.map((l) => (l.id === de.id ? { ...l, faixas: l.faixas.filter((x) => x.id !== faixaId) } : l.id === para.id ? { ...l, faixas: [...l.faixas, f] } : l)) };
}
/** Define (ou, com caminho vazio, tira) a capa da playlist. Caminho inválido é ignorado. */
export function definirCapaLista(p: Playlists, id: string, capa: string | null): Playlists {
  if (capa && !capaValida(capa)) return p;
  return mudarLista(p, id, ({ capa: _antiga, ...l }) => (capa ? { ...l, capa } : l));
}
/** Capa da playlist a que a faixa pertence (ou `undefined`). */
export const capaDaFaixa = (p: Playlists, faixaId: string): string | undefined => listaDaFaixa(p, faixaId)?.capa;
/** Miniatura do vídeo no YouTube (precisa de internet; quem usa esconde a imagem se falhar). */
export const miniaturaYoutube = (video: string) => `https://i.ytimg.com/vi/${video}/mqdefault.jpg`;
export const definirModoLista = (p: Playlists, id: string, patch: Partial<Pick<Lista, 'aleatorio' | 'repetirLista'>>): Playlists => mudarLista(p, id, (l) => ({ ...l, ...patch }));

/**
 * A próxima (passo 1) ou anterior (-1) faixa da playlist, ou `null` se acabou.
 * Aleatório: sorteia entre as que ainda não tocaram (`tocadas`, que o chamador guarda); quando todas tocaram, recomeça só se repetir a playlist.
 */
export function proximaFaixa(lista: Lista, atualId: string | null, passo: 1 | -1, tocadas: ReadonlySet<string> = new Set(), rng: () => number = Math.random): ItemAudio | null {
  const fs = lista.faixas;
  if (!fs.length) return null;
  const i = atualId ? fs.findIndex((f) => f.id === atualId) : -1;
  if (passo === -1) return i > 0 ? fs[i - 1] : lista.repetirLista ? fs[fs.length - 1] : null;
  if (lista.aleatorio) {
    const foraDaVez = (f: ItemAudio) => f.id !== atualId;
    let candidatas = fs.filter((f) => foraDaVez(f) && !tocadas.has(f.id));
    if (!candidatas.length && lista.repetirLista) candidatas = fs.filter(foraDaVez);
    if (!candidatas.length && lista.repetirLista) candidatas = fs;
    return candidatas.length ? candidatas[Math.min(candidatas.length - 1, Math.floor(rng() * candidatas.length))] : null;
  }
  if (i >= 0 && i + 1 < fs.length) return fs[i + 1];
  if (i < 0) return fs[0];
  return lista.repetirLista ? fs[0] : null;
}
