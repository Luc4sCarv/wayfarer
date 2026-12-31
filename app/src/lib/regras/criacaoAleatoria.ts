import { escolheEscolas, temCaminhoArcanista } from './classes';
// Ficha aleatória: gera um rascunho de nível 1 escolhendo cada passo do assistente dentro das regras.
// O resultado passa por validarTudo (tentativas repetidas se algo escapar). TS puro; RNG injetável.
import {
  analisar,
  armasMarciais,
  armasParaItemOrigem,
  armasSimples,
  armadurasIniciais,
  definirOrigem,
  deusesPermitidos,
  devotoObrigatorio,
  dinheiroRestante,
  efeitoAtributoEscolha,
  escolasDeMagia,
  escolhasDaRaca,
  itensDaOrigem,
  itensDoMercado,
  magiasPermitidas,
  novaRolagem,
  PASSOS_TODOS,
  PONTOS_TOTAIS,
  proficienteMarcial,
  qtdConcedidos,
  rascunhoNovo,
  rolarNd6,
  validarTudo,
  type Rascunho,
  type Rng,
} from './criacao';
import { escolhasRaca } from './calculos';
import { escolhasDePoderDaRaca } from './poderesConta';
import { sortearUmaEscolha } from './escolhasDePoder';
import { custoCompraPontos } from './ficha';
import { semOrigem } from './calculos';
import { beneficiosDaOrigem, beneficiosOrigem, naCategoria, periciasRepetidas } from './origem';
import { ATRIBUTOS, NOME_ATRIBUTO, type AtributoId, type Catalogo, type Ficha, type OpcaoDeRaca } from './tipos';

const PRIMEIROS = ['Aldric', 'Brenna', 'Cael', 'Dara', 'Eron', 'Fyra', 'Garrick', 'Helka', 'Ivo', 'Jessa', 'Kordan', 'Lyra', 'Marek', 'Nilda', 'Orik', 'Perla', 'Quirino', 'Rhea', 'Soren', 'Tilda', 'Ulric', 'Vesna', 'Wulf', 'Yara', 'Zeno'];
const SEGUNDOS = ['do Vale', 'da Ponte', 'Ventoleste', 'Pedralta', 'das Brumas', 'Ferrolongo', 'da Aurora', 'Sombralenta', 'dos Ermos', 'Lâminaclara', 'do Porto', 'Alvorada'];

const ATRIBUTO_POR_NOME: Record<string, AtributoId> = Object.fromEntries(ATRIBUTOS.map((a) => [NOME_ATRIBUTO[a].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''), a]));

/** O que a criação rápida pode fixar; o resto é sorteado. */
export interface Preferencias {
  racaId?: string;
  classeId?: string;
  /** atributo que recebe o melhor valor (ausente = o atributo-chave da classe) */
  chave?: AtributoId;
  /** luta de longe: armas de ataque à distância e Pontaria */
  distancia?: boolean;
}

/** Gera um rascunho válido (aberto no Resumo). `fichaId`: id reservado para a ficha. */
export function rascunhoAleatorio(cat: Catalogo, fichaId: string, rng: Rng = Math.random, classeId?: string, pref: Preferencias = {}): Rascunho {
  let ultimo: Rascunho | null = null;
  const p = { ...pref, classeId: classeId ?? pref.classeId };
  for (let tentativa = 0; tentativa < 30; tentativa++) {
    ultimo = tentar(cat, fichaId, rng, p);
    if (validarTudo(ultimo, cat).ok && !analisar(ultimo, cat).d.carga.sobrecarregado) return ultimo;
  }
  // nenhuma tentativa ficou sem sobrecarga: usa a última válida (o jogador vê o aviso na ficha)
  if (ultimo && validarTudo(ultimo, cat).ok) return ultimo;
  throw new Error('Não foi possível gerar uma ficha aleatória válida.');
}

/** a habilidade de raça que dá um prêmio a quem sorteia tudo (Criação Aleatória do duende) */
export const habilidadeDeSorteio = (raca: Catalogo['racas'][string] | undefined) => raca?.habilidades.find((h) => h.efeitos?.some((e) => e.sorteio))?.id;

/** Preenche as escolhas de poder que a raça pede e ainda estão vazias, sem repetir. */
function preencherEscolhasDaRaca(r: Rascunho, cat: Catalogo, rng: Rng, so: (de: string) => boolean = () => true): void {
  for (let volta = 0; volta < 12; volta++) {
    const an = analisar(r, cat);
    const vaga = escolhasDePoderDaRaca(an.ficha, cat, an.d.poderes.escolhas).find((e) => !e.valor && so(e.de));
    if (!vaga) return;
    const usados = new Set(Object.values(r.escolhasPoder ?? {}).flat());
    const opcoes = (vaga.opcoes ?? []).filter((o) => !(vaga.de === 'poder' && (o.falta?.length || usados.has(o.valor))));
    if (!opcoes.length) return;
    const valores = [...(r.escolhasPoder?.[vaga.chave] ?? [])];
    for (let i = 0; i < vaga.indice; i++) valores[i] ??= '';
    valores[vaga.indice] = opcoes[Math.floor(rng() * opcoes.length)].valor;
    r.escolhasPoder = { ...r.escolhasPoder, [vaga.chave]: valores };
  }
}

