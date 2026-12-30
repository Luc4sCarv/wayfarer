// A árvore genealógica: desenhada a partir das relações de família da Biblioteca (só entre personagens). TS puro:
// quem é de quem, o que mostrar, onde cada pessoa fica e por onde passam as linhas. Cada pessoa aparece uma vez só.
import { CORES_ETIQUETA, type Entrada, type Mundo } from './modelo';
import { ligarEntradas, type Pedido } from './relacoes';

export interface Laco {
  /** a relação gravada e a entrada que a guarda */
  rel: string;
  dono: string;
  secreto: boolean;
}
export interface Filiacao extends Laco {
  pai: string;
  filho: string;
  adotivo: boolean;
}
export type TipoPar = 'casado' | 'ex-casado' | 'noivo';
export interface Par extends Laco {
  a: string;
  b: string;
  tipo: TipoPar;
}
export interface Irmandade extends Laco {
  a: string;
  b: string;
  meio: boolean;
  gemeos?: true;
}
export interface Parentesco extends Laco {
  a: string;
  b: string;
  tipo: TipoParente;
}
/** Parentes ditos direto: quantas gerações acima fica quem tem a relação, e o nome na linha. */
const PARENTES = {
  avo: [2, 'avô ou avó'], tio: [1, 'tio ou tia'], primo: [0, 'primos'], bisavo: [3, 'bisavô ou bisavó'], ancestral: [4, 'antepassado'],
  sogro: [1, 'sogro ou sogra'], cunhado: [0, 'cunhados'], padrinho: [1, 'padrinho ou madrinha'], padrasto: [1, 'padrasto ou madrasta'], tutor: [1, 'tutor ou tutora'],
} as const;
export type TipoParente = keyof typeof PARENTES;
const ehParente = (t: string): t is TipoParente => Object.hasOwn(PARENTES, t);
export interface Familias {
  /** ids dos personagens vivos (fora da lixeira) */
  pessoas: Set<string>;
  filiacoes: Filiacao[];
  pares: Par[];
  irmaos: Irmandade[];
  parentes: Parentesco[];
}

const PESO_PAR: Record<TipoPar, number> = { casado: 3, noivo: 2, 'ex-casado': 1 };
const dupla = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/** `publica`: sem os personagens secretos e sem os laços que só o mestre sabe. */
export function familias(entradas: ReadonlyMap<string, Entrada>, publica = false): Familias {
  const vale = (e: Entrada | undefined): e is Entrada => !!e && !e.apagadaEm && e.tipo === 'personagem' && !(publica && e.soMestre);
  const pessoas = new Set<string>();
  const filiacoes = new Map<string, Filiacao>();
  const pares = new Map<string, Par>();
  const irmaos = new Map<string, Irmandade>();
  const parentes = new Map<string, Parentesco>();
  for (const e of entradas.values()) {
    if (!vale(e)) continue;
    pessoas.add(e.id);
    for (const r of e.relacoes) {
      if (r.para === e.id || (publica && r.mestre) || !vale(entradas.get(r.para))) continue;
      const laco = { rel: r.id, dono: e.id, secreto: !!r.mestre };
      if (r.tipo === 'pai' || r.tipo === 'criacao') {
        const k = `${e.id}>${r.para}`;
        const ja = filiacoes.get(k);
        // repetida (ou de sangue e de criação ao mesmo tempo): vale uma, a de sangue
        if (!ja || (ja.adotivo && r.tipo === 'pai')) filiacoes.set(k, { ...laco, pai: e.id, filho: r.para, adotivo: r.tipo === 'criacao' });
      } else if (r.tipo === 'casado' || r.tipo === 'ex-casado' || r.tipo === 'noivo') {
        const k = dupla(e.id, r.para);
        const ja = pares.get(k);
        if (!ja || PESO_PAR[r.tipo] > PESO_PAR[ja.tipo]) pares.set(k, { ...laco, a: e.id, b: r.para, tipo: r.tipo });
      } else if (r.tipo === 'irmao' || r.tipo === 'meio-irmao' || r.tipo === 'gemeo') {
        const k = dupla(e.id, r.para);
        if (!irmaos.has(k) || r.tipo === 'gemeo') irmaos.set(k, { ...laco, a: e.id, b: r.para, meio: r.tipo === 'meio-irmao', ...(r.tipo === 'gemeo' ? { gemeos: true as const } : {}) });
      } else if (ehParente(r.tipo)) {
        const k = `${r.tipo}:${PARENTES[r.tipo][0] === 0 ? dupla(e.id, r.para) : `${e.id}>${r.para}`}`;
        if (!parentes.has(k)) parentes.set(k, { ...laco, a: e.id, b: r.para, tipo: r.tipo });
      }
    }
  }
  return { pessoas, filiacoes: [...filiacoes.values()], pares: [...pares.values()], irmaos: [...irmaos.values()], parentes: [...parentes.values()] };
}

