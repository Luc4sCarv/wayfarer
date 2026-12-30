// Janelas separadas de ficha (só funcionam dentro do Tauri).
import { WebviewWindow } from '@tauri-apps/api/webviewWindow';
import { SISTEMA_ATIVO_ID } from './sistemaAtivo';
import { livrosAtivos } from './conteudo';

const PREFIXO = 'ficha-';

export const noTauri = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
export const labelDeFicha = (id: string) => `${PREFIXO}${id}`;
// o sistema e os livros vão no endereço: a janela abre com os da principal
export const urlJanelaFicha = (id: string) => {
  const livros = livrosAtivos();
  return `index.html?janela=ficha&id=${encodeURIComponent(id)}&sistema=${SISTEMA_ATIVO_ID}${livros.length ? `&livros=${livros.join(',')}` : ''}`;
};

/** ids das fichas que estão abertas em janela própria. */
export async function janelasFichaAbertas(): Promise<string[]> {
  if (!noTauri()) return [];
  const todas = await WebviewWindow.getAll();
  return todas.map((w) => w.label).filter((l) => l.startsWith(PREFIXO)).map((l) => l.slice(PREFIXO.length));
}

export async function fecharJanelasFicha(): Promise<void> {
  if (!noTauri()) return;
  for (const w of await WebviewWindow.getAll()) if (w.label.startsWith(PREFIXO)) await w.close();
}

export async function focarJanelaFicha(id: string): Promise<boolean> {
  const w = await WebviewWindow.getByLabel(labelDeFicha(id));
  if (!w) return false;
  await w.unminimize();
  await w.show();
  await w.setFocus();
  return true;
}

/** A ficha de uma ameaça da mesa em janela própria; quem manda nela é a mesa (mesa/ponteAmeaca.ts). */
export const urlJanelaAmeaca = (id: string) => urlJanelaFicha(id).replace('janela=ficha', 'janela=ameaca');
export async function abrirOuFocarJanelaAmeaca(id: string, titulo: string): Promise<void> {
  const label = `ameaca-${id}`;
  const existe = await WebviewWindow.getByLabel(label);
  if (existe) {
    await existe.unminimize();
    await existe.show();
    await existe.setFocus();
    return;
  }
  await criarJanela(label, urlJanelaAmeaca(id), titulo, 480, 760, 360);
}

/** Foca a janela da ficha se existir; senão cria. Retorna true se criou. */
export async function abrirOuFocarJanelaFicha(id: string, titulo: string): Promise<boolean> {
  if (await focarJanelaFicha(id)) return false;
  await criarJanela(labelDeFicha(id), urlJanelaFicha(id), titulo, 900, 800, 620);
  return true;
}

async function criarJanela(label: string, url: string, title: string, width: number, height: number, minWidth: number): Promise<void> {
  const w = new WebviewWindow(label, {
    url,
    title,
    width,
    height,
    minWidth,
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
}
