// Fluxograma: "Arrumar sozinho", o encaixe ao arrastar e os modelos prontos. TS puro.
import { MAX_GRUPO, comOConteudo, ligar, mudarLugares, novoId, tamanho, type Forma, type NoDiario, type Quadro } from './modelo';

const VAO_X = 60;
const VAO_Y = 70;

/** De cima para baixo, em andares: cada forma abaixo de quem aponta para ela; o que volta não conta. */
export function arrumar(q: Quadro): Quadro {
  const nos = q.nos.filter((n) => n.tipo !== 'grupo');
  if (nos.length < 2) return q;
  const porId = new Map(nos.map((n) => [n.id, n]));
  const setas = q.ligacoes.filter((l) => porId.has(l.a) && porId.has(l.b));
  const saidas = new Map<string, string[]>(nos.map((n) => [n.id, []]));
  const chegam = new Set(setas.map((l) => l.b));
  for (const l of setas) saidas.get(l.a)!.push(l.b);
  const soltos = nos.filter((n) => !chegam.has(n.id) && !saidas.get(n.id)!.length);
  const ligados = nos.filter((n) => !soltos.includes(n)).sort((a, b) => Number(chegam.has(a.id)) - Number(chegam.has(b.id)) || a.y - b.y || a.x - b.x);

  // tira as voltas: a seta que aponta para quem ainda está sendo percorrido
  const visto = new Set<string>(), aberto = new Set<string>(), ordem: string[] = [];
  const adiante = new Map<string, string[]>(nos.map((n) => [n.id, []]));
  const andar = (id: string) => {
    visto.add(id);
    aberto.add(id);
    for (const b of saidas.get(id)!) {
      if (aberto.has(b)) continue;
      adiante.get(id)!.push(b);
      if (!visto.has(b)) andar(b);
    }
    aberto.delete(id);
    ordem.unshift(id);
  };
  for (const n of ligados) if (!visto.has(n.id)) andar(n.id);
  const andarDe = new Map<string, number>(ordem.map((id) => [id, 0]));
  const pais = new Map<string, string[]>(ordem.map((id) => [id, []]));
  for (const id of ordem) for (const b of adiante.get(id)!) {
    andarDe.set(b, Math.max(andarDe.get(b)!, andarDe.get(id)! + 1));
    pais.get(b)!.push(id);
  }
  const andares: string[][] = [];
  for (const id of ordem) (andares[andarDe.get(id)!] ??= []).push(id);

  const lugares = new Map<string, { x: number; y: number }>();
  /** o meio de cada um, para os de baixo ficarem sob os de cima */
  const meio = new Map<string, number>();
  let y = 0;
  for (const andar of andares) {
    // onde cada um gostaria de estar: sob a média de quem aponta para ele (irmãos abrem, na ordem das saídas)
    const quer = new Map(andar.map((id, k) => {
      const p = pais.get(id)!;
      if (!p.length) return [id, k * 260] as const;
      const soma = p.reduce((s, pai) => {
        const irmaos = adiante.get(pai)!.filter((x) => andarDe.get(x) === andarDe.get(id));
        return s + meio.get(pai)! + (irmaos.indexOf(id) - (irmaos.length - 1) / 2) * 260;
      }, 0);
      return [id, soma / p.length] as const;
    }));
    const fila = [...andar].sort((a, b) => quer.get(a)! - quer.get(b)!);
    let fim = -Infinity;
    const x = fila.map((id) => {
      const w = porId.get(id)!.w;
      const em = Math.max(quer.get(id)! - w / 2, fim + VAO_X);
      fim = em + w;
      return em;
    });
    // o empurrão para a direita é dividido: o andar fica centrado no que queria
    const erro = fila.reduce((s, id, k) => s + (x[k] + porId.get(id)!.w / 2 - quer.get(id)!), 0) / fila.length;
    fila.forEach((id, k) => {
      const n = porId.get(id)!;
      lugares.set(id, { x: Math.round(x[k] - erro), y });
      meio.set(id, x[k] - erro + n.w / 2);
    });
    y += Math.max(...andar.map((id) => porId.get(id)!.h)) + VAO_Y;
  }
  // as notas soltas vão numa coluna à direita
  const direita = lugares.size ? Math.max(...[...lugares].map(([id, p]) => p.x + porId.get(id)!.w)) + VAO_X * 2 : 0;
  let ys = 0;
  for (const n of soltos) {
    lugares.set(n.id, { x: Math.round(direita), y: ys });
    ys += n.h + 30;
  }
  // o conjunto fica onde estava
  const dx = Math.min(...nos.map((n) => n.x)) - Math.min(...[...lugares.values()].map((p) => p.x));
  const dy = Math.min(...nos.map((n) => n.y)) - Math.min(...[...lugares.values()].map((p) => p.y));
  for (const p of lugares.values()) {
    p.x += dx;
    p.y += dy;
  }
  let r = mudarLugares(q, lugares);
  // os lados escolhidos à mão não valem mais, e os grupos voltam a cercar quem cercavam
  r = { nos: r.nos, ligacoes: r.ligacoes.map((l) => { const { la: _a, lb: _b, ...resto } = l; return resto; }) };
  const novos = new Map(r.nos.map((n) => [n.id, n]));
  r = {
    ligacoes: r.ligacoes,
    nos: r.nos.map((g) => {
      if (g.tipo !== 'grupo') return g;
      const membros = [...comOConteudo(q, new Set([g.id]))].filter((id) => id !== g.id).map((id) => novos.get(id)!).filter((n) => n.tipo !== 'grupo');
      if (!membros.length) return g;
      const x = Math.min(...membros.map((n) => n.x)) - 24, yg = Math.min(...membros.map((n) => n.y)) - 54;
      return { ...g, x, y: yg, ...tamanho(Math.max(...membros.map((n) => n.x + n.w)) + 24 - x, Math.max(...membros.map((n) => n.y + n.h)) + 24 - yg, MAX_GRUPO) };
    }),
  };
  return r;
}

