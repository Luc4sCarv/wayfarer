// Protocolo da mesa em rede (JSON por WebSocket). TS puro: tipos, validação do que chega e endereço digitado pelo usuário.
// O servidor (Rust, src-tauri/src/mesa.rs) é a referência: a versão e os nomes dos campos precisam bater.
import { livrosDaRede, type LivroRede } from '../livros/rede';
import { decisoesValidas, type Decisoes } from '../homebrew/aprovacao';
import { SISTEMAS } from '../sistemas';
import { identidadesDeJson } from './identidades';
import type { Mensagem } from '../mesa/chat';
import { cartaoDeJson } from '../mesa/cartaoAcao';
import { ataqueDeclaradoDeJson, type AtaqueDeclarado } from '../mesa/combateAtaque';
import type { PropostaDano, RespostaDano } from '../mesa/combateMestre';
import { pedidoMagiaDeJson, type PedidoMagia } from '../mesa/combateMagia';
import { efeitoMagiaDeJson } from '../regras/magiaFicha';
import { paginaPublicaDeJson, type Pagina, type PaginaPublica } from '../mesa/paginas';
import { ehCategoria, type Movimento } from '../mesa/tokens';
import { desenhosDeJson, type OpDesenho } from '../mesa/anotacoes';
import { MAX_HISTORIA_RESUMO, ehMoldura } from '../regras/molduras';
import { eventoFxValido, type EventoFx, type LancamentoFx } from '../mesa/fx';

/**
 * 2: páginas do mapa (`mapa`) e imagens de fundo em partes (`imagemParte`, `pedirImagem`, `faltaImagem`, `imagemPronta`).
 * 3: tokens no mapa (o servidor valida dono e camada: `moverTokens` -> `tokensMovidos`), imagens de token (mesmas partes),
 *    ping (`pingMapa`) e o token da iniciativa (`token` nas entradas).
 * 4: posição livre: `livre` no token e `encaixar` na grade da página; x e y dos tokens (e de `moverTokens`) podem ser fracionários.
 * 5: playlist sincronizada (`audio`): o mestre manda a faixa do YouTube que toca, tocar/pausar, posição e volume; o servidor valida e repassa.
 * 6: perfis: `clienteId` é o id do perfil (estável) e é o dono do token (não mais o nome); `entrar` leva `avatar` e, do mestre, `campanha`;
 *    `bemvindo` devolve `campanha {id, nome, mestre}`; a presença traz o `avatar`.
 * 7: `colocarToken`: o jogador arrasta o card do próprio personagem para o mapa; o servidor cria (ou move) o token dele e avisa o mestre (`tokenCriado`).
 * 8: recortes (peças do "Separar camada") na página.
 * 9: luz dinâmica: `luz` na página (paredes, portas, janelas, névoa), `alcanceVisao` no token, `alternarPorta` -> `portaAlternada`; o servidor
 *    barra `moverTokens` através de paredes e portas fechadas (erro `bloqueado`).
 * 10: sussurro do mestre a um jogador: `destino: 'jogador'` + `para` (id do jogador); o servidor entrega só a ele e ao mestre
 *     (erros `jogador_ausente` e, se um jogador tentar, `sem_permissao`). O envelope traz `para`.
 * 11: desenhos compartilhados ("Para todos"): `desenhos` na página (lista de anotações com `dono`) e a mensagem `desenhos` nos dois sentidos
 *     (`acao`: novo | mudar | apagar). O servidor guarda na página dos jogadores, limita tamanho/quantidade e só deixa o dono ou o mestre mudar/apagar
 *     (erros `desenho_invalido`, `desenho_alheio`, `desenho_limite`). O servidor devolve o evento a todos, com `deId`.
 * 12: pedido de iniciativa: `pedir` (mestre) zera as entradas dos jogadores e liga `pedindo` no estado; cada entrada traz `bonus` (bônus de
 *     Iniciativa; desempate do Livro Básico: no empate de valor, o maior bônus age primeiro); `definir`/`adicionar` aceitam `bonus`.
 * 13: névoa manual: `luz.nevoa` na página (`cobertaTudo` + `tracos` pincel/retângulo/polígono, cobrir/revelar), com limites no servidor; vale com a luz
 *     dinâmica ligada ou não. Nenhuma ação nova.
 * 14: mapas e peças animados: o `mime` do fundo/imagem do token/recorte e das partes de imagem pode ser `video/webm` ou `video/mp4` (além de
 *     `image/*`, GIF incluído). Limite de tamanho por arquivo: cerca de 19 MiB nesta versão; desde a Y14b o servidor aceita até 70 MiB de base64 (50 MB de arquivo, ver `MAX_BYTES_ANIMADO_MAPA` em `midia.ts`), sem mudar mensagens. Nenhuma ação nova.
 * 15: aprovação de homebrew: o mestre manda `homebrewDecisao` (`decisoes`: "hb-id@atualizadoEm" -> aprovado | recusado) a um jogador (`jogadorId`);
 *     o servidor só confere que é o mestre e que as chaves/valores são válidos, e repassa só àquele jogador (erros `sem_permissao`, `jogador_offline`, `valor_invalido`).
 *     A ficha do jogador (`ficha.homebrew`) já viaja inteira ao mestre, com `status` pendente/aprovado/recusado por entrada.
 * 17: combate nas telas. O ataque leva `projetil`; o cartão leva `cena` (tokens), `animar` e `oculto`; no oculto o servidor apaga
 *     nome, arma, rolagem e tipos antes de mandar aos jogadores (e na proposta de dano).
 * 16: combate. Jogador -> `ataque` (o servidor confere dono do atacante e alvo visível) -> mestre recebe `ataquePedido`;
 *     mestre -> `danoJogador`/`danoDesfazer` -> jogador recebe `danoRecebido`/`danoDesfazer`; jogador -> `danoResposta` -> mestre;
 *     mestre -> `cartao` (mensagem de chat `acao`, atualizada pelo id; o servidor tira `segredo` para os jogadores, salvo
 *     Defesa/PV quando `mostrarAlvo`). `iniciativa proximo`: o jogador passa só a própria vez, e `id`/`valor` (entrada e rodada
 *     atuais) evitam pular um turno com clique duplo (erros `fora_da_vez`, `alvo_invalido`, `ataque_invalido`, `mestre_offline`).
 * 18: menu FX (só visual). `fx` (efeito de uma lista fixa, pontos em px da página e ajustes limitados) vai a quem está na página;
 *     `fxParar` (quem lançou ou o mestre; sem `id`, só o mestre) e `fxConfig` (mestre: jogadores podem usar, ligado por padrão).
 *     O `bemvindo` traz os contínuos ativos (`fx`) e `fxJogadores` (erros `fx_invalido`, `fx_rapido`, `fx_limite`, `fx_proibido`).
 * 19: consertos do combate. `alterarPontos`/`pontosAlterados` levam `livroARisca` (a opção da ficha, que o mestre também muda);
 *     o token leva `caido` (0 PV ou menos), que só o mestre define.
 * 20: o jogador só rola iniciativa quando pedido (ou chegando atrasado), uma vez, e não sai sozinho da ordem (erros `sem_pedido`,
 *     `ja_rolou`); `vezOculta` quando quem tem a vez está fora da vista dos jogadores; `iniciativa restaurar` (mestre, mesa sem
 *     iniciativa) devolve ao servidor o combate salvo; o token leva `travado` e o servidor recusa movê-lo (`token_travado`).
 * 21: o resumo público leva `historiaResumo` e `moldura` (o servidor filtra o resumo; a história completa não sai da ficha,
 *     que só o mestre recebe) e o token leva `moldura`.
 * 22: arquivos que o mestre envia a jogadores escolhidos (`envioParte`/`envioApagar` -> `envios`; `pedirEnvio` -> `envioParte`) e controle da
 *     playlist por jogador (`playlistLiberar`/`playlistPublicar` do mestre; `playlistPermissao`, `playlistListas`; `playlistComando` do
 *     jogador liberado, repassado ao mestre). `entrar` leva o `segredo` do perfil (jogador) ou as `identidades` guardadas (mestre); o servidor
 *     manda `identidade` ao mestre a cada ligação nova, recebe `esquecerIdentidade` e recusa o envio que não cabe (`envioCheio`).
 * 23: magias na mesa. Jogador -> `magia` (só o pedido: magia, aprimoramentos, alvos e ponto da área; o servidor confere que a
 *     magia é do livro e automática, que os aprimoramentos existem, que os alvos são visíveis, a forma do pedido e o PM mínimo) ->
 *     mestre recebe `magiaPedido` e quem pediu recebe `magiaAceita` (recusado, o `erro` leva `magia` com o id). O que volta usa as mensagens do ataque: `danoJogador` leva `magia` (no lugar de `ataque`),
 *     `danoResposta` leva `condicoes` e o `cartao` leva `magia` (alvos; o servidor tira os ocultos e o `segredo` de cada um).
 * 24: magias resolvidas à mão e das ameaças; encerrar leva `encerra` (a condição sai da lista de quem a sustenta; a 23 ignoraria).
 * 25: `destino: 'secreto'` (só quem enviou recebe; o servidor também trata assim toda mensagem com `visibilidade: 'secreto'`) e
 *     `rolagem.extra` no ataque (o dano extra, separado na revisão de quem levou).
 * 27: componentes e itens na magia. `magia` leva `esoterico` (chave da peça), `catalisador` e `item` (poção, pergaminho,
 *     acessório, alquímico; erro `item_indisponivel`), e o efeito que volta leva `gasta`, `recupera`, `naoMagica` e `testes`.
 * 30: imagens no mapa. O objeto `recorte` leva `rot` (graus), `opacidade` (0,1 a 1) e `espelho`, só quando fogem do padrão,
 *     e não leva mais o nome (é o do arquivo, que o jogador não vê).
 */
