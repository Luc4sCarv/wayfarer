// Rota de viagem: quanto se anda, em quantos dias, e o caminho pelas estradas. Sem canvas.
import { simplificar, type ItemMapa, type Mapa } from './mapa';

/**
 * Quilômetros por dia. A pé, a cavalo e de carroça saem do deslocamento (9 m, 12 m e os 9 m da carroça) na Tabela 6-4 do
 * Livro Básico, p. 276. O livro não dá a velocidade de um navio: 150 km é escolha nossa. Tudo se edita no mapa.
 */
export const MEIOS = [
  { id: 'pe', nome: 'A pé', km: 36 },
  { id: 'cavalo', nome: 'A cavalo', km: 48 },
  { id: 'carroca', nome: 'De carroça', km: 36 },
  { id: 'navio', nome: 'De navio', km: 150 },
] as const;
export type Meio = (typeof MEIOS)[number]['id'];

export const porDia = (m: Pick<Mapa, 'viagem'>, meio: Meio) => m.viagem?.[meio] ?? MEIOS.find((x) => x.id === meio)!.km;

/** quantos km vale uma unidade da escala; "dias de viagem" é o dia a pé do livro */
const EM_KM: Record<string, number> = { km: 1, milhas: 1.609, m: 0.001, 'dias de viagem': 36 };
export const emKm = (pontos: number, escala: NonNullable<Mapa['escala']>) => pontos * escala.porPonto * (EM_KM[escala.unidade] ?? 1);

export function comprimento(pontos: readonly number[]): number {
  let t = 0;
  for (let k = 2; k < pontos.length; k += 2) t += Math.hypot(pontos[k] - pontos[k - 2], pontos[k + 1] - pontos[k - 1]);
  return t;
}

export function textoDeDias(d: number): string {
  if (d < 0.05) return 'menos de 1 hora';
  if (d < 1) {
    const h = Math.max(1, Math.round(d * 8));
    return `${h} ${h === 1 ? 'hora' : 'horas'}`;
  }
  const n = d < 10 ? Math.round(d * 2) / 2 : Math.round(d);
  return `${n.toLocaleString('pt-BR')} ${n === 1 ? 'dia' : 'dias'}`;
}

// ---------- pelas estradas ----------

export interface Malha {
  xy: number[];
  vizinhos: number[][];
}

const PASSO = 12, JUNTA = 12;

/** os pontos de estradas, trilhas e ruas à vista, ligados entre si onde se cruzam ou se encostam */
export function malhaDeEstradas(m: Pick<Mapa, 'camadas' | 'itens'>): Malha {
  const escondidas = new Set(m.camadas.filter((c) => !c.visivel).map((c) => c.id));
  const xy: number[] = [], vizinhos: number[][] = [], grade = new Map<string, number[]>();
  const ligar = (a: number, b: number) => {
    if (a === b || vizinhos[a].includes(b)) return;
    vizinhos[a].push(b);
    vizinhos[b].push(a);
  };
  const por = (x: number, y: number) => {
    const n = xy.length / 2;
    xy.push(x, y);
    vizinhos.push([]);
    const gx = Math.floor(x / JUNTA), gy = Math.floor(y / JUNTA);
    for (let a = gx - 1; a <= gx + 1; a++) {
      for (let b = gy - 1; b <= gy + 1; b++) {
        for (const o of grade.get(`${a},${b}`) ?? []) if (Math.hypot(xy[o * 2] - x, xy[o * 2 + 1] - y) <= JUNTA) ligar(n, o);
      }
    }
    const k = `${gx},${gy}`;
    const lista = grade.get(k);
    if (lista) lista.push(n);
    else grade.set(k, [n]);
    return n;
  };
  const estradas = m.itens.filter((i): i is Extract<ItemMapa, { pontos: number[] }> => (i.tipo === 'estrada' || i.tipo === 'trilha' || i.tipo === 'rua') && !escondidas.has(i.camada));
  for (const e of estradas) {
    const p = e.pontos;
    let antes = por(p[0], p[1]);
    for (let k = 2; k < p.length; k += 2) {
      const n = Math.max(1, Math.ceil(Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]) / PASSO));
      for (let s = 1; s <= n; s++) {
        const novo = por(p[k - 2] + ((p[k] - p[k - 2]) * s) / n, p[k - 1] + ((p[k + 1] - p[k - 1]) * s) / n);
        ligar(antes, novo);
        antes = novo;
      }
    }
  }
  return { xy, vizinhos };
}

