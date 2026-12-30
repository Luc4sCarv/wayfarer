// Peças de que os ícones são feitos: caminhos SVG numa caixa de -50 a 50 (chão perto de y = 32), com a luz vindo do
// noroeste (face esquerda clara, direita na sombra) e a sombra no chão caindo para sudeste.

/** nomes das tintas; "telha" é a cor de destaque do ícone */
export type Tinta =
  | 'tinta' | 'sombra' | 'parede' | 'paredeS' | 'pedra' | 'pedraS' | 'pedraL' | 'telha' | 'telhaS' | 'telhaL'
  | 'madeira' | 'madeiraS' | 'palha' | 'palhaS' | 'folha' | 'folhaS' | 'folhaL' | 'tronco' | 'pinho' | 'pinhoS'
  | 'rocha' | 'rochaS' | 'rochaL' | 'neve' | 'neveS' | 'agua' | 'aguaL' | 'terra' | 'terraS' | 'grama' | 'gramaS'
  | 'areia' | 'areiaS' | 'ouro' | 'ouroS' | 'escuro' | 'luz' | 'branco' | 'osso' | 'ossoS' | 'vermelho' | 'magia'
  | 'magiaL' | 'sangue' | 'fogo' | 'fogoL' | 'pele' | 'peleS' | 'vela' | 'velaS'
  | 'reboco' | 'rebocoS' | 'tijolo' | 'tijoloS' | 'ardosia' | 'ardosiaS'
  // das outras civilizações: adobe, telha verde dos elfos, laca, cobre, couro, ferro e granito
  | 'adobe' | 'adobeS' | 'jade' | 'jadeS' | 'jadeL' | 'laca' | 'lacaS' | 'cobre' | 'cobreS' | 'couro' | 'couroS' | 'ferro' | 'ferroS' | 'granito' | 'granitoS' | 'granitoL'
  // dos biomas: flores e coral, cristal, brilho dos fungos, folhas de outono
  | 'rosa' | 'rosaS' | 'rosaL' | 'coral' | 'coralS' | 'gema' | 'gemaS' | 'gemaL' | 'vivo' | 'vivoS' | 'outono' | 'outonoS' | 'roxo' | 'roxoS';

export interface Camada {
  d: string;
  f?: Tinta;
  /** contorno: `true` = tinta escura */
  s?: Tinta | false;
  w?: number;
  /** transparência */
  a?: number;
  /** deslocamento (para juntar desenhos) */
  dx?: number;
  dy?: number;
}

/** o que se mexe (desenhado por cima, parado ou animado) */
export type Parte =
  | { t: 'bandeira'; x: number; y: number; l?: number }
  | { t: 'fumaca'; x: number; y: number }
  | { t: 'moinho'; x: number; y: number; r: number }
  | { t: 'farol'; x: number; y: number }
  | { t: 'ondas'; x: number; y: number; l: number }
  | { t: 'aves'; x: number; y: number; e?: number }
  | { t: 'brilho'; x: number; y: number; r: number }
  | { t: 'fogo'; x: number; y: number; r: number };

const n = (v: number) => Math.round(v * 10) / 10;
export const ret = (x: number, y: number, w: number, h: number) => `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}z`;
export const pol = (...p: number[]) => `M${p.map(n).join(' ')}z`;
export const traco = (...p: number[]) => `M${p.map(n).join(' ')}`;
export const eli = (x: number, y: number, rx: number, ry = rx) => `M${n(x - rx)} ${n(y)}a${n(rx)} ${n(ry)} 0 1 0 ${n(2 * rx)} 0a${n(rx)} ${n(ry)} 0 1 0 ${n(-2 * rx)} 0z`;

