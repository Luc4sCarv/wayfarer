// Quem sustenta cada condição de um alvo (TS puro): a única fonte de verdade de Desfazer, "Encerrar magia" e da
// marca "veio de magia". Cada alvo (token de ameaça ou ficha de jogador) guarda uma lista em ordem: o que cada
// lançamento pediu, o que foi posto à mão (ou já existia) e o que cada cura tirou. A condição visível é a conta dessa
// lista, com o agravamento por cima. Desfazer, encerrar e tirar à mão só mexem na lista; os cartões a consultam.

/** posta à mão, por outra regra (cair a 0 PV) ou que já existia */
export const A_MAO = 'mao';
/** de magia, sem saber qual (cópia de token, dado antigo) */
export const DE_MAGIA = 'magia';

export type Sustento =
  | {
      /** o lançamento naquele alvo ("mgabc-0"), A_MAO ou DE_MAGIA */
      quem: string;
      /**
       * a condição pedida e, em ordem, até onde ela subiu ao entrar ("se ficar abalado novamente, fica apavorado").
       * Se o que a fez subir for desfeito, ela desce; nunca sobe além do último degrau.
       */
      cadeia: string[];
      /** exceção do livro (Crânio Voador): sobe também sobre condição de magia */
      agravaMagia?: boolean;
    }
  | {
      quem: string;
      /** condições que esta magia removeu: ficam guardadas acima, na lista, para o Desfazer devolver */
      tira: string[];
    };

type Agrava = (id: string) => string | undefined;
const fonte = (x: Sustento) => ('cadeia' in x ? x : null);
const ehMagia = (quem: string) => quem !== A_MAO;

export interface Situacao {
  /** as condições visíveis, na ordem em que entraram */
  condicoes: string[];
  /** as que só magia sustenta: outra magia não as agrava */
  magia: string[];
  /** para cada item da lista: a condição em que ele deu (null = é uma remoção) e se está à vista */
  itens: { em: string | null; passou: string[]; ativo: boolean }[];
}

/** A conta: percorre a lista na ordem e devolve o que o alvo tem. */
export function situacao(l: readonly Sustento[]): Situacao {
  const itens: Situacao['itens'] = [];
  /** condição -> quais itens a sustentam agora */
  const donos = new Map<string, number[]>();
  const soMagia = (c: string) => !donos.get(c)?.some((i) => !ehMagia(l[i].quem));
  l.forEach((x, i) => {
    if ('tira' in x) {
      itens.push({ em: null, passou: [], ativo: true });
      for (const c of x.tira) {
        for (const k of donos.get(c) ?? []) itens[k].ativo = false;
        donos.delete(c);
      }
      return;
    }
    let k = 0;
    while (k < x.cadeia.length - 1 && donos.has(x.cadeia[k]) && (x.agravaMagia || !soMagia(x.cadeia[k]))) k++;
    const em = x.cadeia[k];
    itens.push({ em, passou: x.cadeia.slice(0, k), ativo: true });
    donos.set(em, [...(donos.get(em) ?? []), i]);
  });
  const condicoes = [...donos.keys()];
  return { condicoes, magia: condicoes.filter(soMagia), itens };
}

/** Uma magia pede condições: entram na lista, com o agravamento do livro. */
export function acrescentar(l: readonly Sustento[], quem: string, pedidas: readonly string[], agrava: Agrava, agravaMagia = false): Sustento[] {
  let r = [...l];
  for (const pedida of new Set(pedidas)) {
    const s = situacao(r);
    const cadeia = [pedida];
    // sobe enquanto o alvo já tiver a condição e ela não for só de magia
    for (let c = pedida; cadeia.length < 5 && s.condicoes.includes(c) && (agravaMagia || !s.magia.includes(c)); ) {
      const n = agrava(c);
      if (!n) break;
      cadeia.push((c = n));
    }
    r = [...r, { quem, cadeia, ...(agravaMagia ? { agravaMagia: true } : {}) }];
  }
  return r;
}

