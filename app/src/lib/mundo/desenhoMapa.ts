// Desenho do que está sobre o mapa num canvas 2D: regiões, rios, estradas, ícones, nomes, marcadores, grade e moldura.
// O mesmo desenho serve à tela e à imagem da mesa. O terreno fica em arte/terreno.ts e o que se mexe em arte/animar.ts.
import { animarClima, desenharClima } from './arte/clima';
import { DESTAQUE_PADRAO, clarear, tingir, type Estilo } from './arte/cores';
import { conhecido, caminho, desenharIcone, desenharPartes } from './arte/pintar';
import { desenharLuzes, desenharMasmorra, desenharParedes } from './arte/masmorra';
import { desenharPeca, pecaPorId } from './arte/pecas';
import { ehParede } from './masmorra';
import { muralha } from './arte/muralha';
import { PEDEM_RIO, desenharRios, desenharSobreRio, rioDe, riosVisiveis, tracadoDe } from './arte/rios';
import { desenharRuas } from './arte/ruas';
import { caixaDoPredio, ehMuroDeCidade, ehRua, ordemDe } from './cidade';
import { ehLinha, formatarDistancia, type ItemMapa, type Linha, type Mapa, type Nome, type Regiao, type Simbolo } from './mapa';

export interface MarcadorVisto {
  nome: string;
  cor: string;
  /** ícone do tipo (dados de um <path> numa caixa 24×24) */
  icone: string;
  /** a entrada foi para a lixeira ou não existe mais */
  sumida: boolean;
}

export interface TerraPintada {
  caminho: Path2D;
  unidade: number;
  /** linha que não toca a terra */
  soNaAgua: (pontos: number[]) => boolean;
  naAgua?: (x: number, y: number) => boolean;
  /** muda quando o terreno muda */
  geracao?: number;
}

export interface Traco {
  /** unidades do mapa → pontos da tela */
  z: number;
  dx: number;
  dy: number;
  /** tamanho do pino, em pontos da tela */
  pino: number;
  marcador: (i: ItemMapa & { tipo: 'marcador' }) => MarcadorVisto;
  imagem: (caminho: string) => CanvasImageSource | null;
  estilo: Estilo;
  /** a terra pintada (caminho em pontos da imagem do terreno) e quanto vale um deles em unidades do mapa */
  terra?: TerraPintada;
  /** pontos de imagem por ponto da tela (nitidez dos ícones) */
  densidade?: number;
  /** desenhar também o que se mexe, parado (na imagem da mesa; na tela, a camada de animação cuida) */
  partes?: boolean;
  selecionado?: string | null;
  /** na tela, o que é só do mestre aparece com um contorno próprio */
  marcarMestre?: boolean;
  fonte?: string;
  /** largura e altura do mapa: linhas e regiões não passam da borda */
  limite?: [number, number];
  /** os rios do mapa, quando se desenha só uma parte dos itens (para a ponte achar o seu) */
  rios?: Linha[];
  /** as ruas do mapa, do mesmo jeito (para a muralha abrir os portões) */
  ruas?: Linha[];
  /** vários itens escolhidos de uma vez */
  selecionados?: ReadonlySet<string>;
  /** mapa de masmorra: o chão e as paredes saem por baixo de tudo, com a grade */
  masmorra?: { largura: number; altura: number; grade: boolean };
}

export const FONTE = 'Georgia, "Times New Roman", serif';

// ---------- traços ----------

/** a linha passa suave pelos pontos */
export function curva(p: number[], z: number, dx: number, dy: number, fechada = false): Path2D {
  const r = new Path2D();
  const n = p.length / 2;
  const x = (k: number) => p[((k + n) % n) * 2] * z + dx;
  const y = (k: number) => p[((k + n) % n) * 2 + 1] * z + dy;
  if (fechada) {
    r.moveTo((x(-1) + x(0)) / 2, (y(-1) + y(0)) / 2);
    for (let k = 0; k < n; k++) r.quadraticCurveTo(x(k), y(k), (x(k) + x(k + 1)) / 2, (y(k) + y(k + 1)) / 2);
    r.closePath();
    return r;
  }
  r.moveTo(x(0), y(0));
  for (let k = 1; k < n - 1; k++) r.quadraticCurveTo(x(k), y(k), (x(k) + x(k + 1)) / 2, (y(k) + y(k + 1)) / 2);
  r.lineTo(x(n - 1), y(n - 1));
  return r;
}

