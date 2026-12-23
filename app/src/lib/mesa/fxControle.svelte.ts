// Liga o menu FX à mesa: o efeito escolhido, os ajustes guardados, lançar e parar. Conectado, tudo passa pelo servidor (que
// devolve a todos, inclusive a quem lançou); o mestre sem rede lança só na própria tela. Só visual: não toca em nada da mesa.
import type { ClienteRede } from '../rede/cliente';
import type { EstadoRede } from '../rede/estado';
import {
  EFEITOS_FX, carregarAjustesFx, efeitoFx, ehContinuo, montarLancamento, resolverAjustes, salvarAjustesFx,
  type AjustesGuardados, type EventoFx, type PontoFx,
} from './fx';

export interface AmbienteFx {
  ehMestre: boolean;
  redeSt: () => EstadoRede;
  /** a página que esta tela está vendo */
  pagina: () => { id: string; celulaPx: number };
  /** toca um efeito que não fica ligado */
  tocar: (f: EventoFx) => void;
  aviso: (texto: string) => void;
}

/** Contínuos ligados de uma vez sem rede (com rede, quem limita é o servidor). */
const MAX_LOCAIS = 12;

export class ControleFx {
  escolhido = $state<string>(EFEITOS_FX[0].id);
  guardados = $state.raw<Record<string, AjustesGuardados>>(carregarAjustesFx());
  /** contínuos lançados sem rede */
  locais = $state.raw<EventoFx[]>([]);
  private rede: ClienteRede | null = null;
  private seq = 0;

  constructor(private amb: AmbienteFx) {}

  ligar(rede: ClienteRede | null) {
    this.desligar();
    this.rede = rede;
    if (!rede) return;
    rede.onfx = (f) => this.amb.tocar(f);
    rede.onfxerro = (t) => this.amb.aviso(t);
  }
  desligar() {
    if (this.rede) this.rede.onfx = this.rede.onfxerro = null;
    this.rede = null;
  }

  private get conectado() {
    return !!this.rede && this.amb.redeSt().status === 'conectado';
  }
  /** os efeitos contínuos ligados (da mesa e os locais) */
  get ativos(): EventoFx[] {
    const daRede = this.amb.redeSt().fx;
    return this.locais.length ? [...daRede, ...this.locais] : daRede;
  }
  podeParar(f: EventoFx): boolean {
    return this.amb.ehMestre || f.de === this.amb.redeSt().meuId;
  }

  get def() {
    return efeitoFx(this.escolhido)!;
  }
  ajustes(): AjustesGuardados {
    return resolverAjustes(this.def, this.guardados[this.escolhido]);
  }
  /** `undefined` num campo volta aquele campo ao padrão. */
  ajustar(patch: AjustesGuardados) {
    const novo = { ...this.guardados[this.escolhido], ...patch };
    for (const k of Object.keys(patch) as (keyof AjustesGuardados)[]) if (patch[k] === undefined || patch[k] === false) delete novo[k];
    this.guardados = { ...this.guardados, [this.escolhido]: novo };
    salvarAjustesFx(this.guardados);
  }
  restaurar() {
    const { [this.escolhido]: _fora, ...resto } = this.guardados;
    this.guardados = resto;
    salvarAjustesFx(resto);
  }

  /** Do gesto (origem `a`, soltura `z`, px da página) ao efeito. */
  lancar(a: PontoFx, z: PontoFx) {
    const pg = this.amb.pagina();
    const l = montarLancamento(this.def, this.guardados[this.escolhido] ?? {}, pg.id, a, z, pg.celulaPx);
    if (!l) return this.amb.aviso('Arraste da origem até o alvo.');
    if (this.conectado) {
      this.rede!.lancarFx(l);
      return;
    }
    if (!this.amb.ehMestre) return this.amb.aviso('Sem conexão com a mesa.');
    const f: EventoFx = { ...l, id: `local${++this.seq}`, de: '', continuo: ehContinuo(l.efeito, l.ajustes) };
    if (!f.continuo) return this.amb.tocar(f);
    if (this.locais.length >= MAX_LOCAIS) return this.amb.aviso('Já há efeitos contínuos demais ligados. Pare algum no painel FX.');
    this.locais = [...this.locais, f];
  }

  parar(f: EventoFx) {
    if (this.locais.some((x) => x.id === f.id)) this.locais = this.locais.filter((x) => x.id !== f.id);
    else this.rede?.pararFx(f.id);
  }
  /** só o mestre */
  pararTodos() {
    this.locais = [];
    if (this.conectado) this.rede!.pararFx();
  }
  /** a página trocou sem rede: os locais somem (com rede, o servidor apaga os dele) */
  limparLocais() {
    this.locais = [];
  }
}
