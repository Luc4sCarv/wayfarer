// Tema do bloco de ameaça (o resumo que se vê no menu, na mesa e em "Ver como ameaça"). Uma preferência só deste computador.
import { doSistema } from '../sistemaAtivo';
import { writable } from 'svelte/store';

export type TemaAmeaca = 'app' | 'escuro' | 'claro' | 'pergaminho';
export const CH_TEMA_AMEACA = doSistema('wayfarer-tema-ameaca-v1');
export const TEMAS_AMEACA: { id: TemaAmeaca; rotulo: string }[] = [
  { id: 'escuro', rotulo: 'Escuro com vermelho' },
  { id: 'app', rotulo: 'Seguir o app' },
  { id: 'claro', rotulo: 'Claro' },
  { id: 'pergaminho', rotulo: 'Pergaminho' },
];
/** fundo de cada tema (o mesmo do CSS de BlocoAmeaca): serve para garantir o contraste da cor da ameaça */
export const FUNDO_AMEACA = { escuro: '#17171a', claro: '#ffffff', pergaminho: '#efe6cf' } as const;

/** o tema escuro escreve em vermelho; os outros usam a cor da ameaça (ou da ficha) */
export const VERMELHO_AMEACA = '#e8645f';

export const temaAmeacaDe = (v: unknown): TemaAmeaca => TEMAS_AMEACA.find((t) => t.id === v)?.id ?? 'escuro';

const ler = (): TemaAmeaca => {
  try {
    return temaAmeacaDe(localStorage.getItem(CH_TEMA_AMEACA));
  } catch {
    return 'escuro';
  }
};
export const temaAmeaca = writable<TemaAmeaca>(ler(), (set) => {
  set(ler());
  if (typeof window === 'undefined') return;
  const f = (e: StorageEvent) => (e.key === null || e.key === CH_TEMA_AMEACA) && set(ler());
  window.addEventListener('storage', f);
  return () => window.removeEventListener('storage', f);
});
export function escolherTemaAmeaca(t: TemaAmeaca) {
  try {
    localStorage.setItem(CH_TEMA_AMEACA, t);
  } catch {
    /* ignora */
  }
  temaAmeaca.set(t);
}
