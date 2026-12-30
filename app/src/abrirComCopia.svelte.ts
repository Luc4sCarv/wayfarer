// Antes de montar o app: a cópia de segurança da primeira abertura da 0.2 (ver lib/migracaoSistemas.ts).
import { mount, unmount } from 'svelte';
import { arquivosDisponivel, backendDeArquivos } from './lib/arquivos';
import { avisoDaCopia, migrar, precisaMigrar } from './lib/migracaoSistemas';
import TelaCopia from './lib/ui/TelaCopia.svelte';
import { avisar } from './lib/ui/confirmar';

// o diálogo abriria por baixo do aviso legal e tomaria o foco dele
function depoisDoAvisoLegal(f: () => void) {
  const aberto = () => !!document.querySelector('[aria-labelledby="legal-t"]');
  if (!aberto()) return f();
  const o = new MutationObserver(() => {
    if (aberto()) return;
    o.disconnect();
    f();
  });
  o.observe(document.body, { childList: true, subtree: true });
}

/**
 * Chama `abrir` (que monta o app) depois da cópia: nada do app grava antes dela.
 * Sem nada a fazer, chama na hora, sem atrasar a abertura.
 */
export function abrirComCopia(alvo: HTMLElement, abrir: () => void): void {
  if (!precisaMigrar(localStorage)) return abrir();
  const andamento = $state({ feitos: 0, total: 0 });
  // a tela só entra se a cópia demorar: instalação nova ou quase vazia não pisca
  let tela: ReturnType<typeof mount> | null = null;
  const espera = setTimeout(() => (tela = mount(TelaCopia, { target: alvo, props: { andamento } })), 150);
  void migrar(localStorage, arquivosDisponivel() ? backendDeArquivos : null, new Date(), (feitos, total) => Object.assign(andamento, { feitos, total })).then((r) => {
    clearTimeout(espera);
    if (tela) void unmount(tela);
    abrir();
    const aviso = avisoDaCopia(r);
    if (aviso) depoisDoAvisoLegal(() => void avisar(aviso));
  });
}
