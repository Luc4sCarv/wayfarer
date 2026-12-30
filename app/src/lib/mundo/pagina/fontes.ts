// As fontes dos textos: as que vêm com o programa (fontes.css, licença SIL OFL) e as letras das línguas do mundo.
import './fontes.css';
import type { Lingua } from '../../lingua/modelo';
import { FONTES } from './listaDeFontes';
import { familiaDaLingua, montarFonte } from './fonteDaLingua';

export { FONTES };

const postas = new Map<string, { letras: Lingua['letras']; face: FontFace }>();
/** Deixa prontas as letras das línguas; só refaz a que mudou. */
export function carregarFontesDasLinguas(linguas: readonly Lingua[]) {
  if (typeof FontFace === 'undefined') return;
  const agora = new Set(linguas.map((l) => l.id));
  for (const [id, p] of postas) if (!agora.has(id)) {
    document.fonts.delete(p.face);
    postas.delete(id);
  }
  for (const l of linguas) {
    const antes = postas.get(l.id);
    if (antes?.letras === l.letras) continue;
    const face = new FontFace(familiaDaLingua(l.id), montarFonte(l.letras) as BufferSource);
    if (antes) document.fonts.delete(antes.face);
    document.fonts.add(face);
    postas.set(l.id, { letras: l.letras, face });
  }
}
