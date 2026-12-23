// Vínculo da imagem de capa com a campanha (lógica sem UI; o disco passa por arquivos.ts).
import { ehCapaEnviada, removerCapa, salvarCapa } from './arquivos';

export type EscolhaCapa =
  | { tipo: 'manter' }
  | { tipo: 'remover' }
  | { tipo: 'upload'; nome: string; bytes: Uint8Array }
  | { tipo: 'biblioteca'; caminho: string };

/**
 * Aplica a escolha no disco e devolve o valor de `arte` para DadosCampanha:
 * undefined = manter, null = remover, string = novo caminho relativo.
 * Uma capa enviada vive em campanhas/<id>.<ext>; uma da biblioteca é só referência
 * (e a capa enviada anterior, se houver, é apagada).
 */
export async function aplicarCapa(id: string, arteAtual: string | undefined, e: EscolhaCapa): Promise<string | null | undefined> {
  switch (e.tipo) {
    case 'manter':
      return undefined;
    case 'remover':
      if (ehCapaEnviada(arteAtual)) await removerCapa(id);
      return null;
    case 'upload':
      return salvarCapa(id, e.nome, e.bytes);
    case 'biblioteca':
      if (ehCapaEnviada(arteAtual)) await removerCapa(id);
      return e.caminho;
  }
}