export const VERSAO_PROTOCOLO = 30;
export const PORTA_PADRAO = 47820;

export type PapelRede = 'mestre' | 'jogador';
export type DestinoMsg = 'todos' | 'mestre' | 'jogador' | 'secreto';

/** O que todos veem de cada personagem (a ficha inteira só vai ao mestre). */
export interface ResumoFicha {
  personagem: string;
  classe: string;
  nivel: number;
  pv: number;
  pvMax: number;
  pvTemp: number;
  pm: number;
  pmMax: number;
  pmTemp: number;
  defesa: number;
  condicoes: string[];
  /** resumo da história que o dono escreveu para os outros lerem */
  historiaResumo?: string;
  /** moldura do token escolhida pelo jogador (`lib/regras/molduras.ts`) */
  moldura?: string;
}

export interface JogadorOnline {
  id: string;
  nome: string;
  papel: PapelRede;
  resumo: ResumoFicha | null;
  /** miniatura (data URL) */
  retrato: string | null;
  /** miniatura do avatar do perfil (data URL), se tiver */
  avatar?: string | null;
}

/** A campanha do mestre como o jogador a conhece (vem no `bemvindo`). */
export interface CampanhaRede {
  id: string;
  nome: string;
  mestre: string;
}

export interface EntradaIniciativa {
  id: string;
  nome: string;
  valor: number;
  /** bônus de Iniciativa (desempate) */
  bonus: number;
  npc: boolean;
  dono: string | null;
  /** id do token do mapa que age nesta entrada (para destacar quem tem a vez) */
  token: string | null;
}
export interface EstadoIniciativa {
  ativa: boolean;
  turno: number;
  rodada: number;
  /** o mestre pediu que os jogadores rolem a iniciativa */
  pedindo: boolean;
  entradas: EntradaIniciativa[];
  /** jogador: quem tem a vez está fora da vista dele (turno = -1; a tela diz "Vez do mestre") */
  vezOculta?: boolean;
}
export const iniciativaVazia = (): EstadoIniciativa => ({ ativa: false, turno: 0, rodada: 0, pedindo: false, entradas: [] });

