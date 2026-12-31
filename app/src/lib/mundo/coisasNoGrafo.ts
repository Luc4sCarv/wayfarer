// Mapas, murais, fluxogramas, textos, documentos e línguas como pontos do grafo, ligados ao que mostram ou citam.
import type { No } from './grafo';
import { capitulosVivos, semMestreNoTexto } from './livro';
import { citadosNoCapitulo } from './nomes';
import type { Oficina } from './oficina.svelte';
import { PASTAS_PRONTAS, daChave, type TipoCoisa } from './coisas';

/** o tipo de um ponto que não é entrada: "@mapa" */
export const TIPOS_DE_COISA = PASTAS_PRONTAS.filter((p) => p.tipo !== 'visao').map((p) => ({ id: `@${p.tipo}`, nome: p.nome, um: p.um }));
export const ehDeCoisa = (tipo: string) => tipo.startsWith('@');
export const umaCoisa = (tipo: string) => TIPOS_DE_COISA.find((t) => t.id === tipo)?.um ?? 'Coisa';

export interface CoisasNoGrafo {
  nos: Omit<No, 'grau'>[];
  /** de, para, "de <x> para", "para <y> de" */
  linhas: [string, string, string, string][];
}

/** O id do ponto de uma coisa citada num texto ou marcador: o dela mesma, sem o tipo na frente (ids não se repetem no mundo). */
const pontoDe = (chave: string) => daChave(chave).id;

export function coisasNoGrafo(o: Oficina, citacoes: boolean, segredos: boolean): CoisasNoGrafo {
  const nos: CoisasNoGrafo['nos'] = [];
  const linhas: CoisasNoGrafo['linhas'] = [];
  const no = (tipo: Exclude<TipoCoisa, 'entrada'>, id: string, nome: string, criadaEm: string, imagem?: string) =>
    nos.push({ id, nome, tipo: `@${tipo}`, etiquetas: [], apelidos: [], criadaEm, ...(imagem ? { imagem } : {}) });
  const r = o.reconhecedor;

  for (const m of o.mapas) {
    no('mapa', m.id, m.nome, m.criadoEm);
    const doMestre = new Set(m.camadas.filter((c) => c.mestre).map((c) => c.id));
    for (const i of m.itens) {
      if (i.tipo !== 'marcador' || (!segredos && doMestre.has(i.camada))) continue;
      const alvo = i.coisa?.id ?? i.entrada;
      if (alvo) linhas.push([m.id, alvo, 'mostra', 'está no mapa']);
    }
  }
  for (const m of o.murais) {
    no(m.fluxo ? 'fluxo' : 'mural', m.id, m.titulo, m.editadoEm);
    const esta = m.fluxo ? 'está no fluxograma' : 'está no mural';
    for (const n of m.nos) {
      const alvo = n.entrada ?? n.coisa?.id ?? n.ref;
      if (alvo) linhas.push([m.id, alvo, 'mostra', esta]);
      else if (citacoes && n.texto) for (const a of r.achar(n.texto)) linhas.push([m.id, a.id, 'cita', 'é citado por']);
    }
  }
  for (const l of o.livros) {
    no(l.folha ? 'documento' : 'texto', l.id, l.titulo, l.criadoEm);
    if (!citacoes) continue;
    for (const c of capitulosVivos(l)) {
      const texto = o.textos.get(c.id)?.texto ?? '';
      for (const alvo of citadosNoCapitulo({ id: c.id, titulo: c.titulo, livro: l.titulo, texto: segredos ? texto : semMestreNoTexto(texto) }, r)) linhas.push([l.id, pontoDe(alvo), 'cita', 'é citado por']);
    }
  }
  for (const l of o.linguas) no('lingua', l.id, l.nome, l.criadaEm);
  // o que foi posto junto de uma entrada (na página dela, num evento ou aqui no grafo)
  for (const e of o.vivas) for (const c of e.coisas ?? []) linhas.push([e.id, c.id, 'tem junto', 'está junto de']);
  return { nos, linhas };
}
