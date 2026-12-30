// O que os itens em uso dão à ficha, com a regra de acúmulo e a origem de cada ponto. TypeScript puro.
// Acúmulo (Livro Básico, linhas 52588-52607 e 69964-69968): itens não somam entre si; vale o maior bônus e a pior
// penalidade. Na Defesa e na penalidade de armadura, armadura + escudo + um outro item.
import { pecasDaFicha, temItemEmUso, type Peca } from './emUso';
import { naForma } from './formaSelvagem';
import { encantosDaPeca, especificoDe, magicosNaConta, encantosDoItem } from './magicos';
import { melhoriasDoItem } from './melhorias';
import { requerOk, valorDe, type CtxMotor } from './motorEfeitos';
import { comSinal } from './formato';
import type { AtributoId, Catalogo, Efeito, Ficha, Parcela } from './tipos';

/** Encantos da conta antiga: ficha que ainda não aceitou os itens mágicos (`magicosNaConta`). */
export const ENCANTOS: Record<string, Efeito[]> = {
  formidavel: [{ tipo: 'ataque', valor: 2 }, { tipo: 'dano', valor: 2 }],
  magnifica: [{ tipo: 'ataque', valor: 4 }, { tipo: 'dano', valor: 4 }],
  defensor: [{ tipo: 'defesa', valor: 2 }],
  defensora: [{ tipo: 'defesa', valor: 2 }],
  guardiao2: [{ tipo: 'defesa', valor: 4 }],
  protetor: [{ tipo: 'resistencia', teste: 'todas', valor: 2 }],
};

export interface Bonus {
  alvo: string;
  peca: string;
  corpo: boolean;
  /** ligado pela pessoa (condicional ou ativado): aparece em parcela própria */
  ligado?: boolean;
  fonte: string;
  valor: number;
}

export interface Interruptor {
  chave: string;
  peca: string;
  fonte: string;
  /** texto do botão (a condição) */
  condicao: string;
  /** "+2 Sobrevivência" */
  resumo: string;
  ligado: boolean;
  /** gasta uma unidade do item ao ligar */
  consome?: boolean;
  /** perícias que mudam (para o botão aparecer junto delas) */
  pericias: string[];
  /** PM que sai da ficha ao ligar */
  pm?: number;
  /** degraus que dá para pagar, do menor para o maior */
  graus?: { k: number; pm: number; rotulo: string }[];
  grau?: number;
  /** um clique: paga e faz, não fica ligado */
  acao?: boolean;
  /** vale para um ataque só: desliga sozinho depois dele */
  porAtaque?: boolean;
  /** o livro só cobra quando o ataque acerta */
  soAcerto?: boolean;
  /** vale para qualquer ataque, não só o das armas em que o botão aparece */
  qualquerAtaque?: boolean;
  /** errando, continua valendo (o PM não volta) */
  ateAcertar?: boolean;
  /** só é gasto no ataque se o botão desta outra habilidade também estiver ligado */
  consomeCom?: string;
  /** acertando, volta metade do PM (Campeão) */
  metadeNoAcerto?: boolean;
  /** o custo já vem reduzido por outra coisa: outra redução não entra por cima */
  reduzido?: boolean;
  /** por que não dá para ligar agora */
  bloqueio?: string;
  /** em que grupo aparece em "Ligar quando valer" (ausente = poderes) */
  secao?: 'classe' | 'poderes' | 'itens' | 'situacao';
  /** dados que "Usar" rola */
  rolar?: string;
  /** o que usar ou ligar dá */
  ganha?: { pvTemp?: number; pmTemp?: number; pm?: number; /** o PM temporário se soma até isto */ teto?: number; cura?: boolean; /** PV temporários iguais ao rolado */ pvTempRolado?: boolean };
}

export interface ArmaConta {
  ataque: Parcela[];
  dano: Parcela[];
  /** dano que não multiplica no crítico */
  extraFixo: number;
  extraDados: string[];
  margem: number;
  mult: number;
  passos: number;
  alcanceCategoria: number;
  adaptavel: boolean;
  duasMaosMarcial: boolean;
  atributoAtaque?: AtributoId;
  letal: boolean;
  maos: 0 | 1 | 2;
  notas: string[];
  interruptores: Interruptor[];
  // ----- itens mágicos (F2e) -----
  /** a margem de ameaça dobra antes dos outros aumentos */
  dobra?: boolean;
  /** dano a mais só no crítico (Dilacerante, Lancinante) */
  noCritico?: { valor: number; ouBonus?: boolean; fonte: string };
  /** tipo de dano no lugar do da arma */
  tipoDano?: string;
  /** dados no lugar dos da arma */
  danoBase?: string;
  /** o dado do ataque furtivo com esta arma */
  dadoFurtivo?: string;
  /** dá para arremessar (ganha uma linha de ataque) */
  arremessavel?: boolean;
}

