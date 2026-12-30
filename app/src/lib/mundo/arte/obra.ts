// Peças dos prédios de cidade: desenhados em pontos do mapa (o mesmo traço e a mesma escala para todos, de casa a
// catedral), em perspectiva oblíqua (a frente de cara, o lado direito recuando para cima), luz do noroeste e sombra no
// chão para sudeste.
import { Desenho, eli, pol, ret, traco, type Tinta } from './formas';

/** quanto a profundidade sobe e anda para a direita */
export const KX = 0.48;
export const KY = 0.48;
/** grossura do traço, em pontos do mapa */
export const TRACO = 1.5;

export type Material = readonly [Tinta, Tinta];
export const REBOCO: Material = ['parede', 'paredeS'];
export const OCRE: Material = ['reboco', 'rebocoS'];
export const PEDRA: Material = ['pedra', 'pedraS'];
export const PEDRA_CLARA: Material = ['pedraL', 'pedra'];
export const MADEIRA: Material = ['madeira', 'madeiraS'];
export const TIJOLO: Material = ['tijolo', 'tijoloS'];
export const TELHA: Material = ['telha', 'telhaS'];
export const PALHA: Material = ['palha', 'palhaS'];
export const ARDOSIA: Material = ['ardosia', 'ardosiaS'];

/** ponto no espaço: x para a direita, y para cima, z para o fundo */
export type P3 = readonly [number, number, number];

export class Obra {
  /** y da tela em que fica o chão da frente */
  readonly g: number;
  constructor(lado: number, readonly d = new Desenho()) {
    this.d.lado = lado;
    this.g = lado * 0.32;
  }

  /** o ponto na tela */
  p = ([x, y, z]: P3): [number, number] => [x + KX * z, this.g - y - KY * z];
  private caminho(pts: readonly P3[]) {
    return pol(...pts.flatMap(this.p));
  }
  face(pts: readonly P3[], f?: Tinta, s: Tinta | boolean = true, w = TRACO, a?: number) {
    this.d.p(this.caminho(pts), f, s, w, a);
    return this;
  }
  linha(pts: readonly P3[], cor: Tinta = 'tinta', w = TRACO, a?: number) {
    const q = pts.flatMap(this.p);
    this.d.l(traco(...q), cor, w, a);
    return this;
  }

  /** sombra no chão de um bloco, puxada para sudeste */
  sombra(x0: number, x1: number, z0: number, z1: number, h: number) {
    const s = Math.min(14, 3 + h * 0.3);
    const [a, b] = this.p([x0, 0, z0]), [c, e] = this.p([x1, 0, z0]), [f, g] = this.p([x1, 0, z1]);
    this.d.p(pol(a, b, c, e, f, g, f + s, g + s * 0.55, c + s, e + s * 0.55, a + s * 0.6, b + s * 0.55), 'sombra', false);
    return this;
  }

  /** o chão pisado ou o piso em volta */
  chao(x0: number, x1: number, z0: number, z1: number, f: Tinta, a = 1) {
    return this.face([[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]], f, false, TRACO, a);
  }

  /** paredes visíveis: o lado direito (na sombra) e a frente */
  bloco(x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, m: Material, contorno = true) {
    this.face([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], m[1], contorno);
    this.face([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], m[0], contorno);
    return this;
  }
  /** tampa de cima (laje, piso de torre) */
  topo(x0: number, x1: number, z0: number, z1: number, y: number, f: Tinta) {
    return this.face([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], f);
  }

