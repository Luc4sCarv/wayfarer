// Entrar numa campanha: monta o cliente de rede e abre a conexão (usado pelo popup "Entrar" e por "Reconectar").
import { fichaParaMesa } from '../homebrew/aprovacao';
import { ClienteRede } from './cliente';
import { lerEndereco } from './protocolo';
import { resumoDeFicha } from './resumo';
import { fotoDoToken, miniaturaDoRetrato } from './miniatura';
import { instaladosParaRede } from '../livros/rede';
import type { Perfil } from '../perfil';
import type { Ficha } from '../regras/tipos';

export interface PedidoConexao {
  endereco: string;
  codigo: string;
  perfil: Perfil;
  ficha?: Ficha;
}

export async function abrirConexao(p: PedidoConexao): Promise<ClienteRede> {
  const end = lerEndereco(p.endereco);
  if (!end.ok) throw new Error(end.erro);
  // homebrew entra na mesa como "pendente" até o mestre aprovar (Y12)
  const plana = p.ficha ? fichaParaMesa(JSON.parse(JSON.stringify(p.ficha)) as Ficha, {}) : undefined;
  const cliente = new ClienteRede({
    url: end.url,
    nome: p.perfil.nome,
    clienteId: p.perfil.id,
    papel: 'jogador',
    codigo: p.codigo.trim(),
    livros: instaladosParaRede(),
    perfil: {
      avatar: await miniaturaDoRetrato(p.perfil.avatar),
      ...(plana ? { ficha: plana, resumo: resumoDeFicha(plana), retrato: await miniaturaDoRetrato(plana.retrato, plana.tokenFoco), foto: await fotoDoToken(plana.retrato, plana.tokenFoco) } : {}),
    } as never,
  });
  await cliente.abrir();
  return cliente;
}

/** true se a falha parece "não achei o mestre" (IP/porta/rede), e não recusa por código/versão. */
export function falhaDeRede(msg: string): boolean {
  return /conectar|resposta|inválido/i.test(msg) && !/código|versões|tentativas/i.test(msg);
}

/** Texto para quando "Reconectar" com o código salvo falha. */
export function mensagemFalhaReconexao(nome: string, erro: string): string {
  if (falhaDeRede(erro)) return `Não consegui falar com o mestre de "${nome}". Ele pode ter mudado de IP ou porta, ou fechado a mesa. Peça um link novo e cole abaixo.`;
  if (/código/i.test(erro)) return `O código salvo de "${nome}" não vale mais (o mestre abriu a mesa de novo). Peça um link novo e cole abaixo.`;
  return `${erro} Se o mestre mudou algo, cole um link novo abaixo.`;
}
