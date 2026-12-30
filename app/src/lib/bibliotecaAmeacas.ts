// Biblioteca de ameaças do mestre (fora das campanhas) e cópias entre ela e as mesas. Nada daqui vai aos jogadores.
import { doSistema } from './sistemaAtivo';
import { lerArquivoMapa, salvarArquivoMapa } from './arquivos';
import { ameacasDeJson, ameacasParaJson, MAX_AMEACAS, normalizarAmeaca, novoIdAmeaca, type AmeacaMestre } from './mesa/ameacas';

export const CH_BIBLIOTECA_AMEACAS = doSistema('wayfarer-biblioteca-ameacas-v1');
/** "mesa" onde ficam as imagens das ameaças da biblioteca (apagar uma campanha não as leva junto) */
export const PASTA_IMAGENS_BIBLIOTECA = 'biblioteca-ameacas';

export function carregarBiblioteca(): AmeacaMestre[] {
  try {
    return ameacasDeJson(localStorage.getItem(CH_BIBLIOTECA_AMEACAS));
  } catch {
    return [];
  }
}
export function salvarBiblioteca(l: AmeacaMestre[]): boolean {
  try {
    localStorage.setItem(CH_BIBLIOTECA_AMEACAS, ameacasParaJson(l));
    return true;
  } catch {
    return false;
  }
}

/** Cópia independente (ficha, defesas, opção do livro e imagem), com id novo, para a biblioteca ou para uma mesa. */
export async function copiarAmeaca(a: AmeacaMestre, destino: string, ids: readonly string[]): Promise<AmeacaMestre> {
  const c = normalizarAmeaca({ ...(JSON.parse(JSON.stringify(a)) as AmeacaMestre), id: novoIdAmeaca(ids) });
  if (c.imagem) {
    try {
      const nome = c.imagem.arquivo.split('/').pop()!;
      c.imagem = { ...c.imagem, arquivo: await salvarArquivoMapa(destino, nome, await lerArquivoMapa(c.imagem.arquivo)) };
    } catch {
      /* sem o arquivo (ou só no navegador): fica apontando para o mesmo */
    }
  }
  return c;
}

/** Junta cópias de `novas` no fim de `lista`, respeitando o máximo. */
export async function acrescentarCopias(lista: readonly AmeacaMestre[], novas: readonly AmeacaMestre[], destino: string): Promise<AmeacaMestre[]> {
  const saida = [...lista];
  for (const a of novas) {
    if (saida.length >= MAX_AMEACAS) break;
    saida.push(await copiarAmeaca(a, destino, saida.map((x) => x.id)));
  }
  return saida;
}
