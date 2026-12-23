// Y7 — relógio dos mapas e peças animados. Um só laço (requestAnimationFrame) para todas as mídias abertas:
// só roda enquanto há mídia animada; respeita "Animar mapas e peças", a qualidade escolhida, o limite de quadros e a janela visível.
// Quando um quadro novo está pronto, o contador `quadroAnimacao` sobe e os canvas (mapa e tokens) redesenham.
import { get, writable } from 'svelte/store';
import { configMesa } from '../configMesa';
import { deveAnimar, intervaloAnimacao, ladoMaxAnimacao } from './midia';
import { limiteDaImagem } from './desempenho';

/** O que o relógio precisa de uma mídia (a implementação fica em `midiaNavegador.ts`). */
export interface Animavel {
  readonly uso: 'mapa' | 'token';
  /** liga/desliga o movimento e define o maior lado do desenho; devolve true se o que se vê mudou */
  ajustar(animar: boolean, ladoMax: number | null): boolean;
  /** avança para o quadro certo no instante `agora` (ms); true se há quadro novo para desenhar */
  passo(agora: number): boolean;
}

/** Sobe a cada quadro novo; os canvas leem em `$quadroAnimacao` para redesenhar. */
export const quadroAnimacao = writable(0);

const ativas = new Set<Animavel>();
let raf = 0;
let ultimo = 0;
let assinatura = '';

const visivel = () => typeof document === 'undefined' || !document.hidden;

/** Reaplica a configuração às mídias (liga/desliga, qualidade). */
function sincronizar(forcar = false): boolean {
  const c = get(configMesa);
  const animar = deveAnimar(c, visivel());
  const sig = `${animar}|${c.qualidadeAnimacao}|${c.resolucao}`;
  if (!forcar && sig === assinatura) return false;
  assinatura = sig;
  let mudou = false;
  for (const m of ativas) mudou = m.ajustar(animar, ladoMaxAnimacao(c, limiteDaImagem(c.resolucao, m.uso))) || mudou;
  return mudou;
}

function laco(t: number) {
  raf = 0;
  if (!ativas.size) return;
  let mudou = sincronizar();
  const c = get(configMesa);
  if (deveAnimar(c, visivel()) && (ultimo === 0 || t - ultimo >= intervaloAnimacao(c) - 2)) {
    ultimo = t;
    for (const m of ativas) mudou = m.passo(t) || mudou;
  }
  if (mudou) quadroAnimacao.update((n) => n + 1);
  raf = requestAnimationFrame(laco);
}

/** Põe a mídia no relógio. Devolve a função que a tira (ao fechar). */
export function registrarAnimavel(m: Animavel): () => void {
  ativas.add(m);
  if (typeof requestAnimationFrame === 'undefined') return () => ativas.delete(m);
  sincronizar(true);
  quadroAnimacao.update((n) => n + 1);
  if (!raf) raf = requestAnimationFrame(laco);
  return () => {
    ativas.delete(m);
    if (!ativas.size && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
      ultimo = 0;
      assinatura = '';
    }
  };
}

if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (ativas.size && sincronizar()) quadroAnimacao.update((n) => n + 1); });

/** Só para testes. */
export const totalAnimaveis = () => ativas.size;
