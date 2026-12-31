// Estado sincronizado da mesa em rede, como função pura: (estado, mensagem do servidor) -> novo estado.
import { MAX_MENSAGENS, type Mensagem } from '../mesa/chat';
import { aplicarMovimentos, idsDeImagens } from '../mesa/tokens';
import type { Pagina } from '../mesa/paginas';
import { alternarPorta } from '../mesa/luz';
import { aplicarOpDesenhos } from '../mesa/anotacoes';
import type { EventoFx } from '../mesa/fx';
import type { LivroRede } from '../livros/rede';
import { iniciativaVazia, textoErro, type CampanhaRede, type DoServidor, type EnvioInfo, type ListaRede, type EstadoAudio, type EstadoIniciativa, type JogadorOnline, type PapelRede, type DestinoMsg } from './protocolo';

export type StatusRede = 'desconectado' | 'conectando' | 'conectado' | 'reconectando' | 'recusado' | 'fechada';

export interface EstadoRede {
  status: StatusRede;
  /** motivo da recusa/queda, em texto para o usuário */
  motivo: string;
  meuId: string;
  papel: PapelRede;
  /** a campanha do mestre (vem no handshake; null se o mestre não informou) */
  campanha: CampanhaRede | null;
  mensagens: Mensagem[];
  jogadores: JogadorOnline[];
  /** fichas completas por jogador (só o mestre recebe) */
  fichas: Record<string, unknown>;
  iniciativa: EstadoIniciativa;
  /** página em que os jogadores estão (o jogador recebe do mestre; o mestre não usa) */
  mapa: Pagina | null;
  /** o que a playlist do mestre toca (`recebidoEm`: Date.now() de quando chegou, para andar a posição) */
  audio: { estado: EstadoAudio; recebidoEm: number } | null;
  /** efeitos visuais contínuos ligados agora (menu FX) e se os jogadores podem lançar */
  fx: EventoFx[];
  fxJogadores: boolean;
  /** a foto do token de cada jogador, em tamanho bom: id do jogador -> data URL */
  fotos: Record<string, string>;
  /** imagens de fundo já recebidas: id -> data URL (só a do fundo atual fica guardada) */
  imagens: Record<string, string>;
  /** imagens que estão chegando em partes (Y14b): id -> quantas partes já vieram, de quantas, quando começou e quando veio a última */
  progresso: Record<string, ProgressoImagem>;
  /** jogador: arquivos que o mestre enviou e o conteúdo dos que já chegaram (id -> URL de blob) */
  envios: EnvioInfo[];
  arquivos: Record<string, string>;
  /** jogador: pode controlar a playlist? e as playlists que vê quando pode */
  playlistPode: boolean;
  playlistListas: ListaRede[];
  /** livros além do Básico que a mesa usa */
  livros: LivroRede[];
  /** último erro devolvido pelo servidor (ex.: "Só o mestre pode fazer isso.") */
  aviso: string;
}

export interface ProgressoImagem {
  recebidas: number;
  total: number;
  desde: number;
  ultimoEm: number;
}

export const estadoInicialRede = (papel: PapelRede = 'jogador'): EstadoRede => ({
  status: 'desconectado',
  motivo: '',
  meuId: '',
  papel,
  campanha: null,
  mensagens: [],
  jogadores: [],
  fichas: {},
  iniciativa: iniciativaVazia(),
  mapa: null,
  audio: null,
  fx: [],
  fxJogadores: true,
  fotos: {},
  imagens: {},
  progresso: {},
  envios: [],
  arquivos: {},
  playlistPode: false,
  playlistListas: [],
  livros: [],
  aviso: '',
});

/**
 * Mensagem privada: "Para o mestre" (só mestre e quem enviou) ou sussurro do mestre a um jogador. O envelope do servidor
 * (quem mandou, para quem) vira `sussurro` nas mensagens de texto, para o chat saber de quem é e contar não lidos.
 */
function marcarPrivada(m: Mensagem, destino: DestinoMsg, deId = '', para = '', jogadores: JogadorOnline[] = []): Mensagem {
  if (destino === 'todos' || m.tipo === 'sistema' || m.tipo === 'acao') return m;
  if (destino === 'jogador') {
    if (m.tipo !== 'texto' || !para) return m;
    const nome = m.sussurro?.paraNome || jogadores.find((j) => j.id === para)?.nome || '';
    return { ...m, sussurro: { deId, paraId: para, paraNome: nome } };
  }
  const comVis = m.visibilidade ? m : { ...m, visibilidade: 'mestre' as const };
  return comVis.tipo === 'texto' && deId ? { ...comVis, sussurro: { deId, paraId: '', paraNome: '' } } : comVis;
}

const limitar = (l: Mensagem[]) => (l.length > MAX_MENSAGENS ? l.slice(l.length - MAX_MENSAGENS) : l);

/** Guarda só as imagens da página atual (fundo e tokens); as outras são pedidas de novo se voltarem. */
export function manterImagem(imagens: Record<string, string>, mapa: Pagina | null): Record<string, string> {
  if (!mapa) return {};
  const saida: Record<string, string> = {};
  for (const id of idsDeImagens(mapa)) if (imagens[id]) saida[id] = imagens[id];
  return saida;
}

/** O que o mestre tirou sai também da memória de quem recebeu. */
function manterArquivos(arquivos: Record<string, string>, envios: EnvioInfo[]): Record<string, string> {
  const saida: Record<string, string> = {};
  for (const { id } of envios) if (arquivos[id]) saida[id] = arquivos[id];
  for (const [id, url] of Object.entries(arquivos)) if (!saida[id] && url.startsWith('blob:')) URL.revokeObjectURL(url);
  return saida;
}

