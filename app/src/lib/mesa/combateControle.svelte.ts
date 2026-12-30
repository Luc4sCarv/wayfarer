// Liga os motores do combate (combateMotor) às telas da mesa: quem ataca, a mira, a fila e o dano a revisar.
// A MesaJogador só entrega o ambiente; os componentes leem os campos daqui.
import { carregarMagias, catalogo } from '../conteudo';
import { emVolta, magiaDoCatalogo, modoDaMira, moldeDe, naArea, podeLancar, prepararLancamento, precisaDeToken, escolheNaArea, maximoDeAlvos, type Lancamento } from '../regras/magias/lancamento';
import type { Escolhas } from '../regras/magias/preparar';
import { alvosDoPedido, bloqueiosDaMagia, magiaAcaoDe, magiasPendentes, novoIdMagia, origens, sustentosDoToken, paraCelulas, podeEncerrar, previaDaMagia, testarAMao, type AcaoMagia, type AjusteDoMestre, type AmbienteMagia, type AplicacaoManual, type CenaMagia, type PedidoMagia, type Ponto, lancamentoDoPedido } from './combateMagia';
import { lancamentoDaAmeaca, magiasDaAmeaca, type DadoNoTexto, type MagiaDeAmeaca } from '../regras/magias/ameaca';
import type { PericiaResistencia } from '../regras/magias/tipos';
import type { Sustento } from '../regras/magias/sustento';
import { calcular } from '../regras/calculos';
import { sustentosDaFicha } from '../regras/danoFicha';
import { agravaDoCatalogo } from '../regras/magiaFicha';
import { fichaCaida } from '../regras/queda';
import type { Ficha } from '../regras/tipos';
import type { ClienteRede } from '../rede/cliente';
import type { EstadoRede } from '../rede/estado';
import type { AmeacaMestre } from './ameacas';
import { resumoDoAtaque, type CartaoAcao } from './cartaoAcao';
import { acertarUso, consumirNoAtaque, gastosNoAtaque, semResposta, voltaSeErrar } from '../regras/usosAtaque';
import { ataqueDaAmeaca, ataqueDaFicha } from './combateAtaque';
import { ataqueDeChamas } from './emChamas';
import { modoDaFicha } from '../escolhaRolagem.svelte';
import { chaveCombate, livroVazio, pendentesDoMestre, reavaliar, type LivroCombate, type PropostaDano } from './combateMestre';
import { MotorJogador, MotorMestre } from './combateMotor';
import { ameacaDoToken, ataqueEscondido, ataqueRolavelPorId, atacantesDoMestre, contaDaAmeaca, lerAlvo, lerAlvoMagia, alvoMagiaDaFicha, cenaMagia, opcoesDaAmeaca, opcoesDaFicha, type OpcaoAtaque } from './combateTela';
import type { Mensagem } from './chat';
import { reduzirTokens, todosTokens, type Token } from './tokens';
import { mudarPagina, type EstadoPaginas, type Pagina } from './paginas';

export interface AmbienteCombate {
  mesaId: string;
  ehMestre: boolean;
  /** mestre: todas as páginas */
  paginas(): EstadoPaginas;
  aplicarPaginas(p: EstadoPaginas): void;
  /** a página que está nesta tela */
  pagina(): Pagina;
  /** o que esta tela mostra (névoa e visão já aplicadas) */
  paginaVista(): Pagina;
  ameacas(): readonly AmeacaMestre[];
  redeSt(): EstadoRede;
  /** jogador: a ficha vinculada, lida do disco */
  ficha(): Ficha | null;
  salvarFicha(f: Ficha): void;
  jogadorDoToken(t: Token): { id: string } | undefined;
  daVez(): readonly string[];
  /** mestre: os tokens marcados no mapa */
  selecionados(): readonly string[];
  /** o token está numa iniciativa ativa (ajuste de resistência de algumas magias) */
  emCombate(pagina: string, token: string): boolean;
  /** ataque de quem está com 0 PV ou menos: pergunta antes, sem proibir */
  confirmarCaido(nome: string): Promise<boolean>;
  cartaoLocal(m: Mensagem): void;
  animar(c: CartaoAcao): void;
  aviso(texto: string): void;
}

/** Modo mira: quem ataca e com o quê; falta o alvo. */
export interface Mira {
  /** token de quem ataca (jogador: o dele, se estiver no mapa) */
  atacante: string | null;
  opcao: string;
  /** mestre: atacante escondido dos jogadores */
  oculto: boolean;
  /** mestre: a ameaça que ataca (o menu lateral é dela, mesmo sem token na página) */
  ameacaId?: string;
}

export interface Atacante {
  token: string | null;
  nome: string;
  opcoes: OpcaoAtaque[];
}

/** A magia sendo preparada: escolher aprimoramentos e depois mirar. A do jogador não gasta nada até o mestre aplicar. */
export interface Lancando {
  /** mestre: a magia é de uma ameaça (`magia` é a chave dela no bloco) */
  ameaca?: { id: string; token: string | null; nome: string; oculto: boolean; cd: number | null };
  /** área da ameaça: atingidos que o mestre tirou */
  fora?: string[];
  magia: string;
  escolhas: Escolhas;
  /** a magia vem deste item (poção, pergaminho, acessório, alquímico) */
  item?: string;
  /** o esotérico usado (chave da peça; '' = nenhum; ausente = o primeiro que serve) e o catalisador gasto */
  esoterico?: string;
  catalisador?: string;
  etapa: 'aprimorar' | 'mirar';
  /** tokens marcados (projéteis: um item por seta) */
  alvos: string[];
  /** área: o ponto fixado (px da página) e o que o mouse está apontando */
  ponto: Ponto | null;
  mouse: Ponto | null;
  /** página em que começou: trocou de página, cancela */
  pagina: string;
  /** id do pedido à espera da resposta do servidor: o painel só fecha quando ele aceita */
  enviando?: string;
  /** por que o último envio não passou */
  erro?: string;
}

