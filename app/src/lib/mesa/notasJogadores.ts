// Anotações que um jogador faz sobre o personagem de outro. Ficam só neste computador: nunca vão para a rede.
const CHAVE = 'wayfarer-notas-jogadores-v1';
export const MAX_NOTA = 5000;

function todas(): Record<string, string> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(CHAVE) ?? '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export const chaveNota = (campanhaId: string, jogadorId: string) => `${campanhaId}:${jogadorId}`;

export function lerNota(chave: string): string {
  const v = todas()[chave];
  return typeof v === 'string' ? v : '';
}

/** falso se o armazenamento recusou (cheio ou bloqueado) */
export function gravarNota(chave: string, texto: string): boolean {
  const t = todas();
  if (texto.trim()) t[chave] = texto.slice(0, MAX_NOTA);
  else delete t[chave];
  try {
    localStorage.setItem(CHAVE, JSON.stringify(t));
    return true;
  } catch {
    return false;
  }
}