  /** telhado de duas águas com a cumeeira de lado a lado (a água da frente virada para quem vê) */
  telhadoFrente(x0: number, x1: number, z0: number, z1: number, h: number, r: number, m: Material, parede: Material, o = 3) {
    const zm = (z0 + z1) / 2;
    // empena da direita
    this.face([[x1, h, z0], [x1, h + r, zm], [x1, h, z1]], parede[1]);
    // água de trás (aparece quando o telhado é baixo)
    this.face([[x0 - o, h + r, zm], [x1 + o, h + r, zm], [x1 + o, h, z1 + o], [x0 - o, h, z1 + o]], m[1]);
    // água da frente
    this.face([[x0 - o, h - 2, z0 - o], [x1 + o, h - 2, z0 - o], [x1 + o, h + r, zm], [x0 - o, h + r, zm]], m[0]);
    // fiadas de telhas
    for (const k of [0.3, 0.55, 0.78]) this.linha([[x0 - o + 1, h - 2 + (r + 2) * k, z0 - o + (zm - z0 + o) * k], [x1 + o - 1, h - 2 + (r + 2) * k, z0 - o + (zm - z0 + o) * k]], m[1], 1.1, 0.75);
    // beiral na sombra e cumeeira
    this.linha([[x1 + o, h - 2, z0 - o], [x1 + o, h + r, zm], [x1 + o, h, z1 + o]], 'tinta', TRACO);
    this.linha([[x0 - o, h + r, zm], [x1 + o, h + r, zm]], 'tinta', 2);
    return this;
  }

  /** telhado de duas águas com a empena virada para a frente */
  telhadoBico(x0: number, x1: number, z0: number, z1: number, h: number, r: number, m: Material, parede: Material, o = 3) {
    const xm = (x0 + x1) / 2;
    this.face([[x0 - o, h - 1, z0 - o], [xm, h + r, z0 - o], [xm, h + r, z1], [x0 - o, h - 1, z1]], m[0]);
    this.face([[xm, h + r, z0 - o], [x1 + o, h - 1, z0 - o], [x1 + o, h - 1, z1], [xm, h + r, z1]], m[1]);
    for (const k of [0.35, 0.68]) {
      this.linha([[x1 + o - (x1 + o - xm) * k, h - 1 + (r + 1) * k, z0 - o], [x1 + o - (x1 + o - xm) * k, h - 1 + (r + 1) * k, z1]], 'tinta', 0.9, 0.35);
      this.linha([[x0 - o + (xm - x0 + o) * k, h - 1 + (r + 1) * k, z0 - o], [x0 - o + (xm - x0 + o) * k, h - 1 + (r + 1) * k, z1]], m[1], 1.1, 0.7);
    }
    this.face([[x0, h, z0], [xm, h + r - 2.5, z0], [x1, h, z0]], parede[0], false);
    // tábuas da beirada
    this.linha([[x0 - o, h - 1, z0 - o], [xm, h + r, z0 - o], [x1 + o, h - 1, z0 - o]], m[1], 3.4);
    this.linha([[x0 - o, h - 1, z0 - o], [xm, h + r, z0 - o], [x1 + o, h - 1, z0 - o]], 'tinta', 1.1);
    this.linha([[xm, h + r, z0 - o], [xm, h + r, z1]], 'tinta', 1.8);
    return this;
  }

  /** telhado de quatro águas (torres e prédios quadrados) */
  piramide(x0: number, x1: number, z0: number, z1: number, h: number, r: number, m: Material, o = 3) {
    const a: P3 = [(x0 + x1) / 2, h + r, (z0 + z1) / 2];
    this.face([[x0 - o, h, z0 - o], a, [x0 - o, h, z1 + o]], m[0]);
    this.face([[x1 + o, h, z0 - o], a, [x1 + o, h, z1 + o]], m[1]);
    this.face([[x0 - o, h, z0 - o], [x1 + o, h, z0 - o], a], m[0]);
    this.linha([[x1 + o, h, z0 - o], a], 'tinta', 1.8);
    return this;
  }