/** o que o pedido leva além da magia */
const componentesDe = (l: Lancando) => ({
  ...(l.item ? { item: l.item } : {}), ...(l.esoterico !== undefined ? { esoterico: l.esoterico } : {}), ...(l.catalisador ? { catalisador: l.catalisador } : {}),
});

export interface PreviaMagia {
  cena: CenaMagia;
  /** quem seria atingido agora (com as setas de cada um) */
  atingidos: { token: string; setas: number; secundario: boolean; fora?: boolean }[];
  /** área: quem está dentro dela e pode ser escolhido (magias de "criaturas escolhidas") */
  naArea: string[];
  molde: ReturnType<typeof moldeDe>;
}

export class ControleCombate {
  lancando = $state.raw<Lancando | null>(null);
  magiasProntas = $state(false);
  livro = $state.raw<LivroCombate>(livroVazio());
  pendentes = $state.raw<readonly PropostaDano[]>([]);
  mira = $state.raw<Mira | null>(null);
  /** alvo sob o mouse (no mapa ou na lista): o anel dele acende */
  sobre = $state<string | null>(null);
  /** duplo clique num alvo: escolher o ataque no painel lateral */
  alvoEscolhido = $state.raw<string | null>(null);
  /** mestre: ameaças selecionadas por último (o alvo clicado não apaga quem ataca) */
  lembrados = $state.raw<string[]>([]);
  private mestre: MotorMestre | null = null;
  private jogador: MotorJogador | null = null;
  private conexao: ClienteRede | null = null;
  private parar: (() => void) | null = null;
  /** última ficha que cada jogador mandou: quem caiu continua com Defesa conhecida (o dano espera na fila) */
  private vistas = new Map<string, Ficha>();
  /** mestre: ações que ele confirmou na mão (não precisam de aviso: acabou de ver a conta) */
  private naMao = new Set<string>();
  private avisados = new Set<string>();

  /** jogador: o resultado do próprio ataque, uma vez */
  private avisarMeu(c: CartaoAcao) {
    const eu = this.meuToken();
    const nome = this.amb.ficha()?.nome.trim();
    const de = c.magia ? c.magia.cena.de : c.cena?.de;
    const meu = (!!eu && de === eu.id) || (!!nome && c.atacante === nome);
    if (!meu || this.avisados.has(c.id)) return;
    const texto = resumoDoAtaque(c);
    if (!texto) return;
    this.avisados.add(c.id);
    this.amb.aviso(texto);
  }

  constructor(private amb: AmbienteCombate) {}

  // ---------- poder pago por ataque (jogador) ----------
  /** o último estado visto de cada cartão meu, para não refazer a conta a cada mudança da mesa */
  private vistosUsos = new Map<string, string>();

  /** muda uma cópia da ficha e grava se `fn` disser que mudou */
  private mudarFicha(fn: (f: Ficha) => boolean) {
    const f = this.amb.ficha();
    if (!f) return;
    const copia = structuredClone($state.snapshot(f)) as Ficha;
    if (fn(copia)) this.amb.salvarFicha(copia);
  }

  /** O cartão voltou: recusado religa o botão; errou ou desfeito devolve o PM. Vale também depois de reconectar. */
  private acertarUsos(mensagens: readonly Mensagem[]) {
    const meus = this.amb.ficha()?.usosAtaque?.filter((u) => u.mesa && u.fase !== 'recusado' && u.fase !== 'desfeito');
    if (!meus?.length) return;
    for (const u of meus) {
      const m = mensagens.find((x) => x.id === `acao-${u.id}`);
      if (m?.tipo !== 'acao') continue;
      const visto = `${m.acao.estado}|${m.acao.acertou}`;
      if (this.vistosUsos.get(u.id) === visto) continue;
      this.vistosUsos.set(u.id, visto);
      this.mudarFicha((f) => acertarUso(f, u.id, m.acao, calcular(f, catalogo).pmMax.total));
    }
  }

  /** Passou o tempo e nenhum cartão apareceu: o servidor não aceitou o ataque. */
  private semCartao(id: string) {
    this.esperando.delete(id);
    this.mudarFicha((f) => semResposta(f, id, calcular(f, catalogo).pmMax.total));
  }

  // ---------- motores ----------
  /** Cria os motores para a conexão dada (o mestre sem rede passa null). Chamar antes de `rede.abrir()`. */
  ligar(rede: ClienteRede | null) {
    this.desligar();
    this.conexao = rede;
    if (rede) {
      if (!this.amb.ehMestre) rede.onmagiaresposta = (id, motivo) => this.respostaDoEnvio(id, motivo);
      rede.oncartao = (c) => {
        this.amb.animar(c);
        if (!this.amb.ehMestre) this.avisarMeu(c);
      };
      if (this.amb.ehMestre) this.parar = rede.assinar((e) => {
        for (const [id, f] of Object.entries(e.fichas)) this.vistas.set(id, f as Ficha);
      });
    }
    if (this.amb.ehMestre) {
      const chave = chaveCombate(this.amb.mesaId);
      void this.carregar();
      const m = new MotorMestre(rede, {
        lerAlvo: (pagina, token) => this.alvo(pagina, token),
        magia: this.ambienteMagia(),
        prontoMagia: () => this.carregar(),
        mudarToken: (pagina, token, patch) => this.mudarToken(pagina, token, patch),
        mudarPvDoToken: (pagina, token, pv) => this.mudarPv(pagina, token, pv),
        cartaoLocal: (msg) => {
          this.amb.cartaoLocal(msg);
          if (msg.tipo === 'acao' && msg.acao.animar) {
            this.amb.animar(msg.acao);
            // ataque resolvido sem o mestre confirmar (automático, ou o que ele mesmo lançou): diz como acabou
            if (!this.naMao.has(msg.acao.id) && !this.avisados.has(msg.acao.id)) {
              const texto = resumoDoAtaque(msg.acao, msg.acao.atacante);
              if (texto) {
                this.avisados.add(msg.acao.id);
                this.amb.aviso(texto);
              }
            }
          }
        },
        carregar: () => {
          try {
            return localStorage.getItem(chave);
          } catch {
            return null;
          }
        },
        salvar: (t) => {
          try {
            localStorage.setItem(chave, t);
          } catch {
            this.amb.aviso('Não foi possível salvar o combate (armazenamento cheio).');
          }
        },
      });
      this.mestre = m;
      this.livro = m.livro;
      m.onmudou = (l) => (this.livro = l);
    } else if (rede) {
      const j = new MotorJogador(rede, { ficha: () => this.amb.ficha(), salvarFicha: (f) => this.amb.salvarFicha(f), catalogo });
      this.jogador = j;
      j.onmudou = (p) => (this.pendentes = p);
      this.parar = rede.assinar((e) => this.acertarUsos(e.mensagens));
      void this.carregar();
    }
  }

