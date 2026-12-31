// O que um poder ou habilidade pede para escolher (linhagem do feiticeiro, magia do Truque Mágico, arma do Foco em
// Arma): a lista de opções, onde a resposta fica guardada e o que ainda falta. Usado na criação, no Subir de nível,
// na ficha e no "Criar rápido". TypeScript puro.
import { semAcento } from './formato';
import { escolhidos, type Escolha } from './poderesConta';
import { ATRIBUTOS, NOME_ATRIBUTO, type Catalogo, type Derivados, type DoLivro, type Ficha, type Passo } from './tipos';

export interface OpcaoDeEscolha {
  id: string;
  nome: string;
  fonte?: DoLivro['fonte'];
  /** com o livro à risca, aparece mas não se marca */
  travada?: boolean;
}

const NOME_PROF_ESCOLHA: Record<string, string> = {
  armas_marciais: 'Armas marciais', armas_marciais_distancia: 'Armas marciais à distância', armas_de_fogo: 'Armas de fogo', armaduras_pesadas: 'Armaduras pesadas', escudos: 'Escudos', armas_exoticas: 'Armas exóticas',
};
/** raças humanoides da Memória Póstuma (as do Livro Básico, sem escolha dentro) */
const RACAS_DA_MEMORIA = ['anao', 'dahllan', 'elfo', 'goblin', 'hynne', 'kliren', 'minotauro', 'qareen', 'sereia-tritao'];
const porNome = (a: { nome: string }, b: { nome: string }) => a.nome.localeCompare(b.nome, 'pt-BR');
const DE_MAGIA = new Set(['magia1', 'magia_nova', 'magia_circulo', 'magia', 'escola']);

const causaDano = (m: { descricao: string; combate?: { dano?: unknown[] } }) => !!m.combate?.dano?.length || /\d+d\d+[^.]{0,40} de dano|dano de (ácido|corte|eletricidade|essência|fogo|frio|impacto|luz|perfuração|psíquico|trevas)|pontos de dano/i.test(m.descricao);

/** A lista só existe com as magias carregadas. */
export const pedeMagias = (e: Pick<Escolha, 'de'>) => DE_MAGIA.has(e.de);

export function opcoesDaEscolha(e: Escolha, ficha: Ficha, d: Pick<Derivados, 'magias' | 'magiasInfo' | 'proficiencias' | 'pericias'>, cat: Catalogo): OpcaoDeEscolha[] {
  // o que falta por livro desligado só fica na escolha que já o tem
  const vale = (x: { id: string; faltando?: unknown }) => !x.faltando || x.id === e.valor;
  const simples = (x: { id: string; nome: string; fonte?: DoLivro['fonte'] }): OpcaoDeEscolha => ({ id: x.id, nome: x.nome, ...(x.fonte ? { fonte: x.fonte } : {}) });
  const livro = ficha.livroARisca !== false;
  const daEscola = (m: { escola: string; tradicao: string; descricao: string; combate?: { dano?: unknown[] } }) =>
    (!e.escolas || e.escolas.some((x) => semAcento(x) === semAcento(m.escola))) && (!e.tradicao || m.tradicao === e.tradicao || m.tradicao === 'universal') && (!e.comDano || causaDano(m));
  const magias = (circulo: (n: number) => boolean) => Object.values(cat.magias).filter((m) => vale(m) && circulo(m.circulo) && daEscola(m) && (!e.entre || e.entre.includes(m.id))).sort(porNome).map(simples);
  const armas = () => Object.values(cat.armas).filter((a) => vale(a) && (!e.entre || e.entre.includes(a.id)) && (!e.proficiencia || a.proficiencia === e.proficiencia)).sort(porNome);
  const lista = ((): OpcaoDeEscolha[] => {
    switch (e.de) {
      case 'pericia':
        return cat.pericias.filter((p) => (!e.entre || e.entre.includes(p.id)) && !e.exceto?.includes(p.id)).map(simples);
      case 'atributo':
        return ATRIBUTOS.filter((a) => (!e.entre || e.entre.includes(a)) && !e.exceto?.includes(a)).map((a) => ({ id: a, nome: NOME_ATRIBUTO[a] }));
      case 'poder':
      case 'opcao':
        return (e.opcoes ?? []).map((o) => ({
          id: o.valor, nome: o.rotulo + (o.falta?.length ? ` (falta: ${o.falta.join('; ')})` : ''), ...(o.fonte ? { fonte: o.fonte } : {}),
          ...(livro && o.falta?.length && o.valor !== e.valor ? { travada: true } : {}),
        }));
      case 'escola':
        return [...new Set(Object.values(cat.magias).filter(vale).map((m) => m.escola))].sort((a, b) => a.localeCompare(b, 'pt-BR')).map((x) => ({ id: x, nome: x }));
      case 'poder_tormenta':
        return Object.values(cat.poderes).filter((p) => vale(p) && p.categoria === 'tormenta').sort(porNome).map(simples);
      case 'arma':
        return armas().map(simples);
      case 'arma_mao':
        return armas().filter((a) => a.alcance_tipo !== 'distancia').map(simples);
      case 'magia1':
        return magias((n) => n === 1);
      case 'magia_circulo':
        return magias((n) => (e.circuloAte ? n <= e.circulo! : n === e.circulo));
      // deus maior (Linhagem Abençoada)
      case 'deus':
        return Object.values(cat.deuses).filter((x) => vale(x) && !x.status_divino && !x.somente_classes).sort(porNome).map(simples);
      // magia a aprender de qualquer círculo que já se lança (Aspectos, Segredos da Natureza)
      case 'magia_nova':
        return magias((n) => n <= d.magiasInfo.circuloMax);
      case 'magia':
        return d.magias.filter((m) => (!e.circulo || m.circulo === e.circulo) && (!e.exceto?.includes(m.escola) || m.id === e.valor)).map((m) => ({ id: m.id, nome: m.nome }));
      case 'proficiencia':
        // armas exóticas só para quem já usa as marciais
        return Object.entries(NOME_PROF_ESCOLHA)
          .filter(([id]) => (e.entre ? e.entre.includes(id) : id !== 'armas_marciais_distancia') && (id !== 'armas_exoticas' || d.proficiencias.includes('Armas marciais')))
          .map(([id, nome]) => ({ id, nome }));
      case 'habilidade_racial':
        return Object.values(cat.racas)
          .filter((r) => !r.faltando && r.id !== ficha.racaId && RACAS_DA_MEMORIA.includes(r.id))
          .flatMap((r) => r.habilidades.filter((h) => !h.efeitos?.some((x) => x.tipo === 'escolha')).map((h) => ({ id: `${r.id}:${h.id}`, nome: `${r.nome}: ${h.nome}`, ...(r.fonte ? { fonte: r.fonte } : {}) })));
      default:
        return [];
    }
  })();
  // o poder pego de novo é para outra arma, magia ou perícia
  const outras = new Set([...escolhidos(ficha, e.chave).filter((v, i) => v && i !== e.indice), ...(e.treina ? d.pericias.filter((p) => p.treinada).map((p) => p.id) : [])]);
  return lista.map((o) => (livro && outras.has(o.id) && o.id !== e.valor ? { ...o, travada: true } : o));
}