/**
 * O botão "Sortear" das raças que têm criação aleatória (duende, p. 12): os dados escolhem natureza (1d3),
 * tamanho (1d4), os dois atributos (2d6, sem repetir) e os três presentes (3d12, sem repetir); o tabu e o que
 * cada presente pede continuam com o jogador. Marca a habilidade, que dá os +2 PM.
 */
export function sortearRaca(r: Rascunho, cat: Catalogo, rng: Rng): void {
  const raca = cat.racas[r.racaId];
  const marca = habilidadeDeSorteio(raca);
  if (!marca) return;
  for (const { k, e } of escolhasDaRaca(raca)) {
    if (e.sem_sorteio) continue;
    const opcoes = e.opcoes as { dado?: number }[];
    let pool = opcoes.map((_, i) => i);
    const faces = Math.max(0, ...opcoes.map((o) => o.dado ?? 0));
    if (faces) {
      const face = 1 + Math.floor(rng() * faces);
      pool = pool.filter((i) => opcoes[i].dado === face);
    }
    const saem: number[] = [];
    while (saem.length < (e.quantidade as number) && pool.length) saem.push(...pool.splice(Math.floor(rng() * pool.length), 1));
    r.racaEscolhas[k] = saem.sort((a, b) => a - b);
  }
  delete r.escolhasPoder;
  preencherEscolhasDaRaca(r, cat, rng, (de) => de === 'poder');
  r.racaEscolhas[marca] = [0];
}