function desenharLinha(ctx: CanvasRenderingContext2D, i: Linha, t: Traco) {
  const { z, dx, dy, estilo } = t;
  const w = i.largura * z;
  const cor = (h: string) => tingir(h, estilo);
  const tinta = cor('#4a3626');
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const c = curva(i.pontos, z, dx, dy);
  if (i.tipo === 'estrada') {
    ctx.strokeStyle = tinta;
    ctx.lineWidth = w + Math.max(1.4, w * 0.3);
    ctx.globalAlpha = 0.75;
    ctx.stroke(c);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = cor('#e8cd97');
    ctx.lineWidth = w;
    ctx.stroke(c);
    ctx.strokeStyle = cor('#a67c4a');
    ctx.lineWidth = Math.max(0.8, w * 0.22);
    ctx.setLineDash([w * 0.9, w * 1.3]);
    ctx.stroke(c);
    ctx.setLineDash([]);
  } else if (i.tipo === 'trilha') {
    ctx.strokeStyle = cor('#f3e2bd');
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = w * 1.9;
    ctx.setLineDash([w * 0.2, w * 2.2]);
    ctx.stroke(c);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = cor('#6f4a2a');
    ctx.lineWidth = w;
    ctx.stroke(c);
    ctx.setLineDash([]);
  } else if (i.tipo === 'muralha') {
    const sombra = curva(i.pontos, z, dx + w * 0.25, dy + w * 0.55);
    ctx.strokeStyle = 'rgba(20, 14, 10, 0.3)';
    ctx.lineWidth = w * 1.2;
    ctx.stroke(sombra);
    ctx.strokeStyle = tinta;
    ctx.lineWidth = w + Math.max(1.6, w * 0.3);
    ctx.stroke(c);
    ctx.strokeStyle = cor('#cfc6b4');
    ctx.lineWidth = w;
    ctx.stroke(c);
    // ameias
    ctx.strokeStyle = tinta;
    ctx.lineCap = 'butt';
    ctx.lineWidth = w * 0.55;
    ctx.setLineDash([Math.max(1, w * 0.16), w * 0.95]);
    ctx.stroke(c);
    ctx.setLineDash([]);
    ctx.lineCap = 'round';
    const p = i.pontos;
    for (const k of [0, p.length - 2]) {
      const x = p[k] * z + dx, y = p[k + 1] * z + dy;
      ctx.beginPath();
      ctx.arc(x, y, w * 0.95, 0, Math.PI * 2);
      ctx.fillStyle = cor('#cfc6b4');
      ctx.fill();
      ctx.strokeStyle = tinta;
      ctx.lineWidth = Math.max(1.2, w * 0.18);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, w * 0.45, 0, Math.PI * 2);
      ctx.fillStyle = cor('#b4503a');
      ctx.fill();
      ctx.stroke();
    }
  } else if (i.tipo === 'invasao') {
    desenharInvasao(ctx, i, t, c);
  } else if (i.tipo === 'rota') {
    desenharRota(ctx, i, t, c);
  } else {
    // fronteira: traço e ponto
    ctx.strokeStyle = estilo === 'noite' ? '#05070f' : '#fff6e0';
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = w * 2.3;
    ctx.stroke(c);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = estilo === 'noite' ? '#e08a78' : cor('#98382c');
    ctx.lineWidth = w;
    ctx.setLineDash([w * 3, w * 2, w * 0.2, w * 2]);
    ctx.stroke(c);
    ctx.setLineDash([]);
  }
}

/** o caminho de uma viagem: pontilhado sobre um fio claro, a partida num anel e a chegada num X */
function desenharRota(ctx: CanvasRenderingContext2D, i: Linha, t: Traco, corpo: Path2D) {
  const { z, dx, dy, estilo } = t;
  const w = i.largura * z, p = i.pontos;
  const tinta = tingir('#2b1d14', estilo), clara = tingir('#fff4d8', estilo), cor = tingir(i.cor ?? '#c0392b', estilo);
  ctx.strokeStyle = clara;
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = w * 2.1;
  ctx.stroke(corpo);
  ctx.globalAlpha = 1;
  ctx.setLineDash([w * 1.5, w * 1.7]);
  ctx.strokeStyle = tinta;
  ctx.lineWidth = w + Math.max(1, w * 0.45);
  ctx.stroke(corpo);
  ctx.strokeStyle = cor;
  ctx.lineWidth = w;
  ctx.stroke(corpo);
  ctx.setLineDash([]);
  const [ax, ay] = [p[0] * z + dx, p[1] * z + dy], [bx, by] = [p[p.length - 2] * z + dx, p[p.length - 1] * z + dy];
  ctx.beginPath();
  ctx.arc(ax, ay, w * 1.25, 0, Math.PI * 2);
  ctx.fillStyle = clara;
  ctx.fill();
  ctx.strokeStyle = tinta;
  ctx.lineWidth = Math.max(1.2, w * 0.35);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(ax, ay, w * 0.55, 0, Math.PI * 2);
  ctx.fillStyle = cor;
  ctx.fill();
  const x = new Path2D();
  const a = w * 1.35;
  x.moveTo(bx - a, by - a);
  x.lineTo(bx + a, by + a);
  x.moveTo(bx + a, by - a);
  x.lineTo(bx - a, by + a);
  ctx.strokeStyle = tinta;
  ctx.lineWidth = w * 1.5;
  ctx.stroke(x);
  ctx.strokeStyle = cor;
  ctx.lineWidth = w * 0.8;
  ctx.stroke(x);
}

