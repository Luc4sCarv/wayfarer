// Janelas separadas de ficha (só funcionam dentro do Tauri).
import { WebviewWindow } from '@tauri-apps/api/webviewWindow';

const PREFIXO = 'ficha-';

export const noTauri = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
export const labelDeFicha = (id: string) => `${PREFIXO}${id}`;
export const urlJanelaFicha = (id: string) => `index.html?janela=ficha&id=${encodeURIComponent(id)}`;

/** ids das fichas que estão abertas em janela própria. */
export async function janelasFichaAbertas(): Promise<string[]> {
  if (!noTauri()) return [];
  const todas = await WebviewWindow.getAll();
  return todas.map((w) => w.label).filter((l) => l.startsWith(PREFIXO)).map((l) => l.slice(PREFIXO.length));
}

export async function focarJanelaFicha(id: string): Promise<boolean> {
  const w = await WebviewWindow.getByLabel(labelDeFicha(id));
  if (!w) return false;
  await w.unminimize();
  await w.show();
  await w.setFocus();
  return true;
}

/** Foca a janela da ficha se existir; senão cria. Retorna true se criou. */
export async function abrirOuFocarJanelaFicha(id: string, titulo: string): Promise<boolean> {
  if (await focarJanelaFicha(id)) return false;
  const w = new WebviewWindow(labelDeFicha(id), {
    url: urlJanelaFicha(id),
    title: titulo,
    width: 900,
    height: 800,
    minWidth: 620,
    minHeight: 420,
    resizable: true,
    decorations: false,
    shadow: true,
    center: true,
    theme: 'dark',
  });
  await new Promise<void>((ok, erro) => {
    void w.once('tauri://created', () => ok());
    void w.once('tauri://error', (e) => erro(new Error(String(e.payload))));
  });
  return true;
}
