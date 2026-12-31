import type { EntradaHb } from '../homebrew/modelo';
import type { DeLivros } from '../livros/origem';
import type { CustoMagia, Escolha } from './poderesConta';
import type { DanoExtra } from '../dados';
// Tipos do domínio. Sem dependência de UI.

export type AtributoId = 'for' | 'des' | 'con' | 'int' | 'sab' | 'car';
export const ATRIBUTOS: AtributoId[] = ['for', 'des', 'con', 'int', 'sab', 'car'];
export const NOME_ATRIBUTO: Record<AtributoId, string> = {
  for: 'Força',
  des: 'Destreza',
  con: 'Constituição',
  int: 'Inteligência',
  sab: 'Sabedoria',
  car: 'Carisma',
};

// ---------- Dados do livro (subconjunto dos campos dos JSONs usados) ----------

import type { Defesas } from './defesas';
import type { RegistroDano } from './danoFicha';
import type { Sustento } from './magias/sustento';
import type { Interruptor, MagiaItem } from './itensConta';

export interface Efeito {
  tipo: string;
  [chave: string]: unknown;
}

/** O que toda entrada do catálogo pode trazer: de que livro veio e, nos fantasmas, o livro que falta. */
export interface DoLivro {
  fonte?: { livro: string; pagina?: number };
  faltando?: string;
}

export interface Habilidade extends DoLivro {
  id: string;
  nome: string;
  descricao: string;
  efeitos?: Efeito[];
  /** (raça) só existe com esta opção marcada: `[chave, índice]` (heranças do moreau) */
  se_escolha?: [string, number];
  /** (classe) só existe com esta escolha feita: `[chave, valor]` (linhagem que veio de outro livro) */
  se?: [string, string];
}

/** Uma opção do efeito `escolha` da raça. */
export interface OpcaoDeRaca {
  rotulo: string;
  efeitos?: Efeito[];
  /** o texto do livro para esta opção (entra na habilidade da ficha quando marcada) */
  descricao?: string;
  /** deus de que ela sempre deixa ser devoto (heranças planares do suraggel) */
  deus?: string;
  /** opções de outra escolha que esta impede: `{ chave: índices }` (golem de carne e a fonte a vapor) */
  impede?: Record<string, number[]>;
}

export interface Raca extends DoLivro {
  id: string;
  nome: string;
  tamanho: string;
  deslocamento_m: number;
  /** outras raças que ela conta como sendo, em tudo que olha a raça (Meio-Elfo: elfo) */
  conta_como?: string[];
  /** deuses que o texto da raça aceita ("Devoção. ..."), além do que cada deus lista */
  devocao?: string[] | 'qualquer';
  efeitos: Efeito[];
  habilidades: Habilidade[];
}

export interface Origem extends DoLivro {
  id: string;
  nome: string;
  itens?: { texto: string; quantidade: number; efeitos?: Efeito[] }[];
  /** origem de benefício único (outros livros): recebe a lista inteira, sem escolher dois */
  beneficio_fixo?: boolean;
  /** Itens podem ser ids (string) ou objetos: {escolha:{...}} / {pericia, especializacao}. */
  beneficios: { pericias: unknown[]; poderes: unknown[] };
  poder_unico?: { id: string; nome: string; descricao: string; efeitos?: Efeito[] };
}

export type FixaPericia = string | { ou: string[] };

export interface Prereq {
  tipo: string;
  texto?: string;
  atributo?: string;
  valor?: number;
  classe?: string;
  poder?: string;
  pericia?: string;
  /** `raca`: ids das raças que servem */
  racas?: string[];
  opcoes?: Prereq[][];
}

export interface PoderClasse extends DoLivro {
  repetivel?: boolean;
  id: string;
  nome: string;
  descricao: string;
  prerequisitos: Prereq[];
  efeitos?: Efeito[];
}

export interface Classe extends DoLivro {
  id: string;
  variante_de?: string;
  nome: string;
  /** frase curta do livro sobre a classe */
  descricao?: string;
  atributo_chave: string;
  pv: { inicial: number; por_nivel: number };
  pm_por_nivel: number;
  pericias: { fixas: FixaPericia[]; escolha: { quantidade: number; opcoes: string[] } };
  proficiencias: string[];
  progressao: { nivel: number; habilidades: string[]; texto: string }[];
  habilidades: Habilidade[];
  poderes: PoderClasse[];
  devocao_proibida?: 'todos' | string[];
  oficio_inicial?: string;
  atributos_poderes?: Partial<Record<AtributoId, AtributoId>>;
  magias?: MagiasClasse;
  /** tipos e truques do melhor amigo (treinador) */
  companheiro?: import('./companheiro').DadosCompanheiro;
}

