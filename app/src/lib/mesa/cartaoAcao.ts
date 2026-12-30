// Cartão da ação de combate no chat (TS puro): o que vai à rede, validação e texto simples.
// `segredo` (Defesa, PV e conta de ameaça) só existe no computador do mestre: o servidor o retira para os jogadores.
import { ehTipoDano, NOME_TIPO_DANO, type TipoDano } from '../regras/defesas';
import { ehProjetil, type Projetil } from './combateAtaque';

export type EstadoAcao = 'pendente' | 'aplicado' | 'recusado' | 'desfeito';

export interface ContaCartao {
  /** condições que entraram na Defesa */
  nota?: string;
  defesa: number;
  final: number;
  rd: number;
  vulnerabilidade: number;
  imune: boolean;
}
export interface SegredoCartao extends Partial<ContaCartao> {
  defesa?: number;
  /** PV do alvo depois da ação */
  pv?: number;
  pvMax?: number;
}

/** Onde a animação toca: tokens do mapa (nunca nomes). */
export interface CenaCartao {
  pagina: string;
  alvo: string;
  /** token do atacante (de onde sai o projétil) */
  de?: string;
  projetil?: Projetil;
}

/** Um alvo de magia no cartão. O que revela a ficha de uma ameaça vai em `segredo` (o servidor tira dos jogadores). */
export interface AlvoCartao {
  token: string | null;
  nome: string;
  /** os jogadores não veem este alvo (o servidor o tira do cartão deles) */
  oculto?: boolean;
  /** null = a magia não pede teste (ou ainda não foi resolvida) */
  passou: boolean | null;
  /** condições que entraram (ids) */
  condicoes: string[];
  estado: 'aguardando_mestre' | 'aguardando_jogador' | 'aplicado' | 'desfeito';
  ajustado?: boolean;
  /** projéteis neste alvo (a animação) */
  setas?: number;
  cura?: number;
  d20?: number;
  bonus?: number;
  total?: number;
  /** o que entrou no total além do bônus (ajuste do teste de resistência) */
  ajuste?: number;
  dano?: number;
  segredo?: { d20?: number; bonus?: number; ajuste?: number; total?: number; dano?: number; pv?: number };
}

/** Onde a animação da magia toca (px da página). */
export interface CenaDaMagia {
  pagina: string;
  /** token de quem lança */
  de?: string;
  ponto?: { x: number; y: number };
  origem?: { x: number; y: number };
  forma?: string;
  /** tamanho da área em metros */
  m?: number;
}

export interface CartaoMagia {
  /** id da magia no livro */
  magia: string;
  pm: number;
  cd?: number;
  pericia?: 'fortitude' | 'reflexos' | 'vontade';
  area?: string;
  /** por que foi recusada */
  motivo?: string;
  /** cura rolada */
  cura?: number;
  /** o que o mestre resolve à mão */
  manuais?: string[];
  notas?: string[];
  /** texto da magia, quando há algo a resolver à mão */
  texto?: string;
  /** só o mestre recebe: o texto do bloco da ameaça */
  textoMestre?: string;
  /** o que o mestre aplicou à mão ("2d6 de dano de fogo: 7") */
  aplicacao?: string;
  /** quem lançou foi uma ameaça (o PM dela não vai aos jogadores) */
  daAmeaca?: boolean;
  /** o mestre encerrou: o que ela pôs foi tirado */
  encerrada?: boolean;
  alvos: AlvoCartao[];
  cena: CenaDaMagia;
}

