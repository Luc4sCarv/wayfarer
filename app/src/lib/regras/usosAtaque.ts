// Poder pago por ataque: o botão vale para um ataque só e desliga sozinho depois dele. TypeScript puro.
// O PM sai da ficha ao ligar (emUso.ts); aqui fica o registro do que o ataque gastou, para devolver quando o livro
// só cobra no acerto, quando o mestre recusa ou desfaz o ataque e quando a mesa não responde.
// A ficha pode chegar pela rede: tudo que se lê dela é conferido em `usosDeJson`.
import { semOrfaos, temBase } from './emUso';
import type { Interruptor } from './itensConta';
import type { AtaqueCalculado, Derivados, Ficha, ItemUso, UsoAtaque } from './tipos';

export const LIMITE_USOS = 8;
const FASES = ['pendente', 'usado', 'acertou', 'errou', 'recusado', 'sem-resposta', 'desfeito'] as const;

const ligadosDe = (f: Ficha): string[] => (Array.isArray(f.efeitosLigados) ? f.efeitosLigados : []);
const grupoDe = (chave: string) => /\|g:[^|]+/.exec(chave)?.[0];

/**
 * Os botões por ataque ligados que este ataque gasta: os que mudam esta arma e os que valem para qualquer ataque
 * (o ataque extra com os chifres, por exemplo). O que só vale junto de outra habilidade (Assassinar, Ataque Furtivo)
 * espera por um ataque que a use.
 */
export function gastosNoAtaque(f: Ficha, daArma: readonly Interruptor[] | undefined, todos: readonly Interruptor[], pericia = ''): Interruptor[] {
  const ligados = new Set(ligadosDe(f));
  const vistos = new Map<string, Interruptor>();
  const usa = (id: string) => temBase([...ligados], id);
  // o que vale para um teste da perícia do ataque (Orgulho em Luta) também entrou nele
  for (const b of [...(daArma ?? []), ...todos.filter((b) => b.qualquerAtaque || b.pericias.includes(pericia))]) {
    if (b.porAtaque && ligados.has(b.chave) && (!b.consomeCom || usa(b.consomeCom))) vistos.set(b.chave, b);
  }
  return [...vistos.values()];
}

/** O que o cartão do ataque diz que volta se errar ("1 PM (Golpe Poderoso)"), ou nada. */
export function voltaSeErrar(botoes: readonly Interruptor[]): string {
  const so = botoes.filter((b) => b.soAcerto && b.pm);
  if (!so.length) return '';
  return `${so.reduce((s, b) => s + b.pm!, 0)} PM (${so.map((b) => b.fonte).join(', ')})`.slice(0, 120);
}

/** Desliga os botões gastos e anota o uso na ficha (muda a ficha). `harmonizada`: a habilidade que a arma faz custar menos. */
export function consumirNoAtaque(f: Ficha, botoes: readonly Interruptor[], id: string, arma: string, mesa = false, harmonizada?: { id: string; pmMax: number }): UsoAtaque | null {
  if (!botoes.length) return null;
  const fora = new Set(botoes.map((b) => b.chave));
  const resto = semOrfaos(ligadosDe(f).filter((c) => !fora.has(c)));
  if (resto.length) f.efeitosLigados = resto;
  else delete f.efeitosLigados;
  const uso: UsoAtaque = {
    id, arma: arma.slice(0, 80), fase: mesa ? 'pendente' : 'usado', ...(mesa ? { mesa: true } : {}),
    itens: botoes.slice(0, 10).map((b) => ({
      chave: b.chave, nome: b.fonte, pm: b.pm ?? 0,
      ...(b.soAcerto ? { soAcerto: true } : {}), ...(b.ateAcertar ? { ateAcertar: true } : {}), ...(b.metadeNoAcerto ? { metadeNoAcerto: true } : {}),
      ...(b.grau !== undefined ? { grau: b.grau } : {}),
    })),
  };
  // arma Harmonizada: o botão foi pago cheio ao ligar, e 1 PM volta agora que se sabe a arma (nunca abaixo de 1 PM)
  const alvo = harmonizada ? botoes.slice(0, 10).findIndex((b) => b.peca === `poder:${harmonizada.id}` && (b.pm ?? 0) > 1 && !b.reduzido) : -1;
  if (alvo >= 0) {
    devolver(f, uso.itens[alvo], harmonizada!.pmMax, 1);
    uso.itens[alvo].harmonia = true;
  }
  f.usosAtaque = [...(f.usosAtaque ?? []), uso].slice(-LIMITE_USOS);
  return uso;
}