const arestas = (f: Familias): [string, string][] => [
  ...f.filiacoes.map((x): [string, string] => [x.pai, x.filho]),
  ...f.pares.map((x): [string, string] => [x.a, x.b]),
  ...f.irmaos.map((x): [string, string] => [x.a, x.b]),
  ...f.parentes.map((x): [string, string] => [x.a, x.b]),
];
/** quem tem algum laço de família */
export const comFamilia = (f: Familias) => new Set(arestas(f).flat());

function vizinhos(f: Familias): Map<string, string[]> {
  const v = new Map<string, string[]>();
  const por = (a: string, b: string) => {
    const l = v.get(a);
    if (l) l.push(b);
    else v.set(a, [b]);
  };
  for (const [a, b] of arestas(f)) {
    por(a, b);
    por(b, a);
  }
  return v;
}
/** quem se alcança a partir de `id` em até `passos` laços (sem limite = a família toda) */
export function perto(f: Familias, id: string, passos = Infinity): Set<string> {
  const v = vizinhos(f);
  const vistos = new Set([id]);
  let borda = [id];
  for (let n = 0; n < passos && borda.length; n++) {
    const proxima: string[] = [];
    for (const a of borda) for (const b of v.get(a) ?? []) if (!vistos.has(b)) { vistos.add(b); proxima.push(b); }
    borda = proxima;
  }
  return vistos;
}

const agrupar = <T>(l: readonly T[], chave: (x: T) => string) => {
  const m = new Map<string, T[]>();
  for (const x of l) {
    const k = chave(x);
    const g = m.get(k);
    if (g) g.push(x);
    else m.set(k, [x]);
  }
  return m;
};

/** `antepassado` está acima de `de` por filiação? */
export function ehAntepassado(f: Familias, antepassado: string, de: string): boolean {
  const pais = agrupar(f.filiacoes, (x) => x.filho);
  const vistos = new Set<string>();
  const fila = [de];
  while (fila.length) {
    for (const x of pais.get(fila.pop()!) ?? []) {
      if (x.pai === antepassado) return true;
      if (!vistos.has(x.pai)) {
        vistos.add(x.pai);
        fila.push(x.pai);
      }
    }
  }
  return false;
}

export interface Lacos {
  /** filiações que fecham um laço impossível (alguém acima de si mesmo): ficam fora das gerações */
  impossiveis: Set<Filiacao>;
  /** cada volta, como uma fila de ids (de pai para filho) */
  voltas: string[][];
}
export function acharVoltas(f: Familias): Lacos {
  const filhos = agrupar(f.filiacoes, (x) => x.pai);
  const estado = new Map<string, 1 | 2>();
  const pilha: string[] = [];
  const impossiveis = new Set<Filiacao>();
  const voltas: string[][] = [];
  // sem recursão: uma linhagem longa não pode estourar a pilha
  for (const raiz of filhos.keys()) {
    if (estado.has(raiz)) continue;
    const andar: { id: string; i: number }[] = [{ id: raiz, i: 0 }];
    estado.set(raiz, 1);
    pilha.push(raiz);
    while (andar.length) {
      const topo = andar.at(-1)!;
      const x = filhos.get(topo.id)?.[topo.i++];
      if (!x) {
        estado.set(topo.id, 2);
        andar.pop();
        pilha.pop();
      } else if (estado.get(x.filho) === 1) {
        impossiveis.add(x);
        voltas.push(pilha.slice(pilha.indexOf(x.filho)));
      } else if (!estado.has(x.filho)) {
        estado.set(x.filho, 1);
        pilha.push(x.filho);
        andar.push({ id: x.filho, i: 0 });
      }
    }
  }
  return { impossiveis, voltas };
}

