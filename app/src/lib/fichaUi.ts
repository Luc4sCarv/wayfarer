import { normalizarCores, semCores, type Cores } from './fichaCores';
// Preferências de interface da ficha (não fazem parte do JSON da ficha): modo, tema, layout dos widgets, cores e "mostrar contas".
export type ModoFicha = 'jogar' | 'editar';

/**
 * Temas visuais da ficha (Fase 6.9): Claro, Escuro e Pergaminho. `auto` (o padrão) segue o tema do app:
 * a ficha lê `data-tema-app` em <html> ("claro" ou "escuro"; ausente = escuro).
 */
export type TemaFicha = 'claro' | 'escuro' | 'pergaminho' | 'classica';
export type TemaEscolha = TemaFicha | 'auto';
export const TEMAS: { id: TemaEscolha; rotulo: string }[] = [
  { id: 'claro', rotulo: 'Claro' },
  { id: 'escuro', rotulo: 'Escuro' },
  { id: 'pergaminho', rotulo: 'Pergaminho' },
  { id: 'classica', rotulo: 'Ficha clássica' },
  { id: 'auto', rotulo: 'Seguir o tema do app' },
];
export const TEMA_PADRAO: TemaEscolha = 'auto';
/**
 * Valor salvo -> escolha de tema. Desconhecido, ausente, 'ornamentado' e 'tormenta20' (temas que deixaram de existir) caem no
 * padrão ('auto'); 'moderno' (que era escuro) vira 'escuro'.
 */
export function temaDe(v: unknown): TemaEscolha {
  if (v === 'moderno') return 'escuro';
  return TEMAS.find((t) => t.id === v)?.id ?? TEMA_PADRAO;
}
/** Tema em uso: a escolha da ficha ou, se 'auto', o do app. */
export function temaEfetivo(escolha: TemaEscolha, app: 'claro' | 'escuro'): TemaFicha {
  return escolha === 'auto' ? app : escolha;
}

/** Widgets da ficha (blocos de lib/ficha/blocos/) que o usuário pode reordenar, redimensionar, ocultar e empilhar. */
export type WidgetId =
  | 'cabecalho' | 'retrato' | 'atributos' | 'pv' | 'pm' | 'ataques' | 'defesa' | 'deslocamento' | 'proficiencias'
  | 'habilidades' | 'magias' | 'sobre' | 'pericias' | 'equipamento' | 'notas'
  | 'recursos' | 'condicoes' | 'defesas' | 'sentidos' | 'globais';

/** Colunas da grade (desde a Fase 6.5). */
export const COLUNAS_GRADE = 12;
/** Largura máxima (px) da ficha, centralizada (ver ficha.css). O modelo de referência tem 860 px; 960 mantém a coluna estreita
 *  (4 de 12 colunas) com ~310 px, a mesma da referência, e dá folga à tabela de ataques. */
export const LARG_FICHA_MAX = 960;
/** Largura mínima (px) da ficha para usar a grade de 12 colunas; abaixo disso é 1 coluna (larguras ignoradas). */
export const LARG_GRADE_MIN = 700;
/** Largura mínima (px) que um widget mantém na grade (em ficha estreita, os widgets finos são alargados). */
export const LARG_WIDGET_MIN = 220;
export const ALTURA_MIN = 48;
export const ALTURA_MAX = 2400;
/** Passo (px) do ajuste de altura (arrasto e teclado). */
export const ALTURA_PASSO = 4;
/**
 * Versão do formato de layout salvo. Layouts de versões anteriores (6.4 a 6.6.1) não têm este marcador e voltam ao padrão.
 * 2 e 3 têm o mesmo formato; o 3 diz que foi salvo depois do arranjo em abas da 0.3.1 (ver `layoutSalvo`).
 */
export const LAYOUT_VERSAO = 3;