  desligar() {
    if (this.conexao) this.conexao.oncartao = this.conexao.onmagiaresposta = null;
    for (const t of this.esperando.values()) clearTimeout(t);
    this.esperando.clear();
    this.parar?.();
    this.parar = null;
    this.conexao = null;
    this.mestre?.desligar();
    this.jogador?.desligar();
    this.mestre = null;
    this.jogador = null;
    this.pendentes = [];
    this.mira = null;
    this.alvoEscolhido = null;
    this.lancando = null;
    this.resolvendo = null;
  }

  /** pedidos de magia enviados e ainda sem resposta */
  private esperando = new Map<string, ReturnType<typeof setTimeout>>();
  /** O servidor passou o pedido ao mestre (`motivo` nulo) ou recusou. Recusado, o painel fica aberto com as escolhas. */
  private respostaDoEnvio(id: string, motivo: string | null) {
    clearTimeout(this.esperando.get(id));
    this.esperando.delete(id);
    const aberto = this.lancando?.enviando === id;
    if (motivo === null) {
      this.amb.aviso('Magia enviada ao mestre.');
      if (aberto) this.cancelarMagia();
    } else if (aberto) this.lancando = { ...this.lancando!, enviando: undefined, erro: motivo };
    else this.amb.aviso(motivo);
  }

  private carregar() {
    return carregarMagias().then(() => {
      this.magiasProntas = true;
    });
  }

  private fontes(paginaId: string) {
    const redeSt = this.amb.redeSt();
    return {
      pagina: this.amb.paginas().paginas.find((p) => p.id === paginaId) ?? null,
      ameacas: this.amb.ameacas(),
      jogadorDoToken: (t: Token) => {
        const id = this.amb.jogadorDoToken(t)?.id ?? (t.dono && this.vistas.has(t.dono) ? t.dono : null);
        return id ? { id, ficha: this.fichaDoJogador(id) } : null;
      },
      catalogo,
    };
  }
  private fichaDoJogador(id: string): Ficha | null {
    return (this.amb.redeSt().fichas[id] as Ficha | undefined) ?? this.vistas.get(id) ?? null;
  }

  private ambienteMagia(): AmbienteMagia {
    return {
      cat: catalogo,
      ficha: (id) => this.fichaDoJogador(id),
      cena: (pagina) => {
        const p = this.amb.paginas().paginas.find((x) => x.id === pagina);
        return p ? cenaMagia(p) : null;
      },
      alvo: (pagina, token) => {
        const i = lerAlvoMagia(this.fontes(pagina), token);
        return i && { ...i, emCombate: this.amb.emCombate(pagina, token) };
      },
      jogador: (id) => {
        const f = this.fichaDoJogador(id);
        return f ? alvoMagiaDaFicha(f, id, catalogo) : null;
      },
    };
  }

  private mudarToken(paginaId: string, tokenId: string, patch: { pv?: number; pmDelta?: number; condicoes?: string[]; condicoesMagia?: string[]; sustentos?: Sustento[] }) {
    this.amb.aplicarPaginas(
      mudarPagina(this.amb.paginas(), paginaId, (p) => {
        const t = todosTokens(p).find((x) => x.token.id === tokenId)?.token;
        if (!t) return p;
        let b = t.barras;
        if (patch.pv !== undefined && b.pv) b = { ...b, pv: { ...b.pv, v: patch.pv } };
        // PM da ameaça que lança (negativo) ou o de volta no desfazer, sem passar do máximo
        if (patch.pmDelta && b.pm) b = { ...b, pm: { ...b.pm, v: Math.max(0, Math.min(Math.max(b.pm.max, b.pm.v), b.pm.v + patch.pmDelta)) } };
        const barras = b !== t.barras ? { barras: b } : {};
        const cond = patch.condicoes ? { condicoes: patch.condicoes, condicoesMagia: patch.condicoesMagia ?? [], sustentos: patch.sustentos } : {};
        return reduzirTokens(p, { t: 'mudar', id: tokenId, patch: { ...barras, ...cond } });
      }),
    );
  }

  private alvo(paginaId: string, tokenId: string) {
    return lerAlvo(this.fontes(paginaId), tokenId);
  }

  private mudarPv(paginaId: string, tokenId: string, pv: number) {
    this.amb.aplicarPaginas(
      mudarPagina(this.amb.paginas(), paginaId, (p) => {
        const t = todosTokens(p).find((x) => x.token.id === tokenId)?.token;
        return t?.barras.pv ? reduzirTokens(p, { t: 'mudar', id: tokenId, patch: { barras: { ...t.barras, pv: { ...t.barras.pv, v: pv } } } }) : p;
      }),
    );
  }

