// Registro das animações (cópia de assets-helena/animacoes, versões aceitas). Cada componente é carregado só quando
// vai tocar (import dinâmico). O combate usa as físicas, o crítico e o erro; as de magia ficam para a fase de magias.
import type { Component } from 'svelte';
import mapaMagias from './mapa-magias.json';
import type { CartaoAcao } from '../mesa/cartaoAcao';
import type { TipoDano } from '../regras/defesas';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ComponenteAnim = Component<any>;
const MODULOS = import.meta.glob<{ default: ComponenteAnim }>('./v3/Anim*.svelte');

export const NOMES_ANIMACOES: string[] = Object.keys(MODULOS).map((k) => k.slice('./v3/'.length, -'.svelte'.length));

export async function carregarAnimacao(nome: string): Promise<ComponenteAnim | null> {
  const m = MODULOS[`./v3/${nome}.svelte`];
  return m ? (await m()).default : null;
}

/** A animação base de cada forma de magia do mapa. */
export const BASE_DA_FORMA: Record<string, string> = {
  setas: 'AnimSetas',
  projetil: 'AnimProjetil',
  raio: 'AnimRaio',
  linha: 'AnimLinha',
  cone: 'AnimCone',
  explosao: 'AnimExplosao',
  'area-chao': 'AnimAreaChao',
  coluna: 'AnimColuna',
  toque: 'AnimToque',
  cura: 'AnimCura',
  aura: 'AnimAura',
  mental: 'AnimMental',
};

export interface MagiaAnimada {
  id?: string;
  forma?: string;
  elemento?: string;
}
const MAGIAS = mapaMagias as { id: string; forma: string; elemento: string; especial?: string }[];

/** Animação de uma magia: a própria (famosas e épicas) ou a base da forma, na cor do elemento. */
export function animacaoDaMagia(m: MagiaAnimada): { nome: string; elemento: string } | null {
  const doMapa = MAGIAS.find((x) => x.id === m.id);
  const nome = doMapa?.especial?.split('/').pop() ?? BASE_DA_FORMA[doMapa?.forma ?? m.forma ?? ''];
  return nome ? { nome, elemento: doMapa?.elemento ?? m.elemento ?? 'neutro' } : null;
}

export interface PassoAnimacao {
  nome: string;
  /** projétil: parte do atacante */
  projetil?: 'flecha' | 'virote' | 'arremesso';
}

const FISICA: Partial<Record<TipoDano, string>> = { corte: 'AnimSlash', perfuracao: 'AnimPerfuracao', impacto: 'AnimImpacto' };

/** O que toca para um ataque resolvido. `temOrigem`: esta tela sabe onde está o atacante. */
export function animacoesDoAtaque(c: Pick<CartaoAcao, 'acertou' | 'critico' | 'tipos' | 'cena' | 'estado'>, temOrigem: boolean): PassoAnimacao[] {
  if (c.acertou === null || c.estado === 'desfeito' || c.estado === 'recusado') return [];
  if (!c.acertou) return [{ nome: 'AnimErro' }];
  const golpe: PassoAnimacao = c.cena?.projetil && temOrigem ? { nome: 'AnimFlecha', projetil: c.cena.projetil } : { nome: FISICA[c.tipos[0]] ?? 'AnimImpacto' };
  return c.critico ? [golpe, { nome: 'AnimCritico' }] : [golpe];
}