/** Quem some ao recolher os descendentes (e quem só estava ali por casar com um deles). Devolve também a conta de cada um. */
export function recolher(f: Familias, visiveis: ReadonlySet<string>, recolhidos: ReadonlySet<string>): { visiveis: Set<string>; escondidos: Map<string, number> } {
  const filhos = agrupar(f.filiacoes, (x) => x.pai);
  const pais = agrupar(f.filiacoes, (x) => x.filho);
  const fora = new Set<string>();
  const escondidos = new Map<string, number>();
  for (const r of recolhidos) {
    if (!visiveis.has(r)) continue;
    const seus = new Set<string>();
    const fila = [r];
    while (fila.length) {
      for (const x of filhos.get(fila.pop()!) ?? []) {
        if (x.filho !== r && visiveis.has(x.filho) && !seus.has(x.filho)) {
          seus.add(x.filho);
          fila.push(x.filho);
        }
      }
    }
    // o cônjuge que veio de fora (sem pais à vista e sem par que fique) sai junto
    for (const p of f.pares) {
      for (const [dentro, outro] of [[p.a, p.b], [p.b, p.a]]) {
        if (seus.has(dentro) && outro !== r && visiveis.has(outro) && !recolhidos.has(outro) && !pais.get(outro)?.some((x) => visiveis.has(x.pai)) && f.pares.every((q) => (q.a !== outro && q.b !== outro) || seus.has(q.a === outro ? q.b : q.a))) seus.add(outro);
      }
    }
    if (seus.size) escondidos.set(r, seus.size);
    for (const x of seus) fora.add(x);
  }
  for (const r of recolhidos) fora.delete(r);
  return { visiveis: new Set([...visiveis].filter((x) => !fora.has(x))), escondidos };
}

/** Quem aparece na tela (e no PNG): a família do foco, ou todas; "só perto" vai até dois laços. */
export function visiveisDe(f: Familias, o: { foco: string | null; soPerto: boolean; recolhidos: ReadonlySet<string> }) {
  const foco = o.foco && f.pessoas.has(o.foco) ? o.foco : null;
  return recolher(f, foco ? perto(f, foco, o.soPerto ? 2 : Infinity) : comFamilia(f), o.recolhidos);
}

// ---------- casas ----------

/** A casa (ou facção) de um personagem: a primeira organização de que é membro, ou que lidera. */
export function casaDe(entradas: ReadonlyMap<string, Entrada>, id: string, publica = false): Entrada | null {
  const e = entradas.get(id);
  for (const tipo of ['membro', 'lidera']) {
    for (const r of e?.relacoes ?? []) {
      if (r.tipo !== tipo || (publica && r.mestre)) continue;
      const casa = entradas.get(r.para);
      if (casa && !casa.apagadaEm && !(publica && casa.soMestre)) return casa;
    }
  }
  return null;
}
/** a cor escolhida para a casa; senão a da primeira etiqueta dela; senão uma tirada do id (sempre a mesma) */
export function corDaCasa(meta: Mundo, casa: Entrada): string {
  const posta = Number(casa.campos.corCasa ?? NaN);
  const etiqueta = meta.etiquetas.find((x) => x.nome === casa.etiquetas[0])?.cor;
  const n = Number.isInteger(posta) && posta >= 0 ? posta : (etiqueta ?? [...casa.id].reduce((s, c) => s + c.charCodeAt(0), 0));
  return CORES_ETIQUETA[n % CORES_ETIQUETA.length];
}

// ---------- onde cada um fica ----------

export const CARTAO = { w: 184, h: 70 } as const;
const VAO_PAR = 28;
const VAO = 26;
const VAO_GERACAO = 74;
const VAO_FAMILIA = 90;

export type Estilo = 'normal' | 'adotivo' | 'noivo' | 'ex' | 'parente' | 'impossivel';
export interface Linha {
  pontos: [number, number][];
  estilo: Estilo;
  secreto: boolean;
  rotulo?: string;
}
export interface Posicao {
  /** canto de cima à esquerda */
  x: number;
  y: number;
  geracao: number;
}
export interface Arvore {
  pessoas: Map<string, Posicao>;
  linhas: Linha[];
  /** "?" : o outro pai ou mãe não é conhecido */
  desconhecidos: [number, number][];
  largura: number;
  altura: number;
  voltas: string[][];
}

interface Bloco {
  membros: string[];
  geracao: number;
  x: number;
  w: number;
}

const media = (l: number[]) => l.reduce((s, x) => s + x, 0) / l.length;

