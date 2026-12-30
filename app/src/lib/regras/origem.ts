import type { Catalogo, Ficha, Origem } from './tipos';

export interface Beneficio {
  chave: string;
  tipo: 'pericia' | 'poder' | 'escolhaPericia' | 'escolhaPoder';
  /** id da perícia ou do poder (quando fixo) */
  id?: string;
  /** categoria de poder (escolhaPoder) */
  categoria?: string;
  especializacao?: string;
  /** perícias em que a escolha pode cair (sem o campo: qualquer) */
  opcoes?: string[];
}

/**
 * Normaliza os benefícios de uma origem. Os JSONs misturam ids (string) com objetos:
 *  - {pericia, especializacao}            -> perícia fixa (Ofício com especialização)
 *  - {escolha:{quantidade, opcoes}}       -> perícia à escolha ("qualquer")
 *  - {escolha:{quantidade, categoria}}    -> poder à escolha (categoria: combate, tormenta...; "geral" = qualquer poder geral)
 * Interpretado conforme o texto do livro (p. 91-101): "escolha dois benefícios da lista".
 * `novas`: a ficha aceitou a conta da F2b (o poder escolhido pelo mestre do Amnésico e a Herança duas vezes).
 * Origem de benefício fixo (`beneficio_fixo`): a lista inteira é recebida, com o poder único junto.
 */
export function beneficiosOrigem(o: Origem, novas = true): Beneficio[] {
  const r: Beneficio[] = [];
  const fixa = o.beneficio_fixo === true;
  const chaveLivre = (base: string) => {
    let chave = base;
    for (let n = 2; r.some((x) => x.chave === chave); n++) chave = `${base}#${n}`;
    return chave;
  };
  for (const p of o.beneficios.pericias as unknown[]) {
    if (typeof p === 'string') r.push({ chave: `p:${p}`, tipo: 'pericia', id: p });
    else if (p && typeof p === 'object') {
      const x = p as { pericia?: string; especializacao?: string; escolha?: { quantidade?: number; opcoes?: unknown } };
      if (x.pericia) r.push({ chave: `p:${x.pericia}`, tipo: 'pericia', id: x.pericia, especializacao: x.especializacao });
      else if (x.escolha && !fixa) r.push({ chave: 'ep', tipo: 'escolhaPericia' });
      else if (x.escolha) {
        const opcoes = Array.isArray(x.escolha.opcoes) ? (x.escolha.opcoes as string[]) : undefined;
        for (let i = 0; i < (x.escolha.quantidade ?? 1); i++) r.push({ chave: chaveLivre('ep'), tipo: 'escolhaPericia', ...(opcoes ? { opcoes } : {}) });
      }
    }
  }
  for (const p of o.beneficios.poderes as unknown[]) {
    if (typeof p === 'string') r.push({ chave: `w:${p}`, tipo: 'poder', id: p });
    else if (p && typeof p === 'object') {
      const x = p as { escolha?: { categoria?: string }; regra?: string };
      if (x.escolha && (novas || x.regra !== 'f2b')) r.push({ chave: chaveLivre(`ew:${x.escolha.categoria ?? 'geral'}`), tipo: 'escolhaPoder', categoria: x.escolha.categoria ?? 'geral' });
    }
  }
  if (fixa && o.poder_unico && !r.some((b) => b.tipo === 'poder' && b.id === o.poder_unico!.id)) r.push({ chave: `w:${o.poder_unico.id}`, tipo: 'poder', id: o.poder_unico.id });
  // "Você pode escolher este poder duas vezes" (Herança): a segunda ocupa o outro benefício
  if (novas && o.id === 'herdeiro') r.push({ chave: 'w:heranca#2', tipo: 'poder', id: 'heranca' });
  return r;
}

/** Quantos benefícios a origem dá: a de benefício fixo, todos; o Amnésico, os três (26461-26470); as outras, dois da lista. */
export const beneficiosDaOrigem = (o: Origem | undefined, novas = true): number =>
  o?.beneficio_fixo ? beneficiosOrigem(o, novas).length : novas && o?.id === 'amnesico' ? 3 : 2;

/** Os benefícios que a ficha tem: na origem de benefício fixo, todos (nada a marcar). */
export function marcadosDaOrigem(f: Pick<Ficha, 'origemBeneficios'>, o: Origem, novas = true): Beneficio[] {
  const todos = beneficiosOrigem(o, novas);
  return o.beneficio_fixo ? todos : todos.filter((b) => f.origemBeneficios.includes(b.chave));
}

/** O poder que uma origem cita: geral, o único dela ou um poder de classe (Escriba: Lendas e Histórias, do bardo). */
export function poderDeOrigem(id: string, o: Origem | undefined, cat: Catalogo): { nome: string; descricao: string; prerequisitos?: unknown } | undefined {
  if (cat.poderes[id]) return cat.poderes[id];
  if (o?.poder_unico?.id === id) return o.poder_unico;
  for (const c of Object.values(cat.classes)) {
    const p = c.poderes.find((x) => x.id === id);
    if (p) return p;
  }
  return undefined;
}

/**
 * Origem de benefício fixo: "se o benefício incluir treinamento em uma perícia na qual você já é treinado, você
 * pode ser treinado em outra perícia de classe" (Heróis de Arton, p. 48). A troca fica em `origemEscolhas["sub:<id>"]`.
 */
export function periciasRepetidas(
  f: Pick<Ficha, 'classeId' | 'classePericiaOu' | 'classePericias' | 'racaPericias' | 'origemBeneficios' | 'origemEscolhas'>,
  o: Origem | undefined,
  cat: Catalogo,
): { pericia: string; chave: string; opcoes: string[] }[] {
  const classe = cat.classes[f.classeId];
  if (!o?.beneficio_fixo || !classe) return [];
  const fixas = classe.pericias.fixas;
  const daClasse = [...fixas.flatMap((x) => (typeof x === 'string' ? [x] : x.ou)), ...classe.pericias.escolha.opcoes];
  const treinadas = new Set([
    ...fixas.filter((x): x is string => typeof x === 'string'),
    ...f.classePericiaOu.filter((id) => daClasse.includes(id)),
    ...f.classePericias.filter((id) => classe.pericias.escolha.opcoes.includes(id)),
    ...f.racaPericias.filter(Boolean),
  ]);
  const dadas = marcadosDaOrigem(f, o).flatMap((b) => (b.tipo === 'pericia' ? [b.id!] : b.tipo === 'escolhaPericia' ? [f.origemEscolhas[b.chave] ?? ''] : [])).filter(Boolean);
  const repetidas = [...new Set(dadas.filter((id) => treinadas.has(id)))];
  const usadas = new Set(repetidas.map((id) => f.origemEscolhas[`sub:${id}`]).filter(Boolean));
  return repetidas.map((pericia) => {
    const atual = f.origemEscolhas[`sub:${pericia}`];
    const opcoes = [...new Set(daClasse)].filter((id) => !treinadas.has(id) && !dadas.includes(id) && (id === atual || !usadas.has(id)));
    return { pericia, chave: `sub:${pericia}`, opcoes };
  });
}

/** "geral" é qualquer poder geral (o Amnésico); as demais, a categoria do livro. */
export const naCategoria = (p: { categoria?: string } | undefined, categoria: string | undefined): boolean =>
  !!p && (categoria === 'geral' ? !!p.categoria && p.categoria !== 'concedido' : p.categoria === categoria);
