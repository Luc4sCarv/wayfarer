// Ficha de ameaça (stat block do T20) gerada a partir de uma ficha de personagem. TypeScript puro, sem UI.
// `gerarAmeaca` devolve os dados do bloco; `ameacaParaTexto` o texto para copiar. A tela é lib/ameaca/BlocoAmeaca.svelte,
// que também serve às fichas de ameaça/NPC do mestre (basta montar um `DadosAmeaca`).
import { nomeSentido, nomeTamanho, quadradosDe } from '../fichaUi';
import { comSinal } from './formato';
import { textoExtraComTipo, type DanoExtra } from '../dados';
import { semCritico } from '../rolagens';
import { tiposDeTexto, type Defesas } from './defesas';
import { ATRIBUTOS, type AtributoId, type Derivados, type Ficha } from './tipos';

export interface AtaqueAmeaca {
  nome: string;
  /** "+8" */
  bonus: string;
  dano: string;
  /** "19/x3", "x2"; vazio quando a arma não tem crítico */
  critico: string;
  /** "Espada longa +8 (1d8+6, 19/x3)" */
  texto: string;
  /** tipo(s) de dano ("corte", "corte, perfuracao"); ausente = sem tipo */
  tipoDano?: string;
  /** dano que não multiplica no crítico */
  extra?: DanoExtra;
  /** nome da perícia do ataque, se não for Luta/Pontaria (só o nome: o bônus é o digitado) */
  pericia?: string;
}
/** "Espada +8 (1d8+6, extra +2d6, 19/x3)": a linha do ataque no bloco. */
export const textoDoAtaque = (a: Pick<AtaqueAmeaca, 'nome' | 'bonus' | 'dano' | 'critico' | 'extra' | 'pericia'>) =>
  `${a.nome} ${a.bonus}${a.pericia ? ` em ${a.pericia}` : ''} (${[a.dano, a.extra ? `extra ${textoExtraComTipo(a.extra)}` : '', semCritico(a.critico) ? 'sem crítico' : a.critico].filter(Boolean).join(', ')})`;
export interface HabilidadeAmeaca {
  nome: string;
  descricao: string;
}
export interface PericiaAmeaca {
  nome: string;
  /** "+3" */
  bonus: string;
}
export interface DadosAmeaca {
  nome: string;
  /** "ND 4" ou, sem ND informado, "Nível 5" */
  nd: string;
  /** "Humanoide Médio" */
  tipoTamanho: string;
  iniciativa: string;
  percepcao: string;
  /** sentidos especiais ("Visão no escuro"); vazio se não há */
  sentidos: string;
  defesa: number;
  fortitude: string;
  reflexos: string;
  vontade: string;
  /** resistências, redução de dano, imunidades e vulnerabilidades (texto livre da ficha); vazio se não há */
  resistencias: string;
  /** defesas estruturadas (combate); presentes, substituem o texto de `resistencias` */
  defesas?: Defesas;
  pv: number;
  /** "9m (6q)" */
  deslocamento: string;
  pm: number;
  corpoACorpo: AtaqueAmeaca[];
  aDistancia: AtaqueAmeaca[];
  habilidades: HabilidadeAmeaca[];
  /** na ordem For, Des, Con, Int, Sab, Car */
  atributos: { sigla: string; valor: number }[];
  pericias: PericiaAmeaca[];
  equipamentos: string[];
  /** campo livre */
  tesouro: string;
}

const SIGLA: Record<AtributoId, string> = { for: 'For', des: 'Des', con: 'Con', int: 'Int', sab: 'Sab', car: 'Car' };
/** Perícias que o bloco já mostra em outras linhas (Iniciativa, Percepção e os testes de resistência). */
const PERICIAS_NO_CABECALHO = new Set(['iniciativa', 'percepcao', 'fortitude', 'reflexos', 'vontade']);

const ehCorpoACorpo = (alcance: string) => /corpo/i.test(alcance);
const juntar = (xs: (string | undefined)[], sep: string) => xs.filter((x): x is string => !!x && !!x.trim()).join(sep);

/**
 * Monta o bloco de ameaça. `d` são os cálculos da ficha (`calcular(ficha, cat)`).
 * Perícias: as treinadas e as destreinadas cujo total passa do modificador do atributo (bônus de poder, raça etc.);
 * Iniciativa, Percepção, Fortitude, Reflexos e Vontade aparecem nas próprias linhas. As magias entram no fim da lista de habilidades ("Magias conhecidas").
 */
