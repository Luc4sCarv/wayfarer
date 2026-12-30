// A névoa de "não explorado": uma grade própria sobre o mapa (1 = coberto) e o recorte do que os outros podem saber.
// Regra de ouro: o que está coberto não sai do computador do mestre — nem item, nem nome, nem terreno, nem imagem.
import type { ItemMapa, Mapa, Terreno } from './mapa';
import { novoId } from './modelo';

export interface Nevoa {
  celula: number;
  colunas: number;
  linhas: number;
  /** base64 de um byte por célula */
  dados: string;
  /** veio para os outros: desenha-se sem transparência nenhuma */
  opaca?: true;
}

const paraTexto = (d: Uint8Array) => {
  let s = '';
  for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode(...d.subarray(i, i + 0x8000));
  return btoa(s);
};
/** os bytes da grade; dado estragado vira tudo coberto (na dúvida, esconde) */
export function lerNevoa(n: Nevoa): Uint8Array {
  const r = new Uint8Array(n.colunas * n.linhas).fill(1);
  try {
    const t = atob(n.dados);
    if (t.length === r.length) for (let i = 0; i < r.length; i++) r[i] = t.charCodeAt(i) ? 1 : 0;
  } catch {
    /* fica coberto */
  }
  return r;
}
export const comDados = (n: Nevoa, d: Uint8Array): Nevoa => ({ ...n, dados: paraTexto(d) });

/** cerca de 30 mil células, em qualquer tamanho de mapa */
export function novaNevoa(largura: number, altura: number, coberta = true): Nevoa {
  const celula = Math.max(8, Math.ceil(Math.sqrt((largura * altura) / 30_000)));
  const colunas = Math.ceil(largura / celula), linhas = Math.ceil(altura / celula);
  return { celula, colunas, linhas, dados: paraTexto(new Uint8Array(colunas * linhas).fill(coberta ? 1 : 0)) };
}

/** um toque do pincel: cobre ou revela um disco. Muda `d` e diz se mudou. */
export function pintarNevoa(d: Uint8Array, n: Nevoa, x: number, y: number, raio: number, cobrir: boolean): boolean {
  const v = cobrir ? 1 : 0;
  let mudou = false;
  const c = n.celula;
  for (let j = Math.max(0, Math.floor((y - raio) / c)); j <= Math.min(n.linhas - 1, Math.floor((y + raio) / c)); j++) {
    for (let i = Math.max(0, Math.floor((x - raio) / c)); i <= Math.min(n.colunas - 1, Math.floor((x + raio) / c)); i++) {
      if (d[j * n.colunas + i] !== v && Math.hypot((i + 0.5) * c - x, (j + 0.5) * c - y) <= raio) {
        d[j * n.colunas + i] = v;
        mudou = true;
      }
    }
  }
  return mudou;
}

/** perguntas sobre o que está coberto; fora da grade vale a célula da beirada */
export function cobertura(n: Nevoa, d: Uint8Array = lerNevoa(n)) {
  const prender = (v: number, max: number) => Math.max(0, Math.min(max - 1, Math.floor(v / n.celula)));
  const ponto = (x: number, y: number) => d[prender(y, n.linhas) * n.colunas + prender(x, n.colunas)] === 1;
  /** alguma célula coberta encosta no retângulo? */
  const caixa = (x0: number, y0: number, x1: number, y1: number) => {
    for (let j = prender(y0, n.linhas); j <= prender(y1, n.linhas); j++) {
      for (let i = prender(x0, n.colunas); i <= prender(x1, n.colunas); i++) if (d[j * n.colunas + i]) return true;
    }
    return false;
  };
  return { ponto, caixa, celula: n.celula };
}
type Cobertura = ReturnType<typeof cobertura>;

