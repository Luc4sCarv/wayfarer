// Fichas de ameaça/NPC do mestre (por mesa): criadas direto no formato `DadosAmeaca` (regras/ameaca.ts, o mesmo bloco da 6.11),
// mais o que o mapa precisa (tamanho, imagem do token, cor). Também: rolagens da ameaça para o chat (com opção oculta)
// e o token ligado à ameaça (PV e PM próprios, copiados). TS puro. Nada daqui vai aos jogadores.
import { nomeTamanho } from '../fichaUi';
import { danoExtra, rolar, rolarDanoComExtra, type Rolagem, type Rng } from '../dados';
import { comSinal } from '../regras/formato';
import { defesasDeJson, tiposDeTexto } from '../regras/defesas';
import { textoDoAtaque, type AtaqueAmeaca, type DadosAmeaca, type HabilidadeAmeaca, type PericiaAmeaca } from '../regras/ameaca';
import { rolarAtaque } from '../rolagens';
import { mensagemAtaque, mensagemRolagem, type Mensagem } from './chat';
import type { Pt } from './geometria';
import { barraNova, categoriaDeTexto, celulasDaCategoria, CELULAS_MAX, COLOSSAL_MIN, COR_AMEACA, ehCategoria, novoToken, type CategoriaTamanho, type Token, type TokenImagem } from './tokens';

export const MAX_AMEACAS = 300;
export const chaveAmeacas = (mesaId: string) => `wayfarer-ameacas-v1-${mesaId}`;

export interface AmeacaMestre {
  id: string;
  /** o bloco de ameaça (6.11); `tipoTamanho` é sempre "tipo + tamanho" */
  dados: DadosAmeaca;
  /** "Humanoide", "Monstro (dragão)"... */
  tipo: string;
  tamanho: CategoriaTamanho;
  /** lado em quadrados quando o tamanho é Colossal (4 ou mais) */
  celulasColossal: number;
  /** retrato do token (no disco do mestre) */
  imagem: TokenImagem | null;
  cor: string;
  /** "Seguir o livro à risca": ausente = ligado (só `false` é guardado) */
  livroARisca?: boolean;
}

const ehObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const txt = (v: unknown, max: number, padrao = '') => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max) : padrao);
const inteiro = (v: unknown, padrao: number, min = -1000, max = 100_000) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : padrao);

export const tipoTamanhoDe = (tipo: string, tamanho: CategoriaTamanho) => `${tipo.trim() || 'Criatura'} ${nomeTamanho(tamanho)}`;

export function dadosVazios(nome = 'Nova ameaça'): DadosAmeaca {
  return {
    nome, nd: 'ND 1', tipoTamanho: 'Monstro Médio', iniciativa: '+0', percepcao: '+0', sentidos: '', defesa: 10,
    fortitude: '+0', reflexos: '+0', vontade: '+0', resistencias: '', pv: 10, deslocamento: '9m (6q)', pm: 0,
    corpoACorpo: [], aDistancia: [], habilidades: [],
    atributos: ['For', 'Des', 'Con', 'Int', 'Sab', 'Car'].map((sigla) => ({ sigla, valor: 0 })),
    pericias: [], equipamentos: [], tesouro: '',
  };
}

export function novaAmeaca(id: string, nome = 'Nova ameaça'): AmeacaMestre {
  return { id, dados: dadosVazios(nome), tipo: 'Monstro', tamanho: 'medio', celulasColossal: 6, imagem: null, cor: COR_AMEACA };
}

/** Garante a coerência: `tipoTamanho` vem de tipo + tamanho; números dentro dos limites. */
export function normalizarAmeaca(a: AmeacaMestre): AmeacaMestre {
  return { ...a, celulasColossal: Math.min(CELULAS_MAX, Math.max(COLOSSAL_MIN, Math.round(a.celulasColossal))), dados: { ...a.dados, tipoTamanho: tipoTamanhoDe(a.tipo, a.tamanho) } };
}

/** Sinal explícito: "8" -> "+8" (o bloco sempre mostra "+8" ou "-1"). */
export function bonusComSinal(t: string): string {
  const n = Number(t.trim().replace('−', '-').replace(/^\+/, ''));
  return Number.isFinite(n) && t.trim() !== '' ? comSinal(Math.trunc(n)) : t.trim();
}
/** "+8" -> 8; inválido -> 0. */
export function bonusNumerico(t: string): number {
  const n = Number(String(t).trim().replace('−', '-').replace(/^\+/, ''));
  return Number.isFinite(n) ? Math.trunc(n) : 0;
}