export function gerarAmeaca(ficha: Ficha, d: Derivados): DadosAmeaca {
  const per = (id: string) => d.pericias.find((p) => p.id === id);
  const total = (id: string) => per(id)?.calculo.total ?? 0;

  const montar = (a: Derivados['ataques'][number]): AtaqueAmeaca => {
    const bonus = comSinal(a.teste.total);
    // arma sem crítico leva um traço: vazio valeria 20/x2 no combate
    const critico = semCritico(a.critico) ? '–' : a.critico;
    const tipoDano = tiposDeTexto(a.tipoDano).join(', ');
    // no bloco a perícia só aparece quando não é a de costume
    const costume = ehCorpoACorpo(a.alcance) ? 'luta' : 'pontaria';
    const pericia = a.pericia !== costume ? per(a.pericia)?.nome : undefined;
    const x = { nome: a.nome, bonus, dano: a.dano, critico, ...(a.extra ? { extra: a.extra } : {}), ...(pericia ? { pericia } : {}) };
    return { ...x, texto: textoDoAtaque(x), ...(tipoDano ? { tipoDano } : {}) };
  };
  const usaveis = d.ataques.filter((a) => !a.indisponivel);
  const corpoACorpo = usaveis.filter((a) => ehCorpoACorpo(a.alcance)).map(montar);
  const aDistancia = usaveis.filter((a) => !ehCorpoACorpo(a.alcance)).map(montar);

  const habilidades: HabilidadeAmeaca[] = d.habilidades.map((h) => ({ nome: h.nome, descricao: h.descricao.trim() }));
  if (d.magias.length) {
    const cd = d.cdMagia ? `CD ${d.cdMagia.total}. ` : '';
    habilidades.push({ nome: 'Magias conhecidas', descricao: `${cd}${d.magias.map((m) => `${m.nome} (${m.circulo}º círculo, ${m.pm} PM)`).join('; ')}.` });
  }

  const pericias: PericiaAmeaca[] = d.pericias
    .filter((p) => !PERICIAS_NO_CABECALHO.has(p.id))
    .filter((p) => p.treinada || p.calculo.total > d.atributos[p.atributo].total)
    .map((p) => ({ nome: p.nome, bonus: comSinal(p.calculo.total) }));

  const equipamentos = d.inventario.map((i) => (i.qtd > 1 ? `${i.nome} (${i.qtd})` : i.nome));
  const nd = ficha.ameaca?.nd?.trim();
  const tipo = ficha.ameaca?.tipo?.trim() || 'Humanoide';
  const resistencias = juntar(
    [
      ficha.resistencias?.trim() ? `Resistências: ${ficha.resistencias.trim()}` : undefined,
      ficha.reducaoDano?.trim() ? `Redução de dano: ${ficha.reducaoDano.trim()}` : undefined,
      ficha.imunidades?.trim() ? `Imunidades: ${ficha.imunidades.trim()}` : undefined,
      ficha.vulnerabilidades?.trim() ? `Vulnerabilidades: ${ficha.vulnerabilidades.trim()}` : undefined,
    ],
    '. ',
  );

  return {
    nome: ficha.nome.trim() || 'Sem nome',
    nd: nd ? (/^nd\b/i.test(nd) ? nd : `ND ${nd}`) : `Nível ${d.nivel}`,
    tipoTamanho: `${tipo} ${nomeTamanho(d.tamanho)}`,
    iniciativa: comSinal(total('iniciativa')),
    percepcao: comSinal(total('percepcao')),
    sentidos: d.sentidos.map(nomeSentido).join(', '),
    defesa: d.defesa.total,
    fortitude: comSinal(total('fortitude')),
    reflexos: comSinal(total('reflexos')),
    vontade: comSinal(total('vontade')),
    resistencias,
    ...(ficha.defesas ? { defesas: ficha.defesas } : {}),
    pv: d.pvMax.total,
    deslocamento: `${d.deslocamento.total}m (${quadradosDe(d.deslocamento.total)}q)`,
    pm: d.pmMax.total,
    corpoACorpo,
    aDistancia,
    habilidades,
    atributos: ATRIBUTOS.map((a) => ({ sigla: SIGLA[a], valor: d.atributos[a].total })),
    pericias,
    equipamentos,
    tesouro: ficha.ameaca?.tesouro?.trim() ?? '',
  };
}

/** Texto do bloco (uma linha por item), na ordem do stat block: o que "Copiar texto" põe na área de transferência. */
export function ameacaParaTexto(b: DadosAmeaca): string {
  const l: string[] = [];
  l.push(`${b.nome.toUpperCase()} — ${b.nd}`);
  l.push(b.tipoTamanho);
  l.push(`Iniciativa ${b.iniciativa}, Percepção ${b.percepcao}`);
  if (b.sentidos) l.push(`Sentidos: ${b.sentidos}`);
  l.push(`Defesa ${b.defesa}, Fort ${b.fortitude}, Ref ${b.reflexos}, Von ${b.vontade}`);
  if (b.resistencias) l.push(b.resistencias);
  l.push(`Pontos de Vida ${b.pv}`);
  l.push(`Deslocamento ${b.deslocamento}`);
  l.push(`Pontos de Mana ${b.pm}`);
  if (b.corpoACorpo.length) l.push(`Corpo a Corpo ${b.corpoACorpo.map((a) => a.texto).join(' ou ')}`);
  if (b.aDistancia.length) l.push(`À Distância ${b.aDistancia.map((a) => a.texto).join(' ou ')}`);
  for (const h of b.habilidades) l.push(`${h.nome}. ${h.descricao}`);
  l.push(b.atributos.map((a) => `${a.sigla} ${a.valor}`).join(', '));
  if (b.pericias.length) l.push(`Perícias ${b.pericias.map((p) => `${p.nome} ${p.bonus}`).join(', ')}`);
  if (b.equipamentos.length) l.push(`Equipamentos ${b.equipamentos.join(', ')}`);
  l.push(`Tesouro ${b.tesouro || '—'}`);
  return l.join('\n');
}
