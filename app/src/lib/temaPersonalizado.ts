// Tema personalizado do app: cor de destaque, do menu e das telas (uma escolha para o tema claro e outra para o escuro) e o
// arredondamento dos cantos. Vira uma folha de estilo que troca os mesmos tokens do app.css / ficha.css.
// O texto é sempre calculado a partir do fundo, e o destaque é clareado ou escurecido o necessário para continuar legível.
import { MIN_CONTRASTE, contraste, corLegivel, corValida, luminancia, misturar } from './fichaCores';

export type BaseApp = 'claro' | 'escuro';
export type ParteCor = 'destaque' | 'menu' | 'painel';
export type CoresApp = Partial<Record<ParteCor, string>>;
export type CoresPorTema = Record<BaseApp, CoresApp>;

export const PARTES_COR: { id: ParteCor; rotulo: string; dica: string }[] = [
  { id: 'destaque', rotulo: 'Destaque', dica: 'Botões principais, seleção, números e títulos.' },
  { id: 'menu', rotulo: 'Menu lateral e barra do título', dica: 'O fundo em volta das telas.' },
  { id: 'painel', rotulo: 'Telas, janelas e menus', dica: 'O fundo do conteúdo; campos e bordas saem dele.' },
];
/** as cores de fábrica (as do app.css), para mostrar no seletor */
export const PADRAO_COR: Record<BaseApp, Record<ParteCor, string>> = {
  escuro: { destaque: '#a9cdb0', menu: '#111111', painel: '#1a1a1a' },
  claro: { destaque: '#2e6b46', menu: '#fafafa', painel: '#ffffff' },
};

export const RAIO_PADRAO = 8;
export const RAIO_MAX = 20;

const CLARO = '#15171a';
const ESCURO = '#f2f2f2';
/** contraste mínimo do texto sobre um fundo escolhido: sobra para os tons derivados (hover, menus, campos) */
const MIN_FUNDO = 7;

/** fundos da ficha onde o destaque aparece (os de ficha.css: a ficha não acompanha a cor das telas) */
export const FUNDOS_FICHA: Record<BaseApp, string[]> = {
  escuro: ['#151515', '#1a1a1a', '#101010', '#202020', '#232323', '#2e2e2e'],
  claro: ['#ffffff', '#f3f4f6', '#e8eaee', '#dde0e6'],
};

/** O destaque ajustado para ler em todos os fundos da ficha, inclusive sob o próprio realce (14%). */
function destaqueNaFicha(cor: string, fundos: string[], alvo: string): string {
  for (let t = 0; t < 1; t += 0.05) {
    const c = t === 0 ? cor : misturar(cor, alvo, t);
    if (fundos.every((f) => contraste(c, f) >= MIN_CONTRASTE && contraste(c, misturar(f, c, 0.14)) >= MIN_CONTRASTE)) return c;
  }
  return alvo;
}
/** preto ou branco puros: sempre um deles passa de 4,5:1, mesmo em tom médio */
const sobreDestaque = (d: string) => (contraste(d, '#000000') >= contraste(d, '#ffffff') ? '#000000' : '#ffffff');
const comoMudou = (nova: string, antiga: string) => (luminancia(nova) > luminancia(antiga) ? 'clareada' : 'escurecida');

const textoSobre = (fundo: string) => (contraste(fundo, CLARO) >= contraste(fundo, ESCURO) ? CLARO : ESCURO);

/** Um fundo em que o texto se lê: cores de tom médio são puxadas para o preto ou para o branco. */
export function fundoLegivel(cor: string): string {
  const alvo = luminancia(cor) < 0.18 ? '#000000' : '#ffffff';
  for (let t = 0; t < 1; t += 0.05) {
    const c = t === 0 ? cor : misturar(cor, alvo, t);
    if (contraste(c, textoSobre(c)) >= MIN_FUNDO) return c;
  }
  return alvo;
}

/** texto apagado que ainda lê (4,5:1) */
const apagado = (texto: string, fundo: string) => corLegivel(misturar(texto, fundo, 0.4), fundo);

