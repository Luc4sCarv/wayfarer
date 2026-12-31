// Cliente WebSocket da mesa: conecta, entra (IP + código), mantém o estado e reconecta sozinho com atraso crescente.
// O WebSocket e os temporizadores são injetáveis, para testar com um servidor falso.
import type { LivroRede } from '../livros/rede';
import { SISTEMA_ATIVO_ID } from '../sistemaAtivo';
import { carregarIdentidades, esquecerIdentidadeGuardada, salvarIdentidades, segredoDoPerfil } from './identidades';
import type { Decisoes } from '../homebrew/aprovacao';
import type { Mensagem, Visibilidade } from '../mesa/chat';
import type { PaginaPublica } from '../mesa/paginas';
import type { OpDesenho } from '../mesa/anotacoes';
import { aplicarMovimentos, idsDeImagens, type Movimento } from '../mesa/tokens';
import { Montador, dividirEmPartes } from './imagens';
import type { PropostaDano, RespostaDano } from '../mesa/combateMestre';
import type { PedidoMagia } from '../mesa/combateMagia';
import { estadoInicialRede, reduzir, type EstadoRede } from './estado';
import {
  VERSAO_PROTOCOLO,
  lerDoServidor,
  textoMotivo,
  textoErro,
  textoSistemaDaMesa,
  type AcaoIniciativa,
  type ComandoPlaylist,
  type ListaRede,
  MAX_BYTES_ENVIO,
  type EstadoIniciativa,
  type AtaqueRecebido,
  type EnvioAtaque,
  type EnvioMagia,
  type EstadoAudio,
  type DestinoMsg,
  type PapelRede,
  opParaRede,
  type ParaServidor,
  type PatchPontos,
  type PingRede,
  type ResumoFicha,
  type TokenCriado,
} from './protocolo';
import { cartaoDeJson, type CartaoAcao } from '../mesa/cartaoAcao';
import type { EventoFx, LancamentoFx } from '../mesa/fx';

/** O mínimo que usamos de um WebSocket. */
export interface SocketLike {
  send(dado: string): void;
  close(): void;
  onopen: ((ev?: unknown) => void) | null;
  onmessage: ((ev: { data: unknown }) => void) | null;
  onclose: ((ev?: unknown) => void) | null;
  onerror: ((ev?: unknown) => void) | null;
}

export interface Perfil {
  resumo?: ResumoFicha;
  ficha?: unknown;
  retrato?: string;
  /** a foto do token em tamanho bom; vai à parte, e só a um servidor que a aceite */
  foto?: string;
  /** miniatura do avatar do perfil (data URL pequena) */
  avatar?: string;
}

/** A ficha como sai pela rede: as anotações são só do dono e não vão nem ao mestre. */
export function fichaParaEnvio(ficha: unknown): unknown {
  if (!ficha || typeof ficha !== 'object' || !(ficha as { anotacoes?: unknown }).anotacoes) return ficha;
  return { ...ficha, anotacoes: '' };
}

export interface OpcoesCliente {
  url: string;
  nome: string;
  papel: PapelRede;
  codigo?: string;
  /** segredo do mestre (devolvido pelo servidor local ao abrir a mesa) */
  chave?: string;
  perfil?: Perfil;
  /** jogador: use o id do perfil (é o dono dos tokens e a chave de reentrada) */
  clienteId?: string;
  /** mestre: a campanha aberta (o jogador a recebe no handshake) */
  campanha?: { id: string; nome: string };
  /** mestre: os livros da mesa; jogador: os que o app dele tem (sem o Básico) */
  livros?: LivroRede[];
  criarSocket?: (url: string) => SocketLike;
  /** tempo máximo esperando a primeira conexão */
  esperaConexaoMs?: number;
  pingMs?: number;
  /** sem nenhuma mensagem do servidor por tanto tempo, a conexão é refeita */
  mortoMs?: number;
}