/** O que um item vestido ou empunhado soma em ataques que não são dele. */
export interface GeralArma {
  /** 'corpo_a_corpo', 'distancia', 'desarmado', 'escudo' ou 'todas' */
  armas: string;
  tipo: 'ataque' | 'dano' | 'dano_extra' | 'passo_dano';
  valor: number;
  dados?: string;
  fonte: string;
}

export interface MagiaItem {
  tipo: 'cd' | 'limite' | 'custo';
  valor: number;
  fonte: string;
  /** de que item vem: o que é do mesmo item soma, entre itens vale o melhor */
  peca: string;
  tradicao?: string;
  classe?: string;
  alcance?: string;
  /** soma com as outras reduções (Cajado do poder, Símbolo abençoado) */
  cumulativo?: boolean;
}

export interface ContaItens {
  pecas: Peca[];
  /**
   * Bônus por alvo: `pericia:<id>`, `defesa`, `pen`, `pv`, `pm`, `deslocamento`, `carga`, `teste:<atr>`.
   * Em `defesa` e `pen` não vêm os números fixos da armadura e do escudo: esses estão em `corpo`.
   */
  alvo: (alvo: string) => { parcelas: Parcela[]; notas: string[] };
  /** soma fixa das melhorias da armadura ou do escudo em uso, em `defesa` ou `pen` */
  corpo: (alvo: 'defesa' | 'pen', peca: 'armadura' | 'escudo') => number;
  /** por posição em `f.armas`; a manopla vai no `desarmado` */
  armas: Map<number, ArmaConta>;
  desarmado: ArmaConta;
  /** maior Des que a armadura pesada em uso ainda deixa somar */
  desNaPesada: number;
  /** `magico`: vem de item mágico (a conta das defesas soma esses à parte) */
  rd: { valor: number; dano?: string; fonte: string; magico?: boolean }[];
  magia: MagiaItem[];
  interruptores: Interruptor[];
  /** espaços a menos por linha: `arma:<i>`, `item:<i>`, `armadura`, `escudo` */
  espacosMenos: Map<string, number>;
  // ----- itens mágicos (F2e) -----
  gerais: GeralArma[];
  /** interruptores que valem para ataques de itens que não são a arma */
  geraisBotoes: { armas: string; botao: Interruptor }[];
  /** perícia para as peças ("armadura", "escudo") cuja penalidade não vale nela */
  semPenalidadePericia: Map<string, Set<Peca['tipo']>>;
  /** "voo 12 m (Botas aladas)" */
  deslocamentos: string[];
  /** Braceletes: Defesa que não soma com armadura */
  bracelete: { valor: number; fonte: string } | null;
  /** a armadura deixa somar Destreza como leve */
  comoLeve: boolean;
  /** Cinto do campeão: níveis a mais na Briga */
  briga: { niveis: number; fonte: string } | null;
  /** Cinto do campeão: +1 no bônus da Torcida */
  torcida: string | null;
  /** o que os itens em uso mudam no lançamento de magias (Cajado da destruição e da vida) */
  lancamento: { fonte: string; dano_por_dado?: number; cura_por_dado?: number }[];
  /** Costela de Lich na mão: não recupera PV por cura mágica (o nome do item) */
  semCuraMagica: string | null;
}

const PERICIAS_DE: Record<string, string[]> = { todas: ['fortitude', 'reflexos', 'vontade'] };

export function acumular(lista: readonly Bonus[], livro: boolean, corposSomam: boolean): { parcelas: Parcela[]; notas: string[] } {
  const notas: string[] = [];
  let vale: readonly Bonus[] = lista;
  if (livro) {
    const fora = new Set<Bonus>();
    for (const sinal of [1, -1]) {
      const porPeca = new Map<string, Bonus[]>();
      for (const b of lista) {
        if (Math.sign(b.valor) !== sinal || (corposSomam && b.corpo)) continue;
        porPeca.set(b.peca, [...(porPeca.get(b.peca) ?? []), b]);
      }
      const somaDe = (l: Bonus[]) => l.reduce((s, b) => s + b.valor, 0);
      const ordem = [...porPeca.values()].sort((a, b) => Math.abs(somaDe(b)) - Math.abs(somaDe(a)));
      for (const grupo of ordem.slice(1)) {
        for (const b of grupo) fora.add(b);
        notas.push(`não acumula: ${grupo.map((b) => `${b.fonte} ${comSinal(b.valor)}`).join(', ')}`);
      }
    }
    vale = lista.filter((b) => !fora.has(b));
  }
  return { parcelas: vale.filter((b) => b.valor !== 0).map((b) => ({ rotulo: b.fonte, valor: b.valor })), notas };
}

const armaVazia = (maos: 0 | 1 | 2 = 0): ArmaConta => ({ ataque: [], dano: [], extraFixo: 0, extraDados: [], margem: 0, mult: 0, passos: 0, alcanceCategoria: 0, adaptavel: false, duasMaosMarcial: false, letal: false, maos, notas: [], interruptores: [] });