/** Alteração do mestre nos pontos de um jogador (valores absolutos). */
export interface PatchPontos {
  pv?: number;
  pvTemp?: number;
  pm?: number;
  pmTemp?: number;
  condicoes?: string[];
  /** "Seguir o livro à risca" da ficha do jogador */
  livroARisca?: boolean;
}

/** Ping no mapa: um círculo pulsante que todos veem. `puxar` (só do mestre) leva a visão dos jogadores até o ponto. */
export interface PingRede {
  pagina: string;
  x: number;
  y: number;
  puxar: boolean;
  de: string;
  deId: string;
  papel: PapelRede;
}

/** Faixa do YouTube da playlist (o que vai à rede: só o necessário para tocar). */
export interface FaixaAudio {
  id: string;
  nome: string;
  /** id do vídeo do YouTube (11 caracteres) */
  video: string;
}
/** O que a playlist do mestre está tocando. `pos` (segundos) vale no instante em que a mensagem chega; se `tocando`, anda sozinha. */
export interface EstadoAudio {
  faixa: FaixaAudio;
  tocando: boolean;
  pos: number;
  /** volume geral do mestre, 0 a 100 */
  volume: number;
  repetir: boolean;
}
export const ID_VIDEO = /^[A-Za-z0-9_-]{11}$/;

export type AcaoIniciativa = 'definir' | 'adicionar' | 'remover' | 'editar' | 'ordenar' | 'iniciar' | 'proximo' | 'encerrar' | 'pedir' | 'restaurar';

/** Um arquivo que o mestre mandou a este jogador (o conteúdo vem à parte, por `pedirEnvio`). */
export interface EnvioInfo { id: string; nome: string; mime: string }
export const MIMES_ENVIO = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf'] as const;
/** limite do servidor: 28 MiB em base64, cerca de 20 MB de arquivo */
export const MAX_BYTES_ENVIO = 20 * 1024 * 1024;
/** limites do servidor para tudo o que está enviado (partilha.rs): soma em base64 e número de arquivos */
export const MAX_ENVIOS_TOTAL_B64 = 96 * 1024 * 1024;
export const MAX_ENVIOS = 60;

/** A playlist como um jogador liberado a vê (sem capas, que são arquivos do computador do mestre). */
export interface ListaRede { id: string; nome: string; faixas: FaixaAudio[] }
export type ComandoPlaylist =
  | { acao: 'pausar' | 'retomar' | 'parar' | 'proxima' | 'anterior' }
  | { acao: 'tocar'; faixa: string }
  | { acao: 'tocarLista'; lista: string }
  | { acao: 'criarLista'; nome: string }
  | { acao: 'adicionar'; lista: string; video: string };

/** O que o mestre precisa saber de um token que o servidor criou para um jogador (o resto ele monta da ficha/resumo). */
export interface TokenCriado { id: string; dono: string; x: number; y: number; celulas: number; categoria?: string }

/** A operação nos desenhos compartilhados como vai pelo fio. */
export type OpDesenhoRede = { acao: 'novo' | 'mudar'; desenhos: unknown[] } | { acao: 'apagar'; ids: string[] };
export const opParaRede = (op: OpDesenho): OpDesenhoRede => (op.tipo === 'apagar' ? { acao: 'apagar', ids: op.ids } : { acao: op.tipo, desenhos: op.desenhos });

/** O ataque do jogador. Quem ataca é o próprio remetente; `atacanteToken`, se vier, tem de ser dele. */
export interface EnvioAtaque {
  id: string;
  pagina: string;
  /** token alvo (visível ao jogador) */
  alvo: string;
  atacanteToken?: string;
  ataque: AtaqueDeclarado;
}
/** A magia do jogador: o pedido, sem número nenhum de regra (quem faz a conta é o app do mestre). */
export type EnvioMagia = Omit<PedidoMagia, 'jogadorId' | 'nome'>;
/** O que o mestre recebe: o envio + quem mandou (preenchido pelo servidor). */
export interface AtaqueRecebido extends EnvioAtaque {
  jogadorId: string;
  nome: string;
}

// ---------- cliente -> servidor ----------
export type ParaServidor =
  | { tipo: 'entrar'; v: number; sistema?: string; nome: string; codigo: string; papel: PapelRede; clienteId: string; chave?: string; resumo?: ResumoFicha; retrato?: string; ficha?: unknown; avatar?: string; campanha?: { id: string; nome: string }; segredo?: string; identidades?: Record<string, string>; livros?: LivroRede[] }
  | { tipo: 'livros'; livros: LivroRede[] }
  | { tipo: 'mensagem'; mensagem: Mensagem; destino: DestinoMsg; para?: string }
  | { tipo: 'ficha'; ficha: unknown; resumo: ResumoFicha; retrato?: string }
  | { tipo: 'fotoToken'; dados: string | null }
  | ({ tipo: 'alterarPontos'; jogadorId: string } & PatchPontos)
  | { tipo: 'homebrewDecisao'; jogadorId: string; decisoes: Decisoes }
  | { tipo: 'iniciativa'; acao: AcaoIniciativa; valor?: number; nome?: string; id?: string; token?: string; bonus?: number; estado?: EstadoIniciativa }
  | ({ tipo: 'ataque' } & EnvioAtaque)
  | ({ tipo: 'magia' } & EnvioMagia)
  | { tipo: 'danoJogador'; jogadorId: string; dano: PropostaDano }
  | { tipo: 'danoDesfazer'; jogadorId: string; id: string }
  | ({ tipo: 'danoResposta' } & RespostaDano)
  | { tipo: 'cartao'; mensagem: Mensagem; mostrarAlvo: boolean }
  | { tipo: 'mapa'; pagina: PaginaPublica | null }
  | { tipo: 'moverTokens'; pagina: string; movimentos: Movimento[] }
  | { tipo: 'colocarToken'; pagina: string; x: number; y: number; celulas?: number; categoria?: string }
  | { tipo: 'alternarPorta'; pagina: string; id: string }
  | { tipo: 'pingMapa'; pagina: string; x: number; y: number; puxar?: boolean }
  | { tipo: 'audio'; estado: EstadoAudio | null }
  | { tipo: 'envioParte'; id: string; nome: string; mime: string; para: string[]; n: number; total: number; dados: string }
  | { tipo: 'envioApagar'; id: string }
  | { tipo: 'esquecerIdentidade'; id: string }
  | { tipo: 'pedirEnvio'; id: string }
  | { tipo: 'playlistLiberar'; ids: string[] }
  | { tipo: 'playlistPublicar'; listas: ListaRede[] }
  | { tipo: 'playlistComando'; comando: ComandoPlaylist }
  | ({ tipo: 'fx' } & LancamentoFx)
  | { tipo: 'fxParar'; id?: string }
  | { tipo: 'fxConfig'; jogadores: boolean }
  | ({ tipo: 'desenhos'; pagina: string } & OpDesenhoRede)
  | { tipo: 'imagemParte'; id: string; mime: string; n: number; total: number; dados: string }
  | { tipo: 'pedirImagem'; id: string }
  | { tipo: 'ping' };

