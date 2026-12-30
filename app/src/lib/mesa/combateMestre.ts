// Livro de ações de combate do mestre (TS puro). O app do mestre calcula e decide; cada função devolve o livro novo
// e os efeitos a executar (cartão no chat, dano ao jogador, PV do token). Salvo por campanha: a fila sobrevive ao fechar o app.
import { acertou, aplicarDano, calcularDano, devolver, type ContaDano, type Retirado } from '../regras/combate';
import type { Defesas } from '../regras/defesas';
import { ataqueDeclaradoDeJson, type AtaqueDeclarado } from './combateAtaque';
import type { CartaoAcao } from './cartaoAcao';
import { condicaoDoAtaque } from './emChamas';
import type { Sustento } from '../regras/magias/sustento';
import { magiasSalvas, reenviarMagias, type AcaoMagia, type EfeitoMagiaJogador } from './combateMagia';
import type { Mensagem } from './chat';

/** O que o mestre sabe do alvo (ameaça: ficha da ameaça + barra do token; jogador: ficha completa dele). */
export interface AlvoCombate {
  nome: string;
  /** null = ameaça (ou token sem jogador) */
  jogadorId: string | null;
  defesa: number;
  defesas: Defesas;
  /** a condição que já está na Defesa ("Vulnerável −2") */
  notaDefesa?: string;
  /** Caído: soma à Defesa conforme o ataque */
  caido?: { corpo: number; distancia: number; condicao: string };
  /** PV atual; null = o token não tem PV */
  pv: number | null;
  pvMax: number;
}

export interface PedidoAtaque {
  id: string;
  /** jogador que ataca; null = ameaça do mestre */
  jogadorId: string | null;
  /** nome do atacante */
  nome: string;
  /** identidade do atacante para o "automático" (id do jogador ou da ameaça) */
  atacanteId: string;
  pagina: string;
  /** token alvo */
  alvo: string;
  ataque: AtaqueDeclarado;
  /** token de quem ataca (animação do projétil) */
  atacanteToken?: string;
  /** ameaça escondida: os jogadores não podem saber quem atacou nem com o quê */
  oculto?: boolean;
}

export type EstadoLivro = 'aguardando_mestre' | 'aguardando_jogador' | 'aplicado' | 'recusado' | 'desfeito';

export interface Acao extends PedidoAtaque {
  quando: number;
  estado: EstadoLivro;
  alvoNome: string;
  alvoJogadorId: string | null;
  acerto: boolean | null;
  defesa: number | null;
  /** condições que entraram na Defesa */
  notaDefesa?: string;
  conta: ContaDano | null;
  /** o que saiu do token da ameaça (para desfazer) */
  retirado: Retirado | null;
  /** dano que entrou (no jogador: o valor que ele aceitou) */
  final: number | null;
  ajustado: boolean;
  /** PV do alvo depois da ação (só ameaça) */
  pvDepois: number | null;
  pvMax: number | null;
  /** o jogador ainda não confirmou o desfazer */
  desfazerPendente: boolean;
}

export interface LivroCombate {
  versao: 1;
  acoes: Acao[];
  /** chaves marcadas como "automático"; zeram ao encerrar o combate */
  automaticos: string[];
  tudoAutomatico: boolean;
  /** "mostrar Defesa e PV das ameaças" aos jogadores */
  mostrarAlvo: boolean;
  /** magias lançadas (combateMagia.ts); ausente nos livros salvos antes delas */
  magias?: AcaoMagia[];
}

/** O que vai ao jogador para ele revisar. */
export interface PropostaDano {
  id: string;
  atacante: string;
  /** um dos dois: o ataque ou o efeito da magia */
  ataque?: AtaqueDeclarado;
  magia?: EfeitoMagiaJogador;
  acerto: boolean;
  /** valor calculado pelo mestre (se o jogador aceitar outro, foi ajustado) */
  previsto: number;
  /** o atacante e a arma vão neutros */
  oculto?: boolean;
}

export const ATACANTE_OCULTO = 'Atacante oculto';
export const ATAQUE_OCULTO = 'Ataque oculto';

