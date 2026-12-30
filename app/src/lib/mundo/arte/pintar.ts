// Põe um ícone no canvas: tintas no estilo do mapa, cor de destaque, espelho (a luz continua no noroeste) e giro.
// O desenho parado fica guardado como imagem pronta (um mapa cheio não redesenha caminhos a cada quadro); o que se
// mexe (bandeira, fumaça, pás...) é desenhado à parte, parado ou animado.
import { DESTAQUE_PADRAO, clarear, escurecer, tingir, type Estilo } from './cores';
import { Desenho, type Parte, type Tinta } from './formas';
import { ENFEITES } from './enfeites';
import { ENFEITES_DE_BIOMA } from './biomas';
import { DESENHOS } from './icones';
import { DESENHOS_DE_PREDIO } from './predios';

const TINTAS: Record<Exclude<Tinta, 'telha' | 'telhaS' | 'telhaL'>, string> = {
  tinta: '#3a2a20', sombra: '#1c1410', parede: '#efe2c4', paredeS: '#c4ad8a', pedra: '#cfc6b4', pedraS: '#978c7e', pedraL: '#e6dfd0',
  madeira: '#a9713f', madeiraS: '#70472a', palha: '#dcb45c', palhaS: '#a98236', folha: '#5f8f45', folhaS: '#3d6a35', folhaL: '#8db85a',
  tronco: '#75502f', pinho: '#4a7a47', pinhoS: '#2f5636', rocha: '#b3a48c', rochaS: '#7a6b5c', rochaL: '#d8ccb6', neve: '#f7f8fb',
  neveS: '#bccbdd', agua: '#5d96bd', aguaL: '#a9d2e4', terra: '#bd8a58', terraS: '#8a5e3c', grama: '#98b45e', gramaS: '#6d8c45',
  areia: '#e4cb8c', areiaS: '#c3a266', ouro: '#e8b93f', ouroS: '#ab8128', escuro: '#3b2c27', luz: '#7b6a52', branco: '#fbf6e8',
  osso: '#ede3c8', ossoS: '#bfae8c', vermelho: '#c0392b', magia: '#8657b8', magiaL: '#c4a0ee', fogo: '#ea6a2a', fogoL: '#ffd257',
  sangue: '#8a2430', pele: '#d9a57a', peleS: '#ad7b55', vela: '#f3ead2', velaS: '#cbbb98',
  reboco: '#e6c58c', rebocoS: '#bd9a62', tijolo: '#bd6f50', tijoloS: '#8e4f3a', ardosia: '#66768a', ardosiaS: '#475365',
  adobe: '#dba565', adobeS: '#ac7743', jade: '#55a284', jadeS: '#367060', jadeL: '#8fd0b0', laca: '#bb3d2c', lacaS: '#862a20',
  cobre: '#c8793c', cobreS: '#93512a', couro: '#a97a54', couroS: '#755039', ferro: '#70727b', ferroS: '#494b53', granito: '#a29b93', granitoS: '#736d68', granitoL: '#c4beb4',
  rosa: '#ee9fbc', rosaS: '#c96b93', rosaL: '#fbd3e0', coral: '#f08a6a', coralS: '#c25a48', gema: '#5cc7d6', gemaS: '#2f8aa6', gemaL: '#c3f4f4',
  vivo: '#8df0c4', vivoS: '#3fbf9e', outono: '#e08a2e', outonoS: '#b04a24', roxo: '#8d6cc4', roxoS: '#5f4390',
};
/** o que brilha sozinho não escurece à noite */
const ACESAS = new Set<Tinta>(['vivo', 'vivoS', 'gemaL']);
/** quando o ícone é espelhado, o lado claro e o da sombra trocam, e a luz continua vindo do mesmo lugar */
const PARES: Partial<Record<Tinta, Tinta>> = {};
for (const [a, b] of [['parede', 'paredeS'], ['pedra', 'pedraS'], ['telha', 'telhaS'], ['madeira', 'madeiraS'], ['palha', 'palhaS'], ['folha', 'folhaS'], ['pinho', 'pinhoS'], ['rocha', 'rochaS'], ['neve', 'neveS'], ['terra', 'terraS'], ['grama', 'gramaS'], ['vela', 'velaS'], ['osso', 'ossoS'], ['reboco', 'rebocoS'], ['tijolo', 'tijoloS'], ['ardosia', 'ardosiaS'], ['adobe', 'adobeS'], ['jade', 'jadeS'], ['laca', 'lacaS'], ['cobre', 'cobreS'], ['couro', 'couroS'], ['ferro', 'ferroS'], ['granito', 'granitoS'], ['rosa', 'rosaS'], ['coral', 'coralS'], ['gema', 'gemaS'], ['vivo', 'vivoS'], ['outono', 'outonoS'], ['roxo', 'roxoS']] as const) {
  PARES[a] = b;
  PARES[b] = a;
}

