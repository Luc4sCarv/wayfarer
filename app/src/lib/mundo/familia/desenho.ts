// O desenho da árvore genealógica num canvas: o mesmo para a tela e para a imagem que se baixa. Quem chama já pôs a
// posição e a escala no contexto; aqui é tudo em coordenadas da árvore.
import { CARTAO, type Arvore, type Estilo } from '../genealogia';

export interface Cartao {
  nome: string;
  /** "n. 1380", "1380 – 1402", "† 1402" ou nada */
  datas: string;
  /** cor da casa */
  cor: string | null;
  retrato: CanvasImageSource | null;
  brasao: CanvasImageSource | null;
  secreto: boolean;
  temFilhos: boolean;
  /** quantos descendentes estão recolhidos */
  escondidos: number;
}
export interface Cores {
  texto: string;
  fraco: string;
  linha: string;
  borda: string;
  fundo: string;
  cartao: string;
  acento: string;
  aviso: string;
  erro: string;
  fonte: string;
}

export function lerCores(el: Element): Cores {
  const s = getComputedStyle(el);
  const v = (n: string, p: string) => s.getPropertyValue(n).trim() || p;
  return { texto: v('--texto', '#222'), fraco: v('--muted', '#777'), linha: v('--muted', '#777'), borda: v('--borda', '#ccc'), fundo: v('--campo', '#fff'), cartao: v('--painel', '#f4f4f4'), acento: v('--sage', '#2f7d5a'), aviso: v('--aviso', '#b07c1e'), erro: v('--erro', '#c0392b'), fonte: s.fontFamily || 'sans-serif' };
}

/** nomes já quebrados em até duas linhas (por fonte e nome) */
const quebras = new Map<string, string[]>();
export const esquecerMedidas = () => quebras.clear();
const LARGURA_NOME = CARTAO.w - 73;
function quebrar(g: CanvasRenderingContext2D, nome: string): string[] {
  const k = `${g.font}|${nome}`;
  let r = quebras.get(k);
  if (r) return r;
  const cabe = (t: string) => g.measureText(t).width <= LARGURA_NOME;
  const cortar = (t: string) => {
    if (cabe(t)) return t;
    let n = t.length;
    while (n > 1 && !cabe(`${t.slice(0, n)}…`)) n--;
    return `${t.slice(0, n)}…`;
  };
  const p = nome.split(/\s+/);
  let primeira = p[0];
  let i = 1;
  while (i < p.length && cabe(`${primeira} ${p[i]}`)) primeira += ` ${p[i++]}`;
  r = i < p.length ? [cortar(primeira), cortar(p.slice(i).join(' '))] : [cortar(primeira)];
  quebras.set(k, r);
  return r;
}

/** desenha a imagem num quadrado, sem esticar: no meio da largura e perto do topo (numa em pé, é onde está o rosto) */
function quadrado(g: CanvasRenderingContext2D, img: CanvasImageSource, x: number, y: number, lado: number, raio: number) {
  const { width: w, height: h } = img as ImageBitmap;
  const s = Math.min(w, h);
  g.save();
  g.beginPath();
  g.roundRect(x, y, lado, lado, raio);
  g.clip();
  g.drawImage(img, (w - s) / 2, (h - s) * 0.1, s, s, x, y, lado, lado);
  g.restore();
}

export function cadeado(g: CanvasRenderingContext2D, x: number, y: number, cor: string) {
  g.strokeStyle = g.fillStyle = cor;
  g.lineWidth = 1.4;
  g.beginPath();
  g.arc(x + 4.5, y, 2.6, Math.PI, 0);
  g.stroke();
  g.fillRect(x + 0.5, y, 8, 6.5);
}

const TRACOS: Record<Estilo, number[]> = { normal: [], adotivo: [7, 5], noivo: [2, 4], ex: [10, 4, 2, 4], parente: [2, 4], impossivel: [5, 4] };

export interface Opcoes {
  /** o pedaço à vista, em coordenadas da árvore (nada fora dele é desenhado); null = tudo */
  vista: [number, number, number, number] | null;
  /** escala na tela: de longe, menos detalhe */
  k: number;
  selecionado: string | null;
  /** os botões "+" e de recolher (só na tela) */
  botoes: boolean;
}

