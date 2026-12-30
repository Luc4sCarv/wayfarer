// O quadro inteiro como imagem (PNG), desenhado num canvas próprio: não é uma foto da tela.
import { CATEGORIAS, type NoDiario } from './modelo';
import { inclinacao, type Seta } from './quadro';

export interface Cores {
  fundo: string;
  cartao: string;
  texto: string;
  fraco: string;
  borda: string;
  acento: string;
  fonte: string;
}
export interface SetaDesenhada extends Pick<Seta, 'd' | 'ponta' | 'meio'> {
  nome?: string;
  /** veio de uma relação da Biblioteca */
  relacao?: boolean;
}
export interface ConteudoDoCartao {
  titulo?: string;
  sub?: string;
  texto: string;
  imagem?: string;
}
export const COR_CATEGORIA: Record<(typeof CATEGORIAS)[number]['id'], string> = { pessoa: '#3d86d6', lugar: '#3a9e5c', pista: '#d28a1c' };

/** quebra o texto na largura, respeitando as quebras que a pessoa fez */
export function quebrar(texto: string, largura: number, medir: (s: string) => number, maximo: number): string[] {
  const linhas: string[] = [];
  for (const paragrafo of texto.split('\n')) {
    let linha = '';
    for (const palavra of paragrafo.split(' ')) {
      const junto = linha ? `${linha} ${palavra}` : palavra;
      if (medir(junto) <= largura) {
        linha = junto;
        continue;
      }
      if (linha) linhas.push(linha);
      linha = palavra;
      // palavra maior que a linha: corta
      while (linha.length > 1 && medir(linha) > largura) {
        let k = linha.length - 1;
        while (k > 1 && medir(linha.slice(0, k)) > largura) k--;
        linhas.push(linha.slice(0, k));
        linha = linha.slice(k);
      }
    }
    linhas.push(linha);
    if (linhas.length >= maximo) break;
  }
  if (linhas.length > maximo) linhas.length = maximo;
  return linhas;
}

function formaDe(n: NoDiario): Path2D {
  const p = new Path2D();
  const { x, y, w, h } = n;
  if (n.forma === 'decisao') {
    p.moveTo(x + w / 2, y);
    p.lineTo(x + w, y + h / 2);
    p.lineTo(x + w / 2, y + h);
    p.lineTo(x, y + h / 2);
    p.closePath();
  } else if (n.forma === 'dado') {
    const s = inclinacao(n);
    p.moveTo(x + s, y);
    p.lineTo(x + w, y);
    p.lineTo(x + w - s, y + h);
    p.lineTo(x, y + h);
    p.closePath();
  } else p.roundRect(x, y, w, h, n.forma === 'inicio' ? h / 2 : 8);
  return p;
}

const carregar = (url: string) =>
  new Promise<HTMLImageElement | null>((fim) => {
    const i = new Image();
    i.onload = () => fim(i);
    i.onerror = () => fim(null);
    i.src = url;
  });