/** O ataque sem nada que identifique quem atacou: ficam os tipos e os danos (o alvo precisa deles para a conta). */
function ataqueNeutro(a: AtaqueDeclarado): AtaqueDeclarado {
  const r = a.rolagem;
  const d20 = r.ameaca ? 20 : 10;
  return { chave: 'oculto', arma: ATAQUE_OCULTO, dano: '', critico: '', tipos: a.tipos, qualidades: a.qualidades, rolagem: { d20, bonus: 0, total: d20, margem: 20, mult: 2, ameaca: r.ameaca, danoNormal: r.danoNormal, danoCritico: r.danoCritico, detalhe: '', ...(r.parte ? { parte: r.parte } : {}) } };
}

export type Efeito =
  | { tipo: 'cartao'; mensagem: Mensagem }
  | { tipo: 'enviarDano'; jogadorId: string; proposta: PropostaDano }
  | { tipo: 'enviarDesfazer'; jogadorId: string; id: string }
  | { tipo: 'pvToken'; pagina: string; token: string; pv: number }
  /** magia numa ameaça: PV e condições do token (com a marca de quais vieram de magia) */
  | { tipo: 'tokenMagia'; pagina: string; token: string; pv?: number; pmDelta?: number; condicoes?: string[]; condicoesMagia?: string[]; sustentos?: Sustento[] };

export interface Passo {
  livro: LivroCombate;
  efeitos: Efeito[];
}
export type LerAlvo = (pagina: string, token: string) => AlvoCombate | null;

export const MAX_ACOES = 200;
export const chaveCombate = (mesaId: string) => `wayfarer-combate-v1-${mesaId}`;
export const livroVazio = (): LivroCombate => ({ versao: 1, acoes: [], automaticos: [], tudoAutomatico: false, mostrarAlvo: false });

export function livroDeJson(texto: string | null): LivroCombate {
  try {
    const v = JSON.parse(texto ?? '');
    const acoes: Acao[] = Array.isArray(v.acoes)
      ? v.acoes.filter((a: unknown) => !!a && typeof (a as Acao).id === 'string' && typeof (a as Acao).estado === 'string' && ataqueDeclaradoDeJson((a as Acao).ataque))
      : [];
    return {
      versao: 1,
      acoes,
      automaticos: Array.isArray(v.automaticos) ? v.automaticos.filter((s: unknown): s is string => typeof s === 'string') : [],
      tudoAutomatico: v.tudoAutomatico === true,
      mostrarAlvo: v.mostrarAlvo === true,
      ...(Array.isArray(v.magias) ? { magias: magiasSalvas(v.magias) } : {}),
    };
  } catch {
    return livroVazio();
  }
}

/** Mesmo atacante + mesma arma + mesmos modificadores. */
export function chaveAutomatico(p: Pick<PedidoAtaque, 'atacanteId' | 'ataque'>): string {
  const a = p.ataque;
  return JSON.stringify([p.atacanteId, a.chave, a.rolagem.bonus, a.dano, a.critico, a.tipos, a.qualidades, ...(a.rolagem.parte ? [a.rolagem.parte.tipo] : [])]);
}

const emAberto = (a: Acao) => a.estado === 'aguardando_mestre' || a.estado === 'aguardando_jogador' || a.desfazerPendente;

/** Grava a ação; passando do limite, saem as mais antigas já encerradas (nunca a fila pendente). */
function gravar(l: LivroCombate, a: Acao): LivroCombate {
  const i = l.acoes.findIndex((x) => x.id === a.id);
  let acoes = i < 0 ? [...l.acoes, a] : l.acoes.map((x, k) => (k === i ? a : x));
  let sobra = acoes.length - MAX_ACOES;
  if (sobra > 0) acoes = acoes.filter((x) => emAberto(x) || x.id === a.id || sobra-- <= 0);
  return { ...l, acoes };
}

export const acaoDe = (l: LivroCombate, id: string) => l.acoes.find((a) => a.id === id);
export const pendentesDoMestre = (l: LivroCombate) => l.acoes.filter((a) => a.estado === 'aguardando_mestre');

