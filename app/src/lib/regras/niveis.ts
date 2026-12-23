// Níveis de personagem e de classe (multiclasse). TypeScript puro.
// Linhas do livro (Referencia_Tormenta20.md): Tabela 1-4 e "Subindo de Nível" ~17722-17800, multiclasse ~17775-17800.
import type { Catalogo, Ficha, NivelClasse } from './tipos';

export const NIVEL_MAX = 20;

export function nivelPorXp(xp: number, tabela: Catalogo['xpPorNivel']): number {
  let nivel = 1;
  for (const l of tabela) if (xp >= l.xp) nivel = l.nivel;
  return nivel;
}

const limitar = (n: number) => Math.min(NIVEL_MAX, Math.max(1, Math.trunc(n)));

/** Níveis (por classe) da ficha, já saneados: sem repetição, ≥ 1, a classe do 1º nível primeiro. Vazio = ficha sem o campo. */
export function niveisSalvos(f: Pick<Ficha, 'classeId' | 'niveisClasse'>): NivelClasse[] {
  const mapa = new Map<string, number>();
  for (const e of f.niveisClasse ?? []) {
    if (!e || typeof e.classe !== 'string' || !e.classe || !Number.isFinite(e.nivel) || Math.trunc(e.nivel) < 1) continue;
    mapa.set(e.classe, (mapa.get(e.classe) ?? 0) + Math.trunc(e.nivel));
  }
  if (!mapa.has(f.classeId)) return [];
  const principal = { classe: f.classeId, nivel: mapa.get(f.classeId)! };
  mapa.delete(f.classeId);
  return [principal, ...[...mapa].map(([classe, nivel]) => ({ classe, nivel }))];
}

/** Nível do personagem: nível manual (se houver) > soma dos níveis por classe (se a ficha os tem) > XP. */
export function nivelTotal(f: Pick<Ficha, 'xp' | 'nivelManual' | 'classeId' | 'niveisClasse'>, tabela: Catalogo['xpPorNivel']): number {
  if (f.nivelManual !== null && f.nivelManual !== undefined) return limitar(f.nivelManual);
  const lista = niveisSalvos(f);
  if (lista.length) return limitar(lista.reduce((s, e) => s + e.nivel, 0));
  return limitar(nivelPorXp(f.xp, tabela));
}

/**
 * Níveis por classe que somam exatamente `nivel`. Ficha sem `niveisClasse` (ou com nível manual diferente da soma):
 * tudo (ou o que sobra) vai para a classe do 1º nível; sobras de outras classes são cortadas a partir da última.
 */
export function niveisEfetivos(f: Pick<Ficha, 'classeId' | 'niveisClasse'>, nivel: number): NivelClasse[] {
  const lista = niveisSalvos(f);
  if (!lista.length) return [{ classe: f.classeId, nivel }];
  const outros = lista.slice(1).map((e) => ({ ...e }));
  let sobra = outros.reduce((s, e) => s + e.nivel, 0) - (nivel - 1);
  for (let i = outros.length - 1; i >= 0 && sobra > 0; i--) {
    const t = Math.min(outros[i].nivel, sobra);
    outros[i].nivel -= t;
    sobra -= t;
  }
  const resto = outros.filter((e) => e.nivel > 0);
  return [{ classe: f.classeId, nivel: nivel - resto.reduce((s, e) => s + e.nivel, 0) }, ...resto];
}

/** Patamar de jogo (p. 35): iniciante 1-4, veterano 5-10, campeão 11-16, lenda 17-20. */
export const patamar = (n: number) => (n <= 4 ? 1 : n <= 10 ? 2 : n <= 16 ? 3 : 4);

/** Níveis (de classe) em que a classe concede "poder de <classe>" até `nivel` (tabela de cada classe). */
export function niveisDePoder(progressao: { nivel: number; texto: string }[], nivel: number): number[] {
  return progressao.filter((l) => l.nivel <= nivel && /poder de \p{L}+/iu.test(l.texto)).map((l) => l.nivel);
}

/** Um poder de classe a que o nível dá direito. `indice` é a posição em Ficha.poderesClasse (-1 = ainda não escolhido). */
export interface SlotPoder {
  classe: string;
  /** nível de classe em que o poder é concedido */
  nivelPoder: number;
  indice: number;
}

/** Índices de Ficha.poderesClasse que pertencem à classe (entrada sem `classe` = classe do 1º nível). */
export function indicesDaClasse(f: Pick<Ficha, 'classeId' | 'poderesClasse'>, classe: string): number[] {
  const r: number[] = [];
  f.poderesClasse.forEach((p, i) => {
    if ((p.classe ?? f.classeId) === classe) r.push(i);
  });
  return r;
}

export function slotsDePoder(f: Pick<Ficha, 'classeId' | 'poderesClasse'>, cat: Catalogo, niveis: NivelClasse[]): SlotPoder[] {
  const saida: SlotPoder[] = [];
  for (const n of niveis) {
    const c = cat.classes[n.classe];
    if (!c) continue;
    const idx = indicesDaClasse(f, n.classe);
    niveisDePoder(c.progressao, n.nivel).forEach((nivelPoder, k) => saida.push({ classe: n.classe, nivelPoder, indice: idx[k] ?? -1 }));
  }
  return saida;
}

/** Define o k-ésimo poder de classe de uma classe (cria as entradas que faltam). Use dentro de um estado reativo ou numa cópia. */
export function definirSlotClasse(f: Pick<Ficha, 'classeId' | 'poderesClasse'>, classe: string, k: number, id: string, atributo?: Ficha['poderesClasse'][number]['atributo']) {
  let idx = indicesDaClasse(f, classe);
  while (idx.length <= k) {
    f.poderesClasse.push(classe === f.classeId ? { id: '' } : { id: '', classe });
    idx = indicesDaClasse(f, classe);
  }
  const atual = f.poderesClasse[idx[k]];
  const novo: Ficha['poderesClasse'][number] = { ...atual, id };
  if (id === 'aumento-de-atributo') novo.atributo = atributo ?? atual.atributo ?? 'for';
  else delete novo.atributo;
  f.poderesClasse[idx[k]] = novo;
}

export function definirAtributoSlot(f: Pick<Ficha, 'classeId' | 'poderesClasse'>, classe: string, k: number, atributo: NonNullable<Ficha['poderesClasse'][number]['atributo']>) {
  const idx = indicesDaClasse(f, classe)[k];
  if (idx !== undefined) f.poderesClasse[idx] = { ...f.poderesClasse[idx], atributo };
}

// ---------- validação de campos lidos de JSON ----------

export function niveisClasseValido(v: unknown): NivelClasse[] | null {
  if (!Array.isArray(v)) return null;
  const r: NivelClasse[] = [];
  for (const x of v) {
    if (x && typeof x === 'object' && typeof (x as NivelClasse).classe === 'string' && Number.isInteger((x as NivelClasse).nivel) && (x as NivelClasse).nivel >= 1 && (x as NivelClasse).nivel <= NIVEL_MAX) {
      r.push({ classe: (x as NivelClasse).classe, nivel: (x as NivelClasse).nivel });
    }
  }
  return r.length ? r : null;
}