export interface ItemLayout {
  /** chave do item: o widget (ou, numa pilha, um dos widgets) que ele representa */
  id: WidgetId;
  /** colunas da grade (1 a 12) */
  colunas: number;
  /** altura fixa em px (rolagem interna se o conteúdo não couber); null = automática (altura do conteúdo) */
  altura: number | null;
  visivel: boolean;
  /** pilha (widgets agrupados em abas, na ordem das abas); ausente = widget solto. Sempre inclui `id` e tem 2 ou mais widgets. */
  pilha?: WidgetId[];
  /** aba ativa da pilha */
  ativa?: WidgetId;
}
/** Ordem padrão, com as colunas (de 12) padrão de cada widget. `fixo`: não pode ser ocultado nem empilhado (o cabeçalho tem a engrenagem). */
export interface DefWidget {
  id: WidgetId;
  rotulo: string;
  /** nome na aba, quando o inteiro é comprido */
  curto?: string;
  colunas: number;
  fixo?: boolean;
  /** altura padrão em px (ausente = automática) */
  altura?: number;
  /** largura mínima (px) deste widget em ficha estreita (ausente = LARG_WIDGET_MIN) */
  larguraMin?: number;
}
/**
 * Catálogo na ordem padrão. A grade empacota cada widget no vão mais alto disponível (sem buracos): coluna larga à esquerda
 * (cabeçalho, atributos, PV/PM, pilha Ataques/Habilidades/Magias/Sobre, Defesa...) e coluna estreita à direita (Perícias, Equipamento, Notas...).
 */
export const WIDGETS: DefWidget[] = [
  { id: 'cabecalho', rotulo: 'Cabeçalho', colunas: 6, fixo: true },
  { id: 'retrato', rotulo: 'Imagem do personagem', colunas: 2, larguraMin: 96 },
  { id: 'atributos', rotulo: 'Atributos', colunas: 8 },
  { id: 'pv', rotulo: 'Pontos de vida', colunas: 4 },
  { id: 'pm', rotulo: 'Pontos de mana', colunas: 4 },
  { id: 'ataques', rotulo: 'Ataques', colunas: 8 },
  { id: 'habilidades', rotulo: 'Habilidades e poderes', curto: 'Habilidades', colunas: 8 },
  { id: 'magias', rotulo: 'Magias', colunas: 8 },
  { id: 'sobre', rotulo: 'Sobre o personagem', curto: 'Sobre', colunas: 8 },
  { id: 'defesa', rotulo: 'Defesa e armadura', colunas: 8 },
  { id: 'pericias', rotulo: 'Perícias', colunas: 4 },
  { id: 'deslocamento', rotulo: 'Tamanho e deslocamento', curto: 'Deslocamento', colunas: 4 },
  { id: 'proficiencias', rotulo: 'Proficiências e idiomas', curto: 'Proficiências', colunas: 4 },
  { id: 'equipamento', rotulo: 'Equipamento', colunas: 4 },
  { id: 'notas', rotulo: 'Anotações', colunas: 4 },
  { id: 'condicoes', rotulo: 'Condições', colunas: 4 },
  { id: 'recursos', rotulo: 'Recursos', colunas: 4 },
  { id: 'defesas', rotulo: 'Resistências e imunidades', curto: 'Resistências', colunas: 4 },
  { id: 'sentidos', rotulo: 'Sentidos', colunas: 4 },
  { id: 'globais', rotulo: 'Modificadores globais', curto: 'Globais', colunas: 4 },
];
/**
 * O arranjo padrão (0.3.1): o que se usa em jogo fica no alto e o resto em abas, para a ficha caber em pouca rolagem.
 * Cada linha é um widget ou uma pilha (o primeiro é a chave e a aba inicial), com as colunas dela.
 */
const ARRANJO_PADRAO: [WidgetId[], number][] = [
  [['cabecalho'], 6], [['retrato'], 2], [['pv'], 4], [['pm'], 4],
  [['atributos'], 8],
  [['condicoes', 'recursos'], 4],
  [['defesa'], 8],
  // antes das perícias: na ficha estreita (uma coluna) a ordem é esta
  [['ataques', 'habilidades', 'magias', 'equipamento'], 8],
  [['pericias'], 4],
  [['deslocamento', 'proficiencias', 'sentidos', 'defesas', 'globais'], 8],
  [['notas', 'sobre'], 8],
];
/** A pilha do arranjo "Tudo à mostra" (o padrão até a 0.3.0). */
export const PILHA_PADRAO: WidgetId[] = ['ataques', 'habilidades', 'magias', 'sobre'];

