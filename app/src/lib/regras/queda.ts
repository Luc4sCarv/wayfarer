// 0 PV ou menos numa ficha de personagem (~linhas 54286-54305): cai inconsciente e sangrando; teste de Constituição (CD 15)
// no início do turno; morre em -10 ou menos metade dos PV totais, o que for mais baixo. TS puro.
import { rolar, type Rng, type Rolagem } from '../dados';
import { rolarPericia } from '../rolagens';
import { calcular } from './calculos';
import { danoPv, estadoPv, pisoPv } from './pontos';
import type { Catalogo, Ficha } from './tipos';

export const CD_ESTABILIZAR = 15;

const iguais = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Caído para as telas (só com "Seguir o livro à risca"): 0 PV ou menos. */
export const fichaCaida = (f: Ficha, pvMax: number): boolean => f.livroARisca !== false && pvMax > 0 && (f.pvAtual ?? pvMax) <= 0;

/**
 * Deixa as condições da ficha de acordo com o PV. Idempotente: devolve a própria ficha quando não há o que mudar.
 * Só tira, na volta, o que ela mesma marcou; o que foi mexido à mão depois da queda fica como está.
 */
export function reconciliarQueda(f: Ficha, pvMax: number): Ficha {
  const pv = f.pvAtual ?? pvMax;
  const q = f.queda;
  if (!fichaCaida(f, pvMax)) {
    if (!q) return f;
    const n: Ficha = { ...f, condicoes: f.condicoes.filter((c) => !q.adicionou.includes(c)) };
    delete n.queda;
    return n;
  }
  const morto = pv <= pisoPv(pvMax);
  if (!q) {
    const novas = (morto ? ['inconsciente'] : ['inconsciente', 'sangrando']).filter((c) => !f.condicoes.includes(c));
    return { ...f, condicoes: [...f.condicoes, ...novas], queda: { adicionou: novas, pv } };
  }
  let condicoes = f.condicoes;
  let estavel = q.estavel === true;
  let adicionou = q.adicionou;
  if (pv < q.pv && estavel && !morto) {
    // estabilizado que perde mais PV volta a sangrar
    estavel = false;
    if (!condicoes.includes('sangrando')) condicoes = [...condicoes, 'sangrando'];
    if (!adicionou.includes('sangrando')) adicionou = [...adicionou, 'sangrando'];
  } else if ((pv > q.pv || morto) && condicoes.includes('sangrando')) {
    // cura de pelo menos 1 PV estabiliza (mesmo sem voltar acima de 0); morto não sangra
    estavel = true;
    condicoes = condicoes.filter((c) => c !== 'sangrando');
  }
  if (pv === q.pv && estavel === (q.estavel === true) && iguais(condicoes, f.condicoes)) return f;
  return { ...f, condicoes, queda: { adicionou, pv, ...(estavel ? { estavel: true } : {}) } };
}

/** O personagem precisa fazer o teste neste turno? */
export function precisaEstabilizar(f: Ficha, pvMax: number): boolean {
  return fichaCaida(f, pvMax) && f.condicoes.includes('sangrando') && estadoPv(f.pvAtual ?? pvMax, pvMax) !== 'morto';
}

export interface TesteEstabilizar {
  teste: Rolagem;
  bonus: number;
  passou: boolean;
  /** 1d6 PV perdidos na falha */
  perda: Rolagem | null;
  ficha: Ficha;
}

/** Teste de atributo (1d20 + Con, ~linha 51621); 20 natural passa e 1 natural falha (~linha 51774). */
export function testarEstabilizar(f: Ficha, cat: Catalogo, rng: Rng = Math.random): TesteEstabilizar {
  const d = calcular(f, cat);
  // teste de Constituição: só as condições de teste de atributo (Fraco, Debilitado); Abalado fala em perícias
  const bonus = d.testesAtributo.con.total;
  const teste = rolarPericia(bonus, rng);
  const d20 = teste.termos[0].tipo === 'dados' ? teste.termos[0].resultados[0] : 0;
  const passou = d20 === 20 || (d20 !== 1 && teste.total >= CD_ESTABILIZAR);
  const max = d.pvMax.total;
  if (passou) {
    const base = reconciliarQueda(f, max);
    const ficha: Ficha = { ...base, condicoes: base.condicoes.filter((c) => c !== 'sangrando'), queda: { adicionou: base.queda?.adicionou ?? [], pv: f.pvAtual ?? max, estavel: true } };
    return { teste, bonus, passou, perda: null, ficha };
  }
  const r = rolar('1d6', rng);
  if (!r.ok) throw new Error(r.erro);
  const n = danoPv({ atual: f.pvAtual ?? max, temp: f.pvTemp ?? 0 }, max, r.valor.total);
  return { teste, bonus, passou, perda: r.valor, ficha: reconciliarQueda({ ...f, pvAtual: n.atual, pvTemp: n.temp }, max) };
}
