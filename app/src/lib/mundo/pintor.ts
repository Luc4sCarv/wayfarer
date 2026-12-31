// Desenha o grafo num canvas 2D. O que se repete (ponto com ícone, imagem redonda, nome) é desenhado uma vez num
// canvas à parte e depois só copiado: é o que mantém centenas de pontos leves.
import type { Grafo } from './grafo';
import { visualDoTipo } from './icones';

export interface Camera {
  /** o ponto do grafo que está no meio da tela */
  x: number;
  y: number;
  z: number;
}

export interface Cena {
  g: Grafo;
  x: Float64Array;
  y: Float64Array;
  raio: Float64Array;
  camera: Camera;
  /** sob o mouse ou escolhido: os vizinhos se destacam e o resto apaga */
  destaque: number | null;
  escolhido: number | null;
  /** achados da busca */
  achados: ReadonlySet<number> | null;
  /** 0..1 por ponto, no "ver o mundo nascer"; `null` = todos */
  presenca: Float32Array | null;
  /** o ponto que mostra o "+" de puxar ligação */
  alca: number | null;
  puxando: { de: number; x: number; y: number; alvo: number | null } | null;
}

export const ALCA = 10;

interface Cores {
  fundo: string;
  texto: string;
  suave: string;
  realce: string;
  superficie: string;
  borda: string;
}

/** raios em que o sprite é desenhado; entre um e outro, a imagem é esticada um pouco */
const TAMANHOS = [3, 4, 5, 6, 8, 10, 12, 14, 17, 20, 24, 29, 35, 42, 50, 60, 72];
const MAX_NOMES = 130;

export class Pintor {
  private ctx: CanvasRenderingContext2D;
  private cores!: Cores;
  private fonte = 'sans-serif';
  largura = 0;
  altura = 0;
  private dpr = 1;
  private pontos = new Map<string, HTMLCanvasElement>();
  private nomes = new Map<string, { c: HTMLCanvasElement; w: number }>();
  private imagens = new Map<string, HTMLCanvasElement | null>();
  private ordem: number[] = [];
  private ordemDe: Grafo | null = null;
  private tela = { x: new Float32Array(0), y: new Float32Array(0), r: new Float32Array(0) };

  constructor(
    private canvas: HTMLCanvasElement,
    private urlDe: (caminho: string) => string,
    private redesenhar: () => void,
  ) {
    this.ctx = canvas.getContext('2d')!;
    this.lerTema();
  }

  lerTema() {
    const s = getComputedStyle(this.canvas);
    const v = (nome: string, padrao: string) => s.getPropertyValue(nome).trim() || padrao;
    this.cores = { fundo: v('--janela', '#111'), texto: v('--texto', '#eee'), suave: v('--muted', '#999'), realce: v('--sage', '#6c9'), superficie: v('--menu', '#222'), borda: v('--borda-forte', '#777') };
    this.fonte = s.fontFamily || 'sans-serif';
    this.pontos.clear();
    this.nomes.clear();
  }

  redimensionar(largura: number, altura: number, dpr: number) {
    if (this.dpr !== dpr) {
      this.pontos.clear();
      this.nomes.clear();
    }
    this.largura = largura;
    this.altura = altura;
    this.dpr = dpr;
    this.canvas.width = Math.max(1, Math.round(largura * dpr));
    this.canvas.height = Math.max(1, Math.round(altura * dpr));
  }

