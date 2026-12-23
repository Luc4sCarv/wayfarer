// Frases do título do menu de Fichas (a UI acrescenta ", {nome}." ou o fecho "?").
export const FRASES: string[] = [
  'Que Khalmyr guie seus dados',
  'Arton espera por novos heróis',
  'Pronto para a próxima aventura',
  'Que Valkaria abra seus caminhos',
  'Os dados de Nimb sorriem para você',
  'Que Azgher ilumine sua jornada',
  'Mais um herói para Arton',
  'Sua lenda ainda está sendo escrita',
  'Que Tanna-Toh lhe conceda sabedoria',
  'A taverna já guardou o seu lugar',
  'Tormenta à vista, prepare a lâmina',
  'Que Lena proteja seu grupo',
  'O Reinado precisa de você',
  'Afie a espada e role os dados',
  'Que Marah traga paz, ao menos até a próxima luta',
];

/** Sorteia uma frase diferente da anterior (rand injetável para teste). */
export function proximaFrase(anterior: string | null, rand: () => number = Math.random): string {
  const opcoes = FRASES.filter((f) => f !== anterior);
  const base = opcoes.length ? opcoes : FRASES;
  return base[Math.min(base.length - 1, Math.floor(rand() * base.length))];
}
