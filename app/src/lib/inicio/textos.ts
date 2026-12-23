// Textos e pequenos cálculos das telas fora da mesa (puro, testável).
import { inicialDe } from '../iniciais';
// Vocabulário: Campanha = o objeto salvo; Mesa = a tela de jogo; "Convidar jogadores" = servidor de rede.

/** Saudação da página inicial: sem nome cadastrado, não inventa um. */
export function saudacao(nome: string): string {
  const n = nome.trim();
  return n ? `Olá, ${n}.` : 'Bem-vindo ao Wayfarer.';
}

/** Até duas iniciais para o card sem imagem (uma palavra = uma inicial). */
export function iniciais(texto: string): string {
  const partes = texto.split(/\s+/).filter((p) => /[\p{L}\p{N}]/u.test(p));
  if (partes.length <= 1) return inicialDe(texto);
  return inicialDe(partes[0]) + inicialDe(partes[partes.length - 1]);
}

/** Nome usado dentro da mesa quando a pessoa não cadastrou o dela. */
export function nomeParaMesa(nome: string, papel: 'mestre' | 'jogador'): string {
  return nome.trim() || (papel === 'mestre' ? 'Mestre' : 'Jogador');
}

export interface PassoGuia {
  titulo: string;
  texto: string;
}

/** Tutorial do popup "Entrar numa campanha". */
export const PASSOS_ENTRAR: PassoGuia[] = [
  { titulo: 'Peça o link ao mestre.', texto: 'Na mesa dele, aba Jogadores, Convidar jogadores, e o botão Link.' },
  { titulo: 'Cole aqui.', texto: 'Cole o link no campo de endereço: o código é preenchido junto. Sem link, digite o IP e o código de 6 dígitos.' },
  { titulo: 'Escolha sua ficha.', texto: 'Opcional. Você entra com o seu perfil e pode levar uma ficha.' },
  { titulo: 'Clique em Entrar.', texto: 'Da próxima vez, use Reconectar em "Campanhas em que jogo": o código fica salvo.' },
];

export const PASSOS_GUIA: PassoGuia[] = [
  { titulo: 'Crie uma ficha', texto: 'Em Fichas, clique em Nova ficha. A criação guiada leva você por raça, classe e equipamento; se tiver pressa, use Criar rápido.' },
  { titulo: 'Crie uma campanha', texto: 'No Início, clique em Nova campanha e escolha seu papel: Mestre (conduz o jogo) ou Jogador. Ao abrir a campanha você entra na mesa.' },
  { titulo: 'Monte o mapa', texto: 'Na mesa, ponha uma imagem de mapa, crie tokens e ajuste a grade. As imagens ficam em Mapas e recursos.' },
  { titulo: 'Convide os jogadores', texto: 'Na mesa do mestre, abra a aba Jogadores e use Convidar jogadores. Passe o endereço (IP) e o código de 6 dígitos; eles usam Entrar numa campanha.' },
];