  porta(x: number, w: number, h: number, z = 0, f: Tinta = 'madeiraS') {
    const [a, b] = this.p([x - w / 2, 0, z]);
    this.d.p(`M${a} ${b}v${-h + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0v${h - w / 2}z`, f, true, 1.2);
    this.d.p(eli(a + w * 0.72, b - h * 0.4, 0.9), 'ouro', false);
    return this;
  }
  /** porta num lado (leste): acompanha a perspectiva */
  portaLado(x: number, z: number, w: number, h: number) {
    return this.face([[x, 0, z], [x, 0, z + w], [x, h, z + w], [x, h, z]], 'madeiraS', true, 1.2);
  }
  janela(x: number, y: number, w: number, h: number, z = 0, moldura = true) {
    const [a, b] = this.p([x - w / 2, y + h, z]);
    this.d.p(ret(a, b, w, h), 'luz', moldura, 1.2);
    if (w >= 6) this.d.l(traco(a + w / 2, b, a + w / 2, b + h) + traco(a, b + h / 2, a + w, b + h / 2), 'tinta', 0.8, 0.7);
    return this;
  }
  /** janela em arco (templos, sedes) */
  vitral(x: number, y: number, w: number, h: number, z = 0, f: Tinta = 'luz') {
    const [a, b] = this.p([x - w / 2, y, z]);
    this.d.p(`M${a} ${b}v${-h + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0v${h - w / 2}z`, f, true, 1.1);
    return this;
  }
  janelaLado(x: number, z: number, y: number, w: number, h: number) {
    return this.face([[x, y, z], [x, y, z + w], [x, y + h, z + w], [x, y + h, z]], 'luz', true, 1.1);
  }

  /** madeirame aparente na frente (e no lado) */
  enxaimel(x0: number, x1: number, y0: number, y1: number, z = 0, diagonais = true) {
    const n = Math.max(2, Math.round((x1 - x0) / 13));
    const d = (x1 - x0) / n;
    this.linha([[x0, y1 - 1.2, z], [x1, y1 - 1.2, z]], 'madeiraS', 2.2);
    this.linha([[x0, y0 + 1, z], [x1, y0 + 1, z]], 'madeiraS', 2.2);
    for (let i = 0; i <= n; i++) this.linha([[x0 + i * d, y0, z], [x0 + i * d, y1, z]], 'madeiraS', 2);
    if (diagonais) {
      this.linha([[x0, y0, z], [x0 + d, y1, z]], 'madeiraS', 1.7);
      this.linha([[x1, y0, z], [x1 - d, y1, z]], 'madeiraS', 1.7);
    }
    return this;
  }
  /** blocos de pedra riscados na frente */
  pedras(x0: number, x1: number, y0: number, y1: number, z = 0, cor: Tinta = 'pedraS') {
    let linha = 0;
    for (let y = y0 + 5; y < y1 - 2; y += 7, linha++) {
      for (let x = x0 + 3 + (linha % 2) * 7; x < x1 - 7; x += 15) this.linha([[x, y, z], [x + 6, y, z]], cor, 1.1, 0.9);
    }
    return this;
  }

  chamine(x: number, z: number, y0: number, y1: number, fumaca = false, m: Material = PEDRA) {
    this.bloco(x - 3.5, x + 3.5, z, z + 5, y0, y1, m);
    this.bloco(x - 4.5, x + 4.5, z - 0.8, z + 5.8, y1, y1 + 2.5, ['pedraL', 'pedra']);
    if (fumaca) {
      const [a, b] = this.p([x, y1 + 4, z + 2]);
      this.d.parte({ t: 'fumaca', x: a, y: b });
    }
    return this;
  }

