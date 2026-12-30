// As molduras que a pessoa criou, guardadas neste computador para usar em qualquer personagem ou token. A ficha e o token
// levam a moldura inteira: apagar daqui não tira de quem já usa.
import { MOLDURA_NOVA, lerMolduraPropria, type MolduraPropria, type MolduraPropriaTexto, type TexturaMoldura } from '../regras/molduraPropria';
import type { MolduraPronta } from '../regras/molduras';

export interface MolduraGuardada {
  id: string;
  nome: string;
  texto: MolduraPropriaTexto;
}
export const CH_MOLDURAS = 'wayfarer-molduras-v1';
export const MAX_MOLDURAS = 60;
export const MAX_NOME_MOLDURA = 40;

export function moldurasDeJson(bruto: string | null): MolduraGuardada[] {
  try {
    const l: unknown = JSON.parse(bruto ?? '[]');
    if (!Array.isArray(l)) return [];
    return l.flatMap((x) => (x && typeof x.id === 'string' && typeof x.nome === 'string' && lerMolduraPropria(x.texto) ? [{ id: x.id, nome: x.nome.slice(0, MAX_NOME_MOLDURA), texto: x.texto }] : [])).slice(0, MAX_MOLDURAS);
  } catch {
    return [];
  }
}
const ler = () => (typeof localStorage === 'undefined' ? [] : moldurasDeJson(localStorage.getItem(CH_MOLDURAS)));
const estado = $state<{ lista: MolduraGuardada[] }>({ lista: ler() });
export const suasMolduras = () => estado.lista;
/** outra janela pode ter criado uma */
export function relerMolduras() {
  estado.lista = ler();
}

function gravar(l: MolduraGuardada[]): boolean {
  try {
    localStorage.setItem(CH_MOLDURAS, JSON.stringify(l));
    estado.lista = l;
    return true;
  } catch {
    return false;
  }
}
/** `id` de uma que já existe muda essa; sem ele, guarda uma nova. Falso = não coube. */
export function guardarMoldura(nome: string, texto: MolduraPropriaTexto, id?: string): boolean {
  const l = ler();
  const m = { id: id ?? crypto.randomUUID(), nome: nome.trim().slice(0, MAX_NOME_MOLDURA) || 'Minha moldura', texto };
  if (id && l.some((x) => x.id === id)) return gravar(l.map((x) => (x.id === id ? m : x)));
  return l.length < MAX_MOLDURAS && gravar([...l, m]);
}
export const excluirMoldura = (id: string) => gravar(ler().filter((x) => x.id !== id));

type Cores = [cor: string, cor2: string, contorno: string];
/** as cores com que cada textura fica com cara do que é */
const CORES: Record<TexturaMoldura, Cores> = {
  lisa: ['#3d5a80', '#98c1d9', '#14202f'],
  metal: [MOLDURA_NOVA.cor, MOLDURA_NOVA.cor2, MOLDURA_NOVA.contorno],
  escovado: ['#4b5159', '#8d949d', '#0c0d0f'],
  madeira: ['#9a6632', '#4f2e12', '#2e1a0a'],
  pedra: ['#b5b6b1', '#6a6c68', '#2f302d'],
  marmore: ['#e4e2dc', '#6f7783', '#3a3d44'],
  couro: ['#8a5230', '#4b2814', '#26130a'],
  corda: ['#c9a566', '#f0dcae', '#4a351a'],
  escamas: ['#3f7d4e', '#a8d58a', '#12291a'],
  gelo: ['#8fc7e8', '#f2fbff', '#2a5a78'],
  lava: ['#3a1410', '#ff7a1a', '#140504'],
  estrelas: ['#171a45', '#6a4bb0', '#080a1c'],
};
const mesmas = (m: MolduraPropria, [a, b, c]: Cores) => m.cor === a && m.cor2 === b && m.contorno === c;
/** Trocar de textura leva as cores dela, a não ser que a pessoa já tenha escolhido as suas. */
export function comTextura(m: MolduraPropria, textura: TexturaMoldura): MolduraPropria {
  const dePadrao = Object.values(CORES).some((c) => mesmas(m, c)) || Object.values(PARTIDA).some((p) => mesmas(m, [p.cor, p.cor2, p.contorno]));
  const [cor, cor2, contorno] = dePadrao ? CORES[textura] : [m.cor, m.cor2, m.contorno];
  return { ...m, textura, cor, cor2, contorno };
}

const de = (x: Partial<MolduraPropria>): MolduraPropria => ({ ...MOLDURA_NOVA, ...x });
/** cada moldura pronta, refeita com as peças do editor, para começar dela */
export const PARTIDA: Record<MolduraPronta, MolduraPropria> = {
  ouro: MOLDURA_NOVA,
  prata: de({ cor: '#aab4c0', cor2: '#ffffff', contorno: '#2b333d', largura: 9, linhas: 'duas', corLinha: '#5d6875', enfeite: 'rebites', quantos: 16, tamanho: 60, corEnfeite: '#dfe7f0' }),
  ferro: de({ textura: 'escovado', cor: '#4b5159', cor2: '#8d949d', contorno: '#0c0d0f', largura: 10, linhas: 'nenhuma', enfeite: 'rebites', quantos: 12, corEnfeite: '#8c939d' }),
  madeira: de({ textura: 'madeira', cor: '#9a6632', cor2: '#4f2e12', contorno: '#2e1a0a', largura: 11, linhas: 'nenhuma', enfeite: 'rebites', quantos: 8, tamanho: 80, corEnfeite: '#c9b08a' }),
  runas: de({ textura: 'pedra', cor: '#39445e', cor2: '#141a28', contorno: '#0a0d14', largura: 11, linhas: 'duas', corLinha: '#37d6e8', enfeite: 'runas', quantos: 10, corEnfeite: '#37d6e8', brilho: 1, corBrilho: '#37d6e8' }),
  espinhos: de({ textura: 'couro', cor: '#6d1a22', cor2: '#2a070b', contorno: '#1c0406', largura: 6, linhas: 'nenhuma', enfeite: 'espinhos', quantos: 16, corEnfeite: '#b8262e' }),
  folhas: de({ textura: 'madeira', cor: '#4f7a35', cor2: '#2c4a1c', contorno: '#1f3a14', largura: 5, linhas: 'nenhuma', enfeite: 'folhas', quantos: 14, corEnfeite: '#6fae4a' }),
  pedra: de({ textura: 'pedra', cor: '#b5b6b1', cor2: '#6a6c68', contorno: '#2f302d', largura: 11, linhas: 'nenhuma', enfeite: 'nenhum', corEnfeite: '#8b8d89' }),
};
