// Lado do mestre: abre/fecha o servidor da mesa (comandos Tauri em src-tauri/src/lib.rs) e conecta o cliente do próprio mestre.
import type { LivroRede } from '../livros/rede';
import { invoke } from '@tauri-apps/api/core';
import { noTauri } from '../janelas';
import { ClienteRede } from './cliente';
import type { Perfil } from './cliente';

export interface IpLocal {
  ip: string;
  interface: string;
}
export interface InfoMesa {
  porta: number;
  codigo: string;
  chave: string;
  ips: IpLocal[];
}

export const anfitriaoDisponivel = noTauri;

/** `codigo`: reaproveita o código da campanha (6 dígitos); sem ele, o servidor sorteia um */
export const abrirServidor = (porta: number, codigo?: string) => invoke<InfoMesa>('mesa_abrir', { porta, codigo });
export const fecharServidor = () => invoke<void>('mesa_fechar');
export const infoServidor = () => invoke<InfoMesa | null>('mesa_info');

export const enderecoCompleto = (ip: string, porta: number) => `${ip}:${porta}`;

/** O cliente do mestre conecta no próprio PC, como qualquer jogador, mas com a chave de mestre. */
export function clienteDoMestre(info: InfoMesa, nome: string, perfil?: Perfil, campanha?: { id: string; nome: string }, livros?: LivroRede[]): ClienteRede {
  return new ClienteRede({ url: `ws://127.0.0.1:${info.porta}`, nome, papel: 'mestre', chave: info.chave, perfil, campanha, livros });
}