export interface CartaoAcao {
  /** o dano veio de uma condição (ex.: 'em-chamas'), não de um ataque: sem teste de ataque nem Defesa */
  condicao?: string;
  /** presente = o cartão é de uma magia (a arma é o nome dela; d20/bônus/total ficam 0) */
  magia?: CartaoMagia;
  id: string;
  estado: EstadoAcao;
  /** em `pendente`: quem precisa agir */
  aguardando?: 'mestre' | 'jogador';
  atacante: string;
  alvo: string;
  arma: string;
  tipos: TipoDano[];
  d20: number;
  bonus: number;
  total: number;
  /** condição que entrou no bônus ("Abalado −2") */
  nota?: string;
  /** null enquanto o mestre não confirmou (ou recusou) */
  acertou: boolean | null;
  critico: boolean;
  /** dano rolado */
  dano: number | null;
  detalhe: string;
  /** dano em jogador: o jogador mudou o valor */
  ajustado?: boolean;
  /** conta do dano, só quando o alvo é um jogador */
  conta?: ContaCartao;
  segredo?: SegredoCartao;
  /** atacante escondido: os jogadores recebem o cartão sem nome, arma nem rolagem (o servidor apaga) */
  oculto?: boolean;
  /** o ataque acabou de ser resolvido: quem receber ao vivo toca a animação (o histórico nunca toca) */
  animar?: boolean;
  cena?: CenaCartao;
}

const obj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const txt = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

function numeros<T>(v: unknown): T | undefined {
  if (!obj(v)) return undefined;
  const s: Record<string, unknown> = {};
  for (const k of ['defesa', 'final', 'rd', 'vulnerabilidade', 'pv', 'pvMax'] as const) if (num(v[k])) s[k] = v[k];
  if (typeof v.imune === 'boolean') s.imune = v.imune;
  if (typeof v.nota === 'string' && v.nota) s.nota = v.nota.slice(0, 200);
  return Object.keys(s).length ? (s as T) : undefined;
}

function cenaDeJson(v: unknown): CenaCartao | undefined {
  if (!obj(v) || typeof v.pagina !== 'string' || typeof v.alvo !== 'string') return undefined;
  return { pagina: v.pagina.slice(0, 64), alvo: v.alvo.slice(0, 64), ...(typeof v.de === 'string' ? { de: v.de.slice(0, 64) } : {}), ...(ehProjetil(v.projetil) ? { projetil: v.projetil } : {}) };
}

const inteiros = <K extends string>(v: Record<string, unknown>, chaves: readonly K[]) => {
  const s: Partial<Record<K, number>> = {};
  for (const k of chaves) if (num(v[k])) s[k] = v[k] as number;
  return s;
};
const linhas = (v: unknown, max: number, tamanho: number) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x).slice(0, max).map((x) => x.slice(0, tamanho)) : []);
const pontoDeJson = (v: unknown) => (obj(v) && num(v.x) && num(v.y) ? { x: v.x, y: v.y } : undefined);

function alvoDeJson(v: unknown): AlvoCartao | null {
  if (!obj(v)) return null;
  const e = v.estado;
  if (e !== 'aguardando_mestre' && e !== 'aguardando_jogador' && e !== 'aplicado' && e !== 'desfeito') return null;
  const segredo = obj(v.segredo) ? inteiros(v.segredo, ['d20', 'bonus', 'ajuste', 'total', 'dano', 'pv'] as const) : {};
  return {
    token: typeof v.token === 'string' ? v.token.slice(0, 64) : null,
    nome: txt(v.nome, 80),
    ...(v.oculto === true ? { oculto: true } : {}),
    passou: typeof v.passou === 'boolean' ? v.passou : null,
    condicoes: linhas(v.condicoes, 20, 40),
    estado: e,
    ...(v.ajustado === true ? { ajustado: true } : {}),
    ...inteiros(v, ['setas', 'cura', 'd20', 'bonus', 'ajuste', 'total', 'dano'] as const),
    ...(Object.keys(segredo).length ? { segredo } : {}),
  };
}

