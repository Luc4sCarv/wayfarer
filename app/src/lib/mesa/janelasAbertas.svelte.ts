// Onde estão as janelas flutuantes abertas sobre o mapa (Combate, Chat flutuante, pedido de iniciativa), em px da área do
// mapa. Quem abre coisas em volta de um token (o submenu) desvia delas.
import { SvelteMap } from 'svelte/reactivity';
import type { Caixa } from './menuTokenAjuda';

export const janelasAbertas = new SvelteMap<string, Caixa>();