export function corDa(t: Tinta, destaque: string, estilo: Estilo): string {
  // as janelas acendem à noite
  if (t === 'luz' && estilo === 'noite') return '#ffd674';
  if ((t === 'fogo' || t === 'fogoL') && estilo === 'noite') return TINTAS[t];
  if (estilo === 'noite' && ACESAS.has(t)) return TINTAS[t as keyof typeof TINTAS];
  const hex = t === 'telha' ? destaque : t === 'telhaS' ? escurecer(destaque) : t === 'telhaL' ? clarear(destaque) : TINTAS[t];
  return tingir(hex, estilo);
}

export interface Aparencia {
  variante?: number;
  destaque?: string;
  espelho?: boolean;
  estilo: Estilo;
}

const prontos = new Map<string, Desenho>();
export function desenhoDe(id: string, variante = 0): Desenho {
  const lista = DESENHOS[id] ?? DESENHOS_DE_PREDIO[id] ?? ENFEITES[id] ?? ENFEITES_DE_BIOMA[id] ?? DESENHOS.caveira;
  const v = ((variante % lista.length) + lista.length) % lista.length;
  const k = `${id}|${v}`;
  let d = prontos.get(k);
  if (!d) {
    d = new Desenho();
    lista[v](d);
    prontos.set(k, d);
  }
  return d;
}
export const conhecido = (id: string) => id in DESENHOS || id in DESENHOS_DE_PREDIO;

const caminhos = new Map<string, Path2D>();
export function caminho(d: string): Path2D {
  let p = caminhos.get(d);
  if (!p) caminhos.set(d, (p = new Path2D(d)));
  return p;
}

/** O desenho vetorial, com o centro em (0,0) e a caixa de -50 a 50 (o contexto já vem posicionado e em escala). */
export function pintarVetor(ctx: CanvasRenderingContext2D, id: string, ap: Aparencia) {
  const d = desenhoDe(id, ap.variante);
  const destaque = ap.destaque ?? DESTAQUE_PADRAO;
  ctx.save();
  // o prédio é desenhado em pontos do mapa: a caixa dele vira a de -50 a 50 de todo ícone
  if (d.lado !== 100) ctx.scale(100 / d.lado, 100 / d.lado);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const uma = (c: (typeof d.camadas)[number], troca: boolean): void => {
    const p = caminho(c.d);
    const nome = (t: Tinta) => (troca ? (PARES[t] ?? t) : t);
    if (c.dx || c.dy) {
      ctx.save();
      ctx.translate(c.dx ?? 0, c.dy ?? 0);
      uma({ ...c, dx: 0, dy: 0 }, troca);
      ctx.restore();
      return;
    }
    if (c.f === 'sombra') {
      ctx.globalAlpha = ap.estilo === 'noite' ? 0.45 : 0.24;
      ctx.fillStyle = '#1c1410';
      ctx.fill(p);
      ctx.globalAlpha = 1;
      return;
    }
    ctx.globalAlpha = c.a ?? 1;
    if (c.f) {
      ctx.fillStyle = corDa(nome(c.f), destaque, ap.estilo);
      ctx.fill(p);
    }
    if (c.s) {
      ctx.strokeStyle = corDa(nome(c.s), destaque, ap.estilo);
      ctx.lineWidth = c.w ?? 1.9;
      ctx.stroke(p);
    }
    ctx.globalAlpha = 1;
  };
  // a sombra não espelha: o sol não muda de lado
  for (const c of d.camadas) if (c.f === 'sombra') uma(c, false);
  ctx.save();
  if (ap.espelho) ctx.scale(-1, 1);
  for (const c of d.camadas) if (c.f !== 'sombra') uma(c, !!ap.espelho);
  ctx.restore();
  ctx.restore();
}