function tentar(cat: Catalogo, fichaId: string, rng: Rng, pref: Preferencias): Rascunho {
  const pick = <T>(l: T[]): T => l[Math.floor(rng() * l.length)];
  const embaralha = <T>(l: T[]): T[] => {
    const c = [...l];
    for (let i = c.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [c[i], c[j]] = [c[j], c[i]];
    }
    return c;
  };
  const sample = <T>(l: T[], n: number): T[] => embaralha(l).slice(0, Math.max(0, n));
  const r = rascunhoNovo(fichaId);
  r.aleatorio = true;
  const todasPericias = cat.pericias.map((p) => p.id);
  const treinadas = () => new Set(analisar(r, cat).d.pericias.filter((p) => p.treinada).map((p) => p.id));

  // 1. raça
  const raca = (pref.racaId && cat.racas[pref.racaId]) || pick(Object.values(cat.racas));
  r.racaId = raca.id;
  const esc = efeitoAtributoEscolha(raca);
  if (esc) r.racaAtributos = sample(ATRIBUTOS.filter((a) => !((esc.excluir as string[] | undefined) ?? []).includes(a)), esc.quantidade as number);
  for (const { k, e } of escolhasDaRaca(raca)) {
    if (e.opcional) continue;
    const opcoes = e.opcoes as OpcaoDeRaca[];
    const impedidas = new Set(escolhasDaRaca(raca).flatMap((x) => (r.racaEscolhas[x.k] ?? []).flatMap((i) => (x.e.opcoes as OpcaoDeRaca[])[i]?.impede?.[k] ?? [])));
    r.racaEscolhas[k] = sample(opcoes.map((_, i) => i).filter((i) => !impedidas.has(i)), e.quantidade as number);
  }
  // Kallyanach, Moreau: os atributos à escolha só aparecem com a opção já sorteada
  const daOpcao = esc ? undefined : efeitoAtributoEscolha(raca, r.racaEscolhas);
  if (daOpcao) r.racaAtributos = sample(ATRIBUTOS.filter((a) => !((daOpcao.excluir as string[] | undefined) ?? []).includes(a)), daOpcao.quantidade as number);
  preencherEscolhasDaRaca(r, cat, rng);
  if (raca.habilidades.some((h) => h.id === 'versatil')) r.versatilTroca = rng() < 0.25;
  r.racaPericias = sample(todasPericias, contagemRaca(analisar(r, cat).ficha, cat).pericias);

  // 2. classe
  const classe = (pref.classeId && cat.classes[pref.classeId]) || pick(Object.values(cat.classes).filter((c) => !c.faltando));
  r.classeId = classe.id;
  if (temCaminhoArcanista(classe)) r.caminhoArcanista = pick(['mago', 'bruxo', 'feiticeiro'] as const);

  // 3. atributos
  const chave = pref.chave ?? ATRIBUTO_POR_NOME[classe.atributo_chave.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')];
  if (rng() < 0.5) {
    r.metodo = 'rolagem';
    const rol = novaRolagem(rng);
    const valor = (i: number) => rol.dados[i].reduce((s, x) => s + x, 0) - Math.min(...rol.dados[i]);
    const indices = embaralha([0, 1, 2, 3, 4, 5]);
    const melhor = [...indices].sort((a, b) => valor(b) - valor(a))[0];
    const resto = indices.filter((i) => i !== melhor);
    const ordem = chave ? [chave, ...embaralha(ATRIBUTOS.filter((a) => a !== chave))] : embaralha([...ATRIBUTOS]);
    ordem.forEach((a, i) => (rol.atribuicao[a] = i === 0 ? melhor : resto[i - 1]));
    r.rolagem = rol;
  } else {
    r.metodo = 'pontos';
    for (const a of sample(ATRIBUTOS, Math.floor(rng() * 3))) r.pontos[a] = -1;
    let guarda = 0;
    while (guarda++ < 200) {
      const quem = chave && rng() < 0.45 ? chave : pick(ATRIBUTOS);
      if (r.pontos[quem] >= 4) continue;
      r.pontos[quem]++;
      const novo = custoCompraPontos(r.pontos) ?? 99;
      if (novo > PONTOS_TOTAIS) {
        r.pontos[quem]--;
        // tenta um atributo mais barato; se nenhum cabe, termina
        const cabe = ATRIBUTOS.some((a) => {
          if (r.pontos[a] >= 4) return false;
          r.pontos[a]++;
          const ok = (custoCompraPontos(r.pontos) ?? 99) <= PONTOS_TOTAIS;
          r.pontos[a]--;
          return ok;
        });
        if (!cabe) break;
      }
    }
  }

  // 4. perícias da classe
  const ja = treinadas();
  const ous = classe.pericias.fixas.filter((x): x is { ou: string[] } => typeof x !== 'string');
  for (const o of ous) {
    const preferida = pref.distancia === undefined ? '' : pref.distancia ? 'pontaria' : 'luta';
    const c = o.ou.includes(preferida) ? preferida : pick(o.ou);
    r.classePericiaOu.push(c);
    ja.add(c);
  }
  const livres = classe.pericias.escolha.opcoes.filter((id) => !ja.has(id));
  const escolhidas = sample(livres, classe.pericias.escolha.quantidade);
  r.classePericias = escolhidas.length < classe.pericias.escolha.quantidade ? [...escolhidas, ...sample(classe.pericias.escolha.opcoes.filter((id) => !escolhidas.includes(id)), classe.pericias.escolha.quantidade - escolhidas.length)] : escolhidas;

  // 5. origem
  // golem não tem origem (o sorteio acontece do mesmo jeito para a mesma semente dar o mesmo personagem)
  const sorteada = pick(Object.values(cat.origens));
  const origem = semOrigem(analisar(r, cat).ficha, cat) ? undefined : sorteada;
  definirOrigem(r, origem?.id ?? '', cat);
  const bens = origem ? beneficiosOrigem(origem) : [];
  const sem = (chaves: string[], escolhas: Record<string, string>) => {
    const t: Rascunho = { ...r, origemBeneficios: chaves, origemEscolhas: escolhas };
    return analisar(t, cat).d.pendencias.every((p) => !(p.prereq && p.passo === 'origem'));
  };
  const trein = treinadas();
  const opcoes = embaralha(bens).sort((a, b) => Number(duplica(a, trein)) - Number(duplica(b, trein)));
  const chosen: string[] = [];
  const escolhas: Record<string, string> = {};
  for (const b of opcoes) {
    if (chosen.length === beneficiosDaOrigem(origem)) break;
    const tentativaEsc = { ...escolhas };
    if (b.tipo === 'escolhaPericia') tentativaEsc[b.chave] = pick((b.opcoes ?? todasPericias).filter((p) => !trein.has(p) && !Object.values(tentativaEsc).includes(p)));
    if (b.tipo === 'escolhaPoder') {
      const cands = embaralha(Object.values(cat.poderes).filter((p) => naCategoria(p, b.categoria)));
      const bom = cands.find((p) => sem([...chosen, b.chave], { ...tentativaEsc, [b.chave]: p.id }));
      if (!bom) continue;
      tentativaEsc[b.chave] = bom.id;
    }
    if (!sem([...chosen, b.chave], tentativaEsc)) continue;
    chosen.push(b.chave);
    Object.assign(escolhas, tentativaEsc);
  }
  // origem de benefício fixo: a perícia de classe no lugar da repetida
  for (const t of periciasRepetidas({ ...r, origemEscolhas: escolhas }, origem, cat)) if (t.opcoes.length) escolhas[t.chave] = pick(t.opcoes.filter((id) => !Object.values(escolhas).includes(id)));
  r.origemBeneficios = chosen;
  r.origemEscolhas = escolhas;
  for (const it of itensDaOrigem(origem, cat)) {
    if (it.tipo === 'arma') r.origemArmas[String(it.indice)] = pick(armasParaItemOrigem(it, cat)).id;
    if (it.tipo === 'dinheiro') r.dinheiroOrigem = rolarNd6(it.dados, rng) // as origens do Livro só têm 2d6;
  }

  // 6. perícias extras (Inteligência positiva)
  {
    const int = analisar(r, cat).d.atributos.int.total;
    if (int > 0) r.periciasExtras = sample(todasPericias.filter((p) => !treinadas().has(p)), int);
  }

  // 7. divindade
  {
    const permitidos = deusesPermitidos(r, cat);
    if (permitidos.length && (devotoObrigatorio(classe.id, cat) || rng() < 0.5)) {
      const deus = pick(permitidos);
      r.divindadeId = deus.id;
      r.poderesConcedidos = sample(deus.poderes_concedidos, qtdConcedidos(classe.id, deus, cat));
    }
  }

  // 8. equipamento
  const doEstilo = <T extends { alcance_tipo?: string }>(l: T[]): T[] => {
    if (pref.distancia === undefined) return l;
    const so = l.filter((a) => (a.alcance_tipo === 'distancia') === pref.distancia);
    return so.length ? so : l;
  };
  r.armaSimples = pick(doEstilo(armasSimples(cat))).id;
  if (proficienteMarcial(r, cat)) r.armaMarcial = pick(doEstilo(armasMarciais(cat))).id;
  const disp = armadurasIniciais(r, cat);
  if (disp.length) r.armadura = pick(disp);
  r.dinheiroInicial = rolarNd6(4, rng);
  if (rng() < 0.7) {
    const mercado = itensDoMercado(cat);
    for (let i = 0; i < 6; i++) {
      const it = pick(mercado);
      const preco = it.preco_ts as number;
      if (preco > dinheiroRestante(r, cat)) continue;
      r.compras.itens[it.id] = (r.compras.itens[it.id] ?? 0) + 1;
      const c = analisar(r, cat).d.carga;
      if (c.sobrecarregado) {
        r.compras.itens[it.id]--;
        if (!r.compras.itens[it.id]) delete r.compras.itens[it.id];
      }
    }
  }

  // armas/armadura/itens da origem já pesam: se passou do limite, esvazia as compras (o mercado é o que sobra)
  if (analisar(r, cat).d.carga.sobrecarregado) r.compras.itens = {};

  // 9. magias
  if (classe.magias) {
    if (escolheEscolas(classe)) r.escolasMagia = sample(escolasDeMagia(cat), 3);
    const conhecidas = analisar(r, cat).d.magiasInfo.conhecidas ?? 0;
    const todas = magiasPermitidas(classe.id, r.escolasMagia, cat, 1, analisar(r, cat).ficha);
    // Necromante: pelo menos metade da escola dele
    const escola = classe.magias.metade_da_escola;
    const dela = escola ? sample(todas.filter((m) => m.escola.toLowerCase() === escola).map((m) => m.id), Math.ceil(conhecidas / 2)) : [];
    r.magiasIds = [...dela, ...sample(todas.map((m) => m.id).filter((id) => !dela.includes(id)), conhecidas - dela.length)];
  }

  // 10. poderes gerais da raça (Golem, Osteon, troca do Versátil): só poderes cujo pré-requisito é cumprido
  {
    const q = contagemRaca(analisar(r, cat).ficha, cat);
    if (q.poderes > 0) {
      const base = analisar(r, cat).d;
      const cands = Object.values(cat.poderes).filter((p) => p.categoria !== 'concedido' && p.categoria !== 'tormenta' && base.faltaPrereq(p.id).length === 0);
      r.racaPoderes = sample(cands, q.poderes).map((p) => p.id);
    }
  }

  // 11. detalhes
  r.nome = `${pick(PRIMEIROS)} ${pick(SEGUNDOS)}`;

  // 12. o que os poderes e habilidades pedem para escolher (linhagem, magia da origem, perícias do especialista)
  for (let i = 0; i < 40; i++) {
    const a = analisar(r, cat);
    if (!sortearUmaEscolha(r, a.d.poderes.escolhas, a.ficha, a.d, cat, rng)) break;
  }
  r.passo = 'resumo';
  r.alcancado = PASSOS_TODOS.length - 1;
  return r;
}

function duplica(b: { tipo: string; id?: string }, trein: Set<string>) {
  return b.tipo === 'pericia' && !!b.id && trein.has(b.id);
}

function contagemRaca(f: Ficha, cat: Catalogo) {
  return escolhasRaca(f, cat);
}
