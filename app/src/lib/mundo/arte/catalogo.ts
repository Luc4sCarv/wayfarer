// O catálogo de ícones do mapa: o que há, em que categoria, com que palavras se acha. Os desenhos ficam em icones.ts.
// Os ids vão gravados nos mapas: não mude um id que já existe (os oito primeiros símbolos continuam valendo).

import { CATEGORIAS_DE_PECA, PECAS } from './pecas';
import { PREDIOS } from './predios';
import type { Civilizacao } from './registro';

export const CATEGORIAS = [
  { id: 'casas', nome: 'Casas', cidade: true },
  { id: 'comercio', nome: 'Comércio e ofício', cidade: true },
  { id: 'poder', nome: 'Poder e saber', cidade: true },
  { id: 'fe', nome: 'Fé e morte', cidade: true },
  { id: 'defesa', nome: 'Defesa', cidade: true },
  { id: 'rua', nome: 'Rua e praça', cidade: true },
  { id: 'povoados', nome: 'Povoados' },
  { id: 'fortes', nome: 'Fortificações' },
  { id: 'magia', nome: 'Religião e magia' },
  { id: 'natureza', nome: 'Natureza' },
  { id: 'mar', nome: 'Costa e mar' },
  { id: 'perigos', nome: 'Ruínas e perigos' },
  { id: 'biomas', nome: 'Biomas naturais' },
  { id: 'fantasia', nome: 'Biomas fantásticos' },
  { id: 'criaturas', nome: 'Criaturas' },
  { id: 'marcos', nome: 'Marcos' },
  { id: 'guerra', nome: 'Guerra' },
  { id: 'caminhos', nome: 'Caminhos' },
  { id: 'decoracao', nome: 'Decoração' },
  { id: 'meus', nome: 'Meus ícones' },
  // as peças de masmorra, vistas de cima
  ...CATEGORIAS_DE_PECA.map((c) => ({ ...c, masmorra: true })),
] as const;

/** de que povo é a arquitetura dos prédios */
export { CIVILIZACOES, ehCivilizacao, type Civilizacao } from './registro';
export const ehDeCidade = (cat: string) => CATEGORIAS.some((c) => c.id === cat && 'cidade' in c);
export const ehDeMasmorra = (cat: string) => CATEGORIAS.some((c) => c.id === cat && 'masmorra' in c);

export interface IconeDoCatalogo {
  id: string;
  nome: string;
  cat: (typeof CATEGORIAS)[number]['id'];
  /** palavras a mais para a busca */
  busca?: string;
  /** quantos desenhos diferentes */
  n: number;
  /** tem parte que muda de cor (telhado, bandeira) */
  cor?: boolean;
  /** só nos prédios de cidade */
  civ?: Civilizacao;
}

const i = (cat: IconeDoCatalogo['cat'], id: string, nome: string, n: number, cor = false, busca = ''): IconeDoCatalogo => ({ id, nome, cat, n, ...(cor ? { cor } : {}), ...(busca ? { busca } : {}) });