/** Efeitos que mexem na arma onde estão (valem qualquer que seja a mão). */
const SO_NA_ARMA = new Set(['ataque', 'dano', 'dano_extra', 'atributo_ataque', 'margem_ameaca', 'mult_critico', 'passo_dano', 'alcance_categoria', 'adaptavel', 'duas_maos_marcial']);

/** O que os poderes mudam nos itens: falta de ferramenta que não pesa e bônus que toma o lugar do aprimorado. */
export interface PoderesNosItens {
  semPenalidade: (item: string) => boolean;
  bonusDoPoder: ReadonlySet<string>;
}

export function contaItens(f: Ficha, cat: Catalogo, ctx: CtxMotor, poderes?: PoderesNosItens): ContaItens {
  const livro = f.livroARisca !== false;
  const pecas = pecasDaFicha(f, cat, livro);
  const ligados = new Set(Array.isArray(f.efeitosLigados) ? f.efeitosLigados.filter((x): x is string => typeof x === 'string') : []);
  const bonus: Bonus[] = [];
  const notas = new Map<string, string[]>();
  const armas = new Map<number, ArmaConta>();
  const desarmado = armaVazia();
  let desNaPesada = 0;
  const rd: ContaItens['rd'] = [];
  const magia: MagiaItem[] = [];
  const interruptores: Interruptor[] = [];
  const espacosMenos = new Map<string, number>();
  const magicos = magicosNaConta(f);
  const gerais: GeralArma[] = [];
  const geraisBotoes: ContaItens['geraisBotoes'] = [];
  const semPenalidadePericia = new Map<string, Set<Peca['tipo']>>();
  const deslocamentos: string[] = [];
  let bracelete: ContaItens['bracelete'] = null;
  let comoLeve = false;
  let briga: ContaItens['briga'] = null;
  let torcida: string | null = null;
  const lancamento: ContaItens['lancamento'] = [];
  let semCuraMagica: string | null = null;
  /** o efeito que está sendo aplicado é de um item mágico */
  let daMagica = false;
  const nomePericia = (id: string) => cat.pericias.find((p) => p.id === id)?.nome ?? id;

  const anotar = (alvo: string, texto: string) => notas.set(alvo, [...(notas.get(alvo) ?? []), texto]);

  /** as perícias de um `pericia_bonus`, já resolvida a escolha do item */
  const periciasDe = (e: Efeito, p: Peca): string[] => {
    const v = e.pericia;
    if (e.tipo === 'resistencia') return PERICIAS_DE[String(e.teste)] ?? [String(e.teste)];
    if (v === 'escolha') {
      const escolhida = f.itens?.[p.indice]?.escolha;
      return escolhida && cat.itens[p.id]?.escolha?.pericia.includes(escolhida) ? [escolhida] : [];
    }
    if (typeof v === 'string') return [v];
    if (Array.isArray(v)) return v.filter((x): x is string => typeof x === 'string');
    const porAtributo = v as { atributo?: string; exceto?: string[] } | undefined;
    return porAtributo?.atributo ? cat.pericias.filter((x) => (f.atributoPericia?.[x.id] ?? x.atributo) === porAtributo.atributo && !porAtributo.exceto?.includes(x.id)).map((x) => x.id) : [];
  };

  const resumoDe = (e: Efeito, valor: number, p: Peca): string => {
    const n = comSinal(valor);
    switch (e.tipo) {
      case 'pericia_bonus': {
        const l = periciasDe(e, p);
        const porAtributo = typeof e.pericia === 'object' && !Array.isArray(e.pericia) ? (e.pericia as { atributo?: string }).atributo : undefined;
        return `${n} ${porAtributo ? `perícias de ${porAtributo.toUpperCase()}` : l.map(nomePericia).join(', ')}`;
      }
      case 'resistencia':
        return `${n} ${e.teste === 'todas' ? 'resistências' : nomePericia(String(e.teste))}`;
      case 'teste_atributo':
        return `${n} testes de ${String(e.atributo).toUpperCase()}`;
      case 'ataque':
        return `${n} no ataque`;
      case 'defesa':
        return `${n} na Defesa`;
      case 'carga':
        return `${n} de carga`;
      case 'cd_magia':
        return `${n} na CD`;
      case 'dano_extra':
        return `+${String(e.dados ?? e.valor)} de dano`;
      case 'lembrete':
        return String(e.texto);
      case 'dano_base':
        return `dano ${String(e.valor)}`;
      case 'dado_furtivo':
        return `ataque furtivo com ${String(e.valor)}`;
      case 'tipo_dano':
        return `dano de ${String(e.valor)}`;
      default:
        return valor ? n : '';
    }
  };

  /** aplica um efeito de uma peça (ou de um item que falta) */
  const aplicar = (e: Efeito, p: Peca, fonte: string, valor: number, arma: ArmaConta | undefined) => {
    const por = (alvo: string) => bonus.push({ alvo, peca: p.chave, corpo: p.tipo === 'armadura' || p.tipo === 'escudo', ...(e.quando ? { ligado: true } : {}), fonte, valor });
    switch (e.tipo) {
      case 'pericia_bonus':
      case 'resistencia':
        for (const id of periciasDe(e, p)) por(`pericia:${id}`);
        break;
      case 'teste_atributo':
        por(`teste:${String(e.atributo)}`);
        break;
      case 'defesa':
        if (e.bracelete) {
          if (valor > (bracelete?.valor ?? 0)) bracelete = { valor, fonte };
        } else por('defesa');
        break;
      case 'penalidade_armadura':
        por('pen');
        break;
      case 'deslocamento_bonus':
        por('deslocamento');
        break;
      case 'pv_bonus':
        por('pv');
        break;
      case 'pm_bonus':
        por('pm');
        break;
      case 'carga':
        por('carga');
        break;
      case 'des_na_pesada':
        if (p.tipo === 'armadura') desNaPesada += valor;
        break;
      case 'reducao_dano':
        rd.push({ valor, ...(typeof e.dano === 'string' ? { dano: e.dano } : {}), fonte, ...(daMagica ? { magico: true } : {}) });
        break;
      case 'cd_magia':
      case 'limite_pm':
      case 'custo_pm_magia':
        magia.push({
          tipo: e.tipo === 'cd_magia' ? 'cd' : e.tipo === 'limite_pm' ? 'limite' : 'custo', valor, fonte, peca: p.chave,
          ...(typeof e.tradicao === 'string' ? { tradicao: e.tradicao } : {}), ...(typeof e.classe === 'string' ? { classe: e.classe } : {}), ...(typeof e.alcance === 'string' ? { alcance: e.alcance } : {}),
          ...(e.cumulativo ? { cumulativo: true } : {}),
        });
        break;
      case 'ataque':
        arma?.ataque.push({ rotulo: fonte, valor });
        break;
      case 'dano':
        arma?.dano.push({ rotulo: fonte, valor });
        break;
      case 'dano_extra':
        if (!arma) break;
        if (typeof e.dados === 'string') arma.extraDados.push(e.dados);
        else arma.extraFixo += valor;
        break;
      case 'atributo_ataque':
        if (arma) arma.atributoAtaque = e.atributo as AtributoId;
        break;
      case 'margem_ameaca':
        if (arma) arma.margem += valor;
        break;
      case 'mult_critico':
        if (arma) arma.mult += valor;
        break;
      case 'passo_dano':
        if (arma) arma.passos += valor;
        break;
      case 'alcance_categoria':
        if (arma) arma.alcanceCategoria += valor;
        break;
      case 'adaptavel':
        if (arma) arma.adaptavel = true;
        break;
      case 'duas_maos_marcial':
        if (arma) arma.duasMaosMarcial = true;
        break;
      case 'letal':
        desarmado.letal = true;
        break;
      case 'lembrete':
        if (typeof e.pericia === 'string') anotar(`pericia:${e.pericia}`, `${fonte}: ${String(e.texto)}`);
        else if (typeof e.alvo === 'string') anotar(e.alvo, `${fonte}: ${String(e.texto)}`);
        else if (magicos && arma) arma.notas.push(`${fonte}: ${String(e.texto)}`);
        break;
      case 'nota_arma':
        arma?.notas.push(`${fonte}: ${String(e.texto)}`);
        break;
      case 'dobra_margem':
        if (arma) arma.dobra = true;
        break;
      case 'dano_critico':
        // Lancinante toma o lugar da Dilacerante: fica o maior
        if (arma && valor > (arma.noCritico?.valor ?? 0)) arma.noCritico = { valor, ...(e.ou_bonus ? { ouBonus: true } : {}), fonte };
        break;
      case 'tipo_dano':
        if (arma) arma.tipoDano = String(e.valor);
        break;
      case 'dano_base':
        if (arma) arma.danoBase = String(e.valor);
        break;
      case 'dado_furtivo':
        if (arma) arma.dadoFurtivo = String(e.valor);
        break;
      case 'arremessavel':
        if (arma) arma.arremessavel = true;
        break;
      case 'sem_penalidade':
        // Acrobático e Sombrio: só a penalidade do item encantado
        semPenalidadePericia.set(String(e.valor), (semPenalidadePericia.get(String(e.valor)) ?? new Set()).add(p.tipo));
        break;
      case 'deslocamento_modo':
        deslocamentos.push(`${String(e.modo)} ${valor ? `${valor} m` : 'igual ao deslocamento'} (${fonte})`);
        break;
      case 'como_leve':
        if (p.tipo === 'armadura') comoLeve = true;
        break;
      case 'briga':
        briga = { niveis: valor, fonte };
        break;
      case 'torcida':
        torcida = fonte;
        break;
      case 'lancamento':
        if (e.sem_cura_magica) semCuraMagica = fonte;
        // (o dos esotéricos entra no lançamento, por `componentes.ts`)
        if (typeof e.dano_por_dado === 'number' || typeof e.cura_por_dado === 'number') lancamento.push({ fonte, ...(typeof e.dano_por_dado === 'number' ? { dano_por_dado: e.dano_por_dado } : {}), ...(typeof e.cura_por_dado === 'number' ? { cura_por_dado: e.cura_por_dado } : {}) });
        break;
      case 'robe': {
        // Robe do arquimago: Defesa +5 + o maior círculo arcano; metade disso nas resistências
        const circulo = ctx.circuloArcano ?? 0;
        if (!circulo) break;
        por('defesa');
        bonus[bonus.length - 1].valor = valor + circulo;
        for (const id of PERICIAS_DE.todas) bonus.push({ alvo: `pericia:${id}`, peca: p.chave, corpo: false, fonte, valor: Math.floor((valor + circulo) / 2) });
        break;
      }
    }
  };

  for (const p of pecas) {
    if (p.tipo === 'arma') armas.set(p.indice, armaVazia(p.maos));
    const arma = p.tipo === 'arma' ? armas.get(p.indice) : p.id === 'manopla' && p.vale ? desarmado : undefined;
    // o que a própria peça traz (armas, itens, armaduras)
    const proprios: Efeito[] =
      p.tipo === 'arma' ? (cat.armas[p.id].efeitos ?? []) : p.tipo === 'item' ? (cat.itens[p.id].efeitos ?? []).filter((e) => !e.sem_item)
        : p.tipo === 'magico' ? [...(cat.itens[cat.itensMagicos[p.id].base ?? '']?.efeitos ?? []).filter((e) => !e.sem_item), ...(cat.itensMagicos[p.id].efeitos ?? [])] : cat.armaduras[p.id].efeitos;
    const fontes: Fonte[] = [{ id: p.id, nome: p.nome, efeitos: proprios, melhoria: false }];
    const equip = p.tipo === 'arma' || p.tipo === 'armadura' || p.tipo === 'escudo' ? p.tipo : null;
    const esp = magicos && equip ? especificoDe(cat, p.id, p.mods) : undefined;
    if (esp) {
      fontes.push({ id: esp.id, nome: esp.nome, efeitos: esp.efeitos ?? [], melhoria: false });
      for (const m of esp.melhorias ?? []) if (cat.melhorias[m]?.efeitos) fontes.push({ id: m, nome: `${esp.nome} (${cat.melhorias[m].nome})`, efeitos: cat.melhorias[m].efeitos!, melhoria: true });
    }
    if (magicos && equip) {
      for (const m of encantosDaPeca(cat, equip, p.id, p.mods, livro)) {
        const x = cat.itensMagicos[m];
        fontes.push({ id: m, nome: `${p.nome} (${x.nome})`, efeitos: x.efeitos ?? [], melhoria: true, encanto: true });
      }
    }
    // encantos e maldições do item da mochila
    if (magicos && p.tipo === 'item') {
      for (const m of encantosDoItem(cat, cat.itens[p.id], p.mods, livro)) {
        const x = cat.itensMagicos[m];
        fontes.push({ id: m, nome: `${p.nome} (${x.nome})`, efeitos: x.efeitos ?? [], melhoria: true, encanto: true });
      }
    }
    // pré-requisito, exclusão e a superior no lugar da inferior (encantos passam direto)
    for (const m of melhoriasDoItem(cat, p.mods, { categorias: p.categorias, itemId: p.id }, livro).valem) {
      if (magicos && cat.itensMagicos[m]) continue;
      const efeitos = cat.melhorias[m]?.efeitos ?? ENCANTOS[m];
      if (!efeitos) continue;
      const nomeMod = cat.melhorias[m]?.nome ?? cat.itensMagicos[m]?.nome ?? m;
      fontes.push({ id: m, nome: `${p.nome} (${nomeMod})`, efeitos, melhoria: true });
    }
    // aprimorado: +1 no que o item já soma em perícia; na ferramenta que tira uma penalidade, +1 nessa perícia
    // (Curandeira Perfeita: o +5 da maleta aprimorada é do poder, no lugar do +1 do item)
    const aprimorado = p.tipo === 'item' && poderes?.bonusDoPoder.has(p.id) ? undefined : fontes.find((x) => x.melhoria && x.efeitos.some((e) => e.tipo === 'aprimora' && serve(e, p)));
    let tira: Efeito[] = [];
    if (aprimorado && p.tipo === 'item') {
      // "montado sem sela" é a falta; quem tem a sela aprimorada é "montado com sela"
      tira = (cat.itens[p.id].efeitos ?? []).filter((e) => e.sem_item).map(({ sem_item: _, ...e }) => ({ ...e, valor: 1, ...(typeof e.condicao === 'string' ? { condicao: e.condicao.replace(/\bsem\b/, 'com') } : {}) }));
      if (tira.length) aprimorado.efeitos = [...aprimorado.efeitos, ...tira];
    }
    // o desconto de espaço vale guardado ou em uso
    const menos = fontes.reduce((s, x) => s + x.efeitos.reduce((t, e) => t + (e.tipo === 'espacos' && serve(e, p) ? -valorDe(e.valor, ctx) : 0), 0), 0);
    if (menos > 0) espacosMenos.set(p.tipo === 'arma' || p.tipo === 'item' ? `${p.tipo}:${p.indice}` : p.tipo, menos);

    const repetidos = livro ? encantosRepetidos(fontes, p, ctx) : new Map<Efeito, string>();
    for (const fonte of fontes) {
      daMagica = !!cat.itensMagicos[fonte.id];
      fonte.efeitos.forEach((e, i) => {
        // (o atributo dos itens entra em calcularAtributos; a magia e o manual são botões de "Usar")
        if (e.tipo === 'aprimora' || e.tipo === 'espacos' || e.tipo === 'magia' || e.tipo === 'manual' || e.tipo === 'ataque_harmonizado' || !serve(e, p) || !requerOk(e.requer, ctx)) return;
        const vence = repetidos.get(e);
        if (vence) {
          const nota = `não acumula: ${fonte.nome} ${comSinal(valorDe(e.valor, ctx))} (vale ${vence})`;
          if (e.tipo === 'ataque' || e.tipo === 'dano') arma?.notas.push(nota);
          else anotar(e.tipo === 'defesa' ? 'defesa' : 'pericia:fortitude', nota);
          return;
        }
        // Caçadora: o alcance só muda em arma de disparo ou arremesso
        if (e.somente_distancia && !(p.tipo === 'arma' && cat.armas[p.id].alcance_tipo !== 'corpo_a_corpo')) return;
        // escudo animado, esmagador...: o que soma em ataques que não são desta peça
        if (typeof e.armas === 'string') {
          // Lança animalesca: só na Forma Selvagem, com a lança que estava na mão (a forma a recolhe)
          if (e.armas === 'forma' ? !(p.emUso && naForma(f)) : !p.vale) return;
          const armasDe = e.armas;
          const dados = typeof e.dados === 'string' ? e.dados : undefined;
          const valor = dados ? 0 : valorDe(e.valor, ctx);
          const entra = (rotulo: string) => gerais.push({ armas: armasDe, tipo: e.tipo as GeralArma['tipo'], valor, ...(dados ? { dados } : {}), fonte: rotulo });
          if (!e.quando) return entra(fonte.nome);
          const chave = `${p.chave}|${fonte.id}|${i}`;
          const condicao = String(e.condicao);
          const botao: Interruptor = { chave, peca: p.chave, secao: 'itens', fonte: fonte.nome, condicao, resumo: dados ? `+${dados} de dano` : resumoDe(e, valor, p), ligado: ligados.has(chave), pericias: [] };
          interruptores.push(botao);
          geraisBotoes.push({ armas: armasDe, botao });
          if (botao.ligado) entra(`${fonte.nome}: ${condicao}`);
          return;
        }
        // Língua do deserto: o fogo vem junto com o botão da lâmina em chamas
        if (typeof e.junto === 'number') {
          if (ligados.has(`${p.chave}|${fonte.id}|${e.junto}`)) aplicar(e, p, fonte.nome, 0, arma);
          return;
        }
        if (e.tipo === 'atributo') {
          if (!e.quando || !p.vale) return;
          const chave = `atributo|${fonte.id}|${i}`;
          interruptores.push({ chave, peca: p.chave, secao: 'itens', fonte: fonte.nome, condicao: String(e.condicao), resumo: `${comSinal(Number(e.valor))} ${String(e.atributo).toUpperCase()}`, ligado: ligados.has(chave), pericias: [] });
          return;
        }
        // (o lembrete da arma aparece mesmo com ela guardada)
        const naArma = !!arma && (SO_NA_ARMA.has(e.tipo) || e.tipo === 'lembrete' || DA_ARMA_MAGICA.has(e.tipo) || (e.tipo === 'acao' && p.tipo === 'arma'));
        // fora da arma, o item precisa estar em uso e caber nos limites; menos o Aprimorado na própria perícia da ferramenta
        if (!naArma && !p.vale && !(tira.includes(e) && p.quantidade > 0)) return;
        let valor = e.tipo === 'arremessavel' || e.tipo === 'tipo_dano' || e.tipo === 'dano_base' || e.tipo === 'dado_furtivo' ? 0 : valorDe(e.valor, ctx);
        if (aprimorado && !fonte.melhoria && e.tipo === 'pericia_bonus' && valor > 0) valor += 1;
        // habilidade de item com botão: paga, rola e não fica ligada
        if (e.tipo === 'acao') {
          const chave = `${p.chave}|${fonte.id}|${i}`;
          // "{for}": o dano igual à Força (armadura Espinhosa); Força negativa não causa dano
          const comFor = (t: unknown) => String(t).replace('{for}', String(Math.max(0, ctx.attr('for'))));
          const it: Interruptor = {
            chave, peca: p.chave, secao: 'itens', fonte: fonte.nome, condicao: comFor(e.resumo), resumo: comFor(e.resumo), ligado: false, pericias: [], acao: true,
            ...(typeof e.pm === 'number' && e.pm ? { pm: e.pm } : {}), ...(typeof e.rolar === 'string' ? { rolar: comFor(e.rolar) } : {}), ...(e.ganha ? { ganha: e.ganha as Interruptor['ganha'] } : {}),
          };
          interruptores.push(it);
          if (naArma) arma!.interruptores.push(it);
          return;
        }
        if (!e.quando) {
          aplicar(e, p, fonte.nome, valor, arma);
          return;
        }
        // consumíveis de pontos temporários têm o botão "usar" (não são um liga/desliga)
        if (e.tipo === 'pv_temp' || e.tipo === 'pm_temp') return;
        const chave = `${p.chave}|${fonte.id}|${i}`;
        const condicao = String(e.condicao ?? 'ligar');
        const it: Interruptor = {
          chave, peca: p.chave, secao: 'itens', fonte: fonte.nome, condicao, resumo: resumoDe(e, valor, p), ligado: ligados.has(chave), pericias: e.tipo === 'pericia_bonus' || e.tipo === 'resistencia' ? periciasDe(e, p) : [],
          ...(p.tipo === 'item' && cat.itens[p.id].uso === 'consumivel' ? { consome: true } : {}),
          ...(typeof e.pm === 'number' ? { pm: e.pm } : {}),
          ...(e.por_ataque ? { porAtaque: true } : {}),
        };
        interruptores.push(it);
        if (naArma) arma!.interruptores.push(it);
        if (it.ligado) aplicar(e, p, `${fonte.nome}: ${condicao}`, valor, arma);
      });
    }
  }

  // o que se perde sem o item ("sem maleta, −5 em Cura"): só com o livro à risca
  if (livro) {
    for (const item of Object.values(cat.itens)) {
      const falta = (item.efeitos ?? []).filter((e) => e.sem_item && !(e.tipo === 'pericia_bonus' && poderes?.semPenalidade(item.id)));
      if (!falta.length || temItemEmUso(f, cat, item.id, pecas)) continue;
      const nome = `sem ${item.nome.toLowerCase().replace(/\s*\(.*?\)/g, '').replace(/[<>]/g, '')}`;
      const p: Peca = { chave: `falta:${item.id}`, tipo: 'item', id: item.id, nome, indice: -1, categorias: [], mods: [], maos: 0, vestida: false, emUso: true, equipavel: false, vale: true, modos: [], quantidade: 0 };
      falta.forEach((e, i) => {
        const valor = valorDe(e.valor, ctx);
        if (!e.quando) return aplicar(e, p, nome, valor, undefined);
        const chave = `${p.chave}|${item.id}|${i}`;
        const condicao = String(e.condicao);
        const it: Interruptor = { chave, peca: p.chave, secao: 'itens', fonte: nome, condicao, resumo: resumoDe(e, valor, p), ligado: ligados.has(chave), pericias: periciasDe(e, p) };
        interruptores.push(it);
        if (it.ligado) aplicar(e, p, `${nome}: ${condicao}`, valor, undefined);
      });
    }
    // uma penalidade por falta não é "de item": somam entre si (cada uma é de um item diferente que falta)
  }

  // consumível ligado continua valendo depois que a última unidade acabou
  for (const chave of ligados) {
    const [peca, fonte, indice] = chave.split('|');
    if (interruptores.some((x) => x.chave === chave) || !peca?.startsWith('item:')) continue;
    const item = cat.itens[fonte];
    const e = item?.uso === 'consumivel' ? item.efeitos?.[Number(indice)] : undefined;
    if (!e?.quando) continue;
    const p: Peca = { chave: peca, tipo: 'item', id: item.id, nome: item.nome, indice: -1, categorias: [], mods: [], maos: 0, vestida: false, emUso: true, equipavel: false, vale: true, modos: [], quantidade: 0 };
    const valor = valorDe(e.valor, ctx);
    interruptores.push({ chave, peca, secao: 'itens', fonte: item.nome, condicao: String(e.condicao), resumo: resumoDe(e, valor, p), ligado: true, pericias: periciasDe(e, p), consome: true });
    aplicar(e, p, `${item.nome}: ${String(e.condicao)}`, valor, undefined);
  }

  return {
    pecas,
    alvo: (alvo) => {
      const daPeca = alvo === 'defesa' || alvo === 'pen';
      const meus = bonus.filter((b) => b.alvo === alvo && !(daPeca && b.corpo && !b.ligado));
      // penalidades "sem o item" somam: cada uma vem de um item que falta
      const falta = meus.filter((b) => b.peca.startsWith('falta:'));
      const r = acumular(meus.filter((b) => !falta.includes(b)), livro, daPeca);
      return { parcelas: [...r.parcelas, ...falta.map((b) => ({ rotulo: b.fonte, valor: b.valor }))], notas: [...r.notas, ...(notas.get(alvo) ?? [])] };
    },
    corpo: (alvo, peca) => bonus.filter((b) => b.alvo === alvo && b.corpo && !b.ligado && b.peca.startsWith(`${peca}:`)).reduce((s, b) => s + b.valor, 0),
    armas,
    desarmado,
    desNaPesada,
    rd,
    magia,
    interruptores,
    espacosMenos,
    gerais,
    geraisBotoes,
    semPenalidadePericia,
    deslocamentos,
    bracelete,
    comoLeve,
    briga,
    torcida,
    lancamento,
    semCuraMagica,
  };
}