/** os trechos de uma linha que estão a descoberto, com a fração do comprimento em que cada um começa e acaba */
export function cortarLinha(pontos: number[], c: Cobertura): { pontos: number[]; de: number; ate: number }[] {
  const passo = c.celula / 4;
  let total = 0;
  for (let k = 2; k < pontos.length; k += 2) total += Math.hypot(pontos[k] - pontos[k - 2], pontos[k + 1] - pontos[k - 1]);
  const trechos: { pontos: number[]; de: number; ate: number }[] = [];
  let atual: { pontos: number[]; de: number; ate: number } | null = null;
  let andado = 0;
  for (let k = 0; k + 3 < pontos.length; k += 2) {
    const [x0, y0, x1, y1] = [pontos[k], pontos[k + 1], pontos[k + 2], pontos[k + 3]];
    const comp = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.ceil(comp / passo));
    // a última amostra à vista deste segmento: é a ponta do trecho se a névoa começar logo depois
    let ultimo: [number, number] | null = null;
    for (let s = k ? 1 : 0; s <= n; s++) {
      const x = s === n ? x1 : x0 + ((x1 - x0) * s) / n, y = s === n ? y1 : y0 + ((y1 - y0) * s) / n;
      const onde = total ? (andado + (comp * s) / n) / total : 0;
      const trecho: { pontos: number[]; de: number; ate: number } | null = atual;
      if (c.ponto(x, y)) {
        if (trecho) {
          const p = trecho.pontos;
          if (ultimo && (p[p.length - 2] !== ultimo[0] || p[p.length - 1] !== ultimo[1])) p.push(...ultimo);
          trechos.push(trecho);
          atual = null;
        }
        ultimo = null;
        continue;
      }
      if (!trecho) atual = { pontos: [x, y], de: onde, ate: onde };
      else {
        trecho.ate = onde;
        // do meio de um trecho reto ficam só as pontas
        if (s === n) trecho.pontos.push(x, y);
      }
      ultimo = [x, y];
    }
    andado += comp;
  }
  if (atual) trechos.push(atual);
  return trechos.filter((t) => t.pontos.length >= 4 && t.ate - t.de > 0);
}

const dentroDoPoligono = (p: number[], x: number, y: number) => {
  let dentro = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (p[i + 1] > y !== p[j + 1] > y && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) dentro = !dentro;
  }
  return dentro;
};
/** a área fechada encosta em alguma coisa coberta (pela beira ou por dentro)? */
function areaEncosta(p: number[], c: Cobertura): boolean {
  const passo = c.celula / 2;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let k = 0; k < p.length; k += 2) {
    const [ax, ay, bx, by] = [p[k], p[k + 1], p[(k + 2) % p.length], p[(k + 3) % p.length]];
    x0 = Math.min(x0, ax);
    y0 = Math.min(y0, ay);
    x1 = Math.max(x1, ax);
    y1 = Math.max(y1, ay);
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / passo));
    for (let s = 0; s <= n; s++) if (c.ponto(ax + ((bx - ax) * s) / n, ay + ((by - ay) * s) / n)) return true;
  }
  if (!c.caixa(x0, y0, x1, y1)) return false;
  for (let y = y0; y <= y1; y += passo) for (let x = x0; x <= x1; x += passo) if (c.ponto(x, y) && dentroDoPoligono(p, x, y)) return true;
  return false;
}

/** onde a linha vai parar, em largura, numa fração do comprimento (o rio afina para a nascente) */
const larguraEm = (nascente: number, foz: number, f: number) => Math.round((nascente + (foz - nascente) * f) * 10) / 10;

/**
 * `arquivo`: o que pode ir gravado num arquivo — linhas cortadas na névoa, área ou nome que encosta nela não vai.
 * `imagem`: a imagem leva a névoa opaca por cima, então linhas e áreas entram inteiras; sai o que está centrado debaixo.
 */
export type ModoDeRecorte = 'arquivo' | 'imagem';

export function itensAVista(itens: readonly ItemMapa[], c: Cobertura, modo: ModoDeRecorte): ItemMapa[] {
  const r: ItemMapa[] = [];
  const arquivo = modo === 'arquivo';
  for (const i of itens) {
    switch (i.tipo) {
      case 'simbolo':
      case 'marcador':
        if (!c.ponto(i.x, i.y)) r.push(i);
        break;
      case 'nome': {
        if (c.ponto(i.x, i.y)) break;
        // no arquivo, o texto inteiro tem de estar à vista
        const w = Math.max(i.tamanho, i.texto.length * i.tamanho * (i.estilo === 'reino' ? 0.8 : 0.55));
        const h = i.tamanho * 0.65 + w * Math.abs(i.curva ?? 0) * 0.25;
        if (!arquivo || !c.caixa(i.x - w / 2, i.y - h, i.x + w / 2, i.y + h)) r.push(i);
        break;
      }
      case 'imagem':
        if (!(arquivo ? c.caixa(i.x, i.y, i.x + i.largura, i.y + i.altura) : c.ponto(i.x + i.largura / 2, i.y + i.altura / 2))) r.push(i);
        break;
      case 'regiao':
        if (!arquivo || !areaEncosta(i.pontos, c)) r.push(i);
        break;
      case 'chao': {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (let k = 0; k < i.pontos.length; k += 2) {
          x0 = Math.min(x0, i.pontos[k]);
          y0 = Math.min(y0, i.pontos[k + 1]);
          x1 = Math.max(x1, i.pontos[k]);
          y1 = Math.max(y1, i.pontos[k + 1]);
        }
        if (!arquivo || !c.caixa(x0, y0, x1, y1)) r.push(i);
        break;
      }
      case 'clima':
        if (!(arquivo ? c.caixa(i.x - i.raio, i.y - i.raio, i.x + i.raio, i.y + i.raio) : c.ponto(i.x, i.y))) r.push(i);
        break;
      case 'rio':
      case 'estrada':
      case 'trilha':
      case 'muralha':
      case 'fronteira':
      case 'rua':
      case 'invasao':
      case 'rota':
      case 'parede': {
        if (!arquivo) {
          r.push(i);
          break;
        }
        const trechos = cortarLinha(i.pontos, c);
        trechos.forEach((t, n) => {
          const novo = { ...i, id: n ? novoId() : i.id, pontos: t.pontos };
          if (novo.tipo === 'rio' && (t.de > 0 || t.ate < 1)) {
            const nascente = i.tipo === 'rio' && i.nascente !== undefined ? i.nascente : novo.largura * 0.3;
            const foz = novo.largura;
            novo.nascente = Math.max(0.5, larguraEm(nascente, foz, t.de));
            novo.largura = Math.max(0.5, larguraEm(nascente, foz, t.ate));
            if (t.ate < 1) delete novo.delta;
          }
          r.push(novo);
        });
        break;
      }
      // tipo que esta versão não conhece: não se sabe o que revela
      default:
        break;
    }
  }
  return r;
}

