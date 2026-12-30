// Importar a ficha de Tormenta20 do Roll20 (HTML salvo). Aqui entram só os valores já lidos do arquivo (`Roll20Bruto`); nada de
// DOM. O HTML salvo traz preenchido o bloco "ameaça" (menace_*): atributos, PV, PM, Defesa, perícias, ataques, habilidades,
// magias e equipamento. Raça, classe, origem e nível em geral não vêm: o app sugere e a pessoa escolhe.
// Regra: nada some calado. O que não couber na ficha vai, com o texto, para as anotações.
import { calcular } from './calculos';
import { fichaNova } from './ficha';
import { niveisDePoder } from './niveis';
import { beneficiosOrigem } from './origem';
import { dadosExtra, danoExtra, textoExtra } from '../dados';
import { ATRIBUTOS, type AtaqueOpcoes, type AtributoId, type Catalogo, type Classe, type Derivados, type Ficha } from './tipos';

export interface AtaqueRoll20 {
  nome: string;
  resumo: string;
  distancia: boolean;
  notas: string;
  /** colunas "Dano Extra" e "Dados Extra" da linha, quando o arquivo as traz */
  danoExtra?: string;
  dadosExtra?: string;
}
export interface TextoRoll20 {
  nome: string;
  descricao: string;
}
/** O que o arquivo tem. `null` / '' = o arquivo não traz (nunca vira 0). */
export interface Roll20Bruto {
  nome: string;
  nd: number | null;
  tipoTamanho: string;
  iniciativa: number | null;
  percepcao: number | null;
  defesa: number | null;
  fort: number | null;
  ref: number | null;
  von: number | null;
  pv: number | null;
  pm: number | null;
  deslocamento: string;
  resistencias: string;
  tesouro: string;
  tesouroExtra: string;
  atributos: Partial<Record<AtributoId, number>>;
  pericias: Record<string, number>;
  ataques: AtaqueRoll20[];
  habilidades: TextoRoll20[];
  magias: TextoRoll20[];
  /** campos da ficha do personagem (só quando o arquivo os guardou) */
  personagem: { raca: string; classe: string; origem: string; divindade: string; nivel: number | null };
}

export const brutoVazio = (): Roll20Bruto => ({
  nome: '', nd: null, tipoTamanho: '', iniciativa: null, percepcao: null, defesa: null, fort: null, ref: null, von: null, pv: null, pm: null,
  deslocamento: '', resistencias: '', tesouro: '', tesouroExtra: '', atributos: {}, pericias: {}, ataques: [], habilidades: [], magias: [],
  personagem: { raca: '', classe: '', origem: '', divindade: '', nivel: null },
});

export const chaveNome = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();

function porNome<T extends { nome: string }>(lista: readonly T[], nome: string): T | undefined {
  const k = chaveNome(nome);
  return k ? lista.find((x) => chaveNome(x.nome) === k) : undefined;
}

export interface EscolhaClasse {
  id: string;
  nivel: number | null;
}
export interface Escolhas {
  nome: string;
  /** a primeira é a do 1º nível; duas ou mais = multiclasse */
  classes: EscolhaClasse[];
  racaId: string;
  origemId: string;
  divindadeId: string;
}

export interface Sugestao {
  id: string;
  /** por que o app sugere ('' = veio escrito no arquivo) */
  porque: string;
}
export interface Sugestoes {
  classe: Sugestao | null;
  /** outras classes com habilidade ou poder que só elas têm (a pessoa decide se é multiclasse) */
  outrasClasses: Sugestao[];
  raca: Sugestao | null;
  origem: Sugestao | null;
  divindade: Sugestao | null;
  nivel: number | null;
}