/** Devolve o PM (ou parte dele) deste item: o atual até o máximo; o que sobrar era temporário. */
function devolver(f: Ficha, i: ItemUso, pmMax: number, quanto = i.pm): void {
  if (!quanto) return;
  const atual = f.pmAtual ?? pmMax;
  const cabe = Math.max(0, Math.min(quanto, pmMax - atual));
  f.pmAtual = atual + cabe;
  if (quanto > cabe) f.pmTemp = (f.pmTemp ?? 0) + (quanto - cabe);
  i.voltou = (i.voltou ?? 0) + quanto;
  i.pm -= quanto;
}

/** O que o livro faz com o que foi pago quando o ataque erra ou acerta. Uma vez só por uso. */
function resolver(f: Ficha, uso: UsoAtaque, acertou: boolean, pmMax: number): void {
  const fase = acertou ? 'acertou' : 'errou';
  if (uso.fase === fase) return;
  for (const i of uso.itens) {
    // Campeão: acertando, volta metade
    if (acertou) {
      if (i.metadeNoAcerto) devolver(f, i, pmMax, Math.floor(i.pm / 2));
    } else if (i.soAcerto) devolver(f, i, pmMax);
    else if (i.ateAcertar && !ligadosDe(f).includes(i.chave)) {
      // Assassinar: errando, continua valendo, já pago
      f.efeitosLigados = [...ligadosDe(f), i.chave];
      if (i.grau !== undefined) f.efeitosGrau = { ...f.efeitosGrau, [i.chave]: i.grau };
    }
  }
  uso.fase = fase;
}

/** O ataque não aconteceu: o botão volta a ficar ligado, já pago; se já ligaram de novo, o PM é que volta. */
function religar(f: Ficha, uso: UsoAtaque, pmMax: number): void {
  for (const i of uso.itens) {
    const grupo = grupoDe(i.chave);
    const ligados = ligadosDe(f);
    if (ligados.includes(i.chave) || (grupo && ligados.some((c) => c.includes(grupo)))) devolver(f, i, pmMax);
    else {
      // o desconto da arma Harmonizada só vale com o ataque dela: o botão volta pelo preço cheio
      if (i.harmonia) {
        if (f.pmTemp) f.pmTemp -= 1;
        else f.pmAtual = Math.max(0, (f.pmAtual ?? pmMax) - 1);
        i.pm += 1;
        if (i.voltou) i.voltou -= 1;
        if (!i.voltou) delete i.voltou;
        delete i.harmonia;
      }
      f.efeitosLigados = [...ligados, i.chave];
      if (i.grau !== undefined) f.efeitosGrau = { ...f.efeitosGrau, [i.chave]: i.grau };
    }
  }
}

/** Rolagem na ficha (sem alvo): gasta o que o ataque usou. O teste de ataque sozinho não passa por aqui. */
export function gastarNaRolagem(f: Ficha, d: Pick<Derivados, 'interruptores' | 'pmMax'>, a: AtaqueCalculado): UsoAtaque | null {
  return consumirNoAtaque(f, gastosNoAtaque(f, a.interruptores, d.interruptores, a.pericia), novoId(), a.nome, false, a.harmonizada ? { id: a.harmonizada, pmMax: d.pmMax.total } : undefined);
}