/** Grava a resposta (`''` limpa) em `alvo.escolhasPoder`; sem nada escolhido, o campo sai. */
export function guardarEscolha(alvo: { escolhasPoder?: Record<string, string[]> }, e: Pick<Escolha, 'chave' | 'indice'>, valor: string): void {
  const todas = { ...alvo.escolhasPoder };
  const lista = [...(todas[e.chave] ?? [])];
  for (let i = 0; i <= e.indice; i++) lista[i] ??= '';
  lista[e.indice] = valor;
  if (lista.some(Boolean)) todas[e.chave] = lista;
  else delete todas[e.chave];
  if (Object.keys(todas).length) alvo.escolhasPoder = todas;
  else delete alvo.escolhasPoder;
}

/** As escolhas que um passo da criação mostra. O que vem de poder sem passo próprio (complicação) fica em Detalhes. */
export const escolhasDoPasso = (d: Pick<Derivados, 'poderes'>, passo: Passo): Escolha[] =>
  d.poderes.escolhas.filter((e) => (e.passo === 'poderes' || !e.passo ? 'detalhes' : e.passo) === passo);

/** Escolhas vazias que têm pelo menos uma opção livre (sem opção nenhuma não há o que cobrar). */
export function escolhasEmFalta(escolhas: readonly Escolha[], ficha: Ficha, d: Derivados, cat: Catalogo): Escolha[] {
  // ficha de antes da 0.3.2 guardava a perícia do poder entre as extras: a que sobra da Inteligência responde por ele
  let nasExtras = ficha.periciasExtras.length - Math.max(0, d.atributos.int.total);
  return escolhas.filter((e) => !e.valor && !e.opcional && !(e.treina && nasExtras-- > 0) && opcoesDaEscolha(e, ficha, d, cat).some((o) => !o.travada));
}

export const textoDaFalta = (e: Escolha) => `Falta escolher: ${e.rotulo} (${e.fonte}).`;

/** "Criar rápido" e "Escolher por mim": uma opção sorteada para a primeira escolha vazia; false = não há nenhuma. */
export function sortearUmaEscolha(alvo: { escolhasPoder?: Record<string, string[]> }, escolhas: readonly Escolha[], ficha: Ficha, d: Derivados, cat: Catalogo, rng: () => number): boolean {
  const vaga = escolhasEmFalta(escolhas, ficha, d, cat)[0];
  if (!vaga) return false;
  const todas = opcoesDaEscolha(vaga, ficha, d, cat).filter((o) => !o.travada);
  // sem poder da Tormenta por sorteio: custa Carisma
  const boas = vaga.de === 'poder' ? todas.filter((o) => cat.poderes[o.id]?.categoria !== 'tormenta') : todas;
  const opcoes = boas.length ? boas : todas;
  guardarEscolha(alvo, vaga, opcoes[Math.floor(rng() * opcoes.length)].id);
  return true;
}
