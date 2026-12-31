// Conteúdo escolhível na ficha: o Livro Básico (data/livro-basico/) mais os livros ligados (lib/livros/).
// Filtro opcional do Básico: preencha uma lista de ids em FILTRO para restringir (ex.: racas: ['humano','anao']).
// Os arquivos grandes (magias e os outros livros) são carregados sob demanda: carregarMagias() e ativarLivros().
import racasJson from '../../../data/livro-basico/racas.json';
import origensJson from '../../../data/livro-basico/origens.json';
import deusesJson from '../../../data/livro-basico/deuses.json';
import armasJson from '../../../data/livro-basico/armas.json';
import armadurasJson from '../../../data/livro-basico/armaduras.json';
import itensJson from '../../../data/livro-basico/itens.json';
import poderesJson from '../../../data/livro-basico/poderes.json';
import periciasJson from '../../../data/livro-basico/pericias.json';
import regrasJson from '../../../data/livro-basico/regras.json';
import condicoesJson from '../../../data/livro-basico/condicoes.json';
import melhoriasJson from '../../../data/livro-basico/melhorias.json';
import itensMagicosJson from '../../../data/livro-basico/itens-magicos.json';
import { carregarPacote, instaladosNaOrdem } from './livros/instalados';
import { juntar, NOMES_CATEGORIA, registrosVazios, type Categoria, type Conflito, type Pacote, type Registros } from './livros/juntar';
import { limparFantasmas } from './livros/origem';
import { limparHomebrewDoCatalogo } from './homebrew/catalogo';
import { subirVersaoCatalogo, versaoCatalogo } from './livros/versao.svelte';
import type { Catalogo, Classe } from './regras/tipos';

/** Filtro opcional por categoria. undefined = tudo. */
export const FILTRO: Partial<Record<'racas' | 'classes' | 'origens' | 'deuses' | 'armas' | 'armaduras' | 'itens' | 'poderes', string[]>> = {};

interface ComId {
  id: string;
}

function indexar<T extends ComId>(json: unknown, ids?: string[]): Record<string, T> {
  const todas = (json as { entradas: T[] }).entradas;
  const saida: Record<string, T> = {};
  for (const e of todas) if (!ids || ids.includes(e.id)) saida[e.id] = e;
  if (ids) for (const id of ids) if (!saida[id]) throw new Error(`conteudo.ts: id "${id}" não existe`);
  return saida;
}

const modulosClasses = import.meta.glob('../../../data/livro-basico/classes/*.json', { eager: true, import: 'default' });
const classes: Record<string, Classe> = {};
for (const m of Object.values(modulosClasses)) {
  const c = (m as { entradas: Classe[] }).entradas[0];
  if (!FILTRO.classes || FILTRO.classes.includes(c.id)) classes[c.id] = c;
}

/** O Livro Básico. */
const basico = {
  ...registrosVazios(),
  racas: indexar(racasJson, FILTRO.racas),
  origens: indexar(origensJson, FILTRO.origens),
  classes,
  deuses: indexar(deusesJson, FILTRO.deuses),
  armas: indexar(armasJson, FILTRO.armas),
  armaduras: indexar(armadurasJson, FILTRO.armaduras),
  itens: indexar(itensJson, FILTRO.itens),
  poderes: indexar(poderesJson, FILTRO.poderes),
  condicoes: indexar(condicoesJson),
  melhorias: indexar(melhoriasJson),
  itensMagicos: indexar(itensMagicosJson),
} as unknown as Registros;

let pacotes: Pacote[] = [];
let conflitos: Conflito[] = [];
/** o que o catálogo mostra: o próprio Básico, ou uma cópia dele com os livros */
let atual: Registros = basico;

function remontar() {
  // os "faltando" postos no Básico saem antes: o livro que voltou não pode bater com eles
  limparFantasmas(basico);
  // o homebrew é da ficha aberta: ela o põe de volta (aplicarHomebrewFicha)
  limparHomebrewDoCatalogo(basico as unknown as Catalogo);
  if (!pacotes.length) {
    atual = basico;
    conflitos = [];
  } else {
    const r = juntar(basico, pacotes);
    atual = r.registros;
    conflitos = r.conflitos;
  }
}

const doCatalogo = <C extends Categoria>(c: C) => ({
  get: () => {
    versaoCatalogo();
    return atual[c] as any;
  },
  set: (v: any) => {
    atual[c] = v;
  },
  enumerable: true,
  configurable: true,
});

export const catalogo = Object.defineProperties(
  { pericias: (periciasJson as any).entradas, xpPorNivel: (regrasJson as any).tabelas.xp_por_nivel.dados } as Catalogo,
  Object.fromEntries(NOMES_CATEGORIA.filter((c) => c !== 'ameacas').map((c) => [c, doCatalogo(c)])),
);

/** ids dos livros ligados agora, sem o Básico */
export const livrosAtivos = (): string[] => {
  versaoCatalogo();
  return pacotes.map((p) => p.info.id);
};
/** ids repetidos e trocas em conflito entre os livros ligados (ver livros/juntar.ts) */
export const conflitosDosLivros = (): Conflito[] => {
  versaoCatalogo();
  return conflitos;
};
/** as entradas dos livros ligados numa categoria que não fica no catálogo (ameaças) */
export const doCatalogoCompleto = (c: Categoria) => {
  versaoCatalogo();
  return atual[c];
};

let pedido = '';
let promessaLivros: Promise<void> = Promise.resolve();

/**
 * Deixa ligados exatamente os livros pedidos (os não instalados são ignorados). Sem nada a mudar, não faz nada.
 * Pedidos seguidos: vale o último.
 */
export function ativarLivros(ids: readonly string[]): Promise<void> {
  const alvo = instaladosNaOrdem(ids);
  const chave = alvo.join(',');
  if (chave === pedido) return promessaLivros;
  pedido = chave;
  const aplicar = (lidos: Pacote[]) => {
    if (pedido !== chave) return;
    pacotes = lidos;
    remontar();
    subirVersaoCatalogo();
  };
  if (!alvo.length) {
    aplicar([]);
    return (promessaLivros = Promise.resolve());
  }
  promessaLivros = Promise.all(alvo.map(carregarPacote)).then(aplicar, (e) => {
    if (pedido === chave) pedido = '?';
    throw e;
  });
  return promessaLivros;
}

/** true = os livros pedidos já estão no catálogo (não precisa esperar para mostrar a tela) */
export const livrosProntos = (ids: readonly string[]): boolean => livrosAtivos().join(',') === instaladosNaOrdem(ids).join(',');

let promessaMagias: Promise<void> | null = null;
/** Carrega magias.json (327 kB) sob demanda e preenche catalogo.magias. */
export function carregarMagias(): Promise<void> {
  promessaMagias ??= import('../../../data/livro-basico/magias.json').then((m) => {
    const todas = (m.default as { entradas: ComId[] }).entradas;
    const saida: Record<string, any> = {};
    for (const e of todas) saida[e.id] = e;
    basico.magias = saida;
    remontar();
  });
  return promessaMagias;
}

/** Os itens mágicos vêm junto (a ficha e a mesa contam os encantos): fica para quem já esperava por eles. */
export const carregarItensMagicos = (): Promise<void> => Promise.resolve();

export async function carregarTudo(): Promise<Catalogo> {
  await carregarMagias();
  return catalogo;
}