/** O que dá para adivinhar de classe, raça, origem, divindade e nível pelos poderes (ou o que veio escrito). */
export function sugerir(b: Roll20Bruto, cat: Catalogo): Sugestoes {
  const nomes = [...b.habilidades, ...b.magias].map((h) => chaveNome(h.nome)).filter(Boolean);
  const achados = (lista: { nome: string }[]) => lista.filter((x) => nomes.includes(chaveNome(x.nome))).map((x) => x.nome);
  const melhor = <T extends { id: string; nome: string }>(lista: T[], dele: (x: T) => { nome: string }[]): Sugestao | null => {
    const r = lista.map((x) => ({ x, a: achados(dele(x)) })).filter((r) => r.a.length).sort((p, q) => q.a.length - p.a.length);
    if (!r.length || (r.length > 1 && r[0].a.length === r[1].a.length)) return null;
    return { id: r[0].x.id, porque: r[0].a.slice(0, 3).join(', ') };
  };
  const escrito = <T extends { id: string; nome: string }>(lista: T[], texto: string): Sugestao | null => {
    const x = porNome(lista, texto);
    return x ? { id: x.id, porque: '' } : null;
  };
  const classes = Object.values(cat.classes);
  const racas = Object.values(cat.racas);
  const origens = Object.values(cat.origens);
  const nivel = b.personagem.nivel ?? b.nd;
  const dela = (c: Classe) => [...c.habilidades, ...c.poderes];
  const classe = escrito(classes, b.personagem.classe.replace(/[\s\d/]+$/, '')) ?? melhor(classes, dela);
  const exclusivos = (c: Classe) => achados(dela(c)).filter((n) => classes.every((o) => o === c || !porNome(dela(o), n)) && !porNome(Object.values(cat.poderes), n));
  return {
    classe,
    outrasClasses: classes.flatMap((c) => {
      const a = c.id === classe?.id ? [] : exclusivos(c);
      return a.length ? [{ id: c.id, porque: a.slice(0, 3).join(', ') }] : [];
    }),
    raca: escrito(racas, b.personagem.raca) ?? melhor(racas, (r) => r.habilidades),
    origem: escrito(origens, b.personagem.origem) ?? melhor(origens, (o) => (o.poder_unico ? [o.poder_unico] : [])),
    divindade: escrito(Object.values(cat.deuses), b.personagem.divindade),
    nivel: nivel !== null && nivel >= 1 && nivel <= 20 ? Math.trunc(nivel) : null,
  };
}

/** `certo` só quando o dado está na ficha criada com o mesmo valor. */
export type Situacao = 'certo' | 'duvida' | 'nao';
export interface Item {
  grupo: 'atributo' | 'poder' | 'magia' | 'ataque' | 'equipamento' | 'pericia' | 'outro';
  nome: string;
  situacao: Situacao;
  /** o que o app vai fazer com isto */
  destino: string;
}
export interface Diferenca {
  /** 'pv' | 'pm' | 'defesa' | 'atq:<armaId>#<n>' */
  chave: string;
  nome: string;
  roll20: number | string;
  app: number | string;
}
export interface Importacao {
  ficha: Ficha;
  itens: Item[];
  diferencas: Diferenca[];
  /** contas que não batem e não têm campo de ajuste na ficha */
  soAviso: { nome: string; roll20: number; app: number; penalidade: number }[];
}
export type Usar = Partial<Record<string, 'roll20' | 'app'>>;

const DEFESA_PERICIAS = [['fort', 'fortitude'], ['ref', 'reflexos'], ['von', 'vontade']] as const;

/** "+12 (1d6+4, 19/x2)" -> teste, dado, bônus e crítico; o que não der para ler fica `null`. Dados a mais
 * ("2d12+22+1d6") são dano extra, que não multiplica no crítico. */