function magiaDeJson(v: unknown): CartaoMagia | undefined {
  if (!obj(v) || typeof v.magia !== 'string' || !num(v.pm) || !obj(v.cena) || typeof v.cena.pagina !== 'string') return undefined;
  const c = v.cena;
  const ponto = pontoDeJson(c.ponto);
  const origem = pontoDeJson(c.origem);
  const manuais = linhas(v.manuais, 30, 600);
  const notas = linhas(v.notas, 12, 600);
  return {
    magia: v.magia.slice(0, 64),
    pm: v.pm,
    ...(num(v.cd) ? { cd: v.cd } : {}),
    ...(v.pericia === 'fortitude' || v.pericia === 'reflexos' || v.pericia === 'vontade' ? { pericia: v.pericia } : {}),
    ...(typeof v.area === 'string' && v.area ? { area: v.area.slice(0, 80) } : {}),
    ...(typeof v.motivo === 'string' && v.motivo ? { motivo: v.motivo.slice(0, 300) } : {}),
    ...(num(v.cura) ? { cura: v.cura } : {}),
    ...(manuais.length ? { manuais } : {}),
    ...(notas.length ? { notas } : {}),
    ...(typeof v.texto === 'string' && v.texto ? { texto: v.texto.slice(0, 4000) } : {}),
    ...(typeof v.textoMestre === 'string' && v.textoMestre ? { textoMestre: v.textoMestre.slice(0, 4000) } : {}),
    ...(typeof v.aplicacao === 'string' && v.aplicacao ? { aplicacao: v.aplicacao.slice(0, 120) } : {}),
    ...(v.daAmeaca === true ? { daAmeaca: true } : {}),
    ...(v.encerrada === true ? { encerrada: true } : {}),
    alvos: Array.isArray(v.alvos) ? v.alvos.slice(0, 120).flatMap((x) => alvoDeJson(x) ?? []) : [],
    cena: {
      pagina: (c.pagina as string).slice(0, 64),
      ...(typeof c.de === 'string' ? { de: c.de.slice(0, 64) } : {}),
      ...(ponto ? { ponto } : {}),
      ...(origem ? { origem } : {}),
      ...(typeof c.forma === 'string' ? { forma: c.forma.slice(0, 16) } : {}),
      ...(num(c.m) ? { m: c.m } : {}),
    },
  };
}

export function cartaoDeJson(v: unknown): CartaoAcao | null {
  if (!obj(v) || typeof v.id !== 'string' || !v.id) return null;
  if (v.estado !== 'pendente' && v.estado !== 'aplicado' && v.estado !== 'recusado' && v.estado !== 'desfeito') return null;
  if (!num(v.d20) || !num(v.bonus) || !num(v.total)) return null;
  const conta = numeros<ContaCartao>(v.conta);
  const segredo = numeros<SegredoCartao>(v.segredo);
  const cena = cenaDeJson(v.cena);
  const magia = magiaDeJson(v.magia);
  return {
    id: v.id.slice(0, 64),
    estado: v.estado,
    ...(v.aguardando === 'mestre' || v.aguardando === 'jogador' ? { aguardando: v.aguardando } : {}),
    atacante: txt(v.atacante, 80),
    alvo: txt(v.alvo, 80),
    arma: txt(v.arma, 80),
    tipos: Array.isArray(v.tipos) ? v.tipos.filter(ehTipoDano) : [],
    d20: v.d20,
    bonus: v.bonus,
    total: v.total,
    ...(typeof v.nota === 'string' && v.nota ? { nota: v.nota.slice(0, 200) } : {}),
    acertou: typeof v.acertou === 'boolean' ? v.acertou : null,
    critico: v.critico === true,
    dano: num(v.dano) ? v.dano : null,
    detalhe: txt(v.detalhe, 200),
    ...(v.ajustado === true ? { ajustado: true } : {}),
    ...(conta ? { conta } : {}),
    ...(segredo ? { segredo } : {}),
    ...(v.oculto === true ? { oculto: true } : {}),
    ...(typeof v.condicao === 'string' && v.condicao ? { condicao: v.condicao.slice(0, 40) } : {}),
    ...(v.animar === true ? { animar: true } : {}),
    ...(cena ? { cena } : {}),
    ...(magia ? { magia } : {}),
  };
}

const ESTADOS: Record<EstadoAcao, string> = { pendente: 'Pendente', aplicado: 'Aplicado', recusado: 'Recusado', desfeito: 'Desfeito' };

/** O cartão de um atacante escondido como o jogador o recebe (sem rolagem). */
export const rolagemEscondida = (c: CartaoAcao) => c.oculto === true && c.d20 === 0;

const semHifen = (id: string) => id.replace(/-/g, ' ');

