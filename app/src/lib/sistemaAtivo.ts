// O sistema das telas desta janela e onde os dados dele moram. Não há pergunta ao abrir: a pessoa escolhe o sistema ao
// criar a ficha ou a campanha. Lido uma vez, ao abrir; enquanto só Tormenta20 estiver disponível, é sempre ele.
//
// Tormenta20 continua nas chaves e pastas de sempre (a 0.1 acha tudo onde estava).
// Outro sistema usa <chave>@<id> e sistemas/<id>/<pasta>.
import { SISTEMA_PADRAO_ID, SISTEMAS, sistemaPorId } from './sistemas';

/** o último sistema escolhido (a 0.1 já gravava esta chave) */
export const CH_SISTEMA = 'sistemaAtivo';
const disponivel = (id: string | null) => (SISTEMAS.some((s) => s.id === id && s.disponivel) ? (id as string) : null);

function ler(): string {
  try {
    // a janela separada de uma ficha traz o sistema no endereço: trocar na principal não muda o dela
    const daJanela = new URLSearchParams(globalThis.location?.search ?? '').get('sistema');
    return disponivel(daJanela) ?? disponivel(localStorage.getItem(CH_SISTEMA)) ?? SISTEMA_PADRAO_ID;
  } catch {
    return SISTEMA_PADRAO_ID;
  }
}

export const SISTEMA_ATIVO_ID = ler();
export const SISTEMA_ATIVO = sistemaPorId(SISTEMA_ATIVO_ID);

/** Chave do localStorage para os dados do sistema aberto. */
export const doSistema = (chave: string, id: string = SISTEMA_ATIVO_ID): string => (id === SISTEMA_PADRAO_ID ? chave : `${chave}@${id}`);
/** Pasta (relativa à pasta de dados do app) para os arquivos do sistema aberto. */
export const pastaDoSistema = (raiz: string, id: string = SISTEMA_ATIVO_ID): string => (id === SISTEMA_PADRAO_ID ? raiz : `sistemas/${id}/${raiz}`);
