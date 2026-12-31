// Tudo o que um mundo tem, visto do mesmo jeito: as pastas prontas da Biblioteca, a janela "Buscar da biblioteca" e os
// cartões do mural que mostram um mapa, um texto, uma língua...
import { capitulosVivos, documentoSecreto, semMestreNoTexto } from './livro';
import { tipoPorId, tiposDoMundo } from './modelo';
import type { Oficina } from './oficina.svelte';
import { textoPlano } from './texto';
import type { CoisaNoQuadro } from '../diario/modelo';
import type { CoisaLigada } from './modelo';

export type TipoCoisa = 'entrada' | 'mural' | CoisaNoQuadro['tipo'];
export interface Coisa {
  tipo: TipoCoisa;
  id: string;
  nome: string;
  /** o que é, em uma ou duas palavras ("Mapa", "Personagem", "3 capítulos") */
  sub: string;
  /** só nas entradas: o tipo dela */
  entrada?: string;
}
/** o que sai da janela "Buscar da biblioteca" */
export type Achado = Coisa | { tipo: 'imagem'; caminho: string };

/** As pastas que todo mundo já tem, na ordem em que aparecem. */
export const PASTAS_PRONTAS: readonly { tipo: Exclude<TipoCoisa, 'entrada'>; nome: string; um: string }[] = [
  { tipo: 'mapa', nome: 'Mapas', um: 'Mapa' },
  { tipo: 'mural', nome: 'Murais', um: 'Mural' },
  { tipo: 'fluxo', nome: 'Fluxogramas', um: 'Fluxograma' },
  { tipo: 'texto', nome: 'Textos', um: 'Livro' },
  { tipo: 'documento', nome: 'Documentos', um: 'Documento' },
  { tipo: 'lingua', nome: 'Línguas', um: 'Língua' },
  { tipo: 'visao', nome: 'Grafo, tempo e árvore', um: 'Visão do mundo' },
];
export const VISOES = [['grafo', 'Grafo'], ['cartoes', 'Linha do tempo'], ['calendario', 'Calendário'], ['genealogia', 'Árvore']] as const;

