// "O que há de novo": as notas de cada versão (src/lib/novidades/<versão>.md, cópia de docs/publicar/notas-*.md)
// aparecem uma vez depois que o app se atualiza, e a lista inteira fica em Configurações > Atualizações.
// Markdown simples: "# título", "## seção", "- item", parágrafo e **negrito**. Nada vira HTML cru.
import { version as VERSAO_APP } from '../../package.json';

export { VERSAO_APP };
export const CH_VERSAO_VISTA = 'wayfarer-versao-vista-v1';

export type Trecho = { texto: string; negrito: boolean };
export type Bloco = { tipo: 'secao'; texto: Trecho[] } | { tipo: 'paragrafo'; texto: Trecho[] } | { tipo: 'lista'; itens: Trecho[][] };
export type Notas = { versao: string; titulo: string; blocos: Bloco[] };

/** "**a** b" -> [{a, negrito}, { b}] */
export function trechos(linha: string): Trecho[] {
  const out: Trecho[] = [];
  linha.split('**').forEach((t, i) => {
    if (t) out.push({ texto: t, negrito: i % 2 === 1 });
  });
  return out;
}

export function lerNotas(versao: string, md: string): Notas {
  let titulo = `Wayfarer ${versao}`;
  const blocos: Bloco[] = [];
  let para: string[] = [];
  const fecharPara = () => {
    if (para.length) blocos.push({ tipo: 'paragrafo', texto: trechos(para.join(' ')) });
    para = [];
  };
  for (const cru of md.replace(/\r/g, '').split('\n')) {
    const l = cru.trim();
    if (!l) {
      fecharPara();
      continue;
    }
    if (l.startsWith('# ')) {
      fecharPara();
      titulo = l.slice(2).trim();
    } else if (l.startsWith('## ')) {
      fecharPara();
      blocos.push({ tipo: 'secao', texto: trechos(l.slice(3).trim()) });
    } else if (/^[-*] /.test(l)) {
      fecharPara();
      const ult = blocos[blocos.length - 1];
      const item = trechos(l.slice(2).trim());
      if (ult?.tipo === 'lista') ult.itens.push(item);
      else blocos.push({ tipo: 'lista', itens: [item] });
    } else para.push(l);
  }
  fecharPara();
  return { versao, titulo, blocos };
}

/** -1, 0 ou 1, comparando "0.3.10" com "0.3.9" por número. */
export function compararVersoes(a: string, b: string): number {
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
}

const arquivos = import.meta.glob('./novidades/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

/** Todas as versões com notas, da mais nova para a mais antiga. */
export const TODAS: Notas[] = Object.entries(arquivos)
  .map(([caminho, md]) => lerNotas(caminho.replace(/^.*\/(.+)\.md$/, '$1'), md))
  .sort((a, b) => compararVersoes(b.versao, a.versao));

type Armazem = Pick<Storage, 'getItem' | 'setItem'>;
const padrao = (): Armazem | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

/**
 * Notas a mostrar ao abrir: as versões depois da última vista, até a atual. Primeira abertura de quem já usava
 * (tem perfil, mas nenhuma versão vista: veio da 0.3.2 ou antes) mostra só a atual; instalação nova não mostra nada.
 */
export function novidadesAoAbrir(todas: Notas[] = TODAS, atual: string = VERSAO_APP, a: Armazem | null = padrao()): Notas[] {
  let vista: string | null = null;
  let usava = false;
  try {
    vista = a?.getItem(CH_VERSAO_VISTA) ?? null;
    usava = !!a?.getItem('wayfarer-perfil-v1');
  } catch {
    return [];
  }
  if (!vista) return usava ? todas.filter((n) => n.versao === atual) : [];
  return todas.filter((n) => compararVersoes(n.versao, vista) > 0 && compararVersoes(n.versao, atual) <= 0);
}

export function marcarVista(atual: string = VERSAO_APP, a: Armazem | null = padrao()): void {
  try {
    a?.setItem(CH_VERSAO_VISTA, atual);
  } catch {
    /* ignora */
  }
}

/** Pedido para abrir a janela com a lista completa (botão em Configurações). */
export const verTodasAsNovidades = () => window.dispatchEvent(new CustomEvent('wayfarer-novidades'));
