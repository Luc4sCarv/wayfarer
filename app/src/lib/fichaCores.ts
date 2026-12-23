// Cores personalizadas da ficha (por ficha, por cima do tema). TypeScript puro: valida as cores, deriva os tokens `--f-*`
// e calcula o contraste. A UI só chama `estiloCores` e `avisosContraste`.

export type ChaveCor = 'acento' | 'fundo' | 'bloco' | 'texto' | 'borda';
export type Cores = Partial<Record<ChaveCor, string>>;

export const CORES: { id: ChaveCor; rotulo: string; dica: string }[] = [
  { id: 'acento', rotulo: 'Destaque', dica: 'Botões ativos, números e abas em destaque' },
  { id: 'fundo', rotulo: 'Fundo', dica: 'Fundo da folha (desliga a moldura de pergaminho)' },
  { id: 'bloco', rotulo: 'Fundo dos blocos', dica: 'Fundo de cada bloco' },
  { id: 'texto', rotulo: 'Texto', dica: 'Cor do texto' },
  { id: 'borda', rotulo: 'Bordas', dica: 'Contorno dos blocos e campos' },
];

/** Aceita #rgb ou #rrggbb; devolve #rrggbb minúsculo. Qualquer outra coisa: undefined. */
export function corValida(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined;
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v.trim());
  if (!m) return undefined;
  const h = m[1].toLowerCase();
  return '#' + (h.length === 3 ? h.replace(/./g, (c) => c + c) : h);
}

/** Lê as cores salvas: só chaves conhecidas com cor válida; o resto é ignorado. */
export function normalizarCores(v: unknown): Cores {
  const saida: Cores = {};
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return saida;
  for (const { id } of CORES) {
    const c = corValida((v as Record<string, unknown>)[id]);
    if (c) saida[id] = c;
  }
  return saida;
}

export const semCores = (c: Cores): boolean => CORES.every((k) => !c[k.id]);

/** Paletas prontas de destaque: uma versão para temas claros e outra para temas escuros (legível sobre o fundo). */
export const PALETAS: { id: string; rotulo: string; claro: string; escuro: string }[] = [
  { id: 'tijolo', rotulo: 'Tijolo', claro: '#8a2b1a', escuro: '#e0805f' },
  { id: 'carmesim', rotulo: 'Carmesim', claro: '#a3171f', escuro: '#e8604c' },
  { id: 'salvia', rotulo: 'Sálvia', claro: '#3f6b4a', escuro: '#a9cdb0' },
  { id: 'azul', rotulo: 'Azul', claro: '#1f5a8f', escuro: '#7fb0d6' },
  { id: 'roxo', rotulo: 'Roxo', claro: '#6b3a8a', escuro: '#c39bdf' },
  { id: 'dourado', rotulo: 'Dourado', claro: '#7a5600', escuro: '#d9ae3f' },
];

/** Paletas prontas completas (as 5 cores de uma vez). O visual do antigo tema Tormenta20 (grafite, carmesim) agora é uma paleta. */
export const PALETAS_PRONTAS: { id: string; rotulo: string; cores: Required<Cores> }[] = [
  { id: 'tormenta20', rotulo: 'Tormenta20 (grafite e carmesim)', cores: { acento: '#e8604c', fundo: '#110e0d', bloco: '#1e1a19', texto: '#efe6d4', borda: '#4b4644' } },
];