export interface MagiasClasse {
  tradicao: string;
  atributo: string;
  circulos_por_nivel: Record<string, number>;
  magias_conhecidas?: string;
  conhecidas?: { iniciais: number; a_cada?: number };
  escolas_permitidas?: string[];
  escolas_proibidas?: string[];
  escolas_divinas?: string[];
  simuladas?: true;
  /** pode marcar quantas magias quiser (Usurpar lança qualquer magia divina) */
  sem_limite?: true;
  /** escola que precisa ser pelo menos metade das magias (Necromante) */
  metade_da_escola?: string;
}

export interface Distincao extends DoLivro {
  id: string;
  nome: string;
  descricao?: string;
  admissao: string;
  prerequisitos?: Prereq[];
  marca: Habilidade;
  poderes: PoderClasse[];
}

export interface Complicacao extends DoLivro {
  id: string;
  nome: string;
  descricao: string;
  classe?: string | null;
  comportamental?: boolean;
  efeitos?: Efeito[];
}

export interface EscolhaComplicacao {
  ativa: boolean;
  id?: string;
  poder?: string;
}

export interface Deus extends DoLivro {
  status_divino?: number;
  id: string;
  nome: string;
  descricao?: string;
  arma_preferida?: string;
  poderes_concedidos: string[];
  crencas_objetivos?: string;
  obrigacoes_restricoes?: string;
  canalizar_energia?: string;
  devotos?: { texto?: string; racas?: string[]; classes?: string[] };
  /** raças e classes que outro livro soma aos devotos (Deuses de Arton, p. 36–37) */
  devotos_racas?: string[];
  devotos_classes?: string[];
  efeitos?: Efeito[];
  /** "Panteão" (clérigo) e "o bem" (paladino): só estas classes */
  somente_classes?: string[];
}

export interface Arma extends DoLivro {
  id: string;
  nome: string;
  descricao?: string;
  proficiencia: 'simples' | 'marcial' | 'exotica' | 'fogo';
  empunhadura: string;
  alcance_tipo: 'corpo_a_corpo' | 'distancia' | 'arremesso';
  dano: string;
  critico: { margem: number; multiplicador: number } | null;
  tipo_dano: string[];
  espacos: number;
  preco_ts?: number | null;
  alcance?: string;
  /** (homebrew) perícia do teste de ataque; sem ela, Luta ou Pontaria */
  pericia?: string;
  /** (homebrew) dano que não multiplica no crítico */
  dano_extra?: number;
  dados_extra?: string;
  efeitos?: Efeito[];
}

export interface Armadura extends DoLivro {
  id: string;
  nome: string;
  tipo: 'leve' | 'pesada' | 'escudo';
  defesa: number;
  penalidade: number; // negativa (ou 0)
  espacos: number;
  preco_ts?: number | null;
  efeitos: Efeito[];
}

export interface Item extends DoLivro {
  id: string;
  nome: string;
  categoria: string;
  espacos: number | null;
  preco_ts?: number | null;
  descricao: string;
  efeitos?: Efeito[];
  /** como o item entra em uso (ausente = não precisa equipar) */
  uso?: 'vestido' | 'empunhado' | 'duas_maos' | 'vestido_ou_empunhado' | 'consumivel';
  /** escolha feita na compra (usada por `pericia: "escolha"`) */
  escolha?: { pericia: string[] };
}

export interface Magia extends DoLivro {
  id: string;
  nome: string;
  tradicao: string;
  circulo: number;
  escola: string;
  execucao: string;
  alcance: string;
  duracao: string;
  pm: number;
  descricao: string;
  alvo?: string;
  aprimoramentos?: { custo_pm: number; descricao: string; truque?: boolean }[];
}

export interface Poder extends DoLivro {
  distincao?: string;
  /** só um deste grupo no lugar de poder de classe por patamar (presentes do duende) */
  um_por_patamar?: string;
  repetivel?: boolean;
  id: string;
  nome: string;
  categoria: string;
  descricao: string;
  prerequisitos: Prereq[];
  efeitos?: Efeito[];
}

