// Condições na conta (TS puro): a única fonte dos números que uma condição muda, para fichas e ameaças. Livro Básico,
// Apêndice (~linha 79715): "Condições com os mesmos efeitos não se acumulam; aplique apenas os mais severos. Por
// exemplo, um personagem desprevenido e vulnerável sofre –5 na Defesa, não –7." O ataque é um teste de Luta ou
// Pontaria, então as penalidades em testes de perícia são "o mesmo efeito" que as penalidades de ataque.
// Caído é a exceção escrita no livro: a Defesa muda conforme o ataque e é "cumulativa com outras condições".
// Com "Seguir o livro à risca" desligado nada aqui muda número: as condições ficam como lembrete.
import { IMPLICA } from './efeitos';
import type { AtributoId, Catalogo } from './tipos';

export interface Penalidade {
  valor: number;
  /** nome da condição que vale (a mais severa) */
  condicao: string;
  /** a condição marcada que a traz junto (Vulnerável vinda de Enredado) */
  de?: string;
}

/** "Abalado" ou "Vulnerável de Enredado": o rótulo que aparece na conta. */
export const rotuloCondicao = (p: Penalidade) => (p.de ? `${p.condicao} de ${p.de}` : p.condicao);
/** "Abalado −2" */
export const notaCondicao = (p: Penalidade) => `${rotuloCondicao(p)} ${p.valor < 0 ? '−' : '+'}${Math.abs(p.valor)}`;

/**
 * Penalidades em TESTES DE ATRIBUTO e nas perícias baseadas neles (o condicoes.json não codifica estas).
 * O atributo em si não muda: o livro fala em testes, então PV, carga e dano continuam iguais.
 */
const TESTE_E_PERICIA: Record<string, { valor: number; atributos: AtributoId[] }> = {
  debilitado: { valor: -5, atributos: ['for', 'des', 'con'] },
  fraco: { valor: -2, atributos: ['for', 'des', 'con'] },
  esmorecido: { valor: -5, atributos: ['int', 'sab', 'car'] },
  frustrado: { valor: -2, atributos: ['int', 'sab', 'car'] },
};
/** Cego: só "testes de perícias baseadas em Força ou Destreza", não os testes de atributo. */
const SO_PERICIA: Record<string, { valor: number; atributos: AtributoId[] }> = {
  cego: { valor: -5, atributos: ['for', 'des'] },
};

export interface ContaCondicoes {
  /** nomes das condições ativas (marcadas e as que vêm junto), também com a regra desligada */
  nomes: string[];
  /** false = "Seguir o livro à risca" desligado: tudo abaixo vem neutro */
  vale: boolean;
  defesa: Penalidade | null;
  /** Caído: soma à Defesa conforme o ataque (corpo a corpo ou à distância) */
  caido: { corpo: Penalidade; distancia: Penalidade } | null;
  /** a que vale para um teste da perícia (id) baseada no atributo */
  pericia: (id: string, atributo: AtributoId) => Penalidade | null;
  testeAtributo: (atributo: AtributoId) => Penalidade | null;
  /** teste de ataque: a mais severa entre as de ataque e as da perícia usada */
  ataque: (pericia: string, atributo: AtributoId, corpoACorpo?: boolean) => Penalidade | null;
  /**
   * Deslocamento (m) com a condição mais severa. `sobrecarga`: carga acima do limite (é a mesma condição
   * Sobrecarregado, e conta mesmo com a regra desligada). `ignoraCarga`: anão, golem.
   */
  deslocamento: (base: number, sobrecarga?: boolean, ignoraCarga?: boolean) => { total: number; condicao: string } | null;
  /** Sobrecarregado marcada: penalidade de armadura –5 (quem já está acima da carga não soma de novo) */
  penArmadura: Penalidade | null;
  /** Alquebrado: PM a mais por habilidade */
  custoPm: number;
  /** o que a condição diz e não é um número da conta */
  falhaReflexos: string | null;
}

const pior = (lista: Penalidade[]) => lista.reduce<Penalidade | null>((p, x) => (x.valor < 0 && (!p || x.valor < p.valor) ? x : p), null);

