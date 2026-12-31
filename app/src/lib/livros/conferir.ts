// Conferência de um pacote de livro: formato, ids, efeitos, páginas, referências e conflitos com os outros livros
// (docs/dados/livros.md). O vocabulário aceito (campos, tipos de efeito, valores) é o que o Livro Básico usa: é o que o
// app sabe ler. O efeito vivo fica em conferirVivo.ts. TS puro: quem chama lê os arquivos.
import { slugHb } from '../homebrew/modelo';
import { validarCombate } from '../regras/magias/validar';
import type { MagiaComCombate } from '../regras/magias/tipos';
import { CATEGORIAS, ID_BASICO, idPoderDistincao, porOrdem, type InfoLivro } from './juntar';

export interface PastaLivro {
  /** nome da pasta */
  pasta: string;
  /** caminho dentro da pasta (com `/`) -> texto; pastas que começam com `_` ficam de fora */
  arquivos: Record<string, string>;
}

export interface Achado {
  nivel: 'erro' | 'aviso';
  onde: string;
  texto: string;
}

export interface Conferencia {
  achados: Achado[];
  /** quantos efeitos diferentes o livro tem */
  efeitos: number;
  /** outros livros em que este troca, acrescenta ou que cita */
  usa: string[];
  entradas: number;
}

type Obj = Record<string, unknown>;
type Arquivo = keyof typeof CATEGORIAS;
interface Item {
  arquivo: Arquivo;
  caminho: string;
  e: Obj;
}
interface Lido {
  info: InfoLivro;
  itens: Item[];
  pericias: string[];
}

const obj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const texto = (v: unknown): v is string => typeof v === 'string';
const tipoDe = (v: unknown) => (v === null ? 'null' : Array.isArray(v) ? 'lista' : typeof v === 'object' ? 'objeto' : typeof v);
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const ATRIBUTOS = ['for', 'des', 'con', 'int', 'sab', 'car', 'escolha', 'chave'];
const SO_DO_BASICO = ['pericias.json', 'regras.json'];

function arquivoDe(caminho: string): Arquivo | null {
  if (/^classes\/[^/]+\.json$/.test(caminho)) return 'classes';
  const n = caminho.replace(/\.json$/, '');
  return n !== 'classes' && n in CATEGORIAS && caminho.endsWith('.json') ? (n as Arquivo) : null;
}

/** Valores que o app só conhece por uma lista fixa: fora do que o Básico usa, `erro` ou `aviso`. */
const VALORES: [Arquivo, string, Achado['nivel']][] = [
  ['poderes', 'categoria', 'erro'],
  ['itens-magicos', 'categoria', 'erro'],
  ['magias', 'tradicao', 'erro'],
  ['magias', 'circulo', 'erro'],
  ['armas', 'proficiencia', 'erro'],
  ['armas', 'empunhadura', 'erro'],
  ['armas', 'alcance_tipo', 'erro'],
  ['armas', 'tipo_dano', 'aviso'],
  ['armaduras', 'tipo', 'erro'],
  ['racas', 'tamanho', 'erro'],
  ['melhorias', 'tipo', 'erro'],
  ['melhorias', 'aplica_a', 'erro'],
  ['itens', 'categoria', 'aviso'],
  ['magias', 'escola', 'erro'],
  ['magias', 'execucao', 'aviso'],
  ['condicoes', 'tipo', 'aviso'],
  ['classes', 'proficiencias', 'erro'],
];

/**
 * O que o app lê e o Livro Básico não usa (categorias, campos, tipo de efeito e filtro que vieram para os outros
 * livros; docs/dados/livros.md, seção 10).
 */
const MAIS_VALORES: Record<string, string[]> = {
  'poderes.categoria': ['raca', 'grupo'],
  'itens-magicos.categoria': ['encanto_esoterico', 'esoterico_especifico', 'encanto_acessorio', 'maldicao', 'artefato'],
  'racas.tamanho': ['grande'],
  // o Básico escreve "armas_martiais"; o app lê as duas grafias
  'classes.proficiencias': ['armas_marciais'],
};
const MAIS_CAMPOS: Partial<Record<Arquivo, string[]>> = { distincoes: ['id', 'nome', 'descricao', 'admissao', 'marca', 'poderes', 'prerequisitos', 'fonte', 'automacao'], complicacoes: ['id', 'nome', 'descricao', 'classe', 'comportamental', 'efeitos', 'fonte', 'automacao'], deuses: ['status_divino', 'devotos_racas', 'devotos_classes'], origens: ['beneficio_fixo'], racas: ['conta_como', 'devocao', 'opcoes_a_mais', 'se_livro'], classes: ['companheiro', 'opcoes_a_mais'], poderes: ['um_por_patamar', 'repetivel'], 'itens-magicos': ['aplica_a', 'base', 'uso', 'espacos', 'esoterico'] };
const FONTES_DE_PODER = ['geral', 'classe', 'origem', 'habilidade'];
const CATEGORIAS_DE_PODER = ['combate', 'destino', 'magia', 'tormenta', 'raca', 'grupo'];
const CAMPOS_VARIANTE = ['id', 'nome', 'fonte', 'descricao', 'atributo_chave', 'variante_de', 'pv', 'pm_por_nivel', 'pericias', 'oficio_inicial', 'proficiencias', 'habilidades', 'remove_habilidades', 'poderes', 'remove_poderes', 'progressao', 'magias', 'devocao_proibida', 'atributos_poderes', 'revisar'];

/** todos os efeitos de um valor, inclusive os de dentro de opções e habilidades */
function efeitosDe(v: unknown, onde: string, saida: [string, unknown][] = []): [string, unknown][] {
  if (Array.isArray(v)) v.forEach((x) => efeitosDe(x, onde, saida));
  else if (obj(v)) {
    const aqui = texto(v.id) && !onde.endsWith(`/${v.id}`) ? `${onde}/${v.id}` : onde;
    for (const [k, x] of Object.entries(v)) {
      if (k === 'efeitos' && Array.isArray(x)) for (const e of x) saida.push([aqui, e]);
      efeitosDe(x, aqui, saida);
    }
  }
  return saida;
}