/** o corpo grosso na cor do lado e a ponta no fim; a ponta segue a direção do último trecho */
function desenharInvasao(ctx: CanvasRenderingContext2D, i: Linha, t: Traco, corpo: Path2D) {
  const { z, dx, dy, estilo } = t;
  const w = i.largura * z, p = i.pontos;
  const fx = p[p.length - 2] * z + dx, fy = p[p.length - 1] * z + dy;
  // o ponto de trás que dá a direção: longe o bastante do fim para não tremer
  let k = p.length - 4;
  while (k > 0 && Math.hypot(fx - (p[k] * z + dx), fy - (p[k + 1] * z + dy)) < w * 1.6) k -= 2;
  const a = Math.atan2(fy - (p[k] * z + dy), fx - (p[k] * z + dx));
  const em = (frente: number, lado: number): [number, number] => [fx + Math.cos(a) * frente - Math.sin(a) * lado, fy + Math.sin(a) * frente + Math.cos(a) * lado];
  const ponta = new Path2D();
  ponta.moveTo(...em(w * 2.3, 0));
  ponta.lineTo(...em(-w * 0.6, w * 1.65));
  ponta.lineTo(...em(0, 0));
  ponta.lineTo(...em(-w * 0.6, -w * 1.65));
  ponta.closePath();
  const tinta = tingir('#2b1d14', estilo), cor = tingir(i.cor ?? DESTAQUE_PADRAO, estilo);
  ctx.save();
  // a sombra no chão, para sudeste
  ctx.translate(w * 0.22, w * 0.34);
  ctx.strokeStyle = ctx.fillStyle = 'rgba(20, 14, 10, 0.28)';
  ctx.lineWidth = w;
  ctx.stroke(corpo);
  ctx.fill(ponta);
  ctx.translate(-w * 0.22, -w * 0.34);
  const borda = Math.max(1.4, w * 0.28);
  ctx.strokeStyle = tinta;
  ctx.lineWidth = w + borda;
  ctx.stroke(corpo);
  ctx.lineWidth = borda;
  ctx.stroke(ponta);
  ctx.strokeStyle = ctx.fillStyle = cor;
  ctx.lineWidth = w;
  ctx.stroke(corpo);
  ctx.fill(ponta);
  // o filete de luz, do lado do noroeste
  ctx.translate(-w * 0.12, -w * 0.18);
  ctx.strokeStyle = 'rgba(255, 244, 220, 0.4)';
  ctx.lineWidth = Math.max(0.8, w * 0.24);
  ctx.stroke(corpo);
  ctx.restore();
}

export function recortarNaTerra(ctx: CanvasRenderingContext2D, terra: TerraPintada, z: number, dx: number, dy: number) {
  const antes = ctx.getTransform();
  ctx.translate(dx, dy);
  ctx.scale(z * terra.unidade, z * terra.unidade);
  ctx.clip(terra.caminho);
  ctx.setTransform(antes);
}

export function recortarNaAgua(ctx: CanvasRenderingContext2D, terra: TerraPintada, z: number, dx: number, dy: number) {
  const antes = ctx.getTransform();
  ctx.translate(dx, dy);
  ctx.scale(z * terra.unidade, z * terra.unidade);
  // um retângulo enorme menos a terra
  const agua = new Path2D();
  agua.rect(-1e5, -1e5, 2e5, 2e5);
  agua.addPath(terra.caminho);
  ctx.clip(agua, 'evenodd');
  ctx.setTransform(antes);
}

export function centroDaRegiao(p: number[]): { x: number; y: number; area: number } {
  let a = 0, cx = 0, cy = 0;
  const n = p.length / 2;
  for (let k = 0; k < n; k++) {
    const x0 = p[k * 2], y0 = p[k * 2 + 1], x1 = p[((k + 1) % n) * 2], y1 = p[((k + 1) % n) * 2 + 1];
    const c = x0 * y1 - x1 * y0;
    a += c;
    cx += (x0 + x1) * c;
    cy += (y0 + y1) * c;
  }
  if (Math.abs(a) < 1) return { x: p[0], y: p[1], area: 0 };
  return { x: cx / (3 * a), y: cy / (3 * a), area: Math.abs(a / 2) };
}

/** está dentro do contorno? (para escolher a região com o mouse) */
export function dentroDaRegiao(p: number[], x: number, y: number): boolean {
  let dentro = false;
  const n = p.length / 2;
  for (let k = 0, j = n - 1; k < n; j = k++) {
    const xk = p[k * 2], yk = p[k * 2 + 1], xj = p[j * 2], yj = p[j * 2 + 1];
    if (yk > y !== yj > y && x < ((xj - xk) * (y - yk)) / (yj - yk) + xk) dentro = !dentro;
  }
  return dentro;
}

