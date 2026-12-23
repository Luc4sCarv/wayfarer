// Defesas contra dano (TS puro): formato estruturado, validação e leitura do texto livre antigo.
// Livro Básico, "Redução de Dano (RD)", "Resistência a <Efeito>" e "Vulnerabilidade a Dano" (linhas ~53218-53260).
// "Resistência a X" é bônus em teste de resistência: NÃO reduz dano (fica só como informação).

export const TIPOS_DANO = ['acido', 'corte', 'eletricidade', 'essencia', 'fogo', 'frio', 'impacto', 'luz', 'perfuracao', 'psiquico', 'trevas'] as const;
export type TipoDano = (typeof TIPOS_DANO)[number];
export const NOME_TIPO_DANO: Record<TipoDano, string> = {
  acido: 'Ácido', corte: 'Corte', eletricidade: 'Eletricidade', essencia: 'Essência', fogo: 'Fogo', frio: 'Frio',
  impacto: 'Impacto', luz: 'Luz', perfuracao: 'Perfuração', psiquico: 'Psíquico', trevas: 'Trevas',
};

/** De onde vem o efeito (Livro Básico, "Acumulando Efeitos", ~linha 52588). */
export type OrigemEfeito = 'habilidade' | 'item' | 'magia';

export interface RD {
  valor: number;
  /** vazio = RD geral (vale contra qualquer dano) */
  tipos: TipoDano[];
  /** "RD 10/mágico": não se aplica a dano com um destes (tipo ou qualidade do ataque) */
  exceto: string[];
  /** nome da fonte (efeitos da mesma fonte não acumulam); ausente = fonte própria */
  fonte?: string;
  /** ausente = habilidade */
  origem?: OrigemEfeito;
}

export interface Defesas {
  rd: RD[];
  imunidades: TipoDano[];
  imuneCriticos: boolean;
  vulnerabilidades: TipoDano[];
}

export const defesasVazias = (): Defesas => ({ rd: [], imunidades: [], imuneCriticos: false, vulnerabilidades: [] });
export const MAX_RD = 20;
export const MAX_VALOR_RD = 1000;

const sem = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

export const ehTipoDano = (v: unknown): v is TipoDano => typeof v === 'string' && (TIPOS_DANO as readonly string[]).includes(v);

/** "Perfuração" -> "perfuracao"; desconhecido -> null. */
export const tipoDeTexto = (t: string): TipoDano | null => {
  const s = sem(t);
  return ehTipoDano(s) ? s : null;
};

/** "corte, perfuracao", "Corte/Perfuração", "impacto (não letal)" -> lista de tipos conhecidos (vazio = sem tipo). */
export function tiposDeTexto(t: string | undefined): TipoDano[] {
  if (!t) return [];
  const r = sem(t)
    .replace(/\([^)]*\)/g, '')
    .split(/\s*(?:,|\/|;| ou | e )\s*/)
    .map((p) => p.trim())
    .filter(ehTipoDano);
  return [...new Set(r)];
}

/** Termo depois da barra: "mágico", "mágica", "armas mágicas" viram "magico"; o resto fica sem acento. */
export function qualidadeDeTexto(t: string): string {
  const s = sem(t);
  return /(^| )(magic[oa]s?|magia)$/.test(s) ? 'magico' : s;
}

const tiposValidos = (v: unknown): TipoDano[] => (Array.isArray(v) ? [...new Set(v.filter(ehTipoDano))] : []);

export function rdDeJson(v: unknown): RD | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  if (typeof o.valor !== 'number' || !Number.isFinite(o.valor)) return null;
  const valor = Math.min(MAX_VALOR_RD, Math.max(0, Math.trunc(o.valor)));
  if (!valor) return null;
  const exceto = Array.isArray(o.exceto) ? [...new Set(o.exceto.filter((x): x is string => typeof x === 'string').map(qualidadeDeTexto).filter(Boolean).map((x) => x.slice(0, 40)))].slice(0, 8) : [];
  return {
    valor,
    tipos: tiposValidos(o.tipos),
    exceto,
    ...(typeof o.fonte === 'string' && o.fonte.trim() ? { fonte: o.fonte.trim().slice(0, 80) } : {}),
    ...(o.origem === 'item' || o.origem === 'magia' ? { origem: o.origem } : {}),
  };
}

