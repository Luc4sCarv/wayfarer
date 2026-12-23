/** Preço em T$ ("T$ 12" ou "T$ 0,5"). */
export function dinheiro(n: number): string {
  const v = Math.round(n * 100) / 100;
  return `T$ ${Number.isInteger(v) ? v : String(v).replace('.', ',')}`;
}
