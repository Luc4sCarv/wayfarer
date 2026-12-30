// Ajustes que mãos e melhorias fazem na arma. TypeScript puro.

/** Um passo a mais de dano (Livro Básico, Tabela 3-2, ~linhas 35512-35580). */
const PASSOS: Record<string, string> = {
  '1d2': '1d3', '1d3': '1d4', '1d4': '1d6', '1d6': '1d8', '1d8': '1d10', '2d4': '1d10', '1d10': '1d12', '1d12': '3d6', '2d6': '3d6', '3d4': '3d6', '3d6': '4d6', '2d8': '3d8', '2d10': '3d10',
};

export function avancarDado(dado: string, passos: number): string {
  let d = dado;
  for (let i = 0; i < passos; i++) d = PASSOS[d] ?? d;
  return d;
}

/** "1d10/1d12" (adaptável) conforme as mãos; "1d6/1d6" (arma dupla) rola a primeira ponta. */
export function dadoDaEmpunhadura(dano: string, adaptavel: boolean, maos: number): string {
  const partes = dano.split('/');
  return adaptavel && maos === 2 ? (partes[1] ?? partes[0]) : partes[0];
}

const CATEGORIAS = ['curto', 'médio', 'longo'];
/** "curto" + 1 = "médio" (mira telescópica). */
export function categoriaAlcance(alcance: string, sobe: number): string {
  const i = CATEGORIAS.indexOf(alcance === 'medio' ? 'médio' : alcance);
  return i < 0 || !sobe ? alcance : CATEGORIAS[Math.min(CATEGORIAS.length - 1, i + sobe)];
}
