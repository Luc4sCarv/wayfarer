// Preferências gerais do app (tema Claro/Escuro e cantos quadrados).
// Gravadas em localStorage e aplicadas em <html> como data-tema-app / data-cantos
// (a ficha e o CSS do app só leem esses atributos; ver temaApp.ts).
import { RAIO_MAX, coresDeJson, cssPersonalizado, type CoresPorTema } from './temaPersonalizado';

export type TemaApp = 'claro' | 'escuro';

export const CH_TEMA_APP = 'wayfarer-tema-app-v1';
export const CH_CANTOS = 'wayfarer-cantos-v1';
export const CH_CORES = 'wayfarer-tema-cores-v1';
export const CH_AVISO_LEGAL = 'wayfarer-aviso-legal-v1';
export const ID_ESTILO = 'wayfarer-tema-cores';

export type Armazem = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
type Raiz = Pick<HTMLElement, 'setAttribute' | 'removeAttribute'>;

const padrao = (): Armazem | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

export function carregarTemaApp(a: Armazem | null = padrao()): TemaApp {
  try {
    return a?.getItem(CH_TEMA_APP) === 'claro' ? 'claro' : 'escuro';
  } catch {
    return 'escuro';
  }
}
export function salvarTemaApp(t: TemaApp, a: Armazem | null = padrao()): void {
  try {
    a?.setItem(CH_TEMA_APP, t);
  } catch {
    /* ignora */
  }
}
/** A pessoa marcou "Não mostrar de novo" no aviso legal da abertura? */
export function avisoLegalOculto(a: Armazem | null = padrao()): boolean {
  try {
    return a?.getItem(CH_AVISO_LEGAL) === 'oculto';
  } catch {
    return false;
  }
}
export function salvarAvisoLegalOculto(oculto: boolean, a: Armazem | null = padrao()): void {
  try {
    if (oculto) a?.setItem(CH_AVISO_LEGAL, 'oculto');
    else a?.removeItem(CH_AVISO_LEGAL);
  } catch {
    /* ignora */
  }
}
/** Arredondamento dos cantos em px; null = o padrão do app. 'quadrados' é o valor antigo de 0. */
export function carregarRaio(a: Armazem | null = padrao()): number | null {
  try {
    const v = a?.getItem(CH_CANTOS);
    if (v === 'quadrados') return 0;
    const n = v ? Number(v) : NaN;
    return Number.isInteger(n) && n >= 0 && n <= RAIO_MAX ? n : null;
  } catch {
    return null;
  }
}
export function salvarRaio(r: number | null, a: Armazem | null = padrao()): void {
  try {
    if (r === null) a?.removeItem(CH_CANTOS);
    else a?.setItem(CH_CANTOS, r === 0 ? 'quadrados' : String(r));
  } catch {
    /* ignora */
  }
}
export const carregarCantosQuadrados = (a: Armazem | null = padrao()): boolean => carregarRaio(a) === 0;
export const salvarCantosQuadrados = (q: boolean, a: Armazem | null = padrao()): void => salvarRaio(q ? 0 : null, a);

export function carregarCores(a: Armazem | null = padrao()): CoresPorTema {
  try {
    return coresDeJson(JSON.parse(a?.getItem(CH_CORES) ?? 'null'));
  } catch {
    return coresDeJson(null);
  }
}
export function salvarCores(c: CoresPorTema, a: Armazem | null = padrao()): void {
  try {
    if (Object.keys(c.claro).length || Object.keys(c.escuro).length) a?.setItem(CH_CORES, JSON.stringify(c));
    else a?.removeItem(CH_CORES);
  } catch {
    /* ignora */
  }
}

/** Põe no <head> a folha com as cores e o arredondamento escolhidos (ou a tira). */
function aplicarEstilo(a: Armazem | null): void {
  if (typeof document === 'undefined' || !document.head) return;
  const css = cssPersonalizado(carregarCores(a), carregarRaio(a));
  let el = document.getElementById(ID_ESTILO);
  if (!css) return el?.remove();
  if (!el) {
    el = document.createElement('style');
    el.id = ID_ESTILO;
    document.head.appendChild(el);
  }
  el.textContent = css;
}

/** Escreve os atributos em <html>: tema sempre presente; cantos só quando quadrados. */
export function aplicarAtributos(tema: TemaApp, quadrados: boolean, raiz: Raiz | null = typeof document === 'undefined' ? null : document.documentElement): void {
  if (!raiz) return;
  raiz.setAttribute('data-tema-app', tema);
  if (quadrados) raiz.setAttribute('data-cantos', 'quadrados');
  else raiz.removeAttribute('data-cantos');
}

/** Lê as preferências salvas e aplica em <html>. */
export function aplicarPreferencias(a: Armazem | null = padrao(), raiz?: Raiz | null): void {
  aplicarAtributos(carregarTemaApp(a), carregarCantosQuadrados(a), raiz);
  if (raiz === undefined) aplicarEstilo(a);
}

/** Reaplica quando outra janela muda as preferências (evento `storage`). Devolve a função que para de ouvir. */
export function sincronizarEntreJanelas(): () => void {
  if (typeof window === 'undefined') return () => {};
  const f = (e: StorageEvent) => {
    if (e.key === null || e.key === CH_TEMA_APP || e.key === CH_CANTOS || e.key === CH_CORES) aplicarPreferencias();
  };
  window.addEventListener('storage', f);
  return () => window.removeEventListener('storage', f);
}
