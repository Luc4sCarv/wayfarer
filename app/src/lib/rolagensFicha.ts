// Rolagens disparadas pela ficha (atributo, perícia, ataque, dano), no formato entregue ao toast ou a `onrolar`. TS puro.
import { rolar, type Rng, type Rolagem } from './dados';
import { rolarAtaque, rolarPericia, rotuloTipoDano } from './rolagens';
import type { AtaqueCalculado } from './regras/tipos';

export interface LinhaRolagem {
  rotulo: string;
  rolagem: Rolagem;
  /** d20 natural na margem de ameaça (verde) ou 1 natural (vermelho) */
  destaque?: 'critico' | 'falha';
}
export interface ResultadoFicha {
  titulo: string;
  subtitulo?: string;
  linhas: LinhaRolagem[];
  /** ataque completo da ficha: a chave dele (a mesa entra na mira em vez de só mostrar a rolagem) */
  ataque?: string;
  /** magia a lançar na mesa (o id dela): abre os aprimoramentos e a mira */
  magia?: string;
  /** texto para o chat (poder ou magia), sem rolagem: `linhas` vazio */
  texto?: string;
}

const d20De = (r: Rolagem) => (r.termos[0]?.tipo === 'dados' ? r.termos[0].resultados[0] : 0);

/** 1d20 + total (atributo ou perícia). */
export function rolarTeste(titulo: string, total: number, rng: Rng = Math.random): ResultadoFicha {
  const r = rolarPericia(total, rng);
  const d20 = d20De(r);
  return { titulo, linhas: [{ rotulo: 'Teste', rolagem: r, ...(d20 === 20 ? { destaque: 'critico' as const } : d20 === 1 ? { destaque: 'falha' as const } : {}) }] };
}

/** Ataque completo: teste e dano (com crítico, igual ao Diário da mesa). */
export function rolarAtaqueFicha(a: AtaqueCalculado, rng: Rng = Math.random): ResultadoFicha {
  const r = rolarAtaque(a.teste.total, a.dano, a.critico, rng);
  const linhas: LinhaRolagem[] = [{ rotulo: 'Ataque', rolagem: r.teste, ...(r.critico ? { destaque: 'critico' as const } : r.falhaCritica ? { destaque: 'falha' as const } : {}) }];
  if (r.dano) linhas.push({ rotulo: r.critico ? 'Dano (crítico)' : 'Dano', rolagem: r.dano });
  return { titulo: a.nome, subtitulo: rotuloTipoDano(a.tipoDano) || undefined, linhas, ataque: a.chave };
}

/** Só o teste de ataque (crítico marcado pela margem da arma). */
export function rolarSoAtaque(a: AtaqueCalculado, rng: Rng = Math.random): ResultadoFicha {
  const r = rolarAtaque(a.teste.total, a.dano, a.critico, rng);
  return { titulo: a.nome, subtitulo: 'ataque', linhas: [{ rotulo: 'Ataque', rolagem: r.teste, ...(r.critico ? { destaque: 'critico' as const } : r.falhaCritica ? { destaque: 'falha' as const } : {}) }] };
}

/** Só o dano (normal, sem crítico). Devolve null se o dano da arma não for uma expressão de dados. */
export function rolarSoDano(a: AtaqueCalculado, rng: Rng = Math.random): ResultadoFicha | null {
  const r = rolar(a.dano, rng);
  if (!r.ok) return null;
  return { titulo: a.nome, subtitulo: rotuloTipoDano(a.tipoDano) || 'dano', linhas: [{ rotulo: 'Dano', rolagem: r.valor }] };
}