  // ---------- mestre: confirmação ----------
  get fila() {
    return pendentesDoMestre(this.livro).map((a) => reavaliar(a, (pagina, token) => this.alvo(pagina, token)));
  }
  get filaMagia() {
    if (!this.magiasProntas) return [];
    const amb = this.ambienteMagia();
    return magiasPendentes(this.livro).map((acao) => ({ acao, alvos: previaDaMagia(acao, amb), bloqueios: bloqueiosDaMagia(this.livro, acao, amb) }));
  }
  ajustarMagia(id: string, indice: number, ajuste: AjusteDoMestre) {
    this.mestre?.ajustarMagia(id, indice, ajuste);
  }
  confirmar(id: string, automatico: boolean) {
    this.naMao.add(id);
    this.mestre?.confirmar(id, automatico);
    this.abrirSeManual(id);
  }
  recusar(id: string) {
    this.mestre?.recusar(id);
  }
  desfazer(id: string) {
    this.mestre?.desfazer(id);
  }
  configurar(c: Partial<Pick<LivroCombate, 'tudoAutomatico' | 'mostrarAlvo'>>) {
    this.mestre?.configurar(c);
  }
  encerrarCombate() {
    this.mestre?.encerrarCombate();
  }
  // ---------- mestre: resolver à mão e encerrar ----------
  /** a magia aberta no painel de resolver (`dado`: o que foi clicado no cartão) */
  resolvendo = $state.raw<{ id: string; dado?: DadoNoTexto } | null>(null);

  podeResolver(id: string): boolean {
    const a = magiaAcaoDe(this.livro, id);
    return this.amb.ehMestre && !!a && a.estado === 'aplicado' && !a.pai;
  }
  resolver(id: string, dado?: DadoNoTexto) {
    if (!this.podeResolver(id)) return;
    void this.carregar();
    this.resolvendo = { id, ...(dado ? { dado } : {}) };
  }
  acaoResolvendo(): AcaoMagia | null {
    const r = this.resolvendo;
    return r && this.magiasProntas && this.podeResolver(r.id) ? magiaAcaoDe(this.livro, r.id)! : null;
  }
  /** manual: o painel de resolver abre sozinho, é o passo que falta */
  private abrirSeManual(id: string) {
    const a = magiaAcaoDe(this.livro, id);
    if (a?.automacao === 'manual' && a.estado === 'aplicado') this.resolvendo = { id };
  }
  /**
   * Quem pode levar a aplicação à mão: os tokens com PV ou ficha na página da magia. Primeiro os que a mira apontou.
   * `marcado`: já vem marcado. A camada do Mestre não vem (só se ele a mirou), nem quem lança por estar selecionado no mapa.
   */
  alvosDoResolver(a: AcaoMagia) {
    const pagina = this.amb.paginas().paginas.find((p) => p.id === a.pedido.pagina);
    if (!pagina) return [];
    const amb = this.ambienteMagia();
    const lanca = a.pedido.atacanteToken;
    const marcados = this.amb.selecionados().filter((id) => id !== lanca);
    const pessoal = a.efeito.alcance === 'pessoal' && !a.efeito.area && lanca ? [lanca] : [];
    const sugeridos = new Set([...(a.sugeridos ?? pessoal), ...a.alvos.flatMap((x) => (x.incluido && x.token ? [x.token] : []))]);
    const reservados = new Set(a.reservados);
    // cartão salvo antes de `reservados`: vale a camada de agora
    const deFora = (id: string, camada: string) => reservados.has(id) || (!a.reservados && !a.ameaca && camada === 'mestre' && !!a.sugeridos?.includes(id));
    const lista = todosTokens(pagina).flatMap((x) => {
      const info = amb.alvo(pagina.id, x.token.id);
      if (!info || (!info.temFicha && info.pv === null && !sugeridos.has(x.token.id))) return [];
      return [{ token: x.token.id, nome: info.nome || x.token.nome || 'Sem nome', sugerido: sugeridos.has(x.token.id), selecionado: marcados.includes(x.token.id), marcado: sugeridos.size ? sugeridos.has(x.token.id) && !deFora(x.token.id, x.camada) : marcados.includes(x.token.id), oculto: x.camada === 'mestre', jogador: !!info.jogadorId, temFicha: info.temFicha, condicoes: info.condicoes }];
    });
    return lista.sort((x, y) => Number(y.sugerido) - Number(x.sugerido) || Number(y.marcado) - Number(x.marcado));
  }
  testarAMao(token: string, pericia: PericiaResistencia, cd: number) {
    const a = this.acaoResolvendo();
    return a ? testarAMao(a, token, pericia, cd, this.ambienteMagia()) : null;
  }
  aplicarAMao(m: AplicacaoManual) {
    const a = this.acaoResolvendo();
    if (a) this.mestre?.aplicarAMao(a.id, m);
  }
  podeEncerrar(id: string): boolean {
    return this.amb.ehMestre && this.magiasProntas && podeEncerrar(this.livro, id, this.ambienteMagia());
  }
  encerrar(id: string) {
    this.mestre?.encerrar(id);
  }
  /** De que magia veio cada condição do token (só o mestre tem o livro). */
  origens(tokenId: string) {
    if (!this.amb.ehMestre) return [];
    const pagina = this.amb.pagina();
    const t = todosTokens(pagina).find((x) => x.token.id === tokenId)?.token;
    if (!t) return [];
    const agrava = agravaDoCatalogo(catalogo);
    const jogador = this.fontes(pagina.id).jogadorDoToken(t);
    if (jogador) return jogador.ficha ? origens(this.livro, sustentosDaFicha(jogador.ficha, agrava)) : [];
    return origens(this.livro, sustentosDoToken(this.livro, pagina.id, t.id, { condicoes: t.condicoes, condicoesMagia: t.condicoesMagia ?? [], sustentos: t.sustentos }, agrava));
  }