/** Uma magia remove condições: quem as sustentava fica guardado, para o Desfazer dela devolver. */
export function remover(l: readonly Sustento[], quem: string, condicoes: readonly string[]): Sustento[] {
  const tem = situacao(l).condicoes;
  const tira = condicoes.filter((c) => tem.includes(c));
  return tira.length ? [...l, { quem, tira }] : [...l];
}

export function porAMao(l: readonly Sustento[], c: string): Sustento[] {
  return situacao(l).condicoes.includes(c) ? [...l] : [...l, { quem: A_MAO, cadeia: [c] }];
}

/**
 * Tirada à mão: é a última palavra, ninguém mais a sustenta (nem o que uma cura tinha guardado). Quem tinha subido a
 * partir dela fica onde está: tirar o abalado de quem está apavorado não mexe no apavorado.
 */
export function tirarAMao(l: readonly Sustento[], c: string): Sustento[] {
  const { itens } = situacao(l);
  return l.flatMap((x, i): Sustento[] => {
    if ('tira' in x) {
      const tira = x.tira.filter((y) => y !== c);
      return tira.length === x.tira.length ? [x] : tira.length ? [{ ...x, tira }] : [];
    }
    const { em, passou } = itens[i];
    if (em === c) return [];
    return [passou.includes(c) ? { ...x, cadeia: [em!] } : x];
  });
}

/** Desfazer: some tudo o que o lançamento fez, inclusive o que ele removeu (que volta, se ainda houver quem sustente). */
export const semQuem = (l: readonly Sustento[], quem: (id: string) => boolean): Sustento[] => l.filter((x) => !quem(x.quem));
/** Encerrar: some o que o lançamento pôs; o que ele removeu continua removido (e o Desfazer ainda o devolve). */
export const semOQuePos = (l: readonly Sustento[], quem: (id: string) => boolean): Sustento[] => l.filter((x) => 'tira' in x || !quem(x.quem));

/**
 * A lista de acordo com as condições que o alvo tem de fato: o que sumiu foi tirado à mão; o que apareceu foi posto à
 * mão. É o que liga a lista a quem só mexe nas condições (painel do token, ficha, rede, queda a 0 PV).
 */
export function reconciliar(l: readonly Sustento[], condicoes: readonly string[]): Sustento[] {
  let r = l as Sustento[];
  for (const c of situacao(r).condicoes) if (!condicoes.includes(c)) r = tirarAMao(r, c);
  const tem = situacao(r).condicoes;
  for (const c of condicoes) if (!tem.includes(c)) r = porAMao(r, c);
  return r;
}

/** As condições da lista na ordem em que a tela já as mostrava; as novas no fim. */
export function visiveis(l: readonly Sustento[], antes: readonly string[]): { condicoes: string[]; condicoesMagia: string[] } {
  const s = situacao(l);
  const condicoes = [...antes.filter((c) => s.condicoes.includes(c)), ...s.condicoes.filter((c) => !antes.includes(c))];
  return { condicoes, condicoesMagia: condicoes.filter((c) => s.magia.includes(c)) };
}

/** Em que condições os itens deste lançamento deram (o que o cartão mostra). */
export function condicoesDe(l: readonly Sustento[], quem: string): string[] {
  const { itens } = situacao(l);
  return [...new Set(l.flatMap((x, i) => (x.quem === quem && itens[i].em ? [itens[i].em!] : [])))];
}

/** O lançamento sustenta alguma condição à vista? */
export function sustentaAlgo(l: readonly Sustento[], quem: (id: string) => boolean): boolean {
  const { itens } = situacao(l);
  return l.some((x, i) => !!fonte(x) && itens[i].ativo && quem(x.quem));
}

/** Quem sustenta cada condição à vista, na ordem da lista. */
export function sustentadores(l: readonly Sustento[]): { condicao: string; quem: string }[] {
  const { itens } = situacao(l);
  return l.flatMap((x, i) => (fonte(x) && itens[i].ativo ? [{ condicao: itens[i].em!, quem: x.quem }] : []));
}

