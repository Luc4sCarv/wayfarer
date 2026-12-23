// Tema e cantos do app, lidos de atributos em <html> (a tela de Configurações os define):
//   data-tema-app="claro" | "escuro"   (ausente = escuro)
//   data-cantos="quadrados"            (ausente = cantos arredondados; o CSS da ficha zera os raios)
// A ficha só lê; observarApp avisa quando algum deles muda.
export type TemaApp = 'claro' | 'escuro';

const raiz = (): HTMLElement | null => (typeof document === 'undefined' ? null : document.documentElement);

export function temaDoApp(): TemaApp {
  return raiz()?.getAttribute('data-tema-app') === 'claro' ? 'claro' : 'escuro';
}
export function cantosQuadrados(): boolean {
  return raiz()?.getAttribute('data-cantos') === 'quadrados';
}
/** Chama `aoMudar` quando um dos atributos muda. Devolve a função que para de observar. */
export function observarApp(aoMudar: () => void): () => void {
  const el = raiz();
  if (!el || typeof MutationObserver === 'undefined') return () => {};
  const mo = new MutationObserver(aoMudar);
  mo.observe(el, { attributes: true, attributeFilter: ['data-tema-app', 'data-cantos'] });
  return () => mo.disconnect();
}
