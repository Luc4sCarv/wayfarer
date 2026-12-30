// Pastas do menu de Fichas (personagens e ameaças): guardadas à parte, as fichas e ameaças não mudam. TypeScript puro.
import { doSistema } from './sistemaAtivo';

export interface Pasta {
  id: string;
  nome: string;
  /** pasta de cima (ausente = raiz) */
  pai?: string;
}
export interface Arvore {
  pastas: Pasta[];
  /** item -> pasta (ausente = "Sem pasta") */
  itens: Record<string, string>;
  /** pastas recolhidas */
  fechadas: string[];
  ordem: 'recentes' | 'nome' | 'nivel';
}

export const arvoreVazia = (): Arvore => ({ pastas: [], itens: {}, fechadas: [], ordem: 'recentes' });
export const novoIdPasta = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function criarPasta(a: Arvore, nome: string, pai?: string, id = novoIdPasta()): Arvore {
  const n = nome.trim().slice(0, 60);
  if (!n) return a;
  return { ...a, pastas: [...a.pastas, { id, nome: n, ...(pai && a.pastas.some((p) => p.id === pai) ? { pai } : {}) }] };
}
export function renomearPasta(a: Arvore, id: string, nome: string): Arvore {
  const n = nome.trim().slice(0, 60);
  return n ? { ...a, pastas: a.pastas.map((p) => (p.id === id ? { ...p, nome: n } : p)) } : a;
}
/** Exclui só a pasta: o que estava nela volta para "Sem pasta" e as subpastas sobem para a raiz. Nada é apagado junto. */
export function excluirPasta(a: Arvore, id: string): Arvore {
  return {
    ...a,
    pastas: a.pastas.filter((p) => p.id !== id).map((p) => (p.pai === id ? { id: p.id, nome: p.nome } : p)),
    itens: Object.fromEntries(Object.entries(a.itens).filter(([, v]) => v !== id)),
    fechadas: a.fechadas.filter((x) => x !== id),
  };
}
export function moverItem(a: Arvore, item: string, pasta: string | null): Arvore {
  const itens = { ...a.itens };
  if (pasta && a.pastas.some((p) => p.id === pasta)) itens[item] = pasta;
  else delete itens[item];
  return { ...a, itens };
}
/** `id` e todas as subpastas. */
export function descendentes(a: Arvore, id: string): string[] {
  return [id, ...a.pastas.filter((p) => p.pai === id).flatMap((p) => descendentes(a, p.id))];
}
export function moverPasta(a: Arvore, id: string, pai: string | null): Arvore {
  if (pai && descendentes(a, id).includes(pai)) return a; // não entra em si mesma
  return { ...a, pastas: a.pastas.map((p) => (p.id === id ? { id: p.id, nome: p.nome, ...(pai && a.pastas.some((x) => x.id === pai) ? { pai } : {}) } : p)) };
}
export const alternarPasta = (a: Arvore, id: string): Arvore => ({ ...a, fechadas: a.fechadas.includes(id) ? a.fechadas.filter((x) => x !== id) : [...a.fechadas, id] });

/** Lê com tolerância: lixo some, ciclos são cortados. */
export function arvoreDeJson(v: unknown): Arvore {
  const o = (v && typeof v === 'object' ? v : {}) as Partial<Arvore>;
  const vistos = new Set<string>();
  let pastas: Pasta[] = (Array.isArray(o.pastas) ? o.pastas : []).filter((p): p is Pasta => {
    if (!p || typeof p.id !== 'string' || !p.id || typeof p.nome !== 'string' || vistos.has(p.id)) return false;
    vistos.add(p.id);
    return true;
  });
  pastas = pastas.map((p) => {
    let x: Pasta | undefined = p;
    const passou = new Set<string>();
    while (x?.pai && !passou.has(x.id)) {
      passou.add(x.id);
      x = pastas.find((y) => y.id === x!.pai);
    }
    return p.pai && vistos.has(p.pai) && !(x && passou.has(x.id)) ? { id: p.id, nome: p.nome, pai: p.pai } : { id: p.id, nome: p.nome };
  });
  const itens = Object.fromEntries(Object.entries(o.itens && typeof o.itens === 'object' ? o.itens : {}).filter(([, p]) => typeof p === 'string' && vistos.has(p)));
  return {
    pastas,
    itens,
    fechadas: (Array.isArray(o.fechadas) ? o.fechadas : []).filter((x) => vistos.has(x)),
    ordem: o.ordem === 'nome' || o.ordem === 'nivel' ? o.ordem : 'recentes',
  };
}

export const CH_PASTAS = doSistema('wayfarer-pastas-v1');
export interface MenuFichas {
  aba: 'personagens' | 'ameacas';
  personagens: Arvore;
  ameacas: Arvore;
}
export function carregarMenu(): MenuFichas {
  try {
    const v = JSON.parse(localStorage.getItem(CH_PASTAS) ?? '{}');
    return { aba: v.aba === 'ameacas' ? 'ameacas' : 'personagens', personagens: arvoreDeJson(v.personagens), ameacas: arvoreDeJson(v.ameacas) };
  } catch {
    return { aba: 'personagens', personagens: arvoreVazia(), ameacas: arvoreVazia() };
  }
}
export function salvarMenu(m: MenuFichas): void {
  try {
    localStorage.setItem(CH_PASTAS, JSON.stringify(m));
  } catch {
    /* cheio ou bloqueado: as pastas só não são lembradas */
  }
}

// ---------- pastas das ameaças dentro da mesa (uma árvore por campanha, no mesmo formato) ----------
export const chavePastasMesa = (mesaId: string) => `wayfarer-pastas-ameacas-mesa-${mesaId}`;
export function carregarPastasMesa(mesaId: string): Arvore {
  try {
    const v = JSON.parse(localStorage.getItem(chavePastasMesa(mesaId)) ?? '{}');
    // sem escolha salva, a lista da mesa sai por nome
    return { ...arvoreDeJson(v), ...(v?.ordem ? {} : { ordem: 'nome' as const }) };
  } catch {
    return { ...arvoreVazia(), ordem: 'nome' };
  }
}
export function salvarPastasMesa(mesaId: string, a: Arvore): void {
  try {
    localStorage.setItem(chavePastasMesa(mesaId), JSON.stringify(a));
  } catch {
    /* cheio ou bloqueado: as pastas só não são lembradas */
  }
}
/**
 * Cópias vindas da biblioteca levam a pasta junto: cada par [id na origem, id da cópia] entra na pasta de mesmo caminho
 * (nomes) no destino, criada se faltar. Item sem pasta na origem fica solto.
 */
export function trazerPastas(destino: Arvore, origem: Arvore, pares: [string, string][], novoId: () => string = novoIdPasta): Arvore {
  let a = destino;
  const garantir = (id: string, vistos = new Set<string>()): string | undefined => {
    const p = origem.pastas.find((x) => x.id === id);
    if (!p || vistos.has(id)) return undefined;
    vistos.add(id);
    const pai = p.pai ? garantir(p.pai, vistos) : undefined;
    const ja = a.pastas.find((x) => x.nome === p.nome && (x.pai ?? undefined) === pai);
    if (ja) return ja.id;
    const nova = novoId();
    a = criarPasta(a, p.nome, pai, nova);
    return nova;
  };
  for (const [de, para] of pares) {
    const pasta = origem.itens[de] ? garantir(origem.itens[de]) : undefined;
    if (pasta) a = moverItem(a, para, pasta);
  }
  return a;
}
