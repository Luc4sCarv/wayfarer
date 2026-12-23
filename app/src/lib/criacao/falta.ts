// "O que falta nesta tela" leva até lá: acha o título (h3) que mais combina com a frase e põe o foco no primeiro controle depois dele.
import { semAcento } from '../regras/formato';

const palavras = (t: string) => semAcento(t).toLowerCase().split(/[^a-z]+/).filter((p) => p.length >= 4).map((p) => p.slice(0, 5));

export function irParaFalta(area: HTMLElement | undefined, texto: string): void {
  if (!area) return;
  const alvo = new Set(palavras(texto));
  let melhor: HTMLElement | null = null;
  let pontos = 0;
  for (const h of area.querySelectorAll<HTMLElement>('h3')) {
    const n = palavras(h.textContent ?? '').filter((p) => alvo.has(p)).length;
    if (n > pontos) [melhor, pontos] = [h, n];
  }
  const de = melhor ?? area;
  de.scrollIntoView({ block: 'start', behavior: 'auto' });
  const controles = [...area.querySelectorAll<HTMLElement>('input:not([disabled]), select:not([disabled]), button:not([disabled])')];
  const proximo = melhor ? controles.find((c) => melhor!.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING) : controles[0];
  proximo?.focus({ preventScroll: true });
}