function maisPertoNaMalha({ xy }: Malha, x: number, y: number, alcance: number): number {
  let melhor = -1, d = alcance;
  for (let n = 0; n < xy.length / 2; n++) {
    const e = Math.hypot(xy[n * 2] - x, xy[n * 2 + 1] - y);
    if (e <= d) {
      d = e;
      melhor = n;
    }
  }
  return melhor;
}

/** o menor caminho entre dois nós (Dijkstra com um monte binário) */
function menorCaminho({ xy, vizinhos }: Malha, de: number, para: number): number[] | null {
  const n = xy.length / 2;
  const dist = new Float64Array(n).fill(Infinity), antes = new Int32Array(n).fill(-1);
  const monte: [number, number][] = [[0, de]];
  dist[de] = 0;
  const tirar = () => {
    const topo = monte[0], ultimo = monte.pop()!;
    if (monte.length) {
      let i = 0;
      for (;;) {
        let f = 2 * i + 1;
        if (f >= monte.length) break;
        if (f + 1 < monte.length && monte[f + 1][0] < monte[f][0]) f++;
        if (monte[f][0] >= ultimo[0]) break;
        monte[i] = monte[f];
        i = f;
      }
      monte[i] = ultimo;
    }
    return topo;
  };
  while (monte.length) {
    const [d, a] = tirar();
    if (a === para) break;
    if (d > dist[a]) continue;
    for (const b of vizinhos[a]) {
      const nd = d + Math.hypot(xy[b * 2] - xy[a * 2], xy[b * 2 + 1] - xy[a * 2 + 1]);
      if (nd >= dist[b]) continue;
      dist[b] = nd;
      antes[b] = a;
      let i = monte.push([nd, b]) - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (monte[p][0] <= nd) break;
        monte[i] = monte[p];
        i = p;
      }
      monte[i] = [nd, b];
    }
  }
  if (de !== para && antes[para] < 0) return null;
  const r: number[] = [];
  for (let a = para; a >= 0; a = antes[a]) r.push(a);
  return r.reverse();
}

/**
 * A rota por cima das paradas clicadas. Entre duas paradas perto de estrada (até `alcance`), segue a estrada; senão, vai reto.
 * Sem malha, liga as paradas direto.
 */
export function tracarRota(paradas: readonly number[], malha: Malha | null, alcance: number): number[] {
  if (paradas.length < 4) return [...paradas];
  const r: number[] = [paradas[0], paradas[1]];
  const somar = (x: number, y: number) => {
    const a = Math.round(x * 10) / 10, b = Math.round(y * 10) / 10;
    if (r[r.length - 2] !== a || r[r.length - 1] !== b) r.push(a, b);
  };
  const no = paradas.map((_, k) => (malha && k % 2 === 0 ? maisPertoNaMalha(malha, paradas[k], paradas[k + 1], alcance) : -1));
  // a primeira parada em cima de uma estrada começa nela
  if (malha && no[0] >= 0) [r[0], r[1]] = [Math.round(malha.xy[no[0] * 2] * 10) / 10, Math.round(malha.xy[no[0] * 2 + 1] * 10) / 10];
  for (let k = 2; k < paradas.length; k += 2) {
    const a = no[k - 2], b = no[k];
    const trecho = malha && a >= 0 && b >= 0 ? menorCaminho(malha, a, b) : null;
    if (trecho) {
      const p: number[] = [];
      for (const n of trecho) p.push(malha!.xy[n * 2], malha!.xy[n * 2 + 1]);
      const s = p.length >= 6 ? simplificar(p, 1.5) : p;
      for (let j = 0; j < s.length; j += 2) somar(s[j], s[j + 1]);
    } else somar(b >= 0 ? malha!.xy[b * 2] : paradas[k], b >= 0 ? malha!.xy[b * 2 + 1] : paradas[k + 1]);
  }
  return r;
}
