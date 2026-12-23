// Defesas efetivas de uma ficha e de uma ameaça (TS puro): efeitos estruturados + defesas estruturadas (ou o texto livre).
import { efeitosRacaAtivos } from './calculos';
import { defesasVazias, interpretarDefesas, juntarDefesas, tipoDeTexto, type Defesas, type OrigemEfeito, type RD, type TextoInterpretado } from './defesas';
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
  const l: Defesas[] = [deEfeitos(efeitosRacaAtivos(f, cat), 'raça', 'habilidade')];
  const poderes = [...f.poderesGerais, ...f.poderesConcedidos, ...f.poderesClasse.map((p) => p.id)];
  for (const id of new Set(poderes)) l.push(deEfeitos((cat.poderes[id] as { efeitos?: Efeito[] } | undefined)?.efeitos, id, 'habilidade'));
  for (const e of [f.armadura, f.escudo]) if (e) l.push(deEfeitos(cat.armaduras[e.id]?.efeitos, e.id, 'item'));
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
