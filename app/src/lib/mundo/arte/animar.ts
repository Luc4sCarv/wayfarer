// O que se mexe por cima do mapa: brilho no mar, espuma na costa, correnteza nos rios, sombra de nuvem, o que cada bioma
// solta no ar, bandeiras, fumaça, moinhos, farol e aves. Desenhado numa camada à parte, sem refazer o mapa.
import { LAGO, TERRENOS, type ItemMapa, type Mapa, type Simbolo } from '../mapa';
import type { Estilo } from './cores';
import { animarClima } from './clima';
import { conhecido, desenharIcone, desenharPartes } from './pintar';
import { desenharNevoa } from './nevoa';
import { lerNevoa } from '../nevoa';
import { desenharFaiscas } from './masmorra';
import { pecaPorId } from './pecas';
import { PEDEM_RIO, animarCachoeira, animarRios, rioDe, riosVisiveis } from './rios';
import { acaso, type PinturaDoTerreno } from './terreno';

/** o jeito de cada partícula: cor de dia e de noite, forma e movimento (em pontos do mapa) */
interface Efeito {
  forma: 'grao' | 'bolha' | 'folha' | 'cintila' | 'vapor' | 'nevoa' | 'faisca';
  cor: string;
  noite?: string;
  /** voltas por segundo, quanto anda para o lado e para baixo em cada volta */
  vel: number;
  anda: number;
  sobe: number;
  tam: number;
  alfa: number;
}

export const EFEITOS = {
  neve: { forma: 'grao', cor: '#ffffff', vel: 0.28, anda: 46, sobe: 26, tam: 3, alfa: 0.95 },
  areia: { forma: 'grao', cor: '#fff0c0', noite: '#8ea0c0', vel: 0.36, anda: 46, sobe: 5, tam: 5, alfa: 0.6 },
  brasa: { forma: 'grao', cor: '#ffb03a', vel: 0.4, anda: 46, sobe: -44, tam: 3.2, alfa: 0.95 },
  bolhas: { forma: 'bolha', cor: '#eafcff', vel: 0.22, anda: 4, sobe: -34, tam: 3.6, alfa: 0.85 },
  vagalumes: { forma: 'faisca', cor: '#e6ff8a', vel: 0.12, anda: 22, sobe: -12, tam: 2.4, alfa: 0.95 },
  folhas: { forma: 'folha', cor: '#d9691f', noite: '#8a5a6a', vel: 0.18, anda: 40, sobe: 34, tam: 4.4, alfa: 0.95 },
  petalas: { forma: 'folha', cor: '#f7b3cc', noite: '#a58ac0', vel: 0.16, anda: 44, sobe: 30, tam: 4, alfa: 0.95 },
  bambu: { forma: 'folha', cor: '#9cc45a', noite: '#4f7a72', vel: 0.14, anda: 34, sobe: 26, tam: 4, alfa: 0.9 },
  cintila: { forma: 'cintila', cor: '#ffffff', noite: '#cfe0ff', vel: 0.34, anda: 0, sobe: 0, tam: 8, alfa: 0.95 },
  vapor: { forma: 'vapor', cor: '#ffffff', noite: '#9fb4d8', vel: 0.16, anda: 14, sobe: -40, tam: 7, alfa: 0.4 },
  nevoa: { forma: 'nevoa', cor: '#d6ece0', noite: '#7fa8b0', vel: 0.045, anda: 60, sobe: 0, tam: 34, alfa: 0.24 },
  cinzas: { forma: 'grao', cor: '#5c524c', noite: '#8b93a8', vel: 0.14, anda: 30, sobe: 22, tam: 3, alfa: 0.8 },
  esporos: { forma: 'faisca', cor: '#8df0c4', vel: 0.1, anda: 10, sobe: -26, tam: 2.2, alfa: 0.95 },
  encanto: { forma: 'faisca', cor: '#bff8ff', vel: 0.14, anda: 14, sobe: -30, tam: 2.4, alfa: 0.95 },
  po: { forma: 'faisca', cor: '#fff3a8', vel: 0.16, anda: 26, sobe: -16, tam: 2.4, alfa: 0.95 },
} satisfies Record<string, Efeito>;
export type IdDeEfeito = keyof typeof EFEITOS;

