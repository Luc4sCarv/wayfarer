// Confere o formato do campo `combate` (usado nos testes e antes de usar magia vinda de fora).
import { TIPOS_DANO } from '../defesas';
import { expressaoValida } from './expressao';
import type { AprimoramentoCombate, CombateMagia, CondicaoMagia, DanoMagia, Efeito, MagiaComCombate } from './tipos';

const CHAVES_EFEITO = ['alvos', 'alcance', 'duracao', 'area', 'resistencia', 'dano', 'dano_se_passar', 'cura', 'pv_temp', 'remove', 'condicoes', 'secundario', 'rajadas', 'projeteis', 'alternativa', 'drena', 'inclui_voce', 'agrava_magia'];
const CHAVES: Record<string, string[]> = {
  manual: ['t', 'troca'],
  soma: ['t', 'dano', 'dano_se_passar', 'alternativa_dano', 'cura', 'pv_temp', 'alvos', 'area_m', 'condicoes', 'remove'],
  muda: ['t', 'alcance', 'duracao', 'alvos', 'restricao', 'mantem_restricao', 'area', 'resistencia', 'condicoes', 'dano', 'tipo_dano', 'pv_temp', 'projeteis', 'remove'],
  substitui: ['t', 'efeito'],
};
const FORMAS = ['esfera', 'cone', 'linha', 'cubo', 'quadrado', 'cilindro', 'nuvem'];

/** Lista de problemas (vazia = formato válido). `condicoes`: ids que existem em condicoes.json. */
export function validarCombate(m: MagiaComCombate, condicoes: ReadonlySet<string>): string[] {
  const e: string[] = [];
  const c = m.combate as CombateMagia | undefined;
  if (!c) return ['sem combate'];
  const expr = (x: unknown) => {
    if (typeof x !== 'string' || !expressaoValida(x)) e.push(`expressão inválida: ${String(x)}`);
  };
  const dano = (l: DanoMagia[] | undefined) => {
    for (const d of l ?? []) {
      expr(d.dados);
      if (!(TIPOS_DANO as readonly string[]).includes(d.tipo)) e.push(`tipo de dano: ${d.tipo}`);
    }
  };
  const cond = (l: CondicaoMagia[] | undefined) => {
    for (const x of l ?? []) {
      if (!condicoes.has(x.id)) e.push(`condição: ${x.id}`);
      if (x.depois && !condicoes.has(x.depois)) e.push(`condição: ${x.depois}`);
      if (!['falha', 'passa', 'sempre'].includes(x.quando)) e.push(`quando: ${x.quando}`);
      if (x.rodadas && x.rodadas !== 'cena') expr(x.rodadas);
    }
  };
  const efeito = (x: Partial<Efeito>) => {
    if (!x.alvos || !['voce', 'criaturas', 'area', 'nenhum'].includes(x.alvos.tipo)) e.push('alvos');
    if (x.area && (!FORMAS.includes(x.area.forma) || !(x.area.m > 0))) e.push('área');
    if (x.resistencia && !['fortitude', 'reflexos', 'vontade'].includes(x.resistencia.pericia)) e.push('perícia de resistência');
    if (x.resistencia && !['anula', 'metade', 'parcial', 'desacredita'].includes(x.resistencia.efeito)) e.push('efeito de resistência');
    dano(x.dano);
    dano(x.dano_se_passar);
    dano(x.alternativa?.dano);
    for (const r of x.rajadas ?? []) (dano(r.dano), cond(r.condicoes));
    if (x.cura) expr(x.cura.dados);
    if (x.pv_temp) expr(x.pv_temp);
    cond(x.condicoes);
    cond(x.secundario?.condicoes);
    for (const id of x.remove?.de ?? []) if (!condicoes.has(id)) e.push(`condição: ${id}`);
  };
  if (!['auto', 'parcial', 'manual'].includes(c.automacao)) e.push('automacao');
  const { automacao: _a, nota: _n, aprimoramentos, sacrificio_pm: _s, agrava_magia: _g, ...base } = c;
  for (const k of Object.keys(base)) if (!CHAVES_EFEITO.includes(k)) e.push(`campo desconhecido: ${k}`);
  efeito(base);
  if (c.automacao === 'parcial' && !c.nota) e.push('parcial sem nota');
  if (!Array.isArray(aprimoramentos) || aprimoramentos.length !== (m.aprimoramentos ?? []).length) return [...e, 'número de aprimoramentos diferente'];
  for (const a of aprimoramentos as AprimoramentoCombate[]) {
    if (!CHAVES[a.t]) {
      e.push(`aprimoramento: ${a.t}`);
      continue;
    }
    for (const k of Object.keys(a)) if (k !== 'sacrificio_pm' && !CHAVES[a.t].includes(k)) e.push(`campo desconhecido no aprimoramento: ${k}`);
    if (a.t === 'substitui') efeito(a.efeito);
    if (a.t === 'soma') {
      for (const d of [...(a.dano ?? []), ...(a.dano_se_passar ?? []), ...(a.alternativa_dano ?? [])]) expr(d.dados);
      if (a.cura) expr(a.cura);
      if (a.pv_temp) expr(a.pv_temp);
      cond(a.condicoes);
    }
    if (a.t === 'muda') {
      dano(a.dano);
      cond(a.condicoes);
    }
  }
  return e;
}
