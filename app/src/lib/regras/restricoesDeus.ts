// Obrigações e restrições que dá para ver pela ficha: o que o devoto está usando (armadura, escudo, armas na mão).
// Só avisa; o livro dá a penalidade (perda dos PM) ao mestre. TypeScript puro.
import type { Catalogo, Deus, Efeito, Ficha, Passo } from './tipos';

const METAL = new Set(['couraca', 'brunea', 'cota-de-malha', 'loriga-segmentada', 'meia-armadura', 'armadura-completa', 'escudo-pesado']);
/** "ou itens feitos de materiais especiais não metálicos" */
const SEM_METAL = new Set(['madeira-tollon', 'materia-vermelha']);

export function restricoesDoDeus(f: Ficha, cat: Catalogo, deus: Deus | undefined, avisar: (passo: Passo, texto: string) => void): void {
  if (!deus?.efeitos?.length) return;
  const efeito = (tipo: string): Efeito | undefined => deus.efeitos!.find((e) => e.tipo === tipo);
  const lista = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
  const reclama = (o: string) => avisar('divindade', `Devoto de ${deus.nome}: ${o} (perde os PM até o próximo dia).`);
  const vestidas = [f.armadura, f.escudo].flatMap((e) => (e && !e.guardado && cat.armaduras[e.id] ? [{ e, p: cat.armaduras[e.id] }] : []));
  const nasMaos = lista<Ficha['armas'][number]>(f.armas).flatMap((e) => ((e?.empunhada === 1 || e?.empunhada === 2) && cat.armas[e.id] ? [cat.armas[e.id]] : []));
  if (efeito('sem_metal')) {
    for (const { e, p } of vestidas) if (METAL.has(e.id) && !lista<string>(e.mods).some((m) => SEM_METAL.has(m))) reclama(`${p.nome} é de metal`);
  }
  if (efeito('somente_armadura_leve')) for (const { p } of vestidas) if (p.tipo === 'pesada') reclama(`só armadura leve (${p.nome} é pesada)`);
  const armas = efeito('somente_armas');
  if (armas) for (const a of nasMaos) if (!lista<string>(armas.ids).includes(a.id)) reclama(`arma proibida (${a.nome})`);
  const tipos = efeito('proibe_armas_tipo');
  if (tipos) for (const a of nasMaos) if (a.tipo_dano.some((t) => lista<string>(tipos.tipos).includes(t))) reclama(`arma cortante ou perfurante (${a.nome})`);
}

/** Tabela 3-1: Dinheiro Inicial, do 2º ao 20º nível (o 1º é 4d6). */
const DINHEIRO_INICIAL = [300, 600, 1000, 2000, 3000, 5000, 7000, 10000, 13000, 19000, 27000, 36000, 49000, 66000, 88000, 110000, 150000, 200000, 260000];
const tibares = (n: number) => `T$ ${n.toLocaleString('pt-BR')}`;

/**
 * Kallyadranoch: para subir de nível, oferenda de 20% da diferença do dinheiro inicial entre o nível novo e o atual.
 * No 2º nível o dinheiro do 1º é 4d6 (4 a 24), por isso a faixa. null = não há nível novo.
 */
export function oferendaKally(nivelNovo: number): string | null {
  if (nivelNovo < 2 || nivelNovo > 20) return null;
  const depois = DINHEIRO_INICIAL[nivelNovo - 2];
  if (nivelNovo === 2) return `de ${tibares(Math.floor((depois - 24) / 5))} a ${tibares(Math.floor((depois - 4) / 5))}`;
  return tibares((depois - DINHEIRO_INICIAL[nivelNovo - 3]) / 5);
}
