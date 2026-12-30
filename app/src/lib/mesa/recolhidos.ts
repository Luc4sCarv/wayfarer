// Partes do painel que a pessoa recolhe (a mesa aberta, no mestre e no jogador): lembradas neste computador.
const CHAVE = 'wayfarer-mesa-recolhidos-v1';
function ler(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(CHAVE) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
export const estaRecolhido = (id: string) => ler().includes(id);
export function guardarRecolhido(id: string, sim: boolean): void {
  try {
    localStorage.setItem(CHAVE, JSON.stringify([...ler().filter((x) => x !== id), ...(sim ? [id] : [])]));
  } catch {
    /* sem armazenamento: vale até fechar */
  }
}