interface Vocabulario {
  obrigatorios: Map<string, Map<string, Set<string>>>;
  valores: Map<string, Set<unknown>>;
  tipos: Set<string>;
  campos: Set<string>;
  quando: Set<string>;
  requer: Set<string>;
  /** por arquivo, os campos que o Básico usa em efeito sem `regra` (a conta antiga, que só lê estes) */
  semRegra: Map<Arquivo, Set<string>>;
  /** `armas` do efeito: os textos ("corpo_a_corpo") e os campos do filtro ("ids") */
  armas: Set<string>;
  filtros: Set<string>;
  /** campos conhecidos por arquivo, e por sublista ("classes/poderes") */
  chaves: Map<string, Set<string>>;
}

/** onde a marca `regra` decide quem lê o efeito */
const COM_REGRA: Arquivo[] = ['poderes', 'origens', 'deuses', 'classes', 'racas', 'distincoes', 'complicacoes'];

function vocabulario(basico: Lido): Vocabulario {
  const v: Vocabulario = { obrigatorios: new Map(), valores: new Map(), tipos: new Set(), campos: new Set(), quando: new Set(), requer: new Set(), semRegra: new Map(COM_REGRA.map((a) => [a, new Set<string>()])), armas: new Set(), filtros: new Set(), chaves: new Map() };
  const conhecer = (chave: string, o: Obj) => {
    const c = v.chaves.get(chave) ?? new Set<string>();
    Object.keys(o).forEach((k) => c.add(k));
    v.chaves.set(chave, c);
  };
  const forma = (chave: string, objetos: Obj[]) => {
    if (!objetos.length) return;
    const m = new Map<string, Set<string>>();
    for (const k of Object.keys(objetos[0])) if (k !== 'revisar' && objetos.every((o) => k in o)) m.set(k, new Set(objetos.map((o) => tipoDe(o[k]))));
    v.obrigatorios.set(chave, m);
  };
  for (const a of Object.keys(CATEGORIAS) as Arquivo[]) forma(a, basico.itens.filter((i) => i.arquivo === a).map((i) => i.e));
  forma('ameacas.ficha', basico.itens.filter((i) => i.arquivo === 'ameacas').map((i) => i.e.ficha).filter(obj));
  for (const [a, campo] of VALORES) v.valores.set(`${a}.${campo}`, new Set(basico.itens.filter((i) => i.arquivo === a).flatMap((i) => [i.e[campo]].flat())));
  for (const i of basico.itens) {
    conhecer(i.arquivo, i.e);
    for (const k of ['habilidades', 'poderes'] as const) for (const x of lista(i.e[k]).filter(obj)) conhecer('sublista', x);
    for (const [, e] of efeitosDe(i.e, '')) {
      if (!obj(e)) continue;
      if (texto(e.armas)) v.armas.add(e.armas);
      else if (obj(e.armas)) Object.keys(e.armas).forEach((k) => v.filtros.add(k));
      if (texto(e.tipo)) v.tipos.add(e.tipo);
      Object.keys(e).forEach((k) => v.campos.add(k));
      if (texto(e.quando)) v.quando.add(e.quando);
      if (texto(e.requer)) v.requer.add(e.requer.split(':')[0]);
      if (e.regra === undefined) Object.keys(e).forEach((k) => v.semRegra.get(i.arquivo)?.add(k));
    }
  }
  for (const [k, mais] of Object.entries(MAIS_VALORES)) for (const x of mais) v.valores.get(k)?.add(x);
  for (const [a, mais] of Object.entries(MAIS_CAMPOS)) for (const k of mais) (v.chaves.get(a) ?? v.chaves.set(a, new Set()).get(a)!).add(k);
  // poder de classe que se pega várias vezes (Mascote, Ensinar Truque)
  v.chaves.get('sublista')?.add('repetivel');
  // habilidade que só existe com uma opção marcada (moreau) ou uma escolha feita (Linhagem Abençoada)
  for (const k of ['se_escolha', 'se']) v.chaves.get('sublista')?.add(k);
  for (const t of ['carga_atributo', 'conta_tormenta', 'penalidade_armadura', 'atributo_magia', 'custo_habilidade', 'dano_habilidade', 'cd_habilidade', 'escola_magia', 'tradicao_perdida']) v.tipos.add(t);
  for (const k of ['no_lugar_de', 'opcional', 'niveis', 'ou_atributo', 'por_circulo', 'teto_atributo', 'circulo_ate', 'sem_perda_car', 'ja_proficiente', 'ja_sentido', 'rolar_mais']) v.campos.add(k);
  for (const k of ['escudo_pesado', 'sem_devocao', 'energia_qualquer', 'energia']) v.requer.add(k);
  for (const k of ['no_lugar_de', 'opcional']) v.semRegra.get('racas')?.add(k);
  v.tipos.add('poder_escolhido');
  v.tipos.add('poder_dado');
  v.campos.add('escolher');
  v.campos.add('poder');
  // duende: voo "deslocamento base +3m", e a criação aleatória
  // treinador: "se_algum" vale para o poder escolhido várias vezes (mascotes)
  for (const k of ['mais', 'sorteio', 'sem_sorteio', 'se_algum']) v.campos.add(k);
  v.semRegra.get('racas')?.add('sem_sorteio');
  v.filtros.add('natural');
  return v;
}