const conta = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export function coisasDe(o: Oficina, tipo: TipoCoisa): Coisa[] {
  switch (tipo) {
    case 'entrada':
      return o.vivas.map((e) => ({ tipo, id: e.id, nome: e.nome, sub: tipoPorId(o.meta, e.tipo).nome, entrada: e.tipo }));
    case 'mapa':
      return o.mapas.map((m) => ({ tipo, id: m.id, nome: m.nome, sub: m.imagem ? 'Mapa de uma imagem' : 'Mapa desenhado' }));
    case 'mural':
    case 'fluxo':
      return o.murais.filter((m) => !!m.fluxo === (tipo === 'fluxo')).map((m) => ({ tipo, id: m.id, nome: m.titulo, sub: conta(m.nos.length, 'cartão', 'cartões') }));
    case 'texto':
      return o.livros.filter((l) => !l.folha).map((l) => ({ tipo, id: l.id, nome: l.titulo, sub: conta(capitulosVivos(l).length, 'capítulo', 'capítulos') }));
    case 'documento':
      return o.livros.filter((l) => l.folha).map((l) => ({ tipo, id: l.id, nome: l.titulo, sub: 'Documento' }));
    case 'lingua':
      return o.linguas.map((l) => ({ tipo, id: l.id, nome: l.nome, sub: conta(l.palavras.length, 'palavra', 'palavras') }));
    case 'visao':
      return VISOES.map(([id, nome]) => ({ tipo, id, nome, sub: 'Visão do mundo' }));
  }
}
export function acharCoisa(o: Oficina, tipo: TipoCoisa, id: string): Coisa | null {
  return coisasDe(o, tipo).find((c) => c.id === id) ?? null;
}
/** Como um texto guarda a menção: a entrada é só o id; o resto leva o tipo na frente ("mapa:<id>"). */
export const chaveDaCoisa = (c: Pick<Coisa, 'tipo' | 'id'>) => (c.tipo === 'entrada' ? c.id : `${c.tipo}:${c.id}`);
export function daChave(k: string): Pick<Coisa, 'tipo' | 'id'> {
  const i = k.indexOf(':');
  return i < 0 ? { tipo: 'entrada', id: k } : { tipo: k.slice(0, i) as TipoCoisa, id: k.slice(i + 1) };
}
/** O nome dela agora; nada se foi para a lixeira ou não existe. Direto, sem montar a lista (o mapa pergunta a cada quadro). */
export function nomeDaCoisa(o: Oficina, c: Pick<Coisa, 'tipo' | 'id'>): string | null {
  const vivo = <T extends { apagadoEm?: string; apagadaEm?: string }>(x: T | undefined) => (x && !x.apagadoEm && !x.apagadaEm ? x : undefined);
  switch (c.tipo) {
    case 'entrada': return vivo(o.entradas.get(c.id))?.nome ?? null;
    case 'mapa': return vivo(o.estado.mapas.get(c.id))?.nome ?? null;
    case 'mural':
    case 'fluxo': return vivo(o.estado.murais.get(c.id))?.titulo ?? null;
    case 'texto':
    case 'documento': return vivo(o.estado.livros.get(c.id))?.titulo ?? null;
    case 'lingua': return vivo(o.estado.linguas.get(c.id))?.nome ?? null;
    case 'visao': return VISOES.find((v) => v[0] === c.id)?.[1] ?? null;
  }
}
/** O que fica junto de uma entrada, com mais estas (sem repetir; gente e imagens não entram aqui). */
export function juntarCoisas(ja: readonly CoisaLigada[] | undefined, l: readonly (Achado | Pick<Coisa, 'tipo' | 'id'>)[]): CoisaLigada[] {
  const r = [...(ja ?? [])];
  for (const c of l) if (c.tipo !== 'imagem' && c.tipo !== 'entrada' && !r.some((x) => x.tipo === c.tipo && x.id === c.id)) r.push({ tipo: c.tipo, id: c.id });
  return r;
}
/** O que saiu da janela, do jeito que um texto recebe. */
export const paraTexto = (o: Oficina, l: readonly Achado[]) => ({
  nomes: l.flatMap((c) => (c.tipo === 'imagem' ? [] : [{ nome: c.nome, chave: chaveDaCoisa(c), secreta: ehSecreta(o, c) }])),
  imagens: l.flatMap((c) => (c.tipo === 'imagem' ? [c.caminho] : [])),
});
/** As chaves (`tipo:id`) do que é só do mestre, para não oferecer num texto que os jogadores podem ler. */
export const secretasDe = (o: Oficina): ReadonlySet<string> => new Set((['entrada', 'lingua', 'texto', 'documento'] as const).flatMap((t) => coisasDe(o, t)).filter((c) => ehSecreta(o, c)).map((c) => `${c.tipo}:${c.id}`));
/** "biblioteca/Tokens/Aurora.png" -> "Aurora", para o que nasce de uma imagem */
export const nomeDaImagem = (caminho: string) => caminho.slice(caminho.lastIndexOf('/') + 1).replace(/\.[^.]*$/, '').slice(0, 120);
/** É só do mestre: o que nasce dela também tem de ser. */
export function ehSecreta(o: Oficina, c: Pick<Coisa, 'tipo' | 'id'>): boolean {
  if (c.tipo === 'entrada') return !!o.entradas.get(c.id)?.soMestre;
  if (c.tipo === 'lingua') return !!o.estado.linguas.get(c.id)?.soMestre;
  const l = c.tipo === 'texto' || c.tipo === 'documento' ? o.estado.livros.get(c.id) : undefined;
  return !!l && documentoSecreto(l, o.textos);
}
/** Os tipos de entrada que o mundo usa, para virarem filtros. */
export function tiposEmUso(o: Oficina) {
  const usados = new Set(o.vivas.map((e) => e.tipo));
  return tiposDoMundo(o.meta).filter((t) => usados.has(t.id));
}
/** O começo do que está escrito num livro (só o que é público). */
export function comecoDoLivro(o: Oficina, id: string, max = 260): string {
  const l = o.estado.livros.get(id);
  if (!l) return '';
  let r = '';
  for (const c of capitulosVivos(l)) {
    r += `${textoPlano(semMestreNoTexto(o.textos.get(c.id)?.texto ?? ''))} `;
    if (r.length > max) break;
  }
  return r.trim().slice(0, max);
}