export interface Condicao extends DoLivro {
  id: string;
  nome: string;
  descricao: string;
  efeitos: Efeito[];
}

export interface ItemMagico extends DoLivro {
  id: string;
  nome: string;
  categoria: string;
  descricao: string;
  preco_ts: number | null;
  subtipo?: string;
  efeitos?: Efeito[];
  uso?: Item['uso'];
  espacos?: number;
  /** item específico: arma, armadura ou escudo de que é feito, com os encantos e melhorias que já traz */
  base?: string;
  encantos?: string[];
  melhorias?: string[];
  /** encanto: o que pede, o que toma o lugar e quanto conta no limite */
  requer_encanto?: string;
  substitui_encanto?: string;
  vale_por?: number;
  so_escudo?: boolean;
  esoterico?: boolean;
  /** encanto de acessório e maldição: em que peças entra (arma, armadura, escudo, item, categoria ou id de item) */
  aplica_a?: string[];
  /** poção: a magia, os aprimoramentos já pagos e a forma */
  magia?: string;
  aprimoramentos?: Record<string, number>;
  forma?: 'pocao' | 'oleo' | 'granada';
}

export interface Melhoria extends DoLivro {
  id: string;
  /** 'melhoria' ou 'material' (um material por item) */
  tipo?: string;
  nome: string;
  descricao: string;
  aplica_a: string[];
  efeitos?: Efeito[];
}

export interface Pericia {
  id: string;
  nome: string;
  atributo: AtributoId;
  somente_treinada: boolean;
  penalidade_armadura: boolean;
}

export interface Catalogo {
  distincoes?: Record<string, Distincao>;
  complicacoes?: Record<string, Complicacao>;
  racas: Record<string, Raca>;
  origens: Record<string, Origem>;
  classes: Record<string, Classe>;
  deuses: Record<string, Deus>;
  armas: Record<string, Arma>;
  armaduras: Record<string, Armadura>;
  itens: Record<string, Item>;
  /** Carregadas sob demanda (ver conteudo.ts: carregarMagias). */
  magias: Record<string, Magia>;
  itensMagicos: Record<string, ItemMagico>;
  /** Poderes gerais (combate, destino, magia, tormenta, concedido). */
  poderes: Record<string, Poder>;
  condicoes: Record<string, Condicao>;
  melhorias: Record<string, Melhoria>;
  pericias: Pericia[];
  xpPorNivel: { nivel: number; xp: number }[];
}

// ---------- Ficha (dados digitados pelo jogador; nada derivado aqui) ----------

export interface EquipEscolhido {
  id: string;
  /** ids de melhorias.json e de encantos (itens-magicos.json) aplicados ao equipamento. */
  mods: string[];
  /** (arma) mãos que a seguram; ausente = guardada */
  empunhada?: 1 | 2;
  /** (armadura e escudo) guardado na mochila; ausente = em uso */
  guardado?: boolean;
}

/** Item comum ou mágico da mochila; `uso` diz se está em uso e como. */
export interface ItemDaFicha {
  id: string;
  quantidade: number;
  magico?: boolean;
  uso?: 'mao' | 'duas' | 'vestido';
  /** melhorias aplicadas (melhorias.json) */
  mods?: string[];
  /** perícia escolhida na compra (coleção de livros) ou o tipo de dano da pedra (Cetro) */
  escolha?: string;
  /** magia do pergaminho ou a escolhida no esotérico Harmonizado */
  magia?: string;
}

/** De onde veio uma escolha (ex.: fonte "Raça: Humano", escolha "Versátil → perícias Atletismo e Furtividade"). Gravado pelo assistente de criação. */
/** Níveis numa classe (multiclasse): a ordem importa só para exibição; a classe de índice 0 é a do 1º nível (Ficha.classeId). */
export interface NivelClasse {
  classe: string;
  nivel: number;
}

