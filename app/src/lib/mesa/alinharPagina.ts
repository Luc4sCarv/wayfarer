// Alinhar o mapa leva junto o que já estava na página (tokens, peças, paredes, luzes, névoa e desenhos): cada coisa continua
// no mesmo ponto do DESENHO do mapa, e a página termina do tamanho da imagem. TS puro.
import type { Anotacao } from './anotacoes';
import type { Pt } from './geometria';
import type { ObjetoMapa, Pagina } from './paginas';
import { ehRecorte } from './recortes';

const arred = (n: number) => Math.round(n * 10_000) / 10_000;
const resto = (v: number, m: number) => arred(((v % m) + m) % m);
const LIMITE = 500;

export interface Alinhamento {
  /** leva um ponto do mundo antigo ao novo */
  ponto: (p: Pt) => Pt;
  /** fator de tamanho (escala nova / antiga) */
  k: number;
}

/** A imagem passa a começar em (0, 0) com a escala escolhida; a grade é que se desloca. */
export function transformacao(fundo: { x: number; y: number; escala: number }, escala: number): Alinhamento {
  const k = escala / fundo.escala;
  return { k, ponto: (p) => ({ x: arred((p.x - fundo.x) * k), y: arred((p.y - fundo.y) * k) }) };
}

export function moverDesenho(a: Anotacao, t: Alinhamento): Anotacao {
  switch (a.tipo) {
    case 'livre':
      return { ...a, pontos: a.pontos.map(t.ponto) };
    case 'texto':
      return { ...a, ...t.ponto(a) };
    default:
      return { ...a, a: t.ponto(a.a), b: t.ponto(a.b) };
  }
}

function mover(p: Pagina, t: Alinhamento): Pick<Pagina, 'objetos' | 'luz' | 'desenhos'> {
  const objeto = (o: ObjetoMapa): ObjetoMapa => {
    const n = { ...o, ...t.ponto(o) };
    return ehRecorte(o) ? { ...n, largura: arred(o.largura * t.k), altura: arred(o.altura * t.k) } : n;
  };
  return {
    objetos: { tokens: p.objetos.tokens.map(objeto), mestre: p.objetos.mestre.map(objeto), frente: p.objetos.frente.map(objeto) },
    luz: {
      ...p.luz,
      paredes: p.luz.paredes.map((w) => ({ ...w, pontos: w.pontos.map(t.ponto) })),
      fontes: p.luz.fontes.map((f) => ({ ...f, ...t.ponto(f) })),
      nevoa: { ...p.luz.nevoa, tracos: p.luz.nevoa.tracos.map((x) => ({ ...x, pontos: x.pontos.map(t.ponto), ...(x.raio !== undefined ? { raio: arred(x.raio * t.k) } : {}) })) },
    },
    desenhos: p.desenhos.map((a) => moverDesenho(a, t)),
  };
}

/**
 * Aplica o resultado do assistente "Alinhar" (escala e posição da imagem sobre a grade atual).
 * O tamanho dos tokens (em quadrados) não muda: o quadrado do desenho é que passou a valer um quadrado.
 */
export function alinharPagina(p: Pagina, r: { x: number; y: number; escala: number }): Pagina {
  if (!p.fundo) return p;
  const escala = Math.min(100, Math.max(0.01, r.escala));
  const celulas = (px: number) => Math.min(LIMITE, Math.max(1, arred(px / p.celulaPx)));
  return {
    ...p,
    ...mover(p, transformacao(p.fundo, escala)),
    fundo: { ...p.fundo, x: 0, y: 0, escala },
    // as linhas da grade continuam no mesmo lugar em relação à imagem
    grade: { ...p.grade, dx: resto(p.grade.dx - r.x, p.celulaPx), dy: resto(p.grade.dy - r.y, p.celulaPx) },
    colunas: celulas(p.fundo.largura * escala),
    linhas: celulas(p.fundo.altura * escala),
  };
}

/** A volta: de um ponto da página alinhada para a página como era. */
export function transformacaoDeVolta(antes: Pagina, atual: Pagina): Alinhamento | null {
  const a = antes.fundo;
  const b = atual.fundo;
  if (!a || !b || a.id !== b.id) return null;
  const k = a.escala / b.escala;
  return { k, ponto: (p) => ({ x: arred(a.x + (p.x - b.x) * k), y: arred(a.y + (p.y - b.y) * k) }) };
}

/** Desfaz o alinhamento sem perder o que mudou depois (tokens movidos, paredes novas): só os pontos voltam. */
export function desalinharPagina(atual: Pagina, antes: Pagina): Pagina {
  const t = transformacaoDeVolta(antes, atual);
  if (!t) return atual;
  return { ...atual, ...mover(atual, t), fundo: antes.fundo, grade: antes.grade, colunas: antes.colunas, linhas: antes.linhas };
}
