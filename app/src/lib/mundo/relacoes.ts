// Relações entre entradas: gravadas uma vez, na entrada de origem; a outra ponta vê o inverso. As de família
// (`familia`) são as que a árvore genealógica vai usar.
import { CORES_ETIQUETA, agoraIso, novoId, type Entrada, type Relacao, type RelacaoSalva, type TracoDeRelacao } from './modelo';

export interface TipoRelacao {
  id: string;
  /** "X <de> Y" */
  de: string;
  /** "Y <inverso> X" (igual a `de` = vale para os dois lados) */
  inverso: string;
  familia?: true;
}

const f = (id: string, de: string, inverso = de): TipoRelacao => ({ id, de, inverso, familia: true });
const r = (id: string, de: string, inverso = de): TipoRelacao => ({ id, de, inverso });

export const RELACOES: readonly TipoRelacao[] = [
  // família
  f('pai', 'pai ou mãe de', 'filho ou filha de'),
  f('irmao', 'irmão ou irmã de'),
  f('meio-irmao', 'meio-irmão ou meia-irmã de'),
  f('casado', 'casado ou casada com'),
  f('ex-casado', 'já foi casado ou casada com'),
  f('noivo', 'noivo ou noiva de'),
  f('avo', 'avô ou avó de', 'neto ou neta de'),
  f('tio', 'tio ou tia de', 'sobrinho ou sobrinha de'),
  f('primo', 'primo ou prima de'),
  f('criacao', 'pai ou mãe de criação de', 'filho ou filha de criação de'),
  f('gemeo', 'irmão gêmeo ou irmã gêmea de'),
  f('padrasto', 'padrasto ou madrasta de', 'enteado ou enteada de'),
  f('bisavo', 'bisavô ou bisavó de', 'bisneto ou bisneta de'),
  f('ancestral', 'antepassado de', 'descendente de'),
  f('sogro', 'sogro ou sogra de', 'genro ou nora de'),
  f('cunhado', 'cunhado ou cunhada de'),
  f('padrinho', 'padrinho ou madrinha de', 'afilhado ou afilhada de'),
  f('tutor', 'tutor ou tutora de', 'tutelado ou tutelada de'),
  // pessoas
  r('amigo', 'amigo ou amiga de'),
  r('aliado', 'aliado de'),
  r('inimigo', 'inimigo de'),
  r('rival', 'rival de'),
  r('ama', 'apaixonado ou apaixonada por', 'amado ou amada por'),
  r('mestre', 'mestre de', 'aprendiz de'),
  r('serve', 'serve a', 'é servido por'),
  r('protege', 'protege', 'protegido por'),
  r('lidera', 'lidera', 'liderado por'),
  r('membro', 'membro de', 'tem como membro'),
  r('deve', 'deve um favor a', 'tem um favor a cobrar de'),
  r('traiu', 'traiu', 'traído por'),
  r('matou', 'matou', 'morto por'),
  r('venera', 'venera', 'venerado por'),
  r('procura', 'procura', 'procurado por'),
  // lugares, coisas e acontecimentos
  r('mora', 'mora em', 'moradia de'),
  r('nasceu', 'nasceu em', 'terra natal de'),
  r('fica', 'fica em', 'abriga'),
  r('vizinho', 'faz fronteira com'),
  r('governa', 'governa', 'governado por'),
  r('possui', 'possui', 'pertence a'),
  r('criou', 'criou', 'criado por'),
  r('participou', 'participou de', 'teve a participação de'),
  r('aconteceu', 'aconteceu em', 'foi palco de'),
];
export const PROPRIA = 'propria';
const porId = new Map(RELACOES.map((t) => [t.id, t]));
export const tipoRelacao = (id: string) => porId.get(id);
export const ehDeFamilia = (tipo: string) => !!porId.get(tipo)?.familia;

/** Os dois nomes de uma relação gravada: o de quem a tem e o da outra ponta. */
export function rotulos(x: Pick<Relacao, 'tipo' | 'rotulo' | 'inverso'>): { daqui: string; deLa: string } {
  const t = porId.get(x.tipo);
  if (t) return { daqui: t.de, deLa: t.inverso };
  const daqui = x.rotulo || 'ligado a';
  return { daqui, deLa: x.inverso || daqui };
}

export interface Opcao {
  /** id do tipo; com "!" na frente, é o inverso (a relação é gravada na outra ponta) */
  valor: string;
  rotulo: string;
  familia: boolean;
  /** guardada pela pessoa neste mundo */
  minha?: true;
}
/** Todas as formas de dizer "esta entrada <...> a outra". */
export function opcoesDeRelacao(meus: readonly RelacaoSalva[] = []): Opcao[] {
  const dois = (t: { id: string; de: string; inverso: string }, extra: Pick<Opcao, 'familia' | 'minha'>): Opcao[] => [
    { valor: t.id, rotulo: t.de, ...extra },
    ...(t.inverso === t.de ? [] : [{ valor: `!${t.id}`, rotulo: t.inverso, ...extra }]),
  ];
  return [...meus.flatMap((t) => dois(t, { familia: false, minha: true })), ...RELACOES.flatMap((t) => dois(t, { familia: !!t.familia }))];
}
/** O pedido de uma opção escolhida na lista (a guardada leva os nomes junto). */
export function pedidoDaOpcao(valor: string, meus: readonly RelacaoSalva[] = []): Pedido {
  const invertida = valor.startsWith('!');
  const tipo = invertida ? valor.slice(1) : valor;
  const m = meus.find((x) => x.id === tipo);
  return { tipo, ...(invertida ? { invertida } : {}), ...(m ? { rotulo: m.de, inverso: m.inverso } : {}) };
}