export const CATALOGO: readonly IconeDoCatalogo[] = [
  i('povoados', 'cidade', 'Cidade', 3, true, 'burgo urbe'),
  i('povoados', 'capital', 'Capital', 1, true, 'metrópole reino palácio'),
  i('povoados', 'vila', 'Vila', 3, true, 'povoado casas'),
  i('povoados', 'aldeia', 'Aldeia', 1, false, 'palha cabanas'),
  i('povoados', 'casa', 'Casa', 1, true, 'cabana lar'),
  i('povoados', 'fazenda', 'Fazenda', 1, true, 'plantação sítio'),
  i('povoados', 'tendas', 'Tendas', 1, true, 'nômades bárbaros'),
  i('fortes', 'castelo', 'Castelo', 3, true, 'fortaleza nobre'),
  i('fortes', 'torre', 'Torre', 3, true),
  i('fortes', 'forte', 'Forte de madeira', 1, true, 'paliçada'),
  i('fortes', 'portao', 'Portão', 1, true, 'passagem fronteira'),
  i('fortes', 'fortaleza', 'Fortaleza na rocha', 1, true, 'anões montanha'),
  i('fortes', 'vigia', 'Posto de vigia', 1, true, 'guarda'),
  i('fortes', 'muralha', 'Muralha', 1, false),
  i('magia', 'templo', 'Templo', 3, true, 'igreja capela santuário'),
  i('magia', 'mago', 'Torre do mago', 1, true, 'arcano'),
  i('magia', 'menires', 'Círculo de pedras', 1, false, 'druida'),
  i('magia', 'obelisco', 'Obelisco', 1, false, 'monumento'),
  i('magia', 'altar', 'Altar', 1, false, 'sacrifício'),
  i('magia', 'portal', 'Portal', 1, false, 'magia passagem'),
  i('magia', 'arvore-sagrada', 'Árvore sagrada', 1, false),
  i('magia', 'cristal', 'Cristais', 1, false, 'mana'),
  i('natureza', 'montanha', 'Montanha', 3, false, 'pico serra cordilheira'),
  i('natureza', 'vulcao', 'Vulcão', 1, false, 'lava'),
  i('natureza', 'arvore', 'Árvores', 3, false, 'carvalho pinheiro palmeira'),
  i('natureza', 'bosque', 'Bosque', 1, false, 'mata floresta'),
  i('natureza', 'arvore-morta', 'Árvore morta', 1, false, 'seca'),
  i('natureza', 'rochas', 'Rochas', 1, false, 'pedras'),
  i('natureza', 'oasis', 'Oásis', 1, false, 'deserto água'),
  i('natureza', 'cachoeira', 'Cachoeira', 1, false, 'queda'),
  i('natureza', 'colina', 'Colina', 1, false, 'morro'),
  i('mar', 'porto', 'Porto', 1, true, 'cais docas'),
  i('mar', 'farol', 'Farol', 1, true),
  i('mar', 'navio', 'Navio', 3, true, 'barco caravela frota pirata'),
  i('mar', 'barco', 'Barco a remo', 1, false, 'canoa'),
  i('mar', 'serpente', 'Serpente marinha', 1, false, 'criatura monstro'),
  i('mar', 'kraken', 'Kraken', 1, false, 'tentáculos criatura monstro'),
  i('mar', 'baleia', 'Baleia', 1, false),
  i('mar', 'redemoinho', 'Redemoinho', 1, false, 'voragem'),
  i('mar', 'recife', 'Recife', 1, false, 'rochedo'),
  i('perigos', 'ruina', 'Ruína', 3, false, 'antiga destroços'),
  i('perigos', 'caverna', 'Caverna', 1, false, 'gruta'),
  i('perigos', 'masmorra', 'Masmorra', 1, false, 'calabouço entrada'),
  i('perigos', 'covil', 'Covil de dragão', 1, false, 'ninho tesouro'),
  i('perigos', 'ninho', 'Ninho de dragão', 2, false, 'ovos filhote'),
  i('perigos', 'ossada', 'Ossada de dragão', 2, false, 'ossos crânio esqueleto gigante'),
  i('perigos', 'estatua-dragao', 'Estátua de dragão', 1, false, 'monumento pedra'),
  i('perigos', 'batalha', 'Campo de batalha', 1, true, 'guerra'),
  i('perigos', 'cemiterio', 'Cemitério', 1, false, 'túmulos'),
  i('perigos', 'caveira', 'Perigo', 1, false, 'caveira morte'),
  i('perigos', 'teias', 'Ninho de aranhas', 1, false, 'teia'),
  i('biomas', 'rena', 'Rena', 1, false, 'tundra neve cervo'),
  i('biomas', 'iglu', 'Iglu', 1, false, 'tundra neve gelo'),
  i('biomas', 'arco-de-pedra', 'Arco de pedra', 1, false, 'cânion deserto'),
  i('biomas', 'aldeia-no-penhasco', 'Aldeia no penhasco', 1, false, 'cânion garganta'),
  i('biomas', 'coral', 'Coral', 2, false, 'recife mar'),
  i('biomas', 'tartaruga', 'Tartaruga', 1, false, 'recife mar'),
  i('biomas', 'palafita', 'Palafita', 1, true, 'manguezal pântano casa'),
  i('biomas', 'jacare', 'Jacaré', 1, false, 'manguezal pântano crocodilo'),
  i('biomas', 'arvore-de-outono', 'Árvore de outono', 2, false, 'bosque folhas'),
  i('biomas', 'espantalho', 'Espantalho', 1, true, 'outono plantação'),
  i('biomas', 'cerejeira', 'Cerejeira', 2, false, 'flor sakura'),
  i('biomas', 'torii', 'Portal do santuário', 1, false, 'cerejeiras torii oriente tamu-ra'),
  i('biomas', 'bambu', 'Bambus', 2, false, 'bambuzal'),
  i('biomas', 'pagode', 'Pagode', 1, true, 'bambuzal templo oriente tamu-ra'),
  i('biomas', 'flamingo', 'Flamingo', 1, false, 'salar ave'),
  i('biomas', 'montes-de-sal', 'Montes de sal', 1, false, 'salar salina'),
  i('biomas', 'geiser', 'Gêiser', 1, false, 'vapor água'),
  i('biomas', 'fonte-termal', 'Fonte termal', 1, false, 'gêiseres banho'),
  i('fantasia', 'cogumelo-gigante', 'Cogumelo gigante', 3, false, 'floresta encantada fungo'),
  i('fantasia', 'arvore-falante', 'Árvore falante', 1, false, 'floresta encantada ent'),
  i('fantasia', 'arvore-retorcida', 'Árvore retorcida', 2, false, 'floresta morta seca'),
  i('fantasia', 'cabana-de-bruxa', 'Cabana de bruxa', 1, false, 'floresta morta caldeirão'),
  i('fantasia', 'tumulo', 'Túmulo', 2, false, 'terra dos mortos lápide cova'),
  i('fantasia', 'mao-da-cova', 'Mão da cova', 1, false, 'terra dos mortos morto-vivo esqueleto'),
  i('fantasia', 'cristal-gigante', 'Cristal gigante', 2, false, 'campo de cristais mana'),
  i('fantasia', 'golem-de-cristal', 'Golem de cristal', 1, false, 'criatura construto'),
  i('fantasia', 'ilha-flutuante', 'Ilha flutuante', 2, true, 'voadora céu'),
  i('fantasia', 'navio-voador', 'Navio voador', 1, true, 'balão dirigível céu'),
  i('fantasia', 'pinaculo-de-vidro', 'Pináculo de vidro', 2, false, 'deserto de vidro'),
  i('fantasia', 'ruina-vitrificada', 'Ruína vitrificada', 1, false, 'deserto de vidro redoma'),
  i('fantasia', 'fungo-luminoso', 'Fungos luminosos', 2, false, 'subterrâneo cogumelo'),
  i('fantasia', 'cidade-subterranea', 'Cidade subterrânea', 1, false, 'caverna anões'),
  i('fantasia', 'templo-submerso', 'Templo submerso', 1, false, 'fundo do mar ruína atlântida'),
  i('fantasia', 'concha-gigante', 'Concha gigante', 1, false, 'fundo do mar pérola ostra'),
  i('fantasia', 'casa-de-fada', 'Casa de fada', 1, true, 'reino das fadas cogumelo'),
  i('fantasia', 'anel-de-fadas', 'Anel de fadas', 1, false, 'reino das fadas cogumelos'),
  i('fantasia', 'flor-gigante', 'Flor gigante', 1, false, 'reino das fadas'),
  i('fantasia', 'roda-dentada', 'Engrenagens', 2, false, 'terra mecânica máquina'),
  i('fantasia', 'automato', 'Autômato', 1, false, 'terra mecânica golem construto robô'),
  i('fantasia', 'torre-a-vapor', 'Torre a vapor', 1, false, 'terra mecânica fábrica'),
  i('criaturas', 'gigante', 'Gigante', 1, false, 'ogro monstro'),
  i('criaturas', 'hidra', 'Hidra', 1, false, 'serpente monstro cabeças'),
  i('criaturas', 'grifo', 'Grifo', 1, false, 'voador águia leão'),
  i('criaturas', 'lobos', 'Lobos', 1, false, 'alcateia fera'),
  i('criaturas', 'aranha-gigante', 'Aranha gigante', 1, false, 'monstro teia'),
  i('criaturas', 'verme-de-areia', 'Verme de areia', 1, false, 'deserto monstro'),
  i('marcos', 'arvore-mundo', 'Árvore-mundo', 1, false, 'gigante sagrada'),
  i('marcos', 'estatua-colossal', 'Estátua colossal', 1, false, 'colosso monumento'),
  i('marcos', 'cratera', 'Cratera', 1, false, 'meteoro queda estrela'),
  i('marcos', 'espada-cravada', 'Espada gigante cravada', 1, false, 'monumento titã'),
  i('marcos', 'navio-encalhado', 'Navio encalhado', 1, false, 'naufrágio'),
  i('guerra', 'cerco', 'Cerco', 1, true, 'cidade sitiada guerra'),
  i('guerra', 'catapulta', 'Catapulta', 1, true, 'máquina de cerco guerra'),
  i('guerra', 'exercito', 'Exército', 2, true, 'tropas soldados cavalaria guerra'),
  i('caminhos', 'ponte', 'Ponte', 1, false),
  i('caminhos', 'estalagem', 'Estalagem', 1, true, 'taverna'),
  i('caminhos', 'acampamento', 'Acampamento', 1, true, 'fogueira'),
  i('caminhos', 'mina', 'Mina', 1, false, 'minério'),
  i('caminhos', 'moinho', 'Moinho', 1, true),
  i('caminhos', 'placa', 'Encruzilhada', 1, false, 'placa'),
  i('caminhos', 'poco', 'Poço', 1, true, 'água'),
  i('decoracao', 'rosa', 'Rosa dos ventos', 2, true, 'bússola norte'),
  i('decoracao', 'bandeira', 'Bandeira', 2, true, 'estandarte'),
  i('decoracao', 'brasao', 'Brasão', 2, true, 'escudo'),
  i('decoracao', 'dragao', 'Dragão', 3, true, 'aqui há dragões'),
  i('decoracao', 'aves', 'Aves', 1, false, 'pássaros'),
  i('decoracao', 'nuvem', 'Nuvem', 1, false, 'vento'),
  i('decoracao', 'faixa', 'Faixa', 1, true, 'pergaminho título'),
  ...PECAS.map((p): IconeDoCatalogo => ({ id: p.id, nome: p.nome, cat: p.cat, n: p.n, ...(p.busca ? { busca: p.busca } : {}) })),
  ...PREDIOS.map((p): IconeDoCatalogo => ({ id: p.id, nome: p.nome, cat: p.cat, n: p.n, civ: p.civ, ...(p.cor ? { cor: true } : {}), ...(p.busca ? { busca: p.busca } : {}) })),
];

const porId = new Map(CATALOGO.map((c) => [c.id, c]));
export const iconeDoCatalogo = (id: string) => porId.get(id);

const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Busca por nome, categoria e palavras, sem diferenciar acentos. */
export function buscarIcones(termo: string): IconeDoCatalogo[] {
  const t = semAcento(termo.trim());
  if (!t) return [...CATALOGO];
  const nomeCat = (c: string) => CATEGORIAS.find((x) => x.id === c)?.nome ?? '';
  return CATALOGO.filter((c) => semAcento(`${c.nome} ${c.busca ?? ''} ${nomeCat(c.cat)}`).includes(t)).sort((a, b) => Number(!semAcento(a.nome).startsWith(t)) - Number(!semAcento(b.nome).startsWith(t)));
}
