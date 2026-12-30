// Visão dos tokens com a iluminação dinâmica (Fase 9): de onde cada token enxerga, o que o jogador pode ver da página e a
// "névoa de exploração" (o que já foi visto fica escurecido). A parte pura é testada; `Explorado` precisa de canvas (navegador).
import type { Pt } from './geometria';
import type { QualidadeLuz } from '../configMesa';
import type { Pagina } from './paginas';
import { segmentosDeVisao, type ConfigLuz } from './luz';
import { ehToken, type Token } from './tokens';
import { ehRecorte } from './recortes';
import { pontoNaImagem } from './imagens';
import { cobertoNoPonto, temNevoaManual } from './nevoaManual';
import { pontoNoPoligono, poligonoDeVisao, type Limites } from './visibilidade';

/** Qualidade do cálculo (Configurações > Desempenho): quantos raios extras no contorno e o tamanho do mapa de exploração. */
export type { QualidadeLuz };
export const QUALIDADES_LUZ: { id: QualidadeLuz; nome: string; passos: number; ladoExplorado: number }[] = [
  { id: 'alta', nome: 'Alta', passos: 96, ladoExplorado: 1024 },
  { id: 'media', nome: 'Média', passos: 48, ladoExplorado: 640 },
  { id: 'baixa', nome: 'Baixa', passos: 24, ladoExplorado: 384 },
];
export const infoQualidade = (q: QualidadeLuz) => QUALIDADES_LUZ.find((x) => x.id === q) ?? QUALIDADES_LUZ[1];
export const ehQualidadeLuz = (v: unknown): v is QualidadeLuz => QUALIDADES_LUZ.some((x) => x.id === v);

export interface FonteVisao {
  id: string;
  x: number;
  y: number;
  celulas: number;
  /** quadrados, a partir da borda do token; ausente = sem limite */
  alcanceVisao?: number;
}
export const fonteDoToken = (t: Pick<Token, 'id' | 'x' | 'y' | 'celulas' | 'alcanceVisao'>): FonteVisao => ({ id: t.id, x: t.x, y: t.y, celulas: t.celulas, alcanceVisao: t.alcanceVisao });

export const limitesDaPagina = (p: Pick<Pagina, 'colunas' | 'linhas' | 'celulaPx'>): Limites => ({ x0: 0, y0: 0, x1: p.colunas * p.celulaPx, y1: p.linhas * p.celulaPx });

/** Raio de visão em px a partir do centro do token (null = sem limite). */
export const raioDaFonte = (f: FonteVisao, celulaPx: number): number | null => (f.alcanceVisao && f.alcanceVisao > 0 ? (f.alcanceVisao + f.celulas / 2) * celulaPx : null);

/** Um polígono por fonte. Sem paredes (ou a luz desligada) a fonte vê o mapa todo (dentro do alcance, se houver). */
export function poligonosDaVisao(p: Pick<Pagina, 'colunas' | 'linhas' | 'celulaPx'> & { luz: ConfigLuz }, fontes: readonly FonteVisao[], passos = 64): Pt[][] {
  const segs = segmentosDeVisao(p.luz);
  const lim = limitesDaPagina(p);
  return fontes.map((f) => poligonoDeVisao({ x: f.x, y: f.y }, segs, lim, raioDaFonte(f, p.celulaPx), passos)).filter((poli) => poli.length >= 3);
}

/** Os tokens (de qualquer camada visível ao jogador) cujo `filtro` aceita: as fontes de visão de quem está olhando. */
export function fontesDaPagina(p: Pagina, filtro: (t: Token) => boolean): FonteVisao[] {
  return [...p.objetos.tokens, ...p.objetos.frente].filter(ehToken).filter(filtro).map(fonteDoToken);
}

/**
 * A página como um jogador a enxerga com a luz dinâmica: tokens fora da área visível somem (os dele ficam sempre), a camada
 * do Mestre e as peças ocultas também. Serve ao desenho e aos cliques; o servidor não faz esse corte (ver relatório).
 */