/** Larguras rápidas (frações da grade): Pequeno, Médio, Grande, Inteiro. */
export const PRESETS_LARGURA: { rotulo: string; titulo: string; colunas: number }[] = [
  { rotulo: 'P', titulo: 'Pequeno (1/3)', colunas: 4 },
  { rotulo: 'M', titulo: 'Médio (1/2)', colunas: 6 },
  { rotulo: 'G', titulo: 'Grande (2/3)', colunas: 8 },
  { rotulo: 'Inteiro', titulo: 'Largura inteira', colunas: 12 },
];

const inteiro = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
export const colunasDe = (v: unknown): number | undefined => (inteiro(v) && v >= 1 && v <= COLUNAS_GRADE ? v : undefined);
/** Layouts da 6.4 guardavam `largura` 1 a 3 (de 3 colunas): 1 -> 4, 2 -> 8, 3 -> 12 das 12 colunas. */
export const colunasDeLargura = (v: unknown): number | undefined => (v === 1 || v === 2 || v === 3 ? v * 4 : undefined);
/** Altura válida (px): número positivo, arredondado e limitado a [ALTURA_MIN, ALTURA_MAX]; qualquer outra coisa = automática (null). */
export function alturaDe(v: unknown): number | null {
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) return null;
  return Math.min(ALTURA_MAX, Math.max(ALTURA_MIN, Math.round(v)));
}

const novoItem = (w: DefWidget): ItemLayout => ({ id: w.id, colunas: w.colunas, altura: w.altura ?? null, visivel: true });

/** Layout padrão: em abas (ver ARRANJO_PADRAO). Widget do catálogo que não esteja lá entra no fim. */
export function layoutPadrao(cat: DefWidget[] = WIDGETS): ItemLayout[] {
  const lista: ItemLayout[] = [];
  for (const [ids, colunas] of ARRANJO_PADRAO) {
    const l = ids.filter((id) => cat.some((w) => w.id === id));
    const def = cat.find((w) => w.id === l[0]);
    if (def) lista.push({ ...novoItem(def), colunas, ...(l.length > 1 ? { pilha: l, ativa: l[0] } : {}) });
  }
  const postos = new Set(lista.flatMap(membrosDe));
  for (const w of cat) if (!postos.has(w.id)) lista.push(novoItem(w));
  return lista;
}

/** "Tudo à mostra": o catálogo em ordem, cada widget no seu lugar, com a pilha Ataques/Habilidades/Magias/Sobre. */
export function layoutAberto(cat: DefWidget[] = WIDGETS): ItemLayout[] {
  const pilha = PILHA_PADRAO.filter((id) => cat.some((w) => w.id === id));
  const lista: ItemLayout[] = [];
  for (const w of cat) {
    if (pilha.length >= 2 && pilha.includes(w.id)) {
      if (w.id === pilha[0]) lista.push({ ...novoItem(w), pilha: [...pilha], ativa: pilha[0] });
      continue;
    }
    lista.push(novoItem(w));
  }
  return lista;
}

/** Widgets de um item (a pilha, ou só o próprio widget). */
export const membrosDe = (it: ItemLayout): WidgetId[] => it.pilha ?? [it.id];
/** Widget cuja aba está visível no item. */
export const abaAtiva = (it: ItemLayout): WidgetId => (it.pilha ? (it.ativa && it.pilha.includes(it.ativa) ? it.ativa : it.pilha[0]) : it.id);
/** Item que contém o widget. */
export const itemDoWidget = (lista: ItemLayout[], w: WidgetId): ItemLayout | undefined => lista.find((i) => membrosDe(i).includes(w));
/** Nome do item na barra de edição ("Ataques", ou "Pilha: Ataques + Habilidades..." para pilhas). */
export function rotuloItem(it: ItemLayout, cat: DefWidget[] = WIDGETS): string {
  const nome = (id: WidgetId) => cat.find((w) => w.id === id)?.rotulo ?? id;
  return it.pilha ? `Pilha: ${it.pilha.map(nome).join(' + ')}` : nome(it.id);
}

/**
 * Valida um layout salvo. Ausente ou que não seja lista -> padrão. Widget desconhecido ou repetido é descartado;
 * colunas inválidas voltam ao padrão do widget (layout da 6.4 com `largura` 1-3 é convertido); altura inválida = automática;
 * pilha com menos de 2 widgets válidos vira widget solto; widget que ficou fora da lista entra no fim.
 */
