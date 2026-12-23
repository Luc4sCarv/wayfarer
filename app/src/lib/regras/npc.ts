// Ficha rápida de NPC pela Tabela 7-2: Estatísticas de NPC (Referencia_Tormenta20.md ~67800-68200, p. 322-323).
// O livro tabela ND 1/2 a 20; fora disso não há valores (não inventar). TypeScript puro.
import type { DadosAmeaca, AtaqueAmeaca } from './ameaca';

export interface LinhaNpc {
  nd: string;
  ataque: number;
  /** ataques por rodada ("x2", "x3"...) */
  vezes: number;
  dano: string;
  defesa: number;
  pv: number;
  /** perícias focadas / todas as outras */
  pericia: number;
  outras: number;
  cd: number;
}

const L = (nd: string, ataque: number, vezes: number, dano: string, defesa: number, pv: number, pericia: number, outras: number, cd: number): LinhaNpc => ({ nd, ataque, vezes, dano, defesa, pv, pericia, outras, cd });

export const TABELA_NPC: readonly LinhaNpc[] = [
  L('1/2', 7, 1, '1d6+3', 15, 10, 4, 0, 14), L('1', 9, 1, '1d8+6', 16, 20, 6, 1, 15), L('2', 11, 1, '1d10+10', 18, 40, 8, 2, 16),
  L('3', 13, 1, '1d12+12', 21, 70, 10, 3, 17), L('4', 15, 1, '2d6+14', 24, 110, 12, 4, 18), L('5', 18, 2, '1d12+11', 28, 150, 14, 5, 20),
  L('6', 20, 2, '2d6+15', 31, 190, 16, 6, 22), L('7', 22, 2, '2d8+19', 34, 230, 18, 7, 24), L('8', 24, 2, '2d10+20', 37, 270, 20, 8, 26),
  L('9', 26, 2, '2d12+21', 40, 310, 22, 9, 28), L('10', 29, 2, '3d6+26', 43, 350, 24, 10, 30), L('11', 32, 3, '3d8+24', 46, 400, 25, 11, 32),
  L('12', 35, 3, '3d10+26', 48, 450, 26, 12, 34), L('13', 37, 3, '3d12+28', 50, 550, 27, 13, 36), L('14', 40, 3, '4d6+38', 52, 600, 28, 14, 38),
  L('15', 42, 3, '4d8+40', 54, 650, 29, 15, 40), L('16', 45, 3, '4d10+42', 56, 700, 30, 16, 42), L('17', 47, 4, '4d12+35', 59, 750, 32, 17, 44),
  L('18', 50, 4, '4d12+40', 61, 800, 33, 18, 46), L('19', 52, 4, '4d12+45', 63, 850, 34, 19, 48), L('20', 55, 4, '4d12+50', 65, 900, 35, 20, 50),
];

export type Papel = 'combatente' | 'atirador' | 'conjurador' | 'chefe';

interface Ajuste {
  nome: string;
  resumo: string;
  /** quantas linhas da tabela cada estatística sobe (+) ou desce (-): o livro manda subir umas e baixar outras */
  ataque: number;
  dano: number;
  defesa: number;
  pv: number;
  cd: number;
  focadas: string[];
  /** atributos em ordem de importância (recebem os maiores valores do pacote do patamar) */
  atributos: number[];
  ataqueNome: string;
  aDistancia: boolean;
}

// Os ajustes são do app, dentro do que o livro permite ("subir algumas estatísticas em 1 ou mais níveis, e baixar outras").
export const PAPEIS: Record<Papel, Ajuste> = {
  combatente: { nome: 'Combatente', resumo: 'Luta de perto. Os valores da tabela, sem ajuste.', ataque: 0, dano: 0, defesa: 0, pv: 0, cd: 0, focadas: ['Luta', 'Atletismo', 'Fortitude', 'Iniciativa'], atributos: [0, 2, 1, 4, 5, 3], ataqueNome: 'Arma corpo a corpo', aDistancia: false },
  atirador: { nome: 'Atirador', resumo: 'Ataca de longe. Ataque 1 linha acima, PV 1 linha abaixo.', ataque: 1, dano: 0, defesa: 0, pv: -1, cd: 0, focadas: ['Pontaria', 'Reflexos', 'Percepção', 'Iniciativa', 'Furtividade'], atributos: [1, 4, 2, 0, 3, 5], ataqueNome: 'Arma à distância', aDistancia: true },
  conjurador: { nome: 'Conjurador', resumo: 'Usa magias. CD 1 linha acima; PV 2 linhas e ataque 1 linha abaixo.', ataque: -1, dano: -1, defesa: 0, pv: -2, cd: 1, focadas: ['Misticismo', 'Vontade', 'Percepção'], atributos: [3, 4, 2, 1, 5, 0], ataqueNome: 'Toque ou cajado', aDistancia: false },
  chefe: { nome: 'Chefe', resumo: 'Aguenta a luta. PV 2 linhas e CD 1 linha acima; Defesa e dano 1 linha abaixo.', ataque: 0, dano: -1, defesa: -1, pv: 2, cd: 1, focadas: ['Intimidação', 'Fortitude', 'Vontade', 'Iniciativa'], atributos: [5, 0, 2, 4, 1, 3], ataqueNome: 'Arma principal', aDistancia: false },
};