// ---------- servidor -> cliente ----------
export interface EstadoInicial {
  chat: EnvelopeMensagem[];
  presenca: JogadorOnline[];
  iniciativa: EstadoIniciativa;
  fichas?: Record<string, unknown>;
  /** página em que os jogadores estão (só o público dela); null = nenhuma */
  mapa: Pagina | null;
  /** o que a playlist toca agora (só jogadores recebem) */
  audio?: EstadoAudio | null;
  /** efeitos visuais contínuos ligados e se os jogadores podem lançar */
  fx?: EventoFx[];
  fxJogadores?: boolean;
  /** jogador: os arquivos que recebeu do mestre e o que pode na playlist */
  envios?: EnvioInfo[];
  playlistPode?: boolean;
  /** mestre: id do jogador -> resumo do segredo dele nesta mesa */
  identidades?: Record<string, string>;
  playlistListas?: ListaRede[];
  /** livros além do Básico que a mesa usa (ausente = nenhum) */
  livros?: LivroRede[];
}
export interface EnvelopeMensagem {
  mensagem: Mensagem;
  destino: DestinoMsg;
  deId: string;
  /** id do jogador que recebe (só em `destino: 'jogador'`) */
  para?: string;
}
export type DoServidor =
  | { tipo: 'fotoToken'; id: string; dados: string | null }
  | { tipo: 'bemvindo'; v: number; recursos?: string[]; id: string; papel: PapelRede; campanha?: CampanhaRede | null; estado: EstadoInicial }
  | { tipo: 'recusado'; motivo: string; sistema?: string }
  | { tipo: 'livros'; lista: LivroRede[] }
  | ({ tipo: 'mensagem' } & EnvelopeMensagem)
  | { tipo: 'presenca'; lista: JogadorOnline[] }
  | { tipo: 'fichaJogador'; jogadorId: string; ficha: unknown }
  | ({ tipo: 'pontosAlterados' } & PatchPontos)
  | { tipo: 'homebrewDecisao'; decisoes: Decisoes }
  | ({ tipo: 'ataquePedido' } & AtaqueRecebido)
  | ({ tipo: 'magiaPedido' } & PedidoMagia)
  | { tipo: 'danoRecebido'; dano: PropostaDano }
  | { tipo: 'danoDesfazer'; id: string }
  | ({ tipo: 'danoResposta'; jogadorId: string } & RespostaDano)
  | { tipo: 'iniciativa'; estado: EstadoIniciativa }
  | { tipo: 'mapa'; pagina: Pagina | null }
  | { tipo: 'tokensMovidos'; pagina: string; movimentos: Movimento[] }
  | { tipo: 'tokenCriado'; pagina: string; token: TokenCriado }
  | { tipo: 'portaAlternada'; pagina: string; id: string; aberta: boolean }
  | ({ tipo: 'pingMapa' } & PingRede)
  | { tipo: 'audio'; estado: EstadoAudio | null }
  | { tipo: 'envios'; lista: EnvioInfo[] }
  /** mestre: um perfil foi ligado a um computador agora */
  | { tipo: 'identidade'; id: string; resumo: string }
  /** mestre: o envio não coube no limite total e foi recusado */
  | { tipo: 'envioCheio'; id: string }
  | { tipo: 'envioParte'; id: string; mime: string; n: number; total: number; dados: string }
  | { tipo: 'playlistPermissao'; pode: boolean }
  | { tipo: 'playlistListas'; listas: ListaRede[] }
  | { tipo: 'playlistComando'; jogadorId: string; nome: string; comando: ComandoPlaylist }
  | { tipo: 'fx'; fx: EventoFx }
  | { tipo: 'fxParar'; ids: string[] }
  | { tipo: 'fxConfig'; jogadores: boolean }
  | { tipo: 'desenhos'; pagina: string; op: OpDesenho; deId: string }
  | { tipo: 'faltaImagem'; id: string }
  | { tipo: 'imagemPronta'; id: string }
  | { tipo: 'imagemParte'; id: string; mime: string; n: number; total: number; dados: string }
  | { tipo: 'mesaFechada' }
  | { tipo: 'erro'; motivo: string; magia?: string }
  /** o servidor passou o pedido de magia ao mestre */
  | { tipo: 'magiaAceita'; id: string }
  | { tipo: 'pong' };

const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const TIPOS_MSG = ['texto', 'rolagem', 'ataque', 'sistema', 'acao'];

export function mensagemValida(m: unknown): m is Mensagem {
  return ehObjeto(m) && typeof m.id === 'string' && typeof m.autor === 'string' && Number.isFinite(m.quando) && typeof m.tipo === 'string' && TIPOS_MSG.includes(m.tipo) && (m.tipo !== 'acao' || !!cartaoDeJson(m.acao));
}
const ehNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function resumoValido(r: unknown): ResumoFicha | null {
  if (!ehObjeto(r)) return null;
  const n = (v: unknown) => (ehNum(v) ? v : 0);
  return {
    personagem: typeof r.personagem === 'string' ? r.personagem : '',
    classe: typeof r.classe === 'string' ? r.classe : '',
    nivel: n(r.nivel),
    pv: n(r.pv),
    pvMax: n(r.pvMax),
    pvTemp: n(r.pvTemp),
    pm: n(r.pm),
    pmMax: n(r.pmMax),
    pmTemp: n(r.pmTemp),
    defesa: n(r.defesa),
    condicoes: Array.isArray(r.condicoes) ? r.condicoes.filter((c): c is string => typeof c === 'string') : [],
    ...(typeof r.historiaResumo === 'string' && r.historiaResumo ? { historiaResumo: r.historiaResumo.slice(0, MAX_HISTORIA_RESUMO) } : {}),
    ...(ehMoldura(r.moldura) ? { moldura: r.moldura } : {}),
  };
}