export function paginaComoJogador(p: Pagina, poligonos: readonly Pt[][], meu: (t: Token) => boolean, nivel?: (p: Pt) => number): Pagina {
  const visivel = (o: Pagina['objetos']['tokens'][number], camadaVisivel: boolean) => {
    if (!camadaVisivel) return false;
    if (ehRecorte(o)) return o.oculto !== true;
    if (!ehToken(o)) return false;
    return meu(o) || (nivel ? nivel(o) > 0 : poligonos.some((poli) => pontoNoPoligono(o, poli)));
  };
  return {
    ...p,
    objetos: {
      tokens: p.objetos.tokens.filter((o) => visivel(o, p.camadas.tokens.visivel)),
      mestre: [],
      frente: p.objetos.frente.filter((o) => visivel(o, p.camadas.frente.visivel)),
    },
  };
}

/** Névoa manual: quem olha não vê nem clica token alheio (ou de camada Frente) que está sob a névoa; os tokens dele ficam sempre. Peças ficam (a névoa as cobre). */
export function semTokensNaNevoa(p: Pagina, meu: (t: Token) => boolean): Pagina {
  if (!temNevoaManual(p.luz.nevoa)) return p;
  const fica = (o: Pagina['objetos']['tokens'][number]) => !ehToken(o) || meu(o) || !cobertoNoPonto(p.luz.nevoa, o);
  return { ...p, objetos: { ...p.objetos, tokens: p.objetos.tokens.filter(fica), frente: p.objetos.frente.filter(fica) } };
}

// ---------- explorado ----------
/** Mapa de exploração: o que já foi visto, numa imagem pequena (alfa 1 = explorado). Só no navegador. */
export class Explorado {
  readonly canvas: HTMLCanvasElement;
  readonly largura: number;
  readonly altura: number;
  /** pixels do mapa de exploração por px do mundo */
  readonly escala: number;
  mudou = false;

  constructor(larguraMundo: number, alturaMundo: number, ladoMax: number) {
    this.largura = larguraMundo;
    this.altura = alturaMundo;
    this.escala = Math.min(1, ladoMax / Math.max(1, larguraMundo, alturaMundo));
    this.canvas = document.createElement('canvas');
    this.canvas.width = Math.max(1, Math.round(larguraMundo * this.escala));
    this.canvas.height = Math.max(1, Math.round(alturaMundo * this.escala));
  }

  adicionar(poligonos: readonly Pt[][]): void {
    const ctx = this.canvas.getContext('2d');
    if (!ctx || !poligonos.length) return;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    for (const poli of poligonos) {
      poli.forEach((q, i) => (i ? ctx.lineTo(q.x * this.escala, q.y * this.escala) : ctx.moveTo(q.x * this.escala, q.y * this.escala)));
      ctx.closePath();
    }
    ctx.fill();
    this.mudou = true;
  }
  /**
   * O que se enxerga com luz ambiente/fontes: (luz plena + penumbra + alcance da visão no escuro; ou tudo, no ambiente penumbra) dentro da
   * linha de visão. Só isso entra no explorado (o resto continua preto). Mesma regra de `nivelNoPonto` para nível >= 1.
   */
  adicionarCena(c: CenaLuz): void {
    const ctx = this.canvas.getContext('2d');
    if (!ctx || !c.los.length) return;
    const forma = (g: CanvasRenderingContext2D, polis: readonly (readonly Pt[])[], discos: { x: number; y: number; r: number }[] = []) => {
      g.fillStyle = '#fff';
      for (const poli of polis) {
        g.beginPath();
        poli.forEach((q, i) => (i ? g.lineTo(q.x * this.escala, q.y * this.escala) : g.moveTo(q.x * this.escala, q.y * this.escala)));
        g.closePath();
        g.fill();
      }
      for (const d of discos) {
        g.beginPath();
        g.arc(d.x * this.escala, d.y * this.escala, d.r * this.escala, 0, Math.PI * 2);
        g.fill();
      }
    };
    const novo = () => {
      const t = document.createElement('canvas');
      t.width = this.canvas.width;
      t.height = this.canvas.height;
      return t;
    };
    const los = novo();
    forma(los.getContext('2d')!, c.los);
    const a = novo();
    const ga = a.getContext('2d')!;
    if (c.ambiente === 'penumbra') {
      ga.fillStyle = '#fff';
      ga.fillRect(0, 0, a.width, a.height);
    } else if (c.ambiente === 'claro') forma(ga, c.los);
    else forma(ga, [...c.plena, ...c.penumbra], c.espectadores.filter((e) => e.escuroPx > 0).map((e) => ({ x: e.x, y: e.y, r: e.escuroPx })));
    ga.globalCompositeOperation = 'destination-in';
    ga.drawImage(los, 0, 0);
    ctx.drawImage(a, 0, 0);
    this.mudou = true;
  }
  limpar(): void {
    this.canvas.getContext('2d')?.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.mudou = true;
  }
  /** PNG (data URL) do que já foi explorado */
  paraUrl(): string {
    return this.canvas.toDataURL('image/png');
  }
  /** `antes`: de que tamanho e com que imagem o explorado foi guardado; alinhar o mapa leva o explorado junto */
  async carregar(url: string, antes?: GuardadoEm | null, agora?: PosicaoFundo | null): Promise<boolean> {
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const ctx = this.canvas.getContext('2d');
      if (!ctx) return false;
      const f = antes?.fundo;
      if (antes && f && agora && f.id === agora.id && (f.x !== agora.x || f.y !== agora.y || f.escala !== agora.escala)) {
        const k = agora.escala / f.escala;
        ctx.drawImage(img, (agora.x - f.x * k) * this.escala, (agora.y - f.y * k) * this.escala, antes.largura * k * this.escala, antes.altura * k * this.escala);
      } else ctx.drawImage(img, 0, 0, this.canvas.width, this.canvas.height);
      return true;
    } catch {
      return false;
    }
  }
}