function juntarChat<T extends { id: string }>(antigas: T[], novas: T[]): T[] {
  if (!antigas.length) return novas;
  const ids = new Set(novas.map((x) => x.id));
  return [...antigas.filter((x) => !ids.has(x.id)), ...novas];
}

export function reduzir(e: EstadoRede, m: DoServidor): EstadoRede {
  switch (m.tipo) {
    case 'bemvindo':
      return {
        ...e,
        status: 'conectado',
        motivo: '',
        meuId: m.id,
        papel: m.papel,
        campanha: m.campanha ?? null,
        // ao reconectar, o jogador mantém o chat que já tinha (mesmo se o servidor foi reaberto e o histórico veio vazio)
        mensagens: limitar(juntarChat(e.mensagens, m.estado.chat.map((x) => marcarPrivada(x.mensagem, x.destino, x.deId, x.para, m.estado.presenca)))),
        jogadores: m.estado.presenca,
        fichas: m.estado.fichas ?? {},
        iniciativa: m.estado.iniciativa,
        mapa: m.estado.mapa,
        audio: m.estado.audio ? { estado: m.estado.audio, recebidoEm: Date.now() } : null,
        fx: m.estado.fx ?? [],
        fxJogadores: m.estado.fxJogadores !== false,
        fotos: {}, // chegam logo depois
        imagens: manterImagem(e.imagens, m.estado.mapa),
        envios: m.estado.envios ?? [],
        arquivos: manterArquivos(e.arquivos, m.estado.envios ?? []),
        playlistPode: m.estado.playlistPode === true,
        playlistListas: m.estado.playlistListas ?? [],
        livros: m.estado.livros ?? [],
        aviso: '',
      };
    case 'fotoToken': {
      const { [m.id]: _antiga, ...fotos } = e.fotos;
      return { ...e, fotos: m.dados ? { ...fotos, [m.id]: m.dados } : fotos };
    }
    case 'livros':
      return { ...e, livros: m.lista };
    case 'mensagem': {
      // o cartão de combate muda de estado: substitui o anterior no mesmo lugar
      const i = e.mensagens.findIndex((x) => x.id === m.mensagem.id);
      if (i >= 0) return m.mensagem.tipo === 'acao' ? { ...e, mensagens: e.mensagens.map((x, k) => (k === i ? m.mensagem : x)) } : e;
      return { ...e, mensagens: limitar([...e.mensagens, marcarPrivada(m.mensagem, m.destino, m.deId, m.para, e.jogadores)]) };
    }
    case 'presenca':
      return { ...e, jogadores: m.lista };
    case 'fichaJogador':
      return { ...e, fichas: { ...e.fichas, [m.jogadorId]: m.ficha } };
    case 'iniciativa':
      return { ...e, iniciativa: m.estado };
    case 'mapa':
      return { ...e, mapa: m.pagina, imagens: manterImagem(e.imagens, m.pagina) };
    case 'audio':
      return { ...e, audio: m.estado ? { estado: m.estado, recebidoEm: Date.now() } : null };
    case 'fx':
      return m.fx.continuo ? { ...e, fx: [...e.fx.filter((x) => x.id !== m.fx.id), m.fx] } : e;
    case 'fxParar':
      return { ...e, fx: e.fx.filter((x) => !m.ids.includes(x.id)) };
    case 'envios':
      return { ...e, envios: m.lista, arquivos: manterArquivos(e.arquivos, m.lista) };
    case 'playlistPermissao':
      return { ...e, playlistPode: m.pode, playlistListas: m.pode ? e.playlistListas : [] };
    case 'playlistListas':
      return { ...e, playlistListas: m.listas };
    case 'fxConfig':
      return { ...e, fxJogadores: m.jogadores };
    case 'tokensMovidos':
      return e.mapa && e.mapa.id === m.pagina ? { ...e, mapa: aplicarMovimentos(e.mapa, m.movimentos) } : e;
    case 'portaAlternada':
      return e.mapa && e.mapa.id === m.pagina ? { ...e, mapa: { ...e.mapa, luz: alternarPorta(e.mapa.luz, m.id, m.aberta) } } : e;
    case 'desenhos':
      return e.mapa && e.mapa.id === m.pagina ? { ...e, mapa: { ...e.mapa, desenhos: aplicarOpDesenhos(e.mapa.desenhos, m.op) } } : e;
    case 'mesaFechada':
      return { ...e, status: 'fechada', motivo: textoErro('mesa_fechada') };
    case 'erro':
      // a imagem do mapa que ainda não chegou não é aviso da mesa (aparece na Iniciativa/Combate): o mapa já mostra "Carregando o mapa..."
      if (m.motivo === 'imagem_indisponivel') return e;
      return { ...e, aviso: textoErro(m.motivo) };
    case 'recusado':
    case 'tokenCriado':
    case 'faltaImagem':
    case 'imagemPronta':
    case 'imagemParte':
    case 'envioParte':
    case 'identidade':
    case 'envioCheio':
    case 'playlistComando':
    case 'pontosAlterados':
    case 'homebrewDecisao':
    case 'ataquePedido':
    case 'magiaPedido':
    case 'magiaAceita':
    case 'danoRecebido':
    case 'danoDesfazer':
    case 'danoResposta':
    case 'pingMapa':
    case 'pong':
      return e;
  }
}