export class Desenho {
  /** lado da caixa em que o desenho foi feito: -lado/2 a lado/2 (os prédios de cidade são desenhados em pontos do mapa) */
  lado = 100;
  camadas: Camada[] = [];
  partes: Parte[] = [];
  p(d: string, f?: Tinta, s: Tinta | boolean = true, w?: number, a?: number) {
    this.camadas.push({ d, ...(f ? { f } : {}), s: s === true ? 'tinta' : s, ...(w ? { w } : {}), ...(a !== undefined ? { a } : {}) });
    return this;
  }
  /** linha sem preenchimento */
  l(d: string, cor: Tinta = 'tinta', w = 2, a?: number) {
    this.camadas.push({ d, s: cor, w, ...(a !== undefined ? { a } : {}) });
    return this;
  }
  parte(p: Parte) {
    this.partes.push(p);
    return this;
  }
  /** sombra no chão, puxada para sudeste */
  sombra(cx: number, y: number, rx: number, ry = rx * 0.24) {
    return this.p(eli(cx + rx * 0.22, y + ry * 0.3, rx, ry), 'sombra', false);
  }

  /** casa de frente, telhado de duas águas; `y` é o chão */
  casa(x: number, y: number, w: number, h: number, o: { telha?: boolean; palha?: boolean; chamine?: boolean } = {}) {
    const p = h * 0.55, meio = w / 2;
    const [t, ts]: [Tinta, Tinta] = o.palha ? ['palha', 'palhaS'] : ['telha', 'telhaS'];
    if (o.chamine) {
      this.p(ret(x + w * 0.16, y - h - 1, w * 0.12, h * 0.3), 'pedraS');
      this.parte({ t: 'fumaca', x: x + w * 0.22, y: y - h - 2 });
    }
    this.p(ret(x - meio, y - p, w, p), 'parede', false);
    this.p(ret(x + w * 0.08, y - p, w * 0.42, p), 'paredeS', false);
    this.p(ret(x - meio, y - p, w, p), undefined);
    this.p(pol(x - meio - w * 0.08, y - p + 1, x - w * 0.22, y - h, x + w * 0.26, y - h, x + meio + w * 0.08, y - p + 1), t);
    this.p(pol(x + w * 0.26, y - h, x + meio + w * 0.08, y - p + 1, x + w * 0.04, y - p + 1), ts);
    this.p(ret(x - w * 0.28, y - p * 0.62, w * 0.18, p * 0.62), 'madeiraS', true, 1.2);
    this.p(ret(x + w * 0.16, y - p * 0.72, w * 0.17, p * 0.34), 'luz', true, 1.2);
    return this;
  }

  /** torre redonda; topo em cone (telha) ou com ameias */
  torre(x: number, y: number, w: number, h: number, topo: 'cone' | 'ameias' | 'nada' = 'cone', bandeira = false) {
    const m = w / 2;
    this.p(ret(x - m, y - h, w, h), 'pedra', false);
    this.p(ret(x + m * 0.15, y - h, m * 0.85, h), 'pedraS', false);
    this.p(ret(x - m, y - h, w, h), undefined);
    this.l(traco(x - m * 0.7, y - h * 0.3, x - m * 0.2, y - h * 0.3) + traco(x - m * 0.4, y - h * 0.62, x + m * 0.1, y - h * 0.62), 'pedraS', 1.4);
    this.p(ret(x - w * 0.09, y - h * 0.78, w * 0.18, h * 0.16), 'luz', true, 1.1);
    if (topo === 'cone') {
      const b = y - h, c = w * 1.15;
      this.p(pol(x - m * 1.35, b, x, b - c, x + m * 1.35, b), 'telha');
      this.p(pol(x, b - c, x + m * 1.35, b, x + m * 0.2, b), 'telhaS');
      if (bandeira) {
        this.l(traco(x, b - c, x, b - c - w * 0.75), 'tinta', 1.6);
        this.parte({ t: 'bandeira', x, y: b - c - w * 0.75, l: w * 0.85 });
      }
    } else if (topo === 'ameias') {
      const b = y - h, a = w * 0.22, mm = m * 1.18, d = (mm * 2) / 5;
      let s = `M${n(x - mm)} ${n(b + 2)}`;
      for (let i = 0; i < 5; i++) s += i % 2 ? `v${n(a)}h${n(d)}v${n(-a)}` : `${i ? '' : `v${n(-a - 3)}`}h${n(d)}`;
      s += `v${n(a + 3)}z`;
      this.p(s, 'pedraL');
      if (bandeira) {
        this.l(traco(x, b - 2, x, b - w * 1.1), 'tinta', 1.6);
        this.parte({ t: 'bandeira', x, y: b - w * 1.1, l: w * 0.85 });
      }
    }
    return this;
  }