/** o que cada terreno solta no ar, e em que fração das células */
const DO_TERRENO: Partial<Record<string, [IdDeEfeito, number]>> = {
  neve: ['neve', 0.1], gelo: ['neve', 0.1], 'montanha-nevada': ['neve', 0.1], deserto: ['areia', 0.07],
  lava: ['brasa', 0.09], corrompida: ['brasa', 0.09], dragoes: ['brasa', 0.09],
  tundra: ['neve', 0.04], canion: ['areia', 0.035], recife: ['bolhas', 0.03], manguezal: ['vagalumes', 0.025],
  outono: ['folhas', 0.04], cerejeiras: ['petalas', 0.05], bambuzal: ['bambu', 0.025], salar: ['cintila', 0.012],
  geiseres: ['vapor', 0.03], encantada: ['encanto', 0.04], 'floresta-morta': ['cinzas', 0.035], mortos: ['nevoa', 0.016],
  cristais: ['cintila', 0.022], ilhas: ['nevoa', 0.01], vidro: ['cintila', 0.025], subterraneo: ['esporos', 0.035],
  'fundo-do-mar': ['bolhas', 0.035], fadas: ['po', 0.05], mecanica: ['vapor', 0.022],
};
const EFEITO_POR_TIPO = TERRENOS.map((t) => DO_TERRENO[t.id]);

/** no máximo por efeito e no mapa inteiro, por maior que seja a área (roda em PC fraco) */
const POR_EFEITO = 220, NO_TOTAL = 700;

/** lugares do mapa onde cada efeito acontece; refeito quando o terreno muda */
export interface Cena {
  brilhos: number[];
  efeitos: Partial<Record<IdDeEfeito, number[]>>;
}

const ralear = (lista: number[], max: number) => {
  const n = lista.length / 2;
  return n <= max ? lista : Array.from({ length: max }, (_, i) => Math.floor((i * n) / max) * 2).flatMap((i) => [lista[i], lista[i + 1]]);
};

export function cenaDe(p: PinturaDoTerreno | null, m: Mapa): Cena {
  const c: Cena = { brilhos: [], efeitos: {} };
  if (!p || !m.terreno) return c;
  const cel = m.terreno.celula;
  for (let y = 0; y < p.linhas; y++) {
    for (let x = 0; x < p.colunas; x++) {
      const t = p.tipos[y * p.colunas + x];
      let lista: number[] | null = null;
      if (t === 0 || t === LAGO) {
        if (acaso(x, y, 51) < 0.035) lista = c.brilhos;
      } else {
        const e = EFEITO_POR_TIPO[t];
        if (e && acaso(x, y, 52) < e[1]) lista = c.efeitos[e[0]] ??= [];
      }
      lista?.push((x + acaso(x, y, 61)) * cel, (y + acaso(x, y, 62)) * cel);
    }
  }
  c.brilhos = ralear(c.brilhos, POR_EFEITO);
  const ids = Object.keys(c.efeitos) as IdDeEfeito[];
  for (const id of ids) c.efeitos[id] = ralear(c.efeitos[id]!, POR_EFEITO);
  // com muitos biomas no mesmo mapa, cada um cede um pouco
  const total = ids.reduce((s, id) => s + c.efeitos[id]!.length / 2, 0);
  if (total > NO_TOTAL) for (const id of ids) c.efeitos[id] = ralear(c.efeitos[id]!, Math.ceil((c.efeitos[id]!.length / 2) * (NO_TOTAL / total)));
  return c;
}

