// O melhor amigo do treinador (Heróis de Arton, p. 22–23): uma ficha simples que cresce com o nível. TS puro.
// Os textos dos tipos e truques vêm da classe (data/herois-de-arton/classes/treinador.json, campo "companheiro");
// aqui ficam as contas, pelo id de cada tipo e truque.
import { avancarDado } from './armaItem';
import { ATRIBUTOS, type AtributoId } from './tipos';

export type TipoCompanheiro = 'animal' | 'construto' | 'espirito' | 'monstro' | 'morto-vivo';
export type TamanhoCompanheiro = 'pequeno' | 'medio' | 'grande';
export type DanoNatural = 'corte' | 'impacto' | 'perfuracao';

export interface Companheiro {
  nome: string;
  tipo: TipoCompanheiro | '';
  tamanho: TamanhoCompanheiro;
  /** tipo de parceiro (Tormenta20, p. 260–261) */
  parceiro: string;
  /** tipo de dano da arma natural, da segunda (monstro) e da terceira (truque) */
  arma: DanoNatural;
  arma2: DanoNatural;
  armaExtra: DanoNatural;
  pericias: string[];
  /** ids de truques; repetido = pego mais de uma vez */
  truques: string[];
  /** o que os truques pedem: manobra, sopro, magia, energia, deslocamento, condicionamento0…3 */
  opcoes: Record<string, string>;
  /** montaria: o deslocamento que ela dá, no lugar dos 12 m */
  montaria?: number;
  /** PV agora; ausente = cheio */
  pv?: number;
  notas: string;
}

export interface TruqueCompanheiro {
  id: string;
  nome: string;
  descricao: string;
  requer?: { nivel?: number; truques?: string[]; tipos?: TipoCompanheiro[]; tamanho?: TamanhoCompanheiro; armas?: number };
  /** quantas vezes pode ser pego (ausente = uma) */
  vezes?: number;
}

export interface DadosCompanheiro {
  descricao: string;
  regras: string;
  tipos: { id: TipoCompanheiro; nome: string; descricao: string }[];
  truques: TruqueCompanheiro[];
}

export const PERICIAS_DO_AMIGO: { id: string; atributo: AtributoId }[] = [
  { id: 'acrobacia', atributo: 'des' }, { id: 'atletismo', atributo: 'for' }, { id: 'fortitude', atributo: 'con' }, { id: 'furtividade', atributo: 'des' },
  { id: 'luta', atributo: 'for' }, { id: 'percepcao', atributo: 'sab' }, { id: 'pontaria', atributo: 'des' }, { id: 'reflexos', atributo: 'des' },
  { id: 'sobrevivencia', atributo: 'sab' }, { id: 'vontade', atributo: 'sab' },
];
export const PERICIAS_A_ESCOLHER = 3;
export const NOME_DANO: Record<DanoNatural, string> = { corte: 'corte', impacto: 'impacto', perfuracao: 'perfuração' };
export const NOME_TAMANHO_AMIGO: Record<string, string> = { pequeno: 'Pequeno', medio: 'Médio', grande: 'Grande', enorme: 'Enorme' };