/** Todos os tokens da ficha a partir da cor escolhida para as telas (a mesma escada de tons do resto do app). */
function fichaSobreTelas(painel: string, destaque: string): Record<string, string> {
  const texto = textoSobre(painel);
  const escura = texto === ESCURO;
  const tom = (t: number) => misturar(painel, texto, t);
  const campo = misturar(painel, escura ? '#000000' : '#ffffff', 0.3);
  const [bloco, botao, sobre, pop] = [tom(0.03), tom(0.06), tom(0.1), tom(escura ? 0.05 : 0.01)];
  const acento = destaqueNaFicha(destaque, [painel, campo, bloco, botao, sobre, pop], escura ? '#ffffff' : '#000000');
  // o pior fundo para um texto colorido é o mais próximo do texto: medido nele, lê em todos
  const legivel = (cor: string) => corLegivel(cor, sobre);
  const rgba = (hex: string, a: number) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')}, ${a})`;
  return {
    'f-texto': texto,
    // o texto apagado também aparece sob realces (linha marcada, atributo em foco): por isso a folga sobre os 4,5
    'f-muted': corLegivel(misturar(texto, painel, 0.35), sobre, 5.5),
    'f-linha': tom(0.16),
    'f-linha-suave': rgba(texto, 0.12),
    'f-folha': painel,
    'f-bloco': bloco,
    'f-campo': campo,
    'f-botao': botao,
    'f-botao-hover': sobre,
    'f-zebra': rgba(texto, 0.04),
    'f-pop': pop,
    'f-acento': acento,
    'f-solido': acento,
    'f-sobre-acento': sobreDestaque(acento),
    'f-acento-fundo': misturar(painel, acento, 0.14),
    'f-aviso': legivel(escura ? '#e0b45a' : '#8a5a00'),
    'f-perigo': legivel(escura ? '#ef7b7b' : '#b42318'),
    'f-barra-pm': legivel(escura ? '#7fb0d6' : '#1f5a8f'),
    'f-barra-medio': legivel(escura ? '#e0b45a' : '#8a5a00'),
    // balão invertido
    'f-inv-fundo': texto,
    'f-inv-texto': painel,
    'f-inv-muted': apagado(painel, texto),
    'f-inv-acento': corLegivel(acento, texto),
  };
}

export interface Derivado {
  /** tokens em :root */
  app: Record<string, string>;
  /** tokens só no menu lateral e na barra do título */
  menu: Record<string, string>;
  /** tokens --f-* da ficha que segue o app (só o destaque, sobre o fundo do tema dela) */
  ficha: Record<string, string>;
  /** com cor própria de telas: a ficha inteira acompanha (menos a ficha que tem cores próprias) */
  fichaTelas: Record<string, string>;
  /** claro ou escuro que a cor das telas pede (só com cor própria) */
  esquema: 'light' | 'dark' | '';
  /** o que precisou ser ajustado para continuar legível */
  avisos: string[];
}