interface Fonte {
  id: string;
  nome: string;
  efeitos: Efeito[];
  melhoria: boolean;
  encanto?: boolean;
}

/**
 * Bônus de encantos não se acumulam (linha 70216): de cada bônus fixo vale o maior entre os encantos (e o que o item
 * específico põe no lugar dele, como a Vingadora sagrada). Devolve os que ficam de fora, com quem os venceu.
 */
function encantosRepetidos(fontes: readonly Fonte[], p: Peca, ctx: CtxMotor): Map<Efeito, string> {
  const melhor = new Map<string, { e: Efeito; valor: number; nome: string }>();
  const fora = new Map<Efeito, string>();
  for (const x of fontes) {
    for (const e of x.efeitos) {
      if (!(x.encanto || e.no_lugar) || e.quando || !['ataque', 'dano', 'defesa', 'resistencia'].includes(e.tipo)) continue;
      if (!serve(e, p) || !requerOk(e.requer, ctx)) continue;
      const valor = valorDe(e.valor, ctx);
      if (valor <= 0) continue;
      const chave = `${e.tipo}|${String(e.teste ?? '')}|${String(e.armas ?? '')}`;
      const atual = melhor.get(chave);
      if (!atual) melhor.set(chave, { e, valor, nome: x.nome });
      else if (valor > atual.valor) {
        fora.set(atual.e, x.nome);
        melhor.set(chave, { e, valor, nome: x.nome });
      } else fora.set(e, atual.nome);
    }
  }
  return fora;
}

