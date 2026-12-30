// Imagem movida, renomeada ou excluída na Galeria: capas, entradas, murais e mapas dos mundos acompanham.
import { reescreverReferencia } from '../biblioteca';
import { abrirDisco, gravador, type Disco } from './disco';
import { paraJson } from './modelo';
import { caminhos, carregarMundo, listarMundos } from './mundos';
import { trocarImagens } from './pacote';

export async function seguirNoDisco(d: Disco, de: string, para: string | null): Promise<void> {
  for (const resumo of await listarMundos(d)) {
    if (resumo.quebrado) continue;
    // o que não abriu não entra no carregado, e por isso nunca é regravado
    const m = await carregarMundo(d, resumo.id);
    const entradas = [...m.entradas.values()];
    const murais = [...m.murais.values()];
    const mapas = [...m.mapas.values()];
    const r = trocarImagens(m.meta, entradas, murais, (c) => reescreverReferencia(c, de, para) ?? null, mapas);
    if (r.meta !== m.meta) await d.gravar(caminhos.mundo(resumo.id), paraJson(r.meta));
    for (let i = 0; i < entradas.length; i++) if (r.entradas[i] !== entradas[i]) await d.gravar(caminhos.entrada(resumo.id, r.entradas[i].id), paraJson(r.entradas[i]));
    for (let i = 0; i < murais.length; i++) if (r.murais[i] !== murais[i]) await d.gravar(caminhos.mural(resumo.id, r.murais[i].id), paraJson(r.murais[i]));
    for (let i = 0; i < mapas.length; i++) if (r.mapas[i] !== mapas[i]) await d.gravar(caminhos.mapa(resumo.id, r.mapas[i].id), JSON.stringify(r.mapas[i]));
  }
}

let corrente: Promise<unknown> = Promise.resolve();
/** Uma de cada vez (mover várias imagens chama várias vezes) e depois do que ainda estava para gravar. */
export function seguirImagemNosMundos(de: string, para: string | null): Promise<void> {
  const r = corrente.then(async () => {
    await gravador.descarregar();
    await seguirNoDisco(await abrirDisco(), de, para);
  });
  corrente = r.catch(() => {});
  return r;
}
/** A tela de Mundos espera isto antes de ler. */
export const galeriaEmDia = (): Promise<unknown> => corrente;
