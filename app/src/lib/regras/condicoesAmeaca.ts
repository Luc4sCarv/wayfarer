// As condições do TOKEN nos números de uma ameaça (TS puro). O bloco da ameaça guarda os números de base; cada token
// dela tem as próprias condições, então a conta é feita na hora, por token, e nada é gravado no bloco.
import { quadradosDe } from '../fichaUi';
import { textoDoAtaque, type AtaqueAmeaca, type DadosAmeaca } from './ameaca';
import { contaCondicoes, notaCondicao, rotuloCondicao, type Penalidade } from './condicoesConta';
import { comSinal, semAcento } from './formato';
import type { AtributoId, Catalogo } from './tipos';

type Cat = Pick<Catalogo, 'condicoes' | 'pericias'>;

export interface AmeacaNaConta {
  /** o bloco com os números já mudados (o mesmo objeto quando nada muda) */
  dados: DadosAmeaca;
  mudou: boolean;
  notaDefesa?: string;
  /** Caído: soma à Defesa conforme o ataque */
  caido: { corpo: number; distancia: number; condicao: string } | null;
  /** ataque da ameaça com o bônus desta conta (dano e crítico não mudam) */
  ataque: <T extends AtaqueAmeaca>(a: T, aDistancia: boolean) => { ataque: T; nota?: string };
  /** teste pelo nome que o bloco usa ("Iniciativa", "Fort", "Atletismo") */
  teste: (nome: string, bonus: string) => { bonus: string; nota?: string };
  /** teste de atributo: 1d20 + o valor do atributo, com a condição que vale para ele */
  testeAtributo: (atributo: AtributoId, valor: number) => { bonus: string; nota?: string };
  /** uma linha por número que mudou, para a dica na tela */
  linhas: string[];
}

const numero = (t: string) => {
  const n = Number(String(t).trim().replace('−', '-').replace(/^\+/, ''));
  return Number.isFinite(n) ? Math.trunc(n) : null;
};
const chave = (s: string) => semAcento(s).toLowerCase().trim();
const ABREVIADOS: Record<string, string> = { fort: 'fortitude', ref: 'reflexos', von: 'vontade' };
/** atributo do ataque: Luta usa Força; Pontaria, Destreza (o bloco não diz outro) */
const PERICIA_ATAQUE = (aDistancia: boolean): [string, AtributoId] => (aDistancia ? ['pontaria', 'des'] : ['luta', 'for']);

/** `livro` = "Seguir o livro à risca" da ameaça. */
export function ameacaComCondicoes(d: DadosAmeaca, ids: readonly string[], cat: Cat, livro = true): AmeacaNaConta {
  const c = contaCondicoes(ids, cat, livro);
  const linhas: string[] = [];
  const caido = c.caido && { corpo: c.caido.corpo.valor, distancia: c.caido.distancia.valor, condicao: rotuloCondicao(c.caido.corpo) };

  const somar = (bonus: string, p: Penalidade | null): { bonus: string; nota?: string } => {
    const n = p ? numero(bonus) : null;
    return p && n !== null ? { bonus: comSinal(n + p.valor), nota: notaCondicao(p) } : { bonus };
  };
  const teste: AmeacaNaConta['teste'] = (nome, bonus) => {
    const k = ABREVIADOS[chave(nome)] ?? chave(nome);
    // "Ofício (Alquimia)" é a perícia Ofício
    const p = cat.pericias.find((x) => chave(x.nome) === k) ?? cat.pericias.find((x) => k.startsWith(`${chave(x.nome)} (`));
    // perícia que o livro não tem: só o que vale para todas
    const r = somar(bonus, p ? c.pericia(p.id, p.atributo) : c.pericia('', 'car'));
    return k === 'reflexos' && c.falhaReflexos ? { ...r, nota: [r.nota, `${c.falhaReflexos}: falha automática`].filter(Boolean).join('; ') } : r;
  };
  const testeAtributo: AmeacaNaConta['testeAtributo'] = (atributo, valor) => somar(comSinal(valor), c.testeAtributo(atributo));
  const ataque: AmeacaNaConta['ataque'] = (a, aDistancia) => {
    const [pericia, atributo] = PERICIA_ATAQUE(aDistancia);
    const r = somar(a.bonus, c.ataque(pericia, atributo, !aDistancia));
    if (!r.nota) return { ataque: a };
    return { ataque: { ...a, bonus: r.bonus, texto: textoDoAtaque({ ...a, bonus: r.bonus }) }, nota: r.nota };
  };

  const notaDefesa = c.defesa ? notaCondicao(c.defesa) : undefined;
  if (notaDefesa) linhas.push(`Defesa: ${notaDefesa}`);
  if (caido) linhas.push(`Defesa (${caido.condicao}): −5 contra corpo a corpo, +5 contra à distância`);

  const cabecalho = { iniciativa: 'Iniciativa', percepcao: 'Percepção', fortitude: 'Fortitude', reflexos: 'Reflexos', vontade: 'Vontade' } as const;
  const testes = {} as Record<keyof typeof cabecalho, string>;
  for (const k of Object.keys(cabecalho) as (keyof typeof cabecalho)[]) {
    const r = teste(cabecalho[k], d[k]);
    testes[k] = r.bonus;
    if (r.nota) linhas.push(`${cabecalho[k]}: ${r.nota}`);
  }
  const pericias = d.pericias.map((p) => {
    const r = teste(p.nome, p.bonus);
    if (r.nota) linhas.push(`${p.nome}: ${r.nota}`);
    return r.bonus === p.bonus ? p : { ...p, bonus: r.bonus };
  });
  const lista = (xs: AtaqueAmeaca[], aDistancia: boolean) =>
    xs.map((a) => {
      const r = ataque(a, aDistancia);
      if (r.nota) linhas.push(`Ataque com ${a.nome}: ${r.nota}`);
      return r.ataque;
    });
  const corpoACorpo = lista(d.corpoACorpo, false);
  const aDistancia = lista(d.aDistancia, true);

  // "9m (6q), voo 12m (8q)": todas as formas de deslocamento do texto
  let condDesloc = '';
  const deslocamento = d.deslocamento.replace(/(\d+(?:[.,]\d+)?)(\s*m\b)(\s*\(\s*\d+(?:[.,]\d+)?\s*q\s*\))?/g, (tudo, m: string, unidade: string, quadrados?: string) => {
    const q = c.deslocamento(Number(m.replace(',', '.')));
    if (!q) return tudo;
    condDesloc = q.condicao;
    const v = m.includes(',') ? String(q.total).replace('.', ',') : String(q.total);
    return `${v}${unidade}${quadrados ? ` (${quadradosDe(q.total)}q)` : ''}`;
  });
  if (condDesloc) linhas.push(`Deslocamento: ${condDesloc}`);

  const mudou = linhas.length > 0;
  return {
    dados: mudou ? { ...d, defesa: d.defesa + (c.defesa?.valor ?? 0), ...testes, pericias, corpoACorpo, aDistancia, deslocamento } : d,
    mudou,
    ...(notaDefesa ? { notaDefesa } : {}),
    caido,
    ataque,
    teste,
    testeAtributo,
    linhas,
  };
}
