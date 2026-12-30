// O ícone que a ferramenta Ícones vai pôr, e o que ela lembra entre um uso e outro.
import { predioPorId } from './arte/predios';

export interface EscolhaDeIcone {
  simbolo: string;
  variante: number;
  tamanho: number;
  giro: number;
  espelho: boolean;
  cor?: string;
  /** "Meus ícones" */
  imagem?: string;
}

export const ESCOLHA_INICIAL: EscolhaDeIcone = { simbolo: 'cidade', variante: 0, tamanho: 88, giro: 0, espelho: false };

const GRANDES: Record<string, number> = { capital: 124, cidade: 88, castelo: 88, fortaleza: 80, vulcao: 100, montanha: 96, rosa: 170, dragao: 96, kraken: 90, faixa: 140, bosque: 84 };
/** o tamanho com que cada ícone entra (o resto se ajusta no controle) */
export const tamanhoDoIcone = (id: string) => predioPorId.get(id)?.lado ?? GRANDES[id] ?? 64;

const CHAVE = 'mapa-icones-recentes';
export function lerRecentes(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(CHAVE) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 8) : [];
  } catch {
    return [];
  }
}
export function guardarRecente(lista: readonly string[], id: string): string[] {
  if (lista[0] === id) return [...lista];
  // quem já está na lista não troca de lugar, para os botões não dançarem embaixo do mouse
  const nova = lista.includes(id) ? [...lista] : [id, ...lista].slice(0, 8);
  try {
    localStorage.setItem(CHAVE, JSON.stringify(nova));
  } catch {
    /* sem espaço: só não lembra */
  }
  return nova;
}