  /** cilindro visto de frente; `z` é o meio dele */
  cilindro(x: number, z: number, raio: number, y0: number, y1: number, m: Material) {
    const [a, b] = this.p([x, y0, z]), [, t] = this.p([x, y1, z]);
    const ry = raio * 0.3;
    this.d.p(`M${a - raio} ${t}V${b}a${raio} ${ry} 0 0 0 ${raio * 2} 0V${t}z`, m[0], true, TRACO);
    this.d.p(`M${a + raio * 0.2} ${t + ry}V${b + ry * 0.98}q${raio * 0.55} ${-ry * 0.1} ${raio * 0.8} ${-ry}V${t}z`, m[1], false);
    this.d.p(eli(a, t, raio, ry), m[0], true, TRACO);
    return this;
  }
  cone(x: number, z: number, raio: number, y: number, r: number, m: Material, o = 2.5) {
    const [a, b] = this.p([x, y, z]);
    const R = raio + o, ry = R * 0.3;
    this.d.p(`M${a - R} ${b}L${a} ${b - r}L${a + R} ${b}a${R} ${ry} 0 0 1 ${-R * 2} 0z`, m[0], true, TRACO);
    this.d.p(`M${a} ${b - r}L${a + R} ${b}q${-R * 0.25} ${ry * 0.7} ${-R * 0.7} ${ry * 0.95}z`, m[1], false);
    this.d.l(traco(a, b - r, a + R * 0.3, b + ry * 0.95), 'tinta', 0.9, 0.5);
    return this;
  }
  cupula(x: number, z: number, raio: number, y: number, m: Material, alto = 1) {
    const [a, b] = this.p([x, y, z]);
    const h = raio * alto, ry = raio * 0.28;
    this.d.p(`M${a - raio} ${b}C${a - raio} ${b - h * 1.35} ${a + raio} ${b - h * 1.35} ${a + raio} ${b}a${raio} ${ry} 0 0 1 ${-raio * 2} 0z`, m[0], true, TRACO);
    this.d.p(`M${a + raio * 0.1} ${b - h}C${a + raio * 0.75} ${b - h * 0.95} ${a + raio} ${b - h * 0.5} ${a + raio} ${b}q${-raio * 0.2} ${ry * 0.8} ${-raio * 0.6} ${ry * 0.95}C${a + raio * 0.6} ${b - h * 0.4} ${a + raio * 0.45} ${b - h * 0.8} ${a + raio * 0.1} ${b - h}z`, m[1], false);
    this.d.p(eli(a, b - h - 1.5, 2.2), 'ouro', true, 1);
    return this;
  }

  /** merlões nas bordas da frente e da direita do alto de um bloco */
  ameias(x0: number, x1: number, z0: number, z1: number, y: number, m: Material = PEDRA, t = 5, hm = 5) {
    const um = (x: number, z: number, w: number, d: number) => this.bloco(x, x + w, z, z + d, y, y + hm, m).topo(x, x + w, z, z + d, y + hm, 'pedraL');
    const nz = Math.max(1, Math.round((z1 - z0) / (t * 2)));
    for (let i = nz; i >= 1; i--) um(x1 - t, z0 + ((z1 - z0 - t) * i) / nz, t, t);
    const nx = Math.max(2, Math.round((x1 - x0) / (t * 2)));
    for (let i = 0; i <= nx; i++) um(x0 + ((x1 - x0 - t) * i) / nx, z0, t, t);
    return this;
  }

  /** colunas na frente de um bloco */
  colunas(x0: number, x1: number, h: number, n: number, z = 0, larg = 5) {
    for (let i = 0; i < n; i++) {
      const x = x0 + ((x1 - x0) * i) / (n - 1);
      this.bloco(x - larg / 2, x + larg / 2, z - 3, z + 1, 0, h, ['pedraL', 'pedraS']);
      this.bloco(x - larg / 2 - 1.5, x + larg / 2 + 1.5, z - 4, z + 2, h - 3, h, ['pedraL', 'pedra']);
    }
    return this;
  }
  /** frontão triangular de pedra */
  frontao(x0: number, x1: number, h: number, r: number, z = 0, o = 4) {
    const xm = (x0 + x1) / 2;
    this.face([[x0 - o, h, z], [xm, h + r, z], [x1 + o, h, z]], 'pedraL');
    this.face([[x0 + r * 0.45, h + 2.5, z], [xm, h + r - 4, z], [x1 - r * 0.45, h + 2.5, z]], 'pedra', true, 1);
    return this;
  }

  bandeira(x: number, y: number, z: number, l = 14) {
    this.linha([[x, y, z], [x, y + l * 1.1, z]], 'tinta', 1.6);
    const [a, b] = this.p([x, y + l * 1.1, z]);
    this.d.parte({ t: 'bandeira', x: a, y: b, l });
    return this;
  }