/** põe os blocos de uma geração o mais perto possível de onde querem, sem encostar e sem trocar a ordem */
function espalhar(blocos: Bloco[], desejado: (b: Bloco) => number | null) {
  const quer = blocos.map((b) => {
    const c = desejado(b);
    return c === null ? b.x : c - b.w / 2;
  });
  const esq: number[] = [];
  let fim = -Infinity;
  blocos.forEach((b, i) => {
    esq[i] = Math.max(quer[i], fim);
    fim = esq[i] + b.w + VAO;
  });
  let ini = Infinity;
  for (let i = blocos.length - 1; i >= 0; i--) {
    const dir = Math.min(quer[i], ini - VAO - blocos[i].w);
    blocos[i].x = (esq[i] + dir) / 2;
    ini = blocos[i].x;
  }
  fim = -Infinity;
  for (const b of blocos) {
    b.x = Math.max(b.x, fim);
    fim = b.x + b.w + VAO;
  }
}

export function dispor(f: Familias, visiveis: ReadonlySet<string>, nomeDe: (id: string) => string): Arvore {
  const ve = (id: string) => visiveis.has(id) && f.pessoas.has(id);
  const todas: Familias = {
    pessoas: new Set([...f.pessoas].filter(ve)),
    filiacoes: f.filiacoes.filter((x) => ve(x.pai) && ve(x.filho)),
    pares: f.pares.filter((x) => ve(x.a) && ve(x.b)),
    irmaos: f.irmaos.filter((x) => ve(x.a) && ve(x.b)),
    parentes: f.parentes.filter((x) => ve(x.a) && ve(x.b)),
  };
  const { impossiveis, voltas } = acharVoltas(todas);
  const filiacoes = todas.filiacoes.filter((x) => !impossiveis.has(x));
  const paisDe = agrupar(filiacoes, (x) => x.filho);

  // ---- gerações ----
  // pares e irmãos ficam na mesma, a não ser que isso ponha alguém na geração de um antepassado
  const grupo = new Map([...todas.pessoas].map((p) => [p, p]));
  const raiz = (p: string): string => {
    let r = p;
    while (grupo.get(r) !== r) r = grupo.get(r)!;
    grupo.set(p, r);
    return r;
  };
  const abaixo = new Map<string, Set<string>>();
  for (const x of filiacoes) (abaixo.get(x.pai) ?? abaixo.set(x.pai, new Set()).get(x.pai)!).add(x.filho);
  const alcanca = (de: string, ate: string) => {
    const vistos = new Set<string>();
    const fila = [de];
    while (fila.length) {
      for (const y of abaixo.get(fila.pop()!) ?? []) {
        const g = raiz(y);
        if (g === ate) return true;
        if (!vistos.has(g)) {
          vistos.add(g);
          fila.push(g);
        }
      }
    }
    return false;
  };
  for (const [a, b] of [...todas.pares, ...todas.irmaos].map((x) => [x.a, x.b])) {
    const [ga, gb] = [raiz(a), raiz(b)];
    if (ga === gb || alcanca(ga, gb) || alcanca(gb, ga)) continue;
    grupo.set(gb, ga);
    const filhosDeB = abaixo.get(gb);
    if (filhosDeB) {
      const de = abaixo.get(ga) ?? abaixo.set(ga, new Set()).get(ga)!;
      for (const y of filhosDeB) de.add(y);
      abaixo.delete(gb);
    }
  }
  const grupos = new Set([...todas.pessoas].map(raiz));
  const sobe = new Map<string, Set<string>>();
  for (const [g, l] of abaixo) for (const y of l) (sobe.get(raiz(y)) ?? sobe.set(raiz(y), new Set()).get(raiz(y))!).add(raiz(g));
  const geracao = new Map<string, number>();
  const faltam = new Map([...grupos].map((g) => [g, sobe.get(g)?.size ?? 0]));
  const ordem = [...grupos].filter((g) => !faltam.get(g));
  for (let i = 0; i < ordem.length; i++) {
    const g = ordem[i];
    if (!geracao.has(g)) geracao.set(g, 0);
    for (const y of new Set([...(abaixo.get(g) ?? [])].map(raiz))) {
      geracao.set(y, Math.max(geracao.get(y) ?? 0, geracao.get(g)! + 1));
      faltam.set(y, faltam.get(y)! - 1);
      if (!faltam.get(y)) ordem.push(y);
    }
  }
  // quem não tem pais à vista desce até ficar logo acima dos filhos
  for (let i = ordem.length - 1; i >= 0; i--) {
    const g = ordem[i];
    const filhos = [...(abaixo.get(g) ?? [])].map((y) => geracao.get(raiz(y))!);
    if (filhos.length) geracao.set(g, Math.max(geracao.get(g)!, Math.min(...filhos) - 1));
  }
  // só "avô de", "tio de" ou "primo de": a geração vem daí
  for (const p of todas.parentes) {
    const [a, b] = [raiz(p.a), raiz(p.b)];
    const solto = (g: string) => !abaixo.get(g)?.size && !sobe.get(g)?.size;
    const d = PARENTES[p.tipo][0];
    if (solto(b)) geracao.set(b, geracao.get(a)! + d);
    else if (solto(a)) geracao.set(a, geracao.get(b)! - d);
  }
  const gerDe = (p: string) => geracao.get(raiz(p)) ?? 0;

  // ---- uma família de cada vez, lado a lado ----
  const viz = vizinhos(todas);
  const vistos = new Set<string>();
  const componentes: string[][] = [];
  const porNome = [...todas.pessoas].sort((a, b) => nomeDe(a).localeCompare(nomeDe(b), 'pt') || a.localeCompare(b));
  for (const p of porNome) {
    if (vistos.has(p)) continue;
    const comp = [p];
    vistos.add(p);
    for (let i = 0; i < comp.length; i++) for (const q of viz.get(comp[i]) ?? []) if (!vistos.has(q)) { vistos.add(q); comp.push(q); }
    componentes.push(comp);
  }
  componentes.sort((a, b) => b.length - a.length);

  const pessoas = new Map<string, Posicao>();
  const conjuges = new Map<string, string[]>();
  for (const p of todas.pares) {
    (conjuges.get(p.a) ?? conjuges.set(p.a, []).get(p.a)!).push(p.b);
    (conjuges.get(p.b) ?? conjuges.set(p.b, []).get(p.b)!).push(p.a);
  }
  const filhosDe = agrupar(filiacoes, (x) => x.pai);
  let deslocamento = 0;
  for (const comp of componentes) {
    const menor = Math.min(...comp.map(gerDe));
    // blocos: quem é casado fica lado a lado, quem tem mais de um par no meio deles
    const blocos: Bloco[] = [];
    const blocoDe = new Map<string, Bloco>();
    for (const p of comp) {
      if (blocoDe.has(p)) continue;
      const g = gerDe(p);
      const junto = [p];
      const ja = new Set(junto);
      for (let i = 0; i < junto.length; i++) for (const q of conjuges.get(junto[i]) ?? []) if (!ja.has(q) && gerDe(q) === g) { ja.add(q); junto.push(q); }
      const grau = (x: string) => (conjuges.get(x) ?? []).filter((q) => ja.has(q)).length;
      const centro = [...junto].sort((a, b) => grau(b) - grau(a) || a.localeCompare(b))[0];
      const fila = [centro];
      const posto = new Set(fila);
      const vai = (x: string, lado: 'antes' | 'depois') => {
        if (posto.has(x)) return;
        posto.add(x);
        if (lado === 'antes') fila.unshift(x);
        else fila.push(x);
      };
      (conjuges.get(centro) ?? []).filter((q) => ja.has(q)).forEach((q, i) => vai(q, i % 2 ? 'antes' : 'depois'));
      for (let i = 0; i < junto.length; i++) for (const q of conjuges.get(junto[i]) ?? []) if (ja.has(q)) vai(q, fila.indexOf(junto[i]) === 0 ? 'antes' : 'depois');
      for (const q of junto) vai(q, 'depois');
      const b: Bloco = { membros: fila, geracao: g - menor, x: 0, w: fila.length * CARTAO.w + (fila.length - 1) * VAO_PAR };
      blocos.push(b);
      for (const q of fila) blocoDe.set(q, b);
    }
    const camadas: Bloco[][] = [];
    for (const b of blocos) (camadas[b.geracao] ??= []).push(b);
    const nCamadas = camadas.length;
    for (let g = 0; g < nCamadas; g++) camadas[g] ??= [];

    // ---- a ordem em cada geração: perto dos pais, depois perto dos filhos ----
    const lugar = new Map<string, number>();
    const numerar = (c: Bloco[]) => {
      let i = 0;
      for (const b of c) for (const p of b.membros) lugar.set(p, i++);
    };
    camadas.forEach(numerar);
    const ordenar = (c: Bloco[], de: (p: string) => string[]) => {
      const peso = new Map(c.map((b) => {
        const l = b.membros.flatMap((p) => de(p).flatMap((q) => lugar.get(q) ?? []));
        return [b, l.length ? media(l) : media(b.membros.map((p) => lugar.get(p)!))];
      }));
      c.sort((a, b) => peso.get(a)! - peso.get(b)!);
      // dentro do casal, cada um do lado da própria família
      for (const b of c) {
        if (b.membros.length !== 2) continue;
        const [x, y] = b.membros.map((p) => { const l = de(p).flatMap((q) => lugar.get(q) ?? []); return l.length ? media(l) : null; });
        if (x !== null && y !== null && x > y) b.membros.reverse();
      }
      numerar(c);
    };
    const pais = (p: string) => (paisDe.get(p) ?? []).map((x) => x.pai);
    const filhos = (p: string) => (filhosDe.get(p) ?? []).map((x) => x.filho);
    for (let volta = 0; volta < 3; volta++) {
      for (let g = 1; g < nCamadas; g++) ordenar(camadas[g], pais);
      for (let g = nCamadas - 2; g >= 0; g--) ordenar(camadas[g], filhos);
    }
    for (let g = 1; g < nCamadas; g++) ordenar(camadas[g], pais);

    // ---- posição na horizontal ----
    for (const c of camadas) {
      let x = 0;
      for (const b of c) {
        b.x = x;
        x += b.w + VAO;
      }
    }
    const centroDe = (p: string) => {
      const b = blocoDe.get(p)!;
      return b.x + b.membros.indexOf(p) * (CARTAO.w + VAO_PAR) + CARTAO.w / 2;
    };
    const sobPais = (b: Bloco) => {
      const l = b.membros.flatMap((p) => {
        const meus = pais(p).filter((q) => blocoDe.has(q));
        return meus.length ? [media(meus.map(centroDe)) - (centroDe(p) - (b.x + b.w / 2))] : [];
      });
      return l.length ? media(l) : null;
    };
    const sobreFilhos = (b: Bloco) => {
      const l = b.membros.flatMap((p) => {
        const meus = (filhosDe.get(p) ?? []).filter((x) => blocoDe.has(x.filho));
        if (!meus.length) return [];
        const uniao = media(meus.flatMap((x) => pais(x.filho)).filter((q) => blocoDe.get(q) === b).map(centroDe));
        return [media(meus.map((x) => centroDe(x.filho))) - (uniao - (b.x + b.w / 2))];
      });
      return l.length ? media(l) : null;
    };
    for (let volta = 0; volta < 3; volta++) {
      for (let g = 1; g < nCamadas; g++) espalhar(camadas[g], sobPais);
      for (let g = nCamadas - 2; g >= 0; g--) espalhar(camadas[g], sobreFilhos);
    }
    for (let g = 1; g < nCamadas; g++) espalhar(camadas[g], sobPais);

    const esquerda = Math.min(...blocos.map((b) => b.x));
    for (const b of blocos) {
      b.x += deslocamento - esquerda;
      b.membros.forEach((p, i) => pessoas.set(p, { x: Math.round(b.x + i * (CARTAO.w + VAO_PAR)), y: b.geracao * (CARTAO.h + VAO_GERACAO), geracao: b.geracao }));
    }
    deslocamento = Math.max(...blocos.map((b) => b.x + b.w)) + VAO_FAMILIA;
  }

  // ---------- linhas ----------
  const linhas: Linha[] = [];
  const desconhecidos: [number, number][] = [];
  const pos = (p: string) => pessoas.get(p)!;
  const meio = (p: string): [number, number] => [pos(p).x + CARTAO.w / 2, pos(p).y + CARTAO.h / 2];
  const vizinhosDeLado = (a: string, b: string) => pos(a).y === pos(b).y && Math.abs(Math.abs(pos(a).x - pos(b).x) - CARTAO.w - VAO_PAR) < 2;
  for (const p of todas.pares) {
    const [a, b] = pos(p.a).x <= pos(p.b).x ? [p.a, p.b] : [p.b, p.a];
    const estilo: Estilo = p.tipo === 'casado' ? 'normal' : p.tipo === 'noivo' ? 'noivo' : 'ex';
    const rotulo = p.tipo === 'ex-casado' ? 'ex' : p.tipo === 'noivo' ? 'noivos' : undefined;
    let pontos: [number, number][];
    if (vizinhosDeLado(a, b)) pontos = [[pos(a).x + CARTAO.w, meio(a)[1]], [pos(b).x, meio(b)[1]]];
    else if (pos(a).y === pos(b).y) {
      // longe um do outro: a linha passa por baixo dos cartões
      const y = pos(a).y + CARTAO.h + 12;
      pontos = [[meio(a)[0] + 40, pos(a).y + CARTAO.h], [meio(a)[0] + 40, y], [meio(b)[0] - 40, y], [meio(b)[0] - 40, pos(b).y + CARTAO.h]];
    } else pontos = [meio(a), meio(b)];
    linhas.push({ pontos, estilo, secreto: p.secreto, ...(rotulo ? { rotulo } : {}) });
  }

  // filhos, por conjunto de pais
  const unioes = agrupar([...paisDe.entries()], ([, l]) => l.map((x) => x.pai).sort().join('+'));
  const naGeracao = new Map<number, number>();
  const casados = new Set(todas.pares.map((p) => dupla(p.a, p.b)));
  for (const filhos of unioes.values()) {
    const pais = filhos[0][1].map((x) => x.pai);
    let ux = media(pais.map((p) => meio(p)[0]));
    let uy = Math.max(...pais.map((p) => pos(p).y)) + CARTAO.h;
    if (pais.length === 2 && casados.has(dupla(pais[0], pais[1]))) {
      if (vizinhosDeLado(pais[0], pais[1])) uy -= CARTAO.h / 2;
      else uy += 12;
    } else if (pais.length > 1) {
      // pais sem serem par: cada um desce até um ponto comum
      uy += 10;
      for (const p of pais) linhas.push({ pontos: [[meio(p)[0], pos(p).y + CARTAO.h], [meio(p)[0], uy], [ux, uy]], estilo: 'normal', secreto: false });
    }
    const ordenados = [...filhos].sort((a, b) => pos(a[0]).x - pos(b[0]).x);
    const topo = Math.min(...ordenados.map(([c]) => pos(c).y));
    const k = naGeracao.get(topo) ?? 0;
    naGeracao.set(topo, k + 1);
    const via = topo - 30 + (k % 3) * 8;
    for (const [c, l] of ordenados) {
      const cx = meio(c)[0];
      const adotaram = l.filter((x) => x.adotivo);
      linhas.push({
        pontos: [[ux, uy], [ux, via], [cx, via], [cx, pos(c).y]], estilo: adotaram.length === l.length ? 'adotivo' : 'normal', secreto: l.some((x) => x.secreto),
        // de sangue de um lado e adotado do outro: a linha é uma só, o rótulo diz quem adotou
        ...(adotaram.length && adotaram.length < l.length ? { rotulo: `adoção: ${adotaram.map((x) => nomeDe(x.pai)).join(' e ')}` } : {}),
      });
    }
    // um só pai conhecido, e ele tem par: marca que o outro não é o par
    if (pais.length === 1 && todas.pares.some((p) => p.a === pais[0] || p.b === pais[0])) desconhecidos.push([ux, via - 12]);
  }

  // irmãos sem os mesmos pais à vista
  for (const x of todas.irmaos) {
    const pa = (paisDe.get(x.a) ?? []).map((y) => y.pai);
    if (pa.some((p) => (paisDe.get(x.b) ?? []).some((y) => y.pai === p))) continue;
    const [a, b] = pos(x.a).x <= pos(x.b).x ? [x.a, x.b] : [x.b, x.a];
    const y = Math.min(pos(a).y, pos(b).y) - 14;
    linhas.push({ pontos: [[meio(a)[0] + 14, pos(a).y], [meio(a)[0] + 14, y], [meio(b)[0] - 14, y], [meio(b)[0] - 14, pos(b).y]], estilo: 'parente', secreto: x.secreto, rotulo: x.gemeos ? 'gêmeos' : x.meio ? 'meio-irmãos' : 'irmãos' });
    if (!pa.length && !paisDe.get(x.b)?.length) desconhecidos.push([(meio(a)[0] + meio(b)[0]) / 2, y - 12]);
  }

  // avô, tio e primo ditos direto, quando os pais do meio não estão à vista
  const irmaosDe = (p: string) => new Set([
    ...todas.irmaos.flatMap((x) => (x.a === p ? [x.b] : x.b === p ? [x.a] : [])),
    ...(paisDe.get(p) ?? []).flatMap((x) => (filhosDe.get(x.pai) ?? []).map((y) => y.filho)).filter((q) => q !== p),
  ]);
  const jaSeVe = (p: Parentesco) => {
    const pais = (q: string) => (paisDe.get(q) ?? []).map((x) => x.pai);
    if (p.tipo === 'avo') return pais(p.b).some((q) => pais(q).includes(p.a));
    if (p.tipo === 'tio') return pais(p.b).some((q) => irmaosDe(q).has(p.a));
    if (p.tipo === 'primo') return pais(p.a).some((q) => pais(p.b).some((r) => irmaosDe(q).has(r)));
    return false;
  };
  for (const p of todas.parentes) if (!jaSeVe(p)) linhas.push({ pontos: [meio(p.a), meio(p.b)], estilo: 'parente', secreto: p.secreto, rotulo: PARENTES[p.tipo][1] });

  for (const x of impossiveis) linhas.push({ pontos: [meio(x.pai), meio(x.filho)], estilo: 'impossivel', secreto: x.secreto });

  let largura = 0;
  let altura = 0;
  for (const p of pessoas.values()) {
    largura = Math.max(largura, p.x + CARTAO.w);
    altura = Math.max(altura, p.y + CARTAO.h + 20);
  }
  return { pessoas, linhas, desconhecidos, largura, altura, voltas };
}

