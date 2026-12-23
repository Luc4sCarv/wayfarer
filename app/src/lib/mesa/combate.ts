// Combate (Y9): regras puras do pedido de iniciativa e da barra de turno. Sem UI.
import type { EstadoIniciativa, JogadorOnline } from '../rede/protocolo';
import type { Token } from './tokens';
import type { AmeacaMestre } from './ameacas';
import { rolarIniciativaDaAmeacaCompleta } from './ameacas';
import { contaDaAmeaca } from './combateTela';
import type { Catalogo } from '../regras/tipos';
import type { Rng } from '../dados';

/** O jogador deve ver a janela "Rolar iniciativa": o mestre pediu, o combate não começou e ele ainda não respondeu. */
export function devoRolarIniciativa(e: EstadoIniciativa, meuId: string): boolean {
  return e.pedindo && !e.ativa && !!meuId && !e.entradas.some((x) => x.dono === meuId);
}

/** Jogadores conectados que ainda não responderam ao pedido (o mestre não conta). */
export function faltamResponder(e: EstadoIniciativa, jogadores: readonly JogadorOnline[]): string[] {
  if (!e.pedindo) return [];
  return jogadores.filter((j) => j.papel === 'jogador' && !e.entradas.some((x) => x.dono === j.id)).map((j) => j.resumo?.personagem || j.nome);
}

export interface RolagemAmeaca { token: string; nome: string; valor: number; bonus: number }

/** "Rolar ameaças": uma rolagem para cada token ligado a uma ameaça que ainda não está na iniciativa, pela ficha da ameaça. */
export function rolarAmeacasDosTokens(tokens: readonly Token[], ameacas: readonly AmeacaMestre[], e: EstadoIniciativa, rng: Rng = Math.random, cat?: Catalogo): RolagemAmeaca[] {
  const ja = new Set(e.entradas.map((x) => x.token).filter((t): t is string => !!t));
  const saida: RolagemAmeaca[] = [];
  for (const t of tokens) {
    if (t.ligacao?.tipo !== 'ameaca' || ja.has(t.id)) continue;
    const lig = t.ligacao;
    const am = ameacas.find((a) => a.id === lig.id);
    if (!am) continue;
    // cada token rola com as próprias condições (Surdo: –5 na Iniciativa)
    saida.push({ token: t.id, nome: t.nome, ...rolarIniciativaDaAmeacaCompleta(cat ? contaDaAmeaca(am, t.condicoes, cat).dados : am.dados, rng) });
  }
  return saida;
}

/** Tecla N (sem modificadores, fora de campos): passa o turno. */
export function teclaProximoTurno(e: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean; repeat?: boolean; emCampo: boolean }): boolean {
  return e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && !e.repeat && !e.emCampo;
}
