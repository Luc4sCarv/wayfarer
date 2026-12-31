// Contexto compartilhado pelos blocos da ficha. Cada bloco (Atributos, PV, Perícias...) é um componente
// independente que lê a ficha e os cálculos daqui; um layout é só um arranjo desses blocos.
// Os campos são getters: ler `ctx.ficha` dentro de $derived/$effect continua reativo.
import { getContext, setContext } from 'svelte';
import type { calcular } from '../regras/calculos';
import type { EntradaHb } from '../homebrew/modelo';
import type { Ficha } from '../regras/tipos';
import type { Cores } from '../fichaCores';
import type { Espacamento, ItemLayout, ModoFicha, TemaEscolha, TemaFicha } from '../fichaUi';
import type { ResultadoFicha } from '../rolagensFicha';

export interface PontosCtx {
  nome: string;
  sigla: string;
  atual: number;
  max: number;
  temp: number;
  conta: string;
}

export interface FichaCtx {
  readonly ficha: Ficha;
  readonly d: ReturnType<typeof calcular>;
  readonly contas: boolean;
  alternarContas(): void;
  readonly modo: ModoFicha;
  setModo(m: ModoFicha): void;
  /** widgets: ordem, largura e visibilidade (salvos por ficha) e modo de edição do layout */
  readonly layout: ItemLayout[];
  /** `salvar: false` só atualiza a tela (durante o arrasto); grava ao soltar */
  setLayout(l: ItemLayout[], salvar?: boolean): void;
  /** volta ao arranjo padrão (em abas) ou, com `aberto`, ao de tudo à mostra */
  restaurarLayout(aberto?: boolean): void;
  readonly editandoLayout: boolean;
  setEditandoLayout(v: boolean): void;
  /** escolha da ficha ('auto' = seguir o tema do app) e o tema em uso */
  readonly tema: TemaEscolha;
  readonly temaAtivo: TemaFicha;
  setTema(t: TemaEscolha): void;
  /** cores personalizadas por ficha (por cima do tema); `setCores({})` ou `restaurarCores()` volta às cores do tema */
  readonly cores: Cores;
  setCores(c: Cores): void;
  restaurarCores(): void;
  /** remove contornos e fundo de caixa dos widgets (vale em todos os temas; no modo de edição o contorno tracejado continua) */
  readonly semBordas: boolean;
  setSemBordas(v: boolean): void;
  /** + das abas: copia o homebrew para a ficha e o usa (arma, poder, magia ou item); devolve um aviso curto */
  adicionarHomebrew(e: EntradaHb): void;
  /** "+" das abas (Y14): cria uma linha vazia do tipo dado na própria ficha */
  criarHomebrew(tipo: EntradaHb['tipo']): void;
  /** avisa que o painel da linha alterou o homebrew `id` (recalcula e marca como editado) */
  homebrewMudou(id: string): void;
  /** tira o homebrew da ficha */
  removerHomebrew(id: string): void;
  /** guarda uma cópia do homebrew da ficha na biblioteca (Configurações > Homebrew) */
  salvarHomebrewNaBiblioteca(id: string): void;
  /** última linha criada pelo "+": o bloco da aba a abre expandida (n muda a cada criação) */
  readonly novoHb: { id: string; tipo: EntradaHb['tipo']; chaveAtaque: string; n: number } | null;
  /** espaço entre os widgets (por ficha) */
  readonly espacamento: Espacamento;
  setEspacamento(v: Espacamento): void;
  /** abre o bloco de ameaça gerado desta ficha */
  verAmeaca(): void;
  /** largura (px) da própria ficha: ela vive em painel e em janela estreita */
  readonly larg: number;
  emitir(r: ResultadoFicha | null): void;
  /** há um chat de mesa ouvindo esta ficha (habilidades e magias ganham "mandar ao chat") */
  readonly temChat: boolean;
  readonly pts: { pv: PontosCtx; pm: PontosCtx };
  readonly estadoPv: string;
  /** aplica dano/cura (PV) ou gasto/recuperação (PM); sentido -1 reduz */
  passo(tipo: 'pv' | 'pm', sentido: 1 | -1, qtd: number): void;
  // imagem do personagem
  readonly retratoUrl: string;
  readonly retratoErro: string;
  readonly retratoPode: boolean;
  enviarRetrato(arq: File): Promise<void>;
  removerRetrato(): Promise<void>;
  // navegação e arquivo
  readonly rotuloVoltar: string;
  voltar(): void;
  readonly podeJanela: boolean;
  abrirJanela(): void;
  /** subir de nível: abre o assistente; destaque quando o XP já alcança o próximo nível */
  subirNivel(): void;
  readonly xpProximo: { nivel: number; xp: number; alcancou: boolean } | null;
  readonly temRascunhoNivel: boolean;
  /** há um nível registrado pelo assistente que ainda pode ser desfeito (pede confirmação) */
  readonly podeDesfazerNivel: boolean;
  desfazerNivel(): void;
  exportar(): void;
  importar(e: Event): Promise<void>;
  nova(): void;
}

const CHAVE = Symbol('ficha');
export const fornecerFicha = (c: FichaCtx) => setContext(CHAVE, c);
export const usarFicha = () => getContext<FichaCtx>(CHAVE);