// ---------- acrescentar ----------

export type Lado = 'pai' | 'filho' | 'par' | 'irmao';
export interface Novo {
  lado: Lado;
  /** a pessoa do "+" */
  de: string;
  /** quem entra */
  quem: string;
  adotivo?: boolean;
  par?: TipoPar;
  /** filho ou irmão: os pais que ele recebe além (ou em vez) do de sempre */
  pais?: string[];
  secreto?: boolean;
}

export interface Resultado {
  mudam: Entrada[];
  /** por que não deu */
  erro?: string;
}

/** As entradas que mudam para ligar alguém à árvore. Tudo vira relação comum da Biblioteca. */
export function acrescentar(entradas: ReadonlyMap<string, Entrada>, n: Novo): Resultado {
  const nome = (id: string) => entradas.get(id)?.nome ?? '?';
  const de = entradas.get(n.de);
  const quem = entradas.get(n.quem);
  if (!de || !quem || de.tipo !== 'personagem' || quem.tipo !== 'personagem') return { mudam: [], erro: 'A árvore é só de personagens.' };
  if (n.de === n.quem) return { mudam: [], erro: `${nome(n.de)} não pode ser da própria família duas vezes.` };
  const f = familias(entradas);
  const pedidos: { aqui: string; la: string; p: Pedido }[] = [];
  const filiar = (pai: string, filho: string) => pedidos.push({ aqui: pai, la: filho, p: { tipo: n.adotivo ? 'criacao' : 'pai', mestre: n.secreto } });
  if (n.lado === 'pai') filiar(n.quem, n.de);
  else if (n.lado === 'filho') for (const p of [n.de, ...(n.pais ?? [])]) filiar(p, n.quem);
  else if (n.lado === 'par') pedidos.push({ aqui: n.de, la: n.quem, p: { tipo: n.par ?? 'casado', mestre: n.secreto } });
  else {
    const pais = n.pais ?? f.filiacoes.filter((x) => x.filho === n.de).map((x) => x.pai);
    if (pais.length) for (const p of pais) filiar(p, n.quem);
    else pedidos.push({ aqui: n.de, la: n.quem, p: { tipo: 'irmao', mestre: n.secreto } });
  }
  for (const x of pedidos) {
    if (x.p.tipo !== 'pai' && x.p.tipo !== 'criacao') continue;
    // ninguém pode ficar acima de si mesmo
    if (x.aqui === x.la || ehAntepassado(f, x.la, x.aqui)) return { mudam: [], erro: `Não dá: ${nome(x.la)} ficaria acima de si mesmo na família (${nome(x.la)} já é antepassado de ${nome(x.aqui)}).` };
  }
  const mapa = new Map(entradas);
  const mudadas = new Map<string, Entrada>();
  for (const x of pedidos) {
    for (const e of ligarEntradas(mapa, x.aqui, x.la, x.p)) {
      mapa.set(e.id, e);
      mudadas.set(e.id, e);
    }
  }
  return mudadas.size ? { mudam: [...mudadas.values()] } : { mudam: [], erro: `${nome(n.quem)} já estava ligado assim.` };
}

