// Rolagem e resultado da magia em cada alvo: resistência, dano com as defesas, cura e condições (TS puro).
// Ordem do livro (~linha 52680, "Ordem"): teste de resistência primeiro (metade arredondada para baixo), RD por último.
import type { Defesas, RD, TipoDano } from '../defesas';
import { rdSeAplica, somarRd } from '../combate';
import { rolar, type Rng } from '../../dados';
import type { ContaCondicoes } from '../condicoesConta';
import type { CondicaoMagia, DanoMagia, Efeito, PericiaResistencia, Resistencia } from './tipos';

/**
 * Acerta a CD; 20 natural sempre passa e 1 natural sempre falha (~linha 51774). Alvo indefeso "falha automaticamente em
 * testes de Reflexos" (Apêndice), mesmo com 20: `conta` é `contaCondicoes(condições do alvo, catálogo, livroARisca do
 * alvo)`, que já vem neutra com a regra desligada.
 */
export function passouNaResistencia(d20: number, total: number, cd: number, pericia: PericiaResistencia, conta: Pick<ContaCondicoes, 'falhaReflexos'>): boolean {
  if (pericia === 'reflexos' && conta.falhaReflexos) return false;
  if (d20 === 20) return true;
  if (d20 === 1) return false;
  return total >= cd;
}

export interface ParteRolada {
  tipo: TipoDano;
  valor: number;
  dados: string;
  nao_letal?: boolean;
}

function rolarTexto(expr: string, rng: Rng): number {
  const r = rolar(expr, rng);
  return r.ok ? r.valor.total : /^\d+$/.test(expr) ? Number(expr) : 0;
}

/** Uma rolagem de dano vale para todos os atingidos. `bonus` entra uma vez, na primeira parte. */
export function rolarDano(dano: readonly DanoMagia[], rng: Rng = Math.random, extras: { bonus?: number; forca?: number } = {}): ParteRolada[] {
  return dano.map((d, i) => {
    let valor = 0;
    const m = /^(\d*)d(\d+)(.*)$/.exec(d.dados);
    if (d.explode && m) {
      // cada dado no valor máximo pedido acrescenta outro dado
      const faces = Number(m[2]);
      let restantes = Number(m[1] || 1);
      for (let n = 0; restantes > 0 && n < 200; n++, restantes--) {
        const v = 1 + Math.floor(rng() * faces);
        valor += v;
        if (v === d.explode) restantes++;
      }
      valor += m[3] ? rolarTexto(m[3].replace('+', ''), rng) : 0;
    } else valor = rolarTexto(d.dados, rng);
    if (d.atributo === 'for') valor += extras.forca ?? 0;
    if (i === 0) valor += extras.bonus ?? 0;
    return { tipo: d.tipo, valor: Math.max(0, valor), dados: d.dados, ...(d.nao_letal ? { nao_letal: true } : {}) };
  });
}

export const rolarValor = rolarTexto;

export interface ContaMagia {
  rolado: number;
  /** depois do teste de resistência */
  aposResistencia: number;
  vulnerabilidade: number;
  rd: number;
  final: number;
  partes: { tipo: TipoDano; valor: number; imune: boolean }[];
}

/** Metade do total, sem perder pontos no arredondamento entre os tipos. */
function metadeDasPartes(valores: number[]): number[] {
  let resta = Math.floor(valores.reduce((s, v) => s + v, 0) / 2);
  return valores.map((v, i) => {
    const x = i === valores.length - 1 ? resta : Math.min(resta, Math.floor(v / 2));
    resta -= x;
    return x;
  });
}

/**
 * Dano num alvo. `passou` = passou no teste (false sem resistência). Com vários tipos (fogo + luz): imunidade e
 * vulnerabilidade por tipo; a RD geral desconta uma vez só; a RD de um tipo só desconta daquele tipo.
 */
export function danoNoAlvo(partes: readonly ParteRolada[], res: Resistencia | undefined, passou: boolean, defesas: Defesas): ContaMagia {
  const brutos = partes.map((p) => Math.max(0, Math.trunc(p.valor)));
  const rolado = brutos.reduce((s, v) => s + v, 0);
  const efeito = passou && res ? (res.dano ?? 'total') : 'total';
  const valores = efeito === 'anula' ? brutos.map(() => 0) : efeito === 'metade' ? metadeDasPartes(brutos) : brutos;
  const aposResistencia = valores.reduce((s, v) => s + v, 0);
  let vulnerabilidade = 0;
  const gerais: RD[] = defesas.rd.filter((r) => !r.tipos.length);
  let porTipo = 0;
  const saida = partes.map((p, i) => {
    const imune = defesas.imunidades.includes(p.tipo);
    let v = imune ? 0 : valores[i];
    if (!imune && defesas.vulnerabilidades.includes(p.tipo)) {
      const x = Math.floor(v / 2);
      vulnerabilidade += x;
      v += x;
    }
    const especificas = defesas.rd.filter((r) => r.tipos.length && rdSeAplica(r, p.tipo, ['magico']));
    const corte = Math.min(v, somarRd(especificas));
    porTipo += corte;
    return { tipo: p.tipo, valor: v - corte, imune };
  });
  let total = saida.reduce((s, p) => s + p.valor, 0);
  const rdGeral = Math.min(total, somarRd(gerais.filter((r) => partes.every((p) => rdSeAplica(r, p.tipo, ['magico'])))));
  total -= rdGeral;
  return { rolado, aposResistencia, vulnerabilidade, rd: porTipo + rdGeral, final: total, partes: saida };
}