export async function quadroEmImagem(nos: readonly NoDiario[], setas: readonly SetaDesenhada[], conteudo: (n: NoDiario) => ConteudoDoCartao, cores: Cores): Promise<Blob> {
  if (!nos.length) throw new Error('O quadro está vazio.');
  const imagens = new Map<string, HTMLImageElement | null>();
  for (const n of nos) {
    const u = conteudo(n).imagem;
    if (u && !imagens.has(u)) imagens.set(u, await carregar(u));
  }
  const margem = 40;
  const x0 = Math.min(...nos.map((n) => n.x), ...setas.map((s) => s.meio.x - 40)) - margem;
  const y0 = Math.min(...nos.map((n) => n.y), ...setas.map((s) => s.meio.y - 16)) - margem;
  const x1 = Math.max(...nos.map((n) => n.x + n.w), ...setas.map((s) => s.meio.x + 40)) + margem;
  const y1 = Math.max(...nos.map((n) => n.y + n.h), ...setas.map((s) => s.meio.y + 16)) + margem;
  const escala = Math.min(2, 6000 / Math.max(x1 - x0, y1 - y0), Math.sqrt(24e6 / ((x1 - x0) * (y1 - y0))));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round((x1 - x0) * escala));
  c.height = Math.max(1, Math.round((y1 - y0) * escala));
  const g = c.getContext('2d')!;
  g.fillStyle = cores.fundo;
  g.fillRect(0, 0, c.width, c.height);
  g.setTransform(escala, 0, 0, escala, -x0 * escala, -y0 * escala);
  const fonte = (tam: number, peso = 400) => (g.font = `${peso} ${tam}px ${cores.fonte}`);
  const escrever = (texto: string, x: number, y: number, largura: number, altura: number, tam: number, meio = false, peso = 400) => {
    fonte(tam, peso);
    const passo = tam * 1.4;
    const linhas = quebrar(texto, largura, (s) => g.measureText(s).width, Math.max(1, Math.floor(altura / passo)));
    let ly = meio ? y + (altura - linhas.length * passo) / 2 : y;
    g.textBaseline = 'middle';
    g.textAlign = meio ? 'center' : 'left';
    for (const l of linhas) {
      g.fillText(l, meio ? x + largura / 2 : x, ly + passo / 2);
      ly += passo;
    }
  };

  for (const n of nos.filter((n) => n.tipo === 'grupo')) {
    const p = formaDe(n);
    g.globalAlpha = 0.55;
    g.fillStyle = cores.cartao;
    g.fill(p);
    g.globalAlpha = 1;
    g.strokeStyle = cores.borda;
    g.lineWidth = 1.5;
    g.stroke(p);
    g.fillStyle = cores.fraco;
    escrever(n.texto, n.x + 12, n.y + 6, n.w - 24, 24, 13, false, 700);
  }
  g.lineJoin = 'round';
  for (const s of setas) {
    g.strokeStyle = g.fillStyle = s.relacao ? cores.acento : cores.fraco;
    g.lineWidth = 2;
    g.setLineDash(s.relacao ? [7, 5] : []);
    g.stroke(new Path2D(s.d));
    g.setLineDash([]);
    g.fill(new Path2D(`M${s.ponta.split(' ').join('L')}Z`));
  }
  for (const n of nos.filter((n) => n.tipo !== 'grupo')) {
    const p = formaDe(n);
    const info = conteudo(n);
    g.fillStyle = cores.cartao;
    g.fill(p);
    g.strokeStyle = n.cat ? COR_CATEGORIA[n.cat] : cores.borda;
    g.lineWidth = n.cat ? 3 : 1.5;
    g.setLineDash(n.forma === 'nota' || n.cat === 'pista' ? [6, 4] : []);
    g.stroke(p);
    g.setLineDash([]);
    g.save();
    g.clip(p);
    g.fillStyle = cores.texto;
    const img = info.imagem ? imagens.get(info.imagem) : null;
    const desenharImagem = (x: number, y: number, w: number, h: number) => {
      if (!img || w <= 0 || h <= 0) return;
      const f = Math.min(w / img.naturalWidth, h / img.naturalHeight);
      g.drawImage(img, x + (w - img.naturalWidth * f) / 2, y + (h - img.naturalHeight * f) / 2, img.naturalWidth * f, img.naturalHeight * f);
    };
    if (n.forma) {
      const dentro = n.forma === 'decisao' ? 0.22 : 0.06;
      escrever(info.sub ? `${info.texto}\n→ ${info.sub}` : info.texto, n.x + n.w * dentro, n.y + 4, n.w * (1 - 2 * dentro), n.h - 8, 14, true);
    } else if (n.tipo === 'imagem') {
      const legenda = info.texto ? Math.min(n.h * 0.4, 40) : 0;
      desenharImagem(n.x, n.y, n.w, n.h - legenda);
      if (legenda) escrever(info.texto, n.x + 8, n.y + n.h - legenda, n.w - 16, legenda, 13, true);
    } else if (info.titulo !== undefined) {
      let y = n.y + 8;
      escrever(info.titulo, n.x + 10, y, n.w - 20, 22, 14, false, 700);
      y += 22;
      if (info.sub) {
        g.fillStyle = cores.fraco;
        escrever(info.sub, n.x + 10, y, n.w - 20, 18, 11.5);
        g.fillStyle = cores.texto;
        y += 20;
      }
      if (img) {
        const h = Math.max(0, Math.min(n.h * 0.45, n.y + n.h - y - 40));
        desenharImagem(n.x + 10, y, n.w - 20, h);
        y += h + 4;
      }
      escrever(info.texto, n.x + 10, y, n.w - 20, n.y + n.h - y - 6, 12.5);
    } else escrever(info.texto, n.x + 10, n.y + 8, n.w - 20, n.h - 12, 14);
    g.restore();
  }
  for (const s of setas) {
    if (!s.nome) continue;
    fonte(12, 600);
    const w = Math.min(220, g.measureText(s.nome).width) + 12;
    g.fillStyle = cores.fundo;
    g.fillRect(s.meio.x - w / 2, s.meio.y - 10, w, 20);
    g.fillStyle = s.relacao ? cores.acento : cores.texto;
    escrever(s.nome, s.meio.x - w / 2 + 6, s.meio.y - 10, w - 12, 20, 12, true, 600);
  }
  return new Promise((ok, erro) => c.toBlob((b) => (b ? ok(b) : erro(new Error('Não deu para gerar a imagem.'))), 'image/png'));
}