  /** pano de muralha com ameias */
  muro(x0: number, x1: number, y: number, h: number) {
    const d = (x1 - x0) / Math.max(3, Math.round((x1 - x0) / 6) | 1);
    let s = `M${n(x0)} ${n(y)}v${n(-h - 4)}`;
    let alto = true;
    for (let x = x0; x < x1 - 0.1; x += d) {
      s += `h${n(Math.min(d, x1 - x))}`;
      if (x + d < x1 - 0.1) s += `v${alto ? 4 : -4}`;
      alto = !alto;
    }
    s += `V${n(y)}z`;
    this.p(s, 'pedra');
    this.l(traco(x0 + 3, y - h * 0.45, x0 + (x1 - x0) * 0.4, y - h * 0.45) + traco(x0 + (x1 - x0) * 0.55, y - h * 0.7, x1 - 4, y - h * 0.7), 'pedraS', 1.4);
    return this;
  }

  portao(x: number, y: number, w: number, h: number) {
    return this.p(`M${n(x - w / 2)} ${n(y)}v${n(-h + w / 2)}a${n(w / 2)} ${n(w / 2)} 0 0 1 ${n(w)} 0V${n(y)}z`, 'escuro');
  }

  /** árvore de copa redonda */
  arvore(x: number, y: number, r: number) {
    this.p(ret(x - r * 0.14, y - r * 0.7, r * 0.28, r * 0.7), 'tronco', true, 1.2);
    this.p(`M${n(x - r)} ${n(y - r * 1.1)}c${n(-r * 0.2)} ${n(-r * 0.7)} ${n(r * 0.3)} ${n(-r)} ${n(r * 0.65)} ${n(-r * 0.9)}c${n(r * 0.1)} ${n(-r * 0.5)} ${n(r * 0.9)} ${n(-r * 0.6)} ${n(r * 1.05)} ${n(-r * 0.05)}c${n(r * 0.55)} ${n(-r * 0.05)} ${n(r * 0.65)} ${n(r * 0.55)} ${n(r * 0.3)} ${n(r * 0.95)}c${n(r * 0.05)} ${n(r * 0.75)} ${n(-r * 0.7)} ${n(r * 0.8)} ${n(-r)} ${n(r * 0.55)}c${n(-r * 0.4)} ${n(r * 0.35)} ${n(-r * 1.05)} ${n(r * 0.1)} ${n(-r)} ${n(-r * 0.55)}z`, 'folha');
    this.p(`M${n(x + r * 0.95)} ${n(y - r * 1.35)}c${n(r * 0.1)} ${n(r * 0.75)} ${n(-r * 0.6)} ${n(r * 0.95)} ${n(-r * 0.95)} ${n(r * 0.6)}c${n(-r * 0.3)} ${n(r * 0.3)} ${n(-r * 0.8)} ${n(r * 0.1)} ${n(-r * 0.85)} ${n(-r * 0.25)}c${n(r * 0.8)} ${n(r * 0.05)} ${n(r * 1.5)} ${n(-r * 0.35)} ${n(r * 1.8)} ${n(-r * 0.35)}z`, 'folhaS', false);
    this.p(eli(x - r * 0.35, y - r * 1.65, r * 0.38, r * 0.3), 'folhaL', false);
    return this;
  }

  pinheiro(x: number, y: number, h: number, w: number) {
    this.p(ret(x - w * 0.08, y - h * 0.2, w * 0.16, h * 0.2), 'tronco', true, 1.2);
    for (const [base, alt, larg] of [[0.14, 0.45, 1], [0.38, 0.38, 0.8], [0.6, 0.4, 0.58]] as const) {
      const b = y - h * base, t = b - h * alt, l = (w * larg) / 2;
      this.p(pol(x - l, b, x, t, x + l, b, x + l * 0.3, b - h * 0.03), 'pinho');
      this.p(pol(x, t, x + l, b, x + l * 0.3, b - h * 0.03), 'pinhoS', false);
    }
    return this;
  }