// ---------- encaixe ----------

type Caixa = Pick<NoDiario, 'x' | 'y' | 'w' | 'h'>;
export interface Encaixe {
  dx: number;
  dy: number;
  /** linhas de guia a mostrar (em unidades do quadro) */
  x: number | null;
  y: number | null;
}
/** Quanto ajustar o que se arrasta: alinha beiradas e meios com os vizinhos; sem vizinho perto, a grade de 10. */
export function encaixar(movendo: readonly Caixa[], outros: readonly Caixa[], limiar: number): Encaixe {
  const eixo = (p: 'x' | 'y', t: 'w' | 'h') => {
    const ini = Math.min(...movendo.map((n) => n[p])), fim = Math.max(...movendo.map((n) => n[p] + n[t]));
    let melhor: { d: number; em: number } | null = null;
    for (const o of outros) for (const em of [o[p], o[p] + o[t] / 2, o[p] + o[t]]) for (const meu of [ini, (ini + fim) / 2, fim]) {
      const d = em - meu;
      if (Math.abs(d) <= limiar && (!melhor || Math.abs(d) < Math.abs(melhor.d))) melhor = { d, em };
    }
    return melhor ? { d: melhor.d, guia: melhor.em } : { d: Math.round(ini / 10) * 10 - ini, guia: null };
  };
  if (!movendo.length) return { dx: 0, dy: 0, x: null, y: null };
  const h = eixo('x', 'w'), v = eixo('y', 'h');
  return { dx: h.d, dy: v.d, x: h.guia, y: v.guia };
}

// ---------- formas novas e modelos ----------