export function desenharArvore(g: CanvasRenderingContext2D, a: Arvore, cartoes: ReadonlyMap<string, Cartao>, cores: Cores, o: Opcoes) {
  const fora = (x0: number, y0: number, x1: number, y1: number) => !!o.vista && (x1 < o.vista[0] || x0 > o.vista[2] || y1 < o.vista[1] || y0 > o.vista[3]);
  g.lineJoin = 'round';
  g.textBaseline = 'middle';
  // ---------- linhas ----------
  const rotulos: { x: number; y: number; texto: string }[] = [];
  for (const l of a.linhas) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of l.pontos) {
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    if (fora(x0, y0, x1, y1)) continue;
    g.strokeStyle = l.estilo === 'impossivel' ? cores.erro : l.secreto ? cores.aviso : cores.linha;
    // nunca mais fina que um ponto da tela, para continuar à vista de longe
    g.lineWidth = Math.max(l.estilo === 'impossivel' ? 2 : 1.5, 1 / o.k);
    g.setLineDash(l.secreto && l.estilo === 'normal' ? [4, 3] : TRACOS[l.estilo]);
    g.beginPath();
    l.pontos.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
    if (l.rotulo && o.k >= 0.5) {
      // no meio do trecho mais comprido
      let melhor = 0;
      let mx = 0;
      let my = 0;
      for (let i = 1; i < l.pontos.length; i++) {
        const [ax, ay] = l.pontos[i - 1];
        const [bx, by] = l.pontos[i];
        const d = Math.hypot(bx - ax, by - ay);
        if (d > melhor) [melhor, mx, my] = [d, (ax + bx) / 2, (ay + by) / 2];
      }
      rotulos.push({ x: mx, y: my, texto: l.rotulo });
    }
  }
  g.setLineDash([]);
  for (const [x, y] of a.desconhecidos) {
    if (fora(x - 10, y - 10, x + 10, y + 10)) continue;
    g.fillStyle = cores.fundo;
    g.strokeStyle = cores.fraco;
    g.lineWidth = 1;
    g.beginPath();
    g.arc(x, y, 9, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = cores.fraco;
    g.font = `600 11px ${cores.fonte}`;
    g.textAlign = 'center';
    g.fillText('?', x, y + 0.5);
    g.textAlign = 'left';
  }

  // ---------- cartões ----------
  for (const [id, p] of a.pessoas) {
    const c = cartoes.get(id);
    if (!c || fora(p.x - 14, p.y - 14, p.x + CARTAO.w + 14, p.y + CARTAO.h + 14)) continue;
    const { x, y } = p;
    const sel = id === o.selecionado;
    // muito longe o cartão vira um bloco cheio
    g.fillStyle = o.k < 0.12 ? (c.secreto ? cores.aviso : (c.cor ?? cores.linha)) : cores.cartao;
    g.beginPath();
    g.roundRect(x, y, CARTAO.w, CARTAO.h, 10);
    g.fill();
    if (o.k < 0.12 && !sel) continue;
    if (c.secreto) {
      g.globalAlpha = 0.1;
      g.fillStyle = cores.aviso;
      g.fill();
      g.globalAlpha = 1;
    }
    g.strokeStyle = c.secreto ? cores.aviso : (c.cor ?? cores.borda);
    g.lineWidth = c.cor ? 2.5 : 1.2;
    g.setLineDash(c.secreto ? [5, 3] : []);
    g.stroke();
    g.setLineDash([]);
    if (sel) {
      g.strokeStyle = cores.acento;
      g.lineWidth = 2.5;
      g.beginPath();
      g.roundRect(x - 4, y - 4, CARTAO.w + 8, CARTAO.h + 8, 13);
      g.stroke();
    }
    // muito longe: só o cartão e a cor
    if (o.k < 0.22) {
      if (c.cor) {
        g.fillStyle = c.cor;
        g.globalAlpha = 0.35;
        g.fillRect(x + 8, y + 8, CARTAO.w - 16, CARTAO.h - 16);
        g.globalAlpha = 1;
      }
      continue;
    }
    // retrato
    const rx = x + 9;
    const ry = y + 12;
    if (o.k >= 0.3 && c.retrato) quadrado(g, c.retrato, rx, ry, 46, 8);
    else {
      g.fillStyle = cores.fundo;
      g.beginPath();
      g.roundRect(rx, ry, 46, 46, 8);
      g.fill();
      g.fillStyle = cores.fraco;
      g.font = `600 17px ${cores.fonte}`;
      g.textAlign = 'center';
      g.fillText(c.nome.split(/\s+/).slice(0, 2).map((s) => [...s][0] ?? '').join('').toLocaleUpperCase('pt-BR'), rx + 23, ry + 24);
      g.textAlign = 'left';
    }
    // brasão da casa
    if (c.cor && o.k >= 0.3) {
      const bx = rx + 44;
      const by = ry + 42;
      g.fillStyle = c.cor;
      g.beginPath();
      g.arc(bx, by, 9.5, 0, Math.PI * 2);
      g.fill();
      if (c.brasao) quadrado(g, c.brasao, bx - 8, by - 8, 16, 8);
    }
    // nome e datas
    g.font = `600 13px ${cores.fonte}`;
    g.fillStyle = cores.texto;
    const linhas = quebrar(g, c.nome);
    const meioY = c.datas ? y + 26 : y + CARTAO.h / 2;
    linhas.forEach((t, i) => g.fillText(t, x + 64, meioY + (i - (linhas.length - 1) / 2) * 15));
    if (c.datas) {
      g.font = `11px ${cores.fonte}`;
      g.fillStyle = cores.fraco;
      // acima do botão de recolher, que ocupa os 10 pontos de baixo do cartão
      g.fillText(c.datas, x + 64, y + CARTAO.h - 20, CARTAO.w - 82);
    }
    if (c.secreto) cadeado(g, x + CARTAO.w - 16, y + CARTAO.h - 14, cores.aviso);
    if (!o.botoes) {
      if (c.escondidos) bolinha(g, cores, x + CARTAO.w / 2, y + CARTAO.h, `+${c.escondidos}`);
      continue;
    }
    if (o.k < 0.35) continue;
    bolinha(g, cores, x + CARTAO.w - 2, y + 2, '+', cores.acento);
    if (c.temFilhos) bolinha(g, cores, x + CARTAO.w / 2, y + CARTAO.h, c.escondidos ? `+${c.escondidos}` : '−');
  }

  // os rótulos das linhas ficam por cima de tudo
  g.font = `10.5px ${cores.fonte}`;
  g.textAlign = 'center';
  for (const r of rotulos) {
    const w = g.measureText(r.texto).width + 8;
    g.fillStyle = cores.fundo;
    g.fillRect(r.x - w / 2, r.y - 7, w, 14);
    g.fillStyle = cores.fraco;
    g.fillText(r.texto, r.x, r.y + 0.5);
  }
  g.textAlign = 'left';
}

