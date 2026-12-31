// O editor de capítulos na tela: cada filho direto do corpo é um parágrafo (<p>), e cada parágrafo é uma linha do texto
// guardado (../texto.ts). O tipo, o segredo e as letras são atributos, então a estrutura nunca tem blocos aninhados.
import { montarImagem, ehImagem, formatoDe, imagemDe, porFormato, porImagem } from '../pagina/vestir';
import { escreverTexto, lerTexto, type Bloco, type TipoBloco, type Trecho } from '../texto';

export interface Lugar {
  /** índice do parágrafo */
  b: number;
  /** letras desde o começo dele */
  o: number;
}

export function trecho(t: Trecho): Node {
  let n: Node;
  if (t.m) {
    const s = document.createElement('span');
    s.className = 'mu-mencao';
    s.contentEditable = 'false';
    s.dataset.mencao = t.m;
    s.textContent = t.v;
    n = s;
  } else n = document.createTextNode(t.v);
  for (const [marca, tag] of [[t.i, 'i'], [t.b, 'b']] as const) {
    if (!marca) continue;
    const e = document.createElement(tag);
    e.append(n);
    n = e;
  }
  return n;
}

/** parágrafo vazio leva um <br>, senão some da tela e o cursor não entra */
export function comQuebra(p: Element) {
  if (ehImagem(p)) return;
  if (!p.textContent) p.replaceChildren(document.createElement('br'));
  else for (const br of p.querySelectorAll('br')) br.remove();
}

export function paragrafo(linha: string): HTMLParagraphElement {
  const b: Bloco = lerTexto(linha)[0] ?? { t: 'p', c: [] };
  const p = document.createElement('p');
  if (b.t !== 'p') p.dataset.t = b.t;
  if (b.s) p.dataset.mestre = '';
  if (b.l) p.dataset.letras = b.l;
  if (b.img) {
    porImagem(p, b.img);
    montarImagem(p);
    return p;
  }
  if (b.f) porFormato(p, b.f);
  p.append(...b.c.map(trecho));
  comQuebra(p);
  return p;
}

export function linhaDe(p: Element): string {
  if (ehImagem(p)) return escreverTexto([{ t: 'img', c: [], img: imagemDe(p as HTMLElement), ...((p as HTMLElement).dataset.mestre !== undefined ? { s: true as const } : {}) }]);
  const c: Trecho[] = [];
  const andar = (n: Node, b: boolean, i: boolean) => {
    if (n.nodeType === Node.TEXT_NODE) {
      const v = (n as Text).data.replace(/\u00a0/g, ' ').replace(/[\u200b\n\r]/g, '');
      if (v) c.push({ v, ...(b ? { b: true as const } : {}), ...(i ? { i: true as const } : {}) });
      return;
    }
    if (!(n instanceof HTMLElement)) return;
    if (n.dataset.mencao) return void c.push({ v: n.textContent ?? '', m: n.dataset.mencao, ...(b ? { b: true as const } : {}), ...(i ? { i: true as const } : {}) });
    const peso = n.style.fontWeight;
    const negrito = b || /^(B|STRONG)$/.test(n.tagName) || peso === 'bold' || Number(peso) >= 600;
    const italico = i || /^(I|EM)$/.test(n.tagName) || n.style.fontStyle === 'italic';
    for (const f of n.childNodes) andar(f, negrito, italico);
  };
  for (const f of p.childNodes) andar(f, false, false);
  const t = (p as HTMLElement).dataset;
  return escreverTexto([{ t: (t.t as TipoBloco | undefined) ?? 'p', c, ...(t.mestre !== undefined ? { s: true as const } : {}), ...(t.letras ? { l: t.letras } : {}), ...(t.marca ? { f: formatoDe(p as HTMLElement) } : {}) }]);
}

/** o parágrafo que contém o nó (filho direto da raiz) */
export function paragrafoDe(raiz: Element, no: Node, deslocamento = 0): HTMLElement | null {
  if (no === raiz) return (raiz.children[Math.min(deslocamento, raiz.children.length - 1)] as HTMLElement | undefined) ?? null;
  let n: Node | null = no;
  while (n && n.parentNode !== raiz) n = n.parentNode;
  return n instanceof HTMLElement ? n : null;
}

/** quantas letras há do começo do parágrafo até o ponto */
export function letrasAte(p: Element, no: Node, deslocamento: number): number {
  if (!p.contains(no)) return 0;
  const r = document.createRange();
  r.selectNodeContents(p);
  r.setEnd(no, deslocamento);
  return r.toString().length;
}

/** o ponto do DOM que fica `o` letras depois do começo (um nome citado é um bloco só: o cursor vai para depois dele) */
export function ponto(p: Element, o: number): [Node, number] {
  const anda = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
  let resta = o;
  let ultimo: Text | null = null;
  for (let t = anda.nextNode() as Text | null; t; t = anda.nextNode() as Text | null) {
    const mencao = t.parentElement?.closest('[data-mencao]');
    if (resta <= t.length) {
      if (mencao && p.contains(mencao)) {
        const pai = mencao.parentNode!;
        const i = [...pai.childNodes].indexOf(mencao as ChildNode);
        return [pai, resta === 0 ? i : i + 1];
      }
      return [t, resta];
    }
    resta -= t.length;
    ultimo = t;
  }
  return ultimo ? [ultimo, ultimo.length] : [p, 0];
}

export function porCursor(p: Element, o: number) {
  const [no, i] = ponto(p, o);
  getSelection()?.collapse(no, i);
}
