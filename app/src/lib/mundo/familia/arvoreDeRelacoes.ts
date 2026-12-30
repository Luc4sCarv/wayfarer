// A árvore de relações: uma entrada no centro e, em volta, tudo o que se liga a ela, passo a passo. TS puro: quem aparece,
// quem é galho de quem e onde cada cartão fica. As ligações são as mesmas da Biblioteca.
import { PROPRIA, type Ponta } from '../relacoes';

export const CARTAO_REL = { w: 186, h: 58 } as const;
const PASSO_X = CARTAO_REL.w + 200;
const PASSO_Y = CARTAO_REL.h + 20;
/** mais que isto não se lê (e pesa num PC fraco) */
export const MAXIMO_NA_ARVORE = 400;

export interface VistaDaArvore {
  raiz: string;
  passos: number;
  fora: readonly string[];
  abertos: readonly string[];
  fechados: readonly string[];
  lugares: Readonly<Record<string, readonly [number, number]>>;
}
export interface NoDaArvore {
  id: string;
  nivel: number;
  pai: string | null;
  /** o meio do cartão; o centro da árvore é 0,0 */
  x: number;
  y: number;
  filhos: string[];
  aberto: boolean;
  /** quantos ligados a ele não estão à vista */
  escondidos: number;
}
export interface LinhaDaArvore {
  a: string;
  b: string;
  /** o que liga os dois, visto de `a` */
  pontas: Ponta[];
  /** falso: os dois já estavam na árvore por outro caminho */
  galho: boolean;
}
export interface ArvoreMontada {
  nos: Map<string, NoDaArvore>;
  linhas: LinhaDaArvore[];
}

/** O que os filtros ligam e desligam: o tipo, ou o nome quando foi escrito só para uma ligação. */
export const chaveDaRelacao = (r: Ponta['rel']) => (r.tipo === PROPRIA ? `${PROPRIA}:${r.rotulo ?? ''}` : r.tipo);

export function montarArvore(relacoes: ReadonlyMap<string, Ponta[]>, v: VistaDaArvore): ArvoreMontada {
  const [fora, abertos, fechados] = [new Set(v.fora), new Set(v.abertos), new Set(v.fechados)];
  const deles = new Map<string, Map<string, Ponta[]>>();
  const vizinhos = (id: string) => {
    let m = deles.get(id);
    if (!m) {
      m = new Map();
      for (const p of relacoes.get(id) ?? []) {
        if (fora.has(chaveDaRelacao(p.rel))) continue;
        const l = m.get(p.outro.id);
        if (l) l.push(p);
        else m.set(p.outro.id, [p]);
      }
      deles.set(id, m);
    }
    return m;
  };
  const nos = new Map<string, NoDaArvore>();
  const por = (id: string, nivel: number, pai: string | null) => nos.set(id, { id, nivel, pai, x: 0, y: 0, filhos: [], aberto: abertos.has(id) || (nivel < v.passos && !fechados.has(id)), escondidos: 0 });
  por(v.raiz, 0, null);
  const fila = [v.raiz];
  for (let i = 0; i < fila.length; i++) {
    const no = nos.get(fila[i])!;
    if (!no.aberto) continue;
    // os do mesmo tipo juntos, cada tipo por nome
    const l = [...vizinhos(no.id)].filter(([id]) => !nos.has(id)).sort(([, a], [, b]) => a[0].rotulo.localeCompare(b[0].rotulo, 'pt') || a[0].outro.nome.localeCompare(b[0].outro.nome, 'pt'));
    for (const [id] of l) {
      if (nos.size >= MAXIMO_NA_ARVORE) break;
      por(id, no.nivel + 1, no.id);
      no.filhos.push(id);
      fila.push(id);
    }
  }
  const linhas: LinhaDaArvore[] = [];
  for (const no of nos.values()) {
    for (const [id, pontas] of vizinhos(no.id)) {
      const outro = nos.get(id);
      if (!outro) no.escondidos++;
      else if (outro.pai === no.id) linhas.push({ a: no.id, b: id, pontas, galho: true });
      else if (no.pai !== id && no.id < id) linhas.push({ a: no.id, b: id, pontas, galho: false });
    }
  }

  // ---- onde cada um fica: metade dos galhos de cada lado do centro ----
  const folhas = (id: string): number => nos.get(id)!.filhos.reduce((s, f) => s + folhas(f), 0) || 1;
  const andar = (id: string, lado: 1 | -1, topo: number, [dx, dy]: readonly [number, number]): number => {
    const no = nos.get(id)!;
    const [mx, my] = v.lugares[id] ?? [0, 0];
    // quem está mais longe acompanha o cartão que foi arrastado
    const meu: [number, number] = [dx + mx, dy + my];
    let y = topo;
    const centros = no.filhos.map((f) => {
      const c = andar(f, lado, y, meu);
      y += folhas(f) * PASSO_Y;
      return c;
    });
    const centro = centros.length ? (centros[0] + centros.at(-1)!) / 2 : topo + PASSO_Y / 2;
    no.x = lado * no.nivel * PASSO_X + meu[0];
    no.y = centro + meu[1];
    return centro;
  };
  const raiz = nos.get(v.raiz)!;
  const total = folhas(v.raiz);
  // poucos cabem de um lado só; senão, o corte que deixa os dois lados mais parecidos
  let corte = raiz.filhos.length;
  if (total > 4) {
    let soma = 0;
    let melhor = total;
    raiz.filhos.forEach((f, i) => {
      soma += folhas(f);
      const maior = Math.max(soma, total - soma);
      if (maior < melhor) [melhor, corte] = [maior, i + 1];
    });
  }
  const [direita, esquerda] = [raiz.filhos.slice(0, corte), raiz.filhos.slice(corte)];
  for (const [lista, lado] of [[direita, 1], [esquerda, -1]] as const) {
    let y = (-lista.reduce((s, f) => s + folhas(f), 0) * PASSO_Y) / 2;
    for (const f of lista) {
      andar(f, lado, y, [0, 0]);
      y += folhas(f) * PASSO_Y;
    }
  }
  return { nos, linhas };
}

/** Por onde a linha passa e onde o nome dela fica (`lado`: o nome termina ali, à esquerda ou à direita; 0 = centrado). */
export function caminhoDaLinha(a: Pick<NoDaArvore, 'x' | 'y'>, b: Pick<NoDaArvore, 'x' | 'y'>, galho: boolean): { d: string; x: number; y: number; lado: -1 | 0 | 1 } {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  if (galho && Math.abs(dx) > CARTAO_REL.w) {
    const s = dx > 0 ? 1 : -1;
    const [x0, x1] = [a.x + (s * CARTAO_REL.w) / 2, b.x - (s * CARTAO_REL.w) / 2];
    const m = (x0 + x1) / 2;
    // o nome fica perto do cartão de fora, onde as linhas já se separaram
    return { d: `M${x0} ${a.y}C${m} ${a.y} ${m} ${b.y} ${x1} ${b.y}`, x: x1 - s * 9, y: b.y - dy * 0.02, lado: s };
  }
  // por trás dos cartões, com uma barriga para não esconder o galho reto
  const n = Math.hypot(dx, dy) || 1;
  const k = galho ? 0 : Math.min(60, n * 0.15);
  const [mx, my] = [(a.x + b.x) / 2 - (dy / n) * k, (a.y + b.y) / 2 + (dx / n) * k];
  return { d: `M${a.x} ${a.y}Q${2 * mx - (a.x + b.x) / 2} ${2 * my - (a.y + b.y) / 2} ${b.x} ${b.y}`, x: mx, y: my, lado: 0 };
}