  /** um objeto solto no chão: barril, caixote, saco */
  barril(x: number, z: number, r = 4, h = 9) {
    this.cilindro(x, z, r, 0, h, MADEIRA);
    const [a, b] = this.p([x, h * 0.5, z]);
    this.d.l(`M${a - r} ${b}a${r} ${r * 0.3} 0 0 0 ${r * 2} 0`, 'tinta', 1);
    return this;
  }
  caixote(x: number, z: number, t = 8, y = 0) {
    this.bloco(x, x + t, z, z + t, y, y + t, MADEIRA).topo(x, x + t, z, z + t, y + t, 'palha');
    this.linha([[x, y, z], [x + t, y + t, z]], 'madeiraS', 1.1);
    return this;
  }
  pessoa(x: number, z: number, roupa: Tinta = 'telha') {
    const [a, b] = this.p([x, 0, z]);
    this.d.p(eli(a + 2, b, 4, 1.4), 'sombra', false);
    this.d.p(pol(a - 3, b, a - 2, b - 8, a + 2, b - 8, a + 3, b), roupa, true, 1);
    this.d.p(eli(a, b - 10.5, 2.6), 'pele', true, 1);
    return this;
  }
  /** uma copa de árvore no chão (para praças, jardins e quintais) */
  arvore(x: number, z: number, r: number) {
    const [a, b] = this.p([x, 0, z]);
    this.d.p(eli(a + r * 0.5, b, r * 0.95, r * 0.36), 'sombra', false);
    this.d.arvore(a, b, r);
    return this;
  }
  /** um caminho em curvas: 'M' x y z, 'L' x y z, 'Q' cx cy cz x y z, 'Z' */
  curva(passos: (string | P3)[], f?: Tinta, s: Tinta | boolean = true, w = TRACO, a?: number) {
    let d = '';
    for (const p of passos) {
      if (typeof p === 'string') d += p;
      else {
        const [x, y] = this.p(p);
        d += `${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10} `;
      }
    }
    this.d.p(d, f, s, w, a);
    return this;
  }

  /** bloco de paredes inclinadas para dentro (muralhas e casas de anões, pirâmides truncadas) */
  talude(x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, i: number, m: Material, tampa?: Tinta) {
    this.face([[x1, y0, z0], [x1, y0, z1], [x1 - i, y1, z1 - i], [x1 - i, y1, z0 + i]], m[1]);
    this.face([[x0, y0, z0], [x1, y0, z0], [x1 - i, y1, z0 + i], [x0 + i, y1, z0 + i]], m[0]);
    if (tampa) this.face([[x0 + i, y1, z0 + i], [x1 - i, y1, z0 + i], [x1 - i, y1, z1 - i], [x0 + i, y1, z1 - i]], tampa);
    return this;
  }

  /**
   * Telhado de quatro águas de beiral curvo, com as pontas levantadas (oriental). `lev` é quanto a ponta sobe,
   * `ri` quanto a cumeeira é mais curta de cada lado.
   */
  telhadoCurvo(x0: number, x1: number, z0: number, z1: number, h: number, r: number, m: Material, o = 7, lev = 6, ri = 10) {
    const xm = (x0 + x1) / 2, zm = (z0 + z1) / 2;
    const A: P3 = [x0 - o, h + lev, z0 - o], B: P3 = [x1 + o, h + lev, z0 - o], E: P3 = [x1 + o, h + lev, z1 + o];
    const C: P3 = [x0 + ri, h + r, zm], D: P3 = [x1 - ri, h + r, zm];
    // água de trás e da direita (na sombra)
    this.curva(['M', [x0 - o, h + lev, z1 + o], 'Q', [xm, h - 3, z1 + o], E, 'Q', [x1 - ri * 0.4, h + r * 0.35, zm + (z1 - zm) * 0.4], D, 'L', C, 'z'], m[1]);
    this.curva(['M', B, 'Q', [x1 + o * 0.2, h - 3, zm], E, 'Q', [x1 - ri * 0.3, h + r * 0.3, zm + (z1 - zm) * 0.5], D, 'Q', [x1 - ri * 0.3, h + r * 0.3, z0], B, 'z'], m[1]);
    // água da frente
    this.curva(['M', A, 'Q', [xm, h - 6, z0 - o], B, 'Q', [x1 - ri * 0.5, h + r * 0.3, z0], D, 'L', C, 'Q', [x0 + ri * 0.5, h + r * 0.3, z0], A, 'z'], m[0]);
    // canaletas das telhas
    const n = Math.max(3, Math.round((x1 - x0) / 9));
    for (let k = 1; k < n; k++) {
      const t = k / n;
      this.curva(['M', [x0 - o + (x1 - x0 + 2 * o) * t, h + lev - 4 * lev * t * (1 - t) * 1.6 - 1, z0 - o], 'L', [x0 + ri + (x1 - x0 - 2 * ri) * t, h + r - 1, zm]], undefined, m[1], 1.3, 0.85);
    }
    this.curva(['M', A, 'Q', [xm, h - 6, z0 - o], B], undefined, 'tinta', 2.6);
    this.curva(['M', [C[0] - 4, C[1] + 3, C[2]], 'Q', [C[0], C[1] - 1, C[2]], [C[0] + 4, C[1], C[2]], 'L', [D[0] - 4, D[1], D[2]], 'Q', [D[0], D[1] - 1, D[2]], [D[0] + 4, D[1] + 3, D[2]]], undefined, 'tinta', 3.2);
    this.linha([D, B], 'tinta', 1.6).linha([C, A], 'tinta', 1.2, 0.7);
    return this;
  }