/** Token copiado: as condições vão junto, mas a cópia não é alvo de nenhum lançamento. */
export function anonimos(l: readonly Sustento[]): Sustento[] {
  return sustentadores(l).reduce<Sustento[]>((r, { condicao, quem }) => {
    const novo = ehMagia(quem) ? DE_MAGIA : A_MAO;
    return r.some((x) => x.quem === novo && 'cadeia' in x && x.cadeia[0] === condicao) ? r : [...r, { quem: novo, cadeia: [condicao] }];
  }, []);
}

const MAX = 400;
export function sustentosDeJson(v: unknown): Sustento[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const ids = (x: unknown) => (Array.isArray(x) ? x.filter((c): c is string => typeof c === 'string' && c.length > 0 && c.length <= 40).slice(0, 40) : []);
  return v.slice(-MAX).flatMap((x): Sustento[] => {
    if (!x || typeof x !== 'object' || typeof x.quem !== 'string' || !x.quem || x.quem.length > 64) return [];
    const tira = ids(x.tira);
    if (tira.length) return [{ quem: x.quem, tira }];
    const cadeia = ids(x.cadeia).slice(0, 5);
    return cadeia.length ? [{ quem: x.quem, cadeia, ...(x.agravaMagia === true ? { agravaMagia: true } : {}) }] : [];
  });
}

/** O que os cartões e registros das versões E6a e E6b guardavam de um lançamento naquele alvo. */
export interface LancamentoAntigo {
  quem: string;
  /** já desfeito: só importa para não devolver o que era dele */
  desfeito?: boolean;
  pedidas: readonly string[];
  entraram: readonly string[];
  agravaMagia?: boolean;
  removidas?: readonly string[];
  removidasMagia?: readonly string[];
}

/**
 * Monta a lista de um alvo salvo antes dela existir. A marca "veio de magia" (que já caía quando a condição era tirada
 * à mão) diz o que ainda é de magia: o que não tem a marca conta como posto à mão. `antigos` na ordem em que entraram.
 */
export function deDadosAntigos(condicoes: readonly string[], condicoesMagia: readonly string[], antigos: readonly LancamentoAntigo[], agrava: Agrava): Sustento[] {
  const vivos = antigos.filter((a) => !a.desfeito);
  const marcadas = condicoesMagia.filter((c) => condicoes.includes(c));
  let l: Sustento[] = [];
  // o que uma cura tirou: quem sustentava fica guardado antes dela
  for (const a of vivos) {
    const tira = (a.removidas ?? []).filter((c) => !condicoes.includes(c));
    if (!tira.length) continue;
    for (const c of tira) {
      if (!a.removidasMagia?.includes(c)) {
        l.push({ quem: A_MAO, cadeia: [c] });
        continue;
      }
      const donos = vivos.filter((x) => x.pedidas.includes(c) || x.entraram.includes(c));
      if (donos.length) l.push(...donos.map((x) => ({ quem: x.quem, cadeia: [c] })));
      else if (!antigos.some((x) => x.desfeito && x.pedidas.includes(c))) l.push({ quem: DE_MAGIA, cadeia: [c] });
    }
    l.push({ quem: a.quem, tira });
  }
  for (const c of condicoes) if (!marcadas.includes(c)) l.push({ quem: A_MAO, cadeia: [c] });
  for (const a of vivos) {
    for (const p of a.pedidas) {
      const tentativa = acrescentar(l, a.quem, [p], agrava, a.agravaMagia);
      if (marcadas.includes(situacao(tentativa).itens[tentativa.length - 1].em!)) l = tentativa;
    }
    // subiu a partir de uma condição que já saiu: vale o que entrou
    const dela = condicoesDe(l, a.quem);
    for (const c of a.entraram) if (marcadas.includes(c) && !dela.includes(c)) l = [...l, { quem: a.quem, cadeia: [c] }];
  }
  const tem = situacao(l).condicoes;
  for (const c of marcadas) if (!tem.includes(c)) l = [...l, { quem: DE_MAGIA, cadeia: [c] }];
  return l;
}