export function lerAtaque(resumo: string) {
  const m = /^\s*([+-]?\s*\d+)?\s*(?:\(([^)]*)\))?/.exec(resumo)!;
  const [dano = '', ...crit] = (m[2] ?? '').split(',').map((x) => x.trim());
  const d = /^(\d*d\d+)((?:\s*\+\s*\d*d\d+|\s*[+-]\s*\d+(?![\dd]))*)$/i.exec(dano);
  const resto = (d?.[2] ?? '').replace(/\s/g, '').match(/[+-](\d*d\d+|\d+)/gi) ?? [];
  const c = crit.join(' ').trim();
  return {
    teste: m[1] ? Number(m[1].replace(/\s/g, '')) : null,
    dado: d ? d[1].toLowerCase() : null,
    bonus: d ? resto.filter((x) => !/d/i.test(x)).reduce((s, x) => s + Number(x), 0) : null,
    dadosExtra: dadosExtra(resto.filter((x) => /d/i.test(x)).map((x) => x.slice(1)).join('+')),
    critico: c ? critico(c) : null,
  };
}
function critico(texto: string): string | null {
  const margem = Number(/(?:^|[^x\d])(1\d|20)(?!\d)/i.exec(texto)?.[1] ?? 20);
  const mult = Number(/x\s*(\d)/i.exec(texto)?.[1] ?? 2);
  if (!/(?:1\d|20)|x\s*\d/i.test(texto)) return null;
  return margem === 20 ? `x${mult}` : `${margem}/x${mult}`;
}
/** O que está nas colunas de dano extra e não é número nem dado ("5 fogo"): não entra na conta. */
function extraIlegivel(a: { danoExtra?: string; dadosExtra?: string }): string[] {
  const numero = (t: string) => /^[+\-−]?\s*\d+$/.test(t);
  const fixo = a.danoExtra?.trim() ?? '';
  const dados = a.dadosExtra?.trim() ?? '';
  return [...(fixo && !numero(fixo) ? [fixo] : []), ...(dados && dados !== '0' && !dadosExtra(dados) ? [dados] : [])];
}
const comSinal = (n: number) => (n < 0 ? String(n) : `+${n}`);
const igualDado = (a: string, b: string) => a.toLowerCase().replace(/^1d/, 'd') === b.toLowerCase().replace(/^1d/, 'd');

/**
 * Monta a ficha com as escolhas da pessoa. `usar` diz, em cada conta que não bate (PV, PM, Defesa, ataques), se vale o número
 * do Roll20 (vira ajuste na ficha) ou o que o app calcula. Precisa das magias carregadas no catálogo.
 */