/** O que cada parceiro dá, do iniciante ao mestre (Tormenta20, p. 260–261). */
export const PARCEIROS: { id: string; nome: string; niveis: [string, string, string] }[] = [
  { id: 'adepto', nome: 'Adepto', niveis: ['magias de 1º círculo custam –1 PM', 'magias de 1º e 2º círculos custam –1 PM', 'magias de 1º e 2º círculos custam –1 PM, cumulativo com outras reduções'] },
  { id: 'ajudante', nome: 'Ajudante', niveis: ['+2 em duas perícias', '+2 em três perícias', '+4 em três perícias'] },
  { id: 'assassino', nome: 'Assassino', niveis: ['Ataque Furtivo +1d6', 'Ataque Furtivo +1d6 e flanqueia um inimigo por rodada', 'Ataque Furtivo +2d6 e flanqueia um inimigo por rodada'] },
  { id: 'atirador', nome: 'Atirador', niveis: ['uma vez por rodada, +1d6 num dano à distância', 'uma vez por rodada, +1d10 num dano à distância', 'uma vez por rodada, +2d8 num dano à distância'] },
  { id: 'combatente', nome: 'Combatente', niveis: ['+2 em testes de ataque', '+3 em testes de ataque', '+4 em testes de ataque e um ataque extra por rodada (5 PM)'] },
  { id: 'destruidor', nome: 'Destruidor', niveis: ['1 PM: 2d6 de dano de energia em alcance curto', 'até 2 PM: 4d6 de dano de energia em alcance curto', 'até 4 PM: 6d6 de dano em área de 6 m, alcance médio'] },
  { id: 'fortao', nome: 'Fortão', niveis: ['uma vez por rodada, +1d8 num dano corpo a corpo', 'uma vez por rodada, +1d12 num dano corpo a corpo', 'uma vez por rodada, +3d6 num dano corpo a corpo'] },
  { id: 'guardiao', nome: 'Guardião', niveis: ['+2 na Defesa', '+3 na Defesa', '+4 na Defesa e +2 em testes de resistência'] },
  { id: 'magivocador', nome: 'Magivocador', niveis: ['+1 dado de dano nas magias', '+1 dado de dano e +1 na CD das magias', '+2 dados de dano e +2 na CD das magias'] },
  { id: 'medico', nome: 'Médico', niveis: ['1 PM: cura 1d8+1 numa criatura adjacente', 'até 3 PM: cura 3d8+3 ou tira uma condição', 'até 5 PM: cura 6d8+6 ou tira uma condição'] },
  { id: 'montaria', nome: 'Montaria', niveis: ['benefícios de montaria iniciante do animal', 'benefícios de montaria veterana do animal', 'benefícios de montaria mestre do animal'] },
  { id: 'perseguidor', nome: 'Perseguidor', niveis: ['+2 em Percepção e Sobrevivência', 'Sentidos Aguçados', 'Percepção às Cegas'] },
  { id: 'vigilante', nome: 'Vigilante', niveis: ['+2 em Percepção e Iniciativa', 'Esquiva Sobrenatural', 'Olhos nas Costas'] },
];

export function companheiroNovo(): Companheiro {
  return { nome: '', tipo: '', tamanho: 'medio', parceiro: '', arma: 'corte', arma2: 'corte', armaExtra: 'corte', pericias: [], truques: [], opcoes: {}, notas: '' };
}

const TIPOS: readonly string[] = ['animal', 'construto', 'espirito', 'monstro', 'morto-vivo'];
const TAMANHOS: readonly string[] = ['pequeno', 'medio', 'grande'];
const DANOS: readonly string[] = ['corte', 'impacto', 'perfuracao'];

/** Os melhores amigos de um arquivo de ficha: no máximo dois, com textos curtos e valores conhecidos. */
export function companheirosDeJson(v: unknown): Companheiro[] {
  if (!Array.isArray(v)) return [];
  const texto = (x: unknown, max: number) => (typeof x === 'string' ? x.slice(0, max) : '');
  const um = <T extends string>(x: unknown, de: readonly string[], padrao: T) => (typeof x === 'string' && de.includes(x) ? (x as T) : padrao);
  const ids = (x: unknown, max: number) => (Array.isArray(x) ? x.filter((i): i is string => typeof i === 'string' && i.length <= 40).slice(0, max) : []);
  return v.slice(0, 2).map((bruto) => {
    const o = bruto && typeof bruto === 'object' ? (bruto as Record<string, unknown>) : {};
    const opcoes = o.opcoes && typeof o.opcoes === 'object' ? Object.entries(o.opcoes as Record<string, unknown>).filter((x): x is [string, string] => typeof x[1] === 'string' && x[0].length <= 40).slice(0, 20) : [];
    const c: Companheiro = {
      nome: texto(o.nome, 60),
      tipo: um<TipoCompanheiro | ''>(o.tipo, TIPOS, ''),
      tamanho: um<TamanhoCompanheiro>(o.tamanho, TAMANHOS, 'medio'),
      parceiro: texto(o.parceiro, 20),
      arma: um<DanoNatural>(o.arma, DANOS, 'corte'),
      arma2: um<DanoNatural>(o.arma2, DANOS, 'corte'),
      armaExtra: um<DanoNatural>(o.armaExtra, DANOS, 'corte'),
      pericias: ids(o.pericias, 6),
      truques: ids(o.truques, 30),
      opcoes: Object.fromEntries(opcoes.map(([k, x]) => [k, x.slice(0, 80)])),
      notas: texto(o.notas, 1000),
    };
    if (typeof o.montaria === 'number' && Number.isFinite(o.montaria)) c.montaria = Math.max(0, Math.min(99, o.montaria));
    if (typeof o.pv === 'number' && Number.isInteger(o.pv)) c.pv = Math.max(-999, Math.min(999, o.pv));
    return c;
  });
}

export interface AtaqueDoAmigo {
  nome: string;
  bonus: number;
  dano: string;
  critico: string;
  tipo: string;
}

