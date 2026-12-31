// Limites de escolha do Livro Básico (usados pelo modo Editar e pela subida de nível). TypeScript puro.
// Linhas = Referencia_Tormenta20.md: melhorias (1 a 4 por item, cada uma uma vez) ~26360 e p. 164; encantos (1 a 3) ~70105;
// poder de classe trocado por poder geral ~17528; Conhecimento Mágico (+2 magias) e Escriba Arcano (copia de pergaminhos) p. 38.
import type { Catalogo, Derivados, Ficha } from './tipos';
import { recebeConcedidosDobro } from './classes';
import { poderDaComplicacao } from './regrasDosLivros';

export const MELHORIAS_POR_ITEM = 4;
export const ENCANTOS_POR_ITEM = 3;
export const BENEFICIOS_ORIGEM = 2;
export const ESCOLAS_MAGIA = 3;

/** Poderes que ensinam magias além das conhecidas pela classe (quantas cada vez). */
export const MAGIAS_DE_PODER: Record<string, number> = {
  'conhecimento-magico': 2, 'aumentar-repertorio': 2, 'segredos-da-natureza': 2,
  'aspecto-do-inverno': 1, 'aspecto-do-outono': 1, 'aspecto-da-primavera': 1, 'aspecto-do-verao': 1,
  'centelha-magica': 1, 'dedo-verde': 1, 'farsa-do-fingidor': 1, 'manto-da-penumbra': 1, 'mestre-dos-mares': 1, 'olhar-amedrontador': 1,
  'palavras-de-bondade': 1, 'voz-da-natureza': 1,
};
/** Poderes que dão perícias treinadas além da Inteligência. */
export const PERICIAS_DE_PODER: Record<string, number> = { 'treinamento-em-pericia': 1, 'educacao-privilegiada': 2, 'conhecimento-enciclopedico': 2 };

/** Todos os ids de poder que a ficha tem (com repetição, para os que podem ser escolhidos várias vezes). */
export function idsDePoderes(f: Ficha, cat?: Catalogo): string[] {
  const extra = cat && poderDaComplicacao(f, cat);
  return [...f.poderesClasse.map((p) => p.id), ...f.poderesGerais, ...f.poderesConcedidos, ...f.racaPoderes, ...Object.values(f.origemEscolhas), ...(extra ? [extra] : [])].filter(Boolean);
}
/** O que o poder já deu pelo campo de escolha dele não abre vaga de novo. */
const somar = (f: Ficha, tabela: Record<string, number>, cat?: Catalogo) => {
  const ids = idsDePoderes(f, cat);
  const pelosCampos = [...new Set(ids)].reduce((s, id) => s + (tabela[id] ? Math.min(tabela[id] * ids.filter((x) => x === id).length, (f.escolhasPoder?.[id] ?? []).filter(Boolean).length) : 0), 0);
  return ids.reduce((s, id) => s + (tabela[id] ?? 0), 0) - pelosCampos;
};

/** Magias que a ficha pode marcar. null = sem limite (Escriba Arcano copia magias de pergaminhos) ou a classe não conjura. */
export function limiteMagias(f: Ficha, d: Derivados, cat?: Catalogo): number | null {
  if (d.magiasInfo.conhecidas === null || idsDePoderes(f, cat).includes('escriba-arcano') || d.conjuradores.some((c) => cat?.classes[c.classe]?.magias?.sem_limite)) return null;
  return d.magiasInfo.conhecidas + somar(f, MAGIAS_DE_PODER, cat);
}
/** Perícias treinadas "extras": Inteligência positiva mais as dos poderes. */
export const limitePericiasExtras = (f: Ficha, d: Derivados, cat?: Catalogo) => Math.max(0, d.atributos.int.total) + somar(f, PERICIAS_DE_PODER, cat);
export function limiteConcedidos(f: Ficha, d: Derivados, cat: Catalogo): number {
  const deus = cat.deuses[f.divindadeId];
  return deus?.poderes_concedidos.length ? (!deus.status_divino && d.niveisClasse.some((n) => recebeConcedidosDobro(cat.classes[n.classe])) ? 2 : 1) : 0;
}
/** Poderes gerais avulsos: só no lugar de um poder de classe ainda não escolhido (raça e origem têm campos próprios). */
export function limitePoderesGerais(f: Ficha, d: Derivados): number {
  const preenchidos = d.niveisClasse.reduce((s, n) => s + Math.min(n.slots, f.poderesClasse.filter((p) => (p.classe ?? f.classeId) === n.classe && p.id).length), 0);
  return Math.max(0, d.slotsPoderClasse - preenchidos);
}
