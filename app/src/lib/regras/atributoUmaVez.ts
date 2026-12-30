// O mesmo atributo não se acumula numa característica do personagem (PM, PV, Defesa, dano): vale a maior parcela.
// Nas perícias ele entra uma vez além do atributo-chave, por isso a parcela do atributo-chave não é marcada.
// Livro Básico, "Atributos" (linhas 52640-52652). TypeScript puro.
import type { AtributoId, Parcela } from './tipos';

const SIGLA: Record<AtributoId, string> = { for: 'For', des: 'Des', con: 'Con', int: 'Int', sab: 'Sab', car: 'Car' };

export function semRepetirAtributo(parcelas: readonly Parcela[]): { parcelas: Parcela[]; notas: string[] } {
  const maior = new Map<AtributoId, Parcela>();
  for (const p of parcelas) {
    if (!p.de?.parte) continue;
    const atual = maior.get(p.de.atributo);
    if (!atual || p.de.parte > atual.de!.parte) maior.set(p.de.atributo, p);
  }
  const notas: string[] = [];
  return {
    parcelas: parcelas.map((p) => {
      if (!p.de?.parte || maior.get(p.de.atributo) === p) return p;
      notas.push(`${SIGLA[p.de.atributo]} não soma duas vezes (fica de fora de ${p.rotulo || 'uma parcela'})`);
      const { de: _repetido, ...resto } = p;
      return { ...resto, valor: p.valor - p.de.parte };
    }),
    notas,
  };
}