const FAIXAS = [24, 32, 44, 60, 84, 116, 160, 220, 300, 400, 540, 700];
/** a imagem pronta cobre mais que a caixa, para bandeiras e sombras não serem cortadas */
const FOLGA = 1.3;
const sprites = new Map<string, HTMLCanvasElement>();
export function sprite(id: string, ap: Aparencia, pixels: number): HTMLCanvasElement {
  const lado = FAIXAS.find((f) => f >= pixels) ?? FAIXAS[FAIXAS.length - 1];
  const k = `${id}|${ap.variante ?? 0}|${ap.destaque ?? ''}|${ap.espelho ? 1 : 0}|${ap.estilo}|${lado}`;
  let c = sprites.get(k);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = Math.ceil(lado * FOLGA);
  const g = c.getContext('2d')!;
  g.translate(c.width / 2, c.height / 2);
  g.scale(lado / 100, lado / 100);
  pintarVetor(g, id, ap);
  sprites.set(k, c);
  // uma cidade cheia tem centenas de combinações de casa, desenho e cor
  if (sprites.size > 1500) sprites.delete(sprites.keys().next().value!);
  return c;
}

/** Ícone parado, com centro em (x,y) e `tam` de lado. `densidade` = pontos de tela por unidade. */
export function desenharIcone(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, tam: number, ap: Aparencia, giro = 0, densidade = 1) {
  const s = sprite(id, ap, tam * densidade);
  const l = tam * FOLGA;
  if (giro) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((giro * Math.PI) / 180);
    ctx.drawImage(s, -l / 2, -l / 2, l, l);
    ctx.restore();
  } else ctx.drawImage(s, x - l / 2, y - l / 2, l, l);
}

// ---------- o que se mexe ----------