function bolinha(g: CanvasRenderingContext2D, cores: Cores, x: number, y: number, texto: string, cor = cores.linha) {
  g.fillStyle = cores.cartao;
  g.strokeStyle = cor;
  g.lineWidth = 1.4;
  const w = texto.length > 1 ? 26 : 20;
  g.beginPath();
  g.roundRect(x - w / 2, y - 10, w, 20, 10);
  g.fill();
  g.stroke();
  g.fillStyle = cores.texto;
  g.font = `600 ${texto.length > 1 ? 11 : 15}px ${cores.fonte}`;
  g.textAlign = 'center';
  g.fillText(texto, x, y + 0.5);
  g.textAlign = 'left';
}

export interface Alvo {
  id: string;
  parte: 'mais' | 'recolher' | 'cartao';
}
/** o que está num ponto da árvore (os botões ganham dos cartões) */
export function alvoEm(a: Arvore, cartoes: ReadonlyMap<string, Cartao>, x: number, y: number, k: number): Alvo | null {
  let cartao: Alvo | null = null;
  for (const [id, p] of a.pessoas) {
    if (k >= 0.35) {
      if (Math.hypot(x - (p.x + CARTAO.w - 2), y - (p.y + 2)) <= 13) return { id, parte: 'mais' };
      if (cartoes.get(id)?.temFilhos && Math.abs(x - (p.x + CARTAO.w / 2)) <= 14 && Math.abs(y - (p.y + CARTAO.h)) <= 12) return { id, parte: 'recolher' };
    }
    if (x >= p.x && x <= p.x + CARTAO.w && y >= p.y && y <= p.y + CARTAO.h) cartao = { id, parte: 'cartao' };
  }
  return cartao;
}