/** Qual lista de dano vale para quem passou/falhou. */
export function danoRoladoDe(e: Pick<Efeito, 'dano_se_passar'>, passou: boolean): 'dano' | 'dano_se_passar' {
  return passou && e.dano_se_passar ? 'dano_se_passar' : 'dano';
}

export interface CondicaoAplicada {
  id: string;
  /** rodadas já roladas; null = até o fim da cena (ou sem prazo no texto) */
  rodadas: number | null;
  depois?: string;
  uma_vez_por_cena?: boolean;
}

/** Condições que entram no alvo, conforme o resultado do teste. `imunes`: ids que o alvo não recebe. */
export function condicoesNoAlvo(lista: readonly CondicaoMagia[] | undefined, passou: boolean, rng: Rng = Math.random, imunes: readonly string[] = []): CondicaoAplicada[] {
  const r: CondicaoAplicada[] = [];
  for (const c of lista ?? []) {
    if (c.quando === 'falha' && passou) continue;
    if (c.quando === 'passa' && !passou) continue;
    if (imunes.includes(c.id)) continue;
    const rodadas = !c.rodadas || c.rodadas === 'cena' ? null : rolarTexto(c.rodadas, rng);
    r.push({ id: c.id, rodadas, ...(c.depois ? { depois: c.depois } : {}), ...(c.uma_vez_por_cena ? { uma_vez_por_cena: true } : {}) });
  }
  return r;
}

// ---------- ajuste no teste de resistência ----------
export interface ResistenciaMagia {
  geral: number;
  arcana: number;
  divina: number;
}

/** "resistência a magia +2", "resistência a magia divina +5" no texto de resistências da ameaça. */
export function resistenciaContraMagia(texto: string): ResistenciaMagia | null {
  const r: ResistenciaMagia = { geral: 0, arcana: 0, divina: 0 };
  for (const m of texto.matchAll(/resist[êe]ncia [àa] magia( arcana| divina)? *\+ *(\d+)/gi)) r[(m[1]?.trim().toLowerCase() as 'arcana' | 'divina') || 'geral'] += Number(m[2]);
  return r.geral || r.arcana || r.divina ? r : null;
}

export interface AlvoDoTeste {
  resistenciaMagia?: ResistenciaMagia | null;
  armaduraDeMetal?: boolean;
  /** o token está numa iniciativa ativa */
  emCombate?: boolean;
  /** false = o alvo desmarcou as regras automáticas */
  livro: boolean;
}

export interface AjusteDeResistencia {
  valor: number;
  /** o que entrou na conta */
  motivos: string[];
  /** o que o mestre precisa conferir: o app não sabe se vale */
  lembretes: string[];
}

/** Modificadores que o texto da magia condiciona (Livro Básico); `vale` só quando o app consegue verificar. */
const CONDICIONAIS: Record<string, { valor: number; vale: (a: AlvoDoTeste) => boolean; motivo: string; lembrete: string }> = {
  enfeiticar: { valor: 5, vale: (a) => !!a.emCombate, motivo: 'em combate', lembrete: '+5 se hostil ou em combate' },
  'acalmar-animal': { valor: 5, vale: (a) => !!a.emCombate, motivo: 'em combate', lembrete: '+5 se hostil ou em combate' },
  hipnotismo: { valor: 5, vale: (a) => !!a.emCombate, motivo: 'em combate', lembrete: '+5 se usada em combate' },
  'toque-chocante': { valor: -5, vale: (a) => !!a.armaduraDeMetal, motivo: 'armadura de metal', lembrete: '−5 se usar armadura de metal ou carregar muito metal' },
};

const comSinal = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

export function ajusteDeResistencia(magiaId: string, tradicao: string | null, a: AlvoDoTeste): AjusteDeResistencia {
  const r: AjusteDeResistencia = { valor: 0, motivos: [], lembretes: [] };
  const soma = (valor: number, motivo: string) => {
    if (!a.livro) return void r.lembretes.push(`${comSinal(valor)} ${motivo} (não entra sozinho: alvo fora do livro à risca)`);
    r.valor += valor;
    r.motivos.push(`${comSinal(valor)} ${motivo}`);
  };
  const rm = a.resistenciaMagia;
  if (rm) {
    const v = rm.geral + (tradicao === 'arcana' ? rm.arcana : tradicao === 'divina' ? rm.divina : 0);
    if (v) soma(v, 'resistência a magia');
    if (!tradicao && (rm.arcana || rm.divina)) r.lembretes.push(`${comSinal(rm.arcana || rm.divina)} contra magia ${rm.arcana ? 'arcana' : 'divina'}`);
  }
  const c = CONDICIONAIS[magiaId];
  if (c) {
    if (c.vale(a)) soma(c.valor, c.motivo);
    else r.lembretes.push(c.lembrete);
  }
  return r;
}

/** Armaduras de metal do livro (couro batido leva só rebites). */
export const ARMADURAS_DE_METAL = new Set(['couraca', 'brunea', 'cota-de-malha', 'loriga-segmentada', 'meia-armadura', 'armadura-completa']);