  /** telhado de folha dos elfos: empena de curvas côncavas que sobe numa ponta */
  telhadoFolha(x0: number, x1: number, z0: number, z1: number, h: number, r: number, m: Material, parede: Material, o = 5) {
    const xm = (x0 + x1) / 2, w = x1 - x0;
    const T: P3 = [xm, h + r, z0 - o], Tf: P3 = [xm, h + r, z1];
    // água da direita, funda
    this.curva(['M', T, 'L', Tf, 'Q', [x1 - w * 0.2, h + r * 0.3, z1], [x1 + o, h - 2, z1], 'L', [x1 + o, h - 2, z0 - o], 'Q', [x1 - w * 0.2, h + r * 0.3, z0 - o], T, 'z'], m[1]);
    // a água da esquerda (só aparece a beirada)
    this.curva(['M', T, 'L', Tf, 'Q', [x0 + w * 0.2, h + r * 0.3, z1], [x0 - o, h - 2, z1], 'L', [x0 - o, h - 2, z0 - o], 'Q', [x0 + w * 0.2, h + r * 0.3, z0 - o], T, 'z'], m[0]);
    this.curva(['M', [x0, h, z0], 'Q', [x0 + w * 0.3, h + r * 0.3, z0], [xm, h + r - 4, z0], 'Q', [x1 - w * 0.3, h + r * 0.3, z0], [x1, h, z0], 'z'], parede[0], false);
    this.curva(['M', [x0 - o, h - 2, z0 - o], 'Q', [x0 + w * 0.2, h + r * 0.3, z0 - o], T, 'Q', [x1 - w * 0.2, h + r * 0.3, z0 - o], [x1 + o, h - 2, z0 - o]], undefined, m[0], 4.4);
    this.curva(['M', [x0 - o, h - 2, z0 - o], 'Q', [x0 + w * 0.2, h + r * 0.3, z0 - o], T, 'Q', [x1 - w * 0.2, h + r * 0.3, z0 - o], [x1 + o, h - 2, z0 - o]], undefined, 'tinta', 1.2);
    // a ponta, com um arremate curvo
    this.curva(['M', T, 'Q', [xm, h + r + 7, z0 - o], [xm + 4, h + r + 9, z0 - o]], undefined, 'tinta', 2);
    this.curva(['M', [x1 + o, h - 2, z0 - o], 'q4 0 6 -4'], undefined, 'tinta', 2);
    this.linha([T, Tf], 'tinta', 1.6);
    return this;
  }

