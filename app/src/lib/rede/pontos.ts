// Aplica na ficha local o que o mestre alterou (PV, PM, temporários, condições). TS puro.
// Valores chegam absolutos; seguem as mesmas regras da ficha (limites de PV/PM, "cheio" = null).
import { comCondicoes } from '../regras/danoFicha';
import { limitarPm, limitarPv } from '../regras/pontos';
import type { Ficha } from '../regras/tipos';
import type { PatchPontos } from './protocolo';

const temp = (n: number) => Math.max(0, Math.min(9999, Math.trunc(Number.isFinite(n) ? n : 0)));

/** Devolve uma cópia da ficha com as alterações. `condicaoExiste` descarta ids que a ficha não conhece. */
export function aplicarPontos(f: Ficha, p: PatchPontos, pvMax: number, pmMax: number, condicaoExiste: (id: string) => boolean = () => true): Ficha {
  let n: Ficha = { ...f };
  if (p.pv !== undefined) {
    const v = limitarPv(p.pv, pvMax);
    n.pvAtual = v >= pvMax ? null : v;
  }
  if (p.pm !== undefined) {
    const v = limitarPm(p.pm, pmMax);
    n.pmAtual = v >= pmMax ? null : v;
  }
  if (p.pvTemp !== undefined) n.pvTemp = temp(p.pvTemp);
  if (p.pmTemp !== undefined) n.pmTemp = temp(p.pmTemp);
  if (p.condicoes !== undefined) n = comCondicoes(n, [...new Set(p.condicoes)].filter(condicaoExiste));
  if (p.livroARisca === false) n.livroARisca = false;
  else if (p.livroARisca === true) delete n.livroARisca;
  return n;
}