/** Um nível ganho pelo assistente de subir de nível (guarda o que foi acrescentado, para poder desfazer). */
export interface RegistroNivel {
  /** nível do personagem alcançado */
  nivel: number;
  classe: string;
  /** nível na classe depois deste nível */
  nivelClasse: number;
  /** poder (de classe ou geral no lugar dele) ganho neste nível */
  poder?: { id: string; atributo?: AtributoId };
  /** magias aprendidas neste nível */
  magias?: string[];
  /** perícias treinadas extras ganhas (Inteligência) neste nível */
  pericias?: string[];
  /** escolas de magia escolhidas (só ao entrar em bardo/druida sem ter as 3 escolas) */
  escolas?: string[];
  /** Caminho do arcanista escolhido ao entrar na classe (valor anterior, para desfazer) */
  caminhoAnterior?: 'bruxo' | 'mago' | 'feiticeiro';
  /** divindade e poderes concedidos antes deste nível (só se o nível os trocou) */
  divindadeAnterior?: { id: string; concedidos: string[] };
  /** escolhas de poder feitas neste nível: chave → quantas vagas ela já tinha antes (para desfazer) */
  escolhasPoder?: Record<string, number>;
}

export interface RegistroOrigem {
  /** nível do personagem em que a escolha foi feita (criação = 1) */
  nivel: number;
  fonte: string;
  escolha: string;
}

/** Opções de um ataque (todas opcionais; ausente = regra do livro). */
export interface AtaqueOpcoes {
  /** id da perícia usada no teste de ataque (padrão: Luta ou Pontaria) */
  pericia?: string;
  /** atributo somado ao dano: 'nenhum' ou um atributo (padrão: For no corpo a corpo e no arremesso, nenhum no disparo) */
  atributoDano?: AtributoId | 'nenhum';
  /** textos de exibição que substituem os da arma */
  tipoDano?: string;
  alcance?: string;
  critico?: string;
  descricao?: string;
  /** (Y14) nome e dado de dano que substituem os da arma; bônus inteiros (texto) no teste e no dano */
  nome?: string;
  dano?: string;
  bonusTeste?: string;
  bonusDano?: string;
  /** dano que não multiplica no crítico: número e dados ("2d6"); '0' tira o da arma */
  danoExtra?: string;
  dadosExtra?: string;
}
export interface ModGlobais {
  ataque?: number;
  dano?: number;
  pericias?: number;
  resistencias?: number;
  defesa?: number;
}

