// Ferramentas da pílula de cada camada (a segunda pílula, ligada ao botão da camada ativa). Dados puros: a tela só
// desenha o que está aqui e liga cada `id` à ação. Para a Fase 8.1 (recortes do mapa por cima dos tokens), basta
// acrescentar a definição na camada 'frente' (o botão "Camadas e conteúdo" fica na pílula de camadas, não aqui) (ex.: { id: 'recortar', ... }); a pílula e a ponte já esperam isso.
import type { CamadaId } from './paginas';

export type IdFerramentaCamada =
  | 'imagem' // novo token/objeto com imagem
  | 'branco' // novo token em branco
  | 'selecionar' // seleciona tudo da camada e passa para a ferramenta Selecionar
  | 'separar' // Fase 8.1: recorta uma peça da imagem de fundo e a manda para esta camada
  | 'travar' // trava/destrava a camada
  | 'visivel'; // mostra/oculta a camada aos jogadores (a do Mestre nunca é vista)

export interface FerramentaCamada {
  id: IdFerramentaCamada;
  rotulo: string;
  /** só para quem vê a camada pelos jogadores */
  semSecreta?: boolean;
}

const BASE: FerramentaCamada[] = [
  { id: 'imagem', rotulo: 'Colocar arte da galeria' },
  { id: 'branco', rotulo: 'Novo token em branco' },
  { id: 'selecionar', rotulo: 'Selecionar tudo desta camada' },
  { id: 'travar', rotulo: 'Travar a camada' },
  { id: 'visivel', rotulo: 'Mostrar aos jogadores', semSecreta: true },
];

/** Ferramentas por camada. A do Mapa tem a barra própria (BarraMapa); a Luz não existe ainda. */
export const FERRAMENTAS_CAMADA: Partial<Record<CamadaId, FerramentaCamada[]>> = {
  tokens: BASE,
  mestre: BASE,
  // Fase 8.1: na Frente, "Separar camada" recorta uma peça do mapa (ponte, telhado) para ficar por cima dos tokens
  frente: [{ id: 'separar', rotulo: 'Separar camada: recortar uma peça do mapa' }, ...BASE],
};

export function ferramentasDaCamada(c: CamadaId): FerramentaCamada[] {
  const lista = FERRAMENTAS_CAMADA[c] ?? [];
  return lista.filter((f) => !(f.semSecreta && c === 'mestre'));
}
