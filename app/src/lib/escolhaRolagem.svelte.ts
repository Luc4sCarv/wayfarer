// Como as rolagens da ficha e do Diário são feitas: Normal, Vantagem ou Desvantagem, e quem vê (os mesmos nomes do
// rolo de dados). A vantagem ou desvantagem vale para a próxima rolagem; quem vê vale para a janela, até ser trocado.
import type { ModoRolagem } from './dados';
import type { Visibilidade } from './mesa/chat';

export const escolhaRolagem = $state<{ modo: ModoRolagem | ''; visibilidade: Visibilidade }>({ modo: '', visibilidade: 'todos' });
/** O modo escolhido para a próxima rolagem: quem rola o gasta, e a escolha volta a Normal. */
export function modoDaFicha(): ModoRolagem | undefined {
  const modo = escolhaRolagem.modo || undefined;
  if (modo) escolhaRolagem.modo = '';
  return modo;
}