export interface Ficha {
  versao: 2;
  // identidade
  nome: string;
  jogador: string;
  racaId: string;
  origemId: string;
  classeId: string;
  divindadeId: string;
  xp: number;
  /** Se não nulo, substitui o nível calculado pelo XP. */
  nivelManual: number | null;
  // atributos (valor-base: modificador direto, como no livro)
  atributosBase: Record<AtributoId, number>;
  atributosOutros: Record<AtributoId, number>;
  /** Atributos escolhidos para a raça com "atributo_escolha". */
  racaAtributos: AtributoId[];
  /** Escolhas "escolha" da raça: chave "<habilidade>" -> índices das opções marcadas. */
  racaEscolhas: Record<string, number[]>;
  /** Perícias escolhidas pela raça (Versátil, Deformidade, Híbrido, Memória Póstuma...). */
  racaPericias: string[];
  /** Poderes gerais escolhidos pela raça (Propósito de Criação, troca do Versátil...). */
  racaPoderes: string[];
  /** Humano: trocar uma perícia do Versátil por um poder geral. */
  versatilTroca: boolean;
  /** Especialização de Ofício (texto livre). */
  oficioEspecializacao: string;
  classePericiaOu: string[];
  classePericias: string[];
  /** Benefícios de origem escolhidos: chaves "p:<perícia>", "w:<poder>", "ep", "ew". */
  origemBeneficios: string[];
  /** Escolhas livres dos benefícios "ep" (perícia qualquer) e "ew:<n>" (poder). */
  origemEscolhas: Record<string, string>;
  periciasExtras: string[];
  /** Arcanista: bruxo/mago/feiticeiro (define atributo-chave e magias conhecidas). */
  caminhoArcanista: 'bruxo' | 'mago' | 'feiticeiro';
  /** Bardo/Druida: três escolas de magia. */
  escolasMagia: string[];
  // pontos
  pvAtual: number | null;
  pmAtual: number | null;
  /** PV/PM temporários (ausente = 0): somados ao atual, gastos primeiro. */
  pvTemp?: number;
  pmTemp?: number;
  outrosPv: number;
  outrosPm: number;
  outrosDefesa: number;
  /** "Seguir o livro à risca": ausente = ligado. Só `false` é guardado. Desligado, as regras automáticas do combate não valem. */
  livroARisca?: boolean;
  // ---- F2a (itens em uso e bônus) ----
  /** true = os itens entram na conta; false = a pessoa manteve desligado; ausente = ficha antiga, ainda não perguntada */
  itensNaConta?: boolean;
  /** como o de cima, para poderes, origem, raça e divindade (F2b); ausente = ficha antiga, ainda não respondeu */
  poderesNaConta?: boolean;
  /** como o de cima, para habilidades e poderes de classe (F2c em diante) */
  classesNaConta?: boolean;
  /** os itens mágicos entram na conta (F2e); ficha antiga só liga quando a pessoa aceita o aviso */
  magicosNaConta?: boolean;
  /** atributos já aumentados por manual ou tomo mágico */
  manuais?: AtributoId[];
  /** degrau escolhido em cada botão de efeito (0 = o menor) */
  efeitosGrau?: Record<string, number>;
  /** o que a pessoa escolheu dentro de um poder ou habilidade (perícia, arma, magia...), por id */
  escolhasPoder?: Record<string, string[]>;
  /** os melhores amigos do treinador */
  companheiros?: import('./companheiro').Companheiro[];
  /** efeitos condicionais e ativados ligados (chave `peça|fonte|índice`) */
  efeitosLigados?: string[];
  /** bônus posto à mão, por perícia */
  bonusPericia?: Record<string, { valor: number; nome?: string }>;
  /** 0 PV ou menos (queda.ts): o que a queda marcou, o PV visto por último e se já estabilizou */
  queda?: { adicionou: string[]; pv: number; estavel?: boolean };
  // equipamento
  armas: EquipEscolhido[];
  armadura: EquipEscolhido | null;
  escudo: EquipEscolhido | null;
  itens: ItemDaFicha[];
  dinheiro: number;
  /** Itens livres (origem, caseiros): nome, quantidade, espaços. */
  itensLivres: { nome: string; quantidade: number; espacos: number }[];
  // poderes / magias
  /** Um slot por poder de classe a que o nível dá direito (id do poder; atributo para Aumento de Atributo). */
  poderesClasse: { id: string; atributo?: AtributoId; /** classe a que o slot pertence (ausente = Ficha.classeId) */ classe?: string; /** nível do personagem em que foi ganho (patamar do Aumento de Atributo) */ nivel?: number }[];
  poderesGerais: string[];
  distincoes?: string[];
  complicacao?: EscolhaComplicacao;
  poderesConcedidos: string[];
  magiasIds: string[];
  condicoes: string[];
  /** quais das condições vieram de magia (magia não agrava magia) */
  condicoesMagia?: string[];
  /** quem sustenta cada condição (magias, à mão). Aparece com a primeira magia; ausente = tudo posto à mão */
  sustentos?: Sustento[];
  anotacoes: string;
  /** Imagem do personagem: caminho relativo em %APPDATA% (retratos/<id>-<n>.<ext>). Ausente = só a inicial. */
  retrato?: string;
  /** o pedaço do retrato que aparece no token (frações); ausente = o app escolhe */
  tokenFoco?: { x: number; y: number; l: number };
  // campos livres da ficha em jogo (texto/contadores digitados; não entram em cálculos; ausente = vazio)
  resistencias?: string;
  reducaoDano?: string;
  imunidades?: string;
  vulnerabilidades?: string;
  /** Defesas estruturadas (combate). Presentes, substituem o texto livre acima, que continua guardado. */
  defesas?: Defesas;
  /** Dano de combate já aplicado (por id de ação): evita aplicar duas vezes e permite desfazer. */
  danosCombate?: RegistroDano[];
  /** Poderes pagos por ataque que desligaram sozinhos: o que gastaram, para poder devolver. */
  usosAtaque?: UsoAtaque[];
  idiomas?: string;
  aparencia?: string;
  historia?: string;
  /** Resumo público da história: vai no resumo da mesa e os outros jogadores leem. `historia` é a completa. */
  historiaResumo?: string;
  /** Moldura do token deste personagem (id de molduras.ts; ausente = sem moldura). */
  moldura?: string;
  /** Contadores de usos de habilidades (nome, usos atuais, máximo). */
  recursos?: { nome: string; atual: number; max: number }[];
  // ---- Fase 6.9 (opcionais: ausente = regra do livro) ----
  /** Atributo escolhido por perícia (id da perícia -> atributo). Ausente = o atributo do livro. */
  atributoPericia?: Record<string, AtributoId>;
  /** Atributo somado à Defesa (padrão: Des). */
  atributoDefesa?: AtributoId;
  /** false = não soma atributo à Defesa (padrão: soma). */
  defesaSomaAtributo?: boolean;
  /** Opções de cada ataque, por chave (ver AtaqueCalculado.chave). */
  ataqueOpcoes?: Record<string, AtaqueOpcoes>;
  /** Modificadores globais: somados a todos os ataques, danos, perícias (menos resistências), resistências e à Defesa. */
  globais?: ModGlobais;
  /** Histórico de origem das escolhas (opcional; fichas antigas não têm). Gravado pelo assistente; a subida de nível vai acrescentar. */
  historico?: RegistroOrigem[];
  // ---- Fase 6.7 (subir de nível; ausente = ficha de uma classe só, nível por XP ou manual) ----
  /** Níveis por classe. Presente = o nível do personagem é a soma (a menos que haja nível manual). */
  niveisClasse?: NivelClasse[];
  /** Níveis ganhos pelo assistente (o último pode ser desfeito). */
  registroNiveis?: RegistroNivel[];
  // ---- Fase 6.11 ----
  /** Campos livres da ficha de ameaça ("Ver como ameaça"): ND, tipo da criatura e tesouro. Ausente = vazio. */
  ameaca?: { nd?: string; tipo?: string; tesouro?: string };
  /** Homebrew usado por esta ficha (cópia da biblioteca; viaja com exportar/rede). Mesclado no catálogo ao calcular. */
  homebrew?: EntradaHb[];
  /** De que livro veio o que a ficha usa e não é do Livro Básico (livros/origem.ts). Ausente = só o Básico. */
  deLivros?: DeLivros;
}