function soprar(ctx: CanvasRenderingContext2D, e: Efeito, lista: number[], q: Quadro, salto: number, visto: (x: number, y: number, folga?: number) => boolean) {
  const { z, dx, dy, t, estilo } = q;
  const cor = estilo === 'noite' ? (e.noite ?? e.cor) : e.cor;
  ctx.fillStyle = ctx.strokeStyle = cor;
  ctx.lineWidth = Math.max(1, 1.2 * z);
  for (let i = 0; i < lista.length; i += 2 * salto) {
    const f = (t * e.vel + i * 0.0731) % 1;
    const vai = e.forma === 'faisca' ? Math.sin(f * 6.3 + i) * e.anda : f * e.anda;
    const x = (lista[i] + vai) * z + dx, y = (lista[i + 1] + f * e.sobe + Math.sin(f * 9 + i) * 3) * z + dy;
    if (!visto(x, y)) continue;
    const forca = Math.sin(f * Math.PI), r = Math.max(1.2, e.tam * z);
    ctx.globalAlpha = e.alfa * forca;
    if (e.forma === 'grao') ctx.fillRect(x, y, r, r * 0.8);
    else if (e.forma === 'folha') {
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (0.3 + 0.3 * Math.abs(Math.sin(f * 11 + i))), f * 7 + i, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.forma === 'bolha') {
      ctx.beginPath();
      ctx.arc(x, y, r * (0.5 + f * 0.6), 0, Math.PI * 2);
      ctx.stroke();
    } else if (e.forma === 'cintila') {
      // a estrelinha só aparece no alto da volta
      const b = Math.max(0, forca - 0.6) * 2.5;
      if (!b) continue;
      ctx.globalAlpha = e.alfa * b;
      const a = Math.max(2.5, e.tam * z) * b, m = a * 0.18;
      ctx.beginPath();
      ctx.moveTo(x, y - a);
      ctx.lineTo(x + m, y - m);
      ctx.lineTo(x + a, y);
      ctx.lineTo(x + m, y + m);
      ctx.lineTo(x, y + a);
      ctx.lineTo(x - m, y + m);
      ctx.lineTo(x - a, y);
      ctx.lineTo(x - m, y - m);
      ctx.fill();
    } else if (e.forma === 'faisca') {
      // o ponto e um halo fraco em volta
      ctx.globalAlpha = e.alfa * forca * 0.3;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = e.alfa * forca;
      ctx.fillRect(x - r / 2, y - r / 2, r, r);
    } else {
      const nevoa = e.forma === 'nevoa';
      ctx.beginPath();
      ctx.ellipse(x, y, e.tam * z * (nevoa ? 1 : 0.6 + f), e.tam * z * (nevoa ? 0.3 : 0.6 + f), 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

const FLUTUAM = new Set(['navio', 'barco', 'baleia', 'serpente', 'kraken']);
/** o que boia é desenhado na camada de cima enquanto anima (e sai da de baixo), para poder balançar */
export const flutua = (i: ItemMapa, m: Pick<Mapa, 'camadas'>, escolhido: string | null): i is Simbolo =>
  i.tipo === 'simbolo' && !i.imagem && i.id !== escolhido && FLUTUAM.has(i.simbolo) && !m.camadas.find((c) => c.id === i.camada)?.mestre;

export interface Quadro {
  /** a camada de cima está em movimento: o que boia é desenhado aqui */
  boiando: boolean;
  escolhido: string | null;
  m: Mapa;
  cena: Cena;
  /** pontos da costa (x, y, direção da água) em pontos da imagem do terreno, e quanto vale um deles no mapa */
  beira: Float32Array | null;
  unidade: number;
  /** a correnteza não passa do rio para o mar */
  naAgua?: (x: number, y: number) => boolean;
  soNaAgua?: (pontos: number[]) => boolean;
  /** muda quando o terreno muda */
  geracao?: number;
  /** pontes e muralhas sobre os rios (quatro cantos cada, no mapa): a correnteza passa por baixo */
  tampas?: number[][];
  estilo: Estilo;
  z: number;
  dx: number;
  dy: number;
  /** tamanho da tela */
  L: number;
  A: number;
  dpr: number;
  /** segundos */
  t: number;
  /** falso: só o que faz parte do desenho (bandeiras, fumaça...), parado */
  ambiente: boolean;
}

let nuvem: HTMLCanvasElement | null = null;
function imagemDeNuvem(): HTMLCanvasElement {
  if (nuvem) return nuvem;
  nuvem = document.createElement('canvas');
  nuvem.width = nuvem.height = 256;
  const g = nuvem.getContext('2d')!;
  for (const [x, y, r] of [[96, 140, 74], [150, 112, 86], [176, 156, 64], [116, 100, 52]]) {
    const d = g.createRadialGradient(x, y, 0, x, y, r);
    d.addColorStop(0, 'rgba(10, 18, 40, 0.5)');
    d.addColorStop(1, 'rgba(10, 18, 40, 0)');
    g.fillStyle = d;
    g.fillRect(0, 0, 256, 256);
  }
  return nuvem;
}

export function desenharQuadro(ctx: CanvasRenderingContext2D, q: Quadro) {
  const { m, z, dx, dy, L, A, dpr, t, estilo } = q;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, L, A);
  ctx.save();
  ctx.beginPath();
  ctx.rect(dx, dy, m.largura * z, m.altura * z);
  ctx.clip();
  const visto = (x: number, y: number, folga = 40) => x > -folga && y > -folga && x < L + folga && y < A + folga;
  // de longe, menos coisas
  const salto = z < 0.3 ? 3 : z < 0.6 ? 2 : 1;

  // debaixo da terra não há nuvem nem ave: só o fogo que treme
  if (m.tipo === 'masmorra') {
    if (q.ambiente) desenharFaiscas(ctx, m, { z, dx, dy, t });
    ctx.restore();
    return;
  }

  if (q.ambiente) {
    // espuma que vai e vem na costa: riscos curtos ao longo da beira (bem mais leve que tracejar a costa toda)
    if (q.beira) {
      const b = q.beira, k = q.unidade;
      const passo = 4 * (z < 0.3 ? 4 : z < 0.7 ? 2 : 1);
      ctx.strokeStyle = estilo === 'noite' ? '#9ec0e8' : estilo === 'pergaminho' ? '#fff3d6' : '#ffffff';
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1, 2.6 * z);
      // três forças, um traçado para cada
      const ondas = [new Path2D(), new Path2D(), new Path2D()];
      for (let i = 0; i < b.length; i += passo) {
        const fase = Math.sin(t * 1.5 + i * 0.83);
        const x = (b[i] * k) * z + dx, y = (b[i + 1] * k) * z + dy;
        if (!visto(x, y, 20)) continue;
        const fora = (7 - 5 * fase) * z, meio = Math.max(2, 7 * z);
        const nx = b[i + 2], ny = b[i + 3];
        const p = ondas[fase > 0.5 ? 2 : fase > -0.3 ? 1 : 0];
        p.moveTo(x + nx * fora - ny * meio, y + ny * fora + nx * meio);
        p.quadraticCurveTo(x + nx * (fora + 3 * z), y + ny * (fora + 3 * z), x + nx * fora + ny * meio, y + ny * fora - nx * meio);
      }
      [0.18, 0.42, 0.7].forEach((a, i) => {
        ctx.globalAlpha = a;
        ctx.stroke(ondas[i]);
      });
    }
    // brilhos na água
    ctx.strokeStyle = estilo === 'noite' ? '#bcd4f4' : '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    const b = q.cena.brilhos;
    for (let i = 0; i < b.length; i += 2 * salto) {
      const f = Math.sin(t * 1.7 + i * 1.37);
      if (f <= 0.2) continue;
      const x = b[i] * z + dx + Math.sin(t * 0.5 + i) * 3, y = b[i + 1] * z + dy;
      if (!visto(x, y)) continue;
      const r = Math.max(2.5, 9 * z) * f;
      ctx.globalAlpha = f * 0.6;
      ctx.beginPath();
      ctx.moveTo(x - r, y);
      ctx.quadraticCurveTo(x, y - r * 0.5, x + r, y);
      ctx.stroke();
    }
    // os rios: correnteza, espuma, lava, faíscas
    ctx.save();
    if (q.tampas?.length) {
      const furos = new Path2D();
      furos.rect(0, 0, L, A);
      for (const c of q.tampas) {
        furos.moveTo(c[0] * z + dx, c[1] * z + dy);
        for (let k = 2; k < c.length; k += 2) furos.lineTo(c[k] * z + dx, c[k + 1] * z + dy);
        furos.closePath();
      }
      ctx.clip(furos, 'evenodd');
    }
    animarRios(ctx, riosVisiveis(m), { z, dx, dy, t, estilo, naAgua: q.naAgua, soNaAgua: q.soNaAgua, geracao: q.geracao, limite: [m.largura, m.altura], visto: (x, y) => visto(x, y) });
    ctx.restore();
    // o que cada bioma solta no ar: neve, areia, brasa, folhas, bolhas, vapor...
    for (const [id, lista] of Object.entries(q.cena.efeitos) as [IdDeEfeito, number[]][]) soprar(ctx, EFEITOS[id], lista, q, salto, visto);
  }

  // bandeiras, fumaça, moinhos...
  const escondidas = new Set(m.camadas.filter((c) => !c.visivel).map((c) => c.id));
  const rios = riosVisiveis(m);
  for (const i of m.itens as ItemMapa[]) {
    if (i.tipo !== 'simbolo' || i.imagem || escondidas.has(i.camada) || pecaPorId(i.simbolo)) continue;
    const x = i.x * z + dx, y = i.y * z + dy, l = i.tamanho * z;
    if (l < 14 || !visto(x, y, l)) continue;
    if (i.noRio && PEDEM_RIO.has(i.simbolo)) {
      const r = rioDe(i, rios, q.naAgua, q.geracao);
      if (r) {
        if (i.simbolo === 'cachoeira') animarCachoeira(ctx, i, r.rio, r.em, { z, dx, dy, estilo, t: q.ambiente ? t : 0 });
        continue;
      }
    }
    const id = conhecido(i.simbolo) ? i.simbolo : 'placa';
    const ap = { variante: i.variante ?? 0, destaque: i.cor, espelho: i.espelho, estilo };
    let by = y, giro = i.giro ?? 0;
    if (q.boiando && flutua(i, m, q.escolhido)) {
      if (q.ambiente) {
        const fase = t * 1.5 + i.x * 0.031;
        by += Math.sin(fase) * l * 0.028;
        giro += Math.sin(fase * 0.73) * 2.6;
      }
      desenharIcone(ctx, id, x, by, l, ap, giro, dpr);
    }
    desenharPartes(ctx, id, x, by, l, ap, giro, t);
  }

  // chuva, raios, neblina que corre... parado, é o retrato delas
  for (const i of m.itens) {
    if (i.tipo !== 'clima' || escondidas.has(i.camada) || !visto(i.x * z + dx, i.y * z + dy, i.raio * z + 60)) continue;
    animarClima(ctx, i, { z, dx, dy, estilo }, q.ambiente ? t : 0);
  }

  if (q.ambiente) {
    // sombras de nuvem passando
    const img = imagemDeNuvem();
    for (let k = 0; k < 4; k++) {
      const l = 420 + k * 130;
      const x = ((t * (9 + k * 3) + k * 733) % (m.largura + l * 2)) - l;
      const y = ((k * 0.29 + 0.06) % 1) * m.altura + Math.sin(t * 0.05 + k) * 60 - l / 3;
      ctx.globalAlpha = estilo === 'noite' ? 0.5 : 0.32;
      ctx.drawImage(img, x * z + dx, y * z + dy, l * z, l * 0.66 * z);
    }
    ctx.globalAlpha = 1;
    // um bando de aves atravessando de vez em quando
    const volta = (t + 7) % 34;
    if (volta < 20 && z > 0.18) {
      const x = -80 + (volta / 20) * (m.largura + 160), y = m.altura * (0.28 + 0.4 * acaso(Math.floor((t + 7) / 34), 3, 71)) - volta * 6;
      ctx.strokeStyle = estilo === 'noite' ? '#cfd8ee' : '#3a2a20';
      ctx.lineWidth = Math.max(1, 2 * z);
      for (let k = 0; k < 5; k++) {
        const px = (x - k * 17 - (k % 2) * 8) * z + dx, py = (y + (k - 2) * 12 + Math.sin(t * 2 + k) * 3) * z + dy;
        const a = Math.max(3, 8 * z), bate = Math.sin(t * 9 + k * 1.7) * a * 0.4;
        ctx.beginPath();
        ctx.moveTo(px - a, py - bate);
        ctx.quadraticCurveTo(px - a * 0.4, py - a * 0.45, px, py);
        ctx.quadraticCurveTo(px + a * 0.4, py - a * 0.45, px + a, py - bate);
        ctx.stroke();
      }
    }
  }
  apagarSobNevoa(ctx, q);
  ctx.restore();
}

/** num mapa recebido com névoa, nada se mexe sobre o que não foi explorado */
function apagarSobNevoa(ctx: CanvasRenderingContext2D, q: Quadro) {
  const n = q.m.nevoa;
  if (!n?.opaca) return;
  ctx.globalCompositeOperation = 'destination-out';
  desenharNevoa(ctx, n, lerNevoa(n), n.dados, { estilo: q.estilo, largura: q.m.largura, altura: q.m.altura, z: q.z, dx: q.dx, dy: q.dy }, true);
  ctx.globalCompositeOperation = 'source-over';
}
