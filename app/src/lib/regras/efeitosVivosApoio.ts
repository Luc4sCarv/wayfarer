import { classeBaseId, proibidaDevocao, temCaminhoArcanista } from './classes';
import { idPoderDistincao } from '../livros/juntar';
// A conferência de efeito vivo: para cada efeito de cada entrada, a ficha que a tem é calculada com e sem ele, em vários
// equipamentos, com tudo ligado. Usada por efeitosVivos.test.ts (o que a tabela do Básico marca "sim") e pelo
// conferir-livro (todos os efeitos de um livro). O catálogo já precisa estar carregado.
import type { catalogo } from '../conteudo';
import { calcular } from './calculos';
import { defesasDaFicha } from './defesasFicha';
import { equipar, pecasDaFicha, regrasDeVestir, usarConsumivel } from './emUso';
import { fichaNova } from './ficha';
import { conjuracao, custoPm } from './magias/conjurador';
import { magiaDoCatalogo, prepararLancamento } from './magias/lancamento';
import { beneficiosOrigem } from './origem';
import { prepararUsoDeItem, usosDeItem } from './usoItem';
import { lerManual, encantosParaItem, vaiNaMochila } from './magicos';
import type { Efeito, Ficha, Prereq } from './tipos';

type Catalogo = typeof catalogo;
type Lista = Efeito[];
type Dono = () => Partial<Ficha>[];

export interface Entrada {
  tabela: string;
  id: string;
  /** cada lista de efeitos da entrada, com as fichas que a têm */
  listas: { lista: Lista; donos: Dono }[];
}