/**
 * O terreno sem o que está coberto: cada célula escondida repete a célula à vista mais próxima (para a costa não mudar
 * na beira da névoa); sem nada à vista, é tudo mar.
 */
export function terrenoAVista(t: Terreno, c: Cobertura): Terreno {
  const n = t.colunas * t.linhas;
  const de = (s: string) => {
    const b = atob(s);
    return Uint8Array.from({ length: n }, (_, i) => b.charCodeAt(i) || 0);
  };
  const tipos = de(t.tipos), altura = de(t.altura);
  const feito = new Uint8Array(n);
  const fila: number[] = [];
  const e = 0.01;
  for (let y = 0; y < t.linhas; y++) {
    for (let x = 0; x < t.colunas; x++) {
      const i = y * t.colunas + x;
      if (c.caixa(x * t.celula + e, y * t.celula + e, (x + 1) * t.celula - e, (y + 1) * t.celula - e)) tipos[i] = altura[i] = 0;
      else {
        feito[i] = 1;
        fila.push(i);
      }
    }
  }
  for (let k = 0; k < fila.length; k++) {
    const i = fila[k], x = i % t.colunas, y = Math.floor(i / t.colunas);
    for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (a < 0 || b < 0 || a >= t.colunas || b >= t.linhas) continue;
      const j = b * t.colunas + a;
      if (feito[j]) continue;
      feito[j] = 1;
      tipos[j] = tipos[i];
      altura[j] = altura[i];
      fila.push(j);
    }
  }
  return { ...t, tipos: paraTexto(tipos), altura: paraTexto(altura) };
}

/** há alguma coisa coberta? */
export const temNevoa = (m: Pick<Mapa, 'nevoa'>) => !!m.nevoa && lerNevoa(m.nevoa).includes(1);

/** O mapa como os outros o podem ter. Sem névoa, o mesmo mapa. */
export function recortarPelaNevoa(m: Mapa, modo: ModoDeRecorte): Mapa {
  if (!m.nevoa || !temNevoa(m)) {
    if (!m.nevoa) return m;
    const { nevoa: _, ...sem } = m;
    return sem;
  }
  const c = cobertura(m.nevoa);
  const r: Mapa = { ...m, nevoa: { ...m.nevoa, opaca: true }, itens: itensAVista(m.itens, c, modo) };
  if (m.terreno) r.terreno = terrenoAVista(m.terreno, c);
  // a imagem de fundo tem tudo desenhado nela: no arquivo ela só vai coberta, e quem a cobre é quem exporta (pacote.ts)
  if (modo === 'arquivo') delete r.imagem;
  return r;
}

/** a grade acompanha o "Tamanho do mapa": o que entra de novo é coberto */
export function moverNevoa(n: Nevoa, largura: number, altura: number, dx: number, dy: number): Nevoa {
  const de = lerNevoa(n);
  const colunas = Math.ceil(largura / n.celula), linhas = Math.ceil(altura / n.celula);
  const r = new Uint8Array(colunas * linhas).fill(1);
  const ox = Math.round(dx / n.celula), oy = Math.round(dy / n.celula);
  for (let y = 0; y < n.linhas; y++) {
    for (let x = 0; x < n.colunas; x++) {
      const a = x + ox, b = y + oy;
      if (a >= 0 && b >= 0 && a < colunas && b < linhas) r[b * colunas + a] = de[y * n.colunas + x];
    }
  }
  return { ...n, colunas, linhas, dados: paraTexto(r) };
}