/** A nota do ataque; errando, avisa o que volta (poder que o livro só cobra no acerto). */
const notaDoCartao = (a: Acao, acerto: boolean | null) =>
  [a.ataque.nota, acerto === false && a.ataque.volta ? `errou: volta ${a.ataque.volta}` : ''].filter(Boolean).join('; ').slice(0, 200);

export function cartaoDaAcao(a: Acao): CartaoAcao {
  const r = a.ataque.rolagem;
  const acerto = a.estado === 'aguardando_mestre' || a.estado === 'recusado' ? null : a.acerto;
  const critico = acerto === true && r.ameaca;
  const conta = a.conta && a.defesa !== null ? { defesa: a.defesa, final: a.final ?? a.conta.final, rd: a.conta.rd, vulnerabilidade: a.conta.vulnerabilidade, imune: a.conta.imune, ...(a.notaDefesa ? { nota: a.notaDefesa } : {}) } : null;
  const estado = a.estado === 'aguardando_mestre' || a.estado === 'aguardando_jogador' ? 'pendente' : a.estado;
  return {
    id: a.id,
    estado,
    ...(a.estado === 'aguardando_mestre' ? { aguardando: 'mestre' as const } : a.estado === 'aguardando_jogador' ? { aguardando: 'jogador' as const } : {}),
    atacante: a.nome,
    alvo: a.alvoNome,
    arma: a.ataque.arma,
    tipos: a.ataque.tipos,
    d20: r.d20,
    bonus: r.bonus,
    total: r.total,
    ...(notaDoCartao(a, acerto) ? { nota: notaDoCartao(a, acerto) } : {}),
    acertou: acerto,
    critico,
    dano: critico ? r.danoCritico : r.danoNormal,
    detalhe: critico || !r.ameaca ? r.detalhe : '',
    ...(a.oculto ? { oculto: true } : {}),
    ...(condicaoDoAtaque(a.ataque.chave) ? { condicao: condicaoDoAtaque(a.ataque.chave) } : {}),
    cena: { pagina: a.pagina, alvo: a.alvo, ...(a.atacanteToken ? { de: a.atacanteToken } : {}), ...(a.ataque.projetil ? { projetil: a.ataque.projetil } : {}) },
    ...(a.ajustado ? { ajustado: true } : {}),
    // jogador: a conta é dele, pública; ameaça: tudo que revela as defesas vai em `segredo`
    ...(a.alvoJogadorId ? (conta && acerto !== null ? { conta } : {}) : conta ? { segredo: { ...conta, ...(a.pvDepois !== null ? { pv: a.pvDepois } : {}), ...(a.pvMax !== null ? { pvMax: a.pvMax } : {}) } } : {}),
  };
}

export const mensagemDaAcao = (a: Acao): Mensagem => ({ id: `acao-${a.id}`, quando: a.quando, autor: a.nome, tipo: 'acao', acao: cartaoDaAcao(a) });
const cartao = (a: Acao): Efeito => ({ tipo: 'cartao', mensagem: mensagemDaAcao(a) });
const propostaDe = (a: Acao): Efeito => ({
  tipo: 'enviarDano',
  jogadorId: a.alvoJogadorId!,
  proposta: { id: a.id, atacante: a.oculto ? ATACANTE_OCULTO : a.nome, ataque: a.oculto ? ataqueNeutro(a.ataque) : a.ataque, acerto: true, previsto: a.conta?.final ?? 0, ...(a.oculto ? { oculto: true } : {}) },
});
/** O cartão do momento em que o ataque é resolvido: o único que toca animação. */
const cartaoResolvido = (a: Acao): Efeito => {
  const mensagem = mensagemDaAcao(a);
  // o dano de uma condição não é golpe: não toca animação de ataque
  if (condicaoDoAtaque(a.ataque.chave)) return { tipo: 'cartao', mensagem };
  return { tipo: 'cartao', mensagem: mensagem.tipo === 'acao' ? { ...mensagem, acao: { ...mensagem.acao, animar: true } } : mensagem };
};