const novoId = () => `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** Teste de perícia na ficha ou no Diário: gasta o que vale para um teste só (Orgulho, Especialista, Engenhosidade). */
export function gastarNoTeste(f: Ficha, d: Pick<Derivados, 'interruptores'>, pericia: string, nome: string): UsoAtaque | null {
  const ligados = new Set(ligadosDe(f));
  const botoes = d.interruptores.filter((b) => b.porAtaque && ligados.has(b.chave) && b.pericias.includes(pericia));
  if (!botoes.length) return null;
  const uso = consumirNoAtaque(f, botoes, novoId(), nome);
  if (uso) uso.teste = true;
  return uso;
}

/** O que o cartão da mesa diz sobre um ataque meu. Devolve true quando a ficha mudou (muda a ficha). */
export function acertarUso(f: Ficha, id: string, cartao: { estado: string; acertou: boolean | null }, pmMax: number): boolean {
  const uso = f.usosAtaque?.find((u) => u.id === id && u.mesa);
  if (!uso || uso.fase === 'recusado' || uso.fase === 'desfeito') return false;
  const antes = JSON.stringify(uso);
  if (cartao.estado === 'recusado') {
    if (uso.fase !== 'sem-resposta') religar(f, uso, pmMax);
    uso.fase = 'recusado';
  } else {
    // o cartão atrasou e o botão já tinha voltado: o ataque aconteceu, então ele é gasto de novo
    if (uso.fase === 'sem-resposta') {
      const meus = new Set(uso.itens.filter((i) => i.pm).map((i) => i.chave));
      f.efeitosLigados = ligadosDe(f).filter((c) => !meus.has(c));
      if (!f.efeitosLigados.length) delete f.efeitosLigados;
      uso.fase = 'pendente';
    }
    if (cartao.estado === 'desfeito') {
      for (const i of uso.itens) devolver(f, i, pmMax);
      uso.fase = 'desfeito';
    } else if (cartao.acertou !== null) resolver(f, uso, cartao.acertou, pmMax);
    uso.chegou = true;
  }
  return JSON.stringify(uso) !== antes;
}

/** Nenhum cartão chegou (o servidor recusou o envio): o botão volta. */
export function semResposta(f: Ficha, id: string, pmMax: number): boolean {
  const uso = f.usosAtaque?.find((u) => u.id === id && u.mesa);
  if (!uso || uso.fase !== 'pendente' || uso.chegou) return false;
  religar(f, uso, pmMax);
  uso.fase = 'sem-resposta';
  return true;
}

/** Ficha, fora da mesa: não há Defesa para comparar, então quem diz se errou ou acertou é a pessoa. */
export function marcarNaFicha(f: Ficha, id: string, acertou: boolean, pmMax: number): void {
  const uso = f.usosAtaque?.find((u) => u.id === id && !u.mesa && u.fase === 'usado');
  if (uso) resolver(f, uso, acertou, pmMax);
}
export const errouNaFicha = (f: Ficha, id: string, pmMax: number): void => marcarNaFicha(f, id, false, pmMax);

/** Ligar de novo (ou desligar na mão) encerra o aviso do uso anterior. */
export function calarAviso(f: Ficha, chave: string): void {
  for (const u of f.usosAtaque ?? []) for (const i of u.itens) if (i.chave === chave) i.calado = true;
}

export interface AvisoUso {
  texto: string;
  /** ficha: o botão que diz se errou ou acertou, quando isso muda o que se pagou */
  devolver?: { id: string; pm: number; acertou: boolean; rotulo: string };
}

function perguntar(u: UsoAtaque): AvisoUso['devolver'] {
  if (u.mesa || u.fase !== 'usado') return undefined;
  const soma = (f: (i: ItemUso) => number) => u.itens.reduce((s, i) => s + f(i), 0);
  const volta = soma((i) => (i.soAcerto ? i.pm : 0));
  if (volta) return { id: u.id, pm: volta, acertou: false, rotulo: `Errou o ataque: devolver ${volta} PM` };
  if (u.itens.some((i) => i.ateAcertar)) return { id: u.id, pm: 0, acertou: false, rotulo: 'Errou o ataque: continua valendo' };
  const metade = soma((i) => (i.metadeNoAcerto ? Math.floor(i.pm / 2) : 0));
  return metade ? { id: u.id, pm: metade, acertou: true, rotulo: `Acertou: recuperar ${metade} PM` } : undefined;
}

/** Por que o botão desligou (ou voltou) no último ataque em que foi gasto. */
export function avisoDoBotao(f: Ficha, chave: string): AvisoUso | null {
  for (let k = (f.usosAtaque?.length ?? 0) - 1; k >= 0; k--) {
    const u = f.usosAtaque![k];
    const i = u.itens.find((x) => x.chave === chave);
    if (!i) continue;
    if (i.calado) return null;
    const ligado = ligadosDe(f).includes(chave);
    const voltou = i.voltou ? `${i.voltou} PM de volta` : '';
    if (u.fase === 'recusado' || u.fase === 'sem-resposta') {
      const quem = u.fase === 'recusado' ? 'o mestre recusou o ataque' : 'a mesa não respondeu';
      if (voltou) return { texto: `${quem}: ${voltou}` };
      return ligado ? { texto: `${quem}: continua ligado, sem pagar de novo` } : null;
    }
    if (ligado) return u.fase === 'errou' && i.ateAcertar ? { texto: `o ataque com ${u.arma} errou: continua valendo para o próximo` } : null;
    if (u.fase === 'desfeito') return { texto: `ataque desfeito: ${voltou || 'nada a devolver'}` };
    if (u.fase === 'errou' && i.soAcerto) return { texto: `o ataque com ${u.arma} errou: ${voltou || '0 PM de volta'}` };
    if (u.fase === 'acertou' && i.metadeNoAcerto && i.voltou) return { texto: `o ataque com ${u.arma} acertou: ${voltou}` };
    const texto = u.teste ? `desligou: vale para um teste só, usado em ${u.arma}` : `desligou: vale para um ataque só, usado com ${u.arma}`;
    const pergunta = perguntar(u);
    return pergunta ? { texto, devolver: pergunta } : { texto };
  }
  return null;
}

/** Só o que tem o formato certo, com teto de tamanho. */
export function usosDeJson(v: unknown): UsoAtaque[] {
  if (!Array.isArray(v)) return [];
  const inteiro = (n: unknown, max: number) => (Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max ? (n as number) : undefined);
  const texto = (t: unknown, max: number) => (typeof t === 'string' && t.length > 0 && t.length <= max ? t : undefined);
  return v.slice(-LIMITE_USOS).flatMap((u): UsoAtaque[] => {
    const id = texto(u?.id, 64);
    const fase = FASES.find((x) => x === u?.fase);
    if (!id || !fase || !Array.isArray(u.itens)) return [];
    const itens = u.itens.slice(0, 10).flatMap((i: any): ItemUso[] => {
      const chave = texto(i?.chave, 200);
      const pm = inteiro(i?.pm, 999);
      if (!chave || pm === undefined) return [];
      const voltou = inteiro(i.voltou, 999);
      const grau = inteiro(i.grau, 40);
      return [{
        chave, nome: texto(i.nome, 80) ?? '', pm,
        ...(i.soAcerto === true ? { soAcerto: true } : {}), ...(i.ateAcertar === true ? { ateAcertar: true } : {}), ...(i.metadeNoAcerto === true ? { metadeNoAcerto: true } : {}),
        ...(i.harmonia === true ? { harmonia: true } : {}),
        ...(voltou !== undefined ? { voltou } : {}),
        ...(grau !== undefined ? { grau } : {}), ...(i.calado === true ? { calado: true } : {}),
      }];
    });
    if (!itens.length) return [];
    return [{ id, arma: texto(u.arma, 80) ?? '', fase, ...(u.mesa === true ? { mesa: true } : {}), ...(u.chegou === true ? { chegou: true } : {}), ...(u.teste === true ? { teste: true } : {}), itens }];
  });
}
