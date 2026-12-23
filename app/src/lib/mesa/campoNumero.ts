// Caixas numéricas da ficha na mesa: vazio não é zero, e o campo mostra o que ficou gravado.

/** O número digitado; null se a caixa está vazia ou não é número (`Number('')` daria 0). */
export function valorDoCampo(texto: string): number | null {
  if (!texto.trim()) return null;
  const n = Number(texto);
  return Number.isFinite(n) ? n : null;
}

/**
 * Trata o `change` de uma caixa. Vazia: volta ao valor atual, sem gravar. Preenchida: `gravar` devolve o que
 * realmente foi guardado (limitado ao máximo, ao piso...), e é isso que a caixa passa a mostrar.
 */
export function campoNumero(el: { value: string }, atual: number, gravar: (v: number) => number): void {
  const v = valorDoCampo(el.value);
  el.value = String(v === null ? atual : gravar(v));
}
