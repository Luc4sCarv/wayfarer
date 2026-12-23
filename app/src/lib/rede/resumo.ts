// Resumo público de uma ficha (o que todos na mesa veem). Usa os cálculos da ficha sem alterá-los.
import { catalogo as catalogoPadrao } from '../conteudo';
import { calcular } from '../regras/calculos';
import type { Catalogo, Ficha } from '../regras/tipos';
import type { ResumoFicha } from './protocolo';
import { MAX_HISTORIA_RESUMO, ehMoldura } from '../regras/molduras';

export function resumoDeFicha(f: Ficha, cat: Catalogo = catalogoPadrao): ResumoFicha {
  const d = calcular(f, cat);
  return {
    personagem: f.nome.trim(),
    classe: d.niveisClasse.length > 1 ? d.niveisClasse.map((n) => `${cat.classes[n.classe]?.nome ?? n.classe} ${n.nivel}`).join(' / ') : (cat.classes[f.classeId]?.nome ?? ''),
    nivel: d.nivel,
    pv: f.pvAtual ?? d.pvMax.total,
    pvMax: d.pvMax.total,
    pvTemp: f.pvTemp ?? 0,
    pm: f.pmAtual ?? d.pmMax.total,
    pmMax: d.pmMax.total,
    pmTemp: f.pmTemp ?? 0,
    defesa: d.defesa.total,
    condicoes: [...f.condicoes],
    ...(f.historiaResumo?.trim() ? { historiaResumo: f.historiaResumo.slice(0, MAX_HISTORIA_RESUMO) } : {}),
    ...(ehMoldura(f.moldura) ? { moldura: f.moldura } : {}),
  };
}