/** lê uma pasta: o livro.json e as entradas; o que estiver errado no formato vai para `achar` */
function ler(p: PastaLivro, achar: (nivel: Achado['nivel'], onde: string, texto: string) => void): Lido | null {
  const json = (caminho: string): unknown => {
    try {
      return JSON.parse(p.arquivos[caminho]);
    } catch (e) {
      achar('erro', caminho, `JSON inválido: ${(e as Error).message}`);
      return undefined;
    }
  };
  if (!p.arquivos['livro.json']) {
    achar('erro', 'livro.json', 'falta o livro.json');
    return null;
  }
  const i = json('livro.json');
  if (!obj(i)) return null;
  if (i.id !== p.pasta) achar('erro', 'livro.json', `id "${String(i.id)}" diferente do nome da pasta "${p.pasta}"`);
  if (!texto(i.id) || !ID.test(i.id) || i.id.length > 40) achar('erro', 'livro.json', 'id: minúsculas, números e "-", até 40');
  if (!texto(i.nome) || !i.nome.trim()) achar('erro', 'livro.json', 'falta o nome');
  if (!texto(i.sigla) || !/^[A-Za-z0-9]{1,6}$/.test(i.sigla)) achar('erro', 'livro.json', 'sigla: de 1 a 6 letras ou números');
  if (!texto(i.sistema)) achar('erro', 'livro.json', 'falta o sistema');
  if (typeof i.ordem !== 'number' || (i.id === ID_BASICO ? i.ordem !== 0 : !(i.ordem > 0))) achar('erro', 'livro.json', 'ordem: número maior que 0 (o Básico é 0)');
  if (!texto(i.versao) || !i.versao.trim()) achar('erro', 'livro.json', 'falta a versao (texto)');
  if (!Number.isInteger(i.paginas) || (i.paginas as number) < 1) achar('erro', 'livro.json', 'paginas: a última página do PDF');
  const info = { ...i, id: p.pasta } as unknown as InfoLivro;

  const itens: Item[] = [];
  let pericias: string[] = [];
  for (const caminho of Object.keys(p.arquivos).sort()) {
    if (caminho === 'livro.json') continue;
    const soBasico = SO_DO_BASICO.includes(caminho);
    const arquivo = arquivoDe(caminho);
    if (soBasico && p.pasta !== ID_BASICO) {
      achar('erro', caminho, 'só o Livro Básico tem este arquivo (o app não o lê nos outros)');
      continue;
    }
    if (!arquivo && !soBasico) {
      achar('erro', caminho, 'arquivo que o app não lê');
      continue;
    }
    const j = json(caminho);
    if (!obj(j)) continue;
    const categoria = arquivo ?? caminho.replace(/\.json$/, '');
    if (j.versao_esquema !== 1) achar('erro', caminho, 'versao_esquema deve ser 1');
    if (j.categoria !== categoria) achar('erro', caminho, `categoria deve ser "${categoria}"`);
    if (j.livro !== p.pasta) achar('erro', caminho, `livro deve ser "${p.pasta}"`);
    if (caminho === 'regras.json') continue;
    if (!Array.isArray(j.entradas)) {
      achar('erro', caminho, 'falta a lista "entradas"');
      continue;
    }
    if (!arquivo) pericias = j.entradas.filter(obj).map((e) => String(e.id));
    else
      for (const e of j.entradas) {
        if (obj(e)) itens.push({ arquivo, caminho, e });
        else achar('erro', caminho, 'entrada que não é um objeto');
      }
  }
  return { info, itens, pericias };
}

/** os ids que um livro declara, por tipo de coisa */
function idsDe(l: Lido): Map<string, Set<string>> {
  const m = new Map<string, Set<string>>();
  const por = (k: string, id: unknown) => texto(id) && (m.get(k) ?? m.set(k, new Set()).get(k)!).add(id);
  for (const id of l.pericias) por('pericias', id);
  for (const { arquivo, e } of l.itens) {
    if (!e.acrescenta) por(arquivo, e.id);
    for (const h of lista(e.habilidades).filter(obj)) por('habilidades', h.id);
    for (const q of lista(e.poderes).filter(obj)) {
      if (arquivo === 'distincoes' && texto(e.id) && texto(q.id)) por('poderes-de-distincao', idPoderDistincao(String(e.substitui ?? e.acrescenta ?? e.id), q.id));
      else por('poderes-de-classe', q.id);
    }
    if (obj(e.poder_unico)) por('poder-unico', e.poder_unico.id);
  }
  return m;
}

