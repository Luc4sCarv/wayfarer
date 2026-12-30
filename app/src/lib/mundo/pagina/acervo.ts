// A arte que vem com o programa (assets/acervo, feita por docs/agentes/versao-0.3/ferramentas/preparar.mjs) e o endereço de
// qualquer arte de um documento.
import creditos from '../../../assets/acervo/creditos.json';
import { urlBiblioteca } from '../../arquivos';
import { svgDaMancha } from './manchas';

export interface ArteDoAcervo {
  id: string;
  nome: string;
  tipo: string;
  /** altura / largura */
  prop: number;
  titulo: string;
  autor: string;
  ano: string | null;
  licenca: string;
  pagina: string;
}
export const ACERVO: readonly ArteDoAcervo[] = creditos;
const porId = new Map(ACERVO.map((a) => [a.id, a]));
const urls = new Map(Object.entries(import.meta.glob<string>('../../../assets/acervo/*.webp', { eager: true, query: '?url', import: 'default' })).map(([k, v]) => [k.slice(k.lastIndexOf('/') + 1, -5), v]));

export const doAcervo = (id: string | undefined) => (id ? porId.get(id) : undefined);
export const urlDoAcervo = (id: string) => urls.get(id) ?? '';
export const emSvg = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg).replace(/[()']/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`;

const manchas = new Map<string, string>();
/** '' quando não existe (mais) */
export function urlDaArte(src: string): string {
  if (src.startsWith('acervo:')) return urlDoAcervo(src.slice(7));
  if (src.startsWith('mancha:')) {
    let u = manchas.get(src);
    if (u === undefined) manchas.set(src, (u = emSvg(svgDaMancha(src) ?? '')));
    return svgDaMancha(src) ? u : '';
  }
  return urlBiblioteca(src);
}
/** desenho de uma tinta só: a cor é a que se escolher */
export const ehTraco = (src: string) => (src.startsWith('mancha:') ? !src.startsWith('mancha:queimado') : ['moldura', 'enfeite', 'gravura'].includes(doAcervo(src.slice(7))?.tipo ?? '') && src.startsWith('acervo:'));
export const propDaArte = (src: string) => (src.startsWith('acervo:') ? (doAcervo(src.slice(7))?.prop ?? 1) : 1);