export function normalizarLayout(v: unknown, cat: DefWidget[] = WIDGETS): ItemLayout[] {
  if (!Array.isArray(v)) return layoutPadrao(cat);
  const vistos = new Set<string>();
  const saida: ItemLayout[] = [];
  type Bruto = { id?: unknown; colunas?: unknown; largura?: unknown; altura?: unknown; visivel?: unknown; pilha?: unknown; ativa?: unknown };
  for (const it of v as Bruto[]) {
    if (typeof it !== 'object' || it === null) continue;
    const def = cat.find((w) => w.id === it.id);
    if (!def || vistos.has(def.id)) continue;
    let membros: WidgetId[] = [];
    if (Array.isArray(it.pilha) && !def.fixo) {
      for (const m of it.pilha) {
        const d = cat.find((w) => w.id === m);
        if (d && !d.fixo && !vistos.has(d.id) && !membros.includes(d.id)) membros.push(d.id);
      }
      if (!membros.includes(def.id)) membros.unshift(def.id);
    }
    if (membros.length < 2) membros = [];
    for (const m of membros.length ? membros : [def.id]) vistos.add(m);
    const item: ItemLayout = {
      id: def.id,
      colunas: colunasDe(it.colunas) ?? colunasDeLargura(it.largura) ?? def.colunas,
      altura: alturaDe(it.altura),
      visivel: def.fixo ? true : it.visivel !== false,
    };
    if (membros.length) {
      item.pilha = membros;
      item.ativa = membros.find((m) => m === it.ativa) ?? membros[0];
    }
    saida.push(item);
  }
  for (const w of cat) if (!vistos.has(w.id)) saida.push(novoItem(w));
  return saida;
}

/**
 * Colunas que o widget realmente ocupa na ficha de largura `larg` (px). Abaixo de LARG_GRADE_MIN a grade tem 1 coluna
 * (devolve 1). Acima, widgets finos são alargados para não passar de ~`larguraMin` px de largura mínima; o valor salvo não muda.
 */
export function colunasEfetivas(colunas: number, larg: number, larguraMin = LARG_WIDGET_MIN): number {
  if (larg < LARG_GRADE_MIN) return 1;
  const unidade = (larg - 40 + 6) / COLUNAS_GRADE; // coluna + espaço (6 px); 40 px = folha e margens
  const minimo = Math.min(COLUNAS_GRADE, Math.ceil(larguraMin / unidade));
  return Math.min(COLUNAS_GRADE, Math.max(colunasDe(colunas) ?? 1, minimo));
}

/** Move o item `id` para a posição do item `alvo` (cai antes dele se vinha de baixo, depois se vinha de cima). */
export function moverWidget(lista: ItemLayout[], id: WidgetId, alvo: WidgetId): ItemLayout[] {
  const de = lista.findIndex((i) => i.id === id);
  const para = lista.findIndex((i) => i.id === alvo);
  if (de < 0 || para < 0 || de === para) return lista;
  const nova = lista.slice();
  const [it] = nova.splice(de, 1);
  nova.splice(para, 0, it);
  return nova;
}

/** Move o item uma posição entre os visíveis (teclado). Ocultos não contam. */
export function moverWidgetPasso(lista: ItemLayout[], id: WidgetId, passo: -1 | 1): ItemLayout[] {
  const vis = lista.filter((i) => i.visivel);
  const k = vis.findIndex((i) => i.id === id);
  const alvo = vis[k + passo];
  return k < 0 || !alvo ? lista : moverWidget(lista, id, alvo.id);
}

/** Define as colunas (1 a 12; valor inválido não muda nada). */
export function definirColunas(lista: ItemLayout[], id: WidgetId, colunas: number): ItemLayout[] {
  const n = colunasDe(colunas);
  if (n === undefined) return lista;
  return lista.map((i) => (i.id === id && i.colunas !== n ? { ...i, colunas: n } : i));
}

/** Define a altura fixa em px (limitada ao intervalo válido) ou null para automática. */
export function definirAltura(lista: ItemLayout[], id: WidgetId, altura: number | null): ItemLayout[] {
  const a = altura === null ? null : alturaDe(altura);
  return lista.map((i) => (i.id === id && i.altura !== a ? { ...i, altura: a } : i));
}

export function definirVisivel(lista: ItemLayout[], id: WidgetId, visivel: boolean, cat: DefWidget[] = WIDGETS): ItemLayout[] {
  if (cat.find((w) => w.id === id)?.fixo) return lista;
  return lista.map((i) => (i.id === id ? { ...i, visivel } : i));
}