/** Valida as defesas estruturadas guardadas. `undefined` = não há (vale o texto livre). Objeto vazio é mantido: o usuário quis "nenhuma". */
export function defesasDeJson(v: unknown): Defesas | undefined {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
  const o = v as Record<string, unknown>;
  return {
    rd: Array.isArray(o.rd) ? o.rd.slice(0, MAX_RD).flatMap((x) => rdDeJson(x) ?? []) : [],
    imunidades: tiposValidos(o.imunidades),
    imuneCriticos: o.imuneCriticos === true,
    vulnerabilidades: tiposValidos(o.vulnerabilidades),
  };
}

export function juntarDefesas(...l: Defesas[]): Defesas {
  return {
    rd: l.flatMap((d) => d.rd),
    imunidades: [...new Set(l.flatMap((d) => d.imunidades))],
    imuneCriticos: l.some((d) => d.imuneCriticos),
    vulnerabilidades: [...new Set(l.flatMap((d) => d.vulnerabilidades))],
  };
}

// ---------- texto livre ----------
/** Campo em que o texto foi escrito: no campo certo dá para omitir a palavra-chave ("5" em Redução de dano). */
export type CampoDefesa = 'rd' | 'imunidades' | 'vulnerabilidades' | 'livre';
export interface TextoInterpretado {
  defesas: Defesas;
  /** trechos que não dá para interpretar sem adivinhar (mostrar ao usuário) */
  naoInterpretado: string[];
}

const TIPO = `(?:${TIPOS_DANO.join('|')})`;
const RD_PALAVRA = '(?:rd|reducao de dano|reducao)';
const CRITICOS = /^(?:acertos? )?criticos?$/;

function lerExceto(t: string | undefined): string[] {
  return t ? t.split(/\s*(?:,| ou | e )\s*/).map(qualidadeDeTexto).filter(Boolean) : [];
}

/** "a, b e c" só se TODOS forem reconhecidos. */
function lerLista(t: string): { tipos: TipoDano[]; criticos: boolean } | null {
  const tipos: TipoDano[] = [];
  let criticos = false;
  for (const p of t.split(/\s*(?:,| e )\s*/)) {
    const x = p.trim().replace(/^(?:dano de |a |ao |contra )/, '');
    if (ehTipoDano(x)) tipos.push(x);
    else if (CRITICOS.test(x)) criticos = true;
    else return null;
  }
  return { tipos, criticos };
}

function lerRd(t: string, campo: CampoDefesa): RD | null {
  const chave = campo === 'rd' ? `${RD_PALAVRA}?` : RD_PALAVRA;
  // "RD 5", "RD 10/mágico", "redução de dano 2"; no campo de RD também "5"
  let m = new RegExp(`^${chave} ?(\\d+)(?: ?/ ?([a-z ,]+))?$`).exec(t);
  if (m) return { valor: Number(m[1]), tipos: [], exceto: lerExceto(m[2]) };
  // "redução de fogo 10", "RD a frio 5"; no campo de RD também "fogo 10"
  m = new RegExp(`^${chave}(?: |^)(?:de |a |contra )?(?:dano de )?(${TIPO}) (\\d+)$`).exec(t);
  if (m) return { valor: Number(m[2]), tipos: [m[1] as TipoDano], exceto: [] };
  // "RD 5 (fogo)"
  m = new RegExp(`^${chave} ?(\\d+) ?\\((${TIPO})\\)$`).exec(t);
  if (m) return { valor: Number(m[1]), tipos: [m[2] as TipoDano], exceto: [] };
  if (campo === 'rd') {
    m = new RegExp(`^(${TIPO}) (\\d+)$`).exec(t);
    if (m) return { valor: Number(m[2]), tipos: [m[1] as TipoDano], exceto: [] };
  }
  return null;
}