function desenharRegiao(ctx: CanvasRenderingContext2D, i: Regiao, t: Traco) {
  const { z, dx, dy, estilo } = t;
  const c = curva(i.pontos, z, dx, dy, true);
  const cor = tingir(i.cor, estilo);
  ctx.save();
  ctx.fillStyle = cor;
  ctx.globalAlpha = 0.16;
  ctx.fill(c);
  ctx.clip(c);
  // a cor se junta na borda, por dentro
  ctx.strokeStyle = cor;
  ctx.lineJoin = 'round';
  ctx.globalAlpha = 0.24;
  ctx.lineWidth = 34 * z;
  ctx.stroke(c);
  ctx.globalAlpha = 0.3;
  ctx.lineWidth = 14 * z;
  ctx.stroke(c);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = cor;
  ctx.lineWidth = Math.max(1.2, 3.2 * z);
  ctx.setLineDash([12 * z, 7 * z]);
  ctx.stroke(c);
  ctx.restore();
  if (i.texto) {
    const { x, y, area } = centroDaRegiao(i.pontos);
    const l = Math.max(18, Math.min(68, Math.sqrt(area) / 13)) * z;
    if (l < 6) return;
    escrever(ctx, { texto: i.texto, x: x * z + dx, y: y * z + dy, tam: l, estilo, jeito: 'reino', fonte: t.fonte, a: 0.82 });
  }
}

// ---------- nomes ----------

