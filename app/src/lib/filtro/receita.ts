// Os filtros de imagem: a receita (quanto de cada ajuste), os prontos, os que a pessoa guardou e de que original cada
// imagem filtrada veio. TS puro.
export const AJUSTES = {
  cores: { nome: 'Cores', aba: 'cor', min: -100 }, calor: { nome: 'Calor', aba: 'cor', min: -100 },
  claridade: { nome: 'Claridade', aba: 'cor', min: -100 }, contraste: { nome: 'Contraste', aba: 'cor', min: -100 },
  desbotar: { nome: 'Desbotar', aba: 'cor', min: 0 }, poucas: { nome: 'Poucas cores', aba: 'cor', min: 0 },
  inverter: { nome: 'Inverter', aba: 'cor', min: 0 }, tingir: { nome: 'Tingir', aba: 'cor', min: 0 },
  acesas: { nome: 'Luzes acesas', aba: 'luz', min: 0 }, raios: { nome: 'Raios de sol', aba: 'luz', min: 0 },
  brilho: { nome: 'Brilho', aba: 'luz', min: 0 }, aurora: { nome: 'Aurora', aba: 'luz', min: 0 },
  beira: { nome: 'Beira escura', aba: 'luz', min: 0 },
  nevoeiro: { nome: 'Nevoeiro', aba: 'tempo', min: 0 }, chuva: { nome: 'Chuva', aba: 'tempo', min: 0 },
  neve: { nome: 'Neve', aba: 'tempo', min: 0 }, areia: { nome: 'Areia no vento', aba: 'tempo', min: 0 },
  brasas: { nome: 'Brasas', aba: 'tempo', min: 0 }, petalas: { nome: 'Pétalas', aba: 'tempo', min: 0 },
  velho: { nome: 'Papel velho', aba: 'papel', min: 0 }, grao: { nome: 'Grão', aba: 'papel', min: 0 },
  traco: { nome: 'Traço a tinta', aba: 'papel', min: 0 }, pontos: { nome: 'Pontos de jornal', aba: 'papel', min: 0 },
  tecido: { nome: 'Tecido', aba: 'papel', min: 0 },
} as const;
export type Ajuste = keyof typeof AJUSTES;
export const ABAS = [['cor', 'Cor'], ['luz', 'Luz'], ['tempo', 'Tempo'], ['papel', 'Papel']] as const;
export const ONDE = [['tudo', 'Na imagem toda'], ['beira', 'Só na beira'], ['meio', 'Só no meio'], ['cima', 'Só em cima'], ['baixo', 'Só embaixo']] as const;
export type Onde = (typeof ONDE)[number][0];

export type Receita = Partial<Record<Ajuste, number>> & {
  /** 0 a 100: quanto do filtro entra por cima do original */
  forca?: number;
  corTingir?: string;
  onde?: Onde;
};
export const COR_TINGIR = '#c08a4a';