  /** cúpula em bulbo (deserto) */
  bulbo(x: number, z: number, raio: number, y: number, m: Material, alto = 1.5) {
    const [a, b] = this.p([x, y, z]);
    const h = raio * alto, ry = raio * 0.28, q = (v: number) => Math.round(v * 10) / 10;
    this.d.p(`M${q(a - raio * 0.8)} ${b}C${q(a - raio * 1.45)} ${q(b - h * 0.55)} ${q(a - raio * 0.2)} ${q(b - h * 0.72)} ${a} ${q(b - h)}C${q(a + raio * 0.2)} ${q(b - h * 0.72)} ${q(a + raio * 1.45)} ${q(b - h * 0.55)} ${q(a + raio * 0.8)} ${b}a${q(raio * 0.8)} ${q(ry)} 0 0 1 ${q(-raio * 1.6)} 0z`, m[0], true, TRACO);
    this.d.p(`M${a} ${q(b - h)}C${q(a + raio * 0.2)} ${q(b - h * 0.72)} ${q(a + raio * 1.45)} ${q(b - h * 0.55)} ${q(a + raio * 0.8)} ${b}q${q(-raio * 0.2)} ${q(ry * 0.8)} ${q(-raio * 0.55)} ${q(ry * 0.9)}C${q(a + raio * 0.75)} ${q(b - h * 0.45)} ${q(a + raio * 0.05)} ${q(b - h * 0.7)} ${a} ${q(b - h)}z`, m[1], false);
    this.d.l(`M${a} ${q(b - h)}v-6`, 'tinta', 1.6).p(eli(a, b - h - 4, 2), 'ouro', true, 0.9);
    return this;
  }

  /** um arco (porta ou janela), com a ponta em ogiva se `ogiva` */
  arco(x: number, y: number, w: number, h: number, z = 0, f: Tinta = 'escuro', ogiva = false, borda: Tinta | boolean = true) {
    const [a, b] = this.p([x - w / 2, y, z]);
    const topo = ogiva ? `q0 ${-w * 0.55} ${w / 2} ${-w * 0.8}q${w / 2} ${w * 0.25} ${w / 2} ${w * 0.8}` : `a${w / 2} ${w / 2} 0 0 1 ${w} 0`;
    this.d.p(`M${a} ${b}v${-(h - (ogiva ? w * 0.8 : w / 2))}${topo}v${h - (ogiva ? w * 0.8 : w / 2)}z`, f, borda, 1.2);
    return this;
  }

  /** disco de pé na frente (rosácea, escudo, emblema) */
  disco(x: number, y: number, raio: number, z = 0, f: Tinta = 'ouro', w = 1.2) {
    const [a, b] = this.p([x, y, z]);
    this.d.p(eli(a, b, raio), f, true, w);
    return this;
  }

  /** uma caveira pequena */
  caveira(x: number, y: number, z = 0, r = 4) {
    const [a, b] = this.p([x, y, z]);
    this.d.p(eli(a, b - r * 0.2, r, r * 0.9), 'osso', true, 1).p(ret(a - r * 0.55, b + r * 0.4, r * 1.1, r * 0.6), 'osso', true, 0.8);
    this.d.p(eli(a - r * 0.4, b - r * 0.1, r * 0.28), 'escuro', false).p(eli(a + r * 0.4, b - r * 0.1, r * 0.28), 'escuro', false);
    return this;
  }
  /** uma chama parada com a parte que treme */
  fogo(x: number, y: number, z: number, r = 4) {
    const [a, b] = this.p([x, y, z]);
    this.d.parte({ t: 'fogo', x: a, y: b, r });
    return this;
  }
  fumaca(x: number, y: number, z: number) {
    const [a, b] = this.p([x, y, z]);
    this.d.parte({ t: 'fumaca', x: a, y: b });
    return this;
  }

  /** um arbusto ou canteiro redondo */
  moita(x: number, z: number, r = 4, f: Tinta = 'folha') {
    const [a, b] = this.p([x, 0, z]);
    this.d.p(eli(a, b - r * 0.55, r, r * 0.72), f, true, 1);
    this.d.p(eli(a - r * 0.3, b - r * 0.85, r * 0.45, r * 0.3), 'folhaL', false);
    return this;
  }
}

export const GRANITO: Material = ['granito', 'granitoS'];
export const ADOBE: Material = ['adobe', 'adobeS'];
export const BRANCO: Material = ['vela', 'velaS'];
export const JADE: Material = ['jade', 'jadeS'];
export const LACA: Material = ['laca', 'lacaS'];
export const COBRE: Material = ['cobre', 'cobreS'];
export const COURO: Material = ['couro', 'couroS'];
export const FERRO: Material = ['ferro', 'ferroS'];
export const OSSO: Material = ['osso', 'ossoS'];
export const AREIA: Material = ['areia', 'areiaS'];