function escrever(ctx: CanvasRenderingContext2D, o: { texto: string; x: number; y: number; tam: number; estilo: Estilo; jeito: string; cor?: string; curvo?: number; fonte?: string; a?: number }) {
  const { tam, estilo } = o;
  const reino = o.jeito === 'reino', agua = o.jeito === 'agua';
  const texto = reino ? o.texto.toUpperCase() : o.texto;
  const noite = estilo === 'noite';
  // à noite a cor escolhida é clareada, para não sumir no fundo escuro
  const tinta = o.cor ? (noite ? clarear(o.cor, 0.6) : tingir(o.cor, estilo)) : agua ? (noite ? '#a9cdee' : tingir('#1f4f78', estilo)) : noite ? '#f0ead8' : '#2b2118';
  const halo = noite ? 'rgba(8, 12, 28, 0.9)' : agua ? 'rgba(232, 244, 246, 0.75)' : 'rgba(250, 244, 228, 0.92)';
  ctx.save();
  ctx.font = `${agua ? 'italic 500' : reino ? '700' : '600'} ${tam}px ${o.fonte ?? FONTE}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = halo;
  ctx.lineWidth = tam * 0.22;
  ctx.fillStyle = tinta;
  ctx.globalAlpha = o.a ?? 1;
  const espaco = reino ? tam * 0.2 : agua ? tam * 0.08 : 0;
  if (!o.curvo) {
    ctx.letterSpacing = `${espaco}px`;
    ctx.strokeText(texto, o.x + espaco / 2, o.y);
    ctx.fillText(texto, o.x + espaco / 2, o.y);
  } else {
    // letra por letra num arco
    const larguras = [...texto].map((c) => ctx.measureText(c).width + espaco);
    const total = larguras.reduce((a, b) => a + b, 0);
    const flecha = o.curvo * total * 0.22;
    const raio = (total * total) / 4 / (2 * Math.abs(flecha)) + Math.abs(flecha) / 2;
    const s = Math.sign(flecha);
    const letras = [...texto];
    for (const passada of [0, 1]) {
      let andado = -total / 2;
      letras.forEach((c, k) => {
        const a = (andado + larguras[k] / 2) / raio;
        andado += larguras[k];
        ctx.save();
        ctx.translate(o.x + Math.sin(a) * raio, o.y + s * ((1 - Math.cos(a)) * raio - Math.abs(flecha) / 2));
        ctx.rotate(s * a);
        if (passada) ctx.fillText(c, 0, 0);
        else ctx.strokeText(c, 0, 0);
        ctx.restore();
      });
    }
  }
  ctx.restore();
}

function larguraDoNome(ctx: CanvasRenderingContext2D, i: Nome, l: number, fonte?: string): number {
  const reino = i.estilo === 'reino';
  ctx.font = `${i.estilo === 'agua' ? 'italic 500' : reino ? '700' : '600'} ${l}px ${fonte ?? FONTE}`;
  const texto = reino ? i.texto.toUpperCase() : i.texto;
  return ctx.measureText(texto).width + (reino ? l * 0.2 : i.estilo === 'agua' ? l * 0.08 : 0) * texto.length;
}

// ---------- ícones ----------

function desenharSimbolo(ctx: CanvasRenderingContext2D, i: Simbolo, t: Traco, rios: Linha[]) {
  if (i.noRio && !i.imagem && PEDEM_RIO.has(i.simbolo)) {
    const r = rioDe(i, rios, t.terra?.naAgua, t.terra?.geracao);
    if (r) return desenharSobreRio(ctx, i, r.rio, r.em, t);
  }
  const x = i.x * t.z + t.dx, y = i.y * t.z + t.dy;
  const l = i.tamanho * t.z;
  if (!i.imagem && desenharPeca(ctx, i.simbolo, i.variante ?? 0, x, y, l, i.giro ?? 0, !!i.espelho, t.estilo)) return;
  const ap = { variante: i.variante ?? 0, destaque: i.cor, espelho: i.espelho, estilo: t.estilo };
  if (i.imagem) {
    const img = t.imagem(i.imagem) as (CanvasImageSource & { width: number; height: number }) | null;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(28, 20, 16, 0.22)';
    ctx.beginPath();
    ctx.ellipse(l * 0.07, l * 0.36, l * 0.38, l * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    if (i.giro) ctx.rotate((i.giro * Math.PI) / 180);
    if (i.espelho) ctx.scale(-1, 1);
    if (img) {
      const k = l / Math.max(img.width, img.height);
      ctx.drawImage(img, (-img.width * k) / 2, (-img.height * k) / 2, img.width * k, img.height * k);
    } else {
      ctx.strokeStyle = '#c0392b';
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(-l / 2, -l / 2, l, l);
    }
    ctx.restore();
    return;
  }
  // ícone que esta versão não conhece: uma placa no lugar, e o mapa segue inteiro
  const id = conhecido(i.simbolo) ? i.simbolo : 'placa';
  desenharIcone(ctx, id, x, y, l, ap, i.giro ?? 0, t.densidade ?? 1);
  if (t.partes) desenharPartes(ctx, id, x, y, l, ap, i.giro ?? 0, 0);
}

// ---------- caixas e desenho geral ----------

export function caixaDoItem(ctx: CanvasRenderingContext2D, i: ItemMapa, t: Traco): [number, number, number, number] | null {
  const linha = (p: number[]): [number, number, number, number] => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let k = 0; k < p.length; k += 2) {
      x0 = Math.min(x0, p[k]);
      x1 = Math.max(x1, p[k]);
      y0 = Math.min(y0, p[k + 1]);
      y1 = Math.max(y1, p[k + 1]);
    }
    return [x0 * t.z + t.dx, y0 * t.z + t.dy, (x1 - x0) * t.z, (y1 - y0) * t.z];
  };
  if (ehLinha(i) || i.tipo === 'regiao' || i.tipo === 'chao' || i.tipo === 'parede') return linha(i.pontos);
  switch (i.tipo) {
    case 'simbolo': {
      const peca = i.imagem ? undefined : pecaPorId(i.simbolo);
      if (peca) {
        const k = (i.tamanho / 64) * t.z;
        const emPe = Math.abs(Math.round((i.giro ?? 0) / 90)) % 2 === 1;
        // nunca menor que meio quadrado, para dar para pegar as miúdas
        const w = Math.max(32, peca.area[emPe ? 1 : 0]) * k, h = Math.max(32, peca.area[emPe ? 0 : 1]) * k;
        return [i.x * t.z + t.dx - w / 2, i.y * t.z + t.dy - h / 2, w, h];
      }
      const c = caixaDoPredio(i);
      if (c) return [c.x0 * t.z + t.dx, c.y0 * t.z + t.dy, (c.x1 - c.x0) * t.z, (c.y1 - c.y0) * t.z];
      // a caixa do desenho é um pouco menor que o tamanho (há folga em volta)
      const l = i.tamanho * t.z * 0.82;
      return [i.x * t.z + t.dx - l / 2, i.y * t.z + t.dy - l / 2, l, l];
    }
    case 'nome': {
      const l = i.tamanho * t.z;
      const w = larguraDoNome(ctx, i, l, t.fonte);
      const sobe = Math.abs(i.curva ?? 0) * w * 0.12;
      return [i.x * t.z + t.dx - w / 2, i.y * t.z + t.dy - l * 0.62 - sobe, w, l * 1.24 + sobe * 2];
    }
    case 'marcador': {
      const r = t.pino;
      return [i.x * t.z + t.dx - r, i.y * t.z + t.dy - r * 2.6, r * 2, r * 2.6];
    }
    case 'imagem':
      return [i.x * t.z + t.dx, i.y * t.z + t.dy, i.largura * t.z, i.altura * t.z];
    case 'clima':
      return [(i.x - i.raio) * t.z + t.dx, (i.y - i.raio) * t.z + t.dy, i.raio * 2 * t.z, i.raio * 2 * t.z];
    default:
      return null;
  }
}

/** quem fica por cima dentro de uma camada */
export const PESO: Record<string, number> = { chao: 0, parede: 5.5, regiao: 0, imagem: 1, rio: 2, rua: 2.5, fronteira: 3, trilha: 4, estrada: 5, invasao: 5.5, muralha: 6, rota: 6.5, simbolo: 7, clima: 8, nome: 8.2, marcador: 9 };

/** na ordem de desenho: por tipo, e os ícones de cima para baixo pelo chão (o de baixo fica na frente) */
export const ordenar = (itens: readonly ItemMapa[]) => [...itens].sort((a, b) => (PESO[a.tipo] ?? 0) - (PESO[b.tipo] ?? 0) || (a.tipo === 'simbolo' && b.tipo === 'simbolo' ? ordemDe(a) - ordemDe(b) : 0));

/** as ruas das camadas à vista */
export const ruasVisiveis = (m: Pick<Mapa, 'camadas' | 'itens'>): Linha[] => {
  const escondidas = new Set(m.camadas.filter((c) => !c.visivel).map((c) => c.id));
  return m.itens.filter((i): i is Linha => ehRua(i) && !escondidas.has(i.camada));
};

export function desenharItens(ctx: CanvasRenderingContext2D, m: Pick<Mapa, 'camadas' | 'itens'>, t: Traco) {
  const { z, dx, dy, estilo } = t;
  const rios = t.rios ?? riosVisiveis(m);
  /** linhas e regiões param na borda do mapa */
  const naBorda = (i: ItemMapa) => {
    if (!t.limite || !('pontos' in i)) return;
    ctx.beginPath();
    ctx.rect(dx, dy, t.limite[0] * z, t.limite[1] * z);
    ctx.clip();
  };
  const ruas = t.ruas ?? ruasVisiveis(m);
  if (t.masmorra) {
    const tm = { z, dx, dy, estilo, ...t.masmorra, marcarMestre: t.marcarMestre };
    desenharMasmorra(ctx, m, tm);
    desenharLuzes(ctx, m, tm);
  }
  for (const camada of m.camadas) {
    if (!camada.visivel) continue;
    const segredo = !!camada.mestre && !!t.marcarMestre;
    let comRios = false, comRuas = false, comParedes = false;
    const daqui = ordenar(m.itens.filter((x) => x.camada === camada.id));
    const um = (i: ItemMapa) => {
      // os rios da camada saem todos juntos, na vez do primeiro, para os encontros não terem emenda
      if (i.tipo === 'rio' && !comRios) {
        comRios = true;
        const terra = t.terra;
        ctx.save();
        naBorda(i);
        desenharRios(ctx, m.itens.filter((x): x is Linha => x.tipo === 'rio' && x.camada === camada.id), {
          z, dx, dy, estilo,
          naAgua: terra?.naAgua,
          soNaAgua: terra?.soNaAgua,
          recortar: terra ? () => recortarNaTerra(ctx, terra, z, dx, dy) : undefined,
          recortarAgua: terra ? () => recortarNaAgua(ctx, terra, z, dx, dy) : undefined,
          limite: t.limite,
          geracao: terra?.geracao,
        });
        ctx.restore();
      }
      if (i.tipo === 'parede' && !comParedes) {
        comParedes = true;
        // na masmorra, a parede sem material já saiu junto do piso
        const soltas = m.itens.filter((x): x is Extract<ItemMapa, { tipo: 'parede' }> => ehParede(x) && x.camada === camada.id && (!t.masmorra || !!x.material));
        ctx.save();
        desenharParedes(ctx, soltas, { z, dx, dy, estilo });
        ctx.restore();
      }
      if (i.tipo === 'rua' && !comRuas) {
        comRuas = true;
        ctx.save();
        naBorda(i);
        const tracados = rios.filter((r) => r.comportamento !== 'subterraneo').map((r) => tracadoDe(r, t.terra?.naAgua, t.terra?.geracao));
        desenharRuas(ctx, m.itens.filter((x): x is Linha => ehRua(x) && x.camada === camada.id), { z, dx, dy, estilo, rios: tracados });
        ctx.restore();
      }
      ctx.save();
      naBorda(i);
      if (i.tipo === 'rio' || i.tipo === 'rua' || i.tipo === 'parede' || i.tipo === 'chao') {
        // já desenhados
      } else if (ehLinha(i)) desenharLinha(ctx, i, t);
      else
        switch (i.tipo) {
          case 'regiao':
            desenharRegiao(ctx, i, t);
            break;
          case 'imagem': {
            const img = t.imagem(i.imagem);
            const x = i.x * z + dx, y = i.y * z + dy;
            if (img) ctx.drawImage(img, x, y, i.largura * z, i.altura * z);
            else {
              ctx.strokeStyle = '#c0392b';
              ctx.setLineDash([6, 5]);
              ctx.strokeRect(x, y, i.largura * z, i.altura * z);
            }
            break;
          }
          case 'simbolo':
            desenharSimbolo(ctx, i, t, rios);
            break;
          case 'clima': {
            desenharClima(ctx, i, { z, dx, dy, estilo });
            // na imagem parada vão as gotas e afins; na tela, quem as põe é a camada de animação
            if (t.partes) animarClima(ctx, i, { z, dx, dy, estilo }, 0);
            break;
          }
          case 'nome': {
            const l = i.tamanho * z;
            if (l >= 5) escrever(ctx, { texto: i.texto, x: i.x * z + dx, y: i.y * z + dy, tam: l, estilo, jeito: i.estilo ?? 'cidade', cor: i.cor, curvo: i.curva, fonte: t.fonte });
            break;
          }
          case 'marcador': {
            const v = t.marcador(i);
            const r = t.pino;
            const x = i.x * z + dx, y = i.y * z + dy;
            ctx.fillStyle = 'rgba(28, 20, 16, 0.28)';
            ctx.beginPath();
            ctx.ellipse(x + r * 0.25, y + r * 0.08, r * 0.55, r * 0.2, 0, 0, Math.PI * 2);
            ctx.fill();
            // gota com a ponta no lugar marcado
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.bezierCurveTo(x - r * 0.3, y - r * 0.8, x - r, y - r, x - r, y - r * 1.6);
            ctx.arc(x, y - r * 1.6, r, Math.PI, 0);
            ctx.bezierCurveTo(x + r, y - r, x + r * 0.3, y - r * 0.8, x, y);
            ctx.fillStyle = v.sumida ? '#8b8f96' : v.cor;
            ctx.fill();
            ctx.lineWidth = Math.max(1.5, r * 0.14);
            ctx.strokeStyle = '#fff';
            if (v.sumida) ctx.setLineDash([3, 3]);
            ctx.stroke();
            ctx.setLineDash([]);
            const e = (r * 1.15) / 24;
            ctx.save();
            ctx.translate(x - 12 * e, y - r * 1.6 - 12 * e);
            ctx.scale(e, e);
            ctx.lineWidth = 2.2;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.stroke(caminho(v.icone));
            ctx.restore();
            if (v.nome) escrever(ctx, { texto: v.nome, x, y: y + r * 0.75, tam: r * 0.95, estilo, jeito: 'cidade', fonte: t.fonte });
            break;
          }
        }
      ctx.restore();
      marcas(i);
    };
    const marcas = (i: ItemMapa) => {
      const vario = !!t.selecionados?.has(i.id);
      // a linha ou região escolhida mostra os pontos (quem desenha é o editor), não uma caixa
      // o piso e a parede do mestre já saem tingidos
      if ((segredo && i.tipo !== 'chao') || vario || (i.id === t.selecionado && !('pontos' in i))) {
        const b = caixaDoItem(ctx, i, t);
        if (b) {
          // o contorno do pino não passa por cima do nome, que fica logo embaixo
          const baixo = i.tipo === 'marcador' ? 0 : 7;
          ctx.save();
          if (segredo) {
            ctx.strokeStyle = '#d99a1e';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([5, 4]);
            ctx.strokeRect(b[0] - 4, b[1] - 4, b[2] + 8, b[3] + 4 + Math.min(4, baixo));
          }
          if (vario || (i.id === t.selecionado && !('pontos' in i))) {
            ctx.setLineDash([]);
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 3.5;
            ctx.strokeRect(b[0] - 7, b[1] - 7, b[2] + 14, b[3] + 7 + baixo);
            ctx.strokeStyle = '#1f6f4a';
            ctx.lineWidth = 2;
            ctx.strokeRect(b[0] - 7, b[1] - 7, b[2] + 14, b[3] + 7 + baixo);
          }
          ctx.restore();
        }
      }
    };

    // ícones e muralhas de cidade saem juntos, ordenados pelo chão
    const peso = (i: ItemMapa) => PESO[i.tipo] ?? 0;
    for (const i of daqui) if (peso(i) < PESO.clima && i.tipo !== 'simbolo' && !ehMuroDeCidade(i)) um(i);
    const emPe: { ordem: number; desenhar: () => void }[] = [];
    for (const i of daqui) {
      if (i.tipo === 'simbolo') emPe.push({ ordem: ordemDe(i), desenhar: () => um(i) });
      else if (ehMuroDeCidade(i)) {
        const agua = rios.filter((r) => r.comportamento !== 'subterraneo').map((r) => tracadoDe(r, t.terra?.naAgua, t.terra?.geracao));
        const r = muralha(ctx, i, { z, dx, dy, estilo, densidade: t.densidade ?? 1, partes: t.partes, ruas, rios: agua });
        ctx.save();
        naBorda(i);
        r.sombras();
        ctx.restore();
        for (const p of r.pecas) emPe.push({ ordem: p.base, desenhar: p.desenhar });
      }
    }
    emPe.sort((a, b) => a.ordem - b.ordem);
    for (const p of emPe) p.desenhar();
    for (const i of daqui) if (ehMuroDeCidade(i)) marcas(i);
    // o tempo passa por cima de tudo, menos dos nomes e pinos
    for (const i of daqui) if (peso(i) >= PESO.clima) um(i);
  }
}

// ---------- grade, moldura, rosa e barra de escala ----------

export const GRADE = 64;

export function desenharGrade(ctx: CanvasRenderingContext2D, m: Mapa, t: Traco, visivel: [number, number, number, number]) {
  const grade = m.enfeites?.grade;
  if (!grade) return;
  const { z, dx, dy, estilo } = t;
  // de muito longe a grade viraria um borrão
  if (GRADE * z < 9) return;
  const x0 = Math.max(0, visivel[0]), y0 = Math.max(0, visivel[1]), x1 = Math.min(m.largura, visivel[2]), y1 = Math.min(m.altura, visivel[3]);
  ctx.save();
  ctx.beginPath();
  ctx.rect(dx, dy, m.largura * z, m.altura * z);
  ctx.clip();
  ctx.strokeStyle = estilo === 'noite' ? 'rgba(160, 190, 235, 0.24)' : 'rgba(50, 36, 24, 0.26)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (grade === 'quadrada') {
    for (let x = Math.ceil(x0 / GRADE) * GRADE; x <= x1; x += GRADE) {
      ctx.moveTo(x * z + dx, y0 * z + dy);
      ctx.lineTo(x * z + dx, y1 * z + dy);
    }
    for (let y = Math.ceil(y0 / GRADE) * GRADE; y <= y1; y += GRADE) {
      ctx.moveTo(x0 * z + dx, y * z + dy);
      ctx.lineTo(x1 * z + dx, y * z + dy);
    }
  } else {
    const r = GRADE / Math.sqrt(3), alto = r * 1.5;
    for (let j = Math.floor(y0 / alto) - 1; j * alto <= y1 + r; j++) {
      for (let k = Math.floor(x0 / GRADE) - 1; k * GRADE <= x1 + GRADE; k++) {
        const cx = (k + (j % 2 ? 0.5 : 0)) * GRADE, cy = j * alto;
        // três lados de cada hexágono bastam (os outros são dos vizinhos)
        const p = (a: number): [number, number] => [(cx + Math.cos(a) * r) * z + dx, (cy + Math.sin(a) * r) * z + dy];
        ctx.moveTo(...p(-Math.PI / 6));
        for (const a of [Math.PI / 6, Math.PI / 2, (Math.PI * 5) / 6]) ctx.lineTo(...p(a));
      }
    }
  }
  ctx.stroke();
  ctx.restore();
}

/** um número redondo (1, 2 ou 5 vezes uma potência de 10) perto de `v` */
export function numeroRedondo(v: number): number {
  const p = 10 ** Math.floor(Math.log10(v));
  return (v / p >= 5 ? 5 : v / p >= 2 ? 2 : 1) * p;
}

export function desenharMoldura(ctx: CanvasRenderingContext2D, m: Mapa, t: Traco) {
  const e = m.enfeites;
  if (!e) return;
  const { z, dx, dy, estilo } = t;
  const tinta = estilo === 'noite' ? '#c9d4ee' : '#3a2a1c';
  const papel = estilo === 'noite' ? '#141c36' : estilo === 'pergaminho' ? '#e9d9ae' : '#efe2c0';
  const menor = Math.min(m.largura, m.altura);
  const margem = e.moldura ? menor * 0.022 : 0;
  ctx.save();
  if (e.moldura) {
    const x = dx, y = dy, w = m.largura * z, h = m.altura * z, g = margem * z;
    // faixa em volta, com os blocos alternados dos mapas antigos
    ctx.strokeStyle = papel;
    ctx.lineWidth = g;
    ctx.strokeRect(x + g / 2, y + g / 2, w - g, h - g);
    // a régua quadriculada entre dois fios
    ctx.strokeStyle = tinta;
    ctx.lineCap = 'butt';
    ctx.lineWidth = g * 0.34;
    ctx.setLineDash([g * 1.7, g * 1.7]);
    ctx.strokeRect(x + g * 0.62, y + g * 0.62, w - g * 1.24, h - g * 1.24);
    ctx.setLineDash([]);
    ctx.lineWidth = Math.max(1, g * 0.07);
    for (const r of [0.45, 0.79, 1.06]) ctx.strokeRect(x + g * r, y + g * r, w - g * r * 2, h - g * r * 2);
    ctx.lineWidth = Math.max(1, g * 0.16);
    ctx.strokeRect(x + g * 0.08, y + g * 0.08, w - g * 0.16, h - g * 0.16);
    for (const [cx, cy] of [[x + g * 0.55, y + g * 0.55], [x + w - g * 0.55, y + g * 0.55], [x + g * 0.55, y + h - g * 0.55], [x + w - g * 0.55, y + h - g * 0.55]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, g * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = papel;
      ctx.fill();
      ctx.lineWidth = Math.max(1, g * 0.14);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, g * 0.2, 0, Math.PI * 2);
      ctx.fillStyle = tinta;
      ctx.fill();
    }
  }
  if (e.rosa) {
    const l = menor * 0.17;
    desenharIcone(ctx, 'rosa', dx + (m.largura - margem - l * 0.6) * z, dy + (m.altura - margem - l * 0.6) * z, l * z, { estilo }, 0, t.densidade ?? 1);
  }
  if (e.barra && m.escala) {
    const valor = numeroRedondo(m.largura * 0.2 * m.escala.porPonto);
    const comprimento = valor / m.escala.porPonto;
    const x = dx + (margem + menor * 0.035) * z, y = dy + (m.altura - margem - menor * 0.045) * z;
    const w = comprimento * z, h = Math.max(4, menor * 0.009 * z);
    const letra = Math.max(9, menor * 0.019 * z);
    ctx.fillStyle = papel;
    ctx.strokeStyle = tinta;
    ctx.lineWidth = Math.max(1, h * 0.18);
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = tinta;
    for (const k of [0, 2]) ctx.fillRect(x + (w * k) / 4, y, w / 4, h);
    ctx.strokeRect(x, y, w, h);
    escrever(ctx, { texto: '0', x, y: y - letra * 0.8, tam: letra, estilo, jeito: 'cidade', fonte: t.fonte });
    escrever(ctx, { texto: formatarDistancia(comprimento, m.escala), x: x + w, y: y - letra * 0.8, tam: letra, estilo, jeito: 'cidade', fonte: t.fonte });
  }
  ctx.restore();
}
