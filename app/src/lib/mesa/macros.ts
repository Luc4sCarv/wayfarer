// Macros de rolagem (Fase 8.0.7): nome + expressão de dados (a mesma do rolador do chat), salvas por usuário. TS puro.
// Nada de script: só "2d6+3", "1d20+5", "4d6!" etc.
import { doSistema } from '../sistemaAtivo';
import { lerExpressao, rolar, type Rng } from '../dados';
import { mensagemRolagem, type Mensagem, type Visibilidade } from './chat';

export const MAX_MACROS = 60;
const MAX_NOME = 40;
const MAX_EXPR = 80;
const VISIBILIDADES: Visibilidade[] = ['todos', 'mestre', 'secreto'];

export interface Macro {
  id: string;
  nome: string;
  expressao: string;
  visibilidade: Visibilidade;
}

const limpar = (t: string, max: number) => t.replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

/** `null` se estiver tudo certo; senão o motivo. */
export function validarMacro(nome: string, expressao: string): string | null {
  if (!limpar(nome, MAX_NOME)) return 'Dê um nome à macro.';
  const e = limpar(expressao, MAX_EXPR);
  if (!e) return 'Escreva a expressão de dados (ex.: 1d20+5).';
  const r = lerExpressao(e);
  return r.ok ? null : r.erro;
}

export function macrosDeJson(v: unknown): Macro[] {
  if (!Array.isArray(v)) return [];
  const vistos = new Set<string>();
  const saida: Macro[] = [];
  for (const m of v) {
    if (saida.length >= MAX_MACROS) break;
    if (typeof m !== 'object' || m === null) continue;
    const o = m as Record<string, unknown>;
    if (typeof o.id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(o.id) || vistos.has(o.id)) continue;
    if (typeof o.nome !== 'string' || typeof o.expressao !== 'string' || validarMacro(o.nome, o.expressao)) continue;
    vistos.add(o.id);
    saida.push({
      id: o.id,
      nome: limpar(o.nome, MAX_NOME),
      expressao: limpar(o.expressao, MAX_EXPR),
      visibilidade: VISIBILIDADES.includes(o.visibilidade as Visibilidade) ? (o.visibilidade as Visibilidade) : 'todos',
    });
  }
  return saida;
}

function novoId(lista: Macro[]): string {
  const usados = new Set(lista.map((m) => m.id));
  for (let i = 1; ; i++) if (!usados.has(`m${i}`)) return `m${i}`;
}

export type Resultado = { ok: true; lista: Macro[] } | { ok: false; erro: string };

export function criarMacro(lista: Macro[], nome: string, expressao: string, visibilidade: Visibilidade = 'todos'): Resultado {
  const erro = validarMacro(nome, expressao);
  if (erro) return { ok: false, erro };
  if (lista.length >= MAX_MACROS) return { ok: false, erro: `Limite de ${MAX_MACROS} macros.` };
  return { ok: true, lista: [...lista, { id: novoId(lista), nome: limpar(nome, MAX_NOME), expressao: limpar(expressao, MAX_EXPR), visibilidade }] };
}
export function editarMacro(lista: Macro[], id: string, nome: string, expressao: string, visibilidade: Visibilidade): Resultado {
  const erro = validarMacro(nome, expressao);
  if (erro) return { ok: false, erro };
  return { ok: true, lista: lista.map((m) => (m.id === id ? { ...m, nome: limpar(nome, MAX_NOME), expressao: limpar(expressao, MAX_EXPR), visibilidade } : m)) };
}
export const apagarMacro = (lista: Macro[], id: string): Macro[] => lista.filter((m) => m.id !== id);
export function moverMacro(lista: Macro[], id: string, delta: number): Macro[] {
  const de = lista.findIndex((m) => m.id === id);
  const para = Math.min(lista.length - 1, Math.max(0, de + delta));
  if (de < 0 || para === de) return lista;
  const nova = [...lista];
  const [m] = nova.splice(de, 1);
  nova.splice(para, 0, m);
  return nova;
}

/** A mensagem do chat de uma rolagem de macro (o título do card é o nome da macro). */
export function mensagemDeMacro(autor: string, m: Macro, rng: Rng = Math.random, agora = Date.now()): Mensagem {
  const r = rolar(m.expressao, rng);
  if (!r.ok) return { id: `m${agora.toString(36)}x`, quando: agora, autor, tipo: 'sistema', texto: r.erro };
  return mensagemRolagem(autor, m.nome, r.valor, agora, m.visibilidade);
}
/** "2d6+3 = 11" para mostrar ao lado da macro. */
export const resumoDaMensagem = (m: Mensagem): string => (m.tipo === 'rolagem' ? `${m.rolagem.expressao} = ${m.rolagem.total}` : m.tipo === 'sistema' ? m.texto : '');

// ---- armazenamento por usuário ----
type Armazem = Pick<Storage, 'getItem' | 'setItem'>;
export const chaveMacros = (usuario: string) => `${doSistema('wayfarer-macros-v1')}-${(usuario || 'aventureiro').trim().toLowerCase().slice(0, 40)}`;
const padrao = (): Armazem | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};
export function carregarMacros(usuario: string, a: Armazem | null = padrao()): Macro[] {
  try {
    return macrosDeJson(JSON.parse(a?.getItem(chaveMacros(usuario)) ?? '[]'));
  } catch {
    return [];
  }
}
export function salvarMacros(usuario: string, l: Macro[], a: Armazem | null = padrao()): boolean {
  try {
    a?.setItem(chaveMacros(usuario), JSON.stringify(l));
    return !!a;
  } catch {
    return false;
  }
}