export const ATRASOS_MS = [1000, 2000, 4000, 8000, 15000];
/** Atraso antes da tentativa `n` (0 = primeira) de reconexão. */
export const atrasoReconexao = (n: number) => ATRASOS_MS[Math.min(Math.max(0, n), ATRASOS_MS.length - 1)];

export function novoClienteId(): string {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

/** Visibilidade da mensagem (UI) -> destino na rede. "Para o mestre" chega ao mestre; "Secreto" só a quem enviou. */
export const destinoDe = (v: Visibilidade | undefined): DestinoMsg => (v === 'mestre' || v === 'secreto' ? v : 'todos');
/** Destino na rede de uma mensagem do chat: sussurro do mestre a um jogador leva o id dele em `para`. */
export function destinoDaMensagem(m: Mensagem): { destino: DestinoMsg; para?: string } {
  if (m.tipo === 'texto' && m.sussurro?.paraId) return { destino: 'jogador', para: m.sussurro.paraId };
  return { destino: m.tipo === 'texto' || m.tipo === 'rolagem' || m.tipo === 'ataque' ? destinoDe(m.visibilidade) : 'todos' };
}

type Ouvinte = (e: EstadoRede) => void;

export class ClienteRede {
  private estado: EstadoRede;
  private socket: SocketLike | null = null;
  private ouvintes = new Set<Ouvinte>();
  private tentativa = 0;
  private temporizador: ReturnType<typeof setTimeout> | null = null;
  private ping: ReturnType<typeof setInterval> | null = null;
  private ultimoRecebido = 0;
  private encerrado = false;
  private jaEntrou = false;
  private ultimaFicha = '';
  private perfil: Perfil;
  readonly clienteId: string;
  /** o mestre alterou seus pontos (chamado no jogador) */
  onpontos: ((p: PatchPontos) => void) | null = null;
  /** jogador: o mestre decidiu homebrew seu */
  onhomebrew: ((d: Decisoes) => void) | null = null;
  /** o servidor não tem uma imagem da página atual (fundo ou token): o mestre precisa enviá-la (chamado no mestre) */
  onfaltaimagem: ((id: string) => void) | null = null;
  /** um jogador moveu tokens (validado pelo servidor); o mestre aplica na página dele */
  ontokensmovidos: ((pagina: string, movimentos: Movimento[]) => void) | null = null;
  /** o servidor criou o token de um jogador (colocarToken); o mestre o adota na página dele */
  ontokencriado: ((pagina: string, token: TokenCriado) => void) | null = null;
  /** só o mestre: um jogador abriu ou fechou uma porta (o servidor já validou); o mestre adota na página dele */
  onportaalternada: ((pagina: string, id: string, aberta: boolean) => void) | null = null;
  /** alguém deu um ping no mapa */
  onping: ((p: PingRede) => void) | null = null;
  /** só o mestre: alguém mexeu nos desenhos compartilhados (já validado); `deMim` = foi ele mesmo (já aplicou na página) */
  ondesenhos: ((pagina: string, op: OpDesenho, deMim: boolean) => void) | null = null;
  /** só o mestre: um jogador atacou (o servidor já conferiu dono e alvo) */
  onataque: ((p: AtaqueRecebido) => void) | null = null;
  /** só o mestre: um jogador lançou uma magia */
  onmagia: ((p: PedidoMagia) => void) | null = null;
  /** o que o servidor fez com o pedido de magia: `motivo` nulo = passou ao mestre; senão, o texto da recusa */
  onmagiaresposta: ((id: string, motivo: string | null) => void) | null = null;
  /** só o mestre: o jogador aceitou (ou desfez) um dano */
  ondanoresposta: ((jogadorId: string, r: RespostaDano) => void) | null = null;
  /** só o mestre: chegou a ficha de um jogador (ao entrar e a cada mudança) */
  onfichajogador: ((jogadorId: string) => void) | null = null;
  /** cartão de combate recém-resolvido, chegado ao vivo (o histórico não passa por aqui): toca a animação */
  oncartao: ((c: CartaoAcao) => void) | null = null;
  /** efeito visual lançado agora (os contínuos também ficam em `estado.fx`) */
  onfx: ((f: EventoFx) => void) | null = null;
  /** o servidor recusou um efeito */
  onfxerro: ((texto: string) => void) | null = null;
  /** jogador: dano para revisar */
  ondano: ((p: PropostaDano) => void) | null = null;
  /** jogador: o mestre desfez uma ação */
  ondesfazerdano: ((id: string) => void) | null = null;
  /** só o mestre: um jogador liberado pediu uma ação na playlist */
  /** mestre: o servidor recusou um arquivo por não caber no limite total */
  onenviocheio: ((id: string) => void) | null = null;
  onplaylist: ((c: ComandoPlaylist, jogadorId: string, nome: string) => void) | null = null;
  private montador = new Montador();
  private montadorEnvios = new Montador(true);
  private enviosPedidos = new Set<string>();
  private pedidas = new Set<string>();

  constructor(private op: OpcoesCliente) {
    this.estado = estadoInicialRede(op.papel);
    this.perfil = { ...op.perfil };
    if (this.perfil.ficha !== undefined) this.perfil.ficha = fichaParaEnvio(this.perfil.ficha);
    this.clienteId = op.clienteId ?? novoClienteId();
    this.ultimaFicha = this.perfil.ficha === undefined ? '' : JSON.stringify(this.perfil.ficha);
  }

  get atual(): EstadoRede {
    return this.estado;
  }

  /** Recebe o estado atual já na assinatura. Devolve a função que cancela. */
  assinar(fn: Ouvinte): () => void {
    this.ouvintes.add(fn);
    fn(this.estado);
    return () => this.ouvintes.delete(fn);
  }

  private mudar(parcial: Partial<EstadoRede> | EstadoRede) {
    this.estado = { ...this.estado, ...parcial };
    for (const o of [...this.ouvintes]) o(this.estado);
  }

  /**
   * Primeira conexão. Resolve quando o servidor aceita; rejeita com a mensagem para o usuário
   * (código errado, sem resposta...). Depois de aceita, quedas são reconectadas sozinhas.
   */
  abrir(): Promise<void> {
    this.encerrado = false;
    this.jaEntrou = false;
    this.tentativa = 0;
    this.mudar({ status: 'conectando', motivo: '' });
    return new Promise<void>((ok, falhou) => {
      this.conectar((erro) => (erro ? falhou(new Error(erro)) : ok()));
    });
  }

  private conectar(primeira?: (erro: string | null) => void) {
    if (this.encerrado) return;
    let respondeu = false;
    let espera: ReturnType<typeof setTimeout> | undefined;
    const concluir = (erro: string | null) => {
      if (respondeu) return;
      respondeu = true;
      if (espera) clearTimeout(espera);
      primeira?.(erro);
    };
    let s: SocketLike;
    try {
      s = (this.op.criarSocket ?? ((u) => new WebSocket(u) as unknown as SocketLike))(this.op.url);
    } catch {
      this.aoCair(concluir, 'Endereço inválido.');
      return;
    }
    this.socket = s;
    espera = setTimeout(() => {
      if (!this.jaEntrou && this.socket === s) {
        s.onclose = null;
        s.close();
        this.socket = null;
        this.aoCair(concluir, 'Sem resposta do servidor.');
      }
    }, this.op.esperaConexaoMs ?? 6000);

    s.onopen = () => {
      this.ultimoRecebido = Date.now();
      this.enviarBruto({
        tipo: 'entrar',
        v: VERSAO_PROTOCOLO,
        // o do mestre vale para a mesa; o servidor recusa jogador de outro sistema
        sistema: SISTEMA_ATIVO_ID,
        nome: this.op.nome,
        codigo: this.op.codigo ?? '',
        papel: this.op.papel,
        clienteId: this.clienteId,
        ...(this.op.chave ? { chave: this.op.chave } : {}),
        ...(this.perfil.resumo ? { resumo: this.perfil.resumo } : {}),
        ...(this.perfil.retrato ? { retrato: this.perfil.retrato } : {}),
        ...(this.perfil.avatar ? { avatar: this.perfil.avatar } : {}),
        ...(this.op.papel === 'mestre' && this.op.campanha ? { campanha: this.op.campanha } : {}),
        ...(this.op.papel === 'jogador' && segredoDoPerfil(this.clienteId) ? { segredo: segredoDoPerfil(this.clienteId) } : {}),
        ...(this.op.papel === 'mestre' && this.op.campanha ? { identidades: carregarIdentidades(this.op.campanha.id) } : {}),
        ...(this.perfil.ficha !== undefined ? { ficha: this.perfil.ficha } : {}),
        ...(this.op.livros?.length ? { livros: this.op.livros } : {}),
      });
    };
    s.onmessage = (ev) => {
      this.ultimoRecebido = Date.now();
      const m = lerDoServidor(ev.data);
      if (!m) return;
      if (m.tipo === 'recusado') {
        this.encerrado = true;
        const motivo = (m.motivo === 'sistema' && textoSistemaDaMesa(m.sistema)) || textoMotivo(m.motivo);
        this.parar();
        this.mudar({ status: 'recusado', motivo });
        concluir(motivo);
        return;
      }
      // mestre: as ligações perfil/computador ficam guardadas neste app, por campanha
      if (this.op.campanha && m.tipo === 'bemvindo' && m.estado.identidades) salvarIdentidades(this.op.campanha.id, m.estado.identidades);
      if (m.tipo === 'identidade') {
        if (this.op.campanha) salvarIdentidades(this.op.campanha.id, { ...carregarIdentidades(this.op.campanha.id), [m.id]: m.resumo });
        return;
      }
      if (m.tipo === 'envioCheio') {
        this.onenviocheio?.(m.id);
        return;
      }
      if (m.tipo === 'bemvindo') {
        this.pedidas.clear();
        this.montador.limpar();
        this.montadorEnvios.limpar();
        this.enviosPedidos.clear();
        if (Object.keys(this.estado.progresso).length) this.mudar({ progresso: {} });
        this.jaEntrou = true;
        this.tentativa = 0;
        this.iniciarPing();
        this.aceitaFoto = m.recursos?.includes('fotoToken') === true && this.op.papel === 'jogador';
        if (this.aceitaFoto && this.perfil.foto) this.enviar({ tipo: 'fotoToken', dados: this.perfil.foto });
        concluir(null);
      }
      if (m.tipo === 'pontosAlterados') {
        const patch: PatchPontos = { ...m };
        delete (patch as { tipo?: string }).tipo;
        this.onpontos?.(patch);
        return;
      }
      if (m.tipo === 'homebrewDecisao') {
        this.onhomebrew?.(m.decisoes);
        return;
      }
      if (m.tipo === 'ataquePedido') {
        const { tipo: _t, ...p } = m;
        this.onataque?.(p);
        return;
      }
      if (m.tipo === 'magiaPedido') {
        const { tipo: _t, ...p } = m;
        this.onmagia?.(p);
        return;
      }
      if (m.tipo === 'magiaAceita') {
        this.onmagiaresposta?.(m.id, null);
        return;
      }
      if (m.tipo === 'erro' && m.magia && this.onmagiaresposta) {
        this.onmagiaresposta(m.magia, textoErro(m.motivo));
        return;
      }
      if (m.tipo === 'danoRecebido') {
        this.ondano?.(m.dano);
        return;
      }
      if (m.tipo === 'danoDesfazer') {
        this.ondesfazerdano?.(m.id);
        return;
      }
      if (m.tipo === 'danoResposta') {
        this.ondanoresposta?.(m.jogadorId, { id: m.id, final: m.final, ajustado: m.ajustado, desfeito: m.desfeito, ...(m.condicoes ? { condicoes: m.condicoes } : {}) });
        return;
      }
      if (m.tipo === 'faltaImagem') {
        this.onfaltaimagem?.(m.id);
        return;
      }
      if (m.tipo === 'imagemPronta') {
        this.pedidas.delete(m.id);
        this.pedirSeFalta();
        return;
      }
      if (m.tipo === 'imagemParte') {
        // só valem as imagens da página atual (fundo e tokens)
        if (!this.estado.mapa || !idsDeImagens(this.estado.mapa).includes(m.id)) return;
        const pronta = this.montador.receber(m);
        const { [m.id]: _antigo, ...resto } = this.estado.progresso;
        if (pronta) {
          this.mudar({ imagens: { ...this.estado.imagens, [pronta.id]: pronta.url }, progresso: resto });
        } else {
          const and = this.montador.andamento(m.id);
          if (and) {
            const agora = Date.now();
            this.mudar({ progresso: { ...resto, [m.id]: { ...and, desde: this.estado.progresso[m.id]?.desde ?? agora, ultimoEm: agora } } });
          }
        }
        return;
      }
      if (m.tipo === 'envioParte') {
        // só o que está na lista deste jogador
        if (!this.estado.envios.some((e) => e.id === m.id)) return;
        const pronta = this.montadorEnvios.receber(m);
        if (pronta) {
          this.enviosPedidos.delete(pronta.id);
          this.mudar({ arquivos: { ...this.estado.arquivos, [pronta.id]: pronta.url } });
        }
        return;
      }
      if (m.tipo === 'playlistComando') {
        this.onplaylist?.(m.comando, m.jogadorId, m.nome);
        return;
      }
      if (m.tipo === 'fx' && !m.fx.continuo) {
        this.onfx?.(m.fx);
        return;
      }
      if (m.tipo === 'erro' && m.motivo.startsWith('fx_')) {
        this.onfxerro?.(textoErro(m.motivo));
        return;
      }
      if (m.tipo === 'pingMapa') {
        this.onping?.(m);
        return;
      }
      if (m.tipo === 'tokenCriado') {
        this.ontokencriado?.(m.pagina, m.token);
        return;
      }
      if (m.tipo === 'desenhos') this.ondesenhos?.(m.pagina, m.op, m.deId === this.clienteId);
      if (m.tipo === 'portaAlternada') this.onportaalternada?.(m.pagina, m.id, m.aberta);
      if (m.tipo === 'tokensMovidos') this.ontokensmovidos?.(m.pagina, m.movimentos);
      if (m.tipo === 'mesaFechada') this.encerrado = true;
      this.mudar(reduzir(this.estado, m));
      if (m.tipo === 'bemvindo' || m.tipo === 'mapa') this.pedirSeFalta();
      if (m.tipo === 'mensagem' && m.mensagem.tipo === 'acao' && m.mensagem.acao.animar) {
        const c = cartaoDeJson(m.mensagem.acao);
        if (c) this.oncartao?.(c);
      }
      // depois do estado: quem ouve já encontra a ficha nova
      if (m.tipo === 'fichaJogador') this.onfichajogador?.(m.jogadorId);
    };
    s.onerror = () => {};
    s.onclose = () => {
      this.pararPing();
      if (this.socket !== s) return;
      this.socket = null;
      if (this.encerrado) {
        if (this.estado.status !== 'recusado' && this.estado.status !== 'fechada') this.mudar({ status: 'desconectado' });
        return;
      }
      this.aoCair(concluir, 'Não foi possível conectar.');
    };
  }

  private aoCair(concluir: (erro: string | null) => void, erroInicial: string) {
    if (!this.jaEntrou) {
      // nunca chegou a entrar: quem chamou `abrir` recebe o erro e não há reconexão
      this.encerrado = true;
      this.mudar({ status: 'desconectado', motivo: erroInicial });
      concluir(erroInicial);
      return;
    }
    this.mudar({ status: 'reconectando', motivo: 'Conexão perdida. Tentando reconectar...' });
    const atraso = atrasoReconexao(this.tentativa++);
    this.temporizador = setTimeout(() => {
      this.temporizador = null;
      this.conectar();
    }, atraso);
  }

  private iniciarPing() {
    this.pararPing();
    const pingMs = this.op.pingMs ?? 15000;
    const mortoMs = this.op.mortoMs ?? 40000;
    this.ping = setInterval(() => {
      if (Date.now() - this.ultimoRecebido > mortoMs) {
        // servidor sumiu sem fechar: derruba para reconectar
        const s = this.socket;
        if (s) {
          s.onclose = null;
          s.close();
          this.socket = null;
          this.pararPing();
          this.aoCair(() => {}, '');
        }
        return;
      }
      this.enviarBruto({ tipo: 'ping' });
    }, pingMs);
  }
  private pararPing() {
    if (this.ping) clearInterval(this.ping);
    this.ping = null;
  }
  private parar() {
    this.pararPing();
    if (this.temporizador) clearTimeout(this.temporizador);
    this.temporizador = null;
    const s = this.socket;
    this.socket = null;
    if (s) {
      s.onclose = null;
      s.onmessage = null;
      try {
        s.close();
      } catch {
        /* já fechado */
      }
    }
  }

  /** Sai da mesa (sem reconectar). */
  desconectar() {
    this.encerrado = true;
    this.parar();
    if (this.estado.status !== 'recusado' && this.estado.status !== 'fechada') this.mudar({ status: 'desconectado', motivo: '' });
  }

  get conectado(): boolean {
    return this.estado.status === 'conectado' && !!this.socket;
  }

  private enviarBruto(m: ParaServidor): boolean {
    const s = this.socket;
    if (!s) return false;
    try {
      s.send(JSON.stringify(m));
      return true;
    } catch {
      return false;
    }
  }
  private enviar(m: ParaServidor): boolean {
    return this.conectado && this.enviarBruto(m);
  }

  // ---------- ações ----------
  /** Manda uma mensagem do chat. Devolve false se não houver conexão (nada é enviado). */
  enviarMensagem(m: Mensagem, destino: DestinoMsg = 'todos', para?: string): boolean {
    return this.enviar({ tipo: 'mensagem', mensagem: m, destino, ...(destino === 'jogador' && para ? { para } : {}) });
  }

  private aceitaFoto = false;
  /** Atualiza a ficha/resumo/retrato do jogador (também usados nas reconexões). Só envia se mudou. */
  definirPerfil(p: Perfil): void {
    if (p.ficha !== undefined) p = { ...p, ficha: fichaParaEnvio(p.ficha) };
    const novaFicha = p.ficha === undefined ? this.ultimaFicha : JSON.stringify(p.ficha);
    const mudou = novaFicha !== this.ultimaFicha || (p.retrato !== undefined && p.retrato !== this.perfil.retrato);
    const outraFoto = 'foto' in p && p.foto !== this.perfil.foto;
    this.perfil = { ...this.perfil, ...p };
    if (outraFoto && this.aceitaFoto) this.enviar({ tipo: 'fotoToken', dados: p.foto ?? null });
    this.ultimaFicha = novaFicha;
    if (mudou && this.perfil.ficha !== undefined && this.perfil.resumo) {
      this.enviar({ tipo: 'ficha', ficha: this.perfil.ficha, resumo: this.perfil.resumo, ...(this.perfil.retrato ? { retrato: this.perfil.retrato } : {}) });
    }
  }

  /** Mestre: altera PV/PM/condições de um jogador (valores absolutos). */
  alterarPontos(jogadorId: string, patch: PatchPontos): boolean {
    return this.enviar({ tipo: 'alterarPontos', jogadorId, ...patch });
  }

  /** Mestre: aprova ou recusa homebrew de um jogador (chaves "hb-id@atualizadoEm"). */
  decidirHomebrew(jogadorId: string, decisoes: Decisoes): boolean {
    return this.enviar({ tipo: 'homebrewDecisao', jogadorId, decisoes });
  }

  /** Jogador: ataca um alvo. O mestre calcula e decide. */
  atacar(p: EnvioAtaque): boolean {
    return this.enviar({ tipo: 'ataque', ...p });
  }
  /** Jogador: pede ao mestre o lançamento de uma magia. */
  lancarMagia(p: EnvioMagia): boolean {
    return this.enviar({ tipo: 'magia', ...p });
  }
  /** Mestre: manda o dano para o jogador revisar. */
  enviarDano(jogadorId: string, dano: PropostaDano): boolean {
    return this.enviar({ tipo: 'danoJogador', jogadorId, dano });
  }
  enviarDesfazer(jogadorId: string, id: string): boolean {
    return this.enviar({ tipo: 'danoDesfazer', jogadorId, id });
  }
  /** Jogador: o que entrou (ou a confirmação do desfazer). */
  responderDano(r: RespostaDano): boolean {
    return this.enviar({ tipo: 'danoResposta', ...r });
  }
  /** Mestre: cria ou atualiza o cartão de uma ação no chat da mesa. */
  enviarCartao(mensagem: Mensagem, mostrarAlvo: boolean): boolean {
    return this.enviar({ tipo: 'cartao', mensagem, mostrarAlvo });
  }

  /** Jogador: pede ao servidor as imagens da página atual (fundo e tokens) que ainda não tem. */
  private pedirSeFalta() {
    if (this.op.papel !== 'jogador') return;
    const ids = this.estado.mapa ? idsDeImagens(this.estado.mapa) : [];
    // pedidos de páginas que já ficaram para trás não valem mais
    for (const p of [...this.pedidas]) if (!ids.includes(p)) this.pedidas.delete(p);
    for (const id of ids) {
      if (this.estado.imagens[id] || this.pedidas.has(id)) continue;
      if (this.enviar({ tipo: 'pedirImagem', id })) this.pedidas.add(id);
    }
  }

  /** Mestre: define a página dos jogadores (só o público dela). `null` limpa. */
  definirMapa(pagina: PaginaPublica | null): boolean {
    return this.enviar({ tipo: 'mapa', pagina });
  }

  /** Mestre: envia o arquivo da imagem de fundo em partes. */
  enviarImagem(id: string, mime: string, bytes: Uint8Array): boolean {
    const partes = dividirEmPartes(bytes);
    if (!this.conectado || !partes.length) return false;
    return partes.every((dados, n) => this.enviar({ tipo: 'imagemParte', id, mime, n, total: partes.length, dados }));
  }

  iniciativa(acao: AcaoIniciativa, extra: { valor?: number; nome?: string; id?: string; token?: string; bonus?: number; estado?: EstadoIniciativa } = {}): boolean {
    // "próximo" diz de qual entrada e rodada está passando: clique duplo não pula o turno seguinte
    const ini = this.estado.iniciativa;
    const atual = acao === 'proximo' && ini.ativa ? ini.entradas[ini.turno] : undefined;
    return this.enviar({ tipo: 'iniciativa', acao, ...(atual ? { id: atual.id, valor: ini.rodada } : {}), ...extra });
  }

  /**
   * Jogador: move tokens seus. A tela já mostra o resultado na hora; o servidor confere o dono e a camada e, se recusar,
   * devolve a página como ela está (a tela volta).
   */
  moverTokens(pagina: string, movimentos: Movimento[]): boolean {
    if (!this.enviar({ tipo: 'moverTokens', pagina, movimentos })) return false;
    if (this.estado.mapa && this.estado.mapa.id === pagina) this.mudar({ mapa: aplicarMovimentos(this.estado.mapa, movimentos) });
    return true;
  }

  /**
   * Jogador: põe o token do próprio personagem no mapa (ou move o que já existe). O servidor decide e devolve a página;
   * `celulas` é o tamanho do personagem (1 = Médio).
   */
  colocarToken(pagina: string, x: number, y: number, celulas = 1, categoria?: string): boolean {
    return this.enviar({ tipo: 'colocarToken', pagina, x, y, celulas, ...(categoria ? { categoria } : {}) });
  }

  /** Jogador: abre ou fecha uma porta ao lado de um token seu. O servidor confere o alcance, a tranca e a permissão do mestre. */
  alternarPorta(pagina: string, id: string): boolean {
    return this.enviar({ tipo: 'alternarPorta', pagina, id });
  }

  /** Desenhos compartilhados ("Para todos"): cria, muda ou apaga. O servidor confere o dono (só o dono e o mestre mudam/apagam) e repassa a todos. */
  desenhos(pagina: string, op: OpDesenho): boolean {
    return this.enviar({ tipo: 'desenhos', pagina, ...opParaRede(op) });
  }

  /** Mestre: o que a playlist toca agora (`null` = nada). */
  definirAudio(estado: EstadoAudio | null): boolean {
    return this.enviar({ tipo: 'audio', estado });
  }

  /** Mestre: envia (ou reenvia) um arquivo aos jogadores de `para`. */
  enviarArquivo(id: string, nome: string, mime: string, para: string[], bytes: Uint8Array): boolean {
    if (!this.conectado || bytes.length > MAX_BYTES_ENVIO) return false;
    const partes = dividirEmPartes(bytes);
    return !!partes.length && partes.every((dados, n) => this.enviar({ tipo: 'envioParte', id, nome, mime, para, n, total: partes.length, dados }));
  }
  /** mestre: os livros da mesa mudaram com ela aberta (vale também para a próxima reconexão) */
  definirLivros(livros: LivroRede[]): void {
    if (JSON.stringify(livros) === JSON.stringify(this.op.livros ?? [])) return;
    this.op = { ...this.op, livros };
    this.enviar({ tipo: 'livros', livros });
  }
  /** "Esquecer este computador": apaga a ligação guardada e a da mesa aberta. */
  esquecerIdentidade(id: string): void {
    if (this.op.campanha) esquecerIdentidadeGuardada(this.op.campanha.id, id);
    this.enviar({ tipo: 'esquecerIdentidade', id });
  }
  apagarEnvio(id: string): boolean {
    return this.enviar({ tipo: 'envioApagar', id });
  }
  /** Jogador: pede o conteúdo de um arquivo recebido (uma vez só por conexão). */
  pedirEnvio(id: string): void {
    if (this.estado.arquivos[id] || this.enviosPedidos.has(id)) return;
    if (this.enviar({ tipo: 'pedirEnvio', id })) this.enviosPedidos.add(id);
  }
  liberarPlaylist(ids: string[]): boolean {
    return this.enviar({ tipo: 'playlistLiberar', ids });
  }
  publicarPlaylists(listas: ListaRede[]): boolean {
    return this.enviar({ tipo: 'playlistPublicar', listas });
  }
  comandoPlaylist(comando: ComandoPlaylist): boolean {
    return this.enviar({ tipo: 'playlistComando', comando });
  }

  /** Menu FX (só visual): o servidor confere e devolve a todos na página, inclusive a quem lançou. */
  lancarFx(l: LancamentoFx): boolean {
    return this.enviar({ tipo: 'fx', ...l });
  }
  /** Para um efeito contínuo; sem `id`, todos (só o mestre). */
  pararFx(id?: string): boolean {
    return this.enviar({ tipo: 'fxParar', ...(id ? { id } : {}) });
  }
  /** Mestre: os jogadores podem usar o FX. */
  permitirFx(jogadores: boolean): boolean {
    return this.enviar({ tipo: 'fxConfig', jogadores });
  }

  /** Ping no mapa (com `puxar`, só o mestre: leva a visão dos jogadores ao ponto). */
  pingMapa(pagina: string, x: number, y: number, puxar = false): boolean {
    return this.enviar({ tipo: 'pingMapa', pagina, x, y, ...(puxar ? { puxar: true } : {}) });
  }
}