function ataqueDeJson(v: unknown): AtaqueAmeaca | null {
  if (!ehObj(v)) return null;
  const nome = txt(v.nome, 60).trim();
  if (!nome) return null;
  const bonus = bonusComSinal(txt(v.bonus, 8, '+0')) || '+0';
  const dano = txt(v.dano, 60);
  // ameaça gerada de ficha antes da 0.2 guardou crítico vazio nas armas sem crítico; no livro só a rede é assim
  const critico = txt(v.critico, 12) || (/^rede$/i.test(nome) ? '–' : '');
  const tipoDano = tiposDeTexto(txt(v.tipoDano, 60)).join(', ');
  const extra = ehObj(v.extra) ? danoExtra(v.extra.fixo, v.extra.dados, v.extra.tipoDados) : undefined;
  const pericia = txt(v.pericia, 60).trim();
  const x = { nome, bonus, dano, critico, ...(extra ? { extra } : {}), ...(pericia ? { pericia } : {}) };
  return { ...x, texto: textoDoAtaque(x), ...(tipoDano ? { tipoDano } : {}) };
}
const listaDe = <T>(v: unknown, f: (x: unknown) => T | null, max: number): T[] => (Array.isArray(v) ? v.slice(0, max).flatMap((x) => { const r = f(x); return r ? [r] : []; }) : []);

export function dadosDeJson(v: unknown): DadosAmeaca {
  const base = dadosVazios();
  if (!ehObj(v)) return base;
  const habilidade = (x: unknown): HabilidadeAmeaca | null => (ehObj(x) && txt(x.nome, 80).trim() ? { nome: txt(x.nome, 80).trim(), descricao: txt(x.descricao, 4000) } : null);
  const pericia = (x: unknown): PericiaAmeaca | null => (ehObj(x) && txt(x.nome, 60).trim() ? { nome: txt(x.nome, 60).trim(), bonus: bonusComSinal(txt(x.bonus, 8, '+0')) || '+0' } : null);
  const attrs = Array.isArray(v.atributos) ? v.atributos : [];
  const defesas = defesasDeJson(v.defesas);
  return {
    nome: txt(v.nome, 80, base.nome).trim() || base.nome,
    nd: txt(v.nd, 20, base.nd), tipoTamanho: txt(v.tipoTamanho, 80, base.tipoTamanho),
    iniciativa: bonusComSinal(txt(v.iniciativa, 8, '+0')) || '+0', percepcao: bonusComSinal(txt(v.percepcao, 8, '+0')) || '+0',
    sentidos: txt(v.sentidos, 200), defesa: inteiro(v.defesa, base.defesa, 0, 200),
    fortitude: bonusComSinal(txt(v.fortitude, 8, '+0')) || '+0', reflexos: bonusComSinal(txt(v.reflexos, 8, '+0')) || '+0', vontade: bonusComSinal(txt(v.vontade, 8, '+0')) || '+0',
    resistencias: txt(v.resistencias, 600), ...(defesas ? { defesas } : {}), pv: inteiro(v.pv, base.pv, 0, 100_000), deslocamento: txt(v.deslocamento, 120, base.deslocamento),
    pm: inteiro(v.pm, 0, 0, 100_000),
    corpoACorpo: listaDe(v.corpoACorpo, ataqueDeJson, 20), aDistancia: listaDe(v.aDistancia, ataqueDeJson, 20),
    habilidades: listaDe(v.habilidades, habilidade, 60),
    atributos: base.atributos.map((b, i) => ({ sigla: b.sigla, valor: inteiro(ehObj(attrs[i]) ? attrs[i].valor : undefined, 0, -20, 99) })),
    pericias: listaDe(v.pericias, pericia, 60),
    equipamentos: Array.isArray(v.equipamentos) ? v.equipamentos.map((e) => txt(e, 100).trim()).filter(Boolean).slice(0, 60) : [],
    tesouro: txt(v.tesouro, 600),
  };
}

