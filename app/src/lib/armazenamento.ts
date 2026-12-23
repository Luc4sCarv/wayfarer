import { fichaDeJson, fichaNova, fichaParaJson, semRetrato } from './regras/ficha';
import type { Ficha } from './regras/tipos';

const CHAVE = 'vtt-t20-ficha-v1';

export function carregarAutosave(): Ficha {
  try {
    const txt = localStorage.getItem(CHAVE);
    if (txt) return fichaDeJson(txt);
  } catch {
    /* ficha corrompida: começa nova */
  }
  return fichaNova();
}

export function salvarAutosave(f: Ficha): void {
  try {
    localStorage.setItem(CHAVE, fichaParaJson(f));
  } catch {
    /* sem espaço / modo privado: ignora */
  }
}

export function baixarJson(f: Ficha): void {
  const blob = new Blob([fichaParaJson(semRetrato(f))], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ficha-${(f.nome || 'sem-nome').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