export const TAMANHO_DA_FORMA: Record<Forma, { w: number; h: number }> = {
  inicio: { w: 160, h: 56 },
  passo: { w: 180, h: 72 },
  decisao: { w: 200, h: 110 },
  dado: { w: 180, h: 64 },
  nota: { w: 200, h: 90 },
};

type Modelo = { id: string; nome: string; resumo: string; formas: [Forma, string][]; setas: [number, number, string?][] };

export const MODELOS: readonly Modelo[] = [
  {
    id: 'aventura', nome: 'Aventura com escolhas', resumo: 'Um convite, uma escolha e dois caminhos que se encontram.',
    formas: [['inicio', 'A aventura começa'], ['passo', 'O convite: alguém pede ajuda'], ['decisao', 'Os heróis aceitam?'], ['passo', 'A viagem até o lugar'], ['passo', 'O problema piora sozinho'], ['decisao', 'Lutar ou negociar?'], ['passo', 'O confronto'], ['passo', 'O acordo, com um preço'], ['inicio', 'Recompensa e gancho']],
    setas: [[0, 1], [1, 2], [2, 3, 'Sim'], [2, 4, 'Não'], [4, 3], [3, 5], [5, 6, 'Lutar'], [5, 7, 'Negociar'], [6, 8], [7, 8]],
  },
  {
    id: 'missao', nome: 'Missão', resumo: 'Quem pede, o que fazer, a complicação e o fim.',
    formas: [['inicio', 'Quem pede a missão'], ['dado', 'Recompensa prometida'], ['passo', 'Descobrir onde está o alvo'], ['passo', 'Chegar lá'], ['decisao', 'Deu certo?'], ['inicio', 'Entregar e receber'], ['passo', 'Complicação: alguém chegou antes'], ['nota', 'Prazo e consequência de falhar']],
    setas: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5, 'Sim'], [4, 6, 'Não'], [6, 3]],
  },
  {
    id: 'masmorra', nome: 'Masmorra por salas', resumo: 'Entrada, salas, uma bifurcação, o atalho e o chefe.',
    formas: [['inicio', 'Entrada'], ['passo', 'Sala 1: guardas'], ['decisao', 'Qual porta?'], ['passo', 'Sala 2: armadilha'], ['passo', 'Sala 3: enigma'], ['passo', 'Sala 4: tesouro escondido'], ['passo', 'Sala do chefe'], ['inicio', 'Saída'], ['nota', 'Atalho secreto da sala 3 ao chefe']],
    setas: [[0, 1], [1, 2], [2, 3, 'Ferro'], [2, 4, 'Madeira'], [3, 5], [4, 6], [5, 6], [6, 7]],
  },
  {
    id: 'intriga', nome: 'Intriga', resumo: 'Quem quer o quê, as pistas e a acusação.',
    formas: [['inicio', 'O crime ou o segredo'], ['dado', 'Pista: um bilhete'], ['dado', 'Pista: uma testemunha'], ['passo', 'Suspeito 1: tem o motivo'], ['passo', 'Suspeito 2: tem o meio'], ['decisao', 'As pistas bastam?'], ['passo', 'Acusação em público'], ['passo', 'O culpado age de novo'], ['inicio', 'Desfecho']],
    setas: [[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [4, 5], [5, 6, 'Sim'], [5, 7, 'Não'], [6, 8], [7, 8]],
  },
];

/** O quadro de um modelo, já arrumado. */
export function doModelo(id: string): Quadro {
  const m = MODELOS.find((x) => x.id === id);
  if (!m) return { nos: [], ligacoes: [] };
  const nos: NoDiario[] = m.formas.map(([forma, texto], k) => ({ id: novoId(), tipo: 'texto', x: 0, y: k * 10, ...TAMANHO_DA_FORMA[forma], texto, forma }));
  let q: Quadro = { nos, ligacoes: [] };
  for (const [a, b, nome] of m.setas) q = ligar(q, nos[a].id, nos[b].id, undefined, undefined, nome);
  return arrumar(q);
}
