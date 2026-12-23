// "Desfazer" do mestre para o que não é desenho nem névoa: token/peça apagada (e o alinhamento do mapa, em alinharPagina.ts).
import type { CamadaId, EstadoPaginas, ObjetoMapa, Pagina } from './paginas';

export interface Removido {
  camada: keyof Pagina['objetos'];
  indice: number;
  objeto: ObjetoMapa;
}

const CAMADAS_OBJ = ['tokens', 'mestre', 'frente'] as const satisfies readonly CamadaId[];

/** O que sumiu de uma página entre dois estados (a página em si continua existindo e o objeto não foi para outra). */
export function objetosRemovidos(antes: EstadoPaginas, depois: EstadoPaginas): { paginaId: string; removidos: Removido[] }[] {
  const vivos = new Set<string>();
  for (const p of depois.paginas) for (const c of CAMADAS_OBJ) for (const o of p.objetos[c]) vivos.add(o.id);
  const saida: { paginaId: string; removidos: Removido[] }[] = [];
  for (const p of antes.paginas) {
    if (!depois.paginas.some((x) => x.id === p.id)) continue;
    const removidos: Removido[] = [];
    for (const c of CAMADAS_OBJ) p.objetos[c].forEach((objeto, indice) => { if (!vivos.has(objeto.id)) removidos.push({ camada: c, indice, objeto }); });
    if (removidos.length) saida.push({ paginaId: p.id, removidos });
  }
  return saida;
}

export function restaurarObjetos(p: Pagina, removidos: readonly Removido[]): Pagina {
  const objetos = { tokens: [...p.objetos.tokens], mestre: [...p.objetos.mestre], frente: [...p.objetos.frente] };
  const vivos = new Set([...objetos.tokens, ...objetos.mestre, ...objetos.frente].map((o) => o.id));
  for (const r of [...removidos].sort((a, b) => a.indice - b.indice)) {
    if (!vivos.has(r.objeto.id)) objetos[r.camada].splice(r.indice, 0, r.objeto);
  }
  return { ...p, objetos };
}

/**
 * Entradas da iniciativa que ficaram sem peça ao apagar `removidos`: pelo id do token, pelo jogador dono (se não sobrou
 * outro token dele) ou, nas digitadas à mão (sem token nem dono), pelo nome (se não sobrou outro token com ele).
 */
export function entradasPresas<E extends { nome: string; token?: string | null; dono?: string | null }>(
  entradas: readonly E[],
  removidos: readonly Removido[],
  restantes: readonly { nome: string; dono?: string | null }[],
): E[] {
  return entradas.filter((e) =>
    removidos.some(({ objeto }) =>
      e.token === objeto.id ||
      (!!e.dono && 'dono' in objeto && objeto.dono === e.dono && !restantes.some((t) => t.dono === e.dono)) ||
      (!e.token && !e.dono && 'nome' in objeto && objeto.nome === e.nome && !restantes.some((t) => t.nome === e.nome)),
    ),
  );
}