const PACOTES = [[3, 2, 1, 1, 0, -1], [4, 3, 2, 1, 0, 0], [5, 4, 3, 2, 1, 0], [7, 5, 4, 2, 2, 1]];
export const NOME_PATAMAR = ['Iniciante', 'Veterano', 'Campeão', 'Lenda'];
export const patamarDoNd = (i: number) => (i <= 4 ? 0 : i <= 10 ? 1 : i <= 16 ? 2 : 3);

const sinal = (n: number) => (n >= 0 ? `+${n}` : String(n));

/** Dados do bloco de ameaça de um NPC de ND tabelado. null = ND fora da tabela. */
export function dadosDeNpc(nome: string, nd: string, papel: Papel): DadosAmeaca | null {
  const i = TABELA_NPC.findIndex((l) => l.nd === nd);
  if (i < 0) return null;
  const aj = PAPEIS[papel];
  const linha = (d: number) => TABELA_NPC[Math.min(TABELA_NPC.length - 1, Math.max(0, i + d))];
  const base = TABELA_NPC[i];
  const patamar = patamarDoNd(i);
  const per = (p: string) => sinal(aj.focadas.includes(p) ? base.pericia : base.outras);
  const la = linha(aj.ataque);
  const dano = linha(aj.dano).dano;
  const bonus = sinal(la.ataque);
  const nomeAtaque = base.vezes > 1 ? `${aj.ataqueNome} (${base.vezes} por rodada)` : aj.ataqueNome;
  const ataque: AtaqueAmeaca = { nome: nomeAtaque, bonus, dano, critico: '', texto: `${nomeAtaque} ${bonus} (${dano})` };
  const pacote = PACOTES[patamar];
  const valores = [0, 0, 0, 0, 0, 0];
  aj.atributos.forEach((posicao, k) => (valores[k] = pacote[posicao]));
  const qtd = patamar + 1;
  return {
    nome: nome.trim() || aj.nome,
    nd: `ND ${nd}`,
    tipoTamanho: 'Humanoide Médio',
    iniciativa: per('Iniciativa'),
    percepcao: per('Percepção'),
    sentidos: '',
    defesa: linha(aj.defesa).defesa,
    fortitude: per('Fortitude'),
    reflexos: per('Reflexos'),
    vontade: per('Vontade'),
    resistencias: '',
    pv: linha(aj.pv).pv,
    deslocamento: '9m (6q)',
    pm: 0,
    corpoACorpo: aj.aDistancia ? [] : [ataque],
    aDistancia: aj.aDistancia ? [ataque] : [],
    habilidades: [
      {
        nome: `CD ${linha(aj.cd).cd}`,
        descricao: `Teste para resistir às habilidades deste NPC. Escolha ${qtd} a ${qtd + 1} habilidade(s) (patamar ${NOME_PATAMAR[patamar]}); pode usá-las à vontade, as fortes uma vez por cena.${papel === 'conjurador' ? ' Se quiser contar pontos de mana, use de 3 a 6 PM por ND.' : ''}`,
      },
    ],
    atributos: ['For', 'Des', 'Con', 'Int', 'Sab', 'Car'].map((sigla, k) => ({ sigla, valor: valores[k] })),
    pericias: aj.focadas.filter((p) => !['Iniciativa', 'Percepção', 'Fortitude', 'Reflexos', 'Vontade'].includes(p)).map((p) => ({ nome: p, bonus: sinal(base.pericia) })).concat([{ nome: 'Outras perícias', bonus: sinal(base.outras) }]),
    equipamentos: [],
    tesouro: '',
  };
}
