// Escala da interface (Configurações > Aparência): aumenta ou diminui o app inteiro, em todas as janelas.
// No app de verdade usa o zoom do próprio WebView (como o zoom do navegador: nenhuma conta de mouse muda);
// fora do Tauri (testes no navegador) cai no `zoom` do CSS. Também por Ctrl + / Ctrl − / Ctrl 0.
// "Automática" (o padrão) olha o monitor: largura em pontos dividida pela escala do Windows. Até ~1920 fica 100%;
// num 2K com o Windows em 100% (2560) vai a 135%; num 4K em 100% (3840), 200%. Monitor pequeno (< 1600) fica 90%.
import type { Armazem } from './preferencias';

export const CH_ESCALA = 'wayfarer-escala-v1';
export const ESCALA_MIN = 50;
export const ESCALA_MAX = 200;
export const ESCALA_PASSO = 10;
export const ESCALA_PADRAO = 100;

/** Escala escolhida: número em % (100 = normal) ou 'auto'. Nada gravado = 'auto'. */
export type Escolha = number | 'auto';

const noTauri = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

const padrao = (): Armazem | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

/** Prende entre o mínimo e o máximo, em múltiplos de 5. */
export const ajustarEscala = (n: number): number => Math.min(ESCALA_MAX, Math.max(ESCALA_MIN, Math.round(n / 5) * 5));

export function carregarEscolha(a: Armazem | null = padrao()): Escolha {
  try {
    const v = a?.getItem(CH_ESCALA);
    const n = Number(v);
    return v && v !== 'auto' && Number.isFinite(n) && n > 0 ? ajustarEscala(n) : 'auto';
  } catch {
    return 'auto';
  }
}

export function salvarEscala(n: Escolha, a: Armazem | null = padrao()): void {
  try {
    if (n === 'auto') a?.removeItem(CH_ESCALA);
    else a?.setItem(CH_ESCALA, String(ajustarEscala(n)));
  } catch {
    /* ignora */
  }
}

/** Escala automática pela largura útil do monitor (pontos ÷ escala do Windows). */
export function escalaParaLargura(larguraUtil: number): number {
  if (!(larguraUtil > 0)) return ESCALA_PADRAO;
  if (larguraUtil < 1600) return 90;
  return ajustarEscala(Math.max(ESCALA_PADRAO, (larguraUtil / 1920) * 100));
}

let auto = ESCALA_PADRAO;
export const escalaAutomatica = () => auto;

/** Mede o monitor da janela e guarda a escala automática. Fora do app (testes no navegador) fica 100%. */
export async function medirMonitor(): Promise<number> {
  try {
    if (noTauri()) {
      const { currentMonitor } = await import('@tauri-apps/api/window');
      const m = await currentMonitor();
      if (m) return (auto = escalaParaLargura(m.size.width / (m.scaleFactor || 1)));
    }
  } catch {
    /* sem monitor: fica como está */
  }
  return auto;
}

/** Em % (a automática já resolvida); 100 = tamanho normal. */
export function carregarEscala(a: Armazem | null = padrao()): number {
  const e = carregarEscolha(a);
  return e === 'auto' ? auto : e;
}

/** Próximo passo para cima (+1) ou para baixo (−1), parando nas pontas. */
export function passoEscala(atual: number, dir: 1 | -1): number {
  const base = dir > 0 ? Math.floor(atual / ESCALA_PASSO) * ESCALA_PASSO + ESCALA_PASSO : Math.ceil(atual / ESCALA_PASSO) * ESCALA_PASSO - ESCALA_PASSO;
  return ajustarEscala(base);
}

/** Aplica nesta janela. */
export async function aplicarEscala(n: number = carregarEscala()): Promise<void> {
  if (typeof document === 'undefined') return;
  const f = ajustarEscala(n) / 100;
  if (noTauri()) {
    try {
      const { getCurrentWebview } = await import('@tauri-apps/api/webview');
      await getCurrentWebview().setZoom(f);
      document.documentElement.style.removeProperty('zoom');
      return;
    } catch {
      /* testes com o invoke simulado: cai no CSS */
    }
  }
  if (f === 1) document.documentElement.style.removeProperty('zoom');
  else document.documentElement.style.setProperty('zoom', String(f));
}

const avisar = (v: number) => window.dispatchEvent(new CustomEvent('wayfarer-escala', { detail: v }));

/** Muda, grava e aplica; as outras janelas acompanham pelo evento `storage`. Devolve a escala em %. */
export function mudarEscala(n: Escolha): number {
  salvarEscala(n);
  const v = carregarEscala();
  void aplicarEscala(v);
  avisar(v);
  return v;
}

/** Mede o monitor, aplica, e liga Ctrl + / Ctrl − / Ctrl 0, a troca de monitor e o aviso de outra janela. */
export function iniciarEscala(): () => void {
  if (typeof window === 'undefined') return () => {};
  const medirEAplicar = async () => {
    await medirMonitor();
    const v = carregarEscala();
    await aplicarEscala(v);
    avisar(v);
  };
  void medirEAplicar();
  // a janela foi para outro monitor ou a escala do Windows mudou: refaz a conta da automática
  const marca = () => (typeof screen === 'undefined' ? '' : `${screen.width * devicePixelRatio}x${screen.height * devicePixelRatio}`);
  let ultimo = marca();
  const mudouTela = () => {
    const agora = marca();
    if (agora === ultimo) return;
    ultimo = agora;
    if (carregarEscolha() === 'auto') void medirEAplicar();
  };
  const tecla = (e: KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key;
    let novo: Escolha | null = null;
    if (k === '+' || k === '=' || e.code === 'NumpadAdd') novo = passoEscala(carregarEscala(), 1);
    else if (k === '-' || k === '_' || e.code === 'NumpadSubtract') novo = passoEscala(carregarEscala(), -1);
    else if (k === '0' || e.code === 'Numpad0') novo = 'auto';
    if (novo === null) return;
    e.preventDefault();
    mudarEscala(novo);
  };
  const outra = (e: StorageEvent) => {
    if (e.key === null || e.key === CH_ESCALA) {
      const v = carregarEscala();
      void aplicarEscala(v);
      avisar(v);
    }
  };
  window.addEventListener('keydown', tecla, true);
  window.addEventListener('storage', outra);
  window.addEventListener('resize', mudouTela);
  return () => {
    window.removeEventListener('keydown', tecla, true);
    window.removeEventListener('storage', outra);
    window.removeEventListener('resize', mudouTela);
  };
}