  // ---------- mestre: a ameaça lança ----------
  /** As magias do bloco desta ameaça (vazio enquanto o livro carrega). */
  magiasDaAmeaca(ameacaId: string): MagiaDeAmeaca[] {
    const am = this.amb.ameacas().find((x) => x.id === ameacaId);
    if (!am || !this.amb.ehMestre) return [];
    if (!this.magiasProntas) {
      void this.carregar();
      return [];
    }
    return magiasDaAmeaca(am.dados, catalogo.magias);
  }
  /** As do token (botão direito nele): só as da aba Magias. */
  magiasDoToken(tokenId: string): MagiaDeAmeaca[] {
    const t = todosTokens(this.amb.pagina()).find((x) => x.token.id === tokenId)?.token;
    const am = t && ameacaDoToken(t, this.amb.ameacas());
    return am ? this.magiasDaAmeaca(am.id).filter((x) => x.daListaDeMagias) : [];
  }
  async abrirMagiaDaAmeaca(ameacaId: string, chave: string, tokenId: string | null, oculto = false) {
    await this.carregar();
    const am = this.amb.ameacas().find((x) => x.id === ameacaId);
    if (!this.amb.ehMestre || !am || !this.magiasDaAmeaca(ameacaId).some((x) => x.chave === chave)) return;
    const pagina = this.amb.pagina();
    const t = tokenId ? todosTokens(pagina).find((x) => x.token.id === tokenId)?.token : undefined;
    this.mira = null;
    this.alvoEscolhido = null;
    this.resolvendo = null;
    this.lancando = { magia: chave, escolhas: {}, etapa: 'aprimorar', alvos: [], ponto: null, mouse: null, pagina: pagina.id, fora: [], ameaca: { id: ameacaId, token: t?.id ?? null, nome: t?.nome || am.dados.nome, oculto, cd: null } };
  }
  /** Troca o token que lança, corrige a CD ou marca "oculto". */
  mudarAmeaca(p: Partial<NonNullable<Lancando['ameaca']>>) {
    const l = this.lancando;
    if (!l?.ameaca) return;
    let ameaca = { ...l.ameaca, ...p };
    if (p.token !== undefined) {
      const t = p.token ? todosTokens(this.amb.pagina()).find((x) => x.token.id === p.token)?.token : undefined;
      ameaca = { ...ameaca, nome: t?.nome || this.amb.ameacas().find((x) => x.id === ameaca.id)?.dados.nome || ameaca.nome };
    }
    this.lancando = { ...l, ameaca, erro: '' };
  }
  private magiaDaAmeaca(l: Lancando): MagiaDeAmeaca | null {
    return (l.ameaca && this.magiasDaAmeaca(l.ameaca.id).find((x) => x.chave === l.magia)) || null;
  }
  private tokenDaAmeaca(l: Lancando): Token | undefined {
    return l.ameaca?.token ? todosTokens(this.amb.pagina()).find((x) => x.token.id === l.ameaca!.token)?.token : undefined;
  }
  /** Os tokens desta página ligados à ameaça que está lançando. */
  tokensQueLancam(): Token[] {
    const id = this.lancando?.ameaca?.id;
    return todosTokens(this.amb.pagina())
      .map((x) => x.token)
      .filter((t) => ameacaDoToken(t, this.amb.ameacas())?.id === id);
  }
  /** Quem lança: o token da ameaça, ou o do jogador. */
  conjurador(): Token | undefined {
    const l = this.lancando;
    return l?.ameaca ? this.tokenDaAmeaca(l) : this.meuToken();
  }
  /** A página sobre a qual se mira (a ameaça enxerga tudo o que o mestre enxerga). */
  private cenaDaMira(): CenaMagia {
    return cenaMagia(this.lancando?.ameaca ? this.amb.pagina() : this.amb.paginaVista());
  }
  /** O lançamento ainda pode continuar? (perder a conexão solta a do jogador) */
  podeSeguir(): boolean {
    return this.lancando?.ameaca ? this.amb.ehMestre : this.podeConjurar();
  }
  /** Área da ameaça: clique em quem está dentro tira ou devolve. */
  alternarAtingido(tokenId: string) {
    const l = this.lancando;
    if (!l?.ameaca) return;
    const reservado = !!this.cenaDaMira().tokens.find((t) => t.id === tokenId)?.reservado;
    const lista = reservado ? l.alvos : (l.fora ?? []);
    const nova = lista.includes(tokenId) ? lista.filter((x) => x !== tokenId) : [...lista, tokenId];
    this.lancando = { ...l, ...(reservado ? { alvos: nova } : { fora: nova }), erro: '' };
  }
  private confirmarDaAmeaca(l: Lancando, lanc: Lancamento, previa: PreviaMagia | null): boolean {
    const x = this.magiaDaAmeaca(l);
    if (!x || !this.mestre) return false;
    const e = lanc.preparo.efeito;
    const modo = modoDaMira(e);
    const t = this.tokenDaAmeaca(l);
    const validos = new Set(previa?.atingidos.map((a) => a.token));
    const alvos = modo === 'alvos' || modo === 'area' ? l.alvos.filter((id) => validos.has(id)) : [];
    const ponto = modo === 'area' ? l.ponto : null;
    const id = novoIdMagia();
    const pagina = this.amb.pagina();
    const motivo = this.mestre.lancarDaAmeaca(
      { id, jogadorId: '', nome: l.ameaca!.nome, pagina: l.pagina, magia: lanc.magia.id, escolhas: l.escolhas, alvos, ...(ponto ? { ponto } : {}), ...(t ? { atacanteToken: t.id } : {}), ...(l.fora?.length ? { fora: l.fora } : {}) },
      { lanc, texto: x.texto, oculto: ataqueEscondido(pagina, t?.id ?? null, this.amb.paginas().jogadoresId, l.ameaca!.oculto), pmDoToken: t?.barras.pm?.v ?? null },
    );
    if (motivo) {
      this.lancando = { ...l, erro: motivo };
      return false;
    }
    this.cancelarMagia();
    this.abrirSeManual(id);
    return true;
  }

  podeDesfazer(id: string): boolean {
    const m = magiaAcaoDe(this.livro, id);
    if (m) return m.estado === 'aplicado';
    const a = this.livro.acoes.find((x) => x.id === id);
    // ataque que errou não tem dano para devolver
    return !!a && a.acerto !== false && (a.estado === 'aplicado' || a.estado === 'aguardando_jogador');
  }
  /** o dano desta ação (ou o desfazer dela) espera o jogador voltar */
  naFila(id: string): boolean {
    const m = magiaAcaoDe(this.livro, id);
    if (m) {
      const esperando = [{ ...m.conjurador, jogadorId: m.pedido.jogadorId }, ...m.alvos].filter((x) => x.jogadorId && (x.estado === 'aguardando_jogador' || x.desfazerPendente));
      return esperando.some((x) => !this.amb.redeSt().jogadores.some((j) => j.id === x.jogadorId));
    }
    const a = this.livro.acoes.find((x) => x.id === id);
    if (!a?.alvoJogadorId || (a.estado !== 'aguardando_jogador' && !a.desfazerPendente)) return false;
    return !this.amb.redeSt().jogadores.some((j) => j.id === a.alvoJogadorId);
  }

