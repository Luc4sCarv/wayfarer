// Trocar de aba com movimento, no app inteiro: a marca da aba corre da antiga para a nova e o conteúdo entra pelo lado dela.
// Um observador só, que olha `aria-selected` (abas) e `aria-current` (menus): nenhuma tela precisa saber disto. Quem não tem o
// conteúdo logo depois das abas diz onde ele está com `data-corpo="seletor"`; `data-corpo=""`, ou um menu sem ele = só a marca anda.
import { dur } from './anim';

const SUAVE = 'cubic-bezier(.3,.1,.2,1)';
const vale = (v: string | null) => v !== null && v !== 'false';

function correrMarca(de: HTMLElement, para: HTMLElement) {
  const [a, b] = [de.getBoundingClientRect(), para.getBoundingClientRect()];
  // a que está escondida em "Mais" não tem de onde sair
  if (!a.width || !b.width) return;
  // a cor da aba nova pode estar entrando aos poucos: vale a cor em que ela vai parar
  const antes = para.style.transition;
  para.style.transition = 'none';
  const { backgroundColor: cor, borderRadius: canto } = getComputedStyle(para);
  para.style.transition = antes;
  if (cor === 'rgba(0, 0, 0, 0)') return;
  const m = document.createElement('span');
  m.setAttribute('aria-hidden', 'true');
  m.style.cssText = `position:fixed;z-index:99990;pointer-events:none;margin:0;left:${b.x}px;top:${b.y}px;width:${b.width}px;height:${b.height}px;border-radius:${canto};background:${cor};transform-origin:0 0;opacity:.45`;
  // no corpo da página: dentro do grupo ele mudaria quem é o primeiro e o último botão
  document.body.append(m);
  const anda = m.animate([{ transform: `translate(${a.x - b.x}px, ${a.y - b.y}px) scale(${a.width / b.width}, ${a.height / b.height})` }, { transform: 'none' }], { duration: dur(190), easing: SUAVE });
  anda.onfinish = anda.oncancel = () => m.remove();
}

/** dentro de uma caixa que rola, empurrar para a direita faria a barra de rolagem piscar */
function rolaDeLado(el: Element): boolean {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowX;
    if (o !== 'visible') return o === 'auto' || o === 'scroll';
  }
  return true;
}
function entrarConteudo(grupo: HTMLElement, sentido: number) {
  const onde = grupo.dataset.corpo;
  if (onde === '' || (!onde && grupo.getAttribute('role') !== 'tablist')) return;
  const alvos: Element[] = [];
  if (onde) alvos.push(...document.querySelectorAll(onde));
  else for (let e = grupo.nextElementSibling; e && alvos.length < 8; e = e.nextElementSibling) alvos.push(e);
  if (!alvos.length) return;
  const translate = rolaDeLado(alvos[0]) ? '0 -5px' : `${sentido * 14}px 0`;
  for (const el of alvos) el.animate([{ opacity: 0, translate }, { opacity: 1, translate: '0 0' }], { duration: dur(190), easing: SUAVE });
}

export function iniciarAbas(raiz: HTMLElement = document.body) {
  new MutationObserver((lista) => {
    if (!dur(1)) return;
    const grupos = new Map<HTMLElement, { de?: HTMLElement; para?: HTMLElement }>();
    for (const r of lista) {
      const el = r.target as HTMLElement;
      const [antes, agora] = [vale(r.oldValue), vale(el.getAttribute(r.attributeName!))];
      if (antes === agora) continue;
      const g = el.closest<HTMLElement>('[role=tablist], [role=toolbar], nav, [data-abas]');
      if (!g) continue;
      const x = grupos.get(g) ?? {};
      if (agora) x.para = el;
      else x.de = el;
      grupos.set(g, x);
    }
    // logo antes de pintar: as cores da aba nova e o conteúdo dela já estão no lugar
    if (grupos.size) requestAnimationFrame(() => {
      for (const [g, { de, para }] of grupos) {
        if (!de?.isConnected || !para?.isConnected) continue;
        correrMarca(de, para);
        entrarConteudo(g, de.compareDocumentPosition(para) & Node.DOCUMENT_POSITION_FOLLOWING ? 1 : -1);
      }
    });
  }).observe(raiz, { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['aria-selected', 'aria-current'] });
}