// ---------- pilhas (widgets agrupados em abas) ----------
const ehFixo = (id: WidgetId, cat: DefWidget[]) => !!cat.find((w) => w.id === id)?.fixo;
const defDe = (id: WidgetId, cat: DefWidget[]) => cat.find((w) => w.id === id);

/** Tira o widget do item que o contém (sem recolocá-lo). Devolve a lista sem ele e o item que ele deixou (ou nulo). */
function retirar(lista: ItemLayout[], w: WidgetId): ItemLayout[] {
  const out: ItemLayout[] = [];
  for (const i of lista) {
    if (!i.pilha || !i.pilha.includes(w)) {
      if (!i.pilha && i.id === w) continue;
      out.push(i);
      continue;
    }
    const resto = i.pilha.filter((m) => m !== w);
    if (resto.length < 2) {
      const { pilha: _p, ativa: _a, ...solto } = i;
      out.push({ ...solto, id: resto[0] });
    } else out.push({ ...i, id: i.id === w ? resto[0] : i.id, pilha: resto, ativa: i.ativa === w || !i.ativa ? resto[0] : i.ativa });
  }
  return out;
}

/**
 * Empilha: o item `origem` (todo ele, com suas abas) passa a ser aba(s) da pilha do item `alvo` (que vira pilha se era solto).
 * O cabeçalho (fixo) não entra em pilhas. Colunas, altura e visibilidade ficam as do alvo. A aba ativa passa a ser a que veio.
 */
export function empilhar(lista: ItemLayout[], origem: WidgetId, alvo: WidgetId, cat: DefWidget[] = WIDGETS): ItemLayout[] {
  const o = lista.find((i) => i.id === origem);
  const a = lista.find((i) => i.id === alvo);
  if (!o || !a || o === a) return lista;
  const novos = membrosDe(o);
  if ([...novos, ...membrosDe(a)].some((m) => ehFixo(m, cat))) return lista;
  const pilha = [...membrosDe(a), ...novos];
  return lista.filter((i) => i !== o).map((i) => (i === a ? { ...a, pilha, ativa: abaAtiva(o) } : i));
}

/**
 * Tira a aba da pilha e a transforma num widget solto (colunas/altura do catálogo). `perto` (item) e `depois` dizem onde:
 * antes/depois desse item; sem `perto`, logo depois da pilha de onde saiu. Pilha que fica com 1 widget vira widget solto.
 */
export function tirarDaPilha(lista: ItemLayout[], w: WidgetId, perto?: WidgetId, depois = true, cat: DefWidget[] = WIDGETS): ItemLayout[] {
  const origem = lista.find((i) => i.pilha?.includes(w));
  const def = defDe(w, cat);
  if (!origem || !def) return lista;
  const resto = retirar(lista, w);
  const doOrigem = resto.find((i) => membrosDe(i).some((m) => m !== w && origem.pilha!.includes(m)));
  const vizinho = perto && resto.some((i) => i.id === perto) ? perto : undefined;
  const k = resto.findIndex((i) => i.id === (vizinho ?? doOrigem?.id));
  const pos = k < 0 ? resto.length : vizinho && !depois ? k : k + 1;
  const nova = resto.slice();
  nova.splice(pos, 0, novoItem(def));
  return nova;
}

/**
 * Move a aba `w` para a pilha do item `destino`, na posição `indice` (0 = primeira aba). Se o destino é a própria pilha, reordena.
 * Destino solto vira pilha. A aba movida fica ativa. Não mexe com o cabeçalho.
 */
export function moverAba(lista: ItemLayout[], w: WidgetId, destino: WidgetId, indice: number, cat: DefWidget[] = WIDGETS): ItemLayout[] {
  const de = itemDoWidget(lista, w);
  const para = lista.find((i) => i.id === destino);
  if (!de || !para || ehFixo(w, cat) || membrosDe(para).some((m) => ehFixo(m, cat))) return lista;
  if (de === para) {
    if (!de.pilha) return lista;
    const sem = de.pilha.filter((m) => m !== w);
    const k = Math.max(0, Math.min(sem.length, indice));
    sem.splice(k, 0, w);
    return lista.map((i) => (i === de ? { ...de, pilha: sem } : i));
  }
  const sem = retirar(lista, w);
  const alvo = sem.find((i) => i.id === destino);
  if (!alvo) return lista;
  const base = membrosDe(alvo);
  const k = Math.max(0, Math.min(base.length, indice));
  const pilha = [...base.slice(0, k), w, ...base.slice(k)];
  return sem.map((i) => (i === alvo ? { ...alvo, pilha, ativa: w } : i));
}

