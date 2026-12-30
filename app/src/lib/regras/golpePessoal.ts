// Golpe Pessoal do guerreiro (Livro Básico, linhas 22857-22945 e a lista de efeitos). TypeScript puro.
export interface EfeitoDoGolpe {
  id: string;
  nome: string;
  pm: number;
  /** quantas vezes pode ser escolhido */
  vezes: number;
  /** o que aparece no cartão do ataque (o que não muda número na conta) */
  nota?: string;
}

export const EFEITOS_DO_GOLPE: readonly EfeitoDoGolpe[] = [
  { id: 'amplo', nome: 'Amplo (+3 PM)', pm: 3, vezes: 1, nota: 'atinge todas as criaturas em alcance curto (um teste só)' },
  { id: 'atordoante', nome: 'Atordoante (+2 PM)', pm: 2, vezes: 1, nota: 'quem sofrer dano fica atordoado 1 rodada (Fortitude CD For; 1 vez por cena)' },
  { id: 'brutal', nome: 'Brutal (+1 PM): um dado da arma a mais', pm: 1, vezes: 1 },
  { id: 'conjurador', nome: 'Conjurador (custo da magia + 1 PM)', pm: 1, vezes: 1, nota: 'se acertar, lança a magia escolhida (some o custo dela)' },
  { id: 'destruidor', nome: 'Destruidor (+2 PM): +1 no multiplicador', pm: 2, vezes: 1 },
  { id: 'distante', nome: 'Distante (+1 PM)', pm: 1, vezes: 1, nota: 'alcance um passo maior' },
  { id: 'elemental', nome: 'Elemental (+2 PM): +2d6', pm: 2, vezes: 6 },
  { id: 'impactante', nome: 'Impactante (+1 PM)', pm: 1, vezes: 1, nota: 'empurra 1,5 m a cada 10 de dano' },
  { id: 'letal', nome: 'Letal (+2 PM): margem +2 (duas vezes: +5)', pm: 2, vezes: 2 },
  { id: 'penetrante', nome: 'Penetrante (+1 PM)', pm: 1, vezes: 1, nota: 'ignora 10 de redução de dano' },
  { id: 'preciso', nome: 'Preciso (+1 PM)', pm: 1, vezes: 1, nota: 'role o ataque com vantagem (dois dados, o melhor)' },
  { id: 'qualquer-arma', nome: 'Qualquer Arma (+1 PM)', pm: 1, vezes: 1 },
  { id: 'ricocheteante', nome: 'Ricocheteante (+1 PM)', pm: 1, vezes: 1, nota: 'arma de arremesso volta para você' },
  { id: 'teleguiado', nome: 'Teleguiado (+1 PM)', pm: 1, vezes: 1, nota: 'ignora camuflagem e cobertura leves' },
  { id: 'lento', nome: 'Lento (–2 PM)', pm: -2, vezes: 1, nota: 'exige ação completa' },
  { id: 'perto-da-morte', nome: 'Perto da Morte (–2 PM)', pm: -2, vezes: 1, nota: 'só com um quarto dos PV ou menos' },
  { id: 'sacrificio', nome: 'Sacrifício (–2 PM)', pm: -2, vezes: 1, nota: 'você perde 10 PV (desconte)' },
];

export const VAGAS_DO_GOLPE = 6;

/** Os efeitos escolhidos (cada um até o seu limite), o custo (mínimo 1 PM) e o que cada um muda. */
export function contaDoGolpe(escolhidos: readonly string[]) {
  const vezes = new Map<string, number>();
  for (const id of escolhidos.slice(0, VAGAS_DO_GOLPE)) {
    const e = EFEITOS_DO_GOLPE.find((x) => x.id === id);
    if (e) vezes.set(id, Math.min(e.vezes, (vezes.get(id) ?? 0) + 1));
  }
  const lista = [...vezes].map(([id, n]) => ({ e: EFEITOS_DO_GOLPE.find((x) => x.id === id)!, n }));
  const n = (id: string) => vezes.get(id) ?? 0;
  return {
    lista,
    pm: lista.length ? Math.max(1, lista.reduce((s, x) => s + x.e.pm * x.n, 0)) : 0,
    dadosDaArma: n('brutal'),
    mult: n('destruidor'),
    margem: n('letal') === 2 ? 5 : 2 * n('letal'),
    extra: n('elemental') ? `${2 * n('elemental')}d6` : '',
    qualquerArma: n('qualquer-arma') > 0,
    notas: lista.map((x) => x.e.nota).filter(Boolean) as string[],
  };
}