// ---------- guardar o explorado (por mesa, página e quem olha) ----------
export const chaveNevoa = (mesa: string, pagina: string, quem: string) => `wayfarer-nevoa-v1-${mesa}-${pagina}-${quem}`;
export interface PosicaoFundo { id: string; x: number; y: number; escala: number }
export interface GuardadoEm { largura: number; altura: number; fundo: PosicaoFundo | null }
export interface NevoaGuardada {
  versao: number;
  url: string;
  em?: GuardadoEm;
}
export function lerGuardadoEm(chave: string, a: Pick<Storage, 'getItem'> | null = typeof localStorage === 'undefined' ? null : localStorage): GuardadoEm | null {
  try {
    const e = (JSON.parse(a?.getItem(chave) ?? 'null') as NevoaGuardada | null)?.em;
    return e && Number.isFinite(e.largura) && Number.isFinite(e.altura) ? e : null;
  } catch {
    return null;
  }
}
export function lerNevoa(chave: string, versao: number, a: Pick<Storage, 'getItem'> | null = typeof localStorage === 'undefined' ? null : localStorage): string | null {
  try {
    const v = JSON.parse(a?.getItem(chave) ?? 'null') as NevoaGuardada | null;
    return v && v.versao === versao && typeof v.url === 'string' && v.url.startsWith('data:image/png') ? v.url : null;
  } catch {
    return null;
  }
}
export function gravarNevoa(chave: string, versao: number, url: string, a: Pick<Storage, 'setItem'> | null = typeof localStorage === 'undefined' ? null : localStorage, em?: GuardadoEm): boolean {
  try {
    a?.setItem(chave, JSON.stringify({ versao, url, ...(em ? { em } : {}) } satisfies NevoaGuardada));
    return !!a;
  } catch {
    return false;
  }
}

// ---------- Parte B: fontes de luz, luz ambiente, visão no escuro/penumbra ----------
import type { Ambiente } from './luz';
import { poligonoDeVisao as poligonoLuz } from './visibilidade';

/** Quem está olhando: posição e o alcance (px) da visão na penumbra e no escuro. */
export interface Espectador {
  x: number;
  y: number;
  penumbraPx: number;
  escuroPx: number;
}
export const espectadorDoToken = (t: Pick<Token, 'x' | 'y' | 'celulas' | 'visaoEscuro' | 'visaoPenumbra'>, celulaPx: number): Espectador => ({
  x: t.x,
  y: t.y,
  penumbraPx: t.visaoPenumbra ? (t.visaoPenumbra + t.celulas / 2) * celulaPx : 0,
  escuroPx: t.visaoEscuro ? (t.visaoEscuro + t.celulas / 2) * celulaPx : 0,
});

