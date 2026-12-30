// Painel que se move: `use:movel={{ id, alca }}` num painel de posição absoluta. Arrasta pela alça, lembra o lugar (por
// painel, neste computador), nunca sai da área em que mora (nem quando ela encolhe); dois cliques na alça devolvem o lugar
// de sempre. Sem lugar guardado, o painel fica onde o CSS dele manda.
import type { ActionReturn } from 'svelte/action';

export interface Lugar { x: number; y: number }
export interface OpcoesMover {
  /** nome para lembrar o lugar; sem ele, vale só enquanto o painel está aberto */
  id?: string;
  /** seletor da alça dentro do painel (sem ele, o painel inteiro, fora os controles) */
  alca?: string;
  /** para o painel que o Svelte posiciona por `style`: recebe o lugar (null = o de sempre) */
  mudou?: (l: Lugar | null) => void;
}

/** o ponto mais perto do pedido em que o painel cabe inteiro na área */
export function caber(l: Lugar, larg: number, alt: number, areaL: number, areaA: number): Lugar {
  return { x: Math.round(Math.max(0, Math.min(areaL - larg, l.x))), y: Math.round(Math.max(0, Math.min(areaA - alt, l.y))) };
}
const chave = (id: string) => `wayfarer-lugar-${id}-v1`;
export function lerLugar(texto: string | null): Lugar | null {
  try {
    const v = JSON.parse(texto ?? '');
    return Number.isFinite(v?.x) && Number.isFinite(v?.y) ? { x: v.x, y: v.y } : null;
  } catch {
    return null;
  }
}
const guardar = (id: string, l: Lugar | null) => {
  try {
    if (l) localStorage.setItem(chave(id), JSON.stringify(l));
    else localStorage.removeItem(chave(id));
  } catch { /* sem lugar para guardar: só não lembra */ }
};

const CONTROLES = 'button, input, select, textarea, label, a, summary, output, [role="button"], [contenteditable]';
const POSTOS = ['left', 'top', 'right', 'bottom', 'transform', 'margin'] as const;

export function movel(no: HTMLElement, opcoes: OpcoesMover = {}): ActionReturn<OpcoesMover> {
  const { id, alca } = opcoes;
  const pega = (alca ? no.querySelector<HTMLElement>(alca) : no) ?? no;
  const area = no.offsetParent as HTMLElement | null;
  let querido: Lugar | null = null;
  try {
    querido = id ? lerLugar(localStorage.getItem(chave(id))) : null;
  } catch { /* sem lugar guardado */ }

  function por() {
    if (!querido || !area) return;
    const l = caber(querido, no.offsetWidth, no.offsetHeight, area.clientWidth, area.clientHeight);
    Object.assign(no.style, { left: `${l.x}px`, top: `${l.y}px`, right: 'auto', bottom: 'auto', transform: 'none', margin: '0' });
    opcoes.mudou?.(l);
  }
  function desceu(e: PointerEvent) {
    if (e.button !== 0 || !area || (e.target as Element).closest(CONTROLES)) return;
    const r = no.getBoundingClientRect();
    const a = area.getBoundingClientRect();
    const [dx, dy] = [e.clientX - r.left + a.left + area.clientLeft, e.clientY - r.top + a.top + area.clientTop];
    const [x0, y0] = [e.clientX, e.clientY];
    let andou = false;
    pega.setPointerCapture(e.pointerId);
    const mexeu = (ev: PointerEvent) => {
      if (!andou && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 3) return;
      andou = true;
      querido = caber({ x: ev.clientX - dx, y: ev.clientY - dy }, no.offsetWidth, no.offsetHeight, area.clientWidth, area.clientHeight);
      por();
    };
    const soltou = () => {
      pega.removeEventListener('pointermove', mexeu);
      pega.removeEventListener('pointerup', soltou);
      pega.removeEventListener('pointercancel', soltou);
      if (andou && id) guardar(id, querido);
    };
    pega.addEventListener('pointermove', mexeu);
    pega.addEventListener('pointerup', soltou);
    pega.addEventListener('pointercancel', soltou);
  }
  function voltar(e: MouseEvent) {
    if ((e.target as Element).closest(CONTROLES) || !querido) return;
    querido = null;
    if (id) guardar(id, null);
    for (const p of POSTOS) no.style[p] = '';
    opcoes.mudou?.(null);
  }

  pega.style.cursor = 'move';
  pega.style.touchAction = 'none';
  pega.style.userSelect = 'none';
  if (!pega.title) pega.title = 'Arraste para mover; dois cliques devolvem o lugar';
  pega.addEventListener('pointerdown', desceu);
  pega.addEventListener('dblclick', voltar);
  const olho = new ResizeObserver(por);
  olho.observe(no);
  if (area) olho.observe(area);
  por();
  return {
    update(novas) {
      opcoes = novas;
    },
    destroy() {
      olho.disconnect();
      pega.removeEventListener('pointerdown', desceu);
      pega.removeEventListener('dblclick', voltar);
    },
  };
}
