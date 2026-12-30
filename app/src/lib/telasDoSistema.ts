// As telas que são de cada sistema de jogo: o app pega daqui, pelo sistema aberto, em vez de importar direto.
// O que o sistema não tem (tela ausente) some da barra lateral. O registro em si (nome, disponibilidade) fica em
// sistemas.ts, sem telas, porque o armazenamento e os testes também o leem.
//
// A aparência de um sistema é CSS em app.css, em `:root[data-sistema='<id>']` (main.ts marca o <html>).
import Ficha from '../Ficha.svelte';
import Assistente from './criacao/Assistente.svelte';
import HomebrewHost from './ui/HomebrewHost.svelte';
import { SISTEMA_PADRAO_ID } from './sistemas';
import { SISTEMA_ATIVO_ID } from './sistemaAtivo';

export interface TelasDoSistema {
  /** a ficha de um personagem (na janela principal e na separada) */
  Ficha: typeof Ficha;
  /** criação guiada de personagem */
  Assistente?: typeof Assistente;
  Homebrew?: typeof HomebrewHost;
}

const TELAS: Record<string, TelasDoSistema> = {
  [SISTEMA_PADRAO_ID]: { Ficha, Assistente, Homebrew: HomebrewHost },
};

/** As telas do sistema aberto. (Sistema sem telas próprias, como os de teste, usa as de Tormenta20.) */
export const TELAS_ATIVAS: TelasDoSistema = TELAS[SISTEMA_ATIVO_ID] ?? TELAS[SISTEMA_PADRAO_ID];
