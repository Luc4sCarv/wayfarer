/** Duração de animação em ms; 0 se o usuário prefere menos movimento (sistema ou Configurações → Animações desligadas). */
export function dur(ms: number): number {
  try {
    if (typeof document !== 'undefined' && document.documentElement.getAttribute('data-animacoes') === 'off') return 0;
    return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms;
  } catch {
    return ms;
  }
}