/** Escolhe a aba ativa da pilha do item `id` (widget que não está na pilha: não muda nada). */
export function definirAtiva(lista: ItemLayout[], id: WidgetId, w: WidgetId): ItemLayout[] {
  return lista.map((i) => (i.id === id && i.pilha?.includes(w) && i.ativa !== w ? { ...i, ativa: w } : i));
}

export const CH_FICHA_UI = 'wayfarer-ficha-ui-v1';

export type Espacamento = 'compacto' | 'normal' | 'amplo';
/** Espaço (px) entre widgets de cada opção. */
export const ESPACO_WIDGETS: Record<Espacamento, number> = { compacto: 2, normal: 6, amplo: 14 };
export const espacamentoDe = (v: unknown): Espacamento => (v === 'compacto' || v === 'amplo' ? v : 'normal');

export interface PrefsFicha {
  modo?: ModoFicha;
  /** tema escolhido para esta ficha (ausente = seguir o tema do app) */
  tema?: TemaEscolha;
  /** layout dos widgets desta ficha (ausente = padrão); só vale com o `layoutV` (ver `layoutSalvo`) */
  layout?: ItemLayout[];
  layoutV?: number;
  /** remove contornos e fundo de caixa dos widgets (6.11); ausente = com contornos */
  semBordas?: boolean;
  /** espaço entre os widgets (ausente = normal) */
  espacamento?: Espacamento;
  /** cores personalizadas desta ficha, por cima do tema (ausente = cores do tema) */
  cores?: Cores;
}
export interface UiFicha {
  /** mostrar as contas inline (vale para todas as fichas) */
  contas: boolean;
  fichas: Record<string, PrefsFicha>;
}

const ehModo = (v: unknown): v is ModoFicha => v === 'jogar' || v === 'editar';

function coresSalvas(v: unknown): { cores?: Cores } {
  const c = normalizarCores(v);
  return semCores(c) ? {} : { cores: c };
}

const forma = (l: ItemLayout[]) => JSON.stringify(l.map((i) => [i.id, i.colunas, i.altura, i.visivel, i.pilha ?? []]));
/**
 * O layout guardado de uma ficha, ou nada (= o padrão). Até a 0.3.0, trocar de aba já gravava o arranjo inteiro: quem só fez
 * isso nunca arrumou nada e passa para o padrão novo; qualquer outra mudança é da pessoa e fica.
 */
function layoutSalvo(layout: unknown, versao: unknown): Pick<PrefsFicha, 'layout' | 'layoutV'> {
  if (!Array.isArray(layout) || (versao !== 2 && versao !== LAYOUT_VERSAO)) return {};
  const l = normalizarLayout(layout);
  return versao === 2 && forma(l) === forma(layoutAberto()) ? {} : { layout: l, layoutV: LAYOUT_VERSAO };
}

/** Prefs para gravar um layout (com o marcador de versão). */
export const prefsLayout = (l: ItemLayout[]): Pick<PrefsFicha, 'layout' | 'layoutV'> => ({ layout: l, layoutV: LAYOUT_VERSAO });

/**
 * Lê o JSON salvo com validação (qualquer lixo vira o padrão). Layout sem o marcador de versão (formatos antigos,
 * inclusive o do tema Ornamentado) é descartado: a ficha abre no arranjo padrão novo. Campos antigos (aba, layoutOrn) são ignorados.
 */
