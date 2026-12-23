// Menus flutuantes recolhíveis ("gota"): quais estão recolhidos, guardado por usuário. TS puro + um store do Svelte.
// Cada menu tem um id curto (camadas, ferramentas, barra-mapa, barra-tokens, zoom, painel-<nome>). `true` = recolhido.
import { writable, get } from 'svelte/store';

export type EstadoMenus = Record<string, boolean>;
export const CH_MENUS = 'wayfarer-menus-recolhidos-v1';
export type Armazem = Pick<Storage, 'getItem' | 'setItem'>;

const idValido = (id: unknown): id is string => typeof id === 'string' && /^[a-z0-9:_-]{1,60}$/.test(id);

/** O id de um painel a partir do título ("Escala e medidas" -> "painel-escala-e-medidas"). */
export function idDoPainel(titulo: string): string {
  const s = titulo.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50);
  return `painel-${s || 'opcoes'}`;
}

export const chaveMenus = (usuario: string) => `${CH_MENUS}-${(usuario || 'aventureiro').trim().toLowerCase().slice(0, 40)}`;

export function menusDeJson(txt: string | null): EstadoMenus {
  try {
    const v = JSON.parse(txt ?? '');
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return {};
    const saida: EstadoMenus = {};
    for (const [k, x] of Object.entries(v)) if (idValido(k) && x === true) saida[k] = true;
    return saida;
  } catch {
    return {};
  }
}
/** Só guarda os recolhidos (o padrão é aberto). */
export const menusParaJson = (e: EstadoMenus) => JSON.stringify(Object.fromEntries(Object.entries(e).filter(([k, v]) => v && idValido(k))));

export const estaRecolhido = (e: EstadoMenus, id: string) => e[id] === true;
export function alternarMenu(e: EstadoMenus, id: string): EstadoMenus {
  if (!idValido(id)) return e;
  const novo = { ...e };
  if (novo[id]) delete novo[id];
  else novo[id] = true;
  return novo;
}

const padrao = (): Armazem | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};
export function carregarMenus(usuario: string, a: Armazem | null = padrao()): EstadoMenus {
  try {
    return menusDeJson(a?.getItem(chaveMenus(usuario)) ?? null);
  } catch {
    return {};
  }
}
export function salvarMenus(usuario: string, e: EstadoMenus, a: Armazem | null = padrao()): void {
  try {
    a?.setItem(chaveMenus(usuario), menusParaJson(e));
  } catch {
    /* ignora */
  }
}

/** Estado compartilhado pelos menus da mesa. `usar(nome)` carrega o do usuário; `alternar(id)` troca e salva. */
function criarStore() {
  const { subscribe, set, update } = writable<EstadoMenus>({});
  let usuario = '';
  let armazem: Armazem | null | undefined;
  return {
    subscribe,
    usar(nome: string, a?: Armazem | null) {
      usuario = nome;
      armazem = a;
      set(carregarMenus(nome, a === undefined ? padrao() : a));
    },
    alternar(id: string) {
      update((e) => {
        const n = alternarMenu(e, id);
        salvarMenus(usuario, n, armazem === undefined ? padrao() : armazem);
        return n;
      });
    },
    /** só para testes */
    atual: () => ({ ...get({ subscribe }) }),
  };
}
export const menusRecolhidos = criarStore();

/** Tempo sem interação até o botão de recolher voltar ao visual discreto. */
export const MS_DESTAQUE = 4000;
/** Controla o "destaque" do botão de recolher: `acionar` acende na hora (hover, clique); `soltar` agenda o apagar em `ms`. */
export function criarDestaque(onmudar: (aceso: boolean) => void, ms = MS_DESTAQUE) {
  let t: ReturnType<typeof setTimeout> | undefined;
  const limpar = () => {
    if (t !== undefined) clearTimeout(t);
    t = undefined;
  };
  return {
    acionar() {
      limpar();
      onmudar(true);
    },
    soltar() {
      limpar();
      t = setTimeout(() => {
        t = undefined;
        onmudar(false);
      }, ms);
    },
    parar: limpar,
  };
}

// ---- submenus (8.0.3) ----
/** Quem abre quem. Vazio desde a barra superior fixa (Y1): os painéis nascem sob a barra, que não se recolhe como um menu flutuante. */
export const PAIS_DOS_MENUS: Record<string, string> = {};
export const paiDoMenu = (id: string): string | undefined => PAIS_DOS_MENUS[id];
/** Algum ancestral do menu está recolhido? Então o menu (e o que ele abriu) fica escondido, sem perder o próprio estado. */
export function escondidoPeloPai(e: EstadoMenus, id: string): boolean {
  const visto = new Set<string>([id]);
  for (let p = paiDoMenu(id); p && !visto.has(p); p = paiDoMenu(p)) {
    if (e[p] === true) return true;
    visto.add(p);
  }
  return false;
}

/** Quantos px o ponteiro precisa andar para um clique no botão de recolher virar arrasto do menu. */
export const LIMIAR_ARRASTO = 4;
export const passouLimiar = (x0: number, y0: number, x: number, y: number, lim = LIMIAR_ARRASTO) => Math.hypot(x - x0, y - y0) > lim;
