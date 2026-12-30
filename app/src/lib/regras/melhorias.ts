// Que melhorias valem juntas num item: pré-requisito, categoria, exclusão e substituição. TypeScript puro.
// Livro Básico: linhas 39434-39875. Com "Seguir o livro à risca" desligado, quem chama só avisa.
import type { Catalogo } from './tipos';

/** A superior exige a inferior e entra no lugar dela (decisão: "comporta-se como um item ajustado", 39854-39860). */
export const SUPERIOR: Record<string, string> = { atroz: 'cruel', pungente: 'certeira', 'sob-medida': 'ajustada' };
const EXCLUI: Record<string, string> = { delicada: 'reforcada', reforcada: 'delicada', macica: 'precisa', precisa: 'macica' };
const SO_PESADA = new Set(['delicada', 'selada']);
/** "Apenas armas de madeira (arcos, bordões, clavas, lanças, piques e tacapes), escudos leves e esotéricos" (39995-39999). */
const DE_MADEIRA = new Set(['arco-curto', 'arco-longo', 'bordao', 'clava', 'lanca', 'lanca-montada', 'pique', 'tacape', 'escudo-leve']);

/** Onde a melhoria está. */
export interface AlvoMelhoria {
  categorias: readonly string[];
  /** id do item ou da arma no catálogo (Aprimorado pede perícia; Mira Telescópica, arma de disparo) */
  itemId?: string;
}

const nome = (cat: Catalogo, id: string) => cat.melhorias[id]?.nome ?? id;

/** Por que a melhoria não vale neste item ('' = vale). `outras`: as que já estão no item e valem. */
export function problemaDaMelhoria(cat: Catalogo, id: string, outras: readonly string[], alvo: AlvoMelhoria): string {
  if (SO_PESADA.has(id) && !alvo.categorias.includes('armadura_pesada')) return 'só em armadura pesada';
  // "só pode ser aplicada em armas de disparo (exceto fundas)" (39884-39889)
  if (id === 'mira-telescopica' && alvo.itemId && (cat.armas[alvo.itemId]?.alcance_tipo !== 'distancia' || alvo.itemId === 'funda')) return 'só em arma de disparo, menos a funda';
  if (id === 'aprimorado' && alvo.itemId && !cat.itens[alvo.itemId]?.efeitos?.some((e) => e.tipo === 'pericia_bonus')) return 'o item não mexe em perícia';
  if (id === 'madeira-tollon' && alvo.itemId && !alvo.categorias.includes('esoterico') && !DE_MADEIRA.has(alvo.itemId)) return 'só em arma de madeira, escudo leve ou esotérico';
  // um material por item: "o item precisa ter a melhoria material especial" (39915-39922)
  const material = cat.melhorias[id]?.tipo === 'material' && outras.find((x) => x !== id && cat.melhorias[x]?.tipo === 'material');
  if (material) return `um material por item (já tem ${nome(cat, material)})`;
  // "Pré-requisito: outra melhoria qualquer" (39637-39645); encanto não é melhoria
  if (id === 'harmonizada-arma' && !outras.some((x) => x !== id && cat.melhorias[x])) return 'exige outra melhoria';
  if (SUPERIOR[id] && !outras.includes(SUPERIOR[id])) return `exige ${nome(cat, SUPERIOR[id])}`;
  const rival = EXCLUI[id];
  if (rival && outras.includes(rival)) return `não vai junto com ${nome(cat, rival)}`;
  return '';
}

export interface MelhoriasDoItem {
  /** as que entram na conta */
  valem: string[];
  /** fora das regras do livro (com ele à risca, não contam) */
  problemas: Record<string, string>;
  /** inferiores cujo lugar a superior tomou: id da inferior para o da superior */
  substituidas: Record<string, string>;
}

export function melhoriasDoItem(cat: Catalogo, mods: readonly string[], alvo: AlvoMelhoria, livro: boolean): MelhoriasDoItem {
  const lista = [...new Set(mods)];
  const problemas: Record<string, string> = {};
  const aceitas: string[] = [];
  for (const id of lista) {
    // a exclusão olha só o que veio antes (vale a primeira marcada); o pré-requisito, o item todo
    const exige = SUPERIOR[id];
    const antes = id === 'harmonizada-arma' ? lista : exige && lista.includes(exige) ? [...aceitas, exige] : aceitas;
    const p = problemaDaMelhoria(cat, id, antes, alvo);
    if (p) problemas[id] = p;
    else aceitas.push(id);
  }
  // "Seguir o livro à risca" desligado libera pré-requisito e categoria, mas a superior continua no lugar da inferior:
  // é a conta, não um limite
  const contam = livro ? aceitas : lista;
  const substituidas: Record<string, string> = {};
  for (const id of contam) if (SUPERIOR[id] && contam.includes(SUPERIOR[id])) substituidas[SUPERIOR[id]] = id;
  return { valem: contam.filter((id) => !substituidas[id]), problemas, substituidas };
}

/**
 * O que dizer ao lado da caixa de uma melhoria, marcada ou não, e se ela fica travada (fora das regras, com o livro
 * à risca: não dá para marcar, e a que já está marcada não conta).
 */
export function notaDaMelhoria(cat: Catalogo, id: string, mods: readonly string[], alvo: AlvoMelhoria, livro: boolean): { nota: string; trava: boolean } {
  if (mods.includes(id)) {
    const r = melhoriasDoItem(cat, mods, alvo, livro);
    if (r.problemas[id]) return { nota: livro ? `${r.problemas[id]}: não conta` : `o livro: ${r.problemas[id]}`, trava: false };
    return { nota: r.substituidas[id] ? `${nome(cat, r.substituidas[id])} entra no lugar` : '', trava: false };
  }
  const p = problemaDaMelhoria(cat, id, mods, alvo);
  return { nota: p, trava: livro && !!p };
}
