// Documentos do Mundos entregues na mesa. Vão pelo mesmo caminho dos arquivos enviados (protocolo v22); o começo do id diz
// ao computador do jogador que é para abrir na tela (a mesa de quem tem versão antiga só põe na galeria). TS puro.
const COMECO = 'doc-';
export const novoIdDeDocumento = () => `${COMECO}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 9)}`;
export const ehDocumento = (id: string) => id.startsWith(COMECO);

/** o que este jogador já abriu (não abre de novo ao reconectar) e já guardou na galeria dele */
export interface Vistos {
  ids: string[];
  marcas: string[];
}
const MAX = 400;
type Armazem = Pick<Storage, 'getItem' | 'setItem'>;
const chave = (perfil: string) => `wayfarer-documentos-vistos-v1:${perfil}`;
const textos = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(-MAX) : []);
export function carregarVistos(perfil: string, a: Armazem = localStorage): Vistos {
  try {
    const o = JSON.parse(a.getItem(chave(perfil)) ?? '{}');
    return { ids: textos(o?.ids), marcas: textos(o?.marcas) };
  } catch {
    return { ids: [], marcas: [] };
  }
}
/** Marca um id ou um conteúdo; `false` = já estava. */
export function marcarDocumento(perfil: string, tipo: keyof Vistos, valor: string, a: Armazem = localStorage): boolean {
  const v = carregarVistos(perfil, a);
  if (v[tipo].includes(valor)) return false;
  try {
    a.setItem(chave(perfil), JSON.stringify({ ...v, [tipo]: [...v[tipo], valor].slice(-MAX) }));
  } catch {
    /* sem espaço: pode abrir de novo na próxima vez */
  }
  return true;
}

// ---------- várias páginas ----------
// Cada página vai como uma imagem, com "(2 de 3)" no nome: quem tem versão antiga recebe todas, uma depois da outra.
export const nomeDaPagina = (nome: string, n: number, de: number) => (de > 1 ? `${nome.slice(0, 66)} (${n} de ${de})` : nome);
export function paginaDoNome(nome: string): { base: string; n: number; de: number } {
  const m = /^(.*) \((\d{1,3}) de (\d{1,3})\)$/.exec(nome);
  const n = Number(m?.[2]), de = Number(m?.[3]);
  return m && n >= 1 && n <= de ? { base: m[1], n, de } : { base: nome, n: 1, de: 1 };
}
/** Para as listas: as páginas de um documento viram uma linha só (no lugar da primeira que aparece), na ordem. */
export function juntarPaginas<T extends { id: string; nome: string }>(lista: readonly T[]): { nome: string; de: number; itens: T[] }[] {
  const grupos: { nome: string; de: number; itens: T[] }[] = [];
  for (const x of lista) {
    const p = ehDocumento(x.id) ? paginaDoNome(x.nome) : { base: x.nome, n: 1, de: 1 };
    // outro documento com o mesmo nome repete o número da página: é outra linha
    const g = p.de > 1 ? grupos.find((y) => y.nome === p.base && y.de === p.de && !y.itens.some((z) => z.nome === x.nome)) : undefined;
    if (g) g.itens.push(x);
    else grupos.push({ nome: p.base, de: p.de, itens: [x] });
  }
  for (const g of grupos) if (g.de > 1) g.itens.sort((a, b) => paginaDoNome(a.nome).n - paginaDoNome(b.nome).n);
  return grupos;
}
/** O primeiro documento da fila com todas as páginas dele que já chegaram, na ordem. */
export function primeiroDaFila<T extends { nome: string }>(fila: readonly T[]): T[] {
  if (!fila.length) return [];
  const a = paginaDoNome(fila[0].nome);
  if (a.de < 2) return [fila[0]];
  const por = new Map<number, T>();
  for (const x of fila) {
    const p = paginaDoNome(x.nome);
    if (p.base === a.base && p.de === a.de && !por.has(p.n)) por.set(p.n, x);
  }
  return [...por].sort((x, y) => x[0] - y[0]).map((x) => x[1]);
}