export interface CenaLuz {
  ambiente: Ambiente;
  /** o que os espectadores enxergam em linha reta (paredes e alcance) */
  los: Pt[][];
  /** áreas de luz plena e de penumbra das fontes (já limitadas pelas paredes) */
  plena: Pt[][];
  penumbra: Pt[][];
  espectadores: Espectador[];
}
/** 0 = não vê, 1 = vê escurecido (escuridão leve sem visão na penumbra, ou escuridão total com visão no escuro), 2 = vê normal. */
export type NivelVisao = 0 | 1 | 2;

export function nivelNoPonto(p: Pt, c: CenaLuz): NivelVisao {
  if (!c.los.some((poli) => pontoNoPoligono(p, poli))) return 0;
  if (c.ambiente === 'claro') return 2;
  if (c.plena.some((poli) => pontoNoPoligono(p, poli))) return 2;
  const leve = c.ambiente === 'penumbra' || c.penumbra.some((poli) => pontoNoPoligono(p, poli));
  const perto = (raio: (e: Espectador) => number) => c.espectadores.some((e) => raio(e) > 0 && Math.hypot(p.x - e.x, p.y - e.y) <= raio(e));
  const escuro = perto((e) => e.escuroPx);
  if (leve) return escuro || perto((e) => e.penumbraPx) ? 2 : 1;
  return escuro ? 1 : 0;
}

/** Posição de cada fonte acesa (presa a um token acompanha o token; se o token sumiu a fonte some) e o polígono de luz plena e de penumbra. */
export function poligonosDasFontes(p: Pick<Pagina, 'colunas' | 'linhas' | 'celulaPx'> & { luz: ConfigLuz }, posicaoToken: (id: string) => Pt | null, passos = 48): { plena: Pt[][]; penumbra: Pt[][] } {
  const segs = segmentosDeVisao(p.luz);
  const lim = limitesDaPagina(p);
  const plena: Pt[][] = [];
  const penumbra: Pt[][] = [];
  for (const f of p.luz.fontes) {
    if (f.apagada) continue;
    const pos = f.tokenId ? posicaoToken(f.tokenId) : { x: f.x, y: f.y };
    if (!pos) continue;
    if (f.plena > 0) {
      const a = poligonoLuz(pos, segs, lim, f.plena * p.celulaPx, passos);
      if (a.length >= 3) plena.push(a);
    }
    const r = (f.plena + f.penumbra) * p.celulaPx;
    if (f.penumbra > 0 && r > 0) {
      const b = poligonoLuz(pos, segs, lim, r, passos);
      if (b.length >= 3) penumbra.push(b);
    }
  }
  return { plena, penumbra };
}

/** Telhado: peça de recorte do grupo "Telhado" some para quem tem um token (dele) dentro da peça. */
export const ehTelhado = (r: { grupo?: string }) => (r.grupo ?? '').trim().toLowerCase() === 'telhado';
export function semTelhadosOcupados(p: Pagina, meu: (t: Token) => boolean): Pagina {
  const meus = [...p.objetos.tokens, ...p.objetos.mestre, ...p.objetos.frente].filter(ehToken).filter(meu);
  if (!meus.length) return p;
  const dentro = (r: { x: number; y: number; largura: number; altura: number; rot?: number }) => meus.some((t) => pontoNaImagem(r, t));
  const tirar = (l: Pagina['objetos']['tokens']) => l.filter((o) => !(ehRecorte(o) && ehTelhado(o) && dentro(o)));
  const t = tirar(p.objetos.tokens);
  const m = tirar(p.objetos.mestre);
  const f = tirar(p.objetos.frente);
  if (t.length === p.objetos.tokens.length && m.length === p.objetos.mestre.length && f.length === p.objetos.frente.length) return p;
  return { ...p, objetos: { tokens: t, mestre: m, frente: f } };
}