// ---------- Resultado dos cálculos ----------

export interface Parcela {
  rotulo: string;
  valor: number;
  /** penalidade de condição no teste (o ataque troca a da perícia pela mais severa, sem somar) */
  condicao?: boolean;
  /** vale no teste de perícia, não no de ataque */
  semAtaque?: boolean;
  /** veio de um botão ligado (o ataque mostra a parte dele à parte) */
  botao?: string;
  /** bônus de atributo que dura pouco (ligado, forma): não conta onde o livro diz "exceto bônus temporários" */
  temporario?: boolean;
  /** quanto deste valor vem de um atributo (para ele não somar duas vezes na mesma característica) */
  de?: { atributo: AtributoId; parte: number };
}

export interface Calculo {
  total: number;
  parcelas: Parcela[];
  /** Ex.: "Defesa 15 = 10 + 2 Des + 3 armadura". */
  texto: string;
}

export interface PericiaCalculada {
  id: string;
  nome: string;
  /** atributo em uso (o escolhido na ficha, se houver) */
  atributo: AtributoId;
  /** atributo do livro */
  atributoPadrao: AtributoId;
  treinada: boolean;
  fontesTreino: string[];
  somenteTreinada: boolean;
  /** false = "somente treinada" e a ficha não é treinada nela. */
  utilizavel: boolean;
  penalidadeArmadura: number;
  calculo: Calculo;
}

export interface AtaqueCalculado {
  /** chave estável para guardar as opções: armaId#n (n = ordem entre os ataques de mesmo armaId) */
  chave: string;
  /** por que este ataque não dá para usar agora (arma recolhida na Forma Selvagem) */
  indisponivel?: string;
  armaId: string;
  nome: string;
  /** perícia usada no teste */
  pericia: string;
  /** o que os botões ligados põem neste ataque ("Fúria: +2 no ataque, +2 no dano") */
  ligados?: string[];
  /** arma Harmonizada: a habilidade que custa 1 PM a menos neste ataque */
  harmonizada?: string;
  /** a da arma ou, sem ela, a do livro (Luta no corpo a corpo, Pontaria nos demais) */
  periciaPadrao: string;
  /** à distância (arma de disparo ou arremesso, ou rolado com Pontaria): muda a Defesa de um alvo caído */
  aDistancia: boolean;
  /** a condição que entrou no teste ("Abalado −2") */
  notaCondicao?: string;
  proficiente: boolean;
  teste: Calculo;
  dano: string;
  danoCalculo: Calculo;
  /** dano que não multiplica no crítico (não entra em `dano`) */
  extra?: DanoExtra;
  critico: string;
  tipoDano: string;
  alcance: string;
  /** valores do livro para tipo de dano, alcance e crítico (para restaurar o que o usuário trocou) */
  padrao: { tipoDano: string; alcance: string; critico: string; nome?: string; dano?: string };
  /** texto livre das opções do ataque */
  descricao?: string;
  /** o que se liga e desliga neste ataque (+2 para desarmar, investida montada) */
  interruptores?: Interruptor[];
}

