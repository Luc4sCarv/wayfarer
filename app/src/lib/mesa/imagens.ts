// Imagens na mesa que não são tokens: geometria (caixa, cantos, giro, tamanho), pilha, "Colocar como" e o desfazer.
// TS puro, sem UI. A imagem é o mesmo objeto do recorte ("Separar camada"), ver recortes.ts.
import { encaixar, type ContextoGrade, type Pt } from './geometria';
import type { CamadaId, ObjetoMapa, Pagina } from './paginas';
import { colocarNaPilha, ehRecorte, objetoPorId, todosObjetos, type Recorte } from './recortes';
import { CAMADAS_TOKEN, ehToken, MAX_TOKENS_CAMADA, normalizarGraus, type CamadaToken } from './tokens';

// ---------- "Colocar como: Imagem | Token | Fundo" ----------
export type ComoColocar = 'imagem' | 'token' | 'fundo';
export const OPCOES_COLOCAR: { id: ComoColocar; nome: string }[] = [
  { id: 'imagem', nome: 'Imagem' },
  { id: 'token', nome: 'Token' },
  { id: 'fundo', nome: 'Fundo' },
];
export const CHAVE_COLOCAR = 'wayfarer-colocar-arte-v1';
export const ehComoColocar = (v: unknown): v is ComoColocar => v === 'imagem' || v === 'token' || v === 'fundo';

export function lerComoColocar(): ComoColocar {
  try {
    const v = localStorage.getItem(CHAVE_COLOCAR);
    return ehComoColocar(v) ? v : 'imagem';
  } catch {
    return 'imagem';
  }
}
export function guardarComoColocar(c: ComoColocar): void {
  try {
    localStorage.setItem(CHAVE_COLOCAR, c);
  } catch {
    /* sem armazenamento: vale só até fechar */
  }
}
/** Na camada Mapa a arte vira o fundo (como sempre foi), a não ser que se escolha outra opção estando nela. */
export const comoNaCamada = (preferida: ComoColocar, camadaAtiva: CamadaId, escolheuNestaCamada: boolean): ComoColocar =>
  camadaAtiva === 'mapa' && !escolheuNestaCamada ? 'fundo' : preferida;

// ---------- tamanho ao entrar ----------
export const FRACAO_DA_VISTA = 0.4;
/** Proporção original, sem ampliar, cabendo em 40% da área visível (em px do mundo). */
export function tamanhoDeEntrada(natL: number, natA: number, vistaL: number, vistaA: number): { largura: number; altura: number } {
  const l = Math.max(1, natL);
  const a = Math.max(1, natA);
  const k = Math.min(1, (Math.max(1, vistaL) * FRACAO_DA_VISTA) / l, (Math.max(1, vistaA) * FRACAO_DA_VISTA) / a);
  return { largura: Math.max(1, l * k), altura: Math.max(1, a * k) };
}

// ---------- geometria (a imagem gira em torno do centro) ----------
type Forma = Pick<Recorte, 'x' | 'y' | 'largura' | 'altura' | 'rot'>;
const rad = (r: Forma) => ((r.rot ?? 0) * Math.PI) / 180;
/** vetor local (sem o giro) -> mundo */
export function paraMundo(r: Forma, u: number, v: number): Pt {
  const c = Math.cos(rad(r));
  const s = Math.sin(rad(r));
  return { x: r.x + u * c - v * s, y: r.y + u * s + v * c };
}
/** ponto do mundo -> coordenadas na imagem (origem no centro, sem o giro) */
export function paraLocal(r: Forma, p: Pt): { u: number; v: number } {
  const c = Math.cos(rad(r));
  const s = Math.sin(rad(r));
  const dx = p.x - r.x;
  const dy = p.y - r.y;
  return { u: dx * c + dy * s, v: -dx * s + dy * c };
}
export function pontoNaImagem(r: Forma, p: Pt): boolean {
  const { u, v } = paraLocal(r, p);
  return Math.abs(u) <= r.largura / 2 + 1e-9 && Math.abs(v) <= r.altura / 2 + 1e-9;
}
export type Canto = 'no' | 'ne' | 'se' | 'so';
export const CANTOS: Canto[] = ['no', 'ne', 'se', 'so'];
const SINAL: Record<Canto, [number, number]> = { no: [-1, -1], ne: [1, -1], se: [1, 1], so: [-1, 1] };
export const cantoNoMundo = (r: Forma, c: Canto): Pt => paraMundo(r, (SINAL[c][0] * r.largura) / 2, (SINAL[c][1] * r.altura) / 2);
/** caixa alinhada aos eixos que envolve a imagem girada */
export function caixaDaImagem(r: Forma): { x0: number; y0: number; x1: number; y1: number } {
  const c = Math.abs(Math.cos(rad(r)));
  const s = Math.abs(Math.sin(rad(r)));
  const mx = (r.largura * c + r.altura * s) / 2;
  const my = (r.largura * s + r.altura * c) / 2;
  return { x0: r.x - mx, y0: r.y - my, x1: r.x + mx, y1: r.y + my };
}

