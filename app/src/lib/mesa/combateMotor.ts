// Motor do combate: liga o livro do mestre e a ficha do jogador à rede. As telas só chamam os métodos e desenham `livro`/`pendentes`.
import { calcular } from '../regras/calculos';
import { calcularDano, type ContaDano } from '../regras/combate';
import { aplicarDanoNaFicha, desfazerDanoNaFicha, registroDe } from '../regras/danoFicha';
import { defesasDaFicha } from '../regras/defesasFicha';
import type { Sustento } from '../regras/magias/sustento';
import type { Catalogo, Ficha } from '../regras/tipos';
import type { ClienteRede } from '../rede/cliente';
import type { Mensagem } from './chat';
import type { AtaqueDeclarado } from './combateAtaque';
import * as magia from './combateMagia';
import { gastarNoTeste } from '../regras/usosAtaque';
import { agravaDoCatalogo, aplicarMagiaNaFicha, contaDaMagiaNaFicha } from '../regras/magiaFicha';
import * as livro from './combateMestre';
import type { Efeito, LivroCombate, Passo, PedidoAtaque, PropostaDano } from './combateMestre';

export const novoIdAcao = (): string => `ac${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export interface AmbienteMestre {
  lerAlvo: livro.LerAlvo;
  /** o que o mestre sabe para resolver magias (ausente = sem magias) */
  magia?: magia.AmbienteMagia;
  /** o livro de magias é carregado sob demanda: espera por ele antes de resolver um pedido */
  prontoMagia?(): Promise<void>;
  /** magia numa ameaça: PV e condições do token */
  mudarToken?(pagina: string, token: string, patch: { pv?: number; pmDelta?: number; condicoes?: string[]; condicoesMagia?: string[]; sustentos?: Sustento[] }): void;
  /** grava o PV na barra do token da ameaça */
  mudarPvDoToken(pagina: string, token: string, pv: number): void;
  /** mesa sem rede (ou caída): o cartão vai para o chat local */
  cartaoLocal(mensagem: Mensagem): void;
  carregar(): string | null;
  salvar(texto: string): void;
}

export class MotorMestre {
  private estado: LivroCombate;
  private parar: (() => void) | null = null;
  private combateAtivo = false;
  private conectado = false;
  private presentes = new Set<string>();
  /** chamado a cada mudança do livro */
  onmudou: ((l: LivroCombate) => void) | null = null;

  constructor(private rede: ClienteRede | null, private amb: AmbienteMestre) {
    this.estado = livro.livroDeJson(amb.carregar());
    if (!rede) return;
    rede.onataque = (p) => this.aplicar(livro.receberPedido(this.estado, { ...p, atacanteId: p.jogadorId! }, this.amb.lerAlvo));
    rede.ondanoresposta = (jogadorId, r) => this.aplicar(magia.acaoDaProposta(r.id) ? magia.respostaDaMagia(this.estado, jogadorId, r) : livro.respostaDoJogador(this.estado, jogadorId, r));
    rede.onmagia = (p) => {
      const resolver = () => {
        if (amb.magia) this.aplicar(magia.receberMagia(this.estado, p, amb.magia));
      };
      if (amb.prontoMagia) void amb.prontoMagia().then(resolver);
      else resolver();
    };
    // a ficha chega quando o jogador entra (e a cada mudança): reenviar é inofensivo
    rede.onfichajogador = (jogadorId) => this.executar(livro.reenviarPendentes(this.estado, jogadorId));
    this.parar = rede.assinar((e) => {
      if (this.combateAtivo && !e.iniciativa.ativa && e.status === 'conectado') this.encerrarCombate();
      if (e.status === 'conectado') this.combateAtivo = e.iniciativa.ativa;
      // quem acabou de aparecer (ou todos, quando o próprio mestre voltou) recebe o que ficou na fila
      const agora = new Set(e.status === 'conectado' ? e.jogadores.filter((j) => j.papel === 'jogador').map((j) => j.id) : []);
      const novos = [...agora].filter((id) => !this.conectado || !this.presentes.has(id));
      this.conectado = e.status === 'conectado';
      this.presentes = agora;
      for (const id of novos) this.executar(livro.reenviarPendentes(this.estado, id));
    });
  }

  get livro(): LivroCombate {
    return this.estado;
  }

  private guardar(l: LivroCombate) {
    if (l === this.estado) return;
    this.estado = l;
    this.amb.salvar(JSON.stringify(l));
    this.onmudou?.(l);
  }

  private aplicar(p: Passo) {
    this.guardar(p.livro);
    this.executar(p.efeitos);
  }

  private executar(efeitos: Efeito[]) {
    for (const e of efeitos) {
      if (e.tipo === 'pvToken') this.amb.mudarPvDoToken(e.pagina, e.token, e.pv);
      else if (e.tipo === 'tokenMagia') this.amb.mudarToken?.(e.pagina, e.token, e);
      else if (e.tipo === 'cartao') {
        // dano de condição num token escondido: o cartão levaria o nome dele aos jogadores, então fica só aqui
        const escondido = e.mensagem.tipo === 'acao' && !!e.mensagem.acao.condicao && !!e.mensagem.acao.oculto;
        if (escondido || !this.rede?.enviarCartao(e.mensagem, this.estado.mostrarAlvo)) this.amb.cartaoLocal(e.mensagem);
      } else if (this.rede?.atual.jogadores.some((j) => j.id === e.jogadorId)) {
        // offline: continua no livro e vai quando o jogador voltar
        if (e.tipo === 'enviarDano') this.rede.enviarDano(e.jogadorId, e.proposta);
        else this.rede.enviarDesfazer(e.jogadorId, e.id);
      }
    }
  }

  private ehMagia(id: string) {
    return !!magia.magiaAcaoDe(this.estado, id);
  }
  confirmar(id: string, automatico = false) {
    if (this.ehMagia(id)) {
      if (this.amb.magia) this.aplicar(magia.confirmarMagia(this.estado, id, this.amb.magia, Math.random, automatico));
    } else this.aplicar(livro.confirmar(this.estado, id, this.amb.lerAlvo, automatico));
  }
  recusar(id: string) {
    this.aplicar(this.ehMagia(id) ? magia.recusarMagia(this.estado, id) : livro.recusar(this.estado, id));
  }
  desfazer(id: string) {
    if (!this.ehMagia(id)) return void this.aplicar(livro.desfazer(this.estado, id, this.amb.lerAlvo));
    if (!this.amb.magia) return;
    // uma de cada vez: cada uma lê o token já com a anterior desfeita
    for (const f of magia.filhasDe(this.estado, id)) this.aplicar(magia.desfazerMagia(this.estado, f.id, this.amb.magia));
    this.aplicar(magia.desfazerMagia(this.estado, id, this.amb.magia));
  }
  /** "Encerrar magia": tira o que ela pôs. */
  encerrar(id: string) {
    if (this.amb.magia) this.aplicar(magia.encerrarMagia(this.estado, id, this.amb.magia));
  }
  /** O mestre aplica à mão o que a magia faz. */
  aplicarAMao(id: string, m: magia.AplicacaoManual) {
    if (this.amb.magia) this.aplicar(magia.aplicarAMao(this.estado, id, m, this.amb.magia));
  }
  /** A ameaça lança, sem confirmação. Devolve o motivo quando não dá ('' = lançada). */
  lancarDaAmeaca(p: magia.PedidoMagia, x: magia.LancamentoDaAmeaca): string {
    if (!this.amb.magia) return 'As magias ainda estão carregando.';
    const r = magia.lancarDaAmeaca(this.estado, p, x, this.amb.magia);
    this.aplicar(r);
    return r.motivo ?? '';
  }
  ajustarMagia(id: string, indice: number, ajuste: Parameters<typeof magia.ajustarAlvo>[3]) {
    this.aplicar(magia.ajustarAlvo(this.estado, id, indice, ajuste));
  }
  atacarComAmeaca(p: Omit<PedidoAtaque, 'id' | 'jogadorId'> & { id?: string }): string {
    const id = p.id ?? novoIdAcao();
    this.aplicar(livro.atacarComAmeaca(this.estado, { ...p, id, jogadorId: null }, this.amb.lerAlvo));
    return id;
  }
  configurar(c: Partial<Pick<LivroCombate, 'tudoAutomatico' | 'mostrarAlvo'>>) {
    this.guardar({ ...this.estado, ...c });
  }
  encerrarCombate() {
    this.guardar(livro.encerrarCombate(this.estado));
  }
  desligar() {
    this.parar?.();
    if (this.rede) this.rede.onataque = this.rede.ondanoresposta = this.rede.onfichajogador = this.rede.onmagia = null;
  }
}

export interface AmbienteJogador {
  /** a ficha vinculada ao personagem (a atual, já com o que foi salvo) */
  ficha(): Ficha | null;
  salvarFicha(f: Ficha): void;
  catalogo: Catalogo;
}

export interface ContaDoJogador {
  conta: ContaDano;
  /** magia: as condições que entram junto */
  condicoes?: string[];
  /** texto de defesa da ficha que não entrou na conta */
  naoInterpretado: string[];
}

export class MotorJogador {
  private fila: PropostaDano[] = [];
  onmudou: ((pendentes: readonly PropostaDano[]) => void) | null = null;

  constructor(private rede: ClienteRede, private amb: AmbienteJogador) {
    rede.ondano = (p) => this.receber(p);
    rede.ondesfazerdano = (id) => this.desfazer(id);
  }

  get pendentes(): readonly PropostaDano[] {
    return this.fila;
  }

  private mudar(fila: PropostaDano[]) {
    this.fila = fila;
    this.onmudou?.(fila);
  }

  /** Manda um ataque ao mestre. Devolve o id da ação (null = sem conexão). */
  atacar(pagina: string, alvo: string, ataque: AtaqueDeclarado, atacanteToken?: string, id = novoIdAcao()): string | null {
    return this.rede.atacar({ id, pagina, alvo, ataque, ...(atacanteToken ? { atacanteToken } : {}) }) ? id : null;
  }

  /** Manda uma magia ao mestre. Devolve o id (null = sem conexão). */
  lancar(p: Omit<Parameters<ClienteRede['lancarMagia']>[0], 'id'>, id = magia.novoIdMagia()): string | null {
    return this.rede.lancarMagia({ id, ...p }) ? id : null;
  }

  private receber(p: PropostaDano) {
    const f = this.amb.ficha();
    const ja = f && registroDe(f, p.id);
    if (ja) return void this.rede.responderDano({ id: p.id, final: ja.final, ajustado: ja.ajustado, desfeito: ja.desfeito, ...(ja.condicoes ? { condicoes: ja.condicoes } : {}) });
    this.mudar([...this.fila.filter((x) => x.id !== p.id), p]);
    // cura, PM, PV temporários e condições sem dano não pedem revisão: entram direto
    if (p.magia && !p.magia.golpes.length) this.aceitar(p.id);
  }

  /** A conta com a ficha como está agora (o jogador pode corrigir a ficha antes de aceitar). */
  conta(id: string): ContaDoJogador | null {
    const p = this.fila.find((x) => x.id === id);
    const f = this.amb.ficha();
    if (!p || !f) return null;
    const d = defesasDaFicha(f, this.amb.catalogo);
    if (p.magia) return { conta: contaDaMagiaNaFicha(p.magia, d.defesas), naoInterpretado: d.naoInterpretado, condicoes: p.magia.condicoes ?? [] };
    if (!p.ataque) return null;
    return { conta: calcularDano({ rolagem: p.ataque.rolagem, acerto: p.acerto, tipos: p.ataque.tipos, qualidades: p.ataque.qualidades, defesas: d.defesas }), naoInterpretado: d.naoInterpretado };
  }

  /** Aceita a conta (ou um valor corrigido) e o dano entra na ficha. */
  aceitar(id: string, valor?: number): boolean {
    const p = this.fila.find((x) => x.id === id);
    const f = this.amb.ficha();
    const c = this.conta(id);
    if (!p || !f || !c) return false;
    const final = valor === undefined ? c.conta.final : Math.min(100_000, Math.max(0, Math.trunc(valor) || 0));
    const d = calcular(f, this.amb.catalogo);
    const ajustado = p.magia ? valor !== undefined && final !== c.conta.final : final !== p.previsto;
    const r = p.magia ? aplicarMagiaNaFicha(f, id, p.magia, final, ajustado, d.pvMax.total, d.pmMax.total, this.amb.catalogo, !!d.semCuraMagica) : aplicarDanoNaFicha(f, id, final, ajustado, d.pvMax.total);
    if (!r.repetido) {
      // o teste de resistência que a mesa rolou gasta o que vale um teste
      for (const pericia of new Set([...(p.magia?.testes ?? []), ...(p.magia?.golpes.flatMap((g) => (g.teste ? [g.teste.pericia] : [])) ?? [])])) gastarNoTeste(r.ficha, d, pericia, p.magia!.nome);
      this.amb.salvarFicha(r.ficha);
    }
    this.mudar(this.fila.filter((x) => x.id !== id));
    // sem conexão a resposta se perde; o mestre reenvia a proposta e a resposta vai de novo
    this.rede.responderDano({ id, final: r.registro.final, ajustado: r.registro.ajustado, desfeito: r.registro.desfeito, ...(r.registro.condicoes ? { condicoes: r.registro.condicoes } : {}) });
    return true;
  }

  private desfazer(id: string) {
    const f = this.amb.ficha();
    if (!f) return; // o mestre continua com o desfazer na fila
    const d = calcular(f, this.amb.catalogo);
    const r = desfazerDanoNaFicha(f, id, d.pvMax.total, d.pmMax.total, agravaDoCatalogo(this.amb.catalogo));
    if (r.mudou) this.amb.salvarFicha(r.ficha);
    if (this.fila.some((x) => x.id === id)) this.mudar(this.fila.filter((x) => x.id !== id));
    this.rede.responderDano({ id, final: 0, ajustado: false, desfeito: true });
  }

  desligar() {
    this.rede.ondano = this.rede.ondesfazerdano = null;
  }
}