export interface MagiaCalculada {
  id: string;
  tradicao: string;
  escola: string;
  descricao: string;
  nome: string;
  circulo: number;
  pm: number;
  execucao: string;
  alcance: string;
  duracao: string;
  aprimoramentos: string[];
  /** magia dada por poder, origem ou raça: não ocupa vaga; `truque`: só com o aprimoramento Truque */
  concedida?: { fonte: string; atributo: AtributoId; truque?: boolean; racial?: boolean };
}

export interface Conjurador {
  classe: string;
  nivelClasse: number;
  tradicao: string;
  atributo: AtributoId | null;
  circuloMax: number;
  conhecidas: number | null;
  /** CD das magias desta classe */
  cd: number | null;
}

export interface HabilidadeListada {
  id: string;
  nome: string;
  origem: string; // "Classe nv 1", "Raça", "Origem", "Poder geral"
  descricao: string;
  /** números que sobem com o nível ou que a ficha calcula ("CD 17") */
  notas?: string[];
  /** de que livro veio (a sigla na ficha) */
  fonte?: DoLivro['fonte'];
}

export interface PoderesNaFicha {
  /** atributo que entrou no lugar da Constituição nos PV (Dom da Esperança) */
  atributoPv: { atributo: AtributoId; fonte: string } | null;
  /** escolhas que um poder pede (perícia, arma, magia...) */
  escolhas: Escolha[];
  rd: { valor: number; dano?: string; fonte: string }[];
  imunidades: { alvo: string; fonte: string }[];
  /** "voo 12 m (Asas de Borboleta)" */
  deslocamentos: string[];
  custoMagia: CustoMagia[];
  curaMagica: { porDado: number; valor: number; fontes: string[] };
  danoMagia: (Parcela & { tradicao?: string; magias?: string[]; tipoDano?: string })[];
  /** magias que contam como de outra escola (Distorção Necrótica) */
  escolaDe?: Record<string, string>;
  cdFortitude: Parcela[];
  limiteDobro: boolean;
  aprimoramentos: { custo_pm: number; descricao: string }[];
  /** lembretes da divindade ("CD mínima do ato furtivo do dia") */
  divindade: string[];
  /** perícias que o devoto não pode tentar (ou a Fúria), com o motivo */
  proibidas: Record<string, string>;
  /** CD das magias e habilidades (só as de uma escola, de uma classe ou de um teste) */
  cdMagia: BonusMagia[];
  /** dano a mais por dado nas magias de um tipo (linhagem dracônica) */
  danoPorDado: BonusMagia[];
  /** classes cujas magias custam metade (Artista Completo) */
  metadeClasses: string[];
  /** em Fúria: não lança magias, menos estas */
  semMagia: { fonte: string; exceto: string[] } | null;
}

export interface BonusMagia {
  rotulo: string;
  valor: number;
  escolas?: string[];
  classe?: string;
  /** só nas magias desta tradição (Recruta Arcano) */
  tradicao?: string;
  /** só em magias com este teste de resistência */
  teste?: string;
  /** só em magias deste tipo de dano */
  tipoDano?: string;
  /** só nestas magias */
  magias?: string[];
}

