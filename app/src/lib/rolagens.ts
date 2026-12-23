// Rolagens ligadas à ficha: teste de perícia e ataque (com crítico). TS puro.
import { multiplicarDados, rolar, type Resultado, type Rng, type Rolagem } from './dados';

const comSinal = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

/** 1d20 + total da perícia. */
export function rolarPericia(bonus: number, rng: Rng = Math.random): Rolagem {
  const r = rolar(`1d20${comSinal(Math.trunc(bonus))}`, rng);
  if (!r.ok) throw new Error(r.erro);
  return r.valor;
}

/** "19/x3" -> {margem:19, mult:3}; "x2" -> {20,2}; "19" (como o livro escreve) -> {19,2}; "—" (sem crítico) -> {20,2}. */
export function lerCritico(texto: string): { margem: number; mult: number } {
  const so = /^(1\d|20)$/.exec(texto.trim());
  if (so) return { margem: Number(so[1]), mult: 2 };
  const m = /^(?:(\d+)\/)?x(\d+)$/.exec(texto.trim());
  return m ? { margem: m[1] ? Number(m[1]) : 20, mult: Number(m[2]) } : { margem: 20, mult: 2 };
}

export interface RolagemAtaque {
  teste: Rolagem;
  /** null se o dano da arma não for uma expressão de dados (ex.: "—"). */
  dano: Rolagem | null;
  critico: boolean;
  margem: number;
  mult: number;
  d20: number;
  /** 1 natural no d20 */
  falhaCritica: boolean;
}

/**
 * Teste de ataque (1d20 + bônus) e dano. Crítico quando o d20 natural >= margem de ameaça:
 * os dados de dano são multiplicados (1d8+3 x2 = 2d8+3); bônus fixos não multiplicam (Livro Básico, Combate).
 */
export function rolarAtaque(bonus: number, dano: string, criticoTexto: string, rng: Rng = Math.random): RolagemAtaque {
  const teste = rolarPericia(bonus, rng);
  const d20 = teste.termos[0].tipo === 'dados' ? teste.termos[0].resultados[0] : 0;
  const { margem, mult } = lerCritico(criticoTexto);
  const sem = criticoTexto.trim() === '—';
  const critico = !sem && d20 >= margem;
  const expr = critico ? multiplicarDados(dano, mult) : dano;
  const r: Resultado<Rolagem> = rolar(expr, rng);
  return { teste, dano: r.ok ? r.valor : null, critico, margem, mult, d20, falhaCritica: d20 === 1 };
}

const ROTULO_DANO: Record<string, string> = { perfuracao: 'Perfuração', corte: 'Corte', impacto: 'Impacto', fogo: 'Fogo', frio: 'Frio', eletricidade: 'Eletricidade', acido: 'Ácido', luz: 'Luz', trevas: 'Trevas', psiquico: 'Psíquico', essencia: 'Essência', mental: 'Mental' };

/** "corte, perfuracao" ou "corte/perfuracao" -> "Corte ou Perfuração". */
export function rotuloTipoDano(txt: string): string {
  const cap = (s: string) => ROTULO_DANO[s] ?? s.charAt(0).toUpperCase() + s.slice(1);
  return txt
    .split(/s*[,/]s*/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map(cap)
    .join(' ou ');
}

/** Descrição de arma digna de mostrar: os JSONs trazem só um resumo gerado ("Tabela 3-3: ..."), que é ignorado. */
export function descricaoUtil(txt: string | undefined): string | undefined {
  const t = txt?.trim();
  return t && !/^Tabela\s/i.test(t) ? t : undefined;
}
