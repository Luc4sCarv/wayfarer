// Conteúdo escolhível na ficha. Padrão = TUDO do Livro Básico (data/livro-basico/).
// Filtro opcional: preencha uma lista de ids em FILTRO para restringir (ex.: racas: ['humano','anao']).
// Arquivos grandes (magias, itens mágicos) são carregados sob demanda: ver carregarMagias()/carregarItensMagicos().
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

export const catalogo: Catalogo = {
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
  magias: {},
  itensMagicos: {},
  pericias: (periciasJson as any).entradas,
  xpPorNivel: (regrasJson as any).tabelas.xp_por_nivel.dados,
};

let promessaMagias: Promise<void> | null = null;
/** Carrega magias.json (327 kB) sob demanda e preenche catalogo.magias. */
export function carregarMagias(): Promise<void> {
  promessaMagias ??= import('../../../data/livro-basico/magias.json').then((m) => {
    const todas = (m.default as { entradas: ComId[] }).entradas;
    const saida: Record<string, any> = {};
    for (const e of todas) saida[e.id] = e;
    catalogo.magias = saida;
  });
  return promessaMagias;
}

let promessaItensMagicos: Promise<void> | null = null;
/** Carrega itens-magicos.json (73 kB) sob demanda e preenche catalogo.itensMagicos. */
export function carregarItensMagicos(): Promise<void> {
  promessaItensMagicos ??= import('../../../data/livro-basico/itens-magicos.json').then((m) => {
    const todas = (m.default as { entradas: ComId[] }).entradas;
    const saida: Record<string, any> = {};
    for (const e of todas) saida[e.id] = e;
    catalogo.itensMagicos = saida;
  });
  return promessaItensMagicos;
}

export async function carregarTudo(): Promise<Catalogo> {
  await Promise.all([carregarMagias(), carregarItensMagicos()]);
  return catalogo;
}