function jogadoresValidos(l: unknown): JogadorOnline[] {
  if (!Array.isArray(l)) return [];
  const out: JogadorOnline[] = [];
  for (const j of l) {
    if (!ehObjeto(j) || typeof j.id !== 'string' || typeof j.nome !== 'string') continue;
    out.push({
      id: j.id,
      nome: j.nome,
      papel: j.papel === 'mestre' ? 'mestre' : 'jogador',
      resumo: resumoValido(j.resumo),
      retrato: typeof j.retrato === 'string' && j.retrato.startsWith('data:image/') ? j.retrato : null,
      avatar: typeof j.avatar === 'string' && j.avatar.startsWith('data:image/') ? j.avatar : null,
    });
  }
  return out;
}

export function campanhaValida(c: unknown): CampanhaRede | null {
  if (!ehObjeto(c) || typeof c.id !== 'string' || !c.id) return null;
  return { id: c.id.slice(0, 64), nome: typeof c.nome === 'string' ? c.nome.slice(0, 80) : '', mestre: typeof c.mestre === 'string' ? c.mestre.slice(0, 40) : '' };
}

export function audioValido(e: unknown): EstadoAudio | null {
  if (!ehObjeto(e) || !ehObjeto(e.faixa)) return null;
  const f = e.faixa;
  if (typeof f.id !== 'string' || !f.id || typeof f.video !== 'string' || !ID_VIDEO.test(f.video)) return null;
  return {
    faixa: { id: f.id, nome: typeof f.nome === 'string' ? f.nome.slice(0, 120) : '', video: f.video },
    tocando: e.tocando === true,
    pos: ehNum(e.pos) ? Math.min(1e6, Math.max(0, e.pos)) : 0,
    volume: ehNum(e.volume) ? Math.round(Math.min(100, Math.max(0, e.volume))) : 100,
    repetir: e.repetir === true,
  };
}

const idOk = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v);

export function enviosValidos(l: unknown): EnvioInfo[] {
  if (!Array.isArray(l)) return [];
  return l.flatMap((x) => (ehObjeto(x) && idOk(x.id) && typeof x.nome === 'string' && (MIMES_ENVIO as readonly string[]).includes(x.mime as string) ? [{ id: x.id, nome: x.nome.slice(0, 80), mime: x.mime as string }] : []));
}

export function listasValidas(l: unknown): ListaRede[] {
  if (!Array.isArray(l)) return [];
  return l.flatMap((x) => {
    if (!ehObjeto(x) || !idOk(x.id) || !Array.isArray(x.faixas)) return [];
    const faixas = x.faixas.flatMap((f) => (ehObjeto(f) && idOk(f.id) && typeof f.video === 'string' && ID_VIDEO.test(f.video) ? [{ id: f.id, nome: typeof f.nome === 'string' ? f.nome.slice(0, 120) : '', video: f.video }] : []));
    return [{ id: x.id, nome: typeof x.nome === 'string' ? x.nome.slice(0, 60) : '', faixas }];
  });
}

export function comandoValido(c: unknown): ComandoPlaylist | null {
  if (!ehObjeto(c)) return null;
  switch (c.acao) {
    case 'pausar': case 'retomar': case 'parar': case 'proxima': case 'anterior':
      return { acao: c.acao };
    case 'tocar':
      return idOk(c.faixa) ? { acao: 'tocar', faixa: c.faixa } : null;
    case 'tocarLista':
      return idOk(c.lista) ? { acao: 'tocarLista', lista: c.lista } : null;
    case 'criarLista':
      return { acao: 'criarLista', nome: typeof c.nome === 'string' ? c.nome.slice(0, 60) : '' };
    case 'adicionar':
      return idOk(c.lista) && typeof c.video === 'string' && ID_VIDEO.test(c.video) ? { acao: 'adicionar', lista: c.lista, video: c.video } : null;
    default:
      return null;
  }
}

export function iniciativaValida(e: unknown): EstadoIniciativa {
  if (!ehObjeto(e)) return iniciativaVazia();
  const entradas: EntradaIniciativa[] = [];
  if (Array.isArray(e.entradas)) {
    for (const x of e.entradas) {
      if (!ehObjeto(x) || typeof x.id !== 'string' || typeof x.nome !== 'string' || !ehNum(x.valor)) continue;
      entradas.push({ id: x.id, nome: x.nome, valor: x.valor, bonus: ehNum(x.bonus) ? x.bonus : 0, npc: x.npc === true, dono: typeof x.dono === 'string' ? x.dono : null, token: typeof x.token === 'string' && x.token ? x.token : null });
    }
  }
  // vez de quem esta tela não vê: nenhuma entrada fica marcada (turno -1)
  const oculta = e.vezOculta === true;
  const turno = oculta ? -1 : ehNum(e.turno) && e.turno >= 0 && e.turno < entradas.length ? Math.trunc(e.turno) : 0;
  return { ativa: e.ativa === true && (entradas.length > 0 || oculta), ...(oculta ? { vezOculta: true } : {}), turno, rodada: ehNum(e.rodada) ? Math.max(0, Math.trunc(e.rodada)) : 0, pedindo: e.pedindo === true, entradas };
}

const destinoValido = (d: unknown): DestinoMsg => (d === 'mestre' || d === 'jogador' || d === 'secreto' ? d : 'todos');