export function derivarTema(base: BaseApp, cores: CoresApp): Derivado {
  const padrao = PADRAO_COR[base];
  const app: Record<string, string> = {};
  const menu: Record<string, string> = {};
  const ficha: Record<string, string> = {};
  const avisos: string[] = [];

  const painel = cores.painel ? fundoLegivel(cores.painel) : padrao.painel;
  if (cores.painel && painel !== cores.painel) avisos.push('A cor das telas era média demais para o texto e foi ajustada.');
  const texto = textoSobre(painel);
  const escura = texto === ESCURO;
  const tom = (t: number) => misturar(painel, texto, t);
  if (cores.painel) {
    Object.assign(app, {
      bg: misturar(painel, '#000000', escura ? 0.25 : 0.03),
      painel,
      'painel-2': tom(0.02),
      campo: misturar(painel, escura ? '#000000' : '#ffffff', 0.3),
      superf: tom(0.03),
      'superf-2': tom(0.06),
      menu: tom(escura ? 0.05 : 0.01),
      'menu-hover': tom(0.11),
      hover: tom(0.08),
      chip: tom(0.1),
      borda: tom(0.13),
      'borda-forte': tom(0.42),
      texto,
      'texto-2': misturar(texto, painel, 0.18),
      'texto-forte': texto,
      muted: apagado(texto, painel),
      erro: corLegivel(escura ? '#e08a8a' : '#b00020', painel),
      aviso: corLegivel(escura ? '#e0b86a' : '#8a5a00', painel),
      ok: corLegivel(escura ? '#8fd09b' : '#1b6e35', painel),
      ruim: corLegivel(escura ? '#ec7a7a' : '#b00020', painel),
    });
  }

  // o destaque precisa ler como texto sobre as telas; como fundo de botão leva preto ou branco por cima
  const destaque = corLegivel(cores.destaque ?? padrao.destaque, painel);
  if (cores.destaque && destaque !== cores.destaque) avisos.push(`A cor de destaque foi ${comoMudou(destaque, cores.destaque)} para continuar legível.`);
  if (cores.destaque || cores.painel) {
    const sobre = sobreDestaque(destaque);
    const suave = misturar(painel, destaque, 0.14);
    Object.assign(app, { sage: destaque, primary: destaque, 'primary-variant': misturar(destaque, texto, 0.2), 'sobre-sage': sobre, 'on-primary': sobre, sel: suave, 'sage-escuro': suave });
  }
  // a ficha com cores próprias mantém o fundo do tema dela: o destaque escolhido é calculado contra esse fundo
  if (cores.destaque && cores.destaque !== padrao.destaque) {
    const d = destaqueNaFicha(cores.destaque, FUNDOS_FICHA[base], base === 'claro' ? '#000000' : '#ffffff');
    // sem cor de telas, é esse o fundo de todas as fichas; com ela, o ajuste que aparece é o das telas
    if (d !== cores.destaque && !cores.painel) avisos.push(`Na ficha, a cor de destaque foi ${comoMudou(d, cores.destaque)} para ler sobre o fundo dela.`);
    const fundo = misturar(base === 'claro' ? '#ffffff' : '#1a1a1a', d, 0.14);
    Object.assign(ficha, { 'f-acento': d, 'f-solido': d, 'f-sobre-acento': sobreDestaque(d), 'f-acento-fundo': fundo });
  }

  const fundoMenu = cores.menu ? fundoLegivel(cores.menu) : cores.painel || cores.destaque ? padrao.menu : '';
  if (cores.menu && fundoMenu !== cores.menu) avisos.push('A cor do menu era média demais para o texto e foi ajustada.');
  if (fundoMenu) {
    if (cores.menu) app.janela = fundoMenu;
    const tm = textoSobre(fundoMenu);
    const dm = corLegivel(cores.destaque ?? padrao.destaque, fundoMenu);
    Object.assign(menu, {
      texto: tm,
      'texto-2': misturar(tm, fundoMenu, 0.18),
      'texto-forte': tm,
      muted: apagado(tm, fundoMenu),
      hover: misturar(fundoMenu, tm, 0.08),
      sel: misturar(fundoMenu, dm, 0.14),
      sage: dm,
      borda: misturar(fundoMenu, tm, 0.14),
      painel: misturar(fundoMenu, tm, 0.03),
      'superf-2': misturar(fundoMenu, tm, 0.06),
    });
  }
  const fichaTelas = cores.painel ? fichaSobreTelas(painel, cores.destaque ?? padrao.destaque) : {};
  return { app, menu, ficha, fichaTelas, esquema: cores.painel ? (escura ? 'dark' : 'light') : '', avisos };
}

const bloco = (seletor: string, tokens: Record<string, string>) => {
  const linhas = Object.entries(tokens).map(([k, v]) => `--${k}: ${v};`);
  return linhas.length ? `${seletor} { ${linhas.join(' ')} }` : '';
};

/** A folha de estilo do que foi personalizado (vazia se nada foi). */
export function cssPersonalizado(cores: CoresPorTema, raio: number | null): string {
  const out: string[] = [];
  for (const base of ['claro', 'escuro'] as const) {
    const d = derivarTema(base, cores[base]);
    const r = base === 'claro' ? ":root:root[data-tema-app='claro']" : ":root:root:not([data-tema-app='claro'])";
    out.push(bloco(r, d.app));
    // o texto herdado vem resolvido de <body>: o menu precisa pedir a cor de novo
    const menu = bloco(`${r} .lateral, ${r} .janela > .barra`, d.menu);
    out.push(menu && menu.replace(/ }$/, ' color: var(--texto); }'));
    out.push(bloco(`${r} .raiz[data-tema='${base}']`, d.ficha));
    const telas = bloco(`${r} .raiz[data-tema='${base}']:not([data-cores-proprias])`, d.fichaTelas);
    out.push(telas && telas.replace(/ }$/, ` color-scheme: ${d.esquema}; }`));
  }
  if (raio !== null) {
    const px = (f: number) => `${Math.round(raio * f)}px`;
    out.push(bloco(':root:root:root', { raio: px(1), 'raio-xs': px(0.5), 'raio-p': px(0.75), 'raio-m': px(1.25), 'raio-g': px(1.75), 'raio-pilula': raio ? '999px' : '0', 'raio-circ': raio ? '50%' : '0' }));
    out.push(bloco(':root:root:root .raiz', { 'f-raio': px(0.75) }));
  }
  return out.filter(Boolean).join('\n');
}

export function coresDeJson(v: unknown): CoresPorTema {
  const o = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  const de = (x: unknown): CoresApp => {
    const r: CoresApp = {};
    if (!x || typeof x !== 'object') return r;
    for (const p of PARTES_COR) {
      const c = corValida((x as Record<string, unknown>)[p.id]);
      if (c) r[p.id] = c;
    }
    return r;
  };
  return { claro: de(o.claro), escuro: de(o.escuro) };
}