export function conferirLivro(alvo: PastaLivro, todos: readonly PastaLivro[]): Conferencia {
  const achados: Achado[] = [];
  const achar = (nivel: Achado['nivel'], onde: string, t: string) => achados.push({ nivel, onde, texto: t });
  const calar = () => {};
  const eBasico = alvo.pasta === ID_BASICO;
  const outros = todos.filter((p) => p.pasta !== alvo.pasta).map((p) => ler(p, calar)).filter((l): l is Lido => !!l);
  const meu = ler(alvo, achar);
  const basico = eBasico ? meu : outros.find((l) => l.info.id === ID_BASICO);
  const usa = new Set<string>();
  if (!meu || !basico) {
    if (!basico) achar('erro', 'livro.json', 'o Livro Básico não foi lido');
    return { achados, efeitos: 0, usa: [], entradas: 0 };
  }
  const voc = vocabulario(basico);
  const antes = outros.filter((l) => l.info.id !== ID_BASICO && porOrdem(l.info, meu.info) < 0).sort((a, b) => porOrdem(a.info, b.info));
  const depois = outros.filter((l) => l.info.id !== ID_BASICO && porOrdem(l.info, meu.info) > 0);
  for (const l of outros) if (texto(l.info.sigla) && l.info.sigla.toLowerCase() === String(meu.info.sigla).toLowerCase()) achar('erro', 'livro.json', `sigla "${meu.info.sigla}" já é de ${l.info.nome}`);

  const meusIds = idsDe(meu);
  const idsBasico = idsDe(basico);
  const idsOutros = outros.filter((l) => l.info.id !== ID_BASICO).map((l) => [l.info, idsDe(l)] as const);
  /** `id` de um dos grupos: neste livro ou no Básico, tudo bem; só em outro, aviso; em nenhum, erro */
  const citar = (onde: string, grupos: string[], id: unknown, que: string) => {
    if (!texto(id)) return achar('erro', onde, `${que}: id inválido (${JSON.stringify(id)})`);
    const tem = (m: Map<string, Set<string>>) => grupos.some((g) => m.get(g)?.has(id));
    if (tem(meusIds) || tem(idsBasico)) return;
    const fora = idsOutros.find(([, m]) => tem(m));
    if (!fora) return achar('erro', onde, `${que} "${id}" não existe`);
    usa.add(fora[0].id);
    achar('aviso', onde, `${que} "${id}" só existe em ${fora[0].nome}: com ele desligado, a ficha não acha`);
  };
  const PODERES = ['poderes', 'poderes-de-classe', 'poder-unico', 'poderes-de-distincao'];

  // ---------- entradas ----------
  const vistos = new Set<string>();
  const basicoOuAntes = (a: Arquivo, id: unknown) => [basico, ...antes].find((l) => l.itens.some((i) => i.arquivo === a && i.e.id === id && !i.e.acrescenta));
  const sublistas = (l: Lido[], a: Arquivo, id: unknown, k: 'habilidades' | 'poderes') =>
    l.flatMap((x) => x.itens.filter((i) => i.arquivo === a && (i.e.id === id ? !i.e.acrescenta && !i.e.substitui : i.e.acrescenta === id || i.e.substitui === id)).flatMap((i) => lista(i.e[k]).filter(obj).map((s) => String(s.id))));

  const fonte = (onde: string, x: Obj) => {
    const f = x.fonte;
    if (!obj(f)) return achar('erro', onde, 'falta a fonte');
    if (f.livro !== alvo.pasta) achar('erro', onde, `fonte.livro deve ser "${alvo.pasta}"`);
    const p = f.pagina_pdf;
    if (!Number.isInteger(p) || (p as number) < 1 || (p as number) > (meu.info.paginas ?? 0)) achar('erro', onde, `fonte.pagina_pdf fora de 1..${meu.info.paginas}: ${String(p)}`);
  };

  for (const { arquivo, caminho, e } of meu.itens) {
    const onde = `${caminho}: ${texto(e.id) ? e.id : '(sem id)'}`;
    if (!texto(e.id) || !ID.test(e.id)) achar('erro', onde, 'id: minúsculas, números e "-"');
    if (vistos.has(`${arquivo}:${String(e.id)}`)) achar('erro', onde, 'id repetido neste livro');
    vistos.add(`${arquivo}:${String(e.id)}`);
    fonte(onde, e);
    if (eBasico && (e.substitui || e.acrescenta)) achar('erro', onde, 'o Livro Básico não troca nem acrescenta');
    if (e.substitui && e.acrescenta) achar('erro', onde, 'substitui e acrescenta juntos');

    const alvoId = e.substitui ?? e.acrescenta;
    if (alvoId !== undefined) {
      const dono = basicoOuAntes(arquivo, alvoId);
      if (!dono) achar('erro', onde, `${e.substitui ? 'substitui' : 'acrescenta'} "${String(alvoId)}", que não existe no Básico nem em livro de ordem menor`);
      else if (dono !== basico) usa.add(dono.info.id);
      const outro = antes.find((l) => l.itens.some((i) => i.arquivo === arquivo && i.e.substitui === alvoId));
      if (e.substitui && outro) achar('aviso', onde, `${outro.info.nome} já troca "${String(alvoId)}": vale a deste (ordem maior)`);
    }
    if (!e.substitui && !e.acrescenta) {
      const dono = basicoOuAntes(arquivo, e.id);
      if (dono && !eBasico) achar('erro', onde, `o id já é de ${dono.info.nome}: use outro, "substitui" ou "acrescenta"`);
      else {
        const l = depois.find((x) => x.itens.some((i) => i.arquivo === arquivo && i.e.id === e.id && !i.e.substitui && !i.e.acrescenta));
        if (l && !eBasico) achar('erro', onde, `${l.info.nome} usa o mesmo id: um dos dois precisa de outro`);
      }
      // poder geral e poder de classe dividem os mesmos ids na ficha
      if (arquivo === 'poderes' && !eBasico && texto(e.id)) {
        const m = [meusIds, idsBasico, ...idsOutros.map(([, x]) => x)].find((x) => x.get('poderes-de-classe')?.has(e.id as string));
        if (m) achar('erro', onde, 'o id já é de um poder de classe: use outro');
      }
    }

    // campos
    const estranhos = (aqui: string, chave: string, o: Obj, mais: string[] = []) => {
      for (const k of Object.keys(o)) if (!voc.chaves.get(chave)?.has(k) && !mais.includes(k)) achar('erro', aqui, `campo "${k}" que o app não lê (nome errado?)`);
    };
    const variante = arquivo === 'classes' && 'variante_de' in e;
    if (variante) {
      for (const campo of Object.keys(e)) if (!CAMPOS_VARIANTE.includes(campo)) achar('erro', onde, `variante: campo "${campo}" não é aceito`);
      if (!texto(e.nome) || !e.nome.trim()) achar('erro', onde, 'falta o nome');
      if (caminho !== `classes/${String(e.id)}.json`) achar('erro', onde, 'variante: use classes/<id>.json');
    } else estranhos(onde, arquivo, e, ['substitui', 'acrescenta', 'revisar']);
    if (!e.acrescenta && !variante) {
      for (const [campo, tipos] of voc.obrigatorios.get(arquivo) ?? []) {
        if (!(campo in e)) achar('erro', onde, `falta "${campo}"`);
        else if (!tipos.has(tipoDe(e[campo]))) achar('erro', onde, `"${campo}" deve ser ${[...tipos].join(' ou ')}, é ${tipoDe(e[campo])}`);
      }
      if (arquivo === 'ameacas' && obj(e.ficha))
        for (const [campo, tipos] of voc.obrigatorios.get('ameacas.ficha') ?? []) {
          if (!(campo in e.ficha)) achar('erro', onde, `ficha: falta "${campo}"`);
          else if (!tipos.has(tipoDe(e.ficha[campo]))) achar('erro', onde, `ficha: "${campo}" deve ser ${[...tipos].join(' ou ')}, é ${tipoDe(e.ficha[campo])}`);
        }
      if (texto(e.nome) && texto(e.id) && !e.substitui && e.id !== slugHb(e.nome) && !eBasico) achar('aviso', onde, `id diferente do que sai do nome ("${slugHb(e.nome)}")`);
    }
    for (const [a, campo, nivel] of VALORES) {
      if (a !== arquivo || !(campo in e)) continue;
      for (const v of [e[campo]].flat()) if (!voc.valores.get(`${a}.${campo}`)!.has(v)) achar(nivel, onde, `${campo} "${String(v)}" não é usado no Livro Básico`);
    }

    // sublistas
    for (const k of ['habilidades', 'poderes'] as const) {
      if (!(k in e)) continue;
      if (!Array.isArray(e[k])) {
        achar('erro', onde, `"${k}" deve ser uma lista`);
        continue;
      }
      const meus = new Set<string>();
      const deAntes = new Set(e.acrescenta ? sublistas([basico, ...antes], arquivo, e.acrescenta, k) : []);
      for (const s of e[k]) {
        if (!obj(s)) {
          achar('erro', onde, `${k}: item que não é um objeto`);
          continue;
        }
        const aqui = `${onde}/${String(s.id)}`;
        if (!texto(s.id) || !ID.test(s.id)) achar('erro', aqui, 'id: minúsculas, números e "-"');
        else {
          if (meus.has(s.id)) achar('erro', aqui, `repetido em ${k}`);
          if (deAntes.has(s.id)) achar('erro', aqui, `"${s.id}" já existe em ${String(e.acrescenta)}: use outro id`);
          meus.add(s.id);
          if (k === 'poderes' && arquivo !== 'distincoes' && !eBasico && [meusIds, idsBasico, ...idsOutros.map(([, x]) => x)].some((x) => x.get('poderes')?.has(s.id as string))) achar('erro', aqui, 'o id já é de um poder geral: use outro');
        }
        estranhos(aqui, 'sublista', s, ['fonte', 'revisar', ...(arquivo === 'distincoes' ? ['repetivel'] : [])]);
        if (s.repetivel !== undefined && typeof s.repetivel !== 'boolean') achar('erro', aqui, 'repetivel deve ser booleano');
        if (!texto(s.nome) || !s.nome.trim()) achar('erro', aqui, 'falta o nome');
        if (!texto(s.descricao)) achar('erro', aqui, 'falta a descricao');
        if ('efeitos' in s && !Array.isArray(s.efeitos)) achar('erro', aqui, '"efeitos" deve ser uma lista');
        if ('fonte' in s) fonte(aqui, s);
        prerequisitos(aqui, s.prerequisitos);
      }
    }

    if (arquivo === 'distincoes' || arquivo === 'complicacoes') {
      if (!texto(e.nome) || !e.nome.trim()) achar('erro', onde, 'falta o nome');
    }
    if (arquivo === 'distincoes' && !e.acrescenta) {
      if (!texto(e.admissao) || !e.admissao.trim()) achar('erro', onde, 'falta a admissao');
      if (!lista(e.poderes).length) achar('erro', onde, 'falta a lista de poderes da distinção');
      if (!obj(e.marca)) achar('erro', onde, 'falta a marca da distinção');
      else {
        const m = e.marca;
        estranhos(onde + '/marca', 'sublista', m, ['fonte', 'revisar']);
        if (!texto(m.id) || !ID.test(m.id) || !texto(m.nome) || !texto(m.descricao)) achar('erro', onde, 'marca precisa de id, nome e descricao');
        if ('efeitos' in m && !Array.isArray(m.efeitos)) achar('erro', onde, 'marca: efeitos deve ser uma lista');
        if ('fonte' in m) fonte(onde + '/marca', m);
      }
    }
    if (arquivo === 'complicacoes') {
      if (e.acrescenta) achar('erro', onde, 'complicações aceitam substitui');
      if (!texto(e.descricao)) achar('erro', onde, 'falta a descricao');
      if ('efeitos' in e && !Array.isArray(e.efeitos)) achar('erro', onde, 'efeitos deve ser uma lista');
      if (e.classe != null) citar(onde, ['classes'], e.classe, 'classe da complicação');
      if (e.comportamental !== undefined && typeof e.comportamental !== 'boolean') achar('erro', onde, 'comportamental deve ser booleano');
    }

    // referências da entrada
    prerequisitos(onde, e.prerequisitos);
    if (arquivo === 'deuses') {
      if (e.status_divino !== undefined) {
        if (!Number.isInteger(e.status_divino) || Number(e.status_divino) < 1 || Number(e.status_divino) > 5) achar('erro', onde, 'status_divino deve ser inteiro de 1 a 5');
        if (lista(e.poderes_concedidos).length !== 1) achar('erro', onde, 'deus menor deve ter um único poder concedido');
      }
      for (const id of lista(e.poderes_concedidos)) citar(onde, ['poderes'], id, 'poder concedido');
      if (texto(e.arma_preferida)) citar(onde, ['armas'], e.arma_preferida, 'arma preferida');
      if (obj(e.devotos)) {
        for (const id of lista(e.devotos.racas)) citar(onde, ['racas'], id, 'raça devota');
        for (const id of lista(e.devotos.classes)) citar(onde, ['classes'], id, 'classe devota');
      }
    }
    if (arquivo === 'origens' && obj(e.beneficios)) {
      for (const x of lista(e.beneficios.pericias)) {
        const id = texto(x) ? x : obj(x) ? x.pericia : undefined;
        if (id !== undefined) citar(onde, ['pericias'], id, 'perícia');
      }
      for (const x of lista(e.beneficios.poderes)) if (texto(x)) citar(onde, PODERES, x, 'poder');
    }
    if (arquivo === 'classes') {
      if (obj(e.pericias)) {
        for (const x of lista(e.pericias.fixas)) for (const id of obj(x) ? lista(x.ou) : [x]) citar(onde, ['pericias'], id, 'perícia');
        if (obj(e.pericias.escolha)) for (const id of lista(e.pericias.escolha.opcoes)) citar(onde, ['pericias'], id, 'perícia');
      }
      let alvoClasse = e.acrescenta ?? e.substitui;
      if (variante) {
        const base = basico.itens.find((i) => i.arquivo === 'classes' && i.e.id === e.variante_de)?.e;
        if (eBasico || !base || e.variante_de === e.id) achar('erro', onde, 'variante_de deve apontar para outra classe do Livro Básico');
        alvoClasse = e.variante_de;
        for (const [campo, k] of [['remove_habilidades', 'habilidades'], ['remove_poderes', 'poderes']] as const) {
          if (!(campo in e)) continue;
          const ids = sublistas([basico, ...antes], arquivo, alvoClasse, k);
          if (!Array.isArray(e[campo])) achar('erro', onde, `"${campo}" deve ser uma lista`);
          for (const id of lista(e[campo])) {
            if (!texto(id) || !ids.includes(id)) achar('erro', onde, `${campo}: "${String(id)}" não existe na classe base`);
          }
        }
        const inteiro = (v: unknown, min = 0, max = Infinity) => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
        if ('pv' in e && (!obj(e.pv) || !inteiro(e.pv.inicial, 1) || !inteiro(e.pv.por_nivel, 1))) achar('erro', onde, 'pv: informe inicial e por_nivel como inteiros positivos');
        if ('pm_por_nivel' in e && !inteiro(e.pm_por_nivel)) achar('erro', onde, 'pm_por_nivel deve ser inteiro não negativo');
        if ('pericias' in e && (!obj(e.pericias) || !Array.isArray(e.pericias.fixas) || e.pericias.fixas.some((p) => !texto(p) && (!obj(p) || !Array.isArray(p.ou) || p.ou.length === 0)) || !obj(e.pericias.escolha) || !inteiro(e.pericias.escolha.quantidade) || !Array.isArray(e.pericias.escolha.opcoes))) achar('erro', onde, 'pericias: informe fixas e escolha com quantidade e opcoes');
        if ('proficiencias' in e && !Array.isArray(e.proficiencias)) achar('erro', onde, 'proficiencias deve ser uma lista');
        else if ('proficiencias' in e && !['armas_simples', 'armaduras_leves'].every((p) => lista(e.proficiencias).includes(p))) achar('aviso', onde, 'proficiencias: a lista é completa; inclua armas_simples e armaduras_leves, a menos que o livro tire (como no Machado de Pedra)');
        for (const campo of ['descricao', 'atributo_chave', 'oficio_inicial']) if (campo in e && !texto(e[campo])) achar('erro', onde, `${campo} deve ser texto`);
        const atributos = ['for', 'des', 'con', 'int', 'sab', 'car'];
        if ('atributos_poderes' in e && (!obj(e.atributos_poderes) || Object.entries(e.atributos_poderes).some(([de, para]) => !atributos.includes(de) || !atributos.includes(String(para))))) achar('erro', onde, 'atributos_poderes: use siglas de atributo nas chaves e nos valores');
        if ('devocao_proibida' in e && e.devocao_proibida !== 'todos') {
          if (!Array.isArray(e.devocao_proibida)) achar('erro', onde, 'devocao_proibida deve ser "todos" ou uma lista de IDs de divindade');
          for (const id of lista(e.devocao_proibida)) citar(onde, ['deuses'], id, 'devocao_proibida');
        }
        if ('progressao' in e) {
          const niveis = new Set<unknown>();
          if (!Array.isArray(e.progressao)) achar('erro', onde, 'progressao deve ser uma lista');
          for (const l of lista(e.progressao)) {
            if (!obj(l) || !inteiro(l.nivel, 1, 20) || niveis.has(l.nivel)) {
              achar('erro', onde, 'progressao: cada nível de 1 a 20 pode aparecer uma vez');
              continue;
            }
            niveis.add(l.nivel);
            for (const k of Object.keys(l)) if (!['nivel', 'texto', 'habilidades'].includes(k)) achar('erro', onde, `progressao: campo "${k}" desconhecido`);
            if ('habilidades' in l && !Array.isArray(l.habilidades)) achar('erro', onde, 'progressao: habilidades deve ser uma lista');
            if ('texto' in l && typeof l.texto !== 'string') achar('erro', onde, 'progressao: texto deve ser string');
          }
        }
        // sem o Caminho do Arcanista não há de onde tirar o atributo
        if (lista(e.remove_habilidades).includes('caminho-do-arcanista') && !(obj(e.magias) && texto(e.magias.atributo))) achar('erro', onde, 'magias.atributo: a variante perde o Caminho do Arcanista, informe o atributo');
        if ('magias' in e) {
          const m = e.magias;
          if (!obj(m)) achar('erro', onde, 'magias deve ser um objeto');
          else {
            const escolas = ['escolas_permitidas', 'escolas_proibidas', 'escolas_divinas'];
            for (const campo of Object.keys(m)) if (!['tradicao', 'atributo', 'circulos_por_nivel', 'magias_conhecidas', 'conhecidas', 'simuladas', 'sem_limite', 'metade_da_escola', ...escolas].includes(campo)) achar('erro', onde, `magias: campo "${campo}" desconhecido`);
            if (('atributo' in m || !obj(base?.magias)) && !atributos.includes(String(m.atributo))) achar('erro', onde, 'magias.atributo deve ser a sigla do atributo');
            if (('tradicao' in m || !obj(base?.magias)) && !['arcana', 'divina'].includes(String(m.tradicao))) achar('erro', onde, 'magias.tradicao deve ser arcana ou divina');
            if (('circulos_por_nivel' in m || !obj(base?.magias)) && (!obj(m.circulos_por_nivel) || !('1' in m.circulos_por_nivel) || Object.entries(m.circulos_por_nivel).some(([n, c]) => !/^[1-9][0-9]?$/.test(n) || !inteiro(Number(n), 1, 20) || !inteiro(c, 1, 5)))) achar('erro', onde, 'magias.circulos_por_nivel: informe os círculos por nível, começando no 1');
            if (('conhecidas' in m || !obj(base?.magias)) && (!obj(m.conhecidas) || !inteiro(m.conhecidas.iniciais) || ('a_cada' in m.conhecidas && !inteiro(m.conhecidas.a_cada, 1, 20)) || Object.keys(m.conhecidas).some((k) => !['iniciais', 'a_cada'].includes(k)))) achar('erro', onde, 'magias.conhecidas: informe iniciais e, se houver ganho, a_cada');
            if ('magias_conhecidas' in m && !texto(m.magias_conhecidas)) achar('erro', onde, 'magias.magias_conhecidas deve ser texto');
            for (const campo of ['simuladas', 'sem_limite']) if (campo in m && m[campo] !== true) achar('erro', onde, `magias.${campo} deve ser true`);
            const nomesEscolas = new Set([...voc.valores.get('magias.escola')!].map((x) => String(x).toLowerCase()));
            if ('metade_da_escola' in m && !nomesEscolas.has(String(m.metade_da_escola))) achar('erro', onde, 'magias.metade_da_escola: nome de uma escola, em minúsculas');
            for (const campo of escolas) if (campo in m && (!Array.isArray(m[campo]) || lista(m[campo]).some((x) => !texto(x) || !nomesEscolas.has(x)))) achar('erro', onde, `magias.${campo}: use uma lista de escolas, em minúsculas`);
          }
        }
      }
      const habilidades = new Set([...sublistas([basico, ...antes], arquivo, alvoClasse, 'habilidades').filter((id) => !lista(e.remove_habilidades).includes(id)), ...lista(e.habilidades).filter(obj).map((h) => String(h.id))]);
      for (const l of lista(e.progressao).filter(obj)) for (const id of lista(l.habilidades)) if (!habilidades.has(String(id))) achar('erro', onde, `progressão ${String(l.nivel)}: habilidade "${String(id)}" não existe na classe`);
    }
    if (arquivo === 'armas' && e.municao !== undefined) citar(onde, ['itens'], e.municao, 'munição');
    if (arquivo === 'racas') for (const id of lista(e.conta_como)) citar(onde, ['racas'], id, 'conta_como');
    if (arquivo === 'origens' && e.beneficio_fixo !== undefined && typeof e.beneficio_fixo !== 'boolean') achar('erro', onde, 'beneficio_fixo: true ou false');
    if (arquivo === 'itens-magicos') {
      // o esotérico específico é um item de mochila; o artefato, arma, armadura ou item
      if (e.base !== undefined) citar(onde, e.categoria === 'esoterico_especifico' ? ['itens'] : e.categoria === 'artefato' ? ['armas', 'armaduras', 'itens'] : ['armas', 'armaduras'], e.base, 'base');
      if (e.aplica_a !== undefined) {
        if (e.categoria !== 'maldicao' && e.categoria !== 'encanto_acessorio') achar('erro', onde, 'aplica_a: só em maldição e encanto de acessório');
        const categorias = new Set(['arma', 'armadura', 'escudo', 'item', ...[...basico.itens, ...meu.itens].filter((i) => i.arquivo === 'itens').map((i) => String(i.e.categoria))]);
        for (const x of lista(e.aplica_a)) if (!categorias.has(String(x))) citar(onde, ['itens'], x, 'aplica_a');
      }
      for (const k of ['requer_encanto', 'substitui_encanto'] as const) if (e[k] !== undefined) citar(onde, ['itens-magicos'], e[k], k);
      for (const id of lista(e.encantos)) citar(onde, ['itens-magicos'], id, 'encanto');
      for (const id of lista(e.melhorias)) citar(onde, ['melhorias'], id, 'melhoria');
      if (e.magia !== undefined) citar(onde, ['magias'], e.magia, 'magia');
    }
    if (arquivo === 'condicoes') {
      for (const id of lista(e.inclui)) citar(onde, ['condicoes'], id, 'condição');
      if (e.agrava_para !== undefined) citar(onde, ['condicoes'], e.agrava_para, 'condição');
    }
    if (arquivo === 'magias') {
      if (!e.combate) achar('aviso', onde, 'sem "combate": na mesa a magia é toda manual');
      else {
        const condicoes = new Set([...(meusIds.get('condicoes') ?? []), ...(idsBasico.get('condicoes') ?? [])]);
        try {
          for (const t of validarCombate(e as unknown as MagiaComCombate, condicoes)) achar('erro', onde, `combate: ${t}`);
        } catch {
          achar('erro', onde, 'combate: formato inválido');
        }
      }
    }
  }

  function prerequisitos(onde: string, v: unknown): void {
    if (v === undefined) return;
    if (!Array.isArray(v)) return void achar('erro', onde, '"prerequisitos" deve ser uma lista');
    for (const q of v) {
      if (!obj(q)) achar('erro', onde, 'pré-requisito que não é um objeto');
      else if (q.tipo === 'poder') citar(onde, PODERES, q.poder, 'pré-requisito: poder');
      else if (q.tipo === 'pericia_treinada') citar(onde, ['pericias'], q.pericia, 'pré-requisito: perícia');
      else if (q.tipo === 'nivel_classe') citar(onde, ['classes'], q.classe, 'pré-requisito: classe');
      else if (q.tipo === 'atributo') {
        if (!ATRIBUTOS.slice(0, 6).includes(String(q.atributo))) achar('erro', onde, `pré-requisito: atributo "${String(q.atributo)}" não existe`);
      }
      // "ou": cada opção é um pré-requisito ou uma lista deles (todos)
      else if (q.tipo === 'ou') for (const o of lista(q.opcoes)) prerequisitos(onde, [o].flat());
      else if (q.tipo === 'raca') {
        if (!lista(q.racas).length) achar('erro', onde, 'pré-requisito de raça sem a lista "racas"');
        // há raças de livros que ainda não foram extraídos: falta só avisa
        for (const id of lista(q.racas)) if (![meusIds, idsBasico, ...idsOutros.map(([, x]) => x)].some((m) => m.get('racas')?.has(String(id)))) achar('aviso', onde, `pré-requisito: raça "${String(id)}" não está em nenhum livro instalado`);
      } else if (q.tipo !== 'texto' && q.tipo !== 'arma_natural_raca') achar('erro', onde, `pré-requisito de tipo desconhecido: ${String(q.tipo)}`);
    }
  }

  function poderEscolhido(aqui: string, e: Obj): void {
    const q = e.escolher;
    if (!obj(q) || q.de !== 'poder' || !texto(q.rotulo)) return void achar('erro', aqui, 'poder_escolhido: falta "escolher": { "de": "poder", "rotulo": "...", "fontes": [...] }');
    for (const k of Object.keys(q)) if (!['chave', 'de', 'rotulo', 'fontes', 'categorias', 'classes', 'entre', 'nivel_mais', 'concedido_de', 'livre', 'opcional', 'minhas', 'sem_categorias'].includes(k)) achar('erro', aqui, `poder_escolhido: campo "${k}" que o app não lê`);
    if (!lista(q.fontes).length || lista(q.fontes).some((x) => !FONTES_DE_PODER.includes(String(x)))) achar('erro', aqui, `poder_escolhido: "fontes" é uma lista de ${FONTES_DE_PODER.join(', ')}`);
    for (const x of lista(q.categorias)) if (!CATEGORIAS_DE_PODER.includes(String(x))) achar('erro', aqui, `poder_escolhido: categoria "${String(x)}"`);
    for (const id of lista(q.classes)) citar(aqui, ['classes'], id, 'poder_escolhido: classe');
    for (const id of lista(q.entre)) citar(aqui, PODERES, id, 'poder_escolhido: poder');
    if (q.nivel_mais !== undefined && !Number.isInteger(q.nivel_mais)) achar('erro', aqui, 'poder_escolhido: nivel_mais é um número inteiro');
  }

  // ---------- efeitos ----------
  const efeitos = new Set<string>();
  for (const { arquivo, caminho, e: entrada } of meu.itens) {
    for (const [onde, e] of efeitosDe(entrada, `${caminho}: `)) {
      const aqui = onde.replace(': /', ': ');
      if (!obj(e) || !texto(e.tipo)) {
        achar('erro', aqui, 'efeito sem "tipo"');
        continue;
      }
      efeitos.add(JSON.stringify(e));
      const de = `efeito ${e.tipo}`;
      if (!voc.tipos.has(e.tipo)) achar('erro', aqui, `tipo de efeito que o app não conhece: "${e.tipo}"`);
      for (const k of Object.keys(e)) if (!voc.campos.has(k)) achar('aviso', aqui, `${de}: campo "${k}" não é usado no Livro Básico`);
      const antiga = voc.semRegra.get(arquivo);
      if (antiga && e.regra === undefined && !eBasico) {
        const ignorados = Object.keys(e).filter((k) => voc.campos.has(k) && !antiga.has(k));
        if (ignorados.length) achar('erro', aqui, `${de}: sem "regra" o app não lê ${ignorados.map((k) => `"${k}"`).join(', ')} aqui (use "regra": "${arquivo === 'classes' ? 'classes' : 'f2b'}")`);
        else if (!antiga.size) achar('erro', aqui, `${de}: aqui o app só lê efeito com "regra": "f2b"`);
      }
      if ((arquivo === 'distincoes' || arquivo === 'complicacoes') && e.regra !== undefined && e.regra !== 'f2b') achar('erro', aqui, de + ': use regra f2b');
      if (e.tipo === 'poder_escolhido') poderEscolhido(aqui, e);
      if (e.tipo === 'poder_dado') {
        if (e.regra !== 'f2b' && e.regra !== 'classes') achar('erro', aqui, `${de}: use "regra": "${arquivo === 'classes' ? 'classes' : 'f2b'}"`);
        const [marca, classe, poder] = String(e.poder ?? '').split(':');
        if (marca !== 'classe') citar(aqui, PODERES, e.poder, `${de}: poder`);
        else if (!sublistas([basico, ...antes, meu], 'classes', classe, 'poderes').includes(poder)) achar('erro', aqui, `${de}: "${String(e.poder)}" não existe`);
      }
      if (e.quando !== undefined) {
        if (!voc.quando.has(e.quando as string)) achar('erro', aqui, `${de}: quando "${String(e.quando)}"`);
        if (!texto(e.condicao)) achar('erro', aqui, `${de}: com "quando" precisa de "condicao"`);
      }
      for (const requer of [e.requer].flat().filter(texto)) {
        const [que, ...partes] = requer.split(':');
        const id = partes.length ? partes.join(':') : undefined;
        if (!voc.requer.has(que)) achar('erro', aqui, `${de}: requer "${requer}" não é conferido pelo app`);
        else if (id !== undefined && que !== 'energia') citar(aqui, que === 'devoto' ? ['deuses'] : que === 'treinado' ? ['pericias'] : que === 'sem_condicao' ? ['condicoes'] : ['habilidades', ...PODERES], id, `${de}: requer`);
      }
      if (texto(e.atributo) && !ATRIBUTOS.includes(e.atributo)) achar('erro', aqui, `${de}: atributo "${e.atributo}"`);
      if (texto(e.magia) && e.magia !== 'escolha') citar(aqui, ['magias'], e.magia, `${de}: magia`);
      for (const k of ['pericia', 'pericias'] as const) for (const id of [e[k]].flat()) if (texto(id) && !['escolha', 'qualquer', 'todas', 'nao_treinadas'].includes(id)) citar(aqui, ['pericias'], id, `${de}: perícia`);
      for (const id of lista(e.itens)) citar(aqui, ['itens'], id, `${de}: item`);
      if (texto(e.com)) citar(aqui, ['habilidades', ...PODERES], e.com, `${de}: com`);
      for (const k of ['se_poder', 'sem_poder'] as const) if (texto(e[k])) citar(aqui, PODERES, e[k], `${de}: ${k}`);
      if (texto(e.armas) && !voc.armas.has(e.armas)) achar('erro', aqui, `${de}: armas "${e.armas}" não existe (o bônus valeria para todas)`);
      if (obj(e.armas)) {
        for (const k of Object.keys(e.armas)) if (!voc.filtros.has(k)) achar('erro', aqui, `${de}: filtro de armas "${k}" não existe`);
        for (const id of [...lista(e.armas.ids), ...lista(e.armas.ou_ids)]) citar(aqui, ['armas'], id, `${de}: arma`);
        if (texto(e.armas.arremesso_com)) citar(aqui, PODERES, e.armas.arremesso_com, `${de}: poder`);
      }
    }
  }

  return { achados, efeitos: efeitos.size, usa: [...usa], entradas: meu.itens.length };
}