function envelopes(l: unknown): EnvelopeMensagem[] {
  if (!Array.isArray(l)) return [];
  return l.flatMap((x) => (ehObjeto(x) && mensagemValida(x.mensagem) ? [{ mensagem: x.mensagem, destino: destinoValido(x.destino), deId: typeof x.deId === 'string' ? x.deId : '', ...(typeof x.para === 'string' && x.para ? { para: x.para } : {}) }] : []));
}

const eventosFx = (l: unknown): EventoFx[] => (Array.isArray(l) ? l.flatMap((x) => eventoFxValido(x) ?? []) : []);

/** Lê e valida o que veio do servidor. Qualquer coisa fora do formato => null (é ignorada). */
export function lerDoServidor(txt: unknown): DoServidor | null {
  if (typeof txt !== 'string') return null;
  let v: unknown;
  try {
    v = JSON.parse(txt);
  } catch {
    return null;
  }
  if (!ehObjeto(v) || typeof v.tipo !== 'string') return null;
  switch (v.tipo) {
    case 'bemvindo': {
      const e = v.estado;
      if (!ehObjeto(e) || typeof v.id !== 'string') return null;
      return {
        tipo: 'bemvindo',
        v: ehNum(v.v) ? v.v : 0,
        // o que este servidor aceita além da versão (0.3.1); um servidor antigo não diz nada
        ...(Array.isArray(v.recursos) ? { recursos: v.recursos.filter((x): x is string => typeof x === 'string') } : {}),
        id: v.id,
        papel: v.papel === 'mestre' ? 'mestre' : 'jogador',
        campanha: campanhaValida(v.campanha),
        estado: { chat: envelopes(e.chat), presenca: jogadoresValidos(e.presenca), iniciativa: iniciativaValida(e.iniciativa), mapa: paginaPublicaDeJson(e.mapa), audio: audioValido(e.audio), fx: eventosFx(e.fx), fxJogadores: e.fxJogadores !== false, envios: enviosValidos(e.envios), playlistPode: e.playlistPode === true, playlistListas: listasValidas(e.playlistListas), ...(ehObjeto(e.identidades) ? { identidades: identidadesDeJson(e.identidades) } : {}), ...(ehObjeto(e.fichas) ? { fichas: e.fichas } : {}), ...(Array.isArray(e.livros) ? { livros: livrosDaRede(e.livros) } : {}) },
      };
    }
    case 'recusado':
      return { tipo: 'recusado', motivo: typeof v.motivo === 'string' ? v.motivo : 'desconhecido', ...(typeof v.sistema === 'string' && v.sistema.length <= 40 ? { sistema: v.sistema } : {}) };
    case 'mensagem':
      return mensagemValida(v.mensagem) ? { tipo: 'mensagem', mensagem: v.mensagem, destino: destinoValido(v.destino), deId: typeof v.deId === 'string' ? v.deId : '', ...(typeof v.para === 'string' && v.para ? { para: v.para } : {}) } : null;
    case 'presenca':
      return { tipo: 'presenca', lista: jogadoresValidos(v.lista) };
    case 'fotoToken':
      if (typeof v.id !== 'string') return null;
      return { tipo: 'fotoToken', id: v.id, dados: typeof v.dados === 'string' && v.dados.startsWith('data:image/') ? v.dados : null };
    case 'livros':
      return { tipo: 'livros', lista: livrosDaRede(v.lista) };
    case 'fichaJogador':
      return typeof v.jogadorId === 'string' && ehObjeto(v.ficha) ? { tipo: 'fichaJogador', jogadorId: v.jogadorId, ficha: v.ficha } : null;
    case 'homebrewDecisao': {
      const decisoes = decisoesValidas(v.decisoes);
      return Object.keys(decisoes).length ? { tipo: 'homebrewDecisao', decisoes } : null;
    }
    case 'pontosAlterados': {
      const p: PatchPontos = {};
      if (ehNum(v.pv)) p.pv = Math.trunc(v.pv);
      if (ehNum(v.pvTemp)) p.pvTemp = Math.trunc(v.pvTemp);
      if (ehNum(v.pm)) p.pm = Math.trunc(v.pm);
      if (ehNum(v.pmTemp)) p.pmTemp = Math.trunc(v.pmTemp);
      if (Array.isArray(v.condicoes)) p.condicoes = v.condicoes.filter((c): c is string => typeof c === 'string');
      if (typeof v.livroARisca === 'boolean') p.livroARisca = v.livroARisca;
      return { tipo: 'pontosAlterados', ...p };
    }
    case 'ataquePedido': {
      const ataque = ataqueDeclaradoDeJson(v.ataque);
      if (!ataque || typeof v.id !== 'string' || typeof v.pagina !== 'string' || typeof v.alvo !== 'string' || typeof v.jogadorId !== 'string') return null;
      return { tipo: 'ataquePedido', id: v.id, pagina: v.pagina, alvo: v.alvo, ataque, jogadorId: v.jogadorId, nome: typeof v.nome === 'string' ? v.nome : '', ...(typeof v.atacanteToken === 'string' ? { atacanteToken: v.atacanteToken } : {}) };
    }
    case 'magiaPedido': {
      const p = pedidoMagiaDeJson(v);
      return p ? { tipo: 'magiaPedido', ...p } : null;
    }
    case 'danoRecebido': {
      const d = v.dano;
      if (!ehObjeto(d) || typeof d.id !== 'string' || !ehNum(d.previsto)) return null;
      const magia = d.magia === undefined ? null : efeitoMagiaDeJson(d.magia);
      const ataque = magia ? null : ataqueDeclaradoDeJson(d.ataque);
      if (!magia && !ataque) return null;
      return { tipo: 'danoRecebido', dano: { id: d.id, atacante: typeof d.atacante === 'string' ? d.atacante : '', ...(magia ? { magia } : { ataque: ataque! }), acerto: d.acerto === true, previsto: Math.trunc(d.previsto), ...(d.oculto === true ? { oculto: true } : {}) } };
    }
    case 'danoDesfazer':
      return typeof v.id === 'string' ? { tipo: 'danoDesfazer', id: v.id } : null;
    case 'danoResposta':
      return typeof v.id === 'string' && typeof v.jogadorId === 'string' && ehNum(v.final)
        ? { tipo: 'danoResposta', jogadorId: v.jogadorId, id: v.id, final: Math.max(0, Math.trunc(v.final)), ajustado: v.ajustado === true, desfeito: v.desfeito === true, ...(Array.isArray(v.condicoes) ? { condicoes: v.condicoes.filter((c): c is string => typeof c === 'string').slice(0, 20) } : {}) }
        : null;
    case 'iniciativa':
      return { tipo: 'iniciativa', estado: iniciativaValida(v.estado) };
    case 'mapa':
      return { tipo: 'mapa', pagina: paginaPublicaDeJson(v.pagina) };
    case 'tokensMovidos': {
      if (typeof v.pagina !== 'string' || !Array.isArray(v.movimentos)) return null;
      const movimentos = v.movimentos.flatMap((m) => (ehObjeto(m) && typeof m.id === 'string' && ehNum(m.x) && ehNum(m.y) ? [{ id: m.id, x: m.x, y: m.y }] : []));
      return { tipo: 'tokensMovidos', pagina: v.pagina, movimentos };
    }
    case 'portaAlternada':
      return typeof v.pagina === 'string' && typeof v.id === 'string' && typeof v.aberta === 'boolean' ? { tipo: 'portaAlternada', pagina: v.pagina, id: v.id, aberta: v.aberta } : null;
    case 'tokenCriado': {
      const t = v.token;
      if (typeof v.pagina !== 'string' || !ehObjeto(t) || typeof t.id !== 'string' || typeof t.dono !== 'string' || !ehNum(t.x) || !ehNum(t.y)) return null;
      return { tipo: 'tokenCriado', pagina: v.pagina, token: { id: t.id, dono: t.dono, x: t.x, y: t.y, celulas: ehNum(t.celulas) ? Math.max(1, Math.min(12, Math.round(t.celulas))) : 1, ...(typeof t.categoria === 'string' && ehCategoria(t.categoria) ? { categoria: t.categoria } : {}) } };
    }
    case 'pingMapa':
      return typeof v.pagina === 'string' && ehNum(v.x) && ehNum(v.y)
        ? { tipo: 'pingMapa', pagina: v.pagina, x: v.x, y: v.y, puxar: v.puxar === true && v.papel === 'mestre', de: typeof v.de === 'string' ? v.de : '', deId: typeof v.deId === 'string' ? v.deId : '', papel: v.papel === 'mestre' ? 'mestre' : 'jogador' }
        : null;
    case 'audio':
      return { tipo: 'audio', estado: audioValido(v.estado) };
    case 'identidade': {
      const [par] = Object.entries(identidadesDeJson({ [String(v.id)]: v.resumo }));
      return par ? { tipo: 'identidade', id: par[0], resumo: par[1] } : null;
    }
    case 'envioCheio':
      return typeof v.id === 'string' ? { tipo: 'envioCheio', id: v.id } : null;
    case 'envios':
      return { tipo: 'envios', lista: enviosValidos(v.lista) };
    case 'envioParte':
      return typeof v.id === 'string' && typeof v.mime === 'string' && ehNum(v.n) && ehNum(v.total) && typeof v.dados === 'string'
        ? { tipo: 'envioParte', id: v.id, mime: v.mime, n: Math.trunc(v.n), total: Math.trunc(v.total), dados: v.dados }
        : null;
    case 'playlistPermissao':
      return { tipo: 'playlistPermissao', pode: v.pode === true };
    case 'playlistListas':
      return { tipo: 'playlistListas', listas: listasValidas(v.listas) };
    case 'playlistComando': {
      const comando = comandoValido(v.comando);
      return comando && typeof v.jogadorId === 'string' ? { tipo: 'playlistComando', jogadorId: v.jogadorId, nome: typeof v.nome === 'string' ? v.nome : '', comando } : null;
    }
    case 'fx': {
      const fx = eventoFxValido(v.fx);
      return fx ? { tipo: 'fx', fx } : null;
    }
    case 'fxParar':
      return Array.isArray(v.ids) ? { tipo: 'fxParar', ids: v.ids.filter((i): i is string => typeof i === 'string') } : null;
    case 'fxConfig':
      return typeof v.jogadores === 'boolean' ? { tipo: 'fxConfig', jogadores: v.jogadores } : null;
    case 'desenhos': {
      if (typeof v.pagina !== 'string') return null;
      const deId = typeof v.deId === 'string' ? v.deId : '';
      if (v.acao === 'apagar') return Array.isArray(v.ids) ? { tipo: 'desenhos', pagina: v.pagina, op: { tipo: 'apagar', ids: v.ids.filter((i): i is string => typeof i === 'string') }, deId } : null;
      if (v.acao !== 'novo' && v.acao !== 'mudar') return null;
      return { tipo: 'desenhos', pagina: v.pagina, op: { tipo: v.acao, desenhos: desenhosDeJson(v.desenhos) }, deId };
    }
    case 'faltaImagem':
    case 'imagemPronta':
      return typeof v.id === 'string' ? { tipo: v.tipo, id: v.id } : null;
    case 'imagemParte':
      return typeof v.id === 'string' && typeof v.mime === 'string' && ehNum(v.n) && ehNum(v.total) && typeof v.dados === 'string'
        ? { tipo: 'imagemParte', id: v.id, mime: v.mime, n: Math.trunc(v.n), total: Math.trunc(v.total), dados: v.dados }
        : null;
    case 'mesaFechada':
      return { tipo: 'mesaFechada' };
    case 'erro':
      return { tipo: 'erro', motivo: typeof v.motivo === 'string' ? v.motivo : 'desconhecido', ...(typeof v.magia === 'string' && v.magia ? { magia: v.magia } : {}) };
    case 'magiaAceita':
      return typeof v.id === 'string' && v.id ? { tipo: 'magiaAceita', id: v.id } : null;
    case 'pong':
      return { tipo: 'pong' };
    default:
      return null;
  }
}