export interface Derivados {
  /** só em quem tem nível de treinador */
  companheiros?: { dados: import('./companheiro').Companheiro; calc: import('./companheiro').CompanheiroCalculado }[];
  nivel: number;
  nivelPorXp: number;
  atributos: Record<AtributoId, Calculo>;
  pvMax: Calculo;
  pmMax: Calculo;
  defesa: Calculo;
  /** quanto do atributo da Defesa entrou mesmo na conta (armadura pesada tira a Destreza) */
  defesaAtributo: number;
  /** a condição que entrou na Defesa ("Vulnerável −2") */
  notaDefesa?: string;
  /** Caído: soma à Defesa conforme o ataque */
  defesaCaido?: { corpo: number; distancia: number; condicao: string };
  /** teste de cada atributo: o atributo mais a penalidade de condição (o atributo em si não muda) */
  testesAtributo: Record<AtributoId, Calculo>;
  tamanho: string;
  deslocamento: Calculo;
  pericias: PericiaCalculada[];
  ataques: AtaqueCalculado[];
  proficiencias: string[];
  sentidos: string[];
  armaduraEscudo: {
    armadura: string;
    escudo: string;
    penalidade: number;
    /** Defesa e penalidade de cada peça, já com as melhorias que valem (zero se guardada ou ausente) */
    linhas: Record<'armadura' | 'escudo', { defesa: number; penalidade: number }>;
    proficienteArmadura: boolean;
    proficienteEscudo: boolean;
  };
  habilidades: HabilidadeListada[];
  cdMagia: Calculo | null;
  /** efeitos condicionais e ativados dos itens em uso e dos poderes */
  interruptores: Interruptor[];
  /** F2b: o que poderes, origem, raça e divindade dão além dos números acima */
  poderes: PoderesNaFicha;
  /** o que os itens mudam em CD, limite e custo das magias */
  magiaItens: MagiaItem[];
  /** Cajado da destruição e da vida: bônus por dado nas magias */
  lancamentoItens?: { fonte: string; dano_por_dado?: number; cura_por_dado?: number }[];
  /** não recupera PV por cura mágica (Costela de Lich na mão) */
  semCuraMagica?: string;
  /** redução de dano de itens mágicos em uso */
  rdMagicos?: { valor: number; dano?: string; fonte: string }[];
  magias: MagiaCalculada[];
  carga: { usados: number; limite: number; maximo: number; sobrecarregado: boolean; excedeMaximo: boolean };
  notasRaca: string[];
  /** Texto das condições ativas e seus efeitos numéricos. */
  notasCondicoes: string[];
  slotsPoderClasse: number;
  /** níveis por classe (efetivos, somam o nível) e quantos poderes de classe cada uma concede */
  niveisClasse: { classe: string; nivel: number; slots: number }[];
  /** classes que conjuram, com os números de cada uma (a primeira é a de magiasInfo/cdMagia) */
  conjuradores: Conjurador[];
  magiasInfo: { conhecidas: number | null; circuloMax: number; atributo: AtributoId | null };
  inventario: { nome: string; espacos: number; qtd: number; magico: boolean; /** id do item do catálogo (só itens comuns de f.itens) */ id?: string }[];
  avisos: string[];
  /** Os avisos de criação, etiquetados com o passo a que pertencem (usado pelo assistente de criação). */
  pendencias: Pendencia[];
  /** Resultado da checagem de pré-requisitos por poder (id -> faltando). */
  prereq: Record<string, string[]>;
  /** O que falta para um poder (possuído ou não) com o estado atual da ficha ([] = cumpre). */
  faltaPrereq: (poderId: string) => string[];
}

/** Passos do assistente de criação a que um aviso pode pertencer ('poderes' = poderes gerais escolhidos no modo Editar). */
export type Passo = 'raca' | 'classe' | 'atributos' | 'origem' | 'pericias' | 'divindade' | 'equipamento' | 'magias' | 'detalhes' | 'poderes';

export interface Pendencia {
  passo: Passo;
  texto: string;
  /** true = falta de pré-requisito de poder (o assistente só bloqueia no fim, pois perícias de passos seguintes podem cumpri-lo) */
  prereq?: boolean;
}

/** Um botão gasto num ataque. `pm` é o que ainda está pago (0 depois de devolvido). */
export interface ItemUso {
  chave: string;
  nome: string;
  pm: number;
  /** o livro só cobra quando acerta */
  soAcerto?: boolean;
  /** errando, continua valendo para o próximo ataque (Assassinar) */
  ateAcertar?: boolean;
  /** acertando, volta metade (Campeão) */
  metadeNoAcerto?: boolean;
  /** arma Harmonizada: 1 PM deste botão já voltou no ataque */
  harmonia?: boolean;
  voltou?: number;
  grau?: number;
  /** a pessoa já mexeu no botão: o aviso sai da tela */
  calado?: boolean;
}

export interface UsoAtaque {
  /** na mesa, o id da ação (é o do cartão) */
  id: string;
  arma: string;
  mesa?: boolean;
  /** o cartão já apareceu */
  chegou?: boolean;
  /** foi um teste de perícia, não um ataque */
  teste?: boolean;
  fase: 'pendente' | 'usado' | 'acertou' | 'errou' | 'recusado' | 'sem-resposta' | 'desfeito';
  itens: ItemUso[];
}
