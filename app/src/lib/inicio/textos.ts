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

export interface GrupoRegras {
  titulo: string;
  itens: string[];
}

/** Ajuda (início e mesa): o que o app faz das regras sozinho, o que se liga e o que fica à mão. */
export const RESUMO_REGRAS: GrupoRegras[] = [
  {
    titulo: 'O app faz sozinho',
    itens: [
      'Defesa, resistências, perícias, ataques, dano, PV, PM, deslocamento, carga e CD a partir de raça, classe, origem, divindade, poderes e do que está em uso.',
      'O que cresce com o nível cresce sozinho; poder ou habilidade de classe usa o nível naquela classe.',
      'Itens comuns, melhorias, materiais e itens mágicos: encanto soma na arma, armadura ou escudo certo; acessório vale enquanto está vestido (até quatro).',
      'Bônus que não se somam, limite de encantos e de itens vestidos, como no livro. "Seguir o livro à risca" (na ficha) desliga essas travas.',
      'Na mesa, os testes de resistência pedidos pelo mestre usam os números da ficha.',
      'Ficha antiga não muda sozinha: o aviso "antes e depois" mostra a diferença e você aceita quando quiser.',
    ],
  },
  {
    titulo: 'Você liga quando vale',
    itens: [
      'O que depende da situação (um tipo de inimigo, um terreno, uma condição) vira botão na perícia, no ataque ou em "Em uso e efeitos".',
      'O que custa PM ou ação se liga no ataque, na magia ou em "Em uso e efeitos"; o PM é descontado no uso.',
      'O botão de "próximo teste" desliga sozinho depois de qualquer teste rolado pela ficha ou pela mesa (perícia, atributo, iniciativa, resistência, Misticismo do pergaminho), passando ou não. Macro de dados não desliga.',
      'Esotérico e catalisador se escolhem na hora de lançar a magia; o catalisador é gasto.',
    ],
  },
  {
    titulo: 'Botão "Usar"',
    itens: [
      'Poção, pergaminho e magia de item lançam a magia e gastam o que o livro manda. Pergaminho pede teste de Misticismo quando a magia não é sua.',
      'Bálsamo Restaurador e Essência de Mana rolam os dados, aplicam em quem usa e gastam 1. Manual e tomo se usam com "Ler".',
      'Na mesa, cura, dano e PM passam pelo mestre como as magias, com Desfazer. Fora da mesa, "Usar" e "Ler" também têm Desfazer.',
    ],
  },
  {
    titulo: 'Fica à mão (você e o mestre resolvem)',
    itens: [
      'Água benta, ácido, bomba e fogo alquímico: role o dano nos dados.',
      'Venenos, elixir do amor, pó do desaparecimento e a condição da rede.',
      'Comida e descanso, contagem de munição, Injeção Alquímica e Aço-Rubi.',
      'Curas de Medicina e Curandeiro, e Venefício.',
      'Itens mágicos que agem sobre a cena ou sobre outra criatura: Conjuradora, Excruciante, Sanguinária, Trovejante, Fortificado, Refletor, anéis do Sustento, do Escudo Mental, Refletor, da Liberdade e da Regeneração, corda da escalada, ferraduras da velocidade, lanterna da revelação, pingente da saúde, brincos de Marah, estatueta animista e os espelhos.',
      'Onde o livro diz "o mestre decide", o app só mostra o texto.',
    ],
  },
  {
    titulo: 'O que os termos querem dizer',
    itens: [
      'PM: pontos de mana, o que se gasta para usar habilidades e magias.',
      'CD: classe de dificuldade, o número que o teste precisa alcançar.',
      'Encanto: propriedade mágica de uma arma, armadura ou escudo.',
      'Esotérico: item levado na mão (cajado, varinha, orbe...) que melhora as magias de quem lança.',
      'Catalisador: material gasto no lançamento para reforçar a magia.',
      'Tomo e manual: livro mágico que, lido, aumenta um atributo para sempre.',
      'Venefício: poder que evita se envenenar com o próprio veneno e torna o veneno mais difícil de resistir.',
      'Aço-Rubi: material que atravessa as proteções dos lefeu, as criaturas da Tormenta.',
    ],
  },
];