  // ---------- coordenadas ----------
  paraTela(c: Camera, x: number, y: number): [number, number] {
    return [(x - c.x) * c.z + this.largura / 2, (y - c.y) * c.z + this.altura / 2];
  }
  paraGrafo(c: Camera, sx: number, sy: number): [number, number] {
    return [(sx - this.largura / 2) / c.z + c.x, (sy - this.altura / 2) / c.z + c.y];
  }
  /** Raio na tela: nunca some de tão longe, nem vira bolha de tão perto. */
  raioNaTela(c: Camera, r: number) {
    return Math.max(3, Math.min(64, r * c.z));
  }
  noEm(cena: Cena, sx: number, sy: number): number | null {
    let melhor: number | null = null;
    let dist = Infinity;
    for (let i = 0; i < cena.g.nos.length; i++) {
      if (cena.presenca && cena.presenca[i] <= 0) continue;
      const [x, y] = this.paraTela(cena.camera, cena.x[i], cena.y[i]);
      const d = Math.hypot(sx - x, sy - y);
      if (d <= Math.max(this.raioNaTela(cena.camera, cena.raio[i]), 7) + 2 && d < dist) {
        melhor = i;
        dist = d;
      }
    }
    return melhor;
  }
  lugarDaAlca(cena: Cena, i: number): [number, number] {
    const [x, y] = this.paraTela(cena.camera, cena.x[i], cena.y[i]);
    // num ponto miúdo (mundo grande visto de longe) o "+" não pode tampar o próprio ponto
    const r = Math.max(14, this.raioNaTela(cena.camera, cena.raio[i])) + 3;
    return [x + r * 0.75, y - r * 0.75];
  }
  alcaEm(cena: Cena, sx: number, sy: number): number | null {
    if (cena.alca === null) return null;
    const [x, y] = this.lugarDaAlca(cena, cena.alca);
    return Math.hypot(sx - x, sy - y) <= ALCA + 3 ? cena.alca : null;
  }

