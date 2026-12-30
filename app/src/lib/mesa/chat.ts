// Chat local da mesa: modelo das mensagens, limite e (de)serialização. TS puro.
import { cartaoDeJson, type CartaoAcao } from './cartaoAcao';
import { comandoRolagem, rolar, separarRotulo, type ModoRolagem, type Rng, type Rolagem } from '../dados';
import { inicialDe } from '../iniciais';
import { mensagemDoChat } from '../textoChat';
import type { RolagemAtaque } from '../rolagens';
import type { ResultadoFicha } from '../rolagensFicha';

export const MAX_MENSAGENS = 200;

interface Base {
  id: string;
  /** ms desde 1970 */
  quando: number;
  autor: string;
}
/** Quem vê a rolagem. Sem rede, tudo aparece no chat local; o valor fica guardado para quando houver rede. */
export type Visibilidade = 'todos' | 'mestre' | 'secreto';
export const ROTULO_VISIBILIDADE: Partial<Record<Visibilidade, string>> = { mestre: 'Para o mestre', secreto: 'Secreta' };
export const rotuloVisibilidade = (v: unknown): string => (typeof v === 'string' ? (ROTULO_VISIBILIDADE as Record<string, string>)[v] ?? '' : '');

/**
 * Sussurro entre duas pessoas da mesa. `deId`/`paraId` são ids de cliente; `paraId` vazio = o mestre.
 * Quem recebe vê `sussurro` preenchido a partir do envelope do servidor (`deId` e `para`).
 */
export interface Sussurro { deId: string; paraId: string; paraNome: string }

export type Mensagem =
  | (Base & { tipo: 'texto'; texto: string; visibilidade?: Visibilidade; sussurro?: Sussurro })
  | (Base & { tipo: 'rolagem'; titulo: string; rolagem: Rolagem; visibilidade?: Visibilidade })
  | (Base & { tipo: 'ataque'; titulo: string; ataque: RolagemAtaque; tipoDano?: string; descricao?: string; visibilidade?: Visibilidade })
  | (Base & { tipo: 'sistema'; texto: string })
  | (Base & { tipo: 'acao'; acao: CartaoAcao });