// ---------- cor ----------
type RGB = [number, number, number];
const rgbDe = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
const hexDe = ([r, g, b]: RGB) => '#' + [r, g, b].map((n) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0')).join('');

/** Luminância relativa (WCAG). */
export function luminancia(hex: string): number {
  const [r, g, b] = rgbDe(hex).map((n) => {
    const s = n / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** Razão de contraste (WCAG) entre duas cores #rrggbb, de 1 a 21. */
export function contraste(a: string, b: string): number {
  const la = luminancia(a);
  const lb = luminancia(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
/** Mistura `a` (peso 1-t) com `b` (peso t). */
export function misturar(a: string, b: string, t: number): string {
  const x = rgbDe(a);
  const y = rgbDe(b);
  return hexDe([0, 1, 2].map((i) => x[i] * (1 - t) + y[i] * t) as RGB);
}
const rgba = (hex: string, a: number) => `rgba(${rgbDe(hex).join(', ')}, ${a})`;
/** Preto ou branco, o que ler melhor sobre `fundo`. */
export const corSobre = (fundo: string): string => (contraste(fundo, '#ffffff') >= contraste(fundo, '#111111') ? '#ffffff' : '#111111');

// ---------- bases dos temas (aproximação sólida das cores do CSS, para derivar e medir contraste) ----------
export interface BaseTema {
  texto: string;
  fundo: string;
  bloco: string;
  borda: string;
  acento: string;
  escuro: boolean;
}
export const BASES: Record<string, BaseTema> = {
  claro: { texto: '#1f2328', fundo: '#ffffff', bloco: '#f3f4f6', borda: '#d0d5dd', acento: '#3f6b4a', escuro: false },
  escuro: { texto: '#ececec', fundo: '#151515', bloco: '#1a1a1a', borda: '#333333', acento: '#a9cdb0', escuro: true },
  pergaminho: { texto: '#2b1d12', fundo: '#e3dac3', bloco: '#ebe3cc', borda: '#7a5c40', acento: '#8a2b1a', escuro: false },
  classica: { texto: '#000000', fundo: '#f7f5f6', bloco: '#f7f5f6', borda: '#000000', acento: '#a91e27', escuro: false },
};
const baseDe = (tema: string): BaseTema => BASES[tema] ?? BASES.escuro;

/** Cores em uso: as do tema com as personalizadas por cima. */
export function coresEfetivas(tema: string, cores: Cores): Record<ChaveCor, string> {
  const b = baseDe(tema);
  return { acento: cores.acento ?? b.acento, fundo: cores.fundo ?? b.fundo, bloco: cores.bloco ?? b.bloco, texto: cores.texto ?? b.texto, borda: cores.borda ?? b.borda };
}

export const MIN_CONTRASTE = 4.5;
/** Avisos de legibilidade (texto: contraste < 4,5:1 sobre o fundo ou sobre os blocos). Vazio se nada foi personalizado. */
export function avisosContraste(tema: string, cores: Cores): string[] {
  if (semCores(cores)) return [];
  const e = coresEfetivas(tema, cores);
  const avisos: string[] = [];
  const cb = contraste(e.texto, e.bloco);
  const cf = contraste(e.texto, e.fundo);
  if (cb < MIN_CONTRASTE) avisos.push(`Texto sobre o fundo dos blocos: contraste ${cb.toFixed(1).replace('.', ',')}:1 (o recomendado é 4,5:1 ou mais).`);
  if (cf < MIN_CONTRASTE) avisos.push(`Texto sobre o fundo da folha: contraste ${cf.toFixed(1).replace('.', ',')}:1 (o recomendado é 4,5:1 ou mais).`);
  const ca = contraste(e.acento, e.bloco);
  if (ca < 3) avisos.push(`Destaque sobre o fundo dos blocos: contraste ${ca.toFixed(1).replace('.', ',')}:1 (baixo para números e abas).`);
  return avisos;
}

/** O fundo personalizado desliga a moldura de pergaminho (a imagem cobriria a cor). */
export const fundoPersonalizado = (c: Cores): boolean => !!c.fundo;

/**
 * Tokens `--f-*` (texto de `style`) que aplicam as cores por cima do tema. Só toca nos tokens ligados às cores escolhidas;
 * o resto vem do tema. Vazio se não houver cor personalizada.
 */
export function estiloCores(tema: string, cores: Cores): string {
  if (semCores(cores)) return '';
  const e = coresEfetivas(tema, cores);
  const t: string[] = [];
  const put = (k: string, v: string) => t.push(`--f-${k}: ${v}`);
  if (cores.acento) {
    put('acento', cores.acento);
    put('solido', cores.acento);
    put('acento-fundo', rgba(cores.acento, 0.14));
    put('sobre-acento', corSobre(cores.acento));
  }
  if (cores.fundo) {
    put('folha', cores.fundo);
    t.push(`color-scheme: ${luminancia(cores.fundo) < 0.3 ? 'dark' : 'light'}`);
  }
  if (cores.bloco) put('bloco', cores.bloco);
  if (cores.bloco || cores.texto) {
    put('campo', misturar(e.bloco, e.texto, 0.08));
    put('pop', misturar(e.bloco, e.texto, 0.05));
  }
  if (cores.texto) {
    put('texto', cores.texto);
    put('botao', rgba(cores.texto, 0.1));
    put('botao-hover', rgba(cores.texto, 0.2));
    put('zebra', rgba(cores.texto, 0.06));
    put('inv-fundo', cores.texto);
    put('inv-texto', corSobre(cores.texto));
    put('inv-muted', misturar(corSobre(cores.texto), cores.texto, 0.35));
  }
  if (cores.texto || cores.bloco) put('muted', misturar(e.texto, e.bloco, 0.3));
  if (cores.borda) {
    put('linha', cores.borda);
    put('linha-suave', rgba(cores.borda, 0.35));
  }
  return t.join('; ');
}

/** `cor` aproximada do preto ou do branco só o bastante para ler sobre `fundo` (contraste `min`). Devolve a própria cor se já lê. */
export function corLegivel(cor: string, fundo: string, min = MIN_CONTRASTE): string {
  const alvo = corSobre(fundo);
  for (let t = 0; t <= 1; t += 0.1) {
    const c = t === 0 ? cor : misturar(cor, alvo, t);
    if (contraste(c, fundo) >= min) return c;
  }
  return alvo;
}