export function ameacaDeJson(v: unknown): AmeacaMestre | null {
  if (!ehObj(v) || typeof v.id !== 'string' || !v.id || v.id.length > 64) return null;
  const im = ehObj(v.imagem) && typeof v.imagem.arquivo === 'string' && v.imagem.arquivo && typeof v.imagem.id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v.imagem.id)
    ? { arquivo: v.imagem.arquivo, id: v.imagem.id, mime: typeof v.imagem.mime === 'string' && /^image\/[a-z0-9.+-]+$/i.test(v.imagem.mime) ? v.imagem.mime : 'image/webp' }
    : null;
  const dados = dadosDeJson(v.dados);
  const tamanho = ehCategoria(v.tamanho) ? v.tamanho : categoriaDeTexto(dados.tipoTamanho.split(' ').pop() ?? '');
  const tipo = txt(v.tipo, 60, '').trim() || dados.tipoTamanho.replace(new RegExp(`\\s*${nomeTamanho(tamanho)}$`, 'i'), '').trim() || 'Monstro';
  return normalizarAmeaca({
    id: v.id, dados, tipo, tamanho, celulasColossal: inteiro(v.celulasColossal, 6, COLOSSAL_MIN, CELULAS_MAX), imagem: im,
    cor: typeof v.cor === 'string' && /^#[0-9a-f]{6}$/i.test(v.cor) ? v.cor.toLowerCase() : COR_AMEACA,
    ...(v.livroARisca === false ? { livroARisca: false } : {}),
  });
}

export function ameacasDeJson(texto: string | null): AmeacaMestre[] {
  try {
    const v = JSON.parse(texto ?? '');
    const l = Array.isArray(v) ? v : ehObj(v) && Array.isArray(v.ameacas) ? v.ameacas : [];
    const vistos = new Set<string>();
    const saida: AmeacaMestre[] = [];
    for (const x of l) {
      const a = ameacaDeJson(x);
      if (a && !vistos.has(a.id) && saida.length < MAX_AMEACAS) {
        vistos.add(a.id);
        saida.push(a);
      }
    }
    return saida;
  } catch {
    return [];
  }
}
export const ameacasParaJson = (l: AmeacaMestre[]) => JSON.stringify({ versao: 1, ameacas: l });

