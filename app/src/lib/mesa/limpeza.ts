// Ao excluir uma mesa: apaga as páginas (localStorage) e as imagens de fundo (AppData\mapas\<mesa>) dela.
import { removerArquivosMapaDaMesa } from '../arquivos';
import { apagarAmeacas, apagarPaginas } from '../armazenamentoApp';

export function limparMapasDaMesa(mesaId: string): void {
  apagarPaginas(mesaId);
  apagarAmeacas(mesaId);
  void removerArquivosMapaDaMesa(mesaId);
}