function avaliar(a: Acao, alvo: AlvoCombate): Acao {
  const r = a.ataque.rolagem;
  // Caído: –5 contra corpo a corpo, +5 contra à distância (quem voa na animação é o ataque à distância)
  const situacao = alvo.caido ? (a.ataque.projetil ? alvo.caido.distancia : alvo.caido.corpo) : 0;
  const defesa = alvo.defesa + situacao;
  const nota = [alvo.notaDefesa, situacao ? `${alvo.caido!.condicao} ${situacao < 0 ? '−' : '+'}${Math.abs(situacao)}` : ''].filter(Boolean).join(', ');
  const acerto = acertou(r.d20, r.total, defesa);
  const { notaDefesa: _antiga, ...resto } = a;
  return {
    ...resto,
    alvoNome: alvo.nome,
    alvoJogadorId: alvo.jogadorId,
    acerto,
    defesa,
    ...(nota ? { notaDefesa: nota } : {}),
    conta: calcularDano({ rolagem: r, acerto, tipos: a.ataque.tipos, qualidades: a.ataque.qualidades, defesas: alvo.defesas }),
  };
}

function novaAcao(p: PedidoAtaque, alvo: AlvoCombate | null, agora: number): Acao {
  const a: Acao = {
    ...p, quando: agora, estado: 'aguardando_mestre', alvoNome: alvo?.nome ?? '?', alvoJogadorId: alvo?.jogadorId ?? null,
    acerto: null, defesa: null, conta: null, retirado: null, final: null, ajustado: false, pvDepois: null, pvMax: null, desfazerPendente: false,
  };
  return alvo ? avaliar(a, alvo) : a;
}

/** A ação pendente com o alvo como está agora (o mestre pôs ou tirou uma condição antes de confirmar). */
export function reavaliar(a: Acao, lerAlvo: LerAlvo): Acao {
  const alvo = a.estado === 'aguardando_mestre' ? lerAlvo(a.pagina, a.alvo) : null;
  return alvo ? avaliar(a, alvo) : a;
}

/** Um clique: acerto + dano juntos. Só vale para ação aguardando o mestre. */
export function confirmar(l: LivroCombate, id: string, lerAlvo: LerAlvo, automatico = false): Passo {
  const atual = acaoDe(l, id);
  if (!atual || atual.estado !== 'aguardando_mestre') return { livro: l, efeitos: [] };
  const alvo = lerAlvo(atual.pagina, atual.alvo);
  if (!alvo) return recusar(l, id);
  // recalcula: o mestre pode ter corrigido as defesas antes de confirmar
  let a = avaliar(atual, alvo);
  const efeitos: Efeito[] = [];
  if (!a.acerto) a = { ...a, estado: 'aplicado', final: 0 };
  else if (alvo.jogadorId) a = { ...a, estado: 'aguardando_jogador' };
  else {
    const final = a.conta!.final;
    if (alvo.pv === null) a = { ...a, estado: 'aplicado', final };
    else {
      const d = aplicarDano({ atual: alvo.pv, temp: 0 }, alvo.pvMax, final);
      efeitos.push({ tipo: 'pvToken', pagina: a.pagina, token: a.alvo, pv: d.pontos.atual });
      a = { ...a, estado: 'aplicado', final, retirado: d.retirado, pvDepois: d.pontos.atual, pvMax: alvo.pvMax };
    }
  }
  const chave = chaveAutomatico(a);
  const livro = automatico && !l.automaticos.includes(chave) ? { ...l, automaticos: [...l.automaticos, chave] } : l;
  if (a.estado === 'aguardando_jogador') efeitos.push(propostaDe(a));
  efeitos.push(cartaoResolvido(a));
  return { livro: gravar(livro, a), efeitos };
}

export function recusar(l: LivroCombate, id: string): Passo {
  const a = acaoDe(l, id);
  if (!a || a.estado !== 'aguardando_mestre') return { livro: l, efeitos: [] };
  const n: Acao = { ...a, estado: 'recusado' };
  return { livro: gravar(l, n), efeitos: [cartao(n)] };
}

/** Chegou um ataque de jogador. Reenvio (mesmo id) não cria nem aplica nada de novo. */
export function receberPedido(l: LivroCombate, p: PedidoAtaque, lerAlvo: LerAlvo, agora = Date.now()): Passo {
  const ja = acaoDe(l, p.id);
  if (ja) return { livro: l, efeitos: [cartao(ja)] };
  const alvo = lerAlvo(p.pagina, p.alvo);
  const a = novaAcao(p, alvo, agora);
  const livro = gravar(l, a);
  if (!alvo) return recusar(livro, a.id);
  if (l.tudoAutomatico || l.automaticos.includes(chaveAutomatico(p))) return confirmar(livro, a.id, lerAlvo);
  return { livro, efeitos: [cartao(a)] };
}

