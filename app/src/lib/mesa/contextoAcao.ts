// Ação do Svelte para o botão direito (menu de contexto próprio). Em vez do atributo `oncontextmenu` (que o Svelte
// delega a um único ouvinte na raiz), registra o ouvinte direto no elemento, e ainda cobre o caso de o WebView não
// entregar o `contextmenu`: se o botão direito for solto e o evento não chegar em instantes, abre do mesmo jeito.
// O próprio menu (MenuContexto) ignora fechamentos espúrios logo após abrir.

/** Tempo de espera pelo `contextmenu` depois de soltar o botão direito, antes de abrir pelo caminho alternativo. */
export const ESPERA_CONTEXTO_MS = 80;

export function aoContexto(no: HTMLElement, abrir: (e: MouseEvent) => void) {
  let atual = abrir;
  let ultimo = -Infinity;
  let espera: ReturnType<typeof setTimeout> | undefined;
  const agora = () => performance.now();

  const comEvento = (e: MouseEvent) => {
    clearTimeout(espera);
    ultimo = agora();
    atual(e);
  };
  const soltou = (e: PointerEvent) => {
    if (e.button !== 2) return;
    clearTimeout(espera);
    const t0 = agora();
    espera = setTimeout(() => {
      if (ultimo < t0) {
        ultimo = agora();
        atual(e);
      }
    }, ESPERA_CONTEXTO_MS);
  };
  no.addEventListener('contextmenu', comEvento);
  no.addEventListener('pointerup', soltou);
  return {
    update(novo: (e: MouseEvent) => void) {
      atual = novo;
    },
    destroy() {
      clearTimeout(espera);
      no.removeEventListener('contextmenu', comEvento);
      no.removeEventListener('pointerup', soltou);
    },
  };
}