export function uiDeJson(texto: string | null): UiFicha {
  const vazio: UiFicha = { contas: false, fichas: {} };
  if (!texto) return vazio;
  try {
    const o = JSON.parse(texto) as { contas?: unknown; fichas?: unknown };
    if (typeof o !== 'object' || o === null || typeof o.fichas !== 'object' || o.fichas === null) return vazio;
    const fichas: Record<string, PrefsFicha> = {};
    for (const [id, p] of Object.entries(o.fichas as Record<string, { modo?: unknown; tema?: unknown; layout?: unknown; layoutV?: unknown; semBordas?: unknown; espacamento?: unknown; cores?: unknown }>)) {
      if (typeof p !== 'object' || p === null) continue;
      const tema = temaDe(p.tema);
      fichas[id] = {
        ...(ehModo(p.modo) ? { modo: p.modo } : {}),
        ...(tema !== 'auto' ? { tema } : {}),
        ...layoutSalvo(p.layout, p.layoutV),
        ...(p.semBordas === true ? { semBordas: true } : {}),
        ...(espacamentoDe(p.espacamento) !== 'normal' ? { espacamento: espacamentoDe(p.espacamento) } : {}),
        ...coresSalvas(p.cores),
      };
    }
    return { contas: o.contas === true, fichas };
  } catch {
    return vazio;
  }
}

/** Padrão: rascunho abre em Editar, ficha pronta em Jogar; a escolha salva por ficha vence. */
export function modoPadrao(rascunho: boolean, salvo?: ModoFicha): ModoFicha {
  return salvo ?? (rascunho ? 'editar' : 'jogar');
}

export function carregarUi(): UiFicha {
  try {
    return uiDeJson(localStorage.getItem(CH_FICHA_UI));
  } catch {
    return uiDeJson(null);
  }
}

export function guardarPrefs(id: string, p: PrefsFicha): void {
  try {
    const ui = carregarUi();
    ui.fichas[id] = { ...ui.fichas[id], ...p };
    localStorage.setItem(CH_FICHA_UI, JSON.stringify(ui));
  } catch {
    /* ignora */
  }
}

export function guardarContas(contas: boolean): void {
  try {
    const ui = carregarUi();
    ui.contas = contas;
    localStorage.setItem(CH_FICHA_UI, JSON.stringify(ui));
  } catch {
    /* ignora */
  }
}

/** Inicial para o retrato provisório (nome ou "?"). */
export { inicialDe } from './iniciais';

export interface GrupoProf {
  armas: string[];
  armaduras: string[];
  escudos: string[];
  outras: string[];
}
/** Separa as proficiências calculadas (texto) em armas, armaduras, escudos e outras. */
export function agruparProficiencias(lista: string[]): GrupoProf {
  const g: GrupoProf = { armas: [], armaduras: [], escudos: [], outras: [] };
  for (const p of lista) {
    if (/^armas?\b/i.test(p)) g.armas.push(p);
    else if (/^armaduras?\b/i.test(p)) g.armaduras.push(p);
    else if (/^escudos?\b/i.test(p)) g.escudos.push(p);
    else g.outras.push(p);
  }
  return g;
}

const NOME_SENTIDO: Record<string, string> = {
  'visao no escuro': 'Visão no escuro',
  'visao na penumbra': 'Visão na penumbra',
};
/** Nome de exibição de um sentido (os dados trazem o id sem acento). */
export function nomeSentido(s: string): string {
  return NOME_SENTIDO[s] ?? s.charAt(0).toUpperCase() + s.slice(1);
}

const NOME_TAMANHO: Record<string, string> = { minusculo: 'Minúsculo', pequeno: 'Pequeno', medio: 'Médio', grande: 'Grande', enorme: 'Enorme', colossal: 'Colossal' };
/** Nome de exibição do tamanho (os dados trazem o id sem acento). */
export function nomeTamanho(t: string): string {
  return NOME_TAMANHO[t] ?? t.charAt(0).toUpperCase() + t.slice(1);
}

/** Modificador de Furtividade por tamanho (mesma tabela do livro, p. 113; só para exibir no cartão Tamanho). */
const MOD_FURTIVIDADE: Record<string, number> = { minusculo: 5, pequeno: 2, medio: 0, grande: -2, enorme: -5, colossal: -10 };
export const modFurtividadeTamanho = (t: string): number => MOD_FURTIVIDADE[t] ?? 0;

/** Experiência necessária para o próximo nível (tabela de XP); null no último nível. */
export function xpProximoNivel(nivel: number, tabela: { nivel: number; xp: number }[]): number | null {
  return tabela.find((l) => l.nivel === nivel + 1)?.xp ?? null;
}

/** Deslocamento em quadrados (1 quadrado = 1,5 m), com uma casa decimal se não for inteiro. */
export function quadradosDe(metros: number): string {
  const q = metros / 1.5;
  return Number.isInteger(q) ? String(q) : q.toFixed(1).replace('.', ',');
}