export function lerReceita(v: unknown): Receita {
  const o = v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
  const r: Receita = {};
  const num = (x: unknown, min: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(100, Math.max(min, Math.round(x))) : null);
  for (const [k, a] of Object.entries(AJUSTES)) {
    const n = num(o[k], a.min);
    if (n) r[k as Ajuste] = n;
  }
  const forca = num(o.forca, 0);
  if (forca !== null && forca < 100) r.forca = forca;
  if (r.tingir && typeof o.corTingir === 'string' && /^#[0-9a-f]{6}$/i.test(o.corTingir)) r.corTingir = o.corTingir;
  if (ONDE.some(([id]) => id === o.onde) && o.onde !== 'tudo') r.onde = o.onde as Onde;
  return r;
}
/** não muda nada na imagem */
export const semEfeito = (r: Receita) => r.forca === 0 || !(Object.keys(AJUSTES) as Ajuste[]).some((k) => r[k]);

export interface Filtro { id: string; nome: string; grupo: string; r: Receita }
const f = (id: string, nome: string, grupo: string, r: Receita): Filtro => ({ id, nome, grupo, r });
export const PRONTOS: readonly Filtro[] = [
  f('nenhum', 'Sem filtro', 'Cor', {}),
  f('vivo', 'Cores vivas', 'Cor', { cores: 45, contraste: 14 }),
  f('desbotado', 'Desbotado', 'Cor', { cores: -45, desbotar: 55, contraste: -8 }),
  f('frio', 'Frio', 'Cor', { calor: -48, cores: 8, contraste: 8 }),
  f('quente', 'Quente', 'Cor', { calor: 45, cores: 10, claridade: 4 }),
  f('foto', 'Foto antiga', 'Cor', { cores: -70, tingir: 45, corTingir: '#b98b52', desbotar: 35, grao: 45, beira: 45 }),
  f('pb', 'Preto e branco', 'Cor', { cores: -100, contraste: 18 }),
  f('sonho', 'Sonho', 'Cor', { brilho: 65, cores: 15, desbotar: 20, calor: 8 }),
  f('pesadelo', 'Pesadelo', 'Cor', { cores: -55, tingir: 45, corTingir: '#8c1c1c', contraste: 38, claridade: -14, beira: 75 }),
  f('veneno', 'Veneno', 'Cor', { cores: -30, tingir: 50, corTingir: '#5fa03a', contraste: 15, nevoeiro: 18, beira: 40 }),
  f('amanhecer', 'Amanhecer', 'Hora do dia', { claridade: 12, calor: 24, desbotar: 28, raios: 55, brilho: 25 }),
  f('entardecer', 'Entardecer', 'Hora do dia', { calor: 72, contraste: 14, claridade: -7, tingir: 18, corTingir: '#e0702a', raios: 40, beira: 30 }),
  f('luar', 'Luar', 'Hora do dia', { cores: -55, calor: -45, claridade: -34, contraste: 12, brilho: 20, beira: 35 }),
  f('noite', 'Noite', 'Hora do dia', { cores: -45, calor: -60, claridade: -62, tingir: 25, corTingir: '#2f4a8a', beira: 45 }),
  f('acesa', 'Noite com luzes', 'Hora do dia', { cores: -30, calor: -45, claridade: -55, acesas: 85, beira: 35 }),
  f('aurora', 'Aurora boreal', 'Hora do dia', { claridade: -45, calor: -30, cores: -10, aurora: 85, beira: 25 }),
  f('nevoeiro', 'Nevoeiro', 'Tempo', { nevoeiro: 70, cores: -35, desbotar: 20 }),
  f('chuva', 'Chuva', 'Tempo', { chuva: 55, cores: -28, claridade: -16, calor: -15, nevoeiro: 12 }),
  f('tempestade', 'Tempestade', 'Tempo', { chuva: 95, cores: -50, claridade: -42, contraste: 16, calor: -22, beira: 45 }),
  f('neve', 'Neve', 'Tempo', { neve: 62, claridade: 10, calor: -22, cores: -20, nevoeiro: 14 }),
  f('nevasca', 'Nevasca', 'Tempo', { neve: 100, nevoeiro: 62, cores: -45, calor: -30, claridade: 8 }),
  f('areia', 'Vento de areia', 'Tempo', { areia: 75, calor: 38, cores: -15 }),
  f('primavera', 'Primavera', 'Tempo', { petalas: 55, claridade: 8, cores: 14, brilho: 18 }),
  f('incendio', 'Incêndio', 'Tempo', { brasas: 75, calor: 65, claridade: -20, contraste: 18, tingir: 22, corTingir: '#d8481a', beira: 45 }),
  f('mapa', 'Mapa antigo', 'Papel', { cores: -72, tingir: 60, corTingir: '#b58a4e', velho: 75, beira: 30, contraste: 8 }),
  f('gravura', 'Gravura', 'Papel', { traco: 90, cores: -100, velho: 40 }),
  f('jornal', 'Jornal', 'Papel', { pontos: 80, cores: -100, velho: 28, contraste: 12 }),
  f('tapecaria', 'Tapeçaria', 'Papel', { tecido: 80, poucas: 45, cores: 12, desbotar: 12 }),
  f('quadrinho', 'Quadrinho', 'Papel', { poucas: 60, traco: 30, cores: 40, contraste: 14 }),
];

// ---------- guardado neste computador ----------
type Armazem = Pick<Storage, 'getItem' | 'setItem'>;
const MEUS = 'wayfarer-meus-filtros-v1';
const ORIGENS = 'wayfarer-imagens-filtradas-v1';
const ler = (k: string, a: Armazem): unknown => {
  try { return JSON.parse(a.getItem(k) ?? 'null'); } catch { return null; }
};
const gravar = (k: string, v: unknown, a: Armazem) => {
  try { a.setItem(k, JSON.stringify(v)); } catch { /* sem espaço: vale só agora */ }
};
export function meusFiltros(a: Armazem = localStorage): Filtro[] {
  const l = ler(MEUS, a);
  return Array.isArray(l) ? l.flatMap((x) => (x && typeof x.id === 'string' && typeof x.nome === 'string' ? [f(x.id, x.nome.slice(0, 40), 'Meus', lerReceita(x.r))] : [])).slice(0, 60) : [];
}
export const guardarMeusFiltros = (l: readonly Filtro[], a: Armazem = localStorage) => gravar(MEUS, l.map(({ id, nome, r }) => ({ id, nome, r })), a);

export interface Origem { de: string; r: Receita }
function origens(a: Armazem): Record<string, unknown> {
  const o = ler(ORIGENS, a);
  return o && typeof o === 'object' && !Array.isArray(o) ? (o as Record<string, unknown>) : {};
}
/** de que imagem esta veio, e com que filtro (`null` = é um original) */
export function origemDe(caminho: string, a: Armazem = localStorage): Origem | null {
  const o = origens(a);
  const x = Object.hasOwn(o, caminho) ? (o[caminho] as Origem | null) : null;
  return x && typeof x.de === 'string' ? { de: x.de, r: lerReceita(x.r) } : null;
}
export function lembrarOrigem(caminho: string, o: Origem, a: Armazem = localStorage) {
  gravar(ORIGENS, Object.fromEntries([...Object.entries(origens(a)).filter(([k]) => k !== caminho), [caminho, o]].slice(-800)), a);
}
