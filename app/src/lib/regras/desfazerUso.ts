// "Desfazer" do "Usar" fora da mesa: guarda só os campos que o uso mudou e os devolve, enquanto ninguém mexer neles.
import type { Ficha } from './tipos';

export interface FotoDoUso {
  /** como cada campo mudado estava antes (ausente = não existia) */
  antes: Record<string, unknown>;
  /** como ficou depois do uso, para saber se ainda dá para voltar */
  depois: Record<string, string>;
}

const texto = (v: unknown) => JSON.stringify(v) ?? '';

/** Compara a ficha antes e depois de um uso. null = o uso não mudou nada. */
export function fotoDoUso(antes: Ficha, depois: Ficha): FotoDoUso | null {
  const a = antes as unknown as Record<string, unknown>;
  const d = depois as unknown as Record<string, unknown>;
  const foto: FotoDoUso = { antes: {}, depois: {} };
  for (const k of new Set([...Object.keys(a), ...Object.keys(d)])) {
    if (texto(a[k]) === texto(d[k])) continue;
    foto.antes[k] = a[k] === undefined ? undefined : JSON.parse(texto(a[k]));
    foto.depois[k] = texto(d[k]);
  }
  return Object.keys(foto.depois).length ? foto : null;
}

/** Nada do que o uso mudou foi mexido depois (senão, voltar apagaria a mudança nova). */
export const podeDesfazerUso = (f: Ficha, foto: FotoDoUso): boolean =>
  Object.entries(foto.depois).every(([k, v]) => texto((f as unknown as Record<string, unknown>)[k]) === v);

export function desfazerUso(f: Ficha, foto: FotoDoUso): boolean {
  if (!podeDesfazerUso(f, foto)) return false;
  const alvo = f as unknown as Record<string, unknown>;
  for (const [k, v] of Object.entries(foto.antes)) {
    if (v === undefined) delete alvo[k];
    else alvo[k] = JSON.parse(texto(v));
  }
  return true;
}