// ---------- cor e traço ----------

const GRUPOS: readonly [number, readonly string[]][] = [
  [3, ['inimigo', 'rival', 'traiu', 'matou', 'procura']],
  [6, ['ama', 'casado', 'noivo', 'ex-casado']],
  [0, ['amigo', 'aliado', 'protege', 'membro', 'mestre', 'serve', 'lidera']],
  [2, ['mora', 'nasceu', 'fica', 'vizinho', 'governa', 'aconteceu', 'participou']],
];
const corDoTipo = new Map(GRUPOS.flatMap(([cor, ids]) => ids.map((id): [string, number] => [id, cor])));
export function visualDaRelacao(tipo: string, meus: readonly RelacaoSalva[] = []): { cor: string; traco: TracoDeRelacao } {
  const m = meus.find((x) => x.id === tipo);
  if (m) return { cor: CORES_ETIQUETA[m.cor % CORES_ETIQUETA.length], traco: m.traco };
  return { cor: CORES_ETIQUETA[corDoTipo.get(tipo) ?? (ehDeFamilia(tipo) ? 1 : 7)], traco: tipo === 'ex-casado' ? 'tracejada' : tipo === 'noivo' ? 'pontilhada' : 'cheia' };
}
/** Muda uma relação guardada: as ligações feitas com ela acompanham o nome. */
export function renomearRelacao(entradas: ReadonlyMap<string, Entrada>, r: RelacaoSalva, agora = agoraIso()): Entrada[] {
  return [...entradas.values()].flatMap((e) => (e.relacoes.some((x) => x.tipo === r.id && (x.rotulo !== r.de || x.inverso !== r.inverso))
    ? [{ ...e, relacoes: e.relacoes.map((x) => (x.tipo === r.id ? { ...x, rotulo: r.de, inverso: r.inverso } : x)), editadaEm: agora }]
    : []));
}

// ---------- leitura pelos dois lados ----------

export interface Ponta {
  rel: Relacao;
  /** a entrada em cujo arquivo a relação está */
  dono: Entrada;
  outro: Entrada;
  rotulo: string;
  /** vista da entrada de destino */
  invertida: boolean;
}

/** Por entrada, tudo o que a liga a outras. Entrada na lixeira (ou que sumiu) não aparece, mas a relação fica guardada. */
export function indexarRelacoes(entradas: ReadonlyMap<string, Entrada>): Map<string, Ponta[]> {
  const r = new Map<string, Ponta[]>();
  const por = (id: string, p: Ponta) => {
    const l = r.get(id);
    if (l) l.push(p);
    else r.set(id, [p]);
  };
  for (const dono of entradas.values()) {
    if (dono.apagadaEm) continue;
    for (const rel of dono.relacoes) {
      const alvo = entradas.get(rel.para);
      if (!alvo || alvo.apagadaEm || alvo.id === dono.id) continue;
      const n = rotulos(rel);
      por(dono.id, { rel, dono, outro: alvo, rotulo: n.daqui, invertida: false });
      por(alvo.id, { rel, dono, outro: dono, rotulo: n.deLa, invertida: true });
    }
  }
  return r;
}

// ---------- criar e tirar ----------

export interface Pedido {
  tipo: string;
  /** escolhida pelo nome do lado de lá: quem grava é a outra */
  invertida?: boolean;
  rotulo?: string;
  inverso?: string;
  campo?: string;
  /** só o mestre sabe */
  mestre?: boolean;
}

/** As entradas que mudam ao ligar `aqui` a `la` (vazio = já estavam ligadas assim, ou não dá). */
export function ligarEntradas(entradas: ReadonlyMap<string, Entrada>, aqui: string, la: string, p: Pedido, agora = agoraIso()): Entrada[] {
  const [de, para] = p.invertida ? [la, aqui] : [aqui, la];
  const origem = entradas.get(de);
  const destino = entradas.get(para);
  if (!origem || !destino || de === para) return [];
  const rel: Relacao = {
    id: novoId(),
    tipo: p.tipo,
    para,
    // o nome vai junto: a ligação continua legível mesmo se a relação guardada sumir
    ...(porId.has(p.tipo) ? {} : { rotulo: p.rotulo?.trim() || 'ligado a', inverso: p.inverso?.trim() || p.rotulo?.trim() || 'ligado a' }),
    ...(p.campo ? { campo: p.campo } : {}),
    ...(p.mestre ? { mestre: true as const } : {}),
  };
  const mesma = (x: Relacao, alvo: string) => x.tipo === rel.tipo && x.para === alvo && x.rotulo === rel.rotulo && x.campo === rel.campo;
  const t = porId.get(p.tipo);
  if (origem.relacoes.some((x) => mesma(x, para))) return [];
  if ((t ? t.de === t.inverso : p.tipo !== PROPRIA && rel.rotulo === rel.inverso) && destino.relacoes.some((x) => mesma(x, de))) return [];
  return [{ ...origem, relacoes: [...origem.relacoes, rel], editadaEm: agora }];
}

export function desligar(entradas: ReadonlyMap<string, Entrada>, dono: string, rel: string, agora = agoraIso()): Entrada[] {
  const e = entradas.get(dono);
  if (!e || !e.relacoes.some((x) => x.id === rel)) return [];
  return [{ ...e, relacoes: e.relacoes.filter((x) => x.id !== rel), editadaEm: agora }];
}