  // ---------- jogador: revisar o dano ----------
  conta(id: string) {
    return this.jogador?.conta(id) ?? null;
  }
  aceitar(id: string, valor?: number) {
    this.jogador?.aceitar(id, valor);
  }

  // ---------- quem ataca e quem pode ser atacado ----------
  private tokens(): Token[] {
    return todosTokens(this.amb.paginaVista()).map((x) => x.token);
  }
  private meuToken(): Token | undefined {
    return this.tokens().find((t) => t.meu === true);
  }

  /** O jogador só ataca conectado (o mestre é quem resolve); o mestre ataca sempre. */
  podeAtacar(): boolean {
    if (this.amb.ehMestre) return true;
    return !!this.jogador && this.amb.redeSt().status === 'conectado' && !!this.amb.ficha();
  }

  private atacanteDoToken(tokenId: string | null): Atacante | null {
    if (!this.amb.ehMestre) {
      const f = this.amb.ficha();
      const meu = this.meuToken();
      return f ? { token: meu?.id ?? null, nome: f.nome.trim() || meu?.nome || 'Meu personagem', opcoes: opcoesDaFicha(f, catalogo) } : null;
    }
    const t = this.tokens().find((x) => x.id === tokenId);
    const am = t && ameacaDoToken(t, this.amb.ameacas());
    return t && am ? { token: t.id, nome: t.nome || am.dados.nome, opcoes: opcoesDaAmeaca(am, { condicoes: t.condicoes, cat: catalogo }) } : null;
  }

  /** Quem pode agir contra `alvo` (null = ainda sem alvo). Mais de um = perguntar. */
  atacantes(alvo: string | null): Atacante[] {
    if (!this.podeAtacar()) return [];
    if (!this.amb.ehMestre) {
      const a = this.atacanteDoToken(null);
      return a && a.opcoes.length && a.token !== alvo ? [a] : [];
    }
    return atacantesDoMestre(this.tokens(), this.amb.ameacas(), this.lembrados, this.amb.daVez(), alvo).map((t) => this.atacanteDoToken(t.id)!);
  }

  atacanteDaMira(): Atacante | null {
    return this.mira ? this.atacanteDoToken(this.mira.atacante) : null;
  }

  /** Tokens que dá para atacar: os que a tela mostra, menos o atacante (mestre: só quem tem ficha; jogador: menos os dele). */
  alvos(atacante: string | null): Token[] {
    const pagina = this.amb.paginaVista();
    if (!this.amb.ehMestre) {
      return todosTokens(pagina)
        .filter((x) => x.camada !== 'mestre' && x.token.meu !== true)
        .map((x) => x.token);
    }
    return this.tokens().filter((t) => t.id !== atacante && !!this.alvo(pagina.id, t.id));
  }

  /** todos os tokens que a tela mostra (o popup da mira foge deles) */
  tokensNaTela(): Token[] {
    return todosTokens(this.amb.paginaVista()).map((x) => x.token);
  }

  /** o nome de quem vai atacar, se estiver caído (jogador: pela ficha; mestre: pela marca do token) */
  private nomeSeCaido(atacante: string | null): string | null {
    if (this.amb.ehMestre) {
      const t = this.tokens().find((x) => x.id === atacante);
      return t?.caido ? t.nome || 'O atacante' : null;
    }
    const f = this.amb.ficha();
    return f && fichaCaida(f, calcular(f, catalogo).pvMax.total) ? f.nome.trim() || 'Seu personagem' : null;
  }

  // ---------- atacar ----------
  mirar(atacante: string | null, opcao: string, oculto = false, ameacaId?: string) {
    this.alvoEscolhido = null;
    this.lancando = null;
    this.mira = { atacante, opcao, oculto, ...(ameacaId ? { ameacaId } : {}) };
  }
  cancelarMira() {
    this.mira = null;
    this.sobre = null;
  }

  // ---------- magia (jogador) ----------
  /** Magias da mesa: só o jogador conectado, com ficha (as das ameaças ficam para depois). */
  podeConjurar(): boolean {
    return !this.amb.ehMestre && this.podeAtacar();
  }

  /** As magias da ficha que vão para a mesa (as do livro). Vazio enquanto o livro carrega. */
  magiasDaFicha(): { id: string; nome: string }[] {
    const f = this.amb.ficha();
    if (!f || !this.magiasProntas || !this.podeConjurar()) return [];
    return calcular(f, catalogo).magias.filter((m) => podeLancar(magiaDoCatalogo(catalogo, m.id))).map((m) => ({ id: m.id, nome: m.nome }));
  }

  /** Começa o lançamento: abre os aprimoramentos. `alvo`: o token do botão direito, já marcado. */
  async abrirMagia(magia: string, alvo?: string) {
    await this.carregar();
    if (!this.podeConjurar()) return this.amb.aviso('Conecte-se à mesa para lançar magias.');
    if (!podeLancar(magiaDoCatalogo(catalogo, magia))) return this.amb.aviso('Essa magia não é do livro: mostre o texto no chat.');
    const t = alvo ? this.tokens().find((x) => x.id === alvo) : undefined;
    this.mira = null;
    this.alvoEscolhido = null;
    this.lancando = { magia, escolhas: {}, etapa: 'aprimorar', alvos: t ? [t.id] : [], ponto: t ? { x: t.x, y: t.y } : null, mouse: null, pagina: this.amb.pagina().id };
  }

