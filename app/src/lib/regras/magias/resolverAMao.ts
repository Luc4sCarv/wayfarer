// O que o painel "Resolver magia" já traz pronto (TS puro): os dados para rolar e a perícia do teste que o texto pede.
import type { TipoDano } from '../defesas';
import { dadosNoTexto, type DadoNoTexto } from './ameaca';
import type { MagiaComCombate, PericiaResistencia } from './tipos';

export interface TextoDaMagia {
  /** texto do bloco da ameaça */
  bloco?: string;
  descricao?: string;
  /** texto dos aprimoramentos que o mestre resolve */
  manuais: readonly string[];
  /** ausente = habilidade que não é do livro */
  magia?: MagiaComCombate;
}

const NOMES: Record<string, PericiaResistencia> = { for: 'fortitude', ref: 'reflexos', von: 'vontade' };
const NOME = String.raw`(fort(?:itude)?|ref(?:lexos)?|von(?:tade)?)\b\.?`;
/** "teste de Reflexos", "Ref CD 18", "Reflexos reduz à metade", "Vontade anula" */
const PEDE = new RegExp(String.raw`testes?\s+de\s+(?:resist[êe]ncia\s+de\s+)?${NOME}|${NOME}\s*(?:\(?CD\s+\d+|anula|reduz|parcial|desacredita|evita|nega)`, 'giu');
/** "é imune a efeitos que pedem um teste de Fortitude": não é o teste da magia */
const NAO_PEDE = /imun\p{L}*\s+[^.;]{0,40}$/iu;

/** A primeira perícia de resistência que o texto manda rolar. */
export function periciaNoTexto(...textos: (string | undefined)[]): PericiaResistencia | null {
  for (const t of textos) {
    for (const m of t?.matchAll(PEDE) ?? []) {
      if (!NAO_PEDE.test(t!.slice(0, m.index))) return NOMES[(m[1] ?? m[2]).slice(0, 3).toLowerCase()];
    }
  }
  return null;
}

/** Os aprimoramentos marcados que trocam o efeito inteiro ("em vez do normal"). */
const trocas = (x: TextoDaMagia): string[] =>
  (x.magia?.combate?.aprimoramentos ?? []).flatMap((a, i) => {
    const texto = x.magia?.aprimoramentos?.[i]?.descricao;
    return a.t === 'manual' && a.troca && texto && x.manuais.includes(texto) ? [texto] : [];
  });

export function paraResolver(x: TextoDaMagia): { dados: DadoNoTexto[]; pericia: PericiaResistencia | null } {
  const troca = trocas(x);
  const pericia = periciaNoTexto(x.bloco, ...troca, x.magia?.resistencia, x.descricao, ...x.manuais);
  // efeito trocado: valem os dados dele, com o tipo de dano da magia quando o texto não diz ("causa 3d6 pontos de dano")
  const daTroca = dadosNoTexto(...troca);
  if (daTroca.some((d) => d.natureza !== 'outro')) {
    const tipo: TipoDano | undefined = x.magia?.combate.dano?.[0]?.tipo;
    return { dados: daTroca.map((d) => (d.natureza === 'dano' && !d.tipo && tipo ? { ...d, tipo } : d)), pericia };
  }
  const doBloco = dadosNoTexto(x.bloco);
  return { dados: doBloco.length ? doBloco : dadosNoTexto(x.descricao, ...x.manuais), pericia };
}