// ---------- endereço e código digitados ----------
export type EnderecoLido = { ok: true; host: string; porta: number; url: string } | { ok: false; erro: string };

/** Aceita "192.168.0.5", "192.168.0.5:47821", "ws://192.168.0.5:47820" e nomes de host simples. */
export function lerEndereco(texto: string, portaPadrao = PORTA_PADRAO): EnderecoLido {
  let t = texto.trim().replace(/^wss?:\/\//i, '').replace(/\/+$/, '');
  if (!t) return { ok: false, erro: 'Informe o IP do mestre.' };
  let porta = portaPadrao;
  const m = /^(.*?):(\d{1,5})$/.exec(t);
  if (m) {
    t = m[1];
    porta = Number(m[2]);
  } else if (t.includes(':')) {
    return { ok: false, erro: 'Endereço inválido. Use IP ou IP:porta (ex.: 192.168.0.5:47820).' };
  }
  if (!Number.isInteger(porta) || porta < 1 || porta > 65535) return { ok: false, erro: 'Porta inválida (1 a 65535).' };
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(t);
  if (ipv4) {
    if (ipv4.slice(1).some((p) => Number(p) > 255)) return { ok: false, erro: 'IP inválido: cada número vai de 0 a 255.' };
  } else if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/i.test(t)) {
    return { ok: false, erro: 'Endereço inválido. Use o IP que o mestre mostra (ex.: 192.168.0.5).' };
  }
  return { ok: true, host: t, porta, url: `ws://${t}:${porta}` };
}