  /** "Usar" de um item: o mesmo painel e o mesmo caminho das magias. */
  async abrirItem(item: string, magia: string) {
    await this.carregar();
    if (!this.podeConjurar()) return this.amb.aviso('Conecte-se à mesa para usar itens nela.');
    const f = this.amb.ficha();
    if (!f || !lancamentoDoPedido(f, catalogo, { magia, escolhas: {}, item })) return this.amb.aviso('Este item não dá para usar agora.');
    this.mira = null;
    this.alvoEscolhido = null;
    this.lancando = { magia, item, escolhas: {}, etapa: 'aprimorar', alvos: [], ponto: null, mouse: null, pagina: this.amb.pagina().id };
  }

  cancelarMagia() {
    this.lancando = null;
    this.sobre = null;
  }

  lancamento(): (Lancamento & { dadosDoBloco?: boolean }) | null {
    const l = this.lancando;
    if (!l || !this.magiasProntas) return null;
    if (l.ameaca) {
      const am = this.amb.ameacas().find((x) => x.id === l.ameaca!.id);
      const x = this.magiaDaAmeaca(l);
      if (!am || !x) return null;
      const t = this.tokenDaAmeaca(l);
      return lancamentoDaAmeaca(x, { condicoes: t?.condicoes ?? [], livro: am.livroARisca !== false, pm: t?.barras.pm?.v ?? null, ...(l.ameaca.cd !== null ? { cd: l.ameaca.cd } : {}) }, catalogo, l.escolhas);
    }
    const f = this.amb.ficha();
    return f ? lancamentoDoPedido(f, catalogo, l) : null;
  }

  mudarMagia(p: Partial<Lancando>) {
    if (!this.lancando || this.lancando.enviando) return;
    // mexer na escolha ou na área apaga o motivo da recusa; só passar o mouse, não
    this.lancando = { ...this.lancando, ...(p.escolhas || p.ponto !== undefined || p.etapa || p.esoterico !== undefined || p.catalisador !== undefined ? { erro: '' } : {}), ...p };
    if (p.escolhas) {
      const e = this.lancamento()?.preparo.efeito;
      if (e) this.lancando = { ...this.lancando, alvos: this.lancando.alvos.slice(0, Math.min(maximoDeAlvos(e), 60)) };
    }
  }

  meuTokenNoMapa(): Token | undefined {
    return this.meuToken();
  }

  /** O que a magia pegaria agora, pela mesma conta que o mestre vai fazer. */
  previaDoLancamento(): PreviaMagia | null {
    const l = this.lancando;
    const lanc = this.lancamento();
    if (!l || !lanc) return null;
    const e = lanc.preparo.efeito;
    const real = this.cenaDaMira();
    // para a ameaça, aliado é quem não é de jogador, e nada se esconde dela
    const cena = l.ameaca ? { ...real, tokens: real.tokens.map((t) => ({ ...t, aliado: !t.aliado, oculto: false })) } : real;
    const meu = this.conjurador();
    const ponto = l.ponto ?? l.mouse;
    const pedido: PedidoMagia = { id: 'mg', jogadorId: '', nome: '', pagina: l.pagina, magia: l.magia, escolhas: l.escolhas, ...componentesDe(l), alvos: l.alvos, ...(ponto ? { ponto } : {}), ...(meu ? { atacanteToken: meu.id } : {}) };
    const q = alvosDoPedido(e, pedido, cena);
    const conjurador = cena.tokens.find((t) => t.id === meu?.id);
    const molde = modoDaMira(e) === 'area' ? moldeDe(e, ponto ? paraCelulas(ponto, cena) : null, conjurador, cena.metrosPorCelula) : null;
    const dentro = molde ? naArea(e, molde, cena.tokens) : [];
    const atingidos = q.alvos.flatMap((x) => (x.token ? [{ token: x.token, setas: x.setas, secundario: false }] : []));
    if (e.secundario) {
      const pegos = new Set(atingidos.map((x) => x.token));
      for (const a of [...atingidos]) {
        for (const id of emVolta(e, a.token, cena.tokens, cena.metrosPorCelula)) {
          if (!pegos.has(id)) atingidos.push({ token: id, setas: 0, secundario: true });
          pegos.add(id);
        }
      }
    }
    const fora = (token: string) => !!l.ameaca && ((!!real.tokens.find((t) => t.id === token)?.reservado && !l.alvos.includes(token)) || !!l.fora?.includes(token));
    return { cena, atingidos: atingidos.map((a) => (fora(a.token) ? { ...a, fora: true } : a)), naArea: molde && escolheNaArea(e) ? dentro : [], molde };
  }

  /** Clique num token durante a mira: marca, desmarca ou soma uma seta. */
  marcarAlvo(tokenId: string) {
    const l = this.lancando;
    const e = this.lancamento()?.preparo.efeito;
    if (!l || !e || l.enviando) return;
    const max = Math.min(maximoDeAlvos(e), 60);
    let alvos: string[];
    if ((e.projeteis ?? 0) > 1) alvos = l.alvos.length >= max ? l.alvos : [...l.alvos, tokenId];
    else if (l.alvos.includes(tokenId)) alvos = l.alvos.filter((x) => x !== tokenId);
    else if (max === 1) alvos = [tokenId];
    else alvos = l.alvos.length >= max ? l.alvos : [...l.alvos, tokenId];
    this.lancando = { ...l, alvos, erro: '' };
  }
  /** tira uma marca (ou uma seta) */
  desmarcarAlvo(tokenId: string) {
    const l = this.lancando;
    if (!l || l.enviando) return;
    const i = l.alvos.lastIndexOf(tokenId);
    if (i >= 0) this.lancando = { ...l, alvos: l.alvos.filter((_, k) => k !== i), erro: '' };
  }

