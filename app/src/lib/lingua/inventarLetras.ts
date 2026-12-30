// Letras inventadas pelo programa, no jeito da inspiração, para quem não quer desenhar uma por uma: sempre as mesmas
// para a mesma língua, todas diferentes entre si. São peças comuns: dá para mudar qualquer uma depois. TS puro.
import { escritaDe, qualDe, tipoDe, type Som } from './alfabeto';
import type { Peca } from './desenho';
import { sorteador } from './gerar';

type Estilo = 'riscada' | 'redonda' | 'mista';
const ESTILOS: Record<string, Estilo> = {
  nordica: 'riscada', eslava: 'riscada', latina: 'riscada', nahuatl: 'riscada', quechua: 'riscada', turca: 'riscada',
  arabe: 'redonda', georgiana: 'redonda', sanscrita: 'redonda', havaiana: 'redonda', galesa: 'redonda', tupi: 'redonda',
};
const X = [26, 50, 74], Y = [20, 40, 60, 80];

function letra(r: () => number, estilo: Estilo): Peca[] {
  const um = <T>(l: readonly T[]) => l[Math.floor(r() * l.length)];
  const p: Peca[] = [];
  const reta = (a: number, b: number, c: number, d: number) => p.push({ f: 'reta', p: [a, b, c, d] });
  const curva = (a: number, b: number, m: number, n: number, c: number, d: number) => p.push({ f: 'curva', p: [a, b, m, n, c, d] });
  const bola = (x: number, y: number, t: number) => p.push({ f: 'circulo', p: [x, y, t, t] });
  if (estilo === 'riscada') {
    // uma haste (ou duas) com galhos, como as runas
    const haste = um(X);
    reta(haste, 20, haste, 80);
    if (haste !== 50 && r() < 0.4) reta(100 - haste, um([20, 40]), 100 - haste, 80);
    for (let n = 1 + Math.floor(r() * 2.4); n > 0; n--) {
      const lado = haste === 50 ? um([26, 74]) : haste === 26 ? um([50, 74]) : um([26, 50]);
      const y = um(Y);
      reta(haste, y, lado, Math.max(20, Math.min(80, y + um([-20, 0, 20, 20]))));
    }
    return p;
  }
  if (estilo === 'redonda') {
    const y = um([50, 60]);
    if (r() < 0.45) bola(um([38, 50, 62]), y, um([14, 18, 22]));
    else curva(26, y - um([0, 14]), 50, y + um([22, 26, -26]), 74, y - um([0, 14]));
    const extra = 1 + Math.floor(r() * 2);
    for (let n = 0; n < extra; n++) {
      const x = r();
      if (x < 0.4) curva(um(X), 20, um([30, 70]), 44, um(X), um([60, 80]));
      else if (x < 0.65) reta(26, um([20, 80]), 74, um([20, 80]));
      else if (x < 0.85) curva(um([26, 74]), 80, 50, 92, 50, 70);
      else bola(um([32, 50, 68]), 22, 4);
    }
    return p;
  }
  const n = 2 + Math.floor(r() * 2);
  let [x, y] = [um(X), um([20, 40])];
  for (let k = 0; k < n; k++) {
    const [nx, ny] = [um(X), um(Y)];
    if (nx === x && ny === y) continue;
    if (r() < 0.45) curva(x, y, (x + nx) / 2 + um([-14, 14]), (y + ny) / 2 + um([-10, 10]), nx, ny);
    else reta(x, y, nx, ny);
    [x, y] = r() < 0.65 ? [nx, ny] : [um(X), um(Y)];
  }
  if (r() < 0.35) bola(um(X), um([30, 70]), 7);
  return p;
}

/** Os números contam: ponto vale 1, barra vale 5, e o zero é um anel. */
function numero(n: number): Peca[] {
  if (!n) return [{ f: 'circulo', p: [50, 56, 16, 22] }];
  const barras = Math.floor(n / 5), pontos = n % 5;
  const p: Peca[] = [];
  for (let i = 0; i < barras; i++) p.push({ f: 'reta', p: [26, 78 - i * 14, 74, 78 - i * 14] });
  const y = barras ? 50 : 60;
  for (let i = 0; i < pontos; i++) p.push({ f: 'circulo', p: [50 + (i - (pontos - 1) / 2) * 15, y, 3, 3] });
  return p;
}
const SINAL: Record<string, Peca[]> = {
  '.': [{ f: 'circulo', p: [50, 76, 4, 4] }],
  ',': [{ f: 'curva', p: [52, 70, 56, 80, 44, 90] }],
  '?': [{ f: 'curva', p: [32, 34, 56, 18, 60, 46] }, { f: 'reta', p: [60, 46, 46, 62] }, { f: 'circulo', p: [46, 77, 3, 3] }],
  '!': [{ f: 'reta', p: [44, 20, 44, 60] }, { f: 'reta', p: [56, 20, 56, 60] }, { f: 'circulo', p: [50, 77, 3, 3] }],
};

/** Desenhos para as formas pedidas. O segundo "a" é o primeiro com um sinal em cima, para se ver que são irmãos. */
export function inventarLetras(l: { inspiracoes: readonly string[]; semente: number }, alfabeto: readonly Som[], quais: ReadonlySet<string>, ja: (forma: string) => readonly Peca[], vez = 0): Record<string, Peca[]> {
  const estilo = ESTILOS[l.inspiracoes[0]] ?? 'mista';
  const r = sorteador(`${l.semente}:letras:${vez}`);
  const vistas = new Set<string>();
  const saida: Record<string, Peca[]> = {};
  const primeiras = alfabeto.filter((s) => !qualDe(s.forma));
  for (const { forma } of [...primeiras, ...alfabeto.filter((s) => qualDe(s.forma))]) {
    const tipo = tipoDe(forma);
    let p: Peca[] | undefined;
    if (tipo === 'numero') p = numero(Number(forma));
    else if (tipo === 'sinal' && SINAL[forma]) p = SINAL[forma];
    else if (qualDe(forma)) {
      const base = saida[escritaDe(forma)] ?? ja(escritaDe(forma));
      if (base.length) p = [...base, ...Array.from({ length: Math.min(4, qualDe(forma)) }, (_, i): Peca => ({ f: 'circulo', p: [38 + i * 10, 9, 3, 3] }))];
    }
    for (let t = 0; !p && t < 200; t++) {
      const x = letra(r, estilo);
      const jeito = x.map((q) => q.f + q.p.join()).sort().join('|');
      if (vistas.has(jeito) && t < 199) continue;
      vistas.add(jeito);
      p = x;
    }
    if (quais.has(forma) && p) saida[forma] = p.map((q) => ({ f: q.f, p: [...q.p] }));
  }
  return saida;
}