export function contaCondicoes(ids: readonly string[], cat: Pick<Catalogo, 'condicoes'>, livro = true): ContaCondicoes {
  /** condição ativa -> a marcada que a trouxe (undefined = ela mesma está marcada) */
  const ativas = new Map<string, string | undefined>();
  const marcadas = ids.filter((i) => cat.condicoes[i]);
  for (const id of marcadas) ativas.set(id, undefined);
  const visitar = (id: string, raiz: string) => {
    for (const x of IMPLICA[id] ?? []) {
      if (!cat.condicoes[x] || ativas.has(x)) continue;
      ativas.set(x, raiz);
      visitar(x, raiz);
    }
  };
  for (const id of marcadas) visitar(id, id);

  const nomes = [...ativas.keys()].map((id) => cat.condicoes[id].nome);
  const de = (id: string, valor: number): Penalidade => {
    const raiz = ativas.get(id);
    return { valor, condicao: cat.condicoes[id].nome, ...(raiz ? { de: cat.condicoes[raiz].nome } : {}) };
  };

  const defesa: Penalidade[] = [];
  const ataque: Penalidade[] = [];
  const todas: Penalidade[] = [];
  const porId: Record<string, Penalidade[]> = {};
  const porPericia: Partial<Record<AtributoId, Penalidade[]>> = {};
  const porTeste: Partial<Record<AtributoId, Penalidade[]>> = {};
  if (livro) {
    for (const id of ativas.keys()) {
      const teste = TESTE_E_PERICIA[id];
      for (const a of teste?.atributos ?? []) (porTeste[a] ??= []).push(de(id, teste!.valor));
      const per = teste ?? SO_PERICIA[id];
      for (const a of per?.atributos ?? []) (porPericia[a] ??= []).push(de(id, per!.valor));
      for (const e of cat.condicoes[id].efeitos) {
        // modificadores que dependem da situação (Caído) são tratados à parte
        if (e.condicao || typeof e.valor !== 'number') continue;
        if (e.tipo === 'defesa') defesa.push(de(id, e.valor));
        else if (e.tipo === 'ataque') ataque.push(de(id, e.valor));
        else if (e.tipo === 'pericia_bonus') {
          if (e.pericia === 'qualquer') todas.push(de(id, e.valor));
          else (porId[e.pericia as string] ??= []).push(de(id, e.valor));
        }
      }
    }
  }
  const caido = livro && ativas.has('caido') ? { corpo: de('caido', -5), distancia: de('caido', 5) } : null;
  const caidoAtaque = caido ? de('caido', -5) : null;
  const pericia = (id: string, atributo: AtributoId) => pior([...todas, ...(porId[id] ?? []), ...(porPericia[atributo] ?? [])]);
  const marcada = (id: string) => livro && ativas.has(id);

  return {
    nomes,
    vale: livro,
    defesa: pior(defesa),
    caido,
    pericia,
    testeAtributo: (a) => pior(porTeste[a] ?? []),
    ataque: (id, atributo, corpo) => {
      const p = pericia(id, atributo);
      return pior([...ataque, ...(p ? [p] : []), ...(corpo && caidoAtaque ? [caidoAtaque] : [])]);
    },
    deslocamento: (base, sobrecarga = false, ignoraCarga = false) => {
      const quedas: { total: number; condicao: string }[] = [];
      const nome = (id: string) => rotuloCondicao(de(id, 0));
      if (!ignoraCarga && sobrecarga) quedas.push({ total: base - 3, condicao: 'sobrecarga' });
      else if (!ignoraCarga && marcada('sobrecarregado')) quedas.push({ total: base - 3, condicao: nome('sobrecarregado') });
      // "reduzidas à metade (arredonde para baixo para o primeiro incremento de 1,5m)"
      if (marcada('lento')) quedas.push({ total: Math.floor(base / 2 / 1.5) * 1.5, condicao: nome('lento') });
      if (marcada('caido')) quedas.push({ total: 1.5, condicao: nome('caido') });
      if (marcada('imovel')) quedas.push({ total: 0, condicao: nome('imovel') });
      const menor = quedas.reduce<{ total: number; condicao: string } | null>((m, x) => (!m || x.total < m.total ? x : m), null);
      return menor && menor.total < base ? { total: Math.max(0, menor.total), condicao: menor.condicao } : null;
    },
    penArmadura: marcada('sobrecarregado') ? de('sobrecarregado', -5) : null,
    custoPm: marcada('alquebrado') ? 1 : 0,
    falhaReflexos: marcada('indefeso') ? rotuloCondicao(de('indefeso', 0)) : null,
  };
}