/** Efeitos de item mágico que só mexem na arma onde estão. */
const DA_ARMA_MAGICA = new Set(['nota_arma', 'dobra_margem', 'dano_critico', 'tipo_dano', 'dano_base', 'dado_furtivo', 'arremessavel']);

/** `somente` das melhorias: o efeito vale nesta peça? */
function serve(e: Efeito, p: Peca): boolean {
  return !Array.isArray(e.somente) || (e.somente as unknown[]).some((c) => typeof c === 'string' && p.categorias.includes(c));
}

/**
 * O que os itens dão à CD, ao limite de PM ou ao custo das magias de um conjurador. Itens não somam: vale o melhor
 * item, com as melhorias dele
 * (com "Seguir o livro à risca" desligado, somam). `alcance` é o da magia lançada, para o que só vale em magia pessoal.
 */
export function daMagia(lista: readonly MagiaItem[] | undefined, tipo: MagiaItem['tipo'], c: { classe: string; tradicao: string }, livro: boolean, alcance?: string): { valor: number; fonte: string }[] {
  const meus = (lista ?? []).filter(
    (m) => m.tipo === tipo && (!m.tradicao || m.tradicao === c.tradicao) && (!m.classe || m.classe === c.classe) && (!m.alcance || m.alcance === alcance),
  );
  const saida = (l: readonly MagiaItem[]) => l.map((m) => ({ valor: m.valor, fonte: m.fonte }));
  if (!livro || meus.length < 2) return saida(meus);
  const porPeca = new Map<string, MagiaItem[]>();
  for (const m of meus.filter((x) => !x.cumulativo)) porPeca.set(m.peca, [...(porPeca.get(m.peca) ?? []), m]);
  const total = (l: readonly MagiaItem[]) => Math.abs(l.reduce((s, m) => s + m.valor, 0));
  const melhor = porPeca.size ? [...porPeca.values()].reduce((a, b) => (total(b) > total(a) ? b : a)) : [];
  return saida([...melhor, ...meus.filter((x) => x.cumulativo)]);
}