/** Ataque de uma ameaça do mestre: não pede confirmação. */
export function atacarComAmeaca(l: LivroCombate, p: PedidoAtaque, lerAlvo: LerAlvo, agora = Date.now()): Passo {
  if (acaoDe(l, p.id)) return { livro: l, efeitos: [] };
  const alvo = lerAlvo(p.pagina, p.alvo);
  if (!alvo) return { livro: l, efeitos: [] };
  return confirmar(gravar(l, novaAcao(p, alvo, agora)), p.id, lerAlvo);
}

export interface RespostaDano {
  id: string;
  final: number;
  ajustado: boolean;
  /** resposta a um desfazer */
  desfeito: boolean;
  /** magia: as condições que entraram na ficha */
  condicoes?: string[];
}

export function respostaDoJogador(l: LivroCombate, jogadorId: string, r: RespostaDano): Passo {
  const a = acaoDe(l, r.id);
  if (!a || a.alvoJogadorId !== jogadorId) return { livro: l, efeitos: [] };
  if (r.desfeito) return { livro: gravar(l, { ...a, desfazerPendente: false }), efeitos: [] };
  // o mestre desfez enquanto o jogador aceitava
  if (a.estado === 'desfeito') return { livro: gravar(l, { ...a, desfazerPendente: true }), efeitos: [{ tipo: 'enviarDesfazer', jogadorId, id: a.id }] };
  if (a.estado !== 'aguardando_jogador') return { livro: l, efeitos: [] };
  const n: Acao = { ...a, estado: 'aplicado', final: r.final, ajustado: r.ajustado };
  return { livro: gravar(l, n), efeitos: [cartao(n)] };
}

/** Só o mestre. Desfazer duas vezes não faz nada. */
export function desfazer(l: LivroCombate, id: string, lerAlvo: LerAlvo): Passo {
  const a = acaoDe(l, id);
  if (!a || a.estado === 'desfeito' || a.estado === 'recusado') return { livro: l, efeitos: [] };
  if (a.estado === 'aguardando_mestre') return recusar(l, id);
  const efeitos: Efeito[] = [];
  let n: Acao = { ...a, estado: 'desfeito' };
  if (a.alvoJogadorId) {
    if (a.acerto) {
      n.desfazerPendente = true;
      efeitos.push({ tipo: 'enviarDesfazer', jogadorId: a.alvoJogadorId, id });
    }
  } else if (a.retirado) {
    const alvo = lerAlvo(a.pagina, a.alvo);
    if (alvo && alvo.pv !== null) {
      const d = devolver({ pv: { atual: alvo.pv, temp: 0 }, pm: { atual: 0, temp: 0 } }, a.retirado, alvo.pvMax, 0);
      efeitos.push({ tipo: 'pvToken', pagina: a.pagina, token: a.alvo, pv: d.pv.atual });
      n = { ...n, pvDepois: d.pv.atual };
    }
  }
  efeitos.push(cartao(n));
  return { livro: gravar(l, n), efeitos };
}

/** O que reenviar a um jogador que (re)conectou. Ele reconhece os ids: nada entra duas vezes. */
export function reenviarPendentes(l: LivroCombate, jogadorId: string): Efeito[] {
  return [...reenviarMagias(l, jogadorId), ...l.acoes.flatMap((a): Efeito[] => {
    if (a.alvoJogadorId !== jogadorId) return [];
    if (a.estado === 'aguardando_jogador') return [propostaDe(a)];
    if (a.desfazerPendente) return [{ tipo: 'enviarDesfazer', jogadorId, id: a.id }];
    return [];
  })];
}

/** Encerrar o combate zera os "automáticos". A fila de dano pendente continua. */
export const encerrarCombate = (l: LivroCombate): LivroCombate => (l.automaticos.length ? { ...l, automaticos: [] } : l);
