// Tudo o que um mundo tem, visto do mesmo jeito: as pastas prontas da Biblioteca, a janela "Buscar da biblioteca" e os
// cartões do mural que mostram um mapa, um texto, uma língua...
import { capitulosVivos, documentoSecreto, semMestreNoTexto } from './livro';
import { tipoPorId, tiposDoMundo } from './modelo';
import type { Oficina } from './oficina.svelte';
import { textoPlano } from './texto';
import type { CoisaNoQuadro } from '../diario/modelo';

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