/** "Goblin: falhou (Reflexos 9) · 21 de dano · em chamas" */
export function linhaDoAlvo(x: AlvoCartao, nomeCondicao: (id: string) => string = semHifen): string {
  const p: string[] = [];
  const total = x.total ?? x.segredo?.total;
  const ajuste = x.ajuste ?? x.segredo?.ajuste;
  const comAjuste = ajuste ? `, ajuste ${ajuste < 0 ? '−' : '+'}${Math.abs(ajuste)}` : '';
  if (x.passou !== null) p.push(`${x.passou ? 'passou' : 'falhou'}${total === undefined ? '' : ` (${total}${comAjuste})`}`);
  const dano = x.dano ?? x.segredo?.dano;
  if (dano !== undefined) p.push(`${dano} de dano`);
  if (x.cura) p.push(`cura ${x.cura}`);
  for (const c of x.condicoes) p.push(nomeCondicao(c).toLowerCase());
  if (x.segredo?.pv !== undefined) p.push(`PV ${x.segredo.pv}`);
  if (x.estado === 'aguardando_jogador') p.push('aguardando o jogador');
  if (x.ajustado) p.push('o jogador mudou o valor');
  return `${x.nome || 'Alvo'}${x.oculto ? ' (oculto)' : ''}${p.length ? `: ${p.join(' · ')}` : ''}`;
}

function linhasDaMagia(c: CartaoAcao, m: CartaoMagia, nomeCondicao?: (id: string) => string): string[] {
  const teste = m.pericia ? `${{ fortitude: 'Fortitude', reflexos: 'Reflexos', vontade: 'Vontade' }[m.pericia]} CD ${m.cd}` : '';
  // o PM de uma ameaça só o mestre recebe; a aplicação à mão não gasta nada
  const l = [m.aplicacao ? `${c.atacante}: ${c.arma} — ${m.aplicacao}` : `${c.atacante} lança ${c.arma}${m.pm || !m.daAmeaca ? ` (${m.pm} PM)` : ''}`];
  if (!m.aplicacao && (teste || m.area)) l.push([teste, m.area].filter(Boolean).join(' · '));
  if (c.dano !== null) l.push(`Dano rolado: ${c.dano}${c.tipos.length ? ` (${c.tipos.map((t) => NOME_TIPO_DANO[t]).join(' e ')})` : ''}${c.detalhe ? ` ${c.detalhe}` : ''}`);
  if (m.cura !== undefined) l.push(`Cura rolada: ${m.cura}`);
  for (const x of m.alvos) l.push(linhaDoAlvo(x, nomeCondicao));
  for (const t of m.manuais ?? []) l.push(`Mestre resolve: ${t}`);
  for (const t of m.notas ?? []) l.push(t);
  if (c.estado === 'pendente') l.push(`Pendente${c.aguardando ? ` (aguardando o ${c.aguardando})` : ''}`);
  else if (c.estado === 'recusado') l.push(`Recusado${m.motivo ? `: ${m.motivo}` : ' (nenhum PM gasto)'}`);
  else if (c.estado === 'desfeito') l.push(m.aplicacao ? 'Desfeito pelo mestre' : 'Desfeito pelo mestre: PM, PV e condições foram devolvidos');
  else if (m.encerrada) l.push('Magia encerrada: o que ela pôs saiu, menos o que outra fonte ainda sustenta');
  else l.push('Aplicado');
  return l;
}