export function montarFicha(b: Roll20Bruto, e: Escolhas, cat: Catalogo, usar: Usar = {}): Importacao {
  const itens: Item[] = [];
  const notas: string[] = [];
  const textos: string[] = [];
  const raca = cat.racas[e.racaId];
  const origem = cat.origens[e.origemId];
  const escolhidas: { classe: Classe; nivel: number }[] = [];
  for (const c of e.classes) {
    const classe = cat.classes[c.id];
    if (!classe) continue;
    const n = Math.max(1, Math.trunc(c.nivel ?? 1));
    const ja = escolhidas.find((x) => x.classe === classe);
    if (ja) ja.nivel += n;
    else escolhidas.push({ classe, nivel: n });
  }
  const nivel = Math.min(20, Math.max(1, escolhidas.length ? escolhidas.reduce((s, x) => s + x.nivel, 0) : Math.trunc(e.classes[0]?.nivel ?? 1)));
  const nomeTodo = (e.nome || b.nome).trim();
  if (nomeTodo.length > 80) notas.push(`Nome completo: ${nomeTodo}`);
  const f: Ficha = {
    ...fichaNova(),
    nome: nomeTodo.slice(0, 80),
    classeId: escolhidas[0]?.classe.id ?? '',
    racaId: raca ? raca.id : '',
    origemId: origem ? origem.id : '',
    divindadeId: cat.deuses[e.divindadeId] ? e.divindadeId : '',
    xp: cat.xpPorNivel.find((l) => l.nivel === nivel)?.xp ?? 0,
  };
  if (escolhidas.length > 1) f.niveisClasse = escolhidas.map((x) => ({ classe: x.classe.id, nivel: x.nivel }));

  // ----- habilidades e poderes -----
  const beneficios = origem ? beneficiosOrigem(origem) : [];
  const vagas = new Map(escolhidas.map((x) => [x.classe.id, niveisDePoder(x.classe.progressao, x.nivel).length]));
  const poderesLivro = Object.values(cat.poderes);
  function poder(grupo: 'poder' | 'magia', h: TextoRoll20) {
    const nome = h.nome.trim();
    const texto = h.descricao.trim();
    const item = (situacao: Situacao, destino: string) => itens.push({ grupo, nome, situacao, destino });
    const nota = () => notas.push(`${grupo === 'magia' ? 'Magia ' : ''}${nome}: ${texto}`);
    const certo = (destino: string) => {
      item('certo', destino);
      if (texto) textos.push(`${nome}: ${texto}`);
    };
    if (/^aumento de atributo/.test(chaveNome(nome))) {
      item('duvida', 'o aumento já está nos atributos importados; fica anotado');
      return nota();
    }
    for (const x of escolhidas) {
      const h2 = porNome(x.classe.habilidades, nome);
      if (!h2) continue;
      const em = x.classe.progressao.find((l) => l.habilidades.includes(h2.id))?.nivel;
      if (em !== undefined && em <= x.nivel) return certo(`habilidade de ${x.classe.nome}`);
      if (porNome(x.classe.poderes, nome)) continue;
      item('nao', `habilidade de ${x.classe.nome}${em ? ` do ${em}º nível` : ''}: fica anotada, com o texto`);
      return nota();
    }
    if (raca && porNome(raca.habilidades, nome)) return certo(`habilidade de ${raca.nome}`);
    if (origem?.poder_unico && chaveNome(origem.poder_unico.nome) === chaveNome(nome)) {
      f.origemBeneficios.push(`w:${origem.poder_unico.id}`);
      return certo(`poder da origem ${origem.nome}`);
    }
    let semVaga = '';
    for (const x of escolhidas) {
      const p = porNome(x.classe.poderes, nome);
      if (!p) continue;
      if (f.poderesClasse.filter((s) => (s.classe ?? f.classeId) === x.classe.id).length < vagas.get(x.classe.id)!) {
        f.poderesClasse.push(x.classe.id === f.classeId ? { id: p.id } : { id: p.id, classe: x.classe.id });
        return certo(`poder de ${x.classe.nome}`);
      }
      semVaga = x.classe.nome;
    }
    const geral = porNome(poderesLivro, nome);
    if (geral && !semVaga) {
      if (f.poderesGerais.includes(geral.id) || f.poderesConcedidos.includes(geral.id)) {
        item('duvida', 'repetido no arquivo: fica anotado');
        return nota();
      }
      const daOrigem = beneficios.find((x) => x.tipo === 'poder' && x.id === geral.id);
      if (daOrigem) f.origemBeneficios.push(daOrigem.chave);
      else (geral.categoria === 'concedido' ? f.poderesConcedidos : f.poderesGerais).push(geral.id);
      return certo(daOrigem ? `poder da origem ${origem!.nome}` : `poder ${geral.categoria === 'concedido' ? 'concedido' : 'geral'}`);
    }
    if (semVaga) item('duvida', `poder de ${semVaga}, mas o nível não tem vaga: fica anotado`);
    else {
      const de = Object.values(cat.classes).filter((c) => porNome(c.habilidades, nome) || porNome(c.poderes, nome)).map((c) => c.nome);
      item('nao', de.length ? `é de ${de.join(' ou ')} (classe não escolhida): fica anotado, com o texto` : 'não achei no Livro Básico: fica anotado, com o texto');
    }
    nota();
  }
  for (const h of b.habilidades) poder('poder', h);

  // ----- magias (no bloco de magias também aparecem poderes, como Raio Arcano) -----
  const magias = Object.values(cat.magias) as { id: string; nome: string }[];
  for (const m of b.magias) {
    const nome = m.nome.trim();
    const achada = porNome(magias, nome);
    if (!achada) poder('magia', m);
    else if (f.magiasIds.includes(achada.id)) {
      itens.push({ grupo: 'magia', nome, situacao: 'duvida', destino: 'repetida no arquivo: fica anotada' });
      notas.push(`Magia ${nome}: ${m.descricao.trim()}`);
    } else {
      f.magiasIds.push(achada.id);
      itens.push({ grupo: 'magia', nome, situacao: 'certo', destino: 'magia do livro' });
      if (m.descricao.trim()) textos.push(`Magia ${nome}: ${m.descricao.trim()}`);
    }
  }

  // ----- ataques: cada linha de arma do livro é uma arma; a mesma arma nas listas corpo a corpo e à distância é uma só -----
  const armas = Object.values(cat.armas);
  const contagem = new Map<string, number>();
  const linhas: { a: AtaqueRoll20; nome: string; item: Item; chave: string | null; armaId: string }[] = [];
  for (const a of b.ataques) {
    const nome = a.nome.trim();
    const arma = porNome(armas, nome);
    const item: Item = { grupo: 'ataque', nome, situacao: arma ? 'certo' : 'nao', destino: 'não é uma arma do livro: fica anotado' };
    itens.push(item);
    if (!arma) {
      const extra = [textoExtra(danoExtra(a.danoExtra, a.dadosExtra)), ...extraIlegivel(a).map((t) => `"${t}"`)].filter(Boolean).join(' ');
      notas.push(`Ataque ${nome} ${a.resumo}${extra ? ` (dano extra ${extra})` : ''}${a.notas.trim() ? ` - ${a.notas.trim()}` : ''}`);
      continue;
    }
    const k = `${arma.id} ${a.distancia}`;
    const n = contagem.get(k) ?? 0;
    contagem.set(k, n + 1);
    if (f.armas.filter((x) => x.id === arma.id).length <= n) f.armas.push({ id: arma.id, mods: [] });
    linhas.push({ a, nome, item, chave: `${arma.id}#${n}`, armaId: arma.id });
  }

  // ----- equipamento (texto corrido, separado por vírgulas) -----
  const armaduras = Object.values(cat.armaduras);
  const comuns = Object.values(cat.itens) as { id: string; nome: string }[];
  const usadas = new Map<string, number>();
  // munição e outros itens em pacote: as entradas do mesmo item somam antes de arredondar
  const emPacote = new Map<string, { nome: string; pacote: number; unidades: number; entradas: { linha: Item; texto: string }[] }>();
  for (const pedaco of [b.tesouro, b.tesouroExtra].join(', ').split(/[,;\n]+/)) {
    const texto = pedaco.trim();
    if (!texto) continue;
    const m = /^(\d{1,5})\s*x?\s+(.+)$/i.exec(texto) ?? /^(.+?)\s+(\d{1,5})\s*x$/i.exec(texto);
    const qtd = m ? Number(/^\d/.test(m[1]) ? m[1] : m[2]) : 1;
    const nome = (m ? (/^\d/.test(m[1]) ? m[2] : m[1]) : texto).trim();
    const item = (situacao: Situacao, destino: string) => itens.push({ grupo: 'equipamento', nome: texto, situacao, destino });
    const arma = porNome(armas, nome);
    const protecao = porNome(armaduras, nome);
    const comum = porNome(comuns, nome);
    const livre = (n: string, quantidade: number, espacos = 0) => {
      if (n.length > 120) notas.push(`Item: ${n}`);
      f.itensLivres.push({ nome: n.slice(0, 120), quantidade, espacos });
    };
    if (arma && qtd >= 1 && qtd <= 50) {
      const ja = usadas.get(arma.id) ?? 0;
      usadas.set(arma.id, ja + qtd);
      for (let i = f.armas.filter((x) => x.id === arma.id).length; i < ja + qtd; i++) f.armas.push({ id: arma.id, mods: [] });
      item('certo', `arma do livro${qtd > 1 ? ` (x${qtd})` : ''}`);
    } else if (protecao && qtd === 1 && !(protecao.tipo === 'escudo' ? f.escudo : f.armadura)) {
      if (protecao.tipo === 'escudo') f.escudo = { id: protecao.id, mods: [] };
      else f.armadura = { id: protecao.id, mods: [] };
      item('certo', protecao.tipo === 'escudo' ? 'escudo em uso' : 'armadura em uso');
    } else if (comum && qtd >= 1) {
      // vendido em pacote ("Flechas (20)"): a quantidade do arquivo é de unidades
      const pacote = Number(/\((\d+)\)\s*$/.exec(comum.nome)?.[1] ?? 1);
      const unidades = m ? qtd : pacote;
      if (pacote > 1) {
        // situação e texto saem depois, com a soma
        item('certo', '');
        const g = emPacote.get(comum.id) ?? { nome: comum.nome, pacote, unidades: 0, entradas: [] };
        g.unidades += unidades;
        g.entradas.push({ linha: itens[itens.length - 1], texto });
        emPacote.set(comum.id, g);
        continue;
      }
      const ja = f.itens.find((x) => x.id === comum.id);
      if (ja) ja.quantidade += unidades;
      else f.itens.push({ id: comum.id, quantidade: unidades });
      item('certo', `item do livro${unidades > 1 ? ` (x${unidades})` : ''}`);
    } else {
      livre(nome, qtd, protecao?.espacos ?? 0);
      item('duvida', protecao ? 'fica no inventário, sem estar em uso' : 'item escrito à mão, sem espaço nem preço');
    }
  }

  for (const [id, g] of emPacote) {
    const quantidade = Math.ceil(g.unidades / g.pacote);
    const ja = f.itens.find((x) => x.id === id);
    if (ja) ja.quantidade += quantidade;
    else f.itens.push({ id, quantidade });
    const resta = g.unidades % g.pacote;
    const soma = g.entradas.length > 1 ? `somando ${g.entradas.length} entradas, ` : '';
    for (const { linha, texto } of g.entradas) {
      linha.situacao = resta ? 'duvida' : 'certo';
      linha.destino = resta
        ? `${soma}${g.unidades} não fecha o pacote de ${g.pacote}: entraram ${quantidade} × ${g.nome}; o número original fica anotado`
        : `${soma}${g.unidades} = ${quantidade} × ${g.nome}`;
      if (resta) notas.push(`Equipamento no Roll20: ${texto}`);
    }
  }

  // ----- atributos: os totais do arquivo são os finais; o valor-base é o que falta depois de raça e poderes -----
  const antes = calcular(f, cat);
  for (const a of ATRIBUTOS) {
    const lido = b.atributos[a];
    if (lido === undefined) {
      itens.push({ grupo: 'atributo', nome: a.toUpperCase(), situacao: 'nao', destino: 'não veio no arquivo: ficou como a raça dá' });
      continue;
    }
    f.atributosBase[a] = lido - antes.atributos[a].total;
    itens.push({ grupo: 'atributo', nome: `${a.toUpperCase()} ${lido}`, situacao: 'certo', destino: 'atributo' });
  }

  // ----- perícias: só marca treino quando nem sem a penalidade de armadura e carga o número se explica sem ele -----
  const meio = calcular(f, cat);
  const treino = nivel >= 15 ? 6 : nivel >= 7 ? 4 : 2;
  const lidas: Record<string, number> = { ...b.pericias };
  for (const [campo, id] of DEFESA_PERICIAS) if (b[campo] !== null) lidas[id] = b[campo]!;
  if (b.percepcao !== null) lidas.percepcao = b.percepcao;
  if (b.iniciativa !== null) lidas.iniciativa = b.iniciativa;
  for (const p of meio.pericias) {
    const lido = lidas[p.id];
    if (lido === undefined || p.treinada || lido - p.calculo.total < treino) continue;
    const marcar = lido - (p.calculo.total - p.penalidadeArmadura) >= treino;
    if (marcar) f.periciasExtras.push(p.id);
    itens.push({ grupo: 'pericia', nome: p.nome, situacao: 'duvida', destino: marcar ? `marcada como treinada (Roll20: ${lido})` : `não marquei como treinada: a diferença pode ser só a penalidade de armadura ou carga (Roll20: ${lido})` });
  }

  // ----- contas -----
  const diferencas: Diferenca[] = [];
  const noRoll20 = (chave: string) => (usar[chave] ?? 'roll20') === 'roll20';

  // ataques do livro: teste, dano e crítico
  const aplicados = new Set<string>();
  const comArmas = calcular(f, cat);
  for (const l of linhas) {
    const atual = comArmas.ataques.filter((x) => x.armaId === l.armaId)[Number(l.chave!.split('#')[1])];
    const lido = lerAtaque(l.a.resumo);
    const dm = /^(\d*d\d+)/i.exec(atual.dano)?.[1] ?? '';
    const difTeste = lido.teste !== null && lido.teste !== atual.teste.total;
    const difDado = lido.dado !== null && (!igualDado(lido.dado, dm) || lido.bonus !== atual.danoCalculo.total);
    const difCrit = lido.critico !== null && lido.critico !== atual.critico;
    const ilegivel = lido.teste === null || lido.dado === null;
    // dano extra: das colunas da linha ou dos dados a mais no resumo
    const extraLido = danoExtra(l.a.danoExtra, l.a.dadosExtra || lido.dadosExtra);
    const segunda = aplicados.has(l.chave!);
    aplicados.add(l.chave!);
    const opc: AtaqueOpcoes = segunda ? {} : l.a.notas.trim() ? { descricao: l.a.notas.trim() } : {};
    const anotar = () => notas.push(`Ataque ${l.nome} no Roll20: ${l.a.resumo}${l.a.notas.trim() ? ` - ${l.a.notas.trim()}` : ''}`);
    l.item.destino = `arma do livro (no Roll20: ${l.a.resumo})`;
    if (difTeste || difDado || difCrit) {
      const chave = `atq:${l.chave}`;
      const meu = `${comSinal(atual.teste.total)} (${atual.dano}, ${atual.critico})`;
      if (!segunda) diferencas.push({ chave, nome: `Ataque ${l.nome}`, roll20: l.a.resumo.trim(), app: meu });
      anotar();
      if (segunda || !noRoll20(chave)) {
        l.item.situacao = 'duvida';
        l.item.destino = `fica com ${meu}; o do Roll20 (${l.a.resumo}) vai para as Anotações`;
      } else {
        if (difTeste) opc.bonusTeste = comSinal(lido.teste! - atual.teste.total);
        if (difDado) {
          if (!igualDado(lido.dado!, dm)) opc.dano = lido.dado!;
          if (lido.bonus !== atual.danoCalculo.total) opc.bonusDano = comSinal(lido.bonus! - atual.danoCalculo.total);
        }
        if (difCrit) opc.critico = lido.critico!;
      }
    }
    if (ilegivel && l.item.situacao === 'certo') {
      l.item.situacao = 'duvida';
      l.item.destino = `não consegui comparar todos os números (${l.a.resumo}): confira; ficam anotados`;
      if (!(difTeste || difDado || difCrit)) anotar();
    }
    if (extraLido && !segunda) {
      if (extraLido.fixo) opc.danoExtra = String(extraLido.fixo);
      if (extraLido.dados) opc.dadosExtra = extraLido.dados;
      l.item.destino += `; dano extra ${textoExtra(extraLido)} (não multiplica no crítico)`;
    }
    const ruins = extraIlegivel(l.a);
    if (ruins.length) {
      const texto = ruins.map((t) => `"${t}"`).join(' e ');
      l.item.situacao = 'duvida';
      l.item.destino += `; dano extra ${texto} não é número nem dado: não entra na conta, fica nas Anotações`;
      notas.push(`Ataque ${l.nome} no Roll20, dano extra ${texto}: confira`);
    }
    if (Object.keys(opc).length) f.ataqueOpcoes = { ...f.ataqueOpcoes, [l.chave!]: opc };
  }

  const d: Derivados = calcular(f, cat);
  const conta = (chave: 'pv' | 'pm' | 'defesa', nome: string, roll20: number | null, app: number, aplicar: (dif: number) => void) => {
    if (roll20 === null || roll20 === app) return;
    diferencas.push({ chave, nome, roll20, app });
    if (noRoll20(chave)) aplicar(roll20 - app);
    else notas.push(`${nome} no Roll20: ${roll20}`);
  };
  conta('pv', 'PV máximo', b.pv, d.pvMax.total, (x) => (f.outrosPv = x));
  conta('pm', 'PM máximo', b.pm, d.pmMax.total, (x) => (f.outrosPm = x));
  conta('defesa', 'Defesa', b.defesa, d.defesa.total, (x) => (f.outrosDefesa = x));
  const fim = calcular(f, cat);
  const soAviso = fim.pericias.flatMap((p) => (lidas[p.id] !== undefined && lidas[p.id] !== p.calculo.total ? [{ nome: p.nome, roll20: lidas[p.id], app: p.calculo.total, penalidade: p.penalidadeArmadura }] : []));

  if (b.resistencias.trim()) {
    f.resistencias = b.resistencias.trim().slice(0, 500);
    if (b.resistencias.trim().length > 500) notas.push(`Resistências: ${b.resistencias.trim()}`);
  }
  const cabecalho = ['Importado do Roll20 (confira: a importação automática pode errar).'];
  if (b.tipoTamanho.trim()) cabecalho.push(`Tipo e tamanho: ${b.tipoTamanho.trim()}`);
  if (b.deslocamento.trim()) cabecalho.push(`Deslocamento no Roll20: ${b.deslocamento.trim()}`);
  if (soAviso.length) cabecalho.push(`Perícias no Roll20 diferentes do cálculo: ${soAviso.map((p) => `${p.nome} ${p.roll20} (aqui ${p.app}${p.penalidade ? `, com ${p.penalidade} de armadura ou carga` : ''})`).join(', ')}`);
  f.anotacoes = [...cabecalho, ...notas, ...(textos.length ? ['--- Textos do arquivo (a ficha mostra o texto do livro) ---', ...textos] : [])].join('\n\n');
  return { ficha: f, itens, diferencas, soAviso };
}