/** Um trecho sem vírgula (ou uma frase inteira com lista). Devolve null se não for inequívoco. */
function lerTrecho(t: string, campo: CampoDefesa): Defesas | null {
  const d = defesasVazias();
  const rd = lerRd(t, campo);
  if (rd) {
    const r = rdDeJson(rd);
    if (r) d.rd.push(r);
    return d;
  }
  let m = /^(?:imune|imunidade) (?:a |ao |contra )?(.+)$/.exec(t);
  const imun = m ? lerLista(m[1]) : campo === 'imunidades' ? lerLista(t) : null;
  if (imun) {
    d.imunidades.push(...imun.tipos);
    d.imuneCriticos = imun.criticos;
    return d;
  }
  if (m) return null;
  m = /^(?:vulneravel|vulnerabilidade) (?:a |ao )?(.+)$/.exec(t);
  const vul = m ? lerLista(m[1]) : campo === 'vulnerabilidades' ? lerLista(t) : null;
  if (vul && !vul.criticos) {
    d.vulnerabilidades.push(...vul.tipos);
    return d;
  }
  return null;
}

const ROTULOS: [RegExp, CampoDefesa][] = [
  [/^reducao de dano *: */, 'rd'],
  [/^imunidades? *: */, 'imunidades'],
  [/^vulnerabilidades? *: */, 'vulnerabilidades'],
  [/^resistencias? *: */, 'livre'],
];

/** Interpreta o texto livre. Só o que for inequívoco vira defesa; o resto volta em `naoInterpretado` (texto original). */
export function interpretarDefesas(texto: string | undefined, campo: CampoDefesa = 'livre'): TextoInterpretado {
  const achadas: Defesas[] = [];
  const nao: string[] = [];
  // ponto só separa frases quando seguido de espaço ou no fim
  for (const frase of (texto ?? '').split(/[;\n]|\.(?=\s|$)/)) {
    let resto = frase.trim();
    if (!resto) continue;
    let ctx = campo;
    for (const [re, c] of ROTULOS) {
      const n = sem(resto);
      if (re.test(n)) {
        resto = resto.slice(resto.indexOf(':') + 1).trim();
        ctx = c;
        break;
      }
    }
    if (!resto) continue;
    const inteira = lerTrecho(sem(resto), ctx);
    if (inteira) {
      achadas.push(inteira);
      continue;
    }
    for (const parte of resto.split(',')) {
      const p = parte.trim();
      if (!p) continue;
      const d = lerTrecho(sem(p), ctx);
      if (d) achadas.push(d);
      else nao.push(p);
    }
  }
  return { defesas: juntarDefesas(defesasVazias(), ...achadas), naoInterpretado: nao };
}

/** "RD 5, RD fogo 10, imune a frio, vulnerável a luz" (para mostrar na tela). */
export function textoDasDefesas(d: Defesas): string {
  const l: string[] = d.rd.map((r) => `RD ${r.tipos.length ? `${r.tipos.map((t) => NOME_TIPO_DANO[t].toLowerCase()).join('/')} ` : ''}${r.valor}${r.exceto.length ? `/${r.exceto.join(', ')}` : ''}`);
  if (d.imunidades.length) l.push(`imune a ${d.imunidades.map((t) => NOME_TIPO_DANO[t].toLowerCase()).join(', ')}`);
  if (d.imuneCriticos) l.push('imune a acertos críticos');
  if (d.vulnerabilidades.length) l.push(`vulnerável a ${d.vulnerabilidades.map((t) => NOME_TIPO_DANO[t].toLowerCase()).join(', ')}`);
  return l.join('; ');
}
