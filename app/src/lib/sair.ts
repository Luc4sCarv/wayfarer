// Fechar o app com a mesa aberta ou um combate em andamento pede confirmação. A mesa do mestre registra o motivo;
// quem fecha a janela (botão da barra, Alt+F4, barra de tarefas) pergunta aqui antes.
import { confirmar } from './ui/confirmar';

type Motivo = () => string | null;
let motivo: Motivo | null = null;
let perguntando = false;

export function registrarSaida(f: Motivo): () => void {
  motivo = f;
  return () => {
    if (motivo === f) motivo = null;
  };
}

/** true = pode fechar (nada em andamento, ou a pessoa confirmou). */
export async function podeFechar(): Promise<boolean> {
  const texto = motivo?.() ?? null;
  if (texto === null) return true;
  if (perguntando) return false;
  perguntando = true;
  try {
    return await confirmar({ titulo: 'Fechar o app', texto, confirmar: 'Fechar mesmo assim', cancelar: 'Continuar jogando', perigo: true });
  } finally {
    perguntando = false;
  }
}

/** Texto do aviso, ou null se não há o que avisar. */
export function textoDaSaida(e: { mesaAberta: boolean; jogadores: number; combate: boolean }): string | null {
  if (!e.mesaAberta && !e.combate) return null;
  const partes: string[] = [];
  if (e.mesaAberta) partes.push(e.jogadores ? `A mesa está aberta: fechar desconecta ${e.jogadores} ${e.jogadores === 1 ? 'jogador' : 'jogadores'}.` : 'A mesa está aberta: fechar encerra a conexão.');
  if (e.combate) partes.push('Há um combate em andamento (ele fica salvo e volta quando você reabrir a mesa).');
  return `${partes.join(' ')} Fechar mesmo assim?`;
}
