import type { EntradaHb } from '../homebrew/modelo';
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

export interface Efeito {
  tipo: string;
  [chave: string]: unknown;
}

export interface Habilidade {
  id: string;
  nome: string;
  descricao: string;
  efeitos?: Efeito[];
}

export interface Raca {
  id: string;
  nome: string;
  tamanho: string;
  deslocamento_m: number;
  efeitos: Efeito[];
  habilidades: Habilidade[];
}

export interface Origem {
  id: string;
  nome: string;
  itens?: { texto: string; quantidade: number }[];
  /** Itens podem ser ids (string) ou objetos: {escolha:{...}} / {pericia, especializacao}. */
  beneficios: { pericias: unknown[]; poderes: unknown[] };
  poder_unico?: { id: string; nome: string; descricao: string };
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
  opcoes?: Prereq[][];
}

export interface PoderClasse {
  id: string;
  nome: string;
  descricao: string;
  prerequisitos: Prereq[];
}

export interface Classe {
  id: string;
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
  magias?: { tradicao: string; atributo: string; circulos_por_nivel: Record<string, number>; magias_conhecidas: string };
}

export interface Deus {
  id: string;
  nome: string;
  descricao?: string;
  arma_preferida?: string;
  poderes_concedidos: string[];
  crencas_objetivos?: string;
  obrigacoes_restricoes?: string;
  canalizar_energia?: string;
  devotos?: { texto?: string };
}

export interface Arma {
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
}

export interface Armadura {
  id: string;
  nome: string;
  tipo: 'leve' | 'pesada' | 'escudo';
  defesa: number;
  penalidade: number; // negativa (ou 0)
  espacos: number;
  preco_ts?: number | null;
  efeitos: Efeito[];
}

export interface Item {
  id: string;
  nome: string;
  categoria: string;
  espacos: number | null;
  preco_ts?: number | null;
  descricao: string;
}

export interface Magia {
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

export interface Poder {
  id: string;
  nome: string;
  categoria: string;
  descricao: string;
  prerequisitos: Prereq[];
}

export interface Condicao {
  id: string;
  nome: string;
  descricao: string;
  efeitos: Efeito[];
}

export interface ItemMagico {
  id: string;
  nome: string;
  categoria: string;
  descricao: string;
  preco_ts: number | null;
  subtipo?: string;
}

export interface Melhoria {
  id: string;
  nome: string;
  descricao: string;
  aplica_a: string[];
}

export interface Pericia {
  id: string;
  nome: string;
  atributo: AtributoId;
  somente_treinada: boolean;
  penalidade_armadura: boolean;
}

export interface Catalogo {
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
  /** 0 PV ou menos (queda.ts): o que a queda marcou, o PV visto por último e se já estabilizou */
  queda?: { adicionou: string[]; pv: number; estavel?: boolean };
  // equipamento
  armas: EquipEscolhido[];
  armadura: EquipEscolhido | null;
  escudo: EquipEscolhido | null;
  itens: { id: string; quantidade: number; magico?: boolean }[];
  dinheiro: number;
  /** Itens livres (origem, caseiros): nome, quantidade, espaços. */
  itensLivres: { nome: string; quantidade: number; espacos: number }[];
  // poderes / magias
  /** Um slot por poder de classe a que o nível dá direito (id do poder; atributo para Aumento de Atributo). */
  poderesClasse: { id: string; atributo?: AtributoId; /** classe a que o slot pertence (ausente = Ficha.classeId) */ classe?: string; /** nível do personagem em que foi ganho (patamar do Aumento de Atributo) */ nivel?: number }[];
  poderesGerais: string[];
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
  // campos livres da ficha em jogo (texto/contadores digitados; não entram em cálculos; ausente = vazio)
  resistencias?: string;
  reducaoDano?: string;
  imunidades?: string;
  vulnerabilidades?: string;
  /** Defesas estruturadas (combate). Presentes, substituem o texto livre acima, que continua guardado. */
  defesas?: Defesas;
  /** Dano de combate já aplicado (por id de ação): evita aplicar duas vezes e permite desfazer. */
  danosCombate?: RegistroDano[];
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
}

// ---------- Resultado dos cálculos ----------

export interface Parcela {
  rotulo: string;
  valor: number;
  /** penalidade de condição no teste (o ataque troca a da perícia pela mais severa, sem somar) */
  condicao?: boolean;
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
  armaId: string;
  nome: string;
  /** perícia usada no teste */
  pericia: string;
  /** perícia do livro (Luta no corpo a corpo, Pontaria nos demais) */
  periciaPadrao: string;
  /** à distância (arma de disparo ou arremesso, ou rolado com Pontaria): muda a Defesa de um alvo caído */
  aDistancia: boolean;
  /** a condição que entrou no teste ("Abalado −2") */
  notaCondicao?: string;
  proficiente: boolean;
  teste: Calculo;
  dano: string;
  danoCalculo: Calculo;
  critico: string;
  tipoDano: string;
  alcance: string;
  /** valores do livro para tipo de dano, alcance e crítico (para restaurar o que o usuário trocou) */
  padrao: { tipoDano: string; alcance: string; critico: string; nome?: string; dano?: string };
  /** texto livre das opções do ataque */
  descricao?: string;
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
}

export interface Derivados {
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
  armaduraEscudo: { armadura: string; escudo: string; penalidade: number; proficienteArmadura: boolean; proficienteEscudo: boolean };
  habilidades: HabilidadeListada[];
  cdMagia: Calculo | null;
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
