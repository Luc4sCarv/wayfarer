import type { Origem } from './tipos';

export interface Beneficio {
  chave: string;
  tipo: 'pericia' | 'poder' | 'escolhaPericia' | 'escolhaPoder';
  /** id da perícia ou do poder (quando fixo) */
  id?: string;
  /** categoria de poder (escolhaPoder) */
  categoria?: string;
  especializacao?: string;
}

/**
 * Normaliza os benefícios de uma origem. Os JSONs misturam ids (string) com objetos:
 *  - {pericia, especializacao}            -> perícia fixa (Ofício com especialização)
 *  - {escolha:{quantidade, opcoes}}       -> perícia à escolha ("qualquer")
 *  - {escolha:{quantidade, categoria}}    -> poder à escolha (categoria: combate, tormenta...)
 * Interpretado conforme o texto do livro (p. 91-101): "escolha dois benefícios da lista".
 */
export function beneficiosOrigem(o: Origem): Beneficio[] {
  const r: Beneficio[] = [];
  for (const p of o.beneficios.pericias as unknown[]) {
    if (typeof p === 'string') r.push({ chave: `p:${p}`, tipo: 'pericia', id: p });
    else if (p && typeof p === 'object') {
      const x = p as { pericia?: string; especializacao?: string; escolha?: unknown };
      if (x.pericia) r.push({ chave: `p:${x.pericia}`, tipo: 'pericia', id: x.pericia, especializacao: x.especializacao });
      else if (x.escolha) r.push({ chave: 'ep', tipo: 'escolhaPericia' });
    }
  }
  for (const p of o.beneficios.poderes as unknown[]) {
    if (typeof p === 'string') r.push({ chave: `w:${p}`, tipo: 'poder', id: p });
    else if (p && typeof p === 'object') {
      const x = p as { escolha?: { categoria?: string } };
      if (x.escolha) r.push({ chave: `ew:${x.escolha.categoria ?? 'geral'}`, tipo: 'escolhaPoder', categoria: x.escolha.categoria ?? 'geral' });
    }
  }
  return r;
}
