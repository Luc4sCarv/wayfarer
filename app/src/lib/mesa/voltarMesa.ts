import { writable } from 'svelte/store';

/** Botão "← Nome da campanha" da mesa: a mesa registra, a barra de título (TitleBar) desenha no canto superior esquerdo. */
export type VoltarMesa = { rotulo: string; acao: () => void };
export const voltarMesa = writable<VoltarMesa | null>(null);