let contador = 0;
const novoId = (agora: number) => `m${agora.toString(36)}${(contador++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export const limitarMensagens = (l: Mensagem[]): Mensagem[] => (l.length > MAX_MENSAGENS ? l.slice(l.length - MAX_MENSAGENS) : l);

export const chaveChat = (mesaId: string) => `wayfarer-chat-v1-${mesaId}`;

export function chatDeJson(txt: string | null): Mensagem[] {
  if (!txt) return [];
  try {
    const v = JSON.parse(txt);
    if (!Array.isArray(v)) return [];
    const tipos = ['texto', 'rolagem', 'ataque', 'sistema', 'acao'];
    return limitarMensagens(v.filter((m) => m && typeof m.id === 'string' && typeof m.autor === 'string' && Number.isFinite(m.quando) && tipos.includes(m.tipo) && (m.tipo !== 'acao' || cartaoDeJson(m.acao))));
  } catch {
    return [];
  }
}

/** Destaque do primeiro d20 da rolagem: 20 natural = crítico, 1 natural = falha; sem d20 ou outro valor = normal. */
export function estadoDoD20(r: Rolagem): 'normal' | 'critico' | 'falha' {
  for (const t of r.termos) {
    if (t.tipo === 'dados' && t.faces === 20) {
      const v = t.resultados[0];
      return v === 20 ? 'critico' : v === 1 ? 'falha' : 'normal';
    }
  }
  return 'normal';
}

/** Para quem um sussurro pode ir. `id` vazio = o mestre. `outros`: nomes alternativos aceitos em /w (ex.: nome do personagem). */
export interface AlvoSussurro { id: string; nome: string; outros?: string[] }
/** O que o chat sabe para interpretar /w Nome: quem sou eu, se sou o mestre e quem pode receber. */
export interface ContextoSussurro { souMestre: boolean; meuId: string; alvos: AlvoSussurro[] }

const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Palavra sem acento, minúscula e só com letras/números ("[TESTE]" -> "teste"; "***" -> ""). */
const palavra = (t: string) => norm(t).replace(/[^a-z0-9]+/g, '');
const palavras = (t: string) => t.split(/\s+/).map(palavra).filter(Boolean);
/** Tira marcas no começo do nome: "[TESTE] Ana" -> "Ana"; "(GM) Zé" -> "Zé". */
const semMarca = (nome: string) => nome.replace(/^\s*(?:[[({<][^\])}>]*[\])}>]\s*)+/, '');

export type ResultadoAlvo = { tipo: 'um'; alvo: AlvoSussurro; texto: string } | { tipo: 'varios'; alvos: AlvoSussurro[] };

/**
 * Acha o alvo no começo de `resto` ("Ana Maria oi" -> Ana Maria + "oi"). Ignora maiúsculas, acentos, símbolos e
 * marcas no começo do nome ("/w ana" casa com "[TESTE] Ana"). Vale o nome com mais palavras; se dois jogadores
 * empatam, devolve `varios` para o chat pedir o nome completo.
 */
export function acharAlvosSussurro(resto: string, alvos: AlvoSussurro[]): ResultadoAlvo | null {
  const bruto = resto.trim();
  const spans = [...bruto.matchAll(/\S+/g)].map((m) => ({ p: palavra(m[0]), fim: (m.index ?? 0) + m[0].length }));
  let topo = { n: 0, cheio: 0 };
  let achados: { alvo: AlvoSussurro; fim: number }[] = [];
  for (const a of alvos) {
    for (const nome of [a.nome, ...(a.outros ?? [])]) {
      for (const [variante, cheio] of [[nome, 1], [semMarca(nome), 0]] as [string, number][]) {
        const ps = palavras(variante);
        const n = ps.length;
        if (!n || n > spans.length || !ps.every((p, i) => spans[i].p === p)) continue;
        if (n > topo.n || (n === topo.n && cheio > topo.cheio)) { topo = { n, cheio }; achados = []; }
        if (n === topo.n && cheio === topo.cheio && !achados.some((x) => x.alvo === a)) achados.push({ alvo: a, fim: spans[n - 1].fim });
      }
    }
  }
  if (!achados.length) return null;
  if (achados.length > 1) return { tipo: 'varios', alvos: achados.map((x) => x.alvo) };
  return { tipo: 'um', alvo: achados[0].alvo, texto: bruto.slice(achados[0].fim).trim() };
}
/** Versão simples: só devolve quando há um único alvo. */
export function acharAlvoSussurro(resto: string, alvos: AlvoSussurro[]): { alvo: AlvoSussurro; texto: string } | null {
  const r = acharAlvosSussurro(resto, alvos);
  return r?.tipo === 'um' ? { alvo: r.alvo, texto: r.texto } : null;
}

/** Texto sussurrado a `alvo`: o mestre ao jogador (`sussurro`) ou o jogador ao mestre (`visibilidade: mestre`). */
export function mensagemParaAlvo(autor: string, texto: string, alvo: AlvoSussurro, ctx: { souMestre: boolean; meuId: string }, agora = Date.now()): Mensagem {
  const base = { id: novoId(agora), quando: agora, autor, tipo: 'texto' as const, texto: texto.trim() };
  if (!ctx.souMestre || !alvo.id) return { ...base, visibilidade: 'mestre' };
  return { ...base, sussurro: { deId: ctx.meuId, paraId: alvo.id, paraNome: alvo.nome } };
}

export function mensagemTexto(autor: string, texto: string, agora = Date.now()): Mensagem {
  return { id: novoId(agora), quando: agora, autor, tipo: 'texto', texto };
}
export function mensagemRolagem(autor: string, titulo: string, rolagem: Rolagem, agora = Date.now(), visibilidade: Visibilidade = 'todos'): Mensagem {
  return { id: novoId(agora), quando: agora, autor, tipo: 'rolagem', titulo, rolagem, ...(visibilidade !== 'todos' ? { visibilidade } : {}) };
}

/** Rola uma expressão (painel de Dados): card de rolagem ou aviso de erro. */
export function mensagemDeExpressao(autor: string, expr: string, visibilidade: Visibilidade = 'todos', rng: Rng = Math.random, agora = Date.now(), modo?: ModoRolagem): Mensagem {
  const r = rolar(expr, rng, modo);
  if (!r.ok) return { id: novoId(agora), quando: agora, autor, tipo: 'sistema', texto: r.erro };
  return mensagemRolagem(autor, '', r.valor, agora, visibilidade);
}
export function mensagemAtaque(autor: string, titulo: string, ataque: RolagemAtaque, agora = Date.now(), extras: { tipoDano?: string; descricao?: string; visibilidade?: Visibilidade } = {}): Mensagem {
  return { id: novoId(agora), quando: agora, autor, tipo: 'ataque', titulo, ataque, ...extras };
}

/**
 * Interpreta o que o usuário digitou: "/r expr" ou "/roll expr" vira rolagem (ou aviso de erro);
 * qualquer outra coisa é texto comum. Texto vazio => null.
 */
export function mensagemDeEntrada(autor: string, entrada: string, rng: Rng = Math.random, agora = Date.now(), ctx?: ContextoSussurro): Mensagem | null {
  const t = entrada.trim();
  if (!t) return null;
  const aviso = (texto: string): Mensagem => ({ id: novoId(agora), quando: agora, autor, tipo: 'sistema', texto });
  // /gmroll expr: rolagem só para o mestre (e para quem rolou)
  const gm = /^\/gmroll(?:\s+(.*))?$/i.exec(t);
  if (gm) {
    const { expr: e, rotulo } = separarRotulo(gm[1] ?? '');
    const r = rolar(e, rng);
    return r.ok ? mensagemRolagem(autor, rotulo, r.valor, agora, 'mestre') : aviso(r.erro);
  }
  // /w gm texto: sussurro para o mestre; /w Nome texto: o mestre sussurra a um jogador conectado
  const w = /^\/(?:w|whisper)(?:\s+([\s\S]*))?$/i.exec(t);
  if (w) {
    const resto = (w[1] ?? '').trim();
    const gm = /^(?:gm|mestre)(?:\s+([\s\S]*))?$/i.exec(resto);
    if (gm && !ctx?.souMestre) {
      if (!(gm[1] ?? '').trim()) return aviso('Use /w gm mensagem para falar só com o mestre.');
      return { id: novoId(agora), quando: agora, autor, tipo: 'texto', texto: gm[1].trim(), visibilidade: 'mestre' };
    }
    if (ctx?.souMestre) {
      const r = acharAlvosSussurro(resto, ctx.alvos);
      if (r?.tipo === 'varios') return aviso(`Mais de um jogador casa com esse nome (${r.alvos.map((x) => x.nome).join(', ')}). Escreva o nome completo ou use o seletor de destino.`);
      const a = r?.tipo === 'um' ? r : null;
      if (!a) return aviso('Use /w Nome mensagem com o nome de um jogador conectado.');
      if (!a.texto) return aviso(`Escreva a mensagem depois do nome: /w ${a.alvo.nome} mensagem.`);
      return mensagemParaAlvo(autor, a.texto, a.alvo, ctx, agora);
    }
    return aviso(ctx ? 'Só o mestre sussurra a jogadores. Use /w gm mensagem para falar com o mestre.' : 'Use /w gm mensagem para falar só com o mestre.');
  }
  const expr = comandoRolagem(t);
  if (expr === null) return mensagemTexto(autor, t, agora);
  const { expr: e, rotulo } = separarRotulo(expr);
  const r = rolar(e, rng);
  if (!r.ok) return aviso(r.erro);
  return mensagemRolagem(autor, rotulo, r.valor, agora);
}

/** O que veio da janela da ficha é conferido: só "mestre" e "secreto" restringem. */
export const comVisibilidade = (v: unknown): { visibilidade?: Visibilidade } => (v === 'mestre' || v === 'secreto' ? { visibilidade: v } : {});

/**
 * Converte o resultado de uma rolagem da ficha (toast / onrolar) em mensagens do chat.
 * Ataque + dano viram um card de ataque; os demais, um card por linha.
 */
export function mensagensDeResultadoFicha(autor: string, r: ResultadoFicha, agora = Date.now()): Mensagem[] {
  if (typeof r.texto === 'string') return [mensagemTexto(autor, mensagemDoChat({ titulo: r.titulo, texto: r.texto }), agora)];
  const [a, b] = r.linhas;
  if (a && a.rotulo === 'Ataque' && (!b || b.rotulo.startsWith('Dano')) && r.linhas.length <= 2) {
    const d20 = a.rolagem.termos[0]?.tipo === 'dados' ? a.rolagem.termos[0].resultados[0] : 0;
    const critico = a.destaque === 'critico';
    const ataque: RolagemAtaque = { teste: a.rolagem, dano: b?.rolagem ?? null, critico, margem: critico ? d20 : 20, mult: 2, d20, falhaCritica: a.destaque === 'falha' };
    return [mensagemAtaque(autor, r.titulo, ataque, agora, { tipoDano: r.subtitulo && r.subtitulo !== 'ataque' ? r.subtitulo : undefined, ...comVisibilidade(r.visibilidade) })];
  }
  return r.linhas.map((l, i) =>
    mensagemRolagem(autor, r.linhas.length > 1 ? `${r.titulo} — ${l.rotulo}` : r.titulo, l.rolagem, agora + i, comVisibilidade(r.visibilidade).visibilidade),
  );
}

/** Inicial maiúscula do autor, para o avatar do chat ("?" se vazio). */
export const inicialDoAutor = (autor: string): string => inicialDe(autor);
/** Cor do avatar: sempre a mesma para o mesmo nome (matiz derivado do texto). */
export function corDoAutor(autor: string): string {
  let h = 0;
  for (const ch of autor) h = (h * 31 + ch.codePointAt(0)!) % 360;
  return `hsl(${h} 45% 38%)`;
}
/** Hora ("14:05") ou, com `comData`, data e hora ("14/12/2026 14:05"). */
export function horaDaMensagem(quando: number, comData: boolean): string {
  const d = new Date(quando);
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return comData ? `${d.toLocaleDateString('pt-BR')} ${hora}` : hora;
}

/** Histórico guardado do mestre + o que veio da rede: sem repetir ids (vale a versão da rede) e em ordem de horário. */
export function juntarHistorico(salvas: Mensagem[], rede: Mensagem[]): Mensagem[] {
  const ids = new Set(rede.map((m) => m.id));
  return limitarMensagens([...salvas.filter((m) => !ids.has(m.id)), ...rede].sort((a, b) => a.quando - b.quando));
}