export const LADO_MINIMO = 8;
/**
 * Arrastar o canto `canto` até `p`: o canto oposto não se mexe. Sem `livre`, mantém a proporção (vale o lado que mais cresceu).
 */
export function redimensionar(r: Forma, canto: Canto, p: Pt, livre = false): { x: number; y: number; largura: number; altura: number } {
  const [sx, sy] = SINAL[canto];
  const au = (-sx * r.largura) / 2;
  const av = (-sy * r.altura) / 2;
  const q = paraLocal(r, p);
  let largura = Math.max(LADO_MINIMO, sx * (q.u - au));
  let altura = Math.max(LADO_MINIMO, sy * (q.v - av));
  if (!livre) {
    const k = Math.max(sx * (q.u - au) / r.largura, sy * (q.v - av) / r.altura, LADO_MINIMO / Math.min(r.largura, r.altura));
    largura = r.largura * k;
    altura = r.altura * k;
  }
  const centro = paraMundo(r, au + (sx * largura) / 2, av + (sy * altura) / 2);
  return { x: centro.x, y: centro.y, largura, altura };
}
export const PASSO_DO_GIRO = 15;
/** ângulo da alça de girar (que fica em cima) quando o ponteiro está em `p`; `passo` = de 15 em 15 */
export function giroPara(r: Pick<Forma, 'x' | 'y'>, p: Pt, passo = false): number {
  const graus = (Math.atan2(p.y - r.y, p.x - r.x) * 180) / Math.PI + 90;
  return normalizarGraus(passo ? Math.round(graus / PASSO_DO_GIRO) * PASSO_DO_GIRO : graus);
}
/** centro que encosta o canto de cima à esquerda (da caixa) na grade */
export function encaixarImagem(r: Forma, g: ContextoGrade): Pt {
  const c = caixaDaImagem(r);
  const q = encaixar({ x: c.x0, y: c.y0 }, 'canto', g);
  return { x: r.x + q.x - c.x0, y: r.y + q.y - c.y0 };
}

