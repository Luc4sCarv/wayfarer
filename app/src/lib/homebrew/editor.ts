// Ponte para o popup de homebrew (A5): `abrirHomebrew()` abre a biblioteca/editor (HomebrewHost.svelte, montado em main.ts)
// e resolve com a EntradaHb que o usuário escolheu para usar (ou null se fechou). Fila se houver dois pedidos.
import type { EntradaHb, TipoHb } from './modelo';

export interface PedidoHomebrew {
  /** tipo pré-filtrado (o "+" da aba Magias passa 'magia'); ausente = todos */
  tipo?: TipoHb;
  /** true = mostra "Usar" nas entradas (e "Salvar e usar" no editor) e resolve com a escolhida; false = só gerenciar */
  escolher?: boolean;
  /** abre direto o editor desta entrada */
  editarId?: string;
  /** abre direto o editor de uma entrada nova do tipo dado */
  novo?: boolean;
}
type Ouvinte = (p: PedidoHomebrew, resolver: (e: EntradaHb | null) => void) => void;
let ouvinte: Ouvinte | null = null;
const fila: Array<() => void> = [];
let ocupado = false;

export function registrarHomebrew(o: Ouvinte | null) {
  ouvinte = o;
}

export function abrirHomebrew(p: PedidoHomebrew = {}): Promise<EntradaHb | null> {
  return new Promise((fim) => {
    const mostrar = () => {
      ocupado = true;
      const resolver = (e: EntradaHb | null) => {
        fim(e);
        ocupado = false;
        fila.shift()?.();
      };
      if (!ouvinte) return resolver(null);
      ouvinte(p, resolver);
    };
    if (ocupado) fila.push(mostrar);
    else mostrar();
  });
}
