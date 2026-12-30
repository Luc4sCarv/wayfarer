// Em Chamas (~linha 79767): "No início de seus turnos, sofre 1d6 pontos de dano de fogo." A mesa só oferece ao
// mestre rolar e aplicar; nunca sozinha. O dano passa pelo mesmo caminho de um ataque: RD e imunidade a fogo do alvo,
// revisão do jogador antes de entrar na ficha, cartão no chat e Desfazer.
import { rolar, detalheCurto, type Rng } from '../dados';
import type { AtaqueDeclarado } from './combateAtaque';

export const EM_CHAMAS = 'em-chamas';
export const DADO_DAS_CHAMAS = '1d6';
const PREFIXO = 'condicao:';

/** A condição que causou este dano ('' = é um ataque de verdade). */
export const condicaoDoAtaque = (chave: string): string => (chave.startsWith(PREFIXO) ? chave.slice(PREFIXO.length) : '');

/** O dano das chamas no formato de um ataque que não pode errar (e não faz crítico). */
export function ataqueDeChamas(rng: Rng = Math.random): AtaqueDeclarado {
  const r = rolar(DADO_DAS_CHAMAS, rng);
  if (!r.ok) throw new Error(r.erro);
  return {
    chave: PREFIXO + EM_CHAMAS,
    arma: 'Em Chamas',
    dano: DADO_DAS_CHAMAS,
    critico: '',
    tipos: ['fogo'],
    qualidades: [],
    rolagem: { d20: 20, bonus: 0, total: 20, margem: 20, mult: 2, ameaca: false, danoNormal: r.valor.total, danoCritico: null, detalhe: detalheCurto(r.valor, 80) },
  };
}