/** Texto do cartão, uma linha por item. */
export function linhasDoCartao(c: CartaoAcao, nomeCondicao?: (id: string) => string): string[] {
  if (c.magia) return linhasDaMagia(c, c.magia, nomeCondicao);
  const l = [c.condicao ? `${c.alvo}: ${c.arma} (início do turno)` : `${c.atacante} ataca ${c.alvo} com ${c.arma}`];
  const resultado = c.acertou === null ? '' : c.acertou ? (c.critico ? ' — acerto crítico' : ' — acertou') : ' — errou';
  if (c.condicao) { /* não há teste de ataque */ }
  else if (rolagemEscondida(c)) l.push(`Ataque${resultado}`);
  else l.push(`Ataque: ${c.total} (d20 ${c.d20} ${c.bonus < 0 ? '-' : '+'} ${Math.abs(c.bonus)}${c.nota ? `; ${c.nota}` : ''})${resultado}`);
  if (c.dano !== null) l.push(`Dano rolado: ${c.dano}${c.tipos.length ? ` (${c.tipos.map((t) => NOME_TIPO_DANO[t]).join(' ou ')})` : ''}${c.detalhe ? ` ${c.detalhe}` : ''}`);
  const d = c.conta ?? c.segredo;
  if (d) {
    const p: string[] = [];
    if (d.defesa !== undefined && !c.condicao) p.push(`Defesa ${d.defesa}${d.nota ? ` (${d.nota})` : ''}`);
    if (d.imune) p.push('imune');
    if (d.vulnerabilidade) p.push(`vulnerabilidade +${d.vulnerabilidade}`);
    if (d.rd) p.push(`RD -${d.rd}`);
    if (d.final !== undefined) p.push(`dano final ${d.final}`);
    if (c.segredo?.pv !== undefined) p.push(`PV ${c.segredo.pv}${c.segredo.pvMax !== undefined ? `/${c.segredo.pvMax}` : ''}`);
    if (p.length) l.push(p.join(' · '));
  }
  const quem = c.estado === 'pendente' && c.aguardando ? ` (aguardando o ${c.aguardando})` : '';
  l.push(`${estadoDoCartao(c)}${quem}`);
  return l;
}

/** O pé do cartão: ataque que errou é "Errou" (não há o que aplicar); o desfeito diz quem desfez. */
function estadoDoCartao(c: CartaoAcao): string {
  if (c.estado === 'aplicado' && c.acertou === false) return 'Errou';
  if (c.estado === 'desfeito') return `Desfeito pelo mestre: o dano foi devolvido${c.ajustado ? ' (o valor tinha sido mudado pelo jogador)' : ''}`;
  return `${ESTADOS[c.estado]}${c.ajustado ? ' — o jogador mudou o valor do dano' : ''}`;
}

/** Aviso curto do resultado, só com o que chegou a esta tela (o servidor já tirou o que o jogador não pode saber). */
export function resumoDoAtaque(c: CartaoAcao, quem?: string): string {
  const alvo = c.alvo || 'o alvo';
  const sujeito = quem ?? 'Você';
  if (c.magia) {
    if (c.estado === 'recusado') return c.magia.motivo ? `${c.arma} não foi lançada: ${c.magia.motivo}` : `O mestre recusou ${c.arma}. Nenhum PM foi gasto.`;
    if (c.acertou === null || c.estado === 'desfeito') return '';
    // de quem não se sabe o número (ameaça), vale o resultado do teste ou a condição
    const alvos = c.magia.alvos.flatMap((x) => {
      const dano = x.dano ?? x.segredo?.dano;
      if (dano !== undefined) return [`${x.nome} ${dano} de dano`];
      if (x.cura) return [`${x.nome} curou ${x.cura}`];
      if (x.passou !== null) return [`${x.nome} ${x.passou ? 'passou' : 'falhou'}`];
      return x.condicoes.length ? [`${x.nome} afetado`] : [];
    });
    return `${sujeito} lançou ${c.arma}${alvos.length ? `: ${alvos.slice(0, 4).join(', ')}${alvos.length > 4 ? '…' : ''}` : ''}.`;
  }
  if (c.condicao) {
    const sofrido = c.conta?.final ?? c.segredo?.final ?? c.dano;
    return c.estado === 'desfeito' || sofrido === null ? '' : `${alvo} sofreu ${sofrido} de dano de fogo (${c.arma}).`;
  }
  if (c.estado === 'recusado') return `O mestre recusou o ataque contra ${alvo}.`;
  if (c.acertou === null) return '';
  if (!c.acertou) return `${sujeito} errou ${alvo}.`;
  const dano = c.conta?.final ?? c.segredo?.final ?? c.dano;
  return `${sujeito} acertou ${alvo}${c.critico ? ' (crítico)' : ''}${dano === null ? '' : `: ${dano} de dano`}.`;
}
