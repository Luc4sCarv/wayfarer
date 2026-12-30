import { classeBaseId } from './classes';
import { niveisEfetivos, nivelTotal } from './niveis';
import type { Catalogo, Deus, Ficha } from './tipos';

export function complicacaoAtiva(f: Ficha, cat: Catalogo) {
  const id = f.complicacao?.ativa && f.complicacao.id;
  const c = id ? cat.complicacoes?.[id] : undefined;
  if (!c || c.faltando || (c.classe && classeBaseId(c.classe, cat) !== classeBaseId(f.classeId, cat) && f.livroARisca !== false)) return undefined;
  return c;
}

export function poderDaComplicacao(f: Ficha, cat: Catalogo): string | undefined {
  const c = complicacaoAtiva(f, cat);
  const id = f.complicacao?.poder;
  const p = id ? cat.poderes[id] : undefined;
  if (!c || !p || p.faltando || p.categoria === 'concedido') return undefined;
  if (!c.classe || f.livroARisca === false) return id;
  const nivel = nivelTotal(f, cat.xpPorNivel);
  const daClasse = niveisEfetivos(f, nivel).find((n) => classeBaseId(n.classe, cat) === classeBaseId(c.classe, cat))?.nivel ?? 0;
  return 2 * daClasse >= nivel ? id : undefined;
}

export function distincoesAtivas(f: Ficha, cat: Catalogo) {
  return (f.distincoes ?? []).flatMap((id) => {
    const d = cat.distincoes?.[id];
    return d && !d.faltando ? [d] : [];
  });
}

export function poderDistincaoAtivo(id: string, f: Ficha, cat: Catalogo): boolean {
  const d = cat.poderes[id]?.distincao;
  if (!d || f.livroARisca === false) return true;
  return !!cat.distincoes?.[d] && !cat.distincoes[d].faltando &&
    !!f.distincoes?.includes(d) && nivelTotal(f, cat.xpPorNivel) >= 5;
}

export const limiteDivino = (deus: Deus | undefined, tradicao: string) =>
  tradicao === 'divina' ? deus?.status_divino : undefined;