function parte(ctx: CanvasRenderingContext2D, p: Parte, t: number, destaque: string, estilo: Estilo) {
  const cor = (n: Tinta) => corDa(n, destaque, estilo);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  switch (p.t) {
    case 'bandeira': {
      const l = p.l ?? 14, a = l * 0.56;
      const onda = (u: number) => Math.sin(t * 5.2 - u * 3.6 + p.x * 0.1) * l * 0.09 * u;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      for (let k = 1; k <= 6; k++) ctx.lineTo(p.x + (l * k) / 6, p.y + onda(k / 6) + (a * 0.18 * k) / 6);
      ctx.lineTo(p.x + l * 0.7, p.y + a * 0.55 + onda(0.7));
      for (let k = 6; k >= 0; k--) ctx.lineTo(p.x + (l * k) / 6, p.y + a + onda(k / 6) - (a * 0.18 * k) / 6);
      ctx.closePath();
      ctx.fillStyle = cor('telha');
      ctx.fill();
      ctx.strokeStyle = cor('tinta');
      ctx.lineWidth = 1.5;
      ctx.stroke();
      break;
    }
    case 'fumaca':
      for (let k = 0; k < 4; k++) {
        const f = (((t * 0.32 + k / 4 + p.x * 0.01) % 1) + 1) % 1;
        ctx.globalAlpha = 0.72 * (1 - f);
        ctx.fillStyle = tingir('#eeeae4', estilo);
        ctx.beginPath();
        ctx.arc(p.x + f * 14 + Math.sin(f * 7 + k) * 2.5, p.y - f * 26, 2.4 + f * 6.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    case 'moinho':
      for (let k = 0; k < 4; k++) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(t * 0.9 + 0.5 + (k * Math.PI) / 2);
        ctx.beginPath();
        ctx.rect(3, -1.4, p.r, 2.8);
        ctx.fillStyle = cor('madeiraS');
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(p.r * 0.3, 1.4);
        ctx.lineTo(p.r, 1.4);
        ctx.lineTo(p.r * 0.96, 10);
        ctx.lineTo(p.r * 0.34, 7.5);
        ctx.closePath();
        ctx.fillStyle = cor('vela');
        ctx.fill();
        ctx.strokeStyle = cor('tinta');
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = cor('ouro');
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'farol': {
      const forca = estilo === 'noite' ? 0.55 : 0.3;
      for (const lado of [0, Math.PI]) {
        const a = t * 0.9 + lado;
        const alcance = 46 * Math.cos(a), largura = 5 + 7 * Math.abs(Math.sin(a));
        ctx.fillStyle = '#ffe9a0';
        ctx.globalAlpha = forca * (0.4 + 0.6 * Math.abs(Math.cos(a)));
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + alcance, p.y - largura);
        ctx.lineTo(p.x + alcance, p.y + largura);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 3);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      break;
    }
    case 'ondas':
      ctx.strokeStyle = tingir('#e8f6fb', estilo);
      ctx.lineWidth = 1.8;
      for (let k = 0; k < 3; k++) {
        const f = (t * 0.28 + k / 3) % 1;
        ctx.globalAlpha = 0.8 * Math.sin(f * Math.PI);
        for (const lado of [-1, 1]) {
          const x = p.x + lado * (p.l * 0.45 + f * p.l * 0.5), y = p.y + (k - 1) * 4;
          ctx.beginPath();
          ctx.moveTo(x - 6, y);
          ctx.quadraticCurveTo(x, y - 3, x + 6, y);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      break;
    case 'aves':
      ctx.strokeStyle = cor('tinta');
      ctx.lineWidth = 1.7;
      for (let k = 0; k < 3; k++) {
        const a = t * 0.55 + k * 2.1;
        const e = p.e ?? 1;
        const x = p.x + Math.cos(a) * (14 + k * 5) * e, y = p.y + Math.sin(a) * (6 + k * 2) * e + (k * 5 - 4) * e;
        const bate = Math.sin(t * 7 + k * 2) * 2.4;
        ctx.beginPath();
        ctx.moveTo(x - 6 * e, y - bate * e);
        ctx.quadraticCurveTo(x - 2.5 * e, y - 3 * e, x, y);
        ctx.quadraticCurveTo(x + 2.5 * e, y - 3 * e, x + 6 * e, y - bate * e);
        ctx.stroke();
      }
      break;
    case 'brilho': {
      const f = 0.55 + 0.45 * Math.sin(t * 2.4 + p.x);
      ctx.globalAlpha = 0.9 * f;
      ctx.fillStyle = tingir('#f6e8ff', estilo === 'noite' ? 'colorido' : estilo);
      const r = p.r * (0.6 + 0.5 * f);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r);
      for (const [x, y] of [[r, 0], [0, r], [-r, 0], [0, -r]]) ctx.quadraticCurveTo(p.x, p.y, p.x + x, p.y + y);
      ctx.fill();
      ctx.globalAlpha = 1;
      break;
    }
    case 'fogo': {
      const h = p.r * (2 + 0.35 * Math.sin(t * 9 + p.x) + 0.2 * Math.sin(t * 15));
      const chama = (r: number, alt: number, f: string) => {
        ctx.fillStyle = f;
        ctx.beginPath();
        ctx.moveTo(p.x - r, p.y + p.r * 0.5);
        ctx.quadraticCurveTo(p.x - r * 1.1, p.y - alt * 0.3, p.x + Math.sin(t * 6 + p.x) * r * 0.4, p.y - alt);
        ctx.quadraticCurveTo(p.x + r * 1.1, p.y - alt * 0.3, p.x + r, p.y + p.r * 0.5);
        ctx.quadraticCurveTo(p.x, p.y + p.r * 1.1, p.x - r, p.y + p.r * 0.5);
        ctx.fill();
      };
      if (estilo === 'noite') {
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = '#ffb347';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      chama(p.r, h, cor('fogo'));
      chama(p.r * 0.55, h * 0.6, cor('fogoL'));
      break;
    }
  }
}

/** As partes que se mexem de um ícone, no instante `t` (segundos; 0 = parado). */
export function desenharPartes(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, tam: number, ap: Aparencia, giro = 0, t = 0) {
  const { partes, lado } = desenhoDe(id, ap.variante);
  if (!partes.length) return;
  const destaque = ap.destaque ?? DESTAQUE_PADRAO;
  ctx.save();
  ctx.translate(x, y);
  if (giro) ctx.rotate((giro * Math.PI) / 180);
  ctx.scale(tam / lado, tam / lado);
  // a fumaça, o vento e as bandeiras não viram com o espelho: só o lugar de onde saem
  for (const p of partes) parte(ctx, ap.espelho ? { ...p, x: -p.x } : p, t, destaque, ap.estilo);
  ctx.restore();
}