export function novoIdAmeaca(existentes: readonly string[] = []): string {
  let id = '';
  do id = `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  while (existentes.includes(id));
  return id;
}

// ---------- lista: criar, editar, duplicar, apagar ----------
export function criarAmeaca(l: readonly AmeacaMestre[], id = novoIdAmeaca(l.map((a) => a.id)), nome = 'Nova ameaça'): AmeacaMestre[] {
  return l.length >= MAX_AMEACAS ? [...l] : [...l, novaAmeaca(id, nome)];
}
export function editarAmeaca(l: readonly AmeacaMestre[], a: AmeacaMestre): AmeacaMestre[] {
  return l.map((x) => (x.id === a.id ? normalizarAmeaca(a) : x));
}
/** Cópia profunda logo depois da original, com o nome "X (cópia)". */
export function duplicarAmeaca(l: readonly AmeacaMestre[], id: string, novoId = novoIdAmeaca(l.map((a) => a.id))): AmeacaMestre[] {
  const i = l.findIndex((a) => a.id === id);
  if (i < 0 || l.length >= MAX_AMEACAS) return [...l];
  const o = l[i];
  const copia: AmeacaMestre = normalizarAmeaca({ ...(JSON.parse(JSON.stringify(o)) as AmeacaMestre), id: novoId, dados: { ...(JSON.parse(JSON.stringify(o.dados)) as DadosAmeaca), nome: `${o.dados.nome} (cópia)`.slice(0, 80) } });
  return [...l.slice(0, i + 1), copia, ...l.slice(i + 1)];
}
export const apagarAmeaca = (l: readonly AmeacaMestre[], id: string) => l.filter((a) => a.id !== id);

// ---------- token da ameaça ----------
export const celulasDaAmeaca = (a: AmeacaMestre) => celulasDaCategoria(a.tamanho, a.celulasColossal);

/** Token ligado à ameaça: PV e PM são uma CÓPIA (mexer neles não muda a ficha da ameaça). As barras começam visíveis só ao mestre. */
export function tokenDeAmeaca(a: AmeacaMestre, id: string, p: Pt): Token {
  return novoToken({
    id, x: p.x, y: p.y, nome: a.dados.nome, categoria: a.tamanho, celulas: celulasDaAmeaca(a), cor: a.cor, imagem: a.imagem,
    ligacao: { tipo: 'ameaca', id: a.id }, dono: null,
    barras: { pv: barraNova(a.dados.pv), pm: a.dados.pm > 0 ? barraNova(a.dados.pm) : null },
    visBarras: 'mestre',
  });
}

// ---------- rolagens da ameaça ----------
export interface AtaqueRolavel extends AtaqueAmeaca {
  alcance: 'corpo' | 'distancia';
  bonusNumero: number;
}
export function ataquesRolaveis(d: DadosAmeaca): AtaqueRolavel[] {
  return [
    ...d.corpoACorpo.map((a) => ({ ...a, alcance: 'corpo' as const, bonusNumero: bonusNumerico(a.bonus) })),
    ...d.aDistancia.map((a) => ({ ...a, alcance: 'distancia' as const, bonusNumero: bonusNumerico(a.bonus) })),
  ];
}

/**
 * Mensagens de um ataque da ameaça. Aberta: um card de ataque (teste + dano, com crítico). Oculta: o teste e o dano como
 * rolagens "Para o mestre" (só o mestre vê; os jogadores nem recebem).
 */
export function mensagensDoAtaque(autor: string, a: AtaqueAmeaca, oculto: boolean, rng: Rng = Math.random, agora = Date.now()): Mensagem[] {
  const bonus = bonusNumerico(a.bonus);
  const r = rolarAtaque(bonus, a.dano.trim(), a.critico.trim(), rng, a.extra);
  if (!oculto) return [mensagemAtaque(autor, a.nome, r, agora)];
  const linhas: Mensagem[] = [mensagemRolagem(autor, `${a.nome} (oculto): ataque`, r.teste, agora, 'mestre')];
  if (r.dano) linhas.push(mensagemRolagem(autor, `${a.nome} (oculto): dano${r.critico ? ' (crítico)' : ''}`, r.dano, agora + 1, 'mestre'));
  return linhas;
}

/** O que a aba Ameaças tinha aberto; `pedido` é o último "abrir esta ameaça" já atendido. */
export interface MemoriaAmeacas {
  id: string | null;
  aba: 'ataques' | 'habilidades' | 'magias';
  pedido: number;
  /** o bloco de texto, abaixo das abas, está recolhido */
  blocoFechado?: boolean;
}

/** Só o dano de um ataque (botão "Dano" da tabela). null quando o dano escrito não é uma conta de dados. */
export function mensagemDoDano(autor: string, a: AtaqueAmeaca, oculto: boolean, rng: Rng = Math.random, agora = Date.now()): Mensagem | null {
  const r = rolarDanoComExtra(a.dano.trim(), a.extra, rng);
  if (!r) return null;
  return mensagemRolagem(autor, oculto ? `${a.nome}: dano (oculto)` : `${a.nome}: dano`, r, agora, oculto ? 'mestre' : 'todos');
}

/** Teste de perícia/atributo/iniciativa da ameaça: 1d20 + bônus. */
export function mensagemDoTeste(autor: string, titulo: string, bonus: string, oculto: boolean, rng: Rng = Math.random, agora = Date.now()): Mensagem {
  const r = rolar(`1d20${comSinal(bonusNumerico(bonus))}`, rng);
  const rolagem: Rolagem = r.ok ? r.valor : { expressao: '1d20', termos: [], total: 0 };
  return mensagemRolagem(autor, oculto ? `${titulo} (oculto)` : titulo, rolagem, agora, oculto ? 'mestre' : 'todos');
}

/** Valor de iniciativa de uma ameaça: 1d20 + bônus da ficha. */
export function rolarIniciativaDaAmeaca(d: DadosAmeaca, rng: Rng = Math.random): number {
  const r = rolar(`1d20${comSinal(bonusNumerico(d.iniciativa))}`, rng);
  return r.ok ? r.valor.total : 10;
}

/** Iniciativa da ameaça: o total rolado e o bônus da ficha dela (o bônus desempata, como o bônus de perícia do Livro Básico). */
export function rolarIniciativaDaAmeacaCompleta(d: DadosAmeaca, rng: Rng = Math.random): { valor: number; bonus: number } {
  return { valor: rolarIniciativaDaAmeaca(d, rng), bonus: bonusNumerico(d.iniciativa) };
}

/**
 * Habilidade da ameaça que é magia (aba Magias): o nome antes dos parênteses é o de uma magia do livro (ex.: "Curar
 * Ferimentos (Padrão, 4 PM)"), ou é a linha "Magias"/"Magias conhecidas". `nomes`: nomes das magias, em minúsculas.
 */
export function ehMagiaDaAmeaca(h: { nome: string }, nomes: ReadonlySet<string>): boolean {
  const base = h.nome.split('(')[0].replace(/\*/g, '').trim().toLowerCase();
  return /^magias?( conhecidas)?$/.test(base) || nomes.has(base);
}