export interface CompanheiroCalculado {
  /** o nível que libera os truques */
  nivelTreinador: number;
  atributos: Record<AtributoId, number>;
  tamanho: string;
  pvMax: number;
  pv: number;
  defesa: number;
  deslocamentos: string[];
  ataques: AtaqueDoAmigo[];
  pericias: { id: string; total: number; treinada: boolean }[];
  rd: string[];
  sentidos: string[];
  imunidades: string[];
  truquesMax: number;
  patamar: 0 | 1 | 2;
  parceiro: string;
  notas: string[];
  avisos: string[];
}

export interface ContextoCompanheiro {
  /** nível de treinador */
  nivelTreinador: number;
  /** nível do personagem (Treinador Eclético usa este nos PV, perícias e Defesa) */
  nivel: number;
  ecletico: boolean;
  /** Carisma do treinador */
  car: number;
  /** este amigo recebe o Treino Intensivo */
  intensivo: boolean;
  /** ids dos mascotes (valem para você e para os melhores amigos) */
  mascotes: readonly string[];
}

const sinal = (n: number) => (n >= 0 ? `+${n}` : String(n));
const treino = (nivel: number) => (nivel >= 15 ? 6 : nivel >= 7 ? 4 : 2);
/** patamar de 0 (iniciante) a 3 (lenda) */
const patamarDe = (nivel: number) => (nivel >= 17 ? 3 : nivel >= 11 ? 2 : nivel >= 5 ? 1 : 0);

/** quantos truques o nível dá a um melhor amigo (2 no 1º e mais um a cada três; Treino Intensivo, +1 e +1 no 11º) */
export const truquesDoNivel = (nivelTreinador: number, intensivo: boolean) =>
  2 + Math.floor((Math.max(1, nivelTreinador) - 1) / 3) + (intensivo ? (nivelTreinador >= 11 ? 2 : 1) : 0);

/** o que falta para pegar o truque (vazio = pode) */
export function faltaTruque(t: TruqueCompanheiro, c: Companheiro, nivelTreinador: number): string[] {
  const r = t.requer;
  if (!r) return [];
  const falta: string[] = [];
  if (r.nivel && nivelTreinador < r.nivel) falta.push(`${r.nivel}º nível de treinador`);
  for (const id of r.truques ?? []) if (!c.truques.includes(id)) falta.push(`truque ${id.replace(/-/g, ' ')}`);
  if (r.tipos && !r.tipos.includes(c.tipo as TipoCompanheiro)) falta.push(r.tipos.join(' ou '));
  if (r.tamanho && c.tamanho !== r.tamanho) falta.push(`melhor amigo ${NOME_TAMANHO_AMIGO[r.tamanho]}`);
  if (r.armas && armasNaturais(c).length < r.armas) falta.push('duas armas naturais');
  return falta;
}

function armasNaturais(c: Companheiro): { nome: string; tipo: DanoNatural }[] {
  return [
    ...(c.truques.includes('anatomia-humanoide') ? [] : [{ nome: 'Arma natural', tipo: c.arma }]),
    ...(c.tipo === 'monstro' ? [{ nome: 'Segunda arma natural', tipo: c.arma2 }] : []),
    ...(c.truques.includes('arma-natural-adicional') ? [{ nome: 'Arma natural adicional', tipo: c.armaExtra }] : []),
  ];
}