/** as entradas cujos efeitos são experimentados (`quer`: título da tabela de conferência e id) */
export function conferenciaViva(cat: Catalogo, quer: (tabela: string, id: string) => boolean) {
  /** o que não muda conta nem botão por si */
  // postura: o botão é a própria postura (Castigo de Ferro, Provocação: só texto ou o que depende dela)
  const TEXTO = new Set(['lembrete', 'cartao', 'cartao_deus', 'exclui', 'progresso', 'postura']);

  // ---------- equipamentos em que cada entrada é experimentada ----------
  const ARMAS = Object.keys(cat.armas).map((id) => ({ id, mods: [] as string[] }));
  const armadurasDe = (tipo: string) => Object.values(cat.armaduras).find((a) => a.tipo === tipo)!.id;
  /** um de cada item na mochila (meio espaço, ferramenta do Engenhoso, maleta da Curandeira) */
  /** o item como a ficha o guarda: a coleção de livros tem a perícia escolhida na compra */
  const linha = (id: string) => ({
    id, quantidade: 1, ...(cat.itens[id].escolha ? { escolha: cat.itens[id].escolha!.pericia[0] } : {}),
    // o Cetro tem uma pedra; o Harmonizado, uma magia escolhida
    ...(id === 'cetro-elemental' ? { escolha: 'fogo' } : {}), ...(cat.itens[id].categoria === 'esoterico' ? { magia: 'curar-ferimentos' } : {}),
  });
  /** magias em que o esotérico e o catalisador são experimentados: uma de cada escola, com dano, cura e resistência */
  const LANCADAS = () => Object.values(Object.fromEntries(magias.filter((m) => m.combate).map((m) => [`${m.escola}|${!!m.combate!.dano}|${!!m.combate!.cura}|${m.combate!.dano?.[0]?.tipo ?? ''}|${m.alcance === 'pessoal'}`, m.id])));
  let lancadas: string[] | null = null;
  /** o que os itens fazem no lançamento e no "Usar" */
  function noLancamento(f: Ficha, d: ReturnType<typeof calcular>): string {
    lancadas ??= ['curar-ferimentos', 'bola-de-fogo', ...LANCADAS()];
    const catalisadores = ['', ...f.itens.filter((x) => cat.itens[x.id]?.efeitos?.some((e) => e.tipo === 'catalisador')).map((x) => x.id)];
    const esotericos = pecasDaFicha(f, cat).filter((p) => p.vale && p.categorias.includes('esoterico')).map((p) => p.chave);
    const saida: unknown[] = [];
    for (const id of lancadas) {
      for (const esoterico of esotericos.length ? esotericos : ['']) {
        for (const catalisador of catalisadores) {
          const l = prepararLancamento(f, cat, id, {}, 0, d, { esoterico, catalisador });
          if (l) saida.push([l.custo, l.conj.cd, l.conj.notas, l.preparo.efeito, l.recupera]);
        }
      }
    }
    for (const u of usosDeItem(f, cat)) saida.push(prepararUsoDeItem(f, cat, u.item, u.magia, {}, 0, d));
    return JSON.stringify(saida);
  }
  /** tipos de efeito que só aparecem lançando ou usando */
  const NO_LANCAMENTO = new Set(['lancamento', 'catalisador', 'usar', 'magia']);
  const MOCHILA = Object.keys(cat.itens).map(linha);
  const EQUIPAMENTOS: Partial<Ficha>[] = [
    { armas: ARMAS, armadura: null, escudo: null },
    { armas: [{ id: 'espada-longa', mods: [], empunhada: 1 }], armadura: { id: armadurasDe('pesada'), mods: [] }, escudo: { id: 'escudo-pesado', mods: [] } },
    { armas: [{ id: 'adaga', mods: [], empunhada: 1 }], armadura: { id: armadurasDe('leve'), mods: [] }, escudo: null },
    { armas: [], armadura: null, escudo: null },
    { armas: ARMAS, armadura: null, escudo: null, condicoes: ['caido', 'imovel'] },
    { armas: [], armadura: null, escudo: null, itens: MOCHILA },
  ];
  /** quem troca um atributo por outro só muda algo quando o novo é maior */
  const ATRIBUTOS_DE: Ficha['atributosBase'][] = [{ for: 3, des: 2, con: 2, int: 2, sab: 2, car: 3 }, { for: 0, des: 4, con: 0, int: 4, sab: 4, car: 1 }, { for: 0, des: 4, con: 0, int: 1, sab: 5, car: 1 }, { for: 0, des: 1, con: 0, int: 5, sab: 1, car: 0 }, { for: 0, des: 0, con: 0, int: 0, sab: 0, car: 5 }, { for: 0, des: 0, con: 0, int: 0, sab: 5, car: 0 }];

  const BASE = (): Ficha => ({
    ...fichaNova(), nome: 'Zed', racaId: 'humano', racaAtributos: ['for', 'des', 'con'], classeId: 'guerreiro', nivelManual: 20,
    atributosBase: ATRIBUTOS_DE[0],
  });

  const magias = Object.keys(cat.magias).map((id) => magiaDoCatalogo(cat, id)!).filter(Boolean);
  const DE_MAGIA = new Set(['custo_pm_magia', 'cd_magia', 'dano_por_dado', 'sem_magia', 'concede_magia', 'limite_pm', 'custo_pm', 'teurgista']);

  const MAGIA_DO_CIRCULO = (n: number) => Object.values(cat.magias).find((m) => m.circulo === n && m.tradicao === 'divina')?.id ?? '';
  /** liga tudo o que existe e responde as escolhas pendentes com o que o efeito pede (ou a primeira opção) */
  function preparar(f: Ficha, fixas: Record<string, string[]>, so?: string): Ficha {
    let g: Ficha = { ...f, escolhasPoder: { ...f.escolhasPoder, ...fixas } };
    for (let volta = 0; volta < 2; volta++) {
      const d = calcular(g, cat);
      const escolhas = { ...g.escolhasPoder };
      for (const e of d.poderes.escolhas) {
        if (fixas[e.chave]) continue;
        const lista = [...(escolhas[e.chave] ?? [])];
        if (lista[e.indice]) continue;
        const opcoes = e.opcoes?.map((o) => o.valor) ?? e.entre ?? (e.de === 'arma' ? ['espada-longa'] : e.de === 'escola' ? e.escolas ?? ['Encantamento'] : e.de === 'poder_tormenta' ? ['carapaca'] : e.de === 'deus' ? ['lena'] : e.de === 'magia_circulo' ? [MAGIA_DO_CIRCULO(e.circulo ?? 1)] : e.de.startsWith('magia') ? ['curar-ferimentos', 'amedrontar'] : ['percepcao', 'luta', 'vontade']);
        lista[e.indice] = opcoes.find((v) => !lista.includes(v) && !e.exceto?.includes(v)) ?? opcoes[0];
        escolhas[e.chave] = lista;
      }
      const botoes = [...d.interruptores, ...d.ataques.flatMap((a) => a.interruptores ?? [])];
      // `so`: só os botões daquela condição (Escudo Mágico vale só o maior círculo ligado)
      g = { ...g, escolhasPoder: escolhas, efeitosLigados: botoes.filter((b) => !so || b.condicao === so).map((b) => b.chave), efeitosGrau: Object.fromEntries(botoes.filter((b) => b.graus).map((b) => [b.chave, b.graus!.at(-1)!.k])) };
    }
    return g;
  }

  /** tudo o que a ficha mostra ou conta, sem os textos dos botões que não cobram nem fazem nada */
  function retrato(ficha: Ficha, comMagias: boolean, dona = '', lancando = false): string {
    const f = structuredClone(ficha);
    // o consumível é usado (dá PV/PM temporários ou liga o efeito dele); o manual mágico é lido
    f.itens.forEach((x, i) => (x.magico ? void lerManual(f, cat, i) : usarConsumivel(f, cat, i)));
    const d = calcular(f, cat);
    // o PM que o próprio efeito cobra não é efeito: os botões dele contam sem o custo (senão cobrar já passava por fazer)
    const botoes = d.interruptores.flatMap((b) => {
      if (b.peca !== `poder:${dona}`) return b.acao || b.ganha || b.pm ? [b] : [];
      if (!b.acao && !b.ganha) return [];
      return [{ ...b, pm: undefined, graus: b.graus?.map((g) => ({ ...g, pm: 0, rotulo: g.rotulo.replace(/^\d+ PM(: )?/, '') })) }];
    });
    let s = JSON.stringify({ ...d, interruptores: botoes, ataques: d.ataques.map((a) => ({ ...a, interruptores: undefined })), vestir: regrasDeVestir(f, cat), defesas: defesasDaFicha(f, cat), temp: [f.pvTemp, f.pmTemp] }, (_k, v) => (v instanceof Set || v instanceof Map ? [...v] : v));
    if (lancando) s += noLancamento(f, d);
    if (comMagias) {
      s += magias.map((m) => {
        const c = conjuracao(f, d, cat, m);
        return `${custoPm(m.pm + 3, m.pm, c).total}/${c.cd}/${c.limitePm}`;
      });
      s += ['curar-ferimentos', 'bola-de-fogo', 'seta-infalivel-de-talude'].map((id) => JSON.stringify(prepararLancamento(f, cat, id, {}, 0, d)));
    }
    return s;
  }

  /** a ficha com o que o efeito pede para valer: a faixa de nível, o poder junto, a habilidade de classe, a arma natural */
  function comOQuePede(alvo: Efeito, donos: Partial<Ficha>[]): Partial<Ficha>[] {
    const mais: Partial<Ficha> = {};
    const gerais: string[] = [];
    if (Array.isArray(alvo.niveis)) mais.nivelManual = (alvo.niveis as number[])[0];
    if (typeof alvo.se_poder === 'string' && cat.poderes[alvo.se_poder]) gerais.push(alvo.se_poder);
    if ((alvo.armas as { natural?: boolean } | undefined)?.natural) gerais.push('dentes-afiados');
    const hab = [alvo.requer].flat().find((q) => typeof q === 'string' && q.startsWith('classe_habilidade:')) as string | undefined;
    const classe = hab && Object.values(cat.classes).find((c) => c.habilidades.some((h) => h.id === hab.slice(18)));
    if (classe) mais.classeId = classe.id;
    // já ter a proficiência ou a visão; a arma na mão com o escudo pesado
    if (typeof alvo.ja_proficiente === 'string') {
      gerais.push('proficiencia');
      mais.escolhasPoder = { proficiencia: ['armas_exoticas'] };
    }
    if (alvo.ja_sentido) Object.assign(mais, { racaId: 'anao', racaAtributos: [] });
    if (alvo.requer === 'escudo_pesado') Object.assign(mais, { armas: ((alvo.armas as { ids?: string[] } | undefined)?.ids ?? []).map((id) => ({ id, mods: [], empunhada: 1 })), escudo: { id: 'escudo-pesado', mods: [] } });
    if (!gerais.length && !Object.keys(mais).length) return donos;
    return [...donos.map((d) => ({ ...d, ...mais, ...(gerais.length ? { poderesGerais: [...(d.poderesGerais ?? []), ...gerais] } : {}) })), ...donos];
  }

  /** o efeito `alvo` (em `lista`) muda algo em alguma das fichas donas? */
  function vive(lista: Lista, alvo: Efeito, donos: Partial<Ficha>[], dona: string): boolean {
    const fixas: Record<string, string[]>[] = [{}];
    const se = (alvo.se ?? alvo.se_algum) as [string, string] | undefined;
    if (se) fixas[0] = { [se[0]]: [se[1]] };
    const comMagias = DE_MAGIA.has(alvo.tipo);
    const lancando = NO_LANCAMENTO.has(alvo.tipo);
    const so = alvo.quando ? [undefined, alvo.condicao as string] : [undefined];
    const escolhaRaca = alvo.se_escolha as [string, number] | undefined;
    for (const dono of comOQuePede(alvo, donos)) {
      // os donos dos itens mágicos já trazem o equipamento
      for (const equipamento of dona in cat.itensMagicos ? [{}] : EQUIPAMENTOS) {
        for (const atributosBase of ATRIBUTOS_DE) {
          for (const um of so) {
            const bruta: Ficha = { ...BASE(), atributosBase, ...equipamento, ...dono, ...(escolhaRaca ? { racaEscolhas: { [escolhaRaca[0]]: [escolhaRaca[1]] } } : {}) };
            const com = preparar(bruta, fixas[0], um);
            const a = retrato(com, comMagias, dona, lancando);
            const i = lista.indexOf(alvo);
            lista.splice(i, 1);
            let b: string;
            try {
              // sem o efeito, os mesmos botões continuam marcados e as mesmas escolhas feitas
              b = retrato(com, comMagias, dona, lancando);
            } finally {
              lista.splice(i, 0, alvo);
            }
            if (a !== b) return true;
          }
        }
      }
    }
    return false;
  }


  const deClasseQueConjura = (): Partial<Ficha>[] => [{}, { classeId: 'arcanista' }, { classeId: 'clerigo' }, { classeId: 'druida' }, { niveisClasse: [{ classe: 'arcanista', nivel: 10 }, { classe: 'clerigo', nivel: 10 }] }];
  /** magias arcanas num conjurador divino (Teurgista Místico) */
  const ARCANAS = Object.values(cat.magias).filter((m) => m.tradicao === 'arcana').slice(0, 6).map((m) => m.id);
  const comDono = (p: Partial<Ficha>): Dono => () => deClasseQueConjura().map((c) => ({ ...c, ...p }));

  /** escolhas da raça viram uma lista por opção, com a ficha que a marca */
  function daRaca(racaId: string, habilidade: { id: string; efeitos?: Efeito[]; se_escolha?: [string, number] }): Entrada['listas'] {
    // habilidade que só existe com uma herança marcada (moreau)
    const da = habilidade.se_escolha ? { racaEscolhas: { [habilidade.se_escolha[0]]: [habilidade.se_escolha[1]] } } : {};
    const saida: Entrada['listas'] = [{ lista: habilidade.efeitos ?? [], donos: comDono({ racaId, ...da }) }];
    for (const e of habilidade.efeitos ?? []) {
      if (e.tipo !== 'escolha') continue;
      (e.opcoes as { efeitos?: Efeito[] }[]).forEach((o, i) => saida.push({ lista: o.efeitos ?? [], donos: comDono({ racaId, racaEscolhas: { [habilidade.id]: [i, i === 0 ? 1 : 0] } }) }));
    }
    return saida;
  }

  /** +1 com arma natural numa habilidade de classe (Machado de Pedra) só aparece numa raça que tenha uma */
  const COM_NATURAL = Object.values(cat.racas).filter((r) => r.habilidades.some((h) => h.efeitos?.some((e) => e.tipo === 'arma_natural'))).map((r) => ({ racaId: r.id }));
  const comArmaNatural = (lista: Lista, donos: Partial<Ficha>[]) => (lista.some((e) => (e.armas as { natural?: boolean } | undefined)?.natural) ? [...donos, ...donos.flatMap((d) => COM_NATURAL.map((r) => ({ ...d, ...r })))] : donos);

  const ENTRADAS: Entrada[] = [];
  const racasDoPoder = (pre?: Prereq[]) => (pre ?? []).flatMap((q) => (q.tipo === 'raca' ? (q.racas ?? []).map((racaId) => ({ racaId })) : []));
  const dePoder = (titulo: string, categoria: string) => {
    for (const p of Object.values(cat.poderes).filter((x) => x.categoria === categoria && quer(titulo, x.id))) {
      const deuses = Object.values(cat.deuses).filter((d) => d.poderes_concedidos.includes(p.id));
      const donos: Dono = categoria === 'concedido'
        ? () => deuses.slice(0, 2).flatMap((d) => ['clerigo', 'paladino', 'guerreiro'].map((classeId) => ({ classeId, divindadeId: d.id, poderesConcedidos: [p.id], magiasIds: ARCANAS })))
        : categoria === 'raca'
          // o poder de raça que mexe na arma natural precisa de uma raça que a tenha
          ? () => [...racasDoPoder(p.prerequisitos), {}, ...Object.values(cat.racas).filter((r) => r.habilidades.some((h) => h.efeitos?.some((e) => e.tipo === 'arma_natural' || (e.tipo === 'dano' && typeof e.valor === 'string')))).map((r) => ({ racaId: r.id }))].flatMap((x) => comDono({ poderesGerais: [p.id], ...x })())
          : comDono({ poderesGerais: [p.id, 'carapaca', 'ataque-poderoso'] });
      ENTRADAS.push({ tabela: titulo, id: p.id, listas: [{ lista: (p.efeitos ??= []) as Lista, donos }] });
    }
  };
  dePoder('Poderes gerais de combate', 'combate');
  dePoder('Poderes gerais de destino', 'destino');
  dePoder('Poderes gerais de magia', 'magia');
  dePoder('Poderes da Tormenta', 'tormenta');
  dePoder('Poderes de raça', 'raca');
  dePoder('Poderes de grupo', 'grupo');
  dePoder('Poderes concedidos', 'concedido');
  for (const d of Object.values(cat.distincoes ?? {})) {
    const tabela = 'Distinções';
    const marca = 'marca:' + d.id;
    if (quer(tabela, marca)) ENTRADAS.push({ tabela, id: marca, listas: [{ lista: d.marca.efeitos ?? [], donos: comDono({ distincoes: [d.id] }) }] });
    for (const p of d.poderes) {
      const id = idPoderDistincao(d.id, p.id);
      if (quer(tabela, id)) ENTRADAS.push({ tabela, id, listas: [{ lista: p.efeitos ?? [], donos: comDono({ distincoes: [d.id], poderesGerais: d.poderes.map((x) => idPoderDistincao(d.id, x.id)) }) }] });
    }
  }
  for (const c of Object.values(cat.complicacoes ?? {}).filter((c) => quer('Complicações', c.id))) {
    const classeId = c.classe;
    const donos = classeId
      ? () => [{ classeId, complicacao: { ativa: true, id: c.id } }]
      : comDono({ complicacao: { ativa: true, id: c.id } });
    ENTRADAS.push({ tabela: 'Complicações', id: 'complicacao:' + c.id, listas: [{ lista: c.efeitos ?? [], donos }] });
  }
  for (const o of Object.values(cat.origens).filter((x) => quer('Origens', x.id))) {
    const listas: Entrada['listas'] = [];
    const unico = o.poder_unico;
    if (unico?.efeitos) {
      const chave = beneficiosOrigem(o, true).find((b) => b.id === unico.id)?.chave;
      listas.push({ lista: unico.efeitos as Lista, donos: comDono({ origemId: o.id, origemBeneficios: chave ? [chave] : [] }) });
    }
    for (const it of o.itens ?? []) {
      const nome = (it.efeitos ?? []).find((e) => typeof e.item_nome === 'string')?.item_nome as string | undefined;
      if (it.efeitos) listas.push({ lista: it.efeitos as Lista, donos: comDono({ origemId: o.id, itensLivres: [{ nome: nome ?? it.texto, quantidade: 1, espacos: 1 }] }) });
    }
    ENTRADAS.push({ tabela: 'Origens', id: o.id, listas });
  }
  for (const d of Object.values(cat.deuses).filter((x) => quer('Deuses', x.id)))
    ENTRADAS.push({ tabela: 'Deuses', id: d.id, listas: [{ lista: (d.efeitos ?? []) as Lista, donos: () => ['clerigo', 'paladino', 'druida'].map((classeId) => ({ classeId, divindadeId: d.id })) }] });
  for (const r of Object.values(cat.racas)) {
    if (quer('Raças', r.id)) ENTRADAS.push({ tabela: 'Raças', id: r.id, listas: daRaca(r.id, { id: '_raca', efeitos: r.efeitos }) });
    for (const h of r.habilidades.filter((x) => quer('Raças', `${r.id}/${x.id}`))) ENTRADAS.push({ tabela: 'Raças', id: `${r.id}/${h.id}`, listas: daRaca(r.id, h) });
  }
  const CLASSES: [string, string, string][] = [
    ['F2c', 'Arcanista', 'arcanista'], ['F2c', 'Bárbaro', 'barbaro'], ['F2c', 'Bardo', 'bardo'], ['F2c', 'Bucaneiro', 'bucaneiro'], ['F2c', 'Caçador', 'cacador'], ['F2c', 'Cavaleiro', 'cavaleiro'], ['F2c', 'Clérigo', 'clerigo'],
    ['F2d', 'Druida', 'druida'], ['F2d', 'Guerreiro', 'guerreiro'], ['F2d', 'Inventor', 'inventor'], ['F2d', 'Ladino', 'ladino'], ['F2d', 'Lutador', 'lutador'], ['F2d', 'Nobre', 'nobre'], ['F2d', 'Paladino', 'paladino'],
  ];
  /** as classes de livro entram depois das do Básico, com o título "Classe <nome>" */
  const outras = Object.values(cat.classes).filter((c) => !CLASSES.some(([, , id]) => id === c.id)).map((c): [string, string, string] => ['Classe', c.nome, c.id]);
  for (const [fase, titulo, classe] of [...CLASSES.filter(([, , id]) => cat.classes[id]), ...outras]) {
    const tabela = `${fase} ${titulo}`;
    const c = cat.classes[classe];
    const caminhos = (temCaminhoArcanista(c) ? ['mago', 'feiticeiro'] : ['mago']) as Ficha['caminhoArcanista'][];
    const deuses = classeBaseId(c) === 'clerigo' && !proibidaDevocao(c) ? ['lena', 'khalmyr', 'arsenal'] : classeBaseId(c) === 'paladino' ? ['khalmyr', 'arsenal'] : [''];
    /** poder que é de outra classe (Surto Heroico do guerreiro): a ficha passa a ter as duas */
    const daOutra = (id: string) => Object.values(cat.classes).find((k) => k.id !== classe && k.poderes.some((q) => q.id === id) && !c.poderes.some((q) => q.id === id))?.id;
    const dono = (poderes: string[]): Dono => () => caminhos.flatMap((caminhoArcanista) => deuses.map((divindadeId) => {
      const outra = poderes.map(daOutra).find(Boolean);
      return {
        classeId: classe, caminhoArcanista, divindadeId, escolasMagia: ['Encantamento', 'Ilusão', 'Evocação'],
        poderesClasse: poderes.map((id) => ({ id, classe: daOutra(id) ?? classe })),
        ...(outra ? { niveisClasse: [{ classe, nivel: 14 }, { classe: outra, nivel: 6 }] } : {}),
      };
    }));
    const todos = (l: Lista) => [...new Set(l.flatMap((e) => [e.com, e.se_poder, ...(e.tipo === 'dobra' ? (e.de as string[]) : e.tipo === 'custo_habilidade' ? (e.de as string[]).filter((id) => c.poderes.some((p) => p.id === id)) : [])]).filter((x): x is string => typeof x === 'string'))];
    for (const h of c.habilidades.filter((x) => quer(tabela, x.id))) {
      const lista = (h.efeitos ?? []) as Lista;
      if (h.se) {
        // só existe com uma escolha feita (Linhagem Abençoada)
        const com = { escolhasPoder: { [h.se[0]]: [h.se[1]] }, magiasIds: ['curar-ferimentos', 'bencao'].filter((id) => cat.magias[id]) };
        ENTRADAS.push({ tabela, id: h.id, listas: [{ lista, donos: () => [...dono(todos(lista))(), ...dono([])()].reverse().map((p) => ({ ...p, ...com })) }] });
        continue;
      }
      // e antes do 20º: o que a habilidade do último nível substitui (Dono da Rua, Realeza)
      ENTRADAS.push({ tabela, id: h.id, listas: [{ lista, donos: () => comArmaNatural(lista, [...dono([])(), ...dono(todos(lista).filter((x) => x !== h.id))(), ...dono([])().map((p) => ({ ...p, nivelManual: 10 }))]) }] });
    }
    // a variante usa os poderes da base, que são conferidos na base (o Vassalo nem tem vaga para eles)
    const daBase = new Set((c.variante_de ? cat.classes[c.variante_de]?.poderes ?? [] : []).map((q) => `${q.id}|${JSON.stringify(q.efeitos)}`));
    for (const p of c.poderes.filter((x) => quer(tabela, x.id) && !daBase.has(`${x.id}|${JSON.stringify(x.efeitos)}`))) {
      // o que só vale com outro poder ligado leva o outro junto
      const outros = todos((p.efeitos ?? []) as Lista).filter((x) => x !== p.id);
      const precisa = (p.prerequisitos ?? []).filter((q) => q.tipo === 'poder').map((q) => (q as { poder: string }).poder).filter((x) => c.poderes.some((q) => q.id === x));
      // com e sem os outros: `sem_poder` só vale sem eles
      ENTRADAS.push({ tabela, id: p.id, listas: [{ lista: (p.efeitos ?? []) as Lista, donos: () => [...dono([...new Set([p.id, ...precisa])])(), ...dono([...new Set([p.id, ...outros, ...precisa])])()] }] });
    }
  }
  // itens, armas, armaduras e melhorias (F2a)
  const vestir = (p: Partial<Ficha>): Partial<Ficha> => {
    const f: Ficha = { ...BASE(), ...p };
    for (const x of pecasDaFicha(f, cat)) for (const m of x.modos) if (!equipar(f, cat, x.chave, m)) break;
    return { armas: f.armas, armadura: f.armadura, escudo: f.escudo, itens: f.itens };
  };
  for (const x of Object.values(cat.itens).filter((i) => quer('Itens', i.id))) {
    // quem tem (vestido ou na mão, devoto, arcanista) e quem não tem (a penalidade de `sem_item`)
    const donos: Dono = () => [{}, { classeId: 'clerigo', divindadeId: 'lena' }, { classeId: 'arcanista' }].flatMap((p) => [
      { ...p, ...vestir({ itens: [linha(x.id)], armas: [], armadura: null, escudo: null }) },
      { ...p, itens: [linha(x.id)] },
      { ...p, itens: [] },
    ]);
    ENTRADAS.push({ tabela: 'Itens', id: x.id, listas: [{ lista: (x.efeitos ?? []) as Lista, donos }] });
  }
  for (const x of Object.values(cat.armas).filter((i) => quer('Armas', i.id)))
    ENTRADAS.push({ tabela: 'Armas', id: x.id, listas: [{ lista: (x.efeitos ?? []) as Lista, donos: () => [{ armas: [{ id: x.id, mods: [], empunhada: 1 }] }, { armas: [{ id: x.id, mods: [], empunhada: 2 }] }] }] });
  for (const x of Object.values(cat.armaduras).filter((i) => quer('Armaduras', i.id)))
    ENTRADAS.push({ tabela: 'Armaduras', id: x.id, listas: [{ lista: (x.efeitos ?? []) as Lista, donos: () => [x.tipo === 'escudo' ? { escudo: { id: x.id, mods: [] } } : { armadura: { id: x.id, mods: [] } }] }] });
  /** a melhoria que o livro exige antes */
  const ANTES: Record<string, string> = { atroz: 'cruel', pungente: 'certeira', 'sob-medida': 'ajustada', 'harmonizada-arma': 'cruel' };
  for (const x of Object.values(cat.melhorias).filter((i) => quer('Melhorias', i.id))) {
    const mods = [...(ANTES[x.id] ? [ANTES[x.id]] : []), x.id];
    const donos: Dono = () => [
      { armas: Object.keys(cat.armas).map((id) => ({ id, mods })) },
      ...['espada-longa', 'adaga', 'arco-longo'].map((id) => ({ armas: [{ id, mods, empunhada: 1 as const }] })),
      ...Object.values(cat.armaduras).filter((a) => a.tipo !== 'escudo').map((a) => ({ armadura: { id: a.id, mods } })),
      { escudo: { id: 'escudo-pesado', mods } },
      ...Object.values(cat.itens).map((i) => vestir({ itens: [{ id: i.id, quantidade: 1, mods, ...(i.categoria === 'esoterico' ? { magia: 'bola-de-fogo' } : {}) }], armas: [], armadura: null, escudo: null })),
    ];
    ENTRADAS.push({ tabela: 'Melhorias', id: x.id, listas: [{ lista: (x.efeitos ?? []) as Lista, donos }] });
  }

  // itens mágicos (F2e): encantos na arma, armadura ou escudo; item específico no lugar dele; acessório em uso
  for (const x of Object.values(cat.itensMagicos).filter((i) => quer('Itens mágicos', i.id))) {
    /** quem o item pede: paladino, anão, devoto de Khalmyr treinado em Nobreza, arcanista, clérigo, lutador, torcida */
    const quem: Partial<Ficha>[] = [
      {}, { classeId: 'paladino', divindadeId: 'khalmyr', periciasExtras: ['nobreza', 'atuacao'] }, { racaId: 'anao' }, { classeId: 'arcanista' }, { classeId: 'clerigo', divindadeId: 'lena' }, { classeId: 'lutador' },
      { poderesGerais: ['torcida'], nivelManual: 6 }, { classeId: 'ladino' },
      // Lança animalesca: só na Forma Selvagem
      ...((x.efeitos ?? []).some((e) => e.armas === 'forma') ? [{ classeId: 'druida', divindadeId: 'allihanna', poderesClasse: [{ id: 'forma-selvagem', classe: 'druida' }] }] : []),
    ];
    const mods = [...(x.requer_encanto ? [x.requer_encanto] : []), x.id];
    const donos: Dono = () => quem.flatMap((p): Partial<Ficha>[] => {
      if (x.categoria === 'encanto_arma') return [{ ...p, armas: Object.keys(cat.armas).map((id) => ({ id, mods })) }, ...['espada-longa', 'arco-longo'].map((id) => ({ ...p, armas: [{ id, mods, empunhada: 1 as const }] }))];
      if (x.categoria === 'encanto_armadura') return [...(x.so_escudo ? [] : Object.values(cat.armaduras).filter((a) => a.tipo !== 'escudo').map((a) => ({ ...p, armadura: { id: a.id, mods }, armas: [] }))), { ...p, escudo: { id: 'escudo-pesado', mods }, armas: [{ id: 'espada-longa', mods: [], empunhada: 1 as const }] }];
      // encantos de esotérico e de acessório e maldições: marcados no item da mochila (a maldição, também no equipamento)
      const alvos = x.aplica_a ?? [];
      const nosItens = Object.values(cat.itens).filter((i) => encantosParaItem(cat, i).includes(x)).slice(0, 12)
        .map((i) => ({ ...p, ...vestir({ itens: [{ id: i.id, quantidade: 1, mods, ...(i.categoria === 'esoterico' ? { magia: 'bola-de-fogo' } : {}) }], armas: [], armadura: null, escudo: null }) }));
      if (x.categoria === 'encanto_esoterico' || x.categoria === 'encanto_acessorio') return nosItens;
      if (x.categoria === 'maldicao') {
        const serve = (a: string) => !alvos.length || alvos.includes(a);
        return [
          ...(serve('arma') ? ['espada-longa', 'arco-longo'].map((id) => ({ ...p, armas: [{ id, mods, empunhada: 1 as const }] })) : []),
          ...(serve('armadura') ? [{ ...p, armadura: { id: 'armadura-de-couro', mods }, armas: [] }] : []),
          ...(serve('escudo') ? [{ ...p, escudo: { id: 'escudo-pesado', mods }, armas: [] }] : []),
          ...nosItens,
        ];
      }
      if (x.base && !vaiNaMochila(cat, x)) {
        const base = cat.armaduras[x.base];
        const peca = { id: x.base, mods: [x.id] };
        if (!base) return [{ ...p, armas: [{ ...peca, empunhada: 1 }] }, { ...p, armas: [{ ...peca, empunhada: 2 }] }];
        return base.tipo === 'escudo' ? [{ ...p, escudo: peca, armas: [{ id: 'espada-longa', mods: [], empunhada: 1 }] }] : [{ ...p, armadura: peca, armas: [{ id: 'espada-longa', mods: [], empunhada: 1 }, { id: 'arco-longo', mods: [] }] }];
      }
      const itens = [{ id: x.id, quantidade: 1, magico: true }];
      // o esotérico específico também muda o lançamento
      if (x.categoria === 'esoterico_especifico') return [{ ...p, classeId: p.classeId ?? 'arcanista', ...vestir({ itens: structuredClone(itens), armas: [], armadura: null, escudo: null }) }];
      return [{ ...p, ...vestir({ itens: structuredClone(itens), armas: [], armadura: null, escudo: null }) }, { ...p, ...vestir({ itens: structuredClone(itens), armas: [{ id: 'arco-longo', mods: [] }], armadura: { id: 'armadura-de-couro', mods: [] }, escudo: null }) }];
    });
    ENTRADAS.push({ tabela: 'Itens mágicos', id: x.id, listas: [{ lista: (x.efeitos ?? []) as Lista, donos }] });
  }

  // condições: a ficha com a condição marcada (a tabela de conferência não as tem)
  for (const x of Object.values(cat.condicoes).filter((c) => quer('Condições', c.id)))
    ENTRADAS.push({ tabela: 'Condições', id: x.id, listas: [{ lista: (x.efeitos ?? []) as Lista, donos: () => [{ condicoes: [x.id] }, { condicoes: [x.id], armas: [{ id: 'espada-longa', mods: [], empunhada: 1 }, { id: 'arco-longo', mods: [] }], armadura: { id: 'armadura-de-couro', mods: [] } }] }] });

  /** efeitos que valem fora do cálculo da ficha: onde estão e que teste os cobre */
  const FORA_DA_CONTA: Record<string, string> = {
    'costas-largas:vestidos': 'emUso.regrasDeVestir lê o id do poder (limite de vestidos, coberto em itensConta.test.ts)',
    'organizadinhos:vestidos': 'emUso.regrasDeVestir (racas.test.ts)',
    'kallyadranoch:oferenda': 'restricoesDeus.oferendaKally, lembrada ao subir de nível (teste-f2b-e2e.mjs)',
    // condições: condicoesConta.ts aplica estas pelo id, não por estes efeitos
    'caido:defesa': 'condicoesConta (Defesa de Caído no combate)',
    'caido:ataque': 'condicoesConta (ataque corpo a corpo de Caído)',
    'caido:deslocamento': 'condicoesConta.deslocamento',
    'imovel:deslocamento': 'condicoesConta.deslocamento',
    'sobrecarregado:deslocamento': 'condicoesConta.deslocamento',
    'em-chamas:dano': 'aplicado pela mesa a pedido do mestre, no início do turno (mesa/emChamas.ts)',
  };
  /** efeito de raça anterior à F2b que só repete o campo da própria raça (deslocamento, tamanho): o campo já conta */
  const repeteARaca = (id: string, e: Efeito) => {
    const r = cat.racas[id.split("/")[0]];
    return !!r && !e.regra && ((e.tipo === 'deslocamento' && r.deslocamento_m === e.valor_m) || (e.tipo === 'tamanho' && r.tamanho === e.tamanho));
  };
  return { ENTRADAS, vive, preparar, BASE, TEXTO, FORA_DA_CONTA, repeteARaca };
}
