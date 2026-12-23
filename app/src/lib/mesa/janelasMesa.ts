// Janelas flutuantes da mesa (Combate, Chat flutuante): caixa (posição e tamanho) lembrada por usuário. TS puro.
export interface RetJanela { x: number; y: number; l: number; a: number }

export const JANELA_L_MIN = 240;
export const JANELA_A_MIN = 150;
export type ArmazemJanela = Pick<Storage, 'getItem' | 'setItem'>;

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Cabe na área da mesa: tamanho entre o mínimo e a área, posição dentro dela. */
export function limitarJanela(r: RetJanela, areaL: number, areaA: number, minL = JANELA_L_MIN, minA = JANELA_A_MIN): RetJanela {
  const l = Math.round(Math.min(Math.max(minL, r.l), Math.max(minL, areaL)));
  const a = Math.round(Math.min(Math.max(minA, r.a), Math.max(minA, areaA)));
  return {
    l,
    a,
    x: Math.round(Math.min(Math.max(0, areaL - l), Math.max(0, r.x))),
    y: Math.round(Math.min(Math.max(0, areaA - a), Math.max(0, r.y))),
  };
}

export const chaveJanela = (usuario: string, id: string) => `wayfarer-janela-${id}-v1-${(usuario || 'aventureiro').trim().toLowerCase().slice(0, 40)}`;

export function janelaDeJson(txt: string | null): RetJanela | null {
  try {
    const v = JSON.parse(txt ?? '');
    return v && num(v.x) && num(v.y) && num(v.l) && num(v.a) ? { x: v.x, y: v.y, l: v.l, a: v.a } : null;
  } catch {
    return null;
  }
}

const padrao = (): ArmazemJanela | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};
export function carregarJanela(usuario: string, id: string, a: ArmazemJanela | null = padrao()): RetJanela | null {
  try {
    return janelaDeJson(a?.getItem(chaveJanela(usuario, id)) ?? null);
  } catch {
    return null;
  }
}
export function salvarJanela(usuario: string, id: string, r: RetJanela, a: ArmazemJanela | null = padrao()): void {
  try {
    a?.setItem(chaveJanela(usuario, id), JSON.stringify(r));
  } catch {
    /* ignora */
  }
}
