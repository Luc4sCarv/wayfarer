// Menu de botão direito da galeria ("Mapas e recursos"): o que aparece para cada alvo. TS puro.
export type AlvoMenu = 'pasta' | 'item' | 'vazio' | 'arvore-vazia';
export type AcaoMenu =
  | 'abrir' | 'nova-pasta' | 'nova-principal' | 'enviar' | 'revelar' | 'recortar' | 'copiar' | 'colar'
  | 'renomear' | 'excluir' | 'copiar-caminho' | 'atualizar';

export interface EntradaMenu {
  /** undefined = separador */
  acao?: AcaoMenu;
  rotulo?: string;
  atalho?: string;
  perigo?: boolean;
  desabilitado?: boolean;
}

export interface ContextoMenu {
  alvo: AlvoMenu;
  /** a pasta é a Biblioteca (raiz fixa) */
  biblioteca?: boolean;
  /** a pasta é uma pasta principal criada pelo usuário */
  principal?: boolean;
  /** há mais de um selecionado e o alvo faz parte da seleção */
  varios?: boolean;
  /** há algo para colar e dá para colar no destino */
  podeColar?: boolean;
  /** rodando no app (Explorer disponível) */
  noApp?: boolean;
}

const SEP: EntradaMenu = {};

/** Monta as entradas (sem separadores duplicados nem nas pontas). */
export function entradasDoMenu(c: ContextoMenu): EntradaMenu[] {
  const sel = !!c.varios;
  const fixa = !!c.biblioteca || !!c.principal; // não recorta/copia pasta principal
  const colar: EntradaMenu = { acao: 'colar', rotulo: 'Colar', atalho: 'Ctrl+V', desabilitado: !c.podeColar };
  const revelar: EntradaMenu[] = c.noApp ? [{ acao: 'revelar', rotulo: 'Revelar no Explorer' }] : [];
  let l: EntradaMenu[] = [];
  if (c.alvo === 'pasta') {
    l = [
      ...(sel ? [] : [{ acao: 'abrir', rotulo: 'Abrir' } as EntradaMenu, { acao: 'nova-pasta', rotulo: 'Nova pasta' } as EntradaMenu, { acao: 'enviar', rotulo: 'Enviar arquivo…' } as EntradaMenu]),
      ...(c.biblioteca || c.principal ? [{ acao: 'nova-principal', rotulo: 'Nova pasta principal' } as EntradaMenu] : []),
      SEP,
      ...(sel ? [] : revelar),
      ...(sel || !revelar.length ? [] : [SEP]),
      ...(fixa ? [] : [{ acao: 'recortar', rotulo: 'Recortar', atalho: 'Ctrl+X' } as EntradaMenu, { acao: 'copiar', rotulo: 'Copiar', atalho: 'Ctrl+C' } as EntradaMenu]),
      ...(sel ? [] : [colar]),
      SEP,
      ...(c.biblioteca ? [] : [
        ...(sel ? [] : [{ acao: 'renomear', rotulo: 'Renomear', atalho: 'F2' } as EntradaMenu]),
        { acao: 'excluir', rotulo: 'Excluir', atalho: 'Del', perigo: true } as EntradaMenu,
      ]),
      SEP,
      ...(sel ? [] : [{ acao: 'copiar-caminho', rotulo: 'Copiar caminho' } as EntradaMenu]),
    ];
  } else if (c.alvo === 'item') {
    l = [
      ...(sel ? [] : [{ acao: 'abrir', rotulo: 'Abrir' } as EntradaMenu, ...revelar, SEP]),
      { acao: 'recortar', rotulo: 'Recortar', atalho: 'Ctrl+X' },
      { acao: 'copiar', rotulo: 'Copiar', atalho: 'Ctrl+C' },
      ...(sel ? [] : [colar]),
      SEP,
      ...(sel ? [] : [{ acao: 'renomear', rotulo: 'Renomear', atalho: 'F2' } as EntradaMenu]),
      { acao: 'excluir', rotulo: 'Excluir', atalho: 'Del', perigo: true },
      SEP,
      ...(sel ? [] : [{ acao: 'copiar-caminho', rotulo: 'Copiar caminho' } as EntradaMenu]),
    ];
  } else if (c.alvo === 'vazio') {
    l = [
      { acao: 'nova-pasta', rotulo: 'Nova pasta' },
      { acao: 'enviar', rotulo: 'Enviar arquivo…' },
      SEP,
      colar,
      SEP,
      ...revelar,
      { acao: 'copiar-caminho', rotulo: 'Copiar caminho da pasta' },
      { acao: 'atualizar', rotulo: 'Atualizar' },
    ];
  } else {
    l = [{ acao: 'nova-principal', rotulo: 'Nova pasta principal' }, { acao: 'atualizar', rotulo: 'Atualizar' }];
  }
  const out: EntradaMenu[] = [];
  for (const e of l) if (e.acao || (out.length && out[out.length - 1].acao)) out.push(e);
  if (out.length && !out[out.length - 1].acao) out.pop();
  return out;
}

/** Atalho de teclado (com a árvore/galeria em foco) -> ação. */
export function acaoDaTecla(e: { key: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; shiftKey?: boolean }): AcaoMenu | null {
  if (e.altKey) return null;
  const ctrl = !!(e.ctrlKey || e.metaKey);
  const k = e.key.toLowerCase();
  if (!ctrl && !e.shiftKey && e.key === 'F2') return 'renomear';
  if (!ctrl && e.key === 'Delete') return 'excluir';
  if (ctrl && !e.shiftKey && k === 'x') return 'recortar';
  if (ctrl && !e.shiftKey && k === 'c') return 'copiar';
  if (ctrl && !e.shiftKey && k === 'v') return 'colar';
  return null;
}
