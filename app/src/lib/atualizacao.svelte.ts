// Atualização automática: procura no GitHub, pergunta e instala. A assinatura do instalador é conferida pelo plugin
// (chave pública em tauri.conf.json). Sem internet, a procura automática não diz nada.
import type { Update } from '@tauri-apps/plugin-updater';
import { arquivosDisponivel } from './arquivos';

const CH_PROCURAR = 'wayfarer-atualizar-ao-abrir-v1';

export function procuraAoAbrir(): boolean {
  try {
    return localStorage.getItem(CH_PROCURAR) !== 'nao';
  } catch {
    return true;
  }
}
export function definirProcurarAoAbrir(sim: boolean): void {
  try {
    if (sim) localStorage.removeItem(CH_PROCURAR);
    else localStorage.setItem(CH_PROCURAR, 'nao');
  } catch {
    /* sem armazenamento: continua procurando */
  }
}

export const atualizacao = $state({
  procurando: false,
  /** resultado da procura feita em Configurações */
  recado: '',
  nova: null as { versao: string; notas: string } | null,
  instalando: false,
  /** 0 a 100; null = tamanho desconhecido */
  progresso: null as number | null,
  erro: '',
});

let achada: Update | null = null;

/** `pedida` = a pessoa clicou em "Procurar agora": o resultado e a falha são ditos. */
export async function procurar(pedida = false): Promise<void> {
  if (atualizacao.procurando || atualizacao.instalando) return;
  if (!arquivosDisponivel()) {
    if (pedida) atualizacao.recado = 'Só o aplicativo instalado se atualiza.';
    return;
  }
  atualizacao.procurando = true;
  atualizacao.recado = '';
  try {
    const { check } = await import('@tauri-apps/plugin-updater');
    achada = await check({ timeout: 15_000 });
    atualizacao.erro = '';
    atualizacao.nova = achada ? { versao: achada.version, notas: achada.body?.trim() ?? '' } : null;
    if (pedida) atualizacao.recado = achada ? `Versão ${achada.version} disponível.` : 'Você já tem a versão mais nova.';
  } catch {
    if (pedida) atualizacao.recado = 'Não deu para procurar. Confira a internet e tente de novo.';
  } finally {
    atualizacao.procurando = false;
  }
}

/** Baixa e instala. No Windows o app fecha sozinho e o instalador o abre de novo. */
export async function instalar(): Promise<void> {
  if (!achada || atualizacao.instalando) return;
  atualizacao.instalando = true;
  atualizacao.erro = '';
  atualizacao.progresso = null;
  let total = 0;
  let baixado = 0;
  try {
    await achada.downloadAndInstall((e) => {
      if (e.event === 'Started') total = e.data.contentLength ?? 0;
      else if (e.event === 'Progress') {
        baixado += e.data.chunkLength;
        if (total) atualizacao.progresso = Math.min(100, Math.round((baixado / total) * 100));
      }
    });
  } catch {
    atualizacao.erro = 'A atualização não foi instalada. Nada mudou no seu Wayfarer; tente de novo mais tarde.';
  } finally {
    atualizacao.instalando = false;
  }
}

/** "Agora não": não pergunta de novo até o app ser reaberto. */
export function deixarParaDepois(): void {
  atualizacao.nova = null;
  atualizacao.erro = '';
}
