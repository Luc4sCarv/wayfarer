// O que toca para uma magia resolvida (TS puro): a animação vem da tabela única (mapa-magias.json) e as medidas saem
// como um efeito do menu FX, para usar a mesma conversão para os componentes. Só entram os alvos que esta tela vê.
import type { CartaoAcao } from '../mesa/cartaoAcao';
import { EFEITOS_FX, type AjustesFx, type DefFx, type EventoFx } from '../mesa/fx';
import { ELEMENTOS, type ElementoMagia } from './elementos';
import { animacaoDaMagia } from './registro';

export interface TokenNaTela {
  x: number;
  y: number;
  celulas: number;
}
export interface PalcoMagia {
  celulaPx: number;
  metrosPorCelula: number;
  /** null = esta tela não vê o token */
  token(id: string): TokenNaTela | null;
}
export interface PassoMagia {
  nome: string;
  ev: EventoFx;
}

/** Bastante para uma sala cheia sem pesar em PC fraco. */
export const MAX_PASSOS_MAGIA = 12;
/** nestes o `tamanho` é a espessura do traço: fica o padrão */
const ESPESSURA = new Set(['setas', 'raio', 'linha', 'flecha']);

export function passosDaMagia(c: CartaoAcao, palco: PalcoMagia): PassoMagia[] {
  const m = c.magia;
  if (!m || c.estado === 'desfeito' || c.estado === 'recusado' || c.acertou === null) return [];
  const anim = animacaoDaMagia({ id: m.magia });
  // o projétil não está no menu FX: viaja como um traço (de/para) com a cor do elemento
  const projetil = anim?.nome === 'AnimProjetil';
  const def = anim && EFEITOS_FX.find((d) => (projetil ? d.id === 'raio' : `Anim${d.comp}` === anim.nome));
  if (!anim || !def) return [];

  const { cena } = m;
  const conjurador = cena.de ? palco.token(cena.de) : null;
  const origem = conjurador ?? cena.origem ?? null;
  const alvos = m.alvos.flatMap((a) => {
    const t = a.token ? palco.token(a.token) : null;
    return t ? [{ t, setas: a.setas ?? 0 }] : [];
  });
  /** raio da área em quadrados */
  const raio = cena.m ? cena.m / palco.metrosPorCelula : 0;
  const direcional = cena.forma === 'cone' || cena.forma === 'linha';
  const passos: PassoMagia[] = [];

  const ajustes = (area: number, lado: number, setas: number): AjustesFx => {
    const a: AjustesFx = {};
    const lim = (v: number, max = 20) => Math.min(max, Math.max(0.25, Math.round(v * 100) / 100));
    if (def.elemento) a.elemento = anim.elemento as ElementoMagia;
    if (projetil) a.cor = (ELEMENTOS[anim.elemento as ElementoMagia] ?? ELEMENTOS.neutro).cor;
    if (def.num.raio !== undefined) a.raio = lim(area || lado * 0.75);
    if (def.num.tamanho !== undefined && !ESPESSURA.has(def.id)) a.tamanho = lim(area ? area * 2 : Math.max(def.num.tamanho, lado * 1.6));
    if (def.num.largura !== undefined) a.largura = lim(area ? area * 2 : lado * 1.6, 40);
    if (def.num.altura !== undefined) a.altura = lim(area ? area * 2 : lado * 1.6, 40);
    if (def.num.quantidade !== undefined && setas) a.quantidade = Math.min(12, setas);
    return a;
  };
  const por = (x: number, y: number, a: AjustesFx, ate?: { x: number; y: number }) => {
    if (passos.length >= MAX_PASSOS_MAGIA) return;
    passos.push({ nome: anim.nome, ev: { id: `${c.id}-${passos.length}`, de: '', pagina: cena.pagina, efeito: def.id, x, y, ...(ate ? { x2: ate.x, y2: ate.y } : {}), ajustes: a, continuo: false } });
  };
  /** um traço precisa sair de algum lugar: sem quem lança nesta tela, cai do alto */
  const de = (para: { x: number; y: number }) => origem ?? { x: para.x, y: para.y - 3 * palco.celulaPx };
  const tracado = (d: DefFx) => d.alvo === 'arrasto';

  if (direcional && cena.ponto && origem && tracado(def)) {
    // cone e linha: do token de quem lança até o fim da área, na direção escolhida
    const ang = Math.atan2(cena.ponto.y - origem.y, cena.ponto.x - origem.x);
    const borda = (conjurador?.celulas ?? 1) / 2;
    const fim = (raio + borda) * palco.celulaPx;
    por(origem.x, origem.y, ajustes(0, 1, 0), { x: origem.x + Math.cos(ang) * fim, y: origem.y + Math.sin(ang) * fim });
  } else if (raio && cena.ponto) {
    const centro = direcional && origem ? origem : cena.ponto;
    if (tracado(def)) por(de(centro).x, de(centro).y, ajustes(raio, 1, 0), centro);
    else if (def.alvo === 'livre' && origem && Math.hypot(origem.x - centro.x, origem.y - centro.y) > 1) por(origem.x, origem.y, ajustes(raio, 1, 0), centro);
    else por(centro.x, centro.y, ajustes(raio, 1, 0));
  } else {
    // alvo a alvo; sem nenhum visível numa magia em si mesmo, em quem lança
    const onde = alvos.length ? alvos : !m.alvos.length && conjurador ? [{ t: conjurador, setas: 0 }] : [];
    for (const { t, setas } of onde) {
      const a = ajustes(0, t.celulas, setas);
      if (tracado(def)) por(de(t).x, de(t).y, a, t);
      else por(t.x, t.y, a);
    }
  }
  return passos;
}