export const codigoValido = (c: string) => /^\d{6}$/.test(c.trim());
export const limparCodigo = (c: string) => c.replace(/\D/g, '').slice(0, 6);

const MOTIVOS: Record<string, string> = {
  codigo: 'Código incorreto. Confira os 6 dígitos com o mestre.',
  chave: 'Não foi possível se identificar como mestre desta mesa.',
  versao: 'Seu Wayfarer e o do mestre são de versões diferentes. Atualizem os dois.',
  sistema: 'Esta mesa é de outro sistema de jogo, que este Wayfarer ainda não joga.',
  identidade: 'Este perfil já está ligado a outro computador nesta mesa. Se você trocou de computador, peça ao mestre para usar "Esquecer este computador" na aba Jogadores.',
  bloqueado: 'Muitas tentativas erradas. Aguarde um minuto e tente de novo.',
  mesa_fechada: 'O mestre fechou a mesa.',
};
export const textoMotivo = (m: string) => MOTIVOS[m] ?? `A mesa recusou a entrada (${m}).`;

const ERROS: Record<string, string> = {
  fx_invalido: 'Efeito inválido: nada foi lançado.',
  fx_rapido: 'Muitos efeitos seguidos: espere um instante.',
  fx_limite: 'Já há efeitos contínuos demais ligados. Pare algum no painel FX.',
  fx_proibido: 'O mestre desligou o FX para os jogadores.',
  jogador_ausente: 'Esse jogador não está conectado agora: o sussurro não foi enviado.',
  sem_permissao: 'Só o mestre pode fazer isso.',
  jogador_offline: 'Esse jogador não está conectado.',
  valor_invalido: 'Valor inválido.',
  mensagem_invalida: 'Mensagem inválida.',
  combate_ativo: 'Encerre o combate atual antes de pedir a iniciativa.',
  sem_combate: 'Não há combate em andamento.',
  sem_participantes: 'Adicione participantes antes de iniciar.',
  sem_pedido: 'O mestre ainda não pediu a iniciativa.',
  ja_rolou: 'Você já rolou a iniciativa. Para rolar de novo, peça ao mestre.',
  token_travado: 'O mestre travou este token: ele não pode ser movido.',
  limite: 'Limite de participantes atingido.',
  pagina_invalida: 'Página inválida.',
  imagem_invalida: 'Imagem inválida ou grande demais.',
  imagem_indisponivel: 'A imagem do mapa ainda não está disponível.',
  token_alheio: 'Você só pode mover os seus próprios tokens.',
  audio_invalido: 'Áudio inválido.',
  envio_invalido: 'Não deu para enviar: só imagens (PNG, JPG, WEBP, GIF) e PDF de até 20 MB.',
  envio_indisponivel: 'Esse arquivo não está mais disponível.',
  playlist_proibida: 'O mestre não liberou a playlist para você.',
  token_invalido: 'Movimento de token inválido.',
  token_ja_existe: 'Seu personagem já tem um token em outra camada desta página.',
  bloqueado: 'Uma parede ou porta fechada barra o caminho.',
  porta_invalida: 'Essa porta não existe.',
  porta_longe: 'Chegue mais perto da porta com o seu token.',
  porta_trancada: 'A porta está trancada.',
  porta_proibida: 'O mestre não deixa os jogadores abrirem portas.',
  camada_oculta: 'A camada de tokens está escondida: o mestre precisa mostrá-la.',
  fora_da_vez: 'Não é a sua vez.',
  alvo_invalido: 'Esse alvo não está disponível.',
  ataque_invalido: 'Ataque inválido.',
  magia_invalida: 'Essa magia não pode ser lançada assim.',
  item_indisponivel: 'O mestre não vê este item na sua ficha (acabou ou não está com você).',
  pm_insuficiente: 'PM insuficiente para essa magia.',
  mestre_offline: 'O mestre não está conectado agora: nada foi enviado.',
  desenho_invalido: 'Desenho inválido ou grande demais: ele ficou só para você.',
  desenho_alheio: 'Esse desenho é de outra pessoa: só o dono e o mestre mexem nele.',
  desenho_limite: 'A mesa já tem desenhos demais nesta página. Peça ao mestre para apagar alguns.',
};
export const textoErro = (m: string) => ERROS[m] ?? `Erro da mesa (${m}).`;

/** A recusa de sistema diz qual é o da mesa (se este app o conhece). */
export function textoSistemaDaMesa(id: string | undefined): string | null {
  const s = SISTEMAS.find((x) => x.id === id);
  return s ? `Esta mesa é de ${s.nome}. Este Wayfarer ainda não joga esse sistema.` : null;
}