  /** Por que ainda não dá para lançar ('' = dá). */
  faltaParaLancar(): string {
    const l = this.lancando;
    const lanc = this.lancamento();
    if (!l || !lanc) return 'Carregando…';
    if (lanc.bloqueios.length) return lanc.bloqueios.join(' ');
    const e = lanc.preparo.efeito;
    if (precisaDeToken(e) && !this.conjurador()) return l.ameaca ? 'Escolha o token que lança: a área começa nele.' : 'Coloque o seu token no mapa: a área começa nele.';
    const modo = modoDaMira(e);
    if (l.etapa === 'aprimorar') return '';
    const previa = this.previaDoLancamento();
    if (modo === 'area') {
      if (!previa?.molde || (!l.ponto && !(precisaDeToken(e) && previa.molde.alvo === undefined))) return 'Clique no mapa para posicionar a área.';
      if (escolheNaArea(e) && !previa.atingidos.length) return 'Escolha quem é atingido.';
    }
    if (modo === 'alvos' && !previa?.atingidos.length && lanc.preparo.automacao !== 'manual') return 'Clique em quem vai receber a magia.';
    return '';
  }

  /** Manda o pedido ao mestre. Nada é gasto aqui; o painel espera o servidor responder. */
  confirmarLancamento(): boolean {
    const l = this.lancando;
    const lanc = this.lancamento();
    const previa = this.previaDoLancamento();
    if (!l || !lanc || l.enviando || this.faltaParaLancar()) return false;
    if (l.ameaca) return this.confirmarDaAmeaca(l, lanc, previa);
    if (!this.jogador) return false;
    const e = lanc.preparo.efeito;
    const modo = modoDaMira(e);
    const meu = this.meuToken();
    // só o que a tela mostra como atingido vai no pedido
    const validos = new Set(previa?.atingidos.map((x) => x.token));
    const marcados = modo === 'alvos' || (modo === 'area' && escolheNaArea(e)) ? l.alvos.filter((id) => validos.has(id)) : [];
    const ponto = modo === 'area' ? l.ponto : null;
    const id = this.jogador.lancar({ pagina: l.pagina, magia: l.magia, escolhas: l.escolhas, ...componentesDe(l), alvos: marcados, ...(ponto ? { ponto } : {}), ...(meu ? { atacanteToken: meu.id } : {}) });
    if (!id) {
      this.lancando = { ...l, erro: 'Sem conexão com a mesa: a magia não foi enviada.' };
      return false;
    }
    this.lancando = { ...l, enviando: id, erro: '' };
    this.esperando.set(id, setTimeout(() => this.respostaDoEnvio(id, 'A mesa não respondeu. Confira o chat antes de lançar de novo.'), 8000));
    return true;
  }

  /** Há de quem ler PV e defesas (ameaça com ficha, ou jogador cuja ficha chegou). */
  podeQueimar(tokenId: string): boolean {
    return this.amb.ehMestre && !!this.mestre && !!this.alvo(this.amb.pagina().id, tokenId);
  }
  /** Em Chamas, início do turno, a pedido do mestre: rola o 1d6 de fogo e aplica como um dano do combate. */
  queimar(tokenId: string, nome: string): boolean {
    if (!this.podeQueimar(tokenId)) return false;
    const pagina = this.amb.pagina();
    this.mestre!.atacarComAmeaca({
      nome, atacanteId: tokenId, pagina: pagina.id, alvo: tokenId, ataque: ataqueDeChamas(),
      oculto: ataqueEscondido(pagina, tokenId, this.amb.paginas().jogadoresId, false),
    });
    return true;
  }

  /** O caminho único: ficha, bloco da ameaça, botão direito e duplo clique terminam aqui. */
  atacar(alvo: string, atacante: string | null, opcao: string, oculto = false, confirmado = false): boolean {
    this.mira = null;
    this.alvoEscolhido = null;
    const caido = confirmado ? null : this.nomeSeCaido(atacante);
    if (caido !== null) {
      void this.amb.confirmarCaido(caido).then((ok) => ok && this.atacar(alvo, atacante, opcao, oculto, true));
      return true;
    }
    const pagina = this.amb.pagina();
    if (!this.amb.ehMestre) {
      const f = this.amb.ficha();
      const d = f && calcular(f, catalogo);
      const a = d?.ataques.find((x) => x.chave === opcao);
      if (!f || !d || !a || !this.jogador) return false;
      if (a.indisponivel) {
        this.amb.aviso(a.indisponivel);
        return false;
      }
      // o que vale para um ataque só: o cartão diz o que volta se errar
      const gastos = gastosNoAtaque(f, a.interruptores, d.interruptores, a.pericia);
      const id = this.jogador.atacar(pagina.id, alvo, ataqueDaFicha(a, f, catalogo, Math.random, modoDaFicha(), voltaSeErrar(gastos)), this.meuToken()?.id);
      if (id && gastos.length) {
        this.mudarFicha((x) => !!consumirNoAtaque(x, gastos, id, a.nome, true, a.harmonizada ? { id: a.harmonizada, pmMax: d.pmMax.total } : undefined));
        this.esperando.set(id, setTimeout(() => this.semCartao(id), 8000));
      }
      const gasto = gastos.length ? ` ${gastos.map((b) => b.fonte).join(', ')} desligou: valia para este ataque.` : '';
      this.amb.aviso(id ? `Ataque enviado ao mestre.${gasto}` : 'Sem conexão com a mesa: o ataque não foi enviado.');
      return !!id;
    }
    const t = this.tokens().find((x) => x.id === atacante);
    const am = t && ameacaDoToken(t, this.amb.ameacas());
    const at = am && ataqueRolavelPorId(am, opcao);
    if (!this.mestre || !t || !am || !at) return false;
    if (!this.alvo(pagina.id, alvo)) {
      this.amb.aviso('Esse alvo não tem ficha: não há Defesa para comparar.');
      return false;
    }
    const comCondicoes = contaDaAmeaca(am, t.condicoes, catalogo).ataque(at, at.alcance === 'distancia');
    this.mestre.atacarComAmeaca({
      nome: t.nome || am.dados.nome,
      atacanteId: t.id,
      atacanteToken: t.id,
      pagina: pagina.id,
      alvo,
      ataque: ataqueDaAmeaca(comCondicoes.ataque, Math.random, at.alcance === 'distancia', comCondicoes.nota),
      oculto: ataqueEscondido(pagina, t.id, this.amb.paginas().jogadoresId, oculto),
    });
    return true;
  }
}