  palmeira(x: number, y: number, h: number, lado = 1) {
    this.p(`M${n(x - 3)} ${n(y)}q${n(-4 * lado)} ${n(-h * 0.55)} ${n(5 * lado)} ${n(-h)}l${n(4 * lado)} ${n(1)}q${n(-7 * lado)} ${n(h * 0.45)} ${n(-3 * lado)} ${n(h - 1)}z`, 'tronco', true, 1.3);
    const tx = x + 7 * lado, ty = y - h;
    const folha = (dx: number, dy: number, q: number, f: Tinta) => this.p(`M${n(tx)} ${n(ty)}q${n(dx * 0.5)} ${n(dy - q)} ${n(dx)} ${n(dy)}q${n(-dx * 0.55)} ${n(-q * 0.15)} ${n(-dx)} ${n(-dy)}z`, f, true, 1.3);
    folha(-h * 0.5, h * 0.12, h * 0.34, 'folha');
    folha(h * 0.48, h * 0.16, h * 0.36, 'folhaS');
    folha(-h * 0.32, -h * 0.2, h * 0.14, 'folhaL');
    folha(h * 0.3, -h * 0.22, h * 0.12, 'folha');
    folha(-h * 0.2, h * 0.3, h * 0.3, 'folhaS');
    this.p(eli(tx - 2, ty + 3, 2.6), 'madeira', true, 1);
    return this;
  }

  /** um pico: face clara, face na sombra, cristas e neve */
  pico(x: number, y: number, w: number, h: number, neve = false) {
    const m = w / 2, tx = x - w * 0.02, ty = y - h;
    this.p(`M${n(x - m)} ${n(y)}L${n(x - m * 0.55)} ${n(y - h * 0.36)}L${n(x - m * 0.4)} ${n(y - h * 0.42)}L${n(tx)} ${n(ty)}L${n(x + m * 0.3)} ${n(y - h * 0.62)}L${n(x + m * 0.42)} ${n(y - h * 0.58)}L${n(x + m)} ${n(y)}Q${n(x)} ${n(y + h * 0.08)} ${n(x - m)} ${n(y)}z`, 'rocha');
    this.p(`M${n(tx)} ${n(ty)}L${n(x + m * 0.3)} ${n(y - h * 0.62)}L${n(x + m * 0.42)} ${n(y - h * 0.58)}L${n(x + m)} ${n(y)}Q${n(x + m * 0.55)} ${n(y + h * 0.05)} ${n(x + m * 0.14)} ${n(y + h * 0.04)}L${n(x + m * 0.24)} ${n(y - h * 0.22)}L${n(x + m * 0.04)} ${n(y - h * 0.42)}L${n(x + m * 0.12)} ${n(y - h * 0.6)}z`, 'rochaS', false);
    this.l(traco(tx - 1, ty + h * 0.22, x - m * 0.2, y - h * 0.4, x - m * 0.3, y - h * 0.2) + traco(x - m * 0.55, y - h * 0.36, x - m * 0.5, y - h * 0.18), 'rochaS', 1.6);
    this.l(traco(x - m * 0.62, y - h * 0.24, x - m * 0.5, y - h * 0.36, tx - 3, ty + h * 0.08), 'rochaL', 1.6);
    if (neve) {
      this.p(pol(tx, ty, x + m * 0.3, y - h * 0.62, x + m * 0.36, y - h * 0.5, x + m * 0.14, y - h * 0.62, x + m * 0.08, y - h * 0.5, x - m * 0.08, y - h * 0.66, x - m * 0.18, y - h * 0.54, x - m * 0.33, y - h * 0.5), 'neve', true, 1.3);
      this.p(pol(tx, ty, x + m * 0.3, y - h * 0.62, x + m * 0.36, y - h * 0.5, x + m * 0.14, y - h * 0.62, x + m * 0.08, y - h * 0.5, x + m * 0.02, y - h * 0.72), 'neveS', false);
    }
    return this;
  }
}