  // ---------- sprites ----------
  private folha(largura: number, altura: number) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(largura * this.dpr);
    c.height = Math.ceil(altura * this.dpr);
    const x = c.getContext('2d')!;
    x.scale(this.dpr, this.dpr);
    return { c, x };
  }
  private ponto(tipo: string, r: number): HTMLCanvasElement {
    const chave = `${tipo}|${r}`;
    let s = this.pontos.get(chave);
    if (s) return s;
    const lado = r * 2 + 4;
    const { c, x } = this.folha(lado, lado);
    const v = visualDoTipo(tipo);
    x.beginPath();
    x.arc(lado / 2, lado / 2, r, 0, Math.PI * 2);
    x.fillStyle = v.cor;
    x.fill();
    x.lineWidth = 1.5;
    x.strokeStyle = this.cores.fundo;
    x.stroke();
    if (r >= 8) {
      const k = (r * 1.15) / 24;
      x.translate(lado / 2 - 12 * k, lado / 2 - 12 * k);
      x.scale(k, k);
      x.strokeStyle = '#fff';
      x.lineWidth = 2.1;
      x.lineCap = 'round';
      x.lineJoin = 'round';
      x.stroke(new Path2D(v.d));
    }
    this.pontos.set(chave, (s = c));
    return s;
  }
  /** A imagem da entrada, recortada em círculo; enquanto carrega (ou se falhar), `null`. */
  private imagem(caminho: string): HTMLCanvasElement | null {
    const tem = this.imagens.get(caminho);
    if (tem !== undefined) return tem;
    this.imagens.set(caminho, null);
    const url = this.urlDe(caminho);
    if (!url) return null;
    const img = new Image();
    img.onload = () => {
      const L = 128;
      const c = document.createElement('canvas');
      c.width = c.height = L;
      const x = c.getContext('2d')!;
      x.beginPath();
      x.arc(L / 2, L / 2, L / 2, 0, Math.PI * 2);
      x.clip();
      const k = L / Math.min(img.naturalWidth, img.naturalHeight);
      x.drawImage(img, (L - img.naturalWidth * k) / 2, (L - img.naturalHeight * k) * 0.1, img.naturalWidth * k, img.naturalHeight * k);
      this.imagens.set(caminho, c);
      this.redesenhar();
    };
    img.src = url;
    return null;
  }
  private nome(texto: string, forte: boolean): { c: HTMLCanvasElement; w: number } {
    const chave = `${forte ? 1 : 0}${texto}`;
    let s = this.nomes.get(chave);
    if (s) return s;
    const fonte = `${forte ? 600 : 500} 12px ${this.fonte}`;
    this.ctx.font = fonte;
    let t = texto;
    while (t.length > 1 && this.ctx.measureText(t).width > 150) t = t.slice(0, -1);
    if (t !== texto) t = `${t.trimEnd()}…`;
    const w = Math.ceil(this.ctx.measureText(t).width) + 8;
    const { c, x } = this.folha(w, 18);
    x.font = fonte;
    x.textBaseline = 'middle';
    x.textAlign = 'center';
    x.lineJoin = 'round';
    x.lineWidth = 3.5;
    x.strokeStyle = this.cores.fundo;
    x.strokeText(t, w / 2, 9.5);
    x.fillStyle = this.cores.texto;
    x.fillText(t, w / 2, 9.5);
    // mundo enorme com muitos nomes diferentes: o cache não cresce sem fim
    if (this.nomes.size > 1500) this.nomes.clear();
    this.nomes.set(chave, (s = { c, w }));
    return s;
  }

  // ---------- desenhar ----------
  desenhar(cena: Cena) {
    const { ctx, dpr, largura: L, altura: A, cores } = this;
    const { g, camera, destaque, presenca, achados } = cena;
    const n = g.nos.length;
    if (this.tela.x.length < n) this.tela = { x: new Float32Array(n), y: new Float32Array(n), r: new Float32Array(n) };
    const { x: tx, y: ty, r: tr } = this.tela;
    for (let i = 0; i < n; i++) {
      tx[i] = (cena.x[i] - camera.x) * camera.z + L / 2;
      ty[i] = (cena.y[i] - camera.y) * camera.z + A / 2;
      tr[i] = this.raioNaTela(camera, cena.raio[i]) * (presenca ? presenca[i] : 1);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, L, A);

    // quem fica aceso
    let acesos: Set<number> | null = null;
    if (destaque !== null && destaque < n) {
      acesos = new Set([destaque]);
      for (const k of g.ligadas[destaque]) {
        acesos.add(g.arestas[k].a);
        acesos.add(g.arestas[k].b);
      }
    } else if (achados) acesos = new Set(achados);

    // linhas: um traço só por estilo
    const relacoes = new Path2D();
    const mencoes = new Path2D();
    const fortes: number[] = [];
    for (let k = 0; k < g.arestas.length; k++) {
      const l = g.arestas[k];
      const ax = tx[l.a], ay = ty[l.a], bx = tx[l.b], by = ty[l.b];
      if ((ax < 0 && bx < 0) || (ax > L && bx > L) || (ay < 0 && by < 0) || (ay > A && by > A)) continue;
      if (presenca && (presenca[l.a] <= 0 || presenca[l.b] <= 0)) continue;
      if (destaque !== null && (l.a === destaque || l.b === destaque)) {
        fortes.push(k);
        continue;
      }
      const p = l.relacao ? relacoes : mencoes;
      p.moveTo(ax, ay);
      p.lineTo(bx, by);
    }
    const grosso = Math.max(0.7, Math.min(1.8, 1.5 * camera.z));
    ctx.strokeStyle = cores.suave;
    ctx.lineWidth = grosso;
    ctx.globalAlpha = acesos ? 0.1 : 0.5;
    ctx.stroke(relacoes);
    ctx.lineWidth = grosso * 0.55;
    ctx.globalAlpha = acesos ? 0.07 : 0.3;
    ctx.stroke(mencoes);
    if (fortes.length) {
      ctx.strokeStyle = cores.realce;
      for (const k of fortes) {
        const l = g.arestas[k];
        ctx.globalAlpha = l.relacao ? 0.95 : 0.65;
        ctx.lineWidth = l.relacao ? 2.2 : 1;
        ctx.beginPath();
        ctx.moveTo(tx[l.a], ty[l.a]);
        ctx.lineTo(tx[l.b], ty[l.b]);
        ctx.stroke();
      }
    }

    // pontos: os apagados primeiro, para os acesos ficarem por cima
    const desenharPonto = (i: number, alfa: number) => {
      const r = tr[i];
      if (r <= 0.5 || tx[i] + r < 0 || tx[i] - r > L || ty[i] + r < 0 || ty[i] - r > A) return;
      ctx.globalAlpha = alfa;
      const no = g.nos[i];
      const img = no.imagem && r >= 13 ? this.imagem(no.imagem) : null;
      if (img) {
        ctx.drawImage(img, tx[i] - r, ty[i] - r, r * 2, r * 2);
        ctx.lineWidth = Math.max(2, r * 0.11);
        ctx.strokeStyle = visualDoTipo(no.tipo).cor;
        ctx.beginPath();
        ctx.arc(tx[i], ty[i], r, 0, Math.PI * 2);
        ctx.stroke();
        return;
      }
      const t = TAMANHOS.find((v) => v >= r) ?? TAMANHOS[TAMANHOS.length - 1];
      const s = this.ponto(no.tipo, t);
      const lado = (r * 2 * (t * 2 + 4)) / (t * 2);
      ctx.drawImage(s, tx[i] - lado / 2, ty[i] - lado / 2, lado, lado);
    };
    if (acesos) for (let i = 0; i < n; i++) if (!acesos.has(i)) desenharPonto(i, 0.18);
    for (let i = 0; i < n; i++) if (!acesos || acesos.has(i)) desenharPonto(i, 1);

    // anéis: escolhido, achados e o alvo da ligação sendo puxada
    ctx.globalAlpha = 1;
    ctx.strokeStyle = cores.realce;
    const anel = (i: number, folga: number, traco: number) => {
      ctx.lineWidth = traco;
      ctx.beginPath();
      ctx.arc(tx[i], ty[i], tr[i] + folga, 0, Math.PI * 2);
      ctx.stroke();
    };
    if (achados) for (const i of achados) anel(i, 3, 1.5);
    if (cena.escolhido !== null && cena.escolhido < n) anel(cena.escolhido, 4, 2.5);

    this.escrever(cena, acesos, fortes);

    // ligação sendo puxada
    if (cena.puxando) {
      const { de, x, y, alvo } = cena.puxando;
      ctx.globalAlpha = 1;
      ctx.strokeStyle = cores.realce;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(tx[de], ty[de]);
      ctx.lineTo(alvo === null ? x : tx[alvo], alvo === null ? y : ty[alvo]);
      ctx.stroke();
      ctx.setLineDash([]);
      if (alvo !== null) anel(alvo, 6, 3);
    }
    // o "+" de puxar uma ligação
    if (cena.alca !== null && cena.alca < n && !cena.puxando) {
      const [x, y] = this.lugarDaAlca(cena, cena.alca);
      ctx.globalAlpha = 1;
      ctx.fillStyle = cores.realce;
      ctx.beginPath();
      ctx.arc(x, y, ALCA, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = cores.fundo;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 4.5, y);
      ctx.lineTo(x + 4.5, y);
      ctx.moveTo(x, y - 4.5);
      ctx.lineTo(x, y + 4.5);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /** Nomes sem amontoar: por ordem de importância, cada um só entra se não cobrir outro. */
  private escrever(cena: Cena, acesos: Set<number> | null, fortes: number[]) {
    const { ctx, largura: L, altura: A, cores } = this;
    const { g, camera, destaque, escolhido, presenca } = cena;
    const { x: tx, y: ty, r: tr } = this.tela;
    if (this.ordemDe !== g) {
      this.ordemDe = g;
      this.ordem = g.nos.map((_, i) => i).sort((a, b) => g.nos[b].grau - g.nos[a].grau || a - b);
    }
    const CAIXA = 80;
    const ocupado = new Map<number, number[][]>();
    // de longe, num mundo cheio: poucos nomes e com folga entre eles, para o desenho continuar aparecendo
    const cheio = g.nos.length > 60;
    const maximo = !cheio ? MAX_NOMES : camera.z < 0.45 ? (acesos ? 40 : 24) : camera.z < 0.7 ? 50 : MAX_NOMES;
    const folga = cheio && !acesos && camera.z < 0.7 ? 14 : 0;
    const cabe = (x: number, y: number, w: number, h: number, obrigatorio: boolean) => {
      const chaves: number[] = [];
      for (let i = Math.floor(x / CAIXA); i <= Math.floor((x + w) / CAIXA); i++)
        for (let j = Math.floor(y / CAIXA); j <= Math.floor((y + h) / CAIXA); j++) chaves.push(i * 4099 + j);
      if (!obrigatorio)
        for (const k of chaves) for (const c of ocupado.get(k) ?? []) if (x < c[0] + c[2] && x + w > c[0] && y < c[1] + c[3] && y + h > c[1]) return false;
      for (const k of chaves) {
        const l = ocupado.get(k);
        if (l) l.push([x, y, w, h]);
        else ocupado.set(k, [[x, y, w, h]]);
      }
      return true;
    };
    let postos = 0;
    const vistos = new Set<number>();
    const por = (i: number, forte: boolean, obrigatorio: boolean) => {
      if (vistos.has(i) || postos >= maximo || (presenca && presenca[i] < 0.5)) return;
      vistos.add(i);
      if (tx[i] < -60 || tx[i] > L + 60 || ty[i] < -20 || ty[i] > A + 20) return;
      const s = this.nome(g.nos[i].nome, forte);
      const x = tx[i] - s.w / 2;
      const y = ty[i] + tr[i] + 2;
      if (!cabe(x - folga, y - folga, s.w + folga * 2, 15 + folga * 2, obrigatorio)) return;
      postos++;
      ctx.globalAlpha = 1;
      ctx.drawImage(s.c, x, y, s.w, 18);
    };
    if (destaque !== null) por(destaque, true, true);
    if (escolhido !== null && escolhido < g.nos.length) por(escolhido, true, true);
    if (acesos) {
      for (const i of this.ordem) if (acesos.has(i)) por(i, false, false);
    } else {
      // de muito longe, só os mais ligados têm nome
      const minimo = camera.z < 0.45 ? 4 : camera.z < 0.7 ? 2 : 0;
      for (const i of this.ordem) {
        if (g.nos[i].grau < minimo && g.nos.length > 25) break;
        por(i, false, false);
      }
    }
    // como se chamam as ligações do ponto destacado
    if (destaque !== null && fortes.length <= 14) {
      ctx.font = `500 11px ${this.fonte}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const k of fortes) {
        const l = g.arestas[k];
        if (!l.relacao) continue;
        let t = l.a === destaque ? l.deA : l.deB;
        if (t.length > 38) t = `${t.slice(0, 37)}…`;
        // mais perto do vizinho: os rótulos saem do meio, onde as linhas se cruzam
        const o = l.a === destaque ? l.b : l.a;
        const mx = tx[destaque] + (tx[o] - tx[destaque]) * 0.56;
        const my = ty[destaque] + (ty[o] - ty[destaque]) * 0.56;
        const w = ctx.measureText(t).width + 12;
        if (!cabe(mx - w / 2, my - 9, w, 18, false)) continue;
        ctx.globalAlpha = 0.96;
        ctx.fillStyle = cores.superficie;
        ctx.strokeStyle = cores.realce;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(mx - w / 2, my - 9, w, 18, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = cores.texto;
        ctx.fillText(t, mx, my + 0.5);
      }
    }
    ctx.globalAlpha = 1;
  }
}
