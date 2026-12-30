import { poderDaComplicacao } from './regrasDosLivros';
// Defesas efetivas de uma ficha e de uma ameaça (TS puro): efeitos estruturados + defesas estruturadas (ou o texto livre).
import { calcular, efeitosRacaAtivos } from './calculos';
import { defesasVazias, interpretarDefesas, juntarDefesas, tipoDeTexto, type Defesas, type OrigemEfeito, type RD, type TextoInterpretado } from './defesas';
import { especificoDe } from './magicos';
import type { Catalogo, Efeito, Ficha } from './tipos';

export interface DefesasEfetivas {
  defesas: Defesas;
  /** texto livre que não foi interpretado (mostrar, nunca adivinhar) */
  naoInterpretado: string[];
}

/** Só `reducao_dano` e `imunidade` estruturados. Imunidades que não são tipo de dano (veneno, cansaço...) não mexem no dano. */
function deEfeitos(efeitos: readonly Efeito[] | undefined, fonte: string, origem: OrigemEfeito): Defesas {
  const d = defesasVazias();
  for (const e of efeitos ?? []) {
    if (e.condicao) continue;
    if (e.tipo === 'reducao_dano' && typeof e.valor === 'number') {
      const dano = String(e.dano ?? 'geral');
      const tipo = tipoDeTexto(dano);
      if (dano === 'geral' || tipo) d.rd.push({ valor: e.valor, tipos: tipo ? [tipo] : [], exceto: [], fonte, ...(origem !== 'habilidade' ? { origem } : {}) });
    } else if (e.tipo === 'imunidade') {
      const alvo = String(e.alvo ?? '');
      const tipo = tipoDeTexto(alvo);
      if (tipo) d.imunidades.push(tipo);
      else if (/critico/i.test(alvo)) d.imuneCriticos = true;
    }
  }
  return d;
}

/** Texto livre dos quatro campos da ficha, interpretado. */
export function textoDaFicha(f: Ficha): TextoInterpretado {
  const l = [
    interpretarDefesas(f.reducaoDano, 'rd'),
    interpretarDefesas(f.imunidades, 'imunidades'),
    interpretarDefesas(f.vulnerabilidades, 'vulnerabilidades'),
    interpretarDefesas(f.resistencias, 'livre'),
  ];
  return { defesas: juntarDefesas(...l.map((x) => x.defesas)), naoInterpretado: l.flatMap((x) => x.naoInterpretado) };
}

const igual = (a: RD, b: RD) => a.valor === b.valor && a.tipos.join() === b.tipos.join() && a.exceto.join() === b.exceto.join();

/** RD que as condições marcadas dão (Petrificado). Com "Seguir o livro à risca" desligado, o chamador não usa. */
export function defesasDasCondicoes(ids: readonly string[], cat: Pick<Catalogo, 'condicoes'>): Defesas {
  return juntarDefesas(...ids.map((id) => deEfeitos(cat.condicoes[id]?.efeitos, id, 'magia')));
}

/** RD/imunidades que a ficha ganha sozinha: raça, poderes com efeito estruturado, armadura/escudo e condições ativas. */
export function defesasAutomaticas(f: Ficha, cat: Catalogo): Defesas {
  // o que é da F2b e das classes vem da conta da ficha (fórmulas, botões e só com o aceite)
  const antigos = (e: Efeito[] | undefined) => e?.filter((x) => x.regra !== 'f2b' && x.regra !== 'classes' && (x.regra !== 'ate-classes' || f.classesNaConta !== true));
  const l: Defesas[] = [deEfeitos(antigos(efeitosRacaAtivos(f, cat)), 'raça', 'habilidade')];
  if (f.poderesNaConta === true || f.classesNaConta === true) {
    const { rd, imunidades } = calcular(f, cat).poderes;
    for (const x of rd) l.push(deEfeitos([{ tipo: 'reducao_dano', valor: x.valor, ...(x.dano ? { dano: x.dano } : {}) }], x.fonte, 'habilidade'));
    for (const x of imunidades) l.push(deEfeitos([{ tipo: 'imunidade', alvo: x.alvo }], x.fonte, 'habilidade'));
  }
  // encantos, itens específicos e acessórios (F2e): a conta é a dos itens em uso
  if (f.itensNaConta === true && f.magicosNaConta === true) {
    for (const x of calcular(f, cat).rdMagicos ?? []) l.push(deEfeitos([{ tipo: 'reducao_dano', valor: x.valor, ...(x.dano ? { dano: x.dano } : {}) }], x.fonte, 'item'));
  }
  const poderes = [...f.poderesGerais, ...f.poderesConcedidos, ...f.poderesClasse.map((p) => p.id), poderDaComplicacao(f, cat) ?? ''];
  for (const id of new Set(poderes.filter(Boolean))) l.push(deEfeitos(antigos((cat.poderes[id] as { efeitos?: Efeito[] } | undefined)?.efeitos), id, 'habilidade'));
  for (const e of [f.armadura, f.escudo]) {
    const peca = e && !e.guardado ? cat.armaduras[e.id] : undefined;
    if (!peca) continue;
    l.push(deEfeitos(peca.efeitos, e!.id, 'item'));
    // adamante e gelo eterno na armadura ou no escudo dão RD (só com os itens na conta)
    if (f.itensNaConta !== true) continue;
    const tipo = peca.tipo === 'escudo' ? 'escudo' : `armadura_${peca.tipo}`;
    // o item específico já vem com as melhorias dele (o Baluarte anão é de adamante)
    const especifico = f.magicosNaConta === true ? especificoDe(cat, e!.id, e!.mods) : undefined;
    for (const m of new Set([...(Array.isArray(e!.mods) ? e!.mods : []), ...(especifico?.melhorias ?? [])])) {
      const efeitos = cat.melhorias[m]?.efeitos?.filter((x) => !Array.isArray(x.somente) || x.somente.includes(tipo));
      l.push(deEfeitos(efeitos, `${especifico?.nome ?? peca.nome} (${cat.melhorias[m]?.nome})`, 'item'));
    }
  }
  if (f.livroARisca !== false) l.push(defesasDasCondicoes(f.condicoes, cat));
  return juntarDefesas(...l);
}

/**
 * Defesas da ficha. Com `ficha.defesas` definido, ele substitui o texto livre (que continua guardado);
 * sem ele, vale o que der para interpretar do texto.
 */
export function defesasDaFicha(f: Ficha, cat: Catalogo): DefesasEfetivas {
  const auto = defesasAutomaticas(f, cat);
  if (f.defesas) return { defesas: juntarDefesas(auto, f.defesas), naoInterpretado: [] };
  const t = textoDaFicha(f);
  // o que foi digitado igual a um efeito automático é a mesma coisa anotada à mão: não soma duas vezes
  const rd = t.defesas.rd.filter((r) => !auto.rd.some((a) => igual(a, r)));
  return { defesas: juntarDefesas(auto, { ...t.defesas, rd }), naoInterpretado: t.naoInterpretado };
}

/** Defesas da ameaça: estruturadas se houver; senão o que der para interpretar do texto. */
export function defesasDaAmeaca(d: { defesas?: Defesas; resistencias: string }): DefesasEfetivas {
  if (d.defesas) return { defesas: d.defesas, naoInterpretado: [] };
  return interpretarDefesas(d.resistencias, 'livre');
}