// ---------- pilha e camadas ----------
/** onde a imagem está, para o menu: "abaixo dos tokens" é a camada Tokens antes do primeiro token */
export type LugarImagem = 'abaixo' | 'tokens' | 'mestre' | 'frente';
export const LUGARES_IMAGEM: { id: LugarImagem; nome: string }[] = [
  { id: 'abaixo', nome: 'Abaixo dos tokens' },
  { id: 'tokens', nome: 'Tokens' },
  { id: 'mestre', nome: 'Mestre' },
  { id: 'frente', nome: 'Frente' },
];
const primeiroToken = (lista: readonly ObjetoMapa[]) => lista.findIndex(ehToken);
export function lugarDaImagem(p: Pagina, id: string): LugarImagem | null {
  const o = objetoPorId(p, id);
  if (!o) return null;
  if (o.camada !== 'tokens') return o.camada;
  const lista = p.objetos.tokens;
  const t = primeiroToken(lista);
  return t < 0 || lista.findIndex((x) => x.id === id) < t ? 'abaixo' : 'tokens';
}
/** Põe uma imagem nova na camada: na Tokens, por cima das outras imagens e embaixo dos tokens; nas outras, no topo. */
export function inserirImagem(p: Pagina, r: Recorte, camada: CamadaToken): Pagina {
  if (p.objetos[camada].length >= MAX_TOKENS_CAMADA || todosObjetos(p).some((x) => x.objeto.id === r.id)) return p;
  const lista = [...p.objetos[camada]];
  const t = camada === 'tokens' ? primeiroToken(lista) : -1;
  lista.splice(t < 0 ? lista.length : t, 0, r);
  return { ...p, objetos: { ...p.objetos, [camada]: lista } };
}
export function moverImagemPara(p: Pagina, id: string, lugar: LugarImagem): Pagina {
  if (lugarDaImagem(p, id) === lugar) return p;
  if (lugar === 'abaixo') {
    const o = objetoPorId(p, id);
    const t = p.objetos.tokens.find((x) => x.id !== id && ehToken(x));
    return o ? colocarNaPilha(p, id, 'tokens', t ? { ref: t.id, lado: 'abaixo' } : null) : p;
  }
  return colocarNaPilha(p, id, lugar, null);
}
/** topo ou fundo da pilha da camada em que está */
export function ordemDaImagem(p: Pagina, id: string, como: 'frente' | 'tras'): Pagina {
  const o = objetoPorId(p, id);
  if (!o) return p;
  const resto = p.objetos[o.camada].filter((x) => x.id !== id);
  if (!resto.length) return p;
  return colocarNaPilha(p, id, o.camada, como === 'frente' ? { ref: resto[resto.length - 1].id, lado: 'acima' } : { ref: resto[0].id, lado: 'abaixo' });
}
export function podeOrdenar(p: Pagina, id: string): { frente: boolean; tras: boolean } {
  const o = objetoPorId(p, id);
  if (!o) return { frente: false, tras: false };
  const lista = p.objetos[o.camada];
  const i = lista.findIndex((x) => x.id === id);
  return { frente: i < lista.length - 1, tras: i > 0 };
}
/** a imagem mais por cima sob o ponto, travada ou não (para o botão direito) */
export function imagemNoPonto(p: Pagina, pt: Pt): { imagem: Recorte; camada: CamadaToken } | null {
  const todos = todosObjetos(p);
  for (let i = todos.length - 1; i >= 0; i--) {
    const { objeto, camada } = todos[i];
    if (ehRecorte(objeto) && pontoNaImagem(objeto, pt)) return { imagem: objeto, camada };
  }
  return null;
}

// ---------- desfazer / refazer ----------
export interface Lugar {
  camada: CamadaToken;
  indice: number;
  objeto: ObjetoMapa;
}
/** como cada id está agora (null = não existe) */
export type Instantaneo = [string, Lugar | null][];
export function capturar(p: Pagina, ids: readonly string[]): Instantaneo {
  return ids.map((id) => {
    for (const camada of CAMADAS_TOKEN) {
      const indice = p.objetos[camada].findIndex((o) => o.id === id);
      if (indice >= 0) return [id, { camada, indice, objeto: p.objetos[camada][indice] }];
    }
    return [id, null];
  });
}
export const instantaneoIgual = (a: Instantaneo, b: Instantaneo) => JSON.stringify(a) === JSON.stringify(b);
/**
 * Volta os objetos do instantâneo ao que eram. Imagem volta inteira (lugar e forma); token que continua existindo volta
 * só a posição (PV, condições etc. mudados depois ficam).
 */
export function repor(p: Pagina, inst: Instantaneo): Pagina {
  const objetos = { tokens: [...p.objetos.tokens], mestre: [...p.objetos.mestre], frente: [...p.objetos.frente] };
  const tirar = (id: string): ObjetoMapa | null => {
    for (const c of CAMADAS_TOKEN) {
      const i = objetos[c].findIndex((o) => o.id === id);
      if (i >= 0) return objetos[c].splice(i, 1)[0];
    }
    return null;
  };
  const voltar: Lugar[] = [];
  for (const [id, antes] of inst) {
    if (antes && ehToken(antes.objeto)) {
      const c = CAMADAS_TOKEN.find((k) => objetos[k].some((o) => o.id === id));
      if (c) {
        const { x, y } = antes.objeto;
        objetos[c] = objetos[c].map((o) => (o.id === id ? { ...o, x, y } : o));
        continue;
      }
    }
    tirar(id);
    if (antes) voltar.push(antes);
  }
  for (const l of voltar.sort((a, b) => a.indice - b.indice)) objetos[l.camada].splice(l.indice, 0, l.objeto);
  return { ...p, objetos };
}