export function calcularCompanheiro(c: Companheiro, x: ContextoCompanheiro, dados: DadosCompanheiro): CompanheiroCalculado {
  const tem = (id: string) => c.truques.includes(id);
  const vezes = (id: string) => c.truques.filter((t) => t === id).length;
  const n = Math.max(1, x.ecletico ? x.nivel : x.nivelTreinador);
  const patamarTreinador = patamarDe(x.nivelTreinador);
  const notas: string[] = [];
  const avisos: string[] = [];

  // ---------- atributos ----------
  const atributos: Record<AtributoId, number> = { for: 1, des: 1, con: 1, int: -4, sab: 1, car: 0 };
  const somar = (lista: AtributoId[], v = 1) => lista.forEach((a) => (atributos[a] += v));
  if (c.tipo === 'animal') somar(['for', 'des', 'sab']);
  if (c.tipo === 'construto' || c.tipo === 'morto-vivo') somar(['con'], 2);
  if (c.tipo === 'espirito') somar(['sab', 'car']);
  if (c.tipo === 'monstro') somar(['for', 'des']);
  if (tem('anatomia-humanoide')) somar(['int'], 2);
  if (tem('amigao')) somar(['for']);
  for (let i = 0; i < vezes('condicionamento-especial'); i++) {
    const [maior, menor] = (c.opcoes[`condicionamento${i}`] ?? '').split(',') as AtributoId[];
    const vale = (a: AtributoId) => ATRIBUTOS.includes(a) && a !== 'int';
    if (vale(maior) && vale(menor) && maior !== menor) {
      atributos[maior] += 2;
      atributos[menor] += 1;
    } else avisos.push('Condicionamento Especial: escolha os dois atributos.');
  }

  const tamanho = tem('amigao') ? 'enorme' : c.tamanho;

  // ---------- PV e Defesa ----------
  const pvMax = Math.max(1, 16 + atributos.con + (n - 1) * Math.max(1, 4 + atributos.con) + (x.intensivo ? 4 * n : 0));
  const gekko = x.mascotes.includes('gekko-malhado') ? 2 : 0;
  const defesa = 10 + atributos.des + x.car + (tem('treinamento-defensivo') ? n : Math.floor(n / 2)) + (tem('veloz') ? 2 : 0) + gekko;

  // ---------- perícias ----------
  const treinadas = new Set([...c.pericias.slice(0, PERICIAS_A_ESCOLHER), ...(c.tipo === 'animal' ? ['percepcao', 'sobrevivencia'] : []), ...(tem('veloz') ? ['atletismo'] : [])]);
  // Veloz: treinado em Atletismo; se já era, +2
  const velozExtra = tem('veloz') && (c.pericias.includes('atletismo')) ? 2 : 0;
  const porTamanho: Record<string, number> = { pequeno: 2, medio: 0, grande: -2, enorme: -5 };
  const pericias = PERICIAS_DO_AMIGO.map(({ id, atributo }) => ({
    id,
    treinada: treinadas.has(id),
    total: Math.floor(n / 2) + atributos[atributo] + (treinadas.has(id) ? treino(n) : 0) + (id === 'furtividade' ? porTamanho[tamanho] : 0) + (id === 'atletismo' ? velozExtra : 0) + (id === 'reflexos' ? gekko : 0),
  }));
  const manobra = -porTamanho[tamanho];
  if (manobra) notas.push(`${sinal(manobra)} em testes de manobra (tamanho ${NOME_TAMANHO_AMIGO[tamanho]})`);
  if (c.tipo === 'animal' && c.pericias.some((p) => p === 'percepcao' || p === 'sobrevivencia')) avisos.push('Animal já é treinado em Percepção e Sobrevivência: a escolha pode ir para outra perícia.');
  if (c.pericias.length < PERICIAS_A_ESCOLHER) avisos.push(`Escolha ${PERICIAS_A_ESCOLHER} perícias treinadas (marcadas: ${c.pericias.length}).`);

  // ---------- ataques ----------
  const marcial = tem('treinamento-marcial') ? 2 + patamarTreinador : 0;
  const feroz = tem('amigo-feroz');
  const ataqueBonus = Math.floor(n / 2) + atributos.for + (treinadas.has('luta') ? treino(n) : 0) + (feroz ? 2 : 0) + marcial + (x.mascotes.includes('minivaca') ? 1 : 0);
  const dado = avancarDado('1d8', (feroz ? 1 : 0) + (tem('amigao') ? 1 : 0));
  const extraDano = atributos.for + marcial;
  const margem = 20 - (c.tipo === 'animal' ? 1 : 0) - (feroz ? 2 : 0);
  const ataques = armasNaturais(c).map((a) => ({
    nome: a.nome, bonus: ataqueBonus, dano: extraDano ? `${dado}${sinal(extraDano)}` : dado,
    critico: margem < 20 ? `${margem}/x2` : 'x2', tipo: NOME_DANO[a.tipo],
  }));
  if (tem('anatomia-humanoide')) notas.push('forma humanoide: armas simples e armaduras leves, dois itens empunhados, carga 10');
  if (c.tipo === 'monstro' || tem('arma-natural-adicional')) notas.push('1 PM: um ataque extra com a arma natural a mais, ao agredir com outra');
  if (x.mascotes.includes('aguia-real')) notas.push('mascote Águia Real: +1d6 num dano com arma, uma vez por rodada');
  if (x.mascotes.includes('bicho-preguica')) notas.push('mascote Bicho Preguiça: garra 1d6 (se ele o carregar)');

  // ---------- deslocamento ----------
  const veloz = tem('veloz') ? 3 : 0;
  const base = (c.parceiro === 'montaria' && c.montaria ? c.montaria : 12) + veloz;
  const m = (v: number) => `${String(v).replace('.', ',')} m`;
  const deslocamentos = [m(base)];
  if (tem('asas')) deslocamentos.push(`pairar ${m(12 + veloz)} (voar: 1 PM por rodada)`);
  if (tem('alado')) deslocamentos.push(`voo ${m(15 + veloz)}`);
  if (vezes('deslocamento-especial') >= 2) deslocamentos.push(`escalada ${m(base)}`, `natação ${m(base)}`);
  else if (tem('deslocamento-especial')) {
    const qual = c.opcoes.deslocamento;
    if (qual === 'escalada' || qual === 'natacao') deslocamentos.push(`${qual === 'natacao' ? 'natação' : qual} ${m(base)}`);
    else avisos.push('Deslocamento Especial: escolha escalada ou natação.');
  }
  if (c.tipo === 'espirito') {
    deslocamentos.push(`forma incorpórea: voo ${m(9 + veloz)}`);
    const energia = c.opcoes.energia;
    notas.push(`forma incorpórea (ação de movimento): +2 em perícias de ${energia === 'negativa' ? 'Carisma' : 'Sabedoria'} para você`);
  }

  // ---------- defesas e sentidos ----------
  const rd: string[] = [];
  if (tem('reducao-de-dano')) rd.push('5 (Redução de Dano)');
  if (x.intensivo) rd.push(`${x.nivelTreinador >= 17 ? 15 : x.nivelTreinador >= 11 ? 10 : 5} (Treino Intensivo)`);
  if (x.mascotes.includes('ossinhos')) rd.push('2 de corte, frio e perfuração (Ossinhos)');
  const sentidos = c.tipo === 'animal' ? ['faro', 'visão na penumbra'] : c.tipo === 'construto' || c.tipo === 'monstro' || c.tipo === 'morto-vivo' ? ['visão no escuro'] : [];
  const imunidades = c.tipo === 'construto' ? ['cansaço', 'efeitos metabólicos', 'veneno'] : c.tipo === 'morto-vivo' ? ['cansaço', 'efeitos metabólicos', 'trevas', 'veneno'] : [];

  // ---------- truques ----------
  if (tem('sopro')) {
    const tipo = c.opcoes.sopro;
    notas.push(`Sopro${tipo ? ` de ${tipo}` : ''}: cone de 6 m, 2d8 por PM (até ${Math.max(0, x.car)} PM), Reflexos CD ${10 + Math.floor(x.nivel / 2) + x.car} reduz à metade`);
    if (!tipo) avisos.push('Sopro: escolha o tipo.');
  }
  if (tem('manobra-ensaiada')) {
    if (c.opcoes.manobra) notas.push(`Manobra Ensaiada (${c.opcoes.manobra}): +2 no teste; 1 PM para fazê-la depois de acertar`);
    else avisos.push('Manobra Ensaiada: diga a manobra.');
  }
  if (tem('magia-inata')) {
    if (c.opcoes.magia) notas.push(`Magia Inata: ${c.opcoes.magia} (Carisma do treinador)`);
    else avisos.push('Magia Inata: escolha a magia.');
  }
  if (tem('taticas-de-matilha')) notas.push('flanqueando: +4 no ataque (em vez de +2) e +2 no dano, para os dois');

  for (const id of new Set(c.truques)) {
    const t = dados.truques.find((i) => i.id === id);
    if (!t) continue;
    const falta = faltaTruque(t, c, x.nivelTreinador);
    if (falta.length) avisos.push(`${t.nome}: falta ${falta.join(', ')}.`);
    if (vezes(id) > (t.vezes ?? 1)) avisos.push(`${t.nome}: pego ${vezes(id)} vezes (máximo ${t.vezes ?? 1}).`);
  }
  // Condicionamento Especial: uma vez por patamar
  if (vezes('condicionamento-especial') > patamarTreinador + 1) avisos.push('Condicionamento Especial: só uma vez por patamar.');
  if (!c.tipo) avisos.push('Escolha o tipo do melhor amigo.');
  if (!c.parceiro) avisos.push('Escolha o tipo de parceiro.');

  const patamar = (tem('amigo-mestre') ? 2 : tem('amigo-veterano') ? 1 : 0) as 0 | 1 | 2;
  const parceiro = PARCEIROS.find((p) => p.id === c.parceiro);
  return {
    nivelTreinador: x.nivelTreinador, atributos, tamanho, pvMax, pv: Math.min(pvMax, c.pv ?? pvMax), defesa, deslocamentos, ataques, pericias, rd, sentidos, imunidades,
    truquesMax: truquesDoNivel(x.nivelTreinador, x.intensivo), patamar,
    parceiro: parceiro ? `${parceiro.nome} ${['iniciante', 'veterano', 'mestre'][patamar]}: ${parceiro.niveis[patamar]}` : '',
    notas, avisos,
  };
}
